/**
 * StickerNest v2 - Customer Authentication Controller
 * Handles magic link auth and customer sessions for canvas pages
 *
 * Security features:
 * - bcrypt for password hashing (12 rounds)
 * - httpOnly cookies for session tokens
 * - Rate limiting on auth endpoints (applied in routes)
 * - No sensitive data in logs
 */

import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import { db } from '../../db/client.js';
import { logger } from '../../utils/logger.js';
import { AppError } from '../../utils/error-types.js';
import { emailService } from '../../services/email.service.js';
import type { SendMagicLinkInput } from '../../schemas/commerce.schema.js';

const MAGIC_LINK_EXPIRY_HOURS = 24;
const SESSION_EXPIRY_DAYS = 30;
const BCRYPT_ROUNDS = 12;

// Cookie configuration for customer sessions
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: SESSION_EXPIRY_DAYS * 24 * 60 * 60 * 1000, // 30 days in ms
  path: '/',
};

/**
 * Hash password using bcrypt with proper salt rounds
 */
async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Verify password against bcrypt hash
 */
async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Hash a token for secure storage (one-way hash)
 * We store hashed tokens in DB, compare hashes when validating
 */
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Send magic link to customer email
 * SECURITY: Token is never logged or returned in response
 */
export async function sendMagicLink(req: Request, res: Response, next: NextFunction) {
  try {
    const input: SendMagicLinkInput = req.body;

    const creator = await db.user.findUnique({
      where: { id: input.creatorId },
      select: { id: true, username: true },
    });

    if (!creator) {
      throw new AppError('Creator not found', 404);
    }

    let customer = await db.canvasCustomer.findFirst({
      where: {
        email: input.email.toLowerCase(),
        creatorId: input.creatorId,
      },
    });

    if (!customer) {
      customer = await db.canvasCustomer.create({
        data: {
          email: input.email.toLowerCase(),
          creatorId: input.creatorId,
          authProvider: 'magic_link',
        },
      });
    }

    // Generate secure random token
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(token); // Store hash, not plaintext
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + MAGIC_LINK_EXPIRY_HOURS);

    // Store hashed token in database
    await db.magicLinkToken.create({
      data: {
        tokenHash, // Store hash for security
        email: customer.email,
        creatorId: input.creatorId,
        expiresAt,
        redirectUrl: input.redirectUrl,
      },
    });

    const baseUrl = process.env.APP_URL || 'http://localhost:5173';
    const magicLinkUrl = `${baseUrl}/auth/customer/verify?token=${token}`;

    // Send the actual email
    const emailResult = await emailService.sendMagicLinkEmail(
      input.email,
      magicLinkUrl,
      creator.username || 'StickerNest Creator'
    );

    // Log without sensitive data
    logger.info({
      email: input.email.substring(0, 3) + '***', // Partial email for privacy
      customerId: customer.id,
      emailSent: emailResult.success
    }, 'Magic link generated');

    res.json({
      success: true,
      message: 'Magic link sent to your email',
      // SECURITY: Never return token in response, even in dev
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Verify magic link token and create session
 * SECURITY: Token is hashed before lookup, session stored in httpOnly cookie
 */
export async function verifyMagicLink(req: Request, res: Response, next: NextFunction) {
  try {
    const { token } = req.body;

    // Hash the incoming token to match stored hash
    const tokenHash = hashToken(token);

    const magicLink = await db.magicLinkToken.findUnique({
      where: { tokenHash },
    });

    if (!magicLink) {
      throw new AppError('Invalid or expired link', 400);
    }

    if (magicLink.usedAt) {
      throw new AppError('Link already used', 400);
    }

    if (magicLink.expiresAt < new Date()) {
      throw new AppError('Link has expired', 400);
    }

    // Look up customer by email and creatorId
    const customer = await db.canvasCustomer.findFirst({
      where: {
        email: magicLink.email,
        creatorId: magicLink.creatorId,
      },
      select: { id: true, email: true, name: true, avatarUrl: true, creatorId: true },
    });

    if (!customer) {
      throw new AppError('Customer not found', 404);
    }

    await db.magicLinkToken.update({
      where: { id: magicLink.id },
      data: { usedAt: new Date() },
    });

    await db.canvasCustomer.update({
      where: { id: customer.id },
      data: {
        emailVerified: true,
        lastSeenAt: new Date(),
      },
    });

    // Generate session token and hash for storage
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sessionTokenHash = hashToken(sessionToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

    await db.customerSession.create({
      data: {
        tokenHash: sessionTokenHash, // Store hash, not plaintext
        customerId: customer.id,
        creatorId: customer.creatorId,
        expiresAt,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      },
    });

    logger.info({ customerId: customer.id }, 'Customer logged in via magic link');

    // Set httpOnly cookie instead of returning token in response
    res.cookie('customer_session', sessionToken, COOKIE_OPTIONS);

    res.json({
      success: true,
      expiresAt: expiresAt.toISOString(),
      customer: {
        id: customer.id,
        email: customer.email,
        name: customer.name,
        avatarUrl: customer.avatarUrl,
      },
      redirectUrl: magicLink.redirectUrl,
      // SECURITY: Token not returned in response, stored in httpOnly cookie
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Extract customer token from cookie or header (backward compatible)
 */
function extractCustomerToken(req: Request): string | null {
  // Prefer httpOnly cookie
  const cookieToken = req.cookies?.customer_session;
  if (cookieToken) return cookieToken;

  // Fallback to header for API clients (deprecated)
  const headerToken = req.headers['x-customer-token'] as string;
  return headerToken || null;
}

/**
 * Get current customer session
 * SECURITY: Reads token from httpOnly cookie, hashes before lookup
 */
export async function getCustomerSession(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractCustomerToken(req);

    if (!token) {
      return res.json({ success: true, session: null });
    }

    // Hash the token to match stored hash
    const tokenHash = hashToken(token);

    const session = await db.customerSession.findUnique({
      where: { tokenHash },
      include: {
        customer: {
          select: { id: true, email: true, name: true, avatarUrl: true },
        },
      },
    });

    if (!session || session.expiresAt < new Date()) {
      // Clear invalid cookie
      res.clearCookie('customer_session', { path: '/' });
      return res.json({ success: true, session: null });
    }

    await db.canvasCustomer.update({
      where: { id: session.customerId },
      data: { lastSeenAt: new Date() },
    });

    res.json({
      success: true,
      session: {
        expiresAt: session.expiresAt.toISOString(),
        customer: session.customer,
        // SECURITY: Token not returned in response
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Logout customer (invalidate session)
 * SECURITY: Clears httpOnly cookie and deletes session from DB
 */
export async function logoutCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractCustomerToken(req);

    if (token) {
      const tokenHash = hashToken(token);
      await db.customerSession.deleteMany({
        where: { tokenHash },
      });
    }

    // Clear the cookie
    res.clearCookie('customer_session', { path: '/' });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

/**
 * Check access to gated content
 * SECURITY: Uses extractCustomerToken for cookie-based auth
 */
export async function checkAccess(req: Request, res: Response, next: NextFunction) {
  try {
    const { canvasId, widgetId } = req.query as { canvasId: string; widgetId?: string };
    const token = extractCustomerToken(req);

    const gates = await db.contentGate.findMany({
      where: {
        canvasId,
        ...(widgetId ? { OR: [{ targetId: null }, { targetId: widgetId }] } : { targetId: null }),
      },
    });

    if (gates.length === 0) {
      return res.json({ allowed: true });
    }

    let customer = null;
    if (token) {
      const tokenHash = hashToken(token);
      const session = await db.customerSession.findUnique({
        where: { tokenHash },
        include: { customer: true },
      });

      if (session && session.expiresAt > new Date()) {
        customer = session.customer;
      }
    }

    for (const gate of gates) {
      if (gate.requiresAuth && !customer) {
        return res.json({ allowed: false, reason: 'auth_required', gateId: gate.id });
      }

      if (gate.requiresSubscription && gate.subscriptionProductId) {
        if (!customer) {
          return res.json({ allowed: false, reason: 'subscription_required', gateId: gate.id });
        }

        const subscription = await db.canvasOrder.findFirst({
          where: {
            customerId: customer.id,
            productId: gate.subscriptionProductId,
            status: 'paid',
            product: { productType: 'subscription' },
          },
        });

        if (!subscription) {
          return res.json({ allowed: false, reason: 'subscription_required', gateId: gate.id });
        }
      }

      if (gate.requiresPurchase && gate.purchaseProductId) {
        if (!customer) {
          return res.json({ allowed: false, reason: 'purchase_required', gateId: gate.id });
        }

        const purchase = await db.canvasOrder.findFirst({
          where: {
            customerId: customer.id,
            productId: gate.purchaseProductId,
            status: 'paid',
          },
        });

        if (!purchase) {
          return res.json({ allowed: false, reason: 'purchase_required', gateId: gate.id });
        }
      }
    }

    res.json({ allowed: true });
  } catch (error) {
    next(error);
  }
}

/**
 * Get customer's orders (for customer portal)
 * SECURITY: Uses cookie-based auth with token hashing
 */
export async function getCustomerOrders(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractCustomerToken(req);

    if (!token) {
      throw new AppError('Authentication required', 401);
    }

    const tokenHash = hashToken(token);
    const session = await db.customerSession.findUnique({
      where: { tokenHash },
    });

    if (!session || session.expiresAt < new Date()) {
      res.clearCookie('customer_session', { path: '/' });
      throw new AppError('Session expired', 401);
    }

    const orders = await db.canvasOrder.findMany({
      where: { customerId: session.customerId },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          select: { name: true, imageUrl: true, downloadUrl: true },
        },
      },
    });

    res.json({
      orders: orders.map((order: {
        id: string;
        orderNumber: string;
        product: { name: string; imageUrl: string | null; downloadUrl: string | null };
        amountCents: number;
        currency: string;
        status: string;
        createdAt: Date;
      }) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        productName: order.product.name,
        productImage: order.product.imageUrl,
        amountCents: order.amountCents,
        currency: order.currency,
        status: order.status,
        downloadUrl: order.status === 'paid' ? order.product.downloadUrl : null,
        createdAt: order.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Login with email and password
 * SECURITY: Uses bcrypt for password verification, httpOnly cookie for session
 */
export async function loginCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password, creatorId } = req.body;

    if (!email || !password || !creatorId) {
      throw new AppError('Email, password, and creatorId are required', 400);
    }

    const customer = await db.canvasCustomer.findFirst({
      where: {
        email: email.toLowerCase(),
        creatorId,
      },
    });

    if (!customer || !customer.passwordHash) {
      throw new AppError('Invalid email or password', 401);
    }

    // Async bcrypt comparison
    const passwordValid = await verifyPassword(password, customer.passwordHash);
    if (!passwordValid) {
      throw new AppError('Invalid email or password', 401);
    }

    // Create session with hashed token
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sessionTokenHash = hashToken(sessionToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

    await db.customerSession.create({
      data: {
        tokenHash: sessionTokenHash, // Store hash, not plaintext
        customerId: customer.id,
        creatorId: customer.creatorId,
        expiresAt,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      },
    });

    await db.canvasCustomer.update({
      where: { id: customer.id },
      data: { lastSeenAt: new Date() },
    });

    logger.info({ customerId: customer.id }, 'Customer logged in with password');

    // Set httpOnly cookie
    res.cookie('customer_session', sessionToken, COOKIE_OPTIONS);

    res.json({
      success: true,
      expiresAt: expiresAt.toISOString(),
      customer: {
        id: customer.id,
        email: customer.email,
        name: customer.name,
        avatarUrl: customer.avatarUrl,
      },
      // SECURITY: Token not returned in response, stored in httpOnly cookie
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Register new customer with email and password
 * SECURITY: Uses bcrypt for password hashing, httpOnly cookie for session
 */
export async function registerCustomer(req: Request, res: Response, next: NextFunction) {
  try {
    const { name, email, password, creatorId } = req.body;

    if (!email || !creatorId) {
      throw new AppError('Email and creatorId are required', 400);
    }

    const creator = await db.user.findUnique({
      where: { id: creatorId },
    });

    if (!creator) {
      throw new AppError('Creator not found', 404);
    }

    // Check if customer already exists
    const existing = await db.canvasCustomer.findFirst({
      where: {
        email: email.toLowerCase(),
        creatorId,
      },
    });

    if (existing) {
      throw new AppError('An account with this email already exists', 400);
    }

    // Hash password with bcrypt (async)
    const passwordHash = password ? await hashPassword(password) : null;

    // Create customer
    const customer = await db.canvasCustomer.create({
      data: {
        email: email.toLowerCase(),
        name: name || null,
        creatorId,
        authProvider: password ? 'email_password' : 'magic_link',
        passwordHash,
        emailVerified: false,
      },
    });

    // Create session with hashed token
    const sessionToken = crypto.randomBytes(32).toString('hex');
    const sessionTokenHash = hashToken(sessionToken);
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + SESSION_EXPIRY_DAYS);

    await db.customerSession.create({
      data: {
        tokenHash: sessionTokenHash, // Store hash, not plaintext
        customerId: customer.id,
        creatorId,
        expiresAt,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      },
    });

    logger.info({ customerId: customer.id }, 'Customer registered');

    // Set httpOnly cookie
    res.cookie('customer_session', sessionToken, COOKIE_OPTIONS);

    res.json({
      success: true,
      expiresAt: expiresAt.toISOString(),
      customer: {
        id: customer.id,
        email: customer.email,
        name: customer.name,
        avatarUrl: customer.avatarUrl,
      },
      // SECURITY: Token not returned in response, stored in httpOnly cookie
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Helper to validate customer session and return session data
 * SECURITY: Uses cookie-based auth with token hashing
 */
async function validateCustomerSession(
  req: Request,
  res: Response,
  includeCustomer = false
): Promise<{ session: any; customer?: any } | null> {
  const token = extractCustomerToken(req);

  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  const tokenHash = hashToken(token);
  const session = await db.customerSession.findUnique({
    where: { tokenHash },
    include: includeCustomer ? { customer: true } : undefined,
  });

  if (!session || session.expiresAt < new Date()) {
    res.clearCookie('customer_session', { path: '/' });
    throw new AppError('Session expired', 401);
  }

  return { session, customer: includeCustomer ? session.customer : undefined };
}

/**
 * Get customer profile
 * SECURITY: Uses cookie-based auth
 */
export async function getCustomerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const { session, customer } = (await validateCustomerSession(req, res, true))!;

    const metadata = (customer.metadata as Record<string, unknown>) || {};
    res.json({
      success: true,
      customer: {
        id: customer.id,
        email: customer.email,
        name: customer.name,
        avatarUrl: customer.avatarUrl,
        emailVerified: customer.emailVerified,
        preferences: (metadata.preferences as Record<string, boolean>) || {
          productUpdates: true,
          orderNotifications: true,
          marketing: false,
        },
        createdAt: customer.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Update customer profile
 * SECURITY: Uses bcrypt for password hashing
 */
export async function updateCustomerProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const { session } = (await validateCustomerSession(req, res))!;
    const { name, preferences, currentPassword, newPassword } = req.body;

    // Handle password change with async bcrypt
    let newPasswordHash: string | undefined;
    if (newPassword) {
      const customer = await db.canvasCustomer.findUnique({
        where: { id: session.customerId },
      });

      if (customer?.passwordHash) {
        const isValidPassword = await verifyPassword(currentPassword, customer.passwordHash);
        if (!isValidPassword) {
          throw new AppError('Current password is incorrect', 400);
        }
      }
      newPasswordHash = await hashPassword(newPassword);
    }

    // Get current metadata to merge preferences
    const current = await db.canvasCustomer.findUnique({
      where: { id: session.customerId },
    });
    const currentMetadata = (current?.metadata as Record<string, unknown>) || {};

    const updated = await db.canvasCustomer.update({
      where: { id: session.customerId },
      data: {
        ...(name !== undefined && { name }),
        ...(preferences && { metadata: { ...currentMetadata, preferences } }),
        ...(newPasswordHash && { passwordHash: newPasswordHash }),
      },
    });

    logger.info({ customerId: session.customerId }, 'Customer profile updated');

    const updatedMetadata = (updated.metadata as Record<string, unknown>) || {};
    res.json({
      success: true,
      customer: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        avatarUrl: updated.avatarUrl,
        preferences: updatedMetadata.preferences || {},
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Upload customer avatar
 * SECURITY: Uses cookie-based auth
 */
export async function uploadCustomerAvatar(req: Request, res: Response, next: NextFunction) {
  try {
    const { session } = (await validateCustomerSession(req, res))!;

    // In production, handle file upload to storage (S3, etc.)
    // For now, return a placeholder
    const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${session.customerId}`;

    await db.canvasCustomer.update({
      where: { id: session.customerId },
      data: { avatarUrl },
    });

    res.json({
      success: true,
      avatarUrl,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get customer subscription info
 * SECURITY: Uses cookie-based auth
 */
export async function getCustomerSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const { session, customer } = (await validateCustomerSession(req, res, true))!

    // Find active subscription
    const subscription = await db.canvasOrder.findFirst({
      where: {
        customerId: session.customerId,
        status: 'paid',
        product: { productType: 'subscription' },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        product: true,
      },
    });

    // Get billing history
    const billingHistory = await db.canvasOrder.findMany({
      where: { customerId: session.customerId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { product: { select: { name: true } } },
    });

    // Get available plans (from creator's products)
    const plans = await db.canvasProduct.findMany({
      where: {
        creatorId: customer.creatorId,
        productType: 'subscription',
        active: true,
      },
      orderBy: { priceCents: 'asc' },
    });

    res.json({
      success: true,
      subscription: subscription ? {
        id: subscription.id,
        planId: subscription.productId,
        planName: subscription.product.name,
        amountCents: subscription.amountCents,
        interval: 'month',
        status: 'active',
        renewsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        features: subscription.product.description?.split(',') || [],
        paymentMethod: null, // Would come from Stripe
      } : null,
      plans: plans.map((p: { id: string; name: string; priceCents: number; description: string | null }) => ({
        id: p.id,
        name: p.name,
        price: p.priceCents,
        interval: 'month',
        features: p.description?.split(',') || [],
        popular: p.name.toLowerCase().includes('pro'),
      })),
      billingHistory: billingHistory.map((b: { id: string; createdAt: Date; product: { name: string }; amountCents: number; status: string }) => ({
        id: b.id,
        date: b.createdAt.toISOString(),
        description: b.product.name,
        amountCents: b.amountCents,
        status: b.status,
      })),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create/update subscription (redirect to Stripe checkout)
 * SECURITY: Uses cookie-based auth
 */
export async function createCustomerSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const { session } = (await validateCustomerSession(req, res))!;
    const { planId } = req.body;

    const plan = await db.canvasProduct.findUnique({
      where: { id: planId },
    });

    if (!plan) {
      throw new AppError('Plan not found', 404);
    }

    // In production, create Stripe checkout session
    // For now, return success
    res.json({
      success: true,
      message: 'Subscription created (mock)',
      subscription: {
        planId,
        planName: plan.name,
        status: 'active',
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cancel subscription
 * SECURITY: Uses cookie-based auth
 */
export async function cancelCustomerSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const { session } = (await validateCustomerSession(req, res))!;

    // In production, cancel via Stripe
    logger.info({ customerId: session.customerId }, 'Customer cancelled subscription');

    res.json({
      success: true,
      message: 'Subscription cancelled',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get Stripe billing portal URL
 * SECURITY: Uses cookie-based auth
 */
export async function getBillingPortal(req: Request, res: Response, next: NextFunction) {
  try {
    const { session } = (await validateCustomerSession(req, res))!;

    // In production, create Stripe billing portal session
    // For now, return placeholder
    res.json({
      success: true,
      url: null,
      message: 'Billing portal not configured',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * OAuth redirect handler (placeholder)
 */
export async function oauthRedirect(req: Request, res: Response, next: NextFunction) {
  try {
    const { provider } = req.params;
    const { creator, redirect } = req.query;

    // In production, redirect to OAuth provider
    logger.info({ provider, creator, redirect }, 'OAuth redirect requested');

    res.json({
      success: false,
      message: `OAuth with ${provider} is not configured`,
    });
  } catch (error) {
    next(error);
  }
}

// ============================================================================
// Cart Sync Endpoints
// ============================================================================

/** Cart item from client */
interface CartItemInput {
  productId: string;
  quantity: number;
  variant?: Record<string, string>;
}

/**
 * Get customer's saved cart
 * SECURITY: Uses cookie-based auth
 */
export async function getCustomerCart(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await validateCustomerSession(req, res, true);
    if (!result) return;

    const { session, customer } = result;

    // Get cart from customer metadata
    const cartData = (customer.metadata as { cart?: CartItemInput[] })?.cart || [];

    // Enrich with product data
    const productIds = cartData.map((item: CartItemInput) => item.productId);
    const products = await db.canvasProduct.findMany({
      where: { id: { in: productIds } },
    });

    const productMap = new Map(products.map(p => [p.id, p]));

    const items = cartData
      .map((item: CartItemInput) => {
        const product = productMap.get(item.productId);
        if (!product) return null;
        return {
          productId: item.productId,
          product: {
            id: product.id,
            name: product.name,
            description: product.description,
            imageUrl: product.imageUrl,
            priceCents: product.priceCents,
            compareAtPriceCents: product.compareAtPriceCents,
            productType: product.productType,
          },
          quantity: item.quantity,
          variant: item.variant,
        };
      })
      .filter(Boolean);

    res.json({
      success: true,
      data: {
        creatorId: customer.creatorId,
        items,
        itemCount: items.reduce((sum: number, item: { quantity: number } | null) => sum + (item?.quantity || 0), 0),
        total: items.reduce((sum: number, item: { product: { priceCents: number }; quantity: number } | null) =>
          sum + ((item?.product.priceCents || 0) * (item?.quantity || 0)), 0),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Save/sync customer's cart
 * SECURITY: Uses cookie-based auth
 */
export async function saveCustomerCart(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await validateCustomerSession(req, res, true);
    if (!result) return;

    const { customer } = result;
    const { items } = req.body as { items: CartItemInput[] };

    if (!Array.isArray(items)) {
      throw new AppError('Invalid cart data', 400);
    }

    // Validate items (max 50 items, quantity limits)
    if (items.length > 50) {
      throw new AppError('Cart cannot contain more than 50 items', 400);
    }

    const validItems = items
      .filter(item => item.productId && item.quantity > 0 && item.quantity <= 100)
      .map(item => ({
        productId: item.productId,
        quantity: item.quantity,
        variant: item.variant || {},
      }));

    // Update customer metadata with cart
    const existingMetadata = (customer.metadata as Record<string, unknown>) || {};
    await db.canvasCustomer.update({
      where: { id: customer.id },
      data: {
        metadata: {
          ...existingMetadata,
          cart: validItems,
          cartUpdatedAt: new Date().toISOString(),
        },
      },
    });

    logger.info({
      customerId: customer.id,
      itemCount: validItems.length,
    }, 'Customer cart synced');

    res.json({
      success: true,
      data: {
        itemCount: validItems.length,
        syncedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Clear customer's cart
 * SECURITY: Uses cookie-based auth
 */
export async function clearCustomerCart(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await validateCustomerSession(req, res, true);
    if (!result) return;

    const { customer } = result;

    // Clear cart from metadata
    const existingMetadata = (customer.metadata as Record<string, unknown>) || {};
    await db.canvasCustomer.update({
      where: { id: customer.id },
      data: {
        metadata: {
          ...existingMetadata,
          cart: [],
          cartUpdatedAt: new Date().toISOString(),
        },
      },
    });

    logger.info({ customerId: customer.id }, 'Customer cart cleared');

    res.json({
      success: true,
      message: 'Cart cleared',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * StickerNest v2 - Content Gate Enforcement Middleware
 *
 * Server-side enforcement of content gates for:
 * - Auth-required content
 * - Subscription-gated content
 * - Purchase-gated content (one-time or digital downloads)
 *
 * SECURITY: All gate checks happen server-side to prevent bypass
 */

import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { db } from '../db/index.js';
import { AppError } from '../utils/AppErrors.js';
import { logger } from '../utils/logger.js';

/**
 * Authenticated customer attached to request
 */
export interface GatedCustomer {
  id: string;
  email: string;
  name: string | null;
  creatorId: string;
}

/**
 * Gate check result with details
 */
export interface GateCheckResult {
  allowed: boolean;
  reason?: 'auth_required' | 'subscription_required' | 'purchase_required' | 'expired';
  gateId?: string;
  productId?: string;
  customer?: GatedCustomer;
}

/**
 * Extend Express Request type with customer
 */
declare global {
  namespace Express {
    interface Request {
      customer?: GatedCustomer;
      gateResult?: GateCheckResult;
    }
  }
}

/**
 * Extract customer token from httpOnly cookie
 */
function extractCustomerToken(req: Request): string | null {
  return req.cookies?.customer_session || null;
}

/**
 * Hash a token for secure comparison
 */
function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Validate customer session and return customer if valid
 */
async function validateCustomerFromToken(
  token: string
): Promise<GatedCustomer | null> {
  try {
    const tokenHash = hashToken(token);

    const session = await db.customerSession.findUnique({
      where: { tokenHash },
      include: { customer: true },
    });

    if (!session) {
      return null;
    }

    // Check expiration
    if (session.expiresAt < new Date()) {
      // Clean up expired session
      await db.customerSession.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }

    // Update last active
    await db.customerSession.update({
      where: { id: session.id },
      data: { lastActiveAt: new Date() },
    }).catch(() => {});

    return {
      id: session.customer.id,
      email: session.customer.email,
      name: session.customer.name,
      creatorId: session.customer.creatorId,
    };
  } catch (error) {
    logger.error({ error }, 'Error validating customer session');
    return null;
  }
}

/**
 * Check if customer has active subscription for a product
 */
async function hasActiveSubscription(
  customerId: string,
  productId: string
): Promise<boolean> {
  const subscription = await db.canvasOrder.findFirst({
    where: {
      customerId,
      productId,
      status: 'paid',
      product: { productType: 'subscription' },
    },
    include: { product: true },
  });

  return !!subscription;
}

/**
 * Check if customer has purchased a product (one-time or digital download)
 */
async function hasPurchased(
  customerId: string,
  productId: string
): Promise<boolean> {
  const purchase = await db.canvasOrder.findFirst({
    where: {
      customerId,
      productId,
      status: 'paid',
    },
  });

  return !!purchase;
}

/**
 * Check gates for a canvas/widget
 */
export async function checkGates(
  canvasId: string,
  widgetId: string | null,
  customer: GatedCustomer | null
): Promise<GateCheckResult> {
  // Find applicable gates
  const gates = await db.contentGate.findMany({
    where: {
      canvasId,
      ...(widgetId
        ? { OR: [{ targetId: null }, { targetId: widgetId }] }
        : { targetId: null }
      ),
    },
  });

  // No gates = allowed
  if (gates.length === 0) {
    return { allowed: true, customer: customer || undefined };
  }

  // Check each gate
  for (const gate of gates) {
    // Auth required
    if (gate.requiresAuth && !customer) {
      return {
        allowed: false,
        reason: 'auth_required',
        gateId: gate.id
      };
    }

    // Subscription required
    if (gate.requiresSubscription && gate.subscriptionProductId) {
      if (!customer) {
        return {
          allowed: false,
          reason: 'subscription_required',
          gateId: gate.id,
          productId: gate.subscriptionProductId,
        };
      }

      const hasAccess = await hasActiveSubscription(
        customer.id,
        gate.subscriptionProductId
      );

      if (!hasAccess) {
        return {
          allowed: false,
          reason: 'subscription_required',
          gateId: gate.id,
          productId: gate.subscriptionProductId,
        };
      }
    }

    // Purchase required
    if (gate.requiresPurchase && gate.purchaseProductId) {
      if (!customer) {
        return {
          allowed: false,
          reason: 'purchase_required',
          gateId: gate.id,
          productId: gate.purchaseProductId,
        };
      }

      const hasAccess = await hasPurchased(
        customer.id,
        gate.purchaseProductId
      );

      if (!hasAccess) {
        return {
          allowed: false,
          reason: 'purchase_required',
          gateId: gate.id,
          productId: gate.purchaseProductId,
        };
      }
    }
  }

  return { allowed: true, customer: customer || undefined };
}

/**
 * Middleware: Attach customer to request if authenticated
 * Does not require authentication, just attaches customer if present
 */
export async function attachCustomer(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractCustomerToken(req);

    if (token) {
      req.customer = await validateCustomerFromToken(token) || undefined;
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware: Require customer authentication
 */
export async function requireCustomerAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractCustomerToken(req);

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required to access this content',
        },
      });
      return;
    }

    const customer = await validateCustomerFromToken(token);

    if (!customer) {
      // Clear invalid cookie
      res.clearCookie('customer_session', { path: '/' });
      res.status(401).json({
        success: false,
        error: {
          code: 'SESSION_EXPIRED',
          message: 'Session expired, please sign in again',
        },
      });
      return;
    }

    req.customer = customer;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware factory: Enforce content gate for canvas
 *
 * @param canvasIdParam - Name of the route param containing canvas ID (default: 'canvasId')
 * @param widgetIdParam - Name of the route param containing widget ID (optional)
 */
export function enforceCanvasGate(
  canvasIdParam = 'canvasId',
  widgetIdParam?: string
) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const canvasId = req.params[canvasIdParam];
      const widgetId = widgetIdParam ? req.params[widgetIdParam] : null;

      if (!canvasId) {
        throw new AppError('Canvas ID required', 400);
      }

      // Attach customer if not already attached
      if (!req.customer) {
        const token = extractCustomerToken(req);
        if (token) {
          req.customer = await validateCustomerFromToken(token) || undefined;
        }
      }

      // Check gates
      const result = await checkGates(canvasId, widgetId, req.customer || null);
      req.gateResult = result;

      if (!result.allowed) {
        const statusCode = result.reason === 'auth_required' ? 401 : 403;
        const errorMessages: Record<string, string> = {
          auth_required: 'Authentication required to access this content',
          subscription_required: 'Active subscription required to access this content',
          purchase_required: 'Purchase required to access this content',
          expired: 'Access has expired',
        };

        logger.info({
          canvasId,
          widgetId,
          reason: result.reason,
          customerId: req.customer?.id,
        }, 'Gate check failed');

        res.status(statusCode).json({
          success: false,
          error: {
            code: `GATE_${result.reason?.toUpperCase()}`,
            message: errorMessages[result.reason || 'auth_required'],
            gateId: result.gateId,
            productId: result.productId,
          },
        });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Middleware factory: Enforce product purchase gate
 *
 * @param productIdParam - Name of the route param containing product ID (default: 'productId')
 */
export function enforceProductGate(productIdParam = 'productId') {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const productId = req.params[productIdParam];

      if (!productId) {
        throw new AppError('Product ID required', 400);
      }

      // Get product to check if it requires purchase
      const product = await db.canvasProduct.findUnique({
        where: { id: productId },
        include: { canvas: true },
      });

      if (!product) {
        throw new AppError('Product not found', 404);
      }

      // Free products don't need gate enforcement
      if (product.priceCents === 0) {
        next();
        return;
      }

      // Attach customer if not already attached
      if (!req.customer) {
        const token = extractCustomerToken(req);
        if (token) {
          req.customer = await validateCustomerFromToken(token) || undefined;
        }
      }

      if (!req.customer) {
        res.status(401).json({
          success: false,
          error: {
            code: 'AUTH_REQUIRED',
            message: 'Authentication required to access this content',
          },
        });
        return;
      }

      // Check if customer has purchased this product
      const hasPurchasedProduct = await hasPurchased(req.customer.id, productId);

      if (!hasPurchasedProduct) {
        logger.info({
          productId,
          customerId: req.customer.id,
        }, 'Product gate check failed - purchase required');

        res.status(403).json({
          success: false,
          error: {
            code: 'PURCHASE_REQUIRED',
            message: 'Purchase required to access this content',
            productId,
          },
        });
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Middleware: Verify customer belongs to creator
 * Must be used after attachCustomer or requireCustomerAuth
 */
export function requireCreatorCustomer(creatorIdParam = 'creatorId') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const creatorId = req.params[creatorIdParam] || req.body?.creatorId;

    if (!req.customer) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTH_REQUIRED',
          message: 'Authentication required',
        },
      });
      return;
    }

    if (req.customer.creatorId !== creatorId) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied to this creator\'s content',
        },
      });
      return;
    }

    next();
  };
}

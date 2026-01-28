/**
 * StickerNest v4 - Store Routes
 *
 * Public-facing marketplace API for the standalone store experience.
 * These routes are optimized for the /store/* frontend pages.
 */

import { Router } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth.middleware.js';
import { browseLimiter, createLimiter } from '../middleware/rateLimit.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import { marketplaceItemsService } from '../services/marketplace-items.service.js';
import { marketplacePurchaseService } from '../services/marketplace-purchase.service.js';
import { marketplaceDiscoveryService } from '../services/marketplace-discovery.service.js';
import { getEmbedTokenService } from '../services/embed-token.service.js';
import type { MarketplaceItemListQuery } from '../schemas/marketplace-items.schema.js';
import Stripe from 'stripe';

const router = Router();

// Initialize Stripe (lazy load to allow optional usage)
let stripe: Stripe | null = null;
const getStripe = () => {
  if (!stripe && process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2025-12-15.clover' as Stripe.LatestApiVersion,
    });
  }
  return stripe;
};

// Rate limiter for checkout
const checkoutLimiter = createLimiter(60 * 1000, 10, 'Too many checkout attempts');

// =============================================================================
// PUBLIC CATALOG ROUTES
// =============================================================================

/**
 * @route GET /api/store/featured
 * @desc Get featured pipelines for landing page
 * @access Public
 */
router.get('/featured', browseLimiter, asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit as string) || 6;

  const items = await marketplaceItemsService.getFeatured('pipeline');

  // Transform to store product format
  const products = items.slice(0, limit).map(item => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
    tagline: item.shortDescription || item.description?.substring(0, 100),
    description: item.description,
    thumbnailUrl: item.thumbnailUrl,
    previewImages: item.previewUrls || [],
    category: item.category,
    tags: item.tags || [],
    price: item.oneTimePrice || 0,
    currency: 'USD',
    priceMonthly: item.monthlyPrice,
    priceYearly: item.yearlyPrice,
    isFree: item.isFree,
    isFeatured: item.isFeatured,
    rating: item.rating,
    ratingCount: item.ratingCount,
    downloadCount: item.downloads,
    creator: item.author,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }));

  res.json({
    success: true,
    data: products,
  });
}));

/**
 * @route GET /api/store/catalog
 * @desc Get paginated catalog with filters
 * @access Public
 */
router.get('/catalog', browseLimiter, asyncHandler(async (req, res) => {
  const sortMap: Record<string, 'popular' | 'recent' | 'rating' | 'price' | 'downloads'> = {
    'popular': 'popular',
    'newest': 'recent',
    'price_asc': 'price',
    'price_desc': 'price',
  };
  const sortOrderMap: Record<string, 'asc' | 'desc'> = {
    'price_asc': 'asc',
    'price_desc': 'desc',
  };
  const sortParam = (req.query.sort as string) || 'popular';

  const query: MarketplaceItemListQuery = {
    itemType: 'pipeline',
    search: req.query.search as string,
    category: req.query.category as string,
    minPrice: req.query.minPrice ? parseFloat(req.query.minPrice as string) : undefined,
    maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice as string) : undefined,
    sortBy: sortMap[sortParam] || 'popular',
    sortOrder: sortOrderMap[sortParam] || 'desc',
    page: parseInt(req.query.page as string) || 1,
    pageSize: parseInt(req.query.pageSize as string) || 20,
  };

  // Handle price filter shortcuts
  if (req.query.priceFilter === 'free') {
    query.maxPrice = 0;
  } else if (req.query.priceFilter === 'paid') {
    query.minPrice = 0.01;
  }

  const result = await marketplaceItemsService.list(query);

  // Transform to store product format
  const products = result.items.map(item => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
    tagline: item.shortDescription || item.description?.substring(0, 100),
    description: item.description,
    thumbnailUrl: item.thumbnailUrl,
    previewImages: item.previewUrls || [],
    category: item.category,
    tags: item.tags || [],
    price: item.oneTimePrice || 0,
    currency: 'USD',
    priceMonthly: item.monthlyPrice,
    priceYearly: item.yearlyPrice,
    isFree: item.isFree,
    isFeatured: item.isFeatured,
    rating: item.rating,
    ratingCount: item.ratingCount,
    downloadCount: item.downloads,
    creator: item.author,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }));

  res.json({
    success: true,
    data: products,
    pagination: result.pagination,
  });
}));

/**
 * @route GET /api/store/categories
 * @desc Get available categories with counts
 * @access Public
 */
router.get('/categories', browseLimiter, asyncHandler(async (_req, res) => {
  const categories = await db.marketplaceItem.groupBy({
    by: ['category'],
    where: {
      itemType: 'pipeline',
      isPublished: true,
    },
    _count: true,
  });

  const categoryList = categories
    .filter(c => c.category)
    .map(c => ({
      slug: c.category!.toLowerCase().replace(/\s+/g, '-'),
      name: c.category!,
      count: c._count,
    }));

  res.json({
    success: true,
    data: categoryList,
  });
}));

/**
 * @route GET /api/store/products/:slug
 * @desc Get product detail by slug
 * @access Public
 */
router.get('/products/:slug', browseLimiter, asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const item = await marketplaceItemsService.getBySlugOrId(slug);

  if (!item || item.itemType !== 'pipeline') {
    res.status(404).json({
      success: false,
      error: 'Product not found',
    });
    return;
  }

  // Get related items
  const related = await marketplaceDiscoveryService.getRelated(item.id, 4);

  // Extract extended data from metadata
  const metadata = (item.metadata as Record<string, unknown>) || {};

  // Transform to detailed product format
  const product = {
    id: item.id,
    slug: item.slug,
    name: item.name,
    tagline: item.shortDescription || item.description?.substring(0, 100),
    description: item.description,
    thumbnailUrl: item.thumbnailUrl,
    previewImages: item.previewUrls || [],
    previewVideo: item.previewVideo,
    category: item.category,
    tags: item.tags || [],
    price: item.oneTimePrice || 0,
    currency: 'USD',
    priceMonthly: item.monthlyPrice,
    priceYearly: item.yearlyPrice,
    isFree: item.isFree,
    isFeatured: item.isFeatured,
    rating: item.rating,
    ratingCount: item.ratingCount,
    downloadCount: item.downloads,
    creator: item.author,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    // Pipeline-specific data from metadata
    pipelineDefinition: metadata.pipelineDefinition || null,
    widgets: (metadata.widgetDefinition as Record<string, unknown>)?.widgets || [],
    features: metadata.features || [],
    changelog: metadata.changelog || [],
    supportUrl: metadata.supportUrl || null,
    documentationUrl: metadata.documentationUrl || null,
    // Demo data for try-before-buy
    hasDemoData: !!metadata.demoData,
  };

  res.json({
    success: true,
    data: product,
    related: related.map(r => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      thumbnailUrl: r.thumbnailUrl,
      price: r.oneTimePrice || 0,
      rating: r.rating,
    })),
  });
}));

/**
 * @route GET /api/store/products/:slug/demo-data
 * @desc Get demo data for a product (for try-before-buy)
 * @access Public
 */
router.get('/products/:slug/demo-data', browseLimiter, asyncHandler(async (req, res) => {
  const { slug } = req.params;

  const item = await db.marketplaceItem.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
      isPublished: true,
    },
    select: {
      id: true,
      metadata: true,
    },
  });

  if (!item) {
    res.status(404).json({
      success: false,
      error: 'Product not found',
    });
    return;
  }

  const metadata = (item.metadata as Record<string, unknown>) || {};
  res.json({
    success: true,
    data: {
      demoData: (metadata.demoData as Record<string, unknown>) || {},
      pipelineDefinition: metadata.pipelineDefinition || null,
    },
  });
}));

// =============================================================================
// CHECKOUT ROUTES
// =============================================================================

/**
 * @route POST /api/store/checkout
 * @desc Create a Stripe checkout session for a product
 * @access Public (email required) or Private
 */
router.post('/checkout', checkoutLimiter, optionalAuth, asyncHandler(async (req, res) => {
  const { productId, purchaseType = 'one_time', email } = req.body;
  const userId = req.user?.userId;

  if (!productId) {
    res.status(400).json({
      success: false,
      error: 'Product ID is required',
    });
    return;
  }

  // Get the product
  const item = await db.marketplaceItem.findUnique({
    where: { id: productId },
  });

  if (!item) {
    res.status(404).json({
      success: false,
      error: 'Product not found',
    });
    return;
  }

  // Handle free products
  if (item.isFree || item.oneTimePrice === 0) {
    if (!userId) {
      res.status(401).json({
        success: false,
        error: 'Authentication required for free products',
      });
      return;
    }

    // Create purchase directly for free items
    const purchase = await marketplacePurchaseService.createFreePurchase(userId, item.id);

    res.json({
      success: true,
      data: {
        type: 'free',
        purchaseId: purchase.id,
        redirectUrl: `/store/checkout/success?session_id=free_${purchase.id}`,
      },
    });
    return;
  }

  // Paid products require Stripe
  const stripeInstance = getStripe();
  if (!stripeInstance) {
    res.status(503).json({
      success: false,
      error: 'Payment processing not configured',
    });
    return;
  }

  // Determine price based on purchase type
  let priceAmount = item.oneTimePrice || 0;
  let mode: 'payment' | 'subscription' = 'payment';

  if (purchaseType === 'monthly' && item.monthlyPrice) {
    priceAmount = item.monthlyPrice;
    mode = 'subscription';
  } else if (purchaseType === 'yearly' && item.yearlyPrice) {
    priceAmount = item.yearlyPrice;
    mode = 'subscription';
  }

  // Create Stripe checkout session
  const baseUrl = process.env.APP_URL || 'http://localhost:5173';
  const sessionParams: Stripe.Checkout.SessionCreateParams = {
    mode,
    payment_method_types: ['card'],
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: item.name,
            description: item.shortDescription || item.description?.substring(0, 500) || '',
            images: item.thumbnailUrl ? [item.thumbnailUrl] : [],
          },
          unit_amount: Math.round(priceAmount * 100),
          ...(mode === 'subscription' && {
            recurring: {
              interval: purchaseType === 'monthly' ? 'month' : 'year',
            },
          }),
        },
        quantity: 1,
      },
    ],
    success_url: `${baseUrl}/store/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/store/checkout/cancel?product=${item.slug}`,
    metadata: {
      productId: item.id,
      productSlug: item.slug,
      purchaseType,
      userId: userId || '',
      customerEmail: email || '',
    },
  };

  // Add customer email if provided
  if (email) {
    sessionParams.customer_email = email;
  }

  // Note: Creator Stripe connect is not yet implemented
  // The creatorId field doesn't exist in the current schema

  try {
    const session = await stripeInstance.checkout.sessions.create(sessionParams);

    res.json({
      success: true,
      data: {
        type: 'stripe',
        sessionId: session.id,
        url: session.url,
      },
    });
  } catch (error) {
    log.error('[Store] Failed to create checkout session:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to create checkout session',
    });
  }
}));

/**
 * @route GET /api/store/checkout/session/:sessionId
 * @desc Get checkout session details (for success page)
 * @access Public
 */
router.get('/checkout/session/:sessionId', asyncHandler(async (req, res) => {
  const { sessionId } = req.params;

  // Handle free purchases
  if (sessionId.startsWith('free_')) {
    const purchaseId = sessionId.replace('free_', '');
    const purchase = await db.marketplacePurchase.findUnique({
      where: { id: purchaseId },
      include: {
        item: {
          select: {
            id: true,
            slug: true,
            name: true,
            thumbnailUrl: true,
            oneTimePrice: true,
          },
        },
      },
    });

    if (!purchase) {
      res.status(404).json({
        success: false,
        error: 'Purchase not found',
      });
      return;
    }

    res.json({
      success: true,
      data: {
        product: {
          id: purchase.item.id,
          slug: purchase.item.slug,
          name: purchase.item.name,
          thumbnailUrl: purchase.item.thumbnailUrl,
          price: purchase.item.oneTimePrice || 0,
        },
        purchaseId: purchase.id,
        status: 'completed',
      },
    });
    return;
  }

  // Handle Stripe sessions
  const stripeInstance = getStripe();
  if (!stripeInstance) {
    res.status(503).json({
      success: false,
      error: 'Payment processing not configured',
    });
    return;
  }

  try {
    const session = await stripeInstance.checkout.sessions.retrieve(sessionId);

    // Get the purchase record - use payment intent ID since that's what we store
    const paymentIntentId = typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id;

    const purchase = paymentIntentId ? await db.marketplacePurchase.findFirst({
      where: {
        stripePaymentIntentId: paymentIntentId,
      },
      include: {
        item: {
          select: {
            id: true,
            slug: true,
            name: true,
            thumbnailUrl: true,
            oneTimePrice: true,
          },
        },
      },
    }) : null;

    res.json({
      success: true,
      data: {
        product: purchase ? {
          id: purchase.item.id,
          slug: purchase.item.slug,
          name: purchase.item.name,
          thumbnailUrl: purchase.item.thumbnailUrl,
          price: purchase.item.oneTimePrice || 0,
        } : {
          id: session.metadata?.productId,
          slug: session.metadata?.productSlug,
          name: session.line_items?.data[0]?.description || 'Product',
        },
        purchaseId: purchase?.id,
        status: session.payment_status,
        customerEmail: session.customer_email,
      },
    });
  } catch (error) {
    log.error('[Store] Failed to retrieve checkout session:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve checkout session',
    });
  }
}));

// =============================================================================
// LIBRARY ROUTES (Authenticated)
// =============================================================================

/**
 * @route GET /api/store/library
 * @desc Get user's purchased products
 * @access Private
 */
router.get('/library', authenticate, asyncHandler(async (req, res) => {
  const userId = req.user!.userId;
  const embedTokenService = getEmbedTokenService();

  const purchases = await db.marketplacePurchase.findMany({
    where: {
      userId,
      status: 'active',
    },
    include: {
      item: {
        select: {
          id: true,
          slug: true,
          name: true,
          shortDescription: true,
          thumbnailUrl: true,
          oneTimePrice: true,
          widgetId: true,
        },
      },
    },
    orderBy: { purchasedAt: 'desc' },
  });

  // Map purchases to response format with embed tokens
  const purchasesWithTokens = await Promise.all(
    purchases.map(async (purchase) => {
      // Get or create embed token for this purchase
      let tokens = await embedTokenService.getTokensForPurchase(purchase.id);

      // Auto-generate token if none exists
      if (tokens.length === 0 && purchase.item.widgetId) {
        const newToken = await embedTokenService.generatePurchaseToken({
          purchaseId: purchase.id,
          purchaserId: userId,
          widgetId: purchase.item.widgetId,
          marketplaceItemId: purchase.item.id,
          mode: 'view',
        });
        tokens = [{
          id: newToken.id,
          token: newToken.token,
          widgetId: newToken.widgetId,
          mode: newToken.mode,
          expiresAt: newToken.expiresAt,
          createdAt: newToken.createdAt,
        }] as any;
      }

      const primaryToken = tokens[0] || null;

      return {
        id: purchase.id,
        status: purchase.status,
        purchasedAt: purchase.purchasedAt,
        product: {
          id: purchase.item.id,
          slug: purchase.item.slug,
          name: purchase.item.name,
          tagline: purchase.item.shortDescription,
          thumbnailUrl: purchase.item.thumbnailUrl,
          price: purchase.item.oneTimePrice || 0,
        },
        embedToken: primaryToken
          ? {
              id: primaryToken.id,
              token: primaryToken.token,
              widgetId: primaryToken.widgetId,
              mode: primaryToken.mode,
            }
          : null,
      };
    })
  );

  res.json({
    success: true,
    data: purchasesWithTokens,
  });
}));

/**
 * @route GET /api/store/library/:slug
 * @desc Get a specific purchased product with embed token
 * @access Private
 */
router.get('/library/:slug', authenticate, asyncHandler(async (req, res) => {
  const userId = req.user!.userId;
  const { slug } = req.params;
  const embedTokenService = getEmbedTokenService();

  // Find the item first
  const item = await db.marketplaceItem.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
    },
    select: { id: true, widgetId: true },
  });

  if (!item) {
    res.status(404).json({
      success: false,
      error: 'Product not found',
    });
    return;
  }

  // Find the purchase
  const purchase = await db.marketplacePurchase.findFirst({
    where: {
      userId,
      itemId: item.id,
      status: 'active',
    },
    include: {
      item: {
        select: {
          id: true,
          slug: true,
          name: true,
          shortDescription: true,
          description: true,
          thumbnailUrl: true,
          oneTimePrice: true,
          metadata: true,
          widgetId: true,
        },
      },
    },
  });

  if (!purchase) {
    res.status(404).json({
      success: false,
      error: 'You do not own this product',
    });
    return;
  }

  // Get or create embed token for this purchase
  let tokens = await embedTokenService.getTokensForPurchase(purchase.id);

  // Auto-generate token if none exists
  if (tokens.length === 0 && purchase.item.widgetId) {
    const newToken = await embedTokenService.generatePurchaseToken({
      purchaseId: purchase.id,
      purchaserId: userId,
      widgetId: purchase.item.widgetId,
      marketplaceItemId: purchase.item.id,
      mode: 'view',
    });
    tokens = [{
      id: newToken.id,
      token: newToken.token,
      widgetId: newToken.widgetId,
      mode: newToken.mode,
      allowedOrigins: [],
      showBranding: true,
      theme: 'dark',
      expiresAt: newToken.expiresAt,
      createdAt: newToken.createdAt,
    }] as any;
  }

  const primaryToken = tokens[0] || null;
  const purchaseMetadata = (purchase.item.metadata as Record<string, unknown>) || {};

  res.json({
    success: true,
    data: {
      id: purchase.id,
      status: purchase.status,
      purchasedAt: purchase.purchasedAt,
      product: {
        id: purchase.item.id,
        slug: purchase.item.slug,
        name: purchase.item.name,
        tagline: purchase.item.shortDescription,
        description: purchase.item.description,
        thumbnailUrl: purchase.item.thumbnailUrl,
        price: purchase.item.oneTimePrice || 0,
        pipelineDefinition: purchaseMetadata.pipelineDefinition || null,
      },
      embedToken: primaryToken
        ? {
            id: primaryToken.id,
            token: primaryToken.token,
            widgetId: primaryToken.widgetId,
            mode: primaryToken.mode,
            allowedOrigins: primaryToken.allowedOrigins || [],
            showBranding: primaryToken.showBranding ?? true,
            theme: primaryToken.theme || 'dark',
          }
        : null,
    },
  });
}));

/**
 * @route PUT /api/store/embed-tokens/:tokenId
 * @desc Update embed token settings
 * @access Private
 */
router.put('/embed-tokens/:tokenId', authenticate, asyncHandler(async (req, res) => {
  const userId = req.user!.userId;
  const { tokenId } = req.params;
  const { allowedOrigins, mode, showBranding, theme } = req.body;
  const embedTokenService = getEmbedTokenService();

  // Get the token to verify ownership
  const token = await embedTokenService.getToken(tokenId);

  if (!token) {
    res.status(404).json({
      success: false,
      error: 'Token not found',
    });
    return;
  }

  // Verify user owns this token
  if (token.purchaserId !== userId && token.creatorId !== userId) {
    res.status(403).json({
      success: false,
      error: 'You do not have permission to modify this token',
    });
    return;
  }

  // Update the token
  const updatedToken = await embedTokenService.updateToken(tokenId, {
    allowedOrigins: allowedOrigins,
    mode: mode,
    showBranding: showBranding,
    theme: theme,
  });

  if (!updatedToken) {
    res.status(500).json({
      success: false,
      error: 'Failed to update token',
    });
    return;
  }

  res.json({
    success: true,
    data: {
      id: updatedToken.id,
      token: updatedToken.token,
      widgetId: updatedToken.widgetId,
      mode: updatedToken.mode,
      allowedOrigins: updatedToken.allowedOrigins,
      showBranding: updatedToken.showBranding,
      theme: updatedToken.theme,
    },
  });
}));

export default router;

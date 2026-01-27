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
import { embedTokenService } from '../services/embed-token.service.js';
import type { MarketplaceItemListQuery } from '../schemas/marketplace-items.schema.js';
import Stripe from 'stripe';

const router = Router();

// Initialize Stripe (lazy load to allow optional usage)
let stripe: Stripe | null = null;
const getStripe = () => {
  if (!stripe && process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2024-06-20',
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
    tagline: item.tagline || item.description?.substring(0, 100),
    description: item.description,
    thumbnailUrl: item.thumbnailUrl,
    previewImages: item.previewImages || [],
    category: item.category,
    tags: item.tags || [],
    price: item.price,
    currency: item.currency || 'USD',
    priceMonthly: item.priceMonthly,
    priceYearly: item.priceYearly,
    isFree: item.price === 0,
    isFeatured: item.isFeatured,
    rating: item.rating,
    ratingCount: item.ratingCount,
    downloadCount: item.downloadCount,
    creator: item.creator,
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
  const query: MarketplaceItemListQuery = {
    itemType: 'pipeline',
    search: req.query.search as string,
    category: req.query.category as string,
    minPrice: req.query.minPrice ? parseFloat(req.query.minPrice as string) : undefined,
    maxPrice: req.query.maxPrice ? parseFloat(req.query.maxPrice as string) : undefined,
    sort: (req.query.sort as 'popular' | 'newest' | 'price_asc' | 'price_desc') || 'popular',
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
    tagline: item.tagline || item.description?.substring(0, 100),
    description: item.description,
    thumbnailUrl: item.thumbnailUrl,
    previewImages: item.previewImages || [],
    category: item.category,
    tags: item.tags || [],
    price: item.price,
    currency: item.currency || 'USD',
    priceMonthly: item.priceMonthly,
    priceYearly: item.priceYearly,
    isFree: item.price === 0,
    isFeatured: item.isFeatured,
    rating: item.rating,
    ratingCount: item.ratingCount,
    downloadCount: item.downloadCount,
    creator: item.creator,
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
      status: 'published',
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

  // Transform to detailed product format
  const product = {
    id: item.id,
    slug: item.slug,
    name: item.name,
    tagline: item.tagline || item.description?.substring(0, 100),
    description: item.description,
    thumbnailUrl: item.thumbnailUrl,
    previewImages: item.previewImages || [],
    previewVideo: item.previewVideo,
    category: item.category,
    tags: item.tags || [],
    price: item.price,
    currency: item.currency || 'USD',
    priceMonthly: item.priceMonthly,
    priceYearly: item.priceYearly,
    isFree: item.price === 0,
    isFeatured: item.isFeatured,
    rating: item.rating,
    ratingCount: item.ratingCount,
    downloadCount: item.downloadCount,
    creator: item.creator,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    // Pipeline-specific data
    pipelineDefinition: item.pipelineDefinition,
    widgets: item.widgetDefinition?.widgets || [],
    features: item.features || [],
    changelog: item.changelog || [],
    supportUrl: item.supportUrl,
    documentationUrl: item.documentationUrl,
    // Demo data for try-before-buy
    hasDemoData: !!(item as any).demoData,
  };

  res.json({
    success: true,
    data: product,
    related: related.map(r => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      thumbnailUrl: r.thumbnailUrl,
      price: r.price,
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
      status: 'published',
    },
    select: {
      id: true,
      demoData: true,
      pipelineDefinition: true,
    },
  });

  if (!item) {
    res.status(404).json({
      success: false,
      error: 'Product not found',
    });
    return;
  }

  res.json({
    success: true,
    data: {
      demoData: (item.demoData as Record<string, unknown>) || {},
      pipelineDefinition: item.pipelineDefinition,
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
    include: {
      creator: {
        select: { id: true, displayName: true, stripeAccountId: true },
      },
    },
  });

  if (!item) {
    res.status(404).json({
      success: false,
      error: 'Product not found',
    });
    return;
  }

  // Handle free products
  if (item.price === 0) {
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
  let priceAmount = item.price;
  let mode: 'payment' | 'subscription' = 'payment';

  if (purchaseType === 'monthly' && item.priceMonthly) {
    priceAmount = item.priceMonthly;
    mode = 'subscription';
  } else if (purchaseType === 'yearly' && item.priceYearly) {
    priceAmount = item.priceYearly;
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
          currency: item.currency?.toLowerCase() || 'usd',
          product_data: {
            name: item.name,
            description: item.tagline || item.description?.substring(0, 500),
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

  // Connect payment to creator's Stripe account if they have one (for 85/15 split)
  if (item.creator?.stripeAccountId) {
    const platformFee = Math.round(priceAmount * 100 * 0.15); // 15% platform fee
    sessionParams.payment_intent_data = {
      application_fee_amount: platformFee,
      transfer_data: {
        destination: item.creator.stripeAccountId,
      },
    };
  }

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
            price: true,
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
          price: purchase.item.price,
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

    // Get the purchase record
    const purchase = await db.marketplacePurchase.findFirst({
      where: {
        stripeCheckoutSessionId: sessionId,
      },
      include: {
        item: {
          select: {
            id: true,
            slug: true,
            name: true,
            thumbnailUrl: true,
            price: true,
          },
        },
      },
    });

    res.json({
      success: true,
      data: {
        product: purchase ? {
          id: purchase.item.id,
          slug: purchase.item.slug,
          name: purchase.item.name,
          thumbnailUrl: purchase.item.thumbnailUrl,
          price: purchase.item.price,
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
          tagline: true,
          thumbnailUrl: true,
          price: true,
          creator: {
            select: { id: true, displayName: true },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  // Get embed tokens for each purchase
  const purchasesWithTokens = await Promise.all(
    purchases.map(async (purchase) => {
      const tokens = await db.widgetEmbedToken.findMany({
        where: {
          purchaseId: purchase.id,
          isActive: true,
        },
        select: {
          id: true,
          token: true,
          viewCount: true,
          interactionCount: true,
          allowedOrigins: true,
          theme: true,
          showBranding: true,
          createdAt: true,
        },
        take: 1,
      });

      return {
        id: purchase.id,
        status: purchase.status,
        purchasedAt: purchase.createdAt,
        product: {
          id: purchase.item.id,
          slug: purchase.item.slug,
          name: purchase.item.name,
          tagline: purchase.item.tagline,
          thumbnailUrl: purchase.item.thumbnailUrl,
          price: purchase.item.price,
          creator: purchase.item.creator,
        },
        embedToken: tokens[0] ? {
          id: tokens[0].id,
          token: tokens[0].token,
          viewCount: tokens[0].viewCount,
          interactionCount: tokens[0].interactionCount,
          allowedOrigins: tokens[0].allowedOrigins,
          theme: tokens[0].theme || 'system',
          showBranding: tokens[0].showBranding ?? true,
        } : null,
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

  // Find the item first
  const item = await db.marketplaceItem.findFirst({
    where: {
      OR: [{ slug }, { id: slug }],
    },
    select: { id: true },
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
          tagline: true,
          description: true,
          thumbnailUrl: true,
          price: true,
          pipelineDefinition: true,
          creator: {
            select: { id: true, displayName: true },
          },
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

  // Get or create embed token
  let embedToken = await db.widgetEmbedToken.findFirst({
    where: {
      purchaseId: purchase.id,
      isActive: true,
    },
  });

  if (!embedToken) {
    // Create a new token
    embedToken = await embedTokenService.generatePurchaseToken({
      purchaseId: purchase.id,
      purchaserId: userId,
      widgetId: purchase.item.id,
      marketplaceItemId: purchase.itemId,
      mode: 'full',
    });
  }

  res.json({
    success: true,
    data: {
      id: purchase.id,
      status: purchase.status,
      purchasedAt: purchase.createdAt,
      product: {
        id: purchase.item.id,
        slug: purchase.item.slug,
        name: purchase.item.name,
        tagline: purchase.item.tagline,
        description: purchase.item.description,
        thumbnailUrl: purchase.item.thumbnailUrl,
        price: purchase.item.price,
        pipelineDefinition: purchase.item.pipelineDefinition,
        creator: purchase.item.creator,
      },
      embedToken: {
        id: embedToken.id,
        token: embedToken.token,
        viewCount: embedToken.viewCount,
        interactionCount: embedToken.interactionCount || 0,
        allowedOrigins: embedToken.allowedOrigins,
        theme: embedToken.theme || 'system',
        showBranding: embedToken.showBranding ?? true,
      },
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
  const { theme, showBranding, allowedOrigins } = req.body;

  // Verify ownership
  const token = await db.widgetEmbedToken.findFirst({
    where: {
      id: tokenId,
      purchaserId: userId,
    },
  });

  if (!token) {
    res.status(404).json({
      success: false,
      error: 'Token not found',
    });
    return;
  }

  // Update token
  const updatedToken = await db.widgetEmbedToken.update({
    where: { id: tokenId },
    data: {
      ...(theme !== undefined && { theme }),
      ...(showBranding !== undefined && { showBranding }),
      ...(allowedOrigins !== undefined && { allowedOrigins }),
    },
  });

  res.json({
    success: true,
    data: {
      id: updatedToken.id,
      token: updatedToken.token,
      viewCount: updatedToken.viewCount,
      interactionCount: updatedToken.interactionCount || 0,
      allowedOrigins: updatedToken.allowedOrigins,
      theme: updatedToken.theme || 'system',
      showBranding: updatedToken.showBranding ?? true,
    },
  });
}));

export default router;

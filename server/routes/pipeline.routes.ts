/**
 * StickerNest v4 - Pipeline Product Routes
 *
 * Server routes for embeddable, sellable pipeline products.
 * Handles pipeline CRUD, sessions, embedding, and purchases.
 */

import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { db } from '../db/client.js';
import { authenticate, optionalAuth } from '../middleware/auth.middleware.js';
import { NotFoundError, AuthorizationError, ValidationError } from '../utils/AppErrors.js';
import { log } from '../utils/logger.js';
import { hasEntitlement, getEntitlements } from '../core/entitlements/index.js';
import {
  getOrCreateCustomer,
  createPipelinePurchaseCheckout,
  isStripeConfigured,
} from '../payments/stripe.js';
import type { Prisma } from '@prisma/client';

const router = Router();

// ============================================================================
// TYPES
// ============================================================================

interface CreatePipelineProductBody {
  name: string;
  slug: string;
  tagline?: string;
  description?: string;
  definition: Record<string, unknown>;
  category?: string;
  tags?: string[];
  isFree?: boolean;
  oneTimePrice?: number;
  allowAnonymousUse?: boolean;
  persistAnonymousState?: boolean;
  requiresPurchase?: boolean;
}

interface UpdatePipelineProductBody {
  name?: string;
  tagline?: string;
  description?: string;
  definition?: Record<string, unknown>;
  category?: string;
  tags?: string[];
  isFree?: boolean;
  oneTimePrice?: number;
  allowAnonymousUse?: boolean;
  persistAnonymousState?: boolean;
  requiresPurchase?: boolean;
  isPublished?: boolean;
  defaultTheme?: string;
  showBranding?: boolean;
}

interface SaveSessionStateBody {
  widgetStates: Record<string, Record<string, unknown>>;
  metadata?: {
    interactionCount?: number;
    totalTimeSpent?: number;
    completedMilestones?: string[];
    customData?: Record<string, unknown>;
  };
}

interface CreateEmbedTokenBody {
  allowedOrigins?: string[];
  theme?: string;
  showBranding?: boolean;
  allowStateSync?: boolean;
  allowAnonymous?: boolean;
  forceAuth?: boolean;
  expiresIn?: number;
  label?: string;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate a secure embed token for pipelines
 */
function generatePipelineEmbedToken(): string {
  return `pipe_${crypto.randomBytes(24).toString('base64url')}`;
}

/**
 * Generate a license key for purchases
 */
function generateLicenseKey(): string {
  return `LIC-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * Validate slug format
 */
function isValidSlug(slug: string): boolean {
  return /^[a-z0-9-]+$/.test(slug) && slug.length >= 3 && slug.length <= 100;
}

/**
 * Check if an origin is allowed
 */
function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]): boolean {
  if (allowedOrigins.length === 0) return true;
  if (!origin) return false;

  return allowedOrigins.some(allowed => {
    if (allowed.startsWith('*.')) {
      const domain = allowed.slice(2);
      return origin.endsWith(domain) || origin === domain.replace(/^\./, '');
    }
    return origin === allowed || origin === `https://${allowed}` || origin === `http://${allowed}`;
  });
}

/**
 * Get or create anonymous session
 */
async function getOrCreateSession(
  productId: string,
  userId?: string,
  anonymousId?: string,
  embedOrigin?: string
) {
  // Try to find existing session
  const whereClause = userId
    ? { productId, userId }
    : anonymousId
    ? { productId, anonymousId }
    : null;

  if (whereClause) {
    const existing = await db.pipelineSession.findFirst({
      where: whereClause
    });

    if (existing) {
      // Update last active
      await db.pipelineSession.update({
        where: { id: existing.id },
        data: { lastActiveAt: new Date() }
      });
      return existing;
    }
  }

  // Create new session
  return db.pipelineSession.create({
    data: {
      productId,
      userId,
      anonymousId,
      embedOrigin,
      state: {},
      widgetStates: {},
      isActive: true
    }
  });
}

// ============================================================================
// PIPELINE PRODUCT CRUD ROUTES
// ============================================================================

/**
 * POST /api/pipelines
 * Create a new pipeline product (requires authentication)
 */
router.post('/', authenticate, async (req: Request, res: Response) => {
  try {
    const creatorId = req.user!.userId;
    const {
      name,
      slug,
      tagline,
      description,
      definition,
      category = 'productivity',
      tags = [],
      isFree = true,
      oneTimePrice,
      allowAnonymousUse = true,
      persistAnonymousState = true,
      requiresPurchase = false
    } = req.body as CreatePipelineProductBody;

    // Validate required fields
    if (!name || !slug || !definition) {
      return res.status(400).json({
        success: false,
        error: 'Name, slug, and definition are required'
      });
    }

    // Validate slug format
    if (!isValidSlug(slug)) {
      return res.status(400).json({
        success: false,
        error: 'Slug must be lowercase alphanumeric with hyphens, 3-100 characters'
      });
    }

    // Check slug uniqueness
    const existingSlug = await db.pipelineProduct.findUnique({
      where: { slug }
    });

    if (existingSlug) {
      return res.status(409).json({
        success: false,
        error: 'Slug already exists'
      });
    }

    // Create the pipeline product
    const product = await db.pipelineProduct.create({
      data: {
        creatorId,
        slug,
        name,
        tagline,
        description,
        definition: definition as Prisma.InputJsonValue,
        category,
        tags,
        isFree,
        oneTimePrice,
        allowAnonymousUse,
        persistAnonymousState,
        requiresPurchase
      }
    });

    // Create initial version
    await db.pipelineProductVersion.create({
      data: {
        productId: product.id,
        version: '1.0.0',
        definition: definition as Prisma.InputJsonValue,
        changelog: 'Initial release'
      }
    });

    log.info(`[Pipeline] Created pipeline product: ${product.id} (${slug})`);

    res.status(201).json({
      success: true,
      product: {
        id: product.id,
        slug: product.slug,
        name: product.name,
        tagline: product.tagline,
        createdAt: product.createdAt.toISOString()
      }
    });

  } catch (error) {
    log.error('[Pipeline] Create error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to create pipeline product'
    });
  }
});

/**
 * GET /api/pipelines
 * List pipeline products (optionally filtered)
 */
router.get('/', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { category, featured, creator, limit = '20', offset = '0' } = req.query;
    const userId = req.user?.userId;

    const where: Prisma.PipelineProductWhereInput = {
      isPublished: true
    };

    if (category) {
      where.category = category as string;
    }

    if (featured === 'true') {
      where.isFeatured = true;
    }

    if (creator) {
      where.creatorId = creator as string;
    }

    // If viewing own products, include unpublished
    if (userId && creator === userId) {
      delete where.isPublished;
    }

    const [products, total] = await Promise.all([
      db.pipelineProduct.findMany({
        where,
        orderBy: [
          { isFeatured: 'desc' },
          { purchaseCount: 'desc' },
          { createdAt: 'desc' }
        ],
        take: parseInt(limit as string),
        skip: parseInt(offset as string),
        select: {
          id: true,
          slug: true,
          name: true,
          tagline: true,
          description: true,
          thumbnailUrl: true,
          category: true,
          tags: true,
          isFree: true,
          oneTimePrice: true,
          rating: true,
          ratingCount: true,
          viewCount: true,
          purchaseCount: true,
          isPublished: true,
          isFeatured: true,
          isVerified: true,
          createdAt: true
        }
      }),
      db.pipelineProduct.count({ where })
    ]);

    res.json({
      success: true,
      products,
      pagination: {
        total,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        hasMore: parseInt(offset as string) + products.length < total
      }
    });

  } catch (error) {
    log.error('[Pipeline] List error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to list pipeline products'
    });
  }
});

/**
 * GET /api/pipelines/my
 * List current user's pipeline products
 */
router.get('/my', authenticate, async (req: Request, res: Response) => {
  try {
    const creatorId = req.user!.userId;

    const products = await db.pipelineProduct.findMany({
      where: { creatorId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: {
            sessions: true,
            purchases: true,
            embedTokens: true
          }
        }
      }
    });

    res.json({
      success: true,
      products: products.map(p => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        tagline: p.tagline,
        thumbnailUrl: p.thumbnailUrl,
        category: p.category,
        isFree: p.isFree,
        oneTimePrice: p.oneTimePrice,
        isPublished: p.isPublished,
        viewCount: p.viewCount,
        purchaseCount: p.purchaseCount,
        activeUsers: p.activeUsers,
        rating: p.rating,
        createdAt: p.createdAt.toISOString(),
        stats: {
          sessions: p._count.sessions,
          purchases: p._count.purchases,
          embedTokens: p._count.embedTokens
        }
      }))
    });

  } catch (error) {
    log.error('[Pipeline] List my products error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to list your pipeline products'
    });
  }
});

/**
 * GET /api/pipelines/:slugOrId
 * Get a specific pipeline product
 */
router.get('/:slugOrId', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { slugOrId } = req.params;
    const userId = req.user?.userId;

    // Try to find by slug first, then by ID
    let product = await db.pipelineProduct.findUnique({
      where: { slug: slugOrId }
    });

    if (!product) {
      product = await db.pipelineProduct.findUnique({
        where: { id: slugOrId }
      });
    }

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    // Check if published or owner
    const isOwner = product.creatorId === userId;
    if (!product.isPublished && !isOwner) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    // Check if user has purchased - using core entitlements
    let hasPurchased = false;
    if (userId) {
      const entitlement = await hasEntitlement(userId, product.id, 'pipeline_product');
      hasPurchased = entitlement.hasAccess && entitlement.source !== 'creator';
    }

    // Increment view count (if not owner)
    if (!isOwner) {
      await db.pipelineProduct.update({
        where: { id: product.id },
        data: { viewCount: { increment: 1 } }
      });
    }

    res.json({
      success: true,
      product: {
        id: product.id,
        slug: product.slug,
        name: product.name,
        tagline: product.tagline,
        description: product.description,
        definition: product.definition,
        thumbnailUrl: product.thumbnailUrl,
        previewUrls: product.previewUrls,
        previewVideo: product.previewVideo,
        demoUrl: product.demoUrl,
        category: product.category,
        tags: product.tags,
        isFree: product.isFree,
        oneTimePrice: product.oneTimePrice,
        subscriptionBenefits: product.subscriptionBenefits,
        allowAnonymousUse: product.allowAnonymousUse,
        persistAnonymousState: product.persistAnonymousState,
        requiresPurchase: product.requiresPurchase,
        defaultTheme: product.defaultTheme,
        showBranding: product.showBranding,
        viewCount: product.viewCount,
        purchaseCount: product.purchaseCount,
        rating: product.rating,
        ratingCount: product.ratingCount,
        isPublished: product.isPublished,
        isFeatured: product.isFeatured,
        isVerified: product.isVerified,
        currentVersion: product.currentVersion,
        createdAt: product.createdAt.toISOString(),
        updatedAt: product.updatedAt.toISOString()
      },
      isOwner,
      hasPurchased,
      canUse: product.isFree || hasPurchased || isOwner || !product.requiresPurchase
    });

  } catch (error) {
    log.error('[Pipeline] Get product error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to get pipeline product'
    });
  }
});

/**
 * PATCH /api/pipelines/:id
 * Update a pipeline product (requires authentication + ownership)
 */
router.patch('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const updates = req.body as UpdatePipelineProductBody;

    // Find and verify ownership
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    if (product.creatorId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'You do not own this pipeline product'
      });
    }

    // Update the product
    const updated = await db.pipelineProduct.update({
      where: { id },
      data: {
        ...(updates.name !== undefined && { name: updates.name }),
        ...(updates.tagline !== undefined && { tagline: updates.tagline }),
        ...(updates.description !== undefined && { description: updates.description }),
        ...(updates.definition !== undefined && { definition: updates.definition as Prisma.InputJsonValue }),
        ...(updates.category !== undefined && { category: updates.category }),
        ...(updates.tags !== undefined && { tags: updates.tags }),
        ...(updates.isFree !== undefined && { isFree: updates.isFree }),
        ...(updates.oneTimePrice !== undefined && { oneTimePrice: updates.oneTimePrice }),
        ...(updates.allowAnonymousUse !== undefined && { allowAnonymousUse: updates.allowAnonymousUse }),
        ...(updates.persistAnonymousState !== undefined && { persistAnonymousState: updates.persistAnonymousState }),
        ...(updates.requiresPurchase !== undefined && { requiresPurchase: updates.requiresPurchase }),
        ...(updates.isPublished !== undefined && {
          isPublished: updates.isPublished,
          publishedAt: updates.isPublished ? new Date() : null
        }),
        ...(updates.defaultTheme !== undefined && { defaultTheme: updates.defaultTheme }),
        ...(updates.showBranding !== undefined && { showBranding: updates.showBranding })
      }
    });

    // If definition was updated, create new version
    if (updates.definition) {
      const lastVersion = await db.pipelineProductVersion.findFirst({
        where: { productId: id },
        orderBy: { createdAt: 'desc' }
      });

      // Parse and increment version
      const [major, minor, patch] = (lastVersion?.version || '1.0.0').split('.').map(Number);
      const newVersion = `${major}.${minor}.${patch + 1}`;

      await db.pipelineProductVersion.create({
        data: {
          productId: id,
          version: newVersion,
          definition: updates.definition as Prisma.InputJsonValue
        }
      });

      await db.pipelineProduct.update({
        where: { id },
        data: { currentVersion: newVersion }
      });
    }

    log.info(`[Pipeline] Updated pipeline product: ${id}`);

    res.json({
      success: true,
      product: {
        id: updated.id,
        slug: updated.slug,
        name: updated.name,
        isPublished: updated.isPublished,
        updatedAt: updated.updatedAt.toISOString()
      }
    });

  } catch (error) {
    log.error('[Pipeline] Update error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to update pipeline product'
    });
  }
});

/**
 * DELETE /api/pipelines/:id
 * Delete a pipeline product (requires authentication + ownership)
 */
router.delete('/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Find and verify ownership
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    if (product.creatorId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'You do not own this pipeline product'
      });
    }

    // Check for active purchases
    const activePurchases = await db.pipelinePurchase.count({
      where: {
        productId: id,
        status: 'active'
      }
    });

    if (activePurchases > 0) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete pipeline with active purchases. Unpublish it instead.'
      });
    }

    // Delete the product (cascades to versions, sessions, tokens)
    await db.pipelineProduct.delete({
      where: { id }
    });

    log.info(`[Pipeline] Deleted pipeline product: ${id}`);

    res.json({
      success: true,
      message: 'Pipeline product deleted successfully'
    });

  } catch (error) {
    log.error('[Pipeline] Delete error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete pipeline product'
    });
  }
});

// ============================================================================
// SESSION ROUTES
// ============================================================================

/**
 * POST /api/pipelines/:slugOrId/session
 * Create or get a session for a pipeline
 */
router.post('/:slugOrId/session', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { slugOrId } = req.params;
    const { anonymousId } = req.body;
    const userId = req.user?.userId;
    const embedOrigin = req.get('origin');

    // Find the product
    let product = await db.pipelineProduct.findUnique({
      where: { slug: slugOrId }
    });

    if (!product) {
      product = await db.pipelineProduct.findUnique({
        where: { id: slugOrId }
      });
    }

    if (!product || (!product.isPublished && product.creatorId !== userId)) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    // Check if anonymous use is allowed
    if (!userId && !product.allowAnonymousUse) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    // Get or create session
    const session = await getOrCreateSession(
      product.id,
      userId,
      !userId ? anonymousId : undefined,
      embedOrigin
    );

    // Check purchase status if required
    // Use core entitlements for access check
    let hasPurchased = false;
    if (userId) {
      const entitlement = await hasEntitlement(userId, product.id, 'pipeline_product');
      hasPurchased = entitlement.hasAccess && entitlement.source !== 'creator';
    }

    // canUse is now derived from entitlement check (which already considers isFree, purchase, creator, etc.)
    const canUse = product.isFree || hasPurchased || product.creatorId === userId || !product.requiresPurchase;

    res.json({
      success: true,
      session: {
        id: session.id,
        productId: session.productId,
        state: session.state,
        widgetStates: session.widgetStates,
        lastActiveAt: session.lastActiveAt.toISOString(),
        createdAt: session.createdAt.toISOString()
      },
      product: {
        id: product.id,
        slug: product.slug,
        name: product.name,
        definition: canUse ? product.definition : null,
        defaultTheme: product.defaultTheme,
        showBranding: product.showBranding,
        isFree: product.isFree,
        oneTimePrice: product.oneTimePrice,
        requiresPurchase: product.requiresPurchase
      },
      canUse,
      hasPurchased,
      requiresPurchase: product.requiresPurchase && !canUse
    });

  } catch (error) {
    log.error('[Pipeline] Session creation error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to create session'
    });
  }
});

/**
 * PATCH /api/pipelines/session/:sessionId
 * Save session state
 */
router.patch('/session/:sessionId', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { widgetStates, metadata } = req.body as SaveSessionStateBody;
    const userId = req.user?.userId;

    // Find the session
    const session = await db.pipelineSession.findUnique({
      where: { id: sessionId },
      include: { product: true }
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    // Verify ownership
    if (session.userId && session.userId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'Session does not belong to you'
      });
    }

    // Check if state persistence is allowed
    if (!session.userId && !session.product.persistAnonymousState) {
      return res.status(400).json({
        success: false,
        error: 'Anonymous state persistence is disabled for this pipeline'
      });
    }

    // Build state update
    const currentState = session.state as Record<string, unknown>;
    const updatedState = {
      ...currentState,
      widgetStates,
      metadata: {
        ...(currentState.metadata as Record<string, unknown> || {}),
        lastInteractionAt: new Date().toISOString(),
        ...metadata
      }
    };

    // Update session
    const updated = await db.pipelineSession.update({
      where: { id: sessionId },
      data: {
        state: updatedState as Prisma.InputJsonValue,
        widgetStates: widgetStates as Prisma.InputJsonValue,
        lastActiveAt: new Date(),
        interactionCount: {
          increment: metadata?.interactionCount || 1
        },
        totalTimeSpent: metadata?.totalTimeSpent || session.totalTimeSpent
      }
    });

    res.json({
      success: true,
      session: {
        id: updated.id,
        lastActiveAt: updated.lastActiveAt.toISOString(),
        interactionCount: updated.interactionCount,
        totalTimeSpent: updated.totalTimeSpent
      }
    });

  } catch (error) {
    log.error('[Pipeline] Session save error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to save session state'
    });
  }
});

/**
 * GET /api/pipelines/session/:sessionId
 * Get session state
 */
router.get('/session/:sessionId', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.userId;

    const session = await db.pipelineSession.findUnique({
      where: { id: sessionId },
      include: { product: true }
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found'
      });
    }

    // Verify ownership for authenticated sessions
    if (session.userId && session.userId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'Session does not belong to you'
      });
    }

    res.json({
      success: true,
      session: {
        id: session.id,
        productId: session.productId,
        state: session.state,
        widgetStates: session.widgetStates,
        lastActiveAt: session.lastActiveAt.toISOString(),
        totalTimeSpent: session.totalTimeSpent,
        interactionCount: session.interactionCount,
        isSubscriber: session.isSubscriber,
        createdAt: session.createdAt.toISOString()
      },
      product: {
        slug: session.product.slug,
        name: session.product.name
      }
    });

  } catch (error) {
    log.error('[Pipeline] Session get error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to get session'
    });
  }
});

// ============================================================================
// EMBED ROUTES
// ============================================================================

/**
 * GET /api/pipelines/embed/:slug
 * Get pipeline for embedding
 *
 * Option B: Embeds check purchase status.
 * - Free products: Anyone can use
 * - Paid products: Must be logged in AND have purchased (or be creator)
 * - Preview mode: Shows product info but no definition if not entitled
 */
router.get('/embed/:slug', optionalAuth, async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;
    const { token, anonId, session: sessionId, theme } = req.query;
    const origin = req.get('origin');
    const userId = req.user?.userId;

    // =========================================================================
    // PRODUCT LOOKUP
    // =========================================================================
    // StickerNest has TWO parallel product systems:
    // 1. PipelineProduct table (managed via /api/pipelines/*)
    // 2. MarketplaceItem with itemType='pipeline' (sold via /api/store/*)
    //
    // We check BOTH to support products from either system.
    // =========================================================================

    // First, try PipelineProduct table
    let product = await db.pipelineProduct.findUnique({
      where: { slug }
    });

    // Normalize product data for consistent handling
    let productData: {
      id: string;
      slug: string;
      name: string;
      tagline: string | null;
      definition: unknown;
      isFree: boolean;
      oneTimePrice: number;
      requiresPurchase: boolean;
      isPublished: boolean;
      allowAnonymousUse: boolean;
      defaultTheme: string;
      showBranding: boolean;
      source: 'pipeline_product' | 'marketplace_item';
    } | null = null;

    if (product && product.isPublished) {
      productData = {
        id: product.id,
        slug: product.slug,
        name: product.name,
        tagline: product.tagline,
        definition: product.definition,
        isFree: product.isFree,
        oneTimePrice: product.oneTimePrice || 0,
        requiresPurchase: product.requiresPurchase,
        isPublished: product.isPublished,
        allowAnonymousUse: product.allowAnonymousUse,
        defaultTheme: product.defaultTheme || 'system',
        showBranding: product.showBranding,
        source: 'pipeline_product',
      };
    }

    // If not found in PipelineProduct, try MarketplaceItem with itemType='pipeline'
    if (!productData) {
      const marketplaceItem = await db.marketplaceItem.findFirst({
        where: {
          slug,
          itemType: 'pipeline',
          isPublished: true,
        },
        select: {
          id: true,
          slug: true,
          name: true,
          shortDescription: true,
          metadata: true,
          isFree: true,
          oneTimePrice: true,
        },
      });

      if (marketplaceItem) {
        const itemMetadata = (marketplaceItem.metadata as Record<string, unknown>) || {};
        productData = {
          id: marketplaceItem.id,
          slug: marketplaceItem.slug,
          name: marketplaceItem.name,
          tagline: marketplaceItem.shortDescription,
          definition: itemMetadata.pipelineDefinition as any,
          isFree: marketplaceItem.isFree,
          oneTimePrice: marketplaceItem.oneTimePrice || 0,
          requiresPurchase: !marketplaceItem.isFree,
          isPublished: true,
          allowAnonymousUse: marketplaceItem.isFree, // Free items allow anonymous
          defaultTheme: 'system',
          showBranding: true,
          source: 'marketplace_item',
        };
      }
    }

    if (!productData) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline not found'
      });
    }

    // If token provided, validate it (only for PipelineProduct)
    let embedToken = null;
    if (token && productData.source === 'pipeline_product') {
      embedToken = await db.pipelineEmbedToken.findUnique({
        where: { token: token as string }
      });

      if (!embedToken || !embedToken.isActive || embedToken.productId !== productData.id) {
        return res.status(403).json({
          success: false,
          error: 'Invalid embed token'
        });
      }

      // Check expiration
      if (embedToken.expiresAt && embedToken.expiresAt < new Date()) {
        return res.status(403).json({
          success: false,
          error: 'Embed token has expired'
        });
      }

      // Check origin
      if (!isOriginAllowed(origin, embedToken.allowedOrigins)) {
        return res.status(403).json({
          success: false,
          error: 'Origin not allowed'
        });
      }

      // Increment view count
      await db.pipelineEmbedToken.update({
        where: { id: embedToken.id },
        data: { viewCount: { increment: 1 } }
      });
    }

    // =========================================================================
    // ENTITLEMENT CHECK (Option B)
    // =========================================================================
    // For paid products, check if user has access via core entitlements.
    // This ensures: purchase, subscription, creator access, or free claim.
    // The hasEntitlement function checks BOTH PipelinePurchase AND
    // MarketplacePurchase tables to support both product systems.
    // =========================================================================

    let canUse = false;
    let previewMode = false;
    let entitlementSource: string | null = null;

    if (productData.isFree || !productData.requiresPurchase) {
      // Free or doesn't require purchase - everyone can use
      canUse = true;
    } else if (userId) {
      // Paid product + logged in user - check entitlement
      // The hasEntitlement function checks both PipelinePurchase and MarketplacePurchase
      const entitlement = await hasEntitlement(userId, productData.id, 'pipeline_product');
      canUse = entitlement.hasAccess;
      entitlementSource = entitlement.source;

      if (!canUse) {
        previewMode = true;
      }
    } else {
      // Paid product + anonymous user - preview only
      previewMode = true;
    }

    // If embed token has forceAuth and user isn't authenticated, deny
    if (embedToken?.forceAuth && !userId) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required for this embed',
        requiresAuth: true
      });
    }

    // Get or create session only if user can actually use the pipeline
    // Sessions are only supported for PipelineProduct (they use PipelineSession table)
    let session = null;
    if (canUse && productData.source === 'pipeline_product') {
      if (sessionId) {
        session = await db.pipelineSession.findUnique({
          where: { id: sessionId as string }
        });
      }

      if (!session) {
        if (userId) {
          // Authenticated user session
          session = await getOrCreateSession(productData.id, userId, undefined, origin);
        } else if (anonId || productData.allowAnonymousUse) {
          // Anonymous session (only for free products that allow it)
          session = await getOrCreateSession(
            productData.id,
            undefined,
            anonId as string || `embed_${crypto.randomBytes(8).toString('hex')}`,
            origin
          );
        }
      }
    }

    // Increment product view count (only for PipelineProduct)
    if (productData.source === 'pipeline_product') {
      await db.pipelineProduct.update({
        where: { id: productData.id },
        data: { viewCount: { increment: 1 } }
      });
    } else {
      // For MarketplaceItem, increment downloads (serves as view count)
      await db.marketplaceItem.update({
        where: { id: productData.id },
        data: { downloads: { increment: 1 } }
      });
    }

    // Determine embed config
    const embedConfig = {
      theme: (embedToken?.theme || theme || productData.defaultTheme) as string,
      showBranding: embedToken?.showBranding ?? productData.showBranding,
      allowStateSync: embedToken?.allowStateSync ?? true,
      customBranding: embedToken?.customBranding
    };

    res.json({
      success: true,
      product: {
        id: productData.id,
        slug: productData.slug,
        name: productData.name,
        tagline: productData.tagline,
        // Only return definition if user can use the pipeline
        definition: canUse ? productData.definition : null,
        isFree: productData.isFree,
        oneTimePrice: productData.oneTimePrice,
        requiresPurchase: productData.requiresPurchase,
        source: productData.source, // Let client know which system this came from
      },
      session: session ? {
        id: session.id,
        state: session.state,
        widgetStates: session.widgetStates,
        lastActiveAt: session.lastActiveAt.toISOString()
      } : null,
      embedConfig,
      // Access control response
      canUse,
      previewMode,
      requiresPurchase: productData.requiresPurchase && !productData.isFree,
      isAuthenticated: !!userId,
      entitlementSource
    });

  } catch (error) {
    log.error('[Pipeline] Embed load error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to load pipeline for embedding'
    });
  }
});

/**
 * POST /api/pipelines/:id/embed-tokens
 * Create an embed token for a pipeline (requires authentication)
 */
router.post('/:id/embed-tokens', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const {
      allowedOrigins = [],
      theme,
      showBranding,
      allowStateSync = true,
      allowAnonymous = true,
      forceAuth = false,
      expiresIn,
      label
    } = req.body as CreateEmbedTokenBody;

    // Find and verify ownership
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    if (product.creatorId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'You do not own this pipeline product'
      });
    }

    // Generate token
    const token = generatePipelineEmbedToken();
    const expiresAt = expiresIn
      ? new Date(Date.now() + expiresIn * 1000)
      : null;

    // Create the embed token
    const embedToken = await db.pipelineEmbedToken.create({
      data: {
        productId: id,
        token,
        allowedOrigins,
        theme,
        showBranding,
        allowStateSync,
        allowAnonymous,
        forceAuth,
        expiresAt,
        label,
        isActive: true
      }
    });

    log.info(`[Pipeline] Created embed token for product: ${id}`);

    res.status(201).json({
      success: true,
      embedToken: {
        id: embedToken.id,
        token: embedToken.token,
        allowedOrigins: embedToken.allowedOrigins,
        theme: embedToken.theme,
        showBranding: embedToken.showBranding,
        allowStateSync: embedToken.allowStateSync,
        allowAnonymous: embedToken.allowAnonymous,
        forceAuth: embedToken.forceAuth,
        expiresAt: embedToken.expiresAt?.toISOString() || null,
        label: embedToken.label,
        createdAt: embedToken.createdAt.toISOString()
      }
    });

  } catch (error) {
    log.error('[Pipeline] Embed token creation error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to create embed token'
    });
  }
});

/**
 * GET /api/pipelines/:id/embed-tokens
 * List embed tokens for a pipeline
 */
router.get('/:id/embed-tokens', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Find and verify ownership
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    if (product.creatorId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'You do not own this pipeline product'
      });
    }

    // Get tokens
    const tokens = await db.pipelineEmbedToken.findMany({
      where: { productId: id },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      embedTokens: tokens.map(t => ({
        id: t.id,
        token: t.token,
        allowedOrigins: t.allowedOrigins,
        theme: t.theme,
        showBranding: t.showBranding,
        allowStateSync: t.allowStateSync,
        viewCount: t.viewCount,
        uniqueUsers: t.uniqueUsers,
        totalInteractions: t.totalInteractions,
        isActive: t.isActive,
        expiresAt: t.expiresAt?.toISOString() || null,
        label: t.label,
        createdAt: t.createdAt.toISOString()
      }))
    });

  } catch (error) {
    log.error('[Pipeline] List embed tokens error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to list embed tokens'
    });
  }
});

/**
 * DELETE /api/pipelines/:id/embed-tokens/:tokenId
 * Revoke an embed token
 */
router.delete('/:id/embed-tokens/:tokenId', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id, tokenId } = req.params;

    // Find and verify ownership
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    if (product.creatorId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'You do not own this pipeline product'
      });
    }

    // Delete the token
    await db.pipelineEmbedToken.delete({
      where: { id: tokenId }
    });

    log.info(`[Pipeline] Revoked embed token: ${tokenId}`);

    res.json({
      success: true,
      message: 'Embed token revoked'
    });

  } catch (error) {
    log.error('[Pipeline] Revoke embed token error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to revoke embed token'
    });
  }
});

// ============================================================================
// PURCHASE ROUTES
// ============================================================================

/**
 * POST /api/pipelines/:id/checkout
 * Create a Stripe checkout session for purchasing a pipeline
 */
router.post('/:id/checkout', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { successUrl, cancelUrl, sessionId } = req.body;

    if (!successUrl || !cancelUrl) {
      return res.status(400).json({
        success: false,
        error: 'Success and cancel URLs are required'
      });
    }

    // Find the product
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product || !product.isPublished) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    if (product.isFree) {
      return res.status(400).json({
        success: false,
        error: 'This pipeline is free'
      });
    }

    if (!product.oneTimePrice) {
      return res.status(400).json({
        success: false,
        error: 'Pipeline has no price set'
      });
    }

    // Check if already purchased - using core entitlements
    const entitlement = await hasEntitlement(userId, id, 'pipeline_product');
    if (entitlement.hasAccess && entitlement.source === 'purchase') {
      return res.status(400).json({
        success: false,
        error: 'You have already purchased this pipeline'
      });
    }

    // Check if Stripe is configured
    if (!isStripeConfigured) {
      return res.status(503).json({
        success: false,
        error: 'Payment processing is not configured. Please contact support.'
      });
    }

    // Get user details for Stripe customer
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, username: true }
    });

    if (!user?.email) {
      return res.status(400).json({
        success: false,
        error: 'User email is required for checkout'
      });
    }

    // Get or create Stripe customer
    const customer = await getOrCreateCustomer(userId, user.email, user.username);

    // Get creator's Stripe Connect ID if they have one
    const creator = await db.user.findUnique({
      where: { id: product.creatorId },
      include: { creatorAccount: true }
    });
    const creatorConnectId = creator?.creatorAccount?.stripeAccountId || null;

    // Create Stripe checkout session
    const checkout = await createPipelinePurchaseCheckout(
      customer.id,
      product.id,
      product.name,
      product.oneTimePrice, // Already in cents
      creatorConnectId,
      userId,
      sessionId,
      successUrl,
      cancelUrl
    );

    res.json({
      success: true,
      checkoutUrl: checkout.url,
      checkoutSessionId: checkout.sessionId
    });

  } catch (error) {
    log.error('[Pipeline] Checkout error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to create checkout session'
    });
  }
});

/**
 * POST /api/pipelines/:id/purchase/complete
 * Complete a purchase (called after Stripe webhook confirms payment)
 * In production, this would be called by the Stripe webhook handler
 */
router.post('/:id/purchase/complete', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { stripePaymentIntentId, stripeCheckoutSessionId, sessionId } = req.body;

    // Find the product
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    // Calculate fees (15% platform fee)
    const priceAmount = product.oneTimePrice || 0;
    const platformFee = Math.round(priceAmount * 0.15);
    const creatorEarnings = priceAmount - platformFee;

    // Create purchase record
    const purchase = await db.pipelinePurchase.create({
      data: {
        productId: id,
        userId,
        purchaseType: 'one_time',
        status: 'active',
        priceAmount,
        stripePaymentIntentId,
        stripeCheckoutSessionId,
        creatorId: product.creatorId,
        creatorEarnings,
        platformFee,
        licenseKey: generateLicenseKey()
      }
    });

    // Update product purchase count
    await db.pipelineProduct.update({
      where: { id },
      data: { purchaseCount: { increment: 1 } }
    });

    // Link session to purchase if provided
    if (sessionId) {
      await db.pipelineSession.update({
        where: { id: sessionId },
        data: {
          purchaseId: purchase.id,
          userId // Convert anonymous session to authenticated
        }
      });
    }

    log.info(`[Pipeline] Purchase completed: ${purchase.id} for product ${id}`);

    res.json({
      success: true,
      purchase: {
        id: purchase.id,
        licenseKey: purchase.licenseKey,
        purchasedAt: purchase.purchasedAt.toISOString()
      }
    });

  } catch (error) {
    log.error('[Pipeline] Purchase completion error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to complete purchase'
    });
  }
});

/**
 * GET /api/pipelines/purchases
 * List user's purchased pipelines
 *
 * Uses core getEntitlements() to fetch from BOTH:
 * - PipelinePurchase table (direct pipeline purchases)
 * - MarketplacePurchase for items with itemType='pipeline' (store purchases)
 */
router.get('/purchases', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;

    // Use core entitlements to get all pipeline purchases from both systems
    const entitlements = await getEntitlements(userId, {
      itemType: 'pipeline_product',
      activeOnly: false, // Include all statuses for purchase history
    });

    res.json({
      success: true,
      purchases: entitlements.map(e => ({
        id: e.id,
        product: {
          id: e.itemId,
          slug: e.item?.slug,
          name: e.item?.name,
          thumbnailUrl: e.item?.thumbnailUrl,
        },
        status: e.status,
        purchaseType: e.source === 'subscription' ? 'subscription' : 'one_time',
        purchasedAt: e.createdAt.toISOString(),
        expiresAt: e.expiresAt?.toISOString() || null,
      }))
    });

  } catch (error) {
    log.error('[Pipeline] List purchases error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to list purchases'
    });
  }
});

// ============================================================================
// ANALYTICS ROUTES
// ============================================================================

/**
 * GET /api/pipelines/:id/analytics
 * Get analytics for a pipeline product
 */
router.get('/:id/analytics', authenticate, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Find and verify ownership
    const product = await db.pipelineProduct.findUnique({
      where: { id }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        error: 'Pipeline product not found'
      });
    }

    if (product.creatorId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'You do not own this pipeline product'
      });
    }

    // Get analytics
    const [
      totalSessions,
      activeSessions,
      totalPurchases,
      totalRevenue,
      embedTokenStats,
      recentSessions
    ] = await Promise.all([
      db.pipelineSession.count({ where: { productId: id } }),
      db.pipelineSession.count({
        where: {
          productId: id,
          lastActiveAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        }
      }),
      db.pipelinePurchase.count({ where: { productId: id, status: 'active' } }),
      db.pipelinePurchase.aggregate({
        where: { productId: id, status: 'active' },
        _sum: { priceAmount: true }
      }),
      db.pipelineEmbedToken.aggregate({
        where: { productId: id },
        _sum: { viewCount: true, uniqueUsers: true, totalInteractions: true },
        _count: { id: true }
      }),
      db.pipelineSession.findMany({
        where: { productId: id },
        orderBy: { lastActiveAt: 'desc' },
        take: 10,
        select: {
          id: true,
          anonymousId: true,
          userId: true,
          lastActiveAt: true,
          totalTimeSpent: true,
          interactionCount: true,
          embedOrigin: true
        }
      })
    ]);

    res.json({
      success: true,
      analytics: {
        overview: {
          viewCount: product.viewCount,
          purchaseCount: product.purchaseCount,
          activeUsers: product.activeUsers,
          rating: product.rating,
          ratingCount: product.ratingCount
        },
        sessions: {
          total: totalSessions,
          activeLastWeek: activeSessions
        },
        purchases: {
          total: totalPurchases,
          revenue: totalRevenue._sum.priceAmount || 0
        },
        embeds: {
          tokenCount: embedTokenStats._count.id,
          totalViews: embedTokenStats._sum.viewCount || 0,
          uniqueUsers: embedTokenStats._sum.uniqueUsers || 0,
          totalInteractions: embedTokenStats._sum.totalInteractions || 0
        },
        recentSessions: recentSessions.map(s => ({
          id: s.id,
          isAnonymous: !s.userId,
          lastActiveAt: s.lastActiveAt.toISOString(),
          totalTimeSpent: s.totalTimeSpent,
          interactionCount: s.interactionCount,
          embedOrigin: s.embedOrigin
        }))
      }
    });

  } catch (error) {
    log.error('[Pipeline] Analytics error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to get analytics'
    });
  }
});

// ============================================================================
// EXPORTS
// ============================================================================

export default router;

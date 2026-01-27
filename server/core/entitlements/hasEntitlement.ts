/**
 * hasEntitlement - THE function for checking access
 *
 * This is the ONLY way to check if a user can access an item.
 * All route handlers, services, and middleware should use this.
 *
 * It checks (in order):
 * 1. Is the user the creator/owner? → entitled
 * 2. Do they have an active purchase? → entitled
 * 3. Is the item free and they've claimed it? → entitled
 * 4. Do they have a subscription that includes it? → entitled
 * 5. Otherwise → not entitled
 */

import { db } from '../../db/client.js';
import type {
  EntitlementCheckResult,
  EntitlementCheckOptions,
  EntitlementItemType,
} from './types.js';

const DEFAULT_GRACE_PERIOD_DAYS = 3;

/**
 * Check if a user has entitlement to access an item.
 *
 * @param userId - The user to check
 * @param itemId - The item ID (MarketplaceItem, WidgetPackage, PipelineProduct, etc.)
 * @param itemType - The type of item (defaults to 'marketplace_item')
 * @param options - Additional options
 * @returns EntitlementCheckResult with hasAccess boolean and details
 *
 * @example
 * ```ts
 * const result = await hasEntitlement(userId, widgetId);
 * if (!result.hasAccess) {
 *   throw new ForbiddenError('You do not have access to this widget');
 * }
 * ```
 */
export async function hasEntitlement(
  userId: string,
  itemId: string,
  itemType: EntitlementItemType = 'marketplace_item',
  options: EntitlementCheckOptions = {}
): Promise<EntitlementCheckResult> {
  const {
    includeGracePeriod = true,
    gracePeriodDays = DEFAULT_GRACE_PERIOD_DAYS,
  } = options;

  // Handle different item types
  switch (itemType) {
    case 'marketplace_item':
      return checkMarketplaceItemEntitlement(userId, itemId, includeGracePeriod, gracePeriodDays);

    case 'widget_package':
      return checkWidgetPackageEntitlement(userId, itemId, includeGracePeriod, gracePeriodDays);

    case 'pipeline_product':
      return checkPipelineProductEntitlement(userId, itemId, includeGracePeriod, gracePeriodDays);

    case 'canvas':
      return checkCanvasEntitlement(userId, itemId);

    default:
      return {
        hasAccess: false,
        source: null,
        details: null,
        reason: 'not_found',
      };
  }
}

/**
 * Quick boolean check - use when you just need yes/no
 */
export async function canAccess(
  userId: string,
  itemId: string,
  itemType: EntitlementItemType = 'marketplace_item'
): Promise<boolean> {
  const result = await hasEntitlement(userId, itemId, itemType);
  return result.hasAccess;
}

// =============================================================================
// Private: Check functions for each item type
// =============================================================================

async function checkMarketplaceItemEntitlement(
  userId: string,
  itemId: string,
  includeGracePeriod: boolean,
  gracePeriodDays: number
): Promise<EntitlementCheckResult> {
  // 1. Get the item to check if user is creator
  const item = await db.marketplaceItem.findUnique({
    where: { id: itemId },
    select: {
      id: true,
      isFree: true,
      // Note: creatorId is commented out in schema, so we can't check creator ownership yet
      // When creatorId is added, uncomment: creatorId: true,
    },
  });

  if (!item) {
    return {
      hasAccess: false,
      source: null,
      details: null,
      reason: 'not_found',
    };
  }

  // TODO: When creatorId is added to MarketplaceItem schema:
  // if (item.creatorId === userId) {
  //   return {
  //     hasAccess: true,
  //     source: 'creator',
  //     details: null,
  //   };
  // }

  // 2. Check for purchase
  const purchase = await db.marketplacePurchase.findUnique({
    where: {
      userId_itemId: { userId, itemId },
    },
    select: {
      id: true,
      status: true,
      purchaseType: true,
      expiresAt: true,
      currentPeriodEnd: true,
      purchasedAt: true,
    },
  });

  if (purchase) {
    // Active purchase
    if (purchase.status === 'active') {
      // Check if subscription has expired
      if (purchase.purchaseType === 'subscription' && purchase.currentPeriodEnd) {
        const now = new Date();
        const periodEnd = new Date(purchase.currentPeriodEnd);

        if (now > periodEnd) {
          // Check grace period
          if (includeGracePeriod) {
            const graceEnd = new Date(periodEnd);
            graceEnd.setDate(graceEnd.getDate() + gracePeriodDays);

            if (now <= graceEnd) {
              return {
                hasAccess: true,
                source: 'subscription',
                details: {
                  expiresAt: periodEnd,
                  inGracePeriod: true,
                  purchaseId: purchase.id,
                  status: 'active',
                },
              };
            }
          }

          // Expired subscription
          return {
            hasAccess: false,
            source: null,
            details: {
              expiresAt: periodEnd,
              purchaseId: purchase.id,
              status: 'expired',
            },
            reason: 'expired',
          };
        }
      }

      // Active and not expired
      const source = purchase.purchaseType === 'subscription' ? 'subscription' :
                     (item.isFree ? 'free_claim' : 'purchase');

      return {
        hasAccess: true,
        source,
        details: {
          expiresAt: purchase.currentPeriodEnd || purchase.expiresAt,
          purchaseId: purchase.id,
          status: 'active',
        },
      };
    }

    // Canceled subscription - might still have access until period end
    if (purchase.status === 'canceled' && purchase.currentPeriodEnd) {
      const now = new Date();
      const periodEnd = new Date(purchase.currentPeriodEnd);

      if (now <= periodEnd) {
        return {
          hasAccess: true,
          source: 'subscription',
          details: {
            expiresAt: periodEnd,
            purchaseId: purchase.id,
            status: 'canceled',
          },
        };
      }

      return {
        hasAccess: false,
        source: null,
        details: {
          expiresAt: periodEnd,
          purchaseId: purchase.id,
          status: 'canceled',
        },
        reason: 'canceled',
      };
    }

    // Refunded
    if (purchase.status === 'refunded') {
      return {
        hasAccess: false,
        source: null,
        details: {
          purchaseId: purchase.id,
          status: 'refunded',
        },
        reason: 'refunded',
      };
    }

    // Expired
    if (purchase.status === 'expired') {
      return {
        hasAccess: false,
        source: null,
        details: {
          purchaseId: purchase.id,
          status: 'expired',
        },
        reason: 'expired',
      };
    }
  }

  // 3. No purchase - not entitled
  return {
    hasAccess: false,
    source: null,
    details: null,
    reason: 'not_purchased',
  };
}

async function checkWidgetPackageEntitlement(
  userId: string,
  packageId: string,
  includeGracePeriod: boolean,
  gracePeriodDays: number
): Promise<EntitlementCheckResult> {
  // 1. Check if user is the author
  const widgetPackage = await db.widgetPackage.findUnique({
    where: { id: packageId },
    select: {
      id: true,
      authorId: true,
      isFree: true,
    },
  });

  if (!widgetPackage) {
    return {
      hasAccess: false,
      source: null,
      details: null,
      reason: 'not_found',
    };
  }

  // Creator always has access
  if (widgetPackage.authorId === userId) {
    return {
      hasAccess: true,
      source: 'creator',
      details: null,
    };
  }

  // 2. Check for purchase
  const purchase = await db.widgetPurchase.findUnique({
    where: {
      userId_packageId: { userId, packageId },
    },
    select: {
      id: true,
      status: true,
      purchaseType: true,
      expiresAt: true,
      currentPeriodEnd: true,
    },
  });

  if (purchase) {
    if (purchase.status === 'active') {
      // Check subscription expiry
      if (purchase.purchaseType === 'subscription' && purchase.currentPeriodEnd) {
        const now = new Date();
        const periodEnd = new Date(purchase.currentPeriodEnd);

        if (now > periodEnd) {
          if (includeGracePeriod) {
            const graceEnd = new Date(periodEnd);
            graceEnd.setDate(graceEnd.getDate() + gracePeriodDays);

            if (now <= graceEnd) {
              return {
                hasAccess: true,
                source: 'subscription',
                details: {
                  expiresAt: periodEnd,
                  inGracePeriod: true,
                  purchaseId: purchase.id,
                  status: 'active',
                },
              };
            }
          }

          return {
            hasAccess: false,
            source: null,
            details: { expiresAt: periodEnd, purchaseId: purchase.id, status: 'expired' },
            reason: 'expired',
          };
        }
      }

      const source = purchase.purchaseType === 'subscription' ? 'subscription' :
                     (widgetPackage.isFree ? 'free_claim' : 'purchase');

      return {
        hasAccess: true,
        source,
        details: {
          expiresAt: purchase.currentPeriodEnd || purchase.expiresAt,
          purchaseId: purchase.id,
          status: 'active',
        },
      };
    }

    if (purchase.status === 'canceled' && purchase.currentPeriodEnd) {
      const now = new Date();
      const periodEnd = new Date(purchase.currentPeriodEnd);

      if (now <= periodEnd) {
        return {
          hasAccess: true,
          source: 'subscription',
          details: { expiresAt: periodEnd, purchaseId: purchase.id, status: 'canceled' },
        };
      }
    }

    if (purchase.status === 'refunded') {
      return {
        hasAccess: false,
        source: null,
        details: { purchaseId: purchase.id, status: 'refunded' },
        reason: 'refunded',
      };
    }
  }

  return {
    hasAccess: false,
    source: null,
    details: null,
    reason: 'not_purchased',
  };
}

async function checkPipelineProductEntitlement(
  userId: string,
  productId: string,
  includeGracePeriod: boolean,
  gracePeriodDays: number
): Promise<EntitlementCheckResult> {
  // StickerNest has TWO parallel product systems:
  // 1. PipelineProduct table (used by /api/pipelines/* routes)
  // 2. MarketplaceItem table with itemType='pipeline' (used by /api/store/* routes)
  //
  // We need to check BOTH systems since the frontend uses the store system.

  // First, try the PipelineProduct table
  const pipelineProduct = await db.pipelineProduct.findUnique({
    where: { id: productId },
    select: {
      id: true,
      creatorId: true,
      isFree: true,
      requiresPurchase: true,
    },
  });

  if (pipelineProduct) {
    // Creator always has access
    if (pipelineProduct.creatorId === userId) {
      return {
        hasAccess: true,
        source: 'creator',
        details: null,
      };
    }

    // Free products that don't require purchase
    if (pipelineProduct.isFree && !pipelineProduct.requiresPurchase) {
      return {
        hasAccess: true,
        source: 'free_claim',
        details: null,
      };
    }

    // Check for PipelinePurchase
    const pipelinePurchase = await db.pipelinePurchase.findUnique({
      where: {
        productId_userId: { productId, userId },
      },
      select: {
        id: true,
        status: true,
        purchaseType: true,
        expiresAt: true,
        currentPeriodEnd: true,
      },
    });

    if (pipelinePurchase) {
      const result = evaluatePurchaseStatus(pipelinePurchase, pipelineProduct.isFree, includeGracePeriod, gracePeriodDays);
      if (result) return result;
    }
  }

  // Also check the MarketplaceItem system (store-based pipeline sales)
  // The productId might be a MarketplaceItem ID where itemType='pipeline'
  const marketplaceItem = await db.marketplaceItem.findFirst({
    where: {
      OR: [
        { id: productId },
        { slug: productId }, // Support slug-based lookup too
      ],
      itemType: 'pipeline',
    },
    select: {
      id: true,
      isFree: true,
      // Note: creatorId is not on MarketplaceItem schema yet
    },
  });

  if (marketplaceItem) {
    // Check for MarketplacePurchase
    const marketplacePurchase = await db.marketplacePurchase.findUnique({
      where: {
        userId_itemId: { userId, itemId: marketplaceItem.id },
      },
      select: {
        id: true,
        status: true,
        purchaseType: true,
        expiresAt: true,
        currentPeriodEnd: true,
      },
    });

    if (marketplacePurchase) {
      const result = evaluatePurchaseStatus(marketplacePurchase, marketplaceItem.isFree, includeGracePeriod, gracePeriodDays);
      if (result) return result;
    }

    // Free items in store
    if (marketplaceItem.isFree) {
      // Need to check if they've "claimed" it (have a purchase record)
      // If no purchase record exists for a free item, they haven't claimed it yet
      // Return not_purchased so they go through the claim flow
    }
  }

  // Product not found in either system
  if (!pipelineProduct && !marketplaceItem) {
    return {
      hasAccess: false,
      source: null,
      details: null,
      reason: 'not_found',
    };
  }

  return {
    hasAccess: false,
    source: null,
    details: null,
    reason: 'not_purchased',
  };
}

/**
 * Helper to evaluate purchase status consistently across both systems
 */
function evaluatePurchaseStatus(
  purchase: {
    id: string;
    status: string;
    purchaseType: string;
    expiresAt: Date | null;
    currentPeriodEnd: Date | null;
  },
  isFree: boolean,
  includeGracePeriod: boolean,
  gracePeriodDays: number
): EntitlementCheckResult | null {
  if (purchase.status === 'active') {
    if (purchase.purchaseType === 'subscription' && purchase.currentPeriodEnd) {
      const now = new Date();
      const periodEnd = new Date(purchase.currentPeriodEnd);

      if (now > periodEnd) {
        if (includeGracePeriod) {
          const graceEnd = new Date(periodEnd);
          graceEnd.setDate(graceEnd.getDate() + gracePeriodDays);

          if (now <= graceEnd) {
            return {
              hasAccess: true,
              source: 'subscription',
              details: {
                expiresAt: periodEnd,
                inGracePeriod: true,
                purchaseId: purchase.id,
                status: 'active',
              },
            };
          }
        }

        return {
          hasAccess: false,
          source: null,
          details: { expiresAt: periodEnd, purchaseId: purchase.id, status: 'expired' },
          reason: 'expired',
        };
      }
    }

    const source = purchase.purchaseType === 'subscription' ? 'subscription' :
                   (isFree ? 'free_claim' : 'purchase');

    return {
      hasAccess: true,
      source,
      details: {
        expiresAt: purchase.currentPeriodEnd || purchase.expiresAt,
        purchaseId: purchase.id,
        status: 'active',
      },
    };
  }

  if (purchase.status === 'canceled' && purchase.currentPeriodEnd) {
    const now = new Date();
    const periodEnd = new Date(purchase.currentPeriodEnd);

    if (now <= periodEnd) {
      return {
        hasAccess: true,
        source: 'subscription',
        details: { expiresAt: periodEnd, purchaseId: purchase.id, status: 'canceled' },
      };
    }
  }

  if (purchase.status === 'refunded') {
    return {
      hasAccess: false,
      source: null,
      details: { purchaseId: purchase.id, status: 'refunded' },
      reason: 'refunded',
    };
  }

  return null; // Continue checking other sources
}

async function checkCanvasEntitlement(
  userId: string,
  canvasId: string
): Promise<EntitlementCheckResult> {
  const canvas = await db.canvas.findUnique({
    where: { id: canvasId },
    select: {
      id: true,
      userId: true,
      visibility: true,
    },
  });

  if (!canvas) {
    return {
      hasAccess: false,
      source: null,
      details: null,
      reason: 'not_found',
    };
  }

  // Owner always has access
  if (canvas.userId === userId) {
    return {
      hasAccess: true,
      source: 'creator',
      details: null,
    };
  }

  // Public canvases - everyone can view
  if (canvas.visibility === 'public') {
    return {
      hasAccess: true,
      source: 'free_claim', // It's public
      details: null,
    };
  }

  // Unlisted canvases - accessible if you have the link (handled by route)
  if (canvas.visibility === 'unlisted') {
    return {
      hasAccess: true,
      source: 'free_claim',
      details: null,
    };
  }

  // Private canvas - check for collaboration membership
  const collaboration = await db.collaborationMember.findFirst({
    where: {
      userId,
      room: {
        canvasId,
        isActive: true,
      },
    },
  });

  if (collaboration) {
    return {
      hasAccess: true,
      source: 'grant', // Granted via collaboration
      details: null,
    };
  }

  // No access
  return {
    hasAccess: false,
    source: null,
    details: null,
    reason: 'not_purchased', // Or 'not_invited' but keeping consistent
  };
}

/**
 * getEntitlements - Get all entitlements for a user
 *
 * Returns a list of everything the user has access to.
 * Useful for "My Library" pages.
 */

import { db } from '../../db/client.js';
import type { Entitlement, EntitlementItemType } from './types.js';

export interface GetEntitlementsOptions {
  /** Filter by item type */
  itemType?: EntitlementItemType;

  /** Include only active entitlements? Default: true */
  activeOnly?: boolean;

  /** Limit results */
  limit?: number;

  /** Offset for pagination */
  offset?: number;
}

/**
 * Get all entitlements for a user
 *
 * @example
 * ```ts
 * // Get all purchased marketplace items
 * const items = await getEntitlements(userId, { itemType: 'marketplace_item' });
 *
 * // Get everything the user owns
 * const all = await getEntitlements(userId);
 * ```
 */
export async function getEntitlements(
  userId: string,
  options: GetEntitlementsOptions = {}
): Promise<Entitlement[]> {
  const {
    itemType,
    activeOnly = true,
    limit = 100,
    offset = 0,
  } = options;

  const entitlements: Entitlement[] = [];

  // Get marketplace purchases
  if (!itemType || itemType === 'marketplace_item') {
    const marketplacePurchases = await db.marketplacePurchase.findMany({
      where: {
        userId,
        ...(activeOnly ? { status: 'active' } : {}),
      },
      include: {
        item: {
          select: {
            id: true,
            name: true,
            slug: true,
            thumbnailUrl: true,
          },
        },
      },
      orderBy: { purchasedAt: 'desc' },
      take: limit,
      skip: offset,
    });

    for (const purchase of marketplacePurchases) {
      entitlements.push({
        id: purchase.id,
        userId: purchase.userId,
        itemId: purchase.itemId,
        itemType: 'marketplace_item',
        source: purchase.purchaseType === 'subscription' ? 'subscription' : 'purchase',
        status: purchase.status as 'active' | 'expired' | 'canceled' | 'refunded',
        expiresAt: purchase.expiresAt || purchase.currentPeriodEnd,
        createdAt: purchase.purchasedAt,
        item: {
          name: purchase.item.name,
          slug: purchase.item.slug,
          thumbnailUrl: purchase.item.thumbnailUrl,
        },
      });
    }
  }

  // Get widget package purchases
  if (!itemType || itemType === 'widget_package') {
    const widgetPurchases = await db.widgetPurchase.findMany({
      where: {
        userId,
        ...(activeOnly ? { status: 'active' } : {}),
      },
      include: {
        package: {
          select: {
            id: true,
            name: true,
            packageId: true,
            thumbnailUrl: true,
          },
        },
      },
      orderBy: { purchasedAt: 'desc' },
      take: limit,
      skip: offset,
    });

    for (const purchase of widgetPurchases) {
      entitlements.push({
        id: purchase.id,
        userId: purchase.userId,
        itemId: purchase.packageId,
        itemType: 'widget_package',
        source: purchase.purchaseType === 'subscription' ? 'subscription' : 'purchase',
        status: purchase.status as 'active' | 'expired' | 'canceled' | 'refunded',
        expiresAt: purchase.expiresAt || purchase.currentPeriodEnd,
        createdAt: purchase.purchasedAt,
        item: {
          name: purchase.package.name,
          slug: purchase.package.packageId,
          thumbnailUrl: purchase.package.thumbnailUrl,
        },
      });
    }
  }

  // Get pipeline product purchases
  // StickerNest has TWO systems for pipelines:
  // 1. PipelinePurchase table (via /api/pipelines/*)
  // 2. MarketplacePurchase for items with itemType='pipeline' (via /api/store/*)
  if (!itemType || itemType === 'pipeline_product') {
    // Check PipelinePurchase table
    const pipelinePurchases = await db.pipelinePurchase.findMany({
      where: {
        userId,
        ...(activeOnly ? { status: 'active' } : {}),
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            thumbnailUrl: true,
          },
        },
      },
      orderBy: { purchasedAt: 'desc' },
      take: limit,
      skip: offset,
    });

    for (const purchase of pipelinePurchases) {
      entitlements.push({
        id: purchase.id,
        userId: purchase.userId,
        itemId: purchase.productId,
        itemType: 'pipeline_product',
        source: purchase.purchaseType === 'subscription' ? 'subscription' : 'purchase',
        status: purchase.status as 'active' | 'expired' | 'canceled' | 'refunded',
        expiresAt: purchase.expiresAt || purchase.currentPeriodEnd,
        createdAt: purchase.purchasedAt,
        item: {
          name: purchase.product.name,
          slug: purchase.product.slug,
          thumbnailUrl: purchase.product.thumbnailUrl,
        },
      });
    }

    // Also check MarketplacePurchase for items with itemType='pipeline'
    const storePipelinePurchases = await db.marketplacePurchase.findMany({
      where: {
        userId,
        ...(activeOnly ? { status: 'active' } : {}),
        item: {
          itemType: 'pipeline',
        },
      },
      include: {
        item: {
          select: {
            id: true,
            name: true,
            slug: true,
            thumbnailUrl: true,
          },
        },
      },
      orderBy: { purchasedAt: 'desc' },
      take: limit,
      skip: offset,
    });

    for (const purchase of storePipelinePurchases) {
      // Avoid duplicates if somehow both tables have the same item
      const isDuplicate = entitlements.some(e => e.itemId === purchase.itemId);
      if (!isDuplicate) {
        entitlements.push({
          id: purchase.id,
          userId: purchase.userId,
          itemId: purchase.itemId,
          itemType: 'pipeline_product',
          source: purchase.purchaseType === 'subscription' ? 'subscription' : 'purchase',
          status: purchase.status as 'active' | 'expired' | 'canceled' | 'refunded',
          expiresAt: purchase.expiresAt || purchase.currentPeriodEnd,
          createdAt: purchase.purchasedAt,
          item: {
            name: purchase.item.name,
            slug: purchase.item.slug,
            thumbnailUrl: purchase.item.thumbnailUrl,
          },
        });
      }
    }
  }

  // Sort by creation date (most recent first)
  entitlements.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  // Apply limit if we fetched from multiple sources
  if (!itemType && entitlements.length > limit) {
    return entitlements.slice(offset, offset + limit);
  }

  return entitlements;
}

/**
 * Count total entitlements for a user (for pagination)
 */
export async function countEntitlements(
  userId: string,
  options: Pick<GetEntitlementsOptions, 'itemType' | 'activeOnly'> = {}
): Promise<number> {
  const { itemType, activeOnly = true } = options;
  let count = 0;

  const whereActive = activeOnly ? { status: 'active' as const } : {};

  if (!itemType || itemType === 'marketplace_item') {
    count += await db.marketplacePurchase.count({
      where: { userId, ...whereActive },
    });
  }

  if (!itemType || itemType === 'widget_package') {
    count += await db.widgetPurchase.count({
      where: { userId, ...whereActive },
    });
  }

  if (!itemType || itemType === 'pipeline_product') {
    // Count from PipelinePurchase table
    count += await db.pipelinePurchase.count({
      where: { userId, ...whereActive },
    });

    // Also count store-based pipeline purchases
    count += await db.marketplacePurchase.count({
      where: {
        userId,
        ...whereActive,
        item: { itemType: 'pipeline' },
      },
    });
  }

  return count;
}

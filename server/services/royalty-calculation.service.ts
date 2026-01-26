/**
 * StickerNest v2 - Royalty Calculation Service
 *
 * Calculates royalties for marketplace sales based on asset lineage.
 * Uses the AssetLineageEngine with database-backed storage.
 *
 * Features:
 * - Computes royalties from dependency tree
 * - Applies 50% cap with proportional scaling
 * - Builds distribution list for Stripe Connect transfers
 * - Supports royalty previews before publishing
 *
 * @version 1.0.0
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import { licenseManifestService } from './license-manifest.service.js';
import type { Prisma } from '@prisma/client';

// =============================================================================
// Types
// =============================================================================

export interface RoyaltyRecipient {
  userId: string;
  displayName?: string;
  stripeAccountId?: string;
  role: 'creator' | 'contributor';
  share: number; // 0-1 share of this royalty
}

export interface RoyaltyBreakdownItem {
  parentItemId: string;
  parentItemName: string;
  creatorId: string;
  creatorName?: string;
  royaltyRate: number;
  royaltyAmountCents: number;
  recipients: RoyaltyRecipient[];
}

export interface RoyaltyCalculation {
  itemId: string;
  basePriceCents: number;
  platformFeeCents: number;
  platformFeePercent: number;
  totalRoyaltyCents: number;
  effectiveRoyaltyRate: number;
  netCreatorCents: number;
  breakdown: RoyaltyBreakdownItem[];
  capsApplied: boolean;
  warnings: string[];
  calculatedAt: Date;
}

export interface RoyaltyPreview {
  proposedPriceCents: number;
  platformFeeCents: number;
  totalRoyaltyCents: number;
  netCreatorCents: number;
  effectiveRoyaltyRate: number;
  breakdown: Array<{
    parentName: string;
    royaltyRate: number;
    royaltyCents: number;
  }>;
  capsApplied: boolean;
  warnings: string[];
}

interface DependencyWithLicense {
  parentItemId: string;
  derivationType: string;
  parentLicenseSnapshot: Prisma.JsonValue | null;
  parentItem: {
    id: string;
    name: string;
    creatorId: string;
    creator: {
      displayName: string | null;
      stripeAccountId: string | null;
    };
  } | null;
}

// =============================================================================
// Constants
// =============================================================================

const ROYALTY_CAP = 0.5; // 50% maximum cumulative royalty
const PLATFORM_FEE_PERCENT = 0.15; // 15% platform fee (85/15 split)
const MIN_ROYALTY_CENTS = 1; // Minimum royalty to distribute (avoid dust)

// =============================================================================
// Royalty Calculation Service
// =============================================================================

class RoyaltyCalculationService {
  /**
   * Calculate royalties for a marketplace sale
   */
  async calculateRoyalties(
    itemId: string,
    salePriceCents: number,
    platformFeePercent: number = PLATFORM_FEE_PERCENT
  ): Promise<RoyaltyCalculation> {
    const startTime = Date.now();

    // Get the item to verify it exists
    const item = await db.marketplaceItem.findUnique({
      where: { id: itemId },
      select: { id: true, name: true, creatorId: true },
    });

    if (!item) {
      throw new Error(`Marketplace item ${itemId} not found`);
    }

    // Get all dependencies with their license snapshots
    const dependencies = await this.getDependenciesWithLicenses(itemId);

    // Calculate raw royalties
    const rawBreakdown: RoyaltyBreakdownItem[] = [];
    let totalRawRoyaltyCents = 0;

    for (const dep of dependencies) {
      const license = this.parseLicenseSnapshot(dep.parentLicenseSnapshot);
      if (!license) continue;

      // Check if royalty is required
      const requiresRoyalty = license.derivative?.requireRoyalty ?? false;
      const royaltyRate = license.derivative?.royaltyRate ?? 0;

      if (!requiresRoyalty || royaltyRate <= 0) continue;

      const royaltyCents = Math.floor(salePriceCents * royaltyRate);
      if (royaltyCents < MIN_ROYALTY_CENTS) continue;

      totalRawRoyaltyCents += royaltyCents;

      // Build recipient list (creator gets full amount for now)
      const recipients: RoyaltyRecipient[] = [];
      if (dep.parentItem) {
        recipients.push({
          userId: dep.parentItem.creatorId,
          displayName: dep.parentItem.creator?.displayName || undefined,
          stripeAccountId: dep.parentItem.creator?.stripeAccountId || undefined,
          role: 'creator',
          share: 1.0,
        });
      }

      rawBreakdown.push({
        parentItemId: dep.parentItemId,
        parentItemName: dep.parentItem?.name || 'Unknown',
        creatorId: dep.parentItem?.creatorId || 'unknown',
        creatorName: dep.parentItem?.creator?.displayName || undefined,
        royaltyRate,
        royaltyAmountCents: royaltyCents,
        recipients,
      });
    }

    // Apply 50% cap with proportional scaling
    const maxRoyaltyCents = Math.floor(salePriceCents * ROYALTY_CAP);
    let capsApplied = false;
    let totalRoyaltyCents = totalRawRoyaltyCents;

    if (totalRawRoyaltyCents > maxRoyaltyCents) {
      capsApplied = true;
      const scaleFactor = maxRoyaltyCents / totalRawRoyaltyCents;

      // Scale down all royalties proportionally
      for (const item of rawBreakdown) {
        item.royaltyAmountCents = Math.floor(item.royaltyAmountCents * scaleFactor);
      }

      totalRoyaltyCents = rawBreakdown.reduce((sum, item) => sum + item.royaltyAmountCents, 0);
    }

    // Calculate platform fee and net creator amount
    const platformFeeCents = Math.floor(salePriceCents * platformFeePercent);
    const netCreatorCents = salePriceCents - totalRoyaltyCents - platformFeeCents;
    const effectiveRoyaltyRate = salePriceCents > 0 ? totalRoyaltyCents / salePriceCents : 0;

    // Build warnings
    const warnings: string[] = [];
    if (capsApplied) {
      warnings.push(
        `Royalty cap of ${ROYALTY_CAP * 100}% was applied. Individual royalties were scaled proportionally.`
      );
    }
    if (netCreatorCents < salePriceCents * 0.35) {
      warnings.push(
        'After royalties and fees, you will receive less than 35% of the sale price.'
      );
    }
    if (rawBreakdown.some(b => !b.recipients.some(r => r.stripeAccountId))) {
      warnings.push(
        'Some royalty recipients do not have Stripe accounts connected. Their royalties will be held until connected.'
      );
    }

    const calculation: RoyaltyCalculation = {
      itemId,
      basePriceCents: salePriceCents,
      platformFeeCents,
      platformFeePercent,
      totalRoyaltyCents,
      effectiveRoyaltyRate,
      netCreatorCents,
      breakdown: rawBreakdown,
      capsApplied,
      warnings,
      calculatedAt: new Date(),
    };

    log.debug('[RoyaltyCalculation] Calculated royalties', {
      itemId,
      salePriceCents,
      totalRoyaltyCents,
      breakdownCount: rawBreakdown.length,
      durationMs: Date.now() - startTime,
    });

    return calculation;
  }

  /**
   * Preview royalties for a proposed price (before publishing)
   */
  async previewRoyalties(
    itemId: string,
    proposedPriceCents: number
  ): Promise<RoyaltyPreview> {
    const calculation = await this.calculateRoyalties(itemId, proposedPriceCents);

    return {
      proposedPriceCents,
      platformFeeCents: calculation.platformFeeCents,
      totalRoyaltyCents: calculation.totalRoyaltyCents,
      netCreatorCents: calculation.netCreatorCents,
      effectiveRoyaltyRate: calculation.effectiveRoyaltyRate,
      breakdown: calculation.breakdown.map(b => ({
        parentName: b.parentItemName,
        royaltyRate: b.royaltyRate,
        royaltyCents: b.royaltyAmountCents,
      })),
      capsApplied: calculation.capsApplied,
      warnings: calculation.warnings,
    };
  }

  /**
   * Calculate royalties for a purchase (from stored purchase data)
   */
  async calculateRoyaltiesForPurchase(purchaseId: string): Promise<RoyaltyCalculation> {
    const purchase = await db.marketplacePurchase.findUnique({
      where: { id: purchaseId },
      select: {
        id: true,
        itemId: true,
        price: true,
        platformFee: true,
      },
    });

    if (!purchase) {
      throw new Error(`Purchase ${purchaseId} not found`);
    }

    // Calculate platform fee percent from stored values
    const platformFeePercent = purchase.price > 0
      ? purchase.platformFee / purchase.price
      : PLATFORM_FEE_PERCENT;

    return this.calculateRoyalties(
      purchase.itemId,
      purchase.price,
      platformFeePercent
    );
  }

  /**
   * Get total royalty rate for an item (for display)
   */
  async getTotalRoyaltyRate(itemId: string): Promise<number> {
    const dependencies = await this.getDependenciesWithLicenses(itemId);

    let totalRate = 0;
    for (const dep of dependencies) {
      const license = this.parseLicenseSnapshot(dep.parentLicenseSnapshot);
      if (!license) continue;

      if (license.derivative?.requireRoyalty) {
        totalRate += license.derivative.royaltyRate || 0;
      }
    }

    // Return capped rate
    return Math.min(totalRate, ROYALTY_CAP);
  }

  /**
   * Get all recipients who would receive royalties from a sale
   */
  async getRoyaltyRecipients(itemId: string): Promise<Array<{
    userId: string;
    displayName?: string;
    stripeAccountId?: string;
    royaltyRate: number;
    parentItemId: string;
    parentItemName: string;
  }>> {
    const dependencies = await this.getDependenciesWithLicenses(itemId);
    const recipients: Array<{
      userId: string;
      displayName?: string;
      stripeAccountId?: string;
      royaltyRate: number;
      parentItemId: string;
      parentItemName: string;
    }> = [];

    for (const dep of dependencies) {
      const license = this.parseLicenseSnapshot(dep.parentLicenseSnapshot);
      if (!license) continue;

      if (license.derivative?.requireRoyalty && dep.parentItem) {
        recipients.push({
          userId: dep.parentItem.creatorId,
          displayName: dep.parentItem.creator?.displayName || undefined,
          stripeAccountId: dep.parentItem.creator?.stripeAccountId || undefined,
          royaltyRate: license.derivative.royaltyRate || 0,
          parentItemId: dep.parentItemId,
          parentItemName: dep.parentItem.name,
        });
      }
    }

    return recipients;
  }

  /**
   * Check if an item has any royalty obligations
   */
  async hasRoyaltyObligations(itemId: string): Promise<boolean> {
    const rate = await this.getTotalRoyaltyRate(itemId);
    return rate > 0;
  }

  // =============================================================================
  // Private Methods
  // =============================================================================

  /**
   * Get all dependencies with their license snapshots and parent item info
   */
  private async getDependenciesWithLicenses(
    itemId: string
  ): Promise<DependencyWithLicense[]> {
    const dependencies = await db.assetDependency.findMany({
      where: { childItemId: itemId },
      select: {
        parentItemId: true,
        derivationType: true,
        parentLicenseSnapshot: true,
      },
    });

    // Fetch parent item info for each dependency
    const enrichedDeps: DependencyWithLicense[] = [];

    for (const dep of dependencies) {
      const parentItem = await db.marketplaceItem.findUnique({
        where: { id: dep.parentItemId },
        select: {
          id: true,
          name: true,
          creatorId: true,
          creator: {
            select: {
              displayName: true,
              stripeAccountId: true,
            },
          },
        },
      });

      enrichedDeps.push({
        parentItemId: dep.parentItemId,
        derivationType: dep.derivationType,
        parentLicenseSnapshot: dep.parentLicenseSnapshot,
        parentItem,
      });
    }

    return enrichedDeps;
  }

  /**
   * Parse license snapshot from JSON
   */
  private parseLicenseSnapshot(snapshot: Prisma.JsonValue | null): {
    derivative?: {
      allowFork?: boolean;
      requireCredit?: boolean;
      requireRoyalty?: boolean;
      royaltyRate?: number;
      commercialDerivatives?: boolean;
    };
    resale?: {
      allowResale?: boolean;
      allowMarketplace?: boolean;
      allowBundling?: boolean;
    };
  } | null {
    if (!snapshot) return null;
    if (typeof snapshot !== 'object') return null;
    return snapshot as any;
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

export const royaltyCalculationService = new RoyaltyCalculationService();

export default RoyaltyCalculationService;

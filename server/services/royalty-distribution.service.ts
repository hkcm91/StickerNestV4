/**
 * StickerNest v2 - Royalty Distribution Service
 *
 * Executes royalty payments to creators via Stripe Connect transfers.
 * Handles minimum payout thresholds, retry logic, and distribution tracking.
 *
 * Features:
 * - Execute Stripe Connect transfers for each royalty recipient
 * - Handle minimum payout thresholds ($1.00 default)
 * - Retry failed transfers with exponential backoff
 * - Track distribution status in database
 * - Hold payments for recipients without Stripe accounts
 *
 * @version 1.0.0
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import { stripe } from '../payments/stripe.js';
import { royaltyCalculationService, type RoyaltyCalculation, type RoyaltyBreakdownItem } from './royalty-calculation.service.js';
import { platformSettings } from '../config/stripe.js';
import type Stripe from 'stripe';

// =============================================================================
// Types
// =============================================================================

export interface DistributionResult {
  purchaseId: string;
  totalDistributed: number;
  totalHeld: number;
  distributions: IndividualDistribution[];
  errors: DistributionError[];
  completedAt: Date;
}

export interface IndividualDistribution {
  recipientUserId: string;
  parentItemId: string;
  amountCents: number;
  stripeTransferId?: string;
  status: 'transferred' | 'held' | 'failed' | 'below_minimum';
  heldReason?: string;
  error?: string;
}

export interface DistributionError {
  recipientUserId: string;
  amountCents: number;
  error: string;
  retryable: boolean;
}

export interface PendingRoyalty {
  userId: string;
  displayName?: string;
  totalPendingCents: number;
  purchases: Array<{
    purchaseId: string;
    itemName: string;
    amountCents: number;
    heldAt: Date;
    heldReason: string;
  }>;
}

// =============================================================================
// Constants
// =============================================================================

const MIN_TRANSFER_CENTS = 100; // $1.00 minimum transfer
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_BASE_DELAY_MS = 1000;

// =============================================================================
// Royalty Distribution Service
// =============================================================================

class RoyaltyDistributionService {
  /**
   * Distribute royalties for a completed purchase
   */
  async distributeRoyalties(
    purchaseId: string,
    calculation?: RoyaltyCalculation
  ): Promise<DistributionResult> {
    const startTime = Date.now();

    // Get or calculate royalties
    if (!calculation) {
      calculation = await royaltyCalculationService.calculateRoyaltiesForPurchase(purchaseId);
    }

    const distributions: IndividualDistribution[] = [];
    const errors: DistributionError[] = [];
    let totalDistributed = 0;
    let totalHeld = 0;

    // Process each royalty recipient
    for (const item of calculation.breakdown) {
      const distribution = await this.processRoyaltyItem(purchaseId, item);
      distributions.push(distribution);

      if (distribution.status === 'transferred') {
        totalDistributed += distribution.amountCents;
      } else if (distribution.status === 'held') {
        totalHeld += distribution.amountCents;
      } else if (distribution.status === 'failed') {
        errors.push({
          recipientUserId: distribution.recipientUserId,
          amountCents: distribution.amountCents,
          error: distribution.error || 'Unknown error',
          retryable: true,
        });
      }
    }

    // Update purchase record with royalty totals
    await this.updatePurchaseRoyaltyTotals(purchaseId, totalDistributed, totalHeld);

    const result: DistributionResult = {
      purchaseId,
      totalDistributed,
      totalHeld,
      distributions,
      errors,
      completedAt: new Date(),
    };

    log.info('[RoyaltyDistribution] Completed distribution', {
      purchaseId,
      totalDistributed,
      totalHeld,
      distributionCount: distributions.length,
      errorCount: errors.length,
      durationMs: Date.now() - startTime,
    });

    return result;
  }

  /**
   * Process a single royalty item
   */
  private async processRoyaltyItem(
    purchaseId: string,
    item: RoyaltyBreakdownItem
  ): Promise<IndividualDistribution> {
    const primaryRecipient = item.recipients.find(r => r.role === 'creator') || item.recipients[0];

    if (!primaryRecipient) {
      // No recipient - record as held
      return this.createHeldDistribution(
        purchaseId,
        item,
        'unknown',
        'no_recipient'
      );
    }

    // Check minimum amount
    if (item.royaltyAmountCents < MIN_TRANSFER_CENTS) {
      return this.createHeldDistribution(
        purchaseId,
        item,
        primaryRecipient.userId,
        'below_minimum',
        `Amount ($${(item.royaltyAmountCents / 100).toFixed(2)}) below minimum threshold ($${(MIN_TRANSFER_CENTS / 100).toFixed(2)})`
      );
    }

    // Check for Stripe account
    if (!primaryRecipient.stripeAccountId) {
      return this.createHeldDistribution(
        purchaseId,
        item,
        primaryRecipient.userId,
        'no_stripe_account',
        'Recipient has not connected a Stripe account'
      );
    }

    // Attempt transfer
    try {
      const transfer = await this.executeTransfer(
        item.royaltyAmountCents,
        primaryRecipient.stripeAccountId,
        `Royalty from ${item.parentItemName} sale (Purchase: ${purchaseId})`
      );

      // Record successful distribution
      await this.recordDistribution(purchaseId, item, primaryRecipient.userId, {
        stripeTransferId: transfer.id,
        status: 'completed',
      });

      return {
        recipientUserId: primaryRecipient.userId,
        parentItemId: item.parentItemId,
        amountCents: item.royaltyAmountCents,
        stripeTransferId: transfer.id,
        status: 'transferred',
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Transfer failed';

      // Record failed distribution
      await this.recordDistribution(purchaseId, item, primaryRecipient.userId, {
        status: 'failed',
        errorMessage,
      });

      return {
        recipientUserId: primaryRecipient.userId,
        parentItemId: item.parentItemId,
        amountCents: item.royaltyAmountCents,
        status: 'failed',
        error: errorMessage,
      };
    }
  }

  /**
   * Create a held distribution record
   */
  private async createHeldDistribution(
    purchaseId: string,
    item: RoyaltyBreakdownItem,
    userId: string,
    heldReason: string,
    heldMessage?: string
  ): Promise<IndividualDistribution> {
    await this.recordDistribution(purchaseId, item, userId, {
      status: 'pending',
      errorMessage: heldMessage || heldReason,
    });

    return {
      recipientUserId: userId,
      parentItemId: item.parentItemId,
      amountCents: item.royaltyAmountCents,
      status: heldReason === 'below_minimum' ? 'below_minimum' : 'held',
      heldReason: heldMessage || heldReason,
    };
  }

  /**
   * Execute a Stripe transfer
   */
  private async executeTransfer(
    amountCents: number,
    destinationAccountId: string,
    description: string
  ): Promise<Stripe.Transfer> {
    if (!stripe) {
      throw new Error('Stripe is not configured');
    }

    return stripe.transfers.create({
      amount: amountCents,
      currency: platformSettings.currency,
      destination: destinationAccountId,
      description,
    });
  }

  /**
   * Record a distribution in the database
   */
  private async recordDistribution(
    purchaseId: string,
    item: RoyaltyBreakdownItem,
    recipientUserId: string,
    data: {
      stripeTransferId?: string;
      status: 'pending' | 'completed' | 'failed';
      errorMessage?: string;
    }
  ): Promise<void> {
    await db.royaltyDistribution.create({
      data: {
        purchaseId,
        recipientUserId,
        sourceItemId: item.parentItemId,
        royaltyRate: item.royaltyRate,
        amountCents: item.royaltyAmountCents,
        stripeTransferId: data.stripeTransferId,
        transferStatus: data.status,
        transferredAt: data.status === 'completed' ? new Date() : null,
        errorMessage: data.errorMessage,
        retryCount: 0,
      },
    });
  }

  /**
   * Update purchase record with royalty totals
   */
  private async updatePurchaseRoyaltyTotals(
    purchaseId: string,
    totalDistributed: number,
    totalHeld: number
  ): Promise<void> {
    await db.marketplacePurchase.update({
      where: { id: purchaseId },
      data: {
        royaltiesDistributed: totalDistributed,
        royaltiesPending: totalHeld,
      },
    });
  }

  /**
   * Retry failed distributions
   */
  async retryFailedDistributions(): Promise<{
    processed: number;
    succeeded: number;
    failed: number;
  }> {
    // Find failed distributions that haven't exceeded retry limit
    const failedDistributions = await db.royaltyDistribution.findMany({
      where: {
        transferStatus: 'failed',
        retryCount: { lt: MAX_RETRY_ATTEMPTS },
      },
      include: {
        purchase: {
          select: { id: true },
        },
      },
      take: 100, // Process in batches
    });

    let succeeded = 0;
    let failed = 0;

    for (const dist of failedDistributions) {
      // Get recipient's current Stripe account (via CreatorAccount relation)
      const user = await db.user.findUnique({
        where: { id: dist.recipientUserId },
        select: { creatorAccount: { select: { stripeAccountId: true } } },
      });

      if (!user?.creatorAccount?.stripeAccountId) {
        // Still no Stripe account - update to pending
        await db.royaltyDistribution.update({
          where: { id: dist.id },
          data: {
            transferStatus: 'pending',
            errorMessage: 'Awaiting Stripe account connection',
          },
        });
        continue;
      }

      // Retry transfer with exponential backoff
      const delay = RETRY_BASE_DELAY_MS * Math.pow(2, dist.retryCount);
      await new Promise(resolve => setTimeout(resolve, delay));

      try {
        // Get source item name for description
        const sourceItem = await db.marketplaceItem.findUnique({
          where: { id: dist.sourceItemId },
          select: { name: true },
        });

        const transfer = await this.executeTransfer(
          dist.amountCents,
          user.creatorAccount!.stripeAccountId,
          `Royalty from ${sourceItem?.name || 'Unknown'} sale (Retry ${dist.retryCount + 1})`
        );

        // Update distribution record
        await db.royaltyDistribution.update({
          where: { id: dist.id },
          data: {
            stripeTransferId: transfer.id,
            transferStatus: 'completed',
            transferredAt: new Date(),
            errorMessage: null,
          },
        });

        succeeded++;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Transfer failed';

        await db.royaltyDistribution.update({
          where: { id: dist.id },
          data: {
            retryCount: { increment: 1 },
            errorMessage,
          },
        });

        failed++;
      }
    }

    log.info('[RoyaltyDistribution] Retry batch completed', {
      processed: failedDistributions.length,
      succeeded,
      failed,
    });

    return {
      processed: failedDistributions.length,
      succeeded,
      failed,
    };
  }

  /**
   * Process pending distributions for users who just connected Stripe
   */
  async processPendingForUser(userId: string): Promise<{
    processed: number;
    distributed: number;
  }> {
    // Get user's Stripe account (via CreatorAccount relation)
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { creatorAccount: { select: { stripeAccountId: true } } },
    });

    if (!user?.creatorAccount?.stripeAccountId) {
      return { processed: 0, distributed: 0 };
    }

    // Find pending distributions for this user
    const pendingDistributions = await db.royaltyDistribution.findMany({
      where: {
        recipientUserId: userId,
        transferStatus: 'pending',
      },
      include: {
        purchase: {
          select: { id: true },
        },
      },
    });

    let distributed = 0;

    for (const dist of pendingDistributions) {
      // Check minimum amount - if still below, aggregate check could happen later
      if (dist.amountCents < MIN_TRANSFER_CENTS) {
        continue;
      }

      try {
        const sourceItem = await db.marketplaceItem.findUnique({
          where: { id: dist.sourceItemId },
          select: { name: true },
        });

        const transfer = await this.executeTransfer(
          dist.amountCents,
          user.creatorAccount!.stripeAccountId,
          `Royalty from ${sourceItem?.name || 'Unknown'} sale (Delayed payout)`
        );

        await db.royaltyDistribution.update({
          where: { id: dist.id },
          data: {
            stripeTransferId: transfer.id,
            transferStatus: 'completed',
            transferredAt: new Date(),
            errorMessage: null,
          },
        });

        distributed += dist.amountCents;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Transfer failed';

        await db.royaltyDistribution.update({
          where: { id: dist.id },
          data: {
            transferStatus: 'failed',
            errorMessage,
            retryCount: 1,
          },
        });
      }
    }

    log.info('[RoyaltyDistribution] Processed pending for user', {
      userId,
      processed: pendingDistributions.length,
      distributed,
    });

    return {
      processed: pendingDistributions.length,
      distributed,
    };
  }

  /**
   * Get pending royalties for a user
   */
  async getPendingRoyalties(userId: string): Promise<PendingRoyalty | null> {
    const pendingDistributions = await db.royaltyDistribution.findMany({
      where: {
        recipientUserId: userId,
        transferStatus: { in: ['pending', 'failed'] },
      },
      include: {
        purchase: {
          select: {
            id: true,
            createdAt: true,
            item: {
              select: { name: true },
            },
          },
        },
      },
    });

    if (pendingDistributions.length === 0) {
      return null;
    }

    const user = await db.user.findUnique({
      where: { id: userId },
      select: { displayName: true },
    });

    const totalPendingCents = pendingDistributions.reduce(
      (sum, d) => sum + d.amountCents,
      0
    );

    return {
      userId,
      displayName: user?.displayName || undefined,
      totalPendingCents,
      purchases: pendingDistributions.map(d => ({
        purchaseId: d.purchaseId,
        itemName: d.purchase?.item?.name || 'Unknown',
        amountCents: d.amountCents,
        heldAt: d.createdAt,
        heldReason: d.errorMessage || 'Awaiting payout',
      })),
    };
  }

  /**
   * Get distribution history for a user (as recipient)
   */
  async getReceivedRoyalties(
    userId: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<{
    distributions: Array<{
      id: string;
      purchaseId: string;
      sourceItemName: string;
      amountCents: number;
      status: string;
      transferredAt: Date | null;
      createdAt: Date;
    }>;
    total: number;
    totalReceivedCents: number;
  }> {
    const { limit = 20, offset = 0 } = options;

    const [distributions, total, totalReceived] = await Promise.all([
      db.royaltyDistribution.findMany({
        where: { recipientUserId: userId },
        include: {
          purchase: {
            select: {
              item: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.royaltyDistribution.count({
        where: { recipientUserId: userId },
      }),
      db.royaltyDistribution.aggregate({
        where: {
          recipientUserId: userId,
          transferStatus: 'completed',
        },
        _sum: { amountCents: true },
      }),
    ]);

    return {
      distributions: distributions.map(d => ({
        id: d.id,
        purchaseId: d.purchaseId,
        sourceItemName: d.purchase?.item?.name || 'Unknown',
        amountCents: d.amountCents,
        status: d.transferStatus,
        transferredAt: d.transferredAt,
        createdAt: d.createdAt,
      })),
      total,
      totalReceivedCents: totalReceived._sum.amountCents || 0,
    };
  }

  /**
   * Get distribution history for items sold by a user
   */
  async getPaidRoyalties(
    userId: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<{
    distributions: Array<{
      id: string;
      recipientName: string;
      sourceItemName: string;
      amountCents: number;
      status: string;
      transferredAt: Date | null;
      createdAt: Date;
    }>;
    total: number;
    totalPaidCents: number;
  }> {
    const { limit = 20, offset = 0 } = options;

    // Get purchases of items created by this user
    const userItems = await db.marketplaceItem.findMany({
      where: { creatorId: userId },
      select: { id: true },
    });
    const userItemIds = userItems.map(i => i.id);

    const [distributions, total, totalPaid] = await Promise.all([
      db.royaltyDistribution.findMany({
        where: {
          purchase: { itemId: { in: userItemIds } },
        },
        include: {
          purchase: {
            select: {
              item: { select: { name: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      db.royaltyDistribution.count({
        where: {
          purchase: { itemId: { in: userItemIds } },
        },
      }),
      db.royaltyDistribution.aggregate({
        where: {
          purchase: { itemId: { in: userItemIds } },
          transferStatus: 'completed',
        },
        _sum: { amountCents: true },
      }),
    ]);

    // Get recipient names
    const recipientIds = [...new Set(distributions.map(d => d.recipientUserId))];
    const recipients = await db.user.findMany({
      where: { id: { in: recipientIds } },
      select: { id: true, displayName: true },
    });
    const recipientMap = new Map(recipients.map(r => [r.id, r.displayName || 'Unknown']));

    return {
      distributions: distributions.map(d => ({
        id: d.id,
        recipientName: recipientMap.get(d.recipientUserId) || 'Unknown',
        sourceItemName: d.purchase?.item?.name || 'Unknown',
        amountCents: d.amountCents,
        status: d.transferStatus,
        transferredAt: d.transferredAt,
        createdAt: d.createdAt,
      })),
      total,
      totalPaidCents: totalPaid._sum.amountCents || 0,
    };
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

export const royaltyDistributionService = new RoyaltyDistributionService();

export default RoyaltyDistributionService;

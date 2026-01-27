/**
 * StickerNest v2 - Admin Service
 *
 * Handles admin operations for marketplace moderation:
 * - Content review queue
 * - Approval/rejection workflow
 * - User verification
 * - Featured item management
 *
 * Note: Many features are stubbed out pending database migration.
 * The following are not yet implemented in production:
 * - isApproved, approvedAt, approvedBy, rejectedAt, rejectionReason fields on MarketplaceItem
 * - marketplaceReviewLog table
 * - creatorId/author relation on MarketplaceItem
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import { NotFoundError, ForbiddenError } from '../utils/AppErrors.js';

// ============================================================================
// TYPES
// ============================================================================

export interface ReviewQueueItem {
  id: string;
  name: string;
  slug: string;
  itemType: string;
  description: string;
  thumbnailUrl: string | null;
  isFree: boolean;
  oneTimePrice: number | null;
  submittedAt: Date;
  // Author info not available - creatorId column doesn't exist in production yet
  author: null;
  stats: {
    previousItems: number;
    totalSales: number;
  };
}

export interface ReviewAction {
  itemId: string;
  action: 'approve' | 'reject' | 'request_changes';
  reason?: string;
  notes?: string;
}

export interface ReviewDecision {
  id: string;
  itemId: string;
  reviewerId: string;
  action: string;
  reason: string | null;
  notes: string | null;
  createdAt: Date;
}

export interface AdminStats {
  pendingReviews: number;
  approvedToday: number;
  rejectedToday: number;
  totalItems: number;
  totalCreators: number;
  totalRevenue: number;
}

// ============================================================================
// ADMIN SERVICE
// ============================================================================

export class AdminService {
  /**
   * Check if user is an admin
   * Note: Role is stored in the profiles table (Supabase auth)
   */
  async isAdmin(userId: string): Promise<boolean> {
    const profile = await db.profiles.findUnique({
      where: { id: userId },
      select: { role: true },
    });

    return profile?.role === 'admin' || profile?.role === 'moderator';
  }

  /**
   * Require admin access
   */
  async requireAdmin(userId: string): Promise<void> {
    const isAdmin = await this.isAdmin(userId);
    if (!isAdmin) {
      throw new ForbiddenError('Admin access required');
    }
  }

  /**
   * Get items pending review
   * Note: Review workflow not yet implemented - returns all published items
   */
  async getReviewQueue(
    limit: number = 20,
    offset: number = 0,
    itemType?: string
  ): Promise<{ items: ReviewQueueItem[]; total: number }> {
    const where: Record<string, unknown> = {
      isPublished: true,
    };

    if (itemType) {
      where.itemType = itemType;
    }

    const [items, total] = await Promise.all([
      db.marketplaceItem.findMany({
        where,
        orderBy: { createdAt: 'asc' },
        skip: offset,
        take: limit,
      }),
      db.marketplaceItem.count({ where }),
    ]);

    const result: ReviewQueueItem[] = items.map((item) => ({
      id: item.id,
      name: item.name,
      slug: item.slug,
      itemType: item.itemType,
      description: item.description || '',
      thumbnailUrl: item.thumbnailUrl,
      isFree: item.isFree,
      oneTimePrice: item.oneTimePrice,
      submittedAt: item.createdAt,
      author: null,
      stats: {
        previousItems: 0,
        totalSales: 0,
      },
    }));

    return { items: result, total };
  }

  /**
   * Approve an item
   * Note: Approval workflow not yet implemented in schema
   */
  async approveItem(
    reviewerId: string,
    itemId: string,
    _notes?: string
  ): Promise<void> {
    await this.requireAdmin(reviewerId);

    const item = await db.marketplaceItem.findUnique({
      where: { id: itemId },
    });

    if (!item) {
      throw new NotFoundError('Item', itemId);
    }

    // Approval fields not yet in schema - log for now
    log.info(`[Admin] Item ${itemId} would be approved by ${reviewerId} (not yet implemented)`);
  }

  /**
   * Reject an item
   * Note: Rejection workflow not yet implemented in schema
   */
  async rejectItem(
    reviewerId: string,
    itemId: string,
    reason: string,
    _notes?: string
  ): Promise<void> {
    await this.requireAdmin(reviewerId);

    const item = await db.marketplaceItem.findUnique({
      where: { id: itemId },
    });

    if (!item) {
      throw new NotFoundError('Item', itemId);
    }

    // Rejection fields not yet in schema - log for now
    log.info(`[Admin] Item ${itemId} would be rejected by ${reviewerId}: ${reason} (not yet implemented)`);
  }

  /**
   * Request changes on an item
   * Note: Review workflow not yet implemented in schema
   */
  async requestChanges(
    reviewerId: string,
    itemId: string,
    reason: string,
    _notes?: string
  ): Promise<void> {
    await this.requireAdmin(reviewerId);

    const item = await db.marketplaceItem.findUnique({
      where: { id: itemId },
    });

    if (!item) {
      throw new NotFoundError('Item', itemId);
    }

    // Review log not yet in schema - log for now
    log.info(`[Admin] Changes would be requested for item ${itemId} by ${reviewerId}: ${reason} (not yet implemented)`);
  }

  /**
   * Get review history for an item
   * Note: Review log not yet implemented in schema
   */
  async getReviewHistory(_itemId: string): Promise<ReviewDecision[]> {
    // marketplaceReviewLog not yet in schema
    return [];
  }

  /**
   * Toggle featured status
   */
  async toggleFeatured(
    adminId: string,
    itemId: string,
    featured: boolean
  ): Promise<void> {
    await this.requireAdmin(adminId);

    await db.marketplaceItem.update({
      where: { id: itemId },
      data: {
        isFeatured: featured,
      },
    });

    log.info(`[Admin] Item ${itemId} featured: ${featured} by ${adminId}`);
  }

  /**
   * Verify a creator
   * Note: Verification status is stored in the profiles table
   */
  async verifyCreator(adminId: string, userId: string): Promise<void> {
    await this.requireAdmin(adminId);

    await db.profiles.update({
      where: { id: userId },
      data: {
        is_verified: true,
      },
    });

    log.info(`[Admin] User ${userId} verified by ${adminId}`);
  }

  /**
   * Get admin dashboard stats
   * Note: Some stats not available due to missing schema fields
   */
  async getDashboardStats(): Promise<AdminStats> {
    const [totalItems, totalCreators, revenueData] = await Promise.all([
      db.marketplaceItem.count({
        where: { isPublished: true },
      }),
      db.creatorAccount.count({
        where: { status: 'active' },
      }),
      db.marketplacePurchase.aggregate({
        where: { status: 'active' },
        _sum: { platformFee: true },
      }),
    ]);

    return {
      pendingReviews: 0, // Not yet implemented
      approvedToday: 0, // Not yet implemented
      rejectedToday: 0, // Not yet implemented
      totalItems,
      totalCreators,
      totalRevenue: revenueData._sum.platformFee || 0,
    };
  }

  /**
   * Get flagged/reported items
   * Note: Reporting system not yet implemented
   */
  async getFlaggedItems(limit: number = 20): Promise<ReviewQueueItem[]> {
    // This would query a reports table - not yet implemented
    const items = await db.marketplaceItem.findMany({
      where: {
        isPublished: true,
      },
      take: limit,
    });

    return items.map((item) => ({
      id: item.id,
      name: item.name,
      slug: item.slug,
      itemType: item.itemType,
      description: item.description || '',
      thumbnailUrl: item.thumbnailUrl,
      isFree: item.isFree,
      oneTimePrice: item.oneTimePrice,
      submittedAt: item.createdAt,
      author: null,
      stats: {
        previousItems: 0,
        totalSales: 0,
      },
    }));
  }
}

// Export singleton
export const adminService = new AdminService();

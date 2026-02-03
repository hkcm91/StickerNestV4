/**
 * BlockService
 * ============
 *
 * Provides block/unblock functionality and block status checking.
 * Used by stores and components to enforce blocking rules across the app.
 *
 * ## Features
 * - Block/unblock users via backend API
 * - Check if a user is blocked
 * - Get list of blocked users
 * - Filter arrays by blocked status
 *
 * ## Architecture
 *
 * The BlockService works in conjunction with useBlockStore:
 * - BlockService handles API communication
 * - useBlockStore maintains client-side cache of blocked user IDs
 * - Components use the store for quick lookups, service for mutations
 *
 * ## Backend Endpoints
 * - POST /api/social/block/:userId - Block a user
 * - DELETE /api/social/unblock/:userId - Unblock a user
 * - GET /api/social/blocked - Get blocked users list
 * - GET /api/social/block-status/:userId - Check if user is blocked
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';

// ==================
// Types
// ==================

export type BlockReason = 'spam' | 'harassment' | 'inappropriate' | 'other';

export interface BlockedUser {
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  reason: BlockReason | null;
  blockedAt: string;
}

export interface BlockResult {
  success: boolean;
  error?: string;
}

export interface BlockStatusResult {
  isBlocked: boolean;
  isBlockedBy: boolean;
  error?: string;
}

export interface BlockedUsersResult {
  users: BlockedUser[];
  error?: string;
}

// ==================
// BlockService
// ==================

export const BlockService = {
  /**
   * Block a user
   *
   * @param userId - ID of the user to block
   * @param reason - Optional reason for blocking
   * @returns Result indicating success or failure
   *
   * @example
   * const result = await BlockService.blockUser('user-123', 'spam');
   * if (result.success) {
   *   console.log('User blocked successfully');
   * }
   */
  async blockUser(userId: string, reason?: BlockReason): Promise<BlockResult> {
    if (isLocalDevMode || !supabaseClient) {
      // Mock for local development
      await new Promise((r) => setTimeout(r, 300));
      console.log('[BlockService] Mock: Blocked user', userId, reason);
      return { success: true };
    }

    try {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      // Cannot block yourself
      if (user.id === userId) {
        return { success: false, error: 'Cannot block yourself' };
      }

      // First, remove any existing follow relationships
      await supabaseClient.from('follows').delete().or(
        `and(follower_id.eq.${user.id},following_id.eq.${userId}),and(follower_id.eq.${userId},following_id.eq.${user.id})`
      );

      // Create the block
      const { error } = await supabaseClient.from('blocks').upsert(
        {
          blocker_id: user.id,
          blocked_id: userId,
          reason: reason || null,
        },
        {
          onConflict: 'blocker_id,blocked_id',
        }
      );

      if (error) {
        console.error('[BlockService] Failed to block user:', error);
        return { success: false, error: error.message };
      }

      console.log('[BlockService] Successfully blocked user:', userId);
      return { success: true };
    } catch (err) {
      console.error('[BlockService] Block user error:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to block user',
      };
    }
  },

  /**
   * Unblock a user
   *
   * @param userId - ID of the user to unblock
   * @returns Result indicating success or failure
   */
  async unblockUser(userId: string): Promise<BlockResult> {
    if (isLocalDevMode || !supabaseClient) {
      await new Promise((r) => setTimeout(r, 300));
      console.log('[BlockService] Mock: Unblocked user', userId);
      return { success: true };
    }

    try {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      const { error } = await supabaseClient
        .from('blocks')
        .delete()
        .eq('blocker_id', user.id)
        .eq('blocked_id', userId);

      if (error) {
        console.error('[BlockService] Failed to unblock user:', error);
        return { success: false, error: error.message };
      }

      console.log('[BlockService] Successfully unblocked user:', userId);
      return { success: true };
    } catch (err) {
      console.error('[BlockService] Unblock user error:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to unblock user',
      };
    }
  },

  /**
   * Get list of users blocked by the current user
   *
   * @returns List of blocked users with their info
   */
  async getBlockedUsers(): Promise<BlockedUsersResult> {
    if (isLocalDevMode || !supabaseClient) {
      await new Promise((r) => setTimeout(r, 200));
      return { users: [] };
    }

    try {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();
      if (!user) {
        return { users: [], error: 'Not authenticated' };
      }

      const { data, error } = await supabaseClient
        .from('blocks')
        .select(
          `
          blocked_id,
          reason,
          created_at,
          profiles:blocked_id (username, display_name, avatar_url)
        `
        )
        .eq('blocker_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('[BlockService] Failed to get blocked users:', error);
        return { users: [], error: error.message };
      }

      const users: BlockedUser[] = (data || []).map(
        (row: {
          blocked_id: string;
          reason: BlockReason | null;
          created_at: string;
          profiles: { username: string; display_name: string | null; avatar_url: string | null } | null;
        }) => ({
          userId: row.blocked_id,
          username: row.profiles?.username || 'unknown',
          displayName: row.profiles?.display_name || null,
          avatarUrl: row.profiles?.avatar_url || null,
          reason: row.reason,
          blockedAt: row.created_at,
        })
      );

      return { users };
    } catch (err) {
      console.error('[BlockService] Get blocked users error:', err);
      return {
        users: [],
        error: err instanceof Error ? err.message : 'Failed to get blocked users',
      };
    }
  },

  /**
   * Check block status between current user and another user
   *
   * Returns whether:
   * - isBlocked: current user has blocked the target user
   * - isBlockedBy: target user has blocked current user
   *
   * @param userId - ID of the user to check
   * @returns Block status in both directions
   */
  async isBlocked(userId: string): Promise<BlockStatusResult> {
    if (isLocalDevMode || !supabaseClient) {
      return { isBlocked: false, isBlockedBy: false };
    }

    try {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();
      if (!user) {
        return { isBlocked: false, isBlockedBy: false, error: 'Not authenticated' };
      }

      // Check if current user blocked target
      const { data: blockedData } = await supabaseClient
        .from('blocks')
        .select('id')
        .eq('blocker_id', user.id)
        .eq('blocked_id', userId)
        .single();

      // Check if target blocked current user
      const { data: blockedByData } = await supabaseClient
        .from('blocks')
        .select('id')
        .eq('blocker_id', userId)
        .eq('blocked_id', user.id)
        .single();

      return {
        isBlocked: !!blockedData,
        isBlockedBy: !!blockedByData,
      };
    } catch (err) {
      console.error('[BlockService] Check block status error:', err);
      return {
        isBlocked: false,
        isBlockedBy: false,
        error: err instanceof Error ? err.message : 'Failed to check block status',
      };
    }
  },

  /**
   * Check block status for multiple users at once
   *
   * @param userIds - Array of user IDs to check
   * @returns Map of userId to block status
   */
  async checkBlockStatusBatch(
    userIds: string[]
  ): Promise<Map<string, { isBlocked: boolean; isBlockedBy: boolean }>> {
    const result = new Map<string, { isBlocked: boolean; isBlockedBy: boolean }>();

    // Initialize all as not blocked
    userIds.forEach((id) => result.set(id, { isBlocked: false, isBlockedBy: false }));

    if (isLocalDevMode || !supabaseClient || userIds.length === 0) {
      return result;
    }

    try {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();
      if (!user) {
        return result;
      }

      // Get blocks by current user
      const { data: blockedData } = await supabaseClient
        .from('blocks')
        .select('blocked_id')
        .eq('blocker_id', user.id)
        .in('blocked_id', userIds);

      // Get blocks of current user
      const { data: blockedByData } = await supabaseClient
        .from('blocks')
        .select('blocker_id')
        .eq('blocked_id', user.id)
        .in('blocker_id', userIds);

      // Update result map
      (blockedData || []).forEach((row: { blocked_id: string }) => {
        const existing = result.get(row.blocked_id);
        if (existing) {
          existing.isBlocked = true;
        }
      });

      (blockedByData || []).forEach((row: { blocker_id: string }) => {
        const existing = result.get(row.blocker_id);
        if (existing) {
          existing.isBlockedBy = true;
        }
      });

      return result;
    } catch (err) {
      console.error('[BlockService] Batch check error:', err);
      return result;
    }
  },

  /**
   * Filter an array to remove blocked users
   *
   * @param items - Array of items with user IDs
   * @param blockedIds - Set of blocked user IDs
   * @param getUserId - Function to extract user ID from item
   * @returns Filtered array without blocked users
   */
  filterBlockedUsers<T>(
    items: T[],
    blockedIds: Set<string>,
    getUserId: (item: T) => string | undefined
  ): T[] {
    if (blockedIds.size === 0) return items;

    return items.filter((item) => {
      const userId = getUserId(item);
      return userId ? !blockedIds.has(userId) : true;
    });
  },

  /**
   * Check if interaction with a user should be blocked
   *
   * @param userId - User to check
   * @param blockedIds - Set of blocked user IDs
   * @param blockedByIds - Set of user IDs who blocked current user
   * @returns true if interaction should be blocked
   */
  shouldBlockInteraction(
    userId: string,
    blockedIds: Set<string>,
    blockedByIds?: Set<string>
  ): boolean {
    if (blockedIds.has(userId)) return true;
    if (blockedByIds && blockedByIds.has(userId)) return true;
    return false;
  },
};

export default BlockService;

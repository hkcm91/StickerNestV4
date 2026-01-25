/**
 * SupabaseFollowService
 *
 * Manages follow relationships directly via Supabase when configured.
 * Uses the public.follows and public.profiles tables from migration 003.
 * Falls back to backend API when Supabase is not configured.
 *
 * ## Features
 * - Follow/unfollow users
 * - Activity logging (creates feed entries)
 * - Notification creation (notifies followed user)
 * - Realtime support via postgres_changes (see useFollowRealtime hook)
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { followApi } from '../api';

// ==================
// Activity & Notification Helpers
// ==================

/**
 * Create an activity entry for the feed.
 * Activities are used to show "X followed Y" in the global/user feed.
 */
async function createFollowActivity(
  actorId: string,
  targetUserId: string
): Promise<void> {
  if (!supabaseClient) return;

  try {
    const { error } = await supabaseClient
      .from('activities')
      .insert({
        actor_id: actorId,
        verb: 'follow',
        object_type: 'user',
        object_id: targetUserId,
        metadata: {},
      });

    if (error) {
      console.error('[SupabaseFollow] Failed to create activity:', error);
    } else {
      console.log('[SupabaseFollow] Activity created for follow');
    }
  } catch (err) {
    console.error('[SupabaseFollow] Activity creation error:', err);
  }
}

/**
 * Create a notification for the followed user.
 * This notifies them that someone started following them.
 */
async function createFollowNotification(
  actorId: string,
  recipientId: string
): Promise<void> {
  if (!supabaseClient) return;

  try {
    const { error } = await supabaseClient
      .from('notifications')
      .insert({
        recipient_id: recipientId,
        actor_id: actorId,
        type: 'follow',
        metadata: {},
      });

    if (error) {
      console.error('[SupabaseFollow] Failed to create notification:', error);
    } else {
      console.log('[SupabaseFollow] Notification created for follow');
    }
  } catch (err) {
    console.error('[SupabaseFollow] Notification creation error:', err);
  }
}

/**
 * Create an activity entry for unfollow action.
 * This is optional - unfollows are typically less important for feeds.
 */
async function createUnfollowActivity(
  actorId: string,
  targetUserId: string
): Promise<void> {
  if (!supabaseClient) return;

  try {
    const { error } = await supabaseClient
      .from('activities')
      .insert({
        actor_id: actorId,
        verb: 'unfollow',
        object_type: 'user',
        object_id: targetUserId,
        metadata: {},
      });

    if (error) {
      console.error('[SupabaseFollow] Failed to create unfollow activity:', error);
    }
  } catch (err) {
    console.error('[SupabaseFollow] Unfollow activity creation error:', err);
  }
}

export interface FollowUser {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
  followedAt?: string;
}

export interface FollowResult {
  success: boolean;
  error?: string;
}

export interface FollowStatusResult {
  isFollowing: boolean;
}

export interface FollowListResult {
  items: FollowUser[];
  total: number;
}

/**
 * Check if we can use Supabase directly
 */
function canUseSupabase(): boolean {
  return !isLocalDevMode && !!supabaseClient;
}

/**
 * SupabaseFollowService - Direct Supabase operations for follow system
 */
export const SupabaseFollowService = {
  /**
   * Follow a user
   */
  async follow(targetUserId: string): Promise<FollowResult> {
    if (!canUseSupabase()) {
      // Fall back to backend API
      const result = await followApi.follow(targetUserId);
      return {
        success: result.success,
        error: result.error?.message,
      };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      const { error } = await supabaseClient!
        .from('follows')
        .insert({
          follower_id: user.id,
          following_id: targetUserId,
        });

      if (error) {
        // Handle duplicate key error (already following)
        if (error.code === '23505') {
          return { success: true }; // Already following, treat as success
        }
        console.error('[SupabaseFollow] Insert error:', error);
        return { success: false, error: error.message };
      }

      // Create activity and notification in parallel (fire-and-forget)
      // These are non-critical operations that shouldn't block the follow action
      Promise.all([
        createFollowActivity(user.id, targetUserId),
        createFollowNotification(user.id, targetUserId),
      ]).catch((err) => {
        console.error('[SupabaseFollow] Side effects error:', err);
      });

      console.log('[SupabaseFollow] Successfully followed user:', targetUserId);
      return { success: true };
    } catch (err) {
      console.error('[SupabaseFollow] Follow failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to follow user'
      };
    }
  },

  /**
   * Unfollow a user
   */
  async unfollow(targetUserId: string): Promise<FollowResult> {
    if (!canUseSupabase()) {
      const result = await followApi.unfollow(targetUserId);
      return {
        success: result.success,
        error: result.error?.message,
      };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      const { error } = await supabaseClient!
        .from('follows')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', targetUserId);

      if (error) {
        console.error('[SupabaseFollow] Delete error:', error);
        return { success: false, error: error.message };
      }

      // Create activity for unfollow (fire-and-forget)
      // Note: We don't create a notification for unfollow - that could be seen as rude
      createUnfollowActivity(user.id, targetUserId).catch((err) => {
        console.error('[SupabaseFollow] Unfollow activity error:', err);
      });

      console.log('[SupabaseFollow] Successfully unfollowed user:', targetUserId);
      return { success: true };
    } catch (err) {
      console.error('[SupabaseFollow] Unfollow failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to unfollow user'
      };
    }
  },

  /**
   * Check if current user is following target user
   */
  async isFollowing(targetUserId: string): Promise<FollowStatusResult> {
    if (!canUseSupabase()) {
      const result = await followApi.isFollowing(targetUserId);
      return {
        isFollowing: result.data?.isFollowing || false,
      };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { isFollowing: false };
      }

      const { data, error } = await supabaseClient!
        .from('follows')
        .select('follower_id')
        .eq('follower_id', user.id)
        .eq('following_id', targetUserId)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
        console.error('[SupabaseFollow] Check status error:', error);
      }

      return { isFollowing: !!data };
    } catch (err) {
      console.error('[SupabaseFollow] isFollowing check failed:', err);
      return { isFollowing: false };
    }
  },

  /**
   * Get followers of a user
   */
  async getFollowers(userId?: string, page = 1, pageSize = 20): Promise<FollowListResult> {
    if (!canUseSupabase()) {
      const result = await followApi.getFollowers(userId, page, pageSize);
      if (result.success && result.data) {
        return {
          items: result.data.items.map(item => ({
            id: item.id,
            username: item.username,
            displayName: item.displayName,
            avatarUrl: item.avatarUrl,
            followedAt: item.followedAt,
          })),
          total: result.data.total,
        };
      }
      return { items: [], total: 0 };
    }

    try {
      let targetId = userId;
      if (!targetId) {
        const { data: { user } } = await supabaseClient!.auth.getUser();
        if (!user) return { items: [], total: 0 };
        targetId = user.id;
      }

      const offset = (page - 1) * pageSize;

      // Get followers with their profile info
      const { data, error, count } = await supabaseClient!
        .from('follows')
        .select(`
          follower_id,
          created_at,
          follower:profiles!follows_follower_id_fkey (
            id,
            username,
            display_name,
            avatar_url,
            bio
          )
        `, { count: 'exact' })
        .eq('following_id', targetId)
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error('[SupabaseFollow] Get followers error:', error);
        return { items: [], total: 0 };
      }

      const items: FollowUser[] = (data || []).map((row: any) => ({
        id: row.follower?.id || row.follower_id,
        username: row.follower?.username || 'unknown',
        displayName: row.follower?.display_name,
        avatarUrl: row.follower?.avatar_url,
        bio: row.follower?.bio,
        followedAt: row.created_at,
      }));

      return { items, total: count || 0 };
    } catch (err) {
      console.error('[SupabaseFollow] getFollowers failed:', err);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get users that a user is following
   */
  async getFollowing(userId?: string, page = 1, pageSize = 20): Promise<FollowListResult> {
    if (!canUseSupabase()) {
      const result = await followApi.getFollowing(userId, page, pageSize);
      if (result.success && result.data) {
        return {
          items: result.data.items.map(item => ({
            id: item.id,
            username: item.username,
            displayName: item.displayName,
            avatarUrl: item.avatarUrl,
            followedAt: item.followedAt,
          })),
          total: result.data.total,
        };
      }
      return { items: [], total: 0 };
    }

    try {
      let targetId = userId;
      if (!targetId) {
        const { data: { user } } = await supabaseClient!.auth.getUser();
        if (!user) return { items: [], total: 0 };
        targetId = user.id;
      }

      const offset = (page - 1) * pageSize;

      // Get following with their profile info
      const { data, error, count } = await supabaseClient!
        .from('follows')
        .select(`
          following_id,
          created_at,
          following:profiles!follows_following_id_fkey (
            id,
            username,
            display_name,
            avatar_url,
            bio
          )
        `, { count: 'exact' })
        .eq('follower_id', targetId)
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error('[SupabaseFollow] Get following error:', error);
        return { items: [], total: 0 };
      }

      const items: FollowUser[] = (data || []).map((row: any) => ({
        id: row.following?.id || row.following_id,
        username: row.following?.username || 'unknown',
        displayName: row.following?.display_name,
        avatarUrl: row.following?.avatar_url,
        bio: row.following?.bio,
        followedAt: row.created_at,
      }));

      return { items, total: count || 0 };
    } catch (err) {
      console.error('[SupabaseFollow] getFollowing failed:', err);
      return { items: [], total: 0 };
    }
  },

  /**
   * Get follower and following counts for a user
   */
  async getCounts(userId: string): Promise<{ followers: number; following: number }> {
    if (!canUseSupabase()) {
      // Backend API doesn't have a dedicated counts endpoint, would need to fetch lists
      return { followers: 0, following: 0 };
    }

    try {
      const [followersResult, followingResult] = await Promise.all([
        supabaseClient!
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', userId),
        supabaseClient!
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', userId),
      ]);

      return {
        followers: followersResult.count || 0,
        following: followingResult.count || 0,
      };
    } catch (err) {
      console.error('[SupabaseFollow] getCounts failed:', err);
      return { followers: 0, following: 0 };
    }
  },
};

export default SupabaseFollowService;

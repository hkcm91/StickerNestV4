/**
 * LikesService
 *
 * Manages canvas likes directly via Supabase when configured.
 * Uses the public.canvas_likes table from migration 001.
 * Falls back to backend API when Supabase is not configured.
 *
 * ## Features
 * - Like/unlike canvases
 * - Activity logging (creates feed entries)
 * - Notification creation (notifies canvas owner)
 * - Batch like status checking
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { request } from '../api/client';
import type { ApiResponse } from '../api/types';

// ==================
// Types
// ==================

export interface LikeResult {
  success: boolean;
  error?: string;
}

export interface LikeStatusResult {
  isLiked: boolean;
}

export interface LikeCountResult {
  count: number;
}

export interface LikeStatusBatchResult {
  likedIds: string[];
}

export interface LikeCountBatchResult {
  counts: Record<string, number>;
}

// ==================
// Activity & Notification Helpers
// ==================

/**
 * Create an activity entry for the feed.
 * Activities are used to show "X liked canvas Y" in the global/user feed.
 */
async function createLikeActivity(
  actorId: string,
  canvasId: string,
  canvasOwnerId: string
): Promise<void> {
  if (!supabaseClient) return;

  try {
    const { error } = await supabaseClient
      .from('activity_feed')
      .insert({
        actor_id: actorId,
        type: 'liked',
        object_type: 'canvas',
        object_id: canvasId,
        target_type: 'user',
        target_id: canvasOwnerId,
        metadata: {},
        visibility: 'public',
      });

    if (error) {
      console.error('[LikesService] Failed to create activity:', error);
    } else {
      console.log('[LikesService] Activity created for like');
    }
  } catch (err) {
    console.error('[LikesService] Activity creation error:', err);
  }
}

/**
 * Create a notification for the canvas owner.
 * This notifies them that someone liked their canvas.
 */
async function createLikeNotification(
  actorId: string,
  recipientId: string,
  canvasId: string,
  canvasName: string
): Promise<void> {
  if (!supabaseClient) return;

  // Don't notify yourself
  if (actorId === recipientId) return;

  try {
    // Get actor's profile for notification message
    const { data: actorProfile } = await supabaseClient
      .from('user_profiles')
      .select('username, display_name')
      .eq('user_id', actorId)
      .single();

    const actorName = actorProfile?.display_name || actorProfile?.username || 'Someone';

    const { error } = await supabaseClient
      .from('notifications')
      .insert({
        user_id: recipientId,
        type: 'like',
        title: 'New like',
        message: `${actorName} liked your canvas "${canvasName}"`,
        actor_id: actorId,
        target_type: 'canvas',
        target_id: canvasId,
        data: { canvasId, canvasName },
      });

    if (error) {
      console.error('[LikesService] Failed to create notification:', error);
    } else {
      console.log('[LikesService] Notification created for like');
    }
  } catch (err) {
    console.error('[LikesService] Notification creation error:', err);
  }
}

/**
 * Get canvas info for activity/notification purposes
 */
async function getCanvasInfo(canvasId: string): Promise<{ name: string; userId: string } | null> {
  if (!supabaseClient) return null;

  try {
    const { data, error } = await supabaseClient
      .from('canvases')
      .select('name, user_id')
      .eq('id', canvasId)
      .single();

    if (error || !data) return null;

    return {
      name: data.name,
      userId: data.user_id,
    };
  } catch {
    return null;
  }
}

/**
 * Check if we can use Supabase directly
 */
function canUseSupabase(): boolean {
  return !isLocalDevMode && !!supabaseClient;
}

// ==================
// Backend API Fallback
// ==================

const likesApi = {
  async like(canvasId: string): Promise<ApiResponse<void>> {
    return request<void>(`/social/likes/${canvasId}`, {
      method: 'POST',
      requiresAuth: true,
    });
  },

  async unlike(canvasId: string): Promise<ApiResponse<void>> {
    return request<void>(`/social/likes/${canvasId}`, {
      method: 'DELETE',
      requiresAuth: true,
    });
  },

  async getLikeStatus(canvasId: string): Promise<ApiResponse<{ isLiked: boolean }>> {
    return request<{ isLiked: boolean }>(`/social/likes/${canvasId}/check`, {
      method: 'GET',
      requiresAuth: true,
    });
  },

  async getLikeCount(canvasId: string): Promise<ApiResponse<{ count: number }>> {
    return request<{ count: number }>(`/social/likes/${canvasId}/count`, {
      method: 'GET',
      requiresAuth: false,
    });
  },

  async getBatchLikeStatus(canvasIds: string[]): Promise<ApiResponse<{ likedIds: string[] }>> {
    return request<{ likedIds: string[] }>('/social/likes/batch/status', {
      method: 'POST',
      body: { canvasIds },
      requiresAuth: true,
    });
  },

  async getBatchLikeCounts(canvasIds: string[]): Promise<ApiResponse<{ counts: Record<string, number> }>> {
    return request<{ counts: Record<string, number> }>('/social/likes/batch/counts', {
      method: 'POST',
      body: { canvasIds },
      requiresAuth: false,
    });
  },
};

// ==================
// LikesService
// ==================

/**
 * LikesService - Direct Supabase operations for canvas likes
 */
export const LikesService = {
  /**
   * Like a canvas
   */
  async likeCanvas(canvasId: string): Promise<LikeResult> {
    if (!canUseSupabase()) {
      // Fall back to backend API
      const result = await likesApi.like(canvasId);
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
        .from('canvas_likes')
        .insert({
          canvas_id: canvasId,
          user_id: user.id,
        });

      if (error) {
        // Handle duplicate key error (already liked)
        if (error.code === '23505') {
          return { success: true }; // Already liked, treat as success
        }
        console.error('[LikesService] Insert error:', error);
        return { success: false, error: error.message };
      }

      // Get canvas info for activity/notification (fire-and-forget)
      getCanvasInfo(canvasId).then((canvasInfo) => {
        if (canvasInfo) {
          Promise.all([
            createLikeActivity(user.id, canvasId, canvasInfo.userId),
            createLikeNotification(user.id, canvasInfo.userId, canvasId, canvasInfo.name),
          ]).catch((err) => {
            console.error('[LikesService] Side effects error:', err);
          });
        }
      });

      console.log('[LikesService] Successfully liked canvas:', canvasId);
      return { success: true };
    } catch (err) {
      console.error('[LikesService] Like failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to like canvas',
      };
    }
  },

  /**
   * Unlike a canvas
   */
  async unlikeCanvas(canvasId: string): Promise<LikeResult> {
    if (!canUseSupabase()) {
      const result = await likesApi.unlike(canvasId);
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
        .from('canvas_likes')
        .delete()
        .eq('canvas_id', canvasId)
        .eq('user_id', user.id);

      if (error) {
        console.error('[LikesService] Delete error:', error);
        return { success: false, error: error.message };
      }

      // Note: We don't create an activity or notification for unlikes
      console.log('[LikesService] Successfully unliked canvas:', canvasId);
      return { success: true };
    } catch (err) {
      console.error('[LikesService] Unlike failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to unlike canvas',
      };
    }
  },

  /**
   * Check if current user has liked a canvas
   */
  async getLikeStatus(canvasId: string): Promise<LikeStatusResult> {
    if (!canUseSupabase()) {
      const result = await likesApi.getLikeStatus(canvasId);
      return {
        isLiked: result.data?.isLiked || false,
      };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { isLiked: false };
      }

      const { data, error } = await supabaseClient!
        .from('canvas_likes')
        .select('id')
        .eq('canvas_id', canvasId)
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows found
        console.error('[LikesService] Check status error:', error);
      }

      return { isLiked: !!data };
    } catch (err) {
      console.error('[LikesService] getLikeStatus failed:', err);
      return { isLiked: false };
    }
  },

  /**
   * Get total likes count for a canvas
   */
  async getLikeCount(canvasId: string): Promise<LikeCountResult> {
    if (!canUseSupabase()) {
      const result = await likesApi.getLikeCount(canvasId);
      return {
        count: result.data?.count || 0,
      };
    }

    try {
      // Get like_count from canvases table (maintained by trigger)
      const { data, error } = await supabaseClient!
        .from('canvases')
        .select('like_count')
        .eq('id', canvasId)
        .single();

      if (error) {
        console.error('[LikesService] Get count error:', error);
        return { count: 0 };
      }

      return { count: data?.like_count || 0 };
    } catch (err) {
      console.error('[LikesService] getLikeCount failed:', err);
      return { count: 0 };
    }
  },

  /**
   * Toggle like status for a canvas
   * Returns the new like status
   */
  async toggleLike(canvasId: string): Promise<LikeResult & { isLiked: boolean }> {
    const { isLiked } = await this.getLikeStatus(canvasId);

    if (isLiked) {
      const result = await this.unlikeCanvas(canvasId);
      return { ...result, isLiked: result.success ? false : isLiked };
    } else {
      const result = await this.likeCanvas(canvasId);
      return { ...result, isLiked: result.success ? true : isLiked };
    }
  },

  /**
   * Get like status for multiple canvases at once
   */
  async getBatchLikeStatus(canvasIds: string[]): Promise<LikeStatusBatchResult> {
    if (canvasIds.length === 0) {
      return { likedIds: [] };
    }

    if (!canUseSupabase()) {
      const result = await likesApi.getBatchLikeStatus(canvasIds);
      return {
        likedIds: result.data?.likedIds || [],
      };
    }

    try {
      const { data: { user } } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { likedIds: [] };
      }

      const { data, error } = await supabaseClient!
        .from('canvas_likes')
        .select('canvas_id')
        .eq('user_id', user.id)
        .in('canvas_id', canvasIds);

      if (error) {
        console.error('[LikesService] Batch status error:', error);
        return { likedIds: [] };
      }

      return {
        likedIds: data?.map((row) => row.canvas_id) || [],
      };
    } catch (err) {
      console.error('[LikesService] getBatchLikeStatus failed:', err);
      return { likedIds: [] };
    }
  },

  /**
   * Get like counts for multiple canvases at once
   */
  async getBatchLikeCounts(canvasIds: string[]): Promise<LikeCountBatchResult> {
    if (canvasIds.length === 0) {
      return { counts: {} };
    }

    if (!canUseSupabase()) {
      const result = await likesApi.getBatchLikeCounts(canvasIds);
      return {
        counts: result.data?.counts || {},
      };
    }

    try {
      const { data, error } = await supabaseClient!
        .from('canvases')
        .select('id, like_count')
        .in('id', canvasIds);

      if (error) {
        console.error('[LikesService] Batch counts error:', error);
        return { counts: {} };
      }

      const counts: Record<string, number> = {};
      data?.forEach((row) => {
        counts[row.id] = row.like_count || 0;
      });

      return { counts };
    } catch (err) {
      console.error('[LikesService] getBatchLikeCounts failed:', err);
      return { counts: {} };
    }
  },
};

export default LikesService;

/**
 * StickerNest v2 - useFollowRealtime Hook
 * Real-time subscription to follow events via Supabase Realtime
 */

import { useEffect, useCallback } from 'react';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';
import { useFollowStore } from '../state/useFollowStore';
import { useEventBus } from './useEventBus';

// ============================================
// Types
// ============================================

export interface FollowEvent {
  type: 'follow' | 'unfollow';
  followerId: string;
  followingId: string;
  timestamp: string;
}

export interface UseFollowRealtimeOptions {
  /** User ID to watch for follow events (required) */
  userId: string;
  /** Watch for new followers */
  watchFollowers?: boolean;
  /** Watch for new following */
  watchFollowing?: boolean;
  /** Callback when someone follows this user */
  onNewFollower?: (event: FollowEvent) => void;
  /** Callback when someone unfollows this user */
  onFollowerRemoved?: (event: FollowEvent) => void;
  /** Callback when this user follows someone */
  onFollowed?: (event: FollowEvent) => void;
  /** Callback when this user unfollows someone */
  onUnfollowed?: (event: FollowEvent) => void;
}

// ============================================
// Hook
// ============================================

/**
 * Subscribe to real-time follow/unfollow events for a user.
 *
 * @example
 * ```tsx
 * // Watch for new followers
 * useFollowRealtime({
 *   userId: currentUser.id,
 *   watchFollowers: true,
 *   onNewFollower: (event) => {
 *     toast.success(`${event.followerId} started following you!`);
 *   },
 * });
 * ```
 */
export function useFollowRealtime(options: UseFollowRealtimeOptions): void {
  const {
    userId,
    watchFollowers = true,
    watchFollowing = false,
    onNewFollower,
    onFollowerRemoved,
    onFollowed,
    onUnfollowed,
  } = options;

  const eventBus = useEventBus();
  const loadFollowing = useFollowStore((s) => s.loadFollowing);

  // Handle follow table changes
  const handleFollowChange = useCallback(
    (payload: { eventType: string; new?: Record<string, unknown>; old?: Record<string, unknown> }) => {
      const { eventType, new: newRecord, old: oldRecord } = payload;

      if (eventType === 'INSERT' && newRecord) {
        const event: FollowEvent = {
          type: 'follow',
          followerId: newRecord.follower_id as string,
          followingId: newRecord.following_id as string,
          timestamp: newRecord.created_at as string || new Date().toISOString(),
        };

        // Check if this is a new follower for the watched user
        if (watchFollowers && event.followingId === userId) {
          onNewFollower?.(event);

          // Emit to EventBus for widgets
          eventBus.emit({
            type: 'social:follow-new',
            scope: 'social',
            sourceWidgetId: 'realtime',
            payload: event,
            timestamp: Date.now(),
          });
        }

        // Check if the watched user followed someone
        if (watchFollowing && event.followerId === userId) {
          onFollowed?.(event);
        }
      }

      if (eventType === 'DELETE' && oldRecord) {
        const event: FollowEvent = {
          type: 'unfollow',
          followerId: oldRecord.follower_id as string,
          followingId: oldRecord.following_id as string,
          timestamp: new Date().toISOString(),
        };

        // Check if someone unfollowed the watched user
        if (watchFollowers && event.followingId === userId) {
          onFollowerRemoved?.(event);

          // Emit to EventBus for widgets
          eventBus.emit({
            type: 'social:follow-removed',
            scope: 'social',
            sourceWidgetId: 'realtime',
            payload: event,
            timestamp: Date.now(),
          });
        }

        // Check if the watched user unfollowed someone
        if (watchFollowing && event.followerId === userId) {
          onUnfollowed?.(event);
        }
      }
    },
    [userId, watchFollowers, watchFollowing, onNewFollower, onFollowerRemoved, onFollowed, onUnfollowed, eventBus]
  );

  // Setup Supabase realtime subscriptions
  // Note: Supabase realtime doesn't support OR filters, so we create separate
  // subscriptions for followers and following if both are requested
  useEffect(() => {
    if (isLocalDevMode || !supabaseClient || !userId) {
      return;
    }

    if (!watchFollowers && !watchFollowing) {
      return;
    }

    const channels: ReturnType<typeof supabaseClient.channel>[] = [];
    const timestamp = Date.now();

    // Create channel for watching new followers
    if (watchFollowers) {
      const followersChannel = supabaseClient
        .channel(`follows:followers:${userId}:${timestamp}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'follows',
            filter: `following_id=eq.${userId}`,
          },
          handleFollowChange
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log(`[useFollowRealtime] Subscribed to followers for user ${userId}`);
          }
        });
      channels.push(followersChannel);
    }

    // Create channel for watching who this user follows
    if (watchFollowing) {
      const followingChannel = supabaseClient
        .channel(`follows:following:${userId}:${timestamp}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'follows',
            filter: `follower_id=eq.${userId}`,
          },
          handleFollowChange
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log(`[useFollowRealtime] Subscribed to following for user ${userId}`);
          }
        });
      channels.push(followingChannel);
    }

    // Cleanup on unmount
    return () => {
      console.log(`[useFollowRealtime] Unsubscribing from follows for user ${userId}`);
      channels.forEach((channel) => supabaseClient.removeChannel(channel));
    };
  }, [userId, watchFollowers, watchFollowing, handleFollowChange]);

  // Reload following list when user changes
  useEffect(() => {
    if (userId && watchFollowing) {
      loadFollowing();
    }
  }, [userId, watchFollowing, loadFollowing]);
}

// ============================================
// Convenience Hooks
// ============================================

/**
 * Watch for new followers only.
 */
export function useNewFollowers(
  userId: string,
  onNewFollower: (event: FollowEvent) => void
): void {
  useFollowRealtime({
    userId,
    watchFollowers: true,
    watchFollowing: false,
    onNewFollower,
  });
}

/**
 * Watch for follow/unfollow by the current user.
 */
export function useMyFollowActivity(
  userId: string,
  callbacks: {
    onFollowed?: (event: FollowEvent) => void;
    onUnfollowed?: (event: FollowEvent) => void;
  }
): void {
  useFollowRealtime({
    userId,
    watchFollowers: false,
    watchFollowing: true,
    ...callbacks,
  });
}

export default useFollowRealtime;

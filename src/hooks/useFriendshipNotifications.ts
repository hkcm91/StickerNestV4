/**
 * StickerNest v2 - useFriendshipNotifications Hook
 * Detects when mutual follows create new friendships and triggers notifications
 */

import { useEffect, useCallback, useRef } from 'react';
import { useFollowRealtime, type FollowEvent } from './useFollowRealtime';
import { useFollowStore } from '../state/useFollowStore';
import { checkAreFriends } from './useFriends';
import { useEventBus } from './useEventBus';

// ============================================
// Types
// ============================================

export interface FriendshipEvent {
  type: 'new_friend' | 'lost_friend';
  friendId: string;
  friendUsername?: string;
  friendDisplayName?: string;
  friendAvatarUrl?: string;
  timestamp: string;
}

export interface UseFriendshipNotificationsOptions {
  /** Current user ID */
  userId: string;
  /** Callback when a new friendship is formed */
  onNewFriend?: (event: FriendshipEvent) => void;
  /** Callback when a friendship is lost (mutual follow broken) */
  onLostFriend?: (event: FriendshipEvent) => void;
  /** Enable toast notifications */
  enableToasts?: boolean;
}

// ============================================
// Hook
// ============================================

/**
 * Subscribe to friendship events (when mutual follows create/break friendships).
 *
 * @example
 * ```tsx
 * useFriendshipNotifications({
 *   userId: currentUser.id,
 *   onNewFriend: (event) => {
 *     toast.success(`You and ${event.friendDisplayName} are now friends!`);
 *   },
 * });
 * ```
 */
export function useFriendshipNotifications(
  options: UseFriendshipNotificationsOptions
): void {
  const { userId, onNewFriend, onLostFriend, enableToasts = true } = options;

  const eventBus = useEventBus();
  const isFollowing = useFollowStore((s) => s.isFollowing);

  // Track recently checked users to avoid duplicate notifications
  const recentlyChecked = useRef<Set<string>>(new Set());

  // Handle new follower - check if this creates a friendship
  const handleNewFollower = useCallback(async (event: FollowEvent) => {
    const followerId = event.followerId;

    // Skip if we recently checked this user
    if (recentlyChecked.current.has(followerId)) {
      return;
    }
    recentlyChecked.current.add(followerId);

    // Clear from recently checked after 5 seconds
    setTimeout(() => {
      recentlyChecked.current.delete(followerId);
    }, 5000);

    // Check if we're following them back (which would make us friends)
    const weFollowThem = isFollowing(followerId);

    if (weFollowThem) {
      // Double-check with database
      const areFriends = await checkAreFriends(userId, followerId);

      if (areFriends) {
        const friendshipEvent: FriendshipEvent = {
          type: 'new_friend',
          friendId: followerId,
          timestamp: new Date().toISOString(),
        };

        // Emit callback
        onNewFriend?.(friendshipEvent);

        // Emit to EventBus for widgets
        eventBus.emit({
          type: 'social:friendship-new',
          scope: 'social',
          sourceWidgetId: 'realtime',
          payload: friendshipEvent,
          timestamp: Date.now(),
        });
      }
    }
  }, [userId, isFollowing, onNewFriend, eventBus]);

  // Handle lost follower - check if this breaks a friendship
  const handleFollowerRemoved = useCallback(async (event: FollowEvent) => {
    const followerId = event.followerId;

    // If they unfollowed us, the friendship is broken if we were following them
    const weFollowedThem = isFollowing(followerId);

    if (weFollowedThem) {
      const friendshipEvent: FriendshipEvent = {
        type: 'lost_friend',
        friendId: followerId,
        timestamp: new Date().toISOString(),
      };

      // Emit callback
      onLostFriend?.(friendshipEvent);

      // Emit to EventBus for widgets
      eventBus.emit({
        type: 'social:friendship-lost',
        scope: 'social',
        sourceWidgetId: 'realtime',
        payload: friendshipEvent,
        timestamp: Date.now(),
      });
    }
  }, [isFollowing, onLostFriend, eventBus]);

  // Handle when we follow someone - check if this creates a friendship
  const handleFollowed = useCallback(async (event: FollowEvent) => {
    const followingId = event.followingId;

    // Skip if we recently checked this user
    if (recentlyChecked.current.has(followingId)) {
      return;
    }
    recentlyChecked.current.add(followingId);

    // Clear from recently checked after 5 seconds
    setTimeout(() => {
      recentlyChecked.current.delete(followingId);
    }, 5000);

    // Check if they're already following us (which would make us friends)
    const areFriends = await checkAreFriends(userId, followingId);

    if (areFriends) {
      const friendshipEvent: FriendshipEvent = {
        type: 'new_friend',
        friendId: followingId,
        timestamp: new Date().toISOString(),
      };

      // Emit callback
      onNewFriend?.(friendshipEvent);

      // Emit to EventBus for widgets
      eventBus.emit({
        type: 'social:friendship-new',
        scope: 'social',
        sourceWidgetId: 'realtime',
        payload: friendshipEvent,
        timestamp: Date.now(),
      });
    }
  }, [userId, onNewFriend, eventBus]);

  // Handle when we unfollow someone - this breaks the friendship
  const handleUnfollowed = useCallback(async (event: FollowEvent) => {
    const followingId = event.followingId;

    // We unfollowed them, so if we were friends, we're not anymore
    const friendshipEvent: FriendshipEvent = {
      type: 'lost_friend',
      friendId: followingId,
      timestamp: new Date().toISOString(),
    };

    // Note: We only notify about lost friends if we have a callback
    // Otherwise it might be spammy for normal unfollows
    if (onLostFriend) {
      onLostFriend(friendshipEvent);
    }

    // Emit to EventBus for widgets
    eventBus.emit({
      type: 'social:friendship-lost',
      scope: 'social',
      sourceWidgetId: 'realtime',
      payload: friendshipEvent,
      timestamp: Date.now(),
    });
  }, [onLostFriend, eventBus]);

  // Subscribe to follow events
  useFollowRealtime({
    userId,
    watchFollowers: true,
    watchFollowing: true,
    onNewFollower: handleNewFollower,
    onFollowerRemoved: handleFollowerRemoved,
    onFollowed: handleFollowed,
    onUnfollowed: handleUnfollowed,
  });
}

export default useFriendshipNotifications;

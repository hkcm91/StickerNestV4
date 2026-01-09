/**
 * StickerNest v2 - useFriends Hook
 * Hook for managing friend relationships (mutual followers)
 */

import { useState, useEffect, useCallback } from 'react';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';
import { useFollowStore } from '../state/useFollowStore';
import { useEventBus } from './useEventBus';

// ============================================
// Types
// ============================================

export interface Friend {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  isVerified: boolean;
  friendsSince: string;
}

export interface UseFriendsOptions {
  /** User ID to get friends for (defaults to current user) */
  userId?: string;
  /** Auto-load friends on mount */
  autoLoad?: boolean;
  /** Page size for pagination */
  pageSize?: number;
}

export interface UseFriendsReturn {
  /** List of friends */
  friends: Friend[];
  /** Total friend count */
  friendCount: number;
  /** Loading state */
  isLoading: boolean;
  /** Error message */
  error: string | null;
  /** Load friends list */
  loadFriends: (page?: number) => Promise<void>;
  /** Check if a specific user is a friend */
  isFriend: (userId: string) => boolean;
  /** Refresh friends list */
  refresh: () => Promise<void>;
}

// ============================================
// Mock Data for Local Dev
// ============================================

const MOCK_FRIENDS: Friend[] = [
  {
    id: 'friend-1',
    username: 'artfriend',
    displayName: 'Art Friend',
    avatarUrl: null,
    bio: 'Fellow artist',
    isVerified: false,
    friendsSince: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'friend-2',
    username: 'designbuddy',
    displayName: 'Design Buddy',
    avatarUrl: null,
    bio: 'Design collaborator',
    isVerified: true,
    friendsSince: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
  },
];

// ============================================
// Hook
// ============================================

/**
 * Hook for managing friend relationships.
 * Friends are users who mutually follow each other.
 *
 * @example
 * ```tsx
 * const { friends, friendCount, isFriend, isLoading } = useFriends();
 *
 * // Check if someone is a friend
 * if (isFriend(userId)) {
 *   // Show friend-only content
 * }
 * ```
 */
export function useFriends(options: UseFriendsOptions = {}): UseFriendsReturn {
  const { userId, autoLoad = true, pageSize = 50 } = options;

  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendCount, setFriendCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const eventBus = useEventBus();
  const followingIds = useFollowStore((s) => s.followingIds);

  // Load friends from database
  const loadFriends = useCallback(async (page = 1) => {
    setIsLoading(true);
    setError(null);

    try {
      if (isLocalDevMode || !supabaseClient) {
        // Mock data for local dev
        await new Promise((r) => setTimeout(r, 200));
        setFriends(MOCK_FRIENDS);
        setFriendCount(MOCK_FRIENDS.length);
        return;
      }

      const offset = (page - 1) * pageSize;

      // Get friends list
      const { data: friendsData, error: friendsError } = await supabaseClient
        .rpc('get_friends', {
          p_user_id: userId || (await supabaseClient.auth.getUser()).data.user?.id,
          p_limit: pageSize,
          p_offset: offset,
        });

      if (friendsError) {
        throw new Error(friendsError.message);
      }

      // Get friend count
      const { data: countData, error: countError } = await supabaseClient
        .rpc('get_friend_count', {
          p_user_id: userId || (await supabaseClient.auth.getUser()).data.user?.id,
        });

      if (countError) {
        console.warn('[useFriends] Count error:', countError);
      }

      const mappedFriends: Friend[] = (friendsData || []).map((row: {
        friend_id: string;
        username: string;
        display_name: string | null;
        avatar_url: string | null;
        bio: string | null;
        is_verified: boolean;
        friends_since: string;
      }) => ({
        id: row.friend_id,
        username: row.username,
        displayName: row.display_name,
        avatarUrl: row.avatar_url,
        bio: row.bio,
        isVerified: row.is_verified,
        friendsSince: row.friends_since,
      }));

      setFriends(mappedFriends);
      setFriendCount(countData || mappedFriends.length);
    } catch (err) {
      console.error('[useFriends] Failed to load friends:', err);
      setError(err instanceof Error ? err.message : 'Failed to load friends');
    } finally {
      setIsLoading(false);
    }
  }, [userId, pageSize]);

  // Check if a user is a friend (local check based on loaded data)
  const isFriend = useCallback((checkUserId: string): boolean => {
    return friends.some((f) => f.id === checkUserId);
  }, [friends]);

  // Refresh friends list
  const refresh = useCallback(async () => {
    await loadFriends(1);
  }, [loadFriends]);

  // Auto-load on mount
  useEffect(() => {
    if (autoLoad) {
      loadFriends();
    }
  }, [autoLoad, loadFriends]);

  // Listen for follow events that might create/remove friendships
  useEffect(() => {
    const unsubscribe = eventBus.subscribe((event) => {
      if (event.type === 'social:follow-new' || event.type === 'social:follow-removed') {
        // Refresh friends list when follow status changes
        refresh();
      }
    });

    return unsubscribe;
  }, [eventBus, refresh]);

  return {
    friends,
    friendCount,
    isLoading,
    error,
    loadFriends,
    isFriend,
    refresh,
  };
}

// ============================================
// Check if two users are friends (async)
// ============================================

/**
 * Check if two users are friends (mutual followers).
 * This is an async function that queries the database.
 */
export async function checkAreFriends(userId1: string, userId2: string): Promise<boolean> {
  if (isLocalDevMode || !supabaseClient) {
    return false;
  }

  try {
    const { data, error } = await supabaseClient
      .rpc('are_friends', {
        user1: userId1,
        user2: userId2,
      });

    if (error) {
      console.error('[checkAreFriends] Error:', error);
      return false;
    }

    return data === true;
  } catch {
    return false;
  }
}

export default useFriends;

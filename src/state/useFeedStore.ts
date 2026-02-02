/**
 * StickerNest v2 - Feed Store (Zustand)
 * ======================================
 *
 * State management for the activity feed in the social layer.
 * Handles caching, pagination, optimistic updates, and real-time additions.
 *
 * ## Architecture Notes for Future Developers
 *
 * The feed system supports multiple feed types:
 *
 * ```
 * ┌─────────────────────────────────────────────────────────────┐
 * │                    FEED TYPES                               │
 * ├─────────────────────────────────────────────────────────────┤
 * │  'global'  │ All public activity across the platform        │
 * │  'user'    │ Activity from a specific user                  │
 * │  'friends' │ Activity from users you follow                 │
 * │  'canvas'  │ Activity related to a specific canvas          │
 * └─────────────────────────────────────────────────────────────┘
 * ```
 *
 * ## Caching Strategy
 *
 * Each feed type has its own cache keyed by feedId (feedType or feedType:userId):
 *
 * ```
 * feedCache: Map<feedId, {
 *   activities: Activity[],
 *   offset: number,
 *   hasMore: boolean,
 *   lastFetchedAt: number
 * }>
 * ```
 *
 * ## Real-time Updates
 *
 * When new activities arrive via EventBus (social:activity-posted):
 * 1. Activity is prepended to relevant feeds
 * 2. If activity is from a muted user, it's filtered out
 * 3. Duplicate detection prevents showing same activity twice
 *
 * ## Usage
 *
 * ```tsx
 * // In components
 * const { fetchFeed, activities, isLoading } = useFeedStore();
 *
 * // Fetch global feed
 * await fetchFeed('global');
 *
 * // Get activities for a feed
 * const globalActivities = useActivitiesForFeed('global');
 *
 * // Load more (infinite scroll)
 * await loadMore('global');
 * ```
 *
 * @see useSocialStore - For relationship/privacy state
 * @see FeedService - Backend API for feeds
 * @see SocialEventBridge - For real-time event routing
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { FeedService, Activity } from '../services/social/FeedService';
import { useSocialStore } from './useSocialStore';
import { useBlockStore } from './useBlockStore';
import {
  MAX_FEED_CACHE_ENTRIES,
  MAX_SEEN_IDS,
  FEED_CACHE_MAX_AGE_MS,
} from './constants';

// ==================
// Block Filtering Helper
// ==================

/**
 * Filter activities to remove those from blocked users
 * Also filters activities targeting blocked users
 *
 * @param activities - Array of activities to filter
 * @param blockedIds - Set of blocked user IDs
 * @param blockedByIds - Set of user IDs who blocked the current user
 */
function filterBlockedActivities(
  activities: Activity[],
  blockedIds: Set<string>,
  blockedByIds: Set<string>
): Activity[] {
  if (blockedIds.size === 0 && blockedByIds.size === 0) {
    return activities;
  }

  return activities.filter((activity) => {
    // Filter out activities from blocked users
    if (blockedIds.has(activity.actor_id) || blockedByIds.has(activity.actor_id)) {
      return false;
    }

    // Filter out activities targeting blocked users (e.g., "X followed blocked_user")
    if (activity.object_type === 'user' && activity.object_id) {
      if (blockedIds.has(activity.object_id) || blockedByIds.has(activity.object_id)) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Get blocked IDs from block store
 */
function getBlockedIds(): { blockedIds: Set<string>; blockedByIds: Set<string> } {
  const blockState = useBlockStore.getState();
  return {
    blockedIds: blockState.blockedIds,
    blockedByIds: blockState.blockedByIds,
  };
}

/**
 * Evict oldest feed cache entry if over limit (LRU eviction)
 */
function evictOldestCacheEntry(cache: Map<string, FeedCacheEntry>): void {
  if (cache.size <= MAX_FEED_CACHE_ENTRIES) return;

  let oldestKey: string | null = null;
  let oldestTime = Infinity;

  for (const [key, entry] of cache) {
    if (entry.lastFetchedAt < oldestTime) {
      oldestTime = entry.lastFetchedAt;
      oldestKey = key;
    }
  }

  if (oldestKey) {
    cache.delete(oldestKey);
  }
}

/**
 * Trim seenActivityIds Set if over limit (keep most recent)
 */
function trimSeenIds(seenIds: Set<string>): Set<string> {
  if (seenIds.size <= MAX_SEEN_IDS) return seenIds;

  // Convert to array, keep last MAX_SEEN_IDS entries
  const idsArray = Array.from(seenIds);
  return new Set(idsArray.slice(-MAX_SEEN_IDS));
}

// ==================
// Types
// ==================

/**
 * Feed types supported by the system
 */
export type FeedType = 'global' | 'user' | 'friends' | 'canvas';

/**
 * Re-export Activity type for convenience
 * This is the activity type as returned from FeedService
 */
export type { Activity } from '../services/social/FeedService';

/** @deprecated Use Activity instead */
export type FeedActivity = Activity;

/**
 * Cache entry for a specific feed
 */
export interface FeedCacheEntry {
  /** Cached activities */
  activities: Activity[];
  /** Current pagination offset */
  offset: number;
  /** Whether there are more activities to load */
  hasMore: boolean;
  /** Timestamp of last fetch */
  lastFetchedAt: number;
  /** Whether this feed is currently loading */
  isLoading: boolean;
}

/**
 * Generates a cache key for a feed
 * @param feedType The type of feed
 * @param targetId Optional target ID (user ID or canvas ID)
 */
export function getFeedCacheKey(feedType: FeedType, targetId?: string): string {
  if (targetId) {
    return `${feedType}:${targetId}`;
  }
  return feedType;
}

// ==================
// Store State
// ==================

export interface FeedState {
  /** Cache of feed data by feed key */
  feedCache: Map<string, FeedCacheEntry>;

  /** Currently active feed key (for UI) */
  activeFeedKey: string | null;

  /** Set of activity IDs that have been seen (for duplicate detection) */
  seenActivityIds: Set<string>;

  /** Global loading state */
  isLoading: boolean;

  /** Error message if any */
  error: string | null;

  /** Default page size for pagination */
  pageSize: number;
}

// ==================
// Store Actions
// ==================

export interface FeedActions {
  // === Feed Fetching ===
  /** Fetch a feed (initial load) */
  fetchFeed: (feedType: FeedType, targetId?: string, forceRefresh?: boolean) => Promise<void>;
  /** Load more activities (pagination) */
  loadMore: (feedType: FeedType, targetId?: string) => Promise<void>;
  /** Refresh a feed (pull-to-refresh) */
  refreshFeed: (feedType: FeedType, targetId?: string) => Promise<void>;

  // === Real-time Updates ===
  /** Prepend a new activity to relevant feeds */
  prependActivity: (activity: FeedActivity) => void;
  /** Remove an activity (e.g., if deleted) */
  removeActivity: (activityId: string) => void;

  // === Cache Management ===
  /** Get cache entry for a feed */
  getCacheEntry: (feedKey: string) => FeedCacheEntry | undefined;
  /** Clear cache for a specific feed */
  clearFeed: (feedKey: string) => void;
  /** Clear all feed caches */
  clearAllFeeds: () => void;
  /** Check if cache is stale */
  isCacheStale: (feedKey: string, maxAgeMs?: number) => boolean;
  /** Filter blocked users from all cached feeds (call when block list changes) */
  filterBlockedFromAllFeeds: () => void;

  // === UI State ===
  /** Set the active feed key */
  setActiveFeed: (feedKey: string | null) => void;
  /** Set page size */
  setPageSize: (size: number) => void;

  // === Internal ===
  /** Set loading state */
  setLoading: (loading: boolean) => void;
  /** Set error state */
  setError: (error: string | null) => void;
  /** Reset store */
  reset: () => void;
}

// ==================
// Initial State
// ==================

const initialState: FeedState = {
  feedCache: new Map(),
  activeFeedKey: null,
  seenActivityIds: new Set(),
  isLoading: false,
  error: null,
  pageSize: 20,
};

// ==================
// Store Creation
// ==================

export const useFeedStore = create<FeedState & FeedActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==================
      // Feed Fetching
      // ==================

      fetchFeed: async (feedType: FeedType, targetId?: string, forceRefresh = false) => {
        const feedKey = getFeedCacheKey(feedType, targetId);
        const { feedCache, pageSize } = get();

        // Check cache freshness (5 minutes default)
        if (!forceRefresh && !get().isCacheStale(feedKey, FEED_CACHE_MAX_AGE_MS)) {
          const cached = feedCache.get(feedKey);
          if (cached && cached.activities.length > 0) {
            // Use cached data
            return;
          }
        }

        // Update loading state for this specific feed
        set((state) => {
          const newCache = new Map(state.feedCache);
          const existing = newCache.get(feedKey) || {
            activities: [],
            offset: 0,
            hasMore: true,
            lastFetchedAt: 0,
            isLoading: true,
          };
          newCache.set(feedKey, { ...existing, isLoading: true });
          return { feedCache: newCache, error: null };
        });

        try {
          let activities: Activity[];

          // Fetch based on feed type
          switch (feedType) {
            case 'global':
              activities = await FeedService.getGlobalFeed(pageSize, 0);
              break;
            case 'user':
              if (!targetId) throw new Error('User ID required for user feed');
              activities = await FeedService.getUserFeed(targetId, pageSize, 0);
              break;
            case 'friends':
              activities = await FeedService.getFriendsFeed(pageSize, 0);
              break;
            case 'canvas':
              if (!targetId) throw new Error('Canvas ID required for canvas feed');
              activities = await FeedService.getCanvasFeed(targetId, pageSize, 0);
              break;
            default:
              activities = [];
          }

          // Filter out blocked users
          const { blockedIds, blockedByIds } = getBlockedIds();
          const filteredActivities = filterBlockedActivities(activities, blockedIds, blockedByIds);

          // Update cache
          set((state) => {
            const newCache = new Map(state.feedCache);
            let seenIds = new Set(state.seenActivityIds);

            // Track seen activity IDs
            filteredActivities.forEach((a) => seenIds.add(a.id));

            newCache.set(feedKey, {
              activities: filteredActivities,
              offset: filteredActivities.length,
              hasMore: activities.length >= pageSize, // Use original count for hasMore
              lastFetchedAt: Date.now(),
              isLoading: false,
            });

            // Evict old cache entries and trim seen IDs to prevent unbounded memory growth
            evictOldestCacheEntry(newCache);
            seenIds = trimSeenIds(seenIds);

            return { feedCache: newCache, seenActivityIds: seenIds };
          });
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Failed to fetch feed';
          const isBackendUnavailable = errorMessage.includes('Backend server') ||
                                       errorMessage.includes('NETWORK_ERROR') ||
                                       errorMessage.includes('fetch');

          if (isBackendUnavailable) {
            // Graceful degradation: use mock activities when backend unavailable
            console.warn('[useFeedStore] Backend unavailable, using mock feed data');

            const mockActivities: Activity[] = [
              {
                id: 'mock-activity-1',
                actor_id: 'mock-user-1',
                verb: 'published',
                object_type: 'widget',
                object_id: 'widget-123',
                created_at: new Date(Date.now() - 3600000).toISOString(),
                metadata: { name: 'My Cool Widget' },
                profiles: {
                  id: 'mock-user-1',
                  username: 'alice_demo',
                  avatar_url: null,
                },
              },
              {
                id: 'mock-activity-2',
                actor_id: 'mock-user-2',
                verb: 'published',
                object_type: 'canvas',
                object_id: 'canvas-456',
                created_at: new Date(Date.now() - 7200000).toISOString(),
                metadata: { name: 'Demo Canvas' },
                profiles: {
                  id: 'mock-user-2',
                  username: 'bob_demo',
                  avatar_url: null,
                },
              },
              {
                id: 'mock-activity-3',
                actor_id: 'mock-user-3',
                verb: 'liked',
                object_type: 'user',
                object_id: 'demo-user-123',
                created_at: new Date(Date.now() - 10800000).toISOString(),
                profiles: {
                  id: 'mock-user-3',
                  username: 'charlie_demo',
                  avatar_url: null,
                },
              },
            ];

            set((state) => {
              const newCache = new Map(state.feedCache);
              const seenIds = new Set(state.seenActivityIds);
              mockActivities.forEach((a) => seenIds.add(a.id));

              newCache.set(feedKey, {
                activities: mockActivities,
                offset: mockActivities.length,
                hasMore: false,
                lastFetchedAt: Date.now(),
                isLoading: false,
              });

              return { feedCache: newCache, seenActivityIds: seenIds, error: null };
            });
          } else {
            set((state) => {
              const newCache = new Map(state.feedCache);
              const existing = newCache.get(feedKey);
              if (existing) {
                newCache.set(feedKey, { ...existing, isLoading: false });
              }
              return {
                feedCache: newCache,
                error: errorMessage,
              };
            });
          }
        }
      },

      loadMore: async (feedType: FeedType, targetId?: string) => {
        const feedKey = getFeedCacheKey(feedType, targetId);
        const { feedCache, pageSize } = get();
        const cacheEntry = feedCache.get(feedKey);

        // Don't load if already loading or no more data
        if (!cacheEntry || cacheEntry.isLoading || !cacheEntry.hasMore) {
          return;
        }

        // Update loading state
        set((state) => {
          const newCache = new Map(state.feedCache);
          newCache.set(feedKey, { ...cacheEntry, isLoading: true });
          return { feedCache: newCache };
        });

        try {
          let newActivities: Activity[];
          const offset = cacheEntry.offset;

          switch (feedType) {
            case 'global':
              newActivities = await FeedService.getGlobalFeed(pageSize, offset);
              break;
            case 'user':
              if (!targetId) throw new Error('User ID required for user feed');
              newActivities = await FeedService.getUserFeed(targetId, pageSize, offset);
              break;
            case 'friends':
              newActivities = await FeedService.getFriendsFeed(pageSize, offset);
              break;
            case 'canvas':
              if (!targetId) throw new Error('Canvas ID required for canvas feed');
              newActivities = await FeedService.getCanvasFeed(targetId, pageSize, offset);
              break;
            default:
              newActivities = [];
          }

          // Filter out blocked users
          const { blockedIds, blockedByIds } = getBlockedIds();
          const filteredNewActivities = filterBlockedActivities(newActivities, blockedIds, blockedByIds);

          // Append to cache
          set((state) => {
            const newCache = new Map(state.feedCache);
            const existing = newCache.get(feedKey)!;
            let seenIds = new Set(state.seenActivityIds);

            // Filter duplicates and track new IDs
            const uniqueActivities = filteredNewActivities.filter((a) => !seenIds.has(a.id));
            uniqueActivities.forEach((a) => seenIds.add(a.id));

            newCache.set(feedKey, {
              activities: [...existing.activities, ...uniqueActivities],
              offset: existing.offset + uniqueActivities.length,
              hasMore: newActivities.length >= pageSize, // Use original count for hasMore
              lastFetchedAt: Date.now(),
              isLoading: false,
            });

            // Trim seen IDs to prevent unbounded memory growth
            seenIds = trimSeenIds(seenIds);

            return { feedCache: newCache, seenActivityIds: seenIds };
          });
        } catch (err) {
          set((state) => {
            const newCache = new Map(state.feedCache);
            const existing = newCache.get(feedKey);
            if (existing) {
              newCache.set(feedKey, { ...existing, isLoading: false });
            }
            return {
              feedCache: newCache,
              error: err instanceof Error ? err.message : 'Failed to load more',
            };
          });
        }
      },

      refreshFeed: async (feedType: FeedType, targetId?: string) => {
        // Force refresh clears and refetches
        const feedKey = getFeedCacheKey(feedType, targetId);

        set((state) => {
          const newCache = new Map(state.feedCache);
          newCache.delete(feedKey);
          return { feedCache: newCache };
        });

        await get().fetchFeed(feedType, targetId, true);
      },

      // ==================
      // Real-time Updates
      // ==================

      prependActivity: (activity: FeedActivity) => {
        const { seenActivityIds, feedCache } = get();

        // Skip duplicates
        if (seenActivityIds.has(activity.id)) {
          return;
        }

        // Skip activities from blocked users
        const { blockedIds, blockedByIds } = getBlockedIds();
        if (blockedIds.has(activity.actor_id) || blockedByIds.has(activity.actor_id)) {
          return;
        }

        // Skip activities targeting blocked users
        if (activity.object_type === 'user' && activity.object_id) {
          if (blockedIds.has(activity.object_id) || blockedByIds.has(activity.object_id)) {
            return;
          }
        }

        // Check if actor is someone we follow (for friends feed)
        const socialState = useSocialStore.getState();
        const isActorFollowed = socialState.following.has(activity.actor_id);

        set((state) => {
          const newCache = new Map(state.feedCache);
          let seenIds = new Set(state.seenActivityIds);
          seenIds.add(activity.id);

          // Add to global feed
          const globalEntry = newCache.get('global');
          if (globalEntry) {
            newCache.set('global', {
              ...globalEntry,
              activities: [activity, ...globalEntry.activities],
              offset: globalEntry.offset + 1,
            });
          }

          // Add to user's personal feed
          const userFeedKey = `user:${activity.actor_id}`;
          const userEntry = newCache.get(userFeedKey);
          if (userEntry) {
            newCache.set(userFeedKey, {
              ...userEntry,
              activities: [activity, ...userEntry.activities],
              offset: userEntry.offset + 1,
            });
          }

          // Add to friends feed if actor is followed
          if (isActorFollowed) {
            const friendsEntry = newCache.get('friends');
            if (friendsEntry) {
              newCache.set('friends', {
                ...friendsEntry,
                activities: [activity, ...friendsEntry.activities],
                offset: friendsEntry.offset + 1,
              });
            }
          }

          // Add to canvas-specific feed if activity is about a canvas
          if (activity.object_type === 'canvas' && activity.object_id) {
            const canvasFeedKey = `canvas:${activity.object_id}`;
            const canvasEntry = newCache.get(canvasFeedKey);
            if (canvasEntry) {
              newCache.set(canvasFeedKey, {
                ...canvasEntry,
                activities: [activity, ...canvasEntry.activities],
                offset: canvasEntry.offset + 1,
              });
            }
          }

          // Trim seen IDs to prevent unbounded memory growth
          seenIds = trimSeenIds(seenIds);

          return { feedCache: newCache, seenActivityIds: seenIds };
        });
      },

      removeActivity: (activityId: string) => {
        set((state) => {
          const newCache = new Map(state.feedCache);

          // Remove from all feeds
          for (const [key, entry] of newCache) {
            const filtered = entry.activities.filter((a) => a.id !== activityId);
            if (filtered.length !== entry.activities.length) {
              newCache.set(key, {
                ...entry,
                activities: filtered,
                offset: entry.offset - 1,
              });
            }
          }

          const seenIds = new Set(state.seenActivityIds);
          seenIds.delete(activityId);

          return { feedCache: newCache, seenActivityIds: seenIds };
        });
      },

      // ==================
      // Cache Management
      // ==================

      getCacheEntry: (feedKey: string) => {
        return get().feedCache.get(feedKey);
      },

      clearFeed: (feedKey: string) => {
        set((state) => {
          const newCache = new Map(state.feedCache);
          newCache.delete(feedKey);
          return { feedCache: newCache };
        });
      },

      clearAllFeeds: () => {
        set({
          feedCache: new Map(),
          seenActivityIds: new Set(),
        });
      },

      isCacheStale: (feedKey: string, maxAgeMs = FEED_CACHE_MAX_AGE_MS) => {
        const entry = get().feedCache.get(feedKey);
        if (!entry) return true;
        return Date.now() - entry.lastFetchedAt > maxAgeMs;
      },

      filterBlockedFromAllFeeds: () => {
        const { feedCache } = get();
        const { blockedIds, blockedByIds } = getBlockedIds();

        if (blockedIds.size === 0 && blockedByIds.size === 0) {
          return;
        }

        const newCache = new Map<string, FeedCacheEntry>();

        feedCache.forEach((entry, key) => {
          const filteredActivities = filterBlockedActivities(
            entry.activities,
            blockedIds,
            blockedByIds
          );

          newCache.set(key, {
            ...entry,
            activities: filteredActivities,
          });
        });

        set({ feedCache: newCache }, false, 'filterBlockedFromAllFeeds');
      },

      // ==================
      // UI State
      // ==================

      setActiveFeed: (feedKey: string | null) => {
        set({ activeFeedKey: feedKey });
      },

      setPageSize: (size: number) => {
        set({ pageSize: Math.max(1, Math.min(100, size)) });
      },

      // ==================
      // Internal
      // ==================

      setLoading: (isLoading: boolean) => {
        set({ isLoading });
      },

      setError: (error: string | null) => {
        set({ error });
      },

      reset: () => {
        set(initialState);
      },
    }),
    { name: 'FeedStore', enabled: import.meta.env.DEV }
  )
);

// ==================
// Selector Hooks
// ==================

/**
 * Get activities for a specific feed
 *
 * @example
 * const activities = useActivitiesForFeed('global');
 * const userActivities = useActivitiesForFeed('user', 'user-123');
 */
export const useActivitiesForFeed = (feedType: FeedType, targetId?: string) => {
  const feedKey = getFeedCacheKey(feedType, targetId);
  return useFeedStore(
    useShallow((state) => state.feedCache.get(feedKey)?.activities || [])
  );
};

/**
 * Get loading state for a specific feed
 */
export const useFeedLoading = (feedType: FeedType, targetId?: string) => {
  const feedKey = getFeedCacheKey(feedType, targetId);
  return useFeedStore((state) => state.feedCache.get(feedKey)?.isLoading || false);
};

/**
 * Get hasMore state for a specific feed
 */
export const useFeedHasMore = (feedType: FeedType, targetId?: string) => {
  const feedKey = getFeedCacheKey(feedType, targetId);
  return useFeedStore((state) => state.feedCache.get(feedKey)?.hasMore ?? true);
};

/**
 * Get the active feed activities
 */
export const useActiveFeedActivities = () =>
  useFeedStore(
    useShallow((state) => {
      if (!state.activeFeedKey) return [];
      return state.feedCache.get(state.activeFeedKey)?.activities || [];
    })
  );

/**
 * Get global error state
 */
export const useFeedError = () => useFeedStore((state) => state.error);

/**
 * Get activity count for a feed
 */
export const useActivityCount = (feedType: FeedType, targetId?: string) => {
  const feedKey = getFeedCacheKey(feedType, targetId);
  return useFeedStore((state) => state.feedCache.get(feedKey)?.activities.length || 0);
};

export default useFeedStore;

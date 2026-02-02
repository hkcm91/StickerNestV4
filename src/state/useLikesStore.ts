/**
 * StickerNest v2 - Likes Store (Zustand)
 * Manages canvas like relationships with optimistic updates
 */

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { LikesService } from '../services/social/LikesService';

// ============================================
// Types
// ============================================

interface LikesState {
  // IDs of canvases the current user has liked
  likedCanvases: Set<string>;

  // Like counts for canvases (canvasId -> count)
  likeCounts: Map<string, number>;

  // Loading states
  isLoading: boolean;
  isTogglingLike: string | null;
}

interface LikesActions {
  // Toggle like on a canvas
  toggleLike: (canvasId: string) => Promise<boolean>;

  // Check if current user has liked a canvas
  isLiked: (canvasId: string) => boolean;

  // Get like count for a canvas
  getCount: (canvasId: string) => number;

  // Check like status from API
  checkLikeStatus: (canvasId: string) => Promise<boolean>;

  // Load like status for multiple canvases
  loadLikeStatuses: (canvasIds: string[]) => Promise<void>;

  // Load like counts for multiple canvases
  loadLikeCounts: (canvasIds: string[]) => Promise<void>;

  // Set liked status for a canvas (for external updates)
  setLiked: (canvasId: string, isLiked: boolean) => void;

  // Set like count for a canvas (for external updates)
  setCount: (canvasId: string, count: number) => void;

  // Reset state
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: LikesState = {
  likedCanvases: new Set(),
  likeCounts: new Map(),
  isLoading: false,
  isTogglingLike: null,
};

// ============================================
// Store
// ============================================

export const useLikesStore = create<LikesState & LikesActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // ==================
        // Toggle Like
        // ==================

        toggleLike: async (canvasId) => {
          const { likedCanvases, likeCounts, isTogglingLike } = get();

          // Prevent double-clicks
          if (isTogglingLike === canvasId) return likedCanvases.has(canvasId);

          set({ isTogglingLike: canvasId }, false, 'toggleLike:start');

          const isCurrentlyLiked = likedCanvases.has(canvasId);
          const currentCount = likeCounts.get(canvasId) || 0;

          // Optimistic update
          const newLikedCanvases = new Set(likedCanvases);
          const newCounts = new Map(likeCounts);

          if (isCurrentlyLiked) {
            newLikedCanvases.delete(canvasId);
            newCounts.set(canvasId, Math.max(0, currentCount - 1));
          } else {
            newLikedCanvases.add(canvasId);
            newCounts.set(canvasId, currentCount + 1);
          }

          set(
            { likedCanvases: newLikedCanvases, likeCounts: newCounts },
            false,
            'toggleLike:optimistic'
          );

          try {
            // Call API
            let result;
            if (isCurrentlyLiked) {
              result = await LikesService.unlikeCanvas(canvasId);
            } else {
              result = await LikesService.likeCanvas(canvasId);
            }

            if (!result.success) {
              throw new Error(result.error || 'Failed to toggle like');
            }

            set(
              { isTogglingLike: null },
              false,
              isCurrentlyLiked ? 'unlike:success' : 'like:success'
            );

            return !isCurrentlyLiked; // Return new like status
          } catch (error) {
            console.error('Failed to toggle like:', error);

            // Revert optimistic update
            set(
              { likedCanvases, likeCounts, isTogglingLike: null },
              false,
              'toggleLike:revert'
            );

            return isCurrentlyLiked; // Return original status
          }
        },

        // ==================
        // Check Like Status
        // ==================

        isLiked: (canvasId) => {
          return get().likedCanvases.has(canvasId);
        },

        // ==================
        // Get Count
        // ==================

        getCount: (canvasId) => {
          return get().likeCounts.get(canvasId) || 0;
        },

        // ==================
        // Check Like Status (API)
        // ==================

        checkLikeStatus: async (canvasId) => {
          try {
            const { isLiked } = await LikesService.getLikeStatus(canvasId);
            const { likedCanvases } = get();
            const newLikedCanvases = new Set(likedCanvases);

            if (isLiked) {
              newLikedCanvases.add(canvasId);
            } else {
              newLikedCanvases.delete(canvasId);
            }

            set({ likedCanvases: newLikedCanvases }, false, 'checkLikeStatus');
            return isLiked;
          } catch (error) {
            console.error('Failed to check like status:', error);
            return get().likedCanvases.has(canvasId);
          }
        },

        // ==================
        // Load Like Statuses
        // ==================

        loadLikeStatuses: async (canvasIds) => {
          if (canvasIds.length === 0) return;

          set({ isLoading: true }, false, 'loadLikeStatuses:start');

          try {
            const { likedIds } = await LikesService.getBatchLikeStatus(canvasIds);
            const { likedCanvases } = get();
            const newLikedCanvases = new Set(likedCanvases);

            // Update liked status for all requested canvases
            const likedSet = new Set(likedIds);
            for (const canvasId of canvasIds) {
              if (likedSet.has(canvasId)) {
                newLikedCanvases.add(canvasId);
              } else {
                newLikedCanvases.delete(canvasId);
              }
            }

            set(
              { likedCanvases: newLikedCanvases, isLoading: false },
              false,
              'loadLikeStatuses:success'
            );
          } catch (error) {
            console.error('Failed to load like statuses:', error);
            set({ isLoading: false }, false, 'loadLikeStatuses:error');
          }
        },

        // ==================
        // Load Like Counts
        // ==================

        loadLikeCounts: async (canvasIds) => {
          if (canvasIds.length === 0) return;

          try {
            const { counts } = await LikesService.getBatchLikeCounts(canvasIds);
            const { likeCounts } = get();
            const newCounts = new Map(likeCounts);

            for (const [canvasId, count] of Object.entries(counts)) {
              newCounts.set(canvasId, count);
            }

            set({ likeCounts: newCounts }, false, 'loadLikeCounts:success');
          } catch (error) {
            console.error('Failed to load like counts:', error);
          }
        },

        // ==================
        // Set Liked
        // ==================

        setLiked: (canvasId, isLiked) => {
          const { likedCanvases } = get();
          const newLikedCanvases = new Set(likedCanvases);

          if (isLiked) {
            newLikedCanvases.add(canvasId);
          } else {
            newLikedCanvases.delete(canvasId);
          }

          set({ likedCanvases: newLikedCanvases }, false, 'setLiked');
        },

        // ==================
        // Set Count
        // ==================

        setCount: (canvasId, count) => {
          const { likeCounts } = get();
          const newCounts = new Map(likeCounts);
          newCounts.set(canvasId, count);
          set({ likeCounts: newCounts }, false, 'setCount');
        },

        // ==================
        // Reset
        // ==================

        reset: () => {
          set(initialState, false, 'reset');
        },
      }),
      {
        name: 'likes-storage',
        // Custom serialization for Set and Map
        storage: {
          getItem: (name) => {
            const str = localStorage.getItem(name);
            if (!str) return null;

            try {
              const data = JSON.parse(str);
              return {
                state: {
                  likedCanvases: new Set(data.state.likedCanvases || []),
                  likeCounts: new Map(Object.entries(data.state.likeCounts || {})),
                  isLoading: false,
                  isTogglingLike: null,
                },
              };
            } catch {
              return null;
            }
          },
          setItem: (name, value) => {
            const data = {
              state: {
                likedCanvases: Array.from(value.state.likedCanvases),
                likeCounts: Object.fromEntries(value.state.likeCounts),
              },
            };
            localStorage.setItem(name, JSON.stringify(data));
          },
          removeItem: (name) => localStorage.removeItem(name),
        },
      }
    ),
    {
      name: 'LikesStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

export const useIsLiked = (canvasId: string) =>
  useLikesStore((s) => s.likedCanvases.has(canvasId));

export const useLikeCount = (canvasId: string) =>
  useLikesStore((s) => s.likeCounts.get(canvasId) || 0);

export const useIsTogglingLike = (canvasId: string) =>
  useLikesStore((s) => s.isTogglingLike === canvasId);

// ============================================
// Hook for Canvas Cards
// ============================================

export function useCanvasLike(canvasId: string) {
  const isLiked = useLikesStore((s) => s.likedCanvases.has(canvasId));
  const likeCount = useLikesStore((s) => s.likeCounts.get(canvasId) || 0);
  const isToggling = useLikesStore((s) => s.isTogglingLike === canvasId);
  const toggleLike = useLikesStore((s) => s.toggleLike);

  return {
    isLiked,
    likeCount,
    isToggling,
    toggleLike: () => toggleLike(canvasId),
  };
}

export default useLikesStore;

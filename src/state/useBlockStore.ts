/**
 * StickerNest v2 - Block Store (Zustand)
 * =======================================
 *
 * Manages blocked users with API integration, optimistic updates,
 * and toast notifications for user feedback.
 *
 * ## Features
 * - Block/unblock users with optimistic UI updates
 * - Filter helpers for blocking enforcement
 * - Toast notifications for success/error states
 * - Persistence of blocked IDs for quick client-side filtering
 *
 * ## Usage
 *
 * ```tsx
 * // In components
 * const { blockUser, unblockUser, isBlocked } = useBlockStore();
 *
 * // Block with toast notification
 * const success = await blockUser(userId, 'spam');
 *
 * // Check if blocked (synchronous, uses cache)
 * if (isBlocked(userId)) {
 *   // Hide content from this user
 * }
 *
 * // Filter an array to remove blocked users
 * const filtered = filterBlockedContent(items, (item) => item.authorId);
 * ```
 */

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { BlockService, type BlockReason, type BlockedUser } from '../services/social/BlockService';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';

// Re-export types from BlockService
export type { BlockReason, BlockedUser } from '../services/social/BlockService';

// ============================================
// Toast Event Types (for integration with SNToast)
// ============================================

/**
 * Block-related toast events that can be subscribed to
 * Components using useToast can listen and display these
 */
export type BlockToastEvent = {
  type: 'success' | 'error';
  message: string;
  title?: string;
};

/** Callback for toast notifications */
type ToastCallback = (event: BlockToastEvent) => void;

/** Global toast callback - set by components that have toast context */
let toastCallback: ToastCallback | null = null;

/**
 * Set the toast callback for block notifications
 * Call this from a component that has access to useToast
 */
export function setBlockToastCallback(callback: ToastCallback | null): void {
  toastCallback = callback;
}

/** Emit a toast notification */
function emitToast(event: BlockToastEvent): void {
  if (toastCallback) {
    toastCallback(event);
  }
}

// ============================================
// Store Types
// ============================================

interface BlockState {
  /** List of blocked user IDs (for quick lookup) */
  blockedIds: Set<string>;
  /** List of user IDs who have blocked the current user */
  blockedByIds: Set<string>;
  /** Detailed blocked users list */
  blockedUsers: BlockedUser[];
  /** Loading state */
  isLoading: boolean;
  /** Currently blocking/unblocking user ID */
  processingUserId: string | null;
  /** Error message */
  error: string | null;
}

interface BlockActions {
  /** Load list of blocked users */
  loadBlockedUsers: () => Promise<void>;
  /** Block a user */
  blockUser: (userId: string, reason?: BlockReason) => Promise<boolean>;
  /** Unblock a user */
  unblockUser: (userId: string) => Promise<boolean>;
  /** Check if a user is blocked (synchronous, uses cache) */
  isBlocked: (userId: string) => boolean;
  /** Check if current user is blocked by another user (synchronous, uses cache) */
  isBlockedBy: (userId: string) => boolean;
  /** Check if any interaction should be blocked (either direction) */
  isInteractionBlocked: (userId: string) => boolean;
  /** Load block status for specific users and update blockedByIds */
  loadBlockStatus: (userIds: string[]) => Promise<void>;
  /** Filter an array to remove blocked users */
  filterBlockedContent: <T>(items: T[], getUserId: (item: T) => string | undefined) => T[];
  /** Reset store */
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: BlockState = {
  blockedIds: new Set(),
  blockedByIds: new Set(),
  blockedUsers: [],
  isLoading: false,
  processingUserId: null,
  error: null,
};

// ============================================
// Store
// ============================================

export const useBlockStore = create<BlockState & BlockActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // ==================
        // Load Blocked Users
        // ==================

        loadBlockedUsers: async () => {
          set({ isLoading: true, error: null }, false, 'loadBlockedUsers:start');

          try {
            const result = await BlockService.getBlockedUsers();

            if (result.error) {
              throw new Error(result.error);
            }

            const blockedIds = new Set(result.users.map((u) => u.userId));

            set({
              blockedUsers: result.users,
              blockedIds,
              isLoading: false,
            }, false, 'loadBlockedUsers:success');
          } catch (error) {
            console.error('[BlockStore] Failed to load blocked users:', error);
            set({
              error: error instanceof Error ? error.message : 'Failed to load blocked users',
              isLoading: false,
            }, false, 'loadBlockedUsers:error');
          }
        },

        // ==================
        // Block User
        // ==================

        blockUser: async (userId: string, reason?: BlockReason) => {
          const { blockedIds, blockedUsers, processingUserId } = get();

          // Prevent double-clicks
          if (processingUserId === userId) return false;

          set({ error: null, processingUserId: userId }, false, 'blockUser:start');

          // Optimistic update - add to blocked immediately
          const optimisticUser: BlockedUser = {
            userId,
            username: 'user',
            displayName: null,
            avatarUrl: null,
            reason: reason || null,
            blockedAt: new Date().toISOString(),
          };

          const newBlockedIds = new Set(blockedIds);
          newBlockedIds.add(userId);

          set({
            blockedIds: newBlockedIds,
            blockedUsers: [optimisticUser, ...blockedUsers],
          }, false, 'blockUser:optimistic');

          try {
            const result = await BlockService.blockUser(userId, reason);

            if (!result.success) {
              throw new Error(result.error || 'Failed to block user');
            }

            // Reload to get accurate user info
            await get().loadBlockedUsers();

            set({ processingUserId: null }, false, 'blockUser:success');

            // Emit success toast
            emitToast({
              type: 'success',
              title: 'User Blocked',
              message: 'This user has been blocked. They can no longer interact with you.',
            });

            return true;
          } catch (error) {
            console.error('[BlockStore] Failed to block user:', error);

            // Revert optimistic update
            set({
              blockedIds,
              blockedUsers,
              error: error instanceof Error ? error.message : 'Failed to block user',
              processingUserId: null,
            }, false, 'blockUser:revert');

            // Emit error toast
            emitToast({
              type: 'error',
              title: 'Block Failed',
              message: error instanceof Error ? error.message : 'Failed to block user. Please try again.',
            });

            return false;
          }
        },

        // ==================
        // Unblock User
        // ==================

        unblockUser: async (userId: string) => {
          const { blockedIds, blockedUsers, processingUserId } = get();

          // Prevent double-clicks
          if (processingUserId === userId) return false;

          // Find the user being unblocked for potential revert
          const userToUnblock = blockedUsers.find((u) => u.userId === userId);

          set({ error: null, processingUserId: userId }, false, 'unblockUser:start');

          // Optimistic update - remove from blocked immediately
          const newBlockedIds = new Set(blockedIds);
          newBlockedIds.delete(userId);

          set({
            blockedIds: newBlockedIds,
            blockedUsers: blockedUsers.filter((u) => u.userId !== userId),
          }, false, 'unblockUser:optimistic');

          try {
            const result = await BlockService.unblockUser(userId);

            if (!result.success) {
              throw new Error(result.error || 'Failed to unblock user');
            }

            set({ processingUserId: null }, false, 'unblockUser:success');

            // Emit success toast
            emitToast({
              type: 'success',
              title: 'User Unblocked',
              message: 'This user has been unblocked and can now interact with you again.',
            });

            return true;
          } catch (error) {
            console.error('[BlockStore] Failed to unblock user:', error);

            // Revert optimistic update
            const revertBlockedIds = new Set(blockedIds);
            const revertBlockedUsers = userToUnblock
              ? [...blockedUsers]
              : blockedUsers;

            set({
              blockedIds: revertBlockedIds,
              blockedUsers: revertBlockedUsers,
              error: error instanceof Error ? error.message : 'Failed to unblock user',
              processingUserId: null,
            }, false, 'unblockUser:revert');

            // Emit error toast
            emitToast({
              type: 'error',
              title: 'Unblock Failed',
              message: error instanceof Error ? error.message : 'Failed to unblock user. Please try again.',
            });

            return false;
          }
        },

        // ==================
        // Check if Blocked
        // ==================

        isBlocked: (userId: string) => {
          return get().blockedIds.has(userId);
        },

        // ==================
        // Check if Blocked By
        // ==================

        isBlockedBy: (userId: string) => {
          return get().blockedByIds.has(userId);
        },

        // ==================
        // Check if Interaction Blocked
        // ==================

        isInteractionBlocked: (userId: string) => {
          const { blockedIds, blockedByIds } = get();
          return blockedIds.has(userId) || blockedByIds.has(userId);
        },

        // ==================
        // Load Block Status for Specific Users
        // ==================

        loadBlockStatus: async (userIds: string[]) => {
          if (userIds.length === 0) return;

          try {
            const statusMap = await BlockService.checkBlockStatusBatch(userIds);

            set((state) => {
              const newBlockedByIds = new Set(state.blockedByIds);

              statusMap.forEach((status, id) => {
                if (status.isBlockedBy) {
                  newBlockedByIds.add(id);
                }
              });

              return { blockedByIds: newBlockedByIds };
            }, false, 'loadBlockStatus:success');
          } catch (error) {
            console.error('[BlockStore] Failed to load block status:', error);
          }
        },

        // ==================
        // Filter Blocked Content
        // ==================

        filterBlockedContent: <T>(items: T[], getUserId: (item: T) => string | undefined): T[] => {
          const { blockedIds, blockedByIds } = get();

          if (blockedIds.size === 0 && blockedByIds.size === 0) {
            return items;
          }

          return items.filter((item) => {
            const userId = getUserId(item);
            if (!userId) return true;
            return !blockedIds.has(userId) && !blockedByIds.has(userId);
          });
        },

        // ==================
        // Reset
        // ==================

        reset: () => {
          set(initialState, false, 'reset');
        },
      }),
      {
        name: 'block-storage',
        partialize: (state) => ({
          blockedIds: Array.from(state.blockedIds),
          blockedByIds: Array.from(state.blockedByIds),
        }),
        merge: (persisted, current) => {
          const persistedState = persisted as { blockedIds?: string[]; blockedByIds?: string[] };
          return {
            ...current,
            blockedIds: new Set(persistedState?.blockedIds || []),
            blockedByIds: new Set(persistedState?.blockedByIds || []),
          };
        },
      }
    ),
    {
      name: 'BlockStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

export const useBlockedUsers = () =>
  useBlockStore((s) => s.blockedUsers);

export const useIsUserBlocked = (userId: string) =>
  useBlockStore((s) => s.blockedIds.has(userId));

export const useIsBlockedByUser = (userId: string) =>
  useBlockStore((s) => s.blockedByIds.has(userId));

export const useIsInteractionBlocked = (userId: string) =>
  useBlockStore((s) => s.blockedIds.has(userId) || s.blockedByIds.has(userId));

export const useBlockedCount = () =>
  useBlockStore((s) => s.blockedIds.size);

export const useIsProcessingBlock = (userId: string) =>
  useBlockStore((s) => s.processingUserId === userId);

export const useBlockedIds = () =>
  useBlockStore((s) => s.blockedIds);

export const useBlockedByIds = () =>
  useBlockStore((s) => s.blockedByIds);

/**
 * Hook to filter blocked content from an array
 * Returns a memoized filter function
 */
export const useBlockedContentFilter = () =>
  useBlockStore((s) => s.filterBlockedContent);

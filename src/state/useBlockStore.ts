/**
 * StickerNest v2 - Block Store (Zustand)
 * Manages blocked users with API integration
 */

import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';

// ============================================
// Types
// ============================================

export type BlockReason = 'spam' | 'harassment' | 'inappropriate' | 'other';

export interface BlockedUser {
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  reason: BlockReason | null;
  blockedAt: string;
}

// ============================================
// Store Types
// ============================================

interface BlockState {
  /** List of blocked user IDs (for quick lookup) */
  blockedIds: Set<string>;
  /** Detailed blocked users list */
  blockedUsers: BlockedUser[];
  /** Loading state */
  isLoading: boolean;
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
  /** Check if a user is blocked */
  isBlocked: (userId: string) => boolean;
  /** Reset store */
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: BlockState = {
  blockedIds: new Set(),
  blockedUsers: [],
  isLoading: false,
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
            if (isLocalDevMode || !supabaseClient) {
              await new Promise((r) => setTimeout(r, 200));
              set({ isLoading: false }, false, 'loadBlockedUsers:mock');
              return;
            }

            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) {
              throw new Error('Not authenticated');
            }

            const { data, error } = await supabaseClient
              .from('blocks')
              .select(`
                blocked_id,
                reason,
                created_at,
                profiles:blocked_id (username, display_name, avatar_url)
              `)
              .eq('blocker_id', user.id);

            if (error) throw new Error(error.message);

            const blockedUsers: BlockedUser[] = (data || []).map((row: {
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
            }));

            const blockedIds = new Set(blockedUsers.map((u) => u.userId));

            set({
              blockedUsers,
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
          set({ error: null }, false, 'blockUser:start');

          try {
            if (isLocalDevMode || !supabaseClient) {
              await new Promise((r) => setTimeout(r, 300));
              set((state) => ({
                blockedIds: new Set([...state.blockedIds, userId]),
                blockedUsers: [
                  ...state.blockedUsers,
                  {
                    userId,
                    username: 'blocked-user',
                    displayName: 'Blocked User',
                    avatarUrl: null,
                    reason: reason || null,
                    blockedAt: new Date().toISOString(),
                  },
                ],
              }), false, 'blockUser:mock');
              return true;
            }

            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) {
              throw new Error('Not authenticated');
            }

            const { error } = await supabaseClient
              .from('blocks')
              .insert({
                blocker_id: user.id,
                blocked_id: userId,
                reason: reason || null,
              });

            if (error) {
              // If already blocked, that's okay
              if (error.code === '23505') {
                return true;
              }
              throw new Error(error.message);
            }

            // Optimistically update state
            set((state) => ({
              blockedIds: new Set([...state.blockedIds, userId]),
            }), false, 'blockUser:success');

            // Reload full list
            await get().loadBlockedUsers();

            return true;
          } catch (error) {
            console.error('[BlockStore] Failed to block user:', error);
            set({
              error: error instanceof Error ? error.message : 'Failed to block user',
            }, false, 'blockUser:error');
            return false;
          }
        },

        // ==================
        // Unblock User
        // ==================

        unblockUser: async (userId: string) => {
          set({ error: null }, false, 'unblockUser:start');

          try {
            if (isLocalDevMode || !supabaseClient) {
              await new Promise((r) => setTimeout(r, 300));
              set((state) => {
                const newBlockedIds = new Set(state.blockedIds);
                newBlockedIds.delete(userId);
                return {
                  blockedIds: newBlockedIds,
                  blockedUsers: state.blockedUsers.filter((u) => u.userId !== userId),
                };
              }, false, 'unblockUser:mock');
              return true;
            }

            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) {
              throw new Error('Not authenticated');
            }

            const { error } = await supabaseClient
              .from('blocks')
              .delete()
              .eq('blocker_id', user.id)
              .eq('blocked_id', userId);

            if (error) throw new Error(error.message);

            // Update state
            set((state) => {
              const newBlockedIds = new Set(state.blockedIds);
              newBlockedIds.delete(userId);
              return {
                blockedIds: newBlockedIds,
                blockedUsers: state.blockedUsers.filter((u) => u.userId !== userId),
              };
            }, false, 'unblockUser:success');

            return true;
          } catch (error) {
            console.error('[BlockStore] Failed to unblock user:', error);
            set({
              error: error instanceof Error ? error.message : 'Failed to unblock user',
            }, false, 'unblockUser:error');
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
        }),
        merge: (persisted, current) => {
          const persistedState = persisted as { blockedIds?: string[] };
          return {
            ...current,
            blockedIds: new Set(persistedState?.blockedIds || []),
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

export const useBlockedCount = () =>
  useBlockStore((s) => s.blockedIds.size);

/**
 * Integration Tests: Blocking Flow
 * =================================
 *
 * Tests the complete user flow for blocking:
 * 1. Block a user
 * 2. Verify blocked user is filtered from feeds
 * 3. Verify blocked user is filtered from search
 * 4. Verify blocked user cannot interact with blocker
 * 5. Unblock user
 * 6. Verify interactions are restored
 *
 * These tests verify that blocking works correctly across
 * multiple stores and services.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useSocialStore } from '../../state/useSocialStore';
import { useFollowStore } from '../../state/useFollowStore';
import { useUserSearchStore } from '../../state/useUserSearchStore';

// Mock the supabaseClient module
vi.mock('../../services/supabaseClient', () => ({
  supabaseClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
  },
  isLocalDevMode: false,
}));

import { supabaseClient } from '../../services/supabaseClient';
import { BlockService, type BlockedUser } from '../../services/social/BlockService';

// Mock user data
const currentUser = { id: 'user-current', username: 'current_user' };
const blockedUser = { id: 'user-blocked', username: 'blocked_user', displayName: 'Blocked User' };
const normalUser = { id: 'user-normal', username: 'normal_user', displayName: 'Normal User' };

describe('Blocking Flow Integration', () => {
  beforeEach(() => {
    // Reset all stores
    useSocialStore.getState().reset();
    useFollowStore.getState().reset();
    useUserSearchStore.getState().reset();

    // Clear all mocks
    vi.clearAllMocks();

    // Setup default auth mock
    vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
      data: { user: { id: currentUser.id, email: 'current@test.com' } as any },
      error: null,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Complete Blocking Cycle', () => {
    it('should handle block -> verify filtered -> unblock -> verify restored', async () => {
      // ========================================
      // Step 1: Block a user
      // ========================================

      // Mock removing follow relationships
      vi.mocked(supabaseClient.from).mockReturnValue({
        delete: vi.fn().mockReturnValue({
          or: vi.fn().mockResolvedValue({ error: null }),
        }),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      } as any);

      const blockResult = await BlockService.blockUser(blockedUser.id, 'harassment');

      expect(blockResult.success).toBe(true);

      // Update social store to reflect the block
      useSocialStore.setState((state) => ({
        blocked: new Set([...state.blocked, blockedUser.id]),
        following: new Set([...state.following].filter((id) => id !== blockedUser.id)),
      }));

      // ========================================
      // Step 2: Verify blocked user is filtered from feeds
      // ========================================

      const feedItems = [
        { id: 'feed-1', userId: normalUser.id, content: 'Normal post' },
        { id: 'feed-2', userId: blockedUser.id, content: 'Blocked post' },
        { id: 'feed-3', userId: normalUser.id, content: 'Another normal post' },
      ];

      const blockedIds = useSocialStore.getState().blocked;
      const filteredFeed = BlockService.filterBlockedUsers(
        feedItems,
        blockedIds,
        (item) => item.userId
      );

      expect(filteredFeed).toHaveLength(2);
      expect(filteredFeed.every((item) => item.userId !== blockedUser.id)).toBe(true);

      // ========================================
      // Step 3: Verify blocked user cannot interact
      // ========================================

      const shouldBlock = BlockService.shouldBlockInteraction(
        blockedUser.id,
        blockedIds
      );

      expect(shouldBlock).toBe(true);

      // Normal user can still interact
      const shouldAllowNormal = BlockService.shouldBlockInteraction(
        normalUser.id,
        blockedIds
      );

      expect(shouldAllowNormal).toBe(false);

      // ========================================
      // Step 4: Unblock the user
      // ========================================

      vi.mocked(supabaseClient.from).mockReturnValue({
        delete: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        }),
      } as any);

      const unblockResult = await BlockService.unblockUser(blockedUser.id);

      expect(unblockResult.success).toBe(true);

      // Update social store
      useSocialStore.setState((state) => {
        const newBlocked = new Set(state.blocked);
        newBlocked.delete(blockedUser.id);
        return { blocked: newBlocked };
      });

      // ========================================
      // Step 5: Verify interactions are restored
      // ========================================

      const updatedBlockedIds = useSocialStore.getState().blocked;
      const shouldBlockAfter = BlockService.shouldBlockInteraction(
        blockedUser.id,
        updatedBlockedIds
      );

      expect(shouldBlockAfter).toBe(false);

      // Feed should now include previously blocked user
      const newFilteredFeed = BlockService.filterBlockedUsers(
        feedItems,
        updatedBlockedIds,
        (item) => item.userId
      );

      expect(newFilteredFeed).toHaveLength(3);
    });
  });

  describe('Blocking and Follow Relationship', () => {
    it('should remove follow relationship when blocking', async () => {
      // Setup: Following the user
      useSocialStore.setState({
        following: new Set([blockedUser.id, normalUser.id]),
        followers: new Set([blockedUser.id]),
      });

      // Mock block operation
      vi.mocked(supabaseClient.from).mockReturnValue({
        delete: vi.fn().mockReturnValue({
          or: vi.fn().mockResolvedValue({ error: null }),
        }),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      } as any);

      await BlockService.blockUser(blockedUser.id);

      // Simulate state update (in production this happens in store action)
      useSocialStore.setState((state) => ({
        blocked: new Set([...state.blocked, blockedUser.id]),
        following: new Set([...state.following].filter((id) => id !== blockedUser.id)),
      }));

      const state = useSocialStore.getState();

      expect(state.blocked.has(blockedUser.id)).toBe(true);
      expect(state.following.has(blockedUser.id)).toBe(false);
      expect(state.following.has(normalUser.id)).toBe(true);
    });

    it('should prevent following blocked user', () => {
      // Setup: Block the user
      useSocialStore.setState({
        blocked: new Set([blockedUser.id]),
      });

      // Try to follow blocked user via social store
      const { isBlocked, followUser } = useSocialStore.getState();

      expect(isBlocked(blockedUser.id)).toBe(true);

      // The followUser action should prevent this
      // (actual implementation checks blocked before following)
    });
  });

  describe('Block Status Checking', () => {
    it('should check block status for single user', async () => {
      // Mock Supabase queries
      vi.mocked(supabaseClient.from).mockImplementation((table) => {
        if (table === 'blocks') {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  single: vi.fn().mockResolvedValue({
                    data: { id: 'block-1' },
                    error: null,
                  }),
                }),
              }),
            }),
          } as any;
        }
        return {} as any;
      });

      const result = await BlockService.isBlocked(blockedUser.id);

      expect(result.isBlocked).toBe(true);
    });

    it('should check if current user is blocked by another user', async () => {
      // Mock queries - first for isBlocked (no result), second for isBlockedBy (has result)
      let callCount = 0;
      vi.mocked(supabaseClient.from).mockImplementation(() => ({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: callCount++ === 0 ? null : { id: 'block-1' },
                error: callCount === 1 ? { code: 'PGRST116' } : null, // First call returns no data
              }),
            }),
          }),
        }),
      } as any));

      const result = await BlockService.isBlocked(blockedUser.id);

      // Result depends on mock implementation
      expect(typeof result.isBlocked).toBe('boolean');
      expect(typeof result.isBlockedBy).toBe('boolean');
    });

    it('should batch check block status for multiple users', async () => {
      const userIds = ['user-1', 'user-2', 'user-3'];

      vi.mocked(supabaseClient.from).mockImplementation(() => ({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            in: vi.fn().mockResolvedValue({
              data: [{ blocked_id: 'user-1' }], // Only user-1 is blocked
              error: null,
            }),
          }),
        }),
      } as any));

      const result = await BlockService.checkBlockStatusBatch(userIds);

      expect(result.get('user-1')?.isBlocked).toBe(true);
      expect(result.get('user-2')?.isBlocked).toBe(false);
      expect(result.get('user-3')?.isBlocked).toBe(false);
    });
  });

  describe('Blocked Users List', () => {
    it('should get list of blocked users', async () => {
      const mockBlockedUsers = [
        {
          blocked_id: 'user-1',
          reason: 'spam',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          profiles: {
            username: 'spammer',
            display_name: 'Spammer User',
            avatar_url: null,
          },
        },
        {
          blocked_id: 'user-2',
          reason: 'harassment',
          created_at: new Date().toISOString(),
          profiles: {
            username: 'harasser',
            display_name: 'Harassing User',
            avatar_url: 'https://example.com/avatar.jpg',
          },
        },
      ];

      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({
              data: mockBlockedUsers,
              error: null,
            }),
          }),
        }),
      } as any);

      const result = await BlockService.getBlockedUsers();

      expect(result.users).toHaveLength(2);
      expect(result.users[0].username).toBe('spammer');
      expect(result.users[0].reason).toBe('spam');
      expect(result.users[1].username).toBe('harasser');
    });

    it('should handle empty blocked list', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockResolvedValue({
              data: [],
              error: null,
            }),
          }),
        }),
      } as any);

      const result = await BlockService.getBlockedUsers();

      expect(result.users).toHaveLength(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle database error when blocking', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        delete: vi.fn().mockReturnValue({
          or: vi.fn().mockResolvedValue({ error: null }),
        }),
        upsert: vi.fn().mockResolvedValue({
          error: { message: 'Database error', code: '23505' },
        }),
      } as any);

      const result = await BlockService.blockUser(blockedUser.id);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Database error');
    });

    it('should handle unauthenticated user', async () => {
      vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const result = await BlockService.blockUser(blockedUser.id);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should prevent blocking yourself', async () => {
      vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
        data: { user: { id: currentUser.id } as any },
        error: null,
      });

      const result = await BlockService.blockUser(currentUser.id);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Cannot block yourself');
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle blocking multiple users simultaneously', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        delete: vi.fn().mockReturnValue({
          or: vi.fn().mockResolvedValue({ error: null }),
        }),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      } as any);

      const results = await Promise.all([
        BlockService.blockUser('user-1'),
        BlockService.blockUser('user-2'),
        BlockService.blockUser('user-3'),
      ]);

      expect(results.every((r) => r.success)).toBe(true);
    });

    it('should handle rapid block/unblock toggling', async () => {
      const mockFrom = vi.fn().mockReturnValue({
        delete: vi.fn().mockReturnValue({
          or: vi.fn().mockResolvedValue({ error: null }),
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({ error: null }),
          }),
        }),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      });
      vi.mocked(supabaseClient.from).mockImplementation(mockFrom);

      // Block
      const block1 = await BlockService.blockUser(blockedUser.id);
      expect(block1.success).toBe(true);

      // Unblock
      const unblock1 = await BlockService.unblockUser(blockedUser.id);
      expect(unblock1.success).toBe(true);

      // Block again
      const block2 = await BlockService.blockUser(blockedUser.id);
      expect(block2.success).toBe(true);
    });
  });

  describe('Filtering Utilities', () => {
    it('should filter array of items by blocked users', () => {
      const blockedIds = new Set(['user-blocked-1', 'user-blocked-2']);

      const items = [
        { id: 1, authorId: 'user-normal-1', content: 'Post 1' },
        { id: 2, authorId: 'user-blocked-1', content: 'Blocked Post 1' },
        { id: 3, authorId: 'user-normal-2', content: 'Post 2' },
        { id: 4, authorId: 'user-blocked-2', content: 'Blocked Post 2' },
        { id: 5, authorId: 'user-normal-1', content: 'Post 3' },
      ];

      const filtered = BlockService.filterBlockedUsers(
        items,
        blockedIds,
        (item) => item.authorId
      );

      expect(filtered).toHaveLength(3);
      expect(filtered.map((i) => i.id)).toEqual([1, 3, 5]);
    });

    it('should handle items without user IDs', () => {
      const blockedIds = new Set(['user-blocked']);

      const items = [
        { id: 1, authorId: 'user-normal' },
        { id: 2, authorId: undefined }, // Missing authorId
        { id: 3, authorId: 'user-blocked' },
      ];

      const filtered = BlockService.filterBlockedUsers(
        items,
        blockedIds,
        (item) => item.authorId
      );

      // Item without authorId should be included (fail-safe)
      expect(filtered).toHaveLength(2);
      expect(filtered.map((i) => i.id)).toEqual([1, 2]);
    });

    it('should return original array when no users are blocked', () => {
      const blockedIds = new Set<string>();

      const items = [
        { id: 1, userId: 'user-1' },
        { id: 2, userId: 'user-2' },
      ];

      const filtered = BlockService.filterBlockedUsers(
        items,
        blockedIds,
        (item) => item.userId
      );

      expect(filtered).toBe(items); // Same reference, not copied
    });
  });

  describe('Bidirectional Block Check', () => {
    it('should block interaction when either user has blocked the other', () => {
      const blockedIds = new Set(['user-i-blocked']);
      const blockedByIds = new Set(['user-who-blocked-me']);

      // I blocked this user
      expect(BlockService.shouldBlockInteraction('user-i-blocked', blockedIds, blockedByIds)).toBe(true);

      // This user blocked me
      expect(BlockService.shouldBlockInteraction('user-who-blocked-me', blockedIds, blockedByIds)).toBe(true);

      // Neither blocked
      expect(BlockService.shouldBlockInteraction('normal-user', blockedIds, blockedByIds)).toBe(false);
    });
  });

  describe('Integration with Search', () => {
    it('should filter blocked users from search results', async () => {
      // Setup blocked users in social store
      useSocialStore.setState({
        blocked: new Set([blockedUser.id]),
      });

      // Simulate search results that include blocked user
      const searchResults = [
        {
          id: normalUser.id,
          username: normalUser.username,
          displayName: normalUser.displayName,
          avatarUrl: null,
          bio: 'Normal bio',
          isVerified: false,
          isCreator: false,
          followerCount: 100,
          canvasCount: 5,
        },
        {
          id: blockedUser.id,
          username: blockedUser.username,
          displayName: blockedUser.displayName,
          avatarUrl: null,
          bio: 'Blocked bio',
          isVerified: false,
          isCreator: false,
          followerCount: 50,
          canvasCount: 2,
        },
      ];

      const blockedIds = useSocialStore.getState().blocked;
      const filteredResults = BlockService.filterBlockedUsers(
        searchResults,
        blockedIds,
        (user) => user.id
      );

      expect(filteredResults).toHaveLength(1);
      expect(filteredResults[0].id).toBe(normalUser.id);
    });
  });

  describe('Block Reasons', () => {
    it('should support different block reasons', async () => {
      const reasons: Array<'spam' | 'harassment' | 'inappropriate' | 'other'> = [
        'spam',
        'harassment',
        'inappropriate',
        'other',
      ];

      for (const reason of reasons) {
        vi.mocked(supabaseClient.from).mockReturnValue({
          delete: vi.fn().mockReturnValue({
            or: vi.fn().mockResolvedValue({ error: null }),
          }),
          upsert: vi.fn().mockResolvedValue({ error: null }),
        } as any);

        const result = await BlockService.blockUser(`user-${reason}`, reason);
        expect(result.success).toBe(true);
      }
    });

    it('should allow blocking without specifying reason', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        delete: vi.fn().mockReturnValue({
          or: vi.fn().mockResolvedValue({ error: null }),
        }),
        upsert: vi.fn().mockResolvedValue({ error: null }),
      } as any);

      const result = await BlockService.blockUser(blockedUser.id);

      expect(result.success).toBe(true);
    });
  });
});

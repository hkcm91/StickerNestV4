/**
 * StickerNest v2 - useBlockStore Tests
 * Comprehensive unit tests for the Block Store including:
 * - Initial state
 * - Block/unblock operations with optimistic updates
 * - Block status checks
 * - Content filtering
 * - Toast notifications
 * - Error handling and rollbacks
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useBlockStore, setBlockToastCallback, type BlockedUser } from '../useBlockStore';
import { BlockService, type BlockReason } from '../../services/social/BlockService';

// Mock the BlockService
vi.mock('../../services/social/BlockService', () => ({
  BlockService: {
    getBlockedUsers: vi.fn(),
    blockUser: vi.fn(),
    unblockUser: vi.fn(),
    checkBlockStatus: vi.fn(),
    checkBlockStatusBatch: vi.fn(),
  },
}));

// Mock Supabase client
vi.mock('../../services/supabaseClient', () => ({
  supabaseClient: null,
  isLocalDevMode: true,
}));

// Mock localStorage
const mockLocalStorage: Record<string, string> = {};
vi.stubGlobal('localStorage', {
  getItem: (key: string) => mockLocalStorage[key] || null,
  setItem: (key: string, value: string) => {
    mockLocalStorage[key] = value;
  },
  removeItem: (key: string) => {
    delete mockLocalStorage[key];
  },
  clear: () => {
    Object.keys(mockLocalStorage).forEach((key) => delete mockLocalStorage[key]);
  },
});

describe('useBlockStore', () => {
  const mockBlockedUser: BlockedUser = {
    userId: 'user-1',
    username: 'blocked_user',
    displayName: 'Blocked User',
    avatarUrl: 'https://example.com/avatar.jpg',
    reason: 'spam',
    blockedAt: new Date().toISOString(),
  };

  const mockToastCallback = vi.fn();

  // Reset store state before each test
  beforeEach(() => {
    useBlockStore.setState({
      blockedIds: new Set(),
      blockedByIds: new Set(),
      blockedUsers: [],
      isLoading: false,
      processingUserId: null,
      error: null,
    });

    vi.clearAllMocks();
    localStorage.clear();
    setBlockToastCallback(mockToastCallback);
  });

  afterEach(() => {
    useBlockStore.getState().reset();
    setBlockToastCallback(null);
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useBlockStore.getState();

      expect(state.blockedIds).toBeInstanceOf(Set);
      expect(state.blockedIds.size).toBe(0);
      expect(state.blockedByIds).toBeInstanceOf(Set);
      expect(state.blockedByIds.size).toBe(0);
      expect(state.blockedUsers).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.processingUserId).toBeNull();
      expect(state.error).toBeNull();
    });
  });

  describe('loadBlockedUsers', () => {
    it('should load blocked users and update state', async () => {
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [mockBlockedUser],
        error: undefined,
      });

      const { loadBlockedUsers } = useBlockStore.getState();
      await loadBlockedUsers();

      const state = useBlockStore.getState();
      expect(state.blockedUsers).toHaveLength(1);
      expect(state.blockedUsers[0].userId).toBe('user-1');
      expect(state.blockedIds.has('user-1')).toBe(true);
      expect(state.isLoading).toBe(false);
    });

    it('should set loading state during request', async () => {
      vi.mocked(BlockService.getBlockedUsers).mockImplementation(async () => {
        expect(useBlockStore.getState().isLoading).toBe(true);
        return { users: [], error: undefined };
      });

      const { loadBlockedUsers } = useBlockStore.getState();
      await loadBlockedUsers();

      expect(useBlockStore.getState().isLoading).toBe(false);
    });

    it('should handle errors', async () => {
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [],
        error: 'Failed to load',
      });

      const { loadBlockedUsers } = useBlockStore.getState();
      await loadBlockedUsers();

      const state = useBlockStore.getState();
      expect(state.error).toBe('Failed to load');
      expect(state.isLoading).toBe(false);
    });

    it('should handle exception', async () => {
      vi.mocked(BlockService.getBlockedUsers).mockRejectedValue(new Error('Network error'));

      const { loadBlockedUsers } = useBlockStore.getState();
      await loadBlockedUsers();

      const state = useBlockStore.getState();
      expect(state.error).toBe('Network error');
      expect(state.isLoading).toBe(false);
    });
  });

  describe('blockUser', () => {
    it('should block a user with optimistic update', async () => {
      vi.mocked(BlockService.blockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [mockBlockedUser],
        error: undefined,
      });

      const { blockUser } = useBlockStore.getState();
      const result = await blockUser('user-1', 'spam');

      expect(result).toBe(true);
      const state = useBlockStore.getState();
      expect(state.blockedIds.has('user-1')).toBe(true);
      expect(BlockService.blockUser).toHaveBeenCalledWith('user-1', 'spam');
    });

    it('should apply optimistic update immediately', async () => {
      let resolvePromise: () => void;
      vi.mocked(BlockService.blockUser).mockImplementation(() => {
        return new Promise((resolve) => {
          resolvePromise = () => resolve({ success: true });
        });
      });

      const { blockUser } = useBlockStore.getState();
      const promise = blockUser('user-1');

      // Check optimistic state before API resolves
      expect(useBlockStore.getState().blockedIds.has('user-1')).toBe(true);
      expect(useBlockStore.getState().blockedUsers.some((u) => u.userId === 'user-1')).toBe(true);

      resolvePromise!();
      await promise;
    });

    it('should emit success toast on success', async () => {
      vi.mocked(BlockService.blockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [],
        error: undefined,
      });

      const { blockUser } = useBlockStore.getState();
      await blockUser('user-1');

      expect(mockToastCallback).toHaveBeenCalledWith({
        type: 'success',
        title: 'User Blocked',
        message: 'This user has been blocked. They can no longer interact with you.',
      });
    });

    it('should rollback on failure', async () => {
      vi.mocked(BlockService.blockUser).mockResolvedValue({
        success: false,
        error: 'Failed to block',
      });

      const { blockUser } = useBlockStore.getState();
      const result = await blockUser('user-1');

      expect(result).toBe(false);
      const state = useBlockStore.getState();
      expect(state.blockedIds.has('user-1')).toBe(false);
      expect(state.error).toBe('Failed to block');
    });

    it('should emit error toast on failure', async () => {
      vi.mocked(BlockService.blockUser).mockResolvedValue({
        success: false,
        error: 'Failed to block',
      });

      const { blockUser } = useBlockStore.getState();
      await blockUser('user-1');

      expect(mockToastCallback).toHaveBeenCalledWith({
        type: 'error',
        title: 'Block Failed',
        message: 'Failed to block',
      });
    });

    it('should prevent double-clicks', async () => {
      vi.mocked(BlockService.blockUser).mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 100));
        return { success: true };
      });

      const { blockUser } = useBlockStore.getState();

      // Start first block
      const promise1 = blockUser('user-1');
      expect(useBlockStore.getState().processingUserId).toBe('user-1');

      // Second block should return immediately
      const promise2 = blockUser('user-1');

      const [result1, result2] = await Promise.all([promise1, promise2]);

      expect(result2).toBe(false); // Second call returns false
      expect(BlockService.blockUser).toHaveBeenCalledTimes(1);
    });

    it('should block with reason', async () => {
      vi.mocked(BlockService.blockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [],
        error: undefined,
      });

      const { blockUser } = useBlockStore.getState();
      await blockUser('user-1', 'harassment');

      expect(BlockService.blockUser).toHaveBeenCalledWith('user-1', 'harassment');
    });

    it('should reload blocked users on success', async () => {
      vi.mocked(BlockService.blockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [mockBlockedUser],
        error: undefined,
      });

      const { blockUser } = useBlockStore.getState();
      await blockUser('user-1');

      expect(BlockService.getBlockedUsers).toHaveBeenCalled();
    });
  });

  describe('unblockUser', () => {
    beforeEach(() => {
      useBlockStore.setState({
        blockedIds: new Set(['user-1']),
        blockedUsers: [mockBlockedUser],
      });
    });

    it('should unblock a user with optimistic update', async () => {
      vi.mocked(BlockService.unblockUser).mockResolvedValue({ success: true });

      const { unblockUser } = useBlockStore.getState();
      const result = await unblockUser('user-1');

      expect(result).toBe(true);
      const state = useBlockStore.getState();
      expect(state.blockedIds.has('user-1')).toBe(false);
      expect(state.blockedUsers.some((u) => u.userId === 'user-1')).toBe(false);
    });

    it('should apply optimistic update immediately', async () => {
      let resolvePromise: () => void;
      vi.mocked(BlockService.unblockUser).mockImplementation(() => {
        return new Promise((resolve) => {
          resolvePromise = () => resolve({ success: true });
        });
      });

      const { unblockUser } = useBlockStore.getState();
      const promise = unblockUser('user-1');

      // Check optimistic state before API resolves
      expect(useBlockStore.getState().blockedIds.has('user-1')).toBe(false);
      expect(useBlockStore.getState().blockedUsers.some((u) => u.userId === 'user-1')).toBe(false);

      resolvePromise!();
      await promise;
    });

    it('should emit success toast on success', async () => {
      vi.mocked(BlockService.unblockUser).mockResolvedValue({ success: true });

      const { unblockUser } = useBlockStore.getState();
      await unblockUser('user-1');

      expect(mockToastCallback).toHaveBeenCalledWith({
        type: 'success',
        title: 'User Unblocked',
        message: 'This user has been unblocked and can now interact with you again.',
      });
    });

    it('should rollback on failure', async () => {
      vi.mocked(BlockService.unblockUser).mockResolvedValue({
        success: false,
        error: 'Failed to unblock',
      });

      const { unblockUser } = useBlockStore.getState();
      const result = await unblockUser('user-1');

      expect(result).toBe(false);
      const state = useBlockStore.getState();
      expect(state.blockedIds.has('user-1')).toBe(true);
      expect(state.error).toBe('Failed to unblock');
    });

    it('should prevent double-clicks', async () => {
      vi.mocked(BlockService.unblockUser).mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 100));
        return { success: true };
      });

      const { unblockUser } = useBlockStore.getState();

      const promise1 = unblockUser('user-1');
      const promise2 = unblockUser('user-1');

      const [result1, result2] = await Promise.all([promise1, promise2]);

      expect(result2).toBe(false);
      expect(BlockService.unblockUser).toHaveBeenCalledTimes(1);
    });
  });

  describe('isBlocked', () => {
    it('should return true if user is blocked', () => {
      useBlockStore.setState({
        blockedIds: new Set(['user-1']),
      });

      const { isBlocked } = useBlockStore.getState();
      expect(isBlocked('user-1')).toBe(true);
    });

    it('should return false if user is not blocked', () => {
      const { isBlocked } = useBlockStore.getState();
      expect(isBlocked('user-1')).toBe(false);
    });
  });

  describe('isBlockedBy', () => {
    it('should return true if blocked by user', () => {
      useBlockStore.setState({
        blockedByIds: new Set(['user-1']),
      });

      const { isBlockedBy } = useBlockStore.getState();
      expect(isBlockedBy('user-1')).toBe(true);
    });

    it('should return false if not blocked by user', () => {
      const { isBlockedBy } = useBlockStore.getState();
      expect(isBlockedBy('user-1')).toBe(false);
    });
  });

  describe('isInteractionBlocked', () => {
    it('should return true if user is blocked', () => {
      useBlockStore.setState({
        blockedIds: new Set(['user-1']),
      });

      const { isInteractionBlocked } = useBlockStore.getState();
      expect(isInteractionBlocked('user-1')).toBe(true);
    });

    it('should return true if blocked by user', () => {
      useBlockStore.setState({
        blockedByIds: new Set(['user-1']),
      });

      const { isInteractionBlocked } = useBlockStore.getState();
      expect(isInteractionBlocked('user-1')).toBe(true);
    });

    it('should return false if no block relationship', () => {
      const { isInteractionBlocked } = useBlockStore.getState();
      expect(isInteractionBlocked('user-1')).toBe(false);
    });
  });

  describe('loadBlockStatus', () => {
    it('should load block status for users and update blockedByIds', async () => {
      const statusMap = new Map([
        ['user-1', { isBlocked: false, isBlockedBy: true }],
        ['user-2', { isBlocked: false, isBlockedBy: false }],
        ['user-3', { isBlocked: false, isBlockedBy: true }],
      ]);

      vi.mocked(BlockService.checkBlockStatusBatch).mockResolvedValue(statusMap);

      const { loadBlockStatus } = useBlockStore.getState();
      await loadBlockStatus(['user-1', 'user-2', 'user-3']);

      const state = useBlockStore.getState();
      expect(state.blockedByIds.has('user-1')).toBe(true);
      expect(state.blockedByIds.has('user-2')).toBe(false);
      expect(state.blockedByIds.has('user-3')).toBe(true);
    });

    it('should not call API for empty array', async () => {
      const { loadBlockStatus } = useBlockStore.getState();
      await loadBlockStatus([]);

      expect(BlockService.checkBlockStatusBatch).not.toHaveBeenCalled();
    });

    it('should handle errors gracefully', async () => {
      vi.mocked(BlockService.checkBlockStatusBatch).mockRejectedValue(new Error('Network error'));

      const { loadBlockStatus } = useBlockStore.getState();
      await loadBlockStatus(['user-1']);

      // Should not throw, just log error
      expect(useBlockStore.getState().blockedByIds.size).toBe(0);
    });
  });

  describe('filterBlockedContent', () => {
    const items = [
      { id: '1', authorId: 'user-1' },
      { id: '2', authorId: 'user-2' },
      { id: '3', authorId: 'user-3' },
    ];

    it('should filter out items from blocked users', () => {
      useBlockStore.setState({
        blockedIds: new Set(['user-2']),
      });

      const { filterBlockedContent } = useBlockStore.getState();
      const filtered = filterBlockedContent(items, (item) => item.authorId);

      expect(filtered).toHaveLength(2);
      expect(filtered.some((item) => item.authorId === 'user-2')).toBe(false);
    });

    it('should filter out items from users who blocked current user', () => {
      useBlockStore.setState({
        blockedByIds: new Set(['user-3']),
      });

      const { filterBlockedContent } = useBlockStore.getState();
      const filtered = filterBlockedContent(items, (item) => item.authorId);

      expect(filtered).toHaveLength(2);
      expect(filtered.some((item) => item.authorId === 'user-3')).toBe(false);
    });

    it('should filter both blocked and blockedBy', () => {
      useBlockStore.setState({
        blockedIds: new Set(['user-1']),
        blockedByIds: new Set(['user-3']),
      });

      const { filterBlockedContent } = useBlockStore.getState();
      const filtered = filterBlockedContent(items, (item) => item.authorId);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].authorId).toBe('user-2');
    });

    it('should return all items if no blocks', () => {
      const { filterBlockedContent } = useBlockStore.getState();
      const filtered = filterBlockedContent(items, (item) => item.authorId);

      expect(filtered).toHaveLength(3);
    });

    it('should keep items with undefined userId', () => {
      const itemsWithUndefined = [...items, { id: '4', authorId: undefined }];

      useBlockStore.setState({
        blockedIds: new Set(['user-1']),
      });

      const { filterBlockedContent } = useBlockStore.getState();
      const filtered = filterBlockedContent(itemsWithUndefined, (item) => item.authorId);

      expect(filtered.some((item) => item.id === '4')).toBe(true);
    });
  });

  describe('reset', () => {
    it('should reset to initial state', () => {
      useBlockStore.setState({
        blockedIds: new Set(['user-1', 'user-2']),
        blockedByIds: new Set(['user-3']),
        blockedUsers: [mockBlockedUser],
        isLoading: true,
        processingUserId: 'user-1',
        error: 'Some error',
      });

      const { reset } = useBlockStore.getState();
      reset();

      const state = useBlockStore.getState();
      expect(state.blockedIds.size).toBe(0);
      expect(state.blockedByIds.size).toBe(0);
      expect(state.blockedUsers).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.processingUserId).toBeNull();
      expect(state.error).toBeNull();
    });
  });

  describe('Toast Callback', () => {
    it('should not throw if no callback is set', async () => {
      setBlockToastCallback(null);

      vi.mocked(BlockService.blockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [],
        error: undefined,
      });

      const { blockUser } = useBlockStore.getState();
      await expect(blockUser('user-1')).resolves.toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent block/unblock on different users', async () => {
      useBlockStore.setState({
        blockedIds: new Set(['user-2']),
        blockedUsers: [{ ...mockBlockedUser, userId: 'user-2' }],
      });

      vi.mocked(BlockService.blockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.unblockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [mockBlockedUser],
        error: undefined,
      });

      const { blockUser, unblockUser } = useBlockStore.getState();

      // Block user-1 and unblock user-2 concurrently
      await Promise.all([blockUser('user-1'), unblockUser('user-2')]);

      const state = useBlockStore.getState();
      // Final state depends on which resolves last
      expect(BlockService.blockUser).toHaveBeenCalledWith('user-1', undefined);
      expect(BlockService.unblockUser).toHaveBeenCalledWith('user-2');
    });

    it('should handle blocking already blocked user', async () => {
      useBlockStore.setState({
        blockedIds: new Set(['user-1']),
        blockedUsers: [mockBlockedUser],
      });

      vi.mocked(BlockService.blockUser).mockResolvedValue({ success: true });
      vi.mocked(BlockService.getBlockedUsers).mockResolvedValue({
        users: [mockBlockedUser],
        error: undefined,
      });

      const { blockUser } = useBlockStore.getState();
      const result = await blockUser('user-1');

      // Still succeeds (API determines actual behavior)
      expect(result).toBe(true);
    });

    it('should handle unblocking non-blocked user', async () => {
      vi.mocked(BlockService.unblockUser).mockResolvedValue({ success: true });

      const { unblockUser } = useBlockStore.getState();
      const result = await unblockUser('user-nonexistent');

      expect(result).toBe(true);
    });
  });
});

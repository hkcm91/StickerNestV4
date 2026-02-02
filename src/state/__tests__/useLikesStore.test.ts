/**
 * StickerNest v2 - useLikesStore Tests
 * Comprehensive unit tests for the Likes Store including:
 * - Initial state
 * - Toggle like with optimistic updates
 * - Check like status
 * - Load batch statuses and counts
 * - Error handling and rollback
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useLikesStore } from '../useLikesStore';
import { LikesService } from '../../services/social/LikesService';

// Mock the LikesService
vi.mock('../../services/social/LikesService', () => ({
  LikesService: {
    likeCanvas: vi.fn(),
    unlikeCanvas: vi.fn(),
    getLikeStatus: vi.fn(),
    getLikeCount: vi.fn(),
    getBatchLikeStatus: vi.fn(),
    getBatchLikeCounts: vi.fn(),
  },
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

describe('useLikesStore', () => {
  // Reset store state before each test
  beforeEach(() => {
    useLikesStore.setState({
      likedCanvases: new Set(),
      likeCounts: new Map(),
      isLoading: false,
      isTogglingLike: null,
    });

    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    useLikesStore.getState().reset();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useLikesStore.getState();

      expect(state.likedCanvases).toBeInstanceOf(Set);
      expect(state.likedCanvases.size).toBe(0);
      expect(state.likeCounts).toBeInstanceOf(Map);
      expect(state.likeCounts.size).toBe(0);
      expect(state.isLoading).toBe(false);
      expect(state.isTogglingLike).toBeNull();
    });
  });

  describe('toggleLike', () => {
    it('should like a canvas that is not liked', async () => {
      vi.mocked(LikesService.likeCanvas).mockResolvedValue({ success: true });

      const { toggleLike } = useLikesStore.getState();
      const result = await toggleLike('canvas-1');

      expect(result).toBe(true);
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(true);
      expect(LikesService.likeCanvas).toHaveBeenCalledWith('canvas-1');
    });

    it('should unlike a canvas that is liked', async () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1']),
        likeCounts: new Map([['canvas-1', 5]]),
      });

      vi.mocked(LikesService.unlikeCanvas).mockResolvedValue({ success: true });

      const { toggleLike } = useLikesStore.getState();
      const result = await toggleLike('canvas-1');

      expect(result).toBe(false);
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(false);
      expect(LikesService.unlikeCanvas).toHaveBeenCalledWith('canvas-1');
    });

    it('should apply optimistic update immediately', async () => {
      let resolvePromise: () => void;
      vi.mocked(LikesService.likeCanvas).mockImplementation(() => {
        return new Promise((resolve) => {
          resolvePromise = () => resolve({ success: true });
        });
      });

      useLikesStore.setState({
        likeCounts: new Map([['canvas-1', 5]]),
      });

      const { toggleLike } = useLikesStore.getState();
      const promise = toggleLike('canvas-1');

      // Check optimistic state before API resolves
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(true);
      expect(useLikesStore.getState().likeCounts.get('canvas-1')).toBe(6);

      resolvePromise!();
      await promise;
    });

    it('should rollback on API failure', async () => {
      useLikesStore.setState({
        likedCanvases: new Set(),
        likeCounts: new Map([['canvas-1', 5]]),
      });

      vi.mocked(LikesService.likeCanvas).mockResolvedValue({
        success: false,
        error: 'Server error',
      });

      const { toggleLike } = useLikesStore.getState();
      const result = await toggleLike('canvas-1');

      expect(result).toBe(false); // Original state
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(false);
      expect(useLikesStore.getState().likeCounts.get('canvas-1')).toBe(5);
    });

    it('should rollback on exception', async () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1']),
        likeCounts: new Map([['canvas-1', 5]]),
      });

      vi.mocked(LikesService.unlikeCanvas).mockRejectedValue(new Error('Network error'));

      const { toggleLike } = useLikesStore.getState();
      const result = await toggleLike('canvas-1');

      expect(result).toBe(true); // Original state
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(true);
      expect(useLikesStore.getState().likeCounts.get('canvas-1')).toBe(5);
    });

    it('should prevent double-clicks', async () => {
      vi.mocked(LikesService.likeCanvas).mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 100));
        return { success: true };
      });

      const { toggleLike } = useLikesStore.getState();

      // Start first toggle
      const promise1 = toggleLike('canvas-1');
      expect(useLikesStore.getState().isTogglingLike).toBe('canvas-1');

      // Second toggle should return current state immediately
      const promise2 = toggleLike('canvas-1');

      const [result1, result2] = await Promise.all([promise1, promise2]);

      expect(result1).toBe(true);
      expect(result2).toBe(true); // Returns current state without calling API
      expect(LikesService.likeCanvas).toHaveBeenCalledTimes(1);
    });

    it('should increment count when liking', async () => {
      useLikesStore.setState({
        likeCounts: new Map([['canvas-1', 10]]),
      });

      vi.mocked(LikesService.likeCanvas).mockResolvedValue({ success: true });

      const { toggleLike } = useLikesStore.getState();
      await toggleLike('canvas-1');

      expect(useLikesStore.getState().likeCounts.get('canvas-1')).toBe(11);
    });

    it('should decrement count when unliking (minimum 0)', async () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1']),
        likeCounts: new Map([['canvas-1', 0]]),
      });

      vi.mocked(LikesService.unlikeCanvas).mockResolvedValue({ success: true });

      const { toggleLike } = useLikesStore.getState();
      await toggleLike('canvas-1');

      expect(useLikesStore.getState().likeCounts.get('canvas-1')).toBe(0);
    });
  });

  describe('isLiked', () => {
    it('should return true if canvas is liked', () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1']),
      });

      const { isLiked } = useLikesStore.getState();
      expect(isLiked('canvas-1')).toBe(true);
    });

    it('should return false if canvas is not liked', () => {
      const { isLiked } = useLikesStore.getState();
      expect(isLiked('canvas-1')).toBe(false);
    });
  });

  describe('getCount', () => {
    it('should return like count for canvas', () => {
      useLikesStore.setState({
        likeCounts: new Map([['canvas-1', 42]]),
      });

      const { getCount } = useLikesStore.getState();
      expect(getCount('canvas-1')).toBe(42);
    });

    it('should return 0 for unknown canvas', () => {
      const { getCount } = useLikesStore.getState();
      expect(getCount('unknown')).toBe(0);
    });
  });

  describe('checkLikeStatus', () => {
    it('should check like status from API and update state', async () => {
      vi.mocked(LikesService.getLikeStatus).mockResolvedValue({ isLiked: true });

      const { checkLikeStatus } = useLikesStore.getState();
      const result = await checkLikeStatus('canvas-1');

      expect(result).toBe(true);
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(true);
    });

    it('should remove from liked if API returns false', async () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1']),
      });

      vi.mocked(LikesService.getLikeStatus).mockResolvedValue({ isLiked: false });

      const { checkLikeStatus } = useLikesStore.getState();
      const result = await checkLikeStatus('canvas-1');

      expect(result).toBe(false);
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(false);
    });

    it('should return current state on error', async () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1']),
      });

      vi.mocked(LikesService.getLikeStatus).mockRejectedValue(new Error('Network error'));

      const { checkLikeStatus } = useLikesStore.getState();
      const result = await checkLikeStatus('canvas-1');

      expect(result).toBe(true); // Returns current state
    });
  });

  describe('loadLikeStatuses', () => {
    it('should load batch like statuses', async () => {
      vi.mocked(LikesService.getBatchLikeStatus).mockResolvedValue({
        likedIds: ['canvas-1', 'canvas-3'],
      });

      const { loadLikeStatuses } = useLikesStore.getState();
      await loadLikeStatuses(['canvas-1', 'canvas-2', 'canvas-3']);

      const state = useLikesStore.getState();
      expect(state.likedCanvases.has('canvas-1')).toBe(true);
      expect(state.likedCanvases.has('canvas-2')).toBe(false);
      expect(state.likedCanvases.has('canvas-3')).toBe(true);
    });

    it('should not call API for empty array', async () => {
      const { loadLikeStatuses } = useLikesStore.getState();
      await loadLikeStatuses([]);

      expect(LikesService.getBatchLikeStatus).not.toHaveBeenCalled();
    });

    it('should set loading state during request', async () => {
      vi.mocked(LikesService.getBatchLikeStatus).mockImplementation(async () => {
        expect(useLikesStore.getState().isLoading).toBe(true);
        return { likedIds: [] };
      });

      const { loadLikeStatuses } = useLikesStore.getState();
      await loadLikeStatuses(['canvas-1']);

      expect(useLikesStore.getState().isLoading).toBe(false);
    });

    it('should handle errors gracefully', async () => {
      vi.mocked(LikesService.getBatchLikeStatus).mockRejectedValue(new Error('Network error'));

      const { loadLikeStatuses } = useLikesStore.getState();
      await loadLikeStatuses(['canvas-1']);

      expect(useLikesStore.getState().isLoading).toBe(false);
    });

    it('should update existing likes and remove unliked', async () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1', 'canvas-2']),
      });

      vi.mocked(LikesService.getBatchLikeStatus).mockResolvedValue({
        likedIds: ['canvas-2', 'canvas-3'],
      });

      const { loadLikeStatuses } = useLikesStore.getState();
      await loadLikeStatuses(['canvas-1', 'canvas-2', 'canvas-3']);

      const state = useLikesStore.getState();
      expect(state.likedCanvases.has('canvas-1')).toBe(false);
      expect(state.likedCanvases.has('canvas-2')).toBe(true);
      expect(state.likedCanvases.has('canvas-3')).toBe(true);
    });
  });

  describe('loadLikeCounts', () => {
    it('should load batch like counts', async () => {
      vi.mocked(LikesService.getBatchLikeCounts).mockResolvedValue({
        counts: {
          'canvas-1': 10,
          'canvas-2': 25,
          'canvas-3': 100,
        },
      });

      const { loadLikeCounts } = useLikesStore.getState();
      await loadLikeCounts(['canvas-1', 'canvas-2', 'canvas-3']);

      const state = useLikesStore.getState();
      expect(state.likeCounts.get('canvas-1')).toBe(10);
      expect(state.likeCounts.get('canvas-2')).toBe(25);
      expect(state.likeCounts.get('canvas-3')).toBe(100);
    });

    it('should not call API for empty array', async () => {
      const { loadLikeCounts } = useLikesStore.getState();
      await loadLikeCounts([]);

      expect(LikesService.getBatchLikeCounts).not.toHaveBeenCalled();
    });

    it('should merge with existing counts', async () => {
      useLikesStore.setState({
        likeCounts: new Map([['canvas-1', 5]]),
      });

      vi.mocked(LikesService.getBatchLikeCounts).mockResolvedValue({
        counts: { 'canvas-2': 10 },
      });

      const { loadLikeCounts } = useLikesStore.getState();
      await loadLikeCounts(['canvas-2']);

      const state = useLikesStore.getState();
      expect(state.likeCounts.get('canvas-1')).toBe(5);
      expect(state.likeCounts.get('canvas-2')).toBe(10);
    });

    it('should handle errors gracefully', async () => {
      vi.mocked(LikesService.getBatchLikeCounts).mockRejectedValue(new Error('Network error'));

      const { loadLikeCounts } = useLikesStore.getState();
      await loadLikeCounts(['canvas-1']);

      // Should not throw, just log error
      expect(useLikesStore.getState().likeCounts.size).toBe(0);
    });
  });

  describe('setLiked', () => {
    it('should set liked status to true', () => {
      const { setLiked } = useLikesStore.getState();
      setLiked('canvas-1', true);

      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(true);
    });

    it('should set liked status to false', () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1']),
      });

      const { setLiked } = useLikesStore.getState();
      setLiked('canvas-1', false);

      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(false);
    });
  });

  describe('setCount', () => {
    it('should set like count for canvas', () => {
      const { setCount } = useLikesStore.getState();
      setCount('canvas-1', 42);

      expect(useLikesStore.getState().likeCounts.get('canvas-1')).toBe(42);
    });

    it('should update existing count', () => {
      useLikesStore.setState({
        likeCounts: new Map([['canvas-1', 10]]),
      });

      const { setCount } = useLikesStore.getState();
      setCount('canvas-1', 20);

      expect(useLikesStore.getState().likeCounts.get('canvas-1')).toBe(20);
    });
  });

  describe('reset', () => {
    it('should reset to initial state', () => {
      useLikesStore.setState({
        likedCanvases: new Set(['canvas-1', 'canvas-2']),
        likeCounts: new Map([
          ['canvas-1', 10],
          ['canvas-2', 20],
        ]),
        isLoading: true,
        isTogglingLike: 'canvas-1',
      });

      const { reset } = useLikesStore.getState();
      reset();

      const state = useLikesStore.getState();
      expect(state.likedCanvases.size).toBe(0);
      expect(state.likeCounts.size).toBe(0);
      expect(state.isLoading).toBe(false);
      expect(state.isTogglingLike).toBeNull();
    });
  });

  describe('Edge Cases', () => {
    it('should handle concurrent toggles on different canvases', async () => {
      vi.mocked(LikesService.likeCanvas).mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 50));
        return { success: true };
      });

      const { toggleLike } = useLikesStore.getState();

      const [result1, result2] = await Promise.all([
        toggleLike('canvas-1'),
        toggleLike('canvas-2'),
      ]);

      expect(result1).toBe(true);
      expect(result2).toBe(true);
      expect(useLikesStore.getState().likedCanvases.has('canvas-1')).toBe(true);
      expect(useLikesStore.getState().likedCanvases.has('canvas-2')).toBe(true);
    });

    it('should handle count of 0 when canvas has no likes', async () => {
      vi.mocked(LikesService.likeCanvas).mockResolvedValue({ success: true });

      const { toggleLike, getCount } = useLikesStore.getState();

      // Canvas has no count yet
      expect(getCount('canvas-1')).toBe(0);

      await toggleLike('canvas-1');

      // Count should now be 1
      expect(getCount('canvas-1')).toBe(1);
    });
  });
});

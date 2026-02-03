/**
 * StickerNest v2 - useFollowRequestStore Tests
 * Comprehensive unit tests for the Follow Request Store including:
 * - Initial state
 * - Loading requests (incoming/outgoing)
 * - Accept, decline, cancel operations
 * - Sending new requests
 * - Optimistic updates and rollbacks
 * - Error handling
 * - Processing state management
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useFollowRequestStore } from '../useFollowRequestStore';
import { FollowRequestService, type FollowRequest } from '../../services/social/FollowRequestService';

// Mock the FollowRequestService
vi.mock('../../services/social/FollowRequestService', () => ({
  FollowRequestService: {
    getIncomingRequests: vi.fn(),
    getOutgoingRequests: vi.fn(),
    acceptRequest: vi.fn(),
    declineRequest: vi.fn(),
    cancelRequest: vi.fn(),
    sendRequest: vi.fn(),
    getIncomingCount: vi.fn(),
  },
}));

describe('useFollowRequestStore', () => {
  const mockIncomingRequest: FollowRequest = {
    id: 'request-1',
    userId: 'user-alice',
    username: 'alice_designs',
    displayName: 'Alice Chen',
    avatarUrl: 'https://example.com/alice.jpg',
    bio: 'Designer and artist',
    requestedAt: new Date().toISOString(),
    mutualFriendsCount: 5,
    message: 'I love your work!',
  };

  const mockOutgoingRequest: FollowRequest = {
    id: 'request-2',
    userId: 'user-bob',
    username: 'bob_builder',
    displayName: 'Bob Martinez',
    avatarUrl: 'https://example.com/bob.jpg',
    requestedAt: new Date().toISOString(),
  };

  // Reset store state before each test
  beforeEach(() => {
    useFollowRequestStore.setState({
      incomingRequests: [],
      outgoingRequests: [],
      isLoading: false,
      isLoadingIncoming: false,
      isLoadingOutgoing: false,
      processingIds: new Set(),
      error: null,
      incomingCount: 0,
      outgoingCount: 0,
    });

    vi.clearAllMocks();
  });

  afterEach(() => {
    useFollowRequestStore.getState().reset();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useFollowRequestStore.getState();

      expect(state.incomingRequests).toEqual([]);
      expect(state.outgoingRequests).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.isLoadingIncoming).toBe(false);
      expect(state.isLoadingOutgoing).toBe(false);
      expect(state.processingIds).toBeInstanceOf(Set);
      expect(state.processingIds.size).toBe(0);
      expect(state.error).toBeNull();
      expect(state.incomingCount).toBe(0);
      expect(state.outgoingCount).toBe(0);
    });
  });

  describe('loadRequests', () => {
    it('should load both incoming and outgoing requests', async () => {
      vi.mocked(FollowRequestService.getIncomingRequests).mockResolvedValue({
        items: [mockIncomingRequest],
        total: 1,
      });
      vi.mocked(FollowRequestService.getOutgoingRequests).mockResolvedValue({
        items: [mockOutgoingRequest],
        total: 1,
      });

      const { loadRequests } = useFollowRequestStore.getState();
      await loadRequests();

      const state = useFollowRequestStore.getState();
      expect(state.incomingRequests).toHaveLength(1);
      expect(state.incomingRequests[0].id).toBe('request-1');
      expect(state.outgoingRequests).toHaveLength(1);
      expect(state.outgoingRequests[0].id).toBe('request-2');
      expect(state.incomingCount).toBe(1);
      expect(state.outgoingCount).toBe(1);
      expect(state.isLoading).toBe(false);
    });

    it('should set loading state during request', async () => {
      vi.mocked(FollowRequestService.getIncomingRequests).mockResolvedValue({
        items: [],
        total: 0,
      });
      vi.mocked(FollowRequestService.getOutgoingRequests).mockResolvedValue({
        items: [],
        total: 0,
      });

      const { loadRequests } = useFollowRequestStore.getState();
      const loadPromise = loadRequests();

      expect(useFollowRequestStore.getState().isLoading).toBe(true);

      await loadPromise;

      expect(useFollowRequestStore.getState().isLoading).toBe(false);
    });

    it('should handle errors gracefully', async () => {
      const error = new Error('Network error');
      vi.mocked(FollowRequestService.getIncomingRequests).mockRejectedValue(error);

      const { loadRequests } = useFollowRequestStore.getState();
      await loadRequests();

      const state = useFollowRequestStore.getState();
      expect(state.error).toBe('Network error');
      expect(state.isLoading).toBe(false);
    });
  });

  describe('loadIncomingRequests', () => {
    it('should load only incoming requests', async () => {
      vi.mocked(FollowRequestService.getIncomingRequests).mockResolvedValue({
        items: [mockIncomingRequest],
        total: 5,
      });

      const { loadIncomingRequests } = useFollowRequestStore.getState();
      await loadIncomingRequests();

      const state = useFollowRequestStore.getState();
      expect(state.incomingRequests).toHaveLength(1);
      expect(state.incomingCount).toBe(5);
      expect(state.isLoadingIncoming).toBe(false);
      expect(FollowRequestService.getOutgoingRequests).not.toHaveBeenCalled();
    });

    it('should handle errors for incoming requests', async () => {
      const error = new Error('Failed to fetch');
      vi.mocked(FollowRequestService.getIncomingRequests).mockRejectedValue(error);

      const { loadIncomingRequests } = useFollowRequestStore.getState();
      await loadIncomingRequests();

      const state = useFollowRequestStore.getState();
      expect(state.error).toBe('Failed to fetch');
      expect(state.isLoadingIncoming).toBe(false);
    });
  });

  describe('loadOutgoingRequests', () => {
    it('should load only outgoing requests', async () => {
      vi.mocked(FollowRequestService.getOutgoingRequests).mockResolvedValue({
        items: [mockOutgoingRequest],
        total: 3,
      });

      const { loadOutgoingRequests } = useFollowRequestStore.getState();
      await loadOutgoingRequests();

      const state = useFollowRequestStore.getState();
      expect(state.outgoingRequests).toHaveLength(1);
      expect(state.outgoingCount).toBe(3);
      expect(state.isLoadingOutgoing).toBe(false);
      expect(FollowRequestService.getIncomingRequests).not.toHaveBeenCalled();
    });
  });

  describe('accept', () => {
    beforeEach(() => {
      useFollowRequestStore.setState({
        incomingRequests: [mockIncomingRequest],
        incomingCount: 1,
      });
    });

    it('should accept a follow request with optimistic update', async () => {
      vi.mocked(FollowRequestService.acceptRequest).mockResolvedValue({
        success: true,
      });

      const { accept } = useFollowRequestStore.getState();
      const result = await accept('request-1');

      expect(result).toBe(true);
      expect(useFollowRequestStore.getState().incomingRequests).toHaveLength(0);
      expect(useFollowRequestStore.getState().incomingCount).toBe(0);
      expect(FollowRequestService.acceptRequest).toHaveBeenCalledWith('request-1');
    });

    it('should add request ID to processing set during operation', async () => {
      let processingDuringCall = false;
      vi.mocked(FollowRequestService.acceptRequest).mockImplementation(async () => {
        processingDuringCall = useFollowRequestStore.getState().processingIds.has('request-1');
        return { success: true };
      });

      const { accept } = useFollowRequestStore.getState();
      await accept('request-1');

      expect(processingDuringCall).toBe(true);
      expect(useFollowRequestStore.getState().processingIds.has('request-1')).toBe(false);
    });

    it('should prevent double-processing', async () => {
      useFollowRequestStore.setState({
        processingIds: new Set(['request-1']),
      });

      const { accept } = useFollowRequestStore.getState();
      const result = await accept('request-1');

      expect(result).toBe(false);
      expect(FollowRequestService.acceptRequest).not.toHaveBeenCalled();
    });

    it('should rollback on API failure', async () => {
      vi.mocked(FollowRequestService.acceptRequest).mockResolvedValue({
        success: false,
        error: 'Server error',
      });

      const { accept } = useFollowRequestStore.getState();
      const result = await accept('request-1');

      expect(result).toBe(false);
      const state = useFollowRequestStore.getState();
      expect(state.incomingRequests).toHaveLength(1);
      expect(state.incomingRequests[0].id).toBe('request-1');
      expect(state.incomingCount).toBe(1);
      expect(state.error).toBe('Server error');
    });

    it('should rollback on exception', async () => {
      vi.mocked(FollowRequestService.acceptRequest).mockRejectedValue(new Error('Network error'));

      const { accept } = useFollowRequestStore.getState();
      const result = await accept('request-1');

      expect(result).toBe(false);
      const state = useFollowRequestStore.getState();
      expect(state.incomingRequests).toHaveLength(1);
      expect(state.error).toBe('Network error');
    });
  });

  describe('decline', () => {
    beforeEach(() => {
      useFollowRequestStore.setState({
        incomingRequests: [mockIncomingRequest],
        incomingCount: 1,
      });
    });

    it('should decline a follow request with optimistic update', async () => {
      vi.mocked(FollowRequestService.declineRequest).mockResolvedValue({
        success: true,
      });

      const { decline } = useFollowRequestStore.getState();
      const result = await decline('request-1');

      expect(result).toBe(true);
      expect(useFollowRequestStore.getState().incomingRequests).toHaveLength(0);
      expect(useFollowRequestStore.getState().incomingCount).toBe(0);
    });

    it('should rollback on failure', async () => {
      vi.mocked(FollowRequestService.declineRequest).mockResolvedValue({
        success: false,
        error: 'Decline failed',
      });

      const { decline } = useFollowRequestStore.getState();
      const result = await decline('request-1');

      expect(result).toBe(false);
      expect(useFollowRequestStore.getState().incomingRequests).toHaveLength(1);
      expect(useFollowRequestStore.getState().error).toBe('Decline failed');
    });

    it('should prevent double-processing', async () => {
      useFollowRequestStore.setState({
        processingIds: new Set(['request-1']),
      });

      const { decline } = useFollowRequestStore.getState();
      const result = await decline('request-1');

      expect(result).toBe(false);
      expect(FollowRequestService.declineRequest).not.toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    beforeEach(() => {
      useFollowRequestStore.setState({
        outgoingRequests: [mockOutgoingRequest],
        outgoingCount: 1,
      });
    });

    it('should cancel an outgoing request with optimistic update', async () => {
      vi.mocked(FollowRequestService.cancelRequest).mockResolvedValue({
        success: true,
      });

      const { cancel } = useFollowRequestStore.getState();
      const result = await cancel('request-2');

      expect(result).toBe(true);
      expect(useFollowRequestStore.getState().outgoingRequests).toHaveLength(0);
      expect(useFollowRequestStore.getState().outgoingCount).toBe(0);
    });

    it('should rollback on failure', async () => {
      vi.mocked(FollowRequestService.cancelRequest).mockResolvedValue({
        success: false,
        error: 'Cancel failed',
      });

      const { cancel } = useFollowRequestStore.getState();
      const result = await cancel('request-2');

      expect(result).toBe(false);
      expect(useFollowRequestStore.getState().outgoingRequests).toHaveLength(1);
      expect(useFollowRequestStore.getState().error).toBe('Cancel failed');
    });

    it('should prevent double-processing', async () => {
      useFollowRequestStore.setState({
        processingIds: new Set(['request-2']),
      });

      const { cancel } = useFollowRequestStore.getState();
      const result = await cancel('request-2');

      expect(result).toBe(false);
      expect(FollowRequestService.cancelRequest).not.toHaveBeenCalled();
    });
  });

  describe('sendRequest', () => {
    it('should send a follow request', async () => {
      vi.mocked(FollowRequestService.sendRequest).mockResolvedValue({
        success: true,
        requestId: 'new-request-1',
      });
      vi.mocked(FollowRequestService.getOutgoingRequests).mockResolvedValue({
        items: [mockOutgoingRequest],
        total: 1,
      });

      const { sendRequest } = useFollowRequestStore.getState();
      const result = await sendRequest('user-target', 'Hello!');

      expect(result).toBe(true);
      expect(FollowRequestService.sendRequest).toHaveBeenCalledWith('user-target', 'Hello!');
      // Should refresh outgoing requests
      expect(FollowRequestService.getOutgoingRequests).toHaveBeenCalled();
    });

    it('should send request without message', async () => {
      vi.mocked(FollowRequestService.sendRequest).mockResolvedValue({
        success: true,
        requestId: 'new-request-1',
      });
      vi.mocked(FollowRequestService.getOutgoingRequests).mockResolvedValue({
        items: [],
        total: 0,
      });

      const { sendRequest } = useFollowRequestStore.getState();
      const result = await sendRequest('user-target');

      expect(result).toBe(true);
      expect(FollowRequestService.sendRequest).toHaveBeenCalledWith('user-target', undefined);
    });

    it('should handle send request failure', async () => {
      vi.mocked(FollowRequestService.sendRequest).mockResolvedValue({
        success: false,
        error: 'User not found',
      });

      const { sendRequest } = useFollowRequestStore.getState();
      const result = await sendRequest('user-nonexistent');

      expect(result).toBe(false);
      expect(useFollowRequestStore.getState().error).toBe('User not found');
    });

    it('should handle exceptions', async () => {
      vi.mocked(FollowRequestService.sendRequest).mockRejectedValue(new Error('Network error'));

      const { sendRequest } = useFollowRequestStore.getState();
      const result = await sendRequest('user-target');

      expect(result).toBe(false);
      expect(useFollowRequestStore.getState().error).toBe('Network error');
    });
  });

  describe('refreshIncomingCount', () => {
    it('should refresh the incoming count', async () => {
      vi.mocked(FollowRequestService.getIncomingCount).mockResolvedValue(5);

      const { refreshIncomingCount } = useFollowRequestStore.getState();
      await refreshIncomingCount();

      expect(useFollowRequestStore.getState().incomingCount).toBe(5);
    });

    it('should handle errors gracefully without setting error state', async () => {
      vi.mocked(FollowRequestService.getIncomingCount).mockRejectedValue(new Error('Failed'));

      const { refreshIncomingCount } = useFollowRequestStore.getState();
      await refreshIncomingCount();

      // Should not set error (silent failure)
      expect(useFollowRequestStore.getState().error).toBeNull();
    });
  });

  describe('clearError', () => {
    it('should clear the error state', () => {
      useFollowRequestStore.setState({ error: 'Some error' });

      const { clearError } = useFollowRequestStore.getState();
      clearError();

      expect(useFollowRequestStore.getState().error).toBeNull();
    });
  });

  describe('reset', () => {
    it('should reset to initial state', () => {
      useFollowRequestStore.setState({
        incomingRequests: [mockIncomingRequest],
        outgoingRequests: [mockOutgoingRequest],
        isLoading: true,
        error: 'Some error',
        incomingCount: 5,
        outgoingCount: 3,
        processingIds: new Set(['request-1']),
      });

      const { reset } = useFollowRequestStore.getState();
      reset();

      const state = useFollowRequestStore.getState();
      expect(state.incomingRequests).toEqual([]);
      expect(state.outgoingRequests).toEqual([]);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.incomingCount).toBe(0);
      expect(state.outgoingCount).toBe(0);
      expect(state.processingIds.size).toBe(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty request lists', async () => {
      vi.mocked(FollowRequestService.getIncomingRequests).mockResolvedValue({
        items: [],
        total: 0,
      });
      vi.mocked(FollowRequestService.getOutgoingRequests).mockResolvedValue({
        items: [],
        total: 0,
      });

      const { loadRequests } = useFollowRequestStore.getState();
      await loadRequests();

      const state = useFollowRequestStore.getState();
      expect(state.incomingRequests).toEqual([]);
      expect(state.outgoingRequests).toEqual([]);
      expect(state.incomingCount).toBe(0);
      expect(state.outgoingCount).toBe(0);
    });

    it('should handle accepting non-existent request', async () => {
      vi.mocked(FollowRequestService.acceptRequest).mockResolvedValue({
        success: true,
      });

      const { accept } = useFollowRequestStore.getState();
      // No requests in state
      const result = await accept('non-existent');

      expect(result).toBe(true);
      // Should still call the service
      expect(FollowRequestService.acceptRequest).toHaveBeenCalledWith('non-existent');
    });

    it('should maintain count minimum of 0 when accepting', async () => {
      useFollowRequestStore.setState({
        incomingRequests: [mockIncomingRequest],
        incomingCount: 0, // Edge case: count already at 0
      });

      vi.mocked(FollowRequestService.acceptRequest).mockResolvedValue({
        success: true,
      });

      const { accept } = useFollowRequestStore.getState();
      await accept('request-1');

      expect(useFollowRequestStore.getState().incomingCount).toBe(0);
    });

    it('should handle concurrent operations on different requests', async () => {
      const request1 = { ...mockIncomingRequest, id: 'req-1' };
      const request2 = { ...mockIncomingRequest, id: 'req-2' };

      useFollowRequestStore.setState({
        incomingRequests: [request1, request2],
        incomingCount: 2,
      });

      vi.mocked(FollowRequestService.acceptRequest).mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 50));
        return { success: true };
      });

      vi.mocked(FollowRequestService.declineRequest).mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 50));
        return { success: true };
      });

      const { accept, decline } = useFollowRequestStore.getState();

      // Start both operations concurrently
      const [result1, result2] = await Promise.all([accept('req-1'), decline('req-2')]);

      // Both should succeed
      expect(result1).toBe(true);
      expect(result2).toBe(true);

      // Both should be removed
      expect(useFollowRequestStore.getState().incomingRequests).toHaveLength(0);
    });
  });

  describe('Selector Hooks', () => {
    it('should access incomingRequests via selector', () => {
      useFollowRequestStore.setState({
        incomingRequests: [mockIncomingRequest],
      });

      const state = useFollowRequestStore.getState();
      expect(state.incomingRequests).toEqual([mockIncomingRequest]);
    });

    it('should access outgoingRequests via selector', () => {
      useFollowRequestStore.setState({
        outgoingRequests: [mockOutgoingRequest],
      });

      const state = useFollowRequestStore.getState();
      expect(state.outgoingRequests).toEqual([mockOutgoingRequest]);
    });

    it('should check if request is processing', () => {
      useFollowRequestStore.setState({
        processingIds: new Set(['request-1']),
      });

      const state = useFollowRequestStore.getState();
      expect(state.processingIds.has('request-1')).toBe(true);
      expect(state.processingIds.has('request-2')).toBe(false);
    });
  });
});

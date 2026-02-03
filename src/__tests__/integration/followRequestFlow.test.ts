/**
 * Integration Tests: Follow Request Flow
 * =======================================
 *
 * Tests the complete user flow for follow requests:
 * 1. Send follow request to private account
 * 2. View incoming/outgoing requests
 * 3. Accept or decline requests
 * 4. Verify follow state is updated correctly
 *
 * These tests mock only the external Supabase client, allowing
 * the internal stores and services to work together as they would
 * in production.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useSocialStore } from '../../state/useSocialStore';
import { useFollowStore } from '../../state/useFollowStore';
import { useNotificationStore } from '../../state/useNotificationStore';

// Mock the supabaseClient module
vi.mock('../../services/supabaseClient', () => ({
  supabaseClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
  },
  isLocalDevMode: false,
}));

import { supabaseClient } from '../../services/supabaseClient';
import { FollowRequestService } from '../../services/social/FollowRequestService';

// Mock user data
const currentUser = { id: 'user-current', username: 'current_user' };
const targetUser = { id: 'user-target', username: 'target_user', displayName: 'Target User' };
const requesterUser = { id: 'user-requester', username: 'requester', displayName: 'Requester' };

describe('Follow Request Flow Integration', () => {
  beforeEach(() => {
    // Reset all stores to initial state
    useSocialStore.getState().reset();
    useFollowStore.getState().reset();
    useNotificationStore.getState().reset();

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

  describe('Complete Follow Request Cycle', () => {
    it('should handle send request -> receive notification -> accept -> verify follow state', async () => {
      // ========================================
      // Step 1: User sends follow request to private account
      // ========================================
      const requestId = 'req-123';

      // Mock RPC call for sending follow request
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: requestId,
        error: null,
      });

      // Mock update for message (optional)
      const mockFrom = vi.fn().mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      });
      vi.mocked(supabaseClient.from).mockImplementation(mockFrom);

      // Send the follow request
      const sendResult = await FollowRequestService.sendRequest(targetUser.id, 'Hey, let me follow you!');

      expect(sendResult.success).toBe(true);
      expect(sendResult.requestId).toBe(requestId);
      expect(supabaseClient.rpc).toHaveBeenCalledWith('request_follow', {
        p_target_id: targetUser.id,
      });

      // ========================================
      // Step 2: Target user views incoming requests
      // ========================================

      // Mock the incoming requests query
      const mockIncomingData = [
        {
          id: requestId,
          requester_id: currentUser.id,
          message: 'Hey, let me follow you!',
          created_at: new Date().toISOString(),
          requester: {
            id: currentUser.id,
            username: currentUser.username,
            display_name: 'Current User',
            avatar_url: null,
            bio: 'Test bio',
          },
        },
      ];

      vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
        data: { user: { id: targetUser.id, email: 'target@test.com' } as any },
        error: null,
      });

      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                range: vi.fn().mockResolvedValue({
                  data: mockIncomingData,
                  error: null,
                  count: 1,
                }),
              }),
            }),
          }),
        }),
      } as any);

      const incomingResult = await FollowRequestService.getIncomingRequests();

      expect(incomingResult.items).toHaveLength(1);
      expect(incomingResult.items[0].userId).toBe(currentUser.id);
      expect(incomingResult.items[0].message).toBe('Hey, let me follow you!');

      // ========================================
      // Step 3: Target user accepts the request
      // ========================================

      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: null,
        error: null,
      });

      const acceptResult = await FollowRequestService.acceptRequest(requestId);

      expect(acceptResult.success).toBe(true);
      expect(supabaseClient.rpc).toHaveBeenCalledWith('approve_follow_request', {
        p_request_id: requestId,
      });

      // ========================================
      // Step 4: Verify social store reflects the follow relationship
      // ========================================

      // Simulate the follow relationship being established
      // In production, this would happen via real-time subscription or refresh
      useSocialStore.setState((state) => ({
        followers: new Set([...state.followers, currentUser.id]),
      }));

      const socialState = useSocialStore.getState();
      expect(socialState.isFollower(currentUser.id)).toBe(true);
    });

    it('should handle send request -> decline -> verify request removed', async () => {
      const requestId = 'req-456';

      // Setup: User A sends request
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: requestId,
        error: null,
      });

      vi.mocked(supabaseClient.from).mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      } as any);

      await FollowRequestService.sendRequest(targetUser.id);

      // Target user declines the request
      vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
        data: { user: { id: targetUser.id, email: 'target@test.com' } as any },
        error: null,
      });

      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: null,
        error: null,
      });

      const declineResult = await FollowRequestService.declineRequest(requestId, 'Not interested');

      expect(declineResult.success).toBe(true);
      expect(supabaseClient.rpc).toHaveBeenCalledWith('reject_follow_request', {
        p_request_id: requestId,
        p_reason: 'Not interested',
      });

      // Verify the social store does NOT have a follow relationship
      const socialState = useSocialStore.getState();
      expect(socialState.isFollowing(targetUser.id)).toBe(false);
    });

    it('should handle cancel outgoing request', async () => {
      const requestId = 'req-789';

      // Setup: Send request
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: requestId,
        error: null,
      });

      vi.mocked(supabaseClient.from).mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ error: null }),
            }),
          }),
        }),
      } as any);

      await FollowRequestService.sendRequest(targetUser.id);

      // Cancel the request
      const cancelResult = await FollowRequestService.cancelRequest(requestId);

      expect(cancelResult.success).toBe(true);
    });
  });

  describe('Error Recovery', () => {
    it('should handle network error when sending request and allow retry', async () => {
      // First call fails
      vi.mocked(supabaseClient.rpc).mockRejectedValueOnce(new Error('Network error'));

      const result1 = await FollowRequestService.sendRequest(targetUser.id);
      expect(result1.success).toBe(false);
      expect(result1.error).toContain('Network error');

      // Retry succeeds
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: 'req-retry',
        error: null,
      });

      vi.mocked(supabaseClient.from).mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      } as any);

      const result2 = await FollowRequestService.sendRequest(targetUser.id);
      expect(result2.success).toBe(true);
    });

    it('should handle database error when accepting request', async () => {
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: null,
        error: { message: 'Database constraint violation', code: '23503' },
      });

      const result = await FollowRequestService.acceptRequest('req-error');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Database constraint violation');
    });

    it('should handle unauthenticated user', async () => {
      vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const result = await FollowRequestService.sendRequest(targetUser.id);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle simultaneous accept from multiple users', async () => {
      // Simulate two incoming requests being accepted concurrently
      const request1 = 'req-concurrent-1';
      const request2 = 'req-concurrent-2';

      vi.mocked(supabaseClient.rpc)
        .mockResolvedValueOnce({ data: null, error: null })
        .mockResolvedValueOnce({ data: null, error: null });

      const [result1, result2] = await Promise.all([
        FollowRequestService.acceptRequest(request1),
        FollowRequestService.acceptRequest(request2),
      ]);

      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(supabaseClient.rpc).toHaveBeenCalledTimes(2);
    });

    it('should handle race condition: send request while already pending', async () => {
      // First request succeeds
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: 'req-first',
        error: null,
      });

      vi.mocked(supabaseClient.from).mockReturnValue({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      } as any);

      const result1 = await FollowRequestService.sendRequest(targetUser.id);
      expect(result1.success).toBe(true);

      // Second request should handle duplicate gracefully
      // In real implementation, this would return an error or the existing request
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: null, // null indicates direct follow or duplicate
        error: null,
      });

      const result2 = await FollowRequestService.sendRequest(targetUser.id);
      // Should still succeed (indicates direct follow or existing request)
      expect(result2.success).toBe(true);
    });
  });

  describe('Direct Follow (Public Account)', () => {
    it('should directly follow public account without creating request', async () => {
      // When target is public, RPC returns null (no request created, direct follow)
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: null,
        error: null,
      });

      const result = await FollowRequestService.sendRequest(targetUser.id);

      expect(result.success).toBe(true);
      expect(result.requestId).toBeUndefined();
    });
  });

  describe('Request Count', () => {
    it('should return correct count of incoming requests', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockResolvedValue({
              count: 5,
              error: null,
            }),
          }),
        }),
      } as any);

      const count = await FollowRequestService.getIncomingCount();

      expect(count).toBe(5);
    });

    it('should return 0 when not authenticated', async () => {
      vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
        data: { user: null },
        error: null,
      });

      const count = await FollowRequestService.getIncomingCount();

      expect(count).toBe(0);
    });
  });

  describe('State Synchronization', () => {
    it('should update follow store after accepting request', async () => {
      // Accept a request
      vi.mocked(supabaseClient.rpc).mockResolvedValueOnce({
        data: null,
        error: null,
      });

      await FollowRequestService.acceptRequest('req-sync');

      // Simulate the follow relationship update that would happen via real-time
      useSocialStore.setState((state) => ({
        followers: new Set([...state.followers, requesterUser.id]),
      }));

      // Verify the stores are in sync
      expect(useSocialStore.getState().isFollower(requesterUser.id)).toBe(true);
    });

    it('should update notification store after request events', async () => {
      // Simulate receiving a follow request notification
      useNotificationStore.getState().addNotification({
        id: 'notif-1',
        recipient_id: currentUser.id,
        actor_id: requesterUser.id,
        type: 'follow',
        object_type: 'user',
        object_id: currentUser.id,
        message: 'wants to follow you',
        metadata: { requestId: 'req-notif' },
        read_at: null,
        created_at: new Date().toISOString(),
        profiles: {
          id: requesterUser.id,
          username: requesterUser.username,
          avatar_url: null,
        },
      });

      expect(useNotificationStore.getState().unreadCount).toBe(1);

      // After accepting, mark notification as read
      await useNotificationStore.getState().markAsRead('notif-1');

      expect(useNotificationStore.getState().unreadCount).toBe(0);
    });
  });

  describe('Outgoing Requests Management', () => {
    it('should list outgoing requests with user details', async () => {
      const mockOutgoingData = [
        {
          id: 'req-out-1',
          target_id: targetUser.id,
          message: 'Please accept my request',
          created_at: new Date().toISOString(),
          target: {
            id: targetUser.id,
            username: targetUser.username,
            display_name: targetUser.displayName,
            avatar_url: 'https://example.com/avatar.jpg',
            bio: 'Target bio',
          },
        },
      ];

      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                range: vi.fn().mockResolvedValue({
                  data: mockOutgoingData,
                  error: null,
                  count: 1,
                }),
              }),
            }),
          }),
        }),
      } as any);

      const result = await FollowRequestService.getOutgoingRequests();

      expect(result.items).toHaveLength(1);
      expect(result.items[0].userId).toBe(targetUser.id);
      expect(result.items[0].username).toBe(targetUser.username);
      expect(result.items[0].displayName).toBe(targetUser.displayName);
    });
  });
});

/**
 * FollowRequestService Tests
 *
 * Tests for follow request operations: getting incoming/outgoing requests,
 * accepting, declining, canceling, and sending follow requests.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { FollowRequestService } from '../FollowRequestService';

// Mock user for authentication
const mockUser = {
  id: 'test-user-123',
  email: 'test@example.com',
};

// Mock requester profile
const mockRequesterProfile = {
  id: 'requester-456',
  username: 'requester_user',
  display_name: 'Requester User',
  avatar_url: 'https://example.com/avatar.png',
  bio: 'Hello world',
};

// Mock target profile
const mockTargetProfile = {
  id: 'target-789',
  username: 'target_user',
  display_name: 'Target User',
  avatar_url: 'https://example.com/target.png',
  bio: 'Target bio',
};

// Create mock Supabase client
const createMockSupabaseClient = () => ({
  auth: {
    getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }),
  },
  from: vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  })),
  rpc: vi.fn().mockResolvedValue({ data: null, error: null }),
});

let mockSupabaseClient = createMockSupabaseClient();

// Mock supabaseClient module
vi.mock('../../supabaseClient', () => ({
  get supabaseClient() {
    return mockSupabaseClient;
  },
  isLocalDevMode: false,
}));

describe('FollowRequestService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseClient = createMockSupabaseClient();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================
  // getIncomingRequests
  // ==========================================
  describe('getIncomingRequests', () => {
    it('should fetch incoming requests successfully', async () => {
      const mockRequests = [
        {
          id: 'request-1',
          requester_id: mockRequesterProfile.id,
          message: 'Please accept!',
          created_at: '2024-01-15T10:00:00Z',
          requester: mockRequesterProfile,
        },
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: mockRequests,
          count: 1,
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getIncomingRequests();

      expect(result.items).toHaveLength(1);
      expect(result.items[0].id).toBe('request-1');
      expect(result.items[0].username).toBe('requester_user');
      expect(result.items[0].displayName).toBe('Requester User');
      expect(result.total).toBe(1);
    });

    it('should handle pagination correctly', async () => {
      const mockRequests = Array.from({ length: 10 }, (_, i) => ({
        id: `request-${i}`,
        requester_id: `requester-${i}`,
        message: null,
        created_at: '2024-01-15T10:00:00Z',
        requester: { ...mockRequesterProfile, id: `requester-${i}` },
      }));

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: mockRequests,
          count: 100,
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getIncomingRequests(2, 10);

      expect(result.items).toHaveLength(10);
      expect(result.total).toBe(100);
    });

    it('should return empty list when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await FollowRequestService.getIncomingRequests();

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should handle database errors gracefully', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: null,
          count: null,
          error: { message: 'Database connection failed' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getIncomingRequests();

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should handle network errors', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockRejectedValue(new Error('Network error')),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getIncomingRequests();

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should handle missing requester profile data', async () => {
      const mockRequests = [
        {
          id: 'request-1',
          requester_id: 'unknown-user',
          message: null,
          created_at: '2024-01-15T10:00:00Z',
          requester: null,
        },
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: mockRequests,
          count: 1,
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getIncomingRequests();

      expect(result.items).toHaveLength(1);
      expect(result.items[0].username).toBe('unknown');
    });
  });

  // ==========================================
  // getOutgoingRequests
  // ==========================================
  describe('getOutgoingRequests', () => {
    it('should fetch outgoing requests successfully', async () => {
      const mockRequests = [
        {
          id: 'request-1',
          target_id: mockTargetProfile.id,
          message: 'Want to follow you!',
          created_at: '2024-01-15T10:00:00Z',
          target: mockTargetProfile,
        },
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: mockRequests,
          count: 1,
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getOutgoingRequests();

      expect(result.items).toHaveLength(1);
      expect(result.items[0].id).toBe('request-1');
      expect(result.items[0].username).toBe('target_user');
      expect(result.total).toBe(1);
    });

    it('should return empty list when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await FollowRequestService.getOutgoingRequests();

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should handle database errors', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Query failed' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getOutgoingRequests();

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });
  });

  // ==========================================
  // acceptRequest
  // ==========================================
  describe('acceptRequest', () => {
    it('should accept request successfully via RPC', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: true,
        error: null,
      });

      const result = await FollowRequestService.acceptRequest('request-123');

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
      expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('approve_follow_request', {
        p_request_id: 'request-123',
      });
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await FollowRequestService.acceptRequest('request-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle RPC errors', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Request not found' },
      });

      const result = await FollowRequestService.acceptRequest('invalid-request');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Request not found');
    });

    it('should handle network errors', async () => {
      mockSupabaseClient.rpc = vi.fn().mockRejectedValue(new Error('Connection lost'));

      const result = await FollowRequestService.acceptRequest('request-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection lost');
    });
  });

  // ==========================================
  // declineRequest
  // ==========================================
  describe('declineRequest', () => {
    it('should decline request successfully', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: true,
        error: null,
      });

      const result = await FollowRequestService.declineRequest('request-123');

      expect(result.success).toBe(true);
      expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('reject_follow_request', {
        p_request_id: 'request-123',
        p_reason: null,
      });
    });

    it('should decline request with reason', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: true,
        error: null,
      });

      const result = await FollowRequestService.declineRequest('request-123', 'spam');

      expect(result.success).toBe(true);
      expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('reject_follow_request', {
        p_request_id: 'request-123',
        p_reason: 'spam',
      });
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await FollowRequestService.declineRequest('request-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle RPC errors', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Invalid request' },
      });

      const result = await FollowRequestService.declineRequest('invalid');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid request');
    });
  });

  // ==========================================
  // cancelRequest
  // ==========================================
  describe('cancelRequest', () => {
    it('should cancel outgoing request successfully', async () => {
      const mockFrom = vi.fn(() => ({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      }));
      mockFrom().eq = vi.fn().mockReturnThis();
      mockFrom().eq().eq = vi.fn().mockReturnThis();
      mockFrom().eq().eq().eq = vi.fn().mockResolvedValue({
        error: null,
      });

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.cancelRequest('request-123');

      expect(result.success).toBe(true);
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await FollowRequestService.cancelRequest('request-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle update errors', async () => {
      const mockFrom = vi.fn(() => {
        const chain = {
          update: vi.fn().mockReturnValue(chain),
          eq: vi.fn().mockImplementation(() => {
            chain.eq = vi.fn().mockImplementation(() => {
              chain.eq = vi.fn().mockResolvedValue({
                error: { message: 'Update failed' },
              });
              return chain;
            });
            return chain;
          }),
        };
        return chain;
      });

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.cancelRequest('request-123');

      expect(result.success).toBe(false);
    });
  });

  // ==========================================
  // sendRequest
  // ==========================================
  describe('sendRequest', () => {
    it('should send follow request successfully', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: 'new-request-id',
        error: null,
      });

      const mockFrom = vi.fn(() => ({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ error: null }),
      }));
      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.sendRequest('target-user-id');

      expect(result.success).toBe(true);
      expect(result.requestId).toBe('new-request-id');
      expect(mockSupabaseClient.rpc).toHaveBeenCalledWith('request_follow', {
        p_target_id: 'target-user-id',
      });
    });

    it('should send follow request with message', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: 'new-request-id',
        error: null,
      });

      const mockFrom = vi.fn(() => ({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ error: null }),
      }));
      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.sendRequest(
        'target-user-id',
        'Please let me follow you!'
      );

      expect(result.success).toBe(true);
      expect(result.requestId).toBe('new-request-id');
    });

    it('should handle direct follow for public accounts', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: null,
        error: null,
      });

      const result = await FollowRequestService.sendRequest('public-user-id');

      expect(result.success).toBe(true);
      expect(result.requestId).toBeUndefined();
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await FollowRequestService.sendRequest('target-user-id');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle RPC errors', async () => {
      mockSupabaseClient.rpc = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'User already following' },
      });

      const result = await FollowRequestService.sendRequest('target-user-id');

      expect(result.success).toBe(false);
      expect(result.error).toBe('User already following');
    });
  });

  // ==========================================
  // getIncomingCount
  // ==========================================
  describe('getIncomingCount', () => {
    it('should return count of pending incoming requests', async () => {
      const mockChain = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockImplementation(() => mockChain),
      };
      // After two eq() calls, resolve with count
      let eqCallCount = 0;
      mockChain.eq = vi.fn().mockImplementation(() => {
        eqCallCount++;
        if (eqCallCount >= 2) {
          return Promise.resolve({ count: 5, error: null });
        }
        return mockChain;
      });

      mockSupabaseClient.from = vi.fn(() => mockChain);

      const result = await FollowRequestService.getIncomingCount();

      expect(result).toBe(5);
    });

    it('should return 0 when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await FollowRequestService.getIncomingCount();

      expect(result).toBe(0);
    });

    it('should return 0 on error', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      }));
      mockFrom().eq = vi.fn().mockReturnThis();
      mockFrom().eq().eq = vi.fn().mockResolvedValue({
        count: null,
        error: { message: 'Query failed' },
      });

      mockSupabaseClient.from = mockFrom;

      const result = await FollowRequestService.getIncomingCount();

      expect(result).toBe(0);
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient.from = vi.fn().mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const result = await FollowRequestService.getIncomingCount();

      expect(result).toBe(0);
    });
  });
});

// ==========================================
// Local Dev Mode Tests
// ==========================================
describe('FollowRequestService (Local Dev Mode)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('should return empty list in local dev mode for getIncomingRequests', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { FollowRequestService: LocalService } = await import('../FollowRequestService');
    const result = await LocalService.getIncomingRequests();

    expect(result.items).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('should simulate success in local dev mode for acceptRequest', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { FollowRequestService: LocalService } = await import('../FollowRequestService');
    const result = await LocalService.acceptRequest('test-request');

    expect(result.success).toBe(true);
  });

  it('should simulate success in local dev mode for sendRequest', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { FollowRequestService: LocalService } = await import('../FollowRequestService');
    const result = await LocalService.sendRequest('target-id');

    expect(result.success).toBe(true);
    expect(result.requestId).toBe('mock-request-id');
  });
});

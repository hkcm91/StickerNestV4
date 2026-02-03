/**
 * BlockService Tests
 *
 * Tests for user blocking operations: blocking, unblocking, checking status,
 * batch operations, and utility functions for filtering.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { BlockService, type BlockReason, type BlockedUser } from '../BlockService';

// Mock user for authentication
const mockUser = {
  id: 'test-user-123',
  email: 'test@example.com',
};

// Mock blocked user profile
const mockBlockedProfile = {
  username: 'blocked_user',
  display_name: 'Blocked User',
  avatar_url: 'https://example.com/blocked.png',
};

// Mock block record
const mockBlockRecord = {
  blocked_id: 'blocked-user-456',
  reason: 'spam' as BlockReason,
  created_at: '2024-01-15T10:00:00Z',
  profiles: mockBlockedProfile,
};

// Create mock Supabase client
const createMockSupabaseClient = () => ({
  auth: {
    getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }),
  },
  from: vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    upsert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  })),
});

let mockSupabaseClient: ReturnType<typeof createMockSupabaseClient> | null =
  createMockSupabaseClient();

// Mock supabaseClient module
vi.mock('../../supabaseClient', () => ({
  get supabaseClient() {
    return mockSupabaseClient;
  },
  isLocalDevMode: false,
}));

describe('BlockService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseClient = createMockSupabaseClient();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================
  // blockUser
  // ==========================================
  describe('blockUser', () => {
    it('should block a user successfully', async () => {
      const mockFrom = vi.fn((table: string) => {
        if (table === 'follows') {
          return {
            delete: vi.fn().mockReturnThis(),
            or: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        if (table === 'blocks') {
          return {
            upsert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        return {};
      });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.blockUser('target-user-id');

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should block a user with reason', async () => {
      let capturedUpsertData: any = null;

      const mockFrom = vi.fn((table: string) => {
        if (table === 'follows') {
          return {
            delete: vi.fn().mockReturnThis(),
            or: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        if (table === 'blocks') {
          return {
            upsert: vi.fn().mockImplementation((data: any) => {
              capturedUpsertData = data;
              return Promise.resolve({ error: null });
            }),
          };
        }
        return {};
      });

      mockSupabaseClient!.from = mockFrom;

      await BlockService.blockUser('target-user-id', 'harassment');

      expect(capturedUpsertData.reason).toBe('harassment');
    });

    it('should return error when trying to block yourself', async () => {
      const result = await BlockService.blockUser(mockUser.id);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Cannot block yourself');
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient!.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await BlockService.blockUser('target-user-id');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle database errors', async () => {
      const mockFrom = vi.fn((table: string) => {
        if (table === 'follows') {
          return {
            delete: vi.fn().mockReturnThis(),
            or: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        if (table === 'blocks') {
          return {
            upsert: vi.fn().mockResolvedValue({
              error: { message: 'Constraint violation' },
            }),
          };
        }
        return {};
      });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.blockUser('target-user-id');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Constraint violation');
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient!.from = vi.fn().mockImplementation(() => {
        throw new Error('Connection error');
      });

      const result = await BlockService.blockUser('target-user-id');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection error');
    });

    it('should remove existing follow relationships when blocking', async () => {
      let followsDeleteCalled = false;

      const mockFrom = vi.fn((table: string) => {
        if (table === 'follows') {
          return {
            delete: vi.fn().mockReturnThis(),
            or: vi.fn().mockImplementation(() => {
              followsDeleteCalled = true;
              return Promise.resolve({ error: null });
            }),
          };
        }
        if (table === 'blocks') {
          return {
            upsert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        return {};
      });

      mockSupabaseClient!.from = mockFrom;

      await BlockService.blockUser('target-user-id');

      expect(followsDeleteCalled).toBe(true);
    });
  });

  // ==========================================
  // unblockUser
  // ==========================================
  describe('unblockUser', () => {
    it('should unblock a user successfully', async () => {
      const mockFrom = vi.fn(() => ({
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      }));
      mockFrom().eq = vi.fn().mockReturnThis();
      mockFrom().eq().eq = vi.fn().mockResolvedValue({ error: null });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.unblockUser('blocked-user-id');

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient!.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await BlockService.unblockUser('blocked-user-id');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle database errors', async () => {
      const mockFrom = vi.fn(() => {
        const chain = {
          delete: vi.fn().mockReturnValue(chain),
          eq: vi.fn().mockImplementation(() => {
            chain.eq = vi.fn().mockResolvedValue({
              error: { message: 'Delete failed' },
            });
            return chain;
          }),
        };
        return chain;
      });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.unblockUser('blocked-user-id');

      expect(result.success).toBe(false);
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient!.from = vi.fn().mockImplementation(() => {
        throw new Error('Network error');
      });

      const result = await BlockService.unblockUser('blocked-user-id');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
    });
  });

  // ==========================================
  // getBlockedUsers
  // ==========================================
  describe('getBlockedUsers', () => {
    it('should return list of blocked users', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [mockBlockRecord],
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.getBlockedUsers();

      expect(result.users).toHaveLength(1);
      expect(result.users[0].userId).toBe('blocked-user-456');
      expect(result.users[0].username).toBe('blocked_user');
      expect(result.users[0].reason).toBe('spam');
      expect(result.error).toBeUndefined();
    });

    it('should return empty list when not authenticated', async () => {
      mockSupabaseClient!.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await BlockService.getBlockedUsers();

      expect(result.users).toEqual([]);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle database errors', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Query failed' },
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.getBlockedUsers();

      expect(result.users).toEqual([]);
      expect(result.error).toBe('Query failed');
    });

    it('should handle missing profile data', async () => {
      const recordWithNullProfile = {
        blocked_id: 'blocked-user-789',
        reason: null,
        created_at: '2024-01-15T10:00:00Z',
        profiles: null,
      };

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [recordWithNullProfile],
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.getBlockedUsers();

      expect(result.users).toHaveLength(1);
      expect(result.users[0].username).toBe('unknown');
      expect(result.users[0].displayName).toBeNull();
      expect(result.users[0].avatarUrl).toBeNull();
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient!.from = vi.fn().mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const result = await BlockService.getBlockedUsers();

      expect(result.users).toEqual([]);
      expect(result.error).toBe('Unexpected error');
    });
  });

  // ==========================================
  // isBlocked
  // ==========================================
  describe('isBlocked', () => {
    it('should return true for isBlocked when user is blocked', async () => {
      let queryCount = 0;
      const mockFrom = vi.fn(() => {
        queryCount++;
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: queryCount === 1 ? { id: 'block-id' } : null,
            error: queryCount === 1 ? null : { code: 'PGRST116' },
          }),
        };
      });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.isBlocked('target-user-id');

      expect(result.isBlocked).toBe(true);
      expect(result.isBlockedBy).toBe(false);
    });

    it('should return true for isBlockedBy when blocked by user', async () => {
      let queryCount = 0;
      const mockFrom = vi.fn(() => {
        queryCount++;
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({
            data: queryCount === 2 ? { id: 'block-id' } : null,
            error: queryCount === 2 ? null : { code: 'PGRST116' },
          }),
        };
      });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.isBlocked('target-user-id');

      expect(result.isBlocked).toBe(false);
      expect(result.isBlockedBy).toBe(true);
    });

    it('should return both true for mutual blocking', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'block-id' },
          error: null,
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.isBlocked('target-user-id');

      expect(result.isBlocked).toBe(true);
      expect(result.isBlockedBy).toBe(true);
    });

    it('should return false for both when no blocking exists', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST116' },
        }),
      }));

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.isBlocked('target-user-id');

      expect(result.isBlocked).toBe(false);
      expect(result.isBlockedBy).toBe(false);
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient!.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await BlockService.isBlocked('target-user-id');

      expect(result.isBlocked).toBe(false);
      expect(result.isBlockedBy).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient!.from = vi.fn().mockImplementation(() => {
        throw new Error('Query error');
      });

      const result = await BlockService.isBlocked('target-user-id');

      expect(result.isBlocked).toBe(false);
      expect(result.isBlockedBy).toBe(false);
      expect(result.error).toBe('Query error');
    });
  });

  // ==========================================
  // checkBlockStatusBatch
  // ==========================================
  describe('checkBlockStatusBatch', () => {
    it('should return block status for multiple users', async () => {
      let queryCount = 0;
      const mockFrom = vi.fn(() => {
        queryCount++;
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          in: vi.fn().mockResolvedValue({
            data:
              queryCount === 1
                ? [{ blocked_id: 'user-1' }]
                : [{ blocker_id: 'user-2' }],
            error: null,
          }),
        };
      });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.checkBlockStatusBatch(['user-1', 'user-2', 'user-3']);

      expect(result.get('user-1')?.isBlocked).toBe(true);
      expect(result.get('user-1')?.isBlockedBy).toBe(false);
      expect(result.get('user-2')?.isBlocked).toBe(false);
      expect(result.get('user-2')?.isBlockedBy).toBe(true);
      expect(result.get('user-3')?.isBlocked).toBe(false);
      expect(result.get('user-3')?.isBlockedBy).toBe(false);
    });

    it('should return initialized map for empty input', async () => {
      const result = await BlockService.checkBlockStatusBatch([]);

      expect(result.size).toBe(0);
    });

    it('should return initialized map when not authenticated', async () => {
      mockSupabaseClient!.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await BlockService.checkBlockStatusBatch(['user-1', 'user-2']);

      expect(result.get('user-1')?.isBlocked).toBe(false);
      expect(result.get('user-1')?.isBlockedBy).toBe(false);
    });

    it('should handle exceptions gracefully', async () => {
      mockSupabaseClient!.from = vi.fn().mockImplementation(() => {
        throw new Error('Batch query failed');
      });

      const result = await BlockService.checkBlockStatusBatch(['user-1']);

      // Should still return initialized map
      expect(result.get('user-1')?.isBlocked).toBe(false);
      expect(result.get('user-1')?.isBlockedBy).toBe(false);
    });
  });

  // ==========================================
  // filterBlockedUsers
  // ==========================================
  describe('filterBlockedUsers', () => {
    interface TestItem {
      id: string;
      userId: string;
      name: string;
    }

    const testItems: TestItem[] = [
      { id: '1', userId: 'user-1', name: 'Item 1' },
      { id: '2', userId: 'user-2', name: 'Item 2' },
      { id: '3', userId: 'user-3', name: 'Item 3' },
    ];

    it('should filter out blocked users', () => {
      const blockedIds = new Set(['user-2']);

      const result = BlockService.filterBlockedUsers(
        testItems,
        blockedIds,
        (item) => item.userId
      );

      expect(result).toHaveLength(2);
      expect(result.map((i) => i.userId)).not.toContain('user-2');
    });

    it('should return all items when no users are blocked', () => {
      const blockedIds = new Set<string>();

      const result = BlockService.filterBlockedUsers(
        testItems,
        blockedIds,
        (item) => item.userId
      );

      expect(result).toHaveLength(3);
    });

    it('should return empty array when all users are blocked', () => {
      const blockedIds = new Set(['user-1', 'user-2', 'user-3']);

      const result = BlockService.filterBlockedUsers(
        testItems,
        blockedIds,
        (item) => item.userId
      );

      expect(result).toHaveLength(0);
    });

    it('should keep items when getUserId returns undefined', () => {
      const items = [
        { id: '1', name: 'Item 1' },
        { id: '2', userId: 'user-2', name: 'Item 2' },
      ];
      const blockedIds = new Set(['user-2']);

      const result = BlockService.filterBlockedUsers(
        items,
        blockedIds,
        (item: any) => item.userId
      );

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('1');
    });
  });

  // ==========================================
  // shouldBlockInteraction
  // ==========================================
  describe('shouldBlockInteraction', () => {
    it('should return true when user is blocked', () => {
      const blockedIds = new Set(['user-1', 'user-2']);

      const result = BlockService.shouldBlockInteraction('user-1', blockedIds);

      expect(result).toBe(true);
    });

    it('should return true when blocked by user', () => {
      const blockedIds = new Set<string>();
      const blockedByIds = new Set(['user-1']);

      const result = BlockService.shouldBlockInteraction('user-1', blockedIds, blockedByIds);

      expect(result).toBe(true);
    });

    it('should return false when no blocking exists', () => {
      const blockedIds = new Set(['user-2']);
      const blockedByIds = new Set(['user-3']);

      const result = BlockService.shouldBlockInteraction('user-1', blockedIds, blockedByIds);

      expect(result).toBe(false);
    });

    it('should work without blockedByIds parameter', () => {
      const blockedIds = new Set<string>();

      const result = BlockService.shouldBlockInteraction('user-1', blockedIds);

      expect(result).toBe(false);
    });
  });
});

// ==========================================
// Local Dev Mode Tests
// ==========================================
describe('BlockService (Local Dev Mode)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('should simulate block in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { BlockService: LocalService } = await import('../BlockService');
    const result = await LocalService.blockUser('user-id', 'spam');

    expect(result.success).toBe(true);
  });

  it('should simulate unblock in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { BlockService: LocalService } = await import('../BlockService');
    const result = await LocalService.unblockUser('user-id');

    expect(result.success).toBe(true);
  });

  it('should return empty blocked users in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { BlockService: LocalService } = await import('../BlockService');
    const result = await LocalService.getBlockedUsers();

    expect(result.users).toEqual([]);
  });

  it('should return no blocking in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { BlockService: LocalService } = await import('../BlockService');
    const result = await LocalService.isBlocked('user-id');

    expect(result.isBlocked).toBe(false);
    expect(result.isBlockedBy).toBe(false);
  });

  it('should return empty batch results in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { BlockService: LocalService } = await import('../BlockService');
    const result = await LocalService.checkBlockStatusBatch(['user-1', 'user-2']);

    expect(result.get('user-1')?.isBlocked).toBe(false);
    expect(result.get('user-1')?.isBlockedBy).toBe(false);
  });
});

// ==========================================
// BlockReason Types
// ==========================================
describe('BlockService BlockReason Types', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseClient = createMockSupabaseClient();
  });

  it('should accept all valid block reasons', async () => {
    const reasons: BlockReason[] = ['spam', 'harassment', 'inappropriate', 'other'];

    for (const reason of reasons) {
      const mockFrom = vi.fn((table: string) => {
        if (table === 'follows') {
          return {
            delete: vi.fn().mockReturnThis(),
            or: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        if (table === 'blocks') {
          return {
            upsert: vi.fn().mockResolvedValue({ error: null }),
          };
        }
        return {};
      });

      mockSupabaseClient!.from = mockFrom;

      const result = await BlockService.blockUser('target-user', reason);
      expect(result.success).toBe(true);
    }
  });

  it('should handle null reason', async () => {
    let capturedData: any = null;

    const mockFrom = vi.fn((table: string) => {
      if (table === 'follows') {
        return {
          delete: vi.fn().mockReturnThis(),
          or: vi.fn().mockResolvedValue({ error: null }),
        };
      }
      if (table === 'blocks') {
        return {
          upsert: vi.fn().mockImplementation((data: any) => {
            capturedData = data;
            return Promise.resolve({ error: null });
          }),
        };
      }
      return {};
    });

    mockSupabaseClient!.from = mockFrom;

    await BlockService.blockUser('target-user');

    expect(capturedData.reason).toBeNull();
  });
});

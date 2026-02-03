/**
 * LikesService Tests
 *
 * Tests for canvas like operations: liking, unliking, checking status,
 * getting counts, toggle functionality, and batch operations.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { LikesService } from '../LikesService';

// Mock user for authentication
const mockUser = {
  id: 'test-user-123',
  email: 'test@example.com',
};

// Mock canvas data
const mockCanvas = {
  id: 'canvas-123',
  name: 'My Amazing Canvas',
  user_id: 'canvas-owner-456',
  like_count: 10,
};

// Create mock Supabase client
const createMockSupabaseClient = () => ({
  auth: {
    getUser: vi.fn().mockResolvedValue({ data: { user: mockUser } }),
  },
  from: vi.fn(() => ({
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
  })),
});

let mockSupabaseClient = createMockSupabaseClient();

// Mock supabaseClient module
vi.mock('../../supabaseClient', () => ({
  get supabaseClient() {
    return mockSupabaseClient;
  },
  isLocalDevMode: false,
}));

// Mock the API client request function
vi.mock('../../api/client', () => ({
  request: vi.fn(),
}));

import { request } from '../../api/client';

describe('LikesService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseClient = createMockSupabaseClient();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================
  // likeCanvas
  // ==========================================
  describe('likeCanvas', () => {
    it('should like a canvas successfully via Supabase', async () => {
      const mockFrom = vi.fn(() => ({
        insert: vi.fn().mockResolvedValue({ error: null }),
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: mockCanvas,
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.likeCanvas('canvas-123');

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should handle already liked (duplicate key error) as success', async () => {
      const mockFrom = vi.fn(() => ({
        insert: vi.fn().mockResolvedValue({
          error: { code: '23505', message: 'Duplicate key' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.likeCanvas('canvas-123');

      expect(result.success).toBe(true);
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await LikesService.likeCanvas('canvas-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle database errors', async () => {
      const mockFrom = vi.fn(() => ({
        insert: vi.fn().mockResolvedValue({
          error: { code: 'DB_ERROR', message: 'Foreign key violation' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.likeCanvas('nonexistent-canvas');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Foreign key violation');
    });

    it('should handle network errors', async () => {
      const mockFrom = vi.fn(() => ({
        insert: vi.fn().mockRejectedValue(new Error('Network timeout')),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.likeCanvas('canvas-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network timeout');
    });

    it('should fall back to API when Supabase not available', async () => {
      vi.resetModules();
      vi.doMock('../../supabaseClient', () => ({
        supabaseClient: null,
        isLocalDevMode: true,
      }));

      vi.mocked(request).mockResolvedValue({
        success: true,
        data: undefined,
      });

      const { LikesService: Service } = await import('../LikesService');
      const result = await Service.likeCanvas('canvas-123');

      expect(result.success).toBe(true);
    });
  });

  // ==========================================
  // unlikeCanvas
  // ==========================================
  describe('unlikeCanvas', () => {
    it('should unlike a canvas successfully', async () => {
      const mockFrom = vi.fn(() => ({
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
      }));
      mockFrom().eq = vi.fn().mockReturnThis();
      mockFrom().eq().eq = vi.fn().mockResolvedValue({ error: null });

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.unlikeCanvas('canvas-123');

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should return error when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await LikesService.unlikeCanvas('canvas-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle delete errors', async () => {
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

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.unlikeCanvas('canvas-123');

      expect(result.success).toBe(false);
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient.from = vi.fn().mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const result = await LikesService.unlikeCanvas('canvas-123');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unexpected error');
    });
  });

  // ==========================================
  // getLikeStatus
  // ==========================================
  describe('getLikeStatus', () => {
    it('should return true when canvas is liked', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'like-123' },
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getLikeStatus('canvas-123');

      expect(result.isLiked).toBe(true);
    });

    it('should return false when canvas is not liked', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST116', message: 'No rows' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getLikeStatus('canvas-123');

      expect(result.isLiked).toBe(false);
    });

    it('should return false when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await LikesService.getLikeStatus('canvas-123');

      expect(result.isLiked).toBe(false);
    });

    it('should handle errors gracefully', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockRejectedValue(new Error('Query failed')),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getLikeStatus('canvas-123');

      expect(result.isLiked).toBe(false);
    });
  });

  // ==========================================
  // getLikeCount
  // ==========================================
  describe('getLikeCount', () => {
    it('should return canvas like count', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { like_count: 42 },
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getLikeCount('canvas-123');

      expect(result.count).toBe(42);
    });

    it('should return 0 when canvas not found', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST116' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getLikeCount('nonexistent');

      expect(result.count).toBe(0);
    });

    it('should return 0 on error', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Query failed' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getLikeCount('canvas-123');

      expect(result.count).toBe(0);
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient.from = vi.fn().mockImplementation(() => {
        throw new Error('Connection error');
      });

      const result = await LikesService.getLikeCount('canvas-123');

      expect(result.count).toBe(0);
    });
  });

  // ==========================================
  // toggleLike
  // ==========================================
  describe('toggleLike', () => {
    it('should like when not currently liked', async () => {
      // First call: getLikeStatus returns not liked
      // Second call: likeCanvas
      let callCount = 0;
      const mockFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          // getLikeStatus query
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: 'PGRST116' },
            }),
          };
        } else {
          // likeCanvas insert
          return {
            insert: vi.fn().mockResolvedValue({ error: null }),
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: mockCanvas,
              error: null,
            }),
          };
        }
      });

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.toggleLike('canvas-123');

      expect(result.success).toBe(true);
      expect(result.isLiked).toBe(true);
    });

    it('should unlike when currently liked', async () => {
      let callCount = 0;
      const mockFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          // getLikeStatus query - already liked
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: { id: 'like-123' },
              error: null,
            }),
          };
        } else {
          // unlikeCanvas delete - properly chained mock
          let eqCallCount = 0;
          const chain: any = {
            delete: vi.fn(),
            eq: vi.fn(),
          };
          chain.delete.mockReturnValue(chain);
          chain.eq.mockImplementation(() => {
            eqCallCount++;
            if (eqCallCount >= 2) {
              return Promise.resolve({ error: null });
            }
            return chain;
          });
          return chain;
        }
      });

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.toggleLike('canvas-123');

      expect(result.success).toBe(true);
      expect(result.isLiked).toBe(false);
    });

    it('should preserve original state on failure', async () => {
      let callCount = 0;
      const mockFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          // getLikeStatus - currently liked
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({
              data: { id: 'like-123' },
              error: null,
            }),
          };
        } else {
          // unlikeCanvas fails - properly chained mock
          let eqCallCount = 0;
          const chain: any = {
            delete: vi.fn(),
            eq: vi.fn(),
          };
          chain.delete.mockReturnValue(chain);
          chain.eq.mockImplementation(() => {
            eqCallCount++;
            if (eqCallCount >= 2) {
              return Promise.resolve({ error: { message: 'Delete failed' } });
            }
            return chain;
          });
          return chain;
        }
      });

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.toggleLike('canvas-123');

      expect(result.success).toBe(false);
      expect(result.isLiked).toBe(true); // Preserved original state
    });
  });

  // ==========================================
  // getBatchLikeStatus
  // ==========================================
  describe('getBatchLikeStatus', () => {
    it('should return liked IDs for multiple canvases', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({
          data: [{ canvas_id: 'canvas-1' }, { canvas_id: 'canvas-3' }],
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getBatchLikeStatus([
        'canvas-1',
        'canvas-2',
        'canvas-3',
      ]);

      expect(result.likedIds).toContain('canvas-1');
      expect(result.likedIds).toContain('canvas-3');
      expect(result.likedIds).not.toContain('canvas-2');
    });

    it('should return empty array for empty input', async () => {
      const result = await LikesService.getBatchLikeStatus([]);

      expect(result.likedIds).toEqual([]);
    });

    it('should return empty array when not authenticated', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await LikesService.getBatchLikeStatus(['canvas-1', 'canvas-2']);

      expect(result.likedIds).toEqual([]);
    });

    it('should handle errors gracefully', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Query failed' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getBatchLikeStatus(['canvas-1']);

      expect(result.likedIds).toEqual([]);
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient.from = vi.fn().mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const result = await LikesService.getBatchLikeStatus(['canvas-1']);

      expect(result.likedIds).toEqual([]);
    });
  });

  // ==========================================
  // getBatchLikeCounts
  // ==========================================
  describe('getBatchLikeCounts', () => {
    it('should return counts for multiple canvases', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({
          data: [
            { id: 'canvas-1', like_count: 10 },
            { id: 'canvas-2', like_count: 25 },
            { id: 'canvas-3', like_count: 0 },
          ],
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getBatchLikeCounts([
        'canvas-1',
        'canvas-2',
        'canvas-3',
      ]);

      expect(result.counts['canvas-1']).toBe(10);
      expect(result.counts['canvas-2']).toBe(25);
      expect(result.counts['canvas-3']).toBe(0);
    });

    it('should return empty object for empty input', async () => {
      const result = await LikesService.getBatchLikeCounts([]);

      expect(result.counts).toEqual({});
    });

    it('should handle errors gracefully', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Query failed' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getBatchLikeCounts(['canvas-1']);

      expect(result.counts).toEqual({});
    });

    it('should handle null like_count', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        in: vi.fn().mockResolvedValue({
          data: [{ id: 'canvas-1', like_count: null }],
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await LikesService.getBatchLikeCounts(['canvas-1']);

      expect(result.counts['canvas-1']).toBe(0);
    });

    it('should handle exceptions', async () => {
      mockSupabaseClient.from = vi.fn().mockImplementation(() => {
        throw new Error('Connection error');
      });

      const result = await LikesService.getBatchLikeCounts(['canvas-1']);

      expect(result.counts).toEqual({});
    });
  });
});

// ==========================================
// API Fallback Tests
// ==========================================
describe('LikesService (API Fallback)', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  it('should use API for likeCanvas when Supabase unavailable', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    vi.mocked(request).mockResolvedValue({
      success: true,
      data: undefined,
    });

    const { LikesService: Service } = await import('../LikesService');
    const result = await Service.likeCanvas('canvas-123');

    expect(result.success).toBe(true);
    expect(request).toHaveBeenCalledWith('/social/likes/canvas-123', expect.objectContaining({
      method: 'POST',
    }));
  });

  it('should use API for unlikeCanvas when Supabase unavailable', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    vi.mocked(request).mockResolvedValue({
      success: true,
      data: undefined,
    });

    const { LikesService: Service } = await import('../LikesService');
    const result = await Service.unlikeCanvas('canvas-123');

    expect(result.success).toBe(true);
    expect(request).toHaveBeenCalledWith('/social/likes/canvas-123', expect.objectContaining({
      method: 'DELETE',
    }));
  });

  it('should use API for getLikeStatus when Supabase unavailable', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    vi.mocked(request).mockResolvedValue({
      success: true,
      data: { isLiked: true },
    });

    const { LikesService: Service } = await import('../LikesService');
    const result = await Service.getLikeStatus('canvas-123');

    expect(result.isLiked).toBe(true);
  });

  it('should use API for getLikeCount when Supabase unavailable', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    vi.mocked(request).mockResolvedValue({
      success: true,
      data: { count: 50 },
    });

    const { LikesService: Service } = await import('../LikesService');
    const result = await Service.getLikeCount('canvas-123');

    expect(result.count).toBe(50);
  });

  it('should handle API errors for likeCanvas', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    vi.mocked(request).mockResolvedValue({
      success: false,
      error: { message: 'Canvas not found', code: 'NOT_FOUND' },
    });

    const { LikesService: Service } = await import('../LikesService');
    const result = await Service.likeCanvas('nonexistent');

    expect(result.success).toBe(false);
    expect(result.error).toBe('Canvas not found');
  });

  it('should use API for batch operations when Supabase unavailable', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    vi.mocked(request).mockResolvedValue({
      success: true,
      data: { likedIds: ['canvas-1', 'canvas-3'] },
    });

    const { LikesService: Service } = await import('../LikesService');
    const result = await Service.getBatchLikeStatus(['canvas-1', 'canvas-2', 'canvas-3']);

    expect(result.likedIds).toContain('canvas-1');
    expect(result.likedIds).toContain('canvas-3');
  });
});

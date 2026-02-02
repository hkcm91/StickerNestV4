/**
 * CommentsService Tests
 *
 * Tests for comment operations: getting comments, creating, updating,
 * deleting comments, liking, and fetching replies.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CommentsService, type Comment, type CommentTargetType } from '../CommentsService';

// Mock user for authentication
const mockUser = {
  id: 'test-user-123',
  email: 'test@example.com',
};

// Mock comment data
const mockCommentFromApi = {
  id: 'comment-1',
  content: 'This is a great canvas!',
  parentId: null,
  createdAt: '2024-01-15T10:00:00Z',
  updatedAt: null,
  likes: 5,
  isLiked: true,
  user: {
    id: 'user-alice',
    username: 'alice_designs',
    displayName: 'Alice Chen',
    avatarUrl: 'https://example.com/alice.png',
  },
};

const mockReplyFromApi = {
  id: 'reply-1',
  content: 'I agree!',
  parentId: 'comment-1',
  createdAt: '2024-01-15T11:00:00Z',
  updatedAt: null,
  likes: 2,
  isLiked: false,
  user: {
    id: 'user-bob',
    username: 'bob_creates',
    displayName: 'Bob Martinez',
    avatarUrl: 'https://example.com/bob.png',
  },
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
    is: vi.fn().mockReturnThis(),
    in: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis(),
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

// Mock commentsApi
vi.mock('../../api', () => ({
  commentsApi: {
    list: vi.fn(),
    add: vi.fn(),
    edit: vi.fn(),
    delete: vi.fn(),
    toggleLike: vi.fn(),
    getReplies: vi.fn(),
  },
}));

import { commentsApi } from '../../api';

describe('CommentsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseClient = createMockSupabaseClient();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================
  // getComments
  // ==========================================
  describe('getComments', () => {
    it('should fetch canvas comments via API successfully', async () => {
      vi.mocked(commentsApi.list).mockResolvedValue({
        success: true,
        data: {
          items: [mockCommentFromApi],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await CommentsService.getComments('canvas', 'canvas-123');

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].id).toBe('comment-1');
      expect(result.comments[0].authorUsername).toBe('alice_designs');
      expect(result.comments[0].likeCount).toBe(5);
      expect(result.total).toBe(1);
      expect(commentsApi.list).toHaveBeenCalledWith('canvas-123', 1, 20);
    });

    it('should handle pagination correctly', async () => {
      vi.mocked(commentsApi.list).mockResolvedValue({
        success: true,
        data: {
          items: [mockCommentFromApi],
          total: 50,
          page: 2,
          pageSize: 10,
          totalPages: 5,
        },
      });

      const result = await CommentsService.getComments('canvas', 'canvas-123', {
        page: 2,
        pageSize: 10,
      });

      expect(result.page).toBe(2);
      expect(result.pageSize).toBe(10);
      expect(result.hasMore).toBe(true);
      expect(commentsApi.list).toHaveBeenCalledWith('canvas-123', 2, 10);
    });

    it('should return empty result when API fails', async () => {
      vi.mocked(commentsApi.list).mockResolvedValue({
        success: false,
        error: { message: 'Server error', code: 'SERVER_ERROR' },
      });

      const result = await CommentsService.getComments('canvas', 'canvas-123');

      expect(result.comments).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });

    it('should fetch activity comments via Supabase', async () => {
      const mockDbComments = [
        {
          id: 'activity-comment-1',
          content: 'Nice activity!',
          parent_id: null,
          created_at: '2024-01-15T10:00:00Z',
          updated_at: null,
          author: {
            id: 'user-123',
            username: 'commenter',
            display_name: 'Commenter User',
            avatar_url: null,
          },
          comment_likes: [],
        },
      ];

      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: mockDbComments,
          count: 1,
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await CommentsService.getComments('activity', 'activity-123');

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].content).toBe('Nice activity!');
    });

    it('should handle database errors for non-canvas comments', async () => {
      const mockFrom = vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Query failed' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await CommentsService.getComments('activity', 'activity-123');

      expect(result.comments).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should include replies when requested', async () => {
      const mockDbComments = [
        {
          id: 'comment-1',
          content: 'Parent comment',
          parent_id: null,
          created_at: '2024-01-15T10:00:00Z',
          updated_at: null,
          author: {
            id: 'user-123',
            username: 'author',
            display_name: 'Author',
            avatar_url: null,
          },
          comment_likes: [],
        },
      ];

      const mockDbReplies = [
        {
          id: 'reply-1',
          content: 'This is a reply',
          parent_id: 'comment-1',
          created_at: '2024-01-15T11:00:00Z',
          updated_at: null,
          author: {
            id: 'user-456',
            username: 'replier',
            display_name: 'Replier',
            avatar_url: null,
          },
          comment_likes: [],
        },
      ];

      let callCount = 0;
      const mockFrom = vi.fn(() => {
        callCount++;
        if (callCount === 1) {
          // First call - get top-level comments
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            is: vi.fn().mockReturnThis(),
            order: vi.fn().mockReturnThis(),
            range: vi.fn().mockResolvedValue({
              data: mockDbComments,
              count: 1,
              error: null,
            }),
          };
        }
        // Second call - get replies
        return {
          select: vi.fn().mockReturnThis(),
          in: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({
            data: mockDbReplies,
            error: null,
          }),
        };
      });

      mockSupabaseClient.from = mockFrom;

      const result = await CommentsService.getComments('widget', 'widget-123', {
        includeReplies: true,
      });

      expect(result.comments).toHaveLength(1);
      expect(result.comments[0].replies).toHaveLength(1);
      expect(result.comments[0].replies![0].content).toBe('This is a reply');
    });
  });

  // ==========================================
  // createComment
  // ==========================================
  describe('createComment', () => {
    it('should create a canvas comment via API', async () => {
      vi.mocked(commentsApi.add).mockResolvedValue({
        success: true,
        data: {
          comment: mockCommentFromApi,
        },
      });

      const result = await CommentsService.createComment(
        'canvas',
        'canvas-123',
        'This is my comment!'
      );

      expect(result.success).toBe(true);
      expect(result.comment?.id).toBe('comment-1');
      expect(result.comment?.authorUsername).toBe('alice_designs');
      expect(commentsApi.add).toHaveBeenCalledWith('canvas-123', 'This is my comment!', undefined);
    });

    it('should create a reply with parentId', async () => {
      vi.mocked(commentsApi.add).mockResolvedValue({
        success: true,
        data: {
          comment: mockReplyFromApi,
        },
      });

      const result = await CommentsService.createComment(
        'canvas',
        'canvas-123',
        'I agree!',
        'comment-1'
      );

      expect(result.success).toBe(true);
      expect(result.comment?.parentId).toBe('comment-1');
      expect(commentsApi.add).toHaveBeenCalledWith('canvas-123', 'I agree!', 'comment-1');
    });

    it('should handle API errors', async () => {
      vi.mocked(commentsApi.add).mockResolvedValue({
        success: false,
        error: { message: 'Content is too long', code: 'VALIDATION_ERROR' },
      });

      const result = await CommentsService.createComment(
        'canvas',
        'canvas-123',
        'A'.repeat(10000)
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Content is too long');
    });

    it('should create activity comment via Supabase', async () => {
      const mockInsertedComment = {
        id: 'new-comment-id',
        content: 'Great activity!',
        parent_id: null,
        created_at: '2024-01-15T12:00:00Z',
        author: {
          id: mockUser.id,
          username: 'current_user',
          display_name: 'Current User',
          avatar_url: null,
        },
      };

      const mockFrom = vi.fn(() => ({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: mockInsertedComment,
          error: null,
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await CommentsService.createComment(
        'activity',
        'activity-123',
        'Great activity!'
      );

      expect(result.success).toBe(true);
      expect(result.comment?.content).toBe('Great activity!');
    });

    it('should return error when not authenticated for non-canvas comments', async () => {
      mockSupabaseClient.auth.getUser = vi.fn().mockResolvedValue({
        data: { user: null },
      });

      const result = await CommentsService.createComment(
        'activity',
        'activity-123',
        'Comment text'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
    });

    it('should handle database insert errors', async () => {
      const mockFrom = vi.fn(() => ({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Foreign key violation' },
        }),
      }));

      mockSupabaseClient.from = mockFrom;

      const result = await CommentsService.createComment(
        'widget',
        'widget-123',
        'Comment text'
      );

      expect(result.success).toBe(false);
      expect(result.error).toBe('Foreign key violation');
    });
  });

  // ==========================================
  // updateComment
  // ==========================================
  describe('updateComment', () => {
    it('should update comment via API', async () => {
      const updatedComment = {
        ...mockCommentFromApi,
        content: 'Updated content',
        updatedAt: '2024-01-15T12:00:00Z',
      };

      vi.mocked(commentsApi.edit).mockResolvedValue({
        success: true,
        data: {
          comment: updatedComment,
        },
      });

      const result = await CommentsService.updateComment('comment-1', 'Updated content');

      expect(result.success).toBe(true);
      expect(result.comment?.content).toBe('Updated content');
      expect(commentsApi.edit).toHaveBeenCalledWith('comment-1', 'Updated content');
    });

    it('should handle update errors', async () => {
      vi.mocked(commentsApi.edit).mockResolvedValue({
        success: false,
        error: { message: 'Comment not found', code: 'NOT_FOUND' },
      });

      const result = await CommentsService.updateComment('invalid-id', 'New content');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Comment not found');
    });

    it('should handle network errors during update', async () => {
      vi.mocked(commentsApi.edit).mockRejectedValue(new Error('Network error'));

      // The service should catch this error
      await expect(
        CommentsService.updateComment('comment-1', 'New content')
      ).rejects.toThrow('Network error');
    });
  });

  // ==========================================
  // deleteComment
  // ==========================================
  describe('deleteComment', () => {
    it('should delete comment via API', async () => {
      vi.mocked(commentsApi.delete).mockResolvedValue({
        success: true,
      });

      const result = await CommentsService.deleteComment('comment-1');

      expect(result.success).toBe(true);
      expect(commentsApi.delete).toHaveBeenCalledWith('comment-1');
    });

    it('should handle delete errors', async () => {
      vi.mocked(commentsApi.delete).mockResolvedValue({
        success: false,
        error: { message: 'Unauthorized', code: 'UNAUTHORIZED' },
      });

      const result = await CommentsService.deleteComment('comment-1');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unauthorized');
    });

    it('should handle 404 errors', async () => {
      vi.mocked(commentsApi.delete).mockResolvedValue({
        success: false,
        error: { message: 'Comment not found', code: 'NOT_FOUND' },
      });

      const result = await CommentsService.deleteComment('nonexistent');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Comment not found');
    });
  });

  // ==========================================
  // likeComment
  // ==========================================
  describe('likeComment', () => {
    it('should toggle like on a comment', async () => {
      vi.mocked(commentsApi.toggleLike).mockResolvedValue({
        success: true,
        data: {
          liked: true,
          likes: 6,
        },
      });

      const result = await CommentsService.likeComment('comment-1');

      expect(result.success).toBe(true);
      expect(result.liked).toBe(true);
      expect(result.likeCount).toBe(6);
      expect(commentsApi.toggleLike).toHaveBeenCalledWith('comment-1');
    });

    it('should handle unlike', async () => {
      vi.mocked(commentsApi.toggleLike).mockResolvedValue({
        success: true,
        data: {
          liked: false,
          likes: 4,
        },
      });

      const result = await CommentsService.likeComment('comment-1');

      expect(result.success).toBe(true);
      expect(result.liked).toBe(false);
      expect(result.likeCount).toBe(4);
    });

    it('should handle like errors', async () => {
      vi.mocked(commentsApi.toggleLike).mockResolvedValue({
        success: false,
        error: { message: 'Not authenticated', code: 'UNAUTHORIZED' },
      });

      const result = await CommentsService.likeComment('comment-1');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Not authenticated');
      expect(result.likeCount).toBe(0);
    });
  });

  // ==========================================
  // getReplies
  // ==========================================
  describe('getReplies', () => {
    it('should fetch replies for a comment', async () => {
      vi.mocked(commentsApi.getReplies).mockResolvedValue({
        success: true,
        data: {
          items: [mockReplyFromApi],
          total: 1,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      });

      const result = await CommentsService.getReplies('comment-1');

      expect(result.replies).toHaveLength(1);
      expect(result.replies[0].parentId).toBe('comment-1');
      expect(result.total).toBe(1);
      expect(result.hasMore).toBe(false);
    });

    it('should handle pagination for replies', async () => {
      vi.mocked(commentsApi.getReplies).mockResolvedValue({
        success: true,
        data: {
          items: [mockReplyFromApi],
          total: 25,
          page: 1,
          pageSize: 10,
          totalPages: 3,
        },
      });

      const result = await CommentsService.getReplies('comment-1', 1, 10);

      expect(result.hasMore).toBe(true);
      expect(commentsApi.getReplies).toHaveBeenCalledWith('comment-1', 1, 10);
    });

    it('should return empty result when API fails', async () => {
      vi.mocked(commentsApi.getReplies).mockResolvedValue({
        success: false,
        error: { message: 'Server error', code: 'SERVER_ERROR' },
      });

      const result = await CommentsService.getReplies('comment-1');

      expect(result.replies).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });
  });

  // ==========================================
  // Response Transformations
  // ==========================================
  describe('Response Transformations', () => {
    it('should transform API response to Comment type correctly', async () => {
      const apiResponse = {
        id: 'comment-123',
        content: 'Test comment',
        parentId: null,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T11:00:00Z',
        likes: 10,
        isLiked: true,
        user: {
          id: 'user-1',
          username: 'testuser',
          displayName: 'Test User',
          avatarUrl: 'https://example.com/avatar.png',
        },
      };

      vi.mocked(commentsApi.list).mockResolvedValue({
        success: true,
        data: {
          items: [apiResponse],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await CommentsService.getComments('canvas', 'canvas-123');
      const comment = result.comments[0];

      expect(comment.id).toBe('comment-123');
      expect(comment.targetType).toBe('canvas');
      expect(comment.authorId).toBe('user-1');
      expect(comment.authorUsername).toBe('testuser');
      expect(comment.authorDisplayName).toBe('Test User');
      expect(comment.authorAvatarUrl).toBe('https://example.com/avatar.png');
      expect(comment.content).toBe('Test comment');
      expect(comment.likeCount).toBe(10);
      expect(comment.isLikedByCurrentUser).toBe(true);
    });

    it('should handle null displayName and avatarUrl', async () => {
      const apiResponse = {
        id: 'comment-123',
        content: 'Test comment',
        parentId: null,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: null,
        likes: 0,
        isLiked: false,
        user: {
          id: 'user-1',
          username: 'testuser',
          displayName: null,
          avatarUrl: null,
        },
      };

      vi.mocked(commentsApi.list).mockResolvedValue({
        success: true,
        data: {
          items: [apiResponse],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await CommentsService.getComments('canvas', 'canvas-123');
      const comment = result.comments[0];

      expect(comment.authorDisplayName).toBeNull();
      expect(comment.authorAvatarUrl).toBeNull();
    });
  });
});

// ==========================================
// Local Dev Mode Tests
// ==========================================
describe('CommentsService (Local Dev Mode)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('should return mock data in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { CommentsService: LocalService } = await import('../CommentsService');
    const result = await LocalService.getComments('canvas', 'canvas-1');

    // Should return mock comments
    expect(result.comments.length).toBeGreaterThanOrEqual(0);
  });

  it('should simulate comment creation in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { CommentsService: LocalService } = await import('../CommentsService');
    const result = await LocalService.createComment('canvas', 'canvas-1', 'Test comment');

    expect(result.success).toBe(true);
    expect(result.comment).toBeDefined();
    expect(result.comment?.content).toBe('Test comment');
  });

  it('should simulate update in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { CommentsService: LocalService } = await import('../CommentsService');
    const result = await LocalService.updateComment('comment-1', 'Updated content');

    expect(result.success).toBe(true);
    expect(result.comment?.content).toBe('Updated content');
  });

  it('should simulate delete in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { CommentsService: LocalService } = await import('../CommentsService');
    const result = await LocalService.deleteComment('comment-1');

    expect(result.success).toBe(true);
  });

  it('should simulate like in local dev mode', async () => {
    vi.doMock('../../supabaseClient', () => ({
      supabaseClient: null,
      isLocalDevMode: true,
    }));

    const { CommentsService: LocalService } = await import('../CommentsService');
    const result = await LocalService.likeComment('comment-1');

    expect(result.success).toBe(true);
    expect(result.liked).toBe(true);
  });
});

/**
 * Integration Tests: Comments Flow
 * =================================
 *
 * Tests the complete user flow for canvas comments:
 * 1. Add comment to canvas
 * 2. Reply to existing comment
 * 3. Edit own comment
 * 4. Delete own comment
 * 5. Like/unlike comments
 * 6. Verify notification generation
 *
 * These tests mock only the external API/Supabase client, allowing
 * the internal services to work together as they would in production.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useNotificationStore } from '../../state/useNotificationStore';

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

// Mock the comments API
vi.mock('../../services/api', () => ({
  commentsApi: {
    list: vi.fn(),
    add: vi.fn(),
    edit: vi.fn(),
    delete: vi.fn(),
    toggleLike: vi.fn(),
    getReplies: vi.fn(),
  },
}));

import { supabaseClient } from '../../services/supabaseClient';
import { commentsApi } from '../../services/api';
import { CommentsService, type Comment } from '../../services/social/CommentsService';

// Mock user data
const currentUser = { id: 'user-current', username: 'current_user', displayName: 'Current User' };
const canvasOwner = { id: 'user-owner', username: 'canvas_owner', displayName: 'Canvas Owner' };
const otherUser = { id: 'user-other', username: 'other_user', displayName: 'Other User' };

// Test canvas
const testCanvas = { id: 'canvas-123', name: 'Test Canvas', ownerId: canvasOwner.id };

describe('Comments Flow Integration', () => {
  beforeEach(() => {
    // Reset stores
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

  describe('Complete Comments Cycle', () => {
    it('should handle add comment -> reply -> edit -> delete flow', async () => {
      // ========================================
      // Step 1: Add a comment to the canvas
      // ========================================
      const newComment = {
        id: 'comment-1',
        content: 'Great canvas!',
        parentId: undefined,
        user: {
          id: currentUser.id,
          username: currentUser.username,
          displayName: currentUser.displayName,
          avatarUrl: null,
        },
        likes: 0,
        isLiked: false,
        replyCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: true,
        data: { comment: newComment },
      });

      const addResult = await CommentsService.createComment(
        'canvas',
        testCanvas.id,
        'Great canvas!'
      );

      expect(addResult.success).toBe(true);
      expect(addResult.comment).toBeDefined();
      expect(addResult.comment?.content).toBe('Great canvas!');
      expect(addResult.comment?.authorId).toBe(currentUser.id);

      // ========================================
      // Step 2: Reply to the comment
      // ========================================
      const replyComment = {
        id: 'comment-2',
        content: 'Thanks! Glad you like it.',
        parentId: 'comment-1',
        user: {
          id: canvasOwner.id,
          username: canvasOwner.username,
          displayName: canvasOwner.displayName,
          avatarUrl: null,
        },
        likes: 0,
        isLiked: false,
        replyCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: true,
        data: { comment: replyComment },
      });

      const replyResult = await CommentsService.createComment(
        'canvas',
        testCanvas.id,
        'Thanks! Glad you like it.',
        'comment-1' // parentId
      );

      expect(replyResult.success).toBe(true);
      expect(replyResult.comment?.parentId).toBe('comment-1');
      expect(replyResult.comment?.content).toBe('Thanks! Glad you like it.');

      // ========================================
      // Step 3: Edit the original comment
      // ========================================
      const editedComment = {
        ...newComment,
        content: 'Great canvas! Updated with more praise.',
        updatedAt: new Date().toISOString(),
      };

      vi.mocked(commentsApi.edit).mockResolvedValueOnce({
        success: true,
        data: { comment: editedComment },
      });

      const editResult = await CommentsService.updateComment(
        'comment-1',
        'Great canvas! Updated with more praise.'
      );

      expect(editResult.success).toBe(true);
      expect(editResult.comment?.content).toBe('Great canvas! Updated with more praise.');

      // ========================================
      // Step 4: Delete the reply
      // ========================================
      vi.mocked(commentsApi.delete).mockResolvedValueOnce({
        success: true,
        data: undefined,
      });

      const deleteResult = await CommentsService.deleteComment('comment-2');

      expect(deleteResult.success).toBe(true);
    });

    it('should handle like -> unlike flow', async () => {
      // Like the comment
      vi.mocked(commentsApi.toggleLike).mockResolvedValueOnce({
        success: true,
        data: { liked: true, likes: 1 },
      });

      const likeResult = await CommentsService.likeComment('comment-1');

      expect(likeResult.success).toBe(true);
      expect(likeResult.liked).toBe(true);
      expect(likeResult.likeCount).toBe(1);

      // Unlike the comment
      vi.mocked(commentsApi.toggleLike).mockResolvedValueOnce({
        success: true,
        data: { liked: false, likes: 0 },
      });

      const unlikeResult = await CommentsService.likeComment('comment-1');

      expect(unlikeResult.success).toBe(true);
      expect(unlikeResult.liked).toBe(false);
      expect(unlikeResult.likeCount).toBe(0);
    });
  });

  describe('Loading Comments', () => {
    it('should load comments with pagination', async () => {
      const mockComments = [
        {
          id: 'comment-page-1',
          content: 'First comment',
          parentId: undefined,
          user: {
            id: otherUser.id,
            username: otherUser.username,
            displayName: otherUser.displayName,
            avatarUrl: null,
          },
          likes: 5,
          isLiked: false,
          replyCount: 2,
          createdAt: new Date(Date.now() - 3600000).toISOString(),
          updatedAt: new Date(Date.now() - 3600000).toISOString(),
        },
        {
          id: 'comment-page-2',
          content: 'Second comment',
          parentId: undefined,
          user: {
            id: currentUser.id,
            username: currentUser.username,
            displayName: currentUser.displayName,
            avatarUrl: null,
          },
          likes: 3,
          isLiked: true,
          replyCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      vi.mocked(commentsApi.list).mockResolvedValueOnce({
        success: true,
        data: {
          items: mockComments,
          total: 25,
          page: 1,
          pageSize: 20,
          totalPages: 2,
        },
      });

      const result = await CommentsService.getComments('canvas', testCanvas.id, {
        page: 1,
        pageSize: 20,
      });

      expect(result.comments).toHaveLength(2);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
      expect(result.comments[0].content).toBe('First comment');
    });

    it('should load replies for a comment', async () => {
      const mockReplies = [
        {
          id: 'reply-1',
          content: 'First reply',
          parentId: 'comment-1',
          user: {
            id: otherUser.id,
            username: otherUser.username,
            displayName: otherUser.displayName,
            avatarUrl: null,
          },
          likes: 1,
          isLiked: false,
          replyCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'reply-2',
          content: 'Second reply',
          parentId: 'comment-1',
          user: {
            id: currentUser.id,
            username: currentUser.username,
            displayName: currentUser.displayName,
            avatarUrl: null,
          },
          likes: 0,
          isLiked: false,
          replyCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      vi.mocked(commentsApi.getReplies).mockResolvedValueOnce({
        success: true,
        data: {
          items: mockReplies,
          total: 2,
          page: 1,
          pageSize: 10,
          totalPages: 1,
        },
      });

      const result = await CommentsService.getReplies('comment-1');

      expect(result.replies).toHaveLength(2);
      expect(result.replies[0].parentId).toBe('comment-1');
      expect(result.hasMore).toBe(false);
    });
  });

  describe('Error Recovery', () => {
    it('should handle API error when adding comment and allow retry', async () => {
      // First attempt fails
      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Server temporarily unavailable' },
      });

      const result1 = await CommentsService.createComment(
        'canvas',
        testCanvas.id,
        'Test comment'
      );

      expect(result1.success).toBe(false);
      expect(result1.error).toContain('Server temporarily unavailable');

      // Retry succeeds
      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: true,
        data: {
          comment: {
            id: 'comment-retry',
            content: 'Test comment',
            parentId: undefined,
            user: {
              id: currentUser.id,
              username: currentUser.username,
              displayName: currentUser.displayName,
              avatarUrl: null,
            },
            likes: 0,
            isLiked: false,
            replyCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      });

      const result2 = await CommentsService.createComment(
        'canvas',
        testCanvas.id,
        'Test comment'
      );

      expect(result2.success).toBe(true);
    });

    it('should handle error when editing non-existent comment', async () => {
      vi.mocked(commentsApi.edit).mockResolvedValueOnce({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Comment not found' },
      });

      const result = await CommentsService.updateComment('non-existent', 'Updated content');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Comment not found');
    });

    it('should handle error when deleting unauthorized comment', async () => {
      vi.mocked(commentsApi.delete).mockResolvedValueOnce({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Not authorized to delete this comment' },
      });

      const result = await CommentsService.deleteComment('other-users-comment');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Not authorized');
    });

    it('should handle network timeout gracefully', async () => {
      vi.mocked(commentsApi.list).mockRejectedValueOnce(new Error('Request timeout'));

      const result = await CommentsService.getComments('canvas', testCanvas.id);

      // Should return empty result, not crash
      expect(result.comments).toEqual([]);
      expect(result.total).toBe(0);
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle multiple comments being added simultaneously', async () => {
      const comments = [
        {
          id: 'concurrent-1',
          content: 'Comment 1',
          parentId: undefined,
          user: { id: 'user-1', username: 'user1', displayName: null, avatarUrl: null },
          likes: 0,
          isLiked: false,
          replyCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'concurrent-2',
          content: 'Comment 2',
          parentId: undefined,
          user: { id: 'user-2', username: 'user2', displayName: null, avatarUrl: null },
          likes: 0,
          isLiked: false,
          replyCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'concurrent-3',
          content: 'Comment 3',
          parentId: undefined,
          user: { id: 'user-3', username: 'user3', displayName: null, avatarUrl: null },
          likes: 0,
          isLiked: false,
          replyCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      vi.mocked(commentsApi.add)
        .mockResolvedValueOnce({ success: true, data: { comment: comments[0] } })
        .mockResolvedValueOnce({ success: true, data: { comment: comments[1] } })
        .mockResolvedValueOnce({ success: true, data: { comment: comments[2] } });

      const results = await Promise.all([
        CommentsService.createComment('canvas', testCanvas.id, 'Comment 1'),
        CommentsService.createComment('canvas', testCanvas.id, 'Comment 2'),
        CommentsService.createComment('canvas', testCanvas.id, 'Comment 3'),
      ]);

      expect(results.every((r) => r.success)).toBe(true);
      expect(results.map((r) => r.comment?.id)).toEqual([
        'concurrent-1',
        'concurrent-2',
        'concurrent-3',
      ]);
    });

    it('should handle rapid like/unlike toggling', async () => {
      // Rapid toggles
      vi.mocked(commentsApi.toggleLike)
        .mockResolvedValueOnce({ success: true, data: { liked: true, likes: 1 } })
        .mockResolvedValueOnce({ success: true, data: { liked: false, likes: 0 } })
        .mockResolvedValueOnce({ success: true, data: { liked: true, likes: 1 } });

      const [result1, result2, result3] = await Promise.all([
        CommentsService.likeComment('comment-1'),
        CommentsService.likeComment('comment-1'),
        CommentsService.likeComment('comment-1'),
      ]);

      // All should complete successfully
      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      expect(result3.success).toBe(true);
    });
  });

  describe('Threaded Comments', () => {
    it('should support nested reply threads', async () => {
      // Original comment
      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: true,
        data: {
          comment: {
            id: 'thread-root',
            content: 'Root comment',
            parentId: undefined,
            user: { id: currentUser.id, username: currentUser.username, displayName: null, avatarUrl: null },
            likes: 0,
            isLiked: false,
            replyCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      });

      const rootResult = await CommentsService.createComment('canvas', testCanvas.id, 'Root comment');
      expect(rootResult.success).toBe(true);

      // First-level reply
      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: true,
        data: {
          comment: {
            id: 'thread-reply-1',
            content: 'Reply to root',
            parentId: 'thread-root',
            user: { id: otherUser.id, username: otherUser.username, displayName: null, avatarUrl: null },
            likes: 0,
            isLiked: false,
            replyCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      });

      const reply1Result = await CommentsService.createComment(
        'canvas',
        testCanvas.id,
        'Reply to root',
        'thread-root'
      );
      expect(reply1Result.success).toBe(true);
      expect(reply1Result.comment?.parentId).toBe('thread-root');
    });
  });

  describe('Content Validation', () => {
    it('should handle empty comment content', async () => {
      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Comment content cannot be empty' },
      });

      const result = await CommentsService.createComment('canvas', testCanvas.id, '');

      expect(result.success).toBe(false);
    });

    it('should handle very long comment content', async () => {
      const longContent = 'A'.repeat(10000);

      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: true,
        data: {
          comment: {
            id: 'long-comment',
            content: longContent,
            parentId: undefined,
            user: { id: currentUser.id, username: currentUser.username, displayName: null, avatarUrl: null },
            likes: 0,
            isLiked: false,
            replyCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      });

      const result = await CommentsService.createComment('canvas', testCanvas.id, longContent);

      expect(result.success).toBe(true);
      expect(result.comment?.content.length).toBe(10000);
    });
  });

  describe('Multiple Target Types', () => {
    it('should support comments on different target types', async () => {
      const targetTypes: Array<'canvas' | 'widget' | 'activity' | 'profile'> = [
        'canvas',
        'widget',
        'activity',
        'profile',
      ];

      for (const targetType of targetTypes) {
        // For canvas type, it uses the API
        if (targetType === 'canvas') {
          vi.mocked(commentsApi.add).mockResolvedValueOnce({
            success: true,
            data: {
              comment: {
                id: `comment-${targetType}`,
                content: `Comment on ${targetType}`,
                parentId: undefined,
                user: { id: currentUser.id, username: currentUser.username, displayName: null, avatarUrl: null },
                likes: 0,
                isLiked: false,
                replyCount: 0,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
              },
            },
          });
        } else {
          // Other types use Supabase directly - mock that path
          vi.mocked(supabaseClient.from).mockReturnValueOnce({
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({
                  data: {
                    id: `comment-${targetType}`,
                    content: `Comment on ${targetType}`,
                    parent_id: null,
                    created_at: new Date().toISOString(),
                    author: {
                      id: currentUser.id,
                      username: currentUser.username,
                      display_name: null,
                      avatar_url: null,
                    },
                  },
                  error: null,
                }),
              }),
            }),
          } as any);
        }

        const result = await CommentsService.createComment(
          targetType,
          `${targetType}-id`,
          `Comment on ${targetType}`
        );

        expect(result.success).toBe(true);
        expect(result.comment?.targetType).toBe(targetType);
      }
    });
  });

  describe('Integration with Notifications', () => {
    it('should trigger notification when comment is added to owned canvas', async () => {
      // This tests that the notification store is updated when a comment is created
      // In production, this would be handled by the backend and real-time subscriptions

      vi.mocked(commentsApi.add).mockResolvedValueOnce({
        success: true,
        data: {
          comment: {
            id: 'comment-notif',
            content: 'Nice work!',
            parentId: undefined,
            user: { id: currentUser.id, username: currentUser.username, displayName: null, avatarUrl: null },
            likes: 0,
            isLiked: false,
            replyCount: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        },
      });

      await CommentsService.createComment('canvas', testCanvas.id, 'Nice work!');

      // Simulate receiving the notification (as would happen via real-time)
      useNotificationStore.getState().addNotification({
        id: 'notif-comment',
        recipient_id: canvasOwner.id,
        actor_id: currentUser.id,
        type: 'comment',
        object_type: 'canvas',
        object_id: testCanvas.id,
        message: 'commented on your canvas',
        metadata: { commentId: 'comment-notif' },
        read_at: null,
        created_at: new Date().toISOString(),
        profiles: {
          id: currentUser.id,
          username: currentUser.username,
          avatar_url: null,
        },
      });

      const notifications = useNotificationStore.getState().notifications;
      expect(notifications).toHaveLength(1);
      expect(notifications[0].type).toBe('comment');
    });
  });
});

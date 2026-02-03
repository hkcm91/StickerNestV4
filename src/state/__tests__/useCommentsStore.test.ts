/**
 * StickerNest v2 - useCommentsStore Tests
 * Comprehensive unit tests for the Comments Store including:
 * - Initial state
 * - Loading comments (with pagination)
 * - Adding, editing, deleting comments
 * - Liking/unliking comments with optimistic updates
 * - Nested reply handling
 * - Block user filtering
 * - Error handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useCommentsStore } from '../useCommentsStore';
import { useBlockStore } from '../useBlockStore';
import { CommentsService, type Comment, type CommentTargetType } from '../../services/social/CommentsService';

// Mock the CommentsService
vi.mock('../../services/social/CommentsService', () => ({
  CommentsService: {
    getComments: vi.fn(),
    createComment: vi.fn(),
    updateComment: vi.fn(),
    deleteComment: vi.fn(),
    likeComment: vi.fn(),
    getReplies: vi.fn(),
  },
}));

// Mock the block store
vi.mock('../useBlockStore', () => ({
  useBlockStore: {
    getState: vi.fn(() => ({
      blockedIds: new Set<string>(),
      blockedByIds: new Set<string>(),
    })),
  },
}));

describe('useCommentsStore', () => {
  const mockComment: Comment = {
    id: 'comment-1',
    targetType: 'canvas',
    targetId: 'canvas-1',
    authorId: 'user-alice',
    authorUsername: 'alice_designs',
    authorDisplayName: 'Alice Chen',
    authorAvatarUrl: 'https://example.com/alice.jpg',
    content: 'This is an amazing canvas!',
    createdAt: new Date().toISOString(),
    likeCount: 5,
    isLikedByCurrentUser: false,
    replies: [],
  };

  const mockReply: Comment = {
    id: 'reply-1',
    targetType: 'canvas',
    targetId: 'canvas-1',
    authorId: 'user-bob',
    authorUsername: 'bob_builder',
    authorDisplayName: 'Bob Martinez',
    content: 'I agree! Great work!',
    parentId: 'comment-1',
    createdAt: new Date().toISOString(),
    likeCount: 2,
    isLikedByCurrentUser: true,
  };

  // Reset store state before each test
  beforeEach(() => {
    useCommentsStore.setState({
      commentsByTarget: new Map(),
      loadingTargets: new Set(),
      paginationByTarget: new Map(),
      isSubmitting: false,
      error: null,
    });

    // Reset mock block store
    vi.mocked(useBlockStore.getState).mockReturnValue({
      blockedIds: new Set<string>(),
      blockedByIds: new Set<string>(),
    } as any);

    vi.clearAllMocks();
  });

  afterEach(() => {
    useCommentsStore.getState().clearAll();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useCommentsStore.getState();

      expect(state.commentsByTarget).toBeInstanceOf(Map);
      expect(state.commentsByTarget.size).toBe(0);
      expect(state.loadingTargets).toBeInstanceOf(Set);
      expect(state.loadingTargets.size).toBe(0);
      expect(state.paginationByTarget).toBeInstanceOf(Map);
      expect(state.isSubmitting).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  describe('loadComments', () => {
    it('should load comments for a target', async () => {
      vi.mocked(CommentsService.getComments).mockResolvedValue({
        comments: [mockComment],
        total: 1,
        page: 1,
        pageSize: 20,
        hasMore: false,
      });

      const { loadComments } = useCommentsStore.getState();
      await loadComments('canvas', 'canvas-1');

      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments).toHaveLength(1);
      expect(comments![0].id).toBe('comment-1');
      expect(state.loadingTargets.has('canvas:canvas-1')).toBe(false);
    });

    it('should set loading state during request', async () => {
      vi.mocked(CommentsService.getComments).mockImplementation(async () => {
        // Check loading state during call
        expect(useCommentsStore.getState().loadingTargets.has('canvas:canvas-1')).toBe(true);
        return { comments: [], total: 0, page: 1, pageSize: 20, hasMore: false };
      });

      const { loadComments } = useCommentsStore.getState();
      await loadComments('canvas', 'canvas-1');

      expect(useCommentsStore.getState().loadingTargets.has('canvas:canvas-1')).toBe(false);
    });

    it('should prevent duplicate loads for same target', async () => {
      vi.mocked(CommentsService.getComments).mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 50));
        return { comments: [], total: 0, page: 1, pageSize: 20, hasMore: false };
      });

      const { loadComments } = useCommentsStore.getState();

      // Start two concurrent loads
      const promise1 = loadComments('canvas', 'canvas-1');
      const promise2 = loadComments('canvas', 'canvas-1');

      await Promise.all([promise1, promise2]);

      // Should only be called once
      expect(CommentsService.getComments).toHaveBeenCalledTimes(1);
    });

    it('should handle errors gracefully', async () => {
      vi.mocked(CommentsService.getComments).mockRejectedValue(new Error('Network error'));

      const { loadComments } = useCommentsStore.getState();
      await loadComments('canvas', 'canvas-1');

      const state = useCommentsStore.getState();
      expect(state.error).toBe('Network error');
      expect(state.loadingTargets.has('canvas:canvas-1')).toBe(false);
    });

    it('should filter blocked users from comments', async () => {
      const blockedComment: Comment = {
        ...mockComment,
        id: 'comment-blocked',
        authorId: 'blocked-user',
      };

      vi.mocked(useBlockStore.getState).mockReturnValue({
        blockedIds: new Set(['blocked-user']),
        blockedByIds: new Set<string>(),
      } as any);

      vi.mocked(CommentsService.getComments).mockResolvedValue({
        comments: [mockComment, blockedComment],
        total: 2,
        page: 1,
        pageSize: 20,
        hasMore: false,
      });

      const { loadComments } = useCommentsStore.getState();
      await loadComments('canvas', 'canvas-1');

      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments).toHaveLength(1);
      expect(comments![0].authorId).toBe('user-alice');
    });

    it('should update pagination state', async () => {
      vi.mocked(CommentsService.getComments).mockResolvedValue({
        comments: [mockComment],
        total: 50,
        page: 1,
        pageSize: 20,
        hasMore: true,
      });

      const { loadComments } = useCommentsStore.getState();
      await loadComments('canvas', 'canvas-1');

      const state = useCommentsStore.getState();
      const pagination = state.paginationByTarget.get('canvas:canvas-1');
      expect(pagination?.page).toBe(1);
      expect(pagination?.total).toBe(50);
      expect(pagination?.hasMore).toBe(true);
    });
  });

  describe('loadMoreComments', () => {
    beforeEach(async () => {
      vi.mocked(CommentsService.getComments).mockResolvedValue({
        comments: [mockComment],
        total: 50,
        page: 1,
        pageSize: 20,
        hasMore: true,
      });

      const { loadComments } = useCommentsStore.getState();
      await loadComments('canvas', 'canvas-1');
      vi.clearAllMocks();
    });

    it('should load more comments and append to existing', async () => {
      const secondComment: Comment = { ...mockComment, id: 'comment-2' };
      vi.mocked(CommentsService.getComments).mockResolvedValue({
        comments: [secondComment],
        total: 50,
        page: 2,
        pageSize: 20,
        hasMore: true,
      });

      const { loadMoreComments } = useCommentsStore.getState();
      await loadMoreComments('canvas', 'canvas-1');

      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments).toHaveLength(2);
      expect(comments![0].id).toBe('comment-1');
      expect(comments![1].id).toBe('comment-2');
    });

    it('should not load if no more pages available', async () => {
      // Set hasMore to false
      useCommentsStore.setState({
        paginationByTarget: new Map([
          ['canvas:canvas-1', { page: 1, pageSize: 20, total: 1, hasMore: false }],
        ]),
      });

      const { loadMoreComments } = useCommentsStore.getState();
      await loadMoreComments('canvas', 'canvas-1');

      expect(CommentsService.getComments).not.toHaveBeenCalled();
    });
  });

  describe('addComment', () => {
    it('should add a new comment', async () => {
      const newComment: Comment = {
        ...mockComment,
        id: 'new-comment',
        content: 'New comment!',
      };

      vi.mocked(CommentsService.createComment).mockResolvedValue({
        success: true,
        comment: newComment,
      });

      const { addComment } = useCommentsStore.getState();
      const result = await addComment('canvas', 'canvas-1', { content: 'New comment!' });

      expect(result).toEqual(newComment);
      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments).toHaveLength(1);
      expect(comments![0].content).toBe('New comment!');
    });

    it('should add reply to parent comment', async () => {
      // Set up parent comment
      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [{ ...mockComment, replies: [] }]]]),
      });

      vi.mocked(CommentsService.createComment).mockResolvedValue({
        success: true,
        comment: mockReply,
      });

      const { addComment } = useCommentsStore.getState();
      const result = await addComment('canvas', 'canvas-1', {
        content: 'I agree! Great work!',
        parentId: 'comment-1',
      });

      expect(result).toEqual(mockReply);
      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments![0].replies).toHaveLength(1);
      expect(comments![0].replies![0].id).toBe('reply-1');
    });

    it('should set submitting state during operation', async () => {
      vi.mocked(CommentsService.createComment).mockImplementation(async () => {
        expect(useCommentsStore.getState().isSubmitting).toBe(true);
        return { success: true, comment: mockComment };
      });

      const { addComment } = useCommentsStore.getState();
      await addComment('canvas', 'canvas-1', { content: 'Test' });

      expect(useCommentsStore.getState().isSubmitting).toBe(false);
    });

    it('should handle errors', async () => {
      vi.mocked(CommentsService.createComment).mockResolvedValue({
        success: false,
        error: 'Failed to create comment',
      });

      const { addComment } = useCommentsStore.getState();
      const result = await addComment('canvas', 'canvas-1', { content: 'Test' });

      expect(result).toBeNull();
      expect(useCommentsStore.getState().error).toBe('Failed to create comment');
    });

    it('should prevent replying to blocked user', async () => {
      const blockedComment: Comment = {
        ...mockComment,
        id: 'blocked-comment',
        authorId: 'blocked-user',
      };

      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [blockedComment]]]),
      });

      vi.mocked(useBlockStore.getState).mockReturnValue({
        blockedIds: new Set(['blocked-user']),
        blockedByIds: new Set<string>(),
      } as any);

      const { addComment } = useCommentsStore.getState();
      const result = await addComment('canvas', 'canvas-1', {
        content: 'Reply',
        parentId: 'blocked-comment',
      });

      expect(result).toBeNull();
      expect(useCommentsStore.getState().error).toBe('Cannot reply to this user');
    });
  });

  describe('editComment', () => {
    beforeEach(() => {
      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [mockComment]]]),
      });
    });

    it('should edit a comment', async () => {
      vi.mocked(CommentsService.updateComment).mockResolvedValue({
        success: true,
        comment: { ...mockComment, content: 'Updated content' },
      });

      const { editComment } = useCommentsStore.getState();
      const result = await editComment('canvas', 'canvas-1', 'comment-1', 'Updated content');

      expect(result).toBe(true);
      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments![0].content).toBe('Updated content');
      expect(comments![0].updatedAt).toBeDefined();
    });

    it('should handle edit failure', async () => {
      vi.mocked(CommentsService.updateComment).mockResolvedValue({
        success: false,
        error: 'Not authorized',
      });

      const { editComment } = useCommentsStore.getState();
      const result = await editComment('canvas', 'canvas-1', 'comment-1', 'Updated content');

      expect(result).toBe(false);
      expect(useCommentsStore.getState().error).toBe('Not authorized');
    });
  });

  describe('deleteComment', () => {
    beforeEach(() => {
      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [mockComment]]]),
        paginationByTarget: new Map([
          ['canvas:canvas-1', { page: 1, pageSize: 20, total: 1, hasMore: false }],
        ]),
      });
    });

    it('should delete a comment', async () => {
      vi.mocked(CommentsService.deleteComment).mockResolvedValue({ success: true });

      const { deleteComment } = useCommentsStore.getState();
      const result = await deleteComment('canvas', 'canvas-1', 'comment-1');

      expect(result).toBe(true);
      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments).toHaveLength(0);
    });

    it('should decrement total count on delete', async () => {
      vi.mocked(CommentsService.deleteComment).mockResolvedValue({ success: true });

      const { deleteComment } = useCommentsStore.getState();
      await deleteComment('canvas', 'canvas-1', 'comment-1');

      const state = useCommentsStore.getState();
      const pagination = state.paginationByTarget.get('canvas:canvas-1');
      expect(pagination?.total).toBe(0);
    });

    it('should handle delete failure', async () => {
      vi.mocked(CommentsService.deleteComment).mockResolvedValue({
        success: false,
        error: 'Not authorized',
      });

      const { deleteComment } = useCommentsStore.getState();
      const result = await deleteComment('canvas', 'canvas-1', 'comment-1');

      expect(result).toBe(false);
      // Comment should still exist
      const comments = useCommentsStore.getState().commentsByTarget.get('canvas:canvas-1');
      expect(comments).toHaveLength(1);
    });
  });

  describe('toggleLike', () => {
    beforeEach(() => {
      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [mockComment]]]),
      });
    });

    it('should toggle like with optimistic update', async () => {
      vi.mocked(CommentsService.likeComment).mockResolvedValue({
        success: true,
        liked: true,
        likeCount: 6,
      });

      const { toggleLike } = useCommentsStore.getState();
      await toggleLike('canvas', 'canvas-1', 'comment-1');

      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments![0].isLikedByCurrentUser).toBe(true);
      expect(comments![0].likeCount).toBe(6);
    });

    it('should apply optimistic update immediately', async () => {
      let resolvePromise: () => void;
      vi.mocked(CommentsService.likeComment).mockImplementation(() => {
        return new Promise((resolve) => {
          resolvePromise = () => resolve({ success: true, liked: true, likeCount: 6 });
        });
      });

      const { toggleLike } = useCommentsStore.getState();
      const promise = toggleLike('canvas', 'canvas-1', 'comment-1');

      // Check optimistic state before API resolves
      const optimisticState = useCommentsStore.getState();
      const comments = optimisticState.commentsByTarget.get('canvas:canvas-1');
      expect(comments![0].isLikedByCurrentUser).toBe(true);
      expect(comments![0].likeCount).toBe(6);

      resolvePromise!();
      await promise;
    });

    it('should rollback on API failure', async () => {
      vi.mocked(CommentsService.likeComment).mockRejectedValue(new Error('Network error'));

      const { toggleLike } = useCommentsStore.getState();
      await toggleLike('canvas', 'canvas-1', 'comment-1');

      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      // Should revert to original state
      expect(comments![0].isLikedByCurrentUser).toBe(false);
      expect(comments![0].likeCount).toBe(5);
    });

    it('should do nothing if comment not found', async () => {
      const { toggleLike } = useCommentsStore.getState();
      await toggleLike('canvas', 'canvas-1', 'nonexistent');

      expect(CommentsService.likeComment).not.toHaveBeenCalled();
    });
  });

  describe('loadReplies', () => {
    beforeEach(() => {
      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [{ ...mockComment, replies: [] }]]]),
      });
    });

    it('should load and attach replies to parent comment', async () => {
      vi.mocked(CommentsService.getReplies).mockResolvedValue({
        replies: [mockReply],
        total: 1,
        hasMore: false,
      });

      const { loadReplies } = useCommentsStore.getState();
      await loadReplies('canvas', 'canvas-1', 'comment-1');

      const state = useCommentsStore.getState();
      const comments = state.commentsByTarget.get('canvas:canvas-1');
      expect(comments![0].replies).toHaveLength(1);
      expect(comments![0].replies![0].id).toBe('reply-1');
    });
  });

  describe('getComments', () => {
    it('should return comments for a target', () => {
      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [mockComment]]]),
      });

      const { getComments } = useCommentsStore.getState();
      const comments = getComments('canvas', 'canvas-1');

      expect(comments).toHaveLength(1);
      expect(comments[0].id).toBe('comment-1');
    });

    it('should return empty array for unknown target', () => {
      const { getComments } = useCommentsStore.getState();
      const comments = getComments('canvas', 'unknown');

      expect(comments).toEqual([]);
    });
  });

  describe('getCommentCount', () => {
    it('should count all comments including replies', () => {
      useCommentsStore.setState({
        commentsByTarget: new Map([
          ['canvas:canvas-1', [{ ...mockComment, replies: [mockReply] }]],
        ]),
      });

      const { getCommentCount } = useCommentsStore.getState();
      const count = getCommentCount('canvas', 'canvas-1');

      expect(count).toBe(2); // 1 parent + 1 reply
    });
  });

  describe('isLoading', () => {
    it('should return loading state for target', () => {
      useCommentsStore.setState({
        loadingTargets: new Set(['canvas:canvas-1']),
      });

      const { isLoading } = useCommentsStore.getState();
      expect(isLoading('canvas', 'canvas-1')).toBe(true);
      expect(isLoading('canvas', 'other')).toBe(false);
    });
  });

  describe('hasMore', () => {
    it('should return hasMore from pagination', () => {
      useCommentsStore.setState({
        paginationByTarget: new Map([
          ['canvas:canvas-1', { page: 1, pageSize: 20, total: 50, hasMore: true }],
        ]),
      });

      const { hasMore } = useCommentsStore.getState();
      expect(hasMore('canvas', 'canvas-1')).toBe(true);
    });

    it('should return false for unknown target', () => {
      const { hasMore } = useCommentsStore.getState();
      expect(hasMore('canvas', 'unknown')).toBe(false);
    });
  });

  describe('clearComments', () => {
    it('should clear comments for a specific target', () => {
      useCommentsStore.setState({
        commentsByTarget: new Map([
          ['canvas:canvas-1', [mockComment]],
          ['canvas:canvas-2', [mockComment]],
        ]),
        paginationByTarget: new Map([
          ['canvas:canvas-1', { page: 1, pageSize: 20, total: 1, hasMore: false }],
          ['canvas:canvas-2', { page: 1, pageSize: 20, total: 1, hasMore: false }],
        ]),
      });

      const { clearComments } = useCommentsStore.getState();
      clearComments('canvas', 'canvas-1');

      const state = useCommentsStore.getState();
      expect(state.commentsByTarget.has('canvas:canvas-1')).toBe(false);
      expect(state.commentsByTarget.has('canvas:canvas-2')).toBe(true);
    });
  });

  describe('clearAll', () => {
    it('should reset to initial state', () => {
      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [mockComment]]]),
        loadingTargets: new Set(['canvas:canvas-1']),
        isSubmitting: true,
        error: 'Some error',
      });

      const { clearAll } = useCommentsStore.getState();
      clearAll();

      const state = useCommentsStore.getState();
      expect(state.commentsByTarget.size).toBe(0);
      expect(state.loadingTargets.size).toBe(0);
      expect(state.isSubmitting).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  describe('filterBlockedFromAllComments', () => {
    it('should filter blocked users from all cached comments', () => {
      const blockedComment: Comment = {
        ...mockComment,
        id: 'blocked-comment',
        authorId: 'blocked-user',
      };

      useCommentsStore.setState({
        commentsByTarget: new Map([
          ['canvas:canvas-1', [mockComment, blockedComment]],
          ['canvas:canvas-2', [blockedComment]],
        ]),
      });

      vi.mocked(useBlockStore.getState).mockReturnValue({
        blockedIds: new Set(['blocked-user']),
        blockedByIds: new Set<string>(),
      } as any);

      const { filterBlockedFromAllComments } = useCommentsStore.getState();
      filterBlockedFromAllComments();

      const state = useCommentsStore.getState();
      expect(state.commentsByTarget.get('canvas:canvas-1')).toHaveLength(1);
      expect(state.commentsByTarget.get('canvas:canvas-2')).toHaveLength(0);
    });
  });

  describe('isCommentAuthorBlocked', () => {
    it('should return true if author is blocked', () => {
      const blockedComment: Comment = {
        ...mockComment,
        authorId: 'blocked-user',
      };

      useCommentsStore.setState({
        commentsByTarget: new Map([['canvas:canvas-1', [blockedComment]]]),
      });

      vi.mocked(useBlockStore.getState).mockReturnValue({
        blockedIds: new Set(['blocked-user']),
        blockedByIds: new Set<string>(),
      } as any);

      const { isCommentAuthorBlocked } = useCommentsStore.getState();
      expect(isCommentAuthorBlocked('comment-1', 'canvas', 'canvas-1')).toBe(true);
    });

    it('should return false if comment not found', () => {
      const { isCommentAuthorBlocked } = useCommentsStore.getState();
      expect(isCommentAuthorBlocked('nonexistent', 'canvas', 'canvas-1')).toBe(false);
    });
  });
});

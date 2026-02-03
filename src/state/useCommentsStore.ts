/**
 * StickerNest v2 - Comments Store (Zustand)
 * ==========================================
 *
 * Manages comments for canvases, activities, widgets, and profiles.
 * Uses CommentsService for API/Supabase communication.
 *
 * ## Architecture Notes
 *
 * Comments are indexed by target key (targetType:targetId) for efficient lookups.
 * The store supports:
 * - Threaded/nested comments (parent-child relationships)
 * - Optimistic updates for like toggling
 * - Pagination and loading states per target
 *
 * ## Usage
 *
 * ```tsx
 * // In components
 * const { loadComments, addComment, comments } = useCommentsStore();
 *
 * // Load comments for a canvas
 * await loadComments('canvas', 'canvas-123');
 *
 * // Get comments for a target
 * const canvasComments = useComments('canvas', 'canvas-123');
 *
 * // Add a new comment
 * const newComment = await addComment('canvas', 'canvas-123', {
 *   content: 'Great work!',
 * });
 * ```
 *
 * @see CommentsService - Backend API for comments
 * @see CommentsPanel - UI component for displaying comments
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import {
  CommentsService,
  Comment,
  CommentTargetType,
  GetCommentsOptions,
} from '../services/social/CommentsService';
import { useBlockStore } from './useBlockStore';

// ============================================
// Block Filtering Helper
// ============================================

/**
 * Filter comments to remove those from blocked users
 * Also filters nested replies
 *
 * @param comments - Array of comments to filter
 * @param blockedIds - Set of blocked user IDs
 * @param blockedByIds - Set of user IDs who blocked the current user
 */
function filterBlockedComments(
  comments: Comment[],
  blockedIds: Set<string>,
  blockedByIds: Set<string>
): Comment[] {
  if (blockedIds.size === 0 && blockedByIds.size === 0) {
    return comments;
  }

  return comments
    .filter((comment) => {
      // Filter out comments from blocked users
      return !blockedIds.has(comment.authorId) && !blockedByIds.has(comment.authorId);
    })
    .map((comment) => {
      // Also filter replies
      if (comment.replies && comment.replies.length > 0) {
        return {
          ...comment,
          replies: filterBlockedComments(comment.replies, blockedIds, blockedByIds),
        };
      }
      return comment;
    });
}

/**
 * Get blocked IDs from block store
 */
function getBlockedIds(): { blockedIds: Set<string>; blockedByIds: Set<string> } {
  const blockState = useBlockStore.getState();
  return {
    blockedIds: blockState.blockedIds,
    blockedByIds: blockState.blockedByIds,
  };
}

// ============================================
// Types
// ============================================

export type { Comment, CommentTargetType } from '../services/social/CommentsService';

export interface CommentInput {
  content: string;
  parentId?: string | null;
}

// ============================================
// Store Types
// ============================================

interface CommentsState {
  /** Comments indexed by target key (targetType:targetId) */
  commentsByTarget: Map<string, Comment[]>;
  /** Currently loading targets */
  loadingTargets: Set<string>;
  /** Pagination state by target */
  paginationByTarget: Map<
    string,
    { page: number; pageSize: number; total: number; hasMore: boolean }
  >;
  /** Submitting state */
  isSubmitting: boolean;
  /** Error message */
  error: string | null;
}

interface CommentsActions {
  /** Load comments for a target */
  loadComments: (
    targetType: CommentTargetType,
    targetId: string,
    options?: GetCommentsOptions
  ) => Promise<void>;
  /** Load more comments (pagination) */
  loadMoreComments: (targetType: CommentTargetType, targetId: string) => Promise<void>;
  /** Add a comment */
  addComment: (
    targetType: CommentTargetType,
    targetId: string,
    input: CommentInput
  ) => Promise<Comment | null>;
  /** Edit a comment */
  editComment: (
    targetType: CommentTargetType,
    targetId: string,
    commentId: string,
    content: string
  ) => Promise<boolean>;
  /** Delete a comment */
  deleteComment: (
    targetType: CommentTargetType,
    targetId: string,
    commentId: string
  ) => Promise<boolean>;
  /** Like/unlike a comment */
  toggleLike: (
    targetType: CommentTargetType,
    targetId: string,
    commentId: string
  ) => Promise<void>;
  /** Load replies for a comment */
  loadReplies: (
    targetType: CommentTargetType,
    targetId: string,
    commentId: string
  ) => Promise<void>;
  /** Get comments for a target */
  getComments: (targetType: CommentTargetType, targetId: string) => Comment[];
  /** Get comment count for a target */
  getCommentCount: (targetType: CommentTargetType, targetId: string) => number;
  /** Check if target is loading */
  isLoading: (targetType: CommentTargetType, targetId: string) => boolean;
  /** Check if there are more comments to load */
  hasMore: (targetType: CommentTargetType, targetId: string) => boolean;
  /** Clear comments for a target */
  clearComments: (targetType: CommentTargetType, targetId: string) => void;
  /** Clear all */
  clearAll: () => void;
  /** Set error */
  setError: (error: string | null) => void;
  /** Filter blocked users from all cached comments (call when block list changes) */
  filterBlockedFromAllComments: () => void;
  /** Check if a comment author is blocked */
  isCommentAuthorBlocked: (commentId: string, targetType: CommentTargetType, targetId: string) => boolean;
}

// ============================================
// Helpers
// ============================================

const getTargetKey = (targetType: CommentTargetType, targetId: string): string =>
  `${targetType}:${targetId}`;

/**
 * Recursively update a comment in a list (including nested replies)
 */
const updateCommentInList = (
  list: Comment[],
  commentId: string,
  updater: (comment: Comment) => Comment
): Comment[] =>
  list.map((c) => {
    if (c.id === commentId) {
      return updater(c);
    }
    if (c.replies) {
      return { ...c, replies: updateCommentInList(c.replies, commentId, updater) };
    }
    return c;
  });

/**
 * Recursively remove a comment from a list (including nested replies)
 */
const removeCommentFromList = (list: Comment[], commentId: string): Comment[] =>
  list
    .filter((c) => c.id !== commentId)
    .map((c) => (c.replies ? { ...c, replies: removeCommentFromList(c.replies, commentId) } : c));

/**
 * Find a comment in a nested list
 */
const findCommentInList = (list: Comment[], commentId: string): Comment | undefined => {
  for (const c of list) {
    if (c.id === commentId) return c;
    if (c.replies) {
      const found = findCommentInList(c.replies, commentId);
      if (found) return found;
    }
  }
  return undefined;
};

/**
 * Count all comments including nested replies
 */
const countCommentsWithReplies = (list: Comment[]): number => {
  let count = list.length;
  for (const c of list) {
    if (c.replies) {
      count += countCommentsWithReplies(c.replies);
    }
  }
  return count;
};

// ============================================
// Initial State
// ============================================

const initialState: CommentsState = {
  commentsByTarget: new Map(),
  loadingTargets: new Set(),
  paginationByTarget: new Map(),
  isSubmitting: false,
  error: null,
};

// ============================================
// Store
// ============================================

export const useCommentsStore = create<CommentsState & CommentsActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==================
      // Load Comments
      // ==================

      loadComments: async (targetType, targetId, options = {}) => {
        const key = getTargetKey(targetType, targetId);
        const { loadingTargets } = get();

        // Prevent duplicate loads
        if (loadingTargets.has(key)) return;

        const newLoading = new Set(loadingTargets);
        newLoading.add(key);
        set({ loadingTargets: newLoading, error: null }, false, 'loadComments:start');

        try {
          const result = await CommentsService.getComments(targetType, targetId, {
            page: options.page || 1,
            pageSize: options.pageSize || 20,
            includeReplies: options.includeReplies ?? true,
          });

          // Filter out comments from blocked users
          const { blockedIds, blockedByIds } = getBlockedIds();
          const filteredComments = filterBlockedComments(result.comments, blockedIds, blockedByIds);

          const { commentsByTarget, loadingTargets: currentLoading, paginationByTarget } = get();
          const newComments = new Map(commentsByTarget);
          const newPagination = new Map(paginationByTarget);

          newComments.set(key, filteredComments);
          newPagination.set(key, {
            page: result.page,
            pageSize: result.pageSize,
            total: result.total, // Keep original total for pagination
            hasMore: result.hasMore,
          });

          const finishedLoading = new Set(currentLoading);
          finishedLoading.delete(key);

          set(
            {
              commentsByTarget: newComments,
              paginationByTarget: newPagination,
              loadingTargets: finishedLoading,
            },
            false,
            'loadComments:success'
          );
        } catch (error) {
          console.error('Failed to load comments:', error);
          const { loadingTargets: currentLoading } = get();
          const finishedLoading = new Set(currentLoading);
          finishedLoading.delete(key);

          set(
            {
              loadingTargets: finishedLoading,
              error: error instanceof Error ? error.message : 'Failed to load comments',
            },
            false,
            'loadComments:error'
          );
        }
      },

      // ==================
      // Load More Comments
      // ==================

      loadMoreComments: async (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        const { paginationByTarget, loadingTargets } = get();
        const pagination = paginationByTarget.get(key);

        // Don't load if already loading or no more data
        if (!pagination || loadingTargets.has(key) || !pagination.hasMore) {
          return;
        }

        const newLoading = new Set(loadingTargets);
        newLoading.add(key);
        set({ loadingTargets: newLoading }, false, 'loadMoreComments:start');

        try {
          const result = await CommentsService.getComments(targetType, targetId, {
            page: pagination.page + 1,
            pageSize: pagination.pageSize,
            includeReplies: true,
          });

          // Filter out comments from blocked users
          const { blockedIds, blockedByIds } = getBlockedIds();
          const filteredNewComments = filterBlockedComments(result.comments, blockedIds, blockedByIds);

          const {
            commentsByTarget,
            loadingTargets: currentLoading,
            paginationByTarget: currentPagination,
          } = get();
          const newComments = new Map(commentsByTarget);
          const newPagination = new Map(currentPagination);

          // Append new filtered comments
          const existingComments = newComments.get(key) || [];
          newComments.set(key, [...existingComments, ...filteredNewComments]);
          newPagination.set(key, {
            page: result.page,
            pageSize: result.pageSize,
            total: result.total, // Keep original total for pagination
            hasMore: result.hasMore,
          });

          const finishedLoading = new Set(currentLoading);
          finishedLoading.delete(key);

          set(
            {
              commentsByTarget: newComments,
              paginationByTarget: newPagination,
              loadingTargets: finishedLoading,
            },
            false,
            'loadMoreComments:success'
          );
        } catch (error) {
          console.error('Failed to load more comments:', error);
          const { loadingTargets: currentLoading } = get();
          const finishedLoading = new Set(currentLoading);
          finishedLoading.delete(key);

          set(
            {
              loadingTargets: finishedLoading,
              error: error instanceof Error ? error.message : 'Failed to load more comments',
            },
            false,
            'loadMoreComments:error'
          );
        }
      },

      // ==================
      // Add Comment
      // ==================

      addComment: async (targetType, targetId, input) => {
        set({ isSubmitting: true, error: null }, false, 'addComment:start');

        try {
          // If replying to a comment, check if the parent comment author is blocked
          if (input.parentId) {
            const key = getTargetKey(targetType, targetId);
            const { commentsByTarget } = get();
            const comments = commentsByTarget.get(key) || [];
            const parentComment = findCommentInList(comments, input.parentId);

            if (parentComment) {
              const { blockedIds, blockedByIds } = getBlockedIds();
              if (blockedIds.has(parentComment.authorId) || blockedByIds.has(parentComment.authorId)) {
                throw new Error('Cannot reply to this user');
              }
            }
          }

          const result = await CommentsService.createComment(
            targetType,
            targetId,
            input.content,
            input.parentId || undefined
          );

          if (!result.success || !result.comment) {
            throw new Error(result.error || 'Failed to create comment');
          }

          // Update store
          const key = getTargetKey(targetType, targetId);
          const { commentsByTarget, paginationByTarget } = get();
          const newComments = new Map(commentsByTarget);
          const newPagination = new Map(paginationByTarget);
          const existingComments = newComments.get(key) || [];

          if (input.parentId) {
            // Add as reply
            const updatedComments = updateCommentInList(existingComments, input.parentId, (c) => ({
              ...c,
              replies: [...(c.replies || []), result.comment!],
            }));
            newComments.set(key, updatedComments);
          } else {
            // Add as top-level comment
            newComments.set(key, [result.comment, ...existingComments]);

            // Update pagination total
            const pagination = newPagination.get(key);
            if (pagination) {
              newPagination.set(key, { ...pagination, total: pagination.total + 1 });
            }
          }

          set(
            { commentsByTarget: newComments, paginationByTarget: newPagination, isSubmitting: false },
            false,
            'addComment:success'
          );

          return result.comment;
        } catch (error) {
          console.error('Failed to add comment:', error);
          set(
            {
              isSubmitting: false,
              error: error instanceof Error ? error.message : 'Failed to add comment',
            },
            false,
            'addComment:error'
          );
          return null;
        }
      },

      // ==================
      // Edit Comment
      // ==================

      editComment: async (targetType, targetId, commentId, content) => {
        set({ isSubmitting: true, error: null }, false, 'editComment:start');

        try {
          const result = await CommentsService.updateComment(commentId, content);

          if (!result.success) {
            throw new Error(result.error || 'Failed to update comment');
          }

          // Update store
          const key = getTargetKey(targetType, targetId);
          const { commentsByTarget } = get();
          const newComments = new Map(commentsByTarget);
          const existingComments = newComments.get(key) || [];

          const updatedComments = updateCommentInList(existingComments, commentId, (c) => ({
            ...c,
            content,
            updatedAt: new Date().toISOString(),
          }));
          newComments.set(key, updatedComments);

          set({ commentsByTarget: newComments, isSubmitting: false }, false, 'editComment:success');

          return true;
        } catch (error) {
          console.error('Failed to edit comment:', error);
          set(
            {
              isSubmitting: false,
              error: error instanceof Error ? error.message : 'Failed to edit comment',
            },
            false,
            'editComment:error'
          );
          return false;
        }
      },

      // ==================
      // Delete Comment
      // ==================

      deleteComment: async (targetType, targetId, commentId) => {
        try {
          const result = await CommentsService.deleteComment(commentId);

          if (!result.success) {
            throw new Error(result.error || 'Failed to delete comment');
          }

          // Update store
          const key = getTargetKey(targetType, targetId);
          const { commentsByTarget, paginationByTarget } = get();
          const newComments = new Map(commentsByTarget);
          const newPagination = new Map(paginationByTarget);
          const existingComments = newComments.get(key) || [];

          const updatedComments = removeCommentFromList(existingComments, commentId);
          newComments.set(key, updatedComments);

          // Update pagination total
          const pagination = newPagination.get(key);
          if (pagination) {
            newPagination.set(key, { ...pagination, total: Math.max(0, pagination.total - 1) });
          }

          set(
            { commentsByTarget: newComments, paginationByTarget: newPagination },
            false,
            'deleteComment:success'
          );

          return true;
        } catch (error) {
          console.error('Failed to delete comment:', error);
          set(
            { error: error instanceof Error ? error.message : 'Failed to delete comment' },
            false,
            'deleteComment:error'
          );
          return false;
        }
      },

      // ==================
      // Toggle Like
      // ==================

      toggleLike: async (targetType, targetId, commentId) => {
        const key = getTargetKey(targetType, targetId);
        const { commentsByTarget } = get();
        const comments = commentsByTarget.get(key) || [];

        // Find the comment and check current like status
        const comment = findCommentInList(comments, commentId);
        if (!comment) return;

        const wasLiked = comment.isLikedByCurrentUser || false;

        // Optimistic update
        const optimisticComments = updateCommentInList(comments, commentId, (c) => ({
          ...c,
          isLikedByCurrentUser: !c.isLikedByCurrentUser,
          likeCount: c.isLikedByCurrentUser ? Math.max(0, c.likeCount - 1) : c.likeCount + 1,
        }));

        const newComments = new Map(commentsByTarget);
        newComments.set(key, optimisticComments);
        set({ commentsByTarget: newComments }, false, 'toggleLike:optimistic');

        try {
          const result = await CommentsService.likeComment(commentId);

          if (!result.success) {
            throw new Error(result.error || 'Failed to toggle like');
          }

          // Update with actual values from server
          const { commentsByTarget: currentComments } = get();
          const latestComments = currentComments.get(key) || [];
          const serverUpdatedComments = updateCommentInList(latestComments, commentId, (c) => ({
            ...c,
            isLikedByCurrentUser: result.liked,
            likeCount: result.likeCount,
          }));

          const finalComments = new Map(currentComments);
          finalComments.set(key, serverUpdatedComments);
          set({ commentsByTarget: finalComments }, false, 'toggleLike:success');
        } catch (error) {
          console.error('Failed to toggle like:', error);

          // Revert optimistic update
          const { commentsByTarget: currentComments } = get();
          const revertedComments = updateCommentInList(currentComments.get(key) || [], commentId, (c) => ({
            ...c,
            isLikedByCurrentUser: wasLiked,
            likeCount: wasLiked ? c.likeCount + 1 : Math.max(0, c.likeCount - 1),
          }));

          const finalComments = new Map(currentComments);
          finalComments.set(key, revertedComments);
          set({ commentsByTarget: finalComments }, false, 'toggleLike:revert');
        }
      },

      // ==================
      // Load Replies
      // ==================

      loadReplies: async (targetType, targetId, commentId) => {
        try {
          const result = await CommentsService.getReplies(commentId);

          if (result.replies.length === 0) return;

          // Update store
          const key = getTargetKey(targetType, targetId);
          const { commentsByTarget } = get();
          const newComments = new Map(commentsByTarget);
          const existingComments = newComments.get(key) || [];

          // Add targetType and targetId to replies
          const repliesWithTarget = result.replies.map((r) => ({
            ...r,
            targetType,
            targetId,
          }));

          const updatedComments = updateCommentInList(existingComments, commentId, (c) => ({
            ...c,
            replies: repliesWithTarget,
          }));
          newComments.set(key, updatedComments);

          set({ commentsByTarget: newComments }, false, 'loadReplies:success');
        } catch (error) {
          console.error('Failed to load replies:', error);
        }
      },

      // ==================
      // Getters
      // ==================

      getComments: (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        return get().commentsByTarget.get(key) || [];
      },

      getCommentCount: (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        const comments = get().commentsByTarget.get(key) || [];
        return countCommentsWithReplies(comments);
      },

      isLoading: (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        return get().loadingTargets.has(key);
      },

      hasMore: (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        return get().paginationByTarget.get(key)?.hasMore ?? false;
      },

      // ==================
      // Clear
      // ==================

      clearComments: (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        const { commentsByTarget, paginationByTarget } = get();
        const newComments = new Map(commentsByTarget);
        const newPagination = new Map(paginationByTarget);
        newComments.delete(key);
        newPagination.delete(key);
        set(
          { commentsByTarget: newComments, paginationByTarget: newPagination },
          false,
          'clearComments'
        );
      },

      clearAll: () => {
        set(initialState, false, 'clearAll');
      },

      setError: (error) => {
        set({ error }, false, 'setError');
      },

      filterBlockedFromAllComments: () => {
        const { commentsByTarget } = get();
        const { blockedIds, blockedByIds } = getBlockedIds();

        if (blockedIds.size === 0 && blockedByIds.size === 0) {
          return;
        }

        const newComments = new Map<string, Comment[]>();

        commentsByTarget.forEach((comments, key) => {
          const filtered = filterBlockedComments(comments, blockedIds, blockedByIds);
          newComments.set(key, filtered);
        });

        set({ commentsByTarget: newComments }, false, 'filterBlockedFromAllComments');
      },

      isCommentAuthorBlocked: (commentId, targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        const { commentsByTarget } = get();
        const comments = commentsByTarget.get(key) || [];
        const comment = findCommentInList(comments, commentId);

        if (!comment) return false;

        const { blockedIds, blockedByIds } = getBlockedIds();
        return blockedIds.has(comment.authorId) || blockedByIds.has(comment.authorId);
      },
    }),
    {
      name: 'CommentsStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

const getTargetKeyForHook = (targetType: CommentTargetType, targetId: string): string =>
  `${targetType}:${targetId}`;

export const useComments = (targetType: CommentTargetType, targetId: string) =>
  useCommentsStore((s) => s.commentsByTarget.get(getTargetKeyForHook(targetType, targetId)) || []);

export const useCommentsLoading = (targetType: CommentTargetType, targetId: string) =>
  useCommentsStore((s) => s.loadingTargets.has(getTargetKeyForHook(targetType, targetId)));

export const useCommentsHasMore = (targetType: CommentTargetType, targetId: string) =>
  useCommentsStore(
    (s) => s.paginationByTarget.get(getTargetKeyForHook(targetType, targetId))?.hasMore ?? false
  );

export const useCommentCount = (targetType: CommentTargetType, targetId: string) =>
  useCommentsStore((s) => s.getCommentCount(targetType, targetId));

export const useCommentsSubmitting = () => useCommentsStore((s) => s.isSubmitting);

export const useCommentsError = () => useCommentsStore((s) => s.error);

export default useCommentsStore;

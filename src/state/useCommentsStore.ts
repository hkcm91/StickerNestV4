/**
 * StickerNest v2 - Comments Store (Zustand)
 * Manages comments for canvases, activities, widgets, and profiles
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';

// ============================================
// Types
// ============================================

export type CommentTargetType = 'canvas' | 'activity' | 'widget' | 'profile';

export interface Comment {
  id: string;
  targetType: CommentTargetType;
  targetId: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName?: string | null;
  authorAvatarUrl?: string | null;
  content: string;
  parentId?: string | null;
  createdAt: string;
  updatedAt?: string;
  likeCount: number;
  isLikedByCurrentUser?: boolean;
  replies?: Comment[];
}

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
  /** Submitting state */
  isSubmitting: boolean;
  /** Error message */
  error: string | null;
}

interface CommentsActions {
  /** Load comments for a target */
  loadComments: (targetType: CommentTargetType, targetId: string) => Promise<void>;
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
  /** Get comments for a target */
  getComments: (targetType: CommentTargetType, targetId: string) => Comment[];
  /** Get comment count for a target */
  getCommentCount: (targetType: CommentTargetType, targetId: string) => number;
  /** Clear comments for a target */
  clearComments: (targetType: CommentTargetType, targetId: string) => void;
  /** Clear all */
  clearAll: () => void;
}

// ============================================
// Mock Data
// ============================================

const MOCK_COMMENTS: Comment[] = [
  {
    id: 'comment-1',
    targetType: 'canvas',
    targetId: 'canvas-1',
    authorId: 'user-alice',
    authorUsername: 'alice_designs',
    authorDisplayName: 'Alice Chen',
    content: 'This is amazing! I love the color palette.',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    likeCount: 5,
    isLikedByCurrentUser: true,
    replies: [
      {
        id: 'comment-1-1',
        targetType: 'canvas',
        targetId: 'canvas-1',
        authorId: 'user-bob',
        authorUsername: 'bob_creates',
        authorDisplayName: 'Bob Martinez',
        content: 'Totally agree!',
        parentId: 'comment-1',
        createdAt: new Date(Date.now() - 1800000).toISOString(),
        likeCount: 2,
      },
    ],
  },
  {
    id: 'comment-2',
    targetType: 'canvas',
    targetId: 'canvas-1',
    authorId: 'user-charlie',
    authorUsername: 'charlie_art',
    authorDisplayName: 'Charlie Wilson',
    content: 'Great work!',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    likeCount: 3,
  },
];

// ============================================
// Helpers
// ============================================

const getTargetKey = (targetType: CommentTargetType, targetId: string): string =>
  `${targetType}:${targetId}`;

// ============================================
// Initial State
// ============================================

const initialState: CommentsState = {
  commentsByTarget: new Map(),
  loadingTargets: new Set(),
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

      loadComments: async (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        const { loadingTargets } = get();

        if (loadingTargets.has(key)) return;

        const newLoading = new Set(loadingTargets);
        newLoading.add(key);
        set({ loadingTargets: newLoading, error: null }, false, 'loadComments:start');

        try {
          let comments: Comment[] = [];

          if (isLocalDevMode || !supabaseClient) {
            // Use mock data in dev mode
            await new Promise((r) => setTimeout(r, 300));
            comments = MOCK_COMMENTS.filter(
              (c) => c.targetType === targetType && c.targetId === targetId
            );
          } else {
            // Fetch from database
            const { data, error } = await supabaseClient
              .from('comments')
              .select(`
                id,
                content,
                parent_id,
                created_at,
                updated_at,
                author:profiles!author_id (
                  id,
                  username,
                  display_name,
                  avatar_url
                ),
                comment_likes (
                  user_id
                )
              `)
              .eq('target_type', targetType)
              .eq('target_id', targetId)
              .is('parent_id', null)
              .order('created_at', { ascending: false });

            if (error) {
              throw new Error(error.message);
            }

            // Get current user ID
            const { data: { user } } = await supabaseClient.auth.getUser();
            const currentUserId = user?.id;

            // Transform data
            comments = (data || []).map((row: {
              id: string;
              content: string;
              parent_id: string | null;
              created_at: string;
              updated_at: string | null;
              author: {
                id: string;
                username: string;
                display_name: string | null;
                avatar_url: string | null;
              };
              comment_likes: { user_id: string }[];
            }) => ({
              id: row.id,
              targetType,
              targetId,
              authorId: row.author.id,
              authorUsername: row.author.username,
              authorDisplayName: row.author.display_name,
              authorAvatarUrl: row.author.avatar_url,
              content: row.content,
              parentId: row.parent_id,
              createdAt: row.created_at,
              updatedAt: row.updated_at || undefined,
              likeCount: row.comment_likes.length,
              isLikedByCurrentUser: currentUserId
                ? row.comment_likes.some((l: { user_id: string }) => l.user_id === currentUserId)
                : false,
            }));

            // TODO: Load replies separately if needed
          }

          const { commentsByTarget, loadingTargets: currentLoading } = get();
          const newComments = new Map(commentsByTarget);
          newComments.set(key, comments);

          const finishedLoading = new Set(currentLoading);
          finishedLoading.delete(key);

          set(
            { commentsByTarget: newComments, loadingTargets: finishedLoading },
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
      // Add Comment
      // ==================

      addComment: async (targetType, targetId, input) => {
        set({ isSubmitting: true, error: null }, false, 'addComment:start');

        try {
          let newComment: Comment;

          if (isLocalDevMode || !supabaseClient) {
            await new Promise((r) => setTimeout(r, 200));
            newComment = {
              id: `comment-${Date.now()}`,
              targetType,
              targetId,
              authorId: 'local-user',
              authorUsername: 'you',
              authorDisplayName: 'You',
              content: input.content,
              parentId: input.parentId,
              createdAt: new Date().toISOString(),
              likeCount: 0,
            };
          } else {
            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) throw new Error('Not authenticated');

            const { data, error } = await supabaseClient
              .from('comments')
              .insert({
                target_type: targetType,
                target_id: targetId,
                author_id: user.id,
                content: input.content,
                parent_id: input.parentId || null,
              })
              .select(`
                id,
                content,
                parent_id,
                created_at,
                author:profiles!author_id (
                  id,
                  username,
                  display_name,
                  avatar_url
                )
              `)
              .single();

            if (error) throw new Error(error.message);

            newComment = {
              id: data.id,
              targetType,
              targetId,
              authorId: data.author.id,
              authorUsername: data.author.username,
              authorDisplayName: data.author.display_name,
              authorAvatarUrl: data.author.avatar_url,
              content: data.content,
              parentId: data.parent_id,
              createdAt: data.created_at,
              likeCount: 0,
            };
          }

          // Update store
          const key = getTargetKey(targetType, targetId);
          const { commentsByTarget } = get();
          const newComments = new Map(commentsByTarget);
          const existingComments = newComments.get(key) || [];

          if (input.parentId) {
            // Add as reply
            const updatedComments = existingComments.map((c) =>
              c.id === input.parentId
                ? { ...c, replies: [...(c.replies || []), newComment] }
                : c
            );
            newComments.set(key, updatedComments);
          } else {
            // Add as top-level
            newComments.set(key, [newComment, ...existingComments]);
          }

          set(
            { commentsByTarget: newComments, isSubmitting: false },
            false,
            'addComment:success'
          );

          return newComment;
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
          if (isLocalDevMode || !supabaseClient) {
            await new Promise((r) => setTimeout(r, 200));
          } else {
            const { error } = await supabaseClient
              .from('comments')
              .update({ content, updated_at: new Date().toISOString() })
              .eq('id', commentId);

            if (error) throw new Error(error.message);
          }

          // Update store
          const key = getTargetKey(targetType, targetId);
          const { commentsByTarget } = get();
          const newComments = new Map(commentsByTarget);

          const updateInList = (list: Comment[]): Comment[] =>
            list.map((c) => {
              if (c.id === commentId) {
                return { ...c, content, updatedAt: new Date().toISOString() };
              }
              if (c.replies) {
                return { ...c, replies: updateInList(c.replies) };
              }
              return c;
            });

          const existingComments = newComments.get(key) || [];
          newComments.set(key, updateInList(existingComments));

          set(
            { commentsByTarget: newComments, isSubmitting: false },
            false,
            'editComment:success'
          );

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
          if (isLocalDevMode || !supabaseClient) {
            await new Promise((r) => setTimeout(r, 200));
          } else {
            const { error } = await supabaseClient
              .from('comments')
              .delete()
              .eq('id', commentId);

            if (error) throw new Error(error.message);
          }

          // Update store
          const key = getTargetKey(targetType, targetId);
          const { commentsByTarget } = get();
          const newComments = new Map(commentsByTarget);

          const removeFromList = (list: Comment[]): Comment[] =>
            list
              .filter((c) => c.id !== commentId)
              .map((c) => (c.replies ? { ...c, replies: removeFromList(c.replies) } : c));

          const existingComments = newComments.get(key) || [];
          newComments.set(key, removeFromList(existingComments));

          set({ commentsByTarget: newComments }, false, 'deleteComment:success');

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
        let isCurrentlyLiked = false;
        const findComment = (list: Comment[]): Comment | undefined => {
          for (const c of list) {
            if (c.id === commentId) return c;
            if (c.replies) {
              const found = findComment(c.replies);
              if (found) return found;
            }
          }
          return undefined;
        };
        const comment = findComment(comments);
        if (comment) {
          isCurrentlyLiked = comment.isLikedByCurrentUser || false;
        }

        // Optimistic update
        const updateLike = (list: Comment[]): Comment[] =>
          list.map((c) => {
            if (c.id === commentId) {
              return {
                ...c,
                isLikedByCurrentUser: !c.isLikedByCurrentUser,
                likeCount: c.isLikedByCurrentUser
                  ? Math.max(0, c.likeCount - 1)
                  : c.likeCount + 1,
              };
            }
            if (c.replies) {
              return { ...c, replies: updateLike(c.replies) };
            }
            return c;
          });

        const newComments = new Map(commentsByTarget);
        newComments.set(key, updateLike(comments));
        set({ commentsByTarget: newComments }, false, 'toggleLike:optimistic');

        try {
          if (!isLocalDevMode && supabaseClient) {
            const { data: { user } } = await supabaseClient.auth.getUser();
            if (!user) throw new Error('Not authenticated');

            if (isCurrentlyLiked) {
              await supabaseClient
                .from('comment_likes')
                .delete()
                .eq('comment_id', commentId)
                .eq('user_id', user.id);
            } else {
              await supabaseClient
                .from('comment_likes')
                .insert({ comment_id: commentId, user_id: user.id });
            }
          }
        } catch (error) {
          console.error('Failed to toggle like:', error);
          // Revert optimistic update
          const revertedComments = new Map(get().commentsByTarget);
          revertedComments.set(key, comments);
          set({ commentsByTarget: revertedComments }, false, 'toggleLike:revert');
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

        const countWithReplies = (list: Comment[]): number => {
          let count = list.length;
          for (const c of list) {
            if (c.replies) {
              count += countWithReplies(c.replies);
            }
          }
          return count;
        };

        return countWithReplies(comments);
      },

      // ==================
      // Clear
      // ==================

      clearComments: (targetType, targetId) => {
        const key = getTargetKey(targetType, targetId);
        const { commentsByTarget } = get();
        const newComments = new Map(commentsByTarget);
        newComments.delete(key);
        set({ commentsByTarget: newComments }, false, 'clearComments');
      },

      clearAll: () => {
        set(initialState, false, 'clearAll');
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

export const useComments = (targetType: CommentTargetType, targetId: string) =>
  useCommentsStore((s) => s.commentsByTarget.get(getTargetKey(targetType, targetId)) || []);

export const useCommentsLoading = (targetType: CommentTargetType, targetId: string) =>
  useCommentsStore((s) => s.loadingTargets.has(getTargetKey(targetType, targetId)));

export const useCommentCount = (targetType: CommentTargetType, targetId: string) =>
  useCommentsStore((s) => s.getCommentCount(targetType, targetId));

export const useCommentsSubmitting = () =>
  useCommentsStore((s) => s.isSubmitting);

export default useCommentsStore;

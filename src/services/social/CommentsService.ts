/**
 * CommentsService
 *
 * Provides comment functionality for canvases, activities, widgets, and profiles.
 * Uses direct Supabase calls when configured, falls back to backend API otherwise.
 *
 * ## Features
 * - Get comments with pagination
 * - Create, update, delete comments
 * - Like/unlike comments
 * - Threaded/nested replies
 * - Activity logging and notifications
 *
 * ## Architecture
 * Comments are polymorphic - they can be attached to different target types:
 * - canvas: Comments on a canvas
 * - activity: Comments on a feed activity
 * - widget: Comments on a marketplace widget
 * - profile: Comments on a user profile (guestbook style)
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { commentsApi } from '../api';

// ==================
// Types
// ==================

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

export interface GetCommentsOptions {
  page?: number;
  pageSize?: number;
  includeReplies?: boolean;
}

export interface GetCommentsResult {
  comments: Comment[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

export interface CreateCommentResult {
  success: boolean;
  comment?: Comment;
  error?: string;
}

export interface UpdateCommentResult {
  success: boolean;
  comment?: Comment;
  error?: string;
}

export interface DeleteCommentResult {
  success: boolean;
  error?: string;
}

export interface LikeCommentResult {
  success: boolean;
  liked: boolean;
  likeCount: number;
  error?: string;
}

export interface GetRepliesResult {
  replies: Comment[];
  total: number;
  hasMore: boolean;
}

// ==================
// Mock Data
// ==================

const MOCK_COMMENTS: Comment[] = [
  {
    id: 'comment-1',
    targetType: 'canvas',
    targetId: 'canvas-1',
    authorId: 'user-alice',
    authorUsername: 'alice_designs',
    authorDisplayName: 'Alice Chen',
    content: 'This is amazing! I love the color palette you used here.',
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
        content: 'Totally agree! The gradients are perfect.',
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
    content: 'How did you achieve this effect? Would love to learn!',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    likeCount: 3,
  },
  {
    id: 'comment-3',
    targetType: 'canvas',
    targetId: 'canvas-1',
    authorId: 'user-designer',
    authorUsername: 'pro_designer',
    authorDisplayName: 'Pro Designer',
    content: 'Great work as always! Keep it up.',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    likeCount: 8,
  },
];

// ==================
// Helpers
// ==================

/**
 * Check if we can use Supabase directly
 */
function canUseSupabase(): boolean {
  return !isLocalDevMode && !!supabaseClient;
}

/**
 * Create a comment activity entry for the feed
 */
async function createCommentActivity(
  actorId: string,
  targetType: CommentTargetType,
  targetId: string,
  commentId: string
): Promise<void> {
  if (!supabaseClient) return;

  try {
    const { error } = await supabaseClient.from('activities').insert({
      actor_id: actorId,
      verb: 'comment',
      object_type: targetType,
      object_id: targetId,
      metadata: { commentId },
    });

    if (error) {
      console.error('[CommentsService] Failed to create activity:', error);
    }
  } catch (err) {
    console.error('[CommentsService] Activity creation error:', err);
  }
}

/**
 * Create a notification for the target owner
 */
async function createCommentNotification(
  actorId: string,
  recipientId: string,
  targetType: CommentTargetType,
  targetId: string,
  commentId: string
): Promise<void> {
  if (!supabaseClient || actorId === recipientId) return;

  try {
    const { error } = await supabaseClient.from('notifications').insert({
      recipient_id: recipientId,
      actor_id: actorId,
      type: 'comment',
      metadata: { targetType, targetId, commentId },
    });

    if (error) {
      console.error('[CommentsService] Failed to create notification:', error);
    }
  } catch (err) {
    console.error('[CommentsService] Notification creation error:', err);
  }
}

/**
 * Transform database row to Comment type
 */
function transformDbRow(
  row: {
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
    comment_likes?: { user_id: string }[];
  },
  targetType: CommentTargetType,
  targetId: string,
  currentUserId?: string
): Comment {
  return {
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
    likeCount: row.comment_likes?.length || 0,
    isLikedByCurrentUser: currentUserId
      ? row.comment_likes?.some((l) => l.user_id === currentUserId) || false
      : false,
  };
}

// ==================
// CommentsService
// ==================

export const CommentsService = {
  /**
   * Get comments for a target with pagination
   */
  async getComments(
    targetType: CommentTargetType,
    targetId: string,
    options: GetCommentsOptions = {}
  ): Promise<GetCommentsResult> {
    const { page = 1, pageSize = 20, includeReplies = false } = options;

    // Dev mode - return mock data
    if (isLocalDevMode) {
      await new Promise((r) => setTimeout(r, 300));
      const filtered = MOCK_COMMENTS.filter(
        (c) => c.targetType === targetType && c.targetId === targetId && !c.parentId
      );
      return {
        comments: filtered,
        total: filtered.length,
        page,
        pageSize,
        hasMore: false,
      };
    }

    // For canvas type, use the backend API which is already implemented
    if (targetType === 'canvas') {
      const result = await commentsApi.list(targetId, page, pageSize);

      if (!result.success || !result.data) {
        return {
          comments: [],
          total: 0,
          page,
          pageSize,
          hasMore: false,
        };
      }

      // Transform API response to our Comment type
      const comments: Comment[] = result.data.items.map((item) => ({
        id: item.id,
        targetType: 'canvas',
        targetId,
        authorId: item.user.id,
        authorUsername: item.user.username,
        authorDisplayName: item.user.displayName,
        authorAvatarUrl: item.user.avatarUrl,
        content: item.content,
        parentId: item.parentId,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        likeCount: item.likes,
        isLikedByCurrentUser: item.isLiked,
      }));

      return {
        comments,
        total: result.data.total,
        page: result.data.page,
        pageSize: result.data.pageSize,
        hasMore: result.data.page < result.data.totalPages,
      };
    }

    // For other types, use Supabase directly
    if (!canUseSupabase()) {
      return {
        comments: [],
        total: 0,
        page,
        pageSize,
        hasMore: false,
      };
    }

    try {
      const offset = (page - 1) * pageSize;

      // Get current user for like status
      const {
        data: { user },
      } = await supabaseClient!.auth.getUser();
      const currentUserId = user?.id;

      // Build query for top-level comments
      const { data, error, count } = await supabaseClient!
        .from('comments')
        .select(
          `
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
        `,
          { count: 'exact' }
        )
        .eq('target_type', targetType)
        .eq('target_id', targetId)
        .is('parent_id', null)
        .order('created_at', { ascending: false })
        .range(offset, offset + pageSize - 1);

      if (error) {
        console.error('[CommentsService] Get comments error:', error);
        return {
          comments: [],
          total: 0,
          page,
          pageSize,
          hasMore: false,
        };
      }

      const comments: Comment[] = (data || []).map((row: any) =>
        transformDbRow(row, targetType, targetId, currentUserId)
      );

      // Optionally load replies for each comment
      if (includeReplies && comments.length > 0) {
        const commentIds = comments.map((c) => c.id);

        const { data: repliesData } = await supabaseClient!
          .from('comments')
          .select(
            `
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
          `
          )
          .in('parent_id', commentIds)
          .order('created_at', { ascending: true });

        // Group replies by parent
        const repliesByParent = new Map<string, Comment[]>();
        (repliesData || []).forEach((row: any) => {
          const reply = transformDbRow(row, targetType, targetId, currentUserId);
          const existing = repliesByParent.get(row.parent_id) || [];
          existing.push(reply);
          repliesByParent.set(row.parent_id, existing);
        });

        // Attach replies to comments
        comments.forEach((comment) => {
          comment.replies = repliesByParent.get(comment.id) || [];
        });
      }

      const total = count || 0;
      return {
        comments,
        total,
        page,
        pageSize,
        hasMore: page * pageSize < total,
      };
    } catch (err) {
      console.error('[CommentsService] getComments failed:', err);
      return {
        comments: [],
        total: 0,
        page,
        pageSize,
        hasMore: false,
      };
    }
  },

  /**
   * Create a new comment
   */
  async createComment(
    targetType: CommentTargetType,
    targetId: string,
    content: string,
    parentId?: string
  ): Promise<CreateCommentResult> {
    // Dev mode - return mock data
    if (isLocalDevMode) {
      await new Promise((r) => setTimeout(r, 200));
      const newComment: Comment = {
        id: `comment-${Date.now()}`,
        targetType,
        targetId,
        authorId: 'local-user',
        authorUsername: 'you',
        authorDisplayName: 'You',
        content,
        parentId,
        createdAt: new Date().toISOString(),
        likeCount: 0,
        isLikedByCurrentUser: false,
      };
      return { success: true, comment: newComment };
    }

    // For canvas type, use the backend API
    if (targetType === 'canvas') {
      const result = await commentsApi.add(targetId, content, parentId);

      if (!result.success || !result.data) {
        return {
          success: false,
          error: result.error?.message || 'Failed to create comment',
        };
      }

      const item = result.data.comment;
      const comment: Comment = {
        id: item.id,
        targetType: 'canvas',
        targetId,
        authorId: item.user.id,
        authorUsername: item.user.username,
        authorDisplayName: item.user.displayName,
        authorAvatarUrl: item.user.avatarUrl,
        content: item.content,
        parentId: item.parentId,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        likeCount: item.likes,
        isLikedByCurrentUser: false,
      };

      return { success: true, comment };
    }

    // For other types, use Supabase directly
    if (!canUseSupabase()) {
      return { success: false, error: 'Supabase not configured' };
    }

    try {
      const {
        data: { user },
      } = await supabaseClient!.auth.getUser();
      if (!user) {
        return { success: false, error: 'Not authenticated' };
      }

      const { data, error } = await supabaseClient!
        .from('comments')
        .insert({
          target_type: targetType,
          target_id: targetId,
          author_id: user.id,
          content,
          parent_id: parentId || null,
        })
        .select(
          `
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
        `
        )
        .single();

      if (error) {
        console.error('[CommentsService] Create comment error:', error);
        return { success: false, error: error.message };
      }

      const comment: Comment = {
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
        isLikedByCurrentUser: false,
      };

      // Create activity and notification in background (fire-and-forget)
      createCommentActivity(user.id, targetType, targetId, comment.id).catch((err) => {
        console.error('[CommentsService] Activity creation failed:', err);
      });

      // If this is a reply, notify the parent comment author
      if (parentId) {
        supabaseClient!
          .from('comments')
          .select('author_id')
          .eq('id', parentId)
          .single()
          .then(({ data: parentData }) => {
            if (parentData?.author_id) {
              createCommentNotification(
                user.id,
                parentData.author_id,
                targetType,
                targetId,
                comment.id
              );
            }
          })
          .catch((err) => {
            console.error('[CommentsService] Parent lookup failed:', err);
          });
      }

      console.log('[CommentsService] Successfully created comment:', comment.id);
      return { success: true, comment };
    } catch (err) {
      console.error('[CommentsService] createComment failed:', err);
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Failed to create comment',
      };
    }
  },

  /**
   * Update an existing comment
   */
  async updateComment(commentId: string, content: string): Promise<UpdateCommentResult> {
    // Dev mode - return success
    if (isLocalDevMode) {
      await new Promise((r) => setTimeout(r, 200));
      return {
        success: true,
        comment: {
          id: commentId,
          targetType: 'canvas',
          targetId: 'mock',
          authorId: 'local-user',
          authorUsername: 'you',
          content,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          likeCount: 0,
        },
      };
    }

    // Use backend API (works for all types)
    const result = await commentsApi.edit(commentId, content);

    if (!result.success || !result.data) {
      return {
        success: false,
        error: result.error?.message || 'Failed to update comment',
      };
    }

    const item = result.data.comment;
    const comment: Comment = {
      id: item.id,
      targetType: 'canvas',
      targetId: 'unknown', // API doesn't return this
      authorId: item.user.id,
      authorUsername: item.user.username,
      authorDisplayName: item.user.displayName,
      authorAvatarUrl: item.user.avatarUrl,
      content: item.content,
      parentId: item.parentId,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      likeCount: item.likes,
      isLikedByCurrentUser: item.isLiked,
    };

    return { success: true, comment };
  },

  /**
   * Delete a comment
   */
  async deleteComment(commentId: string): Promise<DeleteCommentResult> {
    // Dev mode - return success
    if (isLocalDevMode) {
      await new Promise((r) => setTimeout(r, 200));
      return { success: true };
    }

    // Use backend API
    const result = await commentsApi.delete(commentId);

    if (!result.success) {
      return {
        success: false,
        error: result.error?.message || 'Failed to delete comment',
      };
    }

    return { success: true };
  },

  /**
   * Toggle like on a comment
   */
  async likeComment(commentId: string): Promise<LikeCommentResult> {
    // Dev mode - return mock toggle
    if (isLocalDevMode) {
      await new Promise((r) => setTimeout(r, 100));
      return {
        success: true,
        liked: true,
        likeCount: 1,
      };
    }

    // Use backend API
    const result = await commentsApi.toggleLike(commentId);

    if (!result.success || !result.data) {
      return {
        success: false,
        liked: false,
        likeCount: 0,
        error: result.error?.message || 'Failed to toggle like',
      };
    }

    return {
      success: true,
      liked: result.data.liked,
      likeCount: result.data.likes,
    };
  },

  /**
   * Get replies for a comment
   */
  async getReplies(
    commentId: string,
    page = 1,
    pageSize = 10
  ): Promise<GetRepliesResult> {
    // Dev mode - return mock data
    if (isLocalDevMode) {
      await new Promise((r) => setTimeout(r, 200));
      const mockReplies = MOCK_COMMENTS.flatMap((c) => c.replies || []).filter(
        (r) => r.parentId === commentId
      );
      return {
        replies: mockReplies,
        total: mockReplies.length,
        hasMore: false,
      };
    }

    // Use backend API
    const result = await commentsApi.getReplies(commentId, page, pageSize);

    if (!result.success || !result.data) {
      return {
        replies: [],
        total: 0,
        hasMore: false,
      };
    }

    const replies: Comment[] = result.data.items.map((item) => ({
      id: item.id,
      targetType: 'canvas' as CommentTargetType,
      targetId: 'unknown',
      authorId: item.user.id,
      authorUsername: item.user.username,
      authorDisplayName: item.user.displayName,
      authorAvatarUrl: item.user.avatarUrl,
      content: item.content,
      parentId: item.parentId,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      likeCount: item.likes,
      isLikedByCurrentUser: item.isLiked,
    }));

    return {
      replies,
      total: result.data.total,
      hasMore: result.data.page < result.data.totalPages,
    };
  },
};

export default CommentsService;

/**
 * StickerNest v5 - Social Widget Types (Phase 6)
 * ===============================================
 *
 * Type definitions for the V5 social widget system.
 * These types define data structures for social features that can be
 * bound to platform social services via the widget port system.
 *
 * ## Architecture
 *
 * Social widgets connect to backend services through data binding:
 *
 * ```
 * Platform Social Service
 *        |
 *        v
 *   [Data Binding Layer]
 *        |
 *   +----+----+----+----+
 *   v    v    v    v    v
 * Comment  Like  Follow  Avatar  Activity
 * Thread   Button Button  Widget  Feed
 * ```
 *
 * ## Real-time Updates
 *
 * Widgets subscribe to social:* events for live updates:
 * - social:comment-new, social:comment-deleted
 * - social:like-toggled
 * - social:follow-toggled
 * - social:presence-changed
 * - social:activity-new
 *
 * @module social/types
 * @version 5.0.0
 */

// ============================================================================
// USER TYPES
// ============================================================================

/**
 * Minimal user information for social display
 */
export interface SocialUser {
  /** Unique user ID */
  id: string;
  /** Display name */
  displayName: string;
  /** Username (handle) */
  username: string;
  /** Avatar URL */
  avatarUrl?: string;
  /** Whether user is currently online */
  isOnline?: boolean;
  /** Last seen timestamp */
  lastSeenAt?: string;
  /** User's role (for badges) */
  role?: 'user' | 'creator' | 'moderator' | 'admin';
  /** Whether this is a verified account */
  isVerified?: boolean;
}

/**
 * User presence state
 */
export type PresenceStatus = 'online' | 'idle' | 'dnd' | 'offline';

/**
 * Extended presence information
 */
export interface UserPresence {
  userId: string;
  status: PresenceStatus;
  /** Custom status message */
  statusMessage?: string;
  /** What the user is doing */
  activity?: {
    type: 'viewing' | 'editing' | 'creating' | 'away';
    canvasId?: string;
    widgetId?: string;
    description?: string;
  };
  /** Last activity timestamp */
  lastActivityAt: string;
}

// ============================================================================
// COMMENT TYPES
// ============================================================================

/**
 * Target for comments (what the comment is attached to)
 */
export interface CommentTarget {
  /** Target type */
  type: 'canvas' | 'widget' | 'sticker' | 'comment';
  /** Target ID */
  id: string;
  /** Optional name for display */
  name?: string;
}

/**
 * Single comment in a thread
 */
export interface Comment {
  /** Unique comment ID */
  id: string;
  /** Comment content (supports markdown) */
  content: string;
  /** Author information */
  author: SocialUser;
  /** What this comment is attached to */
  target: CommentTarget;
  /** Parent comment ID for replies */
  parentId?: string;
  /** Depth level in thread (0 = root) */
  depth: number;
  /** Number of replies */
  replyCount: number;
  /** Number of likes */
  likeCount: number;
  /** Whether current user has liked */
  isLiked: boolean;
  /** Creation timestamp */
  createdAt: string;
  /** Last update timestamp */
  updatedAt?: string;
  /** Whether comment is edited */
  isEdited?: boolean;
  /** Whether comment is deleted (soft delete) */
  isDeleted?: boolean;
  /** Mentions in the comment */
  mentions?: string[];
  /** Attached media */
  attachments?: CommentAttachment[];
}

/**
 * Comment attachment (images, files)
 */
export interface CommentAttachment {
  type: 'image' | 'file' | 'sticker' | 'link';
  url: string;
  thumbnailUrl?: string;
  name?: string;
  size?: number;
  mimeType?: string;
}

/**
 * Comment thread state
 */
export interface CommentThread {
  /** Thread target */
  target: CommentTarget;
  /** Root comments (no parent) */
  comments: Comment[];
  /** Total comment count */
  totalCount: number;
  /** Whether there are more comments to load */
  hasMore: boolean;
  /** Cursor for pagination */
  cursor?: string;
  /** Thread settings */
  settings?: {
    allowReplies: boolean;
    maxDepth: number;
    sortOrder: 'newest' | 'oldest' | 'popular';
  };
}

// ============================================================================
// LIKE TYPES
// ============================================================================

/**
 * Target for likes
 */
export interface LikeTarget {
  type: 'canvas' | 'widget' | 'sticker' | 'comment' | 'activity';
  id: string;
}

/**
 * Like state for a target
 */
export interface LikeState {
  /** Target being liked */
  target: LikeTarget;
  /** Total like count */
  count: number;
  /** Whether current user has liked */
  isLiked: boolean;
  /** Recent likers (for display) */
  recentLikers?: SocialUser[];
  /** Last update timestamp */
  updatedAt: string;
}

// ============================================================================
// FOLLOW TYPES
// ============================================================================

/**
 * Follow relationship state
 */
export interface FollowState {
  /** User being followed */
  targetUserId: string;
  /** Whether current user follows this user */
  isFollowing: boolean;
  /** Whether target user follows current user */
  isFollowedBy: boolean;
  /** Whether current user has blocked this user */
  isBlocked: boolean;
  /** Whether target user has blocked current user */
  isBlockedBy: boolean;
  /** Last update timestamp */
  updatedAt: string;
}

/**
 * User social stats
 */
export interface UserSocialStats {
  userId: string;
  followerCount: number;
  followingCount: number;
  canvasCount?: number;
  likeCount?: number;
}

// ============================================================================
// ACTIVITY TYPES
// ============================================================================

/**
 * Activity event types
 */
export type ActivityType =
  | 'canvas_created'
  | 'canvas_published'
  | 'canvas_updated'
  | 'widget_added'
  | 'sticker_added'
  | 'comment_added'
  | 'like_added'
  | 'follow_added'
  | 'user_joined'
  | 'collaboration_started'
  | 'collaboration_ended'
  | 'achievement_earned';

/**
 * Activity feed item
 */
export interface ActivityItem {
  /** Unique activity ID */
  id: string;
  /** Activity type */
  type: ActivityType;
  /** Actor who performed the action */
  actor: SocialUser;
  /** Action verb for display */
  verb: string;
  /** Target of the action */
  target?: {
    type: string;
    id: string;
    name?: string;
    url?: string;
    thumbnailUrl?: string;
  };
  /** Additional context */
  context?: {
    canvasId?: string;
    canvasName?: string;
    widgetId?: string;
    widgetName?: string;
    count?: number;
    [key: string]: unknown;
  };
  /** Activity timestamp */
  timestamp: string;
  /** Whether current user has seen this */
  isSeen?: boolean;
  /** Grouped activities (e.g., "5 people liked your canvas") */
  grouped?: {
    count: number;
    actors: SocialUser[];
  };
}

/**
 * Activity feed state
 */
export interface ActivityFeed {
  /** Activity items */
  items: ActivityItem[];
  /** Total count */
  totalCount: number;
  /** Unseen count */
  unseenCount: number;
  /** Whether there are more items */
  hasMore: boolean;
  /** Pagination cursor */
  cursor?: string;
  /** Feed filter */
  filter?: ActivityFeedFilter;
}

/**
 * Activity feed filter options
 */
export interface ActivityFeedFilter {
  /** Filter by activity types */
  types?: ActivityType[];
  /** Filter by user IDs */
  userIds?: string[];
  /** Filter by canvas IDs */
  canvasIds?: string[];
  /** Only show activities where user is mentioned */
  mentionsOnly?: boolean;
  /** Only show activities from followed users */
  followingOnly?: boolean;
  /** Time range */
  since?: string;
  until?: string;
}

// ============================================================================
// EVENT PAYLOADS
// ============================================================================

/**
 * Comment event payloads
 */
export interface CommentEventPayloads {
  'social:comment-new': {
    comment: Comment;
    target: CommentTarget;
  };
  'social:comment-updated': {
    commentId: string;
    content: string;
    target: CommentTarget;
  };
  'social:comment-deleted': {
    commentId: string;
    target: CommentTarget;
  };
  'social:comment-liked': {
    commentId: string;
    userId: string;
    liked: boolean;
    likeCount: number;
  };
}

/**
 * Like event payloads
 */
export interface LikeEventPayloads {
  'social:like-toggled': {
    target: LikeTarget;
    userId: string;
    isLiked: boolean;
    count: number;
  };
}

/**
 * Follow event payloads
 */
export interface FollowEventPayloads {
  'social:follow-toggled': {
    followerId: string;
    followedId: string;
    isFollowing: boolean;
  };
  'social:follow-stats-updated': {
    userId: string;
    followerCount: number;
    followingCount: number;
  };
}

/**
 * Presence event payloads
 */
export interface PresenceEventPayloads {
  'social:presence-changed': {
    userId: string;
    presence: UserPresence;
  };
  'social:user-joined-canvas': {
    userId: string;
    canvasId: string;
    user: SocialUser;
  };
  'social:user-left-canvas': {
    userId: string;
    canvasId: string;
  };
}

/**
 * Activity event payloads
 */
export interface ActivityEventPayloads {
  'social:activity-new': {
    activity: ActivityItem;
  };
  'social:activity-seen': {
    activityIds: string[];
    userId: string;
  };
}

/**
 * All social event payloads combined
 */
export type SocialEventPayloads =
  & CommentEventPayloads
  & LikeEventPayloads
  & FollowEventPayloads
  & PresenceEventPayloads
  & ActivityEventPayloads;

// ============================================================================
// WIDGET STATE TYPES
// ============================================================================

/**
 * CommentThreadWidget state schema
 */
export interface CommentThreadWidgetState {
  target: CommentTarget | null;
  thread: CommentThread | null;
  isLoading: boolean;
  replyingTo: string | null;
  sortOrder: 'newest' | 'oldest' | 'popular';
  error: string | null;
}

/**
 * LikeButtonWidget state schema
 */
export interface LikeButtonWidgetState {
  target: LikeTarget | null;
  likeState: LikeState | null;
  isLoading: boolean;
  isAnimating: boolean;
}

/**
 * FollowButtonWidget state schema
 */
export interface FollowButtonWidgetState {
  targetUserId: string | null;
  followState: FollowState | null;
  stats: UserSocialStats | null;
  isLoading: boolean;
}

/**
 * UserAvatarWidget state schema
 */
export interface UserAvatarWidgetState {
  user: SocialUser | null;
  presence: UserPresence | null;
  showStatus: boolean;
  showBadge: boolean;
  size: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

/**
 * ActivityFeedWidget state schema
 */
export interface ActivityFeedWidgetState {
  feed: ActivityFeed | null;
  filter: ActivityFeedFilter;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
}

// ============================================================================
// PERMISSION TYPES
// ============================================================================

/**
 * Social permissions for widgets
 */
export type SocialPermission =
  | 'social:read'           // Read social data
  | 'social:write'          // Write social data (comments, likes)
  | 'social:follow'         // Follow/unfollow users
  | 'social:presence'       // Access presence information
  | 'social:activity'       // Access activity feed
  | 'social:moderate';      // Moderate comments (delete, ban)

/**
 * Check if a widget has a social permission
 */
export function hasSocialPermission(
  permissions: string[] | undefined,
  required: SocialPermission
): boolean {
  if (!permissions) return false;
  return permissions.includes(required) || permissions.includes('social:*');
}

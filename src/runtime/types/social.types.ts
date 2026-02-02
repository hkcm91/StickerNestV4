/**
 * StickerNest v2 - Social Widget API Types
 * =========================================
 *
 * Type definitions for the Widget Social API.
 * These types are used by widgets to interact with social features.
 *
 * @module social.types
 * @version 1.0.0
 */

// ============================================================================
// USER TYPES
// ============================================================================

/**
 * Basic user information exposed to widgets
 */
export interface SocialUser {
  /** Unique user ID */
  id: string;
  /** Username (handle) */
  username: string;
  /** Display name (can be null if not set) */
  displayName: string | null;
  /** Avatar URL (can be null if no avatar) */
  avatarUrl: string | null;
}

/**
 * Extended user profile with additional metadata
 */
export interface SocialUserProfile extends SocialUser {
  /** User bio/description */
  bio?: string | null;
  /** When the user joined */
  createdAt?: string;
  /** Follower count */
  followerCount?: number;
  /** Following count */
  followingCount?: number;
}

/**
 * Collaborator on a canvas
 */
export interface Collaborator {
  /** User ID */
  userId: string;
  /** Username */
  username: string;
  /** Display name */
  displayName: string | null;
  /** Avatar URL */
  avatarUrl: string | null;
  /** Role on the canvas */
  role: 'owner' | 'editor' | 'viewer';
  /** Current online status */
  isOnline: boolean;
  /** Cursor position if online and on canvas */
  cursor?: { x: number; y: number };
}

// ============================================================================
// ACTIVITY TYPES
// ============================================================================

/**
 * Activity feed event
 */
export interface ActivityEvent {
  /** Unique activity ID */
  id: string;
  /** ID of user who performed the action */
  actorId: string;
  /** Actor user info */
  actor: SocialUser;
  /** Action verb (e.g., 'published', 'liked', 'followed', 'commented') */
  verb: string;
  /** Type of object acted upon */
  objectType: 'widget' | 'canvas' | 'user' | 'comment';
  /** ID of the object */
  objectId: string;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
  /** When the activity occurred */
  createdAt: string;
}

/**
 * Activity feed options
 */
export interface ActivityFeedOptions {
  /** Maximum number of activities to return */
  limit?: number;
  /** Offset for pagination */
  offset?: number;
  /** Filter by object type */
  objectType?: 'widget' | 'canvas' | 'user' | 'comment';
}

// ============================================================================
// PRESENCE TYPES
// ============================================================================

/**
 * Presence event for real-time user status
 */
export interface PresenceEvent {
  /** User ID */
  userId: string;
  /** Canvas ID where the event occurred */
  canvasId: string;
  /** Cursor position (if applicable) */
  cursor?: { x: number; y: number };
  /** Selected widget IDs (if applicable) */
  selection?: string[];
  /** Event status */
  status: 'joined' | 'left' | 'updated';
  /** Timestamp */
  timestamp?: number;
}

/**
 * Online user presence info
 */
export interface OnlineUserPresence {
  /** User ID */
  userId: string;
  /** Username */
  username: string;
  /** Display name */
  displayName: string | null;
  /** Avatar URL */
  avatarUrl: string | null;
  /** Activity status */
  status: 'active' | 'idle' | 'away';
  /** Canvas ID they're currently on */
  canvasId?: string;
  /** Last seen timestamp */
  lastSeen: number;
}

// ============================================================================
// FOLLOW TYPES
// ============================================================================

/**
 * Follow relationship user info
 */
export interface FollowUser extends SocialUser {
  /** When the follow relationship was created */
  followedAt?: string;
  /** User bio */
  bio?: string | null;
}

/**
 * Follow counts for a user
 */
export interface FollowCounts {
  /** Number of followers */
  followers: number;
  /** Number of users being followed */
  following: number;
}

// ============================================================================
// CANVAS STATS TYPES
// ============================================================================

/**
 * Canvas statistics
 */
export interface CanvasStats {
  /** Total view count */
  views: number;
  /** Total likes */
  likes: number;
  /** Total forks/copies */
  forks: number;
  /** Total comments */
  comments?: number;
  /** Total collaborators */
  collaborators?: number;
}

// ============================================================================
// NOTIFICATION TYPES
// ============================================================================

/**
 * Notification for widgets
 */
export interface SocialNotification {
  /** Notification ID */
  id: string;
  /** Notification type */
  type: 'follow' | 'like' | 'comment' | 'mention' | 'collaboration' | 'system';
  /** Actor who triggered the notification */
  actor?: SocialUser;
  /** Notification message */
  message: string;
  /** Related object info */
  targetType?: 'widget' | 'canvas' | 'user' | 'comment';
  targetId?: string;
  /** Read status */
  read: boolean;
  /** When the notification was created */
  createdAt: string;
}

// ============================================================================
// CHAT TYPES
// ============================================================================

/**
 * Chat message
 */
export interface ChatMessage {
  /** Message ID */
  id: string;
  /** Message content */
  content: string;
  /** Sender user ID */
  senderId: string;
  /** Sender display info */
  senderName: string;
  senderAvatar: string | null;
  /** Room/channel ID */
  roomId: string;
  /** Message timestamp */
  timestamp: string;
  /** Message type */
  type?: 'text' | 'emoji' | 'system';
}

// ============================================================================
// REACTION TYPES
// ============================================================================

/**
 * Emoji reaction burst event
 */
export interface ReactionBurst {
  /** User who reacted */
  userId: string;
  /** Username */
  username: string;
  /** Emoji(s) used */
  emojis: string[];
  /** Position on canvas (if applicable) */
  position?: { x: number; y: number };
  /** Target widget or canvas ID */
  targetId?: string;
  /** Timestamp */
  timestamp: number;
}

// ============================================================================
// SOCIAL EVENT PAYLOADS
// ============================================================================

/**
 * Payload types for social events
 */
export interface SocialEventPayloadMap {
  'social:activity-new': {
    activity: ActivityEvent;
  };
  'social:notification-new': {
    notification: SocialNotification;
  };
  'social:follow-new': {
    followerId: string;
    followedId: string;
    profile: SocialUser;
  };
  'social:follow-removed': {
    followerId: string;
    followedId: string;
  };
  'social:presence-update': PresenceEvent;
  'social:presence-joined': {
    userId: string;
    username: string;
    canvasId: string;
  };
  'social:presence-left': {
    userId: string;
    canvasId: string;
  };
  'social:chat-message': {
    roomId: string;
    message: ChatMessage;
  };
  'social:reaction-burst': ReactionBurst;
}

/**
 * Social event type union
 */
export type SocialEventType = keyof SocialEventPayloadMap;

// ============================================================================
// WIDGET SOCIAL API INTERFACE
// ============================================================================

/**
 * Social API namespace available to widgets via API.social
 */
export interface WidgetSocialAPI {
  // === User Info ===

  /**
   * Get the currently authenticated user
   * @returns User info or null if not authenticated
   */
  getCurrentUser(): Promise<SocialUser | null>;

  // === Follow System ===

  /**
   * Get followers of a user
   * @param userId - User ID (defaults to current user)
   * @returns Array of follower users
   */
  getFollowers(userId?: string): Promise<FollowUser[]>;

  /**
   * Get users that a user is following
   * @param userId - User ID (defaults to current user)
   * @returns Array of followed users
   */
  getFollowing(userId?: string): Promise<FollowUser[]>;

  /**
   * Check if current user is following a specific user
   * @param userId - User ID to check
   * @returns True if following
   */
  isFollowing(userId: string): Promise<boolean>;

  /**
   * Get follower and following counts for a user
   * @param userId - User ID (defaults to current user)
   * @returns Follower and following counts
   */
  getFollowCounts(userId?: string): Promise<FollowCounts>;

  // === Activity Feed ===

  /**
   * Get activity feed
   * @param type - Feed type ('global', 'friends', or 'user')
   * @param options - Feed options
   * @returns Array of activities
   */
  getActivityFeed(
    type: 'global' | 'friends' | 'user',
    options?: ActivityFeedOptions
  ): Promise<ActivityEvent[]>;

  // === Presence ===

  /**
   * Get list of online users on a canvas
   * @param canvasId - Canvas ID (defaults to current canvas)
   * @returns Array of online user IDs
   */
  getOnlineUsers(canvasId?: string): Promise<string[]>;

  /**
   * Check if a specific user is online
   * @param userId - User ID to check
   * @returns True if user is online
   */
  isUserOnline(userId: string): Promise<boolean>;

  // === Canvas Info ===

  /**
   * Get collaborators on a canvas
   * @param canvasId - Canvas ID
   * @returns Array of collaborators with their roles
   */
  getCanvasCollaborators(canvasId: string): Promise<Collaborator[]>;

  /**
   * Get statistics for a canvas
   * @param canvasId - Canvas ID
   * @returns Canvas statistics
   */
  getCanvasStats(canvasId: string): Promise<CanvasStats>;
}

// ============================================================================
// EXPORTS
// ============================================================================

export type {
  SocialUser as User,
  ActivityEvent as Activity,
  PresenceEvent as Presence,
};

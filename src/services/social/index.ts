/**
 * Social Services
 * ===============
 *
 * Unified exports for all social/multiplayer services.
 *
 * Services:
 * - ProfileService: User profile CRUD operations
 * - SocialGraphService: Follow/unfollow, followers/following
 * - FollowRequestService: Follow request management for private accounts
 * - LikesService: Canvas like/unlike functionality
 * - FeedService: Activity feed management
 * - NotificationService: Real-time notifications
 * - ChatService: Real-time canvas chat
 * - BroadcastService: Broadcast widget state to followers
 * - FriendSyncService: Multiplayer widget synchronization
 * - PrivacySettingsService: User privacy preferences
 */

// Profile management
export { ProfileService } from './ProfileService';
export type {
  ProfileRow,
  CreateProfileInput,
  UpdateProfileInput,
  ProfileWithStats,
  ProfileCallback,
} from './ProfileService';

// Follow system
export { SocialGraphService } from './SocialGraphService';
export { SupabaseFollowService } from './SupabaseFollowService';
export type {
  FollowUser,
  FollowResult,
  FollowStatusResult,
  FollowListResult,
} from './SupabaseFollowService';

// Follow requests
export { FollowRequestService } from './FollowRequestService';
export type {
  FollowRequest,
  FollowRequestResult,
  FollowRequestListResult,
} from './FollowRequestService';

// Supabase Profile Service (direct Supabase access)
export { SupabaseProfileService } from './SupabaseProfileService';
export type { UserProfileData } from './SupabaseProfileService';

// Activity feed
export { FeedService } from './FeedService';
export type { Activity } from './FeedService';

// Notifications
export { NotificationService } from './NotificationService';
export type {
  NotificationRow,
  NotificationWithProfile,
  NotificationCallback,
} from './NotificationService';

// Chat
export { ChatService } from './ChatService';
export type {
  ChatMessageRow,
  ChatMessageWithProfile,
  TypingIndicator,
  MessageCallback,
  TypingCallback,
  // Room-based chat types (backend API)
  ChatRoom,
  ChatRoomMessage,
} from './ChatService';

// Likes system
export { LikesService } from './LikesService';
export type {
  LikeResult,
  LikeStatusResult,
  LikeCountResult,
  LikeStatusBatchResult,
  LikeCountBatchResult,
} from './LikesService';

// Broadcasting
export { BroadcastService } from './BroadcastService';
export type {
  BroadcastEventType,
  BroadcastPayload,
  WidgetStateBroadcast,
  WidgetSpawnBroadcast,
  WidgetDeleteBroadcast,
  CanvasActivityBroadcast,
  UserStatusBroadcast,
  CursorPositionBroadcast,
  Broadcast,
  BroadcastCallback,
  BroadcastOptions,
} from './BroadcastService';

// Friend Sync (Multiplayer)
export { FriendSyncService } from './FriendSyncService';
export type {
  SyncMode,
  SyncedWidget,
  FriendCursor,
  SyncSession,
  WidgetSyncCallback,
  CursorSyncCallback,
  SyncOptions,
} from './FriendSyncService';

// Privacy Settings
export { PrivacySettingsService } from './PrivacySettingsService';
export type {
  PrivacySettings,
  PrivacySettingsRow,
  UpdatePrivacySettingsInput,
  AllowDMsOption,
  ProfileVisibility,
  CanvasInviteOption,
} from './PrivacySettingsService';

// Comments
export { CommentsService } from './CommentsService';
export type {
  Comment,
  CommentTargetType,
  GetCommentsOptions,
  GetCommentsResult,
  CreateCommentResult,
  UpdateCommentResult,
  DeleteCommentResult,
  LikeCommentResult,
  GetRepliesResult,
} from './CommentsService';

// Block system
export { BlockService } from './BlockService';
export type {
  BlockReason,
  BlockedUser,
  BlockResult,
  BlockStatusResult,
  BlockedUsersResult,
} from './BlockService';

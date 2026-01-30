/**
 * StickerNest v5 - Social Widgets (Phase 6)
 * ==========================================
 *
 * This module exports all social widgets for the StickerNest social layer.
 * Social widgets are first-class widgets that can be placed on any canvas
 * and connect to platform social services via data binding.
 *
 * ## V5 Social Widgets (Phase 6)
 *
 * | Widget              | Description                                      |
 * |---------------------|--------------------------------------------------|
 * | CommentThreadWidget | Threaded comments with real-time updates         |
 * | LikeButtonWidget    | Like/unlike with animated count display          |
 * | FollowButtonWidget  | Follow/unfollow with stats                       |
 * | UserAvatarWidget    | Avatar with presence and role badges             |
 * | ActivityFeedWidget  | Filterable activity stream                       |
 *
 * ## Legacy Widgets (V2)
 *
 * | Widget             | Description                               |
 * |--------------------|-------------------------------------------|
 * | CommentWidget      | Display/add comments on canvas or widgets |
 * | LiveFeedWidget     | Scrollable activity feed                  |
 * | UserCardWidget     | Compact user profile card                 |
 * | PresenceWidget     | Shows who's viewing/editing canvas        |
 * | NotificationWidget | Live notification stream                  |
 * | LiveChatWidget     | Real-time canvas chat                     |
 *
 * ## Architecture (V5)
 *
 * ```
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │                     V5 SOCIAL WIDGETS (Phase 6)                         │
 * ├───────────────┬───────────────┬───────────────┬───────────────┬─────────┤
 * │ CommentThread │  LikeButton   │ FollowButton  │  UserAvatar   │Activity │
 * │  ───────────  │  ──────────   │  ───────────  │  ──────────   │  Feed   │
 * │  • Threaded   │  • Animated   │  • Stats      │  • Presence   │  ─────  │
 * │  • Real-time  │  • Particles  │  • Mutual     │  • Badges     │  • Live │
 * │  • Mentions   │  • Count      │  • Confirm    │  • Tooltip    │  • Filter│
 * └───────┬───────┴───────┬───────┴───────┬───────┴───────┬───────┴────┬────┘
 *         │               │               │               │            │
 *         └───────────────┴───────┬───────┴───────────────┴────────────┘
 *                                 ▼
 *                ┌─────────────────────────────────┐
 *                │    Platform Social Services     │
 *                │  (Data Binding + Event Bus)     │
 *                └─────────────────────────────────┘
 *                                 │
 *         ┌───────────────────────┼───────────────────────┐
 *         ▼                       ▼                       ▼
 *   social:comment-*        social:like-*          social:follow-*
 *   social:activity-*       social:presence-*
 * ```
 *
 * ## Data Binding
 *
 * V5 social widgets use input/output ports for data binding:
 * - Inputs receive data from platform services or other widgets
 * - Outputs emit events for user interactions
 * - Real-time events update state automatically
 *
 * ## Pipeline Connections
 *
 * V5 widgets are designed for composability:
 * - ActivityFeed -> UserAvatar: Click activity to show user
 * - CommentThread -> UserAvatar: Click commenter to show profile
 * - UserAvatar -> FollowButton: Avatar click to follow
 * - LikeButton <-> CommentThread: Like comments
 *
 * @see types.ts - For social widget type definitions
 * @module social
 * @version 5.0.0
 */

// =============================================================================
// V5 Social Widgets (Phase 6)
// =============================================================================

// Core V5 Widgets
export { CommentThreadWidget, CommentThreadWidgetManifest, CommentThreadWidgetHTML } from './CommentThreadWidget';
export { LikeButtonWidget, LikeButtonWidgetManifest, LikeButtonWidgetHTML } from './LikeButtonWidget';
export { FollowButtonWidget, FollowButtonWidgetManifest, FollowButtonWidgetHTML } from './FollowButtonWidget';
export { UserAvatarWidget, UserAvatarWidgetManifest, UserAvatarWidgetHTML } from './UserAvatarWidget';
export { ActivityFeedWidget, ActivityFeedWidgetManifest, ActivityFeedWidgetHTML } from './ActivityFeedWidget';

// V5 Types
export * from './types';

// =============================================================================
// Legacy V2 Social Widgets
// =============================================================================

// Core Social Widgets
export { CommentWidget, CommentWidgetManifest, CommentWidgetHTML } from './CommentWidget';
export { LiveFeedWidget, LiveFeedWidgetManifest, LiveFeedWidgetHTML } from './LiveFeedWidget';
export { UserCardWidget, UserCardWidgetManifest, UserCardWidgetHTML } from './UserCardWidget';

// Real-time Widgets
export { PresenceWidget, PresenceWidgetManifest, PresenceWidgetHTML } from './PresenceWidget';
export { NotificationWidget, NotificationWidgetManifest, NotificationWidgetHTML } from './NotificationWidget';
export { LiveChatWidget, LiveChatWidgetManifest, LiveChatWidgetHTML } from './LiveChatWidget';

// =============================================================================
// Widget Imports
// =============================================================================

// V5 Widgets
import { CommentThreadWidget } from './CommentThreadWidget';
import { LikeButtonWidget } from './LikeButtonWidget';
import { FollowButtonWidget } from './FollowButtonWidget';
import { UserAvatarWidget } from './UserAvatarWidget';
import { ActivityFeedWidget } from './ActivityFeedWidget';

// Legacy Widgets
import { CommentWidget } from './CommentWidget';
import { LiveFeedWidget } from './LiveFeedWidget';
import { UserCardWidget } from './UserCardWidget';
import { PresenceWidget } from './PresenceWidget';
import { NotificationWidget } from './NotificationWidget';
import { LiveChatWidget } from './LiveChatWidget';

import type { BuiltinWidget } from '../types';

// =============================================================================
// Widget Records
// =============================================================================

/**
 * V5 Social Widgets (Phase 6)
 * New composable widgets with data binding and real-time updates
 */
export const SOCIAL_WIDGETS_V5: Record<string, BuiltinWidget> = {
  'stickernest.comment-thread': CommentThreadWidget,
  'stickernest.like-button': LikeButtonWidget,
  'stickernest.follow-button': FollowButtonWidget,
  'stickernest.user-avatar': UserAvatarWidget,
  'stickernest.activity-feed': ActivityFeedWidget,
};

/**
 * Legacy V2 Social Widgets
 * Maintained for backward compatibility
 */
export const SOCIAL_WIDGETS_LEGACY: Record<string, BuiltinWidget> = {
  'stickernest.comment-widget': CommentWidget,
  'stickernest.live-feed': LiveFeedWidget,
  'stickernest.user-card': UserCardWidget,
  'stickernest.presence': PresenceWidget,
  'stickernest.notification': NotificationWidget,
  'stickernest.live-chat': LiveChatWidget,
};

/**
 * All social widgets combined
 */
export const SOCIAL_WIDGETS: Record<string, BuiltinWidget> = {
  ...SOCIAL_WIDGETS_V5,
  ...SOCIAL_WIDGETS_LEGACY,
};

/**
 * V5 Widget IDs
 */
export const SOCIAL_WIDGET_IDS_V5 = [
  'stickernest.comment-thread',
  'stickernest.like-button',
  'stickernest.follow-button',
  'stickernest.user-avatar',
  'stickernest.activity-feed',
] as const;

/**
 * Legacy Widget IDs
 */
export const SOCIAL_WIDGET_IDS_LEGACY = [
  'stickernest.comment-widget',
  'stickernest.live-feed',
  'stickernest.user-card',
  'stickernest.presence',
  'stickernest.notification',
  'stickernest.live-chat',
] as const;

/**
 * All social widget IDs
 */
export const SOCIAL_WIDGET_IDS = [
  ...SOCIAL_WIDGET_IDS_V5,
  ...SOCIAL_WIDGET_IDS_LEGACY,
] as const;

// =============================================================================
// Pipeline Presets
// =============================================================================

/**
 * V5 Social Pipeline Preset
 *
 * A pre-configured pipeline for V5 social widgets with composable
 * data flow for comments, likes, follows, and activity.
 *
 * Flow:
 * - ActivityFeed user click → UserAvatar (show avatar + follow)
 * - CommentThread user click → UserAvatar (show commenter)
 * - UserAvatar click → FollowButton (enable following)
 * - LikeButton can be composed with CommentThread
 */
export const SOCIAL_PIPELINE_PRESET_V5 = {
  id: 'social-canvas-v5',
  name: 'Social Canvas V5',
  description: 'V5 social widgets with composable data binding: activity feed, threaded comments, likes, follows, and avatars',
  version: '5.0.0',
  widgets: SOCIAL_WIDGET_IDS_V5,
  connections: [
    // ActivityFeed user clicks → UserAvatar (show user avatar)
    {
      from: { widgetId: 'stickernest.activity-feed', port: 'user.clicked' },
      to: { widgetId: 'stickernest.user-avatar', port: 'user.set' },
    },
    // ActivityFeed user clicks → FollowButton (set follow target)
    {
      from: { widgetId: 'stickernest.activity-feed', port: 'user.clicked' },
      to: { widgetId: 'stickernest.follow-button', port: 'user.set' },
    },
    // CommentThread user clicks → UserAvatar (show commenter)
    {
      from: { widgetId: 'stickernest.comment-thread', port: 'user.clicked' },
      to: { widgetId: 'stickernest.user-avatar', port: 'user.set' },
    },
    // CommentThread user clicks → FollowButton (set follow target)
    {
      from: { widgetId: 'stickernest.comment-thread', port: 'user.clicked' },
      to: { widgetId: 'stickernest.follow-button', port: 'user.set' },
    },
    // UserAvatar click → FollowButton (trigger follow action)
    {
      from: { widgetId: 'stickernest.user-avatar', port: 'avatar.clicked' },
      to: { widgetId: 'stickernest.follow-button', port: 'user.set' },
    },
  ],
  layout: {
    positions: [
      // Left column: Activity Feed
      { widgetId: 'stickernest.activity-feed', x: 50, y: 50 },
      // Center: Comments and Like
      { widgetId: 'stickernest.comment-thread', x: 430, y: 50 },
      { widgetId: 'stickernest.like-button', x: 430, y: 550 },
      // Right column: User info
      { widgetId: 'stickernest.user-avatar', x: 810, y: 50 },
      { widgetId: 'stickernest.follow-button', x: 810, y: 120 },
    ],
  },
};

/**
 * Legacy Social Pipeline Preset (V2)
 *
 * A pre-configured pipeline for legacy social widgets.
 * All widgets route user clicks to the UserCard for profile viewing.
 *
 * Flow: Activity Feed / Comments / Presence / Chat → UserCard (profile)
 */
export const SOCIAL_PIPELINE_PRESET = {
  id: 'social-canvas-pipeline',
  name: 'Social Canvas (Legacy)',
  description: 'Legacy social features for canvases: activity feed, comments, presence, chat, and notifications',
  version: '2.0.0',
  widgets: SOCIAL_WIDGET_IDS_LEGACY,
  connections: [
    // LiveFeed user clicks → UserCard (show profile)
    {
      from: { widgetId: 'stickernest.live-feed', port: 'user.clicked' },
      to: { widgetId: 'stickernest.user-card', port: 'user.set' },
    },
    // CommentWidget user clicks → UserCard (show commenter profile)
    {
      from: { widgetId: 'stickernest.comment-widget', port: 'user.clicked' },
      to: { widgetId: 'stickernest.user-card', port: 'user.set' },
    },
    // PresenceWidget user clicks → UserCard (show viewer profile)
    {
      from: { widgetId: 'stickernest.presence', port: 'user.clicked' },
      to: { widgetId: 'stickernest.user-card', port: 'user.set' },
    },
    // NotificationWidget user clicks → UserCard (show notification actor profile)
    {
      from: { widgetId: 'stickernest.notification', port: 'user.clicked' },
      to: { widgetId: 'stickernest.user-card', port: 'user.set' },
    },
    // UserCard message button → LiveChat (initiate conversation)
    {
      from: { widgetId: 'stickernest.user-card', port: 'message.clicked' },
      to: { widgetId: 'stickernest.live-chat', port: 'user.set' },
    },
  ],
  layout: {
    positions: [
      // Left column: Activity & Comments
      { widgetId: 'stickernest.live-feed', x: 50, y: 50 },
      { widgetId: 'stickernest.comment-widget', x: 50, y: 530 },
      // Center: User Profile
      { widgetId: 'stickernest.user-card', x: 400, y: 50 },
      { widgetId: 'stickernest.notification', x: 400, y: 250 },
      // Right column: Real-time
      { widgetId: 'stickernest.presence', x: 750, y: 50 },
      { widgetId: 'stickernest.live-chat', x: 750, y: 300 },
    ],
  },
};

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Get all social widget manifests
 */
export function getSocialWidgetManifests() {
  return Object.values(SOCIAL_WIDGETS).map(w => w.manifest);
}

/**
 * Get V5 social widget manifests only
 */
export function getSocialWidgetManifestsV5() {
  return Object.values(SOCIAL_WIDGETS_V5).map(w => w.manifest);
}

/**
 * Get legacy social widget manifests only
 */
export function getSocialWidgetManifestsLegacy() {
  return Object.values(SOCIAL_WIDGETS_LEGACY).map(w => w.manifest);
}

/**
 * Check if a widget ID is a social widget
 */
export function isSocialWidget(id: string): boolean {
  return id in SOCIAL_WIDGETS;
}

/**
 * Check if a widget ID is a V5 social widget
 */
export function isSocialWidgetV5(id: string): boolean {
  return id in SOCIAL_WIDGETS_V5;
}

/**
 * Check if a widget ID is a legacy social widget
 */
export function isSocialWidgetLegacy(id: string): boolean {
  return id in SOCIAL_WIDGETS_LEGACY;
}

/**
 * Get the widget count for each version
 */
export function getSocialWidgetCounts() {
  return {
    v5: Object.keys(SOCIAL_WIDGETS_V5).length,
    legacy: Object.keys(SOCIAL_WIDGETS_LEGACY).length,
    total: Object.keys(SOCIAL_WIDGETS).length,
  };
}

export default SOCIAL_WIDGETS;

/**
 * StickerNest v2 - Social Widgets
 * =================================
 *
 * This module exports all social widgets for the "hidden" social media layer.
 * These widgets provide social functionality that can be placed on any canvas
 * to preview social content through widget "windows".
 *
 * ## Available Widgets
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
 * ## Architecture
 *
 * ```
 * ┌─────────────────────────────────────────────────────────────────────┐
 * │                       SOCIAL WIDGETS                                │
 * ├─────────────┬─────────────┬─────────────┬─────────────┬─────────────┤
 * │  Comment    │  LiveFeed   │  UserCard   │  Presence   │  LiveChat   │
 * │  ─────────  │  ─────────  │  ─────────  │  ─────────  │  ─────────  │
 * │  • View/add │  • Global   │  • Profile  │  • Viewers  │  • Messages │
 * │  • Replies  │  • Friends  │  • Follow   │  • Cursors  │  • Typing   │
 * │  • Likes    │  • Canvas   │  • Status   │  • Status   │  • Reactions│
 * └──────┬──────┴──────┬──────┴──────┬──────┴──────┬──────┴──────┬──────┘
 *        │             │             │             │             │
 *        └─────────────┴──────┬──────┴─────────────┴─────────────┘
 *                             ▼
 *               ┌─────────────────────────────┐
 *               │     SocialEventBridge       │
 *               │   (social:* events)         │
 *               └─────────────────────────────┘
 *                             │
 *        ┌────────────────────┼────────────────────┐
 *        ▼                    ▼                    ▼
 *  NotificationWidget   PresenceWidget      LiveChatWidget
 *  (notification-new)   (presence-update)   (chat-message)
 * ```
 *
 * ## Usage
 *
 * These widgets are automatically registered in BUILTIN_WIDGETS.
 * They can be added to any canvas like other widgets.
 *
 * ## Pipeline Connections
 *
 * Social widgets are designed to connect via pipelines:
 *
 * - LiveFeed -> UserCard: Click activity to show user profile
 * - UserCard -> CommentWidget: View user's comments
 * - CommentWidget -> UserCard: Click commenter to view profile
 * - PresenceWidget -> UserCard: Click viewer to show profile
 * - LiveChatWidget -> UserCard: Click message author to show profile
 * - NotificationWidget -> UserCard: Click notification actor to show profile
 *
 * @see SocialEventBridge - For event routing
 * @see useSocialStore - For relationship state
 * @see useFeedStore - For activity feed state
 * @see ChatService - For real-time messaging
 */

// Core Social Widgets
export { CommentWidget, CommentWidgetManifest, CommentWidgetHTML } from './CommentWidget';
export { LiveFeedWidget, LiveFeedWidgetManifest, LiveFeedWidgetHTML } from './LiveFeedWidget';
export { UserCardWidget, UserCardWidgetManifest, UserCardWidgetHTML } from './UserCardWidget';

// Real-time Widgets
export { PresenceWidget, PresenceWidgetManifest, PresenceWidgetHTML } from './PresenceWidget';
export { NotificationWidget, NotificationWidgetManifest, NotificationWidgetHTML } from './NotificationWidget';
export { LiveChatWidget, LiveChatWidgetManifest, LiveChatWidgetHTML } from './LiveChatWidget';

// Re-export for convenience
import { CommentWidget } from './CommentWidget';
import { LiveFeedWidget } from './LiveFeedWidget';
import { UserCardWidget } from './UserCardWidget';
import { PresenceWidget } from './PresenceWidget';
import { NotificationWidget } from './NotificationWidget';
import { LiveChatWidget } from './LiveChatWidget';

import type { BuiltinWidget } from '../types';

/**
 * All social widgets as a record for easy registration
 */
export const SOCIAL_WIDGETS: Record<string, BuiltinWidget> = {
  // Core Social Widgets
  'stickernest.comment-widget': CommentWidget,
  'stickernest.live-feed': LiveFeedWidget,
  'stickernest.user-card': UserCardWidget,
  // Real-time Widgets
  'stickernest.presence': PresenceWidget,
  'stickernest.notification': NotificationWidget,
  'stickernest.live-chat': LiveChatWidget,
};

/**
 * Widget IDs for the social pipeline
 */
export const SOCIAL_WIDGET_IDS = [
  'stickernest.comment-widget',
  'stickernest.live-feed',
  'stickernest.user-card',
  'stickernest.presence',
  'stickernest.notification',
  'stickernest.live-chat',
] as const;

/**
 * Social Pipeline Preset
 *
 * A pre-configured pipeline for social features on canvases.
 * All widgets route user clicks to the UserCard for profile viewing.
 *
 * Flow: Activity Feed / Comments / Presence / Chat → UserCard (profile)
 */
export const SOCIAL_PIPELINE_PRESET = {
  id: 'social-canvas-pipeline',
  name: 'Social Canvas',
  description: 'Social features for canvases: activity feed, comments, presence, chat, and notifications',
  version: '1.0.0',
  widgets: SOCIAL_WIDGET_IDS,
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

/**
 * Get all social widget manifests
 */
export function getSocialWidgetManifests() {
  return Object.values(SOCIAL_WIDGETS).map(w => w.manifest);
}

/**
 * Check if a widget ID is a social widget
 */
export function isSocialWidget(id: string): boolean {
  return id in SOCIAL_WIDGETS;
}

export default SOCIAL_WIDGETS;

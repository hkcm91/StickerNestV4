/**
 * StickerNest v4 - Social Widget Manifests
 *
 * Manifests for chat, comments, profiles, and social interaction widgets.
 *
 * @module socialManifests
 */

import type { WidgetManifestV4, SlotDefinition } from '../../types/hierarchy';

// =============================================================================
// HELPER
// =============================================================================

const slot = (
  id: string,
  name: string,
  direction: 'input' | 'output',
  type: string,
  options: Partial<SlotDefinition> = {}
): SlotDefinition => ({
  id,
  name,
  direction,
  type,
  cardinality: options.cardinality ?? 'optional',
  ...options,
});

// =============================================================================
// CHAT WIDGET
// =============================================================================

export const chatManifest: WidgetManifestV4 = {
  id: 'sn:chat',
  name: 'Chat',
  version: '4.0.0',
  description: 'Real-time chat with message history and reactions.',

  category: 'chat',
  additionalCategories: ['messaging'],
  tags: ['chat', 'message', 'conversation', 'realtime', 'communication'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('messages', 'Messages', 'input', 'object[]', {
      description: 'Message history',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Real-time message sync',
      suggestedCategories: ['database-bridge', 'realtime-bridge'],
      group: 'Data',
    }),
    slot('currentUser', 'Current User', 'input', 'object', {
      description: 'Current user info',
      group: 'User',
    }),
    slot('roomId', 'Room ID', 'input', 'string', {
      description: 'Chat room identifier',
      group: 'Config',
    }),
    slot('showTimestamps', 'Show Timestamps', 'input', 'boolean', {
      description: 'Display message timestamps',
      group: 'Display',
      defaultValue: true,
    }),
    slot('showAvatars', 'Show Avatars', 'input', 'boolean', {
      description: 'Display user avatars',
      group: 'Display',
      defaultValue: true,
    }),
    slot('sendMessage', 'Send Message', 'input', 'event', {
      description: 'Programmatically send a message',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('allMessages', 'All Messages', 'output', 'object[]', {
      description: 'All messages in chat',
      group: 'Data',
    }),
    slot('messageCount', 'Message Count', 'output', 'integer', {
      description: 'Total message count',
      group: 'Stats',
    }),
    slot('lastMessage', 'Last Message', 'output', 'object', {
      description: 'Most recent message',
      group: 'Data',
    }),
    slot('typingUsers', 'Typing Users', 'output', 'string[]', {
      description: 'Users currently typing',
      group: 'State',
    }),
    slot('events', 'Chat Events', 'output', 'event', {
      description: 'Events: messageSent, messageReceived, userTyping',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ChatWidget.tsx',
  defaultSize: { width: 350, height: 500 },
  defaultState: { messages: [], showTimestamps: true },
};

// =============================================================================
// COMMENTS WIDGET
// =============================================================================

export const commentsManifest: WidgetManifestV4 = {
  id: 'sn:comments',
  name: 'Comments',
  version: '4.0.0',
  description: 'Threaded comments with replies and reactions.',

  category: 'comments',
  additionalCategories: ['discussion'],
  tags: ['comments', 'discussion', 'replies', 'thread', 'feedback'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('comments', 'Comments', 'input', 'object[]', {
      description: 'Comment data',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Store comments in database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('targetId', 'Target ID', 'input', 'string', {
      description: 'ID of the item being commented on',
      group: 'Config',
    }),
    slot('currentUser', 'Current User', 'input', 'object', {
      description: 'Current user for posting',
      group: 'User',
    }),
    slot('allowReplies', 'Allow Replies', 'input', 'boolean', {
      description: 'Enable threaded replies',
      group: 'Config',
      defaultValue: true,
    }),
    slot('allowReactions', 'Allow Reactions', 'input', 'boolean', {
      description: 'Enable emoji reactions',
      group: 'Config',
      defaultValue: true,
    }),
    slot('sortOrder', 'Sort Order', 'input', 'string', {
      description: 'newest, oldest, or popular',
      group: 'Display',
      defaultValue: 'newest',
    }),

    // OUTPUTS
    slot('allComments', 'All Comments', 'output', 'object[]', {
      description: 'All comments',
      group: 'Data',
    }),
    slot('commentCount', 'Comment Count', 'output', 'integer', {
      description: 'Total comment count',
      group: 'Stats',
    }),
    slot('events', 'Comment Events', 'output', 'event', {
      description: 'Events: commentAdded, replyAdded, reacted, deleted',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/CommentsWidget.tsx',
  defaultSize: { width: 400, height: 500 },
  defaultState: { sortOrder: 'newest', allowReplies: true },
};

// =============================================================================
// USER PROFILE WIDGET
// =============================================================================

export const userProfileManifest: WidgetManifestV4 = {
  id: 'sn:user-profile',
  name: 'User Profile',
  version: '4.0.0',
  description: 'Display user profile with avatar, bio, and stats.',

  category: 'user-profile',
  additionalCategories: ['avatar'],
  tags: ['profile', 'user', 'avatar', 'bio', 'account'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('user', 'User Data', 'input', 'object', {
      description: 'User profile data',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Load/save profile from database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('editable', 'Editable', 'input', 'boolean', {
      description: 'Allow profile editing',
      group: 'Config',
      defaultValue: false,
    }),
    slot('showStats', 'Show Stats', 'input', 'boolean', {
      description: 'Display user statistics',
      group: 'Display',
      defaultValue: true,
    }),
    slot('layout', 'Layout', 'input', 'string', {
      description: 'card, banner, or compact',
      group: 'Display',
      defaultValue: 'card',
    }),

    // OUTPUTS
    slot('userId', 'User ID', 'output', 'string', {
      description: 'The user ID',
      group: 'Data',
    }),
    slot('displayName', 'Display Name', 'output', 'string', {
      description: 'User display name',
      group: 'Data',
    }),
    slot('avatarUrl', 'Avatar URL', 'output', 'url', {
      description: 'Avatar image URL',
      group: 'Data',
    }),
    slot('events', 'Profile Events', 'output', 'event', {
      description: 'Events: profileViewed, profileUpdated, followed',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/UserProfileWidget.tsx',
  defaultSize: { width: 300, height: 350 },
  defaultState: { layout: 'card' },
};

// =============================================================================
// USER LIST WIDGET
// =============================================================================

export const userListManifest: WidgetManifestV4 = {
  id: 'sn:user-list',
  name: 'User List',
  version: '4.0.0',
  description: 'Display a list of users with search and filters.',

  category: 'user-list',
  additionalCategories: ['members'],
  tags: ['users', 'list', 'members', 'people', 'directory'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('users', 'Users', 'input', 'object[]', {
      description: 'Array of user data',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Load users from database',
      suggestedCategories: ['database-bridge'],
      group: 'Data',
    }),
    slot('searchQuery', 'Search Query', 'input', 'string', {
      description: 'Filter users by search',
      group: 'Filter',
    }),
    slot('roleFilter', 'Role Filter', 'input', 'string', {
      description: 'Filter by user role',
      group: 'Filter',
    }),
    slot('showOnlineStatus', 'Show Online Status', 'input', 'boolean', {
      description: 'Display online indicators',
      group: 'Display',
      defaultValue: true,
    }),

    // OUTPUTS
    slot('filteredUsers', 'Filtered Users', 'output', 'object[]', {
      description: 'Users after filtering',
      group: 'Data',
    }),
    slot('selectedUser', 'Selected User', 'output', 'object', {
      description: 'Currently selected user',
      group: 'Selection',
    }),
    slot('userCount', 'User Count', 'output', 'integer', {
      description: 'Total user count',
      group: 'Stats',
    }),
    slot('onlineCount', 'Online Count', 'output', 'integer', {
      description: 'Number of online users',
      group: 'Stats',
    }),
    slot('events', 'List Events', 'output', 'event', {
      description: 'Events: userSelected, userClicked',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/UserListWidget.tsx',
  defaultSize: { width: 300, height: 400 },
  defaultState: { showOnlineStatus: true },
};

// =============================================================================
// REACTION BAR WIDGET
// =============================================================================

export const reactionBarManifest: WidgetManifestV4 = {
  id: 'sn:reaction-bar',
  name: 'Reaction Bar',
  version: '4.0.0',
  description: 'Emoji reactions with counts and user lists.',

  category: 'reactions',
  additionalCategories: ['emoji'],
  tags: ['reactions', 'emoji', 'like', 'heart', 'feedback'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('reactions', 'Reactions', 'input', 'object[]', {
      description: 'Reaction data with counts',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Sync reactions with database',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('targetId', 'Target ID', 'input', 'string', {
      description: 'ID of item being reacted to',
      group: 'Config',
    }),
    slot('currentUser', 'Current User', 'input', 'object', {
      description: 'Current user for reactions',
      group: 'User',
    }),
    slot('allowedEmojis', 'Allowed Emojis', 'input', 'string[]', {
      description: 'Limit available reactions',
      group: 'Config',
      defaultValue: ['👍', '❤️', '😂', '😮', '😢', '😡'],
    }),
    slot('maxReactions', 'Max Reactions', 'input', 'integer', {
      description: 'Max reactions per user',
      group: 'Config',
      defaultValue: 1,
    }),

    // OUTPUTS
    slot('allReactions', 'All Reactions', 'output', 'object[]', {
      description: 'All reactions with counts',
      group: 'Data',
    }),
    slot('totalCount', 'Total Count', 'output', 'integer', {
      description: 'Total reaction count',
      group: 'Stats',
    }),
    slot('userReactions', 'User Reactions', 'output', 'string[]', {
      description: 'Current user reactions',
      group: 'Data',
    }),
    slot('events', 'Reaction Events', 'output', 'event', {
      description: 'Events: reacted, unreacted',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ReactionBarWidget.tsx',
  defaultSize: { width: 250, height: 50 },
  defaultState: { reactions: [] },
};

// =============================================================================
// FOLLOW BUTTON WIDGET
// =============================================================================

export const followButtonManifest: WidgetManifestV4 = {
  id: 'sn:follow-button',
  name: 'Follow Button',
  version: '4.0.0',
  description: 'Follow/unfollow button with follower count.',

  category: 'follow',
  additionalCategories: ['social-action'],
  tags: ['follow', 'subscribe', 'button', 'social'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('targetUserId', 'Target User', 'input', 'string', {
      description: 'User ID to follow',
      required: true,
      group: 'Config',
    }),
    slot('currentUser', 'Current User', 'input', 'object', {
      description: 'Current user info',
      group: 'User',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Persist follow state',
      suggestedCategories: ['database-bridge'],
      group: 'Persistence',
    }),
    slot('showCount', 'Show Count', 'input', 'boolean', {
      description: 'Display follower count',
      group: 'Display',
      defaultValue: true,
    }),

    // OUTPUTS
    slot('isFollowing', 'Is Following', 'output', 'boolean', {
      description: 'Whether currently following',
      group: 'State',
    }),
    slot('followerCount', 'Follower Count', 'output', 'integer', {
      description: 'Number of followers',
      group: 'Stats',
    }),
    slot('events', 'Follow Events', 'output', 'event', {
      description: 'Events: followed, unfollowed',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/FollowButtonWidget.tsx',
  defaultSize: { width: 120, height: 40 },
  defaultState: { showCount: true },
};

// =============================================================================
// SHARE WIDGET
// =============================================================================

export const shareManifest: WidgetManifestV4 = {
  id: 'sn:share',
  name: 'Share',
  version: '4.0.0',
  description: 'Share content to social platforms and copy links.',

  category: 'share',
  additionalCategories: ['social-action'],
  tags: ['share', 'social', 'link', 'copy', 'twitter', 'facebook'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('url', 'URL', 'input', 'url', {
      description: 'URL to share',
      group: 'Content',
    }),
    slot('title', 'Title', 'input', 'string', {
      description: 'Share title/text',
      group: 'Content',
    }),
    slot('image', 'Image', 'input', 'image', {
      description: 'Image for rich preview',
      group: 'Content',
    }),
    slot('platforms', 'Platforms', 'input', 'string[]', {
      description: 'Enabled platforms',
      group: 'Config',
      defaultValue: ['twitter', 'facebook', 'copy'],
    }),
    slot('layout', 'Layout', 'input', 'string', {
      description: 'horizontal, vertical, or icons',
      group: 'Display',
      defaultValue: 'horizontal',
    }),

    // OUTPUTS
    slot('shareUrl', 'Share URL', 'output', 'url', {
      description: 'The shareable URL',
      group: 'Output',
    }),
    slot('events', 'Share Events', 'output', 'event', {
      description: 'Events: shared, copied',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ShareWidget.tsx',
  defaultSize: { width: 200, height: 50 },
  defaultState: { layout: 'horizontal' },
};

// =============================================================================
// NOTIFICATION WIDGET
// =============================================================================

export const notificationManifest: WidgetManifestV4 = {
  id: 'sn:notification',
  name: 'Notifications',
  version: '4.0.0',
  description: 'Notification center with badges and actions.',

  category: 'notification',
  additionalCategories: ['alerts'],
  tags: ['notification', 'alert', 'badge', 'bell', 'updates'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('notifications', 'Notifications', 'input', 'object[]', {
      description: 'Notification data',
      group: 'Data',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Load notifications from database',
      suggestedCategories: ['database-bridge', 'realtime-bridge'],
      group: 'Data',
    }),
    slot('userId', 'User ID', 'input', 'string', {
      description: 'Current user ID',
      group: 'User',
    }),
    slot('markAsRead', 'Mark as Read', 'input', 'event', {
      description: 'Mark notification as read',
      group: 'Actions',
    }),
    slot('clearAll', 'Clear All', 'input', 'trigger', {
      description: 'Clear all notifications',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('allNotifications', 'All Notifications', 'output', 'object[]', {
      description: 'All notifications',
      group: 'Data',
    }),
    slot('unreadCount', 'Unread Count', 'output', 'integer', {
      description: 'Number of unread',
      group: 'Stats',
    }),
    slot('hasUnread', 'Has Unread', 'output', 'boolean', {
      description: 'Whether there are unread',
      group: 'State',
    }),
    slot('events', 'Notification Events', 'output', 'event', {
      description: 'Events: received, clicked, read, cleared',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/NotificationWidget.tsx',
  defaultSize: { width: 350, height: 400 },
  defaultState: { notifications: [] },
};

// =============================================================================
// PRESENCE INDICATOR WIDGET
// =============================================================================

export const presenceIndicatorManifest: WidgetManifestV4 = {
  id: 'sn:presence-indicator',
  name: 'Presence Indicator',
  version: '4.0.0',
  description: 'Show who is online/viewing in real-time.',

  category: 'presence',
  additionalCategories: ['realtime'],
  tags: ['presence', 'online', 'live', 'viewers', 'realtime'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('roomId', 'Room ID', 'input', 'string', {
      description: 'Room/page identifier',
      group: 'Config',
    }),
    slot('database', 'Database', 'input', 'widget_ref', {
      description: 'Real-time presence data',
      suggestedCategories: ['realtime-bridge'],
      group: 'Data',
    }),
    slot('currentUser', 'Current User', 'input', 'object', {
      description: 'Current user info',
      group: 'User',
    }),
    slot('maxAvatars', 'Max Avatars', 'input', 'integer', {
      description: 'Max avatars to show',
      group: 'Display',
      defaultValue: 5,
    }),
    slot('showCount', 'Show Count', 'input', 'boolean', {
      description: 'Show total viewer count',
      group: 'Display',
      defaultValue: true,
    }),

    // OUTPUTS
    slot('onlineUsers', 'Online Users', 'output', 'object[]', {
      description: 'List of online users',
      group: 'Data',
    }),
    slot('onlineCount', 'Online Count', 'output', 'integer', {
      description: 'Number of online users',
      group: 'Stats',
    }),
    slot('events', 'Presence Events', 'output', 'event', {
      description: 'Events: userJoined, userLeft',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/PresenceIndicatorWidget.tsx',
  defaultSize: { width: 200, height: 40 },
  defaultState: { maxAvatars: 5, showCount: true },
};

// =============================================================================
// EXPORT ALL
// =============================================================================

export const socialManifests: WidgetManifestV4[] = [
  chatManifest,
  commentsManifest,
  userProfileManifest,
  userListManifest,
  reactionBarManifest,
  followButtonManifest,
  shareManifest,
  notificationManifest,
  presenceIndicatorManifest,
];

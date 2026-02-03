# Social Events Documentation

StickerNest v2 - Widget Social Events Reference

## Overview

The social event system enables widgets to receive real-time updates about social activity
within StickerNest. All social events are routed through the `SocialEventBridge` and delivered
to widgets via the `EventBus`.

## Event Namespace

All social events use the `social:` prefix. Widgets subscribe to these events using the
standard `API.on()` method.

## Available Events

### Activity Events

#### `social:activity-new`

Fired when new activity is added to any feed.

**Payload:**
```typescript
{
  activity: {
    id: string;
    actorId: string;
    actor: {
      id: string;
      username: string;
      displayName: string | null;
      avatarUrl: string | null;
    };
    verb: string;           // 'published', 'liked', 'followed', 'commented', etc.
    objectType: 'widget' | 'canvas' | 'user' | 'comment';
    objectId: string;
    metadata?: Record<string, unknown>;
    createdAt: string;      // ISO timestamp
  }
}
```

**Example:**
```javascript
API.on('social:activity-new', (payload) => {
  const { activity } = payload;
  console.log(`${activity.actor.username} ${activity.verb} a ${activity.objectType}`);

  // Add to local feed display
  addActivityToFeed(activity);
});
```

---

### Notification Events

#### `social:notification-new`

Fired when the current user receives a new notification.

**Payload:**
```typescript
{
  notification: {
    id: string;
    type: 'follow' | 'like' | 'comment' | 'mention' | 'collaboration' | 'system';
    actor?: {
      id: string;
      username: string;
      displayName: string | null;
      avatarUrl: string | null;
    };
    message: string;
    targetType?: 'widget' | 'canvas' | 'user' | 'comment';
    targetId?: string;
    read: boolean;
    createdAt: string;
  }
}
```

**Example:**
```javascript
API.on('social:notification-new', (payload) => {
  const { notification } = payload;

  // Show toast notification
  showToast({
    title: getNotificationTitle(notification.type),
    message: notification.message,
    avatar: notification.actor?.avatarUrl
  });

  // Update notification badge
  incrementUnreadCount();
});
```

---

### Follow Events

#### `social:follow-new`

Fired when someone follows a user (typically the current user).

**Payload:**
```typescript
{
  followerId: string;     // ID of user who followed
  followedId: string;     // ID of user who was followed
  profile: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
}
```

**Example:**
```javascript
API.on('social:follow-new', (payload) => {
  const { profile } = payload;
  console.log(`${profile.username} started following you!`);

  // Update follower count
  updateFollowerCount(count => count + 1);
});
```

#### `social:follow-removed`

Fired when someone unfollows a user.

**Payload:**
```typescript
{
  followerId: string;     // ID of user who unfollowed
  followedId: string;     // ID of user who was unfollowed
}
```

**Example:**
```javascript
API.on('social:follow-removed', (payload) => {
  // Update follower count
  updateFollowerCount(count => Math.max(0, count - 1));
});
```

---

### Presence Events

#### `social:presence-update`

Fired when a user's cursor position or selection changes on the canvas.

**Payload:**
```typescript
{
  userId: string;
  canvasId: string;
  cursor?: { x: number; y: number };
  selection?: string[];   // Selected widget IDs
  status: 'joined' | 'left' | 'updated';
  timestamp?: number;
}
```

**Example:**
```javascript
API.on('social:presence-update', (payload) => {
  const { userId, cursor, status } = payload;

  if (status === 'updated' && cursor) {
    // Update cursor indicator position
    updateCursorPosition(userId, cursor.x, cursor.y);
  }
});
```

#### `social:presence-joined`

Fired when a user joins the current canvas.

**Payload:**
```typescript
{
  userId: string;
  username: string;
  canvasId: string;
}
```

**Example:**
```javascript
API.on('social:presence-joined', (payload) => {
  const { username } = payload;
  showToast(`${username} joined the canvas`);

  // Add user to online users list
  addOnlineUser(payload.userId);
});
```

#### `social:presence-left`

Fired when a user leaves the current canvas.

**Payload:**
```typescript
{
  userId: string;
  canvasId: string;
}
```

**Example:**
```javascript
API.on('social:presence-left', (payload) => {
  // Remove user from online users list
  removeOnlineUser(payload.userId);

  // Remove their cursor indicator
  removeCursorIndicator(payload.userId);
});
```

---

### Chat Events

#### `social:chat-message`

Fired when a new chat message is received in any room the user is part of.

**Payload:**
```typescript
{
  roomId: string;
  message: {
    id: string;
    content: string;
    senderId: string;
    senderName: string;
    senderAvatar: string | null;
    timestamp: string;
    type?: 'text' | 'emoji' | 'system';
  }
}
```

**Example:**
```javascript
API.on('social:chat-message', (payload) => {
  const { roomId, message } = payload;

  if (currentRoomId === roomId) {
    // Add message to chat display
    appendMessage(message);

    // Scroll to bottom
    scrollToLatestMessage();
  } else {
    // Show unread indicator for other rooms
    markRoomAsUnread(roomId);
  }
});
```

---

### Reaction Events

#### `social:reaction-burst`

Fired when a user sends an emoji reaction burst.

**Payload:**
```typescript
{
  userId: string;
  username: string;
  emojis: string[];       // Array of emoji characters
  position?: { x: number; y: number };
  targetId?: string;      // Widget or canvas ID
  timestamp: number;
}
```

**Example:**
```javascript
API.on('social:reaction-burst', (payload) => {
  const { emojis, position, username } = payload;

  // Animate emojis at position
  emojis.forEach((emoji, i) => {
    setTimeout(() => {
      animateEmoji(emoji, position);
    }, i * 100);
  });
});
```

---

## Subscribing to Events

### Basic Subscription

```javascript
// Subscribe to a specific event
const unsub = API.on('social:activity-new', (payload) => {
  console.log('New activity:', payload.activity);
});

// Unsubscribe when no longer needed
unsub();
```

### Multiple Events

```javascript
// Subscribe to multiple event types
const events = [
  'social:activity-new',
  'social:notification-new',
  'social:follow-new'
];

const unsubscribers = events.map(type =>
  API.on(type, (payload) => {
    handleSocialEvent(type, payload);
  })
);

// Cleanup all subscriptions
function cleanup() {
  unsubscribers.forEach(unsub => unsub());
}
```

### Using Lifecycle Hooks

```javascript
API.onMount((context) => {
  // Set up social event listeners
  const unsub1 = API.on('social:presence-update', handlePresence);
  const unsub2 = API.on('social:chat-message', handleChat);

  // Store for cleanup
  window.__socialUnsubs = [unsub1, unsub2];
});

API.onDestroy(() => {
  // Clean up listeners
  window.__socialUnsubs?.forEach(unsub => unsub());
});
```

---

## Using the Social API

In addition to events, widgets can use the `API.social` namespace to fetch social data:

```javascript
// Get current user
const user = await API.social.getCurrentUser();

// Get activity feed
const activities = await API.social.getActivityFeed('friends', { limit: 20 });

// Check follow status
const isFollowing = await API.social.isFollowing('user-123');

// Get followers
const followers = await API.social.getFollowers();

// Get online users
const onlineUsers = await API.social.getOnlineUsers();

// Get canvas stats
const stats = await API.social.getCanvasStats('canvas-id');
```

See `src/runtime/types/social.types.ts` for complete type definitions.

---

## Event Flow Architecture

```
                     DATA SOURCES
  ┌─────────────────────────────────────────────────┐
  │  Zustand Stores  │  Supabase RT  │  WebSocket   │
  │  ─────────────   │  ───────────  │  ─────────   │
  │  useSocialStore  │  Notifications│  Presence    │
  │  useFeedStore    │  Activities   │  Chat        │
  └────────┬─────────┴───────┬───────┴──────┬───────┘
           │                 │              │
           └─────────────────┼──────────────┘
                             ▼
               ┌─────────────────────────────┐
               │      SocialEventBridge      │
               │                             │
               │  - Subscribes to sources    │
               │  - Normalizes event format  │
               │  - Emits to EventBus        │
               └─────────────┬───────────────┘
                             │
                             ▼
               ┌─────────────────────────────┐
               │          EventBus           │
               │   (social:* namespace)      │
               └─────────────┬───────────────┘
                             │
         ┌───────────────────┼───────────────────┐
         ▼                   ▼                   ▼
   ┌──────────┐       ┌──────────┐       ┌──────────┐
   │   Feed   │       │  Comment │       │ Presence │
   │  Widget  │       │  Widget  │       │  Widget  │
   └──────────┘       └──────────┘       └──────────┘
```

---

## Best Practices

1. **Always unsubscribe** - Clean up event listeners in `onDestroy` to prevent memory leaks.

2. **Debounce presence updates** - Presence events can fire frequently; debounce UI updates.

3. **Handle missing data** - Some payload fields may be null; always provide fallbacks.

4. **Check user context** - Events may fire for any user; verify if the event is relevant.

5. **Use optimistic updates** - For better UX, update UI immediately then reconcile with events.

---

## Related Files

- `src/runtime/SocialEventBridge.ts` - Event bridge implementation
- `src/runtime/types/social.types.ts` - Type definitions
- `src/runtime/WidgetAPI.ts` - Widget API with social namespace
- `src/state/useSocialStore.ts` - Social state management
- `src/state/useFeedStore.ts` - Activity feed state
- `src/state/useNotificationStore.ts` - Notification state

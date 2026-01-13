# StickerNest Social Layer - Implementation Status

> Last updated: 2026-01-13 (Phase 2 Profile Integration Complete)

This document tracks the implementation status of all social features in StickerNest.

---

## Table of Contents

1. [Follow System](#1-follow-system)
2. [Friends Layer](#2-friends-layer)
3. [User Search & Discovery](#3-user-search--discovery)
4. [Canvas Collaboration](#4-canvas-collaboration)
5. [Privacy & Permissions](#5-privacy--permissions)
6. [Notifications & Realtime](#6-notifications--realtime)
7. [Messaging](#7-messaging)
8. [Activity Feed](#8-activity-feed)
9. [Blocking & Moderation](#9-blocking--moderation)
10. [Profile & Presence](#10-profile--presence)

---

## 1. Follow System

### Completed
- [x] Follow/unfollow functionality (`useFollowStore`)
- [x] `FollowButton` component with loading states
- [x] Followers/following counts on profiles
- [x] `FollowersListModal` component
- [x] Database schema (`follows` table)
- [x] RLS policies for follow relationships
- [x] Realtime subscription for follow events (`useFollowRealtime`)
- [x] EventBus integration for widget notifications

### In Progress
- [ ] Follow suggestions algorithm

### Todo
- [ ] "Follow back" prompt when someone follows you
- [ ] Bulk follow/unfollow (e.g., import from other platforms)
- [ ] Follow categories/lists (e.g., "Close Friends", "Creators")

---

## 2. Friends Layer

### Completed
- [x] Friends concept (mutual followers = friends)
- [x] `are_friends()` database function
- [x] `get_friends()` and `get_friend_count()` functions
- [x] `useFriends` hook
- [x] `checkAreFriends()` async utility
- [x] Friend badge in search results
- [x] Friends-only privacy option for invites/DMs
- [x] Friends prioritized in search results
- [x] Performance index for mutual follow lookups
- [x] `FriendsListPanel` component with search and actions
- [x] "You're now friends!" notification (`FriendshipToast`)
- [x] `useFriendshipNotifications` hook for mutual follow detection
- [x] Quick actions for friends (invite to canvas, DM)

### In Progress
- [ ] Friends online indicator

### Todo
- [ ] Friend anniversary notifications
- [ ] Mutual friends display on profiles
- [ ] Friend suggestions based on mutual connections

---

## 3. User Search & Discovery

### Completed
- [x] Username search
- [x] Display name search
- [x] Email search (privacy-respecting)
- [x] `searchUsersEnhanced()` API with relationship info
- [x] `searchUserByEmail()` for exact email lookup
- [x] Privacy-aware search (`search_users_with_privacy` RPC)
- [x] Mock data fallback for local development
- [x] Search results show: verified badge, friend/following/follower status

### Todo
- [ ] Recent searches history
- [ ] Search filters (verified only, creators only, etc.)
- [ ] Trending users section
- [ ] "People you may know" suggestions
- [ ] Search by interests/tags
- [ ] Fuzzy search / typo tolerance

---

## 4. Canvas Collaboration

### Completed
- [x] Canvas collaborators system (`canvas_collaborators` table)
- [x] Role-based permissions (owner, editor, viewer)
- [x] `CanvasPermissionService`
- [x] Canvas invitations (user ID and email-based)
- [x] Invitation tokens for email invites
- [x] `AddCollaboratorPanel` component
- [x] Collaborator button in `CanvasHeader`
- [x] `can_invite_others` permission flag
- [x] Personal message with invitations
- [x] Realtime invitation events (`useInviteRealtime`)
- [x] Pending invitation count badge
- [x] `PendingInvitationsPanel` component (view/accept/decline)

### Todo
- [ ] Collaborator management panel (change roles, remove)
- [ ] Bulk invite friends to canvas
- [ ] Canvas transfer ownership
- [ ] Invitation expiry and auto-cleanup
- [ ] "Request to join" for public canvases
- [ ] Collaborator activity log
- [ ] @mentions in canvas comments

---

## 5. Privacy & Permissions

### Completed
- [x] `user_privacy_settings` table
- [x] `usePrivacySettingsStore` with persistence
- [x] `PrivacySettings` component
- [x] Profile visibility (public, followers_only, private)
- [x] Search by username toggle
- [x] Search by email toggle
- [x] Show in suggestions toggle
- [x] Allow follow requests toggle
- [x] Canvas invite permissions (everyone, friends, followers, following, none)
- [x] DM permissions (everyone, friends, followers, following, none)
- [x] Show follower count toggle
- [x] Show canvas count toggle
- [x] Show activity status toggle
- [x] `can_invite_user_to_canvas()` function
- [x] `can_send_dm_to_user()` function
- [x] `get_user_privacy_settings()` function

### Todo
- [ ] Hide from specific users
- [ ] Incognito/invisible mode
- [ ] Data export (GDPR compliance)
- [ ] Account deletion with data cleanup
- [ ] Two-factor authentication integration
- [ ] Login activity / session management

---

## 6. Notifications & Realtime

### Completed
- [x] `useFollowRealtime` hook (separate channels for followers/following)
- [x] `useNewFollowers` convenience hook
- [x] `useMyFollowActivity` convenience hook
- [x] `useInviteRealtime` hook
- [x] `usePendingInvitationCount` hook
- [x] EventBus integration for widget notifications
- [x] Supabase Realtime subscriptions
- [x] `NotificationCenter` component (bell icon with dropdown)
- [x] "New friend" notification (`FriendshipToast`)
- [x] @mention notification support (`createMentionNotifications`)

### Todo
- [ ] Notification preferences (email, push, in-app)
- [ ] Canvas activity notifications
- [ ] Comment/reply notifications
- [ ] Notification history/archive
- [ ] Mark all as read
- [ ] Push notifications (service worker)
- [ ] Email digest (daily/weekly summary)

---

## 7. Messaging

### Completed
- [x] Database schema for DMs (`dm_conversations`, `dm_messages` tables)
- [x] DM permission checking (`can_send_dm_to_user`)
- [x] Privacy settings for who can DM
- [x] `get_or_create_dm_conversation()` function
- [x] `useDirectMessageStore` - Zustand store for conversations/messages
- [x] `useDirectMessageRealtime` - Realtime subscription for new messages
- [x] `useTypingIndicator` - Broadcast typing status
- [x] `ConversationList` component with unread badges
- [x] `DirectMessagePanel` - Full chat UI with bubbles
- [x] Unread message count per conversation
- [x] Message read receipts
- [x] Typing indicators
- [x] Message deletion (soft delete)

### Todo
- [ ] Image/file attachments
- [ ] Message reactions
- [ ] Message search
- [ ] Group DMs
- [ ] Report message

---

## 8. Activity Feed

### Completed
- [x] Activity feed database schema (from migration 003)
- [x] `ActivityFeedWidget` component

### Todo
- [ ] Feed filtering (all, friends only, following only)
- [ ] Feed item types: follow, canvas created, canvas shared, comment
- [ ] Like/react to feed items
- [ ] Comment on feed items
- [ ] Share to feed
- [ ] Infinite scroll pagination
- [ ] "Catch up" for missed activity
- [ ] Mute specific users from feed

---

## 9. Blocking & Moderation

### Completed
- [x] `is_blocked()` database function
- [x] Block checks in search, invites, DMs
- [x] `blocks` table with reason field
- [x] `useBlockStore` - Zustand store for blocked users
- [x] `BlockUserPanel` component (block with reason)
- [x] Unblock user UI
- [x] Blocked users list with unblock option

### Todo
- [ ] Mute user (hide without blocking)
- [ ] Report user
- [ ] Report content
- [ ] Admin moderation dashboard
- [ ] Auto-moderation (spam detection)
- [ ] Appeal process for blocked accounts

---

## 10. Profile & Presence

### Completed
- [x] User profiles (`profiles` table)
- [x] Extended profiles (`user_profiles` table)
- [x] Avatar support
- [x] Bio field
- [x] Verified badge
- [x] Creator badge
- [x] `ProfileHeader` component
- [x] `UserProfilePage`

### Todo
- [ ] Online/offline presence indicator
- [ ] "Last seen" timestamp
- [ ] Custom profile themes/colors
- [ ] Profile banner image
- [ ] Social links (Twitter, Instagram, etc.)
- [ ] Portfolio/featured canvases
- [ ] Achievements/badges
- [ ] Profile analytics (views, reach)
- [ ] QR code for profile sharing

---

## Database Migrations Summary

| Migration | Description | Status |
|-----------|-------------|--------|
| 003_social_layer.sql | Base social tables (follows, blocks, activity) | Complete |
| 005_social_messaging.sql | Direct messages | Complete |
| 006_canvas_permissions.sql | Canvas collaborators & invitations | Complete |
| 009_user_privacy_settings.sql | Privacy settings table & functions | Complete |
| 010_friends_layer.sql | Friends system (mutual follows) | Complete |

---

## File Structure

```
src/
├── components/
│   ├── canvas/
│   │   ├── AddCollaboratorPanel.tsx    # Invite users to canvas
│   │   └── CanvasHeader.tsx            # Collaborator button
│   ├── public/
│   │   ├── FollowButton.tsx            # Follow/unfollow button
│   │   ├── ProfileHeader.tsx           # Profile display
│   │   └── FollowersListModal.tsx      # Followers/following list
│   ├── settings/
│   │   └── PrivacySettings.tsx         # Privacy controls
│   └── social/
│       ├── UserSearchBar.tsx           # User search input
│       ├── FollowersListModal.tsx      # Followers/following modal
│       ├── FriendsListPanel.tsx        # Friends list with actions
│       ├── PendingInvitationsPanel.tsx # Canvas invitation management
│       ├── FriendshipToast.tsx         # New friend notification
│       ├── NotificationCenter.tsx      # Bell icon dropdown
│       ├── BlockUserPanel.tsx          # Block/unblock users
│       ├── ConversationList.tsx        # DM conversation list
│       ├── DirectMessagePanel.tsx      # Chat UI
│       ├── MentionInput.tsx            # @mention autocomplete input
│       ├── MentionText.tsx             # Render text with mention links
│       └── index.ts                    # Component exports
├── hooks/
│   ├── useFollowRealtime.ts            # Follow event subscriptions
│   ├── useInviteRealtime.ts            # Invitation event subscriptions
│   ├── useFriends.ts                   # Friends management
│   ├── useFriendshipNotifications.ts   # Mutual follow detection
│   ├── useDirectMessageRealtime.ts     # DM realtime updates
│   └── index.ts                        # Hook exports
├── services/
│   ├── api/
│   │   └── search.ts                   # User search API
│   └── permissions/
│       └── CanvasPermissionService.ts  # Canvas permissions
├── utils/
│   └── mentions.ts                     # @mention parsing utilities
└── state/
    ├── useFollowStore.ts               # Follow state
    ├── usePrivacySettingsStore.ts      # Privacy settings state
    ├── useBlockStore.ts                # Block/mute state
    └── useDirectMessageStore.ts        # DM conversations/messages
```

---

## Priority Roadmap

### Phase 1: Core Social ✅
- [x] Follow system
- [x] Friends layer
- [x] User search
- [x] Canvas collaboration
- [x] Privacy settings

### Phase 2: Engagement ✅
- [x] Notification center component
- [x] Friends list UI component
- [x] Pending invitations panel component
- [x] "Now friends" notification component
- [x] Block/mute UI components
- [x] **INTEGRATED: Add "Message" button to ProfileHeader**
- [x] **INTEGRATED: Make follower/following stats clickable**
- [x] **INTEGRATED: Add Block/Report to "More" dropdown**
- [x] **INTEGRATED: Trigger FriendshipToast on mutual follow**
- [x] **INTEGRATED: Add friend badge indicator on profiles**
- [x] **INTEGRATED: Wire up NotificationCenter to navbar with Friends & Invitations panels**

### Phase 3: Communication ✅
- [x] Direct messaging UI
- [x] Conversation list with unread counts
- [x] Typing indicators
- [x] @mentions system (MentionInput, MentionText, utilities)
- [ ] Activity feed improvements

### Phase 4: Discovery
- [ ] Friend suggestions
- [ ] People you may know
- [ ] Trending users

### Phase 5: Safety & Trust
- [ ] Report system
- [ ] Moderation tools
- [ ] Mute user (hide without blocking)

---

## Contributing

When adding social features:

1. **Database first** - Create migration in `supabase/migrations/`
2. **RLS policies** - Always add row-level security
3. **API/Service** - Add to appropriate service file
4. **Hook** - Create React hook for state management
5. **Component** - Build UI component
6. **Tests** - Add Playwright E2E tests
7. **Update this doc** - Mark items complete

---

## Related Documentation

- [Widget Protocol](./WIDGET_PROTOCOL.md) - For social widgets
- [Database Schema](./DATABASE_SCHEMA.md) - Full schema reference
- [API Reference](./API_REFERENCE.md) - API endpoints

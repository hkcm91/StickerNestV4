# StickerNest Social Features Roadmap

> Comprehensive plan to wire up and complete the social layer across canvases, profiles, and widgets.

**Last Updated:** 2026-02-02
**Branch:** `claude/fix-social-features-ZDNAH`

---

## Executive Summary

The social infrastructure is **75% complete** with backend APIs fully implemented. The remaining work is primarily **UI wiring** - connecting existing frontend components to backend endpoints. There are also a few missing backend endpoints and one missing Zustand store.

### Status Overview

| Category | Backend | Frontend Store | UI Component | Wired? |
|----------|---------|----------------|--------------|--------|
| Follow/Unfollow | ✅ | ✅ | ✅ | ✅ |
| Follow Requests | ✅ | ❌ | ✅ | ❌ |
| Comments | ✅ | ❌ | ✅ | ❌ |
| Privacy Settings | ✅ | ❌ | ✅ | ❌ |
| Block/Unblock | ✅ | ✅ | ✅ | ⚠️ Partial |
| Profile Likes | ❌ | ❌ | ✅ | ❌ |
| Chat System | ✅ | ❌ | ✅ | ❌ |
| Canvas Feed | ❌ | ⚠️ | ✅ | ❌ |
| Notifications | ✅ | ✅ | ✅ | ✅ |
| Activity Feed | ✅ | ✅ | ✅ | ✅ |
| Presence | ✅ | ✅ | ⚠️ | ⚠️ Partial |

---

## Phase 1: Critical UI Wiring (Priority: HIGH)

### 1.1 Follow Request System

**Problem:** UI panel exists but doesn't call any APIs.

**Files:**
- `src/components/social/FollowRequestPanel.tsx` (lines 120, 168, 192, 216)
- `server/controllers/social.controller.ts` (backend exists)

**Tasks:**

#### 1.1.1 Create Follow Request Service
- [ ] Create `src/services/social/FollowRequestService.ts`
  - [ ] `getIncomingRequests()` - fetch pending incoming requests
  - [ ] `getOutgoingRequests()` - fetch pending outgoing requests
  - [ ] `acceptRequest(requestId: string)` - accept incoming request
  - [ ] `declineRequest(requestId: string)` - decline incoming request
  - [ ] `cancelRequest(requestId: string)` - cancel outgoing request

#### 1.1.2 Create Follow Request Store
- [ ] Create `src/state/useFollowRequestStore.ts`
  - [ ] State: `incomingRequests`, `outgoingRequests`, `isLoading`, `error`
  - [ ] Actions: `loadRequests()`, `accept()`, `decline()`, `cancel()`
  - [ ] Optimistic updates for instant UI feedback

#### 1.1.3 Wire FollowRequestPanel
- [ ] Replace line 120 TODO with `FollowRequestService.getIncomingRequests()`
- [ ] Replace line 168 TODO with `FollowRequestService.acceptRequest()`
- [ ] Replace line 192 TODO with `FollowRequestService.declineRequest()`
- [ ] Replace line 216 TODO with `FollowRequestService.cancelRequest()`
- [ ] Add real-time updates via Supabase subscription

#### 1.1.4 Add Backend Endpoints (if missing)
- [ ] Verify `GET /api/social/follow-requests/incoming` exists
- [ ] Verify `GET /api/social/follow-requests/outgoing` exists
- [ ] Verify `POST /api/social/follow-requests/:id/accept` exists
- [ ] Verify `POST /api/social/follow-requests/:id/decline` exists
- [ ] Verify `DELETE /api/social/follow-requests/:id` exists

**Acceptance Criteria:**
- User can see pending follow requests
- User can accept/decline incoming requests
- User can cancel outgoing requests
- UI updates optimistically with proper error rollback

---

### 1.2 Comments System

**Problem:** UI panel exists but doesn't persist comments to database.

**Files:**
- `src/components/social/CommentsPanel.tsx` (line 134)
- `server/controllers/social.controller.ts`

**Tasks:**

#### 1.2.1 Create Comments Service
- [ ] Create `src/services/social/CommentsService.ts`
  - [ ] `getComments(targetType, targetId, options)` - paginated fetch
  - [ ] `createComment(targetType, targetId, content, parentId?)` - new comment
  - [ ] `updateComment(commentId, content)` - edit comment
  - [ ] `deleteComment(commentId)` - delete comment
  - [ ] `likeComment(commentId)` - toggle like
  - [ ] `getReplies(commentId)` - fetch nested replies

#### 1.2.2 Create Comments Store
- [ ] Create `src/state/useCommentsStore.ts`
  - [ ] State: `comments`, `isLoading`, `hasMore`, `targetType`, `targetId`
  - [ ] Actions: `loadComments()`, `addComment()`, `editComment()`, `deleteComment()`, `toggleLike()`
  - [ ] Support for threaded/nested comments

#### 1.2.3 Wire CommentsPanel
- [ ] Replace line 134 TODO with `CommentsService.getComments()`
- [ ] Wire `handleSubmit` to `CommentsService.createComment()`
- [ ] Wire `handleEdit` to `CommentsService.updateComment()`
- [ ] Wire `handleDelete` to `CommentsService.deleteComment()`
- [ ] Wire `handleLike` to `CommentsService.likeComment()`

#### 1.2.4 Add Backend Endpoints (verify/create)
- [ ] `GET /api/social/comments/:targetType/:targetId`
- [ ] `POST /api/social/comments/:targetType/:targetId`
- [ ] `PUT /api/social/comments/:commentId`
- [ ] `DELETE /api/social/comments/:commentId`
- [ ] `POST /api/social/comments/:commentId/like`

#### 1.2.5 Real-time Updates
- [ ] Subscribe to Supabase `comments` table for live updates
- [ ] Emit `social:comment-new` event via SocialEventBridge

**Acceptance Criteria:**
- Users can add comments on canvases, widgets, and activities
- Comments persist to database
- Nested replies work correctly
- Likes are tracked and displayed
- Real-time updates when others comment

---

### 1.3 Privacy Settings

**Problem:** UI panel exists but doesn't persist settings.

**Files:**
- `src/components/social/PrivacySettingsPanel.tsx` (line 143)
- `server/controllers/social.controller.ts`

**Tasks:**

#### 1.3.1 Create Privacy Settings Service
- [ ] Create `src/services/social/PrivacySettingsService.ts`
  - [ ] `getSettings()` - fetch current privacy settings
  - [ ] `updateSettings(settings)` - save settings

#### 1.3.2 Wire PrivacySettingsPanel
- [ ] Load initial settings from API on panel open
- [ ] Replace line 143 TODO with `PrivacySettingsService.updateSettings()`
- [ ] Add loading state while fetching
- [ ] Add error handling with toast notifications

#### 1.3.3 Add Backend Endpoint (verify/create)
- [ ] `GET /api/user/privacy-settings`
- [ ] `PUT /api/user/privacy-settings`

#### 1.3.4 Enforce Privacy Rules
- [ ] Update profile fetching to respect `profileVisibility`
- [ ] Update follow system to respect `allowFollowRequests`
- [ ] Update DM system to respect `allowDMs` setting
- [ ] Update canvas invites to respect `allowCanvasInvites`

**Acceptance Criteria:**
- Users can configure all privacy settings
- Settings persist to database
- Privacy rules are enforced across the app

---

### 1.4 Profile Likes

**Problem:** Like button exists but doesn't persist to database.

**Files:**
- `src/pages/public/PublicProfilePage.tsx` (line 98)

**Tasks:**

#### 1.4.1 Add Like Endpoints
- [ ] `POST /api/social/canvases/:canvasId/like`
- [ ] `DELETE /api/social/canvases/:canvasId/like`
- [ ] `GET /api/social/canvases/:canvasId/likes` (count + current user status)

#### 1.4.2 Create Likes Service
- [ ] Create `src/services/social/LikesService.ts`
  - [ ] `likeCanvas(canvasId)` - like a canvas
  - [ ] `unlikeCanvas(canvasId)` - unlike a canvas
  - [ ] `getLikeStatus(canvasId)` - check if liked

#### 1.4.3 Wire PublicProfilePage
- [ ] Replace line 98 TODO with `LikesService.likeCanvas()` / `unlikeCanvas()`
- [ ] Fetch initial like status when loading canvases
- [ ] Add optimistic updates

#### 1.4.4 Create Activity on Like
- [ ] Backend should create activity entry when liking
- [ ] Backend should create notification for canvas owner

**Acceptance Criteria:**
- Users can like/unlike canvases
- Likes persist to database
- Like counts update in real-time
- Activity created for likes

---

## Phase 2: Chat System Completion (Priority: HIGH)

### 2.1 Create Chat Store

**Problem:** Backend complete, but no Zustand store exists.

**Files:**
- `server/controllers/social.controller.ts` (lines 630-1097 - full chat API)
- Missing: `src/state/useChatStore.ts`

**Tasks:**

#### 2.1.1 Create Chat Store
- [ ] Create `src/state/useChatStore.ts`
  ```typescript
  interface ChatState {
    rooms: ChatRoom[];
    activeRoomId: string | null;
    messages: Map<string, ChatMessage[]>;
    isLoading: boolean;
    error: string | null;
    typingUsers: Map<string, string[]>;
  }
  ```
  - [ ] Actions: `loadRooms()`, `loadMessages()`, `sendMessage()`, `editMessage()`, `deleteMessage()`
  - [ ] Actions: `createRoom()`, `addReaction()`, `removeReaction()`
  - [ ] WebSocket integration for real-time messages

#### 2.1.2 Create Chat Service
- [ ] Create `src/services/social/ChatService.ts` (may partially exist)
  - [ ] `getRooms()` - list chat rooms
  - [ ] `getMessages(roomId, options)` - paginated messages
  - [ ] `sendMessage(roomId, content, options)` - send message
  - [ ] `editMessage(roomId, messageId, content)` - edit message
  - [ ] `deleteMessage(roomId, messageId)` - delete message
  - [ ] `createRoom(type, memberIds, name?)` - create room
  - [ ] `addReaction(roomId, messageId, emoji)` - add reaction
  - [ ] `removeReaction(roomId, messageId, emoji)` - remove reaction

#### 2.1.3 Wire DirectMessagePanel
- [ ] Connect `DirectMessagePanel.tsx` to useChatStore
- [ ] Implement message list rendering
- [ ] Implement message input and sending
- [ ] Implement typing indicators
- [ ] Implement reactions UI

#### 2.1.4 WebSocket Integration
- [ ] Create WebSocket connection for chat
- [ ] Handle `message:new`, `message:edit`, `message:delete` events
- [ ] Handle `typing:start`, `typing:stop` events
- [ ] Handle `reaction:add`, `reaction:remove` events

**Acceptance Criteria:**
- Users can view and send direct messages
- Messages persist to database
- Real-time message delivery via WebSocket
- Typing indicators work
- Reactions work

---

## Phase 3: Backend Gaps (Priority: MEDIUM)

### 3.1 Canvas-Specific Feed Endpoint

**Problem:** `FeedService.ts` line 104 - falls back to global feed.

**Files:**
- `src/services/social/FeedService.ts` (line 104)
- `server/controllers/social.controller.ts`

**Tasks:**

#### 3.1.1 Add Canvas Feed Endpoint
- [ ] Add `GET /api/social/feed/canvas/:canvasId` to backend
- [ ] Return activities where `object_type = 'canvas'` AND `object_id = canvasId`
- [ ] Include: comments, likes, forks, collaborator joins

#### 3.1.2 Update FeedService
- [ ] Update `getCanvasFeed()` to call new endpoint
- [ ] Remove client-side filtering workaround

#### 3.1.3 Wire to Canvas UI
- [ ] Add activity feed tab/panel to canvas view
- [ ] Subscribe to real-time canvas activity updates

**Acceptance Criteria:**
- Canvas pages show dedicated activity feed
- Feed updates in real-time

---

### 3.2 Search Endpoints

**Problem:** No search functionality for canvases, widgets, or users.

**Tasks:**

#### 3.2.1 Add Search Endpoints
- [ ] `GET /api/search/canvases?q=...` - search canvases by name/description
- [ ] `GET /api/search/widgets?q=...` - search widgets by name/type
- [ ] `GET /api/search/users?q=...` - search users by username/display name
- [ ] `GET /api/search?q=...` - unified search across all types

#### 3.2.2 Create Search Service
- [ ] Create `src/services/SearchService.ts`
  - [ ] `searchCanvases(query, options)` - search canvases
  - [ ] `searchWidgets(query, options)` - search widgets
  - [ ] `searchUsers(query, options)` - search users
  - [ ] `searchAll(query)` - unified search

#### 3.2.3 Create Search Store
- [ ] Create `src/state/useSearchStore.ts`
  - [ ] State: `results`, `query`, `isLoading`, `filters`
  - [ ] Actions: `search()`, `setFilter()`, `clearResults()`

#### 3.2.4 Create Search UI
- [ ] Create `src/components/search/SearchBar.tsx`
- [ ] Create `src/components/search/SearchResults.tsx`
- [ ] Create `src/pages/SearchPage.tsx`
- [ ] Add search to header/navigation

**Acceptance Criteria:**
- Users can search for canvases, widgets, and users
- Results are relevant and paginated
- Search respects privacy settings

---

## Phase 4: Block System Enhancement (Priority: MEDIUM)

### 4.1 Complete Block Panel Wiring

**Problem:** Panel uses store but store may have incomplete API integration.

**Files:**
- `src/components/social/BlockUserPanel.tsx`
- `src/state/useBlockStore.ts`

**Tasks:**

#### 4.1.1 Verify Block Store API Integration
- [ ] Confirm `blockUser()` calls backend API
- [ ] Confirm `unblockUser()` calls backend API
- [ ] Confirm `loadBlockedUsers()` calls backend API
- [ ] Add error handling for API failures

#### 4.1.2 Enforce Blocking Rules
- [ ] Hide blocked users from search results
- [ ] Hide blocked users from activity feeds
- [ ] Prevent blocked users from viewing profile
- [ ] Prevent blocked users from sending messages
- [ ] Prevent blocked users from commenting

#### 4.1.3 Add Blocking Notifications
- [ ] Show toast when user is blocked/unblocked
- [ ] Add blocking reason to backend storage

**Acceptance Criteria:**
- Users can block/unblock other users
- Blocked users cannot interact with blocker
- Block reasons are stored (for moderation)

---

## Phase 5: Real-time & Presence (Priority: MEDIUM)

### 5.1 WebSocket Presence Completion

**Problem:** Infrastructure exists but not fully wired.

**Files:**
- `src/runtime/PresenceManager.ts`
- `src/state/usePresenceStore.ts`

**Tasks:**

#### 5.1.1 Wire Presence to Canvas
- [ ] Connect `PresenceManager` to canvas view
- [ ] Send cursor position updates via WebSocket
- [ ] Send selection updates via WebSocket
- [ ] Render `RemoteCursors` component

#### 5.1.2 Add Activity Status
- [ ] Show online/offline status on profiles
- [ ] Show online status in chat
- [ ] Respect `showActivityStatus` privacy setting

#### 5.1.3 Multi-tab Synchronization
- [ ] Use SharedWorker or BroadcastChannel for cross-tab sync
- [ ] Prevent duplicate WebSocket connections

**Acceptance Criteria:**
- Users see collaborator cursors in real-time
- Online status is visible
- Works across multiple tabs

---

## Phase 6: Widget Social Integration (Priority: LOW)

### 6.1 Social Widget API

**Problem:** Widgets need to interact with social layer.

**Files:**
- `src/runtime/WidgetAPI.ts`
- `src/runtime/SocialEventBridge.ts`

**Tasks:**

#### 6.1.1 Expand WidgetAPI Social Methods
- [ ] `API.social.getCurrentUser()` - get current user info
- [ ] `API.social.getFollowers()` - get user's followers
- [ ] `API.social.getFollowing()` - get user's following
- [ ] `API.social.isFollowing(userId)` - check follow status
- [ ] `API.social.getActivityFeed(type)` - get activity feed

#### 6.1.2 Add Social Event Subscriptions
- [ ] Document available social events for widget developers
- [ ] Add type definitions for social event payloads
- [ ] Create example widget using social events

**Acceptance Criteria:**
- Widgets can access social data via WidgetAPI
- Widgets can subscribe to social events
- Documentation exists for widget developers

---

## Phase 7: Testing & Quality (Priority: ONGOING)

### 7.1 Unit Tests

**Tasks:**
- [ ] Test `FollowRequestService`
- [ ] Test `CommentsService`
- [ ] Test `PrivacySettingsService`
- [ ] Test `ChatService`
- [ ] Test `LikesService`
- [ ] Test `SearchService`
- [ ] Test all new Zustand stores

### 7.2 Integration Tests

**Tasks:**
- [ ] Test follow request flow end-to-end
- [ ] Test comment creation and display
- [ ] Test privacy settings enforcement
- [ ] Test chat message delivery
- [ ] Test search functionality
- [ ] Test blocking behavior

### 7.3 Performance Testing

**Tasks:**
- [ ] Test activity feed pagination
- [ ] Test chat room with many messages
- [ ] Test canvas with many collaborators
- [ ] Optimize WebSocket reconnection logic

---

## File Reference

### Services to Create
| File | Purpose |
|------|---------|
| `src/services/social/FollowRequestService.ts` | Follow request operations |
| `src/services/social/CommentsService.ts` | Comment CRUD operations |
| `src/services/social/PrivacySettingsService.ts` | Privacy settings |
| `src/services/social/LikesService.ts` | Like/unlike operations |
| `src/services/SearchService.ts` | Search across entities |

### Stores to Create
| File | Purpose |
|------|---------|
| `src/state/useFollowRequestStore.ts` | Follow request state |
| `src/state/useCommentsStore.ts` | Comments state |
| `src/state/useChatStore.ts` | Chat state |
| `src/state/useSearchStore.ts` | Search state |

### Components to Wire
| File | TODOs |
|------|-------|
| `src/components/social/FollowRequestPanel.tsx` | Lines 120, 168, 192, 216 |
| `src/components/social/CommentsPanel.tsx` | Line 134 |
| `src/components/social/PrivacySettingsPanel.tsx` | Line 143 |
| `src/pages/public/PublicProfilePage.tsx` | Line 98 |
| `src/services/social/FeedService.ts` | Line 104 |

### Backend Endpoints to Verify/Add
| Endpoint | Status |
|----------|--------|
| `GET /api/social/follow-requests/incoming` | Verify |
| `GET /api/social/follow-requests/outgoing` | Verify |
| `POST /api/social/follow-requests/:id/accept` | Verify |
| `POST /api/social/follow-requests/:id/decline` | Verify |
| `DELETE /api/social/follow-requests/:id` | Verify |
| `GET /api/social/comments/:targetType/:targetId` | Verify |
| `POST /api/social/comments/:targetType/:targetId` | Verify |
| `PUT /api/social/comments/:commentId` | Verify |
| `DELETE /api/social/comments/:commentId` | Verify |
| `POST /api/social/comments/:commentId/like` | Create |
| `GET /api/user/privacy-settings` | Verify |
| `PUT /api/user/privacy-settings` | Verify |
| `POST /api/social/canvases/:canvasId/like` | Create |
| `DELETE /api/social/canvases/:canvasId/like` | Create |
| `GET /api/social/feed/canvas/:canvasId` | Create |
| `GET /api/search/canvases` | Create |
| `GET /api/search/widgets` | Create |
| `GET /api/search/users` | Create |

---

## Timeline Estimate

| Phase | Scope | Complexity |
|-------|-------|------------|
| Phase 1 | Critical UI Wiring | Low-Medium |
| Phase 2 | Chat System | Medium |
| Phase 3 | Backend Gaps | Medium |
| Phase 4 | Block System | Low |
| Phase 5 | Presence | Medium |
| Phase 6 | Widget Integration | Low |
| Phase 7 | Testing | Ongoing |

---

## Dependencies

```
Phase 1 (UI Wiring)
  └── No dependencies, can start immediately

Phase 2 (Chat)
  └── No dependencies, can run parallel to Phase 1

Phase 3 (Backend Gaps)
  └── Should complete after Phase 1 & 2 for consistency

Phase 4 (Block System)
  └── Depends on Phase 1.3 (Privacy Settings)

Phase 5 (Presence)
  └── Depends on Phase 2 (WebSocket infrastructure)

Phase 6 (Widget Integration)
  └── Depends on Phase 1-5 being stable

Phase 7 (Testing)
  └── Runs parallel to all phases
```

---

## Notes

1. **Optimistic Updates:** All UI wiring should implement optimistic updates for instant feedback, with rollback on API error.

2. **Error Handling:** Every API call needs proper error handling with user-facing error messages.

3. **Real-time:** Leverage Supabase Realtime subscriptions for live updates wherever possible.

4. **Privacy:** All features must respect user privacy settings. Always check privacy before exposing data.

5. **Dev Mode:** Maintain local dev mode support with mock data for offline development.

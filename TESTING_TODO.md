# StickerNest V3 - Testing Remediation Plan

> Generated: 2026-01-09
> Current Coverage: ~2.5%
> Target Coverage: 70%

---

## Quick Reference

| Priority | Test Files | Estimated Hours |
|----------|------------|-----------------|
| Critical | 20 | 80-100 hrs |
| High | 25 | 100-130 hrs |
| Medium | 35 | 120-150 hrs |
| Low | 28 | 80-100 hrs |
| **Total** | **108** | **380-480 hrs** |

---

## Existing Test Infrastructure

### Test Frameworks
- **Unit/Integration**: Vitest (vitest.config.ts)
- **E2E**: Playwright (playwright.config.ts)
- **Coverage**: V8 provider

### Available Test Helpers

```typescript
// Server helpers: server/tests/utils/test-helpers.ts
import {
  generateTestAccessToken,
  generateTestRefreshToken,
  createTestUser,
  createTestCanvas,
  createTestWidgetInstance,
  hashPassword
} from '../utils/test-helpers';

// Pipeline helpers: tests/helpers/pipeline-test-helpers.ts
import {
  navigateToApp,
  getWidgetContainer,
  countWidgetsOnCanvas,
  clearLocalStorage,
  getCanvasState
} from '../helpers/pipeline-test-helpers';

// DB Mocks: server/tests/mocks/db.mock.ts
import { mockPrismaClient } from '../mocks/db.mock';
```

### Test Commands
```bash
npm run test:unit          # Run Vitest
npm run test:unit:coverage # Run with coverage
npm run test               # Run Playwright E2E
npm run test:all           # Run all tests
```

---

## Critical Priority Tests

### CRIT-001: Widget Sandbox Host Tests
> File to create: `src/runtime/__tests__/WidgetSandboxHost.test.ts`
> Source: `src/runtime/WidgetSandboxHost.ts` (1,341 lines)
> Effort: 8-10 hrs

- [ ] **Iframe Creation & Security**
  - [ ] Creates iframe with correct sandbox attributes
  - [ ] Sets correct CSP headers
  - [ ] Isolates widget from parent DOM
  - [ ] Handles iframe load failures gracefully

- [ ] **Message Passing**
  - [ ] Sends INIT message on mount
  - [ ] Receives and validates widget messages
  - [ ] Rejects messages from unknown origins
  - [ ] Handles malformed message payloads
  - [ ] Enforces message size limits

- [ ] **Lifecycle Management**
  - [ ] Mount completes before ready state
  - [ ] Unmount sends DESTROY message
  - [ ] Handles unmount during mount (race condition)
  - [ ] Cleans up event listeners on unmount
  - [ ] Handles widget crash/unresponsive

- [ ] **State Management**
  - [ ] Saves widget state on STATE_PATCH
  - [ ] Restores state on remount
  - [ ] Validates state shape before saving
  - [ ] Handles localStorage quota exceeded

```typescript
// Example test structure
describe('WidgetSandboxHost', () => {
  let sandbox: WidgetSandboxHost;
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    sandbox?.unmount();
    container.remove();
  });

  describe('iframe security', () => {
    it('should create iframe with sandbox attributes', async () => {
      sandbox = new WidgetSandboxHost(mockManifest, mockInstance);
      await sandbox.mount(container);

      const iframe = container.querySelector('iframe');
      expect(iframe?.sandbox.contains('allow-scripts')).toBe(true);
      expect(iframe?.sandbox.contains('allow-same-origin')).toBe(false);
    });
  });
});
```

---

### CRIT-002: Permission Manager Tests
> File to create: `src/runtime/__tests__/PermissionManager.test.ts`
> Source: `src/runtime/PermissionManager.ts` (1,074 lines)
> Effort: 6-8 hrs

- [ ] **Permission Checking**
  - [ ] Grants permissions declared in manifest
  - [ ] Denies undeclared permissions
  - [ ] Handles wildcard permissions correctly
  - [ ] Validates permission format

- [ ] **Capability Levels**
  - [ ] Enforces SANDBOXED restrictions
  - [ ] Enforces STANDARD permissions
  - [ ] Enforces TRUSTED permissions
  - [ ] Handles capability escalation attempts

- [ ] **Runtime Permission Requests**
  - [ ] Prompts user for sensitive permissions
  - [ ] Remembers user decisions
  - [ ] Revokes permissions on demand
  - [ ] Times out unanswered prompts

- [ ] **Permission Inheritance**
  - [ ] Child widgets inherit parent permissions
  - [ ] Child cannot exceed parent permissions
  - [ ] Handles circular permission chains

---

### CRIT-003: Canvas Runtime Tests
> File to create: `src/runtime/__tests__/CanvasRuntime.test.ts`
> Source: `src/runtime/CanvasRuntime.ts` (800 lines)
> Effort: 6-8 hrs

- [ ] **Widget Mounting**
  - [ ] Mounts widgets in correct order
  - [ ] Handles mount failures gracefully
  - [ ] Retries failed mounts (circuit breaker)
  - [ ] Tracks mounted widget count

- [ ] **Widget Communication**
  - [ ] Routes messages between widgets
  - [ ] Enforces message scoping (broadcast vs direct)
  - [ ] Handles widget-to-canvas messages
  - [ ] Queues messages during mount

- [ ] **Lifecycle Coordination**
  - [ ] Pauses widgets on canvas blur
  - [ ] Resumes widgets on canvas focus
  - [ ] Destroys all widgets on canvas close
  - [ ] Handles partial destruction failures

- [ ] **Performance**
  - [ ] Batches widget updates
  - [ ] Throttles high-frequency messages
  - [ ] Cleans up memory on widget removal

---

### CRIT-004: Enhanced AI Generator Tests
> File to create: `src/services/__tests__/enhancedAIGenerator.test.ts`
> Source: `src/services/enhancedAIGenerator.ts` (1,471 lines)
> Effort: 8-10 hrs

- [ ] **Prompt Building**
  - [ ] Constructs valid prompts from user input
  - [ ] Handles empty/null inputs
  - [ ] Sanitizes user input for injection
  - [ ] Respects prompt length limits

- [ ] **Image Analysis**
  - [ ] Extracts features from uploaded images
  - [ ] Handles unsupported image formats
  - [ ] Times out on slow analysis
  - [ ] Returns fallback on analysis failure

- [ ] **Style Gallery**
  - [ ] Loads style presets correctly
  - [ ] Applies style modifiers to prompts
  - [ ] Combines multiple styles
  - [ ] Validates style compatibility

- [ ] **Generation Pipeline**
  - [ ] Calls AI provider with correct params
  - [ ] Handles rate limiting (429 responses)
  - [ ] Retries transient failures
  - [ ] Streams partial results when available

- [ ] **Refinement**
  - [ ] Applies refinement iterations
  - [ ] Preserves original intent through refinements
  - [ ] Stops refinement on quality threshold
  - [ ] Handles refinement loops

---

### CRIT-005: Widget Template Engine Tests
> File to create: `src/services/__tests__/widgetTemplateEngine.test.ts`
> Source: `src/services/widgetTemplateEngine.ts` (1,013 lines)
> Effort: 6-8 hrs

- [ ] **Template Parsing**
  - [ ] Parses valid widget templates
  - [ ] Reports syntax errors with line numbers
  - [ ] Handles nested templates
  - [ ] Validates template schema

- [ ] **Variable Substitution**
  - [ ] Substitutes simple variables
  - [ ] Handles missing variables gracefully
  - [ ] Escapes HTML in substitutions (XSS prevention)
  - [ ] Supports nested object paths

- [ ] **Conditional Rendering**
  - [ ] Evaluates if/else conditions
  - [ ] Handles complex boolean expressions
  - [ ] Short-circuits evaluation correctly

- [ ] **Loop Rendering**
  - [ ] Iterates over arrays
  - [ ] Provides loop index/first/last helpers
  - [ ] Handles empty arrays
  - [ ] Limits iteration count (DoS prevention)

---

### CRIT-006: Canvas Keyboard Shortcuts Tests
> File to create: `src/hooks/__tests__/useCanvasKeyboardShortcuts.test.ts`
> Source: `src/hooks/useCanvasKeyboardShortcuts.ts` (588 lines)
> Effort: 4-6 hrs

- [ ] **Basic Shortcuts**
  - [ ] Ctrl+Z triggers undo
  - [ ] Ctrl+Y / Ctrl+Shift+Z triggers redo
  - [ ] Ctrl+A selects all widgets
  - [ ] Delete/Backspace removes selected
  - [ ] Escape deselects all

- [ ] **Navigation Shortcuts**
  - [ ] Arrow keys move selection
  - [ ] Shift+Arrow keys resize selection
  - [ ] Space+drag pans canvas
  - [ ] +/- zooms canvas

- [ ] **Mode Shortcuts**
  - [ ] Tab cycles through modes
  - [ ] Number keys switch to specific modes
  - [ ] Modifier keys temporarily change mode

- [ ] **Conflict Handling**
  - [ ] Doesn't trigger when input focused
  - [ ] Respects disabled state
  - [ ] Handles modifier key combinations
  - [ ] Prevents browser defaults correctly

```typescript
// Example test
describe('useCanvasKeyboardShortcuts', () => {
  const mockUndo = vi.fn();
  const mockRedo = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should trigger undo on Ctrl+Z', () => {
    renderHook(() => useCanvasKeyboardShortcuts({ onUndo: mockUndo }));

    fireEvent.keyDown(document, { key: 'z', ctrlKey: true });

    expect(mockUndo).toHaveBeenCalledTimes(1);
  });

  it('should not trigger when input is focused', () => {
    renderHook(() => useCanvasKeyboardShortcuts({ onUndo: mockUndo }));

    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();

    fireEvent.keyDown(input, { key: 'z', ctrlKey: true });

    expect(mockUndo).not.toHaveBeenCalled();
  });
});
```

---

### CRIT-007: Canvas Gestures Tests
> File to create: `src/hooks/__tests__/useCanvasGestures.test.ts`
> Source: `src/hooks/useCanvasGestures.ts` (511 lines)
> Effort: 4-6 hrs

- [ ] **Pan Gestures**
  - [ ] Single finger drag pans canvas
  - [ ] Respects pan boundaries
  - [ ] Applies momentum on release
  - [ ] Stops momentum on new touch

- [ ] **Zoom Gestures**
  - [ ] Pinch zooms canvas
  - [ ] Zooms toward pinch center
  - [ ] Respects min/max zoom levels
  - [ ] Double-tap toggles zoom

- [ ] **Selection Gestures**
  - [ ] Tap selects widget
  - [ ] Long press shows context menu
  - [ ] Drag creates selection box
  - [ ] Multi-touch doesn't accidentally select

- [ ] **Edge Cases**
  - [ ] Handles interrupted gestures
  - [ ] Recovers from lost touch points
  - [ ] Distinguishes scroll from pan
  - [ ] Works with stylus input

---

### CRIT-008: Design Tool Events Tests
> File to create: `src/hooks/__tests__/useDesignToolEvents.test.ts`
> Source: `src/hooks/useDesignToolEvents.ts` (576 lines)
> Effort: 4-6 hrs

- [ ] **Tool Selection**
  - [ ] Switches between tools correctly
  - [ ] Maintains tool state across switches
  - [ ] Resets tool on escape

- [ ] **Drawing Events**
  - [ ] Captures mouse/touch start
  - [ ] Tracks movement during draw
  - [ ] Finalizes on mouse/touch end
  - [ ] Handles draw cancellation

- [ ] **Style Application**
  - [ ] Applies fill color
  - [ ] Applies stroke color and width
  - [ ] Applies opacity
  - [ ] Sanitizes SVG input (XSS test)

- [ ] **History Integration**
  - [ ] Records tool actions for undo
  - [ ] Batches rapid changes
  - [ ] Handles undo during active tool use

---

### CRIT-009: Library Store Tests
> File to create: `src/state/__tests__/useLibraryStore.test.ts`
> Source: `src/state/useLibraryStore.ts` (873 lines)
> Effort: 5-6 hrs

- [ ] **Widget Library**
  - [ ] Loads widget definitions
  - [ ] Filters by category
  - [ ] Searches by name/tags
  - [ ] Sorts by various criteria

- [ ] **Sticker Library**
  - [ ] Loads user stickers
  - [ ] Loads shared stickers
  - [ ] Handles pagination
  - [ ] Caches loaded items

- [ ] **Favorites**
  - [ ] Adds item to favorites
  - [ ] Removes item from favorites
  - [ ] Persists favorites across sessions
  - [ ] Syncs favorites across devices

- [ ] **Recent Items**
  - [ ] Tracks recently used items
  - [ ] Limits recent list size
  - [ ] Orders by recency

---

### CRIT-010: Canvas Extended Store Tests
> File to create: `src/state/__tests__/useCanvasExtendedStore.test.ts`
> Source: `src/state/useCanvasExtendedStore.ts` (847 lines)
> Effort: 5-6 hrs

- [ ] **Layer Management**
  - [ ] Creates new layers
  - [ ] Reorders layers
  - [ ] Toggles layer visibility
  - [ ] Locks/unlocks layers

- [ ] **Grouping**
  - [ ] Groups selected widgets
  - [ ] Ungroups widgets
  - [ ] Moves group as unit
  - [ ] Resizes group proportionally

- [ ] **Locking**
  - [ ] Locks widget position
  - [ ] Locks widget size
  - [ ] Prevents locked widget selection
  - [ ] Bulk lock/unlock operations

- [ ] **Canvas Sizing**
  - [ ] Sets canvas dimensions
  - [ ] Handles aspect ratio lock
  - [ ] Validates size limits
  - [ ] Triggers reflow on resize

---

### CRIT-011: Notification Store Tests
> File to create: `src/state/__tests__/useNotificationStore.test.ts`
> Source: `src/state/useNotificationStore.ts` (816 lines)
> Effort: 4-5 hrs

- [ ] **Notification Creation**
  - [ ] Creates toast notifications
  - [ ] Creates persistent notifications
  - [ ] Sets correct default duration
  - [ ] Generates unique IDs

- [ ] **Notification Display**
  - [ ] Queues multiple notifications
  - [ ] Respects max visible limit
  - [ ] Auto-dismisses after duration
  - [ ] Pauses timer on hover

- [ ] **Notification Actions**
  - [ ] Marks as read
  - [ ] Dismisses notification
  - [ ] Clears all notifications
  - [ ] Handles action button clicks

- [ ] **Persistence**
  - [ ] Persists unread notifications
  - [ ] Loads notifications on init
  - [ ] Cleans up old notifications

---

### CRIT-012: Sticker Store Tests
> File to create: `src/state/__tests__/useStickerStore.test.ts`
> Source: `src/state/useStickerStore.ts` (767 lines)
> Effort: 5-6 hrs

- [ ] **Sticker Management**
  - [ ] Creates new stickers
  - [ ] Updates sticker properties
  - [ ] Deletes stickers
  - [ ] Handles batch operations

- [ ] **Docking**
  - [ ] Docks sticker to zone
  - [ ] Undocks sticker
  - [ ] Handles dock zone full
  - [ ] Preserves dock state on reload

- [ ] **Tab Management**
  - [ ] Creates sticker tabs
  - [ ] Switches active tab
  - [ ] Reorders tabs
  - [ ] Closes tabs

- [ ] **Widget Linking**
  - [ ] Links widget to sticker
  - [ ] Unlinks widget from sticker
  - [ ] Updates linked widget on sticker change

---

### CRIT-013: Widget Instance Service Tests
> File to create: `src/services/__tests__/widgetInstanceService.test.ts`
> Source: `src/services/widgetInstanceService.ts` (635 lines)
> Effort: 4-5 hrs

- [ ] **Instance Creation**
  - [ ] Creates instance with valid props
  - [ ] Generates unique instance ID
  - [ ] Validates widget definition exists
  - [ ] Sets default property values

- [ ] **Instance Updates**
  - [ ] Updates instance properties
  - [ ] Validates property types
  - [ ] Triggers re-render on update
  - [ ] Batches rapid updates

- [ ] **Instance Deletion**
  - [ ] Removes instance from canvas
  - [ ] Cleans up instance state
  - [ ] Notifies connected widgets
  - [ ] Handles deletion of connected widget

- [ ] **Instance Queries**
  - [ ] Finds instance by ID
  - [ ] Filters instances by type
  - [ ] Gets instances in selection

---

### CRIT-014: Widget API Tests
> File to create: `src/runtime/__tests__/WidgetAPI.test.ts`
> Source: `src/runtime/WidgetAPI.ts` (780 lines)
> Effort: 5-6 hrs

- [ ] **SDK Generation**
  - [ ] Generates valid JavaScript SDK
  - [ ] Includes all required methods
  - [ ] Sets correct version number
  - [ ] Handles asset base URL

- [ ] **State API**
  - [ ] getState returns current state
  - [ ] setState updates and persists
  - [ ] patchState merges correctly
  - [ ] Validates state before save

- [ ] **Event API**
  - [ ] emit sends to parent
  - [ ] on registers handler
  - [ ] off removes handler
  - [ ] Handles multiple handlers

- [ ] **Port API**
  - [ ] send outputs data on port
  - [ ] receive gets data from port
  - [ ] Validates port exists
  - [ ] Type-checks port data

---

### CRIT-015: Widget Library Runtime Tests
> File to create: `src/runtime/__tests__/WidgetLibrary.test.ts`
> Source: `src/runtime/WidgetLibrary.ts` (747 lines)
> Effort: 4-5 hrs

- [ ] **Widget Registration**
  - [ ] Registers widget definition
  - [ ] Validates manifest on register
  - [ ] Prevents duplicate registration
  - [ ] Handles registration errors

- [ ] **Widget Discovery**
  - [ ] Lists all registered widgets
  - [ ] Filters by category
  - [ ] Searches by name/description
  - [ ] Returns widget metadata

- [ ] **Widget Loading**
  - [ ] Loads widget code on demand
  - [ ] Caches loaded widgets
  - [ ] Handles load failures
  - [ ] Times out slow loads

- [ ] **Widget Unregistration**
  - [ ] Unregisters widget
  - [ ] Cleans up cached resources
  - [ ] Notifies active instances

---

### CRIT-016: Social Store Tests
> File to create: `src/state/__tests__/useSocialStore.test.ts`
> Source: `src/state/useSocialStore.ts` (730 lines)
> Effort: 4-5 hrs

- [ ] **Profile Management**
  - [ ] Loads user profile
  - [ ] Updates profile fields
  - [ ] Handles profile not found

- [ ] **Follow System**
  - [ ] Follows user
  - [ ] Unfollows user
  - [ ] Checks follow status
  - [ ] Gets follower/following counts

- [ ] **Friend System**
  - [ ] Sends friend request
  - [ ] Accepts friend request
  - [ ] Rejects friend request
  - [ ] Removes friend

- [ ] **Activity Feed**
  - [ ] Loads activity feed
  - [ ] Paginates feed
  - [ ] Filters by activity type

---

### CRIT-017: Presence Store Tests
> File to create: `src/state/__tests__/usePresenceStore.test.ts`
> Source: `src/state/usePresenceStore.ts` (694 lines)
> Effort: 4-5 hrs

- [ ] **Cursor Tracking**
  - [ ] Updates local cursor position
  - [ ] Receives remote cursor updates
  - [ ] Throttles cursor broadcasts
  - [ ] Cleans up stale cursors

- [ ] **User Presence**
  - [ ] Sets user as present
  - [ ] Sets user as away
  - [ ] Sets user as offline
  - [ ] Handles presence timeout

- [ ] **Selection Sharing**
  - [ ] Broadcasts selection changes
  - [ ] Receives remote selections
  - [ ] Shows selection indicators
  - [ ] Handles selection conflicts

- [ ] **Typing Indicators**
  - [ ] Shows typing indicator
  - [ ] Hides after timeout
  - [ ] Handles multiple typers

---

### CRIT-018: Collaboration Store Tests
> File to create: `src/state/__tests__/useCollaborationStore.test.ts`
> Source: `src/state/useCollaborationStore.ts` (671 lines)
> Effort: 5-6 hrs

- [ ] **Room Management**
  - [ ] Joins collaboration room
  - [ ] Leaves collaboration room
  - [ ] Handles room not found
  - [ ] Handles room full

- [ ] **User Management**
  - [ ] Lists users in room
  - [ ] Handles user join
  - [ ] Handles user leave
  - [ ] Updates user metadata

- [ ] **State Synchronization**
  - [ ] Sends local changes
  - [ ] Receives remote changes
  - [ ] Resolves conflicts
  - [ ] Handles out-of-order updates

- [ ] **Connection Handling**
  - [ ] Reconnects on disconnect
  - [ ] Queues changes during disconnect
  - [ ] Syncs queued changes on reconnect

---

### CRIT-019: Feed Store Tests
> File to create: `src/state/__tests__/useFeedStore.test.ts`
> Source: `src/state/useFeedStore.ts` (721 lines)
> Effort: 4-5 hrs

- [ ] **Feed Loading**
  - [ ] Loads initial feed
  - [ ] Loads more on scroll
  - [ ] Handles empty feed
  - [ ] Handles load errors

- [ ] **Feed Items**
  - [ ] Creates new feed item
  - [ ] Updates feed item
  - [ ] Deletes feed item
  - [ ] Handles item not found

- [ ] **Reactions**
  - [ ] Adds reaction to item
  - [ ] Removes reaction
  - [ ] Toggles reaction
  - [ ] Updates reaction counts

- [ ] **Comments**
  - [ ] Adds comment
  - [ ] Edits comment
  - [ ] Deletes comment
  - [ ] Loads comment thread

---

### CRIT-020: Canvas Controller Hook Tests
> File to create: `src/hooks/__tests__/useCanvasController.test.ts`
> Source: `src/hooks/useCanvasController.ts` (391 lines)
> Effort: 3-4 hrs

- [ ] **Viewport Control**
  - [ ] Sets viewport position
  - [ ] Sets viewport zoom
  - [ ] Fits content to viewport
  - [ ] Centers on selection

- [ ] **Widget Operations**
  - [ ] Adds widget to canvas
  - [ ] Removes widget from canvas
  - [ ] Moves widget
  - [ ] Resizes widget

- [ ] **Selection Operations**
  - [ ] Selects widget
  - [ ] Deselects widget
  - [ ] Selects multiple
  - [ ] Clears selection

- [ ] **History Operations**
  - [ ] Triggers undo
  - [ ] Triggers redo
  - [ ] Clears history

---

## High Priority Tests

### HIGH-001 to HIGH-005: Remaining Services

- [ ] **HIGH-001**: `src/services/__tests__/dashboardClient.test.ts` (770 lines)
  - API request/response handling
  - Error handling and retries
  - Authentication header injection
  - Response caching

- [ ] **HIGH-002**: `src/services/__tests__/workspaceCompiler.test.ts` (622 lines)
  - Workspace parsing
  - Dependency resolution
  - Output generation
  - Error reporting

- [ ] **HIGH-003**: `src/services/__tests__/AssetLineageEngine.test.ts` (593 lines)
  - Asset tracking
  - Lineage graph building
  - Dependency detection
  - Orphan detection

- [ ] **HIGH-004**: `src/services/__tests__/widgetGenerator.test.ts` (585 lines)
  - Widget generation from specs
  - Template application
  - Validation
  - Error handling

- [ ] **HIGH-005**: `src/services/__tests__/polyHavenApi.test.ts` (455 lines)
  - API integration
  - Asset fetching
  - Caching
  - Rate limiting

---

### HIGH-006 to HIGH-010: Remaining Hooks

- [ ] **HIGH-006**: `src/hooks/__tests__/useToolCanvasInteraction.test.ts` (520 lines)
  - Tool-specific interactions
  - Canvas feedback
  - Cursor changes

- [ ] **HIGH-007**: `src/hooks/__tests__/useResponsive.test.ts` (446 lines)
  - Breakpoint detection
  - Responsive state
  - Resize handling

- [ ] **HIGH-008**: `src/hooks/__tests__/useCanvasRouter.test.ts` (339 lines)
  - Route management
  - Canvas navigation
  - History integration

- [ ] **HIGH-009**: `src/hooks/__tests__/useCanvasEntityEvents.test.ts` (306 lines)
  - Entity event handling
  - Event propagation
  - Event filtering

- [ ] **HIGH-010**: `src/hooks/__tests__/useDraggableButton.test.ts` (274 lines)
  - Drag behavior
  - Drop zones
  - Touch support

---

### HIGH-011 to HIGH-015: Runtime Components

- [ ] **HIGH-011**: `src/runtime/__tests__/CanvasWidgetBridge.test.ts` (799 lines)
  - Bridge initialization
  - Message routing
  - Error handling

- [ ] **HIGH-012**: `src/runtime/__tests__/EventRegistry.test.ts` (738 lines)
  - Event registration
  - Event dispatch
  - Listener management

- [ ] **HIGH-013**: `src/runtime/__tests__/PresenceManager.test.ts` (719 lines)
  - Presence tracking
  - Cursor sync
  - User states

- [ ] **HIGH-014**: `src/runtime/__tests__/UndoManager.test.ts` (696 lines)
  - Command pattern
  - Undo/redo stack
  - Command batching

- [ ] **HIGH-015**: `src/runtime/__tests__/SocialEventBridge.test.ts` (615 lines)
  - Social event routing
  - Notification integration
  - Activity tracking

---

### HIGH-016 to HIGH-020: State Stores

- [ ] **HIGH-016**: `src/state/__tests__/useExploreStore.test.ts` (719 lines)
  - Content discovery
  - Search
  - Filtering

- [ ] **HIGH-017**: `src/state/__tests__/useCanvasEntityStore.test.ts` (711 lines)
  - Entity CRUD
  - Entity relationships
  - Entity queries

- [ ] **HIGH-018**: `src/state/__tests__/usePermissionsStore.test.ts` (663 lines)
  - Permission checks
  - Role management
  - Access control

- [ ] **HIGH-019**: `src/state/__tests__/usePromptVersionStore.test.ts` (663 lines)
  - Version tracking
  - Version comparison
  - Rollback

- [ ] **HIGH-020**: `src/state/__tests__/useCollisionStore.test.ts` (660 lines)
  - Collision detection
  - Spatial indexing
  - Collision response

---

### HIGH-021 to HIGH-025: Widget & Validation

- [ ] **HIGH-021**: `src/runtime/__tests__/TransportManager.test.ts` (584 lines)
  - Connection management
  - Message transport
  - Reconnection

- [ ] **HIGH-022**: `src/runtime/__tests__/WidgetValidation.test.ts` (581 lines)
  - Manifest validation
  - Property validation
  - Security validation

- [ ] **HIGH-023**: `src/runtime/__tests__/PipelineValidator.test.ts` (568 lines)
  - Pipeline structure
  - Connection validity
  - Cycle detection

- [ ] **HIGH-024**: `src/runtime/__tests__/ConnectionSecurity.test.ts` (507 lines)
  - Connection auth
  - Message signing
  - Replay prevention

- [ ] **HIGH-025**: `src/runtime/__tests__/RuntimeMessageDispatcher.test.ts` (489 lines)
  - Message routing
  - Handler dispatch
  - Error propagation

---

## Medium Priority Tests

### MED-001 to MED-015: State Stores

- [ ] **MED-001**: `useThemeStore.test.ts` (617 lines)
- [ ] **MED-002**: `useHaloDocumentStore.test.ts` (602 lines)
- [ ] **MED-003**: `useSpatialModeStore.test.ts` (600 lines)
- [ ] **MED-004**: `useGenerationMetricsStore.test.ts` (577 lines)
- [ ] **MED-005**: `usePublishStore.test.ts` (565 lines)
- [ ] **MED-006**: `useLayerStore.test.ts` (544 lines)
- [ ] **MED-007**: `useAssetStore.test.ts` (543 lines)
- [ ] **MED-008**: `useUndoRedoStore.test.ts` (536 lines)
- [ ] **MED-009**: `useStreamStore.test.ts` (504 lines)
- [ ] **MED-010**: `useCollectionsStore.test.ts` (497 lines)
- [ ] **MED-011**: `useKeyboardShortcutsStore.test.ts` (487 lines)
- [ ] **MED-012**: `useSelectionStore.test.ts` (482 lines)
- [ ] **MED-013**: `useCartStore.test.ts` (450 lines)
- [ ] **MED-014**: `useStreamEventsStore.test.ts` (449 lines)
- [ ] **MED-015**: `useWidgetStateStore.test.ts` (361 lines)

---

### MED-016 to MED-025: Services & Runtime

- [ ] **MED-016**: `src/services/__tests__/sharedWidgetsClient.test.ts` (444 lines)
- [ ] **MED-017**: `src/services/__tests__/pipelinesClient.test.ts` (413 lines)
- [ ] **MED-018**: `src/services/__tests__/widgetExporter.test.ts` (323 lines)
- [ ] **MED-019**: `src/services/__tests__/cartBridge.test.ts` (310 lines)
- [ ] **MED-020**: `src/runtime/__tests__/WidgetRequestBridge.test.ts` (483 lines)
- [ ] **MED-021**: `src/runtime/__tests__/DeveloperMode.test.ts` (446 lines)
- [ ] **MED-022**: `src/runtime/__tests__/WidgetLoader.test.ts` (439 lines)
- [ ] **MED-023**: `src/runtime/__tests__/SelfImprovingPipelineIntegration.test.ts` (415 lines)
- [ ] **MED-024**: `src/runtime/__tests__/PortChannelSelector.test.ts` (398 lines)
- [ ] **MED-025**: `src/runtime/__tests__/PermissionGuard.test.ts` (392 lines)

---

### MED-026 to MED-035: Hooks & Remaining

- [ ] **MED-026**: `src/hooks/__tests__/useDemoCanvases.test.ts` (257 lines)
- [ ] **MED-027**: `src/hooks/__tests__/useCollaboration.test.ts` (254 lines)
- [ ] **MED-028**: `src/hooks/__tests__/useDeviceCanvas.test.ts` (244 lines)
- [ ] **MED-029**: `src/hooks/__tests__/useWidgetSync.test.ts` (236 lines)
- [ ] **MED-030**: `src/hooks/__tests__/useDebugShortcuts.test.ts` (196 lines)
- [ ] **MED-031**: `src/hooks/__tests__/useCanvasWidgetBridge.test.ts` (191 lines)
- [ ] **MED-032**: `src/hooks/__tests__/useClickOutside.test.ts` (170 lines)
- [ ] **MED-033**: `src/hooks/__tests__/useTrayState.test.ts` (169 lines)
- [ ] **MED-034**: `src/hooks/__tests__/useSpatialFeedback.test.ts` (169 lines)
- [ ] **MED-035**: `src/hooks/__tests__/useMomentum.test.ts` (151 lines)

---

## Low Priority Tests

### LOW-001 to LOW-015: Remaining Stores

- [ ] **LOW-001**: `useFollowStore.test.ts` (423 lines)
- [ ] **LOW-002**: `usePublicProfileStore.test.ts` (406 lines)
- [ ] **LOW-003**: `useApiSettingsStore.test.ts` (379 lines)
- [ ] **LOW-004**: `useCanvasAppearanceStore.test.ts` (366 lines)
- [ ] **LOW-005**: `useUserSearchStore.test.ts` (360 lines)
- [ ] **LOW-006**: `useGridStore.test.ts` (331 lines)
- [ ] **LOW-007**: `useCreatorStore.test.ts` (319 lines)
- [ ] **LOW-008**: `useSkinStore.test.ts` (317 lines)
- [ ] **LOW-009**: `useViewportModeStore.test.ts` (269 lines)
- [ ] **LOW-010**: `useCanvasRouterStore.test.ts` (252 lines)
- [ ] **LOW-011**: `useVRToolHubStore.test.ts` (218 lines)
- [ ] **LOW-012**: `useToolStore.test.ts` (216 lines)
- [ ] **LOW-013**: `useTabsStore.test.ts` (211 lines)
- [ ] **LOW-014**: `useDevicePreviewStore.test.ts` (128 lines)
- [ ] **LOW-015**: `useLandingStore.test.ts` (99 lines)

---

### LOW-016 to LOW-028: Hooks, Runtime, Services

- [ ] **LOW-016**: `src/hooks/__tests__/useViewportIsolation.test.ts` (135 lines)
- [ ] **LOW-017**: `src/hooks/__tests__/useEventBus.test.ts` (129 lines)
- [ ] **LOW-018**: `src/hooks/__tests__/useKeyboardShortcuts.test.ts` (117 lines)
- [ ] **LOW-019**: `src/runtime/__tests__/SandboxApiHandlers.test.ts` (384 lines)
- [ ] **LOW-020**: `src/runtime/__tests__/WidgetAPIHost.test.ts` (371 lines)
- [ ] **LOW-021**: `src/runtime/__tests__/WidgetIOBridge.test.ts` (339 lines)
- [ ] **LOW-022**: `src/runtime/__tests__/IdentityManager.test.ts` (319 lines)
- [ ] **LOW-023**: `src/runtime/__tests__/RuntimeContext.test.ts` (311 lines)
- [ ] **LOW-024**: `src/runtime/__tests__/SandboxContentGenerator.test.ts` (249 lines)
- [ ] **LOW-025**: `src/runtime/__tests__/CanvasBridge.test.ts` (225 lines)
- [ ] **LOW-026**: `src/services/__tests__/supabaseClient.test.ts` (183 lines)
- [ ] **LOW-027**: `src/services/__tests__/inviteCodeService.test.ts` (169 lines)
- [ ] **LOW-028**: `src/services/__tests__/auth.test.ts` (91 lines)

---

## Widget Tests (Separate Track)

> Widget tests are lower priority since they're mostly UI.
> Focus on widgets with complex logic first.

### Complex Widget Tests

- [ ] **WIDGET-001**: `JitsiMeetWidget.test.ts` (1,312 lines) - Video conferencing
- [ ] **WIDGET-002**: `ShelfWidget.test.ts` (1,028 lines) - Content organization
- [ ] **WIDGET-003**: `RetroTVWidget.test.ts` (967 lines) - Media playback
- [ ] **WIDGET-004**: `BubbleHunterWidget.test.ts` (943 lines) - Game logic
- [ ] **WIDGET-005**: `TextToolWidgetV2.test.ts` (919 lines) - Text editing
- [ ] **WIDGET-006**: `TikTokPlaylistWidget.test.ts` (885 lines) - Playlist management
- [ ] **WIDGET-007**: `ShapeToolWidgetV2.test.ts` (859 lines) - Shape drawing
- [ ] **WIDGET-008**: `WebcamWidget.test.ts` (837 lines) - Camera access
- [ ] **WIDGET-009**: `AIBrainWidget.test.ts` (789 lines) - AI integration
- [ ] **WIDGET-010**: `DesignToolbarWidget.test.ts` (736 lines) - Toolbar logic

---

## Integration Tests

### INT-001 to INT-010: Cross-System Tests

- [ ] **INT-001**: Widget lifecycle integration
  - Create → Mount → Update → Unmount flow
  - State persistence across remount
  - Error recovery

- [ ] **INT-002**: Pipeline execution integration
  - Multi-widget pipeline
  - Data flow validation
  - Error propagation

- [ ] **INT-003**: Collaboration integration
  - Multi-user sync
  - Conflict resolution
  - Presence updates

- [ ] **INT-004**: Canvas-Widget communication
  - Canvas commands to widgets
  - Widget events to canvas
  - Bidirectional state sync

- [ ] **INT-005**: Authentication flow
  - Login → Session → Refresh → Logout
  - Permission enforcement
  - Token expiration handling

- [ ] **INT-006**: Social features integration
  - Profile → Follow → Feed → Notify
  - Activity tracking
  - Privacy enforcement

- [ ] **INT-007**: Marketplace integration
  - Browse → Purchase → Install → Use
  - License validation
  - Update handling

- [ ] **INT-008**: Canvas persistence
  - Save → Close → Reopen → Verify
  - Auto-save
  - Version recovery

- [ ] **INT-009**: Real-time updates
  - WebSocket connection
  - Event broadcast
  - Reconnection

- [ ] **INT-010**: Asset pipeline
  - Upload → Process → Store → Retrieve
  - Format conversion
  - Optimization

---

## E2E Tests to Fix/Replace

> 50+ E2E tests are currently skipped or diagnostic.
> Replace with proper feature tests.

### E2E-FIX-001 to E2E-FIX-010

- [ ] **E2E-FIX-001**: Replace `vr-quest2-black-screen.spec.ts` with proper VR feature tests
- [ ] **E2E-FIX-002**: Replace `vr-widget-glitch-diagnostic.spec.ts` with widget stability tests
- [ ] **E2E-FIX-003**: Replace `2d-3d-widget-diagnosis.spec.ts` with mode switching tests
- [ ] **E2E-FIX-004**: Fix skipped tests in `commerce-api.spec.ts`
- [ ] **E2E-FIX-005**: Fix skipped tests in `marketplace.spec.ts`
- [ ] **E2E-FIX-006**: Remove `waitForTimeout()` calls (use proper wait conditions)
- [ ] **E2E-FIX-007**: Add page object models for common flows
- [ ] **E2E-FIX-008**: Add visual regression tests for UI components
- [ ] **E2E-FIX-009**: Add accessibility tests (axe-core)
- [ ] **E2E-FIX-010**: Add performance tests (Lighthouse CI)

---

## Test Utilities to Create

### UTIL-001 to UTIL-010

- [ ] **UTIL-001**: Widget test factory
  ```typescript
  // tests/factories/widget.factory.ts
  export function createMockWidget(overrides?: Partial<WidgetInstance>): WidgetInstance
  export function createMockManifest(overrides?: Partial<WidgetManifest>): WidgetManifest
  ```

- [ ] **UTIL-002**: Canvas test utilities
  ```typescript
  // tests/utils/canvas.utils.ts
  export function createTestCanvas(): CanvasState
  export function addWidgetToCanvas(canvas: CanvasState, widget: WidgetInstance): CanvasState
  export function simulateCanvasGesture(type: GestureType, params: GestureParams): void
  ```

- [ ] **UTIL-003**: Store test utilities
  ```typescript
  // tests/utils/store.utils.ts
  export function resetAllStores(): void
  export function mockStore<T>(store: StoreApi<T>, state: Partial<T>): void
  ```

- [ ] **UTIL-004**: API mock utilities
  ```typescript
  // tests/mocks/api.mock.ts
  export function mockSupabaseClient(): MockSupabaseClient
  export function mockApiResponse<T>(endpoint: string, response: T): void
  ```

- [ ] **UTIL-005**: Event simulation utilities
  ```typescript
  // tests/utils/events.utils.ts
  export function simulateKeyboardShortcut(keys: string): void
  export function simulateTouchGesture(gesture: TouchGesture): void
  ```

- [ ] **UTIL-006**: Async test utilities
  ```typescript
  // tests/utils/async.utils.ts
  export function waitForStoreUpdate<T>(store: StoreApi<T>, predicate: (s: T) => boolean): Promise<T>
  export function waitForEvent(eventBus: EventBus, eventType: string): Promise<Event>
  ```

- [ ] **UTIL-007**: Snapshot utilities
  ```typescript
  // tests/utils/snapshot.utils.ts
  export function snapshotCanvasState(canvas: CanvasState): CanvasSnapshot
  export function compareSnapshots(a: CanvasSnapshot, b: CanvasSnapshot): SnapshotDiff
  ```

- [ ] **UTIL-008**: Performance test utilities
  ```typescript
  // tests/utils/perf.utils.ts
  export function measureRenderTime(component: React.FC): number
  export function measureStoreUpdateTime(action: () => void): number
  ```

- [ ] **UTIL-009**: WebSocket mock
  ```typescript
  // tests/mocks/websocket.mock.ts
  export class MockWebSocket implements WebSocket
  export function createMockCollaborationServer(): MockServer
  ```

- [ ] **UTIL-010**: Three.js test utilities
  ```typescript
  // tests/utils/three.utils.ts
  export function createMockCanvas3D(): MockCanvas3DContext
  export function simulateXRSession(): MockXRSession
  ```

---

## Progress Tracking

### Weekly Goals

**Week 1-2: Critical Security & Runtime (CRIT-001 to CRIT-005)**
- [ ] WidgetSandboxHost tests
- [ ] PermissionManager tests
- [ ] CanvasRuntime tests
- [ ] enhancedAIGenerator tests
- [ ] widgetTemplateEngine tests

**Week 3-4: Critical Hooks & Stores (CRIT-006 to CRIT-012)**
- [ ] Keyboard shortcuts tests
- [ ] Gesture tests
- [ ] Design tool tests
- [ ] Library store tests
- [ ] Canvas extended store tests
- [ ] Notification store tests
- [ ] Sticker store tests

**Week 5-6: Critical Services & Social (CRIT-013 to CRIT-020)**
- [ ] Widget instance service tests
- [ ] Widget API tests
- [ ] Widget library tests
- [ ] Social store tests
- [ ] Presence store tests
- [ ] Collaboration store tests
- [ ] Feed store tests
- [ ] Canvas controller tests

**Week 7-8: High Priority (HIGH-001 to HIGH-015)**
- [ ] Remaining services
- [ ] Remaining hooks
- [ ] Runtime components

**Week 9-10: High Priority Continued (HIGH-016 to HIGH-025)**
- [ ] State stores
- [ ] Validation & security

**Week 11-12: Medium Priority (MED-001 to MED-020)**
- [ ] Remaining stores
- [ ] Services & runtime

**Week 13-14: Medium & Low Priority**
- [ ] Remaining medium tests
- [ ] Start low priority tests

**Week 15-16: Integration & Cleanup**
- [ ] Integration tests
- [ ] E2E fixes
- [ ] Test utilities

---

### Coverage Milestones

| Week | Target Coverage | Tests Complete |
|------|----------------|----------------|
| 2 | 10% | CRIT-001 to CRIT-005 |
| 4 | 20% | CRIT-001 to CRIT-012 |
| 6 | 30% | CRIT-001 to CRIT-020 |
| 8 | 40% | + HIGH-001 to HIGH-015 |
| 10 | 50% | + HIGH-016 to HIGH-025 |
| 12 | 60% | + MED-001 to MED-020 |
| 14 | 65% | + MED-021 to MED-035 |
| 16 | 70% | + Integration + E2E fixes |

---

## Notes

### Before Writing Tests
1. Read the source file completely
2. Identify public API and edge cases
3. Check for existing mocks/utilities
4. Plan test structure (describe/it blocks)

### Test File Structure
```typescript
// src/services/__tests__/myService.test.ts

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { myService } from '../myService';

describe('myService', () => {
  beforeEach(() => {
    // Reset mocks
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('methodName', () => {
    it('should handle normal case', () => {
      // Arrange
      // Act
      // Assert
    });

    it('should handle edge case', () => {
      // ...
    });

    it('should handle error case', () => {
      // ...
    });
  });
});
```

### Running Tests
```bash
# Run specific test file
npm run test:unit -- src/runtime/__tests__/WidgetSandboxHost.test.ts

# Run with coverage
npm run test:unit:coverage

# Run in watch mode
npm run test:unit -- --watch

# Run matching pattern
npm run test:unit -- --grep "WidgetSandbox"
```

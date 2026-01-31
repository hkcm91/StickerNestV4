# StickerNest V5 TODO

> **Status**: Planning / Pre-Audit
> **Goal**: Rebuild with hierarchy as the inescapable truth
> **Principle**: Delete before adding, enforce before expanding

---

## Critical Assessment

**The Core Problem**: The engine is conceptually brilliant but structurally overbuilt. It carries the weight of 3 futures simultaneously, creating cognitive debt.

**What's Wrong**:
- Hierarchy is optional (widgets can bypass SceneGraph)
- 2 EventBuses exist (`runtime/EventBus.ts` vs `services/eventBus.ts`)
- 2 Category systems exist (`types/widgetCategory.ts` vs `widgets/registry/`)
- 3+ Grid implementations (GridService, TileMapService, canvas positioning)
- ~30-50% estimated dead code from exploration phases
- External APIs baked into engine (should be widgets)

**The Fix**: Not more features. Instead:
1. Audit what exists
2. Delete what's unused
3. Merge what's duplicated
4. Enforce hierarchy as the only reality
5. Ship one working world

---

## Phase 0: Audit (CURRENT PRIORITY)

### Task 0.1: Dead Code Audit
- [ ] Scan `/src/services/` - list all, mark USED/UNUSED/DUPLICATE
- [ ] Scan `/src/hooks/` - list all, mark status
- [ ] Scan `/src/types/` - list all, identify orphans
- [ ] Scan `/src/components/` - find unused components
- [ ] Generate audit report with recommendations

### Task 0.2: Duplicate Identification
- [ ] EventBus: Choose ONE (`runtime/` or `services/`)
- [ ] Categories: Choose ONE (7-category recommended)
- [ ] Grids: Plan consolidation to single system
- [ ] Canvas vs Scene: Confirm Canvas as the term everywhere

### Task 0.3: External API Extraction Plan
- [ ] List all external API services (PolyHaven, Sketchfab, Google Books, etc.)
- [ ] Plan migration to "connect" category widgets
- [ ] Design API credential injection system

---

## Phase 1: Engine Core

### Task 1.1: CanvasNode Implementation
```typescript
interface CanvasNode {
  id: string;
  type: 'canvas' | 'widget' | 'group' | 'container';
  parentId: string | null;
  childIds: string[];
  name: string;
  transform: { x, y, z, rotation, scale };
  visible: boolean;
  locked: boolean;
  data: Record<string, unknown>;  // Type-specific data
}
```
- [ ] Create `src/engine/CanvasNode.ts`
- [ ] Create `src/engine/NodeManager.ts`
- [ ] Implement: createNode, deleteNode, reparent, reorder
- [ ] Implement: getChildren, getParent, getAncestors, getDescendants
- [ ] Implement: findByType, findByName, query

### Task 1.2: Single EventBus
- [ ] Choose canonical EventBus
- [ ] Delete duplicate
- [ ] Update all imports
- [ ] Add: subscribe, unsubscribe, emit, once
- [ ] Add: event filtering by source node

### Task 1.3: Port System
- [ ] Port types: `string | number | boolean | object | array | any`
- [ ] Connection validation (type compatibility)
- [ ] Data flow through hierarchy
- [ ] Implicit canvas ports (background, theme, zoom, etc.)

### Task 1.4: Persistence
- [ ] Save entire canvas tree as JSON
- [ ] Load and reconstruct hierarchy
- [ ] Version migration support
- [ ] Undo/redo through snapshots

---

## Phase 2: Widget Runtime

### Task 2.1: Widget Definition
```typescript
interface WidgetDefinition {
  id: string;
  name: string;
  version: string;
  category: WidgetCategory;  // 7-category system
  capabilities: WidgetCapabilities;
  inputs: PortDefinition[];
  outputs: PortDefinition[];
  slots?: SlotDefinition[];
  entry: string;  // HTML/JS entry point
}
```
- [ ] Finalize widget manifest schema
- [ ] Create widget validator
- [ ] Create widget loader

### Task 2.2: Widget Sandbox
- [ ] iframe isolation
- [ ] postMessage API
- [ ] Capability enforcement
- [ ] Resource limits

### Task 2.3: Widget Lifecycle
- [ ] `mounting` → `ready` → `active` → `unmounting`
- [ ] Event emissions at each stage
- [ ] Cleanup guarantees

---

## Phase 3: Platform Integration

### Task 3.1: Authentication
- [ ] User accounts (Supabase Auth)
- [ ] Session management
- [ ] Permission tokens

### Task 3.2: Content Storage
- [ ] Canvas persistence (Supabase)
- [ ] Widget definitions storage
- [ ] Asset storage (images, audio, etc.)

### Task 3.3: API Credential Management
```typescript
// User settings, NOT in widgets
UserSettings {
  apiCredentials: {
    openai?: string;
    spotify?: string;
    notion?: string;
    custom: Record<string, string>;
  }
}

// Widget declares needs
manifest: {
  requiredAPIs: ['openai'],
  optionalAPIs: ['spotify'],
}

// Runtime injects (widget never sees raw key)
runtime.callAPI('openai', '/chat/completions', payload);
```
- [ ] Design credential storage (encrypted)
- [ ] Design runtime injection
- [ ] Design permission prompts

---

## Phase 4: Social Layer

### Task 4.1: Profiles as Canvases
```
User Profile = A Canvas (public or private)
├── ProfileHeader widget
├── PostFeed widget
├── Gallery widget
└── Links widget
```
- [ ] Profile canvas template
- [ ] Public/private visibility
- [ ] Follow = subscribe to canvas events

### Task 4.2: Social Platform APIs
- [ ] `platform.follow(userId)`
- [ ] `platform.getFeed(me)`
- [ ] `platform.getPosts(userId)`
- [ ] `platform.sendMessage(userId, content)`
- [ ] `platform.getNotifications()`

### Task 4.3: Social Widgets
- [ ] ProfileHeader widget
- [ ] FollowButton widget
- [ ] PostFeed widget
- [ ] FriendsList widget
- [ ] NotificationBell widget
- [ ] MessageButton widget

---

## Phase 5: Multi-User Collaboration

### Task 5.1: Permissions
```typescript
type Permission = 'view' | 'comment' | 'edit' | 'admin';

interface CanvasPermissions {
  owner: string;
  public: Permission | null;
  users: Record<string, Permission>;
  groups: Record<string, Permission>;
}
```
- [ ] Permission model
- [ ] Access control checks
- [ ] Invite system

### Task 5.2: Real-time Presence
- [ ] Who's viewing (cursors)
- [ ] Who's editing (locks)
- [ ] Supabase Realtime integration

### Task 5.3: Conflict Resolution
- [ ] Last-write-wins for simple cases
- [ ] CRDT for text content
- [ ] Operation transforms for structure

---

## Phase 6: Feature Widgets (AFTER CORE IS STABLE)

### Task 6.1: Widget Lab
- [ ] WidgetLabPanel UI
- [ ] PromptInput component
- [ ] DraftList component
- [ ] DraftWidgetPreview sandbox
- [ ] AI generation integration
- [ ] Undo/redo for drafts

### Task 6.2: Pipeline Planner
- [ ] PipelinePlannerUI
- [ ] PlannedWidgetCard
- [ ] PlannedConnectionLine
- [ ] PipelineProgress
- [ ] Multi-widget generation flow

### Task 6.3: Debug Tools
- [ ] ConnectionIndicator (glow effects)
- [ ] DebugDropdownMenu (issue display)
- [ ] Wire WidgetDebugService to EventBus

### Task 6.4: View Modes
- [ ] ViewModeToggle (Tree/Graph)
- [ ] NodeGraphView (alternative to tree)
- [ ] HierarchyContainer (switches views)

### Task 6.5: AI Mode System (Inspired by Aura/Cursor)
> Research: `Docs/RESEARCH-AI-MODES-DEBUGGING.md`
- [ ] Define `WidgetLabMode` type: `agent | ask | plan | debug`
- [ ] Add mode parameter to WidgetPipelineAI methods
- [ ] Create mode-specific system prompts
- [ ] Add mode toggle UI to Widget Lab
- [ ] Implement Ask Mode (read-only, no generation)
- [ ] Implement Plan Mode (draft plan, wait for approval)
- [ ] Wire mode state through Zustand store

### Task 6.6: AI-Powered Debugging
> Research: ChatDBG pattern, Cursor Debug Mode
- [ ] Create `WidgetDebugAI` class
- [ ] Integrate with `WidgetDebugService` data collection
- [ ] Build diagnostic prompt template
- [ ] Parse AI response into structured `DebugAnalysis`
- [ ] Add "Diagnose with AI" button to debug UI
- [ ] Implement `suggestFix()` for actionable recommendations
- [ ] Optional: Implement `autoFix()` for one-click repairs

### Task 6.7: Widget Modification Mode
> Instead of always generating new widgets, edit existing ones
- [ ] Extend `modifyWidget` to accept existing widget ID
- [ ] Generate diff view (before/after)
- [ ] Support `preserveConnections` flag
- [ ] Add "Edit Widget" flow to Widget Lab UI

### Task 6.8: Multi-Session AI
> Support 2-4 concurrent Widget Lab sessions (like Aura)
- [ ] Define `AISession` interface
- [ ] Allow multiple `WidgetLabPanel` instances
- [ ] Independent prompt/draft state per session
- [ ] Session persistence and recovery

### Task 6.9: Canvas Theme Generation
> AI-generated canvas appearance from text prompts
- [ ] Create theme generation prompt template
- [ ] Generate: `backgroundColor`, `accentColor`, `gridConfig`
- [ ] Optional: Suggest stickers based on theme
- [ ] Wire to existing theme presets system

---

## Decisions Log

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Root term | **Canvas** | "Scene" was conceptual; users say "canvas" |
| Category system | **7-category** | Simpler, AI-friendly, covers all cases |
| EventBus | **TBD** | Audit first, pick the fuller implementation |
| API keys | **User settings** | Never in widgets; runtime injects |
| Social model | **Canvases + widgets** | Profile = canvas, feed = widget |
| Hierarchy | **Inescapable** | Nothing exists outside the tree |
| AI Mode System | **4-mode** (agent/ask/plan/debug) | Industry standard (Cursor, Claude Code); prevents premature generation |
| AI Debugging | **WidgetDebugAI** | Leverage existing WidgetDebugService data with AI analysis |

---

## Files to Delete (Candidates)

After audit, likely candidates:
- [ ] `src/services/eventBus.ts` (if runtime version kept)
- [ ] `src/widgets/registry/WidgetCategory.ts` (if 7-category kept)
- [ ] `src/widgets/registry/WidgetCategoryRegistry.ts`
- [ ] External API services (move to widgets)
- [ ] Unused hooks from exploration phases
- [ ] Orphaned type files

---

## Success Criteria

### Phase 0 Complete When:
- [ ] Full audit report exists
- [ ] Every file marked: KEEP / DELETE / MERGE / MOVE
- [ ] Duplicates identified with resolution plan

### Phase 1 Complete When:
- [ ] Can create canvas with nodes
- [ ] Can connect nodes via ports
- [ ] Can save and reload canvas
- [ ] Single EventBus, single category system

### V5 MVP Complete When:
- [ ] Create canvas
- [ ] Add widgets (as nodes)
- [ ] Connect them (ports)
- [ ] Save (through hierarchy)
- [ ] Reload (hierarchy rebuilds)
- [ ] Share (permissions)
- [ ] Collaborate (presence)

---

## Reference Documents

- `Docs/STICKERNEST-V5-PLAN.md` - Full architecture document (1,603 lines)
- `Docs/ARCHITECTURE-DECISIONS.md` - Core decisions
- `Docs/WIDGET-MANIFEST-GUIDE.md` - Widget manifest schema
- `Docs/WIDGET-PROTOCOL.md` - Widget communication protocol
- `Docs/RESEARCH-AI-MODES-DEBUGGING.md` - AI mode system research (Aura, Cursor, ChatDBG)

---

## Delegation Prompts (On Hold)

The following prompts were created but should wait until Phase 1 is complete:

1. ~~ConnectionIndicator Component~~ → Phase 6
2. ~~DebugDropdownMenu Component~~ → Phase 6
3. ~~NodeGraphView Component~~ → Phase 6
4. ~~WidgetLabPanel UI~~ → Phase 6
5. ~~PipelinePlannerUI~~ → Phase 6
6. ~~DraftWidgetPreview Sandbox~~ → Phase 6
7. ~~AI Generation Integration~~ → Phase 6
8. ~~Undo/Redo for Draft Editing~~ → Phase 6
9. ~~ViewModeToggle Component~~ → Phase 6
10. ~~Wire WidgetDebugService to EventBus~~ → Phase 6
11. ~~Reconcile Category Systems~~ → Phase 0 (just delete one)

**Rationale**: These add abstractions. We need to delete and enforce first.

---

*Last Updated: 2026-01-29*

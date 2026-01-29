# StickerNest V4 - Hierarchy & Engine TODO List

**Date:** 2026-01-29
**Session:** Architecture Review & Planning
**Branch:** `claude/review-hierarchy-system-2w3Cg`

---

## Executive Summary

### What is StickerNest?

StickerNest is a **creative platform** that enables users to build interactive experiences—from simple canvas layouts to full games—by combining **widgets** (modular, reusable components) on a **canvas** (the scene). Think of it as a middle ground between:

- **Canva/Figma** (easy drag-drop visual building)
- **Unity/Godot** (powerful game engine with hierarchies and components)
- **Scratch/Bolt** (visual programming through connections)

The vision: **Anyone can build games and interactive experiences by stacking widgets together like Lego blocks.**

### What Problems Are We Solving?

1. **The hierarchy system is fragmented** - Three parallel systems (TransformService, GameObject, Canvas entities) that don't talk to each other. Users can't see parent-child relationships or data flow.

2. **Widgets are isolated islands** - Each widget reinvents persistence, coordinates, and state management. A map builder widget can't share its grid with a character controller widget.

3. **No "Lego snap" experience** - Users can't see what connects to what. There's no visual feedback for compatible connections. Building feels like guesswork.

4. **Core engine gaps** - Missing 2D physics, gamepad support, and audio file playback. These gaps force widgets to implement their own solutions (badly).

5. **Map building is painful** - Spatial systems (grids, tiles, coordinates) live in widgets instead of core. Every map widget reinvents the wheel, and they can't interoperate.

### What's The Solution?

**A unified architecture where:**

1. **Hierarchy = Pipeline** - The scene tree IS the data flow graph. Same data, two views (tree view and node graph view).

2. **Slots are the connectors** - Widgets declare typed input/output slots. Compatible slots highlight when dragging. "If it snaps, it works."

3. **Core handles data + simulation** - Physics, tiles, coordinates, persistence live in the engine. Widgets don't need to reinvent these.

4. **Widgets handle UI + commands** - Widgets display data and emit commands. They're swappable and customizable.

5. **Multi-axis categorization** - Widgets are classified by Function (what it does), Data Type (what it works with), and Domain (where it's used). This enables smart discovery.

---

## The Vision: "Lego Snap" Experience

### For Non-Coders (The Dream)

```
User wants to build a farming game:

1. Drags "Character" widget onto canvas
   → System shows: "Character needs: Visual, Controller, Stats, Inventory"

2. Drags "Sprite" widget near Character
   → Sprite's output slot glows green (compatible!)
   → Drops it → Connection snaps into place

3. Opens widget browser, filters by "game + inventory"
   → Sees: "Simple Inventory", "Grid Inventory", "Equipment Slots"
   → Picks one, drags to Character's inventory slot

4. Continues stacking widgets...
   → Weather widget connects to Lighting
   → Crop widget connects to Inventory + Weather
   → Timer widget connects to Day/Night cycle

5. Hits "Play" → It works. No code written.
```

### For Coders (The Power)

```
Developer wants custom behavior:

1. Creates custom "CropGrowthAI" widget
   → Declares inputs: weather, soil_quality, time
   → Declares outputs: growth_stage, ready_to_harvest

2. Uploads widget to library
   → System auto-categorizes: Function=Automation, DataType=GameState, Domain=game

3. Widget appears in browser for all users
   → Shows as compatible with Crop widgets
   → Other devs can use it in their farming games
```

---

## Architecture Overview

### The Layer Cake

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER INTERFACE                           │
│  Canvas, Hierarchy Panel, Widget Browser, Property Inspector    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                          WIDGETS                                │
│  UI components that display data and emit commands              │
│  - Run in sandboxed iframes (security)                          │
│  - Declare slots (inputs/outputs)                               │
│  - Categorized by Function + DataType + Domain                  │
│  Examples: TerrainPalette, InventoryDisplay, CharacterSheet     │
└─────────────────────────────────────────────────────────────────┘
                              │
              Commands (paint, move, spawn) + Queries (getTile, getEntity)
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        CORE ENGINE                              │
│  Data storage + Simulation (runs every frame)                   │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐               │
│  │ Scene Graph │ │   Physics   │ │    Input    │               │
│  │ (hierarchy, │ │ (2D + 3D    │ │ (keyboard,  │               │
│  │  slots,     │ │  collision, │ │  mouse,     │               │
│  │  tiles)     │ │  forces)    │ │  gamepad)   │               │
│  └─────────────┘ └─────────────┘ └─────────────┘               │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐               │
│  │    Audio    │ │  Transform  │ │    Time     │               │
│  │ (playback,  │ │ (position,  │ │ (delta,     │               │
│  │  spatial)   │ │  hierarchy) │ │  fixed step)│               │
│  └─────────────┘ └─────────────┘ └─────────────┘               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       PERSISTENCE                               │
│  Supabase (cloud) + localStorage (offline)                      │
└─────────────────────────────────────────────────────────────────┘
```

### Core vs Widget: The Dividing Line

| Put in CORE if... | Put in WIDGET if... |
|-------------------|---------------------|
| Runs every frame (physics, rendering) | It's UI for a core system |
| Multiple widgets need simultaneous access | It's one way to visualize data |
| PostMessage latency would kill UX | Different users want different implementations |
| Needs platform APIs (WebGL, Gamepad, Audio) | It only emits commands, doesn't need real-time state |

---

## 1. CORE ENGINE ADDITIONS

### Purpose

The core engine provides the **foundation** that all widgets build upon. Without these systems in core, every widget must reinvent them—leading to incompatible implementations, duplicated code, and poor user experience.

**Current gaps:**
- No gamepad support (can't make console-style games)
- No 2D physics (can't make platformers, physics puzzles)
- Audio is procedural-only (can't play music or sound effects from files)
- Spatial data (grids, tiles) trapped in widgets (can't share between widgets)

### 1.1 Input System - Gamepad Support
**Priority:** High
**Status:** Missing
**Why:** Users want to build games playable with controllers. Currently impossible.

- [ ] Add Gamepad API support to input system
- [ ] Create unified input abstraction layer
- [ ] Normalize input events across all sources:
  - [ ] Keyboard → normalized events
  - [ ] Mouse/Pointer → normalized events
  - [ ] Touch → normalized events
  - [ ] Gamepad → normalized events (NEW)
- [ ] Define standard input event types:
  - [ ] `input:move { direction: {x, y}, magnitude: number }`
  - [ ] `input:look { x, y }` (right stick / mouse delta)
  - [ ] `input:action { button: string, pressed: boolean }`
- [ ] Support multiple connected gamepads
- [ ] Add gamepad button mapping configuration
- [ ] Test with both 2D canvas and 3D spatial modes

### 1.2 Physics System - 2D Support
**Priority:** High
**Status:** Missing (3D/VR exists via Rapier)
**Why:** Platformers, physics puzzles, and collision-based games require physics. Currently only VR has physics.

- [ ] Evaluate 2D physics engines (Rapier 2D, Matter.js, Planck.js)
- [ ] Implement 2D physics simulation in core
- [ ] Add collision detection for 2D entities
- [ ] Support collision shapes: box, circle, polygon
- [ ] Integrate with scene graph (physics bodies as entity property)
- [ ] Add physics body types: dynamic, kinematic, static
- [ ] Create physics query API: `raycast()`, `overlapPoint()`, `overlapArea()`
- [ ] Ensure physics runs in fixed timestep (already in GameObjectManager)
- [ ] Bridge tile maps to collision shapes automatically

### 1.3 Audio System - File Playback
**Priority:** Medium
**Status:** Partial (procedural synthesis only)
**Why:** Games need music and sound effects. Current system can only generate beeps.

- [ ] Add audio file loading (MP3, WAV, OGG)
- [ ] Implement audio playback with controls (play, pause, seek, volume)
- [ ] Add audio pooling for sound effects
- [ ] Support looping for background music
- [ ] Add spatial/3D audio positioning (optional)
- [ ] Create audio event system for widgets to trigger sounds
- [ ] Integrate with asset system for loading/caching

### 1.4 Spatial Data Systems (Maps/Tiles)
**Priority:** High
**Status:** Currently in widgets, should be core
**Why:** Every map widget (GameMap, HomeBuilder, IsometricGrid) reinvented tile storage. They can't share data or interoperate.

- [ ] Design unified TileMap data structure for scene graph
- [ ] Support multiple tile layers (ground, objects, collision, etc.)
- [ ] Implement grid coordinate system in core:
  - [ ] 2D regular grid
  - [ ] 2D isometric grid
  - [ ] 3D voxel grid (optional)
- [ ] Add coordinate transform utilities (screen ↔ world ↔ tile)
- [ ] Create tile query API: `getTileAt(x, y, layer)`, `setTile(x, y, layer, data)`
- [ ] Auto-generate collision map from tile data
- [ ] Integrate with persistence (save/load tile maps)
- [ ] Support tile metadata (walkable, elevation, properties)

### 1.5 Grid System - Unified
**Priority:** High
**Status:** Fragmented (canvas visual grid vs widget logic grids)
**Why:** Canvas has a visual grid. Widgets have their own logic grids. They don't match. Confusing for users.

- [ ] Consolidate grid configuration into core
- [ ] Separate visual grid (appearance) from logical grid (snapping, coordinates)
- [ ] Create grid snap API for widgets to use
- [ ] Support grid types: regular, isometric, hex (future)
- [ ] Allow per-scene grid configuration
- [ ] Ensure all spatial widgets use same coordinate system

### 1.6 Scene Export/Import
**Priority:** Medium
**Status:** Unclear
**Why:** Users need to share scenes, back them up, and move between devices.

- [ ] Audit current export capabilities
- [ ] Define scene export format (JSON structure)
- [ ] Include in export:
  - [ ] Scene graph hierarchy
  - [ ] Widget instances and state
  - [ ] Tile map data
  - [ ] Pipeline connections
  - [ ] Asset references
- [ ] Implement scene import with validation
- [ ] Support partial import (merge vs replace)
- [ ] Add export versioning for backward compatibility

---

## 2. HIERARCHY SYSTEM

### Purpose

The hierarchy system is the **spine** of StickerNest. It defines:
- What exists in a scene (nodes)
- How things relate (parent-child)
- How data flows (slot connections)

**Current problems:**
- Three parallel systems that don't talk to each other
- No visual representation of data flow
- Drag-drop reparenting marked as TODO
- Slots defined in types but UX not implemented

### 2.1 Core Types Reconciliation
**Priority:** High
**Status:** New types created, need integration
**Why:** We created new hierarchy.ts types, but existing SceneGraphService has its own. Need to align or replace.

- [ ] Review existing SceneGraphService implementation
- [ ] Align or replace with new hierarchy.ts types
- [ ] Ensure HierarchyNode supports all use cases:
  - [ ] Widgets
  - [ ] Entities (shapes, text, images)
  - [ ] Groups/folders
  - [ ] Prefabs
- [ ] Integrate slot system with existing port types
- [ ] Add transform inheritance to hierarchy nodes
- [ ] Test hierarchy operations (add, remove, reparent, duplicate)

### 2.2 Slot System - "Lego Snap" UX
**Priority:** High
**Status:** Types defined, UX not implemented
**Why:** This IS the "Lego snap" experience. Without this, widgets can't visually connect.

- [ ] Implement slot compatibility checking (uses existing portTypes)
- [ ] Create slot visualization components:
  - [ ] SlotIndicator (shows input/output points on widgets)
  - [ ] SlotPicker (dropdown of compatible slots)
  - [ ] ConnectionWire (visual line between connected slots)
- [ ] Implement drag-to-connect UX:
  - [ ] Start drag from output slot
  - [ ] Highlight compatible input slots
  - [ ] Dim incompatible slots
  - [ ] Snap connection on drop
- [ ] Add connection validation feedback (why can't these connect?)
- [ ] Support slot cardinality (single, optional, multiple)
- [ ] Integrate with undo/redo system

### 2.3 Hierarchy Panel UI
**Priority:** Medium
**Status:** Needs redesign for new system
**Why:** Users need to see and manipulate the scene structure.

- [ ] Design hierarchy panel that shows:
  - [ ] Tree view of scene nodes
  - [ ] Slot connections as secondary view
  - [ ] Category icons for quick identification
  - [ ] Drag-drop reordering
- [ ] Add context menu actions:
  - [ ] Add child
  - [ ] Duplicate
  - [ ] Delete
  - [ ] Group/ungroup
  - [ ] Create prefab
- [ ] Support multi-select operations
- [ ] Add search/filter by category, tag, name

---

## 3. WIDGET CATEGORIZATION SYSTEM

### Purpose

With hundreds of widgets, users need to **find the right one**. Categorization answers:
- "What widgets can I plug into this Character's AI slot?"
- "Show me all widgets for building games"
- "What creates images?"

**Current problems:**
- Widgets grouped by "vibes" (narrative, creative) not function
- No distinction between what something DOES vs what it works WITH
- Dialogue and Wiki were incorrectly treated as peers (they're not)

### 3.1 Multi-Axis Category Model
**Priority:** High
**Status:** Conceptualized, needs implementation
**Why:** Single-axis categorization fails. A Drawing Canvas is a "creative" widget AND an "image creator" AND a "tool". Need all three.

**The Three Axes:**

| Axis | Question | Examples |
|------|----------|----------|
| **Function** | What does it DO? | Creator, Display, Player, Connector, Container, Automation, Browser, Editor |
| **Data Type** | What does it work WITH? | Image, Audio, Text, Tiles, 3D Model, Structured Data |
| **Domain** | Where is it commonly USED? | game, creative, productivity, commerce, social |

**Example Classifications:**
- Drawing Canvas → `Creator` + `Image` + `[creative, art]`
- Database Bridge → `Connector` + `Structured Data` + `[data, persistence]`
- Inventory Widget → `Container` + `Items` + `[game, rpg]`
- Wiki Navigator → `Browser` + `Pages` + `[wiki, knowledge]`

- [ ] Finalize category axes definitions
- [ ] Update WidgetManifestV4 to include all three axes
- [ ] Create category metadata (icons, colors, descriptions)
- [ ] Build category-based filtering for widget library

### 3.2 Existing Widget Audit
**Priority:** Medium
**Status:** Not started
**Why:** Need to classify all existing widgets with new system to validate it works.

- [ ] Audit all existing widgets and classify by new system:
  - [ ] Wiki widgets (Navigator, Editor, Sticker, Theme)
  - [ ] Storybook widgets (6 widgets)
  - [ ] Game map widgets (GameMap, HomeBuilder, IsometricGrid)
  - [ ] All other builtin widgets
- [ ] Document each widget's:
  - [ ] Function role
  - [ ] Data types it handles
  - [ ] Domain tags
  - [ ] Input/output slots
- [ ] Identify widgets that need refactoring to fit new model

### 3.3 Widget Discovery UX
**Priority:** Medium
**Status:** Not designed
**Why:** The categorization is useless if users can't navigate it.

- [ ] Design "Lego bin" style widget browser:
  - [ ] Filter by function (show me all Displays)
  - [ ] Filter by data type (show me all Image widgets)
  - [ ] Filter by domain (show me all game widgets)
  - [ ] Search by name/tag
- [ ] Show compatible widgets when selecting a slot:
  - [ ] "This slot accepts Image → here are Image Creators"
- [ ] Suggest common connections based on category relationships

---

## 4. WIDGET MANIFEST CLEANUP

### Purpose

Widget manifests declare what a widget is, what it can do, and how it connects. Bad manifests = bad discovery = frustrated users.

**Current problems:**
- Manifests created in bulk without thinking about relationships
- "Narrative" category incorrectly groups unrelated widgets
- Slot definitions may not reflect actual widget capabilities

### 4.1 Fix Existing Manifests
**Priority:** Medium
**Status:** Several created with wrong approach

- [ ] Review manifests created in this session:
  - [ ] `/src/widgets/manifests/productivityManifests.ts`
  - [ ] `/src/widgets/manifests/creativeManifests.ts`
  - [ ] `/src/widgets/manifests/commerceManifests.ts`
  - [ ] `/src/widgets/manifests/socialManifests.ts`
- [ ] Update to use new multi-axis categorization
- [ ] Ensure slot definitions are accurate and useful
- [ ] Remove incorrect "narrative" groupings
- [ ] Verify each manifest reflects actual widget relationships

### 4.2 Manifest Conventions
**Priority:** Medium
**Status:** Needs documentation
**Why:** Without conventions, every widget author makes different choices. Inconsistency hurts discoverability.

- [ ] Document slot naming conventions
- [ ] Document event naming conventions
- [ ] Create manifest templates per function type:
  - [ ] "If building a Creator, use these slot patterns..."
  - [ ] "If building a Connector, expect these inputs..."
- [ ] Add manifest validation (lint for common issues)

---

## 5. CORE VS WIDGET BOUNDARY

### Purpose

The most important architectural decision: **what goes in core vs what stays as widgets?**

**The principle:**
- Core = Data + Simulation (shared state, frame-by-frame, platform APIs)
- Widget = UI + Commands (displays data, emits commands, swappable)

**Why this matters:**
- If we put too much in core → inflexible, hard to customize
- If we put too little in core → widgets reinvent everything, can't interoperate

### 5.1 Document the Boundary
**Priority:** High
**Status:** Conceptualized, needs formal documentation

- [ ] Create architecture document defining:
  - [ ] What MUST be core (frame-by-frame, shared state, platform APIs)
  - [ ] What SHOULD be widgets (UI, config, visualization)
  - [ ] How widgets communicate with core (commands + queries)
- [ ] Define command protocol for widgets → core:
  - [ ] `entity:move`, `entity:spawn`, `entity:destroy`
  - [ ] `tile:paint`, `tile:erase`, `tile:fill`
  - [ ] `physics:addBody`, `physics:applyForce`
  - [ ] `audio:play`, `audio:stop`
- [ ] Define query protocol for widgets reading core:
  - [ ] `getTileAt(x, y)`
  - [ ] `getEntityById(id)`
  - [ ] `raycast(origin, direction)`

### 5.2 Migrate Widget Logic to Core
**Priority:** High
**Status:** Not started
**Why:** Map building widgets currently have grid/tile logic that should be shared.

For map building specifically:
- [ ] Extract grid logic from GameMapWidget → core grid system
- [ ] Extract tile storage from widgets → scene graph
- [ ] Extract coordinate transforms from HomeBuilder → core transform utils
- [ ] Extract collision generation from IsometricGrid → core physics bridge
- [ ] Keep UI/palette/brush tools as widgets

### 5.3 Widget Command API
**Priority:** High
**Status:** Not implemented
**Why:** Widgets need a clean way to tell core "do this" without reaching into core internals.

- [ ] Design API for widgets to emit commands to core
- [ ] Commands should be:
  - [ ] Typed (know what parameters are expected)
  - [ ] Validated (core rejects invalid commands)
  - [ ] Undoable (integrate with undo system)
  - [ ] Serializable (for replay/debugging)
- [ ] Implement command handlers in core for:
  - [ ] Spatial operations (move, rotate, scale)
  - [ ] Tile operations (paint, erase, fill)
  - [ ] Entity operations (spawn, destroy, modify)

---

## 6. 2D/3D UNIFIED ARCHITECTURE

### Purpose

StickerNest supports both 2D canvas and 3D spatial experiences. The architecture should work for both without duplicating everything.

**The goal:** Same widget can work in 2D canvas and 3D spatial mode. Same input system handles keyboard AND gamepad. Same physics interface for 2D and 3D engines.

### 6.1 Ensure Architecture Works For Both
**Priority:** High
**Status:** Conceptualized

- [ ] Verify all core systems are dimension-agnostic:
  - [ ] Input system → works for 2D and 3D
  - [ ] Physics → separate 2D and 3D engines, same interface
  - [ ] Spatial data → TileMap (2D) vs VoxelMap (3D), same pattern
  - [ ] Transforms → 2D subset of 3D
- [ ] Define how scenes declare their dimensionality
- [ ] Allow widgets to work in both contexts where sensible
- [ ] Test same widget in 2D canvas and 3D spatial mode

### 6.2 Scene Type Configuration
**Priority:** Medium
**Status:** Not designed

- [ ] Add scene type to SceneRootNode:
  - [ ] `type: '2d' | '3d' | 'isometric' | 'hybrid'`
- [ ] Scene type determines:
  - [ ] Which physics engine to use
  - [ ] Which coordinate system
  - [ ] Which grid type
  - [ ] Which rendering pipeline
- [ ] Allow widgets to query scene type and adapt

---

## 7. DOCUMENTATION

### Purpose

Without documentation, knowledge lives only in code and contributors' heads. New team members and future-us need context.

### 7.1 Architecture Documentation
**Priority:** High
**Status:** Partial

- [ ] Update/create architecture docs:
  - [ ] `/Docs/HIERARCHY-ARCHITECTURE.md` - already exists, review
  - [ ] `/Docs/CORE-ENGINE-ARCHITECTURE.md` - NEW
  - [ ] `/Docs/WIDGET-PROTOCOL.md` - NEW
  - [ ] `/Docs/CATEGORIZATION-SYSTEM.md` - NEW
- [ ] Add diagrams showing:
  - [ ] Core vs Widget boundary
  - [ ] Data flow (commands, queries, events)
  - [ ] Hierarchy + Pipeline relationship

### 7.2 Widget Development Guide
**Priority:** Medium
**Status:** Not started

- [ ] Create guide for building new widgets:
  - [ ] How to declare slots
  - [ ] How to emit commands to core
  - [ ] How to read from scene graph
  - [ ] Categorization best practices
  - [ ] Testing widgets
- [ ] Include examples for each function type

---

## 8. TESTING & VALIDATION

### Purpose

Architecture decisions need validation. Example scenes prove the system works end-to-end.

### 8.1 Integration Tests
**Priority:** Medium
**Status:** Not started

- [ ] Test slot connections work end-to-end
- [ ] Test widget commands reach core and execute
- [ ] Test hierarchy operations (add, remove, reparent)
- [ ] Test 2D physics integration
- [ ] Test gamepad input reaches widgets
- [ ] Test tile map persistence

### 8.2 Example Scenes
**Priority:** Low
**Status:** Not started
**Why:** Real examples validate the architecture. If we can't build a farming sim with this system, the system is wrong.

- [ ] Create example scenes demonstrating:
  - [ ] Farming sim (character + inventory + crops + weather)
  - [ ] Platform game (character + physics + tiles + enemies)
  - [ ] Wiki/knowledge base (navigator + editor + stickers)
  - [ ] Storybook (pages + audio + automation)
- [ ] Use examples to validate architecture decisions

---

## SUMMARY BY PRIORITY

### High Priority (Foundation)
These must be done first. Everything else builds on them.

1. Gamepad input support
2. 2D physics system
3. Unified grid system in core
4. Tile map data in core (not widgets)
5. Slot system UX ("Lego snap")
6. Core vs Widget boundary documentation
7. Multi-axis categorization model
8. Widget command API

### Medium Priority (Build Out)
Important, but can wait until foundation is solid.

1. Audio file playback
2. Scene export/import
3. Hierarchy panel UI redesign
4. Widget audit and reclassification
5. Fix existing manifests
6. Widget discovery UX
7. Architecture documentation

### Low Priority (Polish)
Nice to have. Validates the system works.

1. Example scenes
2. Widget development guide
3. Hex grid support (future)
4. Advanced spatial audio

---

## Key Insights From This Session

1. **Hierarchy = Pipeline**
   Same data, different visualizations. The scene tree IS the data flow graph. Users can view it as a tree (hierarchy panel) or as a node graph (pipeline view).

2. **Categories answer different questions**
   - Function: "What does it DO?" (Creator, Display, Connector...)
   - Data Type: "What does it work WITH?" (Image, Audio, Tiles...)
   - Domain: "Where is it commonly USED?" (game, creative, productivity...)

3. **Core vs Widget boundary**
   - Core: Data + Simulation (frame-by-frame, shared state, platform APIs)
   - Widget: UI + Commands (emits commands, displays data, swappable)

4. **Map building friction was a symptom**
   The real problem: spatial systems (grids, tiles, coordinates) were in widgets instead of core. Each widget reinvented them. They couldn't share data.

5. **Don't hardcode unless necessary**
   Only put things in core if: it runs every frame, needs shared state, requires platform APIs, or postMessage latency is unacceptable.

6. **2D and 3D should share architecture**
   Same input system, same command protocol, same widget model. Different physics engines and coordinate systems, but same patterns.

---

## Files Created This Session

| File | Purpose |
|------|---------|
| `/src/types/hierarchy.ts` | Core hierarchy types (HierarchyNode, Slots, etc.) |
| `/src/types/widgetCategories.ts` | Category taxonomy (needs revision) |
| `/src/services/SceneGraphService.ts` | Scene graph Zustand store |
| `/src/widgets/manifests/exampleManifestsV4.ts` | Game widget examples |
| `/src/widgets/manifests/productivityManifests.ts` | Productivity widgets |
| `/src/widgets/manifests/creativeManifests.ts` | Creative widgets |
| `/src/widgets/manifests/commerceManifests.ts` | Commerce widgets |
| `/src/widgets/manifests/socialManifests.ts` | Social widgets |
| `/Docs/HIERARCHY-ARCHITECTURE.md` | Architecture documentation |
| `/Docs/HIERARCHY-UX-DESIGN.md` | UX design documentation |
| `/Docs/TODO-HIERARCHY-ENGINE-2026-01-29.md` | This file |

---

## Questions For Future Sessions

1. Should physics be opt-in per scene, or always running?
2. How do prefabs work with slot connections?
3. What's the migration path for existing canvases?
4. How does multiplayer/collaboration interact with this?
5. Should widgets be able to create other widgets?

---

*This TODO list should be reviewed and updated as work progresses.*

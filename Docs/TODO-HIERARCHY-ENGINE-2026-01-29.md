# StickerNest V4 - Hierarchy & Engine TODO List

**Date:** 2026-01-29
**Session:** Architecture Review & Planning
**Branch:** `claude/review-hierarchy-system-2w3Cg`

---

## Overview

This document captures all planned work from the hierarchy system review session. The goal is to create a "Lego snap" experience where widgets connect via typed slots, scenes are hierarchical, and the core engine handles data/simulation while widgets handle UI/commands.

---

## 1. CORE ENGINE ADDITIONS

### 1.1 Input System - Gamepad Support
**Priority:** High
**Status:** Missing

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

- [ ] Consolidate grid configuration into core
- [ ] Separate visual grid (appearance) from logical grid (snapping, coordinates)
- [ ] Create grid snap API for widgets to use
- [ ] Support grid types: regular, isometric, hex (future)
- [ ] Allow per-scene grid configuration
- [ ] Ensure all spatial widgets use same coordinate system

### 1.6 Scene Export/Import
**Priority:** Medium
**Status:** Unclear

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

### 2.1 Core Types Reconciliation
**Priority:** High
**Status:** New types created, need integration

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

### 3.1 Multi-Axis Category Model
**Priority:** High
**Status:** Conceptualized, needs implementation

- [ ] Finalize category axes:
  - [ ] **Function**: What does it DO? (Creator, Transformer, Display, Player, Connector, Container, Automation, Browser, Editor, Input, Settings, Library)
  - [ ] **Data Type**: What does it work WITH? (Image, Audio, Text, Structured Data, Tiles, 3D Model, Widget Refs, etc.)
  - [ ] **Domain Tags**: Where is it commonly USED? (game, creative, productivity, commerce, social, narrative, etc.)
- [ ] Update WidgetManifestV4 to include all three axes
- [ ] Create category metadata (icons, colors, descriptions)
- [ ] Build category-based filtering for widget library

### 3.2 Existing Widget Audit
**Priority:** Medium
**Status:** Not started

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

- [ ] Document slot naming conventions
- [ ] Document event naming conventions
- [ ] Create manifest templates per function type:
  - [ ] "If building a Creator, use these slot patterns..."
  - [ ] "If building a Connector, expect these inputs..."
- [ ] Add manifest validation (lint for common issues)

---

## 5. CORE VS WIDGET BOUNDARY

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

For map building specifically:
- [ ] Extract grid logic from GameMapWidget → core grid system
- [ ] Extract tile storage from widgets → scene graph
- [ ] Extract coordinate transforms from HomeBuilder → core transform utils
- [ ] Extract collision generation from IsometricGrid → core physics bridge
- [ ] Keep UI/palette/brush tools as widgets

### 5.3 Widget Command API
**Priority:** High
**Status:** Not implemented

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

- [ ] Create example scenes demonstrating:
  - [ ] Farming sim (character + inventory + crops + weather)
  - [ ] Platform game (character + physics + tiles + enemies)
  - [ ] Wiki/knowledge base (navigator + editor + stickers)
  - [ ] Storybook (pages + audio + automation)
- [ ] Use examples to validate architecture decisions

---

## SUMMARY BY PRIORITY

### High Priority (Foundation)
1. Gamepad input support
2. 2D physics system
3. Unified grid system in core
4. Tile map data in core (not widgets)
5. Slot system UX ("Lego snap")
6. Core vs Widget boundary documentation
7. Multi-axis categorization model
8. Widget command API

### Medium Priority (Build Out)
1. Audio file playback
2. Scene export/import
3. Hierarchy panel UI redesign
4. Widget audit and reclassification
5. Fix existing manifests
6. Widget discovery UX
7. Architecture documentation

### Low Priority (Polish)
1. Example scenes
2. Widget development guide
3. Hex grid support (future)
4. Advanced spatial audio

---

## NOTES FROM SESSION

### Key Insights

1. **Hierarchy = Pipeline**: Same data, different visualizations. The scene tree IS the data flow graph.

2. **Categories answer different questions**:
   - Function: "What does it DO?"
   - Data Type: "What does it work WITH?"
   - Domain: "Where is it commonly USED?"

3. **Core vs Widget boundary**:
   - Core: Data + Simulation (frame-by-frame, shared state, platform APIs)
   - Widget: UI + Commands (emits commands, displays data, swappable)

4. **Map building friction**: Caused by spatial systems being in widgets instead of core. Grid, tiles, coordinates should be core; palettes and tools should be widgets.

5. **Don't hardcode unless**: It runs every frame, needs shared state, requires platform APIs, or postMessage latency is unacceptable.

### Files Created This Session

- `/src/types/hierarchy.ts` - Core hierarchy types
- `/src/types/widgetCategories.ts` - Category taxonomy (needs revision)
- `/src/services/SceneGraphService.ts` - Scene graph implementation
- `/src/widgets/manifests/exampleManifestsV4.ts` - Game widget examples
- `/src/widgets/manifests/productivityManifests.ts` - Productivity widgets
- `/src/widgets/manifests/creativeManifests.ts` - Creative widgets
- `/src/widgets/manifests/commerceManifests.ts` - Commerce widgets
- `/src/widgets/manifests/socialManifests.ts` - Social widgets
- `/Docs/HIERARCHY-ARCHITECTURE.md` - Architecture docs
- `/Docs/HIERARCHY-UX-DESIGN.md` - UX design docs

---

*This TODO list should be reviewed and updated as work progresses.*

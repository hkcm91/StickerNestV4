# StickerNest V4 - Hierarchy & Engine TODO List

**Date:** 2026-01-29
**Session:** Architecture Review & Planning
**Branch:** `claude/review-hierarchy-system-2w3Cg`

---

# PART 1: CONTEXT

## Why Does StickerNest Exist?

### The Problem With Existing Tools

| Tool | Good At | Bad At |
|------|---------|--------|
| **Canva/Figma** | Easy drag-drop, beautiful results | No interactivity, no games, no logic |
| **Unity/Godot** | Powerful, professional games | Steep learning curve, intimidating for non-coders |
| **Scratch** | Visual programming, kid-friendly | Limited visuals, can't make "real" games |
| **RPG Maker** | Easy game making | Only makes one type of game |

**The gap:** There's no tool where a non-coder can drag widgets together to make an interactive game, while a coder can extend it with custom logic.

### What StickerNest Should Be

**StickerNest is a creative platform where you build interactive experiences by connecting widgets like Lego blocks.**

- **For non-coders:** Drag a Character widget, snap an Inventory widget to it, snap a Sprite widget to it. Hit play. It works.
- **For coders:** Build custom widgets, upload them, share them. Other people can use your AI brain in their games.
- **For both:** The same project can be viewed as a visual tree (hierarchy) or a node graph (pipeline). Same data, different views.

### Why "Lego Blocks"?

Lego works because:
1. **Compatible pieces connect** - You can't force incompatible pieces together
2. **You see what's possible** - The pegs and holes tell you what fits
3. **No wrong moves** - If it snaps, it works
4. **Progressive complexity** - Start simple, add more pieces

StickerNest should work the same way with widgets.

---

## Glossary

**Read this first.** These terms are used throughout the document.

| Term | Definition | Example |
|------|------------|---------|
| **Widget** | A reusable, self-contained component that does one thing | Inventory widget, Character widget, Timer widget |
| **Canvas** | The 2D workspace where you place widgets | Like a Figma artboard |
| **Scene** | The runtime version of a canvas. Canvas = edit time, Scene = play time | When you hit "Play", the canvas becomes a scene |
| **Hierarchy** | The parent-child tree structure of everything in a scene | Character contains Sprite, Inventory, AI as children |
| **Slot** | A typed connection point on a widget. Inputs receive data, outputs send data | Character has an "inventory" input slot that accepts Inventory widgets |
| **Connection** | A link between an output slot and an input slot | Inventory.items → HUD.displayItems |
| **Pipeline** | A chain of connected widgets where data flows through | Database → Filter → Display |
| **Scene Graph** | The data structure that holds all nodes, their relationships, and connections | The "source of truth" for what exists |
| **Core Engine** | Built-in systems that widgets depend on (physics, input, audio) | Not swappable, always available |
| **Manifest** | A JSON declaration of what a widget is, what slots it has, what it needs | Like a widget's "spec sheet" |
| **Category** | A classification for discoverability | "Creator", "Display", "Connector" |
| **Domain** | The use-case area a widget belongs to | "game", "productivity", "creative" |

---

## Visual: What Are Slots?

Slots are the "Lego pegs" that let widgets connect.

```
┌─────────────────────────────────────┐
│         CHARACTER WIDGET            │
│                                     │
│  ┌─────────┐        ┌─────────┐    │
│  │ visual  │◄──     │position │────►│   ← Output: sends data OUT
│  │ (input) │        │(output) │    │
│  └─────────┘        └─────────┘    │
│  ┌─────────┐        ┌─────────┐    │
│  │   ai    │◄──     │ health  │────►│
│  │ (input) │        │(output) │    │
│  └─────────┘        └─────────┘    │
│  ┌─────────┐        ┌─────────┐    │
│  │  stats  │◄──     │ events  │────►│
│  │ (input) │        │(output) │    │
│  └─────────┘        └─────────┘    │
│  ┌─────────┐                       │
│  │inventory│◄──   ← Input: receives data IN
│  │ (input) │                       │
│  └─────────┘                       │
└─────────────────────────────────────┘

Inputs (◄):  What this widget NEEDS from other widgets
Outputs (►): What this widget PROVIDES to other widgets
```

### How Connections Work

```
┌──────────────┐         ┌──────────────┐
│    SPRITE    │         │  CHARACTER   │
│              │         │              │
│   image ────►├────────►├─► visual     │
│              │         │              │
└──────────────┘         └──────────────┘
      │                        │
      │    Output "image"      │    Input "visual"
      │    Type: Image         │    Type: Image
      │                        │
      └────── COMPATIBLE! ─────┘
              (both are Image type)
```

### The "Lego Snap" UX

```
DRAGGING A SPRITE WIDGET:

Before drop:
┌──────────────┐         ┌──────────────┐
│    SPRITE    │         │  CHARACTER   │
│    ~~~~~~    │ drag    │              │
│   image ────►├ ─ ─ ─ ─►├─► visual ●   │  ← Green dot: COMPATIBLE
│              │         │              │
└──────────────┘         │─► ai     ○   │  ← Gray dot: INCOMPATIBLE
                         │              │     (AI needs AI type, not Image)
                         └──────────────┘

After drop:
┌──────────────┐         ┌──────────────┐
│    SPRITE    │─────────│  CHARACTER   │
│   image ─────┼────────►├─► visual ●   │  ← Connected!
│              │         │              │
└──────────────┘         └──────────────┘
```

---

## Before & After

### BEFORE: Map Building Today

```
┌─────────────────────────────────────────────────────────────┐
│                     CURRENT STATE                           │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  GameMapWidget          HomeBuilder          IsometricGrid  │
│  ┌─────────────┐       ┌─────────────┐      ┌─────────────┐│
│  │ Own grid    │       │ Own grid    │      │ Own grid    ││
│  │ Own tiles   │       │ Own tiles   │      │ Own tiles   ││
│  │ Own coords  │       │ Own coords  │      │ Own coords  ││
│  │ No persist  │       │ localStorage│      │ Manual save ││
│  └─────────────┘       └─────────────┘      └─────────────┘│
│        │                     │                    │         │
│        └─────────────────────┴────────────────────┘         │
│                              │                              │
│                    CANNOT SHARE DATA                        │
│              (each reinvented everything)                   │
│                                                             │
└─────────────────────────────────────────────────────────────┘

Problems:
- 3 different grid implementations
- 3 different tile formats
- 3 different persistence approaches
- Character widget can't read tiles from any of them
- Physics can't use tile collision data
```

### AFTER: Map Building With New Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      NEW ARCHITECTURE                       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  WIDGETS (UI + Commands)                                    │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │TerrainPalette│  │ BrushTool   │  │  MiniMap    │         │
│  │ (emits paint │  │(emits paint │  │(reads tiles,│         │
│  │  commands)   │  │ patterns)   │  │ displays)   │         │
│  └──────┬───────┘  └──────┬──────┘  └──────┬──────┘         │
│         │                 │                │                │
│         │ paint cmd       │ paint cmd      │ query          │
│         ▼                 ▼                ▼                │
│  ═══════════════════════════════════════════════════════   │
│                     CORE ENGINE                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │                    SCENE GRAPH                       │   │
│  │  ┌───────────┐  ┌───────────┐  ┌───────────┐        │   │
│  │  │  TileMap  │  │   Grid    │  │ Transform │        │   │
│  │  │  (tiles)  │  │  (coords) │  │  (spatial)│        │   │
│  │  └─────┬─────┘  └───────────┘  └───────────┘        │   │
│  │        │                                             │   │
│  │        ▼                                             │   │
│  │  ┌───────────┐                                       │   │
│  │  │  Physics  │ ← Auto-generates collision from tiles │   │
│  │  │(collision)│                                       │   │
│  │  └───────────┘                                       │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  Benefits:                                                  │
│  ✓ One grid system, shared by all                          │
│  ✓ Tiles stored in scene graph, auto-persisted             │
│  ✓ Physics reads tiles automatically                       │
│  ✓ Any widget can query tiles                              │
│  ✓ Swap TerrainPalette for different UI, same data         │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Widget Categorization: Concrete Examples

### The Three Axes Explained

Every widget is classified on THREE axes:

| Axis | Question It Answers | Why It Matters |
|------|---------------------|----------------|
| **Function** | "What does it DO?" | Groups widgets by behavior |
| **Data Type** | "What does it work WITH?" | Determines slot compatibility |
| **Domain** | "Where is it commonly USED?" | Filters for use-case |

### Real Widget Classifications

| Widget | Function | Data Type | Domain Tags |
|--------|----------|-----------|-------------|
| Drawing Canvas | Creator | Image | creative, art |
| Wiki Navigator | Browser | Pages | wiki, knowledge, productivity |
| Wiki Page Editor | Editor | Pages, Text | wiki, knowledge |
| Wiki Sticker | Display | Pages | wiki, knowledge |
| Story Player | Player | Text, Audio | narrative, storybook |
| Audio Recorder | Creator | Audio | narrative, creative |
| Auto Page Turner | Automation | Triggers | narrative, storybook |
| Storybook | Container | Pages, Entities | narrative, storybook |
| Character Widget | Container | Entities | game |
| Inventory Widget | Container | Items | game, rpg |
| Stats Widget | Display | Numbers | game, rpg |
| Database Bridge | Connector | Structured Data | data, persistence |
| Chat Widget | Display, Input | Messages | social, communication |
| Color Picker | Input | Color | creative, utility |
| Timer Widget | Automation | Time | game, productivity |
| Product Card | Display | Product Data | commerce |
| Shopping Cart | Container | Items | commerce |
| HomeBuilder | Editor | 3D Geometry | spatial, building |
| GameMapWidget | Editor | Tiles | game, mapping |
| Sprite Widget | Display | Image | game, visual |

### How Categories Enable Discovery

**Scenario: User has a Character widget, clicks on empty "visual" input slot**

System knows:
- Slot type: `Image` or `widget_ref` to visual widgets
- Slot suggests categories: `sprite`, `model`, `animation`

System shows:
```
Compatible widgets for "visual" slot:
┌────────────────────────────────────────────┐
│ 🎨 Creators (make new visuals)             │
│    • Drawing Canvas                        │
│    • Sprite Creator                        │
│                                            │
│ 🖼️ Displays (show existing visuals)        │
│    • Sprite Widget                         │
│    • Animated Sprite                       │
│    • 3D Model Viewer                       │
│                                            │
│ 🔌 Connectors (load from external)         │
│    • Asset Browser                         │
│    • Database Image Loader                 │
└────────────────────────────────────────────┘
```

---

# PART 2: WHAT WE'RE BUILDING

## Task Dependencies

Not all tasks can be done in parallel. Here's what blocks what:

```
                    ┌─────────────────┐
                    │ Define Core vs  │
                    │ Widget Boundary │
                    └────────┬────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
     ┌────────────────┐ ┌─────────┐ ┌──────────────┐
     │ Widget Command │ │  Grid   │ │   TileMap    │
     │      API       │ │ in Core │ │   in Core    │
     └───────┬────────┘ └────┬────┘ └──────┬───────┘
             │               │             │
             │               └──────┬──────┘
             │                      │
             ▼                      ▼
     ┌────────────────┐    ┌───────────────┐
     │  Slot System   │    │  2D Physics   │
     │      UX        │    │  (uses tiles) │
     └───────┬────────┘    └───────────────┘
             │
             ▼
     ┌────────────────┐
     │   Hierarchy    │
     │   Panel UI     │
     └────────────────┘

     ┌─────────────────┐
     │ Gamepad Input   │ ← Can be done in parallel
     └─────────────────┘

     ┌─────────────────┐
     │ Audio Playback  │ ← Can be done in parallel
     └─────────────────┘
```

### Critical Path (Must Be Sequential)

1. **Define Core vs Widget Boundary** → Unblocks everything else
2. **Widget Command API** → How widgets talk to core
3. **Grid + TileMap in Core** → Foundation for spatial widgets
4. **2D Physics** → Needs tile data for collision
5. **Slot System UX** → Needs command API working
6. **Hierarchy Panel** → Needs slot system working

### Parallel Work (Can Start Anytime)

- Gamepad input support
- Audio file playback
- Widget categorization model
- Documentation

---

# PART 3: THE TASKS

## 1. CORE ENGINE ADDITIONS

### 1.1 Input System - Gamepad Support

**What:** Add gamepad/controller support to the input system.

**Why:** Users want to build games playable with controllers. Currently impossible.

**Success Criteria:**
- [ ] Can detect when gamepad is connected/disconnected
- [ ] Can read button presses (A, B, X, Y, triggers, bumpers)
- [ ] Can read analog stick values (-1 to 1 on each axis)
- [ ] Input is normalized (same event format as keyboard/mouse)
- [ ] Works in both 2D canvas and 3D spatial modes
- [ ] Multiple gamepads supported (local multiplayer)

**Tasks:**
- [ ] Add Gamepad API polling to input system
- [ ] Create unified input event types:
  ```typescript
  { type: 'move', direction: {x, y}, magnitude: number }
  { type: 'action', button: string, pressed: boolean }
  { type: 'look', delta: {x, y} }
  ```
- [ ] Add gamepad button mapping configuration
- [ ] Test with Xbox and PlayStation controllers

**Blocked By:** Nothing (can start now)

**Blocks:** Nothing critical

---

### 1.2 Physics System - 2D Support

**What:** Add 2D physics simulation (collision, gravity, forces).

**Why:** Platformers, physics puzzles, and collision-based games require this. Currently only VR has physics.

**Success Criteria:**
- [ ] Objects can collide with each other
- [ ] Gravity pulls objects down (configurable)
- [ ] Can apply forces/impulses to objects
- [ ] Tile maps auto-generate collision shapes
- [ ] Physics runs in fixed timestep (deterministic)
- [ ] Can query: "what's at this point?" / "raycast from A to B"

**Tasks:**
- [ ] Evaluate engines: Rapier 2D vs Matter.js vs Planck.js
- [ ] Implement physics world in core
- [ ] Add collision shapes: box, circle, polygon
- [ ] Integrate with scene graph (physics body = node property)
- [ ] Bridge TileMap → collision shapes
- [ ] Add query API: `raycast()`, `overlapPoint()`, `overlapArea()`
- [ ] Ensure fixed timestep (already in GameObjectManager)

**Blocked By:** TileMap in Core (for tile collision)

**Blocks:** Collision-based game examples

---

### 1.3 Audio System - File Playback

**What:** Play audio files (music, sound effects), not just procedural beeps.

**Why:** Games need music and sound effects from files.

**Success Criteria:**
- [ ] Can load MP3, WAV, OGG files
- [ ] Can play/pause/stop/seek audio
- [ ] Can loop audio (for music)
- [ ] Can adjust volume per-sound and globally
- [ ] Sound effects can overlap (pooling)
- [ ] Widgets can trigger sounds via commands

**Tasks:**
- [ ] Add audio file loading to asset system
- [ ] Implement AudioPlayer with standard controls
- [ ] Add sound pooling for effects
- [ ] Create widget command: `audio:play { src, volume, loop }`
- [ ] Add spatial audio positioning (optional, for 3D)

**Blocked By:** Nothing (can start now)

**Blocks:** Games with sound

---

### 1.4 Spatial Data Systems (Maps/Tiles)

**What:** Move tile/map data from widgets into core engine.

**Why:** Currently GameMapWidget, HomeBuilder, and IsometricGrid each have their own tile storage. They can't share data. Physics can't read tiles for collision.

**Success Criteria:**
- [ ] TileMap is a core data structure in scene graph
- [ ] Any widget can read tiles: `getTileAt(x, y, layer)`
- [ ] Any widget can write tiles: `setTile(x, y, layer, data)`
- [ ] Tiles support multiple layers (ground, objects, collision)
- [ ] Tiles support metadata (walkable, elevation, custom properties)
- [ ] Tiles auto-persist with scene
- [ ] Physics can read tile collision layer

**Tasks:**
- [ ] Design TileMap data structure
- [ ] Add TileMap as node type in scene graph
- [ ] Implement tile query/mutation API
- [ ] Support layers and metadata
- [ ] Integrate with persistence
- [ ] Bridge to physics (collision layer → shapes)

**Blocked By:** Core vs Widget Boundary definition

**Blocks:** 2D Physics (needs tiles), Map widgets refactor

---

### 1.5 Grid System - Unified

**What:** One grid system used by all widgets, not separate visual/logic grids.

**Why:** Canvas has a visual grid (for alignment). Widgets have logic grids (for tile snapping). They don't match. Confusing.

**Success Criteria:**
- [ ] One grid configuration per scene
- [ ] Visual grid and snap grid use same settings
- [ ] Grid types supported: regular, isometric
- [ ] All spatial widgets use `core.grid.snap(position)`
- [ ] Grid settings persist with scene

**Tasks:**
- [ ] Consolidate grid config into scene settings
- [ ] Separate visual rendering from logical snapping
- [ ] Create grid API: `snap()`, `worldToTile()`, `tileToWorld()`
- [ ] Support regular and isometric grids
- [ ] Update all spatial widgets to use core grid

**Blocked By:** Core vs Widget Boundary definition

**Blocks:** Consistent spatial editing

---

### 1.6 Scene Export/Import

**What:** Export a complete scene as a file, import it elsewhere.

**Why:** Users need to share scenes, back them up, move between devices.

**Success Criteria:**
- [ ] Can export scene as JSON file
- [ ] Export includes: hierarchy, widgets, tiles, connections, settings
- [ ] Can import scene file
- [ ] Import validates data before applying
- [ ] Version number in export for future compatibility

**Tasks:**
- [ ] Define export JSON schema
- [ ] Implement export function
- [ ] Implement import with validation
- [ ] Handle asset references (images, audio)
- [ ] Add version field for compatibility

**Blocked By:** TileMap in Core, Slot System

**Blocks:** Sharing/backup features

---

## 2. HIERARCHY SYSTEM

### 2.1 Core vs Widget Boundary Documentation

**What:** Formally define what belongs in core vs what stays as widgets.

**Why:** Without this, we'll keep putting things in the wrong place. This is the foundational decision.

**Success Criteria:**
- [ ] Clear written criteria for "this goes in core"
- [ ] Clear written criteria for "this stays as widget"
- [ ] Command protocol defined (widget → core)
- [ ] Query protocol defined (widget reads core)
- [ ] Document reviewed and agreed upon

**The Criteria:**

| Put in CORE if... | Put in WIDGET if... |
|-------------------|---------------------|
| Runs every frame (60fps) | It's UI for a core system |
| Multiple widgets need simultaneous read/write | It's one visualization of data |
| PostMessage latency (1-10ms) breaks it | Users might want different implementations |
| Needs platform API (WebGL, Gamepad, AudioContext) | It only emits commands |
| Must be available even if no widgets loaded | It could be optional |

**Tasks:**
- [ ] Write architecture document with criteria
- [ ] Define command protocol (typed, validated, undoable)
- [ ] Define query protocol
- [ ] Review with team

**Blocked By:** Nothing (this is first!)

**Blocks:** Everything else

---

### 2.2 Widget Command API

**What:** How widgets send commands to core ("paint this tile", "play this sound").

**Why:** Widgets can't directly access core (they're in iframes). Need a clean command protocol.

**Success Criteria:**
- [ ] Widgets can emit typed commands
- [ ] Core validates commands before executing
- [ ] Invalid commands rejected with error message
- [ ] Commands integrate with undo/redo
- [ ] Commands are serializable (for replay/debug)

**Command Examples:**
```typescript
// Tile commands
{ type: 'tile:paint', x: 5, y: 3, layer: 'ground', data: { terrain: 'grass' } }
{ type: 'tile:erase', x: 5, y: 3, layer: 'ground' }
{ type: 'tile:fill', area: {x:0,y:0,w:10,h:10}, layer: 'ground', data: {...} }

// Entity commands
{ type: 'entity:move', id: 'player', position: {x: 100, y: 200} }
{ type: 'entity:spawn', template: 'enemy', position: {x: 50, y: 50} }
{ type: 'entity:destroy', id: 'enemy-1' }

// Audio commands
{ type: 'audio:play', src: 'jump.mp3', volume: 0.8 }
{ type: 'audio:stop', id: 'music-1' }

// Physics commands
{ type: 'physics:applyForce', id: 'ball', force: {x: 0, y: -500} }
```

**Tasks:**
- [ ] Define command type schema
- [ ] Implement command router in core
- [ ] Add validation per command type
- [ ] Integrate with undo/redo system
- [ ] Add command logging for debugging

**Blocked By:** Core vs Widget Boundary doc

**Blocks:** All widget ↔ core communication

---

### 2.3 Slot System UX - "Lego Snap"

**What:** Visual interface for connecting widget slots.

**Why:** This IS the "Lego snap" experience. Without visible, interactive slots, users can't build by connecting.

**Success Criteria:**
- [ ] Slots visible on widgets (dots/ports on edges)
- [ ] Dragging from output slot highlights compatible inputs
- [ ] Incompatible slots are dimmed/hidden
- [ ] Dropping creates connection with visual wire
- [ ] Can click connection to delete it
- [ ] Connection validation shows WHY incompatible

**Tasks:**
- [ ] Create SlotIndicator component (the dots)
- [ ] Create ConnectionWire component (the lines)
- [ ] Implement drag-to-connect interaction
- [ ] Add compatibility checking during drag (use portTypes)
- [ ] Show validation messages ("Image ≠ Audio")
- [ ] Integrate with undo/redo

**Blocked By:** Widget Command API

**Blocks:** Hierarchy Panel UI

---

### 2.4 Hierarchy Panel UI

**What:** Tree view showing scene structure + connections.

**Why:** Users need to see what's in their scene and how it's connected.

**Success Criteria:**
- [ ] Shows all nodes as tree
- [ ] Shows slot connections as secondary info
- [ ] Can drag to reorder/reparent nodes
- [ ] Can search/filter by name, category, tag
- [ ] Can select multiple nodes
- [ ] Right-click context menu for actions

**Tasks:**
- [ ] Design panel layout
- [ ] Implement tree rendering
- [ ] Add drag-drop reordering
- [ ] Add connection visualization
- [ ] Add search/filter
- [ ] Add context menu (delete, duplicate, group, etc.)

**Blocked By:** Slot System UX

**Blocks:** Complete editing experience

---

## 3. WIDGET CATEGORIZATION

### 3.1 Multi-Axis Category Model

**What:** Classify widgets by Function + Data Type + Domain.

**Why:** Single-axis fails. "Narrative" groups unrelated things. Need multiple lenses.

**Success Criteria:**
- [ ] Every widget has: Function, DataType, DomainTags
- [ ] Function list is finite and clear
- [ ] DataType matches slot types
- [ ] Domain tags are freeform but suggested
- [ ] Can filter widget browser by any axis

**The Axes:**

**Function (what it DOES):**
- Creator - Makes new data (Drawing Canvas, Audio Recorder)
- Editor - Modifies existing data (Image Editor, Wiki Editor)
- Display - Shows data read-only (Sprite, Stats Display, Card)
- Player - Plays media with controls (Video Player, Story Player)
- Browser - Navigates/searches data (Wiki Navigator, Asset Browser)
- Connector - Bridges to external data (Database Bridge, API Connector)
- Container - Holds other things (Storybook, Inventory, Character)
- Automation - Runs logic/timing (Timer, Auto Page Turner, AI Brain)
- Input - Collects user input (Color Picker, Form, Text Field)
- Settings - Configures appearance/behavior (Theme Controller)

**Data Type (what it works WITH):**
- Image, Audio, Video, Text, RichText
- Pages, Items, Entities, Tiles
- Numbers, Booleans, Structured Data
- Widget References, Events/Triggers

**Domain (where it's commonly USED):**
- game, creative, productivity, commerce, social
- narrative, wiki, spatial, data, utility

**Tasks:**
- [ ] Finalize Function list
- [ ] Map DataTypes to slot types
- [ ] Create suggested Domain tags
- [ ] Update WidgetManifestV4 schema
- [ ] Create category metadata (icons, colors)

**Blocked By:** Nothing

**Blocks:** Widget discovery UX

---

### 3.2 Widget Audit

**What:** Classify all existing widgets with new system.

**Why:** Validates the model works. Identifies widgets that need refactoring.

**Success Criteria:**
- [ ] Every builtin widget classified
- [ ] Classification feels natural (not forced)
- [ ] Edge cases documented

**Tasks:**
- [ ] Audit Wiki widgets (4)
- [ ] Audit Storybook widgets (6)
- [ ] Audit Map widgets (3)
- [ ] Audit all other builtins
- [ ] Document edge cases and decisions

**Blocked By:** Category model finalized

**Blocks:** Manifest updates

---

## 4. DOCUMENTATION

### 4.1 Architecture Documentation

**What:** Written documentation of the architecture.

**Why:** Knowledge can't live only in code. New contributors need context.

**Success Criteria:**
- [ ] Core vs Widget boundary documented
- [ ] Command/Query protocols documented
- [ ] Slot system documented
- [ ] Diagrams included

**Documents to Create:**
- [ ] `/Docs/CORE-ENGINE-ARCHITECTURE.md`
- [ ] `/Docs/WIDGET-PROTOCOL.md`
- [ ] `/Docs/CATEGORIZATION-SYSTEM.md`
- [ ] Update `/Docs/HIERARCHY-ARCHITECTURE.md`

**Blocked By:** Implementation decisions made

**Blocks:** Onboarding, future maintenance

---

## 5. TESTING & VALIDATION

### 5.1 Example Scenes

**What:** Build real examples to validate the architecture.

**Why:** If we can't build a farming sim with this system, the system is wrong.

**Success Criteria:**
- [ ] Farming sim works (character, inventory, tiles, weather)
- [ ] Platformer works (character, physics, tiles, enemies)
- [ ] Wiki works (navigator, editor, stickers)
- [ ] All built WITHOUT special-casing in core

**Tasks:**
- [ ] Build farming sim example
- [ ] Build platformer example
- [ ] Build wiki example
- [ ] Document any architecture issues found

**Blocked By:** Core engine complete, Slot UX complete

**Blocks:** Confidence in architecture

---

# PART 4: SUMMARY

## Priority Order

### Phase 1: Foundation (Do First)
1. ✍️ Core vs Widget Boundary Documentation
2. 🎮 Widget Command API
3. 📐 Grid System in Core
4. 🗺️ TileMap in Core
5. ⚡ 2D Physics System

### Phase 2: UX (Do Second)
6. 🧩 Slot System UX ("Lego Snap")
7. 🌳 Hierarchy Panel UI
8. 🏷️ Multi-Axis Categorization
9. 🔍 Widget Discovery UX

### Phase 3: Polish (Do Third)
10. 🎮 Gamepad Input Support
11. 🔊 Audio File Playback
12. 📦 Scene Export/Import
13. 📚 Documentation
14. 🎮 Example Scenes

## Quick Reference: What Goes Where

| System | Core or Widget? | Why? |
|--------|-----------------|------|
| Physics simulation | CORE | Runs every frame |
| Tile storage | CORE | Multiple widgets need it |
| Grid snapping | CORE | Shared coordinate system |
| Audio playback | CORE | Platform API |
| Input handling | CORE | Platform API |
| Terrain palette UI | WIDGET | Swappable UI |
| Inventory display | WIDGET | Just visualization |
| AI behavior trees | WIDGET | Custom logic |
| Map editor tools | WIDGET | Different tools for different needs |

---

## Questions For Future Sessions

1. Should physics be opt-in per scene, or always running?
2. How do prefabs work with slot connections?
3. What's the migration path for existing canvases?
4. How does multiplayer/collaboration interact with this?
5. Should widgets be able to create other widgets?
6. How do we handle widget versioning when slots change?
7. What happens to connections when a widget is deleted?

---

## Files Created This Session

| File | Purpose |
|------|---------|
| `/src/types/hierarchy.ts` | Core hierarchy types |
| `/src/types/widgetCategories.ts` | Category taxonomy (needs revision) |
| `/src/services/SceneGraphService.ts` | Scene graph store |
| `/src/widgets/manifests/*.ts` | Widget manifest examples |
| `/Docs/HIERARCHY-ARCHITECTURE.md` | Architecture docs |
| `/Docs/HIERARCHY-UX-DESIGN.md` | UX design docs |
| `/Docs/TODO-HIERARCHY-ENGINE-2026-01-29.md` | This file |

---

*Last updated: 2026-01-29*

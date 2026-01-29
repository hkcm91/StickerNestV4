# StickerNest v4 - Hierarchy & Pipeline Architecture

> **Version:** 4.0.0
> **Status:** Design Specification
> **Author:** Architecture Team
> **Date:** 2026-01-29

---

## Executive Summary

StickerNest v4 introduces a unified **Hierarchy = Pipeline** architecture where:

1. **Everything is a Node** - Widgets, entities, groups are all `HierarchyNode`
2. **Nodes have Slots** - Typed connection points for data flow
3. **Widgets have Categories** - For "Lego bin" discoverability
4. **Hierarchy IS the Pipeline** - Same data, different views

This enables the "Lego snap" experience where non-coders can build games by stacking widgets.

---

## Core Principle: What is CORE vs What is WIDGET?

### The Test
Ask: **"Can a user reasonably swap this out for a different implementation?"**

- **YES** → It's a **Widget** (user-swappable)
- **NO** → It's **Core Engine** (built-in, not swappable)

### Core Engine (Built-in, Not Swappable)

| System | Responsibility | Why Core? |
|--------|---------------|-----------|
| **Scene Graph** | Node hierarchy management | Foundation everything builds on |
| **Transform System** | Position/rotation/scale inheritance | Math layer widgets depend on |
| **Slot System** | Connection management & data propagation | The "Lego pegs" infrastructure |
| **Event Bus** | Message passing | Communication backbone |
| **Persistence** | Save/load scene state | Data format is fundamental |
| **Input System** | Mouse/touch/keyboard/gamepad | Abstraction layer |
| **Time System** | Delta time, pause, timescale | Game loop foundation |
| **Rendering Pipeline** | 2D/3D/hybrid rendering | Display infrastructure |
| **Asset System** | Loading, caching, CDN | Resource management |
| **Debug System** | Logging, inspector | Development tools |

### Widgets (User-Swappable)

| Category | Examples | Why Widget? |
|----------|----------|-------------|
| **Characters** | Player, NPC, Enemy | Many valid implementations |
| **AI** | Behavior tree, state machine, LLM | Swappable strategies |
| **Inventory** | Grid, list, weight-based | Different game needs |
| **Stats** | RPG stats, racing stats | Game-specific |
| **Visuals** | Sprites, 3D models, particles | Art direction varies |
| **Audio** | Music player, SFX emitter | Audio engine choices |
| **UI** | HUD, menus, dialogue | Fully customizable |
| **Weather** | Rain, snow, day/night | Optional, varies by game |

---

## The Slot System ("Lego Connectors")

### What is a Slot?

A **Slot** is a typed connection point on a widget. Like Lego pegs, slots enable widgets to snap together.

```
┌─────────────────────────────────┐
│  Character Widget               │
│                                 │
│  INPUTS:                        │
│  ○ visual (sprite|model)        │  ←── Connect a Sprite or Model
│  ○ ai (ai)                      │  ←── Connect an AI Brain
│  ○ stats (stats)                │  ←── Connect a Stats Widget
│  ○ inventory (inventory)        │  ←── Connect an Inventory
│                                 │
│  OUTPUTS:                       │
│  ● position (point2d)           │  ──→ Send position to followers
│  ● events (event)               │  ──→ Emit "attacked", "died", etc.
│  ● health (number)              │  ──→ Send health to HUD
└─────────────────────────────────┘
```

### Slot Properties

```typescript
interface SlotDefinition {
  id: string;           // "visual"
  name: string;         // "Visual Appearance"
  direction: 'input' | 'output';
  type: string;         // "sprite|model" (uses portTypes.ts)
  cardinality: 'single' | 'optional' | 'multiple';
  suggestedCategories?: WidgetCategory[];  // ['sprite', 'model']
  required?: boolean;
  defaultValue?: unknown;
}
```

### How Slots Enable "Lego Snap"

1. User drags a **Character** widget onto the canvas
2. Character has an empty `visual` input slot
3. User clicks the slot → System shows **compatible widgets** (Sprites, Models)
4. User picks a **Sprite** widget → It snaps into the slot
5. **Automatic wiring**: Character now displays that sprite

```
Before:                          After:
┌──────────────┐                 ┌──────────────┐
│  Character   │                 │  Character   │
│              │                 │              │
│  ○ visual    │                 │  ● visual ◄──┼─── Sprite
│  ○ ai        │                 │  ○ ai        │
│  ○ stats     │                 │  ○ stats     │
└──────────────┘                 └──────────────┘
```

---

## Widget Categories ("The Lego Bins")

Categories answer: **"What KIND of thing is this widget?"**

When a user needs to fill a slot, we show widgets from relevant categories.

### Category Groups

#### Entity Categories (Things in the world)
- `character` - Players, NPCs, enemies
- `creature` - Animals, monsters
- `vehicle` - Cars, ships, mounts
- `prop` - Interactive objects
- `item` - Pickups, equipment
- `environment` - Scenery, buildings

#### Behavior Categories (Logic/AI)
- `ai` - Behavior trees, state machines
- `controller` - Input handlers
- `trigger` - Collision zones, sensors
- `spawner` - Entity generators
- `timer` - Scheduling, countdowns

#### Data Categories (Storage)
- `inventory` - Item containers
- `stats` - Health, attributes
- `progression` - XP, levels, skills
- `save-data` - Persistence
- `database` - External data bridges
- `config` - Game settings

#### Visual Categories (Rendering)
- `sprite` - 2D images
- `model` - 3D models
- `particle` - VFX, effects
- `ui-element` - HUD, menus
- `text-display` - Labels, dialogue
- `camera` - Viewpoints

#### Audio Categories
- `music` - Background music
- `sound` - Sound effects
- `voice` - Dialogue, speech

#### World Categories (Scene-level)
- `lighting` - Lights, shadows
- `weather` - Rain, day/night
- `terrain` - Ground, maps
- `physics` - Colliders, gravity
- `navigation` - Pathfinding

---

## Hierarchy = Pipeline (Same Data, Different Views)

### The Key Insight

The scene hierarchy and the pipeline graph are **the same data structure** viewed differently.

**Hierarchy View:** Shows parent-child spatial relationships as a tree
```
Scene
├── Player
│   ├── PlayerSprite
│   ├── PlayerController
│   └── PlayerInventory
└── World
    ├── Terrain
    └── Weather
```

**Pipeline View:** Shows slot connections as a node graph
```
┌─────────────┐     ┌─────────────┐
│   Player    │◄────│ PlayerSprite│
│  Character  │     │   Sprite    │
└──────┬──────┘     └─────────────┘
       │
       ▼
┌─────────────┐     ┌─────────────┐
│  Inventory  │◄────│   HUD UI    │
│   Widget    │     │   Element   │
└─────────────┘     └─────────────┘
```

**Same data.** The hierarchy tree stores:
- `parentId` / `childIds` → Tree structure
- `widget.connections` → Slot connections

The UI can render either view from this single source of truth.

---

## HierarchyNode: The Unified Scene Object

Everything in the scene is a `HierarchyNode`:

```typescript
interface HierarchyNode {
  // Identity
  id: string;
  type: 'root' | 'group' | 'widget' | 'entity' | 'prefab' | 'comment';
  name: string;

  // Hierarchy
  parentId: string | null;
  childIds: string[];
  siblingIndex: number;

  // Transform (optional)
  transform?: {
    position: { x: number; y: number; z?: number };
    rotation: { x?: number; y?: number; z: number };
    scale: { x: number; y: number; z?: number };
  };
  inheritTransform: boolean;

  // Widget-specific (when type === 'widget')
  widget?: {
    definitionId: string;
    categories: WidgetCategory[];
    slots: SlotDefinition[];
    connections: SlotConnection[];
    state: Record<string, unknown>;
    size: { width: number; height: number };
  };

  // Display
  visible: boolean;
  locked: boolean;
  layer: number;
  zIndex: number;
  opacity: number;
  tags: string[];
}
```

### Why Unify?

**Before (Fragmented):**
- `GameObject` + `Component` system
- `WidgetInstance` type
- `CanvasEntity` type
- `WidgetGroup` type
- Different stores for each
- Different hierarchy handling

**After (Unified):**
- One `HierarchyNode` type
- One `SceneGraph` service
- One hierarchy panel
- Consistent behavior

---

## Example: Building a Farming Sim

### Step 1: User Creates Scene
```
Scene (root)
└── (empty)
```

### Step 2: Add Character Widget
User drags "FarmCharacter" from Character category:
```
Scene (root)
└── FarmCharacter [character]
    ├── slot:visual (empty)
    ├── slot:controller (empty)
    └── slot:inventory (empty)
```

### Step 3: Fill Visual Slot
User clicks `visual` slot → sees Sprite/Model options → picks "FarmerSprite":
```
Scene (root)
└── FarmCharacter [character]
    ├── slot:visual ◄── FarmerSprite [sprite]
    ├── slot:controller (empty)
    └── slot:inventory (empty)
```

### Step 4: Add More Systems
```
Scene (root)
├── FarmCharacter [character]
│   ├── slot:visual ◄── FarmerSprite [sprite]
│   ├── slot:controller ◄── PlayerController [controller]
│   └── slot:inventory ◄── FarmInventory [inventory]
│
├── World [group]
│   ├── Terrain [terrain]
│   ├── Weather [weather]
│   │   └── slot:time ◄── DayNightCycle [timer]
│   └── SunLight [lighting]
│       └── slot:time ◄── DayNightCycle [timer]
│
├── Farm [group]
│   └── CropPlot [prop]
│       ├── slot:seeds ◄── SeedDatabase [database]
│       └── slot:weather ◄── Weather
│
└── UI [group]
    ├── HUD [ui-element]
    │   ├── slot:health ◄── FarmCharacter.output:health
    │   └── slot:time ◄── DayNightCycle.output:time
    └── InventoryScreen [ui-element]
        └── slot:items ◄── FarmInventory.output:items
```

### The Magic: No Code Required

The user built this by:
1. Dragging widgets from categorized bins
2. Clicking slots to see compatible options
3. Connecting outputs to inputs

The slot connections automatically wire up the data flow!

---

## What Needs to Be Built-In (Core)

Based on this architecture, these must be **CORE ENGINE**:

### 1. SceneGraph Service
```typescript
interface SceneGraph {
  // Node CRUD
  getNode(id: string): HierarchyNode | undefined;
  addNode(node: HierarchyNode, parentId?: string): void;
  removeNode(id: string, options?: { cascade?: boolean }): void;
  moveNode(id: string, newParentId: string | null): void;

  // Hierarchy queries
  getParent(id: string): HierarchyNode | null;
  getChildren(id: string): HierarchyNode[];
  getAncestors(id: string): HierarchyNode[];
  getDescendants(id: string): HierarchyNode[];

  // Category queries
  getNodesByCategory(category: WidgetCategory): HierarchyNode[];
  getNodesByTag(tag: string): HierarchyNode[];

  // Connection management
  connect(from: SlotRef, to: SlotRef): SlotConnection;
  disconnect(connectionId: string): void;
  getCompatibleSlots(nodeId: string, slotId: string): SlotRef[];
}
```

### 2. SlotSystem Service
```typescript
interface SlotSystem {
  // Connection validation
  canConnect(from: SlotRef, to: SlotRef): CompatibilityResult;

  // Data propagation
  propagate(nodeId: string, slotId: string, value: unknown): void;
  getValue(nodeId: string, slotId: string): unknown;

  // Slot discovery
  getCompatibleWidgets(slot: SlotDefinition): WidgetManifest[];
  getSuggestedWidgets(slot: SlotDefinition): WidgetManifest[];
}
```

### 3. Transform System (Already Exists)
The existing `TransformService` is good. Wire it into `HierarchyNode.transform`.

### 4. Widget Runtime (Enhanced)
Update `CanvasRuntime` to:
- Read slots from manifests
- Propagate data through connections
- Provide slot values to widgets via `WidgetAPI`

---

## Migration Path

### Phase 1: Type Foundation (This PR)
- [x] Create `src/types/hierarchy.ts` with new types
- [x] Define all widget categories
- [x] Define slot system types
- [ ] Update `WidgetManifest` to include slots and categories

### Phase 2: SceneGraph Service
- [ ] Implement `SceneGraphService` replacing fragmented stores
- [ ] Migrate `GameObjectManager` functionality
- [ ] Migrate `useCanvasStore` widget management
- [ ] Migrate `useCanvasEntityStore` functionality

### Phase 3: UI Updates
- [ ] Update `SceneHierarchyPanel` to use `HierarchyNode`
- [ ] Add slot visualization in hierarchy
- [ ] Create pipeline view (node graph)
- [ ] Add category filtering in widget picker

### Phase 4: Widget Updates
- [ ] Update built-in widget manifests with slots
- [ ] Remove direct store imports from widgets
- [ ] Implement slot-based data flow
- [ ] Update ModelBrowser3D (move to editor tool, not widget)

### Phase 5: Slot UI
- [ ] Create slot connection UI (click slot → show compatible widgets)
- [ ] Add drag-to-connect between slots
- [ ] Show data flow visualization
- [ ] Add connection validation feedback

---

## What About Map Builder?

The Map Builder friction comes from it being a **Widget** that needs **Core** features.

### Current Problem
```typescript
// MapBuilderWidget reads directly from canvas store (BAD)
const grid = useCanvasAppearanceStore((s) => s.grid);
```

### Solution Options

**Option A: Make Map Builder a Core Tool**
- Move to `src/components/tools/MapBuilderTool`
- Part of editor, not a widget
- Full access to canvas state is acceptable

**Option B: Make Map Builder a Proper Widget**
- Receives grid config via slot: `slot:grid (grid-config)`
- Emits terrain data via slot: `output:terrain (terrain-data)`
- No direct store access

**Recommendation:** Option A for the main canvas map editor, Option B for an embeddable mini-map widget.

---

## Summary

| Concept | Old System | New System |
|---------|------------|------------|
| **Scene objects** | 3+ types (GameObject, Widget, Entity) | One `HierarchyNode` type |
| **Connections** | Pipeline, EventBus, Store (conflicting) | Slot connections (unified) |
| **Widget discovery** | Search by name | Browse by category |
| **Data flow** | Manual wiring | Automatic via slots |
| **Hierarchy** | Separate from pipelines | Hierarchy IS the pipeline |
| **Non-coder experience** | Code or manual wiring | Click-to-connect slots |

The "Lego snap" effect comes from:
1. **Categories** - Easy to find the right widget
2. **Slots** - Clear connection points with types
3. **Compatibility** - System shows only valid options
4. **Auto-wiring** - Connect and it just works

---

## Files Created/Updated

- `src/types/hierarchy.ts` - New unified type system
- `Docs/HIERARCHY-ARCHITECTURE.md` - This document
- (Pending) `src/services/SceneGraphService.ts` - Core implementation
- (Pending) `src/services/SlotSystemService.ts` - Slot management

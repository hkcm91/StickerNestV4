# StickerNest V4 - Agent Delegation Prompts

**Date:** 2026-01-29
**Purpose:** Self-contained prompts for delegating hierarchy/engine work to agents
**Reference:** See `TODO-HIERARCHY-ENGINE-2026-01-29.md` for full context

---

## Execution Order

```
PARALLEL GROUP A (Start immediately):
├── Prompt 1: Gamepad Input
├── Prompt 2: Audio Playback
└── Prompt 3: Architecture Docs

SEQUENTIAL (After Group A):
└── Prompt 4: Core Spatial Systems (Grid + TileMap)

PARALLEL GROUP B (After Prompt 4 complete):
├── Prompt 5: 2D Physics Engine
└── Prompt 6: Widget Categorization

SEQUENTIAL (After Prompt 4 complete):
└── Prompt 7: Slot UX + Hierarchy Panel
```

---

# PROMPT 1: Gamepad Input System

## Objective

Add gamepad/controller support to StickerNest so users can build games playable with Xbox, PlayStation, and other controllers.

## Context

StickerNest is a creative platform where users build interactive experiences by connecting widgets. Currently, the input system (`/src/canvas/interactions/useUnifiedInteraction.ts`) handles mouse, touch, and keyboard, but NOT gamepads. Users want to build games with controller support.

The input system should abstract input sources so widgets receive the same events regardless of whether input comes from keyboard, touch, or gamepad.

## Files

**CREATE these files:**
- `/src/services/GamepadService.ts` - Core gamepad handling
- `/src/types/input.ts` - Unified input event types

**READ for reference (do not modify):**
- `/src/canvas/interactions/useUnifiedInteraction.ts` - See existing input patterns
- `/src/runtime/EventBus.ts` - Use for emitting events

**DO NOT TOUCH:**
- `/src/services/SceneGraphService.ts`
- `/src/types/hierarchy.ts`
- Any other existing service files

## Technical Requirements

### Unified Input Event Types (`/src/types/input.ts`)

```typescript
// All input sources (keyboard, mouse, touch, gamepad) should emit these

export interface MoveInputEvent {
  type: 'input:move';
  source: 'keyboard' | 'mouse' | 'touch' | 'gamepad';
  direction: { x: number; y: number }; // -1 to 1 normalized
  magnitude: number; // 0 to 1 (how far stick is pushed)
  playerId?: number; // For local multiplayer
}

export interface LookInputEvent {
  type: 'input:look';
  source: 'mouse' | 'gamepad';
  delta: { x: number; y: number }; // Right stick or mouse delta
  playerId?: number;
}

export interface ActionInputEvent {
  type: 'input:action';
  source: 'keyboard' | 'gamepad';
  action: string; // 'jump', 'attack', 'interact', etc.
  button: string; // 'a', 'b', 'x', 'y', 'leftTrigger', 'space', etc.
  pressed: boolean; // true = down, false = up
  playerId?: number;
}

export interface GamepadConnectionEvent {
  type: 'input:gamepad:connected' | 'input:gamepad:disconnected';
  gamepadIndex: number;
  gamepadId: string; // "Xbox Controller", etc.
}
```

### GamepadService (`/src/services/GamepadService.ts`)

```typescript
// Must implement:

interface GamepadService {
  // Lifecycle
  start(): void; // Begin polling
  stop(): void; // Stop polling

  // State queries
  isConnected(index: number): boolean;
  getConnectedGamepads(): GamepadState[];

  // Button mapping
  setButtonMapping(mapping: ButtonMapping): void;
  getButtonMapping(): ButtonMapping;

  // Dead zones (ignore small stick movements)
  setDeadzone(value: number): void; // 0.1 = 10% deadzone
}

// Default button mapping (Xbox layout)
const DEFAULT_MAPPING = {
  'a': 'jump',
  'b': 'cancel',
  'x': 'attack',
  'y': 'interact',
  'leftBumper': 'prevItem',
  'rightBumper': 'nextItem',
  'leftTrigger': 'aim',
  'rightTrigger': 'shoot',
  'start': 'pause',
  'select': 'menu',
};
```

### Implementation Notes

1. Use `navigator.getGamepads()` API
2. Poll at 60fps using requestAnimationFrame (gamepads don't fire events)
3. Apply deadzone to analog sticks (default 0.15)
4. Normalize stick values to -1 to 1 range
5. Emit events through EventBus so widgets can subscribe
6. Support up to 4 gamepads for local multiplayer
7. Handle gamepad connect/disconnect gracefully

## Success Criteria

- [ ] Can detect gamepad connection/disconnection
- [ ] Can read all buttons (A, B, X, Y, bumpers, triggers, start, select, D-pad)
- [ ] Can read both analog sticks with deadzone applied
- [ ] Events are normalized (same format as keyboard would produce)
- [ ] Multiple gamepads work (local multiplayer)
- [ ] Works in both 2D canvas and 3D spatial modes
- [ ] Button mapping is configurable
- [ ] Service can be started/stopped cleanly

## Testing

Create a simple test that:
1. Logs when gamepad connects/disconnects
2. Logs button presses with mapped action names
3. Logs stick movement (only when outside deadzone)
4. Works with at least Xbox and PlayStation controllers

---

# PROMPT 2: Audio File Playback System

## Objective

Add audio file playback to StickerNest so users can add music and sound effects to their games and experiences.

## Context

StickerNest currently has procedural audio only (`/src/utils/gameAudio.ts` generates beeps and boops). Users need to play actual audio files (MP3, WAV, OGG) for music and sound effects.

The audio system should:
- Load and cache audio files
- Play/pause/stop/seek with volume control
- Support looping (for background music)
- Pool sound effects (play same sound multiple times overlapping)
- Be triggerable via widget commands

## Files

**CREATE these files:**
- `/src/services/AudioService.ts` - Core audio playback
- `/src/types/audio.ts` - Audio types and commands

**READ for reference (do not modify):**
- `/src/utils/gameAudio.ts` - See existing Web Audio API usage
- `/src/runtime/EventBus.ts` - For command handling
- `/src/types/asset.ts` - See how assets are typed

**DO NOT TOUCH:**
- `/src/services/SceneGraphService.ts`
- `/src/types/hierarchy.ts`
- `/src/utils/gameAudio.ts` (don't modify, create new service)

## Technical Requirements

### Audio Types (`/src/types/audio.ts`)

```typescript
export interface AudioTrack {
  id: string;
  src: string; // URL or asset path
  volume: number; // 0 to 1
  loop: boolean;
  state: 'loading' | 'ready' | 'playing' | 'paused' | 'stopped' | 'error';
  currentTime: number;
  duration: number;
}

// Commands widgets can emit
export interface AudioPlayCommand {
  type: 'audio:play';
  src: string;
  options?: {
    id?: string; // Custom ID, or auto-generated
    volume?: number; // Default 1
    loop?: boolean; // Default false
    startTime?: number; // Seek position
  };
}

export interface AudioStopCommand {
  type: 'audio:stop';
  id: string; // Stop specific track
}

export interface AudioPauseCommand {
  type: 'audio:pause';
  id: string;
}

export interface AudioResumeCommand {
  type: 'audio:resume';
  id: string;
}

export interface AudioVolumeCommand {
  type: 'audio:volume';
  id?: string; // Specific track, or master if omitted
  volume: number; // 0 to 1
}

export interface AudioSeekCommand {
  type: 'audio:seek';
  id: string;
  time: number; // Seconds
}

// Events the audio system emits
export interface AudioEvent {
  type: 'audio:started' | 'audio:ended' | 'audio:paused' | 'audio:error';
  id: string;
  src: string;
  error?: string;
}
```

### AudioService (`/src/services/AudioService.ts`)

```typescript
interface AudioService {
  // Lifecycle
  initialize(): Promise<void>; // Create AudioContext (needs user gesture)

  // Playback control
  play(src: string, options?: PlayOptions): Promise<string>; // Returns track ID
  pause(id: string): void;
  resume(id: string): void;
  stop(id: string): void;
  seek(id: string, time: number): void;

  // Volume
  setVolume(id: string, volume: number): void;
  setMasterVolume(volume: number): void;
  getMasterVolume(): number;
  mute(): void;
  unmute(): void;

  // State
  getTrack(id: string): AudioTrack | undefined;
  getAllTracks(): AudioTrack[];
  isPlaying(id: string): boolean;

  // Sound effect pooling
  preload(src: string): Promise<void>; // Pre-cache for instant playback
  playSfx(src: string, volume?: number): void; // Fire-and-forget, pooled

  // Cleanup
  stopAll(): void;
  dispose(): void;
}
```

### Implementation Notes

1. Use Web Audio API (AudioContext, AudioBufferSourceNode)
2. Lazy-initialize AudioContext on first user interaction (browser requirement)
3. Cache decoded AudioBuffers by src URL
4. For music: use single AudioBufferSourceNode, track state
5. For SFX: use pool of nodes, allow overlapping plays
6. Handle file loading via fetch + decodeAudioData
7. Emit events through EventBus for track state changes
8. Listen for commands via EventBus

### Sound Effect Pooling

For sound effects that play frequently (footsteps, gunshots), pre-create a pool:

```typescript
// When widget calls playSfx('laser.mp3'):
// 1. Get or create pool for 'laser.mp3'
// 2. Find unused AudioBufferSourceNode in pool
// 3. Play it immediately
// 4. Mark as unused when ended
// Pool size: ~8 per sound effect
```

## Success Criteria

- [ ] Can load MP3, WAV, OGG files
- [ ] Can play/pause/resume/stop audio
- [ ] Can seek to position
- [ ] Can adjust volume per-track and master
- [ ] Can loop audio (for background music)
- [ ] Sound effects can overlap (pooling works)
- [ ] Audio files are cached after first load
- [ ] Commands work via EventBus
- [ ] Events are emitted for state changes
- [ ] Works when AudioContext requires user gesture
- [ ] Memory is cleaned up when tracks are stopped

## Testing

Create a simple test that:
1. Plays a background music track (looping)
2. Plays overlapping sound effects on button press
3. Adjusts volume with slider
4. Shows track state (playing/paused/time)

---

# PROMPT 3: Architecture Documentation

## Objective

Write clear architecture documentation that explains StickerNest's core vs widget boundary, command protocol, and query protocol.

## Context

StickerNest is being restructured with a clear separation:
- **Core Engine**: Data storage, simulation, platform APIs (not swappable)
- **Widgets**: UI, commands, visualization (swappable, run in iframes)

This documentation will be the reference for all future development. It must be clear enough that someone new can understand what goes where.

## Files

**CREATE these files:**
- `/Docs/CORE-ENGINE-ARCHITECTURE.md` - What's in core and why
- `/Docs/WIDGET-PROTOCOL.md` - How widgets communicate with core

**READ for reference (do not modify):**
- `/Docs/TODO-HIERARCHY-ENGINE-2026-01-29.md` - Contains context and decisions
- `/src/services/SceneGraphService.ts` - Current scene graph
- `/src/runtime/PipelineRuntime.ts` - Current widget communication
- `/src/runtime/EventBus.ts` - Event system

**DO NOT TOUCH:**
- Any code files (documentation only)

## Document 1: Core Engine Architecture

### Required Sections

1. **Overview**
   - What is the core engine?
   - What is NOT in the core engine?
   - Diagram showing core components

2. **The Decision Criteria**

   | Put in CORE if... | Put in WIDGET if... |
   |-------------------|---------------------|
   | Runs every frame (60fps) | It's UI for a core system |
   | Multiple widgets need simultaneous read/write | Different users want different implementations |
   | PostMessage latency (1-10ms) breaks functionality | It only emits commands |
   | Needs platform API (WebGL, Gamepad, AudioContext) | It could be optional |
   | Must be available even if no widgets loaded | It's one visualization of data |

3. **Core Systems Inventory**

   For each system, document:
   - What it does
   - Why it's in core
   - Key interfaces/APIs
   - How widgets interact with it

   Systems to cover:
   - Scene Graph (hierarchy, nodes, connections)
   - Transform System (position, rotation, scale)
   - Grid System (coordinates, snapping)
   - TileMap System (tile storage, layers)
   - Physics System (2D collision, forces)
   - Input System (keyboard, mouse, touch, gamepad)
   - Audio System (playback, pooling)
   - Time System (delta time, pause)
   - Event Bus (pub/sub communication)
   - Persistence (save/load)

4. **Data Flow Diagram**

   Show how data moves from widgets → core → widgets

5. **What's NOT in Core**

   Explicit list of things that are widgets, not core:
   - Terrain palette UI
   - Inventory displays
   - Character sheets
   - Map editor tools
   - AI behavior trees
   - All visual styling

## Document 2: Widget Protocol

### Required Sections

1. **Overview**
   - What is a widget?
   - How do widgets run? (sandboxed iframes)
   - Why the separation?

2. **Widget ↔ Core Communication**

   Diagram:
   ```
   ┌─────────────────┐                    ┌─────────────────┐
   │     WIDGET      │                    │      CORE       │
   │   (iframe)      │                    │    (parent)     │
   │                 │                    │                 │
   │  emit command ──┼── postMessage ────►│── validate ──►  │
   │                 │                    │   execute       │
   │                 │◄── postMessage ────┼── emit event    │
   │  receive event  │                    │                 │
   └─────────────────┘                    └─────────────────┘
   ```

3. **Command Protocol**

   - What is a command?
   - Command structure
   - Validation rules
   - Error handling
   - Undo/redo integration

   Command categories with examples:
   ```typescript
   // Tile commands
   { type: 'tile:paint', x: 5, y: 3, layer: 'ground', data: {...} }
   { type: 'tile:erase', x: 5, y: 3, layer: 'ground' }

   // Entity commands
   { type: 'entity:move', id: 'player', position: {x: 100, y: 200} }
   { type: 'entity:spawn', template: 'enemy', position: {x: 50, y: 50} }

   // Audio commands
   { type: 'audio:play', src: 'music.mp3', loop: true }

   // Physics commands
   { type: 'physics:applyForce', id: 'ball', force: {x: 0, y: -500} }
   ```

4. **Query Protocol**

   - How widgets read from core
   - Synchronous vs asynchronous queries
   - Caching considerations

   Query examples:
   ```typescript
   // Tile queries
   core.query('tile:get', { x: 5, y: 3, layer: 'ground' })
   core.query('tile:getArea', { x: 0, y: 0, width: 10, height: 10 })

   // Entity queries
   core.query('entity:get', { id: 'player' })
   core.query('entity:find', { category: 'enemy' })

   // Physics queries
   core.query('physics:raycast', { from: {x,y}, to: {x,y} })
   ```

5. **Event Protocol**

   - Events core emits to widgets
   - Event subscription/unsubscription
   - Event payload conventions

6. **Widget Manifest**

   - What widgets must declare
   - Slot definitions
   - Command/event declarations
   - Category classification

7. **Security Considerations**

   - Why iframes?
   - What widgets CAN'T do
   - Validation importance

## Success Criteria

- [ ] Someone new could read these docs and understand the architecture
- [ ] Clear criteria for "does this go in core or widget?"
- [ ] All command types documented with examples
- [ ] All query types documented with examples
- [ ] Diagrams are clear and accurate
- [ ] No code changes required (docs only)

---

# PROMPT 4: Core Spatial Systems (Grid + TileMap)

## Objective

Move grid and tilemap systems from widgets into core engine, creating a shared spatial foundation that all widgets can use.

## Context

Currently, three different map widgets (GameMapWidget, HomeBuilder, IsometricGrid) each have their own grid and tile implementations. They can't share data. A character widget can't read tiles. Physics can't use tile collision.

We need:
1. A unified Grid system in core (coordinates, snapping, transforms)
2. A TileMap system in core (tile storage, layers, metadata)
3. These integrate with SceneGraphService (tiles become node data)

## Files

**CREATE these files:**
- `/src/services/GridService.ts` - Grid math and snapping
- `/src/services/TileMapService.ts` - Tile storage and queries
- `/src/types/spatial.ts` - Spatial types (grids, tiles, coordinates)

**MODIFY these files (you own them for this task):**
- `/src/services/SceneGraphService.ts` - Add tile node support
- `/src/types/hierarchy.ts` - Add TileMapNode type, grid config

**READ for reference:**
- `/src/widgets/builtin/gamemap/` - Current GameMapWidget implementation
- `/src/widgets/builtin/spatial/HomeBuilder/` - Current HomeBuilder
- `/src/state/useCanvasAppearanceStore.ts` - Current grid settings

**DO NOT TOUCH:**
- Widget implementations (those get refactored later)
- Audio, input, physics services
- Components in `/src/components/`

## Technical Requirements

### Spatial Types (`/src/types/spatial.ts`)

```typescript
// ============ GRID TYPES ============

export type GridType = 'regular' | 'isometric' | 'hex';

export interface GridConfig {
  type: GridType;
  cellWidth: number;
  cellHeight: number;
  offsetX?: number;
  offsetY?: number;
  // For isometric
  isoAngle?: number; // Default 30 degrees
}

export interface GridCoord {
  col: number;
  row: number;
}

export interface WorldCoord {
  x: number;
  y: number;
}

export interface ScreenCoord {
  x: number;
  y: number;
}

// ============ TILE TYPES ============

export interface TileData {
  terrain?: string; // 'grass', 'water', etc.
  walkable?: boolean;
  elevation?: number;
  properties?: Record<string, unknown>;
}

export interface TileLayer {
  id: string;
  name: string;
  visible: boolean;
  opacity: number;
  tiles: Map<string, TileData>; // Key: "col,row"
}

export interface TileMapConfig {
  width: number; // In tiles
  height: number;
  layers: string[]; // Layer IDs in order (bottom to top)
  defaultTerrain?: string;
}

// ============ TILEMAP NODE (for hierarchy.ts) ============

export interface TileMapNodeData {
  config: TileMapConfig;
  layers: TileLayer[];
  gridConfig: GridConfig;
}
```

### GridService (`/src/services/GridService.ts`)

```typescript
export interface GridService {
  // Configuration
  setConfig(config: GridConfig): void;
  getConfig(): GridConfig;

  // Coordinate transforms
  worldToGrid(world: WorldCoord): GridCoord;
  gridToWorld(grid: GridCoord): WorldCoord; // Returns center of cell
  gridToWorldCorner(grid: GridCoord): WorldCoord; // Returns top-left

  screenToWorld(screen: ScreenCoord, viewport: Viewport): WorldCoord;
  worldToScreen(world: WorldCoord, viewport: Viewport): ScreenCoord;

  // Snapping
  snapToGrid(world: WorldCoord): WorldCoord;
  snapToGridCenter(world: WorldCoord): WorldCoord;

  // Utilities
  getCellBounds(grid: GridCoord): { x: number, y: number, width: number, height: number };
  getGridCoordsInRect(rect: Rect): GridCoord[];
  isValidCoord(grid: GridCoord, bounds?: TileMapConfig): boolean;
}

// Implementation notes for isometric:
// screenX = (col - row) * (cellWidth / 2) + offsetX
// screenY = (col + row) * (cellHeight / 2) + offsetY
// Reverse with matrix math
```

### TileMapService (`/src/services/TileMapService.ts`)

```typescript
export interface TileMapService {
  // TileMap CRUD (operates on a TileMapNode in scene graph)
  createTileMap(nodeId: string, config: TileMapConfig): void;
  getTileMap(nodeId: string): TileMapNodeData | undefined;
  deleteTileMap(nodeId: string): void;

  // Layer operations
  addLayer(nodeId: string, layer: Omit<TileLayer, 'tiles'>): string;
  removeLayer(nodeId: string, layerId: string): void;
  setLayerVisibility(nodeId: string, layerId: string, visible: boolean): void;
  setLayerOpacity(nodeId: string, layerId: string, opacity: number): void;
  reorderLayers(nodeId: string, layerIds: string[]): void;

  // Tile operations
  getTile(nodeId: string, layerId: string, coord: GridCoord): TileData | undefined;
  setTile(nodeId: string, layerId: string, coord: GridCoord, data: TileData): void;
  eraseTile(nodeId: string, layerId: string, coord: GridCoord): void;
  fillArea(nodeId: string, layerId: string, coords: GridCoord[], data: TileData): void;
  clearLayer(nodeId: string, layerId: string): void;

  // Queries
  getTilesInArea(nodeId: string, layerId: string, rect: Rect): Array<{ coord: GridCoord, data: TileData }>;
  findTiles(nodeId: string, layerId: string, predicate: (data: TileData) => boolean): GridCoord[];
  getCollisionTiles(nodeId: string): Array<{ coord: GridCoord, shape: CollisionShape }>;

  // Serialization
  exportTileMap(nodeId: string): TileMapExport;
  importTileMap(nodeId: string, data: TileMapExport): void;
}

// Key format for tile storage: `${col},${row}`
function tileKey(coord: GridCoord): string {
  return `${coord.col},${coord.row}`;
}
```

### SceneGraphService Changes

Add to `/src/types/hierarchy.ts`:

```typescript
// Add to HierarchyNodeType
export type HierarchyNodeType =
  | 'root'
  | 'group'
  | 'widget'
  | 'entity'
  | 'prefab'
  | 'comment'
  | 'tilemap'; // ADD THIS

// Add to HierarchyNode
export interface HierarchyNode {
  // ... existing fields ...

  // ADD: TileMap-specific (when type === 'tilemap')
  tilemap?: TileMapNodeData;
}

// Add to SceneRootNode.scene.settings
settings: {
  // ... existing ...
  grid?: GridConfig; // ADD: Scene-level grid config
};
```

Add to SceneGraphService:

```typescript
// Add methods for tilemap nodes
createTileMapNode(name: string, config: TileMapConfig, parentId?: string): string;
getTileMapNode(id: string): HierarchyNode & { tilemap: TileMapNodeData } | undefined;

// Grid config at scene level
setSceneGridConfig(config: GridConfig): void;
getSceneGridConfig(): GridConfig;
```

### Integration with Persistence

TileMaps should auto-persist with the scene:
- When scene saves, tilemap data serializes with it
- When scene loads, tilemap data restores
- Use efficient serialization (don't store empty tiles)

### Command Integration

Widgets will send tile commands:

```typescript
// Widget emits:
{ type: 'tile:paint', nodeId: 'map1', layer: 'ground', coord: {col: 5, row: 3}, data: {terrain: 'grass'} }

// Core handles via TileMapService
```

## Success Criteria

- [ ] GridService handles regular and isometric coordinate transforms
- [ ] GridService snapping works correctly
- [ ] TileMapService can create/read/update/delete tiles
- [ ] TileMap supports multiple layers
- [ ] TileMap supports metadata (walkable, elevation, properties)
- [ ] TileMapNode integrates with SceneGraphService
- [ ] Grid config can be set at scene level
- [ ] TileMaps persist with scene (save/load works)
- [ ] getCollisionTiles() returns data physics can use
- [ ] Existing widgets don't break (they just don't use new system yet)

## Testing

1. Create a tilemap node programmatically
2. Add multiple layers (ground, objects, collision)
3. Paint tiles on each layer
4. Verify coordinate transforms (world ↔ grid ↔ screen)
5. Save scene, reload, verify tiles persist
6. Query tiles in an area
7. Test isometric grid math

---

# PROMPT 5: 2D Physics Engine

## Objective

Add 2D physics simulation to StickerNest so users can build platformers, physics puzzles, and games with collision detection.

## Context

StickerNest has 3D physics for VR (`/src/services/vr-physics/VRPhysicsEngine.ts` using Rapier), but no 2D physics for the main canvas. Users can't make platformers or physics-based games.

The 2D physics system should:
- Simulate rigid bodies with gravity and forces
- Detect collisions between entities
- Read collision shapes from TileMap (tiles become static colliders)
- Run in fixed timestep for determinism

## Files

**CREATE these files:**
- `/src/services/Physics2DService.ts` - 2D physics simulation
- `/src/types/physics2d.ts` - Physics types

**READ for reference (do not modify):**
- `/src/services/vr-physics/VRPhysicsEngine.ts` - See Rapier patterns
- `/src/services/TileMapService.ts` - For collision tile data (after Prompt 4)
- `/src/gameObjects/GameObjectManager.ts` - Has fixed timestep loop

**DO NOT TOUCH:**
- `/src/services/SceneGraphService.ts` (read only)
- `/src/services/TileMapService.ts` (read only, just query it)
- VR physics (separate system)

## Technical Requirements

### Physics Types (`/src/types/physics2d.ts`)

```typescript
export type BodyType = 'dynamic' | 'kinematic' | 'static';

export type ColliderShape =
  | { type: 'box'; width: number; height: number }
  | { type: 'circle'; radius: number }
  | { type: 'polygon'; vertices: Array<{x: number, y: number}> };

export interface PhysicsBody {
  id: string;
  entityId: string; // Links to scene graph node
  bodyType: BodyType;

  // Transform
  position: { x: number; y: number };
  rotation: number; // Radians

  // Dynamics (for dynamic bodies)
  velocity: { x: number; y: number };
  angularVelocity: number;
  mass: number;
  friction: number;
  restitution: number; // Bounciness 0-1

  // Collider
  collider: ColliderShape;
  isSensor: boolean; // Triggers events but no physical response

  // Filtering
  collisionGroup: number;
  collisionMask: number;
}

export interface PhysicsWorld {
  gravity: { x: number; y: number };
  bodies: Map<string, PhysicsBody>;
}

export interface CollisionEvent {
  type: 'collision:start' | 'collision:end';
  bodyA: string;
  bodyB: string;
  contacts: Array<{ x: number; y: number }>;
  normal: { x: number; y: number };
  impulse: number;
}

export interface RaycastHit {
  bodyId: string;
  point: { x: number; y: number };
  normal: { x: number; y: number };
  distance: number;
}
```

### Physics2DService (`/src/services/Physics2DService.ts`)

```typescript
export interface Physics2DService {
  // World management
  createWorld(config?: { gravity?: {x: number, y: number} }): void;
  destroyWorld(): void;
  setGravity(gravity: { x: number; y: number }): void;

  // Body management
  createBody(config: Omit<PhysicsBody, 'id'>): string;
  destroyBody(id: string): void;
  getBody(id: string): PhysicsBody | undefined;

  // Body manipulation
  setPosition(id: string, position: { x: number; y: number }): void;
  setVelocity(id: string, velocity: { x: number; y: number }): void;
  setRotation(id: string, rotation: number): void;
  applyForce(id: string, force: { x: number; y: number }): void;
  applyImpulse(id: string, impulse: { x: number; y: number }): void;

  // Simulation
  step(deltaTime: number): void; // Usually 1/60

  // Queries
  raycast(from: {x,y}, to: {x,y}, mask?: number): RaycastHit | null;
  raycastAll(from: {x,y}, to: {x,y}, mask?: number): RaycastHit[];
  pointQuery(point: {x,y}, mask?: number): string[]; // Bodies at point
  areaQuery(rect: {x,y,width,height}, mask?: number): string[]; // Bodies in area

  // TileMap integration
  createTileColliders(tileMapNodeId: string, layerId: string): void;
  updateTileColliders(tileMapNodeId: string, layerId: string): void;
  removeTileColliders(tileMapNodeId: string): void;

  // Events
  onCollisionStart(callback: (event: CollisionEvent) => void): () => void;
  onCollisionEnd(callback: (event: CollisionEvent) => void): () => void;
}
```

### Physics Engine Choice

Recommend **Rapier 2D** (same as VR physics, WASM-based, fast):
- `@dimforge/rapier2d` or `@dimforge/rapier2d-compat`
- Consistent API with existing VR physics
- Good performance
- Supports all required features

Alternative: **Matter.js** (pure JS, simpler but slower)

### TileMap Integration

When `createTileColliders()` is called:
1. Query TileMapService for collision layer tiles
2. For each walkable=false tile, create a static box collider
3. Optionally merge adjacent tiles into larger colliders (optimization)
4. Track created colliders so they can be updated/removed

```typescript
// Pseudocode
function createTileColliders(nodeId: string, layerId: string) {
  const tiles = tileMapService.getTilesInArea(nodeId, layerId, fullMapRect);
  for (const { coord, data } of tiles) {
    if (data.walkable === false) {
      const worldPos = gridService.gridToWorld(coord);
      createBody({
        entityId: `tile-${nodeId}-${coord.col}-${coord.row}`,
        bodyType: 'static',
        position: worldPos,
        collider: { type: 'box', width: cellWidth, height: cellHeight },
        // ...
      });
    }
  }
}
```

### Fixed Timestep Integration

Physics should run in fixed timestep (already exists in GameObjectManager):

```typescript
// In game loop
const FIXED_STEP = 1/60;
let accumulator = 0;

function update(deltaTime: number) {
  accumulator += deltaTime;
  while (accumulator >= FIXED_STEP) {
    physics2DService.step(FIXED_STEP);
    accumulator -= FIXED_STEP;
  }
}
```

### Command Integration

Widgets send physics commands:

```typescript
{ type: 'physics:createBody', entityId: 'player', bodyType: 'dynamic', ... }
{ type: 'physics:applyForce', bodyId: 'player', force: {x: 0, y: -500} }
{ type: 'physics:setVelocity', bodyId: 'player', velocity: {x: 100, y: 0} }
```

## Success Criteria

- [ ] Can create physics world with configurable gravity
- [ ] Can create dynamic, kinematic, and static bodies
- [ ] Bodies collide correctly
- [ ] Can apply forces and impulses
- [ ] Raycast queries work
- [ ] Point and area queries work
- [ ] Can create static colliders from tilemap
- [ ] Collision events fire correctly
- [ ] Physics runs in fixed timestep
- [ ] Performance is acceptable (100+ bodies at 60fps)

## Testing

1. Create a dynamic body, let it fall with gravity
2. Create a static floor, verify body lands on it
3. Apply horizontal force, verify movement
4. Create tilemap collision layer, verify bodies collide with tiles
5. Raycast from player down, detect ground
6. Stress test with 100 dynamic bodies

---

# PROMPT 6: Widget Categorization System

## Objective

Create a multi-axis categorization system for widgets so users can find the right widget for their needs.

## Context

StickerNest has hundreds of widgets. Users need to find widgets that:
- Do what they need (Function)
- Work with their data (Data Type)
- Fit their use case (Domain)

Current categorization groups by "vibes" (narrative, creative) not function. A wiki navigator and a dialogue system were incorrectly grouped together.

## Files

**MODIFY these files:**
- `/src/types/widgetCategories.ts` - Rewrite with new model
- `/src/widgets/manifests/*.ts` - Update to use new categories

**CREATE these files:**
- `/Docs/CATEGORIZATION-SYSTEM.md` - Document the system

**READ for reference:**
- `/src/types/hierarchy.ts` - See WidgetManifestV4
- `/src/widgets/builtin/wiki/` - Wiki widgets to classify
- `/src/widgets/builtin/storybook/` - Storybook widgets to classify

**DO NOT TOUCH:**
- `/src/services/SceneGraphService.ts`
- `/src/types/hierarchy.ts` (use existing WidgetManifestV4, don't change it)

## The Three Axes

### Axis 1: Function (What does it DO?)

```typescript
export type WidgetFunction =
  | 'creator'      // Makes new data (Drawing Canvas, Audio Recorder)
  | 'editor'       // Modifies existing data (Image Editor, Wiki Page Editor)
  | 'display'      // Shows data read-only (Sprite, Stats, Card)
  | 'player'       // Plays media with controls (Video Player, Story Player)
  | 'browser'      // Navigates/searches data (Wiki Navigator, Asset Browser)
  | 'connector'    // Bridges external data (Database Bridge, API Connector)
  | 'container'    // Holds other widgets/data (Inventory, Storybook, Character)
  | 'automation'   // Runs logic/timing (Timer, Auto Page Turner, AI Brain)
  | 'input'        // Collects user input (Color Picker, Form, Slider)
  | 'settings';    // Configures appearance/behavior (Theme Controller)
```

### Axis 2: Data Type (What does it work WITH?)

```typescript
export type WidgetDataType =
  // Media
  | 'image'
  | 'audio'
  | 'video'
  | 'animation'

  // Text
  | 'text'
  | 'richtext'
  | 'markdown'

  // Structured
  | 'pages'           // Wiki pages, storybook pages
  | 'items'           // Inventory items, cart items
  | 'entities'        // Game entities, characters
  | 'tiles'           // Map tiles
  | 'structured-data' // JSON, database rows

  // Primitives
  | 'number'
  | 'boolean'
  | 'color'
  | 'date'
  | 'time'

  // Meta
  | 'widget-ref'      // References other widgets
  | 'event'           // Triggers, signals
  | 'any';            // Generic/flexible
```

### Axis 3: Domain Tags (Where is it commonly USED?)

```typescript
// Freeform but suggested list
export type WidgetDomain =
  | 'game'
  | 'creative'
  | 'productivity'
  | 'commerce'
  | 'social'
  | 'narrative'
  | 'wiki'
  | 'spatial'
  | 'data'
  | 'utility';
```

## Widget Audit

Classify ALL existing builtin widgets. Here's the start:

### Wiki Widgets

| Widget | Function | DataType | Domains |
|--------|----------|----------|---------|
| Wiki Navigator | browser | pages | wiki, knowledge |
| Wiki Page Editor | editor | pages, markdown | wiki, knowledge |
| Wiki Sticker Renderer | display | pages | wiki, knowledge |
| Wiki Theme Controller | settings | color | wiki, utility |

### Storybook Widgets

| Widget | Function | DataType | Domains |
|--------|----------|----------|---------|
| Storybook | container | pages, entities | narrative, creative |
| Story Text List | browser | text | narrative |
| Story Player | player | text, audio | narrative |
| Story Audio Recorder | creator | audio | narrative, creative |
| Auto Page Turner | automation | event | narrative |
| Graphic Novel Templates | browser | structured-data | narrative, creative |

### Map Widgets

| Widget | Function | DataType | Domains |
|--------|----------|----------|---------|
| GameMapWidget | editor | tiles | game, mapping |
| HomeBuilder | editor | entities | spatial, building |
| IsometricGrid | editor | tiles, entities | game, mapping |

## Update WidgetManifestV4

The manifest should include:

```typescript
interface WidgetManifestV4 {
  // ... existing fields ...

  // NEW: Multi-axis categorization
  function: WidgetFunction;
  dataTypes: WidgetDataType[];
  domains: WidgetDomain[];
}
```

Wait - `/src/types/hierarchy.ts` already has `category` field. Don't change hierarchy.ts. Instead, map the old category field to new system in widgetCategories.ts.

## Documentation

Create `/Docs/CATEGORIZATION-SYSTEM.md` with:

1. Explanation of three axes
2. Complete function list with examples
3. Complete dataType list with examples
4. Suggested domain tags
5. Decision tree: "How do I categorize my widget?"
6. Full audit table of all builtin widgets

## Success Criteria

- [ ] All three axes clearly defined
- [ ] Every builtin widget classified
- [ ] Classifications feel natural (not forced)
- [ ] Edge cases documented
- [ ] widgetCategories.ts updated with new types
- [ ] Documentation complete
- [ ] Can filter widgets by any axis

---

# PROMPT 7: Slot System UX + Hierarchy Panel

## Objective

Build the visual "Lego snap" interface where users can see widget slots and drag to connect them, plus the hierarchy panel showing scene structure.

## Context

This is the core UX of StickerNest's "build by connecting" vision. Users should:
- See input/output slots on widgets as dots/ports
- Drag from an output to an input to connect
- See compatible slots highlight, incompatible slots dim
- See connection wires between connected slots
- View the scene as a tree in the hierarchy panel

## Files

**CREATE these files:**
- `/src/components/slots/SlotIndicator.tsx` - Visual dot for a slot
- `/src/components/slots/ConnectionWire.tsx` - Line between connected slots
- `/src/components/slots/SlotDragOverlay.tsx` - Overlay during drag
- `/src/components/slots/useSlotDrag.ts` - Drag interaction hook
- `/src/components/panels/HierarchyPanel.tsx` - Tree view of scene
- `/src/components/panels/HierarchyNode.tsx` - Single node in tree

**READ for reference (do not modify):**
- `/src/services/SceneGraphService.ts` - Use existing connection methods
- `/src/types/hierarchy.ts` - Use existing types
- `/src/types/portTypes.ts` - Use for compatibility checking
- `/src/components/WidgetFrame.tsx` - See how widgets render

**DO NOT MODIFY:**
- `/src/services/SceneGraphService.ts` - Use as-is
- `/src/types/hierarchy.ts` - Use as-is

## Technical Requirements

### SlotIndicator Component

```tsx
interface SlotIndicatorProps {
  slot: SlotDefinition;
  nodeId: string;
  position: 'left' | 'right' | 'top' | 'bottom';
  isConnected: boolean;
  isCompatible: boolean | null; // null = not dragging, true/false during drag
  onDragStart: () => void;
  onDrop: () => void;
}

// Visual states:
// - Default: small dot (blue for input, green for output)
// - Connected: filled dot with glow
// - Dragging (this slot): pulsing
// - Compatible target: bright green, enlarged
// - Incompatible target: gray, dimmed
// - Hover: tooltip with slot name and type
```

### ConnectionWire Component

```tsx
interface ConnectionWireProps {
  from: { x: number; y: number };
  to: { x: number; y: number };
  isActive: boolean; // Highlight when hovering
  onClick: () => void; // Select/delete
}

// Visual:
// - Curved bezier path (not straight line)
// - Color based on data type (image=blue, audio=purple, etc.)
// - Animate pulse when data flows
// - Click to select, then delete key to remove
```

### useSlotDrag Hook

```typescript
interface UseSlotDragResult {
  isDragging: boolean;
  dragSource: { nodeId: string; slotId: string } | null;
  compatibleTargets: Array<{ nodeId: string; slotId: string }>;

  startDrag: (nodeId: string, slotId: string) => void;
  endDrag: () => void;

  // Call when dragging over a slot
  checkCompatibility: (targetNodeId: string, targetSlotId: string) => boolean;

  // Call when dropped on valid target
  connect: (targetNodeId: string, targetSlotId: string) => void;
}

// Implementation:
// 1. When drag starts from output slot:
//    - Query SceneGraphService.getCompatibleInputSlots()
//    - Store list of compatible targets
// 2. During drag:
//    - Render SlotDragOverlay with wire following cursor
//    - Highlight compatible targets
// 3. On drop:
//    - If valid target, call SceneGraphService.connect()
//    - Animate connection wire snapping into place
```

### HierarchyPanel Component

```tsx
interface HierarchyPanelProps {
  // Uses useSceneGraphStore internally
}

// Features:
// - Tree view of all nodes
// - Expand/collapse groups
// - Click to select node
// - Drag to reorder/reparent
// - Right-click context menu
// - Search/filter bar
// - Category icons next to widget nodes
// - Connection count badge

// Context menu items:
// - Add Child > [widget categories]
// - Duplicate
// - Delete
// - Group Selection
// - Ungroup
// - Create Prefab (future)
```

### HierarchyNode Component

```tsx
interface HierarchyNodeProps {
  node: HierarchyNode;
  depth: number;
  isSelected: boolean;
  isExpanded: boolean;
  onSelect: () => void;
  onToggleExpand: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
}

// Visual:
// - Indent based on depth
// - Icon based on node type (widget, group, entity, tilemap)
// - Name (editable on double-click)
// - Slot indicators as small dots on right side
// - Connection lines to show slot connections
```

### Compatibility Checking

Use existing port type system:

```typescript
import { checkPortCompatibility } from '@/types/portTypes';

function areSlotTypesCompatible(outputType: string, inputType: string): boolean {
  const result = checkPortCompatibility(outputType, inputType);
  return result.compatible && result.level !== 'incompatible';
}
```

### Connection Visualization

When widgets are connected, show wires:

```
┌──────────────┐                    ┌──────────────┐
│   SPRITE     │                    │  CHARACTER   │
│              ●════════════════════●              │
│              │   connection wire  │              │
└──────────────┘                    └──────────────┘
```

Wires should:
- Be curved (bezier)
- Avoid overlapping widgets (basic pathfinding)
- Animate when data flows through
- Be selectable/deletable

## Success Criteria

- [ ] Slots visible on widgets as colored dots
- [ ] Can drag from output slot
- [ ] Compatible inputs highlight green during drag
- [ ] Incompatible inputs dim/gray during drag
- [ ] Dropping on valid target creates connection
- [ ] Connection wires render between connected slots
- [ ] Can click wire to select, delete to remove
- [ ] Hierarchy panel shows tree structure
- [ ] Can expand/collapse tree nodes
- [ ] Can drag to reorder in hierarchy
- [ ] Right-click context menu works
- [ ] Search/filter works in hierarchy panel
- [ ] Undo/redo works for connections

## Testing

1. Place two widgets on canvas
2. Drag from output slot, verify compatible inputs highlight
3. Drop on compatible input, verify wire appears
4. Click wire, press delete, verify wire removed
5. Open hierarchy panel, verify tree shows both widgets
6. Drag widget in hierarchy to reorder
7. Use search to filter hierarchy
8. Undo connection, verify wire removed

---

# Summary

| Prompt | Can Start | Depends On | Files Created/Modified |
|--------|-----------|------------|------------------------|
| 1. Gamepad | Immediately | - | GamepadService.ts, input.ts |
| 2. Audio | Immediately | - | AudioService.ts, audio.ts |
| 3. Arch Docs | Immediately | - | /Docs/*.md |
| 4. Spatial | Immediately | - | GridService.ts, TileMapService.ts, SceneGraphService.ts, hierarchy.ts |
| 5. Physics | After #4 | Prompt 4 | Physics2DService.ts, physics2d.ts |
| 6. Categories | After #4 | Prompt 4 | widgetCategories.ts, manifests/, /Docs/ |
| 7. Slot UX | After #4 | Prompt 4 | /components/slots/*, /components/panels/* |

**Parallel Group A:** Prompts 1, 2, 3, 4 (all start immediately)
**Parallel Group B:** Prompts 5, 6, 7 (after Prompt 4 completes)

---

*Generated: 2026-01-29*

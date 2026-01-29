# Widget Protocol v4.0

**Version**: 4.0
**Status**: Production
**Last Updated**: 2026-01-29

This document specifies the communication protocol between sandboxed widgets and the StickerNest core runtime. It defines commands, queries, and events that enable widgets to interact with game engine systems without direct access.

---

## 1. Overview

### What is a Widget?

A **widget** is an isolated, user-facing component that runs inside an iframe sandbox. Widgets provide UI, controls, and visualizations but cannot directly access core systems like physics, audio, or the tile engine. Instead, they communicate through a structured message protocol.

### Sandbox Model

```
┌─────────────────────────────────────────────────────────────┐
│                     HOST (Core Runtime)                     │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │ Tile Engine │  │   Physics   │  │   Audio Manager     │ │
│  └──────┬──────┘  └──────┬──────┘  └──────────┬──────────┘ │
│         │                │                     │            │
│  ┌──────┴────────────────┴─────────────────────┴──────────┐ │
│  │              Command / Query / Event Bus               │ │
│  └────────────────────────┬───────────────────────────────┘ │
└───────────────────────────┼─────────────────────────────────┘
                            │ postMessage
┌───────────────────────────┼─────────────────────────────────┐
│  ┌────────────────────────┴────────────────────────────┐   │
│  │                  IFRAME SANDBOX                      │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐           │   │
│  │  │ Widget A │  │ Widget B │  │ Widget C │           │   │
│  │  └──────────┘  └──────────┘  └──────────┘           │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Why Separation Matters

1. **Security**: Widgets cannot access `window.parent`, DOM of other widgets, or raw APIs
2. **Stability**: A broken widget cannot crash the core runtime
3. **Performance**: Core systems run at 60fps without widget interference
4. **Flexibility**: Widgets can be swapped, updated, or disabled independently
5. **Marketplace Safety**: User-uploaded widgets are safely sandboxed

---

## 2. Core vs Widget Decision Criteria

Use this table to decide whether functionality belongs in core or in a widget:

| Put in **CORE** if...                              | Put in **WIDGET** if...                    |
|----------------------------------------------------|--------------------------------------------|
| Runs every frame (60fps)                           | It's UI for a core system                  |
| Multiple widgets need simultaneous read/write      | Different users want different UIs         |
| PostMessage latency (1-10ms) breaks it             | It only emits commands                     |
| Needs platform API (WebGL, Gamepad, Audio)         | It could be optional                       |
| Must be synchronized across all clients            | It displays/visualizes data                |
| Requires direct memory access                      | It accepts user input and sends commands   |

### Examples

| System         | Location | Reasoning                                      |
|----------------|----------|------------------------------------------------|
| Physics engine | CORE     | Runs at 60fps, needs WebGL                     |
| Physics debugger UI | WIDGET | Just visualizes physics bodies             |
| Tile renderer  | CORE     | Runs every frame with WebGL                    |
| Tile editor palette | WIDGET | UI for selecting tiles, emits commands    |
| Audio playback | CORE     | Needs Web Audio API                            |
| Sound mixer UI | WIDGET   | Volume sliders that emit audio commands        |
| Entity movement | CORE    | Physics integration, every frame               |
| Entity inspector | WIDGET | Displays entity properties, sends updates      |

---

## 3. Command Protocol

Commands are **requests from widgets to core**. Core validates and executes them. Commands are fire-and-forget but may generate events on completion.

### Structure

```typescript
interface Command {
  type: string;           // 'domain:action' format
  [key: string]: unknown; // Action-specific payload
}

// Example
widget.sendCommand({
  type: 'tile:paint',
  nodeId: 'map1',
  layer: 'ground',
  x: 5,
  y: 3,
  data: { terrain: 'grass' }
});
```

### Command Categories

#### Tile Commands

```typescript
// Paint a single tile
{ type: 'tile:paint', nodeId: 'map1', layer: 'ground', x: 5, y: 3, data: { terrain: 'grass' } }

// Erase a tile
{ type: 'tile:erase', nodeId: 'map1', layer: 'ground', x: 5, y: 3 }

// Fill a region
{ type: 'tile:fill', nodeId: 'map1', layer: 'ground', region: { x: 0, y: 0, w: 10, h: 10 }, data: { terrain: 'water' } }

// Batch paint multiple tiles
{ type: 'tile:batchPaint', nodeId: 'map1', layer: 'ground', tiles: [{ x: 1, y: 1, data: {...} }, ...] }

// Create a new layer
{ type: 'tile:createLayer', nodeId: 'map1', layerId: 'decoration', zIndex: 10 }

// Delete a layer
{ type: 'tile:deleteLayer', nodeId: 'map1', layerId: 'decoration' }
```

#### Entity Commands

```typescript
// Spawn an entity from template
{ type: 'entity:spawn', template: 'enemy', position: { x: 100, y: 200 }, properties: { health: 100 } }

// Move an entity
{ type: 'entity:move', id: 'player', position: { x: 150, y: 250 } }

// Update entity properties
{ type: 'entity:update', id: 'player', properties: { health: 80, state: 'damaged' } }

// Destroy an entity
{ type: 'entity:destroy', id: 'enemy_01' }

// Set entity parent (hierarchy)
{ type: 'entity:setParent', id: 'sword', parentId: 'player' }

// Clone an entity
{ type: 'entity:clone', id: 'tree_01', newPosition: { x: 200, y: 300 } }
```

#### Physics Commands

```typescript
// Create a physics body
{ type: 'physics:createBody', entityId: 'player', bodyType: 'dynamic', shape: 'box', size: { w: 32, h: 64 } }

// Apply force to a body
{ type: 'physics:applyForce', bodyId: 'player', force: { x: 0, y: -500 } }

// Apply impulse (instant velocity change)
{ type: 'physics:applyImpulse', bodyId: 'player', impulse: { x: 200, y: -300 } }

// Set velocity directly
{ type: 'physics:setVelocity', bodyId: 'player', velocity: { x: 100, y: 0 } }

// Enable/disable a body
{ type: 'physics:setEnabled', bodyId: 'platform_01', enabled: false }

// Change body properties
{ type: 'physics:updateBody', bodyId: 'player', properties: { friction: 0.5, restitution: 0.2 } }

// Destroy a physics body
{ type: 'physics:destroyBody', bodyId: 'enemy_01' }
```

#### Audio Commands

```typescript
// Play a sound/music
{ type: 'audio:play', src: 'music.mp3', options: { loop: true, volume: 0.8, channel: 'music' } }

// Stop a track
{ type: 'audio:stop', id: 'track_01' }

// Stop all on a channel
{ type: 'audio:stopChannel', channel: 'sfx' }

// Pause/resume
{ type: 'audio:pause', id: 'track_01' }
{ type: 'audio:resume', id: 'track_01' }

// Set volume
{ type: 'audio:setVolume', id: 'track_01', volume: 0.5 }
{ type: 'audio:setChannelVolume', channel: 'music', volume: 0.3 }

// Play one-shot sound effect
{ type: 'audio:playSfx', src: 'explosion.wav', options: { volume: 1.0, pitch: 1.2 } }
```

#### Canvas Commands

```typescript
// Request widget move
{ type: 'canvas:moveWidget', widgetId: 'self', position: { x: 100, y: 200 } }

// Request widget resize
{ type: 'canvas:resizeWidget', widgetId: 'self', size: { width: 300, height: 200 } }

// Bring widget to front
{ type: 'canvas:bringToFront', widgetId: 'self' }

// Set canvas viewport
{ type: 'canvas:setViewport', center: { x: 500, y: 500 }, zoom: 1.5 }

// Take screenshot
{ type: 'canvas:screenshot', region: { x: 0, y: 0, w: 800, h: 600 }, format: 'png' }
```

#### Scene Commands

```typescript
// Load a scene
{ type: 'scene:load', sceneId: 'level_02' }

// Transition to scene with effect
{ type: 'scene:transition', sceneId: 'level_02', effect: 'fade', duration: 500 }

// Save current scene state
{ type: 'scene:save', slotId: 'autosave' }

// Pause/unpause game
{ type: 'scene:pause' }
{ type: 'scene:unpause' }
```

---

## 4. Query Protocol

Queries are **read requests from widgets to core**. They return data without modifying state.

### Synchronous Queries

Synchronous queries return immediately from cached/indexed data:

```typescript
// Get a single tile
const tile = core.query('tile:get', { nodeId: 'map1', layer: 'ground', x: 5, y: 3 });
// Returns: { terrain: 'grass', variant: 2 } | null

// Get entity by ID
const entity = core.query('entity:get', { id: 'player' });
// Returns: { id, template, position, properties, ... }

// Get all entities of type
const enemies = core.query('entity:getByTemplate', { template: 'enemy' });
// Returns: Entity[]

// Get physics body
const body = core.query('physics:getBody', { bodyId: 'player' });
// Returns: { position, velocity, angularVelocity, ... }

// Get bodies in area
const bodies = core.query('physics:bodiesInArea', { rect: { x: 0, y: 0, w: 100, h: 100 } });
// Returns: Body[]

// Get canvas state
const canvas = core.query('canvas:getState');
// Returns: { viewport, zoom, mode, selectedWidgets, ... }

// Get layer info
const layers = core.query('tile:getLayers', { nodeId: 'map1' });
// Returns: [{ id, zIndex, visible }, ...]
```

### Async Queries

Async queries perform operations that may take time:

```typescript
// Raycast for physics hits
const hits = await core.queryAsync('physics:raycast', {
  from: { x: 0, y: 0 },
  to: { x: 100, y: 100 },
  filter: { categories: ['solid', 'platform'] }
});
// Returns: [{ body, point, normal, distance }, ...]

// Find path between points
const path = await core.queryAsync('pathfinding:findPath', {
  from: { x: 0, y: 0 },
  to: { x: 500, y: 300 },
  options: { allowDiagonal: true }
});
// Returns: [{ x, y }, ...] | null

// Load asset metadata
const asset = await core.queryAsync('asset:getMetadata', { assetId: 'sprite_sheet_01' });
// Returns: { width, height, frames, ... }

// Search entities by property
const results = await core.queryAsync('entity:search', {
  filter: { template: 'enemy', 'properties.health': { $gt: 50 } }
});
// Returns: Entity[]
```

### Query Response Format

```typescript
interface QueryResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}
```

---

## 5. Event Protocol

Events are **broadcasts from core to widgets**. Widgets subscribe to events they care about.

### Subscribing to Events

```typescript
// Subscribe to specific event type
const unsubscribe = core.on('physics:collision', (event) => {
  console.log('Collision:', event.bodyA, event.bodyB);
});

// Subscribe with filter
core.on('entity:spawned', (event) => {
  if (event.template === 'enemy') {
    updateEnemyCount();
  }
});

// Unsubscribe when done
unsubscribe();
```

### Event Categories

#### Physics Events

```typescript
// Collision started
{ type: 'physics:collision', bodyA: 'player', bodyB: 'enemy', point: { x, y }, normal: { x, y } }

// Collision ended
{ type: 'physics:collisionEnd', bodyA: 'player', bodyB: 'enemy' }

// Body entered sensor/trigger
{ type: 'physics:sensorEnter', sensorId: 'checkpoint_01', bodyId: 'player' }

// Body exited sensor/trigger
{ type: 'physics:sensorExit', sensorId: 'checkpoint_01', bodyId: 'player' }
```

#### Tile Events

```typescript
// Tile changed
{ type: 'tile:changed', nodeId: 'map1', layer: 'ground', x: 5, y: 3, oldData: {...}, newData: {...} }

// Batch tiles changed
{ type: 'tile:batchChanged', nodeId: 'map1', layer: 'ground', changes: [{ x, y, oldData, newData }, ...] }

// Layer created/deleted
{ type: 'tile:layerCreated', nodeId: 'map1', layerId: 'decoration' }
{ type: 'tile:layerDeleted', nodeId: 'map1', layerId: 'decoration' }
```

#### Entity Events

```typescript
// Entity spawned
{ type: 'entity:spawned', id: 'enemy_01', template: 'enemy', position: { x, y }, properties: {...} }

// Entity destroyed
{ type: 'entity:destroyed', id: 'enemy_01', reason: 'killed' }

// Entity property changed
{ type: 'entity:propertyChanged', id: 'player', property: 'health', oldValue: 100, newValue: 80 }

// Entity moved
{ type: 'entity:moved', id: 'player', oldPosition: { x, y }, newPosition: { x, y } }
```

#### Input Events

```typescript
// Action triggered (mapped input)
{ type: 'input:action', action: 'jump', pressed: true, playerId: 0 }
{ type: 'input:action', action: 'jump', pressed: false, playerId: 0 }

// Axis changed (analog input)
{ type: 'input:axis', axis: 'move', value: { x: 0.5, y: -1.0 }, playerId: 0 }

// Pointer/touch events
{ type: 'input:pointer', action: 'down', position: { x, y }, button: 0 }
{ type: 'input:pointer', action: 'move', position: { x, y }, delta: { x, y } }
{ type: 'input:pointer', action: 'up', position: { x, y }, button: 0 }
```

#### Audio Events

```typescript
// Track started
{ type: 'audio:started', id: 'track_01', src: 'music.mp3' }

// Track ended
{ type: 'audio:ended', id: 'track_01' }

// Track looped
{ type: 'audio:looped', id: 'track_01', loopCount: 3 }
```

#### Scene Events

```typescript
// Scene loaded
{ type: 'scene:loaded', sceneId: 'level_02' }

// Scene transition started
{ type: 'scene:transitionStart', fromScene: 'level_01', toScene: 'level_02' }

// Scene transition complete
{ type: 'scene:transitionComplete', sceneId: 'level_02' }

// Game paused/unpaused
{ type: 'scene:paused' }
{ type: 'scene:unpaused' }
```

#### Canvas Events

```typescript
// Widget selected
{ type: 'canvas:widgetSelected', widgetIds: ['widget_01', 'widget_02'] }

// Viewport changed
{ type: 'canvas:viewportChanged', center: { x, y }, zoom: 1.5 }

// Mode changed
{ type: 'canvas:modeChanged', mode: 'edit' | 'preview' | 'play' }
```

---

## 6. Message Transport

### PostMessage Format

All communication uses `window.postMessage` with structured messages:

```typescript
interface ProtocolMessage {
  protocol: 'stickernest-widget';
  version: '4.0';
  messageId: string;              // UUID for request/response matching
  direction: 'toCore' | 'toWidget';
  payload: Command | Query | Event | Response;
}
```

### Example Flow

```typescript
// Widget sends command
window.parent.postMessage({
  protocol: 'stickernest-widget',
  version: '4.0',
  messageId: 'abc123',
  direction: 'toCore',
  payload: {
    type: 'command',
    command: { type: 'entity:spawn', template: 'enemy', position: { x: 100, y: 200 } }
  }
}, '*');

// Core broadcasts resulting event to all widgets
iframe.contentWindow.postMessage({
  protocol: 'stickernest-widget',
  version: '4.0',
  messageId: 'def456',
  direction: 'toWidget',
  payload: {
    type: 'event',
    event: { type: 'entity:spawned', id: 'enemy_01', template: 'enemy', position: { x: 100, y: 200 } }
  }
}, '*');
```

---

## 7. Error Handling

### Command Errors

Commands may fail validation or execution:

```typescript
// Error response
{
  type: 'commandError',
  messageId: 'abc123',
  error: {
    code: 'INVALID_POSITION',
    message: 'Position { x: -100, y: 200 } is outside map bounds',
    command: { type: 'entity:spawn', ... }
  }
}
```

### Common Error Codes

| Code | Description |
|------|-------------|
| `INVALID_COMMAND` | Unknown command type |
| `INVALID_PAYLOAD` | Missing or malformed payload |
| `ENTITY_NOT_FOUND` | Referenced entity doesn't exist |
| `PERMISSION_DENIED` | Widget lacks required permission |
| `RATE_LIMITED` | Too many commands in time window |
| `INVALID_POSITION` | Coordinates out of bounds |
| `RESOURCE_NOT_FOUND` | Asset, scene, or template not found |

---

## 8. Permissions

Widgets must declare required permissions in their manifest:

```json
{
  "permissions": [
    "entity:spawn",
    "entity:destroy",
    "physics:*",
    "audio:play"
  ]
}
```

### Permission Wildcards

- `entity:*` - All entity commands
- `physics:*` - All physics commands
- `*:query` - All query operations (read-only)

### Permission Levels

| Level | Access |
|-------|--------|
| `readonly` | Queries only, no commands |
| `standard` | Basic commands (move, update) |
| `elevated` | Destructive commands (spawn, destroy) |
| `admin` | Scene management, system commands |

---

## References

- Architecture Overview: `/Docs/ARCHITECTURE.md`
- Pipeline Guide: `/Docs/WIDGET-CONNECTIONS-GUIDE.md`
- Widget Development: `/Docs/WIDGET-DEVELOPMENT.md`
- Runtime Internals: `/Docs/RUNTIME_ARCHITECTURE.md`

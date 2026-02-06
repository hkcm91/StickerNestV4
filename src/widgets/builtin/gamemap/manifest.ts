/**
 * StickerNest v2 - Game Map Widget Manifests
 * Responsive game map builders that sync with canvas toolbar grid settings
 */

import type { WidgetManifest } from '../../../types/manifest';

/**
 * Basic Game Map Widget - simple terrain painting
 */
export const GameMapWidgetManifest: WidgetManifest = {
  id: 'stickernest.game-map',
  name: 'Game Map',
  version: '2.0.0',
  kind: 'interactive',
  entry: 'index.tsx',
  description:
    'Responsive game map builder that syncs with canvas toolbar grid settings. Paint terrain tiles on a grid that automatically adjusts to widget size and respects grid type (regular/isometric) from the canvas toolbar.',
  author: 'StickerNest',
  tags: ['game', 'map', 'grid', 'tiles', 'terrain', 'interactive', 'design', 'level-editor', 'responsive'],
  category: 'Design Tools',

  inputs: {
    'map:setTerrain': {
      type: 'string',
      description: 'Set selected terrain type for painting',
    },
    'map:loadMap': {
      type: 'object',
      description: 'Load map data from external source',
    },
    'map:clear': {
      type: 'boolean',
      description: 'Clear all map cells',
    },
  },

  outputs: {
    'map:cellPainted': {
      type: 'object',
      description: 'Emitted when a cell is painted { row, col, terrain }',
    },
    'map:changed': {
      type: 'object',
      description: 'Emitted when map data changes',
    },
    'terrain:selected': {
      type: 'string',
      description: 'Emitted when terrain selection changes',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['map:setTerrain', 'map:loadMap', 'map:clear'],
    outputs: ['map:cellPainted', 'map:changed', 'terrain:selected'],
  },

  size: {
    width: 400,
    height: 350,
    minWidth: 250,
    minHeight: 200,
    maxWidth: 1200,
    maxHeight: 900,
    scaleMode: 'contain',
  },

  events: {
    emits: ['map:cellPainted', 'map:changed', 'terrain:selected'],
    listens: ['map:loadMap'],
  },
};

/**
 * Isometric Map Editor Widget - full-featured map editor using MapLayer API
 */
export const IsometricMapEditorManifest: WidgetManifest = {
  id: 'stickernest.isometric-map-editor',
  name: 'Isometric Map Editor',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'IsometricMapEditorWidget.tsx',
  description:
    'Full-featured isometric map editor using the MapLayer API. Supports tileset loading (Tiled TSX/JSON, LDtk), elevation editing, auto-tiling, entity placement, and camera controls.',
  author: 'StickerNest',
  tags: [
    'game',
    'map',
    'isometric',
    'tiles',
    'terrain',
    'elevation',
    'tileset',
    'tiled',
    'level-editor',
    'entities',
  ],
  category: 'Design Tools',

  inputs: {
    'map:loadTileset': {
      type: 'object',
      description: 'Load a tileset from URL or file data',
    },
    'map:loadMap': {
      type: 'object',
      description: 'Load map data (TileMap format)',
    },
    'map:setTool': {
      type: 'string',
      description: 'Set active tool (paint, fill, erase, elevation-raise, elevation-lower, entity, select)',
    },
    'map:setLayer': {
      type: 'string',
      description: 'Set active layer for editing',
    },
    'map:selectTile': {
      type: 'object',
      description: 'Select a tile from palette { tilesetId, tileIndex }',
    },
    'camera:panTo': {
      type: 'object',
      description: 'Pan camera to position { x, y }',
    },
    'camera:zoom': {
      type: 'number',
      description: 'Set camera zoom level',
    },
  },

  outputs: {
    'map:tileChanged': {
      type: 'object',
      description: 'Emitted when a tile is changed { layer, col, row, tile }',
    },
    'map:elevationChanged': {
      type: 'object',
      description: 'Emitted when elevation is changed { col, row, elevation }',
    },
    'map:entitySpawned': {
      type: 'object',
      description: 'Emitted when an entity is placed { entity }',
    },
    'map:changed': {
      type: 'object',
      description: 'Emitted when map data changes (debounced)',
    },
    'tool:selected': {
      type: 'string',
      description: 'Emitted when tool selection changes',
    },
    'tile:selected': {
      type: 'object',
      description: 'Emitted when tile selection changes { tilesetId, tileIndex }',
    },
    'tileset:loaded': {
      type: 'object',
      description: 'Emitted when a tileset is successfully loaded',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: [
      'map:loadTileset',
      'map:loadMap',
      'map:setTool',
      'map:setLayer',
      'map:selectTile',
      'camera:panTo',
      'camera:zoom',
    ],
    outputs: [
      'map:tileChanged',
      'map:elevationChanged',
      'map:entitySpawned',
      'map:changed',
      'tool:selected',
      'tile:selected',
      'tileset:loaded',
    ],
  },

  size: {
    width: 600,
    height: 500,
    minWidth: 400,
    minHeight: 350,
    maxWidth: 1600,
    maxHeight: 1200,
    scaleMode: 'contain',
  },

  events: {
    emits: [
      'map:tileChanged',
      'map:elevationChanged',
      'map:entitySpawned',
      'map:changed',
      'tool:selected',
      'tile:selected',
      'tileset:loaded',
    ],
    listens: ['map:loadTileset', 'map:loadMap'],
  },
};

/**
 * Sprite Tile Studio Widget - Industry-level tile authoring toolkit
 *
 * Panel-only widget (NO embedded map preview). Manages tilesets, tile palette,
 * painting tools, layers, and tile properties. All painting operations reflect
 * directly on the canvas grid via MapLayerService.
 */
export const SpriteTileStudioManifest: WidgetManifest = {
  id: 'stickernest.sprite-tile-studio',
  name: 'Sprite Tile Studio',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'SpriteTileStudioWidget.tsx',
  description:
    'Industry-level sprite tile authoring toolkit. Import tilesets (PNG, Tiled TSX/JSON, LDtk), browse tiles visually, paint with professional tools (paint, fill, erase, line, rect, scatter, auto-tile), manage layers with opacity/visibility, and inspect tile properties. No embedded map preview — tiles paint directly onto the canvas grid.',
  author: 'StickerNest',
  tags: [
    'game',
    'sprite',
    'tileset',
    'tile-studio',
    'pixel-art',
    'level-editor',
    'map-builder',
    'tiled',
    'layers',
    'autotile',
  ],
  category: 'Design Tools',

  inputs: {
    'tileset:import': {
      type: 'object',
      description: 'Import a tileset { file: File } or { url: string }',
    },
    'tool:set': {
      type: 'string',
      description: 'Set active tool (paint, fill, erase, line, rect, scatter, autotile, eyedropper)',
    },
    'layer:select': {
      type: 'string',
      description: 'Set active layer by ID',
    },
    'tile:select': {
      type: 'object',
      description: 'Select a tile { tilesetId, tileIndex }',
    },
    'brush:setSize': {
      type: 'number',
      description: 'Set brush size (1-8)',
    },
    'map:loadMap': {
      type: 'object',
      description: 'Load map data into the studio',
    },
  },

  outputs: {
    'tile:painted': {
      type: 'object',
      description: 'Emitted when a tile is painted { layer, col, row, tilesetId, tileIndex }',
    },
    'tile:erased': {
      type: 'object',
      description: 'Emitted when a tile is erased { layer, col, row }',
    },
    'tile:selected': {
      type: 'object',
      description: 'Emitted when tile selection changes { tilesetId, tileIndex, name }',
    },
    'tool:changed': {
      type: 'string',
      description: 'Emitted when active tool changes',
    },
    'layer:changed': {
      type: 'string',
      description: 'Emitted when active layer changes',
    },
    'tileset:imported': {
      type: 'object',
      description: 'Emitted when a tileset is successfully imported',
    },
    'map:changed': {
      type: 'object',
      description: 'Emitted when map data changes (debounced)',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['tileset:import', 'tool:set', 'layer:select', 'tile:select', 'brush:setSize', 'map:loadMap'],
    outputs: ['tile:painted', 'tile:erased', 'tile:selected', 'tool:changed', 'layer:changed', 'tileset:imported', 'map:changed'],
  },

  size: {
    width: 320,
    height: 600,
    minWidth: 280,
    minHeight: 400,
    maxWidth: 500,
    maxHeight: 1000,
    scaleMode: 'contain',
  },

  events: {
    emits: ['tile:painted', 'tile:erased', 'tile:selected', 'tool:changed', 'layer:changed', 'tileset:imported', 'map:changed'],
    listens: ['tileset:import', 'map:loadMap'],
  },
};

/**
 * Collision Editor Widget - Industry-level collision zone authoring tool
 *
 * Panel-only widget (NO embedded map preview). Paint collision zones with
 * color-coded types, set shapes and movement costs, toggle visual overlays
 * on the canvas, and export collision data as JSON.
 */
export const CollisionEditorManifest: WidgetManifest = {
  id: 'stickernest.collision-editor',
  name: 'Collision Editor',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'CollisionEditorWidget.tsx',
  description:
    'Industry-level collision zone authoring tool. Paint collision types (solid, passable, water, trigger, platform, hazard, slope) with color-coded overlays on the canvas grid. Define collision shapes (full, half, slope), set movement costs and damage values, configure trigger zones, and export collision data as JSON.',
  author: 'StickerNest',
  tags: [
    'game',
    'collision',
    'physics',
    'level-editor',
    'walkability',
    'pathfinding',
    'trigger',
    'game-design',
    'hitbox',
    'movement',
  ],
  category: 'Design Tools',

  inputs: {
    'collision:setType': {
      type: 'string',
      description: 'Set active collision type (solid, passable, water, trigger, platform, hazard, slope-up, slope-down, custom)',
    },
    'collision:setShape': {
      type: 'string',
      description: 'Set collision shape (full, half-top, half-bottom, half-left, half-right, slope-up, slope-down)',
    },
    'collision:loadData': {
      type: 'object',
      description: 'Load collision data from JSON',
    },
    'tool:set': {
      type: 'string',
      description: 'Set active tool (paint, fill, erase, rect, eyedropper)',
    },
    'overlay:toggle': {
      type: 'boolean',
      description: 'Toggle collision overlay visibility',
    },
  },

  outputs: {
    'collision:painted': {
      type: 'object',
      description: 'Emitted when collision is painted { col, row, type, shape, movementCost }',
    },
    'collision:cleared': {
      type: 'object',
      description: 'Emitted when collision is cleared { col, row }',
    },
    'collision:typeChanged': {
      type: 'string',
      description: 'Emitted when active collision type changes',
    },
    'collision:exported': {
      type: 'object',
      description: 'Emitted when collision data is exported',
    },
    'overlay:toggled': {
      type: 'boolean',
      description: 'Emitted when overlay visibility changes',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['collision:setType', 'collision:setShape', 'collision:loadData', 'tool:set', 'overlay:toggle'],
    outputs: ['collision:painted', 'collision:cleared', 'collision:typeChanged', 'collision:exported', 'overlay:toggled'],
  },

  size: {
    width: 300,
    height: 550,
    minWidth: 260,
    minHeight: 380,
    maxWidth: 450,
    maxHeight: 900,
    scaleMode: 'contain',
  },

  events: {
    emits: ['collision:painted', 'collision:cleared', 'collision:typeChanged', 'collision:exported', 'overlay:toggled'],
    listens: ['collision:loadData', 'overlay:toggle'],
  },
};

/**
 * Character Controller Widget - Entity management + movement panel
 *
 * Panel-only widget (NO embedded map preview). Spawn characters/NPCs/objects
 * on the canvas grid, move them with keyboard (WASD/arrows) or gamepad
 * (left stick/d-pad), pathfinding (A* respecting collision data), and
 * camera tracking. Full engine-core input integration.
 */
export const CharacterControllerManifest: WidgetManifest = {
  id: 'stickernest.character-controller',
  name: 'Character Controller',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'CharacterControllerWidget.tsx',
  description:
    'Industry-level character management panel. Spawn characters, NPCs, and objects on the canvas grid. Move with WASD/arrow keys, gamepad controller (left stick, D-pad), or A* pathfinding that respects collision data. Camera follow mode, sprint, entity cycling, facing direction control, and full keyboard/gamepad shortcut support via the engine core input system.',
  author: 'StickerNest',
  tags: [
    'game',
    'character',
    'entity',
    'movement',
    'pathfinding',
    'controller',
    'gamepad',
    'keyboard',
    'npc',
    'spawn',
  ],
  category: 'Design Tools',

  inputs: {
    'entity:spawn': {
      type: 'object',
      description: 'Spawn a character entity { templateId, name, col, row }',
    },
    'entity:despawn': {
      type: 'string',
      description: 'Despawn entity by ID',
    },
    'entity:moveTo': {
      type: 'object',
      description: 'Move entity to position { entityId, col, row } using pathfinding',
    },
    'entity:select': {
      type: 'string',
      description: 'Select entity by ID',
    },
    'camera:follow': {
      type: 'string',
      description: 'Set camera to follow entity by ID',
    },
    'input:mode': {
      type: 'string',
      description: 'Set movement mode (pathfind, wasd, click)',
    },
  },

  outputs: {
    'entity:spawned': {
      type: 'object',
      description: 'Emitted when entity is spawned { entityId, name, type }',
    },
    'entity:moved': {
      type: 'object',
      description: 'Emitted when entity moves { entityId, from, to, source }',
    },
    'entity:selected': {
      type: 'object',
      description: 'Emitted when entity is selected { entityId }',
    },
    'entity:interact': {
      type: 'object',
      description: 'Emitted when interact action is triggered { entityId }',
    },
    'entity:despawned': {
      type: 'string',
      description: 'Emitted when entity is removed',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['entity:spawn', 'entity:despawn', 'entity:moveTo', 'entity:select', 'camera:follow', 'input:mode'],
    outputs: ['entity:spawned', 'entity:moved', 'entity:selected', 'entity:interact', 'entity:despawned'],
  },

  size: {
    width: 320,
    height: 600,
    minWidth: 280,
    minHeight: 400,
    maxWidth: 500,
    maxHeight: 1000,
    scaleMode: 'contain',
  },

  events: {
    emits: ['entity:spawned', 'entity:moved', 'entity:selected', 'entity:interact', 'entity:despawned'],
    listens: ['entity:spawn', 'entity:moveTo', 'collision:exported'],
  },
};

/**
 * Game Runner Widget - Scenario loader + trigger engine + fog of war + event log
 *
 * The TEST widget in the gamemap toolkit. Loads pre-built game scenarios
 * into MapLayerService, runs trigger zones, manages fog of war, tracks
 * objectives, and displays a real-time event log. Use alongside Sprite
 * Tile Studio, Collision Editor, and Character Controller to test games.
 */
export const GameRunnerManifest: WidgetManifest = {
  id: 'stickernest.game-runner',
  name: 'Game Runner',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'GameRunnerWidget.tsx',
  description:
    'Game testing and orchestration panel. Load pre-built scenarios (tiles, collision, entities, triggers). Runs a trigger zone engine that fires events when entities enter zones. Controls fog of war with reveal radius. Tracks objectives and displays a real-time event log. The TEST layer for the gamemap widget suite.',
  author: 'StickerNest',
  tags: [
    'game',
    'scenario',
    'runner',
    'trigger',
    'fog-of-war',
    'event-log',
    'objectives',
    'testing',
  ],
  category: 'Design Tools',

  inputs: {
    'game:load': {
      type: 'string',
      description: 'Load a scenario by ID',
    },
    'game:start': {
      type: 'boolean',
      description: 'Start/stop the game',
    },
    'game:reset': {
      type: 'boolean',
      description: 'Reset the current scenario',
    },
    'fog:toggle': {
      type: 'boolean',
      description: 'Enable/disable fog of war',
    },
    'fog:radius': {
      type: 'number',
      description: 'Set fog of war reveal radius',
    },
  },

  outputs: {
    'game:loaded': {
      type: 'object',
      description: 'Emitted when scenario is loaded { scenarioId, name }',
    },
    'game:started': {
      type: 'object',
      description: 'Emitted when game starts',
    },
    'game:paused': {
      type: 'object',
      description: 'Emitted when game is paused',
    },
    'game:reset': {
      type: 'object',
      description: 'Emitted when game is reset',
    },
    'game:won': {
      type: 'object',
      description: 'Emitted when all objectives complete',
    },
    'trigger:zone': {
      type: 'object',
      description: 'Emitted when entity enters a trigger zone',
    },
    'trigger:objective': {
      type: 'object',
      description: 'Emitted when an objective is completed via trigger',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['game:load', 'game:start', 'game:reset', 'fog:toggle', 'fog:radius'],
    outputs: ['game:loaded', 'game:started', 'game:paused', 'game:reset', 'game:won', 'trigger:zone', 'trigger:objective'],
  },

  size: {
    width: 300,
    height: 580,
    minWidth: 260,
    minHeight: 400,
    maxWidth: 450,
    maxHeight: 1000,
    scaleMode: 'contain',
  },

  events: {
    emits: ['game:loaded', 'game:started', 'game:paused', 'game:reset', 'game:won', 'trigger:zone', 'trigger:objective'],
    listens: ['entity:interact', 'entity:moved', 'game:load', 'game:start', 'game:reset'],
  },
};

/**
 * Voxel Editor Widget - 3D voxel art and map builder
 */
export const VoxelEditorManifest: WidgetManifest = {
  id: 'stickernest.voxel-editor',
  name: 'Voxel Editor',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'voxel/VoxelEditorWidget.tsx',
  description:
    'A 3D voxel editor for building block-based maps, voxel art, and Minecraft-style terrain. ' +
    'Embeds a Three.js viewport with InstancedMesh rendering, per-block colors, elevation-layer editing, ' +
    'and a color palette of 16 default block types. Tools include place, remove, paint, and eyedropper.',
  author: 'StickerNest',
  tags: [
    'game',
    'voxel',
    '3d',
    'map',
    'builder',
    'blocks',
    'terrain',
    'three.js',
    'interactive',
    'level-editor',
  ],
  category: 'Design Tools',

  inputs: {
    'voxel:place': {
      type: 'object',
      description: 'Place a voxel at { x, y, z, blockId }',
    },
    'voxel:remove': {
      type: 'object',
      description: 'Remove a voxel at { x, y, z }',
    },
    'voxel:clear': {
      type: 'boolean',
      description: 'Clear all voxels',
    },
    'voxel:loadPalette': {
      type: 'object',
      description: 'Load a custom VoxelPalette',
    },
  },

  outputs: {
    'voxel:placed': {
      type: 'object',
      description: 'Emitted when a voxel is placed { x, y, z, blockId, color }',
    },
    'voxel:removed': {
      type: 'object',
      description: 'Emitted when a voxel is removed { x, y, z }',
    },
    'voxel:changed': {
      type: 'object',
      description: 'Emitted when voxel data changes { count }',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['voxel:place', 'voxel:remove', 'voxel:clear', 'voxel:loadPalette'],
    outputs: ['voxel:placed', 'voxel:removed', 'voxel:changed'],
  },

  size: {
    width: 340,
    height: 700,
    minWidth: 300,
    minHeight: 500,
    maxWidth: 600,
    maxHeight: 1200,
    scaleMode: 'contain',
  },

  events: {
    emits: ['voxel:placed', 'voxel:removed', 'voxel:changed'],
    listens: ['voxel:place', 'voxel:remove', 'voxel:clear'],
  },
};

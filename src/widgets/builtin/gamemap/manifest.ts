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

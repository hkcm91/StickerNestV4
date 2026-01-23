/**
 * StickerNest v2 - Game Map Widget Manifest
 * Responsive game map builder that syncs with canvas toolbar grid settings
 */

import type { WidgetManifest } from '../../../types/manifest';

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

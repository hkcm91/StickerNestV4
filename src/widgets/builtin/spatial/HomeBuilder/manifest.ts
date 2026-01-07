/**
 * HomeBuilder Widget - Manifest
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const HomeBuilderManifest: WidgetManifest = {
  id: 'stickernest.home-builder',
  name: 'Home Builder',
  version: '1.0.0',
  kind: '3d',
  category: 'spatial',
  entry: 'index.html',
  description: 'Build walls, floors, and rooms in 3D VR/AR space with physics collision. Walk around and create architectural structures that block movement.',
  author: 'StickerNest',
  tags: ['3d', 'building', 'vr', 'ar', 'spatial', 'walls', 'floors', 'architecture', 'physics'],
  inputs: {
    'building.import': {
      type: 'object',
      description: 'Import building data (walls, floors)',
    },
    'mode.set': {
      type: 'string',
      description: 'Set builder mode: select, wall, floor, erase',
    },
    'grid.toggle': {
      type: 'boolean',
      description: 'Toggle grid visibility',
    },
  },
  outputs: {
    'building.changed': {
      type: 'object',
      description: 'Emitted when building is modified',
    },
    'building.exported': {
      type: 'object',
      description: 'Building data when exported',
    },
    'element.selected': {
      type: 'array',
      description: 'Selected element IDs',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  io: {
    inputs: ['building.import', 'mode.set', 'grid.toggle'],
    outputs: ['building.changed', 'building.exported', 'element.selected'],
  },
  size: {
    width: 900,
    height: 600,
    minWidth: 600,
    minHeight: 400,
    scaleMode: 'scale',
  },
  events: {
    emits: ['building-changed', 'element-placed', 'element-deleted'],
    listens: ['canvas-resize', 'vr-mode-changed'],
  },
};

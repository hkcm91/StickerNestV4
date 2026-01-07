/**
 * Scene Lighting Widget - Manifest
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const SceneLightingManifest: WidgetManifest = {
  id: 'stickernest.scene-lighting',
  name: 'Scene Lighting',
  version: '1.0.0',
  kind: '3d',
  category: 'spatial',
  entry: 'index.tsx',
  description:
    'Control your 3D space ambiance with custom lighting! Adjust ambient and directional lights, ' +
    'add colorful point lights, and apply lighting presets for instant mood changes.',
  author: 'StickerNest',
  tags: [
    'spatial',
    'vr',
    'ar',
    'lighting',
    'ambiance',
    'atmosphere',
    'environment',
    '3d',
    'mood',
    'scene',
    'effects',
  ],
  inputs: {
    'lighting:preset': {
      type: 'string',
      description: 'Apply a lighting preset (default, warm, cool, neon, dramatic, dark)',
    },
    'lighting:ambient': {
      type: 'object',
      description: 'Set ambient light { intensity: number, color: string }',
    },
    'lighting:directional': {
      type: 'object',
      description: 'Set directional light { intensity: number, color: string }',
    },
    'lighting:addPoint': {
      type: 'object',
      description: 'Add a point light { color: string, intensity: number, position: [x,y,z] }',
    },
    'lighting:clearPoints': {
      type: 'boolean',
      description: 'Remove all point lights',
    },
  },
  outputs: {
    'lighting:changed': {
      type: 'object',
      description: 'Emitted when lighting configuration changes',
    },
    'lighting:pointAdded': {
      type: 'object',
      description: 'Emitted when a point light is added',
    },
    'lighting:pointRemoved': {
      type: 'string',
      description: 'Emitted when a point light is removed (id)',
    },
  },
  capabilities: {
    draggable: false,
    resizable: false,
    rotatable: false,
    supports3d: true,
  },
  io: {
    inputs: [
      'lighting:preset',
      'lighting:ambient',
      'lighting:directional',
      'lighting:addPoint',
      'lighting:clearPoints',
    ],
    outputs: ['lighting:changed', 'lighting:pointAdded', 'lighting:pointRemoved'],
  },
  size: {
    width: 320,
    height: 400,
    minWidth: 280,
    minHeight: 350,
  },
};

export default SceneLightingManifest;

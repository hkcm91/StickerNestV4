/**
 * BubbleWand Widget - Manifest
 *
 * Widget metadata for the StickerNest registry.
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const BubbleWandManifest: WidgetManifest = {
  id: 'stickernest.bubble-wand',
  name: 'Bubble Wand',
  version: '2.0.0',
  kind: '3d',
  category: 'spatial',
  entry: 'index.tsx',
  description:
    'Grab a magic bubble wand and wave it to create beautiful iridescent bubbles! ' +
    'Squeeze grip to grab, wave faster for more bubbles, slower for bigger ones. ' +
    'Touch bubbles with your other hand to pop them with satisfying sounds and haptics.',
  author: 'StickerNest',
  tags: [
    'spatial',
    'vr',
    'ar',
    'fun',
    'bubbles',
    'interactive',
    'physics',
    'toy',
    'wand',
    'grab',
    'haptic',
    'hand-tracking',
  ],
  inputs: {
    'wand:setHand': {
      type: 'string',
      description: 'Set preferred hand: left or right',
    },
    'bubbles:popAll': {
      type: 'boolean',
      description: 'Pop all existing bubbles',
    },
    'wand:setColor': {
      type: 'string',
      description: 'Set wand color (CSS color)',
    },
    'config:spawnRate': {
      type: 'number',
      description: 'Bubble spawn rate multiplier (default 1.5)',
    },
    'config:maxBubbles': {
      type: 'number',
      description: 'Maximum bubbles allowed (default 150)',
    },
    'config:enableSounds': {
      type: 'boolean',
      description: 'Enable/disable sound effects',
    },
    'config:enableHaptics': {
      type: 'boolean',
      description: 'Enable/disable haptic feedback',
    },
  },
  outputs: {
    'bubble:spawned': {
      type: 'object',
      description: 'Emitted when a bubble is created',
    },
    'bubble:popped': {
      type: 'object',
      description: 'Emitted when a bubble is popped',
    },
    'bubbles:count': {
      type: 'number',
      description: 'Current bubble count (emitted on change)',
    },
    'wand:grabbed': {
      type: 'object',
      description: 'Emitted when wand is grabbed or released',
    },
  },
  capabilities: {
    draggable: false, // Widget follows XR controller
    resizable: false,
    rotatable: false,
    supports3d: true,
  },
  io: {
    inputs: [
      'wand:setHand',
      'bubbles:popAll',
      'wand:setColor',
      'config:spawnRate',
      'config:maxBubbles',
      'config:enableSounds',
      'config:enableHaptics',
    ],
    outputs: ['bubble:spawned', 'bubble:popped', 'bubbles:count', 'wand:grabbed'],
  },
  size: {
    width: 300,
    height: 200,
    minWidth: 200,
    minHeight: 150,
  },
};

export default BubbleWandManifest;

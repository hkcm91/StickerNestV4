/**
 * SnareDrum Widget - Manifest
 *
 * Widget metadata for the StickerNest registry.
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const SnareDrumManifest: WidgetManifest = {
  id: 'stickernest.snare-drum',
  name: 'VR Snare Drum',
  version: '1.0.0',
  kind: '3d',
  category: 'spatial',
  entry: 'index.tsx',
  description:
    'A realistic VR snare drum with grabbable drumsticks! ' +
    'Squeeze grip buttons to grab the sticks, then strike the drum for authentic ' +
    'snare sounds with haptic feedback. Hit different zones (center, edge, rim) ' +
    'for varied tones. Velocity-sensitive dynamics from ghost notes to rim shots.',
  author: 'StickerNest',
  tags: [
    'spatial',
    'vr',
    'ar',
    'music',
    'drum',
    'snare',
    'percussion',
    'instrument',
    'interactive',
    'haptic',
    'hand-tracking',
    'audio',
    'rhythm',
    'drumsticks',
  ],
  inputs: {
    'drum:setSnareOn': {
      type: 'boolean',
      description: 'Enable/disable snare wires',
    },
    'drum:setVolume': {
      type: 'number',
      description: 'Set master volume (0-1)',
    },
    'drum:setTension': {
      type: 'number',
      description: 'Set head tension (affects pitch, 0-1)',
    },
    'config:enableHaptics': {
      type: 'boolean',
      description: 'Enable/disable haptic feedback',
    },
    'config:enableSounds': {
      type: 'boolean',
      description: 'Enable/disable sound effects',
    },
    'config:showHitZones': {
      type: 'boolean',
      description: 'Show/hide hit zone visualization',
    },
  },
  outputs: {
    'drum:hit': {
      type: 'object',
      description: 'Emitted when drum is hit (includes zone, velocity, articulation)',
    },
    'stick:grabbed': {
      type: 'object',
      description: 'Emitted when a stick is grabbed or released',
    },
  },
  capabilities: {
    draggable: true,   // Can reposition the drum
    resizable: false,
    rotatable: true,   // Can rotate the drum
    supports3d: true,
  },
  io: {
    inputs: [
      'drum:setSnareOn',
      'drum:setVolume',
      'drum:setTension',
      'config:enableHaptics',
      'config:enableSounds',
      'config:showHitZones',
    ],
    outputs: ['drum:hit', 'stick:grabbed'],
  },
  size: {
    width: 300,
    height: 200,
    minWidth: 200,
    minHeight: 150,
  },
};

export default SnareDrumManifest;

/**
 * RetroTV3D Widget - Manifest
 *
 * Widget metadata for the StickerNest registry.
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const RetroTV3DManifest: WidgetManifest = {
  id: 'stickernest.retro-tv-3d',
  name: 'Retro TV 3D',
  version: '1.0.0',
  kind: '3d',
  entry: 'index.tsx',
  description:
    'A nostalgic 90s CRT television in full 3D! ' +
    'Interactive power button, channel dials, and volume knob with haptic feedback. ' +
    'Displays video content with authentic CRT effects including scanlines, ' +
    'chromatic aberration, and phosphor glow. Pairs with YouTube Playlist widget ' +
    'for video playback. Grabbable and repositionable in VR mode.',
  author: 'StickerNest',
  tags: [
    'spatial',
    'vr',
    'ar',
    '3d',
    'retro',
    'tv',
    'crt',
    'television',
    'video',
    'media',
    'display',
    'nostalgia',
    '90s',
    'interactive',
    'youtube',
  ],
  inputs: {
    'video:set': {
      type: 'string',
      description: 'Set video source URL to display on the TV screen',
    },
    'video:id': {
      type: 'string',
      description: 'Set YouTube video ID to display',
    },
    'power:toggle': {
      type: 'trigger',
      description: 'Toggle TV power on/off',
    },
    'power:set': {
      type: 'boolean',
      description: 'Set TV power state directly',
    },
    'channel:next': {
      type: 'trigger',
      description: 'Change to next channel (triggers next video)',
    },
    'channel:prev': {
      type: 'trigger',
      description: 'Change to previous channel (triggers previous video)',
    },
    'channel:set': {
      type: 'number',
      description: 'Set channel number directly',
    },
    'volume:set': {
      type: 'number',
      description: 'Set volume level (0-100)',
    },
    'volume:up': {
      type: 'trigger',
      description: 'Increase volume by 10',
    },
    'volume:down': {
      type: 'trigger',
      description: 'Decrease volume by 10',
    },
    'playback:play': {
      type: 'trigger',
      description: 'Start video playback',
    },
    'playback:pause': {
      type: 'trigger',
      description: 'Pause video playback',
    },
    'effects:scanlines': {
      type: 'number',
      description: 'Scanline effect intensity (0-100)',
    },
    'effects:noise': {
      type: 'number',
      description: 'Static noise level (0-100)',
    },
    'effects:aberration': {
      type: 'number',
      description: 'Chromatic aberration intensity (0-100)',
    },
  },
  outputs: {
    'power:changed': {
      type: 'boolean',
      description: 'Emitted when TV power state changes',
    },
    'channel:changed': {
      type: 'object',
      description: 'Emitted when channel changes { channel, direction }',
    },
    'volume:changed': {
      type: 'number',
      description: 'Emitted when volume changes',
    },
    'control:interacted': {
      type: 'object',
      description: 'Emitted when user interacts with any control',
    },
    'video:request': {
      type: 'object',
      description: 'Requests video action from connected playlist widget',
    },
  },
  capabilities: {
    draggable: true,
    resizable: false,
    rotatable: true,
    supports3d: true,
  },
  io: {
    inputs: [
      'video:set',
      'video:id',
      'power:toggle',
      'power:set',
      'channel:next',
      'channel:prev',
      'channel:set',
      'volume:set',
      'volume:up',
      'volume:down',
      'playback:play',
      'playback:pause',
      'effects:scanlines',
      'effects:noise',
      'effects:aberration',
    ],
    outputs: [
      'power:changed',
      'channel:changed',
      'volume:changed',
      'control:interacted',
      'video:request',
    ],
  },
  events: {
    emits: [
      'retrotv:power-changed',
      'retrotv:channel-changed',
      'retrotv:request-video',
    ],
    listens: [
      'youtube:video-changed',
      'youtube:playback-state',
    ],
  },
  size: {
    width: 400,
    height: 350,
    minWidth: 300,
    minHeight: 250,
  },
};

export default RetroTV3DManifest;

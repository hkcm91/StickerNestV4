/**
 * MediaScreen3D Widget - Manifest
 *
 * Widget metadata for the StickerNest registry.
 * A modern 3D media screen with companion controller widget.
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const MediaScreen3DManifest: WidgetManifest = {
  id: 'stickernest.media-screen-3d',
  name: 'Media Screen 3D',
  version: '1.0.0',
  kind: '3d',
  entry: 'index.tsx',
  description:
    'A modern flat-screen display for your 3D environment. ' +
    'Supports YouTube videos, direct video URLs, and streaming content. ' +
    'Features playlist creation and management, ambient glow effects, ' +
    'and a companion controller widget that can be hidden while media plays. ' +
    'Grabbable and repositionable in VR/AR mode.',
  author: 'StickerNest',
  tags: [
    'spatial',
    'vr',
    'ar',
    '3d',
    'media',
    'screen',
    'display',
    'youtube',
    'video',
    'playlist',
    'streaming',
    'entertainment',
    'television',
    'monitor',
    'interactive',
  ],
  inputs: {
    'video:set': {
      type: 'string',
      description: 'Set video source URL to display on the screen',
    },
    'video:youtube': {
      type: 'string',
      description: 'Set YouTube video ID or URL to display',
    },
    'power:toggle': {
      type: 'trigger',
      description: 'Toggle screen power on/off',
    },
    'power:set': {
      type: 'boolean',
      description: 'Set screen power state directly',
    },
    'playback:play': {
      type: 'trigger',
      description: 'Start video playback',
    },
    'playback:pause': {
      type: 'trigger',
      description: 'Pause video playback',
    },
    'playback:toggle': {
      type: 'trigger',
      description: 'Toggle play/pause state',
    },
    'playback:next': {
      type: 'trigger',
      description: 'Skip to next video in playlist',
    },
    'playback:prev': {
      type: 'trigger',
      description: 'Go to previous video in playlist',
    },
    'playback:seek': {
      type: 'number',
      description: 'Seek to specific time in seconds',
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
    'playlist:add': {
      type: 'string',
      description: 'Add a video URL to the playlist',
    },
    'playlist:clear': {
      type: 'trigger',
      description: 'Clear the current playlist',
    },
    'playlist:load': {
      type: 'object',
      description: 'Load a saved playlist { name, items }',
    },
    'controller:show': {
      type: 'trigger',
      description: 'Show the controller widget',
    },
    'controller:hide': {
      type: 'trigger',
      description: 'Hide the controller widget (playback continues)',
    },
    'controller:toggle': {
      type: 'trigger',
      description: 'Toggle controller visibility',
    },
  },
  outputs: {
    'power:changed': {
      type: 'boolean',
      description: 'Emitted when screen power state changes',
    },
    'video:changed': {
      type: 'object',
      description: 'Emitted when video changes { video, index, playlistLength }',
    },
    'playback:state': {
      type: 'object',
      description: 'Emitted on playback state change { playing, currentTime, duration, volume }',
    },
    'playlist:updated': {
      type: 'object',
      description: 'Emitted when playlist is modified { count, items }',
    },
    'controller:visibility': {
      type: 'boolean',
      description: 'Emitted when controller visibility changes',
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
      'video:youtube',
      'power:toggle',
      'power:set',
      'playback:play',
      'playback:pause',
      'playback:toggle',
      'playback:next',
      'playback:prev',
      'playback:seek',
      'volume:set',
      'volume:up',
      'volume:down',
      'playlist:add',
      'playlist:clear',
      'playlist:load',
      'controller:show',
      'controller:hide',
      'controller:toggle',
    ],
    outputs: [
      'power:changed',
      'video:changed',
      'playback:state',
      'playlist:updated',
      'controller:visibility',
    ],
  },
  events: {
    emits: [
      'mediascreen:power-changed',
      'mediascreen:video-changed',
      'mediascreen:playback-state',
      'mediascreen:playlist-updated',
      'mediascreen:controller-toggled',
    ],
    listens: [
      'mediacontroller:video-changed',
      'mediacontroller:playback-command',
      'mediacontroller:playlist-action',
      'mediacontroller:visibility',
    ],
  },
  size: {
    width: 600,
    height: 400,
    minWidth: 400,
    minHeight: 300,
  },
};

export const MediaControllerManifest: WidgetManifest = {
  id: 'stickernest.media-controller',
  name: 'Media Controller',
  version: '1.0.0',
  kind: 'hybrid',
  entry: 'index.html',
  description:
    'Companion controller widget for Media Screen 3D. ' +
    'Manage playlists, add videos, control playback. ' +
    'Can be hidden while playback continues on the main screen. ' +
    'Supports YouTube URLs and direct video links.',
  author: 'StickerNest',
  tags: [
    'spatial',
    'vr',
    'ar',
    'media',
    'controller',
    'playlist',
    'youtube',
    'video',
    'companion',
  ],
  inputs: {
    'playlist:add': {
      type: 'string',
      description: 'Add a video URL to the playlist',
    },
    'playlist:clear': {
      type: 'trigger',
      description: 'Clear the playlist',
    },
    'playlist:load': {
      type: 'object',
      description: 'Load a saved playlist',
    },
    'playback:play': {
      type: 'trigger',
      description: 'Start playback',
    },
    'playback:pause': {
      type: 'trigger',
      description: 'Pause playback',
    },
    'playback:toggle': {
      type: 'trigger',
      description: 'Toggle play/pause',
    },
    'playback:next': {
      type: 'trigger',
      description: 'Next video',
    },
    'playback:prev': {
      type: 'trigger',
      description: 'Previous video',
    },
    'volume:set': {
      type: 'number',
      description: 'Set volume (0-100)',
    },
    'ui:show': {
      type: 'trigger',
      description: 'Show the controller',
    },
    'ui:hide': {
      type: 'trigger',
      description: 'Hide the controller',
    },
    'ui:toggle': {
      type: 'trigger',
      description: 'Toggle visibility',
    },
    'sync:state': {
      type: 'object',
      description: 'Sync playback state from MediaScreen3D',
    },
  },
  outputs: {
    'video:changed': {
      type: 'object',
      description: 'Emitted when video selection changes',
    },
    'playback:command': {
      type: 'object',
      description: 'Emitted when playback command is issued',
    },
    'playlist:updated': {
      type: 'object',
      description: 'Emitted when playlist changes',
    },
    'visibility:changed': {
      type: 'boolean',
      description: 'Emitted when visibility changes',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  io: {
    inputs: [
      'playlist:add',
      'playlist:clear',
      'playlist:load',
      'playback:play',
      'playback:pause',
      'playback:toggle',
      'playback:next',
      'playback:prev',
      'volume:set',
      'ui:show',
      'ui:hide',
      'ui:toggle',
      'sync:state',
    ],
    outputs: [
      'video:changed',
      'playback:command',
      'playlist:updated',
      'visibility:changed',
    ],
  },
  events: {
    emits: [
      'mediacontroller:video-changed',
      'mediacontroller:playback-command',
      'mediacontroller:playlist-action',
      'mediacontroller:visibility',
    ],
    listens: [
      'mediascreen:power-changed',
      'mediascreen:video-changed',
      'mediascreen:playback-state',
      'mediascreen:playlist-updated',
    ],
  },
  size: {
    width: 400,
    height: 550,
    minWidth: 320,
    minHeight: 450,
  },
};

export default MediaScreen3DManifest;

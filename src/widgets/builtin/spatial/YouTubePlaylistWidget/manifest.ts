/**
 * YouTubePlaylistWidget - Manifest
 *
 * Widget metadata for the StickerNest registry.
 * A floating 2D panel for YouTube playlist management that
 * communicates with RetroTV3D via EventBus.
 */

import type { WidgetManifest } from '../../../../types/manifest';

export const YouTubePlaylistWidgetManifest: WidgetManifest = {
  id: 'stickernest.youtube-playlist-spatial',
  name: 'YouTube Playlist Controller',
  version: '1.0.0',
  kind: 'hybrid',
  entry: 'index.html',
  description:
    'Floating control panel for YouTube playlist management. ' +
    'Add videos by URL, create and manage playlists, control playback. ' +
    'Broadcasts current video to connected RetroTV3D widgets via EventBus. ' +
    'Can be shown or hidden while maintaining playback state.',
  author: 'StickerNest',
  tags: [
    'spatial',
    'vr',
    'ar',
    'youtube',
    'playlist',
    'video',
    'media',
    'controller',
    'streaming',
    'music',
    'entertainment',
  ],
  inputs: {
    'playlist:add': {
      type: 'string',
      description: 'Add a YouTube video URL to the playlist',
    },
    'playlist:addMultiple': {
      type: 'array',
      description: 'Add multiple video URLs at once',
    },
    'playlist:clear': {
      type: 'trigger',
      description: 'Clear the entire playlist',
    },
    'playlist:load': {
      type: 'object',
      description: 'Load a saved playlist { name, videos }',
    },
    'playback:play': {
      type: 'trigger',
      description: 'Start or resume playback',
    },
    'playback:pause': {
      type: 'trigger',
      description: 'Pause playback',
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
    'playback:index': {
      type: 'number',
      description: 'Jump to specific video index in playlist',
    },
    'volume:set': {
      type: 'number',
      description: 'Set volume (0-100)',
    },
    'ui:show': {
      type: 'trigger',
      description: 'Show the playlist panel',
    },
    'ui:hide': {
      type: 'trigger',
      description: 'Hide the playlist panel',
    },
    'ui:toggle': {
      type: 'trigger',
      description: 'Toggle panel visibility',
    },
    'ui:minimize': {
      type: 'trigger',
      description: 'Minimize to compact mode',
    },
  },
  outputs: {
    'video:changed': {
      type: 'object',
      description: 'Emitted when current video changes { videoId, title, url, thumbnail, index }',
    },
    'playback:state': {
      type: 'object',
      description: 'Emitted on playback state change { playing, currentTime, duration, volume }',
    },
    'playlist:updated': {
      type: 'object',
      description: 'Emitted when playlist is modified { count, videos }',
    },
    'playlist:exported': {
      type: 'object',
      description: 'Emitted when playlist is exported { name, videos }',
    },
    'error:occurred': {
      type: 'string',
      description: 'Emitted when an error occurs (invalid URL, API error, etc.)',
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
      'playlist:addMultiple',
      'playlist:clear',
      'playlist:load',
      'playback:play',
      'playback:pause',
      'playback:toggle',
      'playback:next',
      'playback:prev',
      'playback:seek',
      'playback:index',
      'volume:set',
      'ui:show',
      'ui:hide',
      'ui:toggle',
      'ui:minimize',
    ],
    outputs: [
      'video:changed',
      'playback:state',
      'playlist:updated',
      'playlist:exported',
      'error:occurred',
    ],
  },
  events: {
    emits: [
      'youtube:video-changed',
      'youtube:playback-state',
    ],
    listens: [
      'retrotv:request-video',
      'retrotv:channel-changed',
    ],
  },
  size: {
    width: 380,
    height: 520,
    minWidth: 320,
    minHeight: 400,
  },
};

export default YouTubePlaylistWidgetManifest;

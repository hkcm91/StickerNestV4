/**
 * MediaScreen3D Widget - Exports
 *
 * A modern 3D media screen display for StickerNest's spatial environment.
 * Supports YouTube videos, direct video URLs, and streaming content.
 * Includes a companion MediaController widget for playlist management
 * that can be hidden while media continues to play.
 */

import type { BuiltinWidget } from '../../types';
import { MediaScreen3D } from './MediaScreen3D';
import { MediaScreen3DManifest, MediaControllerManifest } from './manifest';
import { MediaControllerWidget, MediaControllerWidgetHTML } from './MediaControllerWidget';

// Main widget exports
export { MediaScreen3D } from './MediaScreen3D';
export { MediaScreen3DManifest, MediaControllerManifest } from './manifest';
export { MediaControllerWidget, MediaControllerWidgetHTML } from './MediaControllerWidget';

// Types
export type {
  MediaScreen3DProps,
  MediaScreenState,
  PlaylistItem,
  Playlist,
  MediaVideoChangedPayload,
  MediaPlaybackStatePayload,
  MediaRequestPayload,
  MediaPlaylistPayload,
  ScreenFrameModelProps,
  ScreenDisplayModelProps,
  ScreenControlsModelProps,
  UseMediaTextureResult,
  UsePlaylistResult,
  AspectRatio,
  MediaSourceInfo,
} from './types';

// Constants
export {
  SCREEN_DIMENSIONS,
  SCREEN_STAND,
  SCREEN_COLORS,
  DEFAULT_MEDIA_STATE,
  SCREEN_HAPTIC_PATTERNS,
  MEDIA_EVENT_TYPES,
  YOUTUBE_URL_PATTERNS,
} from './types';

// Utility functions
export {
  extractYouTubeVideoId,
  getYouTubeThumbnail,
  parseMediaSource,
  generateId,
  formatDuration,
} from './types';

// Components
export { ScreenFrameModel } from './components/ScreenFrameModel';
export { ScreenDisplayModel } from './components/ScreenDisplayModel';
export { ScreenControlsModel } from './components/ScreenControlsModel';

// Hooks
export { useMediaTexture } from './hooks/useMediaTexture';
export { usePlaylist } from './hooks/usePlaylist';

// BuiltinWidget exports for registry
export const MediaScreen3DWidget: BuiltinWidget = {
  manifest: MediaScreen3DManifest,
  component: MediaScreen3D,
};

export default MediaScreen3DWidget;

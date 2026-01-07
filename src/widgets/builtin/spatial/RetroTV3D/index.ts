/**
 * RetroTV3D Widget - Exports
 *
 * A nostalgic 90s CRT television for StickerNest's 3D environment.
 * Displays video with authentic CRT effects and communicates with
 * YouTubePlaylistWidget via EventBus.
 */

import type { BuiltinWidget } from '../../../../types/manifest';
import { RetroTV3D } from './RetroTV3D';
import { RetroTV3DManifest } from './manifest';

// Main widget export
export { RetroTV3D } from './RetroTV3D';
export { RetroTV3DManifest } from './manifest';

// Types
export type {
  RetroTV3DProps,
  TVState,
  CRTEffects,
  YouTubeVideoChangedPayload,
  YouTubePlaybackStatePayload,
  RetroTVRequestPayload,
  RetroTVPowerChangedPayload,
  RetroTVChannelChangedPayload,
  TVBodyModelProps,
  TVScreenModelProps,
  TVControlsModelProps,
  UseVideoTextureResult,
} from './types';

// Constants
export {
  TV_DIMENSIONS,
  TV_COLORS,
  DEFAULT_TV_STATE,
  CRT_EFFECT_DEFAULTS,
  TV_HAPTIC_PATTERNS,
  TV_EVENT_TYPES,
  CRT_SHADER_DEFAULTS,
} from './types';

// Components
export { TVBodyModel, TVScreenModel, TVControlsModel } from './components';

// Hooks
export { useVideoTexture, useYouTubeTexture } from './hooks/useVideoTexture';

// BuiltinWidget export for registry
export const RetroTV3DWidget: BuiltinWidget = {
  manifest: RetroTV3DManifest,
  component: RetroTV3D,
};

export default RetroTV3DWidget;

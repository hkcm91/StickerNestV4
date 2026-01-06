/**
 * SnareDrum Widget - Exports
 *
 * VR Snare Drum with realistic physics, audio, and haptics.
 */

import type { BuiltinWidget } from '../../../../types/manifest';
import { SnareDrum3D } from './SnareDrumWidget';
import { SnareDrumManifest } from './manifest';

// Main widget export
export { SnareDrum3D } from './SnareDrumWidget';
export { SnareDrumManifest } from './manifest';

// Types
export type {
  SnareDrumProps,
  DrumHit,
  DrumHitZone,
  DrumArticulation,
  StickHand,
  DrumstickState,
  DrumPhysicsConfig,
  DrumAudioConfig,
} from './types';

// Constants
export {
  DRUM_DIMENSIONS,
  DRUMSTICK_DIMENSIONS,
  HIT_ZONE_THRESHOLDS,
  DRUM_HAPTIC_PATTERNS,
  DRUM_FREQUENCIES,
  DRUM_DECAY_TIMES,
  DEFAULT_PHYSICS_CONFIG,
  DEFAULT_AUDIO_CONFIG,
} from './types';

// Audio system
export { DrumSounds } from './audio';

// Hooks
export { useDrumstickGrab } from './hooks/useDrumstickGrab';

// Components
export { DrumModel, DrumstickModel, HitZoneVisualizer } from './components';

// BuiltinWidget export for registry
export const SnareDrumWidget: BuiltinWidget = {
  manifest: SnareDrumManifest,
  component: SnareDrum3D,
};

export default SnareDrumWidget;

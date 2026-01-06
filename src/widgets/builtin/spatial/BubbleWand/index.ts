/**
 * BubbleWand Widget - Main Exports
 *
 * A spatial VR/AR widget for creating beautiful soap bubbles!
 *
 * Features:
 * - True XR grip-to-grab interaction with haptic feedback
 * - Realistic bubble physics (floating, wobble, collisions)
 * - Iridescent soap bubble materials
 * - Procedural audio (pop, spawn, grab sounds)
 * - Pop particles and visual effects
 * - Spawns directly in front of user for easy access
 */

// Main widget component
export { BubbleWand3D, default } from './BubbleWandWidget';

// Manifest
export { BubbleWandManifest } from './manifest';

// Types
export type {
  Bubble,
  PopParticle,
  WandState,
  BubblePhysicsConfig,
  BubbleWandProps,
  HapticPatternName,
  HapticStep,
  HapticSequence,
} from './types';

// Constants
export {
  MIN_BUBBLE_RADIUS,
  MAX_BUBBLE_RADIUS,
  MIN_SPAWN_VELOCITY,
  MAX_SPAWN_VELOCITY,
  SPAWN_COOLDOWN,
  POP_PARTICLE_COUNT,
  DEFAULT_PHYSICS_CONFIG,
  WAND_DIMENSIONS,
  BUBBLE_HAPTIC_PATTERNS,
  DEFAULT_MAX_BUBBLES,
  DEFAULT_BUBBLE_LIFETIME,
} from './types';

// Components (for external use/customization)
export { Bubble3D, BubbleBatch } from './components/Bubble3D';
export { BubbleWandModel } from './components/BubbleWandModel';
export { PopParticles } from './components/PopParticles';

// Hooks
export { useXRGrab } from './hooks/useXRGrab';

// Physics utilities
export {
  createBubble,
  updateBubble,
  processBubbleCollisions,
  createPopParticles,
  updatePopParticle,
  calculateSpawnCount,
  mergePhysicsConfig,
} from './physics';

// Audio
export { BubbleSounds } from './audio';

// Re-export as BuiltinWidget for registry compatibility
import { BubbleWand3D } from './BubbleWandWidget';
import { BubbleWandManifest } from './manifest';
import type { BuiltinWidget } from '../../types';

export const BubbleWandWidget: BuiltinWidget = {
  manifest: BubbleWandManifest,
  component: BubbleWand3D,
};

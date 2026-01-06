/**
 * BubbleWand Widget - Types & Constants
 *
 * Core type definitions for the bubble wand system including
 * bubbles, particles, physics constants, and configuration.
 */

import * as THREE from 'three';

// ============================================================================
// Core Types
// ============================================================================

export interface Bubble {
  id: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  radius: number;
  age: number;
  maxAge: number;
  wobbleOffset: number;
  wobbleSpeed: number;
  hue: number;
  popped: boolean;
  popTime: number;
  /** Rotation for visual wobble */
  rotation: THREE.Euler;
  /** Surface distortion factor */
  distortion: number;
}

export interface PopParticle {
  id: string;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  maxAge: number;
  size: number;
  hue: number;
}

export interface WandState {
  isGrabbed: boolean;
  grabbedHand: 'left' | 'right' | null;
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  velocity: number;
  isBlowing: boolean;
}

export interface BubblePhysicsConfig {
  /** Base upward float speed */
  floatSpeed: number;
  /** How much bubbles drift sideways */
  driftStrength: number;
  /** Air resistance (0-1, higher = more drag) */
  dragCoefficient: number;
  /** Wobble amplitude in meters */
  wobbleAmplitude: number;
  /** Maximum wobble frequency */
  wobbleFrequency: number;
  /** Bubble-to-bubble collision enabled */
  enableCollisions: boolean;
  /** Boundary radius (bubbles pop beyond this) */
  boundaryRadius: number;
  /** Random pop chance per second (0-1) */
  randomPopChance: number;
}

// ============================================================================
// Props
// ============================================================================

export interface BubbleWandProps {
  /** Which hand prefers the wand (can be grabbed by either) */
  preferredHand?: 'left' | 'right';
  /** Maximum number of bubbles */
  maxBubbles?: number;
  /** Bubble spawn rate multiplier (1 = normal) */
  spawnRateMultiplier?: number;
  /** Bubble size multiplier */
  sizeMultiplier?: number;
  /** Enable pop particles */
  enableParticles?: boolean;
  /** Bubble lifetime in seconds */
  bubbleLifetime?: number;
  /** Wand color (handle and ring) */
  wandColor?: string;
  /** Enable haptic feedback */
  enableHaptics?: boolean;
  /** Enable sound effects */
  enableSounds?: boolean;
  /** Master volume (0-1) */
  volume?: number;
  /** Physics configuration overrides */
  physicsConfig?: Partial<BubblePhysicsConfig>;
  /** Called when bubble pops */
  onBubblePop?: (bubble: Bubble) => void;
  /** Called when bubble spawns */
  onBubbleSpawn?: (bubble: Bubble) => void;
  /** Called when wand is grabbed/released */
  onGrabChange?: (isGrabbed: boolean, hand: 'left' | 'right' | null) => void;
}

// ============================================================================
// Constants
// ============================================================================

/** Minimum bubble radius in meters */
export const MIN_BUBBLE_RADIUS = 0.015;

/** Maximum bubble radius in meters */
export const MAX_BUBBLE_RADIUS = 0.15;

/** Minimum wand movement speed to spawn bubbles (m/s) */
export const MIN_SPAWN_VELOCITY = 0.05;

/** Maximum velocity for spawn rate calculation (m/s) */
export const MAX_SPAWN_VELOCITY = 2.5;

/** Minimum time between bubble spawns (seconds) */
export const SPAWN_COOLDOWN = 0.02;

/** Number of particles when bubble pops */
export const POP_PARTICLE_COUNT = 12;

/** Default physics configuration */
export const DEFAULT_PHYSICS_CONFIG: BubblePhysicsConfig = {
  floatSpeed: 0.15,
  driftStrength: 0.08,
  dragCoefficient: 0.02,
  wobbleAmplitude: 0.015,
  wobbleFrequency: 3.0,
  enableCollisions: true,
  boundaryRadius: 10.0,
  randomPopChance: 0.02,
};

/** Wand dimensions */
export const WAND_DIMENSIONS = {
  handleLength: 0.22,
  handleRadiusTop: 0.008,
  handleRadiusBottom: 0.012,
  ringRadius: 0.045,
  ringTube: 0.004,
  filmRadius: 0.042,
} as const;

/** Haptic patterns for bubble wand */
export const BUBBLE_HAPTIC_PATTERNS = {
  grab: [
    { intensity: 0.4, duration: 15 },
    { intensity: 0.7, duration: 40 },
    { intensity: 0.3, duration: 15 },
  ],
  release: [
    { intensity: 0.5, duration: 25 },
    { intensity: 0.2, duration: 20 },
  ],
  spawn: [
    { intensity: 0.15, duration: 8 },
  ],
  pop: [
    { intensity: 0.3, duration: 12 },
    { intensity: 0.1, duration: 8 },
  ],
  blow: [
    { intensity: 0.1, duration: 5 },
  ],
} as const;

/** Default maximum bubbles in scene */
export const DEFAULT_MAX_BUBBLES = 150;

/** Default bubble lifetime in seconds */
export const DEFAULT_BUBBLE_LIFETIME = 12;

// ============================================================================
// Utility Types
// ============================================================================

export type HapticPatternName = keyof typeof BUBBLE_HAPTIC_PATTERNS;

export interface HapticStep {
  intensity: number;
  duration: number;
}

export type HapticSequence = readonly HapticStep[];

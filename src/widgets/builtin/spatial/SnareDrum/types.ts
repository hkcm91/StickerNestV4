/**
 * SnareDrum Widget - Types & Constants
 *
 * Core type definitions for the VR snare drum system including
 * hit zones, physics, haptics, and audio configuration.
 */

import * as THREE from 'three';

// ============================================================================
// Core Types
// ============================================================================

/** Zones on the drum head where hits are detected */
export type DrumHitZone = 'center' | 'mid' | 'edge' | 'rim' | 'shell';

/** Types of drum articulations */
export type DrumArticulation =
  | 'hit'       // Standard stick hit
  | 'rimshot'   // Stick hitting rim and head simultaneously
  | 'rimclick'  // Stick on rim only (cross-stick)
  | 'buzz'      // Buzz roll / press roll
  | 'ghost';    // Very soft ghost note

/** Which drumstick */
export type StickHand = 'left' | 'right';

/** Hit information passed to audio/haptics */
export interface DrumHit {
  id: string;
  zone: DrumHitZone;
  articulation: DrumArticulation;
  velocity: number;           // 0-1 normalized velocity
  position: THREE.Vector3;    // World position of hit
  localPosition: THREE.Vector2; // Position on drum head (normalized -1 to 1)
  stickHand: StickHand;
  timestamp: number;
  /** Distance from center (0 = center, 1 = edge) */
  radialPosition: number;
}

/** Drumstick state */
export interface DrumstickState {
  hand: StickHand;
  isGrabbed: boolean;
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  tipPosition: THREE.Vector3;
  velocity: number;           // Current velocity in m/s
  angularVelocity: number;    // Rotation speed
  isInContactWithDrum: boolean;
  lastHitTime: number;
}

/** Snare drum physics configuration */
export interface DrumPhysicsConfig {
  /** Head tension affects pitch (0-1, higher = tighter) */
  headTension: number;
  /** Snare wire tension (0-1, affects snare buzz) */
  snareTension: number;
  /** Whether snare wires are engaged */
  snareOn: boolean;
  /** Damping amount (0-1, affects sustain) */
  damping: number;
}

/** Audio configuration */
export interface DrumAudioConfig {
  /** Master volume (0-1) */
  volume: number;
  /** Pitch adjustment in cents (-100 to 100) */
  pitchCents: number;
  /** Snare buzz amount (0-1) */
  snareAmount: number;
  /** Room reverb amount (0-1) */
  reverbAmount: number;
  /** Attack sharpness (0-1, higher = more attack) */
  attackSharpness: number;
}

// ============================================================================
// Props
// ============================================================================

export interface SnareDrumProps {
  /** Initial drum position in world space */
  position?: [number, number, number];
  /** Initial drum rotation (euler angles in radians) */
  rotation?: [number, number, number];
  /** Drum scale multiplier */
  scale?: number;
  /** Enable haptic feedback */
  enableHaptics?: boolean;
  /** Enable sound effects */
  enableSounds?: boolean;
  /** Master volume (0-1) */
  volume?: number;
  /** Physics configuration */
  physicsConfig?: Partial<DrumPhysicsConfig>;
  /** Audio configuration */
  audioConfig?: Partial<DrumAudioConfig>;
  /** Show hit zone visualization (debug) */
  showHitZones?: boolean;
  /** Called when drum is hit */
  onHit?: (hit: DrumHit) => void;
  /** Called when stick is grabbed/released */
  onStickGrab?: (hand: StickHand, isGrabbed: boolean) => void;
}

// ============================================================================
// Drum Dimensions (in meters, based on standard 14"x5.5" snare)
// ============================================================================

export const DRUM_DIMENSIONS = {
  /** Diameter of drum shell (14 inches = 0.3556m) */
  diameter: 0.36,
  /** Radius of drum shell */
  radius: 0.18,
  /** Depth of drum shell (5.5 inches = 0.1397m) */
  depth: 0.14,
  /** Thickness of shell wall */
  shellThickness: 0.003,
  /** Thickness of drum head */
  headThickness: 0.0003,
  /** Height of hoop/rim */
  hoopHeight: 0.015,
  /** Width of hoop/rim */
  hoopWidth: 0.02,
  /** Number of lugs */
  lugCount: 10,
  /** Lug width */
  lugWidth: 0.025,
  /** Lug height */
  lugHeight: 0.04,
  /** Lug depth (protrusion from shell) */
  lugDepth: 0.02,
} as const;

export const DRUMSTICK_DIMENSIONS = {
  /** Total length of stick (standard 5A = 0.406m) */
  length: 0.41,
  /** Diameter at shoulder */
  shoulderDiameter: 0.0143,
  /** Diameter at tip */
  tipDiameter: 0.008,
  /** Length of tip section */
  tipLength: 0.02,
  /** Length of taper section */
  taperLength: 0.12,
  /** Grip offset from back (how far from end user grips) */
  gripOffset: 0.08,
} as const;

// ============================================================================
// Hit Detection Constants
// ============================================================================

/** Radial positions for hit zones (0 = center, 1 = edge) */
export const HIT_ZONE_THRESHOLDS = {
  /** Center zone: 0 to 0.3 of radius */
  center: 0.3,
  /** Mid zone: 0.3 to 0.65 of radius */
  mid: 0.65,
  /** Edge zone: 0.65 to 0.92 of radius */
  edge: 0.92,
  /** Rim zone: 0.92 to 1.0+ of radius */
  rim: 1.0,
} as const;

/** Minimum velocity to register a hit (m/s) - increased to prevent jitter hits */
export const MIN_HIT_VELOCITY = 0.15;

/** Maximum velocity for full dynamics (m/s) */
export const MAX_HIT_VELOCITY = 6.0;

/** Minimum time between hits from same stick (seconds) - increased for reliability */
export const HIT_COOLDOWN = 0.06; // 60ms

/** Height threshold for rim detection (how far above head) */
export const RIM_HEIGHT_THRESHOLD = 0.015;

/** Direction threshold for hit detection (dot product) - increased so only deliberate downward hits register */
export const HIT_DIRECTION_THRESHOLD = 0.15;

/** Distance stick must travel upwards/away to re-arm for next hit (meters) */
export const HIT_RESET_DISTANCE = 0.04;

// ============================================================================
// Haptic Patterns
// ============================================================================

export interface HapticStep {
  intensity: number;  // 0-1
  duration: number;   // milliseconds
}

export type HapticSequence = readonly HapticStep[];

/** Haptic patterns for drum interactions */
export const DRUM_HAPTIC_PATTERNS = {
  /** Grabbing a drumstick */
  grab: [
    { intensity: 0.5, duration: 15 },
    { intensity: 0.8, duration: 35 },
    { intensity: 0.3, duration: 15 },
  ] as const,
  /** Releasing a drumstick */
  release: [
    { intensity: 0.5, duration: 20 },
    { intensity: 0.2, duration: 15 },
  ] as const,
  /** Light/ghost hit */
  hitLight: [
    { intensity: 0.3, duration: 15 },
    { intensity: 0.15, duration: 10 },
  ] as const,
  /** Medium hit */
  hitMedium: [
    { intensity: 0.7, duration: 25 },
    { intensity: 0.4, duration: 15 },
    { intensity: 0.2, duration: 10 },
  ] as const,
  /** Hard/accent hit */
  hitHard: [
    { intensity: 1.0, duration: 40 },
    { intensity: 0.8, duration: 25 },
    { intensity: 0.4, duration: 15 },
  ] as const,
  /** Rimshot - sharp attack */
  rimshot: [
    { intensity: 1.0, duration: 30 },
    { intensity: 0.7, duration: 20 },
    { intensity: 0.3, duration: 15 },
  ] as const,
  /** Rimclick - light tap */
  rimclick: [
    { intensity: 0.4, duration: 20 },
    { intensity: 0.1, duration: 10 },
  ] as const,
  /** Shell hit */
  shellHit: [
    { intensity: 0.3, duration: 25 },
    { intensity: 0.15, duration: 15 },
  ] as const,
} as const;

export type DrumHapticPatternName = keyof typeof DRUM_HAPTIC_PATTERNS;

// ============================================================================
// Audio Constants
// ============================================================================

/** Base frequencies for drum synthesis (Hz) */
export const DRUM_FREQUENCIES = {
  /** Fundamental frequency of drum head */
  fundamental: 180,
  /** First overtone */
  overtone1: 280,
  /** Second overtone */
  overtone2: 390,
  /** Third overtone */
  overtone3: 520,
  /** Snare buzz center frequency */
  snareBuzz: 4000,
  /** Shell resonance frequency */
  shellResonance: 800,
} as const;

/** Decay times in seconds */
export const DRUM_DECAY_TIMES = {
  /** Head fundamental decay */
  fundamental: 0.4,
  /** Overtone decay */
  overtones: 0.25,
  /** Snare wire decay */
  snare: 0.35,
  /** Attack transient */
  attack: 0.003,
} as const;

// ============================================================================
// Default Configurations
// ============================================================================

export const DEFAULT_PHYSICS_CONFIG: DrumPhysicsConfig = {
  headTension: 0.5,
  snareTension: 0.5,
  snareOn: true,
  damping: 0.3,
};

export const DEFAULT_AUDIO_CONFIG: DrumAudioConfig = {
  volume: 0.85,
  pitchCents: 0,
  snareAmount: 0.6,
  reverbAmount: 0.2,
  attackSharpness: 0.7,
};

// ============================================================================
// Utility Types
// ============================================================================

/** Color palette for drum materials */
export const DRUM_COLORS = {
  shell: '#1a1a2e',      // Dark blue-black metal
  shellAccent: '#2d3a4a', // Slightly lighter accent
  hoop: '#c0c0c0',       // Chrome/silver
  hoopHighlight: '#e0e0e0',
  lug: '#c0c0c0',        // Chrome
  head: '#f5f5dc',       // Off-white (coated head)
  headTransparent: '#e8e4d4',
  snareWires: '#d4af37', // Brass/bronze
  tensionRod: '#808080', // Gunmetal
  stick: '#d4a574',      // Wood color
  stickTip: '#c4956a',   // Slightly darker tip
} as const;

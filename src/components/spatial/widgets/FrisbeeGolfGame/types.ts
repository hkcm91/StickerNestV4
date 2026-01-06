/**
 * FrisbeeGolfGame - Types & Constants
 *
 * Comprehensive type definitions for disc golf simulation including:
 * - Disc flight characteristics (Speed, Glide, Turn, Fade)
 * - Physics configuration for realistic flight
 * - Game state management
 * - Course/hole definitions
 *
 * Flight physics based on research from:
 * - Innova Flight Ratings System
 * - UC Davis Biosport frisbee flight simulation
 * - Computational fluid dynamics disc studies
 */

import * as THREE from 'three';

// ============================================================================
// Disc Flight Ratings (Industry Standard)
// ============================================================================

/**
 * Standard disc golf flight ratings
 * Based on Innova's Flight Ratings System
 */
export interface DiscFlightRatings {
  /** Speed (1-14): How fast disc needs to be thrown for intended flight */
  speed: number;
  /** Glide (1-7): Disc's ability to maintain loft during flight */
  glide: number;
  /** Turn (-5 to +1): High-speed turn tendency (negative = more turn right for RHBH) */
  turn: number;
  /** Fade (0-5): Low-speed fade tendency (higher = harder hook left for RHBH) */
  fade: number;
}

export type DiscType = 'putter' | 'midrange' | 'fairway' | 'distance';

export interface DiscConfig {
  id: string;
  name: string;
  type: DiscType;
  ratings: DiscFlightRatings;
  /** Disc color for rendering */
  color: string;
  /** Accent/stamp color */
  accentColor: string;
  /** Mass in kg (typically 0.175 for max weight) */
  mass: number;
  /** Disc radius in meters (standard ~0.1065m / 21.1cm diameter) */
  radius: number;
}

// Pre-configured disc selection
export const DISC_CONFIGS: Record<string, DiscConfig> = {
  putter: {
    id: 'putter',
    name: 'Putter',
    type: 'putter',
    ratings: { speed: 2, glide: 3, turn: 0, fade: 1 },
    color: '#22c55e',
    accentColor: '#86efac',
    mass: 0.175,
    radius: 0.1065,
  },
  midrange: {
    id: 'midrange',
    name: 'Midrange',
    type: 'midrange',
    ratings: { speed: 5, glide: 5, turn: -1, fade: 1 },
    color: '#3b82f6',
    accentColor: '#93c5fd',
    mass: 0.175,
    radius: 0.1065,
  },
  fairway: {
    id: 'fairway',
    name: 'Fairway Driver',
    type: 'fairway',
    ratings: { speed: 7, glide: 5, turn: -1, fade: 2 },
    color: '#f59e0b',
    accentColor: '#fcd34d',
    mass: 0.175,
    radius: 0.1065,
  },
  distance: {
    id: 'distance',
    name: 'Distance Driver',
    type: 'distance',
    ratings: { speed: 12, glide: 5, turn: -2, fade: 3 },
    color: '#ef4444',
    accentColor: '#fca5a5',
    mass: 0.175,
    radius: 0.1065,
  },
};

// ============================================================================
// Physics Configuration
// ============================================================================

export interface DiscPhysicsConfig {
  /** Gravitational acceleration (m/s^2) */
  gravity: number;
  /** Air density (kg/m^3) at sea level */
  airDensity: number;
  /** Base lift coefficient */
  liftCoefficient: number;
  /** Base drag coefficient */
  dragCoefficient: number;
  /** How much spin affects stability (higher = more stable) */
  spinStabilityFactor: number;
  /** Spin decay rate per second */
  spinDecayRate: number;
  /** Minimum spin before disc becomes unstable */
  minStableSpin: number;
  /** Ground friction coefficient */
  groundFriction: number;
  /** Bounce dampening (0-1, lower = less bounce) */
  bounceDampening: number;
}

export const DEFAULT_PHYSICS_CONFIG: DiscPhysicsConfig = {
  gravity: 9.81,
  airDensity: 1.225,
  liftCoefficient: 0.15,
  dragCoefficient: 0.08,
  spinStabilityFactor: 0.02,
  spinDecayRate: 0.15,
  minStableSpin: 5,
  groundFriction: 0.4,
  bounceDampening: 0.3,
};

// ============================================================================
// Disc State (Runtime)
// ============================================================================

export type DiscState = 'idle' | 'held' | 'flying' | 'landing' | 'stopped';

export interface DiscFlightState {
  /** Current 3D position */
  position: THREE.Vector3;
  /** Current velocity vector */
  velocity: THREE.Vector3;
  /** Current rotation (quaternion for stability) */
  rotation: THREE.Quaternion;
  /** Angular velocity (spin) in rad/s - positive = clockwise from above (RHBH) */
  angularVelocity: number;
  /** Angle of attack in radians */
  angleOfAttack: number;
  /** Current disc state */
  state: DiscState;
  /** Time in current state (seconds) */
  stateTime: number;
  /** Flight path history for trail rendering */
  flightPath: THREE.Vector3[];
}

export interface DiscData {
  id: string;
  config: DiscConfig;
  flight: DiscFlightState;
  /** Which throw this disc belongs to */
  throwIndex: number;
}

// ============================================================================
// Throw Detection
// ============================================================================

export type ThrowType = 'backhand' | 'forehand' | 'overhand';
export type ReleaseAngle = 'hyzer' | 'flat' | 'anhyzer';

export interface ThrowData {
  /** Throw type detected from motion */
  type: ThrowType;
  /** Release velocity vector */
  velocity: THREE.Vector3;
  /** Release position */
  position: THREE.Vector3;
  /** Release angle (hyzer/flat/anhyzer) */
  releaseAngle: ReleaseAngle;
  /** Spin rate imparted (rad/s) */
  spinRate: number;
  /** Angle of attack at release (radians) */
  angleOfAttack: number;
  /** Timestamp of release */
  timestamp: number;
}

export interface GrabState {
  /** Is disc currently grabbed */
  isGrabbed: boolean;
  /** Which hand is holding ('left' | 'right' | null) */
  hand: 'left' | 'right' | null;
  /** Grab start time */
  grabTime: number;
  /** Position history for velocity calculation */
  positionHistory: Array<{ position: THREE.Vector3; time: number }>;
  /** Rotation history for spin calculation */
  rotationHistory: Array<{ rotation: THREE.Quaternion; time: number }>;
}

// ============================================================================
// Basket/Target
// ============================================================================

export interface BasketConfig {
  /** Basket position in world space */
  position: THREE.Vector3;
  /** Basket height (pole + basket) in meters */
  height: number;
  /** Catching zone radius */
  catchRadius: number;
  /** Chain configuration */
  chainCount: number;
  chainLength: number;
  /** Visual colors */
  poleColor: string;
  basketColor: string;
  chainColor: string;
}

export const DEFAULT_BASKET_CONFIG: BasketConfig = {
  position: new THREE.Vector3(0, 0, -30),
  height: 0.85, // Standard basket height ~33.5 inches
  catchRadius: 0.33, // ~13 inch diameter catching zone
  chainCount: 18,
  chainLength: 0.4,
  poleColor: '#4b5563',
  basketColor: '#fbbf24',
  chainColor: '#9ca3af',
};

export type BasketHitType = 'chains' | 'basket' | 'pole' | 'miss';

export interface BasketCollision {
  hitType: BasketHitType;
  hitPoint: THREE.Vector3;
  /** Did disc come to rest in basket (successful putt) */
  caught: boolean;
}

// ============================================================================
// Course & Hole Definition
// ============================================================================

export type HoleDifficulty = 'easy' | 'medium' | 'hard';

export interface HoleConfig {
  /** Hole number */
  number: number;
  /** Par for the hole */
  par: number;
  /** Distance from tee to basket (meters) */
  distance: number;
  /** Hole difficulty */
  difficulty: HoleDifficulty;
  /** Tee pad position */
  teePosition: THREE.Vector3;
  /** Basket configuration */
  basket: BasketConfig;
  /** Optional obstacles */
  obstacles?: ObstacleConfig[];
  /** Description for UI */
  description?: string;
}

export type ObstacleType = 'tree' | 'bush' | 'rock' | 'water' | 'mando';

export interface ObstacleConfig {
  type: ObstacleType;
  position: THREE.Vector3;
  /** Collision radius */
  radius: number;
  /** Height for trees/tall obstacles */
  height?: number;
}

export interface CourseConfig {
  id: string;
  name: string;
  holes: HoleConfig[];
  /** Environment type for visuals */
  environment: 'park' | 'forest' | 'desert' | 'mountain';
}

// Default single-hole course for the game widget
export const DEFAULT_COURSE: CourseConfig = {
  id: 'practice',
  name: 'Practice Course',
  environment: 'park',
  holes: [
    {
      number: 1,
      par: 3,
      distance: 30,
      difficulty: 'easy',
      teePosition: new THREE.Vector3(0, 0, 0),
      basket: {
        ...DEFAULT_BASKET_CONFIG,
        position: new THREE.Vector3(0, 0, -30),
      },
      description: 'Straight shot, no obstacles',
    },
    {
      number: 2,
      par: 3,
      distance: 45,
      difficulty: 'medium',
      teePosition: new THREE.Vector3(0, 0, 0),
      basket: {
        ...DEFAULT_BASKET_CONFIG,
        position: new THREE.Vector3(10, 0, -43),
      },
      description: 'Slight dogleg right',
    },
    {
      number: 3,
      par: 4,
      distance: 60,
      difficulty: 'hard',
      teePosition: new THREE.Vector3(0, 0, 0),
      basket: {
        ...DEFAULT_BASKET_CONFIG,
        position: new THREE.Vector3(-5, 0, -58),
      },
      obstacles: [
        { type: 'tree', position: new THREE.Vector3(0, 0, -25), radius: 0.5, height: 8 },
        { type: 'tree', position: new THREE.Vector3(-8, 0, -40), radius: 0.4, height: 6 },
      ],
      description: 'Trees guard the fairway',
    },
  ],
};

// ============================================================================
// Game State
// ============================================================================

export type GamePhase = 'menu' | 'playing' | 'throwing' | 'flying' | 'scored' | 'complete';

export interface HoleScore {
  holeNumber: number;
  par: number;
  strokes: number;
  /** Score relative to par (-2 = eagle, -1 = birdie, 0 = par, etc.) */
  relativeToPar: number;
}

export interface GameState {
  /** Current game phase */
  phase: GamePhase;
  /** Current hole being played */
  currentHole: number;
  /** Total holes in course */
  totalHoles: number;
  /** Strokes taken on current hole */
  currentStrokes: number;
  /** Total strokes for round */
  totalStrokes: number;
  /** Score relative to par for round */
  totalRelativeToPar: number;
  /** Scores for each completed hole */
  holeScores: HoleScore[];
  /** Currently selected disc */
  selectedDisc: DiscConfig;
  /** Current disc in play (if any) */
  activeDisc: DiscData | null;
  /** Is game paused */
  isPaused: boolean;
  /** Best score for this course (localStorage) */
  bestScore?: number;
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createInitialGameState(course: CourseConfig): GameState {
  return {
    phase: 'menu',
    currentHole: 1,
    totalHoles: course.holes.length,
    currentStrokes: 0,
    totalStrokes: 0,
    totalRelativeToPar: 0,
    holeScores: [],
    selectedDisc: DISC_CONFIGS.midrange,
    activeDisc: null,
    isPaused: false,
  };
}

export function createDiscFlightState(position: THREE.Vector3): DiscFlightState {
  return {
    position: position.clone(),
    velocity: new THREE.Vector3(),
    rotation: new THREE.Quaternion(),
    angularVelocity: 0,
    angleOfAttack: 0,
    state: 'idle',
    stateTime: 0,
    flightPath: [],
  };
}

export function createDiscData(
  config: DiscConfig,
  position: THREE.Vector3,
  throwIndex: number
): DiscData {
  return {
    id: `disc-${throwIndex}-${Date.now()}`,
    config,
    flight: createDiscFlightState(position),
    throwIndex,
  };
}

export function createGrabState(): GrabState {
  return {
    isGrabbed: false,
    hand: null,
    grabTime: 0,
    positionHistory: [],
    rotationHistory: [],
  };
}

// ============================================================================
// Score Terminology
// ============================================================================

export function getScoreName(relativeToPar: number): string {
  switch (relativeToPar) {
    case -3: return 'Albatross';
    case -2: return 'Eagle';
    case -1: return 'Birdie';
    case 0: return 'Par';
    case 1: return 'Bogey';
    case 2: return 'Double Bogey';
    case 3: return 'Triple Bogey';
    default:
      if (relativeToPar < -3) return 'Condor';
      return `+${relativeToPar}`;
  }
}

export function getScoreColor(relativeToPar: number): string {
  if (relativeToPar <= -2) return '#fbbf24'; // Gold for eagle+
  if (relativeToPar === -1) return '#22c55e'; // Green for birdie
  if (relativeToPar === 0) return '#9ca3af'; // Gray for par
  if (relativeToPar === 1) return '#f59e0b'; // Orange for bogey
  return '#ef4444'; // Red for double bogey+
}

// ============================================================================
// Haptic Patterns for Disc Golf
// ============================================================================

export const DISC_HAPTIC_PATTERNS = {
  grab: { intensity: 0.4, duration: 30 },
  release: { intensity: 0.6, duration: 50 },
  chainHit: { intensity: 0.8, duration: 100 },
  basketCatch: { intensity: 1.0, duration: 150 },
  groundHit: { intensity: 0.3, duration: 40 },
  treeHit: { intensity: 0.5, duration: 60 },
  ace: [
    { intensity: 1.0, duration: 100 },
    { intensity: 0, duration: 50 },
    { intensity: 1.0, duration: 100 },
    { intensity: 0, duration: 50 },
    { intensity: 1.0, duration: 150 },
  ],
} as const;

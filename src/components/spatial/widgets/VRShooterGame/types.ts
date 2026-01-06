/**
 * VRShooterGame - Types & Constants
 *
 * Shared types and configuration for the VR shooting game.
 */

// ============================================================================
// Target Types
// ============================================================================

export type TargetType = 'standard' | 'fast' | 'tank' | 'moving' | 'bonus' | 'penalty' | 'balloon';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'progressive';
export type MovePattern = 'bob' | 'sway' | 'circle' | 'zigzag' | 'float' | 'none';

export interface TargetConfig {
  health: number;
  size: number;
  basePoints: number;
  speed: number;
  color: string;
  glowColor: string;
  spawnChance: number;
  movePattern: MovePattern;
  lifespan?: number;
  /** For balloons - how many pieces to spawn on pop */
  popFragments?: number;
}

export const TARGET_CONFIGS: Record<TargetType, TargetConfig> = {
  standard: {
    health: 3,
    size: 0.3,
    basePoints: 10,
    speed: 1,
    color: '#ef4444',
    glowColor: '#fca5a5',
    spawnChance: 0.35,
    movePattern: 'bob',
  },
  fast: {
    health: 1,
    size: 0.2,
    basePoints: 25,
    speed: 3,
    color: '#22d3ee',
    glowColor: '#67e8f9',
    spawnChance: 0.15,
    movePattern: 'zigzag',
  },
  tank: {
    health: 5,
    size: 0.45,
    basePoints: 50,
    speed: 0.5,
    color: '#a855f7',
    glowColor: '#c084fc',
    spawnChance: 0.12,
    movePattern: 'sway',
  },
  moving: {
    health: 2,
    size: 0.25,
    basePoints: 30,
    speed: 2,
    color: '#f59e0b',
    glowColor: '#fbbf24',
    spawnChance: 0.12,
    movePattern: 'circle',
  },
  bonus: {
    health: 1,
    size: 0.35,
    basePoints: 100,
    speed: 1.5,
    color: '#fbbf24',
    glowColor: '#fef08a',
    spawnChance: 0.06,
    movePattern: 'bob',
    lifespan: 3000,
  },
  penalty: {
    health: 1,
    size: 0.3,
    basePoints: -50,
    speed: 0.8,
    color: '#1f2937',
    glowColor: '#6b7280',
    spawnChance: 0.05,
    movePattern: 'sway',
  },
  balloon: {
    health: 1,
    size: 0.35,
    basePoints: 40,
    speed: 0.6,
    color: '#ec4899',
    glowColor: '#f472b6',
    spawnChance: 0.15,
    movePattern: 'float',
    popFragments: 5,
  },
};

// Balloon color variants for visual variety
export const BALLOON_COLORS = [
  { color: '#ec4899', glowColor: '#f472b6' }, // Pink
  { color: '#8b5cf6', glowColor: '#a78bfa' }, // Purple
  { color: '#3b82f6', glowColor: '#60a5fa' }, // Blue
  { color: '#22c55e', glowColor: '#4ade80' }, // Green
  { color: '#f59e0b', glowColor: '#fbbf24' }, // Orange
  { color: '#ef4444', glowColor: '#f87171' }, // Red
];

// ============================================================================
// Difficulty Settings
// ============================================================================

export interface DifficultySettings {
  targetCount: number;
  gameDuration: number;
  spawnRate: number;
  speedMultiplier: number;
  sizeMultiplier: number;
  bonusFrequency: number;
}

export const DIFFICULTY_SETTINGS: Record<Difficulty, DifficultySettings> = {
  easy: {
    targetCount: 4,
    gameDuration: 90,
    spawnRate: 1.5,
    speedMultiplier: 0.7,
    sizeMultiplier: 1.2,
    bonusFrequency: 1.5,
  },
  medium: {
    targetCount: 5,
    gameDuration: 60,
    spawnRate: 1,
    speedMultiplier: 1,
    sizeMultiplier: 1,
    bonusFrequency: 1,
  },
  hard: {
    targetCount: 7,
    gameDuration: 45,
    spawnRate: 0.7,
    speedMultiplier: 1.5,
    sizeMultiplier: 0.8,
    bonusFrequency: 0.7,
  },
  progressive: {
    targetCount: 4,
    gameDuration: 60,
    spawnRate: 1.2,
    speedMultiplier: 1,
    sizeMultiplier: 1,
    bonusFrequency: 1,
  },
};

// ============================================================================
// Game State
// ============================================================================

export interface GameState {
  score: number;
  hits: number;
  misses: number;
  targetsDestroyed: number;
  isPlaying: boolean;
  timeLeft: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  wave: number;
  difficulty: Difficulty;
}

export interface TargetData {
  id: string;
  type: TargetType;
  position: [number, number, number];
  spawnTime: number;
  colorVariant?: number; // For balloons
}

// ============================================================================
// Dart/Projectile Types
// ============================================================================

export interface DartData {
  id: string;
  position: [number, number, number];
  velocity: [number, number, number];
  rotation: [number, number, number];
  spawnTime: number;
}

export const DART_CONFIG = {
  speed: 15,
  gravity: 2,
  lifetime: 3000,
  size: 0.08,
  tailLength: 0.15,
  color: '#8b5cf6',
  tipColor: '#c4b5fd',
};

// ============================================================================
// Initial State Factory
// ============================================================================

export function createInitialGameState(difficulty: Difficulty): GameState {
  return {
    score: 0,
    hits: 0,
    misses: 0,
    targetsDestroyed: 0,
    isPlaying: false,
    timeLeft: DIFFICULTY_SETTINGS[difficulty].gameDuration,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    wave: 1,
    difficulty,
  };
}

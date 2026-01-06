/**
 * FrisbeeGolfGame - VR Disc Golf Widget
 *
 * A complete disc golf experience with:
 * - Realistic disc flight physics (glide, turn, fade)
 * - Grab and throw mechanics with velocity tracking
 * - Chain basket with collision detection
 * - Multiple disc types (putter, midrange, fairway, distance)
 * - Score tracking and hole progression
 * - Haptic feedback throughout
 * - Procedural sound effects
 */

// Main game component
export { FrisbeeGolfGame, type FrisbeeGolfGameProps } from './FrisbeeGolfGame';
export { default } from './FrisbeeGolfGame';

// Sub-components
export { Disc, DiscPreview, type DiscProps, type DiscPreviewProps } from './Disc';
export { DiscBasket, type DiscBasketProps } from './DiscBasket';
export { ScoreCard, type ScoreCardProps } from './ScoreCard';
export { CourseHole, type CourseHoleProps } from './CourseHole';
export { ThrowController, type ThrowControllerProps } from './ThrowController';

// Physics
export {
  updateDiscPhysics,
  initializeThrow,
  distanceToTarget,
  isInCatchingZone,
  estimateThrowVelocity,
  type PhysicsUpdateResult,
} from './discPhysics';

// Sound
export { DiscGolfSounds, initDiscGolfAudio } from './sounds';

// Types
export {
  // Disc types
  type DiscType,
  type DiscFlightRatings,
  type DiscConfig,
  type DiscState,
  type DiscFlightState,
  type DiscData,
  DISC_CONFIGS,

  // Physics types
  type DiscPhysicsConfig,
  DEFAULT_PHYSICS_CONFIG,

  // Throw types
  type ThrowType,
  type ReleaseAngle,
  type ThrowData,
  type GrabState,

  // Basket types
  type BasketConfig,
  type BasketHitType,
  type BasketCollision,
  DEFAULT_BASKET_CONFIG,

  // Course types
  type HoleConfig,
  type HoleDifficulty,
  type ObstacleConfig,
  type ObstacleType,
  type CourseConfig,
  DEFAULT_COURSE,

  // Game state types
  type GamePhase,
  type GameState,
  type HoleScore,

  // Factory functions
  createInitialGameState,
  createDiscFlightState,
  createDiscData,
  createGrabState,

  // Utilities
  getScoreName,
  getScoreColor,

  // Haptic patterns
  DISC_HAPTIC_PATTERNS,
} from './types';

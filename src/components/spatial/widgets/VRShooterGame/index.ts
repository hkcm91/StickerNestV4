/**
 * VRShooterGame - Multi-file Widget
 *
 * A complete VR shooting game widget with multiple target types,
 * dart projectiles, and progressive difficulty.
 */

// Main game component
export { VRShooterGame, default } from './VRShooterGame';
export type { VRShooterGameProps } from './VRShooterGame';

// Sub-components
export { VRTarget } from './VRTarget';
export type { VRTargetProps } from './VRTarget';

export { VRBalloon } from './VRBalloon';
export type { VRBalloonProps } from './VRBalloon';

export { VRScoreBoard } from './VRScoreBoard';
export type { VRScoreBoardProps } from './VRScoreBoard';

export { VRGun } from './VRGun';
export type { VRGunProps } from './VRGun';

export { VRDart, DartManager } from './VRDart';
export type { VRDartProps, DartManagerProps } from './VRDart';

// Types and constants
export * from './types';

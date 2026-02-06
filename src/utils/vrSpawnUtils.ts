/**
 * VR Spawn Utilities
 *
 * Helpers for spawning widgets and objects within arm's reach in VR.
 * Ensures newly created objects are accessible with hand tracking.
 *
 * Design Principles:
 * - Objects spawn where users can easily grab them
 * - Considers user's current position and orientation
 * - Respects VR comfort zones (within 0.6m reach)
 * - Distributes multiple objects to avoid overlap
 */

import * as THREE from 'three';

// ============================================================================
// Constants
// ============================================================================

/** Comfortable reach distance for hand tracking (meters) */
export const ARM_REACH = 0.6;

/** Minimum distance to avoid objects spawning too close */
export const MIN_SPAWN_DISTANCE = 0.3;

/** Default spawn height relative to camera (meters) */
export const DEFAULT_SPAWN_HEIGHT_OFFSET = -0.3; // Slightly below eye level

/** Horizontal spread for multiple objects (meters) */
export const SPAWN_SPREAD = 0.25;

// ============================================================================
// Types
// ============================================================================

export interface VRSpawnOptions {
  /** Distance from camera (defaults to ARM_REACH) */
  distance?: number;
  /** Height offset from camera (defaults to DEFAULT_SPAWN_HEIGHT_OFFSET) */
  heightOffset?: number;
  /** Horizontal offset from center */
  horizontalOffset?: number;
  /** Whether to randomize position slightly */
  randomize?: boolean;
  /** Minimum distance from camera */
  minDistance?: number;
}

export interface VRSpawnResult {
  position: THREE.Vector3;
  rotation: THREE.Quaternion;
  lookAtCamera: boolean;
}

// ============================================================================
// Core Functions
// ============================================================================

/**
 * Calculate spawn position within arm's reach of the camera/user
 *
 * @param camera - The VR camera/user position
 * @param options - Spawn configuration options
 * @returns Position and rotation for spawned object
 */
export function calculateVRSpawnPosition(
  camera: THREE.Camera,
  options: VRSpawnOptions = {}
): VRSpawnResult {
  const {
    distance = ARM_REACH,
    heightOffset = DEFAULT_SPAWN_HEIGHT_OFFSET,
    horizontalOffset = 0,
    randomize = false,
    minDistance = MIN_SPAWN_DISTANCE,
  } = options;

  // Get camera position and direction
  const cameraPosition = new THREE.Vector3();
  camera.getWorldPosition(cameraPosition);

  const cameraDirection = new THREE.Vector3(0, 0, -1);
  cameraDirection.applyQuaternion(camera.quaternion);
  cameraDirection.y = 0; // Project to horizontal plane
  cameraDirection.normalize();

  // Calculate base spawn position in front of user
  const spawnDistance = Math.max(minDistance, distance);
  const spawnPosition = cameraPosition.clone();
  spawnPosition.add(cameraDirection.clone().multiplyScalar(spawnDistance));

  // Add height offset
  spawnPosition.y += heightOffset;

  // Add horizontal offset (perpendicular to camera direction)
  if (horizontalOffset !== 0) {
    const rightVector = new THREE.Vector3();
    rightVector.crossVectors(cameraDirection, new THREE.Vector3(0, 1, 0));
    spawnPosition.add(rightVector.multiplyScalar(horizontalOffset));
  }

  // Add randomization if requested
  if (randomize) {
    spawnPosition.x += (Math.random() - 0.5) * 0.1;
    spawnPosition.y += (Math.random() - 0.5) * 0.1;
    spawnPosition.z += (Math.random() - 0.5) * 0.1;
  }

  // Calculate rotation to face the camera
  const lookDirection = cameraPosition.clone().sub(spawnPosition);
  lookDirection.y = 0; // Keep upright
  lookDirection.normalize();

  const angle = Math.atan2(lookDirection.x, lookDirection.z);
  const rotation = new THREE.Quaternion();
  rotation.setFromEuler(new THREE.Euler(0, angle, 0));

  return {
    position: spawnPosition,
    rotation,
    lookAtCamera: true,
  };
}

/**
 * Calculate spawn position for a grabbable object (like drumsticks, wands)
 * Places object slightly in front and to the side for easy reaching
 *
 * @param camera - The VR camera/user position
 * @param handPreference - Which hand ('left' or 'right')
 * @param index - Index for multiple objects (spreads them out)
 * @returns Position and rotation for grabbable object
 */
export function calculateGrabbableSpawnPosition(
  camera: THREE.Camera,
  handPreference: 'left' | 'right' = 'right',
  index: number = 0
): VRSpawnResult {
  const sideMultiplier = handPreference === 'left' ? -1 : 1;
  const indexOffset = index * SPAWN_SPREAD;

  return calculateVRSpawnPosition(camera, {
    distance: 0.5, // Close enough to grab
    heightOffset: -0.4, // Waist/chest height
    horizontalOffset: (0.2 + indexOffset) * sideMultiplier, // To the side
    randomize: false,
  });
}

/**
 * Calculate spawn position for a stationary widget (like drum, control panel)
 * Places object at comfortable viewing/interaction distance
 *
 * @param camera - The VR camera/user position
 * @param index - Index for multiple widgets (spreads them out)
 * @returns Position and rotation for widget
 */
export function calculateWidgetSpawnPosition(
  camera: THREE.Camera,
  index: number = 0
): VRSpawnResult {
  const horizontalOffset = index * SPAWN_SPREAD * 2; // Spread multiple widgets

  return calculateVRSpawnPosition(camera, {
    distance: 0.7, // Comfortable interaction distance
    heightOffset: -0.3, // Slightly below eye level
    horizontalOffset: horizontalOffset - (index > 0 ? SPAWN_SPREAD : 0), // Center first widget
    randomize: false,
  });
}

/**
 * Calculate spawn positions for a widget with multiple grabbable parts
 * Example: Drum with two drumsticks
 *
 * @param camera - The VR camera/user position
 * @returns Object with main widget position and positions for parts
 */
export function calculateMultiPartSpawnPositions(
  camera: THREE.Camera,
  partCount: number = 2
): {
  main: VRSpawnResult;
  parts: VRSpawnResult[];
} {
  const main = calculateWidgetSpawnPosition(camera, 0);

  const parts: VRSpawnResult[] = [];
  for (let i = 0; i < partCount; i++) {
    const hand = i === 0 ? 'left' : 'right';
    parts.push(calculateGrabbableSpawnPosition(camera, hand, 0));
  }

  return { main, parts };
}


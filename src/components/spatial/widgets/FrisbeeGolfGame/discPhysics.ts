/**
 * Disc Golf Physics Engine
 *
 * Simulates realistic disc flight based on aerodynamic principles:
 * - Lift force (airfoil behavior, angle of attack)
 * - Drag force (air resistance proportional to velocity^2)
 * - Turn (high-speed stability/instability based on spin and disc ratings)
 * - Fade (low-speed hook as gyroscopic forces weaken)
 * - Spin decay and stability
 * - Ground interaction (bounce, skip, slide)
 *
 * References:
 * - Innova Flight Ratings System
 * - UC Davis Biosport frisbee flight simulation
 * - Computational fluid dynamics disc golf studies
 */

import * as THREE from 'three';
import {
  type DiscConfig,
  type DiscFlightState,
  type DiscPhysicsConfig,
  type ThrowData,
  DEFAULT_PHYSICS_CONFIG,
} from './types';

// ============================================================================
// Physics Constants
// ============================================================================

/** Maximum flight path points to store (for trail rendering) */
const MAX_FLIGHT_PATH_POINTS = 200;

/** Minimum velocity before disc is considered stopped */
const MIN_VELOCITY = 0.1;

/** Maximum simulation substeps per frame for stability */
const MAX_SUBSTEPS = 4;

/** Ground level (Y coordinate) */
const GROUND_LEVEL = 0.05;

// ============================================================================
// Pre-allocated scratch variables (avoid GC during physics loop)
// ============================================================================

const _scratchVec3A = new THREE.Vector3();
const _scratchVec3B = new THREE.Vector3();
const _scratchVec3C = new THREE.Vector3();
const _scratchVec3D = new THREE.Vector3();
const _scratchVec3E = new THREE.Vector3();
const _scratchQuat = new THREE.Quaternion();
const _scratchMat4 = new THREE.Matrix4();

// ============================================================================
// Core Physics Functions
// ============================================================================

/**
 * Calculate lift force based on disc properties and flight state
 * Lift acts perpendicular to velocity, in the direction of the disc's "up"
 */
function calculateLiftForce(
  velocity: THREE.Vector3,
  rotation: THREE.Quaternion,
  angleOfAttack: number,
  discConfig: DiscConfig,
  physicsConfig: DiscPhysicsConfig,
  spinRate: number
): THREE.Vector3 {
  const speed = velocity.length();
  if (speed < 0.1) return new THREE.Vector3();

  // Disc area (circular)
  const area = Math.PI * discConfig.radius * discConfig.radius;

  // Lift coefficient varies with angle of attack
  // Optimal around 5-10 degrees, stalls at high angles
  const optimalAoA = 0.12; // ~7 degrees in radians
  const aoaFactor = Math.cos((angleOfAttack - optimalAoA) * 2);
  const effectiveLiftCoeff = physicsConfig.liftCoefficient * (1 + discConfig.ratings.glide * 0.1);

  // Lift magnitude: L = 0.5 * rho * v^2 * A * Cl
  const liftMagnitude =
    0.5 *
    physicsConfig.airDensity *
    speed *
    speed *
    area *
    effectiveLiftCoeff *
    Math.max(0, aoaFactor);

  // Lift direction: perpendicular to velocity, in disc's up direction
  const discUp = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation);

  // Cross product of velocity and disc right gives lift direction
  const velocityDir = velocity.clone().normalize();
  const liftDir = new THREE.Vector3().crossVectors(velocityDir, discUp).cross(velocityDir);

  if (liftDir.length() < 0.001) {
    // Fallback if vectors are parallel
    liftDir.set(0, 1, 0);
  }
  liftDir.normalize();

  // Spin affects lift efficiency (more spin = more stable lift)
  const spinFactor = Math.min(1, Math.abs(spinRate) / 20);

  return liftDir.multiplyScalar(liftMagnitude * (0.5 + 0.5 * spinFactor));
}

/**
 * Calculate drag force (opposes motion)
 * Drag increases with disc speed rating (faster discs are more aerodynamic)
 */
function calculateDragForce(
  velocity: THREE.Vector3,
  discConfig: DiscConfig,
  physicsConfig: DiscPhysicsConfig
): THREE.Vector3 {
  const speed = velocity.length();
  if (speed < 0.01) return new THREE.Vector3();

  const area = Math.PI * discConfig.radius * discConfig.radius;

  // Higher speed rating = lower drag coefficient
  const speedDragReduction = 1 - discConfig.ratings.speed * 0.03;
  const effectiveDragCoeff = physicsConfig.dragCoefficient * speedDragReduction;

  // Drag magnitude: D = 0.5 * rho * v^2 * A * Cd
  const dragMagnitude =
    0.5 * physicsConfig.airDensity * speed * speed * area * effectiveDragCoeff;

  // Drag opposes velocity
  return velocity.clone().normalize().multiplyScalar(-dragMagnitude);
}

/**
 * Calculate turn force (high-speed bank)
 * Turn rating determines how much disc turns right (for RHBH) at high speed
 * Negative turn = more turn, positive = more overstable
 */
function calculateTurnForce(
  velocity: THREE.Vector3,
  rotation: THREE.Quaternion,
  discConfig: DiscConfig,
  spinRate: number,
  physicsConfig: DiscPhysicsConfig
): THREE.Vector3 {
  const speed = velocity.length();

  // Turn is most pronounced at high speeds
  // Speed threshold based on disc's speed rating
  const turnThreshold = discConfig.ratings.speed * 1.5;
  if (speed < turnThreshold * 0.5) return new THREE.Vector3();

  // Turn intensity increases with speed above threshold
  const speedFactor = Math.max(0, (speed - turnThreshold * 0.3) / turnThreshold);

  // Turn rating: negative = more turn (understable), positive = less turn (overstable)
  // Scale: -5 to +1
  const turnIntensity = -discConfig.ratings.turn * 0.15;

  // Spin counteracts turn (more spin = more resistance to turn)
  const spinStability = Math.abs(spinRate) * physicsConfig.spinStabilityFactor;
  const netTurn = turnIntensity * speedFactor * Math.max(0.2, 1 - spinStability);

  // Turn direction: perpendicular to velocity, horizontal
  // For RHBH (clockwise spin from above), positive turn goes right
  const turnDir = new THREE.Vector3()
    .crossVectors(velocity.clone().normalize(), new THREE.Vector3(0, 1, 0))
    .normalize();

  // Flip direction based on spin direction (positive spin = RHBH)
  if (spinRate < 0) turnDir.negate();

  return turnDir.multiplyScalar(netTurn * speed * 0.5);
}

/**
 * Calculate fade force (low-speed hook)
 * Fade rating determines how hard disc hooks left (for RHBH) as it slows
 */
function calculateFadeForce(
  velocity: THREE.Vector3,
  discConfig: DiscConfig,
  spinRate: number,
  physicsConfig: DiscPhysicsConfig
): THREE.Vector3 {
  const speed = velocity.length();

  // Fade kicks in at low speeds
  const fadeThreshold = discConfig.ratings.speed * 0.8;
  if (speed > fadeThreshold) return new THREE.Vector3();

  // Fade intensity increases as speed drops
  const speedFactor = 1 - speed / fadeThreshold;

  // Fade rating: 0-5, higher = more fade
  const fadeIntensity = discConfig.ratings.fade * 0.2;

  // Spin decay reduces fade resistance
  const spinFactor = Math.max(0.3, 1 - Math.abs(spinRate) / 15);

  const netFade = fadeIntensity * speedFactor * spinFactor;

  // Fade direction: opposite of turn direction (hooks left for RHBH)
  const fadeDir = new THREE.Vector3()
    .crossVectors(new THREE.Vector3(0, 1, 0), velocity.clone().normalize())
    .normalize();

  // Flip based on spin direction
  if (spinRate < 0) fadeDir.negate();

  return fadeDir.multiplyScalar(netFade * speed * 0.8);
}

/**
 * Update angle of attack based on velocity and disc orientation
 */
function calculateAngleOfAttack(
  velocity: THREE.Vector3,
  rotation: THREE.Quaternion
): number {
  if (velocity.length() < 0.1) return 0;

  const velocityDir = velocity.clone().normalize();
  const discForward = new THREE.Vector3(0, 0, -1).applyQuaternion(rotation);
  const discUp = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation);

  // Project velocity onto disc plane
  const dot = velocityDir.dot(discUp);

  // Angle between velocity and disc plane
  return Math.asin(THREE.MathUtils.clamp(dot, -1, 1));
}

/**
 * Apply gyroscopic precession to disc rotation
 * This causes the disc to gradually nose down and bank during flight
 */
function applyGyroscopicPrecession(
  rotation: THREE.Quaternion,
  velocity: THREE.Vector3,
  spinRate: number,
  deltaTime: number
): THREE.Quaternion {
  if (Math.abs(spinRate) < 1 || velocity.length() < 0.5) {
    return rotation.clone();
  }

  // Precession rate inversely proportional to spin
  const precessionRate = 0.3 / Math.max(5, Math.abs(spinRate));

  // Tilt disc nose down slightly over time
  const tiltAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(rotation);
  const tiltQuat = new THREE.Quaternion().setFromAxisAngle(
    tiltAxis,
    precessionRate * deltaTime * Math.sign(spinRate)
  );

  return rotation.clone().multiply(tiltQuat);
}

// ============================================================================
// Main Physics Update
// ============================================================================

export interface PhysicsUpdateResult {
  flightState: DiscFlightState;
  /** Did disc hit ground this frame */
  groundHit: boolean;
  /** Ground hit position (if applicable) */
  groundHitPoint?: THREE.Vector3;
  /** Is disc now stopped */
  stopped: boolean;
}

/**
 * Update disc physics for one frame
 * Uses substeps for numerical stability at high speeds
 */
export function updateDiscPhysics(
  flightState: DiscFlightState,
  discConfig: DiscConfig,
  deltaTime: number,
  physicsConfig: DiscPhysicsConfig = DEFAULT_PHYSICS_CONFIG
): PhysicsUpdateResult {
  // Skip if disc isn't flying
  if (flightState.state !== 'flying' && flightState.state !== 'landing') {
    return {
      flightState,
      groundHit: false,
      stopped: flightState.state === 'stopped',
    };
  }

  // Clamp deltaTime for stability
  const dt = Math.min(deltaTime, 0.05);

  // Calculate number of substeps based on velocity
  const speed = flightState.velocity.length();
  const substeps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.floor(speed / 10)));
  const subDt = dt / substeps;

  let currentState = { ...flightState };
  let groundHit = false;
  let groundHitPoint: THREE.Vector3 | undefined;

  for (let i = 0; i < substeps; i++) {
    // Update spin decay
    const spinDecay = Math.exp(-physicsConfig.spinDecayRate * subDt);
    currentState.angularVelocity *= spinDecay;

    // Calculate angle of attack
    currentState.angleOfAttack = calculateAngleOfAttack(
      currentState.velocity,
      currentState.rotation
    );

    // Calculate all forces
    const lift = calculateLiftForce(
      currentState.velocity,
      currentState.rotation,
      currentState.angleOfAttack,
      discConfig,
      physicsConfig,
      currentState.angularVelocity
    );

    const drag = calculateDragForce(currentState.velocity, discConfig, physicsConfig);

    const turn = calculateTurnForce(
      currentState.velocity,
      currentState.rotation,
      discConfig,
      currentState.angularVelocity,
      physicsConfig
    );

    const fade = calculateFadeForce(
      currentState.velocity,
      discConfig,
      currentState.angularVelocity,
      physicsConfig
    );

    // Gravity - use scratch variable
    _scratchVec3A.set(0, -physicsConfig.gravity * discConfig.mass, 0);

    // Sum forces and calculate acceleration (F = ma) - use scratch variable
    _scratchVec3B.set(0, 0, 0)
      .add(lift)
      .add(drag)
      .add(turn)
      .add(fade)
      .add(_scratchVec3A);

    const acceleration = _scratchVec3B.divideScalar(discConfig.mass);

    // Update velocity (v = v0 + a*t) - use scratch for intermediate
    _scratchVec3C.copy(acceleration).multiplyScalar(subDt);
    currentState.velocity.add(_scratchVec3C);

    // Update position (p = p0 + v*t) - use scratch for intermediate
    _scratchVec3D.copy(currentState.velocity).multiplyScalar(subDt);
    currentState.position.add(_scratchVec3D);

    // Apply gyroscopic precession to rotation
    currentState.rotation = applyGyroscopicPrecession(
      currentState.rotation,
      currentState.velocity,
      currentState.angularVelocity,
      subDt
    );

    // Ground collision check
    if (currentState.position.y <= GROUND_LEVEL) {
      groundHit = true;
      groundHitPoint = currentState.position.clone();

      // Handle ground interaction
      currentState = handleGroundCollision(currentState, physicsConfig);

      // Check if stopped
      if (currentState.velocity.length() < MIN_VELOCITY) {
        currentState.state = 'stopped';
        currentState.velocity.set(0, 0, 0);
        break;
      } else {
        currentState.state = 'landing';
      }
    }

    // Store flight path point (throttled)
    if (i === 0 && currentState.flightPath.length < MAX_FLIGHT_PATH_POINTS) {
      currentState.flightPath.push(currentState.position.clone());
    }
  }

  // Update state time
  currentState.stateTime += dt;

  return {
    flightState: currentState,
    groundHit,
    groundHitPoint,
    stopped: currentState.state === 'stopped',
  };
}

/**
 * Handle ground collision (bounce, skip, or slide)
 */
function handleGroundCollision(
  state: DiscFlightState,
  physicsConfig: DiscPhysicsConfig
): DiscFlightState {
  const newState = { ...state };

  // Clamp to ground level
  newState.position.y = GROUND_LEVEL;

  const verticalVelocity = newState.velocity.y;
  const horizontalSpeed = Math.sqrt(
    newState.velocity.x ** 2 + newState.velocity.z ** 2
  );

  // Determine collision type based on angle and speed
  const impactAngle = Math.atan2(-verticalVelocity, horizontalSpeed);

  if (impactAngle > 0.5 && horizontalSpeed > 2) {
    // Skip: shallow angle, maintain some horizontal velocity
    newState.velocity.y = Math.abs(verticalVelocity) * physicsConfig.bounceDampening * 0.3;
    newState.velocity.x *= 0.8;
    newState.velocity.z *= 0.8;
  } else if (Math.abs(verticalVelocity) > 1) {
    // Bounce: steeper angle
    newState.velocity.y = Math.abs(verticalVelocity) * physicsConfig.bounceDampening;
    newState.velocity.x *= 1 - physicsConfig.groundFriction * 0.5;
    newState.velocity.z *= 1 - physicsConfig.groundFriction * 0.5;
  } else {
    // Slide: low velocity, just friction
    newState.velocity.y = 0;
    newState.velocity.x *= 1 - physicsConfig.groundFriction;
    newState.velocity.z *= 1 - physicsConfig.groundFriction;
  }

  // Reduce spin on ground contact
  newState.angularVelocity *= 0.7;

  return newState;
}

// ============================================================================
// Throw Initialization
// ============================================================================

/**
 * Initialize disc flight from a throw
 * Converts throw data into initial flight state
 */
export function initializeThrow(
  throwData: ThrowData,
  discConfig: DiscConfig
): DiscFlightState {
  const speed = throwData.velocity.length();

  // Calculate initial rotation from throw direction and release angle
  const direction = throwData.velocity.clone().normalize();
  const rotation = new THREE.Quaternion();

  // Look in throw direction
  const lookMatrix = new THREE.Matrix4().lookAt(
    new THREE.Vector3(),
    direction,
    new THREE.Vector3(0, 1, 0)
  );
  rotation.setFromRotationMatrix(lookMatrix);

  // Apply hyzer/anhyzer tilt
  let tiltAngle = 0;
  switch (throwData.releaseAngle) {
    case 'hyzer':
      tiltAngle = -0.25; // ~15 degrees hyzer
      break;
    case 'anhyzer':
      tiltAngle = 0.25; // ~15 degrees anhyzer
      break;
    case 'flat':
    default:
      tiltAngle = 0;
  }

  const tiltQuat = new THREE.Quaternion().setFromAxisAngle(
    direction.clone().cross(new THREE.Vector3(0, 1, 0)).normalize(),
    tiltAngle
  );
  rotation.multiply(tiltQuat);

  // Scale spin based on throw type and speed
  let spinMultiplier = 1;
  if (throwData.type === 'forehand') {
    spinMultiplier = -1; // Opposite spin direction
  } else if (throwData.type === 'overhand') {
    spinMultiplier = 0.5; // Less spin on overhand
  }

  const spinRate = throwData.spinRate * spinMultiplier;

  return {
    position: throwData.position.clone(),
    velocity: throwData.velocity.clone(),
    rotation,
    angularVelocity: spinRate,
    angleOfAttack: throwData.angleOfAttack,
    state: 'flying',
    stateTime: 0,
    flightPath: [throwData.position.clone()],
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Estimate throw velocity needed for a given distance
 * Useful for AI/tutorial guidance
 */
export function estimateThrowVelocity(
  distance: number,
  discConfig: DiscConfig
): number {
  // Simplified estimation based on disc speed rating
  const baseVelocity = Math.sqrt(distance * 9.81 / Math.sin(Math.PI / 4));
  const speedFactor = 1 - (discConfig.ratings.speed - 7) * 0.03;
  return baseVelocity * speedFactor;
}

/**
 * Calculate distance from position to target
 */
export function distanceToTarget(
  position: THREE.Vector3,
  target: THREE.Vector3
): number {
  return position.distanceTo(target);
}

/**
 * Check if disc is within catching range of basket
 */
export function isInCatchingZone(
  discPosition: THREE.Vector3,
  basketPosition: THREE.Vector3,
  basketHeight: number,
  catchRadius: number
): boolean {
  const horizontalDist = Math.sqrt(
    (discPosition.x - basketPosition.x) ** 2 +
    (discPosition.z - basketPosition.z) ** 2
  );

  const verticalInRange =
    discPosition.y >= basketPosition.y &&
    discPosition.y <= basketPosition.y + basketHeight;

  return horizontalDist <= catchRadius && verticalInRange;
}

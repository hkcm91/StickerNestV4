/**
 * ThrowController - VR Grab, Swing, and Release Detection
 *
 * Handles the full throwing interaction:
 * - Grab detection via controller/hand tracking
 * - Position/rotation tracking during hold
 * - Velocity calculation from motion history
 * - Release detection and throw data generation
 * - Throw type classification (backhand, forehand, overhand)
 * - Release angle detection (hyzer, flat, anhyzer)
 */

import React, { useRef, useCallback, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR, useXRInputSourceState } from '@react-three/xr';
import * as THREE from 'three';
import type { GrabState, ThrowData, ThrowType, ReleaseAngle } from './types';
import { createGrabState } from './types';

// ============================================================================
// Constants
// ============================================================================

/** Number of position samples to keep for velocity calculation */
const POSITION_HISTORY_SIZE = 10;

/** Number of rotation samples to keep for spin calculation */
const ROTATION_HISTORY_SIZE = 10;

/** Minimum velocity magnitude to register as a throw (m/s) */
const MIN_THROW_VELOCITY = 1.5;

/** Maximum velocity (clamped for game balance) */
const MAX_THROW_VELOCITY = 25;

/** Minimum grab duration before release is valid (ms) */
const MIN_GRAB_DURATION = 100;

/** Velocity smoothing factor (0-1, higher = more responsive) */
const VELOCITY_SMOOTHING = 0.7;

// ============================================================================
// Types
// ============================================================================

export interface ThrowControllerProps {
  /** Is throwing enabled */
  enabled: boolean;
  /** Current grab state */
  grabState: GrabState;
  /** Callback when grab starts */
  onGrab: (hand: 'left' | 'right', position: THREE.Vector3) => void;
  /** Callback when throw is released */
  onThrow: (throwData: ThrowData) => void;
  /** Callback to update held disc position */
  onHeldPositionUpdate: (position: THREE.Vector3, rotation: THREE.Quaternion) => void;
  /** Haptic feedback callback */
  onHaptic?: (hand: 'left' | 'right', intensity: number, duration: number) => void;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Calculate velocity from position history using weighted average
 */
function calculateVelocityFromHistory(
  history: Array<{ position: THREE.Vector3; time: number }>
): THREE.Vector3 {
  if (history.length < 2) return new THREE.Vector3();

  const velocity = new THREE.Vector3();
  let totalWeight = 0;

  // Weight recent samples more heavily
  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1];
    const curr = history[i];
    const dt = (curr.time - prev.time) / 1000; // Convert to seconds

    if (dt <= 0) continue;

    const segmentVelocity = curr.position.clone().sub(prev.position).divideScalar(dt);

    // More recent = higher weight (exponential)
    const weight = Math.pow(VELOCITY_SMOOTHING, history.length - i - 1);
    velocity.add(segmentVelocity.multiplyScalar(weight));
    totalWeight += weight;
  }

  if (totalWeight > 0) {
    velocity.divideScalar(totalWeight);
  }

  return velocity;
}

/**
 * Calculate angular velocity (spin) from rotation history
 */
function calculateSpinFromHistory(
  history: Array<{ rotation: THREE.Quaternion; time: number }>
): number {
  if (history.length < 2) return 0;

  let totalSpin = 0;
  let count = 0;

  for (let i = 1; i < history.length; i++) {
    const prev = history[i - 1];
    const curr = history[i];
    const dt = (curr.time - prev.time) / 1000;

    if (dt <= 0) continue;

    // Calculate angle between quaternions
    const angle = prev.rotation.angleTo(curr.rotation);
    const spin = angle / dt;

    totalSpin += spin;
    count++;
  }

  return count > 0 ? totalSpin / count : 0;
}

/**
 * Classify throw type based on velocity direction and wrist orientation
 */
function classifyThrowType(
  velocity: THREE.Vector3,
  rotation: THREE.Quaternion,
  hand: 'left' | 'right'
): ThrowType {
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(rotation);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation);
  const velocityDir = velocity.clone().normalize();

  // Check if velocity is primarily upward (overhand)
  if (velocityDir.y > 0.6) {
    return 'overhand';
  }

  // Check wrist rotation relative to throw direction
  // Backhand: palm faces direction of throw
  // Forehand: back of hand faces direction of throw
  const palmDirection = hand === 'right'
    ? new THREE.Vector3(-1, 0, 0).applyQuaternion(rotation)
    : new THREE.Vector3(1, 0, 0).applyQuaternion(rotation);

  const palmDot = palmDirection.dot(velocityDir);

  // Forehand typically has palm facing away from throw direction
  if (palmDot < -0.3) {
    return 'forehand';
  }

  return 'backhand';
}

/**
 * Detect release angle (hyzer, flat, anhyzer)
 */
function detectReleaseAngle(rotation: THREE.Quaternion, throwType: ThrowType): ReleaseAngle {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation);

  // Angle of disc plane relative to horizontal
  const tiltAngle = Math.asin(THREE.MathUtils.clamp(up.x, -1, 1));

  // Thresholds in radians (~10 degrees)
  const hyzerThreshold = -0.17;
  const anhyzerThreshold = 0.17;

  // Flip for forehand (opposite tilt effect)
  const effectiveTilt = throwType === 'forehand' ? -tiltAngle : tiltAngle;

  if (effectiveTilt < hyzerThreshold) {
    return 'hyzer';
  } else if (effectiveTilt > anhyzerThreshold) {
    return 'anhyzer';
  }

  return 'flat';
}

/**
 * Calculate angle of attack at release
 */
function calculateAngleOfAttack(
  velocity: THREE.Vector3,
  rotation: THREE.Quaternion
): number {
  if (velocity.length() < 0.1) return 0;

  const velocityDir = velocity.clone().normalize();
  const discUp = new THREE.Vector3(0, 1, 0).applyQuaternion(rotation);

  // Angle between velocity and disc plane
  const dot = velocityDir.dot(discUp);
  return Math.asin(THREE.MathUtils.clamp(dot, -1, 1));
}

// ============================================================================
// Controller Position Tracker
// ============================================================================

interface ControllerTrackerProps {
  hand: 'left' | 'right';
  onPositionUpdate: (position: THREE.Vector3, rotation: THREE.Quaternion) => void;
  isTracking: boolean;
}

function ControllerTracker({ hand, onPositionUpdate, isTracking }: ControllerTrackerProps) {
  const controllerState = useXRInputSourceState('controller', hand);
  const lastPosition = useRef(new THREE.Vector3());
  const lastRotation = useRef(new THREE.Quaternion());

  useFrame(() => {
    if (!isTracking || !controllerState) return;

    // Get controller pose
    const pose = controllerState.inputSource.gripSpace;
    if (!pose) return;

    // Update tracked position and rotation
    // Note: In actual XR, we'd get this from the XRFrame
    // For now, we'll use the controller's matrix
    const matrix = new THREE.Matrix4();
    // This would be populated by XR frame data in real implementation
    // Simplified: use pointer position as approximation

    // Call update callback
    onPositionUpdate(lastPosition.current, lastRotation.current);
  });

  return null;
}

// ============================================================================
// Main ThrowController Component
// ============================================================================

export function ThrowController({
  enabled,
  grabState,
  onGrab,
  onThrow,
  onHeldPositionUpdate,
  onHaptic,
}: ThrowControllerProps) {
  const { camera } = useThree();
  const { isPresenting } = useXR();

  // Position and rotation history for velocity calculation
  const positionHistory = useRef<Array<{ position: THREE.Vector3; time: number }>>([]);
  const rotationHistory = useRef<Array<{ rotation: THREE.Quaternion; time: number }>>([]);

  // Controller states
  const leftController = useXRInputSourceState('controller', 'left');
  const rightController = useXRInputSourceState('controller', 'right');

  // Track controller positions
  const lastLeftPos = useRef(new THREE.Vector3());
  const lastRightPos = useRef(new THREE.Vector3());
  const lastLeftRot = useRef(new THREE.Quaternion());
  const lastRightRot = useRef(new THREE.Quaternion());

  /**
   * Handle controller/hand input for grip detection
   */
  const checkGripInput = useCallback(
    (hand: 'left' | 'right', position: THREE.Vector3) => {
      if (!enabled || grabState.isGrabbed) return;

      // Check if grip button is pressed
      const controller = hand === 'left' ? leftController : rightController;
      const gamepad = controller?.inputSource?.gamepad;

      if (gamepad) {
        // Grip is typically button 1 or axes[1]
        const gripPressed = gamepad.buttons[1]?.pressed || false;

        if (gripPressed) {
          onGrab(hand, position);
          onHaptic?.(hand, 0.4, 30);

          // Initialize history
          positionHistory.current = [{ position: position.clone(), time: Date.now() }];
          rotationHistory.current = [];
        }
      }
    },
    [enabled, grabState.isGrabbed, leftController, rightController, onGrab, onHaptic]
  );

  /**
   * Handle release detection
   */
  const checkReleaseInput = useCallback(() => {
    if (!grabState.isGrabbed || !grabState.hand) return;

    const controller = grabState.hand === 'left' ? leftController : rightController;
    const gamepad = controller?.inputSource?.gamepad;

    if (gamepad) {
      const gripPressed = gamepad.buttons[1]?.pressed || false;

      if (!gripPressed) {
        // Check minimum grab duration
        const grabDuration = Date.now() - grabState.grabTime;
        if (grabDuration < MIN_GRAB_DURATION) {
          return; // Too short, ignore
        }

        // Calculate throw velocity
        const velocity = calculateVelocityFromHistory(positionHistory.current);

        // Clamp velocity for game balance
        const speed = velocity.length();
        if (speed > MAX_THROW_VELOCITY) {
          velocity.normalize().multiplyScalar(MAX_THROW_VELOCITY);
        }

        // Check if it's a valid throw
        if (speed < MIN_THROW_VELOCITY) {
          // Just a drop, not a throw - create minimal throw data
          const lastPos = positionHistory.current[positionHistory.current.length - 1];
          onThrow({
            type: 'backhand',
            velocity: new THREE.Vector3(0, 0, -0.5),
            position: lastPos?.position || new THREE.Vector3(),
            releaseAngle: 'flat',
            spinRate: 5,
            angleOfAttack: 0,
            timestamp: Date.now(),
          });
          return;
        }

        // Get current rotation
        const rotation = grabState.hand === 'left'
          ? lastLeftRot.current
          : lastRightRot.current;

        // Calculate spin
        const spinRate = calculateSpinFromHistory(rotationHistory.current);

        // Classify throw
        const throwType = classifyThrowType(velocity, rotation, grabState.hand);
        const releaseAngle = detectReleaseAngle(rotation, throwType);
        const angleOfAttack = calculateAngleOfAttack(velocity, rotation);

        // Get release position
        const releasePosition = grabState.hand === 'left'
          ? lastLeftPos.current.clone()
          : lastRightPos.current.clone();

        // Create throw data
        const throwData: ThrowData = {
          type: throwType,
          velocity,
          position: releasePosition,
          releaseAngle,
          spinRate: Math.max(10, spinRate * 2), // Boost spin for feel
          angleOfAttack,
          timestamp: Date.now(),
        };

        // Haptic feedback on release
        onHaptic?.(grabState.hand, 0.6, 50);

        onThrow(throwData);
      }
    }
  }, [grabState, leftController, rightController, onThrow, onHaptic]);

  /**
   * Update position tracking
   */
  useFrame(() => {
    if (!enabled) return;

    // Track controller positions
    // In real XR, we'd get actual controller pose from XRFrame
    // For desktop testing, use camera-based approximation

    if (isPresenting) {
      // VR mode - track actual controllers
      // This would integrate with XR input sources
    } else {
      // Desktop fallback - use mouse/keyboard approximation
      // Position follows camera with offset
      const cameraForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const handOffset = new THREE.Vector3(0.2, -0.2, -0.3);

      lastRightPos.current.copy(camera.position).add(
        handOffset.applyQuaternion(camera.quaternion)
      );
      lastRightRot.current.copy(camera.quaternion);
    }

    // Update history if grabbing
    if (grabState.isGrabbed && grabState.hand) {
      const pos = grabState.hand === 'left' ? lastLeftPos.current : lastRightPos.current;
      const rot = grabState.hand === 'left' ? lastLeftRot.current : lastRightRot.current;

      // Add to history
      positionHistory.current.push({ position: pos.clone(), time: Date.now() });
      rotationHistory.current.push({ rotation: rot.clone(), time: Date.now() });

      // Trim history
      if (positionHistory.current.length > POSITION_HISTORY_SIZE) {
        positionHistory.current.shift();
      }
      if (rotationHistory.current.length > ROTATION_HISTORY_SIZE) {
        rotationHistory.current.shift();
      }

      // Update held disc position
      onHeldPositionUpdate(pos, rot);
    }

    // Check for release
    checkReleaseInput();
  });

  // For non-VR, handle mouse/keyboard input
  useEffect(() => {
    if (isPresenting || !enabled) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button === 0 && !grabState.isGrabbed) {
        // Left click to grab
        onGrab('right', lastRightPos.current.clone());
        onHaptic?.('right', 0.4, 30);

        positionHistory.current = [{ position: lastRightPos.current.clone(), time: Date.now() }];
        rotationHistory.current = [{ rotation: lastRightRot.current.clone(), time: Date.now() }];
      }
    };

    const handleMouseUp = (event: MouseEvent) => {
      if (event.button === 0 && grabState.isGrabbed) {
        // Release throw
        const velocity = calculateVelocityFromHistory(positionHistory.current);

        // For desktop, boost velocity based on mouse movement
        const cameraForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        const throwVelocity = cameraForward.multiplyScalar(15).add(velocity);

        const throwData: ThrowData = {
          type: 'backhand',
          velocity: throwVelocity,
          position: lastRightPos.current.clone(),
          releaseAngle: 'flat',
          spinRate: 20,
          angleOfAttack: 0.1,
          timestamp: Date.now(),
        };

        onHaptic?.('right', 0.6, 50);
        onThrow(throwData);
      }
    };

    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isPresenting, enabled, grabState, camera, onGrab, onThrow, onHaptic]);

  return null;
}

export default ThrowController;

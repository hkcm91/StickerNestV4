/**
 * SnareDrum Widget - Drumstick Grab Hook
 *
 * Handles grabbing and tracking two independent drumsticks.
 * Features:
 * - Independent grab for each hand
 * - Velocity and angular velocity tracking
 * - Tip position calculation for hit detection
 * - Haptic feedback on grab/release
 */

import { useRef, useCallback, useState, useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR, useXRInputSourceState } from '@react-three/xr';
import * as THREE from 'three';
import type { DrumstickState, StickHand, HapticSequence } from '../types';
import { DRUMSTICK_DIMENSIONS, DRUM_HAPTIC_PATTERNS } from '../types';

interface UseDrumstickGrabOptions {
  /** Enable grabbing */
  enabled?: boolean;
  /** Enable haptic feedback */
  enableHaptics?: boolean;
  /** Grab radius (how close controller needs to be to grab) */
  grabRadius?: number;
  /** Called when grab state changes */
  onGrabChange?: (hand: StickHand, isGrabbed: boolean) => void;
}

interface UseDrumstickGrabResult {
  /** Left stick state */
  leftStick: DrumstickState;
  /** Right stick state */
  rightStick: DrumstickState;
  /** Left stick refs for direct access in render */
  leftRefs: {
    position: React.MutableRefObject<THREE.Vector3>;
    rotation: React.MutableRefObject<THREE.Quaternion>;
    tipPosition: React.MutableRefObject<THREE.Vector3>;
    velocity: React.MutableRefObject<number>;
  };
  /** Right stick refs for direct access in render */
  rightRefs: {
    position: React.MutableRefObject<THREE.Vector3>;
    rotation: React.MutableRefObject<THREE.Quaternion>;
    tipPosition: React.MutableRefObject<THREE.Vector3>;
    velocity: React.MutableRefObject<number>;
  };
  /** Trigger haptic feedback */
  triggerHaptic: (hand: StickHand, pattern: HapticSequence) => void;
  /** Force release a stick */
  releaseStick: (hand: StickHand) => void;
}

// Rest positions for sticks when not grabbed (in front of user)
const LEFT_REST_OFFSET = new THREE.Vector3(-0.25, 0.0, -0.4);
const RIGHT_REST_OFFSET = new THREE.Vector3(0.25, 0.0, -0.4);

// Rotation for resting sticks (angled)
const LEFT_REST_ROTATION = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(Math.PI * 0.1, Math.PI * 0.15, Math.PI * 0.3)
);
const RIGHT_REST_ROTATION = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(Math.PI * 0.1, -Math.PI * 0.15, -Math.PI * 0.3)
);

function createDefaultStickState(hand: StickHand): DrumstickState {
  return {
    hand,
    isGrabbed: false,
    position: new THREE.Vector3(),
    rotation: new THREE.Quaternion(),
    tipPosition: new THREE.Vector3(),
    velocity: 0,
    angularVelocity: 0,
    isInContactWithDrum: false,
    lastHitTime: 0,
  };
}

export function useDrumstickGrab(options: UseDrumstickGrabOptions = {}): UseDrumstickGrabResult {
  const {
    enabled = true,
    enableHaptics = true,
    grabRadius = 0.12,
    onGrabChange,
  } = options;

  const { camera } = useThree();
  const xrSession = useXR((state) => state.session);
  const leftController = useXRInputSourceState('controller', 'left');
  const rightController = useXRInputSourceState('controller', 'right');

  // State for each stick
  const [leftStick, setLeftStick] = useState<DrumstickState>(() => createDefaultStickState('left'));
  const [rightStick, setRightStick] = useState<DrumstickState>(() => createDefaultStickState('right'));

  // Position refs for smooth tracking
  const leftPositionRef = useRef(new THREE.Vector3());
  const leftRotationRef = useRef(new THREE.Quaternion());
  const leftTipPositionRef = useRef(new THREE.Vector3());
  const leftVelocityRef = useRef(0);
  const leftLastPositionRef = useRef(new THREE.Vector3());
  const leftVelocityHistoryRef = useRef<number[]>([]);
  const leftLastRotationRef = useRef(new THREE.Quaternion());
  const leftAngularVelocityRef = useRef(0);

  const rightPositionRef = useRef(new THREE.Vector3());
  const rightRotationRef = useRef(new THREE.Quaternion());
  const rightTipPositionRef = useRef(new THREE.Vector3());
  const rightVelocityRef = useRef(0);
  const rightLastPositionRef = useRef(new THREE.Vector3());
  const rightVelocityHistoryRef = useRef<number[]>([]);
  const rightLastRotationRef = useRef(new THREE.Quaternion());
  const rightAngularVelocityRef = useRef(0);

  // Haptic pattern tracking
  const hapticTimeoutsRef = useRef<NodeJS.Timeout[]>([]);

  // Grab state refs (to avoid stale closure issues)
  const leftGrabbedRef = useRef(false);
  const rightGrabbedRef = useRef(false);

  // Get gamepad for a hand
  const getGamepad = useCallback(
    (hand: StickHand) => {
      const state = hand === 'left' ? leftController : rightController;
      return state?.inputSource?.gamepad;
    },
    [leftController, rightController]
  );

  // Get controller position
  const getControllerPosition = useCallback(
    (hand: StickHand): THREE.Vector3 | null => {
      const state = hand === 'left' ? leftController : rightController;
      if (!state?.object) return null;

      const pos = new THREE.Vector3();
      state.object.getWorldPosition(pos);
      return pos;
    },
    [leftController, rightController]
  );

  // Get controller rotation
  const getControllerRotation = useCallback(
    (hand: StickHand): THREE.Quaternion | null => {
      const state = hand === 'left' ? leftController : rightController;
      if (!state?.object) return null;

      const rot = new THREE.Quaternion();
      state.object.getWorldQuaternion(rot);
      return rot;
    },
    [leftController, rightController]
  );

  // Check if grip button is pressed
  const isGripping = useCallback(
    (hand: StickHand): boolean => {
      const gamepad = getGamepad(hand);
      if (!gamepad) return false;
      const gripButton = gamepad.buttons[1]; // Grip button
      return gripButton?.pressed || (gripButton?.value ?? 0) > 0.5;
    },
    [getGamepad]
  );

  // Trigger haptic feedback
  const triggerHaptic = useCallback(
    (hand: StickHand, pattern: HapticSequence) => {
      if (!enableHaptics) return;

      const gamepad = getGamepad(hand);
      const actuator = gamepad?.hapticActuators?.[0];

      if (!actuator) {
        // Fallback to Vibration API
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          const totalDuration = pattern.reduce((sum, step) => sum + step.duration, 0);
          navigator.vibrate(totalDuration);
        }
        return;
      }

      // Clear existing pattern
      hapticTimeoutsRef.current.forEach(clearTimeout);
      hapticTimeoutsRef.current = [];

      // Play pattern
      let delay = 0;
      pattern.forEach((step) => {
        const timeout = setTimeout(() => {
          if (step.intensity > 0) {
            try {
              actuator.pulse(step.intensity, step.duration);
            } catch {
              // Haptics failed
            }
          }
        }, delay);
        hapticTimeoutsRef.current.push(timeout);
        delay += step.duration;
      });
    },
    [enableHaptics, getGamepad]
  );

  // Release stick programmatically
  const releaseStick = useCallback((hand: StickHand) => {
    if (hand === 'left') {
      leftGrabbedRef.current = false;
    } else {
      rightGrabbedRef.current = false;
    }
    onGrabChange?.(hand, false);
  }, [onGrabChange]);

  // Calculate tip position from stick position and rotation
  const calculateTipPosition = useCallback(
    (position: THREE.Vector3, rotation: THREE.Quaternion): THREE.Vector3 => {
      const tipOffset = new THREE.Vector3(0, 0, -DRUMSTICK_DIMENSIONS.length / 2);
      tipOffset.applyQuaternion(rotation);
      return position.clone().add(tipOffset);
    },
    []
  );

  // Cleanup
  useEffect(() => {
    return () => {
      hapticTimeoutsRef.current.forEach(clearTimeout);
    };
  }, []);

  // Main update loop
  useFrame((state, delta) => {
    if (!enabled) return;

    const time = state.clock.elapsedTime;

    // Process each stick
    const processStick = (
      hand: StickHand,
      positionRef: React.MutableRefObject<THREE.Vector3>,
      rotationRef: React.MutableRefObject<THREE.Quaternion>,
      tipPositionRef: React.MutableRefObject<THREE.Vector3>,
      velocityRef: React.MutableRefObject<number>,
      lastPositionRef: React.MutableRefObject<THREE.Vector3>,
      velocityHistoryRef: React.MutableRefObject<number[]>,
      lastRotationRef: React.MutableRefObject<THREE.Quaternion>,
      angularVelocityRef: React.MutableRefObject<number>,
      grabbedRef: React.MutableRefObject<boolean>,
      setStick: React.Dispatch<React.SetStateAction<DrumstickState>>,
      restOffset: THREE.Vector3,
      restRotation: THREE.Quaternion
    ) => {
      const controllerPos = getControllerPosition(hand);
      const controllerRot = getControllerRotation(hand);
      const gripping = isGripping(hand);
      const wasGrabbed = grabbedRef.current;

      // Calculate rest position
      const restPosition = restOffset.clone()
        .applyQuaternion(camera.quaternion)
        .add(camera.position);

      // Handle grab state changes
      if (!wasGrabbed && gripping && controllerPos) {
        // Check if close enough to grab
        const distToStick = controllerPos.distanceTo(positionRef.current);
        if (distToStick < grabRadius) {
          grabbedRef.current = true;
          triggerHaptic(hand, DRUM_HAPTIC_PATTERNS.grab);
          onGrabChange?.(hand, true);
        }
      } else if (wasGrabbed && !gripping) {
        // Release
        grabbedRef.current = false;
        triggerHaptic(hand, DRUM_HAPTIC_PATTERNS.release);
        onGrabChange?.(hand, false);
      }

      const isGrabbed = grabbedRef.current;

      // Calculate target position and rotation
      let targetPosition: THREE.Vector3;
      let targetRotation: THREE.Quaternion;

      if (isGrabbed && controllerPos && controllerRot) {
        // Follow controller with offset for grip (hold by the end/butt)
        // Hand should be at (Length/2 - gripOffset)
        // So we shift stick center by -(Length/2 - gripOffset)
        const gripDistFromCenter = DRUMSTICK_DIMENSIONS.length / 2 - DRUMSTICK_DIMENSIONS.gripOffset;
        const gripOffset = new THREE.Vector3(0, 0, -gripDistFromCenter);
        gripOffset.applyQuaternion(controllerRot);
        targetPosition = controllerPos.clone().add(gripOffset);

        // Apply a rotation offset so stick points forward from controller
        const stickRotOffset = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(-Math.PI * 0.4, 0, 0) // Angle down slightly
        );
        targetRotation = controllerRot.clone().multiply(stickRotOffset);
      } else if (xrSession) {
        // In XR but not grabbed - float at rest position
        targetPosition = restPosition;
        targetRotation = restRotation.clone();
      } else {
        // Desktop mode - stay at rest
        targetPosition = restPosition;
        targetRotation = restRotation.clone();
      }

      // Smooth position/rotation update
      const lerpFactor = isGrabbed ? 0.85 : 0.25;
      positionRef.current.lerp(targetPosition, lerpFactor);
      rotationRef.current.slerp(targetRotation, lerpFactor);

      // Calculate tip position
      tipPositionRef.current.copy(calculateTipPosition(positionRef.current, rotationRef.current));

      // Calculate velocity (smoothed)
      const velocity = positionRef.current.distanceTo(lastPositionRef.current) / Math.max(delta, 0.001);
      velocityHistoryRef.current.push(velocity);
      if (velocityHistoryRef.current.length > 6) {
        velocityHistoryRef.current.shift();
      }
      const avgVelocity = velocityHistoryRef.current.reduce((a, b) => a + b, 0) / velocityHistoryRef.current.length;
      velocityRef.current = avgVelocity;

      // Calculate angular velocity
      const angleDiff = rotationRef.current.angleTo(lastRotationRef.current);
      angularVelocityRef.current = angleDiff / Math.max(delta, 0.001);

      // Store for next frame
      lastPositionRef.current.copy(positionRef.current);
      lastRotationRef.current.copy(rotationRef.current);

      // Update state
      setStick({
        hand,
        isGrabbed,
        position: positionRef.current.clone(),
        rotation: rotationRef.current.clone(),
        tipPosition: tipPositionRef.current.clone(),
        velocity: avgVelocity,
        angularVelocity: angularVelocityRef.current,
        isInContactWithDrum: false, // Will be set by collision detection
        lastHitTime: 0, // Will be set by hit detection
      });
    };

    // Process left stick
    processStick(
      'left',
      leftPositionRef,
      leftRotationRef,
      leftTipPositionRef,
      leftVelocityRef,
      leftLastPositionRef,
      leftVelocityHistoryRef,
      leftLastRotationRef,
      leftAngularVelocityRef,
      leftGrabbedRef,
      setLeftStick,
      LEFT_REST_OFFSET,
      LEFT_REST_ROTATION
    );

    // Process right stick
    processStick(
      'right',
      rightPositionRef,
      rightRotationRef,
      rightTipPositionRef,
      rightVelocityRef,
      rightLastPositionRef,
      rightVelocityHistoryRef,
      rightLastRotationRef,
      rightAngularVelocityRef,
      rightGrabbedRef,
      setRightStick,
      RIGHT_REST_OFFSET,
      RIGHT_REST_ROTATION
    );
  });

  // Memoize ref objects
  const leftRefs = useMemo(() => ({
    position: leftPositionRef,
    rotation: leftRotationRef,
    tipPosition: leftTipPositionRef,
    velocity: leftVelocityRef,
  }), []);

  const rightRefs = useMemo(() => ({
    position: rightPositionRef,
    rotation: rightRotationRef,
    tipPosition: rightTipPositionRef,
    velocity: rightVelocityRef,
  }), []);

  return {
    leftStick,
    rightStick,
    leftRefs,
    rightRefs,
    triggerHaptic,
    releaseStick,
  };
}

export default useDrumstickGrab;

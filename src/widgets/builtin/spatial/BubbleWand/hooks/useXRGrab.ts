/**
 * BubbleWand Widget - XR Grab Hook
 *
 * Handles grabbing the bubble wand with XR controllers.
 * Features:
 * - Squeeze/grip button detection
 * - Hand proximity detection
 * - Haptic feedback on grab/release
 * - Smooth position tracking
 */

import { useRef, useCallback, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { useXR, useXRInputSourceState } from '@react-three/xr';
import * as THREE from 'three';
import type { WandState, HapticSequence } from '../types';
import { BUBBLE_HAPTIC_PATTERNS } from '../types';

interface UseXRGrabOptions {
  /** Enable grabbing */
  enabled?: boolean;
  /** Enable haptic feedback */
  enableHaptics?: boolean;
  /** Grab radius (how close controller needs to be) */
  grabRadius?: number;
  /** Initial wand position (in front of user) */
  initialOffset?: THREE.Vector3;
  /** Called when grab state changes */
  onGrabChange?: (isGrabbed: boolean, hand: 'left' | 'right' | null) => void;
}

interface UseXRGrabResult {
  /** Current wand state */
  wandState: WandState;
  /** Position ref for direct access in render loop */
  positionRef: React.MutableRefObject<THREE.Vector3>;
  /** Rotation ref for direct access in render loop */
  rotationRef: React.MutableRefObject<THREE.Quaternion>;
  /** Velocity ref */
  velocityRef: React.MutableRefObject<number>;
  /** Trigger haptic on specific hand */
  triggerHaptic: (hand: 'left' | 'right', pattern: HapticSequence) => void;
}

// Default offset positions wand in front of user
const DEFAULT_OFFSET = new THREE.Vector3(0.15, -0.15, -0.35);

export function useXRGrab(options: UseXRGrabOptions = {}): UseXRGrabResult {
  const {
    enabled = true,
    enableHaptics = true,
    grabRadius = 0.12,
    initialOffset = DEFAULT_OFFSET,
    onGrabChange,
  } = options;

  // XR state
  const xrSession = useXR((state) => state.session);
  const leftController = useXRInputSourceState('controller', 'left');
  const rightController = useXRInputSourceState('controller', 'right');

  // Wand state
  const [wandState, setWandState] = useState<WandState>({
    isGrabbed: false,
    grabbedHand: null,
    position: new THREE.Vector3(),
    rotation: new THREE.Quaternion(),
    velocity: 0,
    isBlowing: false,
  });

  // Refs for smooth tracking
  const positionRef = useRef(new THREE.Vector3());
  const rotationRef = useRef(new THREE.Quaternion());
  const velocityRef = useRef(0);
  const lastPositionRef = useRef(new THREE.Vector3());
  const velocityHistoryRef = useRef<number[]>([]);
  const wandRestPosition = useRef(new THREE.Vector3());

  // Haptic pattern tracking
  const hapticTimeoutsRef = useRef<NodeJS.Timeout[]>([]);

  // Get gamepad for a hand
  const getGamepad = useCallback(
    (hand: 'left' | 'right') => {
      const state = hand === 'left' ? leftController : rightController;
      return state?.inputSource?.gamepad;
    },
    [leftController, rightController]
  );

  // Get controller position
  const getControllerPosition = useCallback(
    (hand: 'left' | 'right'): THREE.Vector3 | null => {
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
    (hand: 'left' | 'right'): THREE.Quaternion | null => {
      const state = hand === 'left' ? leftController : rightController;
      if (!state?.object) return null;

      const rot = new THREE.Quaternion();
      state.object.getWorldQuaternion(rot);
      return rot;
    },
    [leftController, rightController]
  );

  // Check if squeeze/grip button is pressed
  const isSqueezing = useCallback(
    (hand: 'left' | 'right'): boolean => {
      const gamepad = getGamepad(hand);
      if (!gamepad) return false;

      // Button 1 is typically the grip/squeeze button
      // Button 0 is trigger
      const gripButton = gamepad.buttons[1];
      return gripButton?.pressed || gripButton?.value > 0.5;
    },
    [getGamepad]
  );

  // Trigger haptic feedback
  const triggerHaptic = useCallback(
    (hand: 'left' | 'right', pattern: HapticSequence) => {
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

      // Play pattern sequence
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

  // Cleanup haptic timeouts
  useEffect(() => {
    return () => {
      hapticTimeoutsRef.current.forEach(clearTimeout);
    };
  }, []);

  // Main update loop
  useFrame((state, delta) => {
    if (!enabled) return;

    const camera = state.camera;
    const time = state.clock.elapsedTime;

    // Calculate wand rest position (in front of user, slightly to the side)
    wandRestPosition.current
      .copy(initialOffset)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);

    // Check for grab input
    const leftPos = getControllerPosition('left');
    const rightPos = getControllerPosition('right');
    const leftSqueezing = isSqueezing('left');
    const rightSqueezing = isSqueezing('right');

    let currentGrabbedHand = wandState.grabbedHand;
    let isGrabbed = wandState.isGrabbed;

    // Handle grab state transitions
    if (!isGrabbed) {
      // Check if either controller is close enough and squeezing
      const currentWandPos = positionRef.current;

      if (leftSqueezing && leftPos) {
        const dist = leftPos.distanceTo(currentWandPos);
        if (dist < grabRadius) {
          isGrabbed = true;
          currentGrabbedHand = 'left';
          triggerHaptic('left', BUBBLE_HAPTIC_PATTERNS.grab);
          onGrabChange?.(true, 'left');
        }
      }

      if (!isGrabbed && rightSqueezing && rightPos) {
        const dist = rightPos.distanceTo(currentWandPos);
        if (dist < grabRadius) {
          isGrabbed = true;
          currentGrabbedHand = 'right';
          triggerHaptic('right', BUBBLE_HAPTIC_PATTERNS.grab);
          onGrabChange?.(true, 'right');
        }
      }
    } else {
      // Check if should release
      const wasSqueezing =
        currentGrabbedHand === 'left' ? leftSqueezing : rightSqueezing;

      if (!wasSqueezing) {
        if (currentGrabbedHand) {
          triggerHaptic(currentGrabbedHand, BUBBLE_HAPTIC_PATTERNS.release);
        }
        isGrabbed = false;
        currentGrabbedHand = null;
        onGrabChange?.(false, null);
      }
    }

    // Update position based on grab state
    let targetPosition: THREE.Vector3;
    let targetRotation: THREE.Quaternion;

    if (isGrabbed && currentGrabbedHand) {
      // Follow controller
      const controllerPos = getControllerPosition(currentGrabbedHand);
      const controllerRot = getControllerRotation(currentGrabbedHand);

      if (controllerPos && controllerRot) {
        targetPosition = controllerPos;
        targetRotation = controllerRot;

        // Offset wand slightly forward from controller
        const offset = new THREE.Vector3(0, 0, -0.05);
        offset.applyQuaternion(controllerRot);
        targetPosition.add(offset);
      } else {
        targetPosition = wandRestPosition.current;
        targetRotation = camera.quaternion.clone();
      }
    } else if (xrSession) {
      // In XR but not grabbed - stay at rest position
      targetPosition = wandRestPosition.current;
      targetRotation = camera.quaternion.clone();
    } else {
      // Desktop mode - follow camera
      targetPosition = wandRestPosition.current;
      targetRotation = camera.quaternion.clone();
    }

    // Smooth position update
    const lerpFactor = isGrabbed ? 0.8 : 0.3;
    positionRef.current.lerp(targetPosition, lerpFactor);
    rotationRef.current.slerp(targetRotation, lerpFactor);

    // Calculate velocity
    const velocity =
      positionRef.current.distanceTo(lastPositionRef.current) /
      Math.max(delta, 0.001);
    velocityHistoryRef.current.push(velocity);
    if (velocityHistoryRef.current.length > 8) {
      velocityHistoryRef.current.shift();
    }
    const avgVelocity =
      velocityHistoryRef.current.reduce((a, b) => a + b, 0) /
      velocityHistoryRef.current.length;
    velocityRef.current = avgVelocity;

    lastPositionRef.current.copy(positionRef.current);

    // Check for blowing (trigger button)
    let isBlowing = false;
    if (isGrabbed && currentGrabbedHand) {
      const gamepad = getGamepad(currentGrabbedHand);
      if (gamepad) {
        const triggerButton = gamepad.buttons[0];
        isBlowing = triggerButton?.pressed || triggerButton?.value > 0.5;
      }
    }

    // Update state
    setWandState({
      isGrabbed,
      grabbedHand: currentGrabbedHand,
      position: positionRef.current.clone(),
      rotation: rotationRef.current.clone(),
      velocity: avgVelocity,
      isBlowing,
    });
  });

  return {
    wandState,
    positionRef,
    rotationRef,
    velocityRef,
    triggerHaptic,
  };
}

export default useXRGrab;

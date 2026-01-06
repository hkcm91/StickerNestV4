/**
 * StickerNest - Bubble Wand Widget
 *
 * A fun VR widget that lets you grab a bubble wand and create
 * beautiful, physics-simulated bubbles by waving it around!
 *
 * Features:
 * - True XR grab with squeeze button
 * - Haptic feedback on grab, release, and bubble pop
 * - Procedural bubble sounds
 * - Realistic bubble physics with floating, wobble, and collisions
 * - Iridescent soap bubble materials
 * - Pop particles when bubbles burst
 * - Spawns directly in front of user for easy grabbing
 *
 * Controls:
 * - Squeeze/Grip to grab the wand
 * - Wave wand to create bubbles (faster = more, slower = bigger)
 * - Touch bubbles with your other hand to pop them
 * - Trigger button for extra blow effect
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR, useXRInputSourceState } from '@react-three/xr';
import * as THREE from 'three';

// Types
import type { Bubble, PopParticle, BubbleWandProps, BubblePhysicsConfig } from './types';
import {
  DEFAULT_MAX_BUBBLES,
  DEFAULT_BUBBLE_LIFETIME,
  BUBBLE_HAPTIC_PATTERNS,
  MIN_SPAWN_VELOCITY,
} from './types';

// Components
import { BubbleBatch } from './components/Bubble3D';
import { BubbleWandModel } from './components/BubbleWandModel';
import { PopParticles } from './components/PopParticles';

// Hooks
import { useXRGrab } from './hooks/useXRGrab';

// Physics
import {
  createBubble,
  updateBubble,
  processBubbleCollisions,
  createPopParticles,
  updatePopParticle,
  calculateSpawnCount,
  mergePhysicsConfig,
} from './physics';

// Audio
import { BubbleSounds } from './audio';

// ============================================================================
// Main Component
// ============================================================================

export function BubbleWand3D({
  preferredHand = 'right',
  maxBubbles = DEFAULT_MAX_BUBBLES,
  spawnRateMultiplier = 1.5,
  sizeMultiplier = 1,
  enableParticles = true,
  bubbleLifetime = DEFAULT_BUBBLE_LIFETIME,
  wandColor = '#ff69b4',
  enableHaptics = true,
  enableSounds = true,
  volume = 0.5,
  physicsConfig,
  onBubblePop,
  onBubbleSpawn,
  onGrabChange,
}: BubbleWandProps) {
  const { camera } = useThree();
  const xrSession = useXR((state) => state.session);

  // Controller states for hand collision detection
  const leftController = useXRInputSourceState('controller', 'left');
  const rightController = useXRInputSourceState('controller', 'right');

  // Merge physics config
  const physics = useRef<BubblePhysicsConfig>(mergePhysicsConfig(physicsConfig));

  // Bubble and particle state
  const [bubbles, setBubbles] = useState<Bubble[]>([]);
  const [popParticles, setPopParticles] = useState<PopParticle[]>([]);

  // Spawn tracking
  const lastSpawnTimeRef = useRef(0);
  const spawnAccumulatorRef = useRef(0);

  // XR Grab hook with haptics
  const {
    wandState,
    positionRef,
    rotationRef,
    velocityRef,
    triggerHaptic,
  } = useXRGrab({
    enabled: true,
    enableHaptics,
    grabRadius: 0.15,
    onGrabChange: (isGrabbed, hand) => {
      if (enableSounds) {
        if (isGrabbed) {
          BubbleSounds.grab();
        } else {
          BubbleSounds.release();
        }
      }
      onGrabChange?.(isGrabbed, hand);
    },
  });

  // Initialize audio
  useEffect(() => {
    if (enableSounds) {
      BubbleSounds.init();
      BubbleSounds.setVolume(volume);
      BubbleSounds.setEnabled(true);
      BubbleSounds.startAmbient();
    }

    return () => {
      BubbleSounds.stopAmbient();
    };
  }, [enableSounds, volume]);

  // Update ambient sound based on bubble count
  useEffect(() => {
    if (enableSounds) {
      BubbleSounds.updateAmbient(bubbles.length);
    }
  }, [bubbles.length, enableSounds]);

  // Pop a bubble
  const popBubble = useCallback(
    (id: string) => {
      setBubbles((prev) => {
        const bubble = prev.find((b) => b.id === id);
        if (!bubble || bubble.popped) return prev;

        // Create pop particles
        if (enableParticles) {
          const particles = createPopParticles(bubble);
          setPopParticles((p) => [...p, ...particles]);
        }

        // Play pop sound
        if (enableSounds) {
          BubbleSounds.pop(bubble.radius);
        }

        // Trigger haptic on both hands (satisfying feedback)
        if (enableHaptics) {
          triggerHaptic('left', BUBBLE_HAPTIC_PATTERNS.pop);
          triggerHaptic('right', BUBBLE_HAPTIC_PATTERNS.pop);
        }

        onBubblePop?.(bubble);

        // Mark as popped (will be filtered out next frame)
        return prev.map((b) =>
          b.id === id ? { ...b, popped: true, popTime: Date.now() } : b
        );
      });
    },
    [enableParticles, enableSounds, enableHaptics, triggerHaptic, onBubblePop]
  );

  // Main physics loop
  useFrame((state, delta) => {
    const time = state.clock.elapsedTime;
    const velocity = velocityRef.current;
    const wandPos = positionRef.current;
    const wandRot = rotationRef.current;

    // Get hand positions for bubble collision
    let leftHandPos: THREE.Vector3 | undefined;
    let rightHandPos: THREE.Vector3 | undefined;

    if (leftController?.object) {
      leftHandPos = new THREE.Vector3();
      leftController.object.getWorldPosition(leftHandPos);
    }
    if (rightController?.object) {
      rightHandPos = new THREE.Vector3();
      rightController.object.getWorldPosition(rightHandPos);
    }

    // === Spawn bubbles based on wand velocity ===
    const canSpawn = wandState.isGrabbed || !xrSession; // Can spawn when grabbed or in desktop mode

    if (canSpawn && velocity > MIN_SPAWN_VELOCITY) {
      const spawnCount = calculateSpawnCount(velocity, spawnRateMultiplier, delta);

      // Extra bubbles when pressing trigger (blowing)
      const blowBonus = wandState.isBlowing ? 2 : 0;
      const totalSpawns = spawnCount + blowBonus;

      if (totalSpawns > 0 && bubbles.length < maxBubbles) {
        const newBubbles: Bubble[] = [];

        for (let i = 0; i < totalSpawns; i++) {
          // Spawn position at wand ring (forward from grip)
          const spawnOffset = new THREE.Vector3(0, 0, -0.07);
          spawnOffset.applyQuaternion(wandRot);
          const spawnPos = wandPos.clone().add(spawnOffset);

          const bubble = createBubble(
            spawnPos,
            velocity,
            bubbleLifetime,
            sizeMultiplier
          );

          newBubbles.push(bubble);
          onBubbleSpawn?.(bubble);

          // Play spawn sound (rate limited)
          if (enableSounds && i === 0) {
            BubbleSounds.spawn(bubble.radius);
          }

          // Small haptic per spawn
          if (enableHaptics && wandState.grabbedHand && i === 0) {
            triggerHaptic(wandState.grabbedHand, BUBBLE_HAPTIC_PATTERNS.spawn);
          }
        }

        setBubbles((prev) => {
          const combined = [...prev, ...newBubbles];
          return combined.slice(-maxBubbles);
        });
      }

      // Play swoosh sound for fast movement
      if (enableSounds && velocity > 0.5) {
        BubbleSounds.swoosh(velocity);
      }
    }

    // === Update bubble physics ===
    setBubbles((prev) => {
      // Update each bubble
      const updated = prev.filter((bubble) => {
        if (bubble.popped) return false;

        // Check collision with hands
        let handPos: THREE.Vector3 | undefined;
        if (leftHandPos && wandState.grabbedHand !== 'left') {
          handPos = leftHandPos;
        } else if (rightHandPos && wandState.grabbedHand !== 'right') {
          handPos = rightHandPos;
        }

        const shouldKeep = updateBubble(
          bubble,
          delta,
          time,
          physics.current,
          prev,
          handPos
        );

        if (!shouldKeep) {
          // Bubble expired or hit boundary - pop without effect
          return false;
        }

        // Check if hand touched bubble
        if (handPos) {
          const dist = bubble.position.distanceTo(handPos);
          if (dist < bubble.radius + 0.06) {
            popBubble(bubble.id);
            return false;
          }
        }

        return true;
      });

      // Process bubble-bubble collisions
      const collisionPops = processBubbleCollisions(updated, physics.current);
      if (collisionPops.length > 0) {
        collisionPops.forEach((id) => {
          const bubble = updated.find((b) => b.id === id);
          if (bubble && enableParticles) {
            setPopParticles((p) => [...p, ...createPopParticles(bubble)]);
          }
          if (enableSounds && bubble) {
            BubbleSounds.pop(bubble.radius);
          }
        });

        return updated.filter((b) => !collisionPops.includes(b.id));
      }

      return updated;
    });

    // === Update pop particles ===
    setPopParticles((prev) =>
      prev.filter((particle) => updatePopParticle(particle, delta))
    );
  });

  // Calculate if controller is close enough to grab wand
  const canGrab = useCallback(() => {
    if (wandState.isGrabbed) return false;

    const checkHand = (controller: ReturnType<typeof useXRInputSourceState>) => {
      // Check if controller has an object property (XRControllerState type)
      const controllerObj = controller && 'object' in controller ? controller.object : null;
      if (!controllerObj) return false;
      const pos = new THREE.Vector3();
      controllerObj.getWorldPosition(pos);
      return pos.distanceTo(positionRef.current) < 0.15;
    };

    return checkHand(leftController) || checkHand(rightController);
  }, [wandState.isGrabbed, leftController, rightController, positionRef]);

  return (
    <group name="bubble-wand-widget">
      {/* The wand model */}
      <BubbleWandModel
        position={positionRef.current}
        rotation={rotationRef.current}
        color={wandColor}
        isActive={velocityRef.current > MIN_SPAWN_VELOCITY}
        isGrabbed={wandState.isGrabbed}
        canGrab={canGrab()}
      />

      {/* All bubbles */}
      <BubbleBatch bubbles={bubbles} onPop={popBubble} />

      {/* Pop particles */}
      {enableParticles && <PopParticles particles={popParticles} />}
    </group>
  );
}

export default BubbleWand3D;

/**
 * FrisbeeGolfGame - Main VR Disc Golf Game Controller
 *
 * Coordinates all game systems:
 * - Game state management
 * - Disc physics simulation
 * - Throw detection and response
 * - Basket collision handling
 * - Score tracking
 * - Haptic feedback
 *
 * All components are native Three.js - works in VR!
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Local imports
import { Disc } from './Disc';
import { DiscBasket } from './DiscBasket';
import { ScoreCard } from './ScoreCard';
import { CourseHole } from './CourseHole';
import { ThrowController } from './ThrowController';
import { DiscGolfSounds, initDiscGolfAudio } from './sounds';
import { updateDiscPhysics, initializeThrow, distanceToTarget, isInCatchingZone } from './discPhysics';
import { useXRHaptics } from '../../xr/widget-handles/hooks/useXRHaptics';

import {
  type GameState,
  type GamePhase,
  type DiscData,
  type DiscConfig,
  type ThrowData,
  type HoleConfig,
  type GrabState,
  type BasketCollision,
  createInitialGameState,
  createDiscData,
  createGrabState,
  DEFAULT_COURSE,
  DEFAULT_PHYSICS_CONFIG,
  DISC_HAPTIC_PATTERNS,
} from './types';

// ============================================================================
// Types
// ============================================================================

export interface FrisbeeGolfGameProps {
  /** Enable the game */
  enabled?: boolean;
  /** Position in world space */
  position?: [number, number, number];
  /** Callback when game completes */
  onGameComplete?: (totalScore: number, relativeToPar: number) => void;
}

// ============================================================================
// Main Component
// ============================================================================

export function FrisbeeGolfGame({
  enabled = true,
  position = [0, 0, 0],
  onGameComplete,
}: FrisbeeGolfGameProps) {
  // Haptics
  const { triggerHaptic, triggerPattern, isEnabled: hapticsEnabled } = useXRHaptics();

  // Game state
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(DEFAULT_COURSE)
  );

  // Grab state for throw controller
  const [grabState, setGrabState] = useState<GrabState>(() => createGrabState());

  // Held disc position (updated by throw controller)
  const [heldPosition, setHeldPosition] = useState<THREE.Vector3 | null>(null);
  const [heldRotation, setHeldRotation] = useState<THREE.Quaternion | null>(null);

  // Refs for physics update
  const physicsTimerRef = useRef<number>(0);
  const lastPhysicsUpdate = useRef<number>(Date.now());

  // Current hole config
  const currentHoleConfig = useMemo(() => {
    return DEFAULT_COURSE.holes[gameState.currentHole - 1] || DEFAULT_COURSE.holes[0];
  }, [gameState.currentHole]);

  // Distance to basket
  const distanceToBasket = useMemo(() => {
    if (!gameState.activeDisc) {
      return currentHoleConfig.distance;
    }
    return distanceToTarget(gameState.activeDisc.flight.position, currentHoleConfig.basket.position);
  }, [gameState.activeDisc, currentHoleConfig]);

  // Initialize audio
  useEffect(() => {
    initDiscGolfAudio();
  }, []);

  // Mount logging
  useEffect(() => {
    console.log('[FrisbeeGolfGame] MOUNTED at position:', position);
    return () => {
      console.log('[FrisbeeGolfGame] UNMOUNTED');
    };
  }, [position]);

  // ============================================================================
  // Game Actions
  // ============================================================================

  /**
   * Start a new round
   */
  const handleStart = useCallback(() => {
    setGameState((prev) => ({
      ...createInitialGameState(DEFAULT_COURSE),
      selectedDisc: prev.selectedDisc,
      phase: 'playing',
    }));
    setGrabState(createGrabState());
    DiscGolfSounds.click();

    if (hapticsEnabled) {
      triggerHaptic('both', 0.5, 50);
    }
  }, [hapticsEnabled, triggerHaptic]);

  /**
   * Reset game to menu
   */
  const handleReset = useCallback(() => {
    setGameState((prev) => ({
      ...createInitialGameState(DEFAULT_COURSE),
      selectedDisc: prev.selectedDisc,
    }));
    setGrabState(createGrabState());
    DiscGolfSounds.click();
  }, []);

  /**
   * Advance to next hole
   */
  const handleNextHole = useCallback(() => {
    setGameState((prev) => {
      const nextHole = prev.currentHole + 1;

      if (nextHole > prev.totalHoles) {
        // Game complete
        onGameComplete?.(prev.totalStrokes, prev.totalRelativeToPar);
        return { ...prev, phase: 'complete' };
      }

      return {
        ...prev,
        currentHole: nextHole,
        currentStrokes: 0,
        activeDisc: null,
        phase: 'playing',
      };
    });

    setGrabState(createGrabState());
    DiscGolfSounds.click();
  }, [onGameComplete]);

  /**
   * Select a disc
   */
  const handleDiscSelect = useCallback((disc: DiscConfig) => {
    setGameState((prev) => ({ ...prev, selectedDisc: disc }));
    DiscGolfSounds.click();
  }, []);

  // ============================================================================
  // Throw Handling
  // ============================================================================

  /**
   * Handle disc grab
   */
  const handleGrab = useCallback((hand: 'left' | 'right', position: THREE.Vector3) => {
    if (gameState.phase !== 'playing') return;

    setGrabState({
      isGrabbed: true,
      hand,
      grabTime: Date.now(),
      positionHistory: [{ position: position.clone(), time: Date.now() }],
      rotationHistory: [],
    });

    // Create disc if none exists
    if (!gameState.activeDisc) {
      const teePos = currentHoleConfig.teePosition.clone();
      teePos.y = 1.2; // Hand height

      setGameState((prev) => ({
        ...prev,
        activeDisc: createDiscData(prev.selectedDisc, teePos, prev.currentStrokes + 1),
        phase: 'throwing',
      }));
    }

    if (hapticsEnabled) {
      triggerHaptic(hand, DISC_HAPTIC_PATTERNS.grab.intensity, DISC_HAPTIC_PATTERNS.grab.duration);
    }
  }, [gameState.phase, gameState.activeDisc, currentHoleConfig, hapticsEnabled, triggerHaptic]);

  /**
   * Handle throw release
   */
  const handleThrow = useCallback((throwData: ThrowData) => {
    if (!grabState.isGrabbed || !gameState.activeDisc) return;

    // Initialize disc flight from throw
    const flightState = initializeThrow(throwData, gameState.activeDisc.config);

    setGameState((prev) => ({
      ...prev,
      currentStrokes: prev.currentStrokes + 1,
      phase: 'flying',
      activeDisc: prev.activeDisc
        ? {
            ...prev.activeDisc,
            flight: flightState,
          }
        : null,
    }));

    setGrabState(createGrabState());

    // Sound and haptics
    const power = Math.min(1, throwData.velocity.length() / 20);
    DiscGolfSounds.throw(power);

    if (hapticsEnabled && grabState.hand) {
      triggerHaptic(
        grabState.hand,
        DISC_HAPTIC_PATTERNS.release.intensity * power,
        DISC_HAPTIC_PATTERNS.release.duration
      );
    }
  }, [grabState, gameState.activeDisc, hapticsEnabled, triggerHaptic]);

  /**
   * Update held disc position
   */
  const handleHeldPositionUpdate = useCallback((position: THREE.Vector3, rotation: THREE.Quaternion) => {
    setHeldPosition(position.clone());
    setHeldRotation(rotation.clone());
  }, []);

  /**
   * Handle haptic feedback
   */
  const handleHaptic = useCallback((hand: 'left' | 'right', intensity: number, duration: number) => {
    if (hapticsEnabled) {
      triggerHaptic(hand, intensity, duration);
    }
  }, [hapticsEnabled, triggerHaptic]);

  // ============================================================================
  // Basket Collision
  // ============================================================================

  /**
   * Handle disc entering basket zone
   */
  const handleBasketCollision = useCallback((collision: BasketCollision) => {
    if (gameState.phase !== 'flying') return;

    if (collision.hitType === 'chains') {
      DiscGolfSounds.chains(0.8);

      if (hapticsEnabled) {
        triggerHaptic('both', DISC_HAPTIC_PATTERNS.chainHit.intensity, DISC_HAPTIC_PATTERNS.chainHit.duration);
      }
    }

    if (collision.caught) {
      // Disc caught in basket - hole complete!
      const strokes = gameState.currentStrokes;
      const par = currentHoleConfig.par;
      const relativeToPar = strokes - par;

      // Ace check (hole in one)
      if (strokes === 1) {
        DiscGolfSounds.ace();
        if (hapticsEnabled) {
          triggerPattern('both', DISC_HAPTIC_PATTERNS.ace);
        }
      } else {
        DiscGolfSounds.score();
        if (hapticsEnabled) {
          triggerHaptic('both', DISC_HAPTIC_PATTERNS.basketCatch.intensity, DISC_HAPTIC_PATTERNS.basketCatch.duration);
        }
      }

      setGameState((prev) => ({
        ...prev,
        phase: 'scored',
        totalRelativeToPar: prev.totalRelativeToPar + relativeToPar,
        holeScores: [
          ...prev.holeScores,
          {
            holeNumber: prev.currentHole,
            par,
            strokes,
            relativeToPar,
          },
        ],
      }));
    }
  }, [gameState.phase, gameState.currentStrokes, currentHoleConfig, hapticsEnabled, triggerHaptic, triggerPattern]);

  // ============================================================================
  // Physics Update
  // ============================================================================

  useFrame((_, delta) => {
    if (!enabled || gameState.phase !== 'flying' || !gameState.activeDisc) return;

    // Update disc physics
    const result = updateDiscPhysics(
      gameState.activeDisc.flight,
      gameState.activeDisc.config,
      delta,
      DEFAULT_PHYSICS_CONFIG
    );

    // Update game state with new flight state
    setGameState((prev) => ({
      ...prev,
      activeDisc: prev.activeDisc
        ? {
            ...prev.activeDisc,
            flight: result.flightState,
          }
        : null,
    }));

    // Handle ground hit
    if (result.groundHit) {
      DiscGolfSounds.land(0.5);

      if (hapticsEnabled) {
        triggerHaptic('both', DISC_HAPTIC_PATTERNS.groundHit.intensity, DISC_HAPTIC_PATTERNS.groundHit.duration);
      }
    }

    // Handle disc stopped
    if (result.stopped) {
      // Disc has come to rest - return to playing state for next throw
      setGameState((prev) => ({
        ...prev,
        phase: 'playing',
      }));
    }

    // Check basket collision
    if (gameState.activeDisc) {
      const inCatchZone = isInCatchingZone(
        result.flightState.position,
        currentHoleConfig.basket.position,
        currentHoleConfig.basket.height,
        currentHoleConfig.basket.catchRadius
      );

      if (inCatchZone && result.flightState.velocity.length() < 8) {
        handleBasketCollision({
          hitType: 'chains',
          hitPoint: result.flightState.position.clone(),
          caught: true,
        });
      }
    }
  });

  // ============================================================================
  // Render
  // ============================================================================

  if (!enabled) return null;

  const isPlaying = gameState.phase === 'playing' || gameState.phase === 'throwing';
  const isFlying = gameState.phase === 'flying';

  return (
    <group name="frisbee-golf-game" position={position}>
      {/* Course environment */}
      <CourseHole hole={currentHoleConfig} />

      {/* Disc basket */}
      <DiscBasket
        config={currentHoleConfig.basket}
        position={[
          currentHoleConfig.basket.position.x,
          currentHoleConfig.basket.position.y,
          currentHoleConfig.basket.position.z,
        ]}
        hitDetectionEnabled={isFlying}
        discPosition={gameState.activeDisc?.flight.position}
        discVelocity={gameState.activeDisc?.flight.velocity}
        onDiscEnter={handleBasketCollision}
      />

      {/* Active disc */}
      {gameState.activeDisc && (
        <Disc
          data={gameState.activeDisc}
          isHeld={grabState.isGrabbed}
          heldPosition={heldPosition || undefined}
          heldRotation={heldRotation || undefined}
          onGrab={(id, hand) => handleGrab(hand, heldPosition || currentHoleConfig.teePosition)}
        />
      )}

      {/* Score card UI */}
      <ScoreCard
        position={[-1, 1.6, -0.5]}
        gameState={gameState}
        currentHole={currentHoleConfig}
        distanceToBasket={distanceToBasket}
        onStart={handleStart}
        onReset={handleReset}
        onNextHole={handleNextHole}
        onDiscSelect={handleDiscSelect}
      />

      {/* Throw controller (handles input) */}
      <ThrowController
        enabled={isPlaying}
        grabState={grabState}
        onGrab={handleGrab}
        onThrow={handleThrow}
        onHeldPositionUpdate={handleHeldPositionUpdate}
        onHaptic={handleHaptic}
      />

      {/* Tee position indicator (when ready to throw) */}
      {isPlaying && !gameState.activeDisc && (
        <group position={[
          currentHoleConfig.teePosition.x,
          currentHoleConfig.teePosition.y + 1.2,
          currentHoleConfig.teePosition.z,
        ]}>
          <mesh>
            <sphereGeometry args={[0.05, 16, 16]} />
            <meshBasicMaterial color="#8b5cf6" transparent opacity={0.5} />
          </mesh>
          <pointLight color="#8b5cf6" intensity={0.3} distance={0.5} />
        </group>
      )}

      {/* Distance line (when flying) */}
      {isFlying && gameState.activeDisc && (
        <line>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={2}
              array={new Float32Array([
                gameState.activeDisc.flight.position.x,
                0.1,
                gameState.activeDisc.flight.position.z,
                currentHoleConfig.basket.position.x,
                0.1,
                currentHoleConfig.basket.position.z,
              ])}
              itemSize={3}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#8b5cf6" transparent opacity={0.3} />
        </line>
      )}
    </group>
  );
}

export default FrisbeeGolfGame;

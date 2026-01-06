/**
 * VRShooterGame - Enhanced Multi-widget VR Shooting Game
 *
 * Features:
 * - Multiple target types (Standard, Fast, Tank, Moving, Bonus, Penalty, Balloon)
 * - Dart projectile system with physics
 * - Difficulty system (Easy, Medium, Hard, Progressive)
 * - Combo/multiplier scoring
 * - Haptic feedback via useXRHaptics
 * - Procedural sound effects via GameAudio
 * - Visual effects and polish
 *
 * All widgets are native Three.js - works in VR!
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useXRHaptics } from '../../xr/widget-handles/hooks/useXRHaptics';
import { GameSounds, initGameAudio } from '../../../../utils/gameAudio';

// Local imports from multi-file widget structure
import { VRTarget } from './VRTarget';
import { VRBalloon } from './VRBalloon';
import { VRScoreBoard } from './VRScoreBoard';
import { VRGun } from './VRGun';
import { DartManager } from './VRDart';
import {
  type TargetType,
  type Difficulty,
  type GameState,
  type TargetData,
  type DartData,
  TARGET_CONFIGS,
  DIFFICULTY_SETTINGS,
  createInitialGameState,
} from './types';

// ============================================================================
// Main Game Component
// ============================================================================

export interface VRShooterGameProps {
  enabled?: boolean;
  initialDifficulty?: Difficulty;
  onGameEnd?: (score: number, stats: { hits: number; misses: number; maxCombo: number }) => void;
  /** 3D world position for the game instance (default: origin) */
  position?: [number, number, number];
}

export function VRShooterGame({
  enabled = true,
  initialDifficulty = 'medium',
  onGameEnd,
  position = [0, 0, 0],
}: VRShooterGameProps) {
  // Haptics
  const { triggerHaptic, triggerPreset, isEnabled: hapticsEnabled } = useXRHaptics();

  // Game state
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(initialDifficulty)
  );

  const [targets, setTargets] = useState<TargetData[]>([]);
  const [darts, setDarts] = useState<DartData[]>([]);

  const lastHitTime = useRef<number>(0);
  const comboTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const timerWarningPlayed = useRef<Set<number>>(new Set());

  // Get current difficulty settings with wave scaling for progressive mode
  const difficultySettings = useMemo(() => {
    const base = DIFFICULTY_SETTINGS[gameState.difficulty];
    if (gameState.difficulty === 'progressive') {
      const waveMultiplier = 1 + (gameState.wave - 1) * 0.15;
      return {
        ...base,
        targetCount: Math.min(10, base.targetCount + Math.floor(gameState.wave / 2)),
        speedMultiplier: base.speedMultiplier * waveMultiplier,
        sizeMultiplier: Math.max(0.6, base.sizeMultiplier - (gameState.wave - 1) * 0.05),
      };
    }
    return base;
  }, [gameState.difficulty, gameState.wave]);

  // Track mount/unmount for debugging widget lifecycle issues
  useEffect(() => {
    console.log('[VRShooterGame] MOUNTED at position:', position);
    return () => {
      console.log('[VRShooterGame] UNMOUNTED from position:', position);
    };
  }, [position]);

  // Initialize audio on mount
  useEffect(() => {
    initGameAudio();
  }, []);

  // Generate random target position
  const generateTargetPosition = useCallback((): [number, number, number] => {
    const x = (Math.random() - 0.5) * 4;
    const y = 1 + Math.random() * 1.5;
    const z = -2 - Math.random() * 3;
    return [x, y, z];
  }, []);

  // Select target type based on spawn chances
  const selectTargetType = useCallback((): TargetType => {
    const roll = Math.random();
    let cumulative = 0;

    // Include balloon in spawn rotation
    const types: TargetType[] = ['bonus', 'penalty', 'balloon', 'fast', 'tank', 'moving', 'standard'];
    for (const type of types) {
      cumulative += TARGET_CONFIGS[type].spawnChance * difficultySettings.bonusFrequency;
      if (roll < cumulative) return type;
    }
    return 'standard';
  }, [difficultySettings.bonusFrequency]);

  // Initialize targets
  const initTargets = useCallback(() => {
    const newTargets: TargetData[] = Array.from({ length: difficultySettings.targetCount }, (_, i) => {
      const type = i === 0 ? 'standard' : selectTargetType();
      return {
        id: `target-${i}-${Date.now()}`,
        type,
        position: generateTargetPosition(),
        spawnTime: Date.now(),
        colorVariant: type === 'balloon' ? Math.floor(Math.random() * 6) : undefined,
      };
    });
    setTargets(newTargets);
  }, [difficultySettings.targetCount, generateTargetPosition, selectTargetType]);

  // Start game
  const handleStart = useCallback(() => {
    const settings = DIFFICULTY_SETTINGS[gameState.difficulty];
    setGameState({
      ...createInitialGameState(gameState.difficulty),
      isPlaying: true,
      timeLeft: settings.gameDuration,
    });
    setDarts([]);
    timerWarningPlayed.current.clear();
    initTargets();
    GameSounds.gameStart();
    if (hapticsEnabled) {
      triggerPreset('both', 'grab');
    }
  }, [gameState.difficulty, initTargets, hapticsEnabled, triggerPreset]);

  // Reset game
  const handleReset = useCallback(() => {
    setGameState(createInitialGameState(gameState.difficulty));
    setTargets([]);
    setDarts([]);
    if (comboTimeoutRef.current) {
      clearTimeout(comboTimeoutRef.current);
    }
  }, [gameState.difficulty]);

  // Change difficulty
  const handleDifficultyChange = useCallback((newDifficulty: Difficulty) => {
    setGameState((prev) => ({
      ...prev,
      difficulty: newDifficulty,
      timeLeft: DIFFICULTY_SETTINGS[newDifficulty].gameDuration,
    }));
  }, []);

  // Reset combo timeout
  const resetComboTimeout = useCallback(() => {
    if (comboTimeoutRef.current) {
      clearTimeout(comboTimeoutRef.current);
    }
    comboTimeoutRef.current = setTimeout(() => {
      setGameState((prev) => ({
        ...prev,
        combo: 0,
        multiplier: 1,
      }));
    }, 2000);
  }, []);

  // Handle target hit
  const handleTargetHit = useCallback((id: string, basePoints: number, targetType: TargetType) => {
    const now = Date.now();
    const timeSinceLastHit = now - lastHitTime.current;
    lastHitTime.current = now;

    // Play appropriate sound
    if (targetType === 'penalty') {
      GameSounds.penalty();
      if (hapticsEnabled) {
        triggerPreset('both', 'error');
      }
    } else if (targetType === 'balloon') {
      GameSounds.destroy(); // Pop sound
      if (hapticsEnabled) {
        triggerHaptic('both', 0.3, 50);
      }
    } else {
      GameSounds.hit(targetType === 'tank' ? 0.7 : 1);
      GameSounds.shoot();
      if (hapticsEnabled) {
        triggerHaptic('both', 0.5, 30);
      }
    }

    setGameState((prev) => {
      // Calculate combo (hits within 1.5 seconds maintain combo)
      const newCombo = timeSinceLastHit < 1500 ? prev.combo + 1 : 1;
      const newMaxCombo = Math.max(prev.maxCombo, newCombo);

      // Multiplier increases with combo
      const newMultiplier = 1 + Math.floor(newCombo / 3) * 0.5;

      // Apply multiplier to points (not for penalties)
      const points = basePoints > 0
        ? Math.round(basePoints * newMultiplier)
        : basePoints;

      // Play combo sound if combo increased
      if (newCombo > 1 && newCombo > prev.combo) {
        GameSounds.combo(newCombo);
      }

      return {
        ...prev,
        score: Math.max(0, prev.score + points),
        hits: prev.hits + 1,
        combo: newCombo,
        maxCombo: newMaxCombo,
        multiplier: newMultiplier,
      };
    });

    resetComboTimeout();
  }, [hapticsEnabled, triggerHaptic, triggerPreset, resetComboTimeout]);

  // Handle target destroyed
  const handleTargetDestroy = useCallback((id: string, targetType: TargetType) => {
    if (targetType !== 'balloon') {
      GameSounds.destroy();
    }

    if (hapticsEnabled) {
      triggerPreset('both', 'release');
    }

    setGameState((prev) => ({
      ...prev,
      targetsDestroyed: prev.targetsDestroyed + 1,
    }));

    // Respawn target at new position
    setTimeout(() => {
      const newType = selectTargetType();
      if (newType === 'bonus') {
        GameSounds.bonusAppear();
      }
      setTargets((prev) =>
        prev.map((t) =>
          t.id === id
            ? {
                id: `target-${Date.now()}-${Math.random().toString(36).slice(2)}`,
                type: newType,
                position: generateTargetPosition(),
                spawnTime: Date.now(),
                colorVariant: newType === 'balloon' ? Math.floor(Math.random() * 6) : undefined,
              }
            : t
        )
      );
    }, 800);
  }, [generateTargetPosition, selectTargetType, hapticsEnabled, triggerPreset]);

  // Handle target expiration (bonus/balloon timeout)
  const handleTargetExpire = useCallback((id: string) => {
    setTargets((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const newType = selectTargetType();
        return {
          id: `target-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          type: newType,
          position: generateTargetPosition(),
          spawnTime: Date.now(),
          colorVariant: newType === 'balloon' ? Math.floor(Math.random() * 6) : undefined,
        };
      })
    );
  }, [generateTargetPosition, selectTargetType]);

  // Handle dart expiration
  const handleDartExpire = useCallback((id: string) => {
    setDarts((prev) => prev.filter((d) => d.id !== id));
  }, []);

  // Handle miss (clicking background)
  const handleMiss = useCallback(() => {
    if (gameState.isPlaying) {
      GameSounds.miss();

      if (hapticsEnabled) {
        triggerHaptic('both', 0.2, 20);
      }

      setGameState((prev) => ({
        ...prev,
        misses: prev.misses + 1,
        combo: 0,
        multiplier: 1,
      }));
    }
  }, [gameState.isPlaying, hapticsEnabled, triggerHaptic]);

  // Game timer
  useEffect(() => {
    if (!gameState.isPlaying) return;

    const timer = setInterval(() => {
      setGameState((prev) => {
        // Timer warning sounds
        if (prev.timeLeft <= 10 && prev.timeLeft > 0 && !timerWarningPlayed.current.has(prev.timeLeft)) {
          timerWarningPlayed.current.add(prev.timeLeft);
          GameSounds.timerWarning();
        }

        if (prev.timeLeft <= 1) {
          clearInterval(timer);
          GameSounds.gameOver();
          onGameEnd?.(prev.score, {
            hits: prev.hits,
            misses: prev.misses,
            maxCombo: prev.maxCombo,
          });
          return { ...prev, timeLeft: 0, isPlaying: false };
        }

        // Progressive mode: increase wave every 15 seconds
        if (
          prev.difficulty === 'progressive' &&
          prev.timeLeft % 15 === 0 &&
          prev.timeLeft !== DIFFICULTY_SETTINGS.progressive.gameDuration
        ) {
          GameSounds.difficultyUp();
          return { ...prev, timeLeft: prev.timeLeft - 1, wave: prev.wave + 1 };
        }

        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState.isPlaying, onGameEnd]);

  if (!enabled) return null;

  // Separate targets by type for rendering
  const balloonTargets = targets.filter((t) => t.type === 'balloon');
  const regularTargets = targets.filter((t) => t.type !== 'balloon');

  return (
    <group name="vr-shooter-game" position={position}>
      {/* Enhanced Score Board */}
      <VRScoreBoard
        position={[0, 2.4, -3]}
        gameState={gameState}
        onStart={handleStart}
        onReset={handleReset}
        onDifficultyChange={handleDifficultyChange}
      />

      {/* Regular Targets */}
      {regularTargets.map((target) => (
        <VRTarget
          key={target.id}
          id={target.id}
          type={target.type}
          position={target.position}
          config={TARGET_CONFIGS[target.type]}
          speedMultiplier={difficultySettings.speedMultiplier}
          sizeMultiplier={difficultySettings.sizeMultiplier}
          onHit={handleTargetHit}
          onDestroy={handleTargetDestroy}
          onExpire={handleTargetExpire}
        />
      ))}

      {/* Balloon Targets */}
      {balloonTargets.map((target) => (
        <VRBalloon
          key={target.id}
          id={target.id}
          position={target.position}
          config={TARGET_CONFIGS.balloon}
          colorVariant={target.colorVariant}
          speedMultiplier={difficultySettings.speedMultiplier}
          sizeMultiplier={difficultySettings.sizeMultiplier}
          onHit={handleTargetHit}
          onDestroy={handleTargetDestroy}
          onExpire={handleTargetExpire}
        />
      ))}

      {/* Dart Projectiles */}
      <DartManager
        darts={darts}
        onDartExpire={handleDartExpire}
      />

      {/* Gun/Crosshair */}
      <VRGun enabled={gameState.isPlaying} laserColor="#8b5cf6" />

      {/* Miss detection plane */}
      {gameState.isPlaying && (
        <mesh
          position={[0, 1.5, -6]}
          onClick={handleMiss}
          visible={false}
        >
          <planeGeometry args={[20, 10]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
      )}
    </group>
  );
}

export default VRShooterGame;

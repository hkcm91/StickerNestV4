/**
 * VRShooterGame - Enhanced Multi-widget VR Shooting Game
 *
 * Features:
 * - Multiple target types (Standard, Fast, Tank, Moving, Bonus, Penalty)
 * - Difficulty system (Easy, Medium, Hard, Progressive)
 * - Combo/multiplier scoring
 * - Haptic feedback via useXRHaptics
 * - Procedural sound effects via GameAudio
 * - Visual effects and polish
 *
 * All widgets are native Three.js - works in VR!
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Text, RoundedBox, useCursor } from '@react-three/drei';
import * as THREE from 'three';
import { useXRHaptics } from '../xr/widget-handles/hooks/useXRHaptics';
import { GameSounds, initGameAudio } from '../../../utils/gameAudio';

// ============================================================================
// Types & Constants
// ============================================================================

export type TargetType = 'standard' | 'fast' | 'tank' | 'moving' | 'bonus' | 'penalty';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'progressive';

interface TargetConfig {
  health: number;
  size: number;
  basePoints: number;
  speed: number;
  color: string;
  glowColor: string;
  spawnChance: number;
  movePattern: 'bob' | 'sway' | 'circle' | 'zigzag' | 'none';
  lifespan?: number; // For bonus targets
}

const TARGET_CONFIGS: Record<TargetType, TargetConfig> = {
  standard: {
    health: 3,
    size: 0.3,
    basePoints: 10,
    speed: 1,
    color: '#ef4444',
    glowColor: '#fca5a5',
    spawnChance: 0.4,
    movePattern: 'bob',
  },
  fast: {
    health: 1,
    size: 0.2,
    basePoints: 25,
    speed: 3,
    color: '#22d3ee',
    glowColor: '#67e8f9',
    spawnChance: 0.2,
    movePattern: 'zigzag',
  },
  tank: {
    health: 5,
    size: 0.45,
    basePoints: 50,
    speed: 0.5,
    color: '#a855f7',
    glowColor: '#c084fc',
    spawnChance: 0.15,
    movePattern: 'sway',
  },
  moving: {
    health: 2,
    size: 0.25,
    basePoints: 30,
    speed: 2,
    color: '#f59e0b',
    glowColor: '#fbbf24',
    spawnChance: 0.15,
    movePattern: 'circle',
  },
  bonus: {
    health: 1,
    size: 0.35,
    basePoints: 100,
    speed: 1.5,
    color: '#fbbf24',
    glowColor: '#fef08a',
    spawnChance: 0.07,
    movePattern: 'bob',
    lifespan: 3000, // 3 seconds
  },
  penalty: {
    health: 1,
    size: 0.3,
    basePoints: -50,
    speed: 0.8,
    color: '#1f2937',
    glowColor: '#6b7280',
    spawnChance: 0.03,
    movePattern: 'sway',
  },
};

interface DifficultySettings {
  targetCount: number;
  gameDuration: number;
  spawnRate: number;
  speedMultiplier: number;
  sizeMultiplier: number;
  bonusFrequency: number;
}

const DIFFICULTY_SETTINGS: Record<Difficulty, DifficultySettings> = {
  easy: {
    targetCount: 4,
    gameDuration: 90,
    spawnRate: 1.5,
    speedMultiplier: 0.7,
    sizeMultiplier: 1.2,
    bonusFrequency: 1.5,
  },
  medium: {
    targetCount: 5,
    gameDuration: 60,
    spawnRate: 1,
    speedMultiplier: 1,
    sizeMultiplier: 1,
    bonusFrequency: 1,
  },
  hard: {
    targetCount: 7,
    gameDuration: 45,
    spawnRate: 0.7,
    speedMultiplier: 1.5,
    sizeMultiplier: 0.8,
    bonusFrequency: 0.7,
  },
  progressive: {
    targetCount: 4,
    gameDuration: 60,
    spawnRate: 1.2,
    speedMultiplier: 1,
    sizeMultiplier: 1,
    bonusFrequency: 1,
  },
};

interface GameState {
  score: number;
  hits: number;
  misses: number;
  targetsDestroyed: number;
  isPlaying: boolean;
  timeLeft: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  wave: number;
  difficulty: Difficulty;
}

interface TargetData {
  id: string;
  type: TargetType;
  position: [number, number, number];
  spawnTime: number;
}

// ============================================================================
// VRTarget - Enhanced Shootable Target
// ============================================================================

export interface VRTargetProps {
  id: string;
  type: TargetType;
  position: [number, number, number];
  config: TargetConfig;
  speedMultiplier?: number;
  sizeMultiplier?: number;
  onHit?: (id: string, points: number, targetType: TargetType) => void;
  onDestroy?: (id: string, targetType: TargetType) => void;
  onExpire?: (id: string) => void;
}

export function VRTarget({
  id,
  type,
  position,
  config,
  speedMultiplier = 1,
  sizeMultiplier = 1,
  onHit,
  onDestroy,
  onExpire,
}: VRTargetProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [health, setHealth] = useState(config.health);
  const [hovered, setHovered] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);
  const [destroyed, setDestroyed] = useState(false);

  const currentScale = useRef(1);
  const isDestroyed = useRef(false);
  const spawnTime = useRef(Date.now());
  const initialPosition = useRef<[number, number, number]>(position);

  const size = config.size * sizeMultiplier;
  const speed = config.speed * speedMultiplier;

  // Reset state when id changes (respawn)
  useEffect(() => {
    setHealth(config.health);
    setHovered(false);
    setHitFlash(false);
    setDestroyed(false);
    isDestroyed.current = false;
    currentScale.current = 1;
    spawnTime.current = Date.now();
    initialPosition.current = position;
  }, [id, config.health, position]);

  // Lifespan for bonus targets
  useEffect(() => {
    if (config.lifespan && !isDestroyed.current) {
      const timeout = setTimeout(() => {
        if (!isDestroyed.current) {
          isDestroyed.current = true;
          setDestroyed(true);
          onExpire?.(id);
        }
      }, config.lifespan);
      return () => clearTimeout(timeout);
    }
  }, [id, config.lifespan, onExpire]);

  useCursor(hovered);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (isDestroyed.current) return;

    // Visual flash
    setHitFlash(true);
    setTimeout(() => setHitFlash(false), 100);

    // Report hit
    onHit?.(id, config.basePoints, type);

    setHealth((prevHealth) => {
      const newHealth = prevHealth - 1;
      if (newHealth <= 0 && !isDestroyed.current) {
        isDestroyed.current = true;
        setDestroyed(true);
        setTimeout(() => onDestroy?.(id, type), 0);
      }
      return newHealth;
    });
  }, [id, config.basePoints, type, onHit, onDestroy]);

  // Animate target based on move pattern
  useFrame((state) => {
    if (!groupRef.current) return;

    const t = state.clock.elapsedTime * speed;
    const [px, py, pz] = initialPosition.current;

    if (!isDestroyed.current) {
      switch (config.movePattern) {
        case 'bob':
          groupRef.current.position.y = py + Math.sin(t * 2) * 0.05;
          groupRef.current.rotation.y = Math.sin(t * 0.5) * 0.2;
          break;
        case 'sway':
          groupRef.current.position.x = px + Math.sin(t) * 0.3;
          groupRef.current.position.y = py + Math.sin(t * 2) * 0.02;
          break;
        case 'circle':
          groupRef.current.position.x = px + Math.cos(t) * 0.5;
          groupRef.current.position.y = py + Math.sin(t) * 0.3;
          break;
        case 'zigzag':
          groupRef.current.position.x = px + Math.sin(t * 3) * 0.4;
          groupRef.current.position.y = py + Math.abs(Math.sin(t * 2)) * 0.2;
          break;
        case 'none':
        default:
          groupRef.current.position.set(px, py, pz);
      }

      // Bonus target pulsing
      if (type === 'bonus') {
        const pulse = 1 + Math.sin(t * 8) * 0.1;
        currentScale.current = pulse;
      }

      // Penalty target shake
      if (type === 'penalty') {
        groupRef.current.rotation.z = Math.sin(t * 10) * 0.05;
      }
    }

    // Destruction animation
    const targetScale = isDestroyed.current ? 0 : (type === 'bonus' ? currentScale.current : 1);
    currentScale.current = THREE.MathUtils.lerp(
      type === 'bonus' ? currentScale.current : currentScale.current,
      targetScale,
      isDestroyed.current ? 0.15 : 0.1
    );
    groupRef.current.scale.setScalar(currentScale.current);
  });

  const displayColor = hitFlash ? '#ffffff' : hovered ? config.glowColor : config.color;

  // Ring colors based on target type
  const ringColors = type === 'bonus'
    ? ['#fef08a', '#fde047', '#facc15']
    : type === 'penalty'
      ? ['#4b5563', '#374151', '#1f2937']
      : ['#fbbf24', '#f59e0b', '#d97706'];

  return (
    <group ref={groupRef} position={position}>
      {/* Glow effect for bonus/special targets */}
      {(type === 'bonus' || type === 'fast') && (
        <mesh position={[0, 0, -0.02]}>
          <circleGeometry args={[size * 1.2, 32]} />
          <meshBasicMaterial
            color={config.glowColor}
            transparent
            opacity={0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {/* Target rings */}
      {[0, 1, 2].map((ring) => (
        <mesh
          key={ring}
          position={[0, 0, -ring * 0.01]}
          onClick={handleClick}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
        >
          <ringGeometry args={[size * (0.3 + ring * 0.25), size * (0.5 + ring * 0.25), 32]} />
          <meshBasicMaterial
            color={ring === 0 ? displayColor : ringColors[ring]}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* Center bullseye */}
      <mesh position={[0, 0, 0.01]} onClick={handleClick}>
        <circleGeometry args={[size * 0.15, 32]} />
        <meshBasicMaterial color={hitFlash ? '#ffffff' : config.color} />
      </mesh>

      {/* Type indicator icon */}
      <Text
        position={[0, size + 0.08, 0]}
        fontSize={0.06}
        color={config.glowColor}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.002}
        outlineColor="#000"
      >
        {type === 'fast' && '⚡'}
        {type === 'tank' && '🛡️'}
        {type === 'moving' && '🎯'}
        {type === 'bonus' && '⭐'}
        {type === 'penalty' && '💀'}
        {type === 'standard' && ''}
      </Text>

      {/* Points indicator */}
      <Text
        position={[0, size + 0.18, 0]}
        fontSize={0.05}
        color={config.basePoints < 0 ? '#ef4444' : '#fbbf24'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.002}
        outlineColor="#000"
      >
        {config.basePoints > 0 ? `+${config.basePoints}` : config.basePoints}
      </Text>

      {/* Health bar (only for multi-hit targets) */}
      {config.health > 1 && (
        <group position={[0, -size - 0.08, 0]}>
          <mesh>
            <planeGeometry args={[size * 0.8, 0.025]} />
            <meshBasicMaterial color="#1f2937" />
          </mesh>
          <mesh position={[-(size * 0.4) * (1 - health / config.health) / 2, 0, 0.001]}>
            <planeGeometry args={[size * 0.8 * (health / config.health), 0.02]} />
            <meshBasicMaterial color={health > config.health * 0.3 ? '#22c55e' : '#ef4444'} />
          </mesh>
        </group>
      )}
    </group>
  );
}

// ============================================================================
// VRGun - Laser pointer for shooting
// ============================================================================

export interface VRGunProps {
  onShoot?: (hitPoint: THREE.Vector3 | null) => void;
  laserColor?: string;
  enabled?: boolean;
}

export function VRGun({
  onShoot,
  laserColor = '#8b5cf6',
  enabled = true,
}: VRGunProps) {
  if (!enabled) return null;

  return (
    <group position={[0, 1.6, -2]}>
      <mesh>
        <ringGeometry args={[0.03, 0.035, 32]} />
        <meshBasicMaterial color={laserColor} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh>
        <circleGeometry args={[0.008, 16]} />
        <meshBasicMaterial color="#ef4444" side={THREE.DoubleSide} />
      </mesh>
      <Text
        position={[0, -0.08, 0]}
        fontSize={0.03}
        color="#9ca3af"
        anchorX="center"
      >
        Click targets to shoot!
      </Text>
    </group>
  );
}

// ============================================================================
// VRScoreBoard - Enhanced Game Score Display
// ============================================================================

export interface VRScoreBoardProps {
  position?: [number, number, number];
  gameState: GameState;
  onStart?: () => void;
  onReset?: () => void;
  onDifficultyChange?: (difficulty: Difficulty) => void;
  accentColor?: string;
}

export function VRScoreBoard({
  position = [0, 2, -2],
  gameState,
  onStart,
  onReset,
  onDifficultyChange,
  accentColor = '#8b5cf6',
}: VRScoreBoardProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const { score, hits, misses, timeLeft, isPlaying, combo, multiplier, wave, difficulty } = gameState;

  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;

  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'progressive'];
  const difficultyColors: Record<Difficulty, string> = {
    easy: '#22c55e',
    medium: '#f59e0b',
    hard: '#ef4444',
    progressive: '#8b5cf6',
  };

  return (
    <group position={position}>
      {/* Background panel */}
      <RoundedBox args={[1, 0.7, 0.03]} radius={0.02} smoothness={4}>
        <meshStandardMaterial
          color="#1a1625"
          metalness={0.1}
          roughness={0.8}
          transparent
          opacity={0.95}
        />
      </RoundedBox>

      {/* Glow border */}
      <RoundedBox args={[1.02, 0.72, 0.02]} radius={0.025} smoothness={4} position={[0, 0, -0.01]}>
        <meshBasicMaterial color={accentColor} transparent opacity={0.3} />
      </RoundedBox>

      {/* Title with wave indicator */}
      <Text
        position={[0, 0.28, 0.02]}
        fontSize={0.045}
        color={accentColor}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {isPlaying && difficulty === 'progressive' ? `WAVE ${wave}` : 'SHOOTER GAME'}
      </Text>

      {/* Score with multiplier */}
      <group position={[0, 0.15, 0.02]}>
        <Text
          position={[0, 0, 0]}
          fontSize={0.08}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          {score.toString().padStart(5, '0')}
        </Text>
        {multiplier > 1 && (
          <Text
            position={[0.35, 0, 0]}
            fontSize={0.035}
            color="#fbbf24"
            anchorX="left"
            anchorY="middle"
          >
            x{multiplier.toFixed(1)}
          </Text>
        )}
      </group>

      {/* Combo indicator */}
      {combo > 1 && (
        <Text
          position={[0, 0.02, 0.02]}
          fontSize={0.04}
          color="#22d3ee"
          anchorX="center"
          anchorY="middle"
        >
          🔥 COMBO x{combo}
        </Text>
      )}

      {/* Stats row */}
      <group position={[0, -0.08, 0.02]}>
        <Text position={[-0.3, 0, 0]} fontSize={0.022} color="#22c55e" anchorX="center">
          Hits: {hits}
        </Text>
        <Text position={[0, 0, 0]} fontSize={0.022} color="#ef4444" anchorX="center">
          Miss: {misses}
        </Text>
        <Text position={[0.3, 0, 0]} fontSize={0.022} color="#fbbf24" anchorX="center">
          {accuracy}%
        </Text>
      </group>

      {/* Timer */}
      <Text
        position={[0, -0.16, 0.02]}
        fontSize={0.04}
        color={timeLeft <= 10 ? '#ef4444' : '#9ca3af'}
        anchorX="center"
      >
        ⏱ {timeLeft}s
      </Text>

      {/* Difficulty selector (only when not playing) */}
      {!isPlaying && (
        <group position={[0, -0.24, 0.02]}>
          {difficulties.map((diff, i) => (
            <group key={diff} position={[(i - 1.5) * 0.22, 0, 0]}>
              <RoundedBox
                args={[0.18, 0.04, 0.008]}
                radius={0.005}
                smoothness={4}
                onClick={(e) => {
                  e.stopPropagation();
                  onDifficultyChange?.(diff);
                }}
                onPointerEnter={() => setHovered(diff)}
                onPointerLeave={() => setHovered(null)}
              >
                <meshStandardMaterial
                  color={difficulty === diff ? difficultyColors[diff] : (hovered === diff ? '#374151' : '#1f2937')}
                  metalness={0.2}
                  roughness={0.5}
                />
              </RoundedBox>
              <Text
                position={[0, 0, 0.01]}
                fontSize={0.018}
                color={difficulty === diff ? '#ffffff' : '#9ca3af'}
                anchorX="center"
                anchorY="middle"
              >
                {diff.toUpperCase()}
              </Text>
            </group>
          ))}
        </group>
      )}

      {/* Start/Reset button */}
      <group position={[0, -0.31, 0.02]}>
        <RoundedBox
          args={[0.28, 0.06, 0.01]}
          radius={0.01}
          smoothness={4}
          onClick={(e) => {
            e.stopPropagation();
            if (isPlaying) {
              onReset?.();
            } else {
              onStart?.();
            }
          }}
          onPointerEnter={() => setHovered('button')}
          onPointerLeave={() => setHovered(null)}
        >
          <meshStandardMaterial
            color={hovered === 'button' ? '#7c3aed' : isPlaying ? '#ef4444' : '#22c55e'}
            metalness={0.2}
            roughness={0.5}
          />
        </RoundedBox>
        <Text
          position={[0, 0, 0.01]}
          fontSize={0.028}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          {isPlaying ? '⏹ RESET' : '▶ START'}
        </Text>
      </group>
    </group>
  );
}

// ============================================================================
// VRShooterGame - Complete Enhanced Game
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
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    hits: 0,
    misses: 0,
    targetsDestroyed: 0,
    isPlaying: false,
    timeLeft: DIFFICULTY_SETTINGS[initialDifficulty].gameDuration,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    wave: 1,
    difficulty: initialDifficulty,
  });

  const [targets, setTargets] = useState<TargetData[]>([]);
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
      console.trace('[VRShooterGame] Unmount stack trace');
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

    const types: TargetType[] = ['bonus', 'penalty', 'fast', 'tank', 'moving', 'standard'];
    for (const type of types) {
      cumulative += TARGET_CONFIGS[type].spawnChance * difficultySettings.bonusFrequency;
      if (roll < cumulative) return type;
    }
    return 'standard';
  }, [difficultySettings.bonusFrequency]);

  // Initialize targets
  const initTargets = useCallback(() => {
    const newTargets: TargetData[] = Array.from({ length: difficultySettings.targetCount }, (_, i) => ({
      id: `target-${i}-${Date.now()}`,
      type: i === 0 ? 'standard' : selectTargetType(), // First target always standard
      position: generateTargetPosition(),
      spawnTime: Date.now(),
    }));
    setTargets(newTargets);
  }, [difficultySettings.targetCount, generateTargetPosition, selectTargetType]);

  // Start game
  const handleStart = useCallback(() => {
    const settings = DIFFICULTY_SETTINGS[gameState.difficulty];
    setGameState({
      score: 0,
      hits: 0,
      misses: 0,
      targetsDestroyed: 0,
      isPlaying: true,
      timeLeft: settings.gameDuration,
      combo: 0,
      maxCombo: 0,
      multiplier: 1,
      wave: 1,
      difficulty: gameState.difficulty,
    });
    timerWarningPlayed.current.clear();
    initTargets();
    GameSounds.gameStart();
    if (hapticsEnabled) {
      triggerPreset('both', 'grab');
    }
  }, [gameState.difficulty, initTargets, hapticsEnabled, triggerPreset]);

  // Reset game
  const handleReset = useCallback(() => {
    const settings = DIFFICULTY_SETTINGS[gameState.difficulty];
    setGameState((prev) => ({
      ...prev,
      score: 0,
      hits: 0,
      misses: 0,
      targetsDestroyed: 0,
      isPlaying: false,
      timeLeft: settings.gameDuration,
      combo: 0,
      maxCombo: 0,
      multiplier: 1,
      wave: 1,
    }));
    setTargets([]);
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
    }, 2000); // Reset combo after 2 seconds of no hits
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
    GameSounds.destroy();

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
              }
            : t
        )
      );
    }, 800);
  }, [generateTargetPosition, selectTargetType, hapticsEnabled, triggerPreset]);

  // Handle bonus target expiration
  const handleTargetExpire = useCallback((id: string) => {
    setTargets((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              id: `target-${Date.now()}-${Math.random().toString(36).slice(2)}`,
              type: selectTargetType(),
              position: generateTargetPosition(),
              spawnTime: Date.now(),
            }
          : t
      )
    );
  }, [generateTargetPosition, selectTargetType]);

  // Handle miss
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
        if (prev.difficulty === 'progressive' && prev.timeLeft % 15 === 0 && prev.timeLeft !== DIFFICULTY_SETTINGS.progressive.gameDuration) {
          GameSounds.difficultyUp();
          return { ...prev, timeLeft: prev.timeLeft - 1, wave: prev.wave + 1 };
        }

        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState.isPlaying, onGameEnd]);

  // Debug logging - track mount/unmount and enabled changes
  useEffect(() => {
    console.log('[VRShooterGame] MOUNTED at position:', position, 'enabled:', enabled);
    return () => {
      console.log('[VRShooterGame] UNMOUNTED');
    };
  }, []);

  useEffect(() => {
    console.log('[VRShooterGame] enabled changed:', enabled, 'difficulty:', gameState.difficulty);
  }, [enabled, gameState.difficulty]);

  if (!enabled) return null;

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

      {/* Targets */}
      {targets.map((target) => (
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

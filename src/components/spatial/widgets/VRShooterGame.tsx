/**
 * VRShooterGame - Multi-widget VR shooting game
 *
 * Demonstrates widget communication through:
 * - VRTarget: Shootable targets that report hits
 * - VRGun: Laser pointer/crosshair for shooting
 * - VRScoreBoard: Displays score and game stats
 *
 * All widgets are native Three.js - works in VR!
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import { Text, RoundedBox, useCursor } from '@react-three/drei';
import { useXR } from '@react-three/xr';
import * as THREE from 'three';

// ============================================================================
// Game State (shared between widgets)
// ============================================================================

interface GameState {
  score: number;
  hits: number;
  misses: number;
  targetsDestroyed: number;
  isPlaying: boolean;
  timeLeft: number;
}

// ============================================================================
// VRTarget - Shootable target widget
// ============================================================================

export interface VRTargetProps {
  id: string;
  position: [number, number, number];
  size?: number;
  points?: number;
  color?: string;
  onHit?: (id: string, points: number) => void;
  onDestroy?: (id: string) => void;
}

export function VRTarget({
  id,
  position,
  size = 0.3,
  points = 10,
  color = '#ef4444',
  onHit,
  onDestroy,
}: VRTargetProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [health, setHealth] = useState(3);
  const [hovered, setHovered] = useState(false);
  const [hitFlash, setHitFlash] = useState(false);
  const [destroyed, setDestroyed] = useState(false);
  const [scale, setScale] = useState(1);

  useCursor(hovered);

  // Handle being shot
  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    if (destroyed) return;

    // Flash effect
    setHitFlash(true);
    setTimeout(() => setHitFlash(false), 100);

    // Reduce health
    const newHealth = health - 1;
    setHealth(newHealth);

    // Report hit
    onHit?.(id, points);

    if (newHealth <= 0) {
      setDestroyed(true);
      onDestroy?.(id);
    }
  }, [id, health, destroyed, points, onHit, onDestroy]);

  // Animate target
  useFrame((state) => {
    if (!groupRef.current || destroyed) return;

    // Bobbing motion
    groupRef.current.position.y = position[1] + Math.sin(state.clock.elapsedTime * 2 + position[0]) * 0.05;

    // Slight rotation
    groupRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.5) * 0.2;

    // Scale animation when hit
    const targetScale = destroyed ? 0 : 1;
    setScale((prev) => THREE.MathUtils.lerp(prev, targetScale, 0.1));
  });

  // Destroy animation
  useEffect(() => {
    if (destroyed) {
      const timer = setTimeout(() => {
        // Could trigger respawn here
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [destroyed]);

  if (destroyed && scale < 0.01) return null;

  const displayColor = hitFlash ? '#ffffff' : hovered ? '#ff6b6b' : color;
  const ringColors = ['#fbbf24', '#f59e0b', '#d97706'];

  return (
    <group ref={groupRef} position={position} scale={scale}>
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
        <meshBasicMaterial color={hitFlash ? '#ffffff' : '#dc2626'} />
      </mesh>

      {/* Points indicator */}
      <Text
        position={[0, size + 0.1, 0]}
        fontSize={0.08}
        color="#fbbf24"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.003}
        outlineColor="#000"
      >
        {points} pts
      </Text>

      {/* Health bar */}
      <group position={[0, -size - 0.1, 0]}>
        <mesh>
          <planeGeometry args={[size * 0.8, 0.03]} />
          <meshBasicMaterial color="#1f2937" />
        </mesh>
        <mesh position={[-(size * 0.4) * (1 - health / 3) / 2, 0, 0.001]}>
          <planeGeometry args={[size * 0.8 * (health / 3), 0.025]} />
          <meshBasicMaterial color={health > 1 ? '#22c55e' : '#ef4444'} />
        </mesh>
      </group>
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
  const { camera, raycaster, scene } = useThree();
  const laserRef = useRef<THREE.Line>(null);
  const [isShooting, setIsShooting] = useState(false);
  const { isPresenting } = useXR();

  // Create laser geometry
  const laserGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array([0, 0, 0, 0, 0, -50]);
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);

  // Update laser position to follow camera/controller
  useFrame(() => {
    if (!laserRef.current || !enabled) return;

    // In VR, the laser should follow controllers - for now, follow camera
    const cameraPos = camera.position.clone();
    const cameraDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);

    laserRef.current.position.copy(cameraPos);
    laserRef.current.quaternion.copy(camera.quaternion);

    // Raycast to find hit point
    raycaster.set(cameraPos, cameraDir);
    const intersects = raycaster.intersectObjects(scene.children, true);

    if (intersects.length > 0) {
      const hitPoint = intersects[0].point;
      const distance = cameraPos.distanceTo(hitPoint);

      // Update laser length
      const positions = laserRef.current.geometry.attributes.position.array as Float32Array;
      positions[5] = -distance;
      laserRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  // Desktop shooting (click)
  useEffect(() => {
    if (!enabled || isPresenting) return;

    const handleMouseDown = () => {
      setIsShooting(true);
      setTimeout(() => setIsShooting(false), 100);
    };

    window.addEventListener('mousedown', handleMouseDown);
    return () => window.removeEventListener('mousedown', handleMouseDown);
  }, [enabled, isPresenting]);

  if (!enabled) return null;

  return (
    <>
      {/* Laser beam */}
      <line ref={laserRef} geometry={laserGeometry}>
        <lineBasicMaterial
          color={isShooting ? '#ffffff' : laserColor}
          transparent
          opacity={0.6}
          linewidth={2}
        />
      </line>

      {/* Crosshair (fixed in center of view) */}
      <group position={[0, 0, -2]}>
        {/* Outer ring */}
        <mesh>
          <ringGeometry args={[0.02, 0.025, 32]} />
          <meshBasicMaterial color={laserColor} transparent opacity={0.8} />
        </mesh>
        {/* Center dot */}
        <mesh>
          <circleGeometry args={[0.005, 16]} />
          <meshBasicMaterial color={isShooting ? '#ffffff' : '#ef4444'} />
        </mesh>
        {/* Crosshair lines */}
        {[0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((angle, i) => (
          <mesh key={i} position={[Math.cos(angle) * 0.035, Math.sin(angle) * 0.035, 0]}>
            <planeGeometry args={[0.015, 0.003]} />
            <meshBasicMaterial color={laserColor} transparent opacity={0.8} />
          </mesh>
        ))}
      </group>
    </>
  );
}

// ============================================================================
// VRScoreBoard - Game score display
// ============================================================================

export interface VRScoreBoardProps {
  position?: [number, number, number];
  score: number;
  hits: number;
  misses: number;
  timeLeft?: number;
  isPlaying: boolean;
  onStart?: () => void;
  onReset?: () => void;
  accentColor?: string;
}

export function VRScoreBoard({
  position = [0, 2, -2],
  score,
  hits,
  misses,
  timeLeft,
  isPlaying,
  onStart,
  onReset,
  accentColor = '#8b5cf6',
}: VRScoreBoardProps) {
  const [hovered, setHovered] = useState(false);

  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;

  return (
    <group position={position}>
      {/* Background panel */}
      <RoundedBox args={[0.8, 0.5, 0.03]} radius={0.02} smoothness={4}>
        <meshStandardMaterial
          color="#1a1625"
          metalness={0.1}
          roughness={0.8}
          transparent
          opacity={0.95}
        />
      </RoundedBox>

      {/* Glow border */}
      <RoundedBox args={[0.82, 0.52, 0.02]} radius={0.025} smoothness={4} position={[0, 0, -0.01]}>
        <meshBasicMaterial color={accentColor} transparent opacity={0.3} />
      </RoundedBox>

      {/* Title */}
      <Text
        position={[0, 0.18, 0.02]}
        fontSize={0.05}
        color={accentColor}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        SHOOTER GAME
      </Text>

      {/* Score */}
      <Text
        position={[0, 0.05, 0.02]}
        fontSize={0.08}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {score.toString().padStart(5, '0')}
      </Text>

      {/* Stats row */}
      <group position={[0, -0.06, 0.02]}>
        <Text position={[-0.25, 0, 0]} fontSize={0.025} color="#22c55e" anchorX="center">
          Hits: {hits}
        </Text>
        <Text position={[0, 0, 0]} fontSize={0.025} color="#ef4444" anchorX="center">
          Miss: {misses}
        </Text>
        <Text position={[0.25, 0, 0]} fontSize={0.025} color="#fbbf24" anchorX="center">
          {accuracy}%
        </Text>
      </group>

      {/* Timer (if provided) */}
      {timeLeft !== undefined && (
        <Text
          position={[0, -0.12, 0.02]}
          fontSize={0.04}
          color={timeLeft < 10 ? '#ef4444' : '#9ca3af'}
          anchorX="center"
        >
          Time: {timeLeft}s
        </Text>
      )}

      {/* Start/Reset button */}
      <group position={[0, -0.19, 0.02]}>
        <RoundedBox
          args={[0.25, 0.06, 0.01]}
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
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
        >
          <meshStandardMaterial
            color={hovered ? '#7c3aed' : isPlaying ? '#ef4444' : '#22c55e'}
            metalness={0.2}
            roughness={0.5}
          />
        </RoundedBox>
        <Text
          position={[0, 0, 0.01]}
          fontSize={0.025}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          {isPlaying ? 'RESET' : 'START'}
        </Text>
      </group>
    </group>
  );
}

// ============================================================================
// VRShooterGame - Complete game combining all widgets
// ============================================================================

export interface VRShooterGameProps {
  enabled?: boolean;
  targetCount?: number;
  gameDuration?: number;
  onGameEnd?: (score: number) => void;
}

export function VRShooterGame({
  enabled = true,
  targetCount = 5,
  gameDuration = 60,
  onGameEnd,
}: VRShooterGameProps) {
  const [gameState, setGameState] = useState<GameState>({
    score: 0,
    hits: 0,
    misses: 0,
    targetsDestroyed: 0,
    isPlaying: false,
    timeLeft: gameDuration,
  });

  const [targets, setTargets] = useState<Array<{
    id: string;
    position: [number, number, number];
    points: number;
    color: string;
  }>>([]);

  // Generate random target position
  const generateTargetPosition = useCallback((): [number, number, number] => {
    const x = (Math.random() - 0.5) * 4; // -2 to 2
    const y = 1 + Math.random() * 1.5; // 1 to 2.5
    const z = -2 - Math.random() * 3; // -2 to -5
    return [x, y, z];
  }, []);

  // Initialize targets
  const initTargets = useCallback(() => {
    const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6'];
    const newTargets = Array.from({ length: targetCount }, (_, i) => ({
      id: `target-${i}-${Date.now()}`,
      position: generateTargetPosition(),
      points: (i + 1) * 10,
      color: colors[i % colors.length],
    }));
    setTargets(newTargets);
  }, [targetCount, generateTargetPosition]);

  // Start game
  const handleStart = useCallback(() => {
    setGameState({
      score: 0,
      hits: 0,
      misses: 0,
      targetsDestroyed: 0,
      isPlaying: true,
      timeLeft: gameDuration,
    });
    initTargets();
  }, [gameDuration, initTargets]);

  // Reset game
  const handleReset = useCallback(() => {
    setGameState({
      score: 0,
      hits: 0,
      misses: 0,
      targetsDestroyed: 0,
      isPlaying: false,
      timeLeft: gameDuration,
    });
    setTargets([]);
  }, [gameDuration]);

  // Handle target hit
  const handleTargetHit = useCallback((id: string, points: number) => {
    setGameState((prev) => ({
      ...prev,
      score: prev.score + points,
      hits: prev.hits + 1,
    }));
  }, []);

  // Handle target destroyed
  const handleTargetDestroy = useCallback((id: string) => {
    setGameState((prev) => ({
      ...prev,
      targetsDestroyed: prev.targetsDestroyed + 1,
    }));

    // Respawn target at new position
    setTimeout(() => {
      setTargets((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, id: `target-${Date.now()}`, position: generateTargetPosition() }
            : t
        )
      );
    }, 1000);
  }, [generateTargetPosition]);

  // Game timer
  useEffect(() => {
    if (!gameState.isPlaying) return;

    const timer = setInterval(() => {
      setGameState((prev) => {
        if (prev.timeLeft <= 1) {
          clearInterval(timer);
          onGameEnd?.(prev.score);
          return { ...prev, timeLeft: 0, isPlaying: false };
        }
        return { ...prev, timeLeft: prev.timeLeft - 1 };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [gameState.isPlaying, onGameEnd]);

  // Handle miss (clicking empty space)
  const handleMiss = useCallback(() => {
    if (gameState.isPlaying) {
      setGameState((prev) => ({
        ...prev,
        misses: prev.misses + 1,
      }));
    }
  }, [gameState.isPlaying]);

  if (!enabled) return null;

  return (
    <group name="vr-shooter-game">
      {/* Score Board */}
      <VRScoreBoard
        position={[0, 2.2, -3]}
        score={gameState.score}
        hits={gameState.hits}
        misses={gameState.misses}
        timeLeft={gameState.timeLeft}
        isPlaying={gameState.isPlaying}
        onStart={handleStart}
        onReset={handleReset}
      />

      {/* Targets */}
      {targets.map((target) => (
        <VRTarget
          key={target.id}
          id={target.id}
          position={target.position}
          points={target.points}
          color={target.color}
          onHit={handleTargetHit}
          onDestroy={handleTargetDestroy}
        />
      ))}

      {/* Gun/Crosshair (only when playing) */}
      <VRGun enabled={gameState.isPlaying} laserColor="#8b5cf6" />

      {/* Miss detection plane (invisible, catches stray clicks) */}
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

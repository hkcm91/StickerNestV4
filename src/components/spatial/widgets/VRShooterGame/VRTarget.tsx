/**
 * VRTarget - Enhanced Shootable Target
 *
 * A classic bullseye-style target that can be shot in VR/AR.
 * Supports multiple target types with different behaviors.
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Text, useCursor } from '@react-three/drei';
import * as THREE from 'three';
import type { TargetType, TargetConfig } from './types';

// ============================================================================
// Types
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

// ============================================================================
// Component
// ============================================================================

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

  const currentScale = useRef(1);
  const isDestroyed = useRef(false);
  const initialPosition = useRef<[number, number, number]>(position);

  const size = config.size * sizeMultiplier;
  const speed = config.speed * speedMultiplier;

  // Reset state when id changes (respawn)
  useEffect(() => {
    setHealth(config.health);
    setHovered(false);
    setHitFlash(false);
    isDestroyed.current = false;
    currentScale.current = 1;
    initialPosition.current = position;
  }, [id, config.health, position]);

  // Lifespan for bonus targets
  useEffect(() => {
    if (config.lifespan && !isDestroyed.current) {
      const timeout = setTimeout(() => {
        if (!isDestroyed.current) {
          isDestroyed.current = true;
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
      currentScale.current,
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

export default VRTarget;

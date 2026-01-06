/**
 * VRBalloon - Poppable Balloon Target
 *
 * A floating balloon that can be popped with satisfying physics.
 * Features:
 * - Gentle floating motion
 * - Pop animation with fragments
 * - String dangling below
 * - Color variants
 */

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Text, useCursor } from '@react-three/drei';
import * as THREE from 'three';
import { BALLOON_COLORS, type TargetConfig, type TargetType } from './types';

// ============================================================================
// Types
// ============================================================================

export interface VRBalloonProps {
  id: string;
  position: [number, number, number];
  config: TargetConfig;
  colorVariant?: number;
  speedMultiplier?: number;
  sizeMultiplier?: number;
  onHit?: (id: string, points: number, targetType: TargetType) => void;
  onDestroy?: (id: string, targetType: TargetType) => void;
  onExpire?: (id: string) => void;
}

interface Fragment {
  id: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Euler;
  scale: number;
  color: string;
}

// ============================================================================
// Component
// ============================================================================

export function VRBalloon({
  id,
  position,
  config,
  colorVariant = 0,
  speedMultiplier = 1,
  sizeMultiplier = 1,
  onHit,
  onDestroy,
  onExpire,
}: VRBalloonProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const [popped, setPopped] = useState(false);
  const [fragments, setFragments] = useState<Fragment[]>([]);

  const isDestroyed = useRef(false);
  const initialPosition = useRef<[number, number, number]>(position);
  const popTime = useRef<number>(0);

  const size = config.size * sizeMultiplier;
  const speed = config.speed * speedMultiplier;

  // Get color from variant
  const colors = useMemo(() => {
    const variant = BALLOON_COLORS[colorVariant % BALLOON_COLORS.length];
    return variant;
  }, [colorVariant]);

  // Reset state when id changes (respawn)
  useEffect(() => {
    setHovered(false);
    setPopped(false);
    setFragments([]);
    isDestroyed.current = false;
    initialPosition.current = position;
    popTime.current = 0;
  }, [id, position]);

  // Lifespan for balloon (float away)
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

  // Create pop fragments
  const createFragments = useCallback(() => {
    const numFragments = config.popFragments || 5;
    const newFragments: Fragment[] = [];

    for (let i = 0; i < numFragments; i++) {
      const angle = (i / numFragments) * Math.PI * 2;
      const speed = 2 + Math.random() * 2;

      newFragments.push({
        id: i,
        position: new THREE.Vector3(0, 0, 0),
        velocity: new THREE.Vector3(
          Math.cos(angle) * speed,
          Math.random() * 3 + 1,
          Math.sin(angle) * speed
        ),
        rotation: new THREE.Euler(
          Math.random() * Math.PI,
          Math.random() * Math.PI,
          Math.random() * Math.PI
        ),
        scale: 0.3 + Math.random() * 0.4,
        color: colors.color,
      });
    }

    return newFragments;
  }, [config.popFragments, colors.color]);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (isDestroyed.current || popped) return;

    // Pop the balloon
    setPopped(true);
    popTime.current = Date.now();
    setFragments(createFragments());

    // Report hit and destroy
    onHit?.(id, config.basePoints, 'balloon');

    isDestroyed.current = true;
    setTimeout(() => onDestroy?.(id, 'balloon'), 500);
  }, [id, config.basePoints, onHit, onDestroy, popped, createFragments]);

  // Animate balloon
  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const t = state.clock.elapsedTime * speed;
    const [px, py, pz] = initialPosition.current;

    if (!popped) {
      // Gentle floating motion - rises slowly
      groupRef.current.position.x = px + Math.sin(t * 0.5) * 0.1;
      groupRef.current.position.y = py + Math.sin(t * 0.3) * 0.15 + t * 0.02;
      groupRef.current.position.z = pz + Math.cos(t * 0.4) * 0.05;

      // Gentle wobble
      groupRef.current.rotation.x = Math.sin(t * 0.8) * 0.05;
      groupRef.current.rotation.z = Math.sin(t * 0.6) * 0.08;
    } else {
      // Animate fragments
      setFragments(prev => prev.map(frag => {
        frag.velocity.y -= 9.8 * delta; // Gravity
        frag.position.add(frag.velocity.clone().multiplyScalar(delta));
        frag.rotation.x += delta * 5;
        frag.rotation.y += delta * 3;
        frag.scale *= 0.97; // Shrink
        return frag;
      }));
    }
  });

  // Hide after pop animation completes
  if (popped && Date.now() - popTime.current > 1000) {
    return null;
  }

  return (
    <group ref={groupRef} position={position}>
      {!popped ? (
        <>
          {/* Balloon body (teardrop shape using sphere + scaling) */}
          <mesh
            onClick={handleClick}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            scale={[1, 1.2, 1]}
          >
            <sphereGeometry args={[size, 32, 32]} />
            <meshStandardMaterial
              color={hovered ? colors.glowColor : colors.color}
              metalness={0.1}
              roughness={0.3}
              emissive={colors.color}
              emissiveIntensity={hovered ? 0.3 : 0.1}
            />
          </mesh>

          {/* Balloon knot */}
          <mesh position={[0, -size * 1.15, 0]}>
            <coneGeometry args={[size * 0.1, size * 0.15, 8]} />
            <meshStandardMaterial color={colors.color} />
          </mesh>

          {/* Balloon string */}
          <mesh position={[0, -size * 1.5, 0]}>
            <cylinderGeometry args={[0.003, 0.003, size * 0.8, 8]} />
            <meshBasicMaterial color="#9ca3af" />
          </mesh>

          {/* Highlight/shine */}
          <mesh position={[-size * 0.25, size * 0.3, size * 0.4]} scale={[1, 1.2, 1]}>
            <sphereGeometry args={[size * 0.15, 16, 16]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.4} />
          </mesh>

          {/* Points indicator */}
          <Text
            position={[0, size * 1.5, 0]}
            fontSize={0.05}
            color="#fbbf24"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.002}
            outlineColor="#000"
          >
            +{config.basePoints}
          </Text>

          {/* Balloon emoji indicator */}
          <Text
            position={[0, size * 1.8, 0]}
            fontSize={0.06}
            color={colors.glowColor}
            anchorX="center"
            anchorY="middle"
          >
            🎈
          </Text>
        </>
      ) : (
        // Pop fragments
        <>
          {fragments.map(frag => (
            <mesh
              key={frag.id}
              position={frag.position}
              rotation={frag.rotation}
              scale={frag.scale}
            >
              <planeGeometry args={[size * 0.3, size * 0.4]} />
              <meshBasicMaterial
                color={frag.color}
                side={THREE.DoubleSide}
                transparent
                opacity={0.8}
              />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

export default VRBalloon;

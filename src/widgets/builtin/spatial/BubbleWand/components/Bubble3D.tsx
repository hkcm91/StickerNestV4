/**
 * BubbleWand Widget - Bubble3D Component
 *
 * Individual bubble rendering with:
 * - Iridescent soap bubble material
 * - Surface wobble/distortion
 * - Highlight reflection
 * - Opacity based on age
 */

import React, { useRef, useMemo, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Bubble } from '../types';

interface Bubble3DProps {
  bubble: Bubble;
  onPop: (id: string) => void;
}

/**
 * Create iridescent soap bubble material.
 */
function createBubbleMaterial(hue: number): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color().setHSL(hue, 0.7, 0.65),
    metalness: 0.0,
    roughness: 0.0,
    transmission: 0.92,
    thickness: 0.015,
    ior: 1.33,
    clearcoat: 1.0,
    clearcoatRoughness: 0.0,
    iridescence: 1.0,
    iridescenceIOR: 1.5,
    iridescenceThicknessRange: [50, 500],
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    envMapIntensity: 2.0,
    attenuationColor: new THREE.Color().setHSL(hue, 0.6, 0.7),
    attenuationDistance: 0.1,
  });
}

export function Bubble3D({ bubble, onPop }: Bubble3DProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const highlightRef = useRef<THREE.Mesh>(null);

  // Create iridescent material (memoized per bubble hue)
  const material = useMemo(() => createBubbleMaterial(bubble.hue), [bubble.hue]);

  // Calculate opacity based on age
  const opacity = useMemo(() => {
    const lifeRatio = bubble.age / bubble.maxAge;

    // Fade in quickly at start
    if (lifeRatio < 0.1) {
      return 0.55 * (lifeRatio / 0.1);
    }

    // Fade out at end
    if (lifeRatio > 0.8) {
      return 0.55 * (1 - (lifeRatio - 0.8) / 0.2);
    }

    return 0.55;
  }, [bubble.age, bubble.maxAge]);

  // Update material and transforms
  useFrame(() => {
    if (!meshRef.current) return;

    // Update position
    meshRef.current.position.copy(bubble.position);

    // Apply distortion as non-uniform scale for wobble effect
    const distortion = bubble.distortion;
    meshRef.current.scale.set(
      bubble.radius * (2 - distortion),
      bubble.radius * distortion,
      bubble.radius * (2 - distortion * 0.5)
    );

    // Update rotation for visual wobble
    meshRef.current.rotation.copy(bubble.rotation);

    // Update material opacity
    material.opacity = opacity;

    // Update highlight position
    if (highlightRef.current) {
      highlightRef.current.position.set(
        bubble.radius * 0.3,
        bubble.radius * 0.35,
        bubble.radius * 0.2
      );
    }
  });

  // Handle pop on click/touch
  const handlePointerDown = useCallback(
    (e: any) => {
      if (e.stopPropagation) e.stopPropagation();
      onPop(bubble.id);
    },
    [bubble.id, onPop]
  );

  if (bubble.popped) return null;

  return (
    <group>
      {/* Main bubble sphere */}
      <mesh
        ref={meshRef}
        onPointerDown={handlePointerDown}
      >
        <sphereGeometry args={[1, 32, 32]} />
        <primitive object={material} attach="material" />

        {/* Inner highlight sphere for depth/reflection */}
        <mesh ref={highlightRef} scale={0.15}>
          <sphereGeometry args={[1, 12, 12]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.35}
            depthWrite={false}
          />
        </mesh>

        {/* Secondary smaller highlight */}
        <mesh position={[-0.2, 0.15, 0.25]} scale={0.08}>
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={0.2}
            depthWrite={false}
          />
        </mesh>
      </mesh>
    </group>
  );
}

// ============================================================================
// Optimized Bubble Batch Renderer
// ============================================================================

interface BubbleBatchProps {
  bubbles: Bubble[];
  onPop: (id: string) => void;
}

/**
 * Batch render multiple bubbles for better performance.
 * Uses instanced mesh for many bubbles.
 */
export function BubbleBatch({ bubbles, onPop }: BubbleBatchProps) {
  // For now, render individually (can be optimized with InstancedMesh later)
  return (
    <group name="bubbles">
      {bubbles.map((bubble) => (
        <Bubble3D key={bubble.id} bubble={bubble} onPop={onPop} />
      ))}
    </group>
  );
}

export default Bubble3D;

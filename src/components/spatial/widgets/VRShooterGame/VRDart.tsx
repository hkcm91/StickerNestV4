/**
 * VRDart - Throwable Dart Projectile
 *
 * A dart that can be thrown at targets with physics simulation.
 * Features:
 * - Realistic arc trajectory with gravity
 * - Rotation aligned to velocity
 * - Trail effect
 * - Collision detection
 */

import React, { useRef, useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DART_CONFIG, type DartData } from './types';

// ============================================================================
// Types
// ============================================================================

export interface VRDartProps {
  id: string;
  initialPosition: [number, number, number];
  initialVelocity: [number, number, number];
  onHit?: (id: string, hitPoint: THREE.Vector3) => void;
  onExpire?: (id: string) => void;
}

// ============================================================================
// Component
// ============================================================================

export function VRDart({
  id,
  initialPosition,
  initialVelocity,
  onHit,
  onExpire,
}: VRDartProps) {
  const groupRef = useRef<THREE.Group>(null);
  const positionRef = useRef(new THREE.Vector3(...initialPosition));
  const velocityRef = useRef(new THREE.Vector3(...initialVelocity));
  const spawnTime = useRef(Date.now());
  const hasExpired = useRef(false);
  const trailPositions = useRef<THREE.Vector3[]>([]);

  // Reset on id change
  useEffect(() => {
    positionRef.current.set(...initialPosition);
    velocityRef.current.set(...initialVelocity);
    spawnTime.current = Date.now();
    hasExpired.current = false;
    trailPositions.current = [];
  }, [id, initialPosition, initialVelocity]);

  // Cleanup on expire
  useEffect(() => {
    const timeout = setTimeout(() => {
      if (!hasExpired.current) {
        hasExpired.current = true;
        onExpire?.(id);
      }
    }, DART_CONFIG.lifetime);
    return () => clearTimeout(timeout);
  }, [id, onExpire]);

  // Physics update
  useFrame((state, delta) => {
    if (!groupRef.current || hasExpired.current) return;

    // Apply gravity
    velocityRef.current.y -= DART_CONFIG.gravity * delta;

    // Update position
    const movement = velocityRef.current.clone().multiplyScalar(delta);
    positionRef.current.add(movement);

    // Update group position
    groupRef.current.position.copy(positionRef.current);

    // Rotate dart to align with velocity
    if (velocityRef.current.length() > 0.1) {
      const direction = velocityRef.current.clone().normalize();
      const up = new THREE.Vector3(0, 1, 0);
      const quaternion = new THREE.Quaternion();

      // Point dart tip in direction of travel
      const matrix = new THREE.Matrix4();
      matrix.lookAt(new THREE.Vector3(), direction, up);
      quaternion.setFromRotationMatrix(matrix);
      groupRef.current.quaternion.copy(quaternion);

      // Rotate 90 degrees so the dart tip points forward
      groupRef.current.rotateX(Math.PI / 2);
    }

    // Update trail
    trailPositions.current.push(positionRef.current.clone());
    if (trailPositions.current.length > 10) {
      trailPositions.current.shift();
    }

    // Check if dart went too low (ground collision)
    if (positionRef.current.y < 0) {
      hasExpired.current = true;
      onExpire?.(id);
    }
  });

  // Trail geometry
  const trailGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(30); // 10 points * 3 coords
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, []);

  // Update trail geometry each frame
  useFrame(() => {
    if (trailPositions.current.length < 2) return;

    const positions = trailGeometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 10; i++) {
      const pos = trailPositions.current[i] || trailPositions.current[trailPositions.current.length - 1];
      if (pos) {
        positions.setXYZ(i, pos.x, pos.y, pos.z);
      }
    }
    positions.needsUpdate = true;
  });

  return (
    <group ref={groupRef} position={initialPosition}>
      {/* Dart body (cone) */}
      <mesh position={[0, 0, 0]}>
        <coneGeometry args={[DART_CONFIG.size * 0.3, DART_CONFIG.size * 2, 8]} />
        <meshStandardMaterial
          color={DART_CONFIG.color}
          metalness={0.3}
          roughness={0.5}
        />
      </mesh>

      {/* Dart tip */}
      <mesh position={[0, DART_CONFIG.size, 0]}>
        <coneGeometry args={[DART_CONFIG.size * 0.15, DART_CONFIG.size * 0.5, 8]} />
        <meshStandardMaterial
          color={DART_CONFIG.tipColor}
          metalness={0.5}
          roughness={0.3}
        />
      </mesh>

      {/* Tail fins */}
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[0, -DART_CONFIG.size * 0.8, 0]}
          rotation={[0, (i * Math.PI) / 2, 0]}
        >
          <planeGeometry args={[DART_CONFIG.tailLength, DART_CONFIG.size * 0.6]} />
          <meshStandardMaterial
            color={DART_CONFIG.color}
            side={THREE.DoubleSide}
            transparent
            opacity={0.9}
          />
        </mesh>
      ))}

      {/* Glow effect */}
      <pointLight
        color={DART_CONFIG.color}
        intensity={0.5}
        distance={0.5}
      />
    </group>
  );
}

// ============================================================================
// Dart Manager - Handles multiple darts
// ============================================================================

export interface DartManagerProps {
  darts: DartData[];
  onDartHit?: (id: string, hitPoint: THREE.Vector3) => void;
  onDartExpire?: (id: string) => void;
}

export function DartManager({
  darts,
  onDartHit,
  onDartExpire,
}: DartManagerProps) {
  return (
    <group name="dart-manager">
      {darts.map((dart) => (
        <VRDart
          key={dart.id}
          id={dart.id}
          initialPosition={dart.position}
          initialVelocity={dart.velocity}
          onHit={onDartHit}
          onExpire={onDartExpire}
        />
      ))}
    </group>
  );
}

export default VRDart;

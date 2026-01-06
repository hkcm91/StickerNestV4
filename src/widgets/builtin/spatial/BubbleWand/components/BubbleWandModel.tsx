/**
 * BubbleWand Widget - Wand Model Component
 *
 * 3D model of the bubble wand with:
 * - Wooden handle with decorative elements
 * - Metal ring with soap film
 * - Emissive glow when active
 * - Grab highlight effect
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WAND_DIMENSIONS } from '../types';

interface BubbleWandModelProps {
  /** Current world position */
  position: THREE.Vector3;
  /** Current world rotation */
  rotation: THREE.Quaternion;
  /** Wand color (affects handle and ring) */
  color: string;
  /** Whether wand is currently active (moving/producing bubbles) */
  isActive: boolean;
  /** Whether wand is currently grabbed */
  isGrabbed: boolean;
  /** Whether user is close enough to grab */
  canGrab?: boolean;
}

const {
  handleLength,
  handleRadiusTop,
  handleRadiusBottom,
  ringRadius,
  ringTube,
  filmRadius,
} = WAND_DIMENSIONS;

export function BubbleWandModel({
  position,
  rotation,
  color,
  isActive,
  isGrabbed,
  canGrab = false,
}: BubbleWandModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const filmRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  // Parse color
  const colorObj = useMemo(() => new THREE.Color(color), [color]);

  // Film material with iridescence
  const filmMaterial = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#88ddff',
        transparent: true,
        opacity: 0.2,
        transmission: 0.9,
        roughness: 0,
        metalness: 0,
        iridescence: 1.0,
        iridescenceIOR: 1.4,
        iridescenceThicknessRange: [100, 300],
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    []
  );

  // Update position/rotation and animate
  useFrame((state) => {
    if (!groupRef.current) return;

    // Update transforms
    groupRef.current.position.copy(position);
    groupRef.current.quaternion.copy(rotation);

    const time = state.clock.elapsedTime;

    // Animate film when active
    if (filmRef.current && filmMaterial) {
      // Wobble the film
      const wobble = Math.sin(time * 3) * 0.1 + 0.9;
      filmRef.current.scale.set(wobble, 1, wobble);

      // Animate opacity
      filmMaterial.opacity = isActive ? 0.25 + Math.sin(time * 2) * 0.05 : 0.15;
    }

    // Animate ring glow
    if (ringRef.current) {
      const ringMat = ringRef.current.material as THREE.MeshStandardMaterial;
      if (ringMat.emissiveIntensity !== undefined) {
        ringMat.emissiveIntensity = isActive
          ? 0.4 + Math.sin(time * 4) * 0.2
          : isGrabbed
          ? 0.3
          : canGrab
          ? 0.2
          : 0.1;
      }
    }
  });

  return (
    <group ref={groupRef}>
      {/* Handle */}
      <mesh position={[0, 0, handleLength / 2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry
          args={[handleRadiusTop, handleRadiusBottom, handleLength, 12]}
        />
        <meshStandardMaterial
          color={colorObj}
          metalness={0.2}
          roughness={0.7}
        />
      </mesh>

      {/* Handle grip ridges */}
      {[0.04, 0.06, 0.08].map((z, i) => (
        <mesh
          key={i}
          position={[0, 0, handleLength / 2 + z]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <torusGeometry args={[handleRadiusBottom * 1.1, 0.002, 8, 16]} />
          <meshStandardMaterial
            color={colorObj}
            metalness={0.3}
            roughness={0.5}
          />
        </mesh>
      ))}

      {/* Ring connector */}
      <mesh position={[0, 0, -0.01]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[ringTube, ringTube * 1.5, 0.02, 8]} />
        <meshStandardMaterial color={colorObj} metalness={0.5} roughness={0.3} />
      </mesh>

      {/* Main ring (bubble loop) */}
      <mesh ref={ringRef} position={[0, 0, -0.025]}>
        <torusGeometry args={[ringRadius, ringTube, 12, 48]} />
        <meshStandardMaterial
          color={colorObj}
          metalness={0.7}
          roughness={0.2}
          emissive={colorObj}
          emissiveIntensity={0.1}
        />
      </mesh>

      {/* Soap film in ring */}
      <mesh ref={filmRef} position={[0, 0, -0.025]}>
        <circleGeometry args={[filmRadius, 48]} />
        <primitive object={filmMaterial} attach="material" />
      </mesh>

      {/* Decorative star/gem on handle end */}
      <mesh
        position={[0, 0, handleLength - 0.01]}
        rotation={[Math.PI / 2, Math.PI / 4, 0]}
      >
        <octahedronGeometry args={[0.018]} />
        <meshStandardMaterial
          color="#ffd700"
          emissive="#ffd700"
          emissiveIntensity={isGrabbed ? 0.5 : 0.2}
          metalness={0.9}
          roughness={0.1}
        />
      </mesh>

      {/* Grab highlight ring (visible when can grab) */}
      {canGrab && !isGrabbed && (
        <mesh position={[0, 0, handleLength / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.03, 0.003, 8, 24]} />
          <meshBasicMaterial
            color="#00ff88"
            transparent
            opacity={0.5}
          />
        </mesh>
      )}

      {/* Grabbed indicator */}
      {isGrabbed && (
        <mesh position={[0, 0, handleLength / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.025, 0.004, 8, 24]} />
          <meshBasicMaterial
            color={colorObj}
            transparent
            opacity={0.7}
          />
        </mesh>
      )}
    </group>
  );
}

export default BubbleWandModel;

/**
 * CourseHole - Disc Golf Hole Environment
 *
 * Renders the playing environment including:
 * - Tee pad with markers
 * - Fairway (grass area)
 * - Trees and obstacles
 * - Distance markers
 * - Sky/ambient lighting
 */

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import type { HoleConfig, ObstacleConfig, ObstacleType } from './types';

// ============================================================================
// Constants
// ============================================================================

const FAIRWAY_WIDTH = 15;
const TEE_PAD_SIZE = { width: 1.5, depth: 3 };
const GRASS_COLOR = '#2d5a27';
const FAIRWAY_COLOR = '#3d7a37';
const TEE_PAD_COLOR = '#6b7280';

// ============================================================================
// Tee Pad Component
// ============================================================================

interface TeePadProps {
  position: [number, number, number];
}

function TeePad({ position }: TeePadProps) {
  return (
    <group position={position}>
      {/* Concrete pad - raised to avoid z-fighting */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[TEE_PAD_SIZE.width, TEE_PAD_SIZE.depth]} />
        <meshStandardMaterial color={TEE_PAD_COLOR} roughness={0.9} />
      </mesh>

      {/* Pad border */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[
          Math.max(TEE_PAD_SIZE.width, TEE_PAD_SIZE.depth) / 2 * 0.9,
          Math.max(TEE_PAD_SIZE.width, TEE_PAD_SIZE.depth) / 2,
          4
        ]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.8} />
      </mesh>

      {/* Tee markers */}
      {[-0.5, 0.5].map((x, i) => (
        <mesh key={i} position={[x, 0.04, TEE_PAD_SIZE.depth / 2 - 0.2]}>
          <cylinderGeometry args={[0.03, 0.03, 0.04, 8]} />
          <meshStandardMaterial color="#fbbf24" />
        </mesh>
      ))}

      {/* Hole sign */}
      <group position={[-TEE_PAD_SIZE.width / 2 - 0.3, 0.8, 0]}>
        <mesh>
          <boxGeometry args={[0.02, 1.6, 0.02]} />
          <meshStandardMaterial color="#4b5563" />
        </mesh>
        <mesh position={[0.1, 0.5, 0]}>
          <boxGeometry args={[0.2, 0.15, 0.02]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
      </group>
    </group>
  );
}

// ============================================================================
// Tree Component
// ============================================================================

interface TreeProps {
  position: [number, number, number];
  height?: number;
  trunkRadius?: number;
  foliageRadius?: number;
  variant?: number;
}

function Tree({
  position,
  height = 6,
  trunkRadius = 0.15,
  foliageRadius = 1.5,
  variant = 0,
}: TreeProps) {
  const foliageRef = useRef<THREE.Mesh>(null);

  // Subtle sway animation
  useFrame((state) => {
    if (foliageRef.current) {
      const time = state.clock.elapsedTime;
      foliageRef.current.rotation.z = Math.sin(time * 0.5 + variant) * 0.02;
      foliageRef.current.rotation.x = Math.sin(time * 0.3 + variant * 2) * 0.015;
    }
  });

  // Vary tree appearance
  const foliageColor = useMemo(() => {
    const colors = ['#1a4d1a', '#2d5a27', '#1f5922', '#264d26'];
    return colors[variant % colors.length];
  }, [variant]);

  return (
    <group position={position}>
      {/* Trunk */}
      <mesh position={[0, height * 0.3, 0]} castShadow>
        <cylinderGeometry args={[trunkRadius * 0.7, trunkRadius, height * 0.6, 8]} />
        <meshStandardMaterial color="#4a3728" roughness={0.9} />
      </mesh>

      {/* Foliage layers */}
      <group ref={foliageRef}>
        <mesh position={[0, height * 0.6, 0]} castShadow>
          <coneGeometry args={[foliageRadius, height * 0.5, 8]} />
          <meshStandardMaterial color={foliageColor} roughness={0.8} />
        </mesh>
        <mesh position={[0, height * 0.75, 0]} castShadow>
          <coneGeometry args={[foliageRadius * 0.7, height * 0.35, 8]} />
          <meshStandardMaterial color={foliageColor} roughness={0.8} />
        </mesh>
        <mesh position={[0, height * 0.88, 0]} castShadow>
          <coneGeometry args={[foliageRadius * 0.4, height * 0.25, 8]} />
          <meshStandardMaterial color={foliageColor} roughness={0.8} />
        </mesh>
      </group>

      {/* Shadow on ground - raised to avoid z-fighting */}
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[foliageRadius * 1.2, 16]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.2} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Obstacle Component
// ============================================================================

interface ObstacleProps {
  config: ObstacleConfig;
}

function Obstacle({ config }: ObstacleProps) {
  const { type, position, radius, height } = config;
  const pos: [number, number, number] = [position.x, position.y, position.z];

  switch (type) {
    case 'tree':
      return (
        <Tree
          position={pos}
          height={height || 6}
          trunkRadius={radius * 0.3}
          foliageRadius={radius * 3}
          variant={Math.floor(position.x + position.z)}
        />
      );

    case 'bush':
      return (
        <group position={pos}>
          <mesh position={[0, radius * 0.6, 0]} castShadow>
            <sphereGeometry args={[radius, 8, 8]} />
            <meshStandardMaterial color="#2d5a27" roughness={0.9} />
          </mesh>
        </group>
      );

    case 'rock':
      return (
        <group position={pos}>
          <mesh position={[0, radius * 0.4, 0]} castShadow>
            <dodecahedronGeometry args={[radius, 0]} />
            <meshStandardMaterial color="#6b7280" roughness={0.8} />
          </mesh>
        </group>
      );

    case 'water':
      return (
        <mesh position={[pos[0], 0.04, pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[radius, 32]} />
          <meshStandardMaterial
            color="#1e40af"
            roughness={0.2}
            metalness={0.3}
            transparent
            opacity={0.8}
          />
        </mesh>
      );

    case 'mando':
      // Mandatory path marker
      return (
        <group position={pos}>
          <mesh position={[0, (height || 2) / 2, 0]}>
            <cylinderGeometry args={[0.05, 0.05, height || 2, 8]} />
            <meshStandardMaterial color="#ef4444" />
          </mesh>
          <mesh position={[0, height || 2, 0]}>
            <boxGeometry args={[0.3, 0.2, 0.02]} />
            <meshStandardMaterial color="#ef4444" />
          </mesh>
          <Text
            position={[0, height || 2, 0.02]}
            fontSize={0.1}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
          >
            MANDO
          </Text>
        </group>
      );

    default:
      return null;
  }
}

// ============================================================================
// Distance Marker Component
// ============================================================================

interface DistanceMarkerProps {
  distance: number;
  position: [number, number, number];
}

function DistanceMarker({ distance, position }: DistanceMarkerProps) {
  return (
    <group position={position}>
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.08, 0.12, 16]} />
        <meshStandardMaterial color="#fbbf24" roughness={0.8} />
      </mesh>
      <Text
        position={[0, 0.05, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.08}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
      >
        {distance}m
      </Text>
    </group>
  );
}

// ============================================================================
// Fairway Grass Component
// ============================================================================

interface FairwayProps {
  teePosition: THREE.Vector3;
  basketPosition: THREE.Vector3;
}

function Fairway({ teePosition, basketPosition }: FairwayProps) {
  // Calculate fairway dimensions
  const direction = basketPosition.clone().sub(teePosition);
  const length = direction.length() + 20; // Extra padding
  const center = teePosition.clone().add(direction.multiplyScalar(0.5));

  // Calculate rotation to align with fairway
  const angle = Math.atan2(direction.x, direction.z);

  return (
    <group position={[center.x, 0, center.z]} rotation={[0, angle, 0]}>
      {/* Main fairway - raised to avoid z-fighting */}
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[FAIRWAY_WIDTH, length]} />
        <meshStandardMaterial color={FAIRWAY_COLOR} roughness={0.9} />
      </mesh>

      {/* Fairway stripes (mowing pattern) */}
      {Array.from({ length: Math.floor(length / 3) }).map((_, i) => (
        <mesh
          key={i}
          position={[0, 0.026, -length / 2 + i * 3 + 1.5]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[FAIRWAY_WIDTH - 1, 1.4]} />
          <meshStandardMaterial
            color={i % 2 === 0 ? '#4a8a44' : '#3d7a37'}
            roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// Main CourseHole Component
// ============================================================================

export interface CourseHoleProps {
  hole: HoleConfig;
  /** World position offset for the hole */
  worldOffset?: [number, number, number];
}

export function CourseHole({ hole, worldOffset = [0, 0, 0] }: CourseHoleProps) {
  const { teePosition, basket, obstacles, distance } = hole;

  // Generate distance markers
  const distanceMarkers = useMemo(() => {
    const markers: { distance: number; position: [number, number, number] }[] = [];
    const direction = basket.position.clone().sub(teePosition).normalize();

    // Markers every 25m
    for (let d = 25; d < distance; d += 25) {
      const pos = teePosition.clone().add(direction.clone().multiplyScalar(d));
      markers.push({
        distance: Math.round(distance - d),
        position: [pos.x + 3, 0, pos.z],
      });
    }

    return markers;
  }, [teePosition, basket.position, distance]);

  // Generate decorative trees along fairway edges
  const decorativeTrees = useMemo(() => {
    const trees: { position: [number, number, number]; variant: number }[] = [];
    const direction = basket.position.clone().sub(teePosition).normalize();
    const perpendicular = new THREE.Vector3(-direction.z, 0, direction.x);

    // Trees along both sides
    for (let d = 10; d < distance; d += 8 + Math.random() * 6) {
      const basePos = teePosition.clone().add(direction.clone().multiplyScalar(d));

      // Left side
      const leftOffset = FAIRWAY_WIDTH / 2 + 2 + Math.random() * 4;
      trees.push({
        position: [
          basePos.x + perpendicular.x * leftOffset,
          0,
          basePos.z + perpendicular.z * leftOffset,
        ],
        variant: Math.floor(d),
      });

      // Right side
      const rightOffset = FAIRWAY_WIDTH / 2 + 2 + Math.random() * 4;
      trees.push({
        position: [
          basePos.x - perpendicular.x * rightOffset,
          0,
          basePos.z - perpendicular.z * rightOffset,
        ],
        variant: Math.floor(d) + 1,
      });
    }

    return trees;
  }, [teePosition, basket.position, distance]);

  return (
    <group position={worldOffset}>
      {/* Ground plane - raised to y=0.02 to avoid z-fighting with scene floor */}
      <mesh position={[0, 0.02, -distance / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[100, distance + 40]} />
        <meshStandardMaterial color={GRASS_COLOR} roughness={0.9} />
      </mesh>

      {/* Fairway */}
      <Fairway teePosition={teePosition} basketPosition={basket.position} />

      {/* Tee pad */}
      <TeePad position={[teePosition.x, teePosition.y, teePosition.z]} />

      {/* Distance markers */}
      {distanceMarkers.map((marker, i) => (
        <DistanceMarker key={i} {...marker} />
      ))}

      {/* Obstacles */}
      {obstacles?.map((obstacle, i) => (
        <Obstacle key={i} config={obstacle} />
      ))}

      {/* Decorative trees */}
      {decorativeTrees.map((tree, i) => (
        <Tree key={`deco-${i}`} position={tree.position} variant={tree.variant} />
      ))}

      {/* Ambient lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[20, 30, 10]}
        intensity={1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={100}
        shadow-camera-left={-50}
        shadow-camera-right={50}
        shadow-camera-top={50}
        shadow-camera-bottom={-50}
      />

      {/* Sky hemisphere light */}
      <hemisphereLight
        args={['#87ceeb', GRASS_COLOR, 0.6]}
      />
    </group>
  );
}

export default CourseHole;

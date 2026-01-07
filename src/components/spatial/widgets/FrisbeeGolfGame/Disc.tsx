/**
 * Disc - 3D Frisbee Golf Disc Component
 *
 * Renders a realistic disc golf disc with:
 * - Proper disc geometry (rim, flight plate, dome)
 * - Dynamic materials based on disc type
 * - Flight trail effect
 * - Spin animation
 * - State-based visual feedback
 */

import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Trail } from '@react-three/drei';
import type { DiscData, DiscConfig, DiscFlightState } from './types';

// ============================================================================
// Constants
// ============================================================================

/** Disc geometry dimensions (scaled for VR) */
const DISC_GEOMETRY = {
  outerRadius: 0.1065, // Standard disc radius
  innerRadius: 0.08, // Flight plate radius
  rimHeight: 0.012, // Rim depth
  domeHeight: 0.008, // Center dome height
  segments: 32,
};

/** Trail configuration */
const TRAIL_CONFIG = {
  width: 0.08,
  length: 30,
  decay: 2,
  attenuation: (width: number) => width * 0.8,
};

// ============================================================================
// Disc Geometry
// ============================================================================

/**
 * Create custom disc geometry with rim and dome
 */
function createDiscGeometry(): THREE.BufferGeometry {
  const { outerRadius, innerRadius, rimHeight, domeHeight, segments } = DISC_GEOMETRY;

  // Create shape profile for lathe
  const points: THREE.Vector2[] = [];

  // Bottom of rim (outer edge)
  points.push(new THREE.Vector2(outerRadius, 0));

  // Inside of rim
  points.push(new THREE.Vector2(outerRadius, rimHeight));
  points.push(new THREE.Vector2(innerRadius + 0.005, rimHeight));

  // Flight plate with dome
  const domeSteps = 8;
  for (let i = 0; i <= domeSteps; i++) {
    const t = i / domeSteps;
    const x = innerRadius * (1 - t);
    // Parabolic dome profile
    const y = rimHeight + domeHeight * (1 - t * t);
    points.push(new THREE.Vector2(x, y));
  }

  // Create lathe geometry (rotate profile around Y axis)
  const geometry = new THREE.LatheGeometry(points, segments);

  // Flip to correct orientation (dome up)
  geometry.rotateX(Math.PI);

  geometry.computeVertexNormals();

  return geometry;
}

// ============================================================================
// Sub-components
// ============================================================================

interface DiscMeshProps {
  config: DiscConfig;
  isHeld: boolean;
  isFlying: boolean;
}

// Pre-created shared geometries for all discs (avoid recreating per instance)
const SHARED_STAMP_GEOMETRY = new THREE.RingGeometry(0.02, 0.05, 32);
const SHARED_DOT_GEOMETRY = new THREE.CircleGeometry(0.008, 16);

// ============================================================================
// Material Pooling (avoid creating new materials for same colors)
// ============================================================================

interface MaterialConfig {
  color: string;
  metalness: number;
  roughness: number;
  envMapIntensity?: number;
  side?: THREE.Side;
}

const materialCache = new Map<string, THREE.MeshStandardMaterial>();

/**
 * Get a pooled material by configuration. Returns cached material if same
 * config was requested before, otherwise creates and caches a new one.
 */
function getPooledMaterial(config: MaterialConfig): THREE.MeshStandardMaterial {
  const key = `${config.color}-${config.metalness}-${config.roughness}-${config.side || 'front'}`;

  let material = materialCache.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      color: config.color,
      metalness: config.metalness,
      roughness: config.roughness,
      envMapIntensity: config.envMapIntensity ?? 1,
      side: config.side ?? THREE.FrontSide,
    });
    materialCache.set(key, material);
  }

  return material;
}

/**
 * The actual disc mesh with materials
 */
function DiscMesh({ config, isHeld, isFlying }: DiscMeshProps) {
  const geometry = useMemo(() => createDiscGeometry(), []);

  // Use pooled materials (shared across all discs with same colors)
  const materials = useMemo(() => ({
    body: getPooledMaterial({
      color: config.color,
      metalness: 0.1,
      roughness: 0.6,
      envMapIntensity: 0.5,
    }),
    stamp: getPooledMaterial({
      color: config.accentColor,
      metalness: 0.3,
      roughness: 0.4,
      side: THREE.DoubleSide,
    }),
    dot: getPooledMaterial({
      color: config.accentColor,
      metalness: 0.5,
      roughness: 0.3,
      side: THREE.DoubleSide,
    }),
  }), [config.color, config.accentColor]);

  // Glow intensity based on state
  const glowIntensity = isHeld ? 0.5 : isFlying ? 0.3 : 0.1;

  return (
    <group>
      {/* Main disc body - using memoized material */}
      <mesh geometry={geometry} material={materials.body} castShadow receiveShadow />

      {/* Stamp/accent on top - using shared geometry and memoized material */}
      <mesh
        position={[0, 0.015, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={SHARED_STAMP_GEOMETRY}
        material={materials.stamp}
      />

      {/* Center dot - using shared geometry and memoized material */}
      <mesh
        position={[0, 0.016, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        geometry={SHARED_DOT_GEOMETRY}
        material={materials.dot}
      />

      {/* Glow effect when active */}
      {(isHeld || isFlying) && (
        <pointLight
          color={config.color}
          intensity={glowIntensity}
          distance={0.5}
          position={[0, 0.02, 0]}
        />
      )}
    </group>
  );
}

interface FlightTrailProps {
  discRef: React.RefObject<THREE.Group>;
  color: string;
  isFlying: boolean;
}

/**
 * Trail effect behind flying disc
 */
function FlightTrail({ discRef, color, isFlying }: FlightTrailProps) {
  if (!isFlying || !discRef.current) return null;

  return (
    <Trail
      target={discRef}
      width={TRAIL_CONFIG.width}
      length={TRAIL_CONFIG.length}
      decay={TRAIL_CONFIG.decay}
      attenuation={TRAIL_CONFIG.attenuation}
      color={color}
    />
  );
}

// ============================================================================
// Main Disc Component
// ============================================================================

export interface DiscProps {
  /** Disc data including config and flight state */
  data: DiscData;
  /** Callback when disc is grabbed */
  onGrab?: (discId: string, hand: 'left' | 'right') => void;
  /** Callback when disc is released */
  onRelease?: (discId: string) => void;
  /** Is this disc currently held */
  isHeld?: boolean;
  /** Override position (for held disc following hand) */
  heldPosition?: THREE.Vector3;
  /** Override rotation (for held disc) */
  heldRotation?: THREE.Quaternion;
}

export function Disc({
  data,
  onGrab,
  onRelease,
  isHeld = false,
  heldPosition,
  heldRotation,
}: DiscProps) {
  const groupRef = useRef<THREE.Group>(null);
  const spinRef = useRef(0);

  const { config, flight } = data;
  const isFlying = flight.state === 'flying' || flight.state === 'landing';
  const isStopped = flight.state === 'stopped';

  // Update position and rotation each frame
  useFrame((_, delta) => {
    if (!groupRef.current) return;

    if (isHeld && heldPosition && heldRotation) {
      // Follow hand position when held
      groupRef.current.position.copy(heldPosition);
      groupRef.current.quaternion.copy(heldRotation);
    } else if (isFlying || flight.state === 'landing') {
      // Use physics state
      groupRef.current.position.copy(flight.position);
      groupRef.current.quaternion.copy(flight.rotation);

      // Apply spin rotation
      spinRef.current += flight.angularVelocity * delta;
      const spinQuat = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        spinRef.current
      );
      groupRef.current.quaternion.multiply(spinQuat);
    } else if (isStopped) {
      // Disc at rest
      groupRef.current.position.copy(flight.position);
      // Lay flat on ground
      groupRef.current.quaternion.setFromEuler(new THREE.Euler(0, spinRef.current, 0));
    } else {
      // Idle state - slight hover animation
      groupRef.current.position.copy(flight.position);
      groupRef.current.position.y += Math.sin(Date.now() * 0.003) * 0.01;
    }
  });

  // Handle pointer events for grabbing
  const handlePointerDown = (event: THREE.Event) => {
    event.stopPropagation();
    // Determine hand from controller (simplified - would use XR input in real impl)
    onGrab?.(data.id, 'right');
  };

  return (
    <group ref={groupRef} name={`disc-${data.id}`}>
      {/* Interactive mesh for grabbing */}
      <mesh
        onPointerDown={handlePointerDown}
        visible={false}
      >
        <cylinderGeometry args={[DISC_GEOMETRY.outerRadius * 1.2, DISC_GEOMETRY.outerRadius * 1.2, 0.03, 16]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* Actual disc visuals */}
      <DiscMesh config={config} isHeld={isHeld} isFlying={isFlying} />

      {/* Flight trail */}
      <FlightTrail discRef={groupRef} color={config.color} isFlying={isFlying} />

      {/* Ground shadow when flying */}
      {isFlying && flight.position.y > 0.5 && (
        <mesh
          position={[0, -flight.position.y + 0.01, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <circleGeometry args={[DISC_GEOMETRY.outerRadius * 0.8, 16]} />
          <meshBasicMaterial
            color="#000000"
            transparent
            opacity={Math.max(0.1, 0.4 - flight.position.y * 0.05)}
          />
        </mesh>
      )}

      {/* Grab indicator when idle */}
      {flight.state === 'idle' && !isHeld && (
        <GrabIndicator color={config.color} />
      )}
    </group>
  );
}

// ============================================================================
// Grab Indicator
// ============================================================================

interface GrabIndicatorProps {
  color: string;
}

function GrabIndicator({ color }: GrabIndicatorProps) {
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    if (!ringRef.current) return;
    // Pulsing animation
    const scale = 1 + Math.sin(Date.now() * 0.005) * 0.1;
    ringRef.current.scale.setScalar(scale);
  });

  return (
    <mesh ref={ringRef} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <ringGeometry args={[DISC_GEOMETRY.outerRadius * 1.1, DISC_GEOMETRY.outerRadius * 1.2, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.5} side={THREE.DoubleSide} />
    </mesh>
  );
}

// ============================================================================
// Disc Preview (for selection UI)
// ============================================================================

export interface DiscPreviewProps {
  config: DiscConfig;
  position?: [number, number, number];
  scale?: number;
  onClick?: () => void;
  isSelected?: boolean;
}

export function DiscPreview({
  config,
  position = [0, 0, 0],
  scale = 1,
  onClick,
  isSelected = false,
}: DiscPreviewProps) {
  const groupRef = useRef<THREE.Group>(null);

  // Slow rotation animation
  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.5;
    }
  });

  return (
    <group position={position} scale={scale}>
      <group ref={groupRef}>
        <DiscMesh config={config} isHeld={false} isFlying={false} />
      </group>

      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[DISC_GEOMETRY.outerRadius * 1.3, DISC_GEOMETRY.outerRadius * 1.5, 32]} />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.6} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Click target */}
      <mesh onClick={onClick} visible={false}>
        <cylinderGeometry args={[DISC_GEOMETRY.outerRadius * 1.5, DISC_GEOMETRY.outerRadius * 1.5, 0.05, 16]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>
    </group>
  );
}

export default Disc;

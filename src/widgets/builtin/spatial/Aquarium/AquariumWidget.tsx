/**
 * Aquarium Widget - 3D Component
 *
 * Stylized aquarium tank with animated fish and bubbles.
 */

import React, { useMemo, useRef } from 'react';
import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ============================================================================
// Types
// ============================================================================

export interface AquariumProps {
  position?: [number, number, number];
  scale?: number;
  fishCount?: number;
  bubbleCount?: number;
}

interface FishSpec {
  id: string;
  color: string;
  size: number;
  speed: number;
  radiusX: number;
  radiusZ: number;
  height: number;
  phase: number;
  wobble: number;
  center: [number, number, number];
}

interface BubbleSpec {
  id: string;
  origin: [number, number, number];
  size: number;
  speed: number;
  maxHeight: number;
  jitter: number;
}

// ============================================================================
// Constants
// ============================================================================

const TANK = {
  width: 1.2,
  height: 0.7,
  depth: 0.5,
  glass: 0.02,
};

const WATER = {
  height: 0.52,
};

const SAND = {
  height: 0.06,
};

const FISH_COLORS = ['#f97316', '#38bdf8', '#a78bfa', '#facc15', '#34d399', '#fb7185'];

// ============================================================================
// Fish
// ============================================================================

function Fish({ spec }: { spec: FishSpec }) {
  const groupRef = useRef<THREE.Group>(null);
  const tailRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!groupRef.current) return;

    const t = clock.elapsedTime * spec.speed + spec.phase;
    const x = Math.cos(t) * spec.radiusX + spec.center[0];
    const z = Math.sin(t) * spec.radiusZ + spec.center[2];
    const y = spec.height + Math.sin(t * 2 + spec.wobble) * 0.04;

    const dx = -Math.sin(t) * spec.radiusX;
    const dz = Math.cos(t) * spec.radiusZ;
    const yaw = Math.atan2(dz, dx);

    groupRef.current.position.set(x, y, z);
    groupRef.current.rotation.set(0, yaw, Math.sin(t * 4 + spec.wobble) * 0.12);

    if (tailRef.current) {
      tailRef.current.rotation.z = Math.PI / 2 + Math.sin(t * 9 + spec.wobble) * 0.6;
    }
  });

  return (
    <group ref={groupRef} scale={spec.size}>
      <mesh scale={[1.4, 0.7, 0.6]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial
          color={spec.color}
          emissive={spec.color}
          emissiveIntensity={0.2}
          roughness={0.35}
          metalness={0.1}
        />
      </mesh>
      <mesh position={[0.12, 0, 0]} scale={[0.7, 0.65, 0.6]}>
        <sphereGeometry args={[0.1, 16, 16]} />
        <meshStandardMaterial
          color={spec.color}
          emissive={spec.color}
          emissiveIntensity={0.2}
          roughness={0.35}
          metalness={0.1}
        />
      </mesh>
      <mesh ref={tailRef} position={[-0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.08, 0.18, 12]} />
        <meshStandardMaterial
          color={spec.color}
          emissive={spec.color}
          emissiveIntensity={0.15}
          roughness={0.4}
        />
      </mesh>
      <mesh position={[0.02, 0.1, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.03, 0.08, 10]} />
        <meshStandardMaterial color={spec.color} emissive={spec.color} emissiveIntensity={0.1} />
      </mesh>
      <mesh position={[0.06, 0.04, 0.06]}>
        <sphereGeometry args={[0.02, 10, 10]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} />
      </mesh>
      <mesh position={[0.07, 0.04, 0.08]}>
        <sphereGeometry args={[0.01, 8, 8]} />
        <meshStandardMaterial color="#111827" roughness={0.2} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Bubbles
// ============================================================================

function Bubble({ spec }: { spec: BubbleSpec }) {
  const ref = useRef<THREE.Mesh>(null);
  const offset = useMemo(() => {
    const range = Math.max(0, spec.maxHeight - spec.origin[1]);
    return Math.random() * range;
  }, [spec.maxHeight, spec.origin[1]]);

  useFrame((_, delta) => {
    if (!ref.current) return;
    let nextY = ref.current.position.y + delta * spec.speed;
    if (nextY > spec.maxHeight) {
      nextY = spec.origin[1] + Math.random() * 0.05;
      ref.current.position.x = spec.origin[0] + (Math.random() - 0.5) * spec.jitter;
      ref.current.position.z = spec.origin[2] + (Math.random() - 0.5) * spec.jitter;
    }
    ref.current.position.y = nextY;
  });

  return (
    <mesh ref={ref} position={[spec.origin[0], spec.origin[1] + offset, spec.origin[2]]}>
      <sphereGeometry args={[spec.size, 10, 10]} />
      <meshStandardMaterial color="#d9f3ff" transparent opacity={0.55} roughness={0.1} />
    </mesh>
  );
}

// ============================================================================
// Seaweed
// ============================================================================

function Seaweed({
  base,
  height,
  color,
  swaySpeed,
  swayAmount,
}: {
  base: [number, number, number];
  height: number;
  color: string;
  swaySpeed: number;
  swayAmount: number;
}) {
  const ref = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.rotation.z = Math.sin(clock.elapsedTime * swaySpeed) * swayAmount;
  });

  return (
    <group ref={ref} position={base}>
      <mesh position={[0, height / 2, 0]}>
        <cylinderGeometry args={[0.02, 0.04, height, 6]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.15} />
      </mesh>
      <mesh position={[0.02, height * 0.75, 0]}>
        <sphereGeometry args={[0.04, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.2} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function Aquarium3D({
  position = [0, 0.75, -1.4],
  scale = 1,
  fishCount = 7,
  bubbleCount = 14,
}: AquariumProps) {
  const innerWidth = TANK.width - TANK.glass * 2;
  const innerDepth = TANK.depth - TANK.glass * 2;
  const swimX = innerWidth / 2 - 0.12;
  const swimZ = innerDepth / 2 - 0.1;
  const swimYMin = TANK.glass + SAND.height + 0.08;
  const swimYMax = WATER.height - 0.08;
  const waterSurfaceY = WATER.height + TANK.glass * 0.25;

  const fishSpecs = useMemo(() => {
    return Array.from({ length: fishCount }).map((_, index) => {
      const direction = Math.random() > 0.5 ? 1 : -1;
      const radiusX = swimX * (0.55 + Math.random() * 0.4);
      const radiusZ = swimZ * (0.55 + Math.random() * 0.4);
      const height = THREE.MathUtils.lerp(swimYMin, swimYMax, Math.random());
      const center: [number, number, number] = [
        (Math.random() - 0.5) * 0.1,
        0,
        (Math.random() - 0.5) * 0.08,
      ];

      return {
        id: `fish-${index}`,
        color: FISH_COLORS[index % FISH_COLORS.length],
        size: 0.7 + Math.random() * 0.35,
        speed: direction * (0.35 + Math.random() * 0.5),
        radiusX,
        radiusZ,
        height,
        phase: Math.random() * Math.PI * 2,
        wobble: Math.random() * Math.PI * 2,
        center,
      };
    });
  }, [fishCount, swimX, swimZ, swimYMin, swimYMax]);

  const bubbleSpecs = useMemo(() => {
    return Array.from({ length: bubbleCount }).map((_, index) => {
      const origin: [number, number, number] = [
        (Math.random() - 0.5) * innerWidth * 0.6,
        TANK.glass + SAND.height * 0.6,
        (Math.random() - 0.5) * innerDepth * 0.6,
      ];

      return {
        id: `bubble-${index}`,
        origin,
        size: 0.012 + Math.random() * 0.012,
        speed: 0.2 + Math.random() * 0.25,
        maxHeight: waterSurfaceY,
        jitter: 0.06,
      };
    });
  }, [bubbleCount, innerWidth, innerDepth, waterSurfaceY]);

  const surfaceRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!surfaceRef.current) return;
    surfaceRef.current.position.y = waterSurfaceY + Math.sin(clock.elapsedTime * 0.8) * 0.005;
    surfaceRef.current.rotation.z = Math.sin(clock.elapsedTime * 0.4) * 0.02;
  });

  return (
    <group position={position} scale={scale} name="aquarium-widget">
      <RoundedBox
        args={[TANK.width + 0.12, 0.08, TANK.depth + 0.12]}
        radius={0.04}
        smoothness={4}
        position={[0, -0.04, 0]}
      >
        <meshStandardMaterial color="#1f2937" roughness={0.8} metalness={0.1} />
      </RoundedBox>

      <RoundedBox
        args={[TANK.width, TANK.height, TANK.depth]}
        radius={0.04}
        smoothness={5}
        position={[0, TANK.height / 2, 0]}
      >
        <meshPhysicalMaterial
          color="#c7e7ff"
          transparent
          opacity={0.18}
          roughness={0.05}
          metalness={0}
          transmission={0.8}
          thickness={0.04}
        />
      </RoundedBox>

      <RoundedBox
        args={[innerWidth, WATER.height, innerDepth]}
        radius={0.03}
        smoothness={4}
        position={[0, WATER.height / 2 + TANK.glass * 0.5, 0]}
      >
        <meshStandardMaterial
          color="#3ba5d7"
          transparent
          opacity={0.45}
          roughness={0.2}
          emissive="#1f5c7a"
          emissiveIntensity={0.2}
        />
      </RoundedBox>

      <RoundedBox
        args={[innerWidth, SAND.height, innerDepth]}
        radius={0.02}
        smoothness={4}
        position={[0, TANK.glass + SAND.height / 2, 0]}
      >
        <meshStandardMaterial color="#d2a679" roughness={0.9} />
      </RoundedBox>

      <mesh ref={surfaceRef} position={[0, waterSurfaceY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[innerWidth, innerDepth, 8, 8]} />
        <meshStandardMaterial color="#86d6ff" transparent opacity={0.35} roughness={0.1} />
      </mesh>

      <Seaweed
        base={[innerWidth * 0.28, TANK.glass + SAND.height, innerDepth * 0.18]}
        height={0.28}
        color="#2dd4bf"
        swaySpeed={1.8}
        swayAmount={0.18}
      />
      <Seaweed
        base={[-innerWidth * 0.32, TANK.glass + SAND.height, -innerDepth * 0.12]}
        height={0.24}
        color="#34d399"
        swaySpeed={1.4}
        swayAmount={0.14}
      />

      <mesh position={[innerWidth * 0.18, TANK.glass + SAND.height / 2, -innerDepth * 0.2]}>
        <dodecahedronGeometry args={[0.08, 0]} />
        <meshStandardMaterial color="#8b6b4f" roughness={0.85} />
      </mesh>
      <mesh position={[-innerWidth * 0.25, TANK.glass + SAND.height / 2, innerDepth * 0.25]}>
        <dodecahedronGeometry args={[0.1, 0]} />
        <meshStandardMaterial color="#7c5c46" roughness={0.85} />
      </mesh>

      {bubbleSpecs.map((spec) => (
        <Bubble key={spec.id} spec={spec} />
      ))}

      {fishSpecs.map((spec) => (
        <Fish key={spec.id} spec={spec} />
      ))}

      <pointLight position={[0, TANK.height + 0.2, 0]} intensity={0.4} color="#bfe7ff" />
      <pointLight position={[0.4, TANK.height * 0.6, 0.2]} intensity={0.2} color="#7dd3fc" />
    </group>
  );
}

export default Aquarium3D;

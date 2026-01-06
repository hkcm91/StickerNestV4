/**
 * SnareDrum Widget - 3D Drum Model
 *
 * Realistic snare drum model with:
 * - Metal shell with subtle reflections
 * - Chrome hoops and lugs
 * - Coated batter head
 * - Snare wires visible through transparent bottom head
 * - Tension rods and lug casings
 */

import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DRUM_DIMENSIONS, DRUM_COLORS } from '../types';

interface DrumModelProps {
  /** Optional scale multiplier */
  scale?: number;
  /** Whether snare is engaged (affects visual) */
  snareOn?: boolean;
  /** Hit intensity for visual feedback (0-1, triggers head displacement) */
  hitIntensity?: number;
  /** Position on head where last hit occurred (normalized -1 to 1) */
  hitPosition?: THREE.Vector2;
}

export function DrumModel({
  scale = 1,
  snareOn = true,
  hitIntensity = 0,
  hitPosition,
}: DrumModelProps) {
  const groupRef = useRef<THREE.Group>(null);
  const topHeadRef = useRef<THREE.Mesh>(null);
  const hitIntensityRef = useRef(0);

  // Animate head when hit
  useFrame((state, delta) => {
    // Decay hit intensity
    hitIntensityRef.current = THREE.MathUtils.lerp(hitIntensityRef.current, hitIntensity, 0.3);

    if (topHeadRef.current) {
      // Subtle displacement on hit
      const displacement = hitIntensityRef.current * 0.002;
      topHeadRef.current.position.y = DRUM_DIMENSIONS.depth / 2 + displacement;
    }
  });

  // Create materials
  const shellMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: DRUM_COLORS.shell,
    metalness: 0.8,
    roughness: 0.25,
    envMapIntensity: 1.2,
  }), []);

  const chromeMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: DRUM_COLORS.hoop,
    metalness: 0.95,
    roughness: 0.1,
    envMapIntensity: 1.5,
  }), []);

  const headMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: DRUM_COLORS.head,
    metalness: 0.0,
    roughness: 0.6,
    side: THREE.DoubleSide,
  }), []);

  const bottomHeadMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: DRUM_COLORS.headTransparent,
    metalness: 0.0,
    roughness: 0.4,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
  }), []);

  const snareMaterial = useMemo(() => new THREE.MeshStandardMaterial({
    color: DRUM_COLORS.snareWires,
    metalness: 0.7,
    roughness: 0.3,
  }), []);

  const { radius, depth, hoopHeight, hoopWidth, lugCount, lugWidth, lugHeight, lugDepth } = DRUM_DIMENSIONS;

  // Generate lug positions
  const lugPositions = useMemo(() => {
    const positions: Array<{ angle: number; y: number }> = [];
    for (let i = 0; i < lugCount; i++) {
      const angle = (i / lugCount) * Math.PI * 2;
      // Lugs at top and bottom
      positions.push({ angle, y: depth / 2 - lugHeight / 2 - 0.01 });
      positions.push({ angle, y: -depth / 2 + lugHeight / 2 + 0.01 });
    }
    return positions;
  }, [lugCount, depth, lugHeight]);

  return (
    <group ref={groupRef} scale={scale}>
      {/* Shell - Main drum body */}
      <mesh material={shellMaterial}>
        <cylinderGeometry args={[radius, radius, depth, 64, 1, true]} />
      </mesh>

      {/* Shell inner surface (slightly darker) */}
      <mesh>
        <cylinderGeometry args={[radius - 0.002, radius - 0.002, depth - 0.002, 64, 1, true]} />
        <meshStandardMaterial
          color={DRUM_COLORS.shellAccent}
          metalness={0.6}
          roughness={0.4}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Top hoop (batter side) */}
      <mesh position={[0, depth / 2, 0]} rotation={[Math.PI / 2, 0, 0]} material={chromeMaterial}>
        <torusGeometry args={[radius + hoopWidth / 2, hoopWidth / 2, 16, 64]} />
      </mesh>

      {/* Bottom hoop (snare side) */}
      <mesh position={[0, -depth / 2, 0]} rotation={[Math.PI / 2, 0, 0]} material={chromeMaterial}>
        <torusGeometry args={[radius + hoopWidth / 2, hoopWidth / 2, 16, 64]} />
      </mesh>

      {/* Top drum head (batter) */}
      <mesh
        ref={topHeadRef}
        position={[0, depth / 2, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={headMaterial}
      >
        <circleGeometry args={[radius - 0.005, 64]} />
      </mesh>

      {/* Bottom drum head (resonant/snare) */}
      <mesh
        position={[0, -depth / 2, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={bottomHeadMaterial}
      >
        <circleGeometry args={[radius - 0.005, 64]} />
      </mesh>

      {/* Lugs */}
      {lugPositions.map((pos, i) => (
        <group
          key={`lug-${i}`}
          position={[
            Math.cos(pos.angle) * (radius + lugDepth / 2),
            pos.y,
            Math.sin(pos.angle) * (radius + lugDepth / 2),
          ]}
          rotation={[0, -pos.angle + Math.PI / 2, 0]}
        >
          {/* Lug casing */}
          <mesh material={chromeMaterial}>
            <boxGeometry args={[lugWidth, lugHeight, lugDepth]} />
          </mesh>
          {/* Tension rod hole */}
          <mesh position={[0, 0, -lugDepth / 2 + 0.002]}>
            <cylinderGeometry args={[0.003, 0.003, lugDepth, 8]} />
            <meshStandardMaterial color="#404040" metalness={0.5} roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* Tension rods (one per lug) */}
      {Array.from({ length: lugCount }).map((_, i) => {
        const angle = (i / lugCount) * Math.PI * 2;
        return (
          <group key={`rod-${i}`}>
            {/* Top tension rod */}
            <mesh
              position={[
                Math.cos(angle) * (radius + hoopWidth / 2),
                depth / 2 - 0.01,
                Math.sin(angle) * (radius + hoopWidth / 2),
              ]}
            >
              <cylinderGeometry args={[0.004, 0.004, 0.02, 8]} />
              <meshStandardMaterial color={DRUM_COLORS.tensionRod} metalness={0.7} roughness={0.4} />
            </mesh>
            {/* Bottom tension rod */}
            <mesh
              position={[
                Math.cos(angle) * (radius + hoopWidth / 2),
                -depth / 2 + 0.01,
                Math.sin(angle) * (radius + hoopWidth / 2),
              ]}
            >
              <cylinderGeometry args={[0.004, 0.004, 0.02, 8]} />
              <meshStandardMaterial color={DRUM_COLORS.tensionRod} metalness={0.7} roughness={0.4} />
            </mesh>
          </group>
        );
      })}

      {/* Snare wires (visible through bottom head) */}
      {snareOn && (
        <group position={[0, -depth / 2 - 0.002, 0]}>
          {/* Snare strainer plates */}
          <mesh position={[radius * 0.85, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <boxGeometry args={[0.025, 0.002, 0.015]} />
            <meshStandardMaterial color={DRUM_COLORS.hoop} metalness={0.9} roughness={0.1} />
          </mesh>
          <mesh position={[-radius * 0.85, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <boxGeometry args={[0.025, 0.002, 0.015]} />
            <meshStandardMaterial color={DRUM_COLORS.hoop} metalness={0.9} roughness={0.1} />
          </mesh>

          {/* Snare wires (16 wires) */}
          {Array.from({ length: 16 }).map((_, i) => {
            const wireZ = (i - 7.5) * 0.008;
            return (
              <mesh
                key={`wire-${i}`}
                position={[0, -0.001, wireZ]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[0.0003, 0.0003, radius * 1.5, 4]} />
                <primitive object={snareMaterial} />
              </mesh>
            );
          })}
        </group>
      )}

      {/* Snare throw-off lever */}
      <group
        position={[
          radius + 0.015,
          0,
          0,
        ]}
        rotation={[0, Math.PI / 2, 0]}
      >
        {/* Throw-off body */}
        <mesh material={chromeMaterial}>
          <boxGeometry args={[0.02, depth * 0.4, 0.015]} />
        </mesh>
        {/* Lever */}
        <mesh
          position={[0, depth * 0.15, 0.012]}
          rotation={[snareOn ? 0 : Math.PI * 0.3, 0, 0]}
        >
          <boxGeometry args={[0.008, 0.025, 0.003]} />
          <meshStandardMaterial color={DRUM_COLORS.tensionRod} metalness={0.6} roughness={0.4} />
        </mesh>
      </group>

      {/* Air vent hole */}
      <mesh
        position={[radius + 0.001, 0, 0]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <cylinderGeometry args={[0.006, 0.006, 0.003, 16]} />
        <meshStandardMaterial color="#1a1a1a" metalness={0.3} roughness={0.7} />
      </mesh>
    </group>
  );
}

export default DrumModel;

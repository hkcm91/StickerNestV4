/**
 * SnareDrum Widget - Hit Zone Visualizer
 *
 * Debug visualization showing the different hit zones on the drum:
 * - Center (warmest, fullest sound)
 * - Mid (balanced)
 * - Edge (thinner, more attack)
 * - Rim (rimshot/rimclick zone)
 */

import { useMemo } from 'react';
import * as THREE from 'three';
import { DRUM_DIMENSIONS, HIT_ZONE_THRESHOLDS } from '../types';

interface HitZoneVisualizerProps {
  /** Show the visualizer */
  visible?: boolean;
  /** Opacity of the overlay */
  opacity?: number;
}

export function HitZoneVisualizer({
  visible = true,
  opacity = 0.3,
}: HitZoneVisualizerProps) {
  const { radius, depth } = DRUM_DIMENSIONS;
  const { center, mid, edge, rim } = HIT_ZONE_THRESHOLDS;

  // Zone colors
  const colors = useMemo(() => ({
    center: new THREE.Color(0xff4444),  // Red
    mid: new THREE.Color(0xffaa44),     // Orange
    edge: new THREE.Color(0xffff44),    // Yellow
    rim: new THREE.Color(0x44ff44),     // Green
  }), []);

  if (!visible) return null;

  return (
    <group position={[0, depth / 2 + 0.001, 0]}>
      {/* Center zone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0, radius * center, 32]} />
        <meshBasicMaterial
          color={colors.center}
          transparent
          opacity={opacity}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Mid zone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * center, radius * mid, 32]} />
        <meshBasicMaterial
          color={colors.mid}
          transparent
          opacity={opacity}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Edge zone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * mid, radius * edge, 32]} />
        <meshBasicMaterial
          color={colors.edge}
          transparent
          opacity={opacity}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Rim zone */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[radius * edge, radius * rim, 32]} />
        <meshBasicMaterial
          color={colors.rim}
          transparent
          opacity={opacity}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Zone labels */}
      {/* (Text would require @react-three/drei Text component) */}
    </group>
  );
}

export default HitZoneVisualizer;

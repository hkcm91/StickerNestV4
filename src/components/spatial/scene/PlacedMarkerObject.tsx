/**
 * Placed Marker Object
 *
 * Visual marker for AR-placed objects.
 * Shows a base cylinder with a floating indicator sphere.
 */

import { useState } from 'react';

// ============================================================================
// Types
// ============================================================================

export interface PlacedMarker {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number, number];
}

export interface PlacedMarkerObjectProps {
  position: [number, number, number];
}

// ============================================================================
// Component
// ============================================================================

export function PlacedMarkerObject({ position }: PlacedMarkerObjectProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={position}>
      {/* Base cylinder */}
      <mesh
        position={[0, 0.025, 0]}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <cylinderGeometry args={[0.08, 0.08, 0.05, 32]} />
        <meshStandardMaterial
          color={hovered ? '#a78bfa' : '#8b5cf6'}
          metalness={0.3}
          roughness={0.4}
        />
      </mesh>
      {/* Floating indicator */}
      <mesh position={[0, 0.15, 0]}>
        <sphereGeometry args={[0.03, 16, 16]} />
        <meshStandardMaterial
          color="#22c55e"
          emissive="#22c55e"
          emissiveIntensity={0.5}
        />
      </mesh>
    </group>
  );
}

export default PlacedMarkerObject;

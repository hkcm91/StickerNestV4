/**
 * VRGun - Crosshair/Laser Pointer
 *
 * A simple crosshair that helps players aim.
 * In VR mode, this would be replaced with controller raycasting.
 */

import React from 'react';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

// ============================================================================
// Types
// ============================================================================

export interface VRGunProps {
  onShoot?: (hitPoint: THREE.Vector3 | null) => void;
  laserColor?: string;
  enabled?: boolean;
}

// ============================================================================
// Component
// ============================================================================

export function VRGun({
  onShoot,
  laserColor = '#8b5cf6',
  enabled = true,
}: VRGunProps) {
  if (!enabled) return null;

  return (
    <group position={[0, 1.6, -2]}>
      {/* Outer ring */}
      <mesh>
        <ringGeometry args={[0.03, 0.035, 32]} />
        <meshBasicMaterial color={laserColor} transparent opacity={0.5} side={THREE.DoubleSide} />
      </mesh>

      {/* Center dot */}
      <mesh>
        <circleGeometry args={[0.008, 16]} />
        <meshBasicMaterial color="#ef4444" side={THREE.DoubleSide} />
      </mesh>

      {/* Help text */}
      <Text
        position={[0, -0.08, 0]}
        fontSize={0.03}
        color="#9ca3af"
        anchorX="center"
      >
        Click targets to shoot!
      </Text>
    </group>
  );
}

export default VRGun;

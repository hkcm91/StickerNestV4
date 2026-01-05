/**
 * AR Playspace Boundary
 *
 * Visual indicator of the AR playspace boundary.
 * Shows a subtle grid/ring at floor level to help users understand their space.
 * Fades out after 10 seconds to be less intrusive.
 */

import { useState, useEffect } from 'react';
import { Text } from '@react-three/drei';

// ============================================================================
// Component
// ============================================================================

export function ARPlayspaceBoundary() {
  const [visible, setVisible] = useState(true);

  // Fade out after 10 seconds to be less intrusive
  useEffect(() => {
    const timer = setTimeout(() => setVisible(false), 10000);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <group name="ar-playspace-boundary">
      {/* Floor ring to indicate playspace center */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.8, 1.0, 32]} />
        <meshBasicMaterial
          color="#22c55e"
          transparent
          opacity={0.4}
          side={2}
        />
      </mesh>

      {/* Inner safe zone indicator */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[0, 0.8, 32]} />
        <meshBasicMaterial
          color="#22c55e"
          transparent
          opacity={0.1}
          side={2}
        />
      </mesh>

      {/* Cardinal direction indicators */}
      {[0, 1, 2, 3].map((i) => {
        const angle = (i * Math.PI) / 2;
        const x = Math.sin(angle) * 1.2;
        const z = Math.cos(angle) * 1.2;
        const colors = ['#ef4444', '#3b82f6', '#ef4444', '#3b82f6']; // N/S red, E/W blue
        return (
          <mesh
            key={i}
            position={[x, 0.02, z]}
            rotation={[-Math.PI / 2, 0, angle]}
          >
            <coneGeometry args={[0.05, 0.15, 4]} />
            <meshBasicMaterial color={colors[i]} transparent opacity={0.7} />
          </mesh>
        );
      })}

      {/* Outer boundary ring (2m radius) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[1.95, 2.0, 64]} />
        <meshBasicMaterial
          color="#f59e0b"
          transparent
          opacity={0.3}
          side={2}
        />
      </mesh>

      {/* Info text */}
      <Text
        position={[0, 0.1, -1.5]}
        rotation={[-Math.PI / 4, 0, 0]}
        fontSize={0.08}
        color="#22c55e"
        anchorX="center"
        outlineWidth={0.004}
        outlineColor="#000000"
      >
        AR Playspace
      </Text>
    </group>
  );
}

export default ARPlayspaceBoundary;

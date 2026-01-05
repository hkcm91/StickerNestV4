/**
 * Canvas Panel 3D
 *
 * A placeholder 3D panel representing where the 2D canvas would be displayed.
 * In the future, this will render actual widgets/entities.
 */

import { useState } from 'react';
import { Text } from '@react-three/drei';
import { useActiveSpatialMode, useSpatialModeStore } from '../../../state/useSpatialModeStore';
import { DEFAULT_WIDGET_Z, DEFAULT_EYE_HEIGHT } from '../../../utils/spatialCoordinates';

// ============================================================================
// Types
// ============================================================================

export interface CanvasPanel3DProps {
  position?: [number, number, number];
  width?: number;
  height?: number;
}

// ============================================================================
// Component
// ============================================================================

export function CanvasPanel3D({
  position = [0, DEFAULT_EYE_HEIGHT, DEFAULT_WIDGET_Z],
  width = 4,
  height = 3,
}: CanvasPanel3DProps) {
  const [hovered, setHovered] = useState(false);
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);

  // Effective mode for display
  const effectiveMode = sessionState === 'requesting' && targetMode
    ? targetMode
    : spatialMode;

  return (
    <group position={position}>
      {/* Main canvas panel */}
      <mesh
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          color={hovered ? '#4c1d95' : '#1f2937'}
          transparent
          opacity={0.9}
          roughness={0.8}
          metalness={0.1}
        />
      </mesh>

      {/* Border glow when hovered */}
      {hovered && (
        <mesh position={[0, 0, -0.01]}>
          <planeGeometry args={[width + 0.05, height + 0.05]} />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.3} />
        </mesh>
      )}

      {/* Title text */}
      <Text
        position={[0, height / 2 + 0.15, 0.01]}
        fontSize={0.12}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        StickerNest Canvas
      </Text>

      {/* Mode indicator */}
      <Text
        position={[0, 0, 0.01]}
        fontSize={0.2}
        color="#8b5cf6"
        anchorX="center"
        anchorY="middle"
      >
        {effectiveMode === 'vr' ? '🥽 VR Mode' : effectiveMode === 'ar' ? '📱 AR Mode' : '🖥️ Preview'}
      </Text>

      {/* Instructions */}
      <Text
        position={[0, -0.5, 0.01]}
        fontSize={0.08}
        color="#9ca3af"
        anchorX="center"
        anchorY="middle"
        maxWidth={3}
        textAlign="center"
      >
        {effectiveMode === 'vr'
          ? 'Point and click to interact • Use thumbstick to teleport'
          : effectiveMode === 'ar'
          ? 'Point at surfaces to place content'
          : 'Use mouse to orbit • Click VR button to enter immersive mode'}
      </Text>
    </group>
  );
}

export default CanvasPanel3D;

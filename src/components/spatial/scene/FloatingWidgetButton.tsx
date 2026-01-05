/**
 * Floating Widget Button
 *
 * A small floating button that opens the widget library.
 * Positioned to the side for easy access in VR/AR/3D modes.
 */

import { useState, useCallback } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import { ThreeEvent } from '@react-three/fiber';

// ============================================================================
// Types
// ============================================================================

export interface FloatingWidgetButtonProps {
  position?: [number, number, number];
  onClick: () => void;
  isLibraryOpen: boolean;
}

// ============================================================================
// Component
// ============================================================================

export function FloatingWidgetButton({
  position = [-1.2, 1.5, -1.0],
  onClick,
  isLibraryOpen,
}: FloatingWidgetButtonProps) {
  const [hovered, setHovered] = useState(false);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onClick();
  }, [onClick]);

  const bgColor = isLibraryOpen ? '#22c55e' : hovered ? '#7c3aed' : '#8b5cf6';
  const glowColor = isLibraryOpen ? '#22c55e' : '#8b5cf6';

  return (
    <group position={position}>
      {/* Glow effect */}
      <mesh position={[0, 0, -0.01]}>
        <RoundedBox args={[0.12, 0.12, 0.01]} radius={0.02} smoothness={4}>
          <meshBasicMaterial color={glowColor} transparent opacity={hovered ? 0.4 : 0.2} />
        </RoundedBox>
      </mesh>

      {/* Main button */}
      <mesh
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <RoundedBox args={[0.1, 0.1, 0.02]} radius={0.015} smoothness={4}>
          <meshStandardMaterial
            color={bgColor}
            metalness={0.1}
            roughness={0.4}
            emissive={bgColor}
            emissiveIntensity={hovered ? 0.3 : 0.15}
          />
        </RoundedBox>
      </mesh>

      {/* Icon */}
      <Text
        position={[0, 0, 0.015]}
        fontSize={0.045}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {isLibraryOpen ? '✕' : '+'}
      </Text>

      {/* Label */}
      <Text
        position={[0, -0.08, 0]}
        fontSize={0.022}
        color={hovered ? '#ffffff' : '#9ca3af'}
        anchorX="center"
        anchorY="top"
      >
        {isLibraryOpen ? 'Close' : 'Widgets'}
      </Text>
    </group>
  );
}

export default FloatingWidgetButton;

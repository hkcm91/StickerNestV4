/**
 * Interactive Box
 *
 * A simple interactive box to test VR/AR interactions.
 * Clicks toggle the box's selected state.
 */

import { useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';

// ============================================================================
// Types
// ============================================================================

export interface InteractiveBoxProps {
  position: [number, number, number];
  color?: string;
}

// ============================================================================
// Component
// ============================================================================

export function InteractiveBox({ position, color = '#8b5cf6' }: InteractiveBoxProps) {
  const [hovered, setHovered] = useState(false);
  const [clicked, setClicked] = useState(false);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setClicked(!clicked);
  };

  return (
    <mesh
      position={position}
      scale={clicked ? 1.2 : 1}
      onClick={handleClick}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <boxGeometry args={[0.3, 0.3, 0.3]} />
      <meshStandardMaterial
        color={clicked ? '#22c55e' : hovered ? '#a78bfa' : color}
        roughness={0.4}
        metalness={0.3}
      />
    </mesh>
  );
}

export default InteractiveBox;

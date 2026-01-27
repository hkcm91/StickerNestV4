/**
 * Environment Theme Selector 3D
 *
 * A native 3D panel for switching between environment themes in VR/AR.
 * Displays visual previews of each scene type and allows quick selection.
 */

import React, { useState, useCallback } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  useSpatialEnvironmentStore,
  SCENE_PRESETS,
  type AmbientSceneType,
} from '../../../state/useSpatialEnvironmentStore';

// ============================================================================
// Types
// ============================================================================

export interface EnvironmentThemeSelector3DProps {
  position?: [number, number, number];
  visible?: boolean;
  onClose?: () => void;
}

interface ThemeOption {
  type: AmbientSceneType;
  name: string;
  icon: string;
  color: string;
  description: string;
}

// ============================================================================
// Theme Definitions
// ============================================================================

const THEMES: ThemeOption[] = [
  {
    type: 'cosmos',
    name: 'Cosmos',
    icon: '🌌',
    color: '#8b5cf6',
    description: 'Purple geometric meshes',
  },
  {
    type: 'forest',
    name: 'Forest',
    icon: '🌲',
    color: '#22c55e',
    description: 'Trees, grass & fireflies',
  },
  {
    type: 'galaxy',
    name: 'Galaxy',
    icon: '🌠',
    color: '#3b82f6',
    description: 'Milky way & stars',
  },
  {
    type: 'interior',
    name: 'Interior',
    icon: '🏠',
    color: '#f59e0b',
    description: 'Cozy room setting',
  },
  {
    type: 'earth-orbit',
    name: 'Earth Orbit',
    icon: '🌍',
    color: '#0ea5e9',
    description: 'Realistic view from orbit',
  },
  {
    type: 'colorful-starfield',
    name: 'Starfield',
    icon: '✨',
    color: '#ff4444',
    description: 'Colorful twinkling stars',
  },
];

// ============================================================================
// Theme Card Component
// ============================================================================

interface ThemeCard3DProps {
  theme: ThemeOption;
  isActive: boolean;
  position: [number, number, number];
  onSelect: () => void;
}

function ThemeCard3D({ theme, isActive, position, onSelect }: ThemeCard3DProps) {
  const [hovered, setHovered] = useState(false);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onSelect();
    },
    [onSelect]
  );

  return (
    <group position={position}>
      {/* Card background */}
      <RoundedBox
        args={[0.14, 0.12, 0.01]}
        radius={0.015}
        smoothness={4}
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={isActive ? theme.color : hovered ? '#3b3b5c' : '#2a2a45'}
          metalness={0.1}
          roughness={0.6}
          emissive={isActive ? theme.color : hovered ? theme.color : '#000000'}
          emissiveIntensity={isActive ? 0.4 : hovered ? 0.15 : 0}
        />
      </RoundedBox>

      {/* Active indicator glow */}
      {isActive && (
        <RoundedBox
          args={[0.15, 0.13, 0.005]}
          radius={0.018}
          smoothness={4}
          position={[0, 0, -0.005]}
        >
          <meshBasicMaterial color={theme.color} transparent opacity={0.3} />
        </RoundedBox>
      )}

      {/* Icon */}
      <Text
        position={[0, 0.025, 0.01]}
        fontSize={0.035}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {theme.icon}
      </Text>

      {/* Name */}
      <Text
        position={[0, -0.02, 0.01]}
        fontSize={0.016}
        color={isActive ? '#ffffff' : '#cccccc'}
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        {theme.name}
      </Text>
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function EnvironmentThemeSelector3D({
  position = [0.8, 1.5, -1.2],
  visible = true,
  onClose,
}: EnvironmentThemeSelector3DProps) {
  const groupRef = React.useRef<THREE.Group>(null);

  // Get current scene from store
  const ambientScene = useSpatialEnvironmentStore((s) => s.ambientScene);
  const setAmbientScene = useSpatialEnvironmentStore((s) => s.setAmbientScene);

  // Handle theme selection
  const handleSelectTheme = useCallback(
    (type: AmbientSceneType) => {
      console.log('[EnvironmentThemeSelector3D] Selecting theme:', type);
      setAmbientScene(type, true);
    },
    [setAmbientScene]
  );

  // Billboard - face camera
  useFrame(({ camera }) => {
    if (!groupRef.current || !visible) return;

    const toCamera = camera.position.clone().sub(groupRef.current.position).normalize();
    const angle = Math.atan2(toCamera.x, toCamera.z);
    groupRef.current.rotation.y = angle;
  });

  if (!visible) return null;

  const panelWidth = 0.38;
  const panelHeight = 0.36;

  return (
    <group ref={groupRef} position={position}>
      {/* Panel background */}
      <RoundedBox
        args={[panelWidth, panelHeight, 0.02]}
        radius={0.02}
        smoothness={4}
        position={[0, 0, -0.01]}
      >
        <meshStandardMaterial
          color="#14142a"
          metalness={0}
          roughness={0.8}
          transparent
          opacity={0.95}
        />
      </RoundedBox>

      {/* Glow border */}
      <RoundedBox
        args={[panelWidth + 0.01, panelHeight + 0.01, 0.01]}
        radius={0.025}
        smoothness={4}
        position={[0, 0, -0.015]}
      >
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.25} />
      </RoundedBox>

      {/* Header */}
      <Text
        position={[0, panelHeight / 2 - 0.025, 0.01]}
        fontSize={0.02}
        color="#8b5cf6"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        Environment Themes
      </Text>

      {/* Divider */}
      <mesh position={[0, panelHeight / 2 - 0.045, 0.01]}>
        <planeGeometry args={[panelWidth - 0.04, 0.002]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
      </mesh>

      {/* Theme cards - 2x2 grid */}
      {THEMES.map((theme, index) => {
        const col = index % 2;
        const row = Math.floor(index / 2);
        const x = (col - 0.5) * 0.16;
        const y = -row * 0.13 + 0.02;

        return (
          <ThemeCard3D
            key={theme.type}
            theme={theme}
            isActive={ambientScene.type === theme.type}
            position={[x, y, 0.01]}
            onSelect={() => handleSelectTheme(theme.type)}
          />
        );
      })}

      {/* Footer hint */}
      <Text
        position={[0, -panelHeight / 2 + 0.015, 0.01]}
        fontSize={0.01}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        Tap to switch environment
      </Text>
    </group>
  );
}

export default EnvironmentThemeSelector3D;

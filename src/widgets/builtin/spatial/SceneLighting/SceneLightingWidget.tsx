/**
 * Scene Lighting Widget - 3D Component
 *
 * A native 3D panel for controlling scene lighting in VR/AR.
 * Features:
 * - Ambient light intensity & color
 * - Directional light intensity & color
 * - Quick lighting presets
 * - Add/remove colored point lights
 * - Live visual feedback
 */

import React, { useState, useCallback, useMemo } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSpatialEnvironmentStore } from '../../../../stores/useSpatialEnvironmentStore';
import { type SceneLighting3DProps, LIGHT_PRESETS, POINT_LIGHT_COLORS } from './types';

// ============================================================================
// Slider Component
// ============================================================================

interface Slider3DProps {
  value: number;
  min: number;
  max: number;
  position: [number, number, number];
  width?: number;
  onChange: (value: number) => void;
  label: string;
  color?: string;
}

function Slider3D({
  value,
  min,
  max,
  position,
  width = 0.2,
  onChange,
  label,
  color = '#8b5cf6',
}: Slider3DProps) {
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);

  const normalizedValue = (value - min) / (max - min);
  const handleX = -width / 2 + normalizedValue * width;

  const handlePointerDown = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      setDragging(true);
      // Calculate value from click position
      const localX = e.point.x - position[0];
      const newNorm = Math.max(0, Math.min(1, (localX + width / 2) / width));
      onChange(min + newNorm * (max - min));
    },
    [position, width, min, max, onChange]
  );

  const handlePointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      if (!dragging) return;
      e.stopPropagation();
      const localX = e.point.x - position[0];
      const newNorm = Math.max(0, Math.min(1, (localX + width / 2) / width));
      onChange(min + newNorm * (max - min));
    },
    [dragging, position, width, min, max, onChange]
  );

  return (
    <group position={position}>
      {/* Label */}
      <Text
        position={[-width / 2 - 0.01, 0, 0.01]}
        fontSize={0.012}
        color="#94a3b8"
        anchorX="right"
        anchorY="middle"
      >
        {label}
      </Text>

      {/* Value */}
      <Text
        position={[width / 2 + 0.015, 0, 0.01]}
        fontSize={0.012}
        color="#e2e8f0"
        anchorX="left"
        anchorY="middle"
      >
        {Math.round(value * 100)}%
      </Text>

      {/* Track background */}
      <mesh
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDragging(false)}
        onPointerLeave={() => setDragging(false)}
        onPointerEnter={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        <planeGeometry args={[width, 0.012]} />
        <meshBasicMaterial color="#1a1a2e" />
      </mesh>

      {/* Track fill */}
      <mesh position={[-width / 2 + (normalizedValue * width) / 2, 0, 0.001]}>
        <planeGeometry args={[normalizedValue * width, 0.008]} />
        <meshBasicMaterial color={color} transparent opacity={0.6} />
      </mesh>

      {/* Handle */}
      <mesh position={[handleX, 0, 0.002]}>
        <circleGeometry args={[0.012, 16]} />
        <meshBasicMaterial
          color={hovered || dragging ? '#ffffff' : color}
        />
      </mesh>
    </group>
  );
}

// ============================================================================
// Preset Button Component
// ============================================================================

interface PresetButton3DProps {
  preset: (typeof LIGHT_PRESETS)[number];
  isActive: boolean;
  position: [number, number, number];
  onSelect: () => void;
}

function PresetButton3D({ preset, isActive, position, onSelect }: PresetButton3DProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={position}>
      <RoundedBox
        args={[0.055, 0.045, 0.008]}
        radius={0.006}
        smoothness={4}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={isActive ? preset.ambient.color : hovered ? '#3b3b5c' : '#2a2a45'}
          emissive={isActive ? preset.directional.color : '#000000'}
          emissiveIntensity={isActive ? 0.3 : 0}
        />
      </RoundedBox>

      {/* Icon */}
      <Text
        position={[0, 0.006, 0.01]}
        fontSize={0.016}
        anchorX="center"
        anchorY="middle"
      >
        {preset.icon}
      </Text>

      {/* Name */}
      <Text
        position={[0, -0.012, 0.01]}
        fontSize={0.008}
        color={isActive ? '#ffffff' : '#94a3b8'}
        anchorX="center"
        anchorY="middle"
      >
        {preset.name}
      </Text>
    </group>
  );
}

// ============================================================================
// Color Swatch Component
// ============================================================================

interface ColorSwatch3DProps {
  color: string;
  isSelected: boolean;
  position: [number, number, number];
  onSelect: () => void;
}

function ColorSwatch3D({ color, isSelected, position, onSelect }: ColorSwatch3DProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <mesh
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <circleGeometry args={[0.015, 16]} />
      <meshBasicMaterial color={color} />
      {(isSelected || hovered) && (
        <mesh position={[0, 0, -0.001]}>
          <ringGeometry args={[0.016, 0.02, 16]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={isSelected ? 1 : 0.5} />
        </mesh>
      )}
    </mesh>
  );
}

// ============================================================================
// Point Light Indicator
// ============================================================================

interface PointLightIndicator3DProps {
  id: string;
  color: string;
  intensity: number;
  position: [number, number, number];
  onRemove: () => void;
}

function PointLightIndicator3D({ color, intensity, position, onRemove }: PointLightIndicator3DProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <group position={position}>
      {/* Light indicator */}
      <mesh>
        <circleGeometry args={[0.012, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>

      {/* Intensity ring */}
      <mesh>
        <ringGeometry args={[0.013, 0.016, 16]} />
        <meshBasicMaterial color={color} transparent opacity={intensity} />
      </mesh>

      {/* Remove button (X) */}
      <group
        position={[0.02, 0.01, 0.001]}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <mesh>
          <circleGeometry args={[0.008, 12]} />
          <meshBasicMaterial color={hovered ? '#ef4444' : '#4b5563'} />
        </mesh>
        <Text
          position={[0, 0, 0.001]}
          fontSize={0.008}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          ✕
        </Text>
      </group>
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function SceneLighting3D({
  position = [0.6, 1.5, -1.0],
  visible = true,
  onClose,
}: SceneLighting3DProps) {
  const groupRef = React.useRef<THREE.Group>(null);

  // Store state
  const lighting = useSpatialEnvironmentStore((s) => s.lighting);
  const setAmbientLight = useSpatialEnvironmentStore((s) => s.setAmbientLight);
  const setDirectionalLight = useSpatialEnvironmentStore((s) => s.setDirectionalLight);
  const addPointLight = useSpatialEnvironmentStore((s) => s.addPointLight);
  const removePointLight = useSpatialEnvironmentStore((s) => s.removePointLight);

  // Local state for UI
  const [selectedPointColor, setSelectedPointColor] = useState('#ff6b6b');
  const [activePreset, setActivePreset] = useState<string | null>(null);

  // Apply preset
  const handleApplyPreset = useCallback(
    (preset: (typeof LIGHT_PRESETS)[number]) => {
      setAmbientLight(preset.ambient);
      setDirectionalLight({ intensity: preset.directional.intensity, color: preset.directional.color });
      setActivePreset(preset.id);
    },
    [setAmbientLight, setDirectionalLight]
  );

  // Add point light at random position near player
  const handleAddPointLight = useCallback(() => {
    const x = (Math.random() - 0.5) * 4;
    const y = 1.5 + Math.random() * 1;
    const z = -2 + (Math.random() - 0.5) * 2;

    addPointLight({
      color: selectedPointColor,
      intensity: 1.0,
      position: [x, y, z],
      distance: 10,
      decay: 2,
    });
  }, [addPointLight, selectedPointColor]);

  // Clear all point lights
  const handleClearPointLights = useCallback(() => {
    lighting.points.forEach((p) => removePointLight(p.id));
  }, [lighting.points, removePointLight]);

  // Billboard - face camera
  useFrame(({ camera }) => {
    if (!groupRef.current || !visible) return;
    const toCamera = camera.position.clone().sub(groupRef.current.position).normalize();
    const angle = Math.atan2(toCamera.x, toCamera.z);
    groupRef.current.rotation.y = angle;
  });

  // Check if current lighting matches a preset
  const currentPresetMatch = useMemo(() => {
    return LIGHT_PRESETS.find(
      (p) =>
        Math.abs(p.ambient.intensity - lighting.ambient.intensity) < 0.05 &&
        p.ambient.color.toLowerCase() === lighting.ambient.color.toLowerCase()
    )?.id;
  }, [lighting.ambient]);

  if (!visible) return null;

  const panelWidth = 0.42;
  const panelHeight = 0.48;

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
        <meshBasicMaterial color="#f59e0b" transparent opacity={0.25} />
      </RoundedBox>

      {/* Header */}
      <Text
        position={[-panelWidth / 2 + 0.03, panelHeight / 2 - 0.03, 0.01]}
        fontSize={0.022}
        color="#f59e0b"
        anchorX="left"
        anchorY="middle"
        fontWeight="bold"
      >
        💡 Scene Lighting
      </Text>

      {/* Divider */}
      <mesh position={[0, panelHeight / 2 - 0.055, 0.01]}>
        <planeGeometry args={[panelWidth - 0.04, 0.002]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
      </mesh>

      {/* === Presets Section === */}
      <Text
        position={[-panelWidth / 2 + 0.02, panelHeight / 2 - 0.085, 0.01]}
        fontSize={0.012}
        color="#94a3b8"
        anchorX="left"
        anchorY="middle"
      >
        QUICK PRESETS
      </Text>

      {LIGHT_PRESETS.map((preset, i) => (
        <PresetButton3D
          key={preset.id}
          preset={preset}
          isActive={(activePreset || currentPresetMatch) === preset.id}
          position={[
            -panelWidth / 2 + 0.05 + (i % 6) * 0.063,
            panelHeight / 2 - 0.13,
            0.01,
          ]}
          onSelect={() => handleApplyPreset(preset)}
        />
      ))}

      {/* === Ambient Light Section === */}
      <Text
        position={[-panelWidth / 2 + 0.02, panelHeight / 2 - 0.18, 0.01]}
        fontSize={0.012}
        color="#94a3b8"
        anchorX="left"
        anchorY="middle"
      >
        AMBIENT LIGHT
      </Text>

      <Slider3D
        label="Int"
        value={lighting.ambient.intensity}
        min={0}
        max={1}
        position={[0.04, panelHeight / 2 - 0.21, 0.01]}
        width={0.18}
        onChange={(v) => {
          setAmbientLight({ intensity: v });
          setActivePreset(null);
        }}
        color="#fbbf24"
      />

      {/* Ambient color swatches */}
      {['#ffffff', '#fff5e6', '#e6f0ff', '#ff00ff', '#22c55e'].map((c, i) => (
        <ColorSwatch3D
          key={c}
          color={c}
          isSelected={lighting.ambient.color.toLowerCase() === c.toLowerCase()}
          position={[-panelWidth / 2 + 0.035 + i * 0.038, panelHeight / 2 - 0.25, 0.01]}
          onSelect={() => {
            setAmbientLight({ color: c });
            setActivePreset(null);
          }}
        />
      ))}

      {/* === Directional Light Section === */}
      <Text
        position={[-panelWidth / 2 + 0.02, panelHeight / 2 - 0.30, 0.01]}
        fontSize={0.012}
        color="#94a3b8"
        anchorX="left"
        anchorY="middle"
      >
        DIRECTIONAL LIGHT
      </Text>

      <Slider3D
        label="Int"
        value={lighting.directional.intensity}
        min={0}
        max={2}
        position={[0.04, panelHeight / 2 - 0.33, 0.01]}
        width={0.18}
        onChange={(v) => {
          setDirectionalLight({ intensity: v });
          setActivePreset(null);
        }}
        color="#60a5fa"
      />

      {/* Directional color swatches */}
      {['#ffffff', '#ffd699', '#aaccff', '#00ffff', '#ff8844'].map((c, i) => (
        <ColorSwatch3D
          key={c}
          color={c}
          isSelected={lighting.directional.color.toLowerCase() === c.toLowerCase()}
          position={[-panelWidth / 2 + 0.035 + i * 0.038, panelHeight / 2 - 0.37, 0.01]}
          onSelect={() => {
            setDirectionalLight({ color: c });
            setActivePreset(null);
          }}
        />
      ))}

      {/* === Point Lights Section === */}
      <Text
        position={[-panelWidth / 2 + 0.02, -panelHeight / 2 + 0.13, 0.01]}
        fontSize={0.012}
        color="#94a3b8"
        anchorX="left"
        anchorY="middle"
      >
        POINT LIGHTS ({lighting.points.length})
      </Text>

      {/* Point light color selection */}
      {POINT_LIGHT_COLORS.slice(0, 6).map((c, i) => (
        <ColorSwatch3D
          key={c}
          color={c}
          isSelected={selectedPointColor === c}
          position={[-panelWidth / 2 + 0.035 + i * 0.038, -panelHeight / 2 + 0.095, 0.01]}
          onSelect={() => setSelectedPointColor(c)}
        />
      ))}

      {/* Add point light button */}
      <RoundedBox
        args={[0.06, 0.028, 0.008]}
        radius={0.004}
        smoothness={4}
        position={[panelWidth / 2 - 0.06, -panelHeight / 2 + 0.095, 0.01]}
        onClick={(e) => {
          e.stopPropagation();
          handleAddPointLight();
        }}
      >
        <meshStandardMaterial
          color="#22c55e"
          emissive="#22c55e"
          emissiveIntensity={0.2}
        />
      </RoundedBox>
      <Text
        position={[panelWidth / 2 - 0.06, -panelHeight / 2 + 0.095, 0.02]}
        fontSize={0.012}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
      >
        + Add
      </Text>

      {/* Active point lights */}
      {lighting.points.slice(0, 5).map((p, i) => (
        <PointLightIndicator3D
          key={p.id}
          id={p.id}
          color={p.color}
          intensity={p.intensity}
          position={[-panelWidth / 2 + 0.05 + i * 0.065, -panelHeight / 2 + 0.05, 0.01]}
          onRemove={() => removePointLight(p.id)}
        />
      ))}

      {/* Clear all button */}
      {lighting.points.length > 0 && (
        <>
          <RoundedBox
            args={[0.05, 0.022, 0.008]}
            radius={0.004}
            smoothness={4}
            position={[panelWidth / 2 - 0.045, -panelHeight / 2 + 0.05, 0.01]}
            onClick={(e) => {
              e.stopPropagation();
              handleClearPointLights();
            }}
          >
            <meshStandardMaterial color="#6b7280" />
          </RoundedBox>
          <Text
            position={[panelWidth / 2 - 0.045, -panelHeight / 2 + 0.05, 0.02]}
            fontSize={0.009}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
          >
            Clear
          </Text>
        </>
      )}

      {/* Footer */}
      <Text
        position={[0, -panelHeight / 2 + 0.015, 0.01]}
        fontSize={0.009}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        Tap presets or adjust sliders
      </Text>
    </group>
  );
}

export default SceneLighting3D;

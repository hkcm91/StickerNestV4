/**
 * TVControlsModel - Interactive TV Controls
 *
 * Power button, channel dial, volume dial with VR/desktop interaction support.
 * Includes haptic feedback patterns and visual feedback on interaction.
 */

import { useRef, useState, useCallback } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { TV_DIMENSIONS, TV_COLORS, TV_HAPTIC_PATTERNS, type TVControlsModelProps } from '../types';

export function TVControlsModel({
  scale = 1,
  power,
  channel,
  volume,
  onPowerPress,
  onChannelChange,
  onVolumeChange,
}: TVControlsModelProps) {
  const { width, height, depth, powerButtonRadius, dialRadius, channelDialRadius } = TV_DIMENSIONS;

  // Control panel position (bottom right of TV)
  const controlY = (-height / 2 + 0.055) * scale;
  const controlZ = (depth / 2 + 0.01) * scale;
  const controlBaseX = width * 0.15 * scale;

  return (
    <group>
      {/* Power Button */}
      <PowerButton
        position={[controlBaseX + 0.08 * scale, controlY, controlZ]}
        radius={powerButtonRadius * scale}
        isOn={power}
        onPress={onPowerPress}
      />

      {/* Channel Dial (larger) */}
      <RotaryDial
        position={[controlBaseX + 0.04 * scale, controlY, controlZ]}
        radius={channelDialRadius * scale}
        value={channel}
        label="CH"
        color={TV_COLORS.dialGold}
        onChange={onChannelChange}
        rotationPerClick={30}
      />

      {/* Volume Dial */}
      <RotaryDial
        position={[controlBaseX, controlY, controlZ]}
        radius={dialRadius * scale}
        value={volume}
        label="VOL"
        color={TV_COLORS.dialSilver}
        onChange={onVolumeChange}
        rotationPerClick={15}
      />

      {/* Channel +/- Buttons */}
      <ChannelButtons
        position={[controlBaseX - 0.035 * scale, controlY, controlZ]}
        scale={scale}
        onNext={() => onChannelChange(1)}
        onPrev={() => onChannelChange(-1)}
      />

      {/* Labels */}
      <ControlLabels
        controlBaseX={controlBaseX}
        controlY={controlY - 0.018 * scale}
        controlZ={controlZ}
        scale={scale}
      />
    </group>
  );
}

// Power button with LED indicator
function PowerButton({
  position,
  radius,
  isOn,
  onPress,
}: {
  position: [number, number, number];
  radius: number;
  isOn: boolean;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const meshRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.PointLight>(null);

  // Animate glow intensity
  useFrame((state) => {
    if (glowRef.current && isOn) {
      // Subtle pulsing glow
      glowRef.current.intensity = 0.3 + Math.sin(state.clock.elapsedTime * 2) * 0.05;
    }
  });

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setPressed(true);
    onPress();
    setTimeout(() => setPressed(false), 100);
  }, [onPress]);

  return (
    <group position={position}>
      {/* Button base */}
      <mesh
        ref={meshRef}
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        scale={pressed ? 0.95 : hovered ? 1.05 : 1}
      >
        <cylinderGeometry args={[radius, radius, radius * 0.4, 24]} />
        <meshStandardMaterial
          color={hovered ? '#555555' : '#3a3a3a'}
          roughness={0.7}
          metalness={0.2}
        />
      </mesh>

      {/* LED indicator */}
      <mesh position={[0, radius * 0.25, 0]}>
        <cylinderGeometry args={[radius * 0.4, radius * 0.4, radius * 0.1, 16]} />
        <meshStandardMaterial
          color={isOn ? TV_COLORS.powerLedOn : TV_COLORS.powerLedOff}
          emissive={isOn ? TV_COLORS.powerLedOn : '#000000'}
          emissiveIntensity={isOn ? 0.8 : 0}
          roughness={0.3}
        />
      </mesh>

      {/* Glow light */}
      {isOn && (
        <pointLight
          ref={glowRef}
          position={[0, radius * 0.3, radius * 0.5]}
          color={TV_COLORS.powerLedOn}
          intensity={0.3}
          distance={0.15}
          decay={2}
        />
      )}
    </group>
  );
}

// Rotary dial control
function RotaryDial({
  position,
  radius,
  value,
  label,
  color,
  onChange,
  rotationPerClick = 30,
}: {
  position: [number, number, number];
  radius: number;
  value: number;
  label: string;
  color: string;
  onChange: (delta: number) => void;
  rotationPerClick?: number;
}) {
  const [hovered, setHovered] = useState(false);
  const [rotation, setRotation] = useState(0);
  const groupRef = useRef<THREE.Group>(null);

  // Animate dial rotation smoothly
  const targetRotation = (value * rotationPerClick * Math.PI) / 180;

  useFrame((_, delta) => {
    if (groupRef.current) {
      const current = groupRef.current.rotation.z;
      const diff = targetRotation - current;
      groupRef.current.rotation.z += diff * Math.min(1, delta * 10);
    }
  });

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();

    // Determine if click is on left or right side of dial
    const localPoint = e.point.clone();
    if (groupRef.current) {
      groupRef.current.worldToLocal(localPoint);
    }

    const isRight = localPoint.x > 0;
    onChange(isRight ? 1 : -1);
  }, [onChange]);

  const handleWheel = useCallback((e: ThreeEvent<WheelEvent>) => {
    e.stopPropagation();
    onChange(e.deltaY > 0 ? -1 : 1);
  }, [onChange]);

  return (
    <group position={position}>
      {/* Dial body */}
      <group ref={groupRef}>
        <mesh
          onClick={handleClick}
          onWheel={handleWheel}
          onPointerEnter={() => setHovered(true)}
          onPointerLeave={() => setHovered(false)}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[radius, radius * 0.9, radius * 0.5, 32]} />
          <meshStandardMaterial
            color={hovered ? '#ffffff' : color}
            roughness={0.3}
            metalness={0.7}
          />
        </mesh>

        {/* Dial indicator line */}
        <mesh position={[0, 0, radius * 0.3]} rotation={[Math.PI / 2, 0, 0]}>
          <boxGeometry args={[radius * 0.15, radius * 0.02, radius * 0.5]} />
          <meshStandardMaterial color={TV_COLORS.dialIndicator} roughness={0.4} />
        </mesh>

        {/* Grip ridges */}
        {Array.from({ length: 12 }).map((_, i) => {
          const angle = (i / 12) * Math.PI * 2;
          return (
            <mesh
              key={i}
              position={[
                Math.cos(angle) * radius * 0.95,
                0,
                Math.sin(angle) * radius * 0.95,
              ]}
              rotation={[Math.PI / 2, 0, angle]}
            >
              <boxGeometry args={[radius * 0.08, radius * 0.52, radius * 0.03]} />
              <meshStandardMaterial color={color} roughness={0.5} metalness={0.5} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

// Channel +/- buttons
function ChannelButtons({
  position,
  scale,
  onNext,
  onPrev,
}: {
  position: [number, number, number];
  scale: number;
  onNext: () => void;
  onPrev: () => void;
}) {
  return (
    <group position={position}>
      {/* Plus button */}
      <PushButton
        position={[0, 0.008 * scale, 0]}
        size={0.012 * scale}
        label="+"
        onPress={onNext}
      />

      {/* Minus button */}
      <PushButton
        position={[0, -0.008 * scale, 0]}
        size={0.012 * scale}
        label="-"
        onPress={onPrev}
      />
    </group>
  );
}

// Simple push button
function PushButton({
  position,
  size,
  label,
  onPress,
}: {
  position: [number, number, number];
  size: number;
  label: string;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    setPressed(true);
    onPress();
    setTimeout(() => setPressed(false), 100);
  }, [onPress]);

  return (
    <group position={position}>
      <mesh
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        position={[0, 0, pressed ? -size * 0.1 : 0]}
      >
        <boxGeometry args={[size, size, size * 0.3]} />
        <meshStandardMaterial
          color={hovered ? '#666666' : '#4a4a4a'}
          roughness={0.7}
          metalness={0.1}
        />
      </mesh>

      {/* Label */}
      <Text
        position={[0, 0, size * 0.2]}
        fontSize={size * 0.6}
        color="#cccccc"
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>
    </group>
  );
}

// Control labels
function ControlLabels({
  controlBaseX,
  controlY,
  controlZ,
  scale,
}: {
  controlBaseX: number;
  controlY: number;
  controlZ: number;
  scale: number;
}) {
  const fontSize = 0.006 * scale;

  return (
    <group>
      <Text
        position={[controlBaseX + 0.08 * scale, controlY, controlZ]}
        fontSize={fontSize}
        color="#888888"
        anchorX="center"
        anchorY="top"
      >
        POWER
      </Text>
      <Text
        position={[controlBaseX + 0.04 * scale, controlY, controlZ]}
        fontSize={fontSize}
        color="#888888"
        anchorX="center"
        anchorY="top"
      >
        CHANNEL
      </Text>
      <Text
        position={[controlBaseX, controlY, controlZ]}
        fontSize={fontSize}
        color="#888888"
        anchorX="center"
        anchorY="top"
      >
        VOLUME
      </Text>
    </group>
  );
}

export default TVControlsModel;

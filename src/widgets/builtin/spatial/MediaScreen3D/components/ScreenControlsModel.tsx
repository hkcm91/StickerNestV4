/**
 * ScreenControlsModel
 *
 * 3D model for interactive controls on the media screen.
 * Includes power button, play/pause, volume, skip, and controller toggle.
 */

import { useRef, useState, useCallback } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  type ScreenControlsModelProps,
  SCREEN_DIMENSIONS,
  SCREEN_COLORS,
} from '../types';

interface ControlButtonProps {
  position: [number, number, number];
  size?: number;
  color: string;
  hoverColor: string;
  icon?: 'power' | 'play' | 'pause' | 'prev' | 'next' | 'volume' | 'controller';
  onClick: () => void;
  disabled?: boolean;
}

function ControlButton({
  position,
  size = 0.03,
  color,
  hoverColor,
  icon,
  onClick,
  disabled = false,
}: ControlButtonProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const handlePointerOver = useCallback(() => {
    if (!disabled) {
      setHovered(true);
      document.body.style.cursor = 'pointer';
    }
  }, [disabled]);

  const handlePointerOut = useCallback(() => {
    setHovered(false);
    setPressed(false);
    document.body.style.cursor = 'auto';
  }, []);

  const handlePointerDown = useCallback(() => {
    if (!disabled) setPressed(true);
  }, [disabled]);

  const handlePointerUp = useCallback(() => {
    if (!disabled && pressed) {
      onClick();
    }
    setPressed(false);
  }, [disabled, pressed, onClick]);

  // Animate button press
  useFrame((_, delta) => {
    if (meshRef.current) {
      const targetZ = pressed ? -0.002 : 0;
      meshRef.current.position.z = THREE.MathUtils.lerp(
        meshRef.current.position.z,
        targetZ,
        delta * 20
      );
    }
  });

  // Render icon based on type
  const renderIcon = () => {
    const iconColor = hovered ? '#ffffff' : '#cccccc';

    switch (icon) {
      case 'power':
        return (
          <mesh position={[0, 0, 0.001]}>
            <ringGeometry args={[size * 0.3, size * 0.4, 16, 1, 0, Math.PI * 1.7]} />
            <meshBasicMaterial color={iconColor} />
          </mesh>
        );
      case 'play':
        return (
          <mesh position={[size * 0.05, 0, 0.001]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[size * 0.3, size * 0.4, 3]} />
            <meshBasicMaterial color={iconColor} />
          </mesh>
        );
      case 'pause':
        return (
          <group position={[0, 0, 0.001]}>
            <mesh position={[-size * 0.12, 0, 0]}>
              <boxGeometry args={[size * 0.15, size * 0.4, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
            <mesh position={[size * 0.12, 0, 0]}>
              <boxGeometry args={[size * 0.15, size * 0.4, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
          </group>
        );
      case 'prev':
        return (
          <group position={[0, 0, 0.001]}>
            <mesh position={[size * 0.1, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[size * 0.25, size * 0.3, 3]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
            <mesh position={[-size * 0.15, 0, 0]}>
              <boxGeometry args={[size * 0.08, size * 0.4, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
          </group>
        );
      case 'next':
        return (
          <group position={[0, 0, 0.001]}>
            <mesh position={[-size * 0.1, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[size * 0.25, size * 0.3, 3]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
            <mesh position={[size * 0.15, 0, 0]}>
              <boxGeometry args={[size * 0.08, size * 0.4, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
          </group>
        );
      case 'controller':
        return (
          <group position={[0, 0, 0.001]}>
            {/* Grid icon for controller */}
            <mesh position={[-size * 0.15, size * 0.1, 0]}>
              <boxGeometry args={[size * 0.2, size * 0.15, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
            <mesh position={[size * 0.1, size * 0.1, 0]}>
              <boxGeometry args={[size * 0.2, size * 0.15, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
            <mesh position={[-size * 0.15, -size * 0.1, 0]}>
              <boxGeometry args={[size * 0.2, size * 0.15, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
            <mesh position={[size * 0.1, -size * 0.1, 0]}>
              <boxGeometry args={[size * 0.2, size * 0.15, 0.001]} />
              <meshBasicMaterial color={iconColor} />
            </mesh>
          </group>
        );
      default:
        return null;
    }
  };

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <circleGeometry args={[size, 24]} />
        <meshStandardMaterial
          color={hovered ? hoverColor : color}
          metalness={0.2}
          roughness={0.8}
          transparent={disabled}
          opacity={disabled ? 0.5 : 1}
        />
      </mesh>
      {renderIcon()}
    </group>
  );
}

interface VolumeSliderProps {
  position: [number, number, number];
  volume: number;
  onVolumeChange: (delta: number) => void;
}

function VolumeSlider({ position, volume, onVolumeChange }: VolumeSliderProps) {
  const [dragging, setDragging] = useState(false);

  return (
    <group position={position}>
      {/* Volume down button */}
      <ControlButton
        position={[-0.06, 0, 0]}
        size={0.018}
        color={SCREEN_COLORS.frameDarkGray}
        hoverColor={SCREEN_COLORS.accentSecondary}
        onClick={() => onVolumeChange(-10)}
      />

      {/* Volume bar background */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.08, 0.008, 0.002]} />
        <meshBasicMaterial color={SCREEN_COLORS.frameDarkGray} />
      </mesh>

      {/* Volume bar fill */}
      <mesh position={[-(0.08 - 0.08 * (volume / 100)) / 2, 0, 0.001]}>
        <boxGeometry args={[0.08 * (volume / 100), 0.006, 0.002]} />
        <meshBasicMaterial color={SCREEN_COLORS.accentPrimary} />
      </mesh>

      {/* Volume up button */}
      <ControlButton
        position={[0.06, 0, 0]}
        size={0.018}
        color={SCREEN_COLORS.frameDarkGray}
        hoverColor={SCREEN_COLORS.accentSecondary}
        onClick={() => onVolumeChange(10)}
      />
    </group>
  );
}

export function ScreenControlsModel({
  scale = 1,
  power,
  volume,
  isPlaying,
  controllerVisible,
  onPowerPress,
  onPlayPause,
  onVolumeChange,
  onToggleController,
  onSkip,
}: ScreenControlsModelProps) {
  const dimensions = SCREEN_DIMENSIONS['16:9'];
  const controlsY = -dimensions.height / 2 - 0.05;

  return (
    <group scale={scale} position={[0, controlsY, 0.01]}>
      {/* Power button (left side) */}
      <ControlButton
        position={[-dimensions.width / 2 + 0.05, 0, 0]}
        size={0.025}
        color={power ? SCREEN_COLORS.powerLedOn : SCREEN_COLORS.frameDarkGray}
        hoverColor={SCREEN_COLORS.accentPrimary}
        icon="power"
        onClick={onPowerPress}
      />

      {/* Playback controls (center) */}
      <group position={[0, 0, 0]}>
        {/* Previous button */}
        <ControlButton
          position={[-0.08, 0, 0]}
          size={0.022}
          color={SCREEN_COLORS.frameDarkGray}
          hoverColor={SCREEN_COLORS.accentSecondary}
          icon="prev"
          onClick={() => onSkip('prev')}
          disabled={!power}
        />

        {/* Play/Pause button */}
        <ControlButton
          position={[0, 0, 0]}
          size={0.03}
          color={SCREEN_COLORS.accentPrimary}
          hoverColor={SCREEN_COLORS.accentSecondary}
          icon={isPlaying ? 'pause' : 'play'}
          onClick={onPlayPause}
          disabled={!power}
        />

        {/* Next button */}
        <ControlButton
          position={[0.08, 0, 0]}
          size={0.022}
          color={SCREEN_COLORS.frameDarkGray}
          hoverColor={SCREEN_COLORS.accentSecondary}
          icon="next"
          onClick={() => onSkip('next')}
          disabled={!power}
        />
      </group>

      {/* Volume slider (right of center) */}
      <VolumeSlider
        position={[0.25, 0, 0]}
        volume={volume}
        onVolumeChange={onVolumeChange}
      />

      {/* Controller toggle button (right side) */}
      <ControlButton
        position={[dimensions.width / 2 - 0.05, 0, 0]}
        size={0.025}
        color={controllerVisible ? SCREEN_COLORS.accentPrimary : SCREEN_COLORS.frameDarkGray}
        hoverColor={SCREEN_COLORS.accentSecondary}
        icon="controller"
        onClick={onToggleController}
      />
    </group>
  );
}

export default ScreenControlsModel;

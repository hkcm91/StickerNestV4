/**
 * TVBodyModel - 90s Plastic CRT Television Body
 *
 * Procedural 3D geometry for a boxy 90s-style CRT TV case.
 * Includes main body, screen bezel, speaker grilles, and decorative elements.
 */

import { useMemo } from 'react';
import { RoundedBox, Text } from '@react-three/drei';
import * as THREE from 'three';
import { TV_DIMENSIONS, TV_COLORS, type TVBodyModelProps } from '../types';

export function TVBodyModel({ scale = 1 }: TVBodyModelProps) {
  const { width, height, depth, bezelWidth, screenWidth, screenHeight } = TV_DIMENSIONS;

  // Create materials once
  const materials = useMemo(() => ({
    // Main plastic body - light gray 90s aesthetic
    plastic: new THREE.MeshStandardMaterial({
      color: TV_COLORS.plasticGray,
      roughness: 0.7,
      metalness: 0.1,
    }),
    // Darker plastic for accents
    plasticDark: new THREE.MeshStandardMaterial({
      color: TV_COLORS.plasticDarkGray,
      roughness: 0.8,
      metalness: 0.05,
    }),
    // Screen bezel - black
    bezel: new THREE.MeshStandardMaterial({
      color: TV_COLORS.bezelBlack,
      roughness: 0.9,
      metalness: 0,
    }),
    // Speaker grille
    speaker: new THREE.MeshStandardMaterial({
      color: TV_COLORS.speakerGrill,
      roughness: 0.95,
      metalness: 0,
    }),
    // Brand label
    brand: new THREE.MeshStandardMaterial({
      color: TV_COLORS.brandColor,
      roughness: 0.4,
      metalness: 0.6,
    }),
  }), []);

  return (
    <group scale={scale}>
      {/* Main TV Body - Boxy 90s CRT case */}
      <RoundedBox
        args={[width, height, depth]}
        radius={0.015}
        smoothness={4}
      >
        <primitive object={materials.plastic} attach="material" />
      </RoundedBox>

      {/* Back panel with ventilation texture */}
      <mesh position={[0, 0, -depth / 2 + 0.005]}>
        <planeGeometry args={[width - 0.02, height - 0.02]} />
        <primitive object={materials.plasticDark} attach="material" />
      </mesh>

      {/* Front bezel frame */}
      <RoundedBox
        args={[width - 0.01, height - 0.01, 0.025]}
        radius={0.01}
        smoothness={4}
        position={[0, 0, depth / 2 - 0.01]}
      >
        <primitive object={materials.plasticDark} attach="material" />
      </RoundedBox>

      {/* Screen recess / bezel opening */}
      <mesh position={[0, 0.02, depth / 2 - 0.005]}>
        <boxGeometry args={[screenWidth + bezelWidth, screenHeight + bezelWidth, 0.02]} />
        <primitive object={materials.bezel} attach="material" />
      </mesh>

      {/* Inner screen frame */}
      <mesh position={[0, 0.02, depth / 2 + 0.005]}>
        <boxGeometry args={[screenWidth + 0.01, screenHeight + 0.01, 0.01]} />
        <meshStandardMaterial color="#050505" roughness={0.95} />
      </mesh>

      {/* Speaker grille - left side */}
      <SpeakerGrill
        position={[-width / 2 + 0.05, -0.02, depth / 2 - 0.005]}
        width={0.06}
        height={0.15}
      />

      {/* Speaker grille - right side (smaller for control panel) */}
      <SpeakerGrill
        position={[width / 2 - 0.05, 0.02, depth / 2 - 0.005]}
        width={0.04}
        height={0.1}
      />

      {/* Control panel recess (bottom right) */}
      <mesh position={[width * 0.25, -height / 2 + 0.055, depth / 2]}>
        <boxGeometry args={[0.14, 0.055, 0.015]} />
        <primitive object={materials.plasticDark} attach="material" />
      </mesh>

      {/* Brand label */}
      <BrandLabel position={[0, -height / 2 + 0.025, depth / 2 + 0.013]} />

      {/* Decorative ridge lines on body */}
      <DecorativeRidges width={width} height={height} depth={depth} />

      {/* Ventilation slots on top */}
      <VentilationSlots
        position={[0, height / 2 - 0.005, 0]}
        width={width * 0.6}
        slotCount={8}
      />

      {/* Feet / stand */}
      <TVFeet width={width} height={height} depth={depth} />
    </group>
  );
}

// Speaker grille with horizontal lines
function SpeakerGrill({
  position,
  width,
  height,
}: {
  position: [number, number, number];
  width: number;
  height: number;
}) {
  const slotCount = Math.floor(height / 0.008);

  return (
    <group position={position}>
      {/* Background */}
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.95} />
      </mesh>
      {/* Horizontal slots */}
      {Array.from({ length: slotCount }).map((_, i) => (
        <mesh
          key={i}
          position={[0, (i - slotCount / 2 + 0.5) * 0.007, 0.001]}
        >
          <planeGeometry args={[width - 0.005, 0.002]} />
          <meshStandardMaterial color="#0a0a0a" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

// Brand label
function BrandLabel({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <Text
        fontSize={0.012}
        color={TV_COLORS.brandColor}
        anchorX="center"
        anchorY="middle"
        font="/fonts/Inter-Bold.woff"
      >
        RETRO
      </Text>
    </group>
  );
}

// Decorative ridge lines on the TV body
function DecorativeRidges({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  return (
    <group>
      {/* Horizontal ridge at top */}
      <mesh position={[0, height / 2 - 0.025, depth / 2 - 0.005]}>
        <boxGeometry args={[width - 0.02, 0.003, 0.003]} />
        <meshStandardMaterial color={TV_COLORS.plasticLightGray} roughness={0.6} />
      </mesh>
      {/* Horizontal ridge below screen */}
      <mesh position={[0, -height / 2 + 0.08, depth / 2 - 0.005]}>
        <boxGeometry args={[width - 0.02, 0.003, 0.003]} />
        <meshStandardMaterial color={TV_COLORS.plasticLightGray} roughness={0.6} />
      </mesh>
    </group>
  );
}

// Ventilation slots on top
function VentilationSlots({
  position,
  width,
  slotCount,
}: {
  position: [number, number, number];
  width: number;
  slotCount: number;
}) {
  const slotWidth = width / (slotCount * 2);

  return (
    <group position={position} rotation={[-Math.PI / 2, 0, 0]}>
      {Array.from({ length: slotCount }).map((_, i) => (
        <mesh
          key={i}
          position={[(i - slotCount / 2 + 0.5) * (width / slotCount), 0, 0]}
        >
          <planeGeometry args={[slotWidth, 0.05]} />
          <meshStandardMaterial color="#2a2a2a" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

// TV feet / stand
function TVFeet({
  width,
  height,
  depth,
}: {
  width: number;
  height: number;
  depth: number;
}) {
  const footWidth = 0.06;
  const footHeight = 0.015;
  const footDepth = depth * 0.8;

  return (
    <group position={[0, -height / 2 - footHeight / 2, 0]}>
      {/* Left foot */}
      <RoundedBox
        args={[footWidth, footHeight, footDepth]}
        radius={0.003}
        smoothness={2}
        position={[-width / 3, 0, 0]}
      >
        <meshStandardMaterial color={TV_COLORS.plasticDarkGray} roughness={0.8} />
      </RoundedBox>
      {/* Right foot */}
      <RoundedBox
        args={[footWidth, footHeight, footDepth]}
        radius={0.003}
        smoothness={2}
        position={[width / 3, 0, 0]}
      >
        <meshStandardMaterial color={TV_COLORS.plasticDarkGray} roughness={0.8} />
      </RoundedBox>
    </group>
  );
}

export default TVBodyModel;

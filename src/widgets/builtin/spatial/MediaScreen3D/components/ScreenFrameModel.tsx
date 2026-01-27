/**
 * ScreenFrameModel
 *
 * 3D model for the media screen's frame and stand.
 * Modern minimal flat-screen design with optional ambient glow.
 */

import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  type ScreenFrameModelProps,
  SCREEN_DIMENSIONS,
  SCREEN_STAND,
  SCREEN_COLORS,
} from '../types';

export function ScreenFrameModel({
  scale = 1,
  aspectRatio = '16:9',
  power,
  enableGlow = true,
}: ScreenFrameModelProps) {
  const glowRef = useRef<THREE.PointLight>(null);
  const dimensions = SCREEN_DIMENSIONS[aspectRatio];

  // Animate glow intensity based on power state
  useFrame((_, delta) => {
    if (glowRef.current && enableGlow) {
      const targetIntensity = power ? 0.3 : 0;
      glowRef.current.intensity = THREE.MathUtils.lerp(
        glowRef.current.intensity,
        targetIntensity,
        delta * 5
      );
    }
  });

  // Create frame geometry with rounded corners
  const frameGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    const w = dimensions.width / 2;
    const h = dimensions.height / 2;
    const r = 0.02; // Corner radius

    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r);
    shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r);
    shape.quadraticCurveTo(-w, -h, -w + r, -h);

    return new THREE.ExtrudeGeometry(shape, {
      depth: dimensions.depth,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    });
  }, [dimensions]);

  return (
    <group scale={scale}>
      {/* Main frame body */}
      <mesh
        geometry={frameGeometry}
        position={[0, 0, -dimensions.depth / 2]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={SCREEN_COLORS.frameBlack}
          metalness={0.3}
          roughness={0.7}
        />
      </mesh>

      {/* Bezel (inner frame) */}
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry
          args={[
            dimensions.width - dimensions.bezelWidth * 2,
            dimensions.height - dimensions.bezelWidth * 2,
          ]}
        />
        <meshBasicMaterial color={SCREEN_COLORS.bezelBlack} />
      </mesh>

      {/* Stand neck */}
      <mesh
        position={[0, -dimensions.height / 2 - SCREEN_STAND.neckHeight / 2, -dimensions.depth / 2]}
        castShadow
      >
        <boxGeometry
          args={[SCREEN_STAND.neckWidth, SCREEN_STAND.neckHeight, SCREEN_STAND.neckWidth]}
        />
        <meshStandardMaterial
          color={SCREEN_COLORS.standMetal}
          metalness={0.6}
          roughness={0.4}
        />
      </mesh>

      {/* Stand base */}
      <mesh
        position={[
          0,
          -dimensions.height / 2 - SCREEN_STAND.neckHeight - SCREEN_STAND.height / 2 + 0.05,
          -dimensions.depth / 2,
        ]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[SCREEN_STAND.width, 0.02, SCREEN_STAND.depth]} />
        <meshStandardMaterial
          color={SCREEN_COLORS.standBase}
          metalness={0.4}
          roughness={0.6}
        />
      </mesh>

      {/* Power LED */}
      <mesh position={[dimensions.width / 2 - 0.04, -dimensions.height / 2 + 0.015, 0.005]}>
        <circleGeometry args={[0.004, 16]} />
        <meshBasicMaterial
          color={power ? SCREEN_COLORS.powerLedOn : SCREEN_COLORS.powerLedStandby}
        />
      </mesh>

      {/* Ambient glow light from screen */}
      {enableGlow && (
        <pointLight
          ref={glowRef}
          position={[0, 0, 0.5]}
          color={SCREEN_COLORS.accentPrimary}
          intensity={0}
          distance={3}
          decay={2}
        />
      )}

      {/* Brand logo placeholder (subtle text) */}
      <mesh position={[0, -dimensions.height / 2 + 0.015, 0.005]}>
        <planeGeometry args={[0.08, 0.01]} />
        <meshBasicMaterial color={SCREEN_COLORS.frameLightGray} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

export default ScreenFrameModel;

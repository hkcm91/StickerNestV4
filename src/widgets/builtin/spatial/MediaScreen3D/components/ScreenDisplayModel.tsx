/**
 * ScreenDisplayModel
 *
 * 3D model for the media screen's display surface.
 * Shows video texture, loading states, and standby screen.
 */

import { useRef, useMemo, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  type ScreenDisplayModelProps,
  SCREEN_DIMENSIONS,
  SCREEN_COLORS,
  type PlaylistItem,
} from '../types';

export function ScreenDisplayModel({
  scale = 1,
  aspectRatio = '16:9',
  power,
  videoTexture,
  isLoading = false,
  showStandby = false,
  currentVideo,
}: ScreenDisplayModelProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [noiseOffset, setNoiseOffset] = useState(0);
  const dimensions = SCREEN_DIMENSIONS[aspectRatio];

  // Calculate display area (inside bezel)
  const displayWidth = dimensions.width - dimensions.bezelWidth * 2;
  const displayHeight = dimensions.height - dimensions.bezelWidth * 2;

  // Animate noise/loading effect
  useFrame((_, delta) => {
    if (isLoading || (!power && !showStandby)) {
      setNoiseOffset(prev => (prev + delta * 10) % 100);
    }
  });

  // Create noise texture for loading/off state
  const noiseTexture = useMemo(() => {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size * 4; i += 4) {
      const noise = Math.random() * 30;
      data[i] = noise;
      data[i + 1] = noise;
      data[i + 2] = noise;
      data[i + 3] = 255;
    }
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.needsUpdate = true;
    return texture;
  }, []);

  // Standby screen gradient
  const standbyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        color1: { value: new THREE.Color(SCREEN_COLORS.screenStandby) },
        color2: { value: new THREE.Color(SCREEN_COLORS.accentPrimary).multiplyScalar(0.1) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform vec3 color1;
        uniform vec3 color2;
        varying vec2 vUv;

        void main() {
          float gradient = smoothstep(0.0, 1.0, vUv.y + sin(time * 0.5) * 0.1);
          vec3 color = mix(color1, color2, gradient * 0.3);

          // Add subtle pulse
          float pulse = 0.5 + 0.5 * sin(time * 2.0);
          color += color2 * pulse * 0.05;

          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
  }, []);

  // Update standby animation
  useFrame((state) => {
    if (showStandby && standbyMaterial.uniforms) {
      standbyMaterial.uniforms.time.value = state.clock.elapsedTime;
    }
  });

  // Determine what to display
  const getDisplayContent = () => {
    if (!power) {
      // Screen off - solid black
      return (
        <meshBasicMaterial color={SCREEN_COLORS.screenOff} />
      );
    }

    if (isLoading) {
      // Loading state - animated noise
      return (
        <meshBasicMaterial map={noiseTexture} />
      );
    }

    if (videoTexture) {
      // Video playing
      return (
        <meshBasicMaterial map={videoTexture} toneMapped={false} />
      );
    }

    if (showStandby || !currentVideo) {
      // Standby screen with gradient
      return (
        <primitive object={standbyMaterial} attach="material" />
      );
    }

    // Default: show YouTube thumbnail or standby
    if (currentVideo?.thumbnail) {
      // Would need to load thumbnail texture here
      // For now, show standby
      return (
        <primitive object={standbyMaterial} attach="material" />
      );
    }

    return (
      <meshBasicMaterial color={SCREEN_COLORS.screenStandby} />
    );
  };

  return (
    <group scale={scale}>
      {/* Main display surface */}
      <mesh
        ref={meshRef}
        position={[0, 0, 0.002]}
      >
        <planeGeometry args={[displayWidth, displayHeight]} />
        {getDisplayContent()}
      </mesh>

      {/* Loading indicator overlay */}
      {isLoading && power && (
        <group position={[0, 0, 0.003]}>
          {/* Spinning loader */}
          <mesh rotation={[0, 0, noiseOffset * 0.1]}>
            <ringGeometry args={[0.04, 0.05, 32, 1, 0, Math.PI * 1.5]} />
            <meshBasicMaterial
              color={SCREEN_COLORS.accentSecondary}
              transparent
              opacity={0.9}
            />
          </mesh>
          {/* Loading text background */}
          <mesh position={[0, -0.1, 0]}>
            <planeGeometry args={[0.2, 0.03]} />
            <meshBasicMaterial
              color={SCREEN_COLORS.screenOff}
              transparent
              opacity={0.7}
            />
          </mesh>
        </group>
      )}

      {/* Now playing info overlay (subtle) */}
      {power && currentVideo && !isLoading && (
        <group position={[0, -displayHeight / 2 + 0.03, 0.003]}>
          <mesh>
            <planeGeometry args={[displayWidth, 0.06]} />
            <meshBasicMaterial
              color="#000000"
              transparent
              opacity={0.5}
            />
          </mesh>
        </group>
      )}

      {/* Vignette effect overlay */}
      {power && (
        <mesh position={[0, 0, 0.001]}>
          <planeGeometry args={[displayWidth, displayHeight]} />
          <shaderMaterial
            transparent
            uniforms={{
              intensity: { value: 0.15 },
            }}
            vertexShader={`
              varying vec2 vUv;
              void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
              }
            `}
            fragmentShader={`
              uniform float intensity;
              varying vec2 vUv;
              void main() {
                vec2 center = vUv - 0.5;
                float vignette = 1.0 - dot(center, center) * intensity * 4.0;
                gl_FragColor = vec4(0.0, 0.0, 0.0, (1.0 - vignette) * 0.3);
              }
            `}
          />
        </mesh>
      )}

      {/* Screen reflection/glare effect */}
      <mesh position={[0, 0, 0.003]}>
        <planeGeometry args={[displayWidth, displayHeight]} />
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={0.02}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

export default ScreenDisplayModel;

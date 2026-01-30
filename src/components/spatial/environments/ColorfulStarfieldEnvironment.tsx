/**
 * ColorfulStarfieldEnvironment - Pure black space with colorful twinkling stars
 *
 * Features:
 * - Pure black space background (no gradient)
 * - Dense field of multi-colored stars (red, green, blue, yellow, white)
 * - Soft glow effect on stars
 * - Twinkling/sparkling animation
 * - Multiple star density layers for depth
 * - Various star sizes and brightness levels
 *
 * Inspired by beautiful night sky with colorful star effects
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ============================================================================
// Colorful Starfield Sky Dome
// ============================================================================

interface ColorfulStarfieldSkyProps {
  intensity?: number;
}

function ColorfulStarfieldSky({ intensity = 1 }: ColorfulStarfieldSkyProps) {
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec3 vPosition;
        varying vec2 vUv;

        void main() {
          vPosition = position;
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;

        varying vec3 vPosition;
        varying vec2 vUv;

        // Hash functions for randomness
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        // 3D Noise for dynamic background
        float noise3D(vec3 p) {
          return fract(sin(dot(p, vec3(12.9898, 78.233, 128.85))) * 43758.5453);
        }

        // Star field with VIBRANT color variation
        vec3 colorfulStars(vec2 uv, float density, float threshold, float size, float seed) {
          vec2 cell = floor(uv * density);
          vec2 offset = fract(uv * density) - 0.5;

          float starVal = hash(cell + vec2(seed, seed * 2.0));
          
          // Only render if above threshold
          if (starVal < threshold) return vec3(0.0);

          // Increased star size relative to cell
          float dist = length(offset);
          
          // Larger glow
          float glow = max(0.0, 1.0 - dist * 4.0 / size); 
          glow = pow(glow, 2.0);

          // Brighter core
          float core = max(0.0, 1.0 - dist * 10.0 / size);
          core = pow(core, 3.0);

          // Aggressive twinkle
          float twinkleSpeed = 3.0; // Faster twinkle
          float twinklePhase = starVal * 20.0;
          float twinkle = 0.5 + 0.5 * sin(uTime * twinkleSpeed + twinklePhase);
          twinkle = pow(twinkle, 2.0); // Spikier twinkle

          // Highly saturated colors
          float colorSeed = hash(cell + vec2(100.0, 200.0));
          vec3 starColor = vec3(1.0);

          if (colorSeed < 0.2) {
             starColor = vec3(1.0, 0.2, 0.2); // Ruby Red
          } else if (colorSeed < 0.4) {
             starColor = vec3(1.0, 0.8, 0.0); // Gold
          } else if (colorSeed < 0.6) {
             starColor = vec3(0.1, 1.0, 0.2); // Emerald Green
          } else if (colorSeed < 0.8) {
             starColor = vec3(0.0, 0.5, 1.0); // Sapphire Blue
          } else if (colorSeed < 0.9) {
             starColor = vec3(0.8, 0.0, 1.0); // Amethyst Purple
          } else {
             starColor = vec3(1.0, 1.0, 1.0); // Diamond White
          }

          // Combine
          float brightness = (glow * 0.5 + core * 2.0) * twinkle;
          return starColor * brightness;
        }

        void main() {
          vec3 pos = normalize(vPosition);
          float theta = atan(pos.z, pos.x);
          float phi = acos(pos.y);

          // Pure black space background (matching reference image)
          vec3 skyColor = vec3(0.0, 0.0, 0.0);

          // Variable Star UV mapping
          vec2 starUV = vec2(theta * 4.0, phi * 2.0); // Adjusted aspect

          vec3 stars = vec3(0.0);

          // Giant Hero Stars (sparse, huge, colorful)
          stars += colorfulStars(starUV, 6.0, 0.96, 1.8, 10.0);

          // Big Bright Stars (more visible)
          stars += colorfulStars(starUV * 1.5, 15.0, 0.90, 1.2, 20.0);

          // Medium Dense Stars
          stars += colorfulStars(starUV * 2.5, 35.0, 0.88, 0.8, 30.0);

          // Small Dense Stars
          stars += colorfulStars(starUV * 3.5, 60.0, 0.90, 0.5, 40.0);

          // Tiny Background Stars (very dense, faint)
          stars += colorfulStars(starUV * 5.0, 100.0, 0.92, 0.3, 50.0) * 0.6;

          // Background Dust Stars (colorful, many more)
          float dustVal = hash(floor(starUV * 80.0));
          if (dustVal > 0.88) {
             float dustTwinkle = 0.7 + 0.3 * sin(uTime * 4.0 + dustVal * 100.0);
             // Colorful dust instead of just blue
             float dustColor = hash(floor(starUV * 80.0) + vec2(50.0, 50.0));
             vec3 dustC = dustColor < 0.3 ? vec3(1.0, 0.4, 0.3) :
                          dustColor < 0.6 ? vec3(0.3, 1.0, 0.4) :
                          vec3(0.4, 0.5, 1.0);
             stars += dustC * dustTwinkle * 0.25;
          }

          // Final Composite (no atmosphere/vignette - pure black space)
          vec3 finalColor = skyColor + stars * uIntensity;

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
    });
  }, [intensity]);

  useFrame((state) => {
    skyMaterial.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh>
      <sphereGeometry args={[80, 64, 64]} />
      <primitive object={skyMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Floating Particles (Optional - subtle depth effect)
// ============================================================================

interface FloatingParticlesProps {
  count?: number;
  intensity?: number;
}

function FloatingParticles({ count = 200, intensity = 1 }: FloatingParticlesProps) {
  const particlesRef = useRef<THREE.Points>(null);

  const { positions, colors, sizes } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    // Color palette matching the stars
    const colorPalette = [
      [1.0, 0.3, 0.2],  // Red
      [1.0, 0.6, 0.1],  // Orange
      [1.0, 0.9, 0.2],  // Yellow
      [0.2, 1.0, 0.3],  // Green
      [0.2, 0.5, 1.0],  // Cyan
      [0.3, 0.3, 1.0],  // Blue
      [1.0, 1.0, 1.0],  // White
    ];

    for (let i = 0; i < count; i++) {
      // Random position in sphere
      const radius = 20 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

      // Random color from palette
      const colorIndex = Math.floor(Math.random() * colorPalette.length);
      const color = colorPalette[colorIndex];
      colors[i * 3] = color[0];
      colors[i * 3 + 1] = color[1];
      colors[i * 3 + 2] = color[2];

      // Random size
      sizes[i] = 0.1 + Math.random() * 0.3;
    }

    return { positions, colors, sizes };
  }, [count]);

  useFrame((state) => {
    if (particlesRef.current) {
      particlesRef.current.rotation.y = state.clock.elapsedTime * 0.01;
    }
  });

  return (
    <points ref={particlesRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={count}
          array={colors}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-size"
          count={count}
          array={sizes}
          itemSize={1}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.2}
        vertexColors
        transparent
        opacity={0.6 * intensity}
        sizeAttenuation
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </points>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export interface ColorfulStarfieldEnvironmentProps {
  intensity?: number;
  showParticles?: boolean;
  particleCount?: number;
}

export function ColorfulStarfieldEnvironment({
  intensity = 1,
  showParticles = true,
  particleCount = 200,
}: ColorfulStarfieldEnvironmentProps) {
  return (
    <group name="colorful-starfield-environment">
      {/* Main sky dome with colorful stars */}
      <ColorfulStarfieldSky intensity={intensity} />

      {/* Optional floating particles for depth */}
      {showParticles && (
        <FloatingParticles count={particleCount} intensity={intensity * 0.5} />
      )}
    </group>
  );
}

export default ColorfulStarfieldEnvironment;

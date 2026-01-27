/**
 * ColorfulStarfieldEnvironment - Dark blue gradient sky with colorful twinkling stars
 *
 * Features:
 * - Dark blue gradient sky background
 * - Multi-colored stars (red, green, blue, yellow, orange, white)
 * - Soft glow effect on stars
 * - Twinkling/sparkling animation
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

        float hash3(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }

        // Star field with color variation
        vec3 colorfulStars(vec2 uv, float density, float threshold, float size, float seed) {
          vec2 cell = floor(uv * density);
          vec2 offset = fract(uv * density) - 0.5;

          float starVal = hash(cell + vec2(seed, seed * 2.0));
          float brightness = step(threshold, starVal);

          // Distance from center for soft glow
          float dist = length(offset);
          float glow = brightness * smoothstep(size * 2.5, 0.0, dist) * (0.3 + 0.7 * starVal);

          // Core brightness
          float core = brightness * smoothstep(size, 0.0, dist) * (0.5 + 0.5 * starVal);

          // Twinkling effect
          float twinkle = 0.7 + 0.3 * sin(uTime * (2.0 + starVal * 3.0) + starVal * 100.0);

          // Color variation based on star position
          float colorSeed = hash(cell + vec2(100.0, 200.0));
          vec3 starColor = vec3(1.0);

          // Assign different colors based on hash
          if (colorSeed < 0.15) {
            // Red/Orange stars
            starColor = vec3(1.0, 0.3, 0.2);
          } else if (colorSeed < 0.30) {
            // Orange/Yellow stars
            starColor = vec3(1.0, 0.6, 0.1);
          } else if (colorSeed < 0.45) {
            // Yellow stars
            starColor = vec3(1.0, 0.9, 0.2);
          } else if (colorSeed < 0.60) {
            // Green stars
            starColor = vec3(0.2, 1.0, 0.3);
          } else if (colorSeed < 0.75) {
            // Blue/Cyan stars
            starColor = vec3(0.2, 0.5, 1.0);
          } else if (colorSeed < 0.85) {
            // Deep Blue stars
            starColor = vec3(0.3, 0.3, 1.0);
          } else {
            // White stars
            starColor = vec3(1.0, 1.0, 1.0);
          }

          // Combine glow and core with twinkling
          float finalBrightness = (glow * 0.6 + core * 1.5) * twinkle;

          return starColor * finalBrightness;
        }

        void main() {
          vec3 pos = normalize(vPosition);
          float theta = atan(pos.z, pos.x);
          float phi = acos(pos.y);

          // Dark blue gradient sky (like the screenshot)
          // Darker at bottom, slightly lighter blue at top
          float heightGradient = pos.y; // -1 to 1

          // Base dark blue colors
          vec3 topColor = vec3(0.05, 0.08, 0.15);      // Darker blue at top
          vec3 midColor = vec3(0.02, 0.04, 0.10);      // Mid blue
          vec3 bottomColor = vec3(0.01, 0.02, 0.05);   // Very dark blue at bottom

          // Create gradient
          vec3 skyColor;
          if (heightGradient > 0.0) {
            skyColor = mix(midColor, topColor, smoothstep(0.0, 1.0, heightGradient));
          } else {
            skyColor = mix(bottomColor, midColor, smoothstep(-1.0, 0.0, heightGradient));
          }

          // Add subtle variation
          float noise = hash3(pos * 10.0);
          skyColor += vec3(noise * 0.01);

          // Star UV coordinates
          vec2 starUV = vec2(theta * 2.0, phi * 2.0);

          // Multiple layers of colorful stars with different densities
          vec3 stars = vec3(0.0);

          // Large bright stars - sparse
          stars += colorfulStars(starUV, 6.0, 0.98, 0.15, 1.0) * 1.5;

          // Medium stars - moderate density
          stars += colorfulStars(starUV * 1.3, 12.0, 0.97, 0.12, 2.0) * 1.0;

          // Small stars - dense
          stars += colorfulStars(starUV * 1.7, 25.0, 0.95, 0.10, 3.0) * 0.7;

          // Tiny stars - very dense background
          stars += colorfulStars(starUV * 2.2, 50.0, 0.93, 0.08, 4.0) * 0.4;

          // Very faint star dust
          stars += colorfulStars(starUV * 3.0, 100.0, 0.90, 0.06, 5.0) * 0.2;

          // Combine sky and stars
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

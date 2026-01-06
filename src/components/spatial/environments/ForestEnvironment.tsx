/**
 * ForestEnvironment - A peaceful nature setting
 *
 * Features:
 * - Procedural stylized trees at varying distances
 * - Waving grass field
 * - Floating fireflies/particles
 * - Time of day variations (day, sunset, night)
 * - Atmospheric fog
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ============================================================================
// Color Palettes for time of day
// ============================================================================

const TIME_PALETTES = {
  day: {
    sky: ['#87ceeb', '#b0e0e6'],
    sun: '#ffd93d',
    trunk: '#5d4037',
    leaves: ['#228b22', '#32cd32', '#3cb371', '#2e8b57'],
    grass: '#3d8b40',
    firefly: '#ffeb3b',
  },
  sunset: {
    sky: ['#ff7e5f', '#feb47b'],
    sun: '#ff6b35',
    trunk: '#4a3728',
    leaves: ['#1a5f2a', '#2d7a3a', '#3d8b40', '#4a9c4a'],
    grass: '#2d5a27',
    firefly: '#ff9800',
  },
  night: {
    sky: ['#0c1445', '#1a237e'],
    sun: '#ffffff',
    trunk: '#2d2416',
    leaves: ['#0d3320', '#153d2a', '#1a4730', '#1f5135'],
    grass: '#1a3a1c',
    firefly: '#76ff03',
  },
};

// ============================================================================
// Stylized Tree
// ============================================================================

interface TreeProps {
  position: [number, number, number];
  scale?: number;
  trunkColor?: string;
  leavesColor?: string;
  animate?: boolean;
}

function StylizedTree({
  position,
  scale = 1,
  trunkColor = '#5d4037',
  leavesColor = '#228b22',
  animate = true,
}: TreeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const initialRotation = useMemo(() => Math.random() * Math.PI * 2, []);
  const swayOffset = useMemo(() => Math.random() * Math.PI * 2, []);
  const swaySpeed = useMemo(() => 0.3 + Math.random() * 0.2, []);

  useFrame((state) => {
    if (!groupRef.current || !animate) return;
    // Gentle swaying
    groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * swaySpeed + swayOffset) * 0.02;
    groupRef.current.rotation.x = Math.cos(state.clock.elapsedTime * swaySpeed * 0.7 + swayOffset) * 0.01;
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, initialRotation, 0]} scale={scale}>
      {/* Trunk - tapered cylinder */}
      <mesh position={[0, 1, 0]}>
        <cylinderGeometry args={[0.15, 0.25, 2, 8]} />
        <meshStandardMaterial color={trunkColor} roughness={0.9} />
      </mesh>

      {/* Foliage layers - stacked cones for stylized look */}
      <mesh position={[0, 2.8, 0]}>
        <coneGeometry args={[1.2, 1.8, 8]} />
        <meshStandardMaterial color={leavesColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 3.8, 0]}>
        <coneGeometry args={[0.9, 1.5, 8]} />
        <meshStandardMaterial color={leavesColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 4.6, 0]}>
        <coneGeometry args={[0.6, 1.2, 8]} />
        <meshStandardMaterial color={leavesColor} roughness={0.8} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Tree Field - Instanced trees for performance
// ============================================================================

interface TreeFieldProps {
  count?: number;
  radius?: number;
  palette: typeof TIME_PALETTES.day;
  animate?: boolean;
  intensity?: number;
}

function TreeField({
  count = 40,
  radius = 35,
  palette,
  animate = true,
  intensity = 1,
}: TreeFieldProps) {
  const trees = useMemo(() => {
    const actualCount = Math.floor(count * intensity);
    const items: Array<{
      position: [number, number, number];
      scale: number;
      leavesColor: string;
    }> = [];

    for (let i = 0; i < actualCount; i++) {
      // Distribute trees in rings, denser at edges
      const ringFactor = Math.sqrt(Math.random()); // More trees at outer ring
      const distance = 8 + ringFactor * (radius - 8);
      const angle = Math.random() * Math.PI * 2;

      // Avoid center area where user is
      if (distance < 6) continue;

      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;

      // Scale varies with distance for depth
      const baseScale = 0.6 + Math.random() * 0.8;
      const distanceScale = 1 + (distance / radius) * 0.5;

      items.push({
        position: [x, 0, z],
        scale: baseScale * distanceScale,
        leavesColor: palette.leaves[Math.floor(Math.random() * palette.leaves.length)],
      });
    }

    return items;
  }, [count, radius, palette, intensity]);

  return (
    <group name="tree-field">
      {trees.map((tree, i) => (
        <StylizedTree
          key={i}
          position={tree.position}
          scale={tree.scale}
          trunkColor={palette.trunk}
          leavesColor={tree.leavesColor}
          animate={animate}
        />
      ))}
    </group>
  );
}

// ============================================================================
// Grass Field - Shader-based waving grass
// ============================================================================

interface GrassFieldProps {
  radius?: number;
  color?: string;
  animate?: boolean;
  intensity?: number;
}

function GrassField({
  radius = 40,
  color = '#3d8b40',
  animate = true,
  intensity = 1,
}: GrassFieldProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  const grassMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(color) },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vHeight;

        void main() {
          vUv = uv;
          vec3 pos = position;

          // Distance from center for fading
          float dist = length(pos.xz);
          float heightNoise = sin(pos.x * 0.5 + uTime * 0.5) * cos(pos.z * 0.5 + uTime * 0.3) * 0.1;

          // Subtle height variation
          pos.y += heightNoise;
          vHeight = heightNoise;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        varying float vHeight;

        void main() {
          // Radial fade at edges
          float dist = length(vUv - 0.5) * 2.0;
          float fade = 1.0 - smoothstep(0.7, 1.0, dist);

          // Height-based color variation
          vec3 darkGrass = uColor * 0.7;
          vec3 lightGrass = uColor * 1.2;
          vec3 finalColor = mix(darkGrass, lightGrass, vHeight * 5.0 + 0.5);

          gl_FragColor = vec4(finalColor, fade * uIntensity);
        }
      `,
      transparent: true,
    });
  }, [color, intensity]);

  useFrame((state) => {
    if (animate) {
      grassMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <mesh
      ref={meshRef}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0.01, 0]}
      material={grassMaterial}
    >
      <circleGeometry args={[radius, 64]} />
    </mesh>
  );
}

// ============================================================================
// Fireflies - Floating light particles
// ============================================================================

interface FirefliesProps {
  count?: number;
  radius?: number;
  color?: string;
  animate?: boolean;
  intensity?: number;
}

function Fireflies({
  count = 50,
  radius = 25,
  color = '#ffeb3b',
  animate = true,
  intensity = 1,
}: FirefliesProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, phases, speeds } = useMemo(() => {
    const actualCount = Math.floor(count * intensity);
    const positions = new Float32Array(actualCount * 3);
    const phases = new Float32Array(actualCount);
    const speeds = new Float32Array(actualCount);

    for (let i = 0; i < actualCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 3 + Math.random() * radius;

      positions[i * 3] = Math.cos(angle) * dist;
      positions[i * 3 + 1] = 0.5 + Math.random() * 4;
      positions[i * 3 + 2] = Math.sin(angle) * dist;

      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 1 + Math.random() * 2;
    }

    return { positions, phases, speeds, count: actualCount };
  }, [count, radius, intensity]);

  useFrame((state) => {
    if (!pointsRef.current || !animate) return;

    const posAttr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    const actualCount = Math.floor(count * intensity);

    for (let i = 0; i < actualCount; i++) {
      // Gentle floating motion
      pos[i * 3 + 1] += Math.sin(state.clock.elapsedTime * speeds[i] + phases[i]) * 0.003;

      // Small horizontal drift
      pos[i * 3] += Math.sin(state.clock.elapsedTime * 0.5 + phases[i]) * 0.002;
      pos[i * 3 + 2] += Math.cos(state.clock.elapsedTime * 0.5 + phases[i]) * 0.002;
    }

    posAttr.needsUpdate = true;

    // Pulsing glow
    const material = pointsRef.current.material as THREE.PointsMaterial;
    material.opacity = 0.3 + Math.sin(state.clock.elapsedTime * 2) * 0.2;
  });

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.2, 'rgba(255, 255, 200, 0.8)');
    gradient.addColorStop(1, 'rgba(255, 255, 0, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);

    return new THREE.CanvasTexture(canvas);
  }, []);

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          array={positions}
          count={Math.floor(count * intensity)}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.15}
        color={color}
        transparent
        opacity={0.5}
        map={texture}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

// ============================================================================
// Distant Mountains - Silhouette backdrop
// ============================================================================

interface DistantMountainsProps {
  intensity?: number;
}

function DistantMountains({ intensity = 1 }: DistantMountainsProps) {
  const mountainMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uIntensity;
        varying vec2 vUv;

        float hash(float n) { return fract(sin(n) * 43758.5453); }

        float mountainShape(float x, float seed) {
          float h = 0.0;
          h += sin(x * 2.0 + seed) * 0.3;
          h += sin(x * 5.0 + seed * 2.0) * 0.15;
          h += sin(x * 11.0 + seed * 3.0) * 0.08;
          return h;
        }

        void main() {
          float x = vUv.x * 6.28318 - 3.14159;
          float mountainHeight = mountainShape(x, 0.0) * 0.4 + 0.3;

          // Draw mountain if below the height line
          float alpha = step(vUv.y, mountainHeight) * 0.4 * uIntensity;

          // Darker at base
          float shade = mix(0.15, 0.35, vUv.y / mountainHeight);
          vec3 color = vec3(shade * 0.3, shade * 0.4, shade * 0.35);

          // Fade at edges
          float edgeFade = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
          alpha *= edgeFade;

          gl_FragColor = vec4(color, alpha);
        }
      `,
    });
  }, [intensity]);

  return (
    <mesh position={[0, 8, 0]} rotation={[0, 0, 0]}>
      <cylinderGeometry args={[55, 55, 20, 64, 1, true]} />
      <primitive object={mountainMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Forest Sky - Gradient dome
// ============================================================================

interface ForestSkyProps {
  topColor: string;
  bottomColor: string;
}

function ForestSky({ topColor, bottomColor }: ForestSkyProps) {
  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTopColor: { value: new THREE.Color(topColor) },
        uBottomColor: { value: new THREE.Color(bottomColor) },
      },
      vertexShader: `
        varying vec3 vPosition;
        void main() {
          vPosition = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uBottomColor;
        varying vec3 vPosition;

        void main() {
          float heightFactor = normalize(vPosition).y;
          float t = smoothstep(-0.2, 0.8, heightFactor);
          vec3 color = mix(uBottomColor, uTopColor, t);
          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
  }, [topColor, bottomColor]);

  return (
    <mesh>
      <sphereGeometry args={[60, 32, 32]} />
      <primitive object={skyMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export interface ForestEnvironmentProps {
  intensity?: number;
  animate?: boolean;
  treeDensity?: number;
  showGrass?: boolean;
  showFireflies?: boolean;
  timeOfDay?: 'day' | 'sunset' | 'night';
}

export function ForestEnvironment({
  intensity = 1,
  animate = true,
  treeDensity = 0.7,
  showGrass = true,
  showFireflies = true,
  timeOfDay = 'day',
}: ForestEnvironmentProps) {
  const palette = TIME_PALETTES[timeOfDay];

  return (
    <group name="forest-environment">
      {/* Sky dome */}
      <ForestSky topColor={palette.sky[0]} bottomColor={palette.sky[1]} />

      {/* Distant mountains */}
      <DistantMountains intensity={intensity} />

      {/* Ground/grass */}
      {showGrass && (
        <GrassField
          radius={45}
          color={palette.grass}
          animate={animate}
          intensity={intensity}
        />
      )}

      {/* Trees */}
      <TreeField
        count={Math.floor(50 * treeDensity)}
        radius={40}
        palette={palette}
        animate={animate}
        intensity={intensity}
      />

      {/* Fireflies (more visible at sunset/night) */}
      {showFireflies && (
        <Fireflies
          count={timeOfDay === 'night' ? 80 : timeOfDay === 'sunset' ? 50 : 30}
          radius={25}
          color={palette.firefly}
          animate={animate}
          intensity={intensity}
        />
      )}

      {/* Sun/Moon indicator */}
      <mesh position={[30, 25, -40]}>
        <sphereGeometry args={[3, 16, 16]} />
        <meshBasicMaterial color={palette.sun} />
      </mesh>
    </group>
  );
}

export default ForestEnvironment;

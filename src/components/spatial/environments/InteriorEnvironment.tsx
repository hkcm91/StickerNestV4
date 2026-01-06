/**
 * InteriorEnvironment - A cozy explorable room
 *
 * Features:
 * - Room boundaries (walls, floor, ceiling)
 * - Window with light shafts
 * - Abstract furniture silhouettes
 * - Dust motes floating in light
 * - Warm ambient atmosphere
 *
 * Designed to feel intimate and comfortable.
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ============================================================================
// Room Style Palettes
// ============================================================================

const ROOM_STYLES = {
  modern: {
    walls: '#2a2a35',
    floor: '#1a1a22',
    ceiling: '#252530',
    furniture: '#3a3a45',
    accent: '#8b5cf6',
    windowLight: '#ffe4b5',
  },
  cozy: {
    walls: '#3d2b1f',
    floor: '#2d1f15',
    ceiling: '#4d3b2f',
    furniture: '#5d4037',
    accent: '#ff9800',
    windowLight: '#ffd699',
  },
  minimal: {
    walls: '#f5f5f5',
    floor: '#e0e0e0',
    ceiling: '#fafafa',
    furniture: '#9e9e9e',
    accent: '#2196f3',
    windowLight: '#ffffff',
  },
};

// ============================================================================
// Room Structure - Walls, floor, ceiling
// ============================================================================

interface RoomStructureProps {
  width?: number;
  depth?: number;
  height?: number;
  palette: typeof ROOM_STYLES.cozy;
  intensity?: number;
}

function RoomStructure({
  width = 16,
  depth = 16,
  height = 6,
  palette,
  intensity = 1,
}: RoomStructureProps) {
  const wallMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uColor: { value: new THREE.Color(palette.walls) },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;

        void main() {
          vUv = uv;
          vNormal = normalMatrix * normal;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormal;

        void main() {
          // Subtle gradient from top to bottom
          float gradient = mix(0.8, 1.0, vUv.y);
          vec3 color = uColor * gradient;

          // Very subtle noise texture
          float noise = fract(sin(dot(vUv * 50.0, vec2(12.9898, 78.233))) * 43758.5453);
          color += (noise - 0.5) * 0.02;

          gl_FragColor = vec4(color * uIntensity, 1.0);
        }
      `,
    });
  }, [palette.walls, intensity]);

  const floorMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(palette.floor) },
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
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;

        void main() {
          vec3 color = uColor;

          // Subtle wood grain effect
          float grain = sin(vUv.x * 100.0 + sin(vUv.y * 20.0) * 2.0) * 0.02;
          color += grain;

          // Darker at edges
          float edgeDark = 1.0 - smoothstep(0.3, 0.5, abs(vUv.x - 0.5)) * 0.1;
          edgeDark *= 1.0 - smoothstep(0.3, 0.5, abs(vUv.y - 0.5)) * 0.1;
          color *= edgeDark;

          gl_FragColor = vec4(color * uIntensity, 1.0);
        }
      `,
    });
  }, [palette.floor, intensity]);

  return (
    <group name="room-structure">
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <primitive object={floorMaterial} attach="material" />
      </mesh>

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, height, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={palette.ceiling} roughness={0.9} />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, height / 2, -depth / 2]}>
        <planeGeometry args={[width, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>

      {/* Front wall (with opening) */}
      <mesh position={[0, height / 2, depth / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[width, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>

      {/* Left wall */}
      <mesh position={[-width / 2, height / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[depth, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>

      {/* Right wall (with window) */}
      <mesh position={[width / 2, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[depth, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>
    </group>
  );
}

// ============================================================================
// Window with Light Shaft
// ============================================================================

interface WindowLightProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  palette: typeof ROOM_STYLES.cozy;
  intensity?: number;
  animate?: boolean;
}

function WindowLight({
  position,
  rotation = [0, 0, 0],
  width = 2,
  height = 3,
  palette,
  intensity = 1,
  animate = true,
}: WindowLightProps) {
  const shaftRef = useRef<THREE.Mesh>(null);

  const lightShaftMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(palette.windowLight) },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPosition;

        void main() {
          vUv = uv;
          vPosition = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform float uIntensity;

        varying vec2 vUv;
        varying vec3 vPosition;

        void main() {
          // Fade based on distance from window
          float fade = 1.0 - vUv.y;
          fade = pow(fade, 0.5);

          // Horizontal falloff
          float xFade = 1.0 - abs(vUv.x - 0.5) * 2.0;
          xFade = smoothstep(0.0, 0.3, xFade);

          // Subtle dust/particle effect
          float noise = fract(sin(dot(vUv * 100.0 + uTime * 0.1, vec2(12.9898, 78.233))) * 43758.5453);
          float dust = smoothstep(0.95, 1.0, noise) * 0.5;

          float alpha = fade * xFade * 0.15 * uIntensity;
          alpha += dust * fade * 0.1;

          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, [palette.windowLight, intensity]);

  useFrame((state) => {
    if (animate) {
      lightShaftMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <group position={position} rotation={rotation as unknown as THREE.Euler}>
      {/* Window frame */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[width + 0.2, height + 0.2, 0.1]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>

      {/* Window glass (emissive) */}
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[width - 0.1, height - 0.1]} />
        <meshBasicMaterial color={palette.windowLight} transparent opacity={0.3} />
      </mesh>

      {/* Light shaft */}
      <mesh
        ref={shaftRef}
        position={[-2, -2, 2]}
        rotation={[0.3, -0.3, 0]}
      >
        <planeGeometry args={[width * 2, 8]} />
        <primitive object={lightShaftMaterial} attach="material" />
      </mesh>

      {/* Window dividers */}
      <mesh position={[0, 0, 0.05]}>
        <boxGeometry args={[0.05, height - 0.1, 0.02]} />
        <meshStandardMaterial color="#2a2a2a" />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <boxGeometry args={[width - 0.1, 0.05, 0.02]} />
        <meshStandardMaterial color="#2a2a2a" />
      </mesh>
    </group>
  );
}

// ============================================================================
// Furniture Silhouettes
// ============================================================================

interface FurnitureProps {
  palette: typeof ROOM_STYLES.cozy;
  intensity?: number;
}

function FurnitureSilhouettes({ palette, intensity = 1 }: FurnitureProps) {
  const furnitureColor = useMemo(() => {
    return new THREE.Color(palette.furniture).multiplyScalar(intensity);
  }, [palette.furniture, intensity]);

  return (
    <group name="furniture">
      {/* Couch/Sofa silhouette */}
      <group position={[-4, 0, 0]}>
        {/* Seat */}
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[4, 0.6, 1.5]} />
          <meshStandardMaterial color={furnitureColor} roughness={0.9} />
        </mesh>
        {/* Back */}
        <mesh position={[0, 1.2, -0.6]}>
          <boxGeometry args={[4, 1, 0.3]} />
          <meshStandardMaterial color={furnitureColor} roughness={0.9} />
        </mesh>
        {/* Armrests */}
        <mesh position={[1.85, 0.8, 0]}>
          <boxGeometry args={[0.3, 0.8, 1.5]} />
          <meshStandardMaterial color={furnitureColor} roughness={0.9} />
        </mesh>
        <mesh position={[-1.85, 0.8, 0]}>
          <boxGeometry args={[0.3, 0.8, 1.5]} />
          <meshStandardMaterial color={furnitureColor} roughness={0.9} />
        </mesh>
      </group>

      {/* Coffee table */}
      <group position={[-4, 0, 2.5]}>
        <mesh position={[0, 0.4, 0]}>
          <boxGeometry args={[2, 0.1, 1]} />
          <meshStandardMaterial color={furnitureColor} roughness={0.8} />
        </mesh>
        {/* Legs */}
        {[[-0.8, -0.4], [0.8, -0.4], [-0.8, 0.4], [0.8, 0.4]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.2, z]}>
            <cylinderGeometry args={[0.05, 0.05, 0.4]} />
            <meshStandardMaterial color={furnitureColor} />
          </mesh>
        ))}
      </group>

      {/* Bookshelf silhouette */}
      <group position={[0, 0, -7]}>
        {/* Frame */}
        <mesh position={[0, 2, 0]}>
          <boxGeometry args={[3, 4, 0.5]} />
          <meshStandardMaterial color={furnitureColor} roughness={0.9} />
        </mesh>
        {/* Shelves */}
        {[0.8, 1.6, 2.4, 3.2].map((y, i) => (
          <mesh key={i} position={[0, y, 0.1]}>
            <boxGeometry args={[2.8, 0.05, 0.4]} />
            <meshStandardMaterial color={furnitureColor} roughness={0.8} />
          </mesh>
        ))}
        {/* Books (abstract) */}
        {[1.2, 2, 2.8].map((y, i) => (
          <mesh key={i} position={[0.3 * (i - 1), y, 0.15]}>
            <boxGeometry args={[0.8, 0.5, 0.2]} />
            <meshStandardMaterial
              color={new THREE.Color(palette.accent).multiplyScalar(0.6)}
              roughness={0.8}
            />
          </mesh>
        ))}
      </group>

      {/* Floor lamp */}
      <group position={[4, 0, -3]}>
        {/* Base */}
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.3, 0.35, 0.1]} />
          <meshStandardMaterial color={furnitureColor} />
        </mesh>
        {/* Pole */}
        <mesh position={[0, 1, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 2]} />
          <meshStandardMaterial color={furnitureColor} />
        </mesh>
        {/* Shade */}
        <mesh position={[0, 2.1, 0]}>
          <cylinderGeometry args={[0.15, 0.25, 0.4, 16, 1, true]} />
          <meshStandardMaterial
            color={palette.windowLight}
            emissive={palette.windowLight}
            emissiveIntensity={0.3 * intensity}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>

      {/* Plant */}
      <group position={[5, 0, 2]}>
        {/* Pot */}
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.25, 0.2, 0.6]} />
          <meshStandardMaterial color="#4a3728" roughness={0.9} />
        </mesh>
        {/* Leaves (simple cones) */}
        {[0, 1, 2, 3, 4].map((i) => {
          const angle = (i / 5) * Math.PI * 2;
          const height = 0.4 + Math.random() * 0.3;
          return (
            <mesh
              key={i}
              position={[
                Math.cos(angle) * 0.15,
                0.7 + height / 2,
                Math.sin(angle) * 0.15,
              ]}
              rotation={[Math.cos(angle) * 0.2, 0, Math.sin(angle) * 0.2]}
            >
              <coneGeometry args={[0.1, height, 6]} />
              <meshStandardMaterial color="#228b22" roughness={0.8} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

// ============================================================================
// Dust Motes in Light
// ============================================================================

interface DustMotesProps {
  count?: number;
  area?: [number, number, number];
  position?: [number, number, number];
  intensity?: number;
  animate?: boolean;
}

function DustMotes({
  count = 100,
  area = [4, 4, 4],
  position = [4, 2, 0],
  intensity = 1,
  animate = true,
}: DustMotesProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const { positions, velocities } = useMemo(() => {
    const actualCount = Math.floor(count * intensity);
    const positions = new Float32Array(actualCount * 3);
    const velocities = new Float32Array(actualCount * 3);

    for (let i = 0; i < actualCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * area[0];
      positions[i * 3 + 1] = Math.random() * area[1];
      positions[i * 3 + 2] = (Math.random() - 0.5) * area[2];

      velocities[i * 3] = (Math.random() - 0.5) * 0.02;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.01 + 0.005;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;
    }

    return { positions, velocities, count: actualCount };
  }, [count, area, intensity]);

  useFrame(() => {
    if (!pointsRef.current || !animate) return;

    const posAttr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    const actualCount = Math.floor(count * intensity);

    for (let i = 0; i < actualCount; i++) {
      pos[i * 3] += velocities[i * 3];
      pos[i * 3 + 1] += velocities[i * 3 + 1];
      pos[i * 3 + 2] += velocities[i * 3 + 2];

      // Wrap around
      if (pos[i * 3] > area[0] / 2) pos[i * 3] = -area[0] / 2;
      if (pos[i * 3] < -area[0] / 2) pos[i * 3] = area[0] / 2;
      if (pos[i * 3 + 1] > area[1]) pos[i * 3 + 1] = 0;
      if (pos[i * 3 + 2] > area[2] / 2) pos[i * 3 + 2] = -area[2] / 2;
      if (pos[i * 3 + 2] < -area[2] / 2) pos[i * 3 + 2] = area[2] / 2;
    }

    posAttr.needsUpdate = true;
  });

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
    gradient.addColorStop(0, 'rgba(255, 255, 220, 1)');
    gradient.addColorStop(0.5, 'rgba(255, 255, 200, 0.5)');
    gradient.addColorStop(1, 'rgba(255, 255, 180, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 16, 16);

    return new THREE.CanvasTexture(canvas);
  }, []);

  return (
    <points ref={pointsRef} position={position}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          array={positions}
          count={Math.floor(count * intensity)}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.03}
        color="#fffacd"
        transparent
        opacity={0.6 * intensity}
        map={texture}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export interface InteriorEnvironmentProps {
  intensity?: number;
  animate?: boolean;
  roomStyle?: 'modern' | 'cozy' | 'minimal';
  showWindowLight?: boolean;
  showDustMotes?: boolean;
}

export function InteriorEnvironment({
  intensity = 1,
  animate = true,
  roomStyle = 'cozy',
  showWindowLight = true,
  showDustMotes = true,
}: InteriorEnvironmentProps) {
  const palette = ROOM_STYLES[roomStyle];

  return (
    <group name="interior-environment">
      {/* Room structure */}
      <RoomStructure
        width={16}
        depth={16}
        height={6}
        palette={palette}
        intensity={intensity}
      />

      {/* Window with light shaft */}
      {showWindowLight && (
        <WindowLight
          position={[7.9, 3.5, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          width={2.5}
          height={3.5}
          palette={palette}
          intensity={intensity}
          animate={animate}
        />
      )}

      {/* Furniture */}
      <FurnitureSilhouettes palette={palette} intensity={intensity} />

      {/* Dust motes in the light shaft area */}
      {showDustMotes && (
        <DustMotes
          count={80}
          area={[5, 4, 4]}
          position={[5, 2, 0]}
          intensity={intensity}
          animate={animate}
        />
      )}

      {/* Ambient lighting helpers */}
      <pointLight
        position={[4, 2.1, -3]}
        color={palette.windowLight}
        intensity={0.5 * intensity}
        distance={6}
      />
    </group>
  );
}

export default InteriorEnvironment;

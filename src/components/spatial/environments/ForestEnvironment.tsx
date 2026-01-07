/**
 * ForestEnvironment - A cozy Pinterest-style isometric forest
 *
 * Features:
 * - Soft, rounded trees with sphere foliage clusters (not cones!)
 * - Mossy rocks in natural clusters
 * - Wildflowers and mushrooms
 * - Gentle stream with lily pads and stepping stones
 * - Butterflies and fireflies
 * - Time of day variations (day, sunset, night)
 * - Warm, muted color palette
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ============================================================================
// Warm Color Palettes - Pinterest-style muted tones
// ============================================================================

const TIME_PALETTES = {
  day: {
    sky: ['#C1E1D2', '#E8F4EA'],
    sun: '#FFE4B5',
    trunk: ['#8B7355', '#A68A64'],
    leaves: ['#7FB069', '#558B6E', '#4A7C59', '#8FBC8F'],
    grass: '#5C7B4E',
    flowers: ['#F7B2AD', '#FCDFB8', '#B8E0D2', '#E8A0BF'],
    rocks: ['#9E9E9E', '#8C8C8C', '#B0A090'],
    moss: '#4A7C59',
    water: ['#7EC8E3', '#A5D8E6'],
    firefly: '#FFE082',
    mushroom: ['#E8D0C0', '#D4A373', '#BC6C25'],
  },
  sunset: {
    sky: ['#FFB07C', '#FFDAB9'],
    sun: '#FF8C42',
    trunk: ['#6B5344', '#8B7355'],
    leaves: ['#5D8A56', '#4A7C59', '#3D6B4A', '#6B8E5F'],
    grass: '#4A6741',
    flowers: ['#FFB5A7', '#FCD5CE', '#F9DCC4', '#E8A0BF'],
    rocks: ['#8E8E8E', '#7C7C7C', '#A09080'],
    moss: '#3D6B4A',
    water: ['#6BB8D3', '#95C8D6'],
    firefly: '#FFAB40',
    mushroom: ['#D8C0B0', '#C49363', '#AC5C15'],
  },
  night: {
    sky: ['#1A2744', '#2D3E5F'],
    sun: '#E8E8F0',
    trunk: ['#3D3028', '#4D4038'],
    leaves: ['#2D5A3E', '#1F4D32', '#1A4028', '#3D6B4A'],
    grass: '#2D4A30',
    flowers: ['#A08090', '#907080', '#806070', '#9E7B9E'],
    rocks: ['#5E5E5E', '#4C4C4C', '#605850'],
    moss: '#2D4A30',
    water: ['#4A8AA3', '#5A9AB3'],
    firefly: '#B9F6CA',
    mushroom: ['#8A7A6A', '#7A6A5A', '#6A5A4A'],
  },
};

// ============================================================================
// CozyTree - Soft sphere foliage, not cones!
// ============================================================================

interface CozyTreeProps {
  position: [number, number, number];
  scale?: number;
  trunkColor?: string;
  leavesColors?: string[];
  animate?: boolean;
}

function CozyTree({
  position,
  scale = 1,
  trunkColor = '#8B7355',
  leavesColors = ['#7FB069', '#558B6E'],
  animate = true,
}: CozyTreeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const initialRotation = useMemo(() => Math.random() * Math.PI * 2, []);
  const swayOffset = useMemo(() => Math.random() * Math.PI * 2, []);
  const swaySpeed = useMemo(() => 0.15 + Math.random() * 0.1, []); // Slower, cozier

  // Generate foliage cluster positions with random variation per tree
  const foliageClusters = useMemo(() => {
    const clusterCount = 4 + Math.floor(Math.random() * 3); // 4-6 clusters
    const clusters = [];
    for (let i = 0; i < clusterCount; i++) {
      const baseHeight = 2.0 + i * 0.25;
      const angle = (i / clusterCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.8;
      const dist = 0.2 + Math.random() * 0.35;
      clusters.push({
        pos: [
          Math.cos(angle) * dist,
          baseHeight + (Math.random() - 0.5) * 0.4,
          Math.sin(angle) * dist,
        ] as [number, number, number],
        size: 0.5 + Math.random() * 0.5,
        color: leavesColors[i % leavesColors.length],
      });
    }
    // Always add a central top cluster
    clusters.push({
      pos: [0, 2.8 + Math.random() * 0.3, 0] as [number, number, number],
      size: 0.6 + Math.random() * 0.3,
      color: leavesColors[0],
    });
    return clusters;
  }, [leavesColors]);

  // Branch positions connecting trunk to foliage
  const branches = useMemo(() => {
    return [
      { start: [0, 1.5, 0] as [number, number, number], end: [0.35, 2.1, 0.15] as [number, number, number] },
      { start: [0, 1.6, 0] as [number, number, number], end: [-0.3, 2.0, -0.2] as [number, number, number] },
      { start: [0, 1.7, 0] as [number, number, number], end: [0.15, 2.3, -0.3] as [number, number, number] },
    ];
  }, []);

  // Moss patches at base with variation
  const mossPatchPos = useMemo(() => {
    const count = 2 + Math.floor(Math.random() * 3);
    return Array.from({ length: count }).map(() => {
      const angle = Math.random() * Math.PI * 2;
      const dist = 0.1 + Math.random() * 0.08;
      return [
        Math.cos(angle) * dist,
        0.02,
        Math.sin(angle) * dist,
      ] as [number, number, number];
    });
  }, []);

  useFrame((state) => {
    if (!groupRef.current || !animate) return;
    // Gentle swaying - slower for cozy feel
    groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * swaySpeed + swayOffset) * 0.015;
    groupRef.current.rotation.x = Math.cos(state.clock.elapsedTime * swaySpeed * 0.7 + swayOffset) * 0.008;
  });

  return (
    <group ref={groupRef} position={position} rotation={[0, initialRotation, 0]} scale={scale}>
      {/* Trunk - tapered organic shape */}
      <mesh position={[0, 0.9, 0]}>
        <cylinderGeometry args={[0.08, 0.18, 1.8, 12]} />
        <meshStandardMaterial color={trunkColor} roughness={0.9} />
      </mesh>

      {/* Simple branches reaching toward foliage */}
      {branches.map((branch, i) => {
        const dir = new THREE.Vector3(
          branch.end[0] - branch.start[0],
          branch.end[1] - branch.start[1],
          branch.end[2] - branch.start[2]
        );
        const length = dir.length();
        const midPoint: [number, number, number] = [
          (branch.start[0] + branch.end[0]) / 2,
          (branch.start[1] + branch.end[1]) / 2,
          (branch.start[2] + branch.end[2]) / 2,
        ];
        dir.normalize();
        const up = new THREE.Vector3(0, 1, 0);
        const quaternion = new THREE.Quaternion().setFromUnitVectors(up, dir);
        const euler = new THREE.Euler().setFromQuaternion(quaternion);

        return (
          <mesh key={`branch-${i}`} position={midPoint} rotation={euler}>
            <cylinderGeometry args={[0.02, 0.035, length, 6]} />
            <meshStandardMaterial color={trunkColor} roughness={0.9} />
          </mesh>
        );
      })}

      {/* Soft foliage clusters - spheres NOT cones! */}
      {foliageClusters.map((cluster, i) => (
        <mesh key={i} position={cluster.pos}>
          <icosahedronGeometry args={[cluster.size * 0.7, 1]} />
          <meshStandardMaterial color={cluster.color} roughness={0.85} />
        </mesh>
      ))}

      {/* Moss patches at base - flattened more for organic look */}
      {mossPatchPos.map((pos, i) => (
        <mesh key={`moss-${i}`} position={pos} scale={[1, 0.2, 1]}>
          <sphereGeometry args={[0.06 + Math.random() * 0.04, 8, 4]} />
          <meshStandardMaterial color="#4A7C59" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// TreeField - Distributed cozy trees
// ============================================================================

interface TreeFieldProps {
  count?: number;
  radius?: number;
  palette: typeof TIME_PALETTES.day;
  animate?: boolean;
  intensity?: number;
}

function TreeField({
  count = 35,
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
      trunkColor: string;
      leavesColors: string[];
    }> = [];

    for (let i = 0; i < actualCount; i++) {
      const ringFactor = Math.sqrt(Math.random());
      const distance = 10 + ringFactor * (radius - 10);
      const angle = Math.random() * Math.PI * 2;

      // Keep center clear for user
      if (distance < 8) continue;

      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;

      const baseScale = 0.7 + Math.random() * 0.6;
      const distanceScale = 1 + (distance / radius) * 0.3;

      items.push({
        position: [x, 0, z],
        scale: baseScale * distanceScale,
        trunkColor: palette.trunk[Math.floor(Math.random() * palette.trunk.length)],
        leavesColors: [
          palette.leaves[Math.floor(Math.random() * palette.leaves.length)],
          palette.leaves[Math.floor(Math.random() * palette.leaves.length)],
        ],
      });
    }

    return items;
  }, [count, radius, palette, intensity]);

  return (
    <group name="tree-field">
      {trees.map((tree, i) => (
        <CozyTree
          key={i}
          position={tree.position}
          scale={tree.scale}
          trunkColor={tree.trunkColor}
          leavesColors={tree.leavesColors}
          animate={animate}
        />
      ))}
    </group>
  );
}

// ============================================================================
// RockCluster - Organic mossy rocks
// ============================================================================

interface RockProps {
  position: [number, number, number];
  scale?: number;
  color?: string;
  showMoss?: boolean;
}

function Rock({ position, scale = 1, color = '#9E9E9E', showMoss = true }: RockProps) {
  const rockGeometry = useMemo(() => {
    const geo = new THREE.DodecahedronGeometry(0.5, 0);
    const positions = geo.getAttribute('position');
    // Displace vertices for organic look
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const y = positions.getY(i);
      const z = positions.getZ(i);
      positions.setXYZ(
        i,
        x + (Math.random() - 0.5) * 0.15,
        y * 0.65 + (Math.random() - 0.5) * 0.08, // Flatten
        z + (Math.random() - 0.5) * 0.15
      );
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <group position={position} scale={scale}>
      <mesh geometry={rockGeometry}>
        <meshStandardMaterial color={color} roughness={0.92} />
      </mesh>
      {/* Moss patches on top */}
      {showMoss && (
        <>
          <mesh position={[0.1, 0.2, 0.05]} scale={[1, 0.25, 1]}>
            <sphereGeometry args={[0.12, 8, 6]} />
            <meshStandardMaterial color="#4A7C59" roughness={0.95} />
          </mesh>
          <mesh position={[-0.08, 0.18, -0.08]} scale={[1, 0.25, 1]}>
            <sphereGeometry args={[0.08, 8, 6]} />
            <meshStandardMaterial color="#3D6B4A" roughness={0.95} />
          </mesh>
        </>
      )}
    </group>
  );
}

interface RockClusterProps {
  position: [number, number, number];
  palette: typeof TIME_PALETTES.day;
}

function RockCluster({ position, palette }: RockClusterProps) {
  const rocks = useMemo(() => {
    return [
      { offset: [0, 0, 0] as [number, number, number], scale: 1.0 },
      { offset: [0.6, 0, 0.3] as [number, number, number], scale: 0.6 },
      { offset: [-0.4, 0, 0.4] as [number, number, number], scale: 0.45 },
      { offset: [0.3, 0, -0.5] as [number, number, number], scale: 0.35 },
    ];
  }, []);

  return (
    <group position={position}>
      {rocks.map((rock, i) => (
        <Rock
          key={i}
          position={rock.offset}
          scale={rock.scale}
          color={palette.rocks[i % palette.rocks.length]}
          showMoss={rock.scale > 0.4}
        />
      ))}
    </group>
  );
}

// ============================================================================
// FlowerCluster - Soft wildflowers
// ============================================================================

interface FlowerProps {
  position: [number, number, number];
  color: string;
  scale?: number;
}

function Flower({ position, color, scale = 1 }: FlowerProps) {
  const petalCount = 5;

  return (
    <group position={position} scale={scale}>
      {/* Stem */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.01, 0.015, 0.3, 6]} />
        <meshStandardMaterial color="#558B6E" roughness={0.85} />
      </mesh>

      {/* Petals - soft rounded shapes */}
      {Array.from({ length: petalCount }).map((_, i) => {
        const angle = (i / petalCount) * Math.PI * 2;
        const x = Math.cos(angle) * 0.06;
        const z = Math.sin(angle) * 0.06;
        return (
          <mesh
            key={i}
            position={[x, 0.32, z]}
            rotation={[0.3, angle, 0]}
            scale={[1, 0.4, 1]}
          >
            <sphereGeometry args={[0.04, 8, 6]} />
            <meshStandardMaterial color={color} roughness={0.75} />
          </mesh>
        );
      })}

      {/* Center */}
      <mesh position={[0, 0.32, 0]}>
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshStandardMaterial color="#FCDFB8" roughness={0.7} />
      </mesh>
    </group>
  );
}

interface FlowerFieldProps {
  count?: number;
  radius?: number;
  palette: typeof TIME_PALETTES.day;
  intensity?: number;
}

function FlowerField({ count = 25, radius = 20, palette, intensity = 1 }: FlowerFieldProps) {
  const flowers = useMemo(() => {
    const actualCount = Math.floor(count * intensity);
    const items: Array<{
      position: [number, number, number];
      color: string;
      scale: number;
    }> = [];

    for (let i = 0; i < actualCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = 6 + Math.random() * (radius - 6);

      // Cluster flowers in groups
      const clusterOffset = Math.random() * 2;
      const x = Math.cos(angle) * distance + (Math.random() - 0.5) * clusterOffset;
      const z = Math.sin(angle) * distance + (Math.random() - 0.5) * clusterOffset;

      items.push({
        position: [x, 0, z],
        color: palette.flowers[Math.floor(Math.random() * palette.flowers.length)],
        scale: 0.8 + Math.random() * 0.4,
      });
    }

    return items;
  }, [count, radius, palette, intensity]);

  return (
    <group name="flower-field">
      {flowers.map((flower, i) => (
        <Flower
          key={i}
          position={flower.position}
          color={flower.color}
          scale={flower.scale}
        />
      ))}
    </group>
  );
}

// ============================================================================
// Mushrooms - Cute forest mushrooms
// ============================================================================

interface MushroomProps {
  position: [number, number, number];
  color: string;
  scale?: number;
}

function Mushroom({ position, color, scale = 1 }: MushroomProps) {
  return (
    <group position={position} scale={scale}>
      {/* Stem */}
      <mesh position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.025, 0.035, 0.12, 8]} />
        <meshStandardMaterial color="#F5F0E6" roughness={0.85} />
      </mesh>
      {/* Cap - hemisphere */}
      <mesh position={[0, 0.14, 0]}>
        <sphereGeometry args={[0.06, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={color} roughness={0.8} />
      </mesh>
    </group>
  );
}

interface MushroomClusterProps {
  position: [number, number, number];
  palette: typeof TIME_PALETTES.day;
}

function MushroomCluster({ position, palette }: MushroomClusterProps) {
  const mushrooms = useMemo(() => [
    { offset: [0, 0, 0] as [number, number, number], scale: 1.0 },
    { offset: [0.1, 0, 0.08] as [number, number, number], scale: 0.7 },
    { offset: [-0.06, 0, 0.1] as [number, number, number], scale: 0.55 },
  ], []);

  return (
    <group position={position}>
      {mushrooms.map((m, i) => (
        <Mushroom
          key={i}
          position={m.offset}
          color={palette.mushroom[i % palette.mushroom.length]}
          scale={m.scale}
        />
      ))}
    </group>
  );
}

// ============================================================================
// ForestStream - Gentle river with lily pads
// ============================================================================

interface ForestStreamProps {
  palette: typeof TIME_PALETTES.day;
  animate?: boolean;
  intensity?: number;
}

function ForestStream({ palette, animate = true, intensity = 1 }: ForestStreamProps) {
  const waterRef = useRef<THREE.Mesh>(null);
  const lilyPadRefs = useRef<Array<THREE.Group | null>>([]);

  const waterMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(palette.water[0]) },
        uColor2: { value: new THREE.Color(palette.water[1]) },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vWave;

        void main() {
          vUv = uv;
          vec3 pos = position;

          // Gentle waves
          float wave = sin(pos.x * 2.0 + uTime * 0.5) * 0.03;
          wave += sin(pos.x * 4.0 - uTime * 0.3) * 0.015;
          pos.y += wave;
          vWave = wave;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uColor2;
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;
        varying float vWave;

        void main() {
          // Flow effect
          float flow = sin(vUv.x * 10.0 + uTime * 0.8) * 0.1 + 0.5;
          vec3 color = mix(uColor, uColor2, flow);

          // Edge fade
          float edgeFade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.85, vUv.y);

          // Subtle sparkle
          float sparkle = smoothstep(0.97, 1.0, sin(vUv.x * 50.0 + uTime) * sin(vUv.y * 30.0 + uTime * 0.7)) * 0.15;
          color += sparkle;

          gl_FragColor = vec4(color, 0.75 * edgeFade * uIntensity);
        }
      `,
    });
  }, [palette.water, intensity]);

  // Lily pad data with bobbing phases
  const lilyPads = useMemo(() => [
    { pos: [-1.5, 0.02, 10] as [number, number, number], scale: 0.8, hasFlower: true, bobPhase: 0 },
    { pos: [1.2, 0.02, 12] as [number, number, number], scale: 0.6, hasFlower: false, bobPhase: 1.2 },
    { pos: [-0.5, 0.02, 14] as [number, number, number], scale: 0.7, hasFlower: true, bobPhase: 2.5 },
    { pos: [0.8, 0.02, 8] as [number, number, number], scale: 0.5, hasFlower: false, bobPhase: 3.8 },
    { pos: [0.2, 0.02, 10.5] as [number, number, number], scale: 0.55, hasFlower: false, bobPhase: 5.0 },
    { pos: [-1.8, 0.02, 12.5] as [number, number, number], scale: 0.65, hasFlower: true, bobPhase: 1.8 },
  ], []);

  useFrame((state) => {
    if (animate) {
      waterMaterial.uniforms.uTime.value = state.clock.elapsedTime;

      // Lily pad bobbing animation
      lilyPadRefs.current.forEach((ref, i) => {
        if (ref) {
          const pad = lilyPads[i];
          const t = state.clock.elapsedTime;
          // Gentle up/down bob
          ref.position.y = pad.pos[1] + Math.sin(t * 0.8 + pad.bobPhase) * 0.015;
          // Subtle tilt
          ref.rotation.x = -Math.PI / 2 + Math.sin(t * 0.5 + pad.bobPhase) * 0.03;
          ref.rotation.z = Math.cos(t * 0.6 + pad.bobPhase) * 0.02;
        }
      });
    }
  });

  // Stepping stones positions
  const steppingStones = useMemo(() => [
    { pos: [-1.0, 0.05, 11] as [number, number, number], scale: 0.8 },
    { pos: [0.3, 0.06, 11.5] as [number, number, number], scale: 0.7 },
    { pos: [1.5, 0.05, 11.2] as [number, number, number], scale: 0.75 },
  ], []);

  return (
    <group name="forest-stream" position={[0, 0, 0]}>
      {/* Water surface - curved stream path */}
      <mesh
        ref={waterRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.01, 11]}
        material={waterMaterial}
      >
        <planeGeometry args={[6, 12, 32, 16]} />
      </mesh>

      {/* Lily pads with bobbing animation */}
      {lilyPads.map((pad, i) => (
        <group
          key={i}
          ref={(el) => { lilyPadRefs.current[i] = el; }}
          position={pad.pos}
          rotation={[-Math.PI / 2, Math.random() * Math.PI, 0]}
        >
          <mesh scale={pad.scale}>
            <circleGeometry args={[0.25, 12]} />
            <meshStandardMaterial color="#4A7C59" roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
          {/* Notch in lily pad */}
          <mesh scale={pad.scale * 0.3} position={[0.15, 0, 0.01]}>
            <circleGeometry args={[0.25, 8]} />
            <meshStandardMaterial color="#7EC8E3" roughness={0.8} transparent opacity={0.5} />
          </mesh>
          {pad.hasFlower && (
            <group position={[0, 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
              {/* Water lily petals */}
              {[0, 1, 2, 3, 4, 5].map((j) => {
                const angle = (j / 6) * Math.PI * 2;
                return (
                  <mesh
                    key={j}
                    position={[Math.cos(angle) * 0.03, Math.sin(angle) * 0.03, 0.01]}
                    rotation={[0.3, 0, angle]}
                    scale={[0.04, 0.06, 0.02]}
                  >
                    <sphereGeometry args={[1, 6, 4]} />
                    <meshStandardMaterial color="#F7B2AD" roughness={0.7} />
                  </mesh>
                );
              })}
              {/* Center */}
              <mesh position={[0, 0, 0.02]}>
                <sphereGeometry args={[0.02, 8, 6]} />
                <meshStandardMaterial color="#FCDFB8" roughness={0.7} />
              </mesh>
            </group>
          )}
        </group>
      ))}

      {/* Stepping stones */}
      {steppingStones.map((stone, i) => (
        <Rock
          key={i}
          position={stone.pos}
          scale={stone.scale}
          color="#8C8C8C"
          showMoss={false}
        />
      ))}

      {/* Stream banks - small rocks along edges */}
      {[-3, -2.5, 2.5, 3].map((x, i) => (
        <Rock
          key={`bank-${i}`}
          position={[x, 0, 10 + (i % 2) * 3] as [number, number, number]}
          scale={0.3 + Math.random() * 0.2}
          color={palette.rocks[0]}
          showMoss={Math.random() > 0.5}
        />
      ))}
    </group>
  );
}

// ============================================================================
// GrassField - Soft shader-based grass
// ============================================================================

interface GrassFieldProps {
  radius?: number;
  color?: string;
  animate?: boolean;
  intensity?: number;
}

function GrassField({
  radius = 40,
  color = '#5C7B4E',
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

          float dist = length(pos.xz);
          float heightNoise = sin(pos.x * 0.3 + uTime * 0.3) * cos(pos.z * 0.3 + uTime * 0.2) * 0.08;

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
          float dist = length(vUv - 0.5) * 2.0;
          float fade = 1.0 - smoothstep(0.65, 0.95, dist);

          vec3 darkGrass = uColor * 0.8;
          vec3 lightGrass = uColor * 1.15;
          vec3 finalColor = mix(darkGrass, lightGrass, vHeight * 4.0 + 0.5);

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
// Fireflies - Gentle floating lights
// ============================================================================

interface FirefliesProps {
  count?: number;
  radius?: number;
  color?: string;
  animate?: boolean;
  intensity?: number;
}

function Fireflies({
  count = 40,
  radius = 25,
  color = '#FFE082',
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
      const dist = 4 + Math.random() * radius;

      positions[i * 3] = Math.cos(angle) * dist;
      positions[i * 3 + 1] = 0.5 + Math.random() * 3;
      positions[i * 3 + 2] = Math.sin(angle) * dist;

      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.5 + Math.random() * 1; // Slower
    }

    return { positions, phases, speeds, count: actualCount };
  }, [count, radius, intensity]);

  useFrame((state) => {
    if (!pointsRef.current || !animate) return;

    const posAttr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    const actualCount = Math.floor(count * intensity);

    for (let i = 0; i < actualCount; i++) {
      // Slower, gentler motion
      pos[i * 3 + 1] += Math.sin(state.clock.elapsedTime * speeds[i] + phases[i]) * 0.002;
      pos[i * 3] += Math.sin(state.clock.elapsedTime * 0.3 + phases[i]) * 0.001;
      pos[i * 3 + 2] += Math.cos(state.clock.elapsedTime * 0.3 + phases[i]) * 0.001;
    }

    posAttr.needsUpdate = true;

    const material = pointsRef.current.material as THREE.PointsMaterial;
    material.opacity = 0.35 + Math.sin(state.clock.elapsedTime * 1.5) * 0.15;
  });

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.3, 'rgba(255, 250, 200, 0.7)');
    gradient.addColorStop(1, 'rgba(255, 245, 150, 0)');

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
        size={0.12}
        color={color}
        transparent
        opacity={0.45}
        map={texture}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

// ============================================================================
// Butterflies - Gentle fluttering
// ============================================================================

interface ButterfliesProps {
  count?: number;
  radius?: number;
  palette: typeof TIME_PALETTES.day;
  animate?: boolean;
}

function Butterflies({ count = 4, radius = 15, palette, animate = true }: ButterfliesProps) {
  const groupRef = useRef<THREE.Group>(null);
  const wingRefs = useRef<Array<{ left: THREE.Mesh | null; right: THREE.Mesh | null }>>([]);

  const butterflies = useMemo(() => {
    return Array.from({ length: count }).map((_, i) => ({
      angle: (i / count) * Math.PI * 2,
      radius: 8 + Math.random() * (radius - 8),
      height: 1.5 + Math.random() * 2,
      speed: 0.2 + Math.random() * 0.15,
      wingSpeed: 8 + Math.random() * 4, // Wing flap speed
      wingPhase: Math.random() * Math.PI * 2,
      color: palette.flowers[i % palette.flowers.length],
    }));
  }, [count, radius, palette]);

  useFrame((state) => {
    if (!groupRef.current || !animate) return;

    groupRef.current.children.forEach((child, i) => {
      const bf = butterflies[i];
      const t = state.clock.elapsedTime * bf.speed;

      // Circular flight path
      child.position.x = Math.cos(t + bf.angle) * bf.radius;
      child.position.z = Math.sin(t + bf.angle) * bf.radius;
      child.position.y = bf.height + Math.sin(t * 2) * 0.3;

      // Face direction of travel
      child.rotation.y = t + bf.angle + Math.PI / 2;

      // Wing flapping animation!
      const wingFlap = Math.sin(state.clock.elapsedTime * bf.wingSpeed + bf.wingPhase) * 0.7;
      const wings = wingRefs.current[i];
      if (wings?.left) {
        wings.left.rotation.z = Math.PI / 6 + wingFlap;
      }
      if (wings?.right) {
        wings.right.rotation.z = -Math.PI / 6 - wingFlap;
      }
    });
  });

  // Initialize wing refs
  if (wingRefs.current.length !== count) {
    wingRefs.current = Array.from({ length: count }).map(() => ({ left: null, right: null }));
  }

  return (
    <group ref={groupRef} name="butterflies">
      {butterflies.map((bf, i) => (
        <group key={i} position={[0, bf.height, 0]}>
          {/* Body */}
          <mesh position={[0, 0, 0]} scale={[0.008, 0.025, 0.008]}>
            <sphereGeometry args={[1, 6, 4]} />
            <meshStandardMaterial color="#333333" roughness={0.9} />
          </mesh>
          {/* Left wing - now with ref for animation */}
          <mesh
            ref={(el) => { if (wingRefs.current[i]) wingRefs.current[i].left = el; }}
            position={[0.03, 0, 0]}
            rotation={[0, 0, Math.PI / 6]}
          >
            <planeGeometry args={[0.08, 0.05]} />
            <meshStandardMaterial color={bf.color} side={THREE.DoubleSide} transparent opacity={0.9} />
          </mesh>
          {/* Right wing - now with ref for animation */}
          <mesh
            ref={(el) => { if (wingRefs.current[i]) wingRefs.current[i].right = el; }}
            position={[-0.03, 0, 0]}
            rotation={[0, 0, -Math.PI / 6]}
          >
            <planeGeometry args={[0.08, 0.05]} />
            <meshStandardMaterial color={bf.color} side={THREE.DoubleSide} transparent opacity={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ============================================================================
// Distant Mountains - Soft backdrop
// ============================================================================

interface DistantMountainsProps {
  intensity?: number;
  palette: typeof TIME_PALETTES.day;
}

function DistantMountains({ intensity = 1, palette }: DistantMountainsProps) {
  const mountainMaterial = useMemo(() => {
    // Derive mountain color from sky (darker version)
    const skyColor = new THREE.Color(palette.sky[1]);
    skyColor.multiplyScalar(0.5);

    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uColor: { value: skyColor },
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

        float hash(float n) { return fract(sin(n) * 43758.5453); }

        float mountainShape(float x, float seed) {
          float h = 0.0;
          h += sin(x * 1.5 + seed) * 0.35;
          h += sin(x * 3.5 + seed * 2.0) * 0.18;
          h += sin(x * 8.0 + seed * 3.0) * 0.08;
          return h;
        }

        void main() {
          float x = vUv.x * 6.28318 - 3.14159;
          float mountainHeight = mountainShape(x, 0.0) * 0.35 + 0.35;

          float alpha = step(vUv.y, mountainHeight) * 0.5 * uIntensity;
          float shade = mix(0.6, 0.9, vUv.y / mountainHeight);
          vec3 color = uColor * shade;

          float edgeFade = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
          alpha *= edgeFade;

          gl_FragColor = vec4(color, alpha);
        }
      `,
    });
  }, [intensity, palette]);

  return (
    <mesh position={[0, 10, 0]}>
      <cylinderGeometry args={[55, 55, 25, 64, 1, true]} />
      <primitive object={mountainMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Forest Sky - Warm gradient dome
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
          float t = smoothstep(-0.1, 0.7, heightFactor);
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

  // Rock cluster positions
  const rockPositions = useMemo(() => [
    [12, 0, 8] as [number, number, number],
    [-10, 0, 15] as [number, number, number],
    [15, 0, -12] as [number, number, number],
    [-8, 0, -10] as [number, number, number],
  ], []);

  // Mushroom cluster positions
  const mushroomPositions = useMemo(() => [
    [8, 0, 6] as [number, number, number],
    [-6, 0, 9] as [number, number, number],
    [10, 0, -8] as [number, number, number],
    [-12, 0, -6] as [number, number, number],
    [5, 0, 18] as [number, number, number],
  ], []);

  return (
    <group name="forest-environment">
      {/* Sky dome */}
      <ForestSky topColor={palette.sky[0]} bottomColor={palette.sky[1]} />

      {/* Distant mountains */}
      <DistantMountains intensity={intensity} palette={palette} />

      {/* Ground/grass */}
      {showGrass && (
        <GrassField
          radius={45}
          color={palette.grass}
          animate={animate}
          intensity={intensity}
        />
      )}

      {/* Cozy trees */}
      <TreeField
        count={Math.floor(40 * treeDensity)}
        radius={40}
        palette={palette}
        animate={animate}
        intensity={intensity}
      />

      {/* Stream with lily pads */}
      <ForestStream palette={palette} animate={animate} intensity={intensity} />

      {/* Rock clusters */}
      {rockPositions.map((pos, i) => (
        <RockCluster key={`rock-${i}`} position={pos} palette={palette} />
      ))}

      {/* Flowers */}
      <FlowerField
        count={Math.floor(30 * intensity)}
        radius={22}
        palette={palette}
        intensity={intensity}
      />

      {/* Mushroom clusters */}
      {mushroomPositions.map((pos, i) => (
        <MushroomCluster key={`mushroom-${i}`} position={pos} palette={palette} />
      ))}

      {/* Butterflies */}
      <Butterflies count={4} radius={15} palette={palette} animate={animate} />

      {/* Fireflies (more visible at sunset/night) */}
      {showFireflies && (
        <Fireflies
          count={timeOfDay === 'night' ? 60 : timeOfDay === 'sunset' ? 40 : 25}
          radius={25}
          color={palette.firefly}
          animate={animate}
          intensity={intensity}
        />
      )}

      {/* Sun/Moon */}
      <mesh position={[30, 28, -40]}>
        <sphereGeometry args={[2.5, 16, 16]} />
        <meshBasicMaterial color={palette.sun} />
      </mesh>

      {/* Ambient point light for warmth */}
      <pointLight
        position={[0, 5, 0]}
        color={palette.sun}
        intensity={0.3 * intensity}
        distance={30}
      />
    </group>
  );
}

export default ForestEnvironment;

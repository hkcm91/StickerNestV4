/**
 * CosmosEnvironment - The default purple geometric void
 *
 * Features:
 * - Floating particles (dust motes)
 * - Nebula clouds (soft volumetric)
 * - Distant geometric structures (wireframe shapes)
 * - Aurora ribbons (flowing light)
 * - Orbital rings
 *
 * This is the original StickerNest VR aesthetic.
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ============================================================================
// Floating Particles - Dust motes drifting slowly through space
// ============================================================================

interface FloatingParticlesProps {
  count?: number;
  radius?: number;
  particleSize?: number;
  color?: string;
  speed?: number;
  intensity?: number;
}

function FloatingParticles({
  count = 200,
  radius = 25,
  particleSize = 0.03,
  color = '#a78bfa',
  speed = 0.1,
  intensity = 1,
}: FloatingParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const velocitiesRef = useRef<Float32Array>();

  const { positions, opacities } = useMemo(() => {
    const actualCount = Math.floor(count * intensity);
    const positions = new Float32Array(actualCount * 3);
    const opacities = new Float32Array(actualCount);
    const velocities = new Float32Array(actualCount * 3);

    for (let i = 0; i < actualCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 5 + Math.random() * radius;

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = 1 + r * Math.cos(phi) * 0.5;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      opacities[i] = 0.2 + Math.random() * 0.6;

      velocities[i * 3] = (Math.random() - 0.5) * speed;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * speed * 0.3;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * speed;
    }

    velocitiesRef.current = velocities;
    return { positions, opacities, count: actualCount };
  }, [count, radius, speed, intensity]);

  useFrame((_, delta) => {
    if (!pointsRef.current || !velocitiesRef.current) return;

    const posAttr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
    const pos = posAttr.array as Float32Array;
    const velocities = velocitiesRef.current;
    const actualCount = Math.floor(count * intensity);

    for (let i = 0; i < actualCount; i++) {
      pos[i * 3] += velocities[i * 3] * delta;
      pos[i * 3 + 1] += velocities[i * 3 + 1] * delta;
      pos[i * 3 + 2] += velocities[i * 3 + 2] * delta;

      const dist = Math.sqrt(pos[i * 3] ** 2 + pos[i * 3 + 2] ** 2);

      if (dist > radius + 5) {
        const theta = Math.random() * Math.PI * 2;
        const r = 5 + Math.random() * 5;
        pos[i * 3] = r * Math.cos(theta);
        pos[i * 3 + 2] = r * Math.sin(theta);
      }
    }

    posAttr.needsUpdate = true;
  });

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.6)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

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
        <bufferAttribute
          attach="attributes-opacity"
          array={opacities}
          count={Math.floor(count * intensity)}
          itemSize={1}
        />
      </bufferGeometry>
      <pointsMaterial
        size={particleSize}
        color={color}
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
// Nebula Clouds
// ============================================================================

interface NebulaCloudProps {
  position: [number, number, number];
  scale?: number;
  color?: string;
  opacity?: number;
  rotationSpeed?: number;
  animate?: boolean;
}

function NebulaCloud({
  position,
  scale = 1,
  color = '#6366f1',
  opacity = 0.15,
  rotationSpeed = 0.02,
  animate = true,
}: NebulaCloudProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!meshRef.current || !animate) return;
    meshRef.current.rotation.y = state.clock.elapsedTime * rotationSpeed;
    meshRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.1) * 0.1;
  });

  const cloudMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
        uTime: { value: 0 },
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
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;

        varying vec3 vPosition;
        varying vec2 vUv;

        vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

        float snoise(vec3 v) {
          const vec2 C = vec2(1.0/6.0, 1.0/3.0);
          const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

          vec3 i = floor(v + dot(v, C.yyy));
          vec3 x0 = v - i + dot(i, C.xxx);

          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min(g.xyz, l.zxy);
          vec3 i2 = max(g.xyz, l.zxy);

          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;

          i = mod289(i);
          vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));

          float n_ = 0.142857142857;
          vec3 ns = n_ * D.wyz - D.xzx;

          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_);

          vec4 x = x_ * ns.x + ns.yyyy;
          vec4 y = y_ * ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);

          vec4 b0 = vec4(x.xy, y.xy);
          vec4 b1 = vec4(x.zw, y.zw);

          vec4 s0 = floor(b0)*2.0 + 1.0;
          vec4 s1 = floor(b1)*2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));

          vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy;
          vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;

          vec3 p0 = vec3(a0.xy, h.x);
          vec3 p1 = vec3(a0.zw, h.y);
          vec3 p2 = vec3(a1.xy, h.z);
          vec3 p3 = vec3(a1.zw, h.w);

          vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
          p0 *= norm.x;
          p1 *= norm.y;
          p2 *= norm.z;
          p3 *= norm.w;

          vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
        }

        void main() {
          vec3 pos = vPosition * 0.5;

          float n1 = snoise(pos * 2.0) * 0.5 + 0.5;
          float n2 = snoise(pos * 4.0) * 0.25 + 0.25;
          float n3 = snoise(pos * 8.0) * 0.125 + 0.125;

          float cloud = n1 + n2 + n3;
          cloud = smoothstep(0.3, 0.8, cloud);

          float dist = length(vPosition);
          float falloff = 1.0 - smoothstep(0.0, 1.0, dist);

          float alpha = cloud * falloff * uOpacity;
          vec3 finalColor = uColor * (0.8 + n1 * 0.4);

          gl_FragColor = vec4(finalColor, alpha);
        }
      `,
    });
  }, [color, opacity]);

  useFrame((state) => {
    cloudMaterial.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh ref={meshRef} position={position} scale={scale}>
      <sphereGeometry args={[1, 32, 32]} />
      <primitive object={cloudMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Distant Structures - Geometric shapes
// ============================================================================

type StructureType = 'octahedron' | 'tetrahedron' | 'icosahedron' | 'torus' | 'dodecahedron' | 'torusKnot';

interface DistantStructuresProps {
  count?: number;
  intensity?: number;
  animate?: boolean;
}

function DistantStructures({
  count = 14,
  intensity = 1,
  animate = true,
}: DistantStructuresProps) {
  const groupRef = useRef<THREE.Group>(null);

  const structures = useMemo(() => {
    const items: Array<{
      position: [number, number, number];
      rotation: [number, number, number];
      scale: number;
      type: StructureType;
      color: string;
      rotationSpeed: [number, number, number];
      opacity: number;
    }> = [];

    const colors = [
      '#6366f1', '#8b5cf6', '#a855f7', '#4f46e5',
      '#7c3aed', '#c084fc', '#818cf8', '#a78bfa',
    ];

    const types: StructureType[] = [
      'octahedron', 'tetrahedron', 'icosahedron', 'torus', 'dodecahedron', 'torusKnot'
    ];

    const actualCount = Math.floor(count * intensity);

    // Far zone
    for (let i = 0; i < Math.floor(actualCount * 0.5); i++) {
      const theta = (i / (actualCount * 0.5)) * Math.PI * 2 + Math.random() * 0.5;
      const distance = 38 + Math.random() * 17;
      const height = 10 + Math.random() * 25;

      items.push({
        position: [Math.cos(theta) * distance, height, Math.sin(theta) * distance],
        rotation: [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI],
        scale: 2.5 + Math.random() * 3.5,
        type: types[Math.floor(Math.random() * types.length)],
        color: colors[Math.floor(Math.random() * colors.length)],
        rotationSpeed: [(Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.04],
        opacity: 0.2 + Math.random() * 0.1,
      });
    }

    // Mid zone
    for (let i = 0; i < Math.floor(actualCount * 0.35); i++) {
      const theta = (i / (actualCount * 0.35)) * Math.PI * 2 + Math.random() * 0.5;
      const distance = 22 + Math.random() * 13;
      const height = 6 + Math.random() * 16;

      items.push({
        position: [Math.cos(theta) * distance, height, Math.sin(theta) * distance],
        rotation: [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI],
        scale: 1.2 + Math.random() * 1.8,
        type: types[Math.floor(Math.random() * types.length)],
        color: colors[Math.floor(Math.random() * colors.length)],
        rotationSpeed: [(Math.random() - 0.5) * 0.07, (Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.06],
        opacity: 0.3 + Math.random() * 0.1,
      });
    }

    // Near zone
    for (let i = 0; i < Math.floor(actualCount * 0.15); i++) {
      const theta = (i / (actualCount * 0.15)) * Math.PI * 2 + Math.random() * 0.5;
      const distance = 12 + Math.random() * 8;
      const height = 3 + Math.random() * 9;

      items.push({
        position: [Math.cos(theta) * distance, height, Math.sin(theta) * distance],
        rotation: [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI],
        scale: 0.5 + Math.random() * 1,
        type: types[Math.floor(Math.random() * types.length)],
        color: colors[Math.floor(Math.random() * colors.length)],
        rotationSpeed: [(Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.09],
        opacity: 0.45 + Math.random() * 0.1,
      });
    }

    return items;
  }, [count, intensity]);

  useFrame((_, delta) => {
    if (!groupRef.current || !animate) return;

    groupRef.current.children.forEach((child, i) => {
      const structure = structures[i];
      if (structure && child instanceof THREE.Mesh) {
        child.rotation.x += structure.rotationSpeed[0] * delta;
        child.rotation.y += structure.rotationSpeed[1] * delta;
        child.rotation.z += structure.rotationSpeed[2] * delta;
      }
    });
  });

  return (
    <group ref={groupRef} name="geometric-structures">
      {structures.map((structure, i) => (
        <mesh
          key={i}
          position={structure.position}
          rotation={structure.rotation}
          scale={structure.scale}
        >
          {structure.type === 'octahedron' && <octahedronGeometry args={[1, 0]} />}
          {structure.type === 'tetrahedron' && <tetrahedronGeometry args={[1, 0]} />}
          {structure.type === 'icosahedron' && <icosahedronGeometry args={[1, 0]} />}
          {structure.type === 'torus' && <torusGeometry args={[1, 0.35, 12, 24]} />}
          {structure.type === 'dodecahedron' && <dodecahedronGeometry args={[1, 0]} />}
          {structure.type === 'torusKnot' && <torusKnotGeometry args={[0.8, 0.25, 64, 12]} />}
          <meshBasicMaterial
            color={structure.color}
            wireframe
            transparent
            opacity={structure.opacity * intensity}
          />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// Aurora Ribbons
// ============================================================================

interface AuroraRibbonsProps {
  animate?: boolean;
  intensity?: number;
}

function AuroraRibbons({ animate = true, intensity = 1 }: AuroraRibbonsProps) {
  const auroraMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Color('#6366f1') },
        uColor2: { value: new THREE.Color('#8b5cf6') },
        uColor3: { value: new THREE.Color('#06b6d4') },
        uIntensity: { value: intensity },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPosition;
        uniform float uTime;

        void main() {
          vUv = uv;
          vPosition = position;

          vec3 pos = position;
          float wave = sin(pos.x * 0.5 + uTime * 0.3) * 2.0;
          wave += sin(pos.x * 0.3 + uTime * 0.2) * 1.5;
          pos.y += wave;
          pos.z += sin(pos.x * 0.4 + uTime * 0.25) * 1.0;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform vec3 uColor3;
        uniform float uIntensity;

        varying vec2 vUv;
        varying vec3 vPosition;

        void main() {
          float t = vUv.x;
          vec3 color = mix(uColor1, uColor2, smoothstep(0.0, 0.5, t));
          color = mix(color, uColor3, smoothstep(0.5, 1.0, t));

          float edgeFade = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
          float endFade = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);

          float shimmer = sin(vUv.x * 20.0 + uTime * 2.0) * 0.5 + 0.5;
          shimmer = shimmer * 0.3 + 0.7;

          float alpha = edgeFade * endFade * shimmer * 0.25 * uIntensity;

          gl_FragColor = vec4(color, alpha);
        }
      `,
    });
  }, [intensity]);

  useFrame((state) => {
    if (animate) {
      auroraMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <group position={[0, 25, -20]} rotation={[0.3, 0, 0]}>
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[0, i * 2, i * -3]}
          rotation={[0, i * 0.2, 0]}
        >
          <planeGeometry args={[60, 4, 64, 1]} />
          <primitive object={auroraMaterial.clone()} attach="material" />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// Orbital Rings
// ============================================================================

interface OrbitalRingsProps {
  animate?: boolean;
  intensity?: number;
}

function OrbitalRings({ animate = true, intensity = 1 }: OrbitalRingsProps) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (!groupRef.current || !animate) return;
    groupRef.current.rotation.y = state.clock.elapsedTime * 0.02;
  });

  return (
    <group ref={groupRef} position={[0, 15, 0]}>
      <mesh rotation={[Math.PI * 0.1, 0, Math.PI * 0.05]}>
        <torusGeometry args={[40, 0.1, 8, 128]} />
        <meshBasicMaterial color="#6366f1" transparent opacity={0.2 * intensity} />
      </mesh>

      <mesh rotation={[Math.PI * -0.15, Math.PI * 0.3, 0]}>
        <torusGeometry args={[35, 0.08, 8, 128]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.15 * intensity} />
      </mesh>

      <mesh rotation={[Math.PI * 0.2, Math.PI * -0.2, Math.PI * 0.1]}>
        <torusGeometry args={[30, 0.06, 8, 128]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.1 * intensity} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export interface CosmosEnvironmentProps {
  intensity?: number;
  animate?: boolean;
  showParticles?: boolean;
  showNebulae?: boolean;
  showStructures?: boolean;
  showAurora?: boolean;
  showRings?: boolean;
}

export function CosmosEnvironment({
  intensity = 1,
  animate = true,
  showParticles = true,
  showNebulae = true,
  showStructures = true,
  showAurora = true,
  showRings = true,
}: CosmosEnvironmentProps) {
  return (
    <group name="cosmos-environment">
      {showParticles && (
        <FloatingParticles
          count={150}
          radius={25}
          particleSize={0.04}
          color="#a78bfa"
          speed={0.15}
          intensity={intensity}
        />
      )}

      {showNebulae && (
        <>
          <NebulaCloud
            position={[-25, 12, -30]}
            scale={8}
            color="#6366f1"
            opacity={0.12 * intensity}
            animate={animate}
          />
          <NebulaCloud
            position={[30, 18, -25]}
            scale={6}
            color="#8b5cf6"
            opacity={0.1 * intensity}
            animate={animate}
          />
          <NebulaCloud
            position={[0, 25, -35]}
            scale={10}
            color="#4f46e5"
            opacity={0.08 * intensity}
            animate={animate}
          />
          <NebulaCloud
            position={[-35, 8, 10]}
            scale={5}
            color="#a855f7"
            opacity={0.1 * intensity}
            animate={animate}
          />
        </>
      )}

      {showStructures && (
        <DistantStructures
          count={30}
          intensity={intensity}
          animate={animate}
        />
      )}

      {showAurora && (
        <AuroraRibbons animate={animate} intensity={intensity} />
      )}

      {showRings && (
        <OrbitalRings animate={animate} intensity={intensity} />
      )}
    </group>
  );
}

export default CosmosEnvironment;

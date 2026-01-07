/**
 * InteriorEnvironment - A cozy Pinterest-style room
 *
 * Features:
 * - Soft, rounded furniture with pillowy cushions (RoundedBox)
 * - Warm wood tones and cozy fabrics
 * - Detailed bookshelf with books and decor
 * - Potted plants with multiple variants
 * - Cozy window with curtains
 * - Area rug under furniture
 * - Warm, inviting color palette
 *
 * NOTE: Only "cozy" style - modern/minimal removed for focus
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

// ============================================================================
// Cozy Room Palette - Warm, inviting tones
// ============================================================================

const COZY_PALETTE = {
  walls: '#E8DDD0',
  wallsAccent: '#DED3C5',
  floor: '#B08968',
  floorDark: '#9C6644',
  ceiling: '#F5F0EB',
  wood: ['#B08968', '#9C6644', '#7F5539'],
  fabric: ['#D4A373', '#E9C46A', '#CDAA7D'],
  accent: '#BC6C25',
  terracotta: '#C77B58',
  plants: ['#606C38', '#7F9172', '#4A5D35'],
  metal: '#D4A373',
  cream: '#F5F0E6',
  pillow: ['#BC6C25', '#D4A373', '#8B7355', '#C9B99A'],
  rug: ['#8B7355', '#A68A64', '#C9B99A'],
  books: ['#8B4513', '#A0522D', '#BC6C25', '#6B4423', '#9C6644'],
  windowLight: '#FFF8E7',
};

// ============================================================================
// RoomStructure - Walls, floor, ceiling with baseboards
// ============================================================================

interface RoomStructureProps {
  width?: number;
  depth?: number;
  height?: number;
  intensity?: number;
}

function RoomStructure({
  width = 14,
  depth = 14,
  height = 5,
  intensity = 1,
}: RoomStructureProps) {
  const wallMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uColor: { value: new THREE.Color(COZY_PALETTE.walls) },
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
          float gradient = mix(0.92, 1.0, vUv.y);
          vec3 color = uColor * gradient;
          float noise = fract(sin(dot(vUv * 80.0, vec2(12.9898, 78.233))) * 43758.5453);
          color += (noise - 0.5) * 0.015;
          gl_FragColor = vec4(color * uIntensity, 1.0);
        }
      `,
    });
  }, [intensity]);

  const floorMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(COZY_PALETTE.floor) },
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
          // Wood plank pattern
          float plank = step(0.02, mod(vUv.x * 8.0, 1.0));
          color = mix(color * 0.85, color, plank);
          // Subtle grain
          float grain = sin(vUv.x * 150.0 + sin(vUv.y * 30.0) * 3.0) * 0.02;
          color += grain;
          gl_FragColor = vec4(color * uIntensity, 1.0);
        }
      `,
    });
  }, [intensity]);

  return (
    <group name="room-structure">
      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} material={floorMaterial}>
        <planeGeometry args={[width, depth]} />
      </mesh>

      {/* Ceiling */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, height, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={COZY_PALETTE.ceiling} roughness={0.95} />
      </mesh>

      {/* Back wall */}
      <mesh position={[0, height / 2, -depth / 2]}>
        <planeGeometry args={[width, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>

      {/* Front wall */}
      <mesh position={[0, height / 2, depth / 2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[width, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>

      {/* Left wall */}
      <mesh position={[-width / 2, height / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[depth, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>

      {/* Right wall */}
      <mesh position={[width / 2, height / 2, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <planeGeometry args={[depth, height]} />
        <primitive object={wallMaterial.clone()} attach="material" />
      </mesh>

      {/* Baseboards - all walls */}
      <Baseboard position={[0, 0.04, -depth / 2 + 0.02]} width={width} />
      <Baseboard position={[0, 0.04, depth / 2 - 0.02]} width={width} rotation={[0, Math.PI, 0]} />
      <Baseboard position={[-width / 2 + 0.02, 0.04, 0]} width={depth} rotation={[0, Math.PI / 2, 0]} />
      <Baseboard position={[width / 2 - 0.02, 0.04, 0]} width={depth} rotation={[0, -Math.PI / 2, 0]} />

      {/* Crown molding - all walls */}
      <CrownMolding position={[0, height - 0.03, -depth / 2 + 0.02]} width={width} />
      <CrownMolding position={[0, height - 0.03, depth / 2 - 0.02]} width={width} rotation={[0, Math.PI, 0]} />
      <CrownMolding position={[-width / 2 + 0.02, height - 0.03, 0]} width={depth} rotation={[0, Math.PI / 2, 0]} />
      <CrownMolding position={[width / 2 - 0.02, height - 0.03, 0]} width={depth} rotation={[0, -Math.PI / 2, 0]} />
    </group>
  );
}

function Baseboard({ position, width, rotation = [0, 0, 0] }: { position: [number, number, number]; width: number; rotation?: [number, number, number] }) {
  return (
    <mesh position={position} rotation={rotation as unknown as THREE.Euler}>
      <boxGeometry args={[width, 0.08, 0.02]} />
      <meshStandardMaterial color={COZY_PALETTE.wood[2]} roughness={0.85} />
    </mesh>
  );
}

function CrownMolding({ position, width, rotation = [0, 0, 0] }: { position: [number, number, number]; width: number; rotation?: [number, number, number] }) {
  return (
    <group position={position} rotation={rotation as unknown as THREE.Euler}>
      {/* Main molding strip */}
      <mesh position={[0, 0, 0.02]}>
        <boxGeometry args={[width, 0.06, 0.04]} />
        <meshStandardMaterial color={COZY_PALETTE.cream} roughness={0.9} />
      </mesh>
      {/* Decorative lip */}
      <mesh position={[0, -0.04, 0.03]}>
        <boxGeometry args={[width, 0.02, 0.02]} />
        <meshStandardMaterial color={COZY_PALETTE.cream} roughness={0.9} />
      </mesh>
    </group>
  );
}

// ============================================================================
// CozyWindow - Rounded frame with curtains
// ============================================================================

interface CozyWindowProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  width?: number;
  height?: number;
  intensity?: number;
  animate?: boolean;
}

function CozyWindow({
  position,
  rotation = [0, 0, 0],
  width = 2.2,
  height = 2.8,
  intensity = 1,
  animate = true,
}: CozyWindowProps) {
  const curtainLeftRef = useRef<THREE.Mesh>(null);
  const curtainRightRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    if (!animate) return;
    const t = state.clock.elapsedTime;
    // Gentle curtain sway
    if (curtainLeftRef.current) {
      curtainLeftRef.current.rotation.y = Math.sin(t * 0.3) * 0.02;
    }
    if (curtainRightRef.current) {
      curtainRightRef.current.rotation.y = -Math.sin(t * 0.3) * 0.02;
    }
  });

  return (
    <group position={position} rotation={rotation as unknown as THREE.Euler}>
      {/* Window frame - rounded wood */}
      <RoundedBox args={[width + 0.15, height + 0.15, 0.08]} radius={0.03} smoothness={4} position={[0, 0, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[0]} roughness={0.8} />
      </RoundedBox>

      {/* Glass pane */}
      <mesh position={[0, 0, 0.02]}>
        <planeGeometry args={[width - 0.1, height - 0.1]} />
        <meshStandardMaterial color={COZY_PALETTE.windowLight} transparent opacity={0.25} />
      </mesh>

      {/* Window sill */}
      <RoundedBox args={[width + 0.3, 0.08, 0.15]} radius={0.02} smoothness={4} position={[0, -height / 2 - 0.04, 0.08]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[0]} roughness={0.8} />
      </RoundedBox>

      {/* Curtain rod */}
      <mesh position={[0, height / 2 + 0.15, 0.1]}>
        <cylinderGeometry args={[0.02, 0.02, width + 0.6, 8]} rotation={[0, 0, Math.PI / 2]} />
        <meshStandardMaterial color={COZY_PALETTE.metal} metalness={0.5} roughness={0.4} />
      </mesh>

      {/* Left curtain */}
      <mesh ref={curtainLeftRef} position={[-width / 2 - 0.1, 0, 0.12]}>
        <planeGeometry args={[0.5, height + 0.3]} />
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Right curtain */}
      <mesh ref={curtainRightRef} position={[width / 2 + 0.1, 0, 0.12]}>
        <planeGeometry args={[0.5, height + 0.3]} />
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Light from window */}
      <pointLight position={[0, 0, 0.5]} color={COZY_PALETTE.windowLight} intensity={0.8 * intensity} distance={8} />
    </group>
  );
}

// ============================================================================
// CozyCouch - Pillowy cushions with throw pillows
// ============================================================================

function CozyCouch({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Base/Frame */}
      <RoundedBox args={[3.2, 0.25, 1.3]} radius={0.06} smoothness={4} position={[0, 0.12, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[1]} roughness={0.85} />
      </RoundedBox>

      {/* Feet - rounded */}
      {[[-1.4, -0.6], [1.4, -0.6], [-1.4, 0.5], [1.4, 0.5]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.04, z]}>
          <sphereGeometry args={[0.06, 8, 6]} />
          <meshStandardMaterial color={COZY_PALETTE.wood[2]} roughness={0.8} />
        </mesh>
      ))}

      {/* Seat cushions - pillowy! */}
      <RoundedBox args={[1.45, 0.35, 1.1]} radius={0.12} smoothness={4} position={[-0.78, 0.42, 0.05]}>
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[1.45, 0.35, 1.1]} radius={0.12} smoothness={4} position={[0.78, 0.42, 0.05]}>
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.92} />
      </RoundedBox>

      {/* Back cushions */}
      <RoundedBox args={[1.4, 0.55, 0.35]} radius={0.1} smoothness={4} position={[-0.78, 0.85, -0.45]}>
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[1.4, 0.55, 0.35]} radius={0.1} smoothness={4} position={[0.78, 0.85, -0.45]}>
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.92} />
      </RoundedBox>

      {/* Armrests */}
      <RoundedBox args={[0.25, 0.45, 1.2]} radius={0.08} smoothness={4} position={[-1.55, 0.55, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.92} />
      </RoundedBox>
      <RoundedBox args={[0.25, 0.45, 1.2]} radius={0.08} smoothness={4} position={[1.55, 0.55, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.fabric[0]} roughness={0.92} />
      </RoundedBox>

      {/* Throw pillows */}
      <ThrowPillow position={[-1.0, 0.75, 0.15]} rotation={[0.1, 0.3, 0.05]} color={COZY_PALETTE.pillow[0]} />
      <ThrowPillow position={[0.9, 0.75, 0.1]} rotation={[0.1, -0.2, -0.05]} color={COZY_PALETTE.pillow[1]} />
      <ThrowPillow position={[0, 0.72, 0.2]} rotation={[0.15, 0, 0]} color={COZY_PALETTE.pillow[2]} scale={0.85} />

      {/* Cozy throw blanket draped over armrest */}
      <ThrowBlanket position={[1.55, 0.7, 0.2]} rotation={[0, 0.2, 0.3]} />
    </group>
  );
}

function ThrowPillow({ position, rotation, color, scale = 1 }: { position: [number, number, number]; rotation: [number, number, number]; color: string; scale?: number }) {
  return (
    <RoundedBox
      args={[0.35 * scale, 0.35 * scale, 0.12 * scale]}
      radius={0.08 * scale}
      smoothness={4}
      position={position}
      rotation={rotation as unknown as THREE.Euler}
    >
      <meshStandardMaterial color={color} roughness={0.9} />
    </RoundedBox>
  );
}

function ThrowBlanket({ position, rotation }: { position: [number, number, number]; rotation: [number, number, number] }) {
  const blanketColor = '#C9B99A'; // Warm cream/tan
  const fringe = COZY_PALETTE.pillow[3] || '#A68A64';

  return (
    <group position={position} rotation={rotation as unknown as THREE.Euler}>
      {/* Main blanket body - soft draping shape */}
      <RoundedBox args={[0.5, 0.8, 0.06]} radius={0.02} smoothness={4} position={[0, 0, 0]}>
        <meshStandardMaterial color={blanketColor} roughness={0.95} />
      </RoundedBox>

      {/* Draped fold over armrest */}
      <RoundedBox args={[0.45, 0.3, 0.04]} radius={0.015} smoothness={4} position={[0.15, -0.5, 0.1]} rotation={[-0.4, 0, 0.1]}>
        <meshStandardMaterial color={blanketColor} roughness={0.95} />
      </RoundedBox>

      {/* Hanging tail */}
      <RoundedBox args={[0.4, 0.35, 0.03]} radius={0.01} smoothness={4} position={[0.2, -0.75, 0.2]} rotation={[-0.6, 0, 0.15]}>
        <meshStandardMaterial color={blanketColor} roughness={0.95} />
      </RoundedBox>

      {/* Fringe detail along bottom edge */}
      {[-0.15, -0.05, 0.05, 0.15].map((x, i) => (
        <mesh key={i} position={[x, -0.9, 0.22]} rotation={[0.2, 0, 0]}>
          <cylinderGeometry args={[0.005, 0.005, 0.08, 4]} />
          <meshStandardMaterial color={fringe} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// ============================================================================
// CoffeeTable - With items on top
// ============================================================================

function CoffeeTable({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Tabletop */}
      <RoundedBox args={[1.4, 0.06, 0.8]} radius={0.02} smoothness={4} position={[0, 0.38, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[0]} roughness={0.75} />
      </RoundedBox>

      {/* Legs - tapered */}
      {[[-0.6, -0.3], [0.6, -0.3], [-0.6, 0.3], [0.6, 0.3]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.18, z]}>
          <cylinderGeometry args={[0.03, 0.04, 0.36, 8]} />
          <meshStandardMaterial color={COZY_PALETTE.wood[1]} roughness={0.8} />
        </mesh>
      ))}

      {/* Items on table */}
      {/* Stack of books */}
      <RoundedBox args={[0.2, 0.04, 0.15]} radius={0.01} smoothness={2} position={[-0.35, 0.43, 0.1]}>
        <meshStandardMaterial color={COZY_PALETTE.books[0]} roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.18, 0.03, 0.14]} radius={0.01} smoothness={2} position={[-0.35, 0.465, 0.1]} rotation={[0, 0.1, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.books[2]} roughness={0.85} />
      </RoundedBox>

      {/* Mug */}
      <mesh position={[0.3, 0.45, -0.15]}>
        <cylinderGeometry args={[0.04, 0.035, 0.09, 12]} />
        <meshStandardMaterial color={COZY_PALETTE.cream} roughness={0.8} />
      </mesh>

      {/* Small plant */}
      <SmallPlant position={[0.45, 0.41, 0.2]} scale={0.5} />
    </group>
  );
}

// ============================================================================
// FloorLamp - Cozy lamp with shade
// ============================================================================

function FloorLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Base */}
      <mesh position={[0, 0.04, 0]}>
        <cylinderGeometry args={[0.2, 0.22, 0.08, 16]} />
        <meshStandardMaterial color={COZY_PALETTE.metal} metalness={0.4} roughness={0.5} />
      </mesh>

      {/* Pole */}
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.02, 0.025, 1.6, 8]} />
        <meshStandardMaterial color={COZY_PALETTE.metal} metalness={0.4} roughness={0.5} />
      </mesh>

      {/* Shade - fabric cone */}
      <mesh position={[0, 1.75, 0]}>
        <cylinderGeometry args={[0.12, 0.22, 0.35, 16, 1, true]} />
        <meshStandardMaterial
          color={COZY_PALETTE.fabric[1]}
          emissive={COZY_PALETTE.windowLight}
          emissiveIntensity={0.35}
          roughness={0.9}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Light bulb glow */}
      <pointLight position={[0, 1.7, 0]} color={COZY_PALETTE.windowLight} intensity={0.6} distance={4} />
    </group>
  );
}

// ============================================================================
// Bookshelf - With books and decor
// ============================================================================

function Bookshelf({ position }: { position: [number, number, number] }) {
  const books = useMemo(() => {
    const items: Array<{ x: number; height: number; color: string; tilt: number }> = [];
    let x = -0.9;
    while (x < 0.9) {
      const width = 0.04 + Math.random() * 0.03;
      const height = 0.2 + Math.random() * 0.1;
      items.push({
        x,
        height,
        color: COZY_PALETTE.books[Math.floor(Math.random() * COZY_PALETTE.books.length)],
        tilt: (Math.random() - 0.5) * 0.1,
      });
      x += width + 0.01;
    }
    return items;
  }, []);

  return (
    <group position={position}>
      {/* Back panel */}
      <RoundedBox args={[2.2, 2.8, 0.08]} radius={0.02} smoothness={4} position={[0, 1.4, -0.18]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[1]} roughness={0.85} />
      </RoundedBox>

      {/* Side panels */}
      <RoundedBox args={[0.08, 2.8, 0.4]} radius={0.02} smoothness={4} position={[-1.06, 1.4, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[0]} roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.08, 2.8, 0.4]} radius={0.02} smoothness={4} position={[1.06, 1.4, 0]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[0]} roughness={0.85} />
      </RoundedBox>

      {/* Shelves */}
      {[0.02, 0.72, 1.42, 2.12, 2.78].map((y, i) => (
        <RoundedBox key={i} args={[2.0, 0.04, 0.38]} radius={0.01} smoothness={2} position={[0, y, 0]}>
          <meshStandardMaterial color={COZY_PALETTE.wood[0]} roughness={0.8} />
        </RoundedBox>
      ))}

      {/* Books on middle shelves */}
      <group position={[0, 0.8, 0]}>
        {books.slice(0, 15).map((book, i) => (
          <RoundedBox
            key={i}
            args={[0.035, book.height, 0.18]}
            radius={0.005}
            smoothness={2}
            position={[book.x, book.height / 2 + 0.02, 0.05]}
            rotation={[0, 0, book.tilt]}
          >
            <meshStandardMaterial color={book.color} roughness={0.85} />
          </RoundedBox>
        ))}
      </group>

      {/* Books on another shelf */}
      <group position={[0, 1.5, 0]}>
        {books.slice(5, 18).map((book, i) => (
          <RoundedBox
            key={i}
            args={[0.035, book.height * 0.9, 0.18]}
            radius={0.005}
            smoothness={2}
            position={[book.x, book.height / 2, 0.05]}
            rotation={[0, 0, book.tilt * 0.5]}
          >
            <meshStandardMaterial color={book.color} roughness={0.85} />
          </RoundedBox>
        ))}
      </group>

      {/* Decor items */}
      {/* Small plant on top shelf */}
      <SmallPlant position={[0.6, 2.22, 0.05]} scale={0.7} />

      {/* Photo frame */}
      <RoundedBox args={[0.15, 0.18, 0.02]} radius={0.01} smoothness={2} position={[-0.5, 2.22, 0.08]}>
        <meshStandardMaterial color={COZY_PALETTE.wood[2]} roughness={0.8} />
      </RoundedBox>
      <mesh position={[-0.5, 2.22, 0.095]}>
        <planeGeometry args={[0.11, 0.14]} />
        <meshStandardMaterial color="#E8DDD0" roughness={0.9} />
      </mesh>

      {/* Decorative sphere */}
      <mesh position={[0.1, 2.2, 0.08]}>
        <sphereGeometry args={[0.06, 12, 10]} />
        <meshStandardMaterial color={COZY_PALETTE.terracotta} roughness={0.75} />
      </mesh>
    </group>
  );
}

// ============================================================================
// PottedPlant - Multiple variants
// ============================================================================

function PottedPlant({ position, variant = 'leafy' }: { position: [number, number, number]; variant?: 'leafy' | 'succulent' | 'trailing' }) {
  return (
    <group position={position}>
      {/* Terracotta pot */}
      <mesh position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.15, 0.12, 0.3, 12]} />
        <meshStandardMaterial color={COZY_PALETTE.terracotta} roughness={0.9} />
      </mesh>
      {/* Pot rim */}
      <mesh position={[0, 0.31, 0]}>
        <torusGeometry args={[0.15, 0.02, 8, 16]} rotation={[Math.PI / 2, 0, 0]} />
        <meshStandardMaterial color={COZY_PALETTE.terracotta} roughness={0.9} />
      </mesh>
      {/* Soil */}
      <mesh position={[0, 0.28, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.13, 12]} />
        <meshStandardMaterial color="#3D3028" roughness={0.95} />
      </mesh>

      {/* Plant based on variant */}
      {variant === 'leafy' && <LeafyPlant />}
      {variant === 'succulent' && <SucculentPlant />}
      {variant === 'trailing' && <TrailingPlant />}
    </group>
  );
}

function LeafyPlant() {
  const leaves = useMemo(() =>
    Array.from({ length: 7 }).map((_, i) => ({
      angle: (i / 7) * Math.PI * 2 + Math.random() * 0.3,
      height: 0.35 + Math.random() * 0.15,
      tilt: 0.3 + Math.random() * 0.2,
      color: COZY_PALETTE.plants[i % COZY_PALETTE.plants.length],
    })), []);

  return (
    <group position={[0, 0.3, 0]}>
      {leaves.map((leaf, i) => (
        <mesh
          key={i}
          position={[
            Math.cos(leaf.angle) * 0.05,
            leaf.height / 2,
            Math.sin(leaf.angle) * 0.05,
          ]}
          rotation={[leaf.tilt, leaf.angle, 0]}
          scale={[0.08, leaf.height, 0.01]}
        >
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color={leaf.color} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

function SucculentPlant() {
  return (
    <group position={[0, 0.32, 0]}>
      {/* Rosette of small spheres */}
      {Array.from({ length: 12 }).map((_, i) => {
        const ring = i < 5 ? 0 : 1;
        const angle = (i / (ring === 0 ? 5 : 7)) * Math.PI * 2;
        const dist = ring === 0 ? 0.06 : 0.03;
        return (
          <mesh
            key={i}
            position={[
              Math.cos(angle) * dist,
              ring * 0.03,
              Math.sin(angle) * dist,
            ]}
            scale={[1, 0.5, 1]}
          >
            <sphereGeometry args={[0.035 - ring * 0.01, 8, 6]} />
            <meshStandardMaterial color="#8FBC8F" roughness={0.8} />
          </mesh>
        );
      })}
      {/* Center bud */}
      <mesh position={[0, 0.05, 0]}>
        <sphereGeometry args={[0.02, 8, 6]} />
        <meshStandardMaterial color="#7FB069" roughness={0.8} />
      </mesh>
    </group>
  );
}

function TrailingPlant() {
  return (
    <group position={[0, 0.3, 0]}>
      {/* Center leaves */}
      {Array.from({ length: 5 }).map((_, i) => {
        const angle = (i / 5) * Math.PI * 2;
        return (
          <mesh
            key={`up-${i}`}
            position={[Math.cos(angle) * 0.04, 0.1, Math.sin(angle) * 0.04]}
            rotation={[0.4, angle, 0]}
            scale={[0.06, 0.15, 0.01]}
          >
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color={COZY_PALETTE.plants[0]} roughness={0.85} />
          </mesh>
        );
      })}
      {/* Trailing stems */}
      {[0, 2, 4].map((i) => {
        const angle = (i / 6) * Math.PI * 2;
        return (
          <group key={`trail-${i}`} position={[Math.cos(angle) * 0.14, -0.1, Math.sin(angle) * 0.14]}>
            {[0, 1, 2].map((j) => (
              <mesh
                key={j}
                position={[0, -j * 0.08, 0]}
                rotation={[0, angle, 0]}
                scale={[0.04, 0.06, 0.01]}
              >
                <sphereGeometry args={[1, 6, 4]} />
                <meshStandardMaterial color={COZY_PALETTE.plants[1]} roughness={0.85} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function SmallPlant({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      {/* Small pot */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.06, 0.05, 0.1, 10]} />
        <meshStandardMaterial color={COZY_PALETTE.terracotta} roughness={0.9} />
      </mesh>
      {/* Tiny leaves */}
      {[0, 1, 2].map((i) => {
        const angle = (i / 3) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * 0.02, 0.12, Math.sin(angle) * 0.02]}
            rotation={[0.5, angle, 0]}
            scale={[0.03, 0.08, 0.01]}
          >
            <sphereGeometry args={[1, 6, 4]} />
            <meshStandardMaterial color={COZY_PALETTE.plants[0]} roughness={0.85} />
          </mesh>
        );
      })}
    </group>
  );
}

// ============================================================================
// AreaRug - Cozy rug under furniture
// ============================================================================

function AreaRug({ position }: { position: [number, number, number] }) {
  const rugMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor1: { value: new THREE.Color(COZY_PALETTE.rug[0]) },
        uColor2: { value: new THREE.Color(COZY_PALETTE.rug[1]) },
        uColor3: { value: new THREE.Color(COZY_PALETTE.rug[2]) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform vec3 uColor3;
        varying vec2 vUv;

        void main() {
          vec3 color = uColor2;

          // Border pattern
          float border = step(0.08, vUv.x) * step(vUv.x, 0.92) * step(0.08, vUv.y) * step(vUv.y, 0.92);
          float innerBorder = step(0.14, vUv.x) * step(vUv.x, 0.86) * step(0.14, vUv.y) * step(vUv.y, 0.86);

          color = mix(uColor1, color, border);
          color = mix(color, uColor3, innerBorder);

          // Subtle texture
          float noise = fract(sin(dot(vUv * 100.0, vec2(12.9898, 78.233))) * 43758.5453);
          color += (noise - 0.5) * 0.03;

          gl_FragColor = vec4(color, 1.0);
        }
      `,
    });
  }, []);

  return (
    <group position={position}>
      {/* Main rug surface with slight thickness */}
      <RoundedBox args={[4.5, 0.02, 3]} radius={0.008} smoothness={2} rotation={[0, 0, 0]} position={[0, 0.01, 0]}>
        <primitive object={rugMaterial} attach="material" />
      </RoundedBox>
    </group>
  );
}

// ============================================================================
// DustMotes - Gentle floating particles
// ============================================================================

interface DustMotesProps {
  count?: number;
  area?: [number, number, number];
  position?: [number, number, number];
  intensity?: number;
  animate?: boolean;
}

function DustMotes({
  count = 60,
  area = [3, 3, 3],
  position = [3, 2, 0],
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

      velocities[i * 3] = (Math.random() - 0.5) * 0.008;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.004 + 0.002;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.008;
    }

    return { positions, velocities };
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
    gradient.addColorStop(0, 'rgba(255, 248, 230, 1)');
    gradient.addColorStop(0.5, 'rgba(255, 245, 220, 0.5)');
    gradient.addColorStop(1, 'rgba(255, 240, 200, 0)');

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
        size={0.025}
        color="#FFF8E7"
        transparent
        opacity={0.5 * intensity}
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
  roomStyle?: 'modern' | 'cozy' | 'minimal'; // Kept for API compatibility, but only cozy is used
  showWindowLight?: boolean;
  showDustMotes?: boolean;
}

export function InteriorEnvironment({
  intensity = 1,
  animate = true,
  showWindowLight = true,
  showDustMotes = true,
}: InteriorEnvironmentProps) {
  return (
    <group name="interior-environment">
      {/* Room structure */}
      <RoomStructure width={14} depth={14} height={5} intensity={intensity} />

      {/* Window with light */}
      {showWindowLight && (
        <CozyWindow
          position={[6.9, 2.8, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          width={2.2}
          height={2.8}
          intensity={intensity}
          animate={animate}
        />
      )}

      {/* Area rug */}
      <AreaRug position={[-2, 0.01, 1]} />

      {/* Cozy couch */}
      <CozyCouch position={[-3, 0, -1]} />

      {/* Coffee table */}
      <CoffeeTable position={[-3, 0, 1.5]} />

      {/* Floor lamp */}
      <FloorLamp position={[3.5, 0, -2.5]} />

      {/* Bookshelf */}
      <Bookshelf position={[0, 0, -6.5]} />

      {/* Potted plants */}
      <PottedPlant position={[5, 0, 2]} variant="leafy" />
      <PottedPlant position={[-5.5, 0, -3]} variant="trailing" />
      <PottedPlant position={[4, 0, -5]} variant="succulent" />

      {/* Dust motes in light */}
      {showDustMotes && (
        <DustMotes
          count={50}
          area={[4, 3, 3]}
          position={[4, 2.5, 0]}
          intensity={intensity}
          animate={animate}
        />
      )}

      {/* Ambient lighting */}
      <ambientLight intensity={0.4 * intensity} color={COZY_PALETTE.windowLight} />
    </group>
  );
}

export default InteriorEnvironment;

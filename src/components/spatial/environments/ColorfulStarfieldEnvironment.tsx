/**
 * ColorfulStarfieldEnvironment - Pitch black background with vibrant, colorful bokeh stars/dots
 * Matches the visual style of scattered colored lights in a dark void.
 */

import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSpatialEnvironmentStore } from '../../../state/useSpatialEnvironmentStore';

// ============================================================================
// Particle Shader Materials
// ============================================================================

const particleVertexShader = `
  uniform float uTime;
  uniform float uPixelRatio;
  
  attribute float size;
  attribute vec3 color;
  attribute float twinkleSpeed;
  attribute float twinklePhase;
  
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    
    // Animate position slightly for "floating" effect
    vec3 animatedPos = position;
    animatedPos.y += sin(uTime * 0.5 + twinklePhase) * 0.5;
    
    vec4 mvPosition = modelViewMatrix * vec4(animatedPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    
    // Use sin wave for twinkling size/brightness
    float twinkle = 0.6 + 0.4 * sin(uTime * twinkleSpeed + twinklePhase);
    
    // Size attenuation (larger when closer)
    gl_PointSize = size * uPixelRatio * twinkle * (300.0 / -mvPosition.z);
    
    // Pass twinkle value to opacity
    vAlpha = twinkle;
  }
`;

const particleFragmentShader = `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Calculate distance from center of point (0.0 to 0.5)
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord);
    
    // Soft circular glow (bokeh style)
    // Sharp in middle, fades out quickly
    float strength = 1.0 - smoothstep(0.3, 0.5, dist);
    
    // Discard completely transparent pixels
    if (strength < 0.01) discard;
    
    // Boost color saturation and brightness
    vec3 finalColor = vColor * 2.0; 
    
    gl_FragColor = vec4(finalColor, strength * vAlpha);
  }
`;

// ============================================================================
// Main Particles Component
// ============================================================================

interface StarParticlesProps {
  count: number;
  intensity: number;
}

function StarParticles({ count, intensity }: StarParticlesProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const shaderMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uIntensity: { value: intensity },
    },
    vertexShader: particleVertexShader,
    fragmentShader: particleFragmentShader,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }), [intensity]);

  const { positions, colors, sizes, speeds, phases } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);

    // Precise colors from reference (Vibrant RGB + Yellow/Purple)
    const colorPalette = [
      new THREE.Color('#ff0000'), // Bright Red
      new THREE.Color('#00ff44'), // Bright Green
      new THREE.Color('#0066ff'), // Bright Blue
      new THREE.Color('#ffcc00'), // Gold/Yellow
      new THREE.Color('#cc00ff'), // Purple
      new THREE.Color('#ffffff'), // White
    ];

    for (let i = 0; i < count; i++) {
      // Random position distributed in a sphere
      // Use cubic distribution to concentrate more stars near center but still fill space
      // Range: ~10 to 90 units
      const r = 20 + 70 * Math.cbrt(Math.random());
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      // Color
      const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;

      // Size variation (mixed small and large for depth)
      sizes[i] = Math.random() < 0.1
        ? 3.0 + Math.random() * 4.0  // Occasional large "hero" bokeh
        : 1.0 + Math.random() * 2.0; // Standard star size

      // Animation props
      speeds[i] = 1.0 + Math.random() * 3.0;
      phases[i] = Math.random() * Math.PI * 2;
    }

    return { positions, colors, sizes, speeds, phases };
  }, [count]);

  useFrame((state) => {
    if (pointsRef.current) {
      // Rotate the entire starfield slowly
      pointsRef.current.rotation.y = state.clock.elapsedTime * 0.05;
      pointsRef.current.rotation.x = Math.cos(state.clock.elapsedTime * 0.1) * 0.05;

      // Update shader time
      shaderMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={count} array={colors} itemSize={3} />
        <bufferAttribute attach="attributes-size" count={count} array={sizes} itemSize={1} />
        <bufferAttribute attach="attributes-twinkleSpeed" count={count} array={speeds} itemSize={1} />
        <bufferAttribute attach="attributes-twinklePhase" count={count} array={phases} itemSize={1} />
      </bufferGeometry>
      <primitive object={shaderMaterial} attach="material" />
    </points>
  );
}

// ============================================================================
// Background - Pitch Black Void
// ============================================================================

function BlackVoidBackground() {
  return (
    <mesh>
      <sphereGeometry args={[100, 32, 32]} />
      <meshBasicMaterial color="#000000" side={THREE.BackSide} />
    </mesh>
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
  particleCount = 2000,
}: ColorfulStarfieldEnvironmentProps) {
  const setFog = useSpatialEnvironmentStore(s => s.setFog);
  const setBackground = useSpatialEnvironmentStore(s => s.setBackground);

  // Force environment settings on mount to ensure visibility
  useEffect(() => {
    // Disable fog so stars are visible and not washed out
    setFog({ enabled: false });
    // Ensure background is pitch black
    setBackground({ type: 'solid', color: '#000000' });
  }, [setFog, setBackground]);

  return (
    <group name="colorful-starfield-environment">
      <BlackVoidBackground />
      {showParticles && (
        <StarParticles count={particleCount} intensity={intensity} />
      )}
    </group>
  );
}

export default ColorfulStarfieldEnvironment;

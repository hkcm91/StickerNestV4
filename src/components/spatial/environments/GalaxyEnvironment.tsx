/**
 * GalaxyEnvironment - Deep space with milky way
 *
 * Features:
 * - Milky way band across the sky (shader)
 * - Dense star clusters with color variation
 * - Colorful cosmic nebulae
 * - Distant spiral galaxies
 * - Occasional shooting stars
 *
 * Designed to feel vast and awe-inspiring.
 */

import React, { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ============================================================================
// Galaxy Sky Dome - Milky Way shader
// ============================================================================

interface GalaxySkyProps {
  intensity?: number;
}

function GalaxySky({ intensity = 1 }: GalaxySkyProps) {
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

        // Hash functions
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float hash3(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }

        // Smooth noise
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);

          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));

          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        // FBM for smooth patterns
        float fbm(vec2 p) {
          float value = 0.0;
          float amplitude = 0.5;
          for (int i = 0; i < 5; i++) {
            value += amplitude * noise(p);
            p *= 2.0;
            amplitude *= 0.5;
          }
          return value;
        }

        // Star field
        float stars(vec2 uv, float density, float threshold, float size) {
          vec2 cell = floor(uv * density);
          vec2 offset = fract(uv * density) - 0.5;
          float starVal = hash(cell);
          float brightness = step(threshold, starVal);
          float dist = length(offset);
          return brightness * smoothstep(size, 0.0, dist) * (0.5 + 0.5 * starVal);
        }

        void main() {
          vec3 pos = normalize(vPosition);
          float theta = atan(pos.z, pos.x);
          float phi = acos(pos.y);

          // Deep space background
          vec3 bgColor = vec3(0.0, 0.0, 0.02);

          // Milky way band
          float milkyWayStrength = 0.0;
          float galacticPlane = abs(pos.y - 0.1); // Offset slightly
          float galacticAngle = theta;

          // Main band with varying density
          float bandWidth = 0.25 + fbm(vec2(theta * 3.0, 0.0)) * 0.1;
          milkyWayStrength = smoothstep(bandWidth, 0.0, galacticPlane);

          // Add texture to milky way
          vec2 milkyUV = vec2(theta * 2.0, phi * 2.0);
          float milkyNoise = fbm(milkyUV * 4.0);
          float milkyDetail = fbm(milkyUV * 12.0);

          // Core brightness (galactic center)
          float coreBrightness = smoothstep(0.5, -0.5, theta);
          coreBrightness = coreBrightness * coreBrightness * 0.5;

          // Combine milky way elements
          float milkyFinal = milkyWayStrength * (0.3 + milkyNoise * 0.5 + milkyDetail * 0.2);
          milkyFinal += coreBrightness * milkyWayStrength * 0.3;

          // Milky way colors
          vec3 milkyColor1 = vec3(0.6, 0.5, 0.9); // Purple tint
          vec3 milkyColor2 = vec3(0.9, 0.8, 1.0); // Bright white
          vec3 milkyColor3 = vec3(0.3, 0.4, 0.8); // Blue tint
          vec3 milkyColor = mix(milkyColor1, milkyColor2, milkyNoise);
          milkyColor = mix(milkyColor, milkyColor3, milkyDetail * 0.5);

          // Add milky way to background
          bgColor += milkyColor * milkyFinal * 0.3 * uIntensity;

          // Multiple star layers
          vec2 starUV = vec2(theta, phi);

          // Bright stars - sparse
          float brightStars = stars(starUV, 8.0, 0.985, 0.15);
          vec3 brightStarColor = mix(vec3(1.0), vec3(0.8, 0.9, 1.0), hash(floor(starUV * 8.0)));

          // Medium stars
          float mediumStars = stars(starUV * 1.5, 15.0, 0.975, 0.12);

          // Dense background stars
          float faintStars = stars(starUV * 2.0, 40.0, 0.96, 0.08);

          // Very faint star dust
          float starDust = stars(starUV * 3.0, 80.0, 0.94, 0.05);

          // Colored stars
          float coloredStarChance = hash(floor(starUV * 8.0) + vec2(100.0, 200.0));
          vec3 starColor = vec3(1.0);
          if (coloredStarChance > 0.85) {
            starColor = vec3(1.0, 0.7, 0.5); // Orange/red
          } else if (coloredStarChance > 0.75) {
            starColor = vec3(0.7, 0.8, 1.0); // Blue
          }

          // Combine stars
          vec3 starsTotal = brightStarColor * brightStars * 1.2 +
                           vec3(0.9, 0.95, 1.0) * mediumStars * 0.6 +
                           vec3(0.8, 0.85, 0.95) * faintStars * 0.3 +
                           vec3(0.7, 0.75, 0.85) * starDust * 0.15;

          // More stars in milky way band
          starsTotal *= (1.0 + milkyWayStrength * 1.5);

          bgColor += starsTotal * uIntensity;

          // Distant nebulae
          vec2 nebulaUV = vec2(theta * 0.5, phi * 0.5);
          float nebula1 = fbm(nebulaUV * 2.0 + vec2(0.0, 0.0));
          float nebula2 = fbm(nebulaUV * 2.0 + vec2(5.0, 3.0));

          nebula1 = smoothstep(0.55, 0.8, nebula1);
          nebula2 = smoothstep(0.55, 0.8, nebula2);

          vec3 nebulaColor1 = vec3(0.5, 0.2, 0.8); // Purple
          vec3 nebulaColor2 = vec3(0.2, 0.5, 0.8); // Cyan

          bgColor += nebulaColor1 * nebula1 * 0.1 * uIntensity;
          bgColor += nebulaColor2 * nebula2 * 0.08 * uIntensity;

          gl_FragColor = vec4(bgColor, 1.0);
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
// Cosmic Nebulae - Volumetric clouds in specific locations
// ============================================================================

interface CosmicNebulaProps {
  position: [number, number, number];
  scale?: number;
  color1?: string;
  color2?: string;
  intensity?: number;
  animate?: boolean;
}

function CosmicNebula({
  position,
  scale = 1,
  color1 = '#8b5cf6',
  color2 = '#06b6d4',
  intensity = 1,
  animate = true,
}: CosmicNebulaProps) {
  const meshRef = useRef<THREE.Mesh>(null);

  const nebulaMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor1: { value: new THREE.Color(color1) },
        uColor2: { value: new THREE.Color(color2) },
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
        uniform vec3 uColor1;
        uniform vec3 uColor2;
        uniform float uIntensity;

        varying vec3 vPosition;
        varying vec2 vUv;

        float noise(vec3 p) {
          return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
        }

        float fbm(vec3 p) {
          float value = 0.0;
          float amplitude = 0.5;
          for (int i = 0; i < 4; i++) {
            value += amplitude * noise(p);
            p *= 2.0;
            amplitude *= 0.5;
          }
          return value;
        }

        void main() {
          vec3 pos = vPosition * 0.3;

          float n = fbm(pos + uTime * 0.02);
          float n2 = fbm(pos * 2.0 - uTime * 0.015);

          float pattern = n * n2;
          pattern = smoothstep(0.2, 0.6, pattern);

          // Sphere falloff
          float dist = length(vPosition);
          float falloff = 1.0 - smoothstep(0.0, 1.0, dist);

          vec3 color = mix(uColor1, uColor2, n);
          float alpha = pattern * falloff * 0.15 * uIntensity;

          gl_FragColor = vec4(color, alpha);
        }
      `,
    });
  }, [color1, color2, intensity]);

  useFrame((state) => {
    if (animate) {
      nebulaMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    }
    if (meshRef.current) {
      meshRef.current.rotation.y += 0.0003;
    }
  });

  return (
    <mesh ref={meshRef} position={position} scale={scale}>
      <sphereGeometry args={[1, 32, 32]} />
      <primitive object={nebulaMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Distant Galaxies - Small spiral shapes
// ============================================================================

interface DistantGalaxyProps {
  position: [number, number, number];
  scale?: number;
  rotation?: [number, number, number];
  intensity?: number;
}

function DistantGalaxy({
  position,
  scale = 1,
  rotation = [0, 0, 0],
  intensity = 1,
}: DistantGalaxyProps) {
  const galaxyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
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

        void main() {
          vec2 center = vUv - 0.5;
          float dist = length(center);
          float angle = atan(center.y, center.x);

          // Spiral arms
          float spiral = sin(angle * 2.0 + dist * 15.0) * 0.5 + 0.5;
          spiral *= smoothstep(0.5, 0.1, dist);

          // Core glow
          float core = smoothstep(0.2, 0.0, dist);

          float brightness = (spiral * 0.5 + core) * uIntensity;

          // Galaxy colors
          vec3 color = mix(vec3(0.6, 0.5, 0.9), vec3(1.0, 0.95, 0.8), core);

          gl_FragColor = vec4(color, brightness * 0.3);
        }
      `,
    });
  }, [intensity]);

  return (
    <mesh position={position} rotation={rotation as unknown as THREE.Euler} scale={scale}>
      <planeGeometry args={[2, 2]} />
      <primitive object={galaxyMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Shooting Stars
// ============================================================================

interface ShootingStarsProps {
  active?: boolean;
  intensity?: number;
}

function ShootingStars({ active = true, intensity = 1 }: ShootingStarsProps) {
  const [stars, setStars] = useState<Array<{
    id: number;
    start: [number, number, number];
    end: [number, number, number];
    progress: number;
    speed: number;
  }>>([]);

  const idRef = useRef(0);

  // Spawn new shooting stars periodically
  useEffect(() => {
    if (!active) return;

    const interval = setInterval(() => {
      if (Math.random() > 0.7 * intensity) return; // Random chance based on intensity

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.5 + 0.2;
      const radius = 50;

      const start: [number, number, number] = [
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta),
      ];

      // Trail direction
      const trailAngle = theta + (Math.random() - 0.5) * 0.5;
      const trailLength = 10 + Math.random() * 10;
      const end: [number, number, number] = [
        start[0] + Math.cos(trailAngle) * trailLength,
        start[1] - trailLength * 0.5,
        start[2] + Math.sin(trailAngle) * trailLength,
      ];

      setStars((prev) => [
        ...prev.slice(-5), // Keep max 5 stars
        {
          id: idRef.current++,
          start,
          end,
          progress: 0,
          speed: 0.5 + Math.random() * 0.5,
        },
      ]);
    }, 2000);

    return () => clearInterval(interval);
  }, [active, intensity]);

  useFrame((_, delta) => {
    setStars((prev) =>
      prev
        .map((star) => ({
          ...star,
          progress: star.progress + delta * star.speed,
        }))
        .filter((star) => star.progress < 1)
    );
  });

  return (
    <group name="shooting-stars">
      {stars.map((star) => {
        const current: [number, number, number] = [
          star.start[0] + (star.end[0] - star.start[0]) * star.progress,
          star.start[1] + (star.end[1] - star.start[1]) * star.progress,
          star.start[2] + (star.end[2] - star.start[2]) * star.progress,
        ];

        const tailLength = 3;
        const tail: [number, number, number] = [
          current[0] - (star.end[0] - star.start[0]) * 0.1 * tailLength,
          current[1] - (star.end[1] - star.start[1]) * 0.1 * tailLength,
          current[2] - (star.end[2] - star.start[2]) * 0.1 * tailLength,
        ];

        const opacity = 1 - star.progress;

        return (
          <group key={star.id}>
            {/* Head */}
            <mesh position={current}>
              <sphereGeometry args={[0.1, 8, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={opacity} />
            </mesh>
            {/* Trail line */}
            <line>
              <bufferGeometry>
                <bufferAttribute
                  attach="attributes-position"
                  array={new Float32Array([...current, ...tail])}
                  count={2}
                  itemSize={3}
                />
              </bufferGeometry>
              <lineBasicMaterial color="#88ccff" transparent opacity={opacity * 0.5} linewidth={2} />
            </line>
          </group>
        );
      })}
    </group>
  );
}

// ============================================================================
// Floating Platform (optional visible floor for galaxy)
// ============================================================================

interface FloatingPlatformProps {
  intensity?: number;
}

function FloatingPlatform({ intensity = 1 }: FloatingPlatformProps) {
  const platformMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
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
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vUv;

        void main() {
          vec2 center = vUv - 0.5;
          float dist = length(center);

          // Radial fade
          float alpha = smoothstep(0.5, 0.2, dist) * 0.15 * uIntensity;

          // Subtle grid
          float gridX = step(0.98, fract(vUv.x * 20.0));
          float gridY = step(0.98, fract(vUv.y * 20.0));
          float grid = max(gridX, gridY) * 0.1;

          vec3 color = vec3(0.2, 0.3, 0.5) + vec3(grid);

          gl_FragColor = vec4(color, alpha);
        }
      `,
    });
  }, [intensity]);

  useFrame((state) => {
    platformMaterial.uniforms.uTime.value = state.clock.elapsedTime;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1, 0]}>
      <circleGeometry args={[15, 64]} />
      <primitive object={platformMaterial} attach="material" />
    </mesh>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export interface GalaxyEnvironmentProps {
  intensity?: number;
  animate?: boolean;
  showMilkyWay?: boolean;
  showShootingStars?: boolean;
  nebulaIntensity?: number;
}

export function GalaxyEnvironment({
  intensity = 1,
  animate = true,
  showMilkyWay = true,
  showShootingStars = true,
  nebulaIntensity = 0.8,
}: GalaxyEnvironmentProps) {
  return (
    <group name="galaxy-environment">
      {/* Galaxy sky dome */}
      {showMilkyWay && <GalaxySky intensity={intensity} />}

      {/* Large cosmic nebulae */}
      <CosmicNebula
        position={[-30, 20, -40]}
        scale={15}
        color1="#8b5cf6"
        color2="#06b6d4"
        intensity={nebulaIntensity * intensity}
        animate={animate}
      />
      <CosmicNebula
        position={[35, 15, -35]}
        scale={12}
        color1="#ec4899"
        color2="#8b5cf6"
        intensity={nebulaIntensity * intensity * 0.8}
        animate={animate}
      />
      <CosmicNebula
        position={[0, 30, -50]}
        scale={18}
        color1="#3b82f6"
        color2="#10b981"
        intensity={nebulaIntensity * intensity * 0.6}
        animate={animate}
      />

      {/* Distant galaxies */}
      <DistantGalaxy
        position={[40, 25, -55]}
        scale={3}
        rotation={[0.3, 0, 0.5]}
        intensity={intensity}
      />
      <DistantGalaxy
        position={[-45, 30, -50]}
        scale={2}
        rotation={[0.5, 0.3, 0.2]}
        intensity={intensity * 0.7}
      />
      <DistantGalaxy
        position={[20, 40, -60]}
        scale={1.5}
        rotation={[0.2, 0.5, 0.3]}
        intensity={intensity * 0.5}
      />

      {/* Shooting stars */}
      {showShootingStars && (
        <ShootingStars active={animate} intensity={intensity} />
      )}

      {/* Subtle floating platform */}
      <FloatingPlatform intensity={intensity * 0.5} />
    </group>
  );
}

export default GalaxyEnvironment;

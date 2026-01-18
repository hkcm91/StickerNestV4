/**
 * XREnvironment - Immersive VR/AR environment components
 *
 * Provides starfield skybox and ambient environment effects.
 * Grid-free for a cleaner, more immersive experience.
 *
 * Key features:
 * - Seamless floor-to-sky transition with gradient fade
 * - Sparse, elegant starfield (not overwhelming)
 * - Designed to complement geometric structures
 */

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useSpatialModeStore, useActiveSpatialMode } from '../../../state/useSpatialModeStore';
import { useAmbientScene } from '../../../state/useSpatialEnvironmentStore';

// ============================================================================
// Color Palette - Unified across all environment elements
// ============================================================================

const VR_PALETTE = {
  space: {
    zenith: '#02010a',
    deep: '#050510',
    mid: '#0a0a1a',
    horizon: '#12101f',
  },
  floor: {
    center: '#0a0a14',
    edge: '#08061a',
  },
  glow: {
    horizon: '#2a1848',
  },
};

// ============================================================================
// Space Environment - Stars and Nebulae (No Grid)
// ============================================================================

export interface SpaceEnvironmentProps {
  radius?: number;
}

/**
 * Creates a shader material for the space environment.
 * Renders stars, nebulae, and atmospheric effects without grid lines.
 */
function useSpaceSphereMaterial() {
  return useMemo(() => {
    const material = new THREE.ShaderMaterial({
      uniforms: {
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
        uniform float uTime;

        varying vec3 vPosition;
        varying vec2 vUv;

        // Hash function for procedural generation
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        // Smooth value noise - no visible cells/rectangles
        float smoothNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          // Smooth interpolation curve
          vec2 u = f * f * (3.0 - 2.0 * f);
          // Four corners
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          // Bilinear interpolation
          return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
        }

        // Fractal Brownian Motion for smooth, natural-looking patterns
        float fbm(vec2 p) {
          float value = 0.0;
          float amplitude = 0.5;
          for (int i = 0; i < 4; i++) {
            value += amplitude * smoothNoise(p);
            p *= 2.0;
            amplitude *= 0.5;
          }
          return value;
        }

        // Star field function (keeps cell-based for discrete stars)
        float stars(vec2 uv, float density, float threshold) {
          vec2 cell = floor(uv * density);
          vec2 offset = fract(uv * density) - 0.5;
          float starVal = hash(cell);
          float brightness = step(threshold, starVal);
          float dist = length(offset);
          return brightness * smoothstep(0.25, 0.0, dist) * (0.6 + 0.4 * starVal);
        }

        void main() {
          vec3 pos = normalize(vPosition);
          float theta = atan(pos.z, pos.x);
          float phi = acos(pos.y);
          float heightFactor = pos.y;

          // Sky gradient colors
          vec3 zenithColor = vec3(0.02, 0.01, 0.08);
          vec3 midSkyColor = vec3(0.04, 0.02, 0.12);
          vec3 horizonColor = vec3(0.08, 0.04, 0.16);
          vec3 nadirColor = vec3(0.01, 0.01, 0.03);

          // Smooth nebula variations using FBM (no rectangles!)
          vec2 nebulaUV = vec2(theta * 1.5, phi * 1.5);
          float nebulaPattern = fbm(nebulaUV * 2.0);
          vec3 nebulaColor1 = vec3(0.12, 0.04, 0.20);
          vec3 nebulaColor2 = vec3(0.04, 0.06, 0.16);
          vec3 nebulaBlend = mix(nebulaColor1, nebulaColor2, nebulaPattern);

          // Build sky gradient
          vec3 skyColor;
          if (heightFactor > 0.0) {
            float t1 = smoothstep(0.0, 0.4, heightFactor);
            float t2 = smoothstep(0.4, 0.9, heightFactor);
            skyColor = mix(horizonColor, midSkyColor, t1);
            skyColor = mix(skyColor, zenithColor, t2);
            float nebulaStrength = smoothstep(0.2, 0.7, heightFactor) * 0.2 * nebulaPattern;
            skyColor = mix(skyColor, nebulaBlend, nebulaStrength);
          } else {
            float t = smoothstep(0.0, -0.3, heightFactor);
            skyColor = mix(horizonColor, nadirColor, t);
          }

          // Stars - sparse and elegant, not overwhelming
          float starIntensity = 0.0;
          if (heightFactor > -0.2) {
            vec2 starUV = vec2(theta, phi);
            // Bright focal stars - very sparse
            starIntensity = stars(starUV * 2.0, 12.0, 0.97) * 1.1;
            // Medium accent stars
            starIntensity += stars(starUV * 4.0, 20.0, 0.975) * 0.5;
            // Faint background stars - minimal
            starIntensity += stars(starUV * 6.0, 30.0, 0.985) * 0.25;
            starIntensity *= smoothstep(-0.2, 0.15, heightFactor);
          }

          // Star color variation using smooth noise
          float starHue = smoothNoise(vec2(theta, phi) * 5.0);
          vec3 starTint = mix(vec3(0.9, 0.95, 1.0), vec3(1.0, 0.9, 0.8), starHue * 0.3);
          vec3 starColor = starTint * starIntensity;

          // Horizon glow
          float horizonGlow = exp(-abs(heightFactor) * 6.0) * 0.2;
          vec3 horizonGlowColor = vec3(0.3, 0.15, 0.5) * horizonGlow;

          // Smooth nebula clouds using FBM (no rectangular artifacts!)
          float cloudPattern = 0.0;
          if (heightFactor > 0.1) {
            vec2 cloudUV = vec2(theta * 0.8, phi * 0.8);
            // Use smooth FBM instead of cell-based hash
            float cloudNoise = fbm(cloudUV * 3.0);
            cloudPattern = smoothstep(0.4, 0.7, cloudNoise);
            cloudPattern *= smoothstep(0.1, 0.5, heightFactor);
          }
          // Smooth color variation for clouds
          float cloudColorVar = smoothNoise(vec2(theta * 2.0, phi * 2.0));
          vec3 nebulaCloudColor = mix(vec3(0.15, 0.08, 0.28), vec3(0.08, 0.12, 0.25), cloudColorVar);
          vec3 cloudContribution = nebulaCloudColor * cloudPattern * 0.3;

          // Combine all elements
          vec3 finalColor = skyColor + starColor + horizonGlowColor + cloudContribution;

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `,
      side: THREE.BackSide,
    });

    return material;
  }, []);
}

/**
 * Space environment for VR - starfield with nebulae and atmospheric effects.
 * No grid lines for a cleaner, more immersive experience.
 */
export function SpaceEnvironment({ radius = 50 }: SpaceEnvironmentProps) {
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);
  const ambientScene = useAmbientScene();

  const material = useSpaceSphereMaterial();

  // Check if we're in AR mode
  const isARSession =
    spatialMode === 'ar' ||
    (sessionState === 'active' && targetMode === 'ar') ||
    (sessionState === 'requesting' && targetMode === 'ar');

  // Check if the current scene provides its own environment/skybox
  // Earth orbit has its own large planet and stars
  const hasCustomSkybox = ambientScene.type === 'earth-orbit';

  // Only show in VR or desktop 3D preview
  const shouldShow =
    !hasCustomSkybox &&
    (spatialMode === 'vr' ||
      (sessionState === 'active' && !isARSession) ||
      (sessionState === 'requesting' && targetMode === 'vr'));

  // Debug logging for VR black screen issues
  console.log('[SpaceEnvironment] Render check:', {
    spatialMode,
    sessionState,
    targetMode,
    isARSession,
    shouldShow,
    willRender: !isARSession && shouldShow,
  });

  if (isARSession || !shouldShow) {
    console.log('[SpaceEnvironment] NOT RENDERING - hidden');
    return null;
  }

  console.log('[SpaceEnvironment] RENDERING environment sphere');

  return (
    <group name="space-environment">
      <mesh material={material}>
        <sphereGeometry args={[radius, 64, 64]} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Floor - Gradient floor that seamlessly blends with sky at edges
// ============================================================================

/**
 * Creates a shader material for the floor with gradient edge fade.
 * This eliminates the visible seam between floor and sky dome.
 */
function useFloorGradientMaterial() {
  return useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: true,
      uniforms: {
        uCenterColor: { value: new THREE.Color(VR_PALETTE.floor.center) },
        uEdgeColor: { value: new THREE.Color(VR_PALETTE.floor.edge) },
        uHorizonColor: { value: new THREE.Color(VR_PALETTE.space.horizon) },
        uInnerRadius: { value: 18.0 },
        uFadeStart: { value: 25.0 },
        uOuterRadius: { value: 42.0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying float vDist;

        void main() {
          vUv = uv;
          // Distance from center in local space
          vDist = length(position.xy);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uCenterColor;
        uniform vec3 uEdgeColor;
        uniform vec3 uHorizonColor;
        uniform float uInnerRadius;
        uniform float uFadeStart;
        uniform float uOuterRadius;

        varying vec2 vUv;
        varying float vDist;

        void main() {
          // Inner solid zone gradient
          float innerT = smoothstep(0.0, uInnerRadius, vDist);
          vec3 color = mix(uCenterColor, uEdgeColor, innerT * 0.6);

          // Transition to horizon color at edges
          float horizonT = smoothstep(uFadeStart, uOuterRadius, vDist);
          color = mix(color, uHorizonColor, horizonT * 0.8);

          // Alpha fade at outer edges - seamless blend to sky
          float alpha = 1.0 - smoothstep(uFadeStart, uOuterRadius, vDist);
          alpha = pow(alpha, 0.7); // Smoother falloff curve
          alpha *= 0.95; // Slight overall transparency

          // Subtle radial texture for visual interest
          float angle = atan(vUv.y - 0.5, vUv.x - 0.5);
          float radialPattern = sin(angle * 12.0 + vDist * 0.5) * 0.02 + 1.0;
          color *= radialPattern;

          // Very subtle grain
          float grain = fract(sin(dot(vUv * 80.0, vec2(12.9898, 78.233))) * 43758.5453);
          color += (grain - 0.5) * 0.015;

          gl_FragColor = vec4(color, alpha);
        }
      `,
    });
  }, []);
}

export function VRFloor() {
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);
  const ambientScene = useAmbientScene();

  const floorMaterial = useFloorGradientMaterial();

  // Hide in AR mode
  const isARMode =
    spatialMode === 'ar' || (sessionState === 'requesting' && targetMode === 'ar');

  // Hide if using a custom terrain (Earth Orbit)
  const hasCustomFloor = ambientScene.type === 'earth-orbit';

  if (isARMode || hasCustomFloor) {
    return null;
  }

  return (
    <group name="vr-floor">
      {/* Main floor with gradient fade */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        material={floorMaterial}
      >
        <circleGeometry args={[45, 96]} />
      </mesh>

      {/* Subtle horizon fog ring for extra blending */}
      <mesh position={[0, 1.5, 0]}>
        <cylinderGeometry args={[38, 44, 4, 64, 1, true]} />
        <meshBasicMaterial
          color={VR_PALETTE.glow.horizon}
          transparent
          opacity={0.06}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/**
 * TVScreenModel - CRT Screen with Shader Effects
 *
 * Renders the TV screen with video texture and authentic CRT effects:
 * - Scanlines
 * - Chromatic aberration (RGB color split)
 * - Static noise
 * - Screen curvature
 * - Phosphor glow
 * - Power on/off animations
 */

import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { TV_DIMENSIONS, CRT_SHADER_DEFAULTS, type TVScreenModelProps } from '../types';

// CRT Vertex Shader
const crtVertexShader = `
  varying vec2 vUv;
  uniform float uScreenCurve;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Apply subtle screen curvature (barrel distortion on geometry)
    vec2 centered = (uv - 0.5) * 2.0;
    float dist = length(centered);
    float curve = 1.0 - dist * dist * uScreenCurve * 0.1;
    pos.z += (1.0 - curve) * 0.015;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

// CRT Fragment Shader
const crtFragmentShader = `
  uniform sampler2D uVideoTexture;
  uniform float uTime;
  uniform float uPower;
  uniform float uPowerTransition;
  uniform float uScanlineIntensity;
  uniform float uScanlineCount;
  uniform float uNoiseIntensity;
  uniform float uChromaticAberration;
  uniform float uBrightness;
  uniform float uContrast;
  uniform float uVignetteIntensity;
  uniform float uPhosphorGlow;
  uniform int uChannel;
  uniform bool uShowStatic;
  uniform bool uHasVideo;

  varying vec2 vUv;

  // Pseudo-random noise function
  float rand(vec2 co) {
    return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  // Animated noise for static
  float animatedNoise(vec2 uv, float time) {
    return rand(uv + fract(time * 0.1));
  }

  void main() {
    vec2 uv = vUv;

    // =========================================
    // Power Off State
    // =========================================
    if (uPower < 0.5) {
      // Horizontal line collapse animation
      float collapse = uPowerTransition;
      float lineWidth = 0.003 * collapse;
      float dist = abs(uv.y - 0.5);

      if (dist < lineWidth && collapse > 0.0) {
        // Glowing white line
        float glow = 1.0 - (dist / lineWidth);
        gl_FragColor = vec4(vec3(glow * 0.8), 1.0);
      } else {
        // Dark screen
        gl_FragColor = vec4(0.02, 0.02, 0.025, 1.0);
      }
      return;
    }

    // =========================================
    // Power On - Show Static or Video
    // =========================================
    vec3 color;

    if (uShowStatic || !uHasVideo) {
      // Static / No Signal
      float staticNoise = animatedNoise(uv * 100.0, uTime * 10.0);
      color = vec3(staticNoise * 0.3 + 0.05);

      // Add slight green tint for phosphor look
      color.g += 0.02;

    } else {
      // =========================================
      // Video with CRT Effects
      // =========================================

      // Chromatic aberration (RGB split)
      float aberration = uChromaticAberration;
      float r = texture2D(uVideoTexture, uv + vec2(aberration, 0.0)).r;
      float g = texture2D(uVideoTexture, uv).g;
      float b = texture2D(uVideoTexture, uv - vec2(aberration, 0.0)).b;
      color = vec3(r, g, b);

      // Apply brightness and contrast
      color = (color - 0.5) * uContrast + 0.5;
      color *= uBrightness;
    }

    // =========================================
    // CRT Effects (applied to both static and video)
    // =========================================

    // Scanlines
    float scanline = sin(uv.y * uScanlineCount + uTime * 0.5) * 0.5 + 0.5;
    scanline = pow(scanline, 0.8);
    color *= 1.0 - (scanline * uScanlineIntensity * 0.25);

    // Horizontal scan line (moving)
    float scanBeam = sin(uv.y * 3.14159 * 2.0 - uTime * 2.0) * 0.5 + 0.5;
    scanBeam = smoothstep(0.98, 1.0, scanBeam);
    color += vec3(0.02) * scanBeam;

    // Static noise overlay
    float noise = rand(uv + fract(uTime * 0.05)) * uNoiseIntensity;
    color += noise * 0.15;

    // Vignette (darker edges)
    vec2 vignetteUv = (uv - 0.5) * 2.0;
    float vignette = 1.0 - dot(vignetteUv, vignetteUv) * uVignetteIntensity;
    vignette = clamp(vignette, 0.0, 1.0);
    color *= vignette;

    // Phosphor glow (subtle green/amber tint)
    color += vec3(0.0, uPhosphorGlow, uPhosphorGlow * 0.3);

    // Screen edge darkening (simulates curved glass)
    float edgeDark = smoothstep(0.0, 0.1, uv.x) * smoothstep(1.0, 0.9, uv.x);
    edgeDark *= smoothstep(0.0, 0.1, uv.y) * smoothstep(1.0, 0.9, uv.y);
    color *= 0.7 + edgeDark * 0.3;

    // Power on glow transition
    if (uPowerTransition < 1.0 && uPower > 0.5) {
      float powerGlow = uPowerTransition;
      color *= powerGlow;
      color += vec3(0.1, 0.15, 0.1) * (1.0 - powerGlow); // Green phosphor warmup
    }

    // Clamp final color
    color = clamp(color, 0.0, 1.0);

    gl_FragColor = vec4(color, 1.0);
  }
`;

export function TVScreenModel({
  scale = 1,
  power,
  videoTexture,
  effects,
  channel,
  isLoading = false,
  showStatic = false,
}: TVScreenModelProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const powerTransitionRef = useRef(power ? 1 : 0);

  const { depth, screenWidth, screenHeight } = TV_DIMENSIONS;

  // Create CRT shader material - use ref pattern for stable reference
  const crtMaterialRef = useRef<THREE.ShaderMaterial | null>(null);

  // Initialize material once
  if (!crtMaterialRef.current) {
    crtMaterialRef.current = new THREE.ShaderMaterial({
      uniforms: {
        uVideoTexture: { value: null },
        uTime: { value: 0 },
        uPower: { value: power ? 1.0 : 0.0 },
        uPowerTransition: { value: power ? 1.0 : 0.0 },
        uScanlineIntensity: { value: effects.scanlines / 100 },
        uScanlineCount: { value: CRT_SHADER_DEFAULTS.uScanlineCount },
        uNoiseIntensity: { value: effects.noise / 100 },
        uChromaticAberration: { value: effects.chromaticAberration / 5000 },
        uScreenCurve: { value: effects.screenCurve / 100 },
        uBrightness: { value: effects.brightness / 100 },
        uContrast: { value: effects.contrast / 100 },
        uVignetteIntensity: { value: CRT_SHADER_DEFAULTS.uVignetteIntensity },
        uPhosphorGlow: { value: CRT_SHADER_DEFAULTS.uPhosphorGlow },
        uChannel: { value: channel },
        uShowStatic: { value: showStatic || isLoading },
        uHasVideo: { value: false },
      },
      vertexShader: crtVertexShader,
      fragmentShader: crtFragmentShader,
      side: THREE.FrontSide,
    });
  }

  const crtMaterial = crtMaterialRef.current;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      crtMaterialRef.current?.dispose();
    };
  }, []);

  // Update uniforms when props change - use the ref directly
  useEffect(() => {
    if (crtMaterial) {
      crtMaterial.uniforms.uVideoTexture.value = videoTexture;
      crtMaterial.uniforms.uHasVideo.value = videoTexture !== null;
    }
  }, [videoTexture, crtMaterial]);

  useEffect(() => {
    if (crtMaterial) {
      crtMaterial.uniforms.uPower.value = power ? 1.0 : 0.0;
    }
  }, [power, crtMaterial]);

  useEffect(() => {
    if (crtMaterial) {
      crtMaterial.uniforms.uScanlineIntensity.value = effects.scanlines / 100;
      crtMaterial.uniforms.uNoiseIntensity.value = effects.noise / 100;
      crtMaterial.uniforms.uChromaticAberration.value = effects.chromaticAberration / 5000;
      crtMaterial.uniforms.uScreenCurve.value = effects.screenCurve / 100;
      crtMaterial.uniforms.uBrightness.value = effects.brightness / 100;
      crtMaterial.uniforms.uContrast.value = effects.contrast / 100;
    }
  }, [effects, crtMaterial]);

  useEffect(() => {
    if (crtMaterial) {
      crtMaterial.uniforms.uShowStatic.value = showStatic || isLoading;
    }
  }, [showStatic, isLoading, crtMaterial]);

  // Animate uniforms each frame
  useFrame((state, delta) => {
    if (crtMaterial) {
      // Update time
      crtMaterial.uniforms.uTime.value = state.clock.elapsedTime;

      // Animate power transition
      const targetTransition = power ? 1.0 : 0.0;
      const transitionSpeed = power ? 2.0 : 4.0; // Turn on slower, turn off faster

      powerTransitionRef.current = THREE.MathUtils.lerp(
        powerTransitionRef.current,
        targetTransition,
        delta * transitionSpeed
      );

      crtMaterial.uniforms.uPowerTransition.value = powerTransitionRef.current;
    }
  });

  return (
    <group>
      {/* Screen mesh with CRT shader */}
      <mesh
        ref={meshRef}
        position={[0, 0.02, (depth / 2) * scale + 0.008]}
        scale={scale}
        material={crtMaterial}
      >
        <planeGeometry args={[screenWidth, screenHeight, 32, 32]} />
      </mesh>

      {/* Screen glass reflection overlay */}
      <mesh
        position={[0, 0.02, (depth / 2) * scale + 0.009]}
        scale={scale}
      >
        <planeGeometry args={[screenWidth + 0.005, screenHeight + 0.005]} />
        <meshStandardMaterial
          color="#ffffff"
          transparent
          opacity={0.03}
          roughness={0.1}
          metalness={0.8}
        />
      </mesh>

      {/* Channel display overlay (shows briefly on channel change) */}
      <ChannelDisplay
        channel={channel}
        position={[screenWidth * 0.35 * scale, (screenHeight * 0.4 + 0.02) * scale, (depth / 2) * scale + 0.01]}
        scale={scale}
        visible={power}
      />
    </group>
  );
}

// Channel number display (top-right corner)
function ChannelDisplay({
  channel,
  position,
  scale,
  visible,
}: {
  channel: number;
  position: [number, number, number];
  scale: number;
  visible: boolean;
}) {
  const ref = useRef<THREE.Group>(null);
  const opacityRef = useRef(1);
  const lastChannelRef = useRef(channel);
  const showTimeRef = useRef(0);

  useFrame((state, delta) => {
    if (!ref.current) return;

    // Show channel display when channel changes
    if (channel !== lastChannelRef.current) {
      lastChannelRef.current = channel;
      opacityRef.current = 1;
      showTimeRef.current = 2; // Show for 2 seconds
    }

    // Fade out after delay
    if (showTimeRef.current > 0) {
      showTimeRef.current -= delta;
    } else if (opacityRef.current > 0) {
      opacityRef.current = Math.max(0, opacityRef.current - delta * 2);
    }

    // Update visibility
    ref.current.visible = visible && opacityRef.current > 0.01;
  });

  const channelText = `CH ${String(channel).padStart(2, '0')}`;

  return (
    <group ref={ref} position={position}>
      {/* Background */}
      <mesh position={[0, 0, -0.001]}>
        <planeGeometry args={[0.04 * scale, 0.015 * scale]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.7} />
      </mesh>
      {/* Text would go here - using simple mesh for now */}
      <mesh>
        <planeGeometry args={[0.035 * scale, 0.01 * scale]} />
        <meshBasicMaterial color="#00ff00" transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

export default TVScreenModel;

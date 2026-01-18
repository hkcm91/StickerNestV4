
import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Stars } from '@react-three/drei';

// ============================================================================
// Earth Component
// ============================================================================

interface EarthProps {
    radius?: number;
    rotationSpeed?: number;
    animate?: boolean;
    showClouds?: boolean;
    showAtmosphere?: boolean;
}

function Earth({
    radius = 100,
    rotationSpeed = 0.05,
    animate = true,
    showClouds = true,
    showAtmosphere = true,
}: EarthProps) {
    const earthRef = useRef<THREE.Group>(null);
    const cloudsRef = useRef<THREE.Mesh>(null);

    // Earth shader material
    const earthMaterial = useMemo(() => {
        return new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uDayColor: { value: new THREE.Color('#4b8fcc') }, // Ocean
                uNightColor: { value: new THREE.Color('#0b1026') },
                uLandColor: { value: new THREE.Color('#3a7a4a') }, // Land
                uSunDirection: { value: new THREE.Vector3(1, 0.5, 1).normalize() },
            },
            vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vUv = uv;
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uDayColor;
        uniform vec3 uNightColor;
        uniform vec3 uLandColor;
        uniform vec3 uSunDirection;
        uniform float uTime;

        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vPosition;

        // Simplex noise function
        vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
        float snoise(vec3 v) {
          const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
          const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i  = floor(v + dot(v, C.yyy) );
          vec3 x0 = v - i + dot(i, C.xxx) ;
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min( g.xyz, l.zxy );
          vec3 i2 = max( g.xyz, l.zxy );
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          i = mod289(i);
          vec4 p = permute( permute( permute(
                     i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                   + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                   + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
          float n_ = 0.142857142857;
          vec3  ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_ );
          vec4 x = x_ *ns.x + ns.yyyy;
          vec4 y = y_ *ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4( x.xy, y.xy );
          vec4 b1 = vec4( x.zw, y.zw );
          vec4 s0 = floor(b0)*2.0 + 1.0;
          vec4 s1 = floor(b1)*2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
          vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
          vec3 p0 = vec3(a0.xy,h.x);
          vec3 p1 = vec3(a0.zw,h.y);
          vec3 p2 = vec3(a1.xy,h.z);
          vec3 p3 = vec3(a1.zw,h.w);
          vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
          p0 *= norm.x;
          p1 *= norm.y;
          p2 *= norm.z;
          p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                        dot(p2,x2), dot(p3,x3) ) );
        }

        void main() {
          // Calculate lighting
          vec3 viewDirection = normalize(-vPosition);
          vec3 normal = normalize(vNormal);
          float lightIntensity = max(dot(normal, uSunDirection), 0.0);

          // Generate landmass noise
          float noiseVal = snoise(vPosition * 0.05 + vec3(0.0, 0.0, 0.0));
          float landMix = smoothstep(0.0, 0.1, noiseVal);

          // Mix colors based on lighting (day/night cycle)
          vec3 dayColor = mix(uDayColor, uLandColor, landMix);
          vec3 finalColor = mix(uNightColor, dayColor, lightIntensity);

          // Specular for ocean
          if (landMix < 0.1) {
            vec3 halfVector = normalize(uSunDirection + viewDirection);
            float NdotH = dot(normal, halfVector);
            float specular = pow(max(0.0, NdotH), 50.0);
            finalColor += vec3(1.0) * specular * lightIntensity * 0.5;
          }

          // City lights on night side
          if (lightIntensity < 0.2 && landMix > 0.5) {
             float cityNoise = snoise(vPosition * 0.5); // Higher frequency for cities
             float cityLights = smoothstep(0.6, 0.8, cityNoise) * (1.0 - lightIntensity * 5.0);
             finalColor += vec3(1.0, 0.9, 0.6) * cityLights * 2.0;
          }

          gl_FragColor = vec4(finalColor, 1.0);
        }
      `
        });
    }, []);

    // Clouds shader
    const cloudMaterial = useMemo(() => {
        return new THREE.ShaderMaterial({
            transparent: true,
            uniforms: {
                uTime: { value: 0 },
                uSunDirection: { value: new THREE.Vector3(1, 0.5, 1).normalize() },
            },
            vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDirection;

        varying vec3 vNormal;
        varying vec3 vPosition;

        // Simplex noise (reuse from earth shader)
        vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
        vec4 permute(vec4 x) { return mod289(((x*34.0)+1.0)*x); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
        float snoise(vec3 v) {
          const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
          const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i  = floor(v + dot(v, C.yyy) );
          vec3 x0 = v - i + dot(i, C.xxx) ;
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min( g.xyz, l.zxy );
          vec3 i2 = max( g.xyz, l.zxy );
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          i = mod289(i);
          vec4 p = permute( permute( permute(
                     i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
                   + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
                   + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
          float n_ = 0.142857142857;
          vec3  ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_ );
          vec4 x = x_ *ns.x + ns.yyyy;
          vec4 y = y_ *ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4( x.xy, y.xy );
          vec4 b1 = vec4( x.zw, y.zw );
          vec4 s0 = floor(b0)*2.0 + 1.0;
          vec4 s1 = floor(b1)*2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
          vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
          vec3 p0 = vec3(a0.xy,h.x);
          vec3 p1 = vec3(a0.zw,h.y);
          vec3 p2 = vec3(a1.xy,h.z);
          vec3 p3 = vec3(a1.zw,h.w);
          vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
          p0 *= norm.x;
          p1 *= norm.y;
          p2 *= norm.z;
          p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 42.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1),
                                        dot(p2,x2), dot(p3,x3) ) );
        }

        void main() {
          float lightIntensity = max(dot(normalize(vNormal), uSunDirection), 0.0);
          
          float noiseVal = snoise(vPosition * 0.08 + vec3(uTime * 0.05, 0.0, 0.0));
          float cloudDensity = smoothstep(0.4, 0.8, noiseVal);
          
          vec3 cloudColor = vec3(1.0);
          // Darken clouds on night side
          cloudColor *= (lightIntensity * 0.8 + 0.2);

          gl_FragColor = vec4(cloudColor, cloudDensity * 0.8);
        }
      `
        });
    }, []);

    // Atmosphere shader
    const atmosphereMaterial = useMemo(() => {
        return new THREE.ShaderMaterial({
            transparent: true,
            side: THREE.BackSide,
            uniforms: {
                uSunDirection: { value: new THREE.Vector3(1, 0.5, 1).normalize() },
            },
            vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
            fragmentShader: `
        uniform vec3 uSunDirection;
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vec3 viewDirection = normalize(cameraPosition - vPosition); // Simplified for this context
          float intensity = pow(0.6 - dot(vNormal, vec3(0, 0, 1)), 4.0);
          
          vec3 atmosphereColor = vec3(0.3, 0.6, 1.0) * intensity;
          gl_FragColor = vec4(atmosphereColor, intensity);
        }
      `
        });
    }, []);


    useFrame((state, delta) => {
        if (!earthRef.current || !animate) return;

        // Slow rotation
        earthRef.current.rotation.y += rotationSpeed * delta * 0.1;

        // Update shaders
        if (showClouds) {
            cloudMaterial.uniforms.uTime.value = state.clock.elapsedTime;
        }
        earthMaterial.uniforms.uTime.value = state.clock.elapsedTime;
    });

    return (
        <group ref={earthRef}>
            {/* Main Planet Sphere */}
            <mesh>
                <sphereGeometry args={[radius, 64, 64]} />
                <primitive object={earthMaterial} attach="material" />
            </mesh>

            {/* Cloud Layer */}
            {showClouds && (
                <mesh scale={[1.02, 1.02, 1.02]}>
                    <sphereGeometry args={[radius, 64, 64]} />
                    <primitive object={cloudMaterial} attach="material" />
                </mesh>
            )}

            {/* Atmosphere Glow */}
            {showAtmosphere && (
                <mesh scale={[1.2, 1.2, 1.2]}>
                    <sphereGeometry args={[radius, 64, 64]} />
                    <meshBasicMaterial
                        color="#4b8fcc"
                        transparent
                        opacity={0.1}
                        side={THREE.BackSide}
                        blending={THREE.AdditiveBlending}
                    />
                </mesh>
            )}
        </group>
    );
}

// ============================================================================
// Main Component
// ============================================================================

export interface EarthOrbitEnvironmentProps {
    intensity?: number;
    animate?: boolean;
    showClouds?: boolean;
    showAtmosphere?: boolean;
    rotationSpeed?: number;
}

export function EarthOrbitEnvironment({
    intensity = 1,
    animate = true,
    showClouds = true,
    showAtmosphere = true,
    rotationSpeed = 0.5,
}: EarthOrbitEnvironmentProps) {

    return (
        <group name="earth-orbit-environment">
            {/* Massive Earth below/behind */}
            <group position={[0, -500, -800]} rotation={[0.4, 0, 0.1]}>
                <Earth
                    radius={800}
                    animate={animate}
                    showClouds={showClouds}
                    rotationSpeed={rotationSpeed}
                    showAtmosphere={showAtmosphere}
                />
            </group>

            {/* Stars in background */}
            <Stars
                radius={200}
                depth={50}
                count={5000}
                factor={4}
                saturation={0}
                fade
                speed={animate ? 0.5 : 0}
            />

            {/* Distant Sun Light is handled by the environment store lighting config */}
        </group>
    );
}

export default EarthOrbitEnvironment;

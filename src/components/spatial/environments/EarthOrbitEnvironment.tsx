import React, { useRef, useMemo, useState, useEffect } from 'react';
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



// Texture URLs - using jsDelivr CDN for reliability (mirrors Three.js GitHub repo)
// Fallback chain: jsDelivr -> raw GitHub
const TEXTURE_URLS = {
    // Primary URLs (jsDelivr CDN - fast and reliable)
    earth: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r169/examples/textures/planets/earth_atmos_2048.jpg',
    earthNormal: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r169/examples/textures/planets/earth_normal_2048.jpg',
    earthSpecular: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r169/examples/textures/planets/earth_specular_2048.jpg',
    clouds: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r169/examples/textures/planets/earth_clouds_1024.png',
    // Terrain
    moon: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r169/examples/textures/planets/moon_1024.jpg',
};

// Hook to load textures with error handling (non-blocking)
function useAsyncTextures() {
    const [textures, setTextures] = useState<{
        colorMap: THREE.Texture | null;
        normalMap: THREE.Texture | null;
        specularMap: THREE.Texture | null;
        cloudsMap: THREE.Texture | null;
        loaded: boolean;
        error: boolean;
    }>({
        colorMap: null,
        normalMap: null,
        specularMap: null,
        cloudsMap: null,
        loaded: false,
        error: false,
    });

    useEffect(() => {
        let cancelled = false;
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');

        // Load textures with timeout and error handling
        const loadWithTimeout = (url: string, timeoutMs = 15000): Promise<THREE.Texture | null> => {
            return new Promise((resolve) => {
                console.log(`[EarthOrbitEnvironment] Loading texture: ${url}`);
                const timeout = setTimeout(() => {
                    console.warn(`[EarthOrbitEnvironment] Texture load timeout after ${timeoutMs}ms: ${url}`);
                    resolve(null);
                }, timeoutMs);

                loader.load(
                    url,
                    (texture) => {
                        clearTimeout(timeout);
                        console.log(`[EarthOrbitEnvironment] ✓ Texture loaded: ${url}`);
                        resolve(texture);
                    },
                    (progress) => {
                        // Progress callback - texture is loading
                        if (progress.lengthComputable) {
                            const pct = Math.round((progress.loaded / progress.total) * 100);
                            console.log(`[EarthOrbitEnvironment] Loading ${pct}%: ${url}`);
                        }
                    },
                    (error) => {
                        clearTimeout(timeout);
                        console.warn(`[EarthOrbitEnvironment] ✗ Failed to load texture: ${url}`, error);
                        resolve(null);
                    }
                );
            });
        };

        async function loadAllTextures() {
            try {
                const [colorMap, normalMap, specularMap, cloudsMap] = await Promise.all([
                    loadWithTimeout(TEXTURE_URLS.earth),
                    loadWithTimeout(TEXTURE_URLS.earthNormal),
                    loadWithTimeout(TEXTURE_URLS.earthSpecular),
                    loadWithTimeout(TEXTURE_URLS.clouds),
                ]);

                if (!cancelled) {
                    const hasAnyTexture = colorMap || normalMap || specularMap || cloudsMap;
                    setTextures({
                        colorMap,
                        normalMap,
                        specularMap,
                        cloudsMap,
                        loaded: true,
                        error: !hasAnyTexture,
                    });
                }
            } catch (e) {
                console.error('[EarthOrbitEnvironment] Error loading textures:', e);
                if (!cancelled) {
                    setTextures({
                        colorMap: null,
                        normalMap: null,
                        specularMap: null,
                        cloudsMap: null,
                        loaded: true,
                        error: true,
                    });
                }
            }
        }

        loadAllTextures();

        return () => {
            cancelled = true;
        };
    }, []);

    return textures;
}

function Earth({
    radius = 100,
    rotationSpeed = 0.05,
    animate = true,
    showClouds = true,
}: EarthProps) {
    const earthRef = useRef<THREE.Group>(null);
    const cloudsRef = useRef<THREE.Mesh>(null);

    // Load textures asynchronously with error handling (won't suspend/block)
    const { colorMap, normalMap, specularMap, cloudsMap, loaded, error } = useAsyncTextures();

    useFrame((_, delta) => {
        if (!earthRef.current || !animate) return;

        // Rotate Earth
        earthRef.current.rotation.y += rotationSpeed * delta * 0.05;

        // Rotate Clouds independently and slightly faster
        if (cloudsRef.current) {
            cloudsRef.current.rotation.y += rotationSpeed * delta * 0.07;
        }
    });

    // Debug texture loading state
    useEffect(() => {
        console.log('[Earth] Texture state:', {
            hasColorMap: !!colorMap,
            hasNormalMap: !!normalMap,
            hasCloudsMap: !!cloudsMap,
            loaded,
            error
        });
    }, [colorMap, normalMap, cloudsMap, loaded, error]);

    return (
        <group ref={earthRef}>
            {/* Main Planet Sphere */}
            <mesh>
                <sphereGeometry args={[radius, loaded ? 128 : 32, loaded ? 128 : 32]} />
                <meshStandardMaterial
                    map={colorMap ?? undefined}
                    normalMap={normalMap ?? undefined}
                    normalScale={normalMap ? new THREE.Vector2(0.85, 0.85) : undefined}
                    roughnessMap={specularMap ?? undefined}
                    color={colorMap ? '#ffffff' : '#4a90d9'}
                    roughness={0.8}
                    metalness={0.1}
                    emissive={colorMap ? '#000000' : '#1a3050'}
                    emissiveIntensity={colorMap ? 0 : 0.3}
                />
            </mesh>

            {/* Cloud Layer */}
            {showClouds && (
                <mesh ref={cloudsRef} scale={[1.02, 1.02, 1.02]}>
                    <sphereGeometry args={[radius, 64, 64]} />
                    <meshBasicMaterial
                        map={cloudsMap ?? undefined}
                        color={cloudsMap ? '#ffffff' : '#aaaaaa'}
                        transparent={true}
                        opacity={cloudsMap ? 0.8 : 0.2}
                        blending={THREE.AdditiveBlending}
                        side={THREE.DoubleSide}
                        depthWrite={false}
                    />
                </mesh>
            )}
        </group>
    );
}

// ============================================================================
// Alien Terrain Component
// ============================================================================

function ScatteredRocks() {
    const rocks = useMemo(() => {
        const temp = [];
        for (let i = 0; i < 50; i++) {
            const angle = Math.random() * Math.PI * 2;
            const radius = 10 + Math.random() * 40; // Scattered 10-50 units away
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            const scale = 0.2 + Math.random() * 0.8;
            temp.push({ position: [x, -0.5, z], scale, rotation: [Math.random() * Math.PI, Math.random() * Math.PI, 0] });
        }
        return temp;
    }, []);

    return (
        <group position={[0, -5, 0]}>
            {rocks.map((rock, i) => (
                <mesh
                    key={i}
                    position={rock.position as [number, number, number]}
                    rotation={rock.rotation as [number, number, number]}
                    scale={[rock.scale, rock.scale, rock.scale]}
                    castShadow
                    receiveShadow
                >
                    <dodecahedronGeometry args={[1, 0]} />
                    <meshStandardMaterial color="#4a4a5a" roughness={0.7} metalness={0.2} />
                </mesh>
            ))}
        </group>
    );
}

function DistantHills() {
    return (
        <group position={[0, -10, 0]}>
            {/* Random jagged peaks for horizon interest */}
            <mesh position={[-200, -20, -300]} scale={[150, 80, 150]} receiveShadow castShadow>
                <coneGeometry args={[1, 1, 4]} />
                <meshStandardMaterial color="#1a1a2a" roughness={0.9} />
            </mesh>
            <mesh position={[180, -20, -250]} scale={[120, 60, 120]} receiveShadow castShadow>
                <coneGeometry args={[1, 1, 4]} />
                <meshStandardMaterial color="#1a1a2a" roughness={0.9} />
            </mesh>
            <mesh position={[50, -20, -400]} scale={[200, 100, 200]} receiveShadow castShadow>
                <coneGeometry args={[1, 1, 3]} />
                <meshStandardMaterial color="#1a1a2a" roughness={0.9} />
            </mesh>
        </group>
    )
}

// Hook to load terrain textures with error handling
function useTerrainTextures() {
    const [textures, setTextures] = useState<{
        moonColor: THREE.Texture | null;
        regolithTexture: THREE.Texture | null;
        loaded: boolean;
    }>({
        moonColor: null,
        regolithTexture: null,
        loaded: false,
    });

    useEffect(() => {
        let cancelled = false;
        const loader = new THREE.TextureLoader();
        loader.setCrossOrigin('anonymous');

        const loadWithTimeout = (url: string, timeoutMs = 8000): Promise<THREE.Texture | null> => {
            return new Promise((resolve) => {
                const timeout = setTimeout(() => {
                    console.warn(`[AlienTerrain] Texture load timeout: ${url}`);
                    resolve(null);
                }, timeoutMs);

                loader.load(
                    url,
                    (texture) => {
                        clearTimeout(timeout);
                        resolve(texture);
                    },
                    undefined,
                    (error) => {
                        clearTimeout(timeout);
                        console.warn(`[AlienTerrain] Failed to load texture: ${url}`, error);
                        resolve(null);
                    }
                );
            });
        };

        async function loadTextures() {
            const [moonColor, regolithTexture] = await Promise.all([
                loadWithTimeout('https://cdn.jsdelivr.net/gh/mrdoob/three.js@r169/examples/textures/planets/moon_1024.jpg'),
                loadWithTimeout('https://cdn.jsdelivr.net/gh/mrdoob/three.js@r169/examples/textures/terrain/grasslight-big.jpg'),
            ]);

            if (!cancelled) {
                // Configure textures if they loaded
                if (moonColor) {
                    moonColor.wrapS = moonColor.wrapT = THREE.MirroredRepeatWrapping;
                    moonColor.repeat.set(80, 80);
                    moonColor.anisotropy = 16;
                    moonColor.minFilter = THREE.LinearMipmapLinearFilter;
                }
                if (regolithTexture) {
                    regolithTexture.wrapS = regolithTexture.wrapT = THREE.RepeatWrapping;
                    regolithTexture.repeat.set(800, 800);
                    regolithTexture.anisotropy = 16;
                    regolithTexture.minFilter = THREE.LinearMipmapLinearFilter;
                }

                setTextures({
                    moonColor,
                    regolithTexture,
                    loaded: true,
                });
            }
        }

        loadTextures();

        return () => {
            cancelled = true;
        };
    }, []);

    return textures;
}

function AlienTerrain() {
    const { moonColor, regolithTexture, loaded } = useTerrainTextures();

    return (
        <group>
            {/* Ground Group */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
                <planeGeometry args={[4000, 4000]} />
                <meshStandardMaterial
                    map={moonColor ?? undefined}
                    normalMap={regolithTexture ?? undefined}
                    normalScale={regolithTexture ? new THREE.Vector2(0.3, 0.3) : undefined}
                    roughness={0.9}
                    metalness={0.1}
                    color={loaded && moonColor ? '#cccccc' : '#3a3a4a'}
                />
            </mesh>

            <ScatteredRocks />
            <DistantHills />
        </group>
    );
}

// ============================================================================
// Sun Component
// ============================================================================

function Sun() {
    return (
        <group position={[500, 1000, -1000]}>
            {/* Core Sun */}
            <mesh>
                <sphereGeometry args={[40, 32, 32]} />
                <meshBasicMaterial color="#ffffff" />
            </mesh>
            {/* Inner Glow */}
            <mesh scale={[1.5, 1.5, 1.5]}>
                <sphereGeometry args={[40, 32, 32]} />
                <meshBasicMaterial color="#ffddaa" transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
            {/* Outer Glow */}
            <mesh scale={[3.5, 3.5, 3.5]}>
                <sphereGeometry args={[40, 32, 32]} />
                <meshBasicMaterial color="#ffaa55" transparent opacity={0.2} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
        </group>
    );
}

// ============================================================================
// Milky Way Galaxy Component
// ============================================================================

function MilkyWay() {
    const { positions, colors } = useMemo(() => {
        const count = 4000;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const color1 = new THREE.Color('#99ccff'); // Blue-ish
        const color2 = new THREE.Color('#ffccaa'); // Orange-ish
        const tempColor = new THREE.Color();

        for (let i = 0; i < count; i++) {
            // Create a band across the sky
            const angle = Math.random() * Math.PI * 2;
            const radius = 3000 + Math.random() * 1000;
            const spread = 400; // Width of the band
            const y = (Math.random() - 0.5) * spread * 2;

            // Tilt the galaxy band
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;

            // Simple rotation matrix for tilt (approx 30 degrees)
            const tilt = 0.5;
            const yTilted = y * Math.cos(tilt) - z * Math.sin(tilt);
            const zTilted = y * Math.sin(tilt) + z * Math.cos(tilt);

            positions[i * 3] = x;
            positions[i * 3 + 1] = yTilted;
            positions[i * 3 + 2] = zTilted;

            // Mix colors
            const mixRatio = Math.random();
            tempColor.copy(color1).lerp(color2, mixRatio);
            colors[i * 3] = tempColor.r;
            colors[i * 3 + 1] = tempColor.g;
            colors[i * 3 + 2] = tempColor.b;
        }

        return { positions, colors };
    }, []);

    return (
        <points rotation={[0, 0, Math.PI / 4]}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    array={positions}
                    count={positions.length / 3}
                    itemSize={3}
                />
                <bufferAttribute
                    attach="attributes-color"
                    array={colors}
                    count={colors.length / 3}
                    itemSize={3}
                />
            </bufferGeometry>
            <pointsMaterial
                vertexColors
                size={8}
                sizeAttenuation={false} // Constant size stars in distance
                transparent
                opacity={0.6}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
            />
        </points>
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
            {/* Fog to blend horizon - very subtle in space but helps blend ground edge */}
            <fogExp2 attach="fog" args={['#050510', 0.0005]} />

            {/* Alien Planet Surface (The ground we stand on) */}
            <AlienTerrain />

            {/* Massive Earth in the Sky */}
            <group position={[0, 400, -1000]} rotation={[0.4, 0, 0.1]}>
                <Earth
                    radius={300} // Smaller relative size since it's "far away" in sky
                    animate={animate}
                    showClouds={showClouds}
                    rotationSpeed={rotationSpeed}
                    showAtmosphere={showAtmosphere}
                />
            </group>

            {/* Visible Sun */}
            <Sun />

            {/* Milky Way Band */}
            <MilkyWay />

            {/* Base Stars (Distant) */}
            <Stars
                radius={3500}
                depth={100}
                count={8000}
                factor={4}
                saturation={0}
                fade
                speed={animate ? 0.05 : 0}
            />

            {/* Extra Star Layer (Closer/Brighter/Colored) */}
            <Stars
                radius={2500}
                depth={50}
                count={3000}
                factor={6}
                saturation={9} // More color
                fade
                speed={animate ? 0.1 : 0}
            />

            {/* Distant Sun Light for dramatic lighting from the Earth's direction */}
            <directionalLight
                position={[500, 1000, -1000]}
                intensity={2.0}
                color="#ffeedd"
                castShadow
                shadow-mapSize={[2048, 2048]}
            />
            {/* Fill Light to ensure Earth is visible even on the shadow side */}
            <directionalLight
                position={[0, 50, 1000]}
                intensity={0.5}
                color="#404060"
            />
            <ambientLight intensity={0.4} color="#111122" />
        </group>
    );
}

export default EarthOrbitEnvironment;

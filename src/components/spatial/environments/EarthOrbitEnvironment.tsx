import React, { useRef, useMemo } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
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

    // Load realistic Earth textures (2K resolution from Three.js examples)
    // These are standard NASA-derived textures commonly used for photorealistic Earth rendering
    const [colorMap, normalMap, specularMap, cloudsMap] = useLoader(THREE.TextureLoader, [
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_atmos_2048.jpg',
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_normal_2048.jpg',
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_specular_2048.jpg',
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/earth_clouds_1024.png',
    ]);

    useFrame((state, delta) => {
        if (!earthRef.current || !animate) return;

        // Rotate Earth
        earthRef.current.rotation.y += rotationSpeed * delta * 0.05;

        // Rotate Clouds independently and slightly faster
        if (cloudsRef.current) {
            cloudsRef.current.rotation.y += rotationSpeed * delta * 0.07;
        }
    });

    return (
        <group ref={earthRef}>
            {/* Main Planet Sphere */}
            <mesh>
                <sphereGeometry args={[radius, 128, 128]} />
                <meshPhongMaterial
                    map={colorMap}
                    normalMap={normalMap}
                    normalScale={new THREE.Vector2(0.85, 0.85)}
                    specularMap={specularMap}
                    specular={new THREE.Color(0x333333)}
                    shininess={15}
                />
            </mesh>

            {/* Cloud Layer */}
            {showClouds && (
                <mesh ref={cloudsRef} scale={[1.02, 1.02, 1.02]}>
                    <sphereGeometry args={[radius, 128, 128]} />
                    <meshPhongMaterial
                        map={cloudsMap}
                        transparent={true}
                        opacity={0.8}
                        blending={THREE.AdditiveBlending}
                        side={THREE.DoubleSide}
                        depthWrite={false} // Prevents clouds from occluding atmosphere bloom behind them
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

function AlienTerrain() {
    // Generate procedural "Moon Dust" textures in memory
    // This creates high-frequency noise that looks like regolith/sand and never has tiling artifacts or 404 errors
    // Macro (Moon Color) + Micro (Seamless Regolith) Strategy
    // Using PlaneGeometry + Seamless Detail Texture eliminates visible seams.
    const [moonColor, regolithTexture] = useLoader(THREE.TextureLoader, [
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/planets/moon_1024.jpg',
        'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/textures/terrain/grasslight-big.jpg'
    ]);

    useMemo(() => {
        // MACRO: Moon Color Map
        // Increase repeat significantly to fix pixelation. 
        // 1024px texture repeated 80 times over 4000m = ~20px/meter (much sharper)
        moonColor.wrapS = moonColor.wrapT = THREE.MirroredRepeatWrapping;
        moonColor.repeat.set(80, 80);
        moonColor.anisotropy = 16;
        moonColor.minFilter = THREE.LinearMipmapLinearFilter;

        // MICRO: Seamless Regolith Detail
        // Ultra-high repeat for razor-sharp grain right at your feet
        regolithTexture.wrapS = regolithTexture.wrapT = THREE.RepeatWrapping;
        regolithTexture.repeat.set(800, 800);
        regolithTexture.anisotropy = 16;
        regolithTexture.minFilter = THREE.LinearMipmapLinearFilter;
    }, [moonColor, regolithTexture]);

    const { map, normalMap } = { map: moonColor, normalMap: regolithTexture };

    return (
        <group>
            {/* Ground Group */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]} receiveShadow>
                {/* Plane geometry provides perfect grid UVs for tiling, eliminating the "pinched" seams of CircleGeometry */}
                <planeGeometry args={[4000, 4000]} />
                <meshStandardMaterial
                    map={map}
                    normalMap={normalMap} // Using the seamless texture as a bump/normal map
                    normalScale={new THREE.Vector2(0.3, 0.3)} // Gentle rocky detail
                    roughness={0.9}
                    metalness={0.1}
                    color="#cccccc"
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
                intensity={1.8}
                color="#ffeedd"
                castShadow
                shadow-mapSize={[2048, 2048]}
            />
            <ambientLight intensity={0.15} color="#0b1026" />
        </group>
    );
}

export default EarthOrbitEnvironment;

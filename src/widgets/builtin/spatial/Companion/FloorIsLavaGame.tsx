/**
 * Floor is Lava - Mini Game for Companion Widget
 *
 * A fun game mode where the floor becomes lava and the companion must
 * jump between safe surfaces (tables, couches, elevated platforms).
 *
 * Features:
 * - Visual lava effect on floor surfaces
 * - Safe zone highlighting on elevated surfaces
 * - Panic/relief companion behaviors
 * - Pathfinding between safe zones
 * - Scoring and timer system
 */

import React, { useRef, useMemo, useCallback, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { useCollisionStore } from '../../../../state/useCollisionStore';
import type { CollisionSurface } from '../../../../types/collisionTypes';

// Pre-allocated vectors for performance (avoid GC in render loops)
const _tempSize = new THREE.Vector3();
const _tempJumpTarget = new THREE.Vector3();

// ============================================================================
// Types
// ============================================================================

export type LavaGamePhase = 'inactive' | 'starting' | 'playing' | 'gameOver';

export interface LavaGameState {
    phase: LavaGamePhase;
    score: number;
    timeElapsed: number;
    jumpsCompleted: number;
    currentSurface: CollisionSurface | null;
    targetSurface: CollisionSurface | null;
    isOnSafeSurface: boolean;
    damageAccumulated: number;
    lives: number;
    countdown: number;
}

export interface FloorIsLavaGameProps {
    /** Whether the game is active */
    active: boolean;
    /** Companion's current position */
    companionPosition: THREE.Vector3;
    /** Whether companion is currently jumping */
    isJumping?: boolean;
    /** Callback when companion should jump to a position */
    onJumpTo: (target: THREE.Vector3, height: number) => void;
    /** Callback when companion's emotion should change */
    onEmotionChange: (emotion: 'panic' | 'relief' | 'excited' | 'scared') => void;
    /** Callback when game ends */
    onGameEnd: (score: number, survived: boolean) => void;
    /** Callback for status text */
    onStatusText: (text: string) => void;
}

// ============================================================================
// Constants
// ============================================================================

const STARTING_LIVES = 3;
const DAMAGE_PER_SECOND = 20; // Damage while on lava
const SAFE_ZONE_BONUS = 100; // Points for reaching a safe zone
const SURVIVAL_POINTS_PER_SECOND = 10;
const JUMP_COOLDOWN = 1500; // ms between jumps
const COUNTDOWN_SECONDS = 3;
const SAFE_SURFACE_TYPES: string[] = ['table', 'couch', 'custom'];
const LAVA_SURFACE_TYPES: string[] = ['floor'];

// ============================================================================
// Helper Functions
// ============================================================================

function isSafeSurface(surface: CollisionSurface): boolean {
    return SAFE_SURFACE_TYPES.includes(surface.type);
}

function isLavaSurface(surface: CollisionSurface): boolean {
    return LAVA_SURFACE_TYPES.includes(surface.type);
}

function getSurfaceTop(surface: CollisionSurface): number {
    return surface.boundingBox.max.y;
}

function isPositionOnSurface(position: THREE.Vector3, surface: CollisionSurface, tolerance: number = 0.5): boolean {
    const box = surface.boundingBox;
    return (
        position.x >= box.min.x - tolerance &&
        position.x <= box.max.x + tolerance &&
        position.z >= box.min.z - tolerance &&
        position.z <= box.max.z + tolerance &&
        Math.abs(position.y - getSurfaceTop(surface)) < tolerance
    );
}

function findNearestSafeSurface(
    position: THREE.Vector3,
    surfaces: CollisionSurface[],
    excludeCurrent?: CollisionSurface | null
): CollisionSurface | null {
    let nearest: CollisionSurface | null = null;
    let minDist = Infinity;

    for (const surface of surfaces) {
        if (!isSafeSurface(surface)) continue;
        if (excludeCurrent && surface.id === excludeCurrent.id) continue;

        const dist = position.distanceTo(surface.centroid);
        if (dist < minDist) {
            minDist = dist;
            nearest = surface;
        }
    }

    return nearest;
}

function getJumpTarget(surface: CollisionSurface, out?: THREE.Vector3): THREE.Vector3 {
    // Jump to center of surface, at surface height
    const target = out || _tempJumpTarget;
    return target.set(
        surface.centroid.x,
        getSurfaceTop(surface) + 0.1,
        surface.centroid.z
    );
}

// ============================================================================
// Lava Visual Effect Component
// ============================================================================

interface LavaEffectProps {
    surfaces: CollisionSurface[];
    intensity: number;
    active: boolean;
}

export function LavaEffect({ surfaces, intensity, active }: LavaEffectProps) {
    const timeRef = useRef(0);

    // Pre-compute filtered surfaces to avoid filtering every render
    const lavaSurfaces = useMemo(
        () => surfaces.filter(isLavaSurface),
        [surfaces]
    );

    // Animated lava shader
    const lavaMaterial = useMemo(() => {
        return new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uIntensity: { value: intensity },
                uColor1: { value: new THREE.Color('#ff4500') }, // Orange-red
                uColor2: { value: new THREE.Color('#ff0000') }, // Red
                uColor3: { value: new THREE.Color('#ffff00') }, // Yellow highlights
            },
            vertexShader: `
                varying vec2 vUv;
                varying vec3 vPosition;
                void main() {
                    vUv = uv;
                    vPosition = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float uTime;
                uniform float uIntensity;
                uniform vec3 uColor1;
                uniform vec3 uColor2;
                uniform vec3 uColor3;
                varying vec2 vUv;
                varying vec3 vPosition;

                // Simplex noise function
                vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
                vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
                vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

                float snoise(vec2 v) {
                    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                                       -0.577350269189626, 0.024390243902439);
                    vec2 i  = floor(v + dot(v, C.yy));
                    vec2 x0 = v -   i + dot(i, C.xx);
                    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
                    vec4 x12 = x0.xyxy + C.xxzz;
                    x12.xy -= i1;
                    i = mod289(i);
                    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0))
                                           + i.x + vec3(0.0, i1.x, 1.0));
                    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy),
                                           dot(x12.zw,x12.zw)), 0.0);
                    m = m*m; m = m*m;
                    vec3 x = 2.0 * fract(p * C.www) - 1.0;
                    vec3 h = abs(x) - 0.5;
                    vec3 ox = floor(x + 0.5);
                    vec3 a0 = x - ox;
                    m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
                    vec3 g;
                    g.x  = a0.x  * x0.x  + h.x  * x0.y;
                    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
                    return 130.0 * dot(m, g);
                }

                void main() {
                    vec2 uv = vUv * 3.0;

                    // Animated noise layers
                    float noise1 = snoise(uv + uTime * 0.1);
                    float noise2 = snoise(uv * 2.0 - uTime * 0.15) * 0.5;
                    float noise3 = snoise(uv * 4.0 + uTime * 0.2) * 0.25;

                    float combinedNoise = noise1 + noise2 + noise3;
                    combinedNoise = (combinedNoise + 1.0) * 0.5; // Normalize to 0-1

                    // Color mixing based on noise
                    vec3 color = mix(uColor1, uColor2, combinedNoise);

                    // Add bright yellow highlights for "hot spots"
                    float highlight = smoothstep(0.7, 0.9, combinedNoise);
                    color = mix(color, uColor3, highlight * 0.5);

                    // Pulsing glow
                    float pulse = sin(uTime * 2.0) * 0.1 + 0.9;

                    // Emissive-like effect
                    float glow = uIntensity * pulse;

                    gl_FragColor = vec4(color * glow, 0.8);
                }
            `,
            transparent: true,
            side: THREE.DoubleSide,
        });
    }, [intensity]);

    // Cleanup shader material on unmount
    useEffect(() => {
        return () => {
            lavaMaterial.dispose();
        };
    }, [lavaMaterial]);

    // Update shader time
    useFrame((_, delta) => {
        if (!active) return;
        timeRef.current += delta;
        lavaMaterial.uniforms.uTime.value = timeRef.current;
        lavaMaterial.uniforms.uIntensity.value = intensity;
    });

    // Pre-compute surface sizes for rendering
    const surfaceData = useMemo(() => {
        return lavaSurfaces.map(surface => {
            surface.boundingBox.getSize(_tempSize);
            return {
                id: surface.id,
                position: [surface.centroid.x, getSurfaceTop(surface) + 0.02, surface.centroid.z] as [number, number, number],
                size: [_tempSize.x, _tempSize.z] as [number, number],
            };
        });
    }, [lavaSurfaces]);

    if (!active) return null;

    return (
        <group>
            {surfaceData.map((data) => (
                <mesh
                    key={data.id}
                    position={data.position}
                    rotation={[-Math.PI / 2, 0, 0]}
                    material={lavaMaterial}
                >
                    <planeGeometry args={data.size} />
                </mesh>
            ))}
        </group>
    );
}

// ============================================================================
// Safe Zone Highlight Component
// ============================================================================

interface SafeZoneHighlightProps {
    surfaces: CollisionSurface[];
    active: boolean;
    targetSurface?: CollisionSurface | null;
}

export function SafeZoneHighlight({ surfaces, active, targetSurface }: SafeZoneHighlightProps) {
    const timeRef = useRef(0);
    const pulseRef = useRef(0.8);

    // Pre-compute filtered surfaces
    const safeSurfaces = useMemo(
        () => surfaces.filter(isSafeSurface),
        [surfaces]
    );

    // Pre-compute surface data to avoid allocations in render
    const surfaceData = useMemo(() => {
        return safeSurfaces.map(surface => {
            surface.boundingBox.getSize(_tempSize);
            const minDim = Math.min(_tempSize.x, _tempSize.z);
            return {
                id: surface.id,
                centroid: surface.centroid,
                top: getSurfaceTop(surface),
                sizeX: _tempSize.x,
                sizeZ: _tempSize.z,
                ringInner: minDim * 0.4,
                ringOuter: minDim * 0.45,
            };
        });
    }, [safeSurfaces]);

    useFrame((_, delta) => {
        if (!active) return;
        timeRef.current += delta;
        pulseRef.current = Math.sin(timeRef.current * 4) * 0.2 + 0.8;
    });

    if (!active) return null;

    const pulse = pulseRef.current;

    return (
        <group>
            {surfaceData.map((data) => {
                const isTarget = targetSurface?.id === data.id;

                return (
                    <group key={data.id}>
                        {/* Safe zone platform highlight */}
                        <mesh
                            position={[data.centroid.x, data.top + 0.03, data.centroid.z]}
                            rotation={[-Math.PI / 2, 0, 0]}
                        >
                            <planeGeometry args={[data.sizeX * 0.9, data.sizeZ * 0.9]} />
                            <meshBasicMaterial
                                color={isTarget ? '#00ff00' : '#22c55e'}
                                transparent
                                opacity={(isTarget ? 0.6 : 0.3) * pulse}
                            />
                        </mesh>

                        {/* Glowing border - reduced segments (16 instead of 32) */}
                        <mesh
                            position={[data.centroid.x, data.top + 0.04, data.centroid.z]}
                            rotation={[-Math.PI / 2, 0, 0]}
                        >
                            <ringGeometry args={[data.ringInner, data.ringOuter, 16]} />
                            <meshBasicMaterial
                                color={isTarget ? '#00ff00' : '#4ade80'}
                                transparent
                                opacity={0.8 * pulse}
                            />
                        </mesh>

                        {/* "SAFE" label */}
                        <Text
                            position={[data.centroid.x, data.top + 0.3, data.centroid.z]}
                            fontSize={0.15}
                            color={isTarget ? '#00ff00' : '#22c55e'}
                            anchorX="center"
                            anchorY="middle"
                            outlineWidth={0.01}
                            outlineColor="#000000"
                        >
                            {isTarget ? 'JUMP HERE!' : 'SAFE'}
                        </Text>
                    </group>
                );
            })}
        </group>
    );
}

// ============================================================================
// Game HUD Component
// ============================================================================

interface GameHUDProps {
    gameState: LavaGameState;
    position: THREE.Vector3;
}

export function GameHUD({ gameState, position }: GameHUDProps) {
    const { phase, score, lives, countdown, timeElapsed, isOnSafeSurface } = gameState;

    if (phase === 'inactive') return null;

    return (
        <group position={[position.x, position.y + 1, position.z]}>
            {/* Countdown */}
            {phase === 'starting' && (
                <Text
                    position={[0, 0.5, 0]}
                    fontSize={0.5}
                    color="#ff4500"
                    anchorX="center"
                    anchorY="middle"
                    outlineWidth={0.03}
                    outlineColor="#000000"
                >
                    {countdown > 0 ? countdown.toString() : 'GO!'}
                </Text>
            )}

            {/* Game stats */}
            {phase === 'playing' && (
                <>
                    <Text
                        position={[0, 0.4, 0]}
                        fontSize={0.12}
                        color="#ffffff"
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.01}
                        outlineColor="#000000"
                    >
                        {`Score: ${score}`}
                    </Text>
                    <Text
                        position={[0, 0.25, 0]}
                        fontSize={0.1}
                        color="#ff6b6b"
                        anchorX="center"
                        anchorY="middle"
                    >
                        {`${'❤️'.repeat(lives)}${'🖤'.repeat(STARTING_LIVES - lives)}`}
                    </Text>
                    <Text
                        position={[0, 0.1, 0]}
                        fontSize={0.08}
                        color={isOnSafeSurface ? '#22c55e' : '#ff4500'}
                        anchorX="center"
                        anchorY="middle"
                    >
                        {isOnSafeSurface ? '✓ SAFE!' : '🔥 LAVA!'}
                    </Text>
                </>
            )}

            {/* Game over */}
            {phase === 'gameOver' && (
                <>
                    <Text
                        position={[0, 0.4, 0]}
                        fontSize={0.2}
                        color={lives > 0 ? '#22c55e' : '#ff4500'}
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.02}
                        outlineColor="#000000"
                    >
                        {lives > 0 ? 'YOU WIN!' : 'GAME OVER'}
                    </Text>
                    <Text
                        position={[0, 0.2, 0]}
                        fontSize={0.12}
                        color="#ffffff"
                        anchorX="center"
                        anchorY="middle"
                    >
                        {`Final Score: ${score}`}
                    </Text>
                </>
            )}
        </group>
    );
}

// ============================================================================
// Main Game Hook
// ============================================================================

export function useFloorIsLavaGame(props: FloorIsLavaGameProps) {
    const { active, companionPosition, isJumping = false, onJumpTo, onEmotionChange, onGameEnd, onStatusText } = props;

    const gameStateRef = useRef<LavaGameState>({
        phase: 'inactive',
        score: 0,
        timeElapsed: 0,
        jumpsCompleted: 0,
        currentSurface: null,
        targetSurface: null,
        isOnSafeSurface: false,
        damageAccumulated: 0,
        lives: STARTING_LIVES,
        countdown: COUNTDOWN_SECONDS,
    });

    const lastJumpTime = useRef(0);
    const lastDamageTime = useRef(0);

    // Get surfaces from collision store
    const getActiveSurfaces = useCollisionStore((s) => s.getActiveSurfaces);
    const getSurfacesByType = useCollisionStore((s) => s.getSurfacesByType);

    // Start the game
    const startGame = useCallback(() => {
        const state = gameStateRef.current;

        // Validate there are safe surfaces to play the game
        const surfaces = getActiveSurfaces();
        const safeSurfaces = surfaces.filter(isSafeSurface);
        if (safeSurfaces.length === 0) {
            onStatusText('No safe zones found!');
            state.phase = 'inactive';
            return false;
        }

        state.phase = 'starting';
        state.score = 0;
        state.lives = STARTING_LIVES;
        state.countdown = COUNTDOWN_SECONDS;
        state.damageAccumulated = 0;
        state.jumpsCompleted = 0;
        state.timeElapsed = 0;
        onStatusText('🌋 FLOOR IS LAVA!');
        onEmotionChange('scared');
        return true;
    }, [onStatusText, onEmotionChange, getActiveSurfaces]);

    // End the game
    const endGame = useCallback((won: boolean) => {
        const state = gameStateRef.current;
        state.phase = 'gameOver';
        onGameEnd(state.score, won);
        onStatusText(won ? '🎉 YOU WIN!' : '💀 GAME OVER');
        onEmotionChange(won ? 'excited' : 'scared');
    }, [onGameEnd, onStatusText, onEmotionChange]);

    // Jump to a safe surface
    const jumpToSafeSurface = useCallback((surface: CollisionSurface) => {
        const state = gameStateRef.current;
        const now = Date.now();

        if (now - lastJumpTime.current < JUMP_COOLDOWN) return;

        // Clone the target position (so it's not reused by temp vector)
        const target = getJumpTarget(surface).clone();

        // Fixed jump height calculation - use absolute difference for proper arc
        const surfaceTop = getSurfaceTop(surface);
        const heightDiff = Math.abs(surfaceTop - companionPosition.y);
        const jumpHeight = Math.max(1.0, heightDiff + 0.8);

        onJumpTo(target, jumpHeight);
        state.targetSurface = surface;
        lastJumpTime.current = now;
        state.jumpsCompleted++;
        state.score += SAFE_ZONE_BONUS;
        onStatusText('🦘 JUMP!');
    }, [companionPosition, onJumpTo, onStatusText]);

    // Update game logic
    const updateGame = useCallback((delta: number) => {
        const state = gameStateRef.current;
        const surfaces = getActiveSurfaces();

        if (state.phase === 'inactive') return;

        // Countdown phase
        if (state.phase === 'starting') {
            state.countdown -= delta;
            if (state.countdown <= 0) {
                state.phase = 'playing';
                onStatusText('🔥 GO GO GO!');
                onEmotionChange('panic');
            }
            return;
        }

        if (state.phase !== 'playing') return;

        // Update time
        state.timeElapsed += delta;
        state.score += Math.floor(SURVIVAL_POINTS_PER_SECOND * delta);

        // Check if on safe surface
        const safeSurfaces = surfaces.filter(isSafeSurface);
        state.isOnSafeSurface = safeSurfaces.some(s =>
            isPositionOnSurface(companionPosition, s)
        );

        // Find current surface
        state.currentSurface = surfaces.find(s =>
            isPositionOnSurface(companionPosition, s)
        ) || null;

        // Handle damage on lava (but not while jumping - jumps are safe!)
        if (!state.isOnSafeSurface && !isJumping) {
            state.damageAccumulated += DAMAGE_PER_SECOND * delta;

            if (state.damageAccumulated >= 100) {
                state.damageAccumulated = 0;
                state.lives--;
                onStatusText('💔 OUCH!');
                onEmotionChange('panic');

                if (state.lives <= 0) {
                    endGame(false);
                    return;
                }
            }

            // Auto-jump to nearest safe surface if taking damage
            if (Date.now() - lastJumpTime.current > JUMP_COOLDOWN * 0.8) {
                const nearest = findNearestSafeSurface(companionPosition, surfaces, state.currentSurface);
                if (nearest) {
                    jumpToSafeSurface(nearest);
                }
            }
        } else if (state.isOnSafeSurface) {
            // On safe surface - relief!
            state.damageAccumulated = Math.max(0, state.damageAccumulated - 50 * delta);

            // Periodically jump to another surface for fun
            if (Date.now() - lastJumpTime.current > JUMP_COOLDOWN * 3) {
                const otherSafe = findNearestSafeSurface(companionPosition, surfaces, state.currentSurface);
                if (otherSafe && Math.random() < 0.3) {
                    jumpToSafeSurface(otherSafe);
                }
            }

            onEmotionChange('relief');
        }
    }, [companionPosition, isJumping, getActiveSurfaces, endGame, jumpToSafeSurface, onStatusText, onEmotionChange]);

    // Main frame update
    useFrame((_, delta) => {
        if (!active && gameStateRef.current.phase !== 'inactive') {
            gameStateRef.current.phase = 'inactive';
            return;
        }

        if (active && gameStateRef.current.phase === 'inactive') {
            startGame();
        }

        updateGame(delta);
    });

    return {
        gameState: gameStateRef.current,
        startGame,
        endGame,
        jumpToSafeSurface,
        surfaces: getActiveSurfaces(),
    };
}

// ============================================================================
// Export
// ============================================================================

export default useFloorIsLavaGame;

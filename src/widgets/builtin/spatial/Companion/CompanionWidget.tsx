/**
 * StickerNest - Companion Widget v3.0
 *
 * A 3D companion that wanders around the user's space.
 * Phase 1 Features:
 * - Head tracking (looks at user)
 * - Proximity reactions (gets excited when you approach)
 * - Full map exploration
 * - Basic emotion system
 *
 * Phase 2 Features:
 * - Surface detection (walks on detected floors)
 * - Follow mode (follows user on command)
 * - Obstacle avoidance (paths around widgets)
 * - Perching behavior (sits on tables/shelves)
 *
 * Phase 3 Features:
 * - Floor is Lava mini-game!
 * - Panic/relief emotions
 * - Jump arc animations between platforms
 * - Visual lava and safe zone effects
 */

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF, useAnimations, Text, Float } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { WidgetManifest } from '../../../../types/manifest';
import type { BuiltinWidget } from '../../types';
import { useCollisionStore } from '../../../../state/useCollisionStore';
import { useCanvasStore } from '../../../../state/useCanvasStore';
import {
    useFloorIsLavaGame,
    LavaEffect,
    SafeZoneHighlight,
    GameHUD,
    type LavaGamePhase,
} from './FloorIsLavaGame';
import { RobotChatPanel } from './RobotChatPanel';
import { useRobotAIStore } from '../../../../state/useRobotAIStore';

// ============================================================================
// Pre-allocated vectors for performance (avoid GC in render loops)
// ============================================================================
const _tempRobotWorldPos = new THREE.Vector3();
const _tempDirection = new THREE.Vector3();
const _tempUserPos2D = new THREE.Vector3();
const _tempRobotPos2D = new THREE.Vector3();
const _tempToUser = new THREE.Vector3();
const _tempToObstacle = new THREE.Vector3();
const _tempAvoidance = new THREE.Vector3();
const _tempNewTarget = new THREE.Vector3();
const _tempToCamera = new THREE.Vector3();

// ============================================================================
// Constants
// ============================================================================

const MODEL_URL = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/models/gltf/RobotExpressive/RobotExpressive.glb';

const ANIM_TRANSITION_TIME = 0.5;
const WALK_SPEED = 0.8;
const RUN_SPEED = 1.6;
const WANDER_RADIUS = 15; // meters - full map exploration!
const MIN_IDLE_TIME = 2000; // ms
const MAX_IDLE_TIME = 6000; // ms

// Proximity thresholds
const PROXIMITY_NEAR = 1.5; // meters - very close, gets excited
const PROXIMITY_MEDIUM = 4; // meters - notices user, becomes curious
const PROXIMITY_FAR = 8; // meters - might come investigate

// Follow mode
const FOLLOW_DISTANCE = 2.0; // meters - how close to stay to user
const FOLLOW_CATCH_UP_DISTANCE = 4.0; // meters - when to start running to catch up

// Head tracking
const HEAD_ROTATION_SPEED = 3; // radians per second
const MAX_HEAD_ROTATION_Y = Math.PI * 0.4; // 72 degrees left/right
const MAX_HEAD_ROTATION_X = Math.PI * 0.25; // 45 degrees up/down

// Obstacle avoidance
const OBSTACLE_DETECTION_RADIUS = 1.5; // meters
const OBSTACLE_AVOIDANCE_FORCE = 2.0;

// Perching
const PERCH_CHANCE = 0.15; // 15% chance to perch when finding a table
const PERCH_DURATION = 8000; // ms - how long to perch

// ============================================================================
// Types
// ============================================================================

export interface CompanionProps {
    /** Companion name */
    name?: string;
    /** Scale of the model */
    scale?: number;
    /** Whether the companion is active (moving) */
    active?: boolean;
    /** Home position to return to occasionally */
    homePosition?: [number, number, number];
    /** Enable follow mode by default */
    followMode?: boolean;
}

type CompanionState = 'Idle' | 'Walking' | 'Running' | 'Dance' | 'Wave' | 'Jump' | 'Yes' | 'No' | 'ThumbsUp' | 'Punch' | 'Sitting';

type EmotionState = 'idle' | 'curious' | 'happy' | 'excited' | 'panic' | 'relief' | 'scared';

type PersonalityMode = 'playful' | 'calm' | 'energetic' | 'shy';

interface CompanionInternalState {
    state: CompanionState;
    emotion: EmotionState;
    target: THREE.Vector3 | null;
    nextDecisionTime: number;
    lastUserDistance: number;
    isFollowingUser: boolean;
    hasSeenUserRecently: boolean;
    lastWaveTime: number;
    isPerching: boolean;
    perchEndTime: number;
    perchSurfaceY: number;
    // Lava game state
    isPlayingLavaGame: boolean;
    isJumping: boolean;
    jumpStartPos: THREE.Vector3 | null;
    jumpTargetPos: THREE.Vector3 | null;
    jumpProgress: number;
    jumpHeight: number;
    // Personality traits
    lastInteractionTime: number;
    idleStartTime: number;
    curiosityLevel: number;
    userStillTime: number;
    lastUserPosition: THREE.Vector3;
    // Catch game state
    isChasingBall: boolean;
    hasBall: boolean;
    throwBackTimer: number;
}

interface ObstacleInfo {
    position: THREE.Vector3;
    radius: number;
}

// ============================================================================
// Bouncy Ball Component
// ============================================================================

interface BallState {
    position: THREE.Vector3;
    velocity: THREE.Vector3;
    active: boolean;
    isBeingHeld: boolean;
    holder: 'user' | 'robot' | null;
}

interface BallProps {
    ballState: BallState;
    onBallUpdate: (state: BallState) => void;
    robotPosition: THREE.Vector3;
}

function BouncyBall({ ballState, onBallUpdate, robotPosition }: BallProps) {
    const ballRef = useRef<THREE.Mesh>(null);
    const trailPositions = useRef<THREE.Vector3[]>([]);

    useFrame((state, delta) => {
        if (!ballRef.current || !ballState.active || ballState.isBeingHeld) return;

        const newState = { ...ballState };
        const gravity = -9.8; // m/s^2
        const bounce = 0.7; // Energy retained after bounce
        const airResistance = 0.98;
        const groundY = 0.1; // Ball radius

        // Apply gravity
        newState.velocity.y += gravity * delta;

        // Apply air resistance
        newState.velocity.multiplyScalar(airResistance);

        // Update position
        newState.position.add(newState.velocity.clone().multiplyScalar(delta));

        // Ground collision
        if (newState.position.y <= groundY) {
            newState.position.y = groundY;
            newState.velocity.y = Math.abs(newState.velocity.y) * bounce;

            // Stop if moving too slowly
            if (Math.abs(newState.velocity.y) < 0.5) {
                newState.velocity.set(0, 0, 0);
            }
        }

        // Update trail
        trailPositions.current.push(newState.position.clone());
        if (trailPositions.current.length > 10) {
            trailPositions.current.shift();
        }

        ballRef.current.position.copy(newState.position);
        onBallUpdate(newState);
    });

    if (!ballState.active) return null;

    return (
        <group>
            <mesh ref={ballRef} position={ballState.position}>
                <sphereGeometry args={[0.1, 16, 16]} />
                <meshStandardMaterial
                    color="#ff6b35"
                    emissive="#ff6b35"
                    emissiveIntensity={0.3}
                    metalness={0.3}
                    roughness={0.4}
                />
            </mesh>

            {/* Glow effect */}
            <mesh position={ballState.position}>
                <sphereGeometry args={[0.15, 16, 16]} />
                <meshBasicMaterial
                    color="#ff6b35"
                    transparent
                    opacity={0.2}
                />
            </mesh>
        </group>
    );
}

// ============================================================================
// 3D Floating Menu Component
// ============================================================================

interface Menu3DButtonProps {
    position: [number, number, number];
    icon: string;
    label: string;
    onClick: () => void;
    active?: boolean;
    disabled?: boolean;
}

function Menu3DButton({ position, icon, label, onClick, active, disabled }: Menu3DButtonProps) {
    const [hovered, setHovered] = useState(false);
    const meshRef = useRef<THREE.Mesh>(null);

    const buttonColor = active ? '#667eea' : disabled ? '#555555' : '#f093fb';
    const scale = hovered && !disabled ? 1.1 : 1;

    return (
        <group position={position}>
            {/* Button background */}
            <mesh
                ref={meshRef}
                onClick={(e) => {
                    e.stopPropagation();
                    if (!disabled) onClick();
                }}
                onPointerEnter={(e) => {
                    e.stopPropagation();
                    if (!disabled) setHovered(true);
                }}
                onPointerLeave={(e) => {
                    e.stopPropagation();
                    setHovered(false);
                }}
                scale={[scale, scale, 1]}
            >
                <planeGeometry args={[0.8, 0.2]} />
                <meshStandardMaterial
                    color={buttonColor}
                    emissive={buttonColor}
                    emissiveIntensity={active ? 0.5 : 0.2}
                    opacity={disabled ? 0.5 : 0.95}
                    transparent
                />
            </mesh>

            {/* Icon text - larger for VR */}
            <Text
                position={[-0.30, 0, 0.01]}
                fontSize={0.10}
                anchorX="center"
                anchorY="middle"
                color="white"
            >
                {icon}
            </Text>

            {/* Label text - larger for VR readability */}
            <Text
                position={[0.05, 0, 0.01]}
                fontSize={0.06}
                anchorX="left"
                anchorY="middle"
                color="white"
                maxWidth={0.5}
            >
                {label}
            </Text>

            {/* Highlight border for active */}
            {active && (
                <mesh position={[0, 0, -0.001]}>
                    <planeGeometry args={[0.82, 0.22]} />
                    <meshBasicMaterial color="white" opacity={0.3} transparent />
                </mesh>
            )}
        </group>
    );
}

interface FloatingMenu3DProps {
    position: [number, number, number];
    onFollowToggle: () => void;
    onLavaGame: () => void;
    onTrick: () => void;
    onDance: () => void;
    onHighFive: () => void;
    onFetch: () => void;
    onPersonalityToggle: () => void;
    onPlayCatch: () => void;
    onChat: () => void;
    isFollowing: boolean;
    isLavaActive: boolean;
    isCatchActive: boolean;
    isChatOpen: boolean;
    personalityMode: PersonalityMode;
}

function FloatingMenu3D({
    position,
    onFollowToggle,
    onLavaGame,
    onTrick,
    onDance,
    onHighFive,
    onFetch,
    onPersonalityToggle,
    onPlayCatch,
    onChat,
    isFollowing,
    isLavaActive,
    isCatchActive,
    isChatOpen,
    personalityMode,
}: FloatingMenu3DProps) {
    const [expanded, setExpanded] = useState(true);
    const [toggleHovered, setToggleHovered] = useState(false);

    const getPersonalityIcon = () => {
        switch (personalityMode) {
            case 'playful': return '🎉';
            case 'calm': return '😌';
            case 'energetic': return '⚡';
            case 'shy': return '🙈';
        }
    };

    const getPersonalityLabel = () => {
        return personalityMode.charAt(0).toUpperCase() + personalityMode.slice(1);
    };

    return (
        <group position={position}>
            {/* Background panel when expanded */}
            {expanded && (
                <mesh position={[0, 0, -0.01]}>
                    <planeGeometry args={[0.7, 1.5]} />
                    <meshStandardMaterial
                        color="#000000"
                        opacity={0.85}
                        transparent
                    />
                </mesh>
            )}

            {/* Toggle button - larger for VR */}
            <group position={[0, 0.9, 0]}>
                <mesh
                    onClick={(e) => {
                        e.stopPropagation();
                        setExpanded(!expanded);
                    }}
                    onPointerEnter={(e) => {
                        e.stopPropagation();
                        setToggleHovered(true);
                    }}
                    onPointerLeave={(e) => {
                        e.stopPropagation();
                        setToggleHovered(false);
                    }}
                    scale={toggleHovered ? 1.1 : 1}
                >
                    <circleGeometry args={[0.12, 32]} />
                    <meshStandardMaterial
                        color="#667eea"
                        emissive="#667eea"
                        emissiveIntensity={0.5}
                    />
                </mesh>
                <Text
                    position={[0, 0, 0.01]}
                    fontSize={0.10}
                    anchorX="center"
                    anchorY="middle"
                    color="white"
                >
                    {expanded ? '✕' : '☰'}
                </Text>
            </group>

            {/* Menu buttons */}
            {expanded && (
                <>
                    {/* AI Chat - featured at top */}
                    <Menu3DButton
                        position={[0, 0.5, 0]}
                        icon="💬"
                        label={isChatOpen ? 'Close Chat' : 'Chat (AI)'}
                        onClick={onChat}
                        active={isChatOpen}
                    />

                    <Menu3DButton
                        position={[0, 0.32, 0]}
                        icon="🔗"
                        label={isFollowing ? 'Stop Follow' : 'Follow Me'}
                        onClick={onFollowToggle}
                        active={isFollowing}
                    />
                    <Menu3DButton
                        position={[0, 0.14, 0]}
                        icon="🌋"
                        label={isLavaActive ? 'End Lava' : 'Floor is Lava'}
                        onClick={onLavaGame}
                        active={isLavaActive}
                    />
                    <Menu3DButton
                        position={[0, -0.04, 0]}
                        icon="🎪"
                        label="Do a Trick"
                        onClick={onTrick}
                    />
                    <Menu3DButton
                        position={[0, -0.22, 0]}
                        icon="💃"
                        label="Dance"
                        onClick={onDance}
                    />
                    <Menu3DButton
                        position={[0, -0.40, 0]}
                        icon="✋"
                        label="High Five"
                        onClick={onHighFive}
                    />
                    <Menu3DButton
                        position={[0, -0.58, 0]}
                        icon="🎾"
                        label="Fetch"
                        onClick={onFetch}
                    />
                    <Menu3DButton
                        position={[0, -0.76, 0]}
                        icon="⚾"
                        label={isCatchActive ? 'Stop Catch' : 'Play Catch'}
                        onClick={onPlayCatch}
                        active={isCatchActive}
                    />

                    {/* Divider line */}
                    <mesh position={[0, -0.86, 0]}>
                        <planeGeometry args={[0.6, 0.005]} />
                        <meshBasicMaterial color="white" opacity={0.3} transparent />
                    </mesh>

                    <Menu3DButton
                        position={[0, -1.0, 0]}
                        icon={getPersonalityIcon()}
                        label={`Mood: ${getPersonalityLabel()}`}
                        onClick={onPersonalityToggle}
                    />
                </>
            )}
        </group>
    );
}

// ============================================================================
// Helper Functions
// ============================================================================

function getRandomPointInArea(minX: number, maxX: number, minZ: number, maxZ: number): THREE.Vector3 {
    return new THREE.Vector3(
        minX + Math.random() * (maxX - minX),
        0,
        minZ + Math.random() * (maxZ - minZ)
    );
}

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

function lerpAngle(current: number, target: number, t: number): number {
    let diff = target - current;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * t;
}

function getFloorYAtPosition(
    position: THREE.Vector3,
    floorSurfaces: Array<{ centroid: THREE.Vector3; boundingBox: THREE.Box3 }>
): number {
    // Find the floor surface at this XZ position
    for (const surface of floorSurfaces) {
        const box = surface.boundingBox;
        if (
            position.x >= box.min.x && position.x <= box.max.x &&
            position.z >= box.min.z && position.z <= box.max.z
        ) {
            return surface.centroid.y;
        }
    }
    return 0; // Default to y=0 if no floor found
}

// ============================================================================
// Companion Component
// ============================================================================

export function Companion3D({
    name = 'Robo-Friend',
    scale = 0.3,
    active = true,
    homePosition = [0, 0, 0],
    followMode: initialFollowMode = false,
}: CompanionProps) {
    const group = useRef<THREE.Group>(null);
    const headBone = useRef<THREE.Bone | null>(null);
    const { camera, scene } = useThree();

    const { scene: gltfScene, animations } = useGLTF(MODEL_URL);
    // Clone scene using SkeletonUtils to properly handle skinned meshes
    const clone = useMemo(() => SkeletonUtils.clone(gltfScene), [gltfScene]);
    const { actions } = useAnimations(animations, group as any);

    // State
    const [currentState, setCurrentState] = useState<CompanionState>('Idle');
    const [emotion, setEmotion] = useState<EmotionState>('idle');
    const [statusText, setStatusText] = useState<string>('');
    const [followMode, setFollowMode] = useState(initialFollowMode);
    const [lavaGameActive, setLavaGameActive] = useState(false);
    const [personalityMode, setPersonalityMode] = useState<PersonalityMode>('playful');
    const [catchGameActive, setCatchGameActive] = useState(false);
    const [ballState, setBallState] = useState<BallState>({
        position: new THREE.Vector3(0, 0.1, 0),
        velocity: new THREE.Vector3(0, 0, 0),
        active: false,
        isBeingHeld: false,
        holder: null,
    });
    const [chatPanelOpen, setChatPanelOpen] = useState(false);

    // AI Store for personality sync
    const setAIPersonality = useRobotAIStore((state) => state.setPersonality);
    const setAIRobotName = useRobotAIStore((state) => state.setRobotName);

    // Sync personality with AI store
    useEffect(() => {
        setAIPersonality(personalityMode);
        setAIRobotName(name);
    }, [personalityMode, name, setAIPersonality, setAIRobotName]);

    // Access collision surfaces
    const getSurfacesByType = useCollisionStore((state) => state.getSurfacesByType);
    const getActiveSurfaces = useCollisionStore((state) => state.getActiveSurfaces);

    // Access widgets for obstacle avoidance - with defensive check for hydration
    const widgets = useCanvasStore((state) => state?.widgets ?? new Map());

    // Refs for state without re-rendering loop
    const stateRef = useRef<CompanionInternalState>({
        state: 'Idle',
        emotion: 'idle',
        target: null,
        nextDecisionTime: 0,
        lastUserDistance: Infinity,
        isFollowingUser: initialFollowMode,
        hasSeenUserRecently: false,
        lastWaveTime: 0,
        isPerching: false,
        perchEndTime: 0,
        perchSurfaceY: 0,
        // Lava game
        isPlayingLavaGame: false,
        isJumping: false,
        jumpStartPos: null,
        jumpTargetPos: null,
        jumpProgress: 0,
        jumpHeight: 1.5,
        // Personality
        lastInteractionTime: 0,
        idleStartTime: 0,
        curiosityLevel: 0,
        userStillTime: 0,
        lastUserPosition: new THREE.Vector3(),
        // Catch game
        isChasingBall: false,
        hasBall: false,
        throwBackTimer: 0,
    });

    // Message cooldown and variety tracking to prevent spam
    const lastMessageTime = useRef(0);
    const recentMessages = useRef<string[]>([]);
    const MAX_RECENT_MESSAGES = 5;

    // Get a varied message, avoiding recently used ones
    const getVariedMessage = useCallback((messages: string[], minCooldown = 1500): string | null => {
        const now = Date.now();
        if (now - lastMessageTime.current < minCooldown) {
            return null; // Still on cooldown
        }

        // Filter out recently used messages if possible
        const availableMessages = messages.filter(m => !recentMessages.current.includes(m));
        const pool = availableMessages.length > 0 ? availableMessages : messages;

        const selected = pool[Math.floor(Math.random() * pool.length)];

        // Track this message
        recentMessages.current.push(selected);
        if (recentMessages.current.length > MAX_RECENT_MESSAGES) {
            recentMessages.current.shift();
        }
        lastMessageTime.current = now;

        return selected;
    }, []);

    // Personality-specific message pools
    const messagesByPersonality = useMemo(() => ({
        greetings: {
            playful: ['Hey hey! 👋', 'Hiii! ✨', 'Yooo!', 'Hi hi hi!', '*bounces*', 'Heya!', 'Ooh hi!'],
            calm: ['Hello there', 'Hi :)', 'Hey', 'Greetings', '*nods*', 'Hello~'],
            energetic: ['HI!!!', 'HELLO!', 'HEY! 🎉', 'HIYA!', '*zooms over*', 'HEYO!'],
            shy: ['H-hi...', 'Oh, hello', '*waves timidly*', 'Um, hi', '...hi', '*peeks*'],
        },
        reactions: {
            playful: ['Wheee!', 'Yay! 🎉', 'Woohoo!', '*happy spin*', 'Fun!', 'Hehe!', '✨✨✨'],
            calm: ['Nice :)', 'Okay~', 'Sure', '*content*', 'Alright', 'Mm'],
            energetic: ['YEAH!', 'AWESOME!', 'LET\'S GO!', '🔥🔥🔥', 'WOOOO!', 'YES!!!'],
            shy: ['Oh!', '*blush*', 'R-really?', 'Eep!', '*hides*', 'Um okay'],
        },
        idle: {
            playful: ['*hums*', 'La la la~', '*looks around*', 'Doo dee doo', '*wiggles*', 'Bored...'],
            calm: ['...', '*relaxing*', 'Peaceful', '*stretches*', 'Hmm', '*sighs contentedly*'],
            energetic: ['*taps foot*', 'SO BORED', '*jumps in place*', 'Do something!', '*restless*'],
            shy: ['*fidgets*', '...', '*glances around*', '*quiet*', '*twiddling*'],
        },
        curious: {
            playful: ['Ooh what\'s that? 👀', 'Interesting!', 'Gonna check it out!', '*sniff sniff*'],
            calm: ['Hmm, curious...', 'Let me see...', 'What\'s this?', '*examines*'],
            energetic: ['WHAT IS IT?!', 'GOTTA SEE!', '*rushes over*', 'EXPLORING!'],
            shy: ['W-what\'s that?', '*cautious approach*', 'Is it safe?', '*peeks*'],
        },
        followStart: {
            playful: ['Following you! 🏃', 'Wait for me!', 'Coming!', 'Adventure time!'],
            calm: ['I\'ll follow', 'Coming along', 'Right behind you', 'Lead the way'],
            energetic: ['FOLLOWING!!!', 'LET\'S GO TOGETHER!', 'RUNNING!', 'WHEEE!'],
            shy: ['O-okay, following...', 'I\'ll stay close', '*follows quietly*'],
        },
        thankYou: {
            playful: ['Thanks! 🎁', 'Yay thanks!', 'You\'re the best!', '*happy dance*'],
            calm: ['Thank you', 'Appreciated', 'Thanks :)', '*grateful nod*'],
            energetic: ['THANK YOUUU!', 'AMAZING!', 'YOU\'RE AWESOME!', '💖💖💖'],
            shy: ['T-thanks...', 'Thank you...', '*appreciative*', '*small smile*'],
        },
        ballCatch: {
            playful: ['Got it! ⚾', 'Nice throw!', 'Catch!', '*catches dramatically*', 'Woohoo!'],
            calm: ['Caught it', 'Got it', '*catches*', 'Here we go'],
            energetic: ['I GOT IT!!!', 'YESSSS!', 'AMAZING CATCH!', 'WOOO!'],
            shy: ['I-I caught it!', 'Got it...', '*catches nervously*', 'Phew'],
        },
    }), []);

    // Head tracking target rotation
    const headTargetRotation = useRef({ x: 0, y: 0 });
    const currentHeadRotation = useRef({ x: 0, y: 0 });

    // Find head bone after clone is created
    useEffect(() => {
        if (!clone) return;

        clone.traverse((child) => {
            if (child instanceof THREE.Bone) {
                const boneName = child.name.toLowerCase();
                if (boneName.includes('head') && !boneName.includes('headtop')) {
                    headBone.current = child;
                }
            }
        });
    }, [clone]);

    // Memory cleanup - dispose cloned scene on unmount
    useEffect(() => {
        return () => {
            if (clone) {
                clone.traverse((child) => {
                    if (child instanceof THREE.Mesh) {
                        child.geometry?.dispose();
                        if (Array.isArray(child.material)) {
                            child.material.forEach(m => m.dispose());
                        } else if (child.material) {
                            child.material.dispose();
                        }
                    }
                });
            }
        };
    }, [clone]);

    // Initialize animations
    useEffect(() => {
        if (actions['Idle']) {
            actions['Idle'].reset().fadeIn(0.5).play();
        }
        return () => {
            Object.keys(actions).forEach(key => actions[key]?.fadeOut(0.5));
        };
    }, [actions]);

    // Handle animation state changes
    useEffect(() => {
        const currentAction = actions[currentState];
        const prevState = stateRef.current.state;
        const prevAction = actions[prevState];

        if (prevState !== currentState) {
            if (prevAction) prevAction.fadeOut(ANIM_TRANSITION_TIME);
            if (currentAction) {
                currentAction.reset().fadeIn(ANIM_TRANSITION_TIME).play();
            }
            stateRef.current.state = currentState;
        }
    }, [currentState, actions]);

    // Update follow mode ref when prop changes
    useEffect(() => {
        stateRef.current.isFollowingUser = followMode;
    }, [followMode]);

    // Get emotion color for name tag
    const getEmotionColor = useCallback(() => {
        switch (emotion) {
            case 'excited': return '#ff6b6b';
            case 'happy': return '#4ecdc4';
            case 'curious': return '#ffe66d';
            case 'panic': return '#ff4500'; // Orange-red for panic
            case 'relief': return '#22c55e'; // Green for relief
            case 'scared': return '#ff0000'; // Red for scared
            default: return '#ffffff';
        }
    }, [emotion]);

    // Lava game callbacks
    const handleLavaJump = useCallback((target: THREE.Vector3, height: number) => {
        const current = stateRef.current;
        if (!group.current) return;

        current.isJumping = true;
        current.jumpStartPos = group.current.position.clone();
        current.jumpTargetPos = target.clone();
        current.jumpProgress = 0;
        current.jumpHeight = height;
        setCurrentState('Jump');
    }, []);

    const handleLavaEmotionChange = useCallback((newEmotion: 'panic' | 'relief' | 'excited' | 'scared') => {
        setEmotion(newEmotion);
        stateRef.current.emotion = newEmotion;
    }, []);

    const handleLavaGameEnd = useCallback((score: number, survived: boolean) => {
        stateRef.current.isPlayingLavaGame = false;
        setLavaGameActive(false);
        setEmotion(survived ? 'excited' : 'idle');
        setStatusText(survived ? `🎉 Score: ${score}!` : `💀 Score: ${score}`);
        setTimeout(() => setStatusText(''), 3000);
    }, []);

    const handleLavaStatusText = useCallback((text: string) => {
        setStatusText(text);
        if (text) setTimeout(() => setStatusText(''), 2000);
    }, []);

    // Floor is Lava game hook
    const { gameState, surfaces } = useFloorIsLavaGame({
        active: lavaGameActive,
        companionPosition: group.current?.position || new THREE.Vector3(),
        isJumping: stateRef.current.isJumping,
        onJumpTo: handleLavaJump,
        onEmotionChange: handleLavaEmotionChange,
        onGameEnd: handleLavaGameEnd,
        onStatusText: handleLavaStatusText,
    });

    // Get obstacles from widgets
    const getObstacles = useCallback((): ObstacleInfo[] => {
        const obstacles: ObstacleInfo[] = [];

        widgets.forEach((widget) => {
            if (widget.position) {
                // Convert 2D canvas position to 3D (assuming some mapping)
                // For now, we'll use a simple heuristic
                obstacles.push({
                    position: new THREE.Vector3(
                        (widget.position.x - 500) / 100, // Convert from canvas coords
                        0,
                        (widget.position.y - 500) / 100
                    ),
                    radius: 0.5, // Default obstacle radius
                });
            }
        });

        return obstacles;
    }, [widgets]);

    // Calculate avoidance steering (uses pre-allocated vectors for performance)
    const calculateAvoidance = useCallback((
        robotPos: THREE.Vector3,
        targetDir: THREE.Vector3,
        obstacles: ObstacleInfo[]
    ): THREE.Vector3 => {
        _tempAvoidance.set(0, 0, 0);

        for (const obstacle of obstacles) {
            _tempToObstacle.subVectors(obstacle.position, robotPos);
            _tempToObstacle.y = 0;
            const distance = _tempToObstacle.length();

            if (distance < OBSTACLE_DETECTION_RADIUS + obstacle.radius) {
                // Push away from obstacle
                const pushStrength = 1 - (distance / (OBSTACLE_DETECTION_RADIUS + obstacle.radius));
                _tempToObstacle.normalize().multiplyScalar(-pushStrength * OBSTACLE_AVOIDANCE_FORCE);
                _tempAvoidance.add(_tempToObstacle);
            }
        }

        return _tempAvoidance;
    }, []);

    // Main Logic Loop
    useFrame((state, delta) => {
        if (!group.current || !active) return;

        const now = state.clock.elapsedTime * 1000;
        const current = stateRef.current;
        const robotPos = group.current.position;
        // Use pre-allocated vector for world position
        group.current.getWorldPosition(_tempRobotWorldPos);
        const robotWorldPos = _tempRobotWorldPos;

        // Get surfaces and obstacles
        const floorSurfaces = getSurfacesByType('floor');
        const tableSurfaces = getSurfacesByType('table');
        const obstacles = getObstacles();

        // ====================================================================
        // LAVA GAME JUMP ANIMATION
        // ====================================================================
        if (current.isJumping && current.jumpStartPos && current.jumpTargetPos) {
            current.jumpProgress += delta * 2; // Jump takes ~0.5 seconds

            if (current.jumpProgress >= 1) {
                // Landing
                current.isJumping = false;
                robotPos.copy(current.jumpTargetPos);
                current.jumpStartPos = null;
                current.jumpTargetPos = null;
                setCurrentState('Idle');
            } else {
                // Parabolic arc
                const t = current.jumpProgress;
                const startPos = current.jumpStartPos;
                const endPos = current.jumpTargetPos;

                // Horizontal interpolation
                robotPos.x = THREE.MathUtils.lerp(startPos.x, endPos.x, t);
                robotPos.z = THREE.MathUtils.lerp(startPos.z, endPos.z, t);

                // Vertical parabolic arc: y = -4h(t-0.5)^2 + h + base
                const baseY = THREE.MathUtils.lerp(startPos.y, endPos.y, t);
                const arcHeight = current.jumpHeight * (-4 * Math.pow(t - 0.5, 2) + 1);
                robotPos.y = baseY + arcHeight;

                // Face the target (use pre-allocated vector)
                _tempDirection.subVectors(endPos, startPos);
                const targetAngle = Math.atan2(_tempDirection.x, _tempDirection.z);
                group.current.rotation.y = targetAngle;
            }
            return; // Skip other movement while jumping
        }

        // ====================================================================
        // PERCHING - If perching, stay put until timer ends
        // ====================================================================
        if (current.isPerching) {
            if (now > current.perchEndTime) {
                // Done perching, jump down
                current.isPerching = false;
                setCurrentState('Jump');
                current.nextDecisionTime = now + 1500;
                const jumpDownMessages = {
                    playful: ['Wheee!', '*jumps*', 'Down I go!', 'Boing!'],
                    calm: ['*hops down*', 'Okay', 'Time to move', '*stretches*'],
                    energetic: ['JUMP!', 'WHEEE!', 'YEEHAW!', '*leaps*'],
                    shy: ['*careful jump*', 'Eep', '*hops*', '...'],
                };
                const jumpMsg = getVariedMessage(jumpDownMessages[personalityMode], 0);
                if (jumpMsg) {
                    setStatusText(jumpMsg);
                    setTimeout(() => setStatusText(''), 1500);
                }
            }
            // Stay at perch height
            robotPos.y = current.perchSurfaceY;
            // Still do head tracking while perching
        }

        // ====================================================================
        // FLOOR DETECTION - Adjust Y to floor surface (skip during lava game)
        // ====================================================================
        if (!current.isPerching && !current.isPlayingLavaGame && floorSurfaces.length > 0) {
            const floorY = getFloorYAtPosition(robotWorldPos, floorSurfaces);
            robotPos.y = THREE.MathUtils.lerp(robotPos.y, floorY, 5 * delta);
        }

        // ====================================================================
        // HEAD TRACKING - Look at user (optimized to avoid allocations)
        // ====================================================================
        if (headBone.current) {
            // Use pre-allocated vector for camera direction
            _tempToCamera.copy(camera.position).sub(robotWorldPos);
            // Apply inverse robot rotation in-place
            const robotQuat = group.current.quaternion;
            _tempToCamera.applyQuaternion(
                _tempToCamera.set(
                    _tempToCamera.x * robotQuat.w + _tempToCamera.z * robotQuat.y - _tempToCamera.y * robotQuat.z,
                    _tempToCamera.y * robotQuat.w + _tempToCamera.x * robotQuat.z - _tempToCamera.z * robotQuat.x,
                    _tempToCamera.z * robotQuat.w + _tempToCamera.y * robotQuat.x - _tempToCamera.x * robotQuat.y
                ).set(
                    camera.position.x - robotWorldPos.x,
                    camera.position.y - robotWorldPos.y,
                    camera.position.z - robotWorldPos.z
                )
            );
            // Simplified: just compute relative direction
            const dx = camera.position.x - robotWorldPos.x;
            const dy = camera.position.y - robotWorldPos.y;
            const dz = camera.position.z - robotWorldPos.z;
            // Apply inverse rotation manually to avoid quaternion clone
            const qx = -robotQuat.x, qy = -robotQuat.y, qz = -robotQuat.z, qw = robotQuat.w;
            const ix = qw * dx + qy * dz - qz * dy;
            const iy = qw * dy + qz * dx - qx * dz;
            const iz = qw * dz + qx * dy - qy * dx;
            const iw = -qx * dx - qy * dy - qz * dz;
            const localX = ix * qw + iw * -qx + iy * -qz - iz * -qy;
            const localY = iy * qw + iw * -qy + iz * -qx - ix * -qz;
            const localZ = iz * qw + iw * -qz + ix * -qy - iy * -qx;

            const targetY = Math.atan2(localX, localZ);
            const horizontalDist = Math.sqrt(localX * localX + localZ * localZ);
            const targetX = -Math.atan2(localY - 1.5 / scale, horizontalDist);

            headTargetRotation.current.y = clamp(targetY, -MAX_HEAD_ROTATION_Y, MAX_HEAD_ROTATION_Y);
            headTargetRotation.current.x = clamp(targetX, -MAX_HEAD_ROTATION_X, MAX_HEAD_ROTATION_X);

            const t = 1 - Math.exp(-HEAD_ROTATION_SPEED * delta);
            currentHeadRotation.current.x = lerpAngle(currentHeadRotation.current.x, headTargetRotation.current.x, t);
            currentHeadRotation.current.y = lerpAngle(currentHeadRotation.current.y, headTargetRotation.current.y, t);

            headBone.current.rotation.x = currentHeadRotation.current.x;
            headBone.current.rotation.y = currentHeadRotation.current.y;
        }

        // ====================================================================
        // PROXIMITY DETECTION
        // ====================================================================
        const userDistance = robotWorldPos.distanceTo(camera.position);
        const wasNear = current.lastUserDistance < PROXIMITY_MEDIUM;
        const isNear = userDistance < PROXIMITY_MEDIUM;
        const isVeryNear = userDistance < PROXIMITY_NEAR;

        current.lastUserDistance = userDistance;

        // User just approached!
        if (!wasNear && isNear && !current.isPerching) {
            current.hasSeenUserRecently = true;
            if (now - current.lastWaveTime > 10000) {
                setCurrentState('Wave');
                current.lastWaveTime = now;
                current.nextDecisionTime = now + 2500;
                setEmotion('happy');
                // Use varied personality-specific greetings
                const greeting = getVariedMessage(messagesByPersonality.greetings[personalityMode], 0);
                if (greeting) {
                    setStatusText(greeting);
                    setTimeout(() => setStatusText(''), 2500);
                }
            }
        }

        // Update emotion
        if (isVeryNear) {
            if (current.emotion !== 'excited') {
                setEmotion('excited');
                current.emotion = 'excited';
            }
        } else if (isNear) {
            if (current.emotion !== 'happy') {
                setEmotion('happy');
                current.emotion = 'happy';
            }
        } else if (userDistance < PROXIMITY_FAR) {
            if (current.emotion !== 'curious') {
                setEmotion('curious');
                current.emotion = 'curious';
            }
        } else {
            if (current.emotion !== 'idle') {
                setEmotion('idle');
                current.emotion = 'idle';
            }
        }

        // ====================================================================
        // SPONTANEOUS PERSONALITY BEHAVIORS
        // ====================================================================

        // Track user movement
        const userMoved = current.lastUserPosition.distanceTo(camera.position) > 0.5;
        if (userMoved) {
            current.lastUserPosition.copy(camera.position);
            current.userStillTime = 0;
        } else {
            current.userStillTime += delta;
        }

        // Curiosity: If user stands still near robot, robot gets curious
        if (!current.isFollowingUser && !current.isPerching && current.userStillTime > 5 &&
            userDistance < PROXIMITY_MEDIUM && current.state === 'Idle') {
            if (Math.random() < 0.1) {
                setCurrentState('Wave');
                const curiousMessages = {
                    playful: ['You ok? 🤔', 'Whatcha doing?', 'Bored?', '*tilts head*', 'Hello~?'],
                    calm: ['Everything alright?', 'You ok?', '*patient look*', 'Hmm?'],
                    energetic: ['HEY! You ok?!', 'WHAT\'S UP?', 'DO SOMETHING!', '*pokes*'],
                    shy: ['U-um, you ok?', '*worried look*', '...?', '*fidgets*'],
                };
                const msg = getVariedMessage(curiousMessages[personalityMode], 3000);
                if (msg) {
                    setStatusText(msg);
                    setTimeout(() => setStatusText(''), 2500);
                }
                current.nextDecisionTime = now + 2500;
                current.userStillTime = 0;
            }
        }

        // Boredom: If idle for too long, do something fun (affected by personality)
        if (current.state === 'Idle' && !current.isPerching) {
            const idleDuration = now - current.idleStartTime;
            const boredomThreshold = personalityMode === 'energetic' ? 8000 :
                                     personalityMode === 'playful' ? 12000 :
                                     personalityMode === 'calm' ? 25000 : 20000; // shy

            if (idleDuration > boredomThreshold) {
                const boredomActions: CompanionState[] =
                    personalityMode === 'energetic' ? ['Dance', 'Jump', 'Jump', 'Dance'] :
                    personalityMode === 'playful' ? ['Dance', 'Jump', 'ThumbsUp', 'Wave'] :
                    personalityMode === 'calm' ? ['Wave', 'ThumbsUp'] :
                    ['Wave']; // shy

                setCurrentState(boredomActions[Math.floor(Math.random() * boredomActions.length)]);
                // Use varied idle messages instead of generic "~"
                const idleMsg = getVariedMessage(messagesByPersonality.idle[personalityMode], 5000);
                if (idleMsg) {
                    setStatusText(idleMsg);
                    setTimeout(() => setStatusText(''), 2000);
                }
                current.nextDecisionTime = now + 3000;
                current.idleStartTime = now;
            }
        } else if (current.state === 'Idle') {
            current.idleStartTime = now;
        }

        // Peek-a-boo: If user is very close and robot is excited, occasionally play peek-a-boo
        // Playful and energetic robots do this more often
        const peekabooChance = personalityMode === 'playful' ? 0.02 :
                               personalityMode === 'energetic' ? 0.015 :
                               personalityMode === 'calm' ? 0.005 : 0.002; // shy

        if (isVeryNear && current.emotion === 'excited' && !current.isPerching &&
            current.state === 'Idle' && Math.random() < peekabooChance) {
            setCurrentState('Punch');
            setStatusText(personalityMode === 'shy' ? 'h-hi!' : 'Peek-a-boo!');
            setTimeout(() => setStatusText(''), 1500);
            current.nextDecisionTime = now + 2000;
        }

        // Celebrate interactions: Track last interaction time
        if (current.state !== 'Idle' && current.state !== 'Walking' && current.state !== 'Running') {
            current.lastInteractionTime = now;
        }

        // Gratitude: After being idle for a while following an interaction, show appreciation
        if (current.state === 'Idle' && !current.isPerching &&
            now - current.lastInteractionTime > 8000 &&
            now - current.lastInteractionTime < 10000 &&
            isNear) {
            if (Math.random() < 0.3) {
                setCurrentState('ThumbsUp');
                setStatusText('Thanks! :)');
                setTimeout(() => setStatusText(''), 2000);
                current.nextDecisionTime = now + 2500;
                current.lastInteractionTime = 0; // Reset to avoid repeating
            }
        }

        // ====================================================================
        // CATCH GAME - Ball chasing and catching
        // ====================================================================
        if (catchGameActive && current.isChasingBall && !current.hasBall &&
            ballState.active && !ballState.isBeingHeld) {
            // Chase the ball!
            const ballPos2D = new THREE.Vector3(ballState.position.x, 0, ballState.position.z);
            _tempRobotPos2D.set(robotPos.x, 0, robotPos.z);
            const distToBall = _tempRobotPos2D.distanceTo(ballPos2D);

            // Check if caught the ball
            if (distToBall < 0.4) {
                // Caught it!
                current.hasBall = true;
                current.isChasingBall = false;
                current.throwBackTimer = now + 2000; // Wait 2 seconds before throwing back

                setBallState(prev => ({
                    ...prev,
                    isBeingHeld: true,
                    holder: 'robot',
                    position: robotPos.clone().add(new THREE.Vector3(0, 1, 0)),
                    velocity: new THREE.Vector3(0, 0, 0),
                }));

                setCurrentState('ThumbsUp');
                const catchMsg = getVariedMessage(messagesByPersonality.ballCatch[personalityMode], 0);
                if (catchMsg) {
                    setStatusText(catchMsg);
                    setTimeout(() => setStatusText(''), 2000);
                }
                setEmotion('excited');
                current.nextDecisionTime = now + 2500;
            } else {
                // Move toward ball
                current.target = ballPos2D;
                if (distToBall > 3) {
                    if (current.state !== 'Running') setCurrentState('Running');
                } else {
                    if (current.state !== 'Walking') setCurrentState('Walking');
                }
            }
        }

        // If robot has ball, throw it back after delay
        if (catchGameActive && current.hasBall && now > current.throwBackTimer) {
            handleThrowBall();
        }

        // If ball is being held by robot, keep it at robot position
        if (catchGameActive && current.hasBall && ballState.isBeingHeld && ballState.holder === 'robot') {
            setBallState(prev => ({
                ...prev,
                position: robotPos.clone().add(new THREE.Vector3(0, 1, 0)),
            }));
        }

        // ====================================================================
        // FOLLOW MODE (optimized to avoid allocations)
        // ====================================================================
        if (current.isFollowingUser && !current.isPerching && !current.isChasingBall) {
            // Use pre-allocated vectors
            _tempUserPos2D.set(camera.position.x, 0, camera.position.z);
            _tempRobotPos2D.set(robotPos.x, 0, robotPos.z);
            const distToUser = _tempRobotPos2D.distanceTo(_tempUserPos2D);

            if (distToUser > FOLLOW_DISTANCE) {
                // Need to move closer - calculate target position
                _tempToUser.subVectors(_tempUserPos2D, _tempRobotPos2D).normalize();
                _tempNewTarget.copy(_tempUserPos2D).sub(
                    _tempToUser.multiplyScalar(FOLLOW_DISTANCE * 0.8)
                );

                // Clone to persistent target (needed for decision state)
                current.target = current.target || new THREE.Vector3();
                current.target.copy(_tempNewTarget);

                if (distToUser > FOLLOW_CATCH_UP_DISTANCE) {
                    if (current.state !== 'Running') setCurrentState('Running');
                } else {
                    if (current.state !== 'Walking') setCurrentState('Walking');
                }
            } else if (current.state === 'Walking' || current.state === 'Running') {
                // Close enough, idle
                setCurrentState('Idle');
                current.target = null;
            }
        }

        // ====================================================================
        // MOVEMENT LOGIC (with obstacle avoidance, optimized)
        // ====================================================================
        const isWalking = current.state === 'Walking' || current.state === 'Running';

        if (isWalking && current.target && !current.isPerching && !current.hasBall) {
            // Use pre-allocated direction vector
            _tempDirection.subVectors(current.target, robotPos);
            _tempDirection.y = 0;
            const distance = _tempDirection.length();

            if (distance < 0.15) {
                // Reached destination
                setCurrentState('Idle');
                current.target = null;
                current.nextDecisionTime = now + MIN_IDLE_TIME + Math.random() * (MAX_IDLE_TIME - MIN_IDLE_TIME);

                // Check if there's a table nearby to perch on
                if (tableSurfaces.length > 0 && Math.random() < PERCH_CHANCE) {
                    const nearbyTable = tableSurfaces.find(s =>
                        robotWorldPos.distanceTo(s.centroid) < 2
                    );
                    if (nearbyTable) {
                        current.isPerching = true;
                        current.perchEndTime = now + PERCH_DURATION;
                        current.perchSurfaceY = nearbyTable.centroid.y + 0.1;
                        setCurrentState('Sitting');
                        setStatusText('~');
                        setTimeout(() => setStatusText(''), 2000);
                    }
                }

                // Sometimes do a fun action when arriving
                if (!current.isPerching && Math.random() < 0.3) {
                    const arriveActions: CompanionState[] = ['Jump', 'ThumbsUp', 'Yes'];
                    setCurrentState(arriveActions[Math.floor(Math.random() * arriveActions.length)]);
                    current.nextDecisionTime = now + 2000;
                }
            } else {
                // Apply obstacle avoidance
                _tempDirection.normalize();
                const avoidance = calculateAvoidance(robotPos, _tempDirection, obstacles);
                _tempDirection.add(avoidance).normalize();

                // Move
                const speed = current.state === 'Running' ? RUN_SPEED : WALK_SPEED;
                robotPos.add(_tempDirection.clone().multiplyScalar(speed * delta));

                // Face movement direction (smooth)
                const targetAngle = Math.atan2(_tempDirection.x, _tempDirection.z);
                const currentAngle = group.current.rotation.y;
                group.current.rotation.y = lerpAngle(currentAngle, targetAngle, 5 * delta);
            }
        }
        // Decision Logic (only if not following and not playing catch)
        else if (now > current.nextDecisionTime && !current.isFollowingUser && !current.isPerching && !current.isChasingBall && !current.hasBall) {
            makeDecision(now, current, robotPos, camera.position, tableSurfaces, floorSurfaces);
        }

        // Auto-revert from one-shot animations
        const oneShots: CompanionState[] = ['Wave', 'Jump', 'Yes', 'No', 'ThumbsUp', 'Dance', 'Punch'];
        if (oneShots.includes(current.state) && now > current.nextDecisionTime) {
            setCurrentState('Idle');
            current.nextDecisionTime = now + MIN_IDLE_TIME * 0.5;
        }
    });

    // Decision making function
    const makeDecision = useCallback((
        now: number,
        current: CompanionInternalState,
        robotPos: THREE.Vector3,
        userPos: THREE.Vector3,
        tableSurfaces: Array<{ centroid: THREE.Vector3 }>,
        floorSurfaces: Array<{ centroid: THREE.Vector3; boundingBox: THREE.Box3 }>
    ) => {
        const userDistance = robotPos.distanceTo(userPos);
        const roll = Math.random();

        // If user is far, sometimes go investigate
        if (userDistance > PROXIMITY_FAR && current.emotion === 'idle' && roll < 0.3) {
            const toUser = new THREE.Vector3().subVectors(userPos, robotPos);
            toUser.y = 0;
            toUser.normalize().multiplyScalar(userDistance - PROXIMITY_MEDIUM + 1);
            const target = robotPos.clone().add(toUser);
            target.y = 0;

            current.target = target;
            setCurrentState('Walking');
            // Use curious messages for investigation
            const investigateMsg = getVariedMessage(messagesByPersonality.curious[personalityMode], 2000);
            if (investigateMsg) {
                setStatusText(investigateMsg);
                setTimeout(() => setStatusText(''), 2000);
            }
            current.nextDecisionTime = Number.MAX_VALUE;
            return;
        }

        // Maybe go to a table to perch
        if (tableSurfaces.length > 0 && roll < 0.2) {
            const randomTable = tableSurfaces[Math.floor(Math.random() * tableSurfaces.length)];
            current.target = new THREE.Vector3(randomTable.centroid.x, 0, randomTable.centroid.z);
            setCurrentState('Walking');
            const exploreMessages = {
                playful: ['Ooh a spot!', 'Going there~', '*explores*', 'Adventure!'],
                calm: ['Let me rest there', '*walks over*', 'A good spot', 'Heading over'],
                energetic: ['GONNA SIT THERE!', '*zooms*', 'NEW SPOT!', 'MOVING!'],
                shy: ['M-maybe over there...', '*shuffles*', '...', '*wanders*'],
            };
            const exploreMsg = getVariedMessage(exploreMessages[personalityMode], 3000);
            if (exploreMsg) {
                setStatusText(exploreMsg);
                setTimeout(() => setStatusText(''), 2000);
            }
            current.nextDecisionTime = Number.MAX_VALUE;
            return;
        }

        // If excited, do fun stuff
        if (current.emotion === 'excited' && roll < 0.5) {
            const excitedActions: CompanionState[] = ['Dance', 'Jump', 'ThumbsUp'];
            setCurrentState(excitedActions[Math.floor(Math.random() * excitedActions.length)]);
            current.nextDecisionTime = now + 3000;
            return;
        }

        // Normal wandering
        if (roll < 0.5) {
            // Pick a random point, preferring detected floor surfaces
            let newTarget: THREE.Vector3;

            if (floorSurfaces.length > 0 && Math.random() < 0.7) {
                // Walk to a point on a detected floor
                const randomFloor = floorSurfaces[Math.floor(Math.random() * floorSurfaces.length)];
                const box = randomFloor.boundingBox;
                newTarget = new THREE.Vector3(
                    box.min.x + Math.random() * (box.max.x - box.min.x),
                    0,
                    box.min.z + Math.random() * (box.max.z - box.min.z)
                );
            } else {
                // Random point in wander area
                newTarget = getRandomPointInArea(
                    -WANDER_RADIUS, WANDER_RADIUS,
                    -WANDER_RADIUS, WANDER_RADIUS
                );
            }

            // Don't go too close to user
            const distToUser = newTarget.distanceTo(new THREE.Vector3(userPos.x, 0, userPos.z));
            if (distToUser < PROXIMITY_NEAR) {
                newTarget.add(new THREE.Vector3(
                    (Math.random() - 0.5) * 4,
                    0,
                    (Math.random() - 0.5) * 4
                ));
            }

            current.target = newTarget;

            const tripDistance = robotPos.distanceTo(newTarget);
            if (tripDistance > 5) {
                setCurrentState('Running');
            } else {
                setCurrentState('Walking');
            }
            current.nextDecisionTime = Number.MAX_VALUE;
        } else if (roll < 0.7) {
            current.nextDecisionTime = now + MIN_IDLE_TIME + Math.random() * MAX_IDLE_TIME;
            setCurrentState('Idle');
        } else if (roll < 0.85) {
            const idleActions: CompanionState[] = ['Dance', 'Jump', 'Yes'];
            setCurrentState(idleActions[Math.floor(Math.random() * idleActions.length)]);
            current.nextDecisionTime = now + 3500;
        } else {
            current.target = new THREE.Vector3(...homePosition);
            setCurrentState('Walking');
            current.nextDecisionTime = Number.MAX_VALUE;
        }
    }, [homePosition]);

    // Menu action handlers
    const handleFollowToggle = useCallback(() => {
        setFollowMode(prev => !prev);
        const newFollowMode = !stateRef.current.isFollowingUser;
        stateRef.current.isFollowingUser = newFollowMode;

        if (newFollowMode) {
            setStatusText('Following you!');
            setCurrentState('Jump');
        } else {
            setStatusText('Free roaming');
            setCurrentState('Wave');
        }
        setTimeout(() => setStatusText(''), 2000);
        stateRef.current.nextDecisionTime = Date.now() + 2000;
    }, []);

    const handleLavaGameToggle = useCallback(() => {
        const current = stateRef.current;

        if (!lavaGameActive) {
            setLavaGameActive(true);
            current.isPlayingLavaGame = true;
            current.isFollowingUser = false;
            setFollowMode(false);
            setStatusText('🌋 FLOOR IS LAVA!');
            setEmotion('scared');
        } else {
            setLavaGameActive(false);
            current.isPlayingLavaGame = false;
            setStatusText('Phew! Safe!');
            setEmotion('relief');
        }
        setTimeout(() => setStatusText(''), 2000);
        current.nextDecisionTime = Date.now() + 2000;
    }, [lavaGameActive]);

    const handleTrick = useCallback(() => {
        const tricks: CompanionState[] = ['Jump', 'ThumbsUp', 'Dance', 'Wave'];
        const randomTrick = tricks[Math.floor(Math.random() * tricks.length)];
        setCurrentState(randomTrick);
        setEmotion('excited');
        setStatusText('Ta-da! ✨');
        setTimeout(() => setStatusText(''), 2000);
        stateRef.current.nextDecisionTime = Date.now() + 3000;
    }, []);

    const handleDance = useCallback(() => {
        setCurrentState('Dance');
        setEmotion('excited');
        setStatusText('♪♪♪');
        setTimeout(() => setStatusText(''), 2500);
        stateRef.current.nextDecisionTime = Date.now() + 3500;
    }, []);

    const handleHighFive = useCallback(() => {
        setCurrentState('ThumbsUp');
        setEmotion('happy');
        setStatusText('High five! ✋');
        setTimeout(() => setStatusText(''), 2000);
        stateRef.current.nextDecisionTime = Date.now() + 2500;
    }, []);

    const handleFetch = useCallback(() => {
        const current = stateRef.current;
        if (!group.current) return;

        // Run to a random nearby spot and come back
        const fetchTarget = getRandomPointInArea(-5, 5, -5, 5);
        current.target = fetchTarget;
        setCurrentState('Running');
        setStatusText('On it! 🎾');
        setEmotion('excited');
        setTimeout(() => setStatusText(''), 2000);

        // After reaching the target, come back to user
        setTimeout(() => {
            if (camera) {
                current.target = new THREE.Vector3(
                    camera.position.x,
                    0,
                    camera.position.z
                );
                const fetchMessages = {
                    playful: ['Found it! 🎾', 'Got it!', 'Bringing it back!', 'Fetch complete!'],
                    calm: ['Retrieved', 'Here you go', 'Got it', 'Found it'],
                    energetic: ['I GOT IT!!!', 'FOUND IT!', 'YESSS!', 'BRINGING IT!'],
                    shy: ['F-found it...', 'Got it...', '*returns*', 'Here...'],
                };
                const fetchMsg = getVariedMessage(fetchMessages[personalityMode], 0);
                if (fetchMsg) {
                    setStatusText(fetchMsg);
                    setTimeout(() => setStatusText(''), 2000);
                }
            }
        }, 3000);

        current.nextDecisionTime = Date.now() + 8000;
    }, [camera]);

    const handlePersonalityToggle = useCallback(() => {
        const modes: PersonalityMode[] = ['playful', 'calm', 'energetic', 'shy'];
        const currentIndex = modes.indexOf(personalityMode);
        const nextMode = modes[(currentIndex + 1) % modes.length];
        setPersonalityMode(nextMode);

        const modeMessages = {
            playful: 'Let\'s play! 🎉',
            calm: 'Feeling zen... 😌',
            energetic: 'Ready to go! ⚡',
            shy: 'H-hi... 👉👈',
        };

        setStatusText(modeMessages[nextMode]);
        setCurrentState('Dance');
        setTimeout(() => setStatusText(''), 2500);
        stateRef.current.nextDecisionTime = Date.now() + 3000;
    }, [personalityMode]);

    const handlePlayCatch = useCallback(() => {
        const current = stateRef.current;

        if (!catchGameActive) {
            // Start catch game
            setCatchGameActive(true);
            current.isChasingBall = false;
            current.hasBall = false;
            setStatusText('Ready to catch! ⚾');
            setEmotion('excited');
            setCurrentState('Jump');

            // Spawn ball near user
            setBallState({
                position: new THREE.Vector3(
                    camera.position.x,
                    1.5, // At throwing height
                    camera.position.z - 0.5
                ),
                velocity: new THREE.Vector3(0, 0, 0),
                active: true,
                isBeingHeld: true,
                holder: 'user',
            });
        } else {
            // End catch game
            setCatchGameActive(false);
            current.isChasingBall = false;
            current.hasBall = false;
            setBallState(prev => ({ ...prev, active: false }));
            setStatusText('Good game! 🎉');
            setEmotion('happy');
        }

        setTimeout(() => setStatusText(''), 2000);
        current.nextDecisionTime = Date.now() + 2000;
    }, [catchGameActive, camera]);

    // Chat panel toggle
    const handleChatToggle = useCallback(() => {
        setChatPanelOpen(prev => !prev);
        if (!chatPanelOpen) {
            setStatusText('Let\'s chat! 💬');
            setEmotion('happy');
            setTimeout(() => setStatusText(''), 2000);
        }
    }, [chatPanelOpen]);

    // Handle AI-suggested actions from chat
    const handleAIAction = useCallback((action: string) => {
        const actionMap: Record<string, () => void> = {
            'DANCE': () => setCurrentState('Dance'),
            'WAVE': () => setCurrentState('Wave'),
            'JUMP': () => setCurrentState('Jump'),
            'HIGHFIVE': () => setCurrentState('ThumbsUp'),
            'THUMBSUP': () => setCurrentState('ThumbsUp'),
            'TRICK': () => setCurrentState('Punch'),
            'YES': () => setCurrentState('Yes'),
            'NO': () => setCurrentState('No'),
        };

        const handler = actionMap[action.toUpperCase()];
        if (handler) {
            handler();
            stateRef.current.nextDecisionTime = Date.now() + 3000;
        }
    }, []);

    const handleThrowBall = useCallback(() => {
        if (!catchGameActive || !ballState.isBeingHeld) return;

        const current = stateRef.current;

        if (ballState.holder === 'user') {
            // User throws ball toward robot
            const throwDirection = new THREE.Vector3()
                .subVectors(group.current!.position, camera.position)
                .normalize();

            setBallState(prev => ({
                ...prev,
                position: new THREE.Vector3(camera.position.x, 1.5, camera.position.z),
                velocity: throwDirection.multiplyScalar(8), // Throw speed
                isBeingHeld: false,
                holder: null,
            }));

            // Robot starts chasing
            current.isChasingBall = true;
            setStatusText('I got it!');
            setTimeout(() => setStatusText(''), 1500);
        } else if (ballState.holder === 'robot' && current.hasBall) {
            // Robot throws ball back to user
            const throwDirection = new THREE.Vector3()
                .subVectors(camera.position, group.current!.position)
                .normalize();

            setBallState(prev => ({
                ...prev,
                position: group.current!.position.clone().add(new THREE.Vector3(0, 1, 0)),
                velocity: throwDirection.multiplyScalar(7), // Slightly slower throw
                isBeingHeld: false,
                holder: null,
            }));

            current.hasBall = false;
            setStatusText('Here!');
            setCurrentState('Punch'); // Throwing animation
            setTimeout(() => setStatusText(''), 1500);
        }
    }, [catchGameActive, ballState, camera]);

    // Click handler - multi-tap for different modes
    // Single tap: reaction, Double tap: follow mode, Triple tap: LAVA GAME!
    const clickCount = useRef(0);
    const lastClickTime = useRef(0);

    const handlePointerDown = useCallback(() => {
        const current = stateRef.current;
        const now = Date.now();

        // Multi-click detection
        if (now - lastClickTime.current < 500) {
            clickCount.current++;

            // Triple-tap: Toggle Floor is Lava game!
            if (clickCount.current >= 3) {
                if (!lavaGameActive) {
                    // Start lava game
                    setLavaGameActive(true);
                    current.isPlayingLavaGame = true;
                    current.isFollowingUser = false;
                    setFollowMode(false);
                    setStatusText('🌋 FLOOR IS LAVA!');
                    setEmotion('scared');
                } else {
                    // End lava game
                    setLavaGameActive(false);
                    current.isPlayingLavaGame = false;
                    setStatusText('Game over!');
                    setEmotion('relief');
                }
                setTimeout(() => setStatusText(''), 2000);
                clickCount.current = 0;
                current.nextDecisionTime = now + 2000;
                return;
            }

            // Double-tap: Toggle follow mode (only if not in lava game)
            if (clickCount.current >= 2 && !lavaGameActive) {
                setFollowMode(prev => !prev);
                const newFollowMode = !current.isFollowingUser;
                current.isFollowingUser = newFollowMode;

                if (newFollowMode) {
                    const msg = getVariedMessage(messagesByPersonality.followStart[personalityMode], 0);
                    if (msg) {
                        setStatusText(msg);
                        setTimeout(() => setStatusText(''), 2500);
                    }
                    setCurrentState('Jump');
                } else {
                    setStatusText('Free roam~');
                    setCurrentState('Wave');
                    setTimeout(() => setStatusText(''), 2000);
                }
                clickCount.current = 0;
                current.nextDecisionTime = now + 2000;
                return;
            }
        } else {
            clickCount.current = 1;
        }
        lastClickTime.current = now;

        // Normal single click - use cooldown to prevent spam
        const reactionMessages = lavaGameActive
            ? ['HELP!', '🔥🔥🔥', 'HOT HOT HOT!', 'AAAH!', '😱', 'THE FLOOR!', 'BURNING!', '*panics*']
            : messagesByPersonality.reactions[personalityMode];

        const message = getVariedMessage(reactionMessages, 1500); // 1.5s cooldown

        // Only react if cooldown has passed
        if (message) {
            const reactions: CompanionState[] = ['Wave', 'Dance', 'Jump', 'ThumbsUp', 'Yes'];
            const randomReaction = reactions[Math.floor(Math.random() * reactions.length)];

            setCurrentState(randomReaction);
            setEmotion(lavaGameActive ? 'panic' : 'excited');
            current.emotion = lavaGameActive ? 'panic' : 'excited';
            current.nextDecisionTime = now + 3000;

            setStatusText(message);
            setTimeout(() => setStatusText(''), 2000);
        }
    }, [lavaGameActive, personalityMode, getVariedMessage, messagesByPersonality]);

    // Get mode indicator
    const getModeIndicator = useCallback(() => {
        if (lavaGameActive) return '🌋';
        if (stateRef.current.isPerching) return '💤';
        if (followMode) return '🔗';
        return null;
    }, [followMode, lavaGameActive]);

    return (
        <group
            ref={group}
            dispose={null}
            scale={scale}
        >
            <primitive object={clone} />

            {/* Small invisible hitbox for click interaction - prevents full-mesh raycasting
                that was blocking VR controller movement (force field effect) */}
            <mesh position={[0, 1.2, 0]} onClick={handlePointerDown}>
                <boxGeometry args={[0.5, 0.8, 0.5]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            {/* 3D Floating Interactive Menu - positioned higher for VR visibility */}
            <FloatingMenu3D
                position={[1.5, 2.5, 0]}
                onFollowToggle={handleFollowToggle}
                onLavaGame={handleLavaGameToggle}
                onTrick={handleTrick}
                onDance={handleDance}
                onHighFive={handleHighFive}
                onFetch={handleFetch}
                onPersonalityToggle={handlePersonalityToggle}
                onPlayCatch={handlePlayCatch}
                onChat={handleChatToggle}
                isFollowing={followMode}
                isLavaActive={lavaGameActive}
                isCatchActive={catchGameActive}
                isChatOpen={chatPanelOpen}
                personalityMode={personalityMode}
            />

            {/* AI Chat Panel - floating panel for conversations */}
            <RobotChatPanel
                position={[-1.8, 2.0, 0]}
                visible={chatPanelOpen}
                onClose={() => setChatPanelOpen(false)}
                onAction={handleAIAction}
                robotName={name}
                personality={personalityMode}
            />

            {/* 3D Throw Ball Button (when user has ball) */}
            {catchGameActive && ballState.isBeingHeld && ballState.holder === 'user' && (
                <Float speed={2} floatIntensity={0.2}>
                    <group position={[0, -0.8, 0]}>
                        <mesh
                            onClick={(e) => {
                                e.stopPropagation();
                                handleThrowBall();
                            }}
                            onPointerEnter={(e) => {
                                e.stopPropagation();
                            }}
                        >
                            <circleGeometry args={[0.15, 32]} />
                            <meshStandardMaterial
                                color="#ff6b35"
                                emissive="#ff6b35"
                                emissiveIntensity={0.8}
                            />
                        </mesh>
                        <mesh>
                            <ringGeometry args={[0.15, 0.18, 32]} />
                            <meshBasicMaterial
                                color="white"
                                transparent
                                opacity={0.8}
                            />
                        </mesh>
                        <Text
                            position={[0, 0, 0.01]}
                            fontSize={0.12}
                            anchorX="center"
                            anchorY="middle"
                            color="white"
                        >
                            🎯
                        </Text>
                    </group>
                </Float>
            )}

            {/* Name Tag with emotion color - positioned well above robot for VR visibility */}
            <Float speed={2} rotationIntensity={0.2} floatIntensity={0.3}>
                <Text
                    position={[0, 4.5, 0.2]}
                    fontSize={0.4}
                    color={getEmotionColor()}
                    anchorX="center"
                    anchorY="middle"
                    outlineWidth={0.04}
                    outlineColor="#000000"
                >
                    {name}
                </Text>
            </Float>

            {/* Status/Emotion bubble - dialogue positioned clearly above robot head */}
            {statusText && (
                <Float speed={4} rotationIntensity={0} floatIntensity={0.5}>
                    {/* Background panel for better contrast */}
                    <mesh position={[0, 5.2, 0.1]}>
                        <planeGeometry args={[2.0, 0.8]} />
                        <meshBasicMaterial color="#000000" opacity={0.6} transparent depthWrite={false} />
                    </mesh>
                    <Text
                        position={[0, 5.2, 0.2]}
                        fontSize={0.45}
                        color="#ffffff"
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.05}
                        outlineColor="#000000"
                        maxWidth={1.8}
                    >
                        {statusText}
                    </Text>
                </Float>
            )}

            {/* Emotion indicator */}
            {emotion !== 'idle' && (
                <Float speed={3} rotationIntensity={0.1} floatIntensity={0.4}>
                    <Text
                        position={[0.7, 4.5, 0.2]}
                        fontSize={0.35}
                        color={getEmotionColor()}
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.03}
                        outlineColor="#000000"
                    >
                        {emotion === 'excited' ? '★' : emotion === 'happy' ? '♥' : '?'}
                    </Text>
                </Float>
            )}

            {/* Mode indicator (follow/perching) */}
            {getModeIndicator() && (
                <Float speed={1.5} rotationIntensity={0} floatIntensity={0.2}>
                    <Text
                        position={[-0.7, 4.5, 0.2]}
                        fontSize={0.3}
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.03}
                        outlineColor="#000000"
                    >
                        {getModeIndicator()}
                    </Text>
                </Float>
            )}

            {/* Shadow */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                <circleGeometry args={[0.8, 16]} />
                <meshBasicMaterial color="#000000" opacity={0.3} transparent />
            </mesh>

            {/* Floor is Lava Game Visuals */}
            {lavaGameActive && (
                <>
                    <LavaEffect
                        surfaces={surfaces}
                        intensity={1.2}
                        active={gameState.phase === 'playing' || gameState.phase === 'starting'}
                    />
                    <SafeZoneHighlight
                        surfaces={surfaces}
                        active={gameState.phase === 'playing' || gameState.phase === 'starting'}
                        targetSurface={gameState.targetSurface}
                    />
                    <GameHUD
                        gameState={gameState}
                        position={group.current?.position || new THREE.Vector3()}
                    />
                </>
            )}

            {/* Bouncy Ball for Catch Game */}
            {catchGameActive && (
                <BouncyBall
                    ballState={ballState}
                    onBallUpdate={setBallState}
                    robotPosition={group.current?.position || new THREE.Vector3()}
                />
            )}
        </group>
    );
}

// Preload the model
useGLTF.preload(MODEL_URL);

// ============================================================================
// Widget Manifest
// ============================================================================

export const CompanionWidgetManifest: WidgetManifest = {
    id: 'stickernest.companion',
    name: 'Robo Companion',
    version: '3.0.0',
    kind: '3d',
    entry: 'index.tsx',
    description: 'A friendly robot companion with spatial awareness! Walks on detected floors, avoids obstacles, perches on tables, follows you around, and plays Floor is Lava! Double-tap: follow mode. Triple-tap: LAVA GAME!',
    author: 'StickerNest',
    tags: ['spatial', 'ai', 'companion', 'robot', 'interactive', 'pet', 'ar', 'vr', 'game', 'minigame'],
    inputs: {
        'companion:setName': {
            type: 'string',
            description: 'Set companion name',
        },
        'companion:toggle': {
            type: 'boolean',
            description: 'Toggle movement',
        },
        'companion:callOver': {
            type: 'boolean',
            description: 'Call companion to come to you',
        },
        'companion:followMode': {
            type: 'boolean',
            description: 'Toggle follow mode',
        },
        'companion:startLavaGame': {
            type: 'boolean',
            description: 'Start Floor is Lava mini-game',
        },
    },
    outputs: {
        'companion:emotion': {
            type: 'string',
            description: 'Current emotion state',
        },
        'companion:nearUser': {
            type: 'boolean',
            description: 'Whether companion is near the user',
        },
        'companion:isFollowing': {
            type: 'boolean',
            description: 'Whether companion is in follow mode',
        },
        'companion:lavaGameActive': {
            type: 'boolean',
            description: 'Whether Floor is Lava game is active',
        },
        'companion:lavaGameScore': {
            type: 'number',
            description: 'Current Floor is Lava game score',
        },
    },
    capabilities: {
        draggable: true,
        resizable: true,
        rotatable: true,
        supports3d: true,
    },
    io: {
        inputs: ['companion:setName', 'companion:toggle', 'companion:callOver', 'companion:followMode', 'companion:startLavaGame'],
        outputs: ['companion:emotion', 'companion:nearUser', 'companion:isFollowing', 'companion:lavaGameActive', 'companion:lavaGameScore'],
    },
};

// ============================================================================
// Widget Export
// ============================================================================

export const CompanionWidget: BuiltinWidget = {
    manifest: CompanionWidgetManifest,
    component: Companion3D,
};

export default CompanionWidget;

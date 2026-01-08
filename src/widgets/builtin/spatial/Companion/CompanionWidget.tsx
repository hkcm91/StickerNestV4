/**
 * StickerNest - Companion Widget
 *
 * A 3D companion that wanders around the user's space.
 * Features:
 * - Head tracking (looks at user)
 * - Proximity reactions (gets excited when you approach)
 * - Full map exploration
 * - Basic emotion system
 */

import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF, useAnimations, Text, Float } from '@react-three/drei';
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { WidgetManifest } from '../../../../types/manifest';
import type { BuiltinWidget } from '../../types';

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

// Head tracking
const HEAD_ROTATION_SPEED = 3; // radians per second
const MAX_HEAD_ROTATION_Y = Math.PI * 0.4; // 72 degrees left/right
const MAX_HEAD_ROTATION_X = Math.PI * 0.25; // 45 degrees up/down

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
}

type CompanionState = 'Idle' | 'Walking' | 'Running' | 'Dance' | 'Wave' | 'Jump' | 'Yes' | 'No' | 'ThumbsUp' | 'Punch';

type EmotionState = 'idle' | 'curious' | 'happy' | 'excited';

interface CompanionInternalState {
    state: CompanionState;
    emotion: EmotionState;
    target: THREE.Vector3 | null;
    nextDecisionTime: number;
    lastUserDistance: number;
    isFollowingUser: boolean;
    hasSeenUserRecently: boolean;
    lastWaveTime: number;
}

// ============================================================================
// Helper Functions
// ============================================================================

function getRandomPointInCircle(radius: number, center: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    return new THREE.Vector3(
        center.x + Math.cos(angle) * r,
        0,
        center.z + Math.sin(angle) * r
    );
}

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

// ============================================================================
// Companion Component
// ============================================================================

export function Companion3D({
    name = 'Robo-Friend',
    scale = 0.3,
    active = true,
    homePosition = [0, 0, 0],
}: CompanionProps) {
    const group = useRef<THREE.Group>(null);
    const headBone = useRef<THREE.Bone | null>(null);
    const neckBone = useRef<THREE.Bone | null>(null);
    const { camera } = useThree();

    const { scene, animations } = useGLTF(MODEL_URL);
    // Clone scene using SkeletonUtils to properly handle skinned meshes
    const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
    const { actions } = useAnimations(animations, group as any);

    // State
    const [currentState, setCurrentState] = useState<CompanionState>('Idle');
    const [emotion, setEmotion] = useState<EmotionState>('idle');
    const [statusText, setStatusText] = useState<string>('');

    // Refs for state without re-rendering loop
    const stateRef = useRef<CompanionInternalState>({
        state: 'Idle',
        emotion: 'idle',
        target: null,
        nextDecisionTime: 0,
        lastUserDistance: Infinity,
        isFollowingUser: false,
        hasSeenUserRecently: false,
        lastWaveTime: 0,
    });

    // Head tracking target rotation
    const headTargetRotation = useRef({ x: 0, y: 0 });
    const currentHeadRotation = useRef({ x: 0, y: 0 });

    // Find head and neck bones after clone is created
    useEffect(() => {
        if (!clone) return;

        clone.traverse((child) => {
            if (child instanceof THREE.Bone) {
                const boneName = child.name.toLowerCase();
                if (boneName.includes('head') && !boneName.includes('headtop')) {
                    headBone.current = child;
                    console.log('[Companion] Found head bone:', child.name);
                }
                if (boneName.includes('neck')) {
                    neckBone.current = child;
                    console.log('[Companion] Found neck bone:', child.name);
                }
            }
        });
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

    // Get emotion color for name tag
    const getEmotionColor = useCallback(() => {
        switch (emotion) {
            case 'excited': return '#ff6b6b';
            case 'happy': return '#4ecdc4';
            case 'curious': return '#ffe66d';
            default: return '#ffffff';
        }
    }, [emotion]);

    // Main Logic Loop
    useFrame((state, delta) => {
        if (!group.current || !active) return;

        const now = state.clock.elapsedTime * 1000;
        const current = stateRef.current;
        const robotPos = group.current.position;
        const robotWorldPos = new THREE.Vector3();
        group.current.getWorldPosition(robotWorldPos);

        // ====================================================================
        // HEAD TRACKING - Look at user
        // ====================================================================
        if (headBone.current) {
            // Get direction to camera in robot's local space
            const cameraWorldPos = camera.position.clone();
            const toCamera = cameraWorldPos.sub(robotWorldPos);

            // Transform to robot's local space
            const robotQuaternion = group.current.quaternion.clone().invert();
            toCamera.applyQuaternion(robotQuaternion);

            // Calculate target rotation
            const targetY = Math.atan2(toCamera.x, toCamera.z);
            const horizontalDist = Math.sqrt(toCamera.x * toCamera.x + toCamera.z * toCamera.z);
            const targetX = -Math.atan2(toCamera.y - 1.5 / scale, horizontalDist); // Offset for head height

            // Clamp to limits
            headTargetRotation.current.y = clamp(targetY, -MAX_HEAD_ROTATION_Y, MAX_HEAD_ROTATION_Y);
            headTargetRotation.current.x = clamp(targetX, -MAX_HEAD_ROTATION_X, MAX_HEAD_ROTATION_X);

            // Smooth interpolation
            const t = 1 - Math.exp(-HEAD_ROTATION_SPEED * delta);
            currentHeadRotation.current.x = lerpAngle(currentHeadRotation.current.x, headTargetRotation.current.x, t);
            currentHeadRotation.current.y = lerpAngle(currentHeadRotation.current.y, headTargetRotation.current.y, t);

            // Apply rotation to head bone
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
        if (!wasNear && isNear) {
            current.hasSeenUserRecently = true;

            // React to user approaching
            if (now - current.lastWaveTime > 10000) { // Don't wave too often
                setCurrentState('Wave');
                current.lastWaveTime = now;
                current.nextDecisionTime = now + 2500;
                setEmotion('happy');
                setStatusText('Hi there!');
                setTimeout(() => setStatusText(''), 2000);
            }
        }

        // Update emotion based on proximity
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
        // MOVEMENT LOGIC
        // ====================================================================
        const isWalking = current.state === 'Walking' || current.state === 'Running';

        if (isWalking && current.target) {
            const direction = new THREE.Vector3().subVectors(current.target, robotPos);
            direction.y = 0;
            const distance = direction.length();

            if (distance < 0.15) {
                // Reached destination
                setCurrentState('Idle');
                current.target = null;
                current.nextDecisionTime = now + MIN_IDLE_TIME + Math.random() * (MAX_IDLE_TIME - MIN_IDLE_TIME);

                // Sometimes do a fun action when arriving
                if (Math.random() < 0.3) {
                    const arriveActions: CompanionState[] = ['Jump', 'ThumbsUp', 'Yes'];
                    setCurrentState(arriveActions[Math.floor(Math.random() * arriveActions.length)]);
                    current.nextDecisionTime = now + 2000;
                }
            } else {
                // Move towards target
                const speed = current.state === 'Running' ? RUN_SPEED : WALK_SPEED;
                direction.normalize();
                robotPos.add(direction.multiplyScalar(speed * delta));

                // Face movement direction (smooth)
                const targetAngle = Math.atan2(direction.x, direction.z);
                const currentAngle = group.current.rotation.y;
                group.current.rotation.y = lerpAngle(currentAngle, targetAngle, 5 * delta);
            }
        }
        // Decision Logic
        else if (now > current.nextDecisionTime) {
            makeDecision(now, current, robotPos, camera.position);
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
        userPos: THREE.Vector3
    ) => {
        const userDistance = robotPos.distanceTo(userPos);
        const roll = Math.random();

        // If user is far and we haven't seen them recently, go investigate
        if (userDistance > PROXIMITY_FAR && current.emotion === 'idle' && roll < 0.3) {
            // Go towards user
            const toUser = new THREE.Vector3().subVectors(userPos, robotPos);
            toUser.y = 0;
            toUser.normalize().multiplyScalar(userDistance - PROXIMITY_MEDIUM + 1);
            const target = robotPos.clone().add(toUser);
            target.y = 0;

            current.target = target;
            current.isFollowingUser = true;
            setCurrentState('Walking');
            setStatusText('?');
            setTimeout(() => setStatusText(''), 1500);
            current.nextDecisionTime = Number.MAX_VALUE;
            return;
        }

        // If excited, do fun stuff more often
        if (current.emotion === 'excited' && roll < 0.5) {
            const excitedActions: CompanionState[] = ['Dance', 'Jump', 'ThumbsUp'];
            setCurrentState(excitedActions[Math.floor(Math.random() * excitedActions.length)]);
            current.nextDecisionTime = now + 3000;
            return;
        }

        // Normal behavior
        if (roll < 0.5) {
            // Wander somewhere new - FULL MAP EXPLORATION
            const newTarget = getRandomPointInArea(
                -WANDER_RADIUS, WANDER_RADIUS,
                -WANDER_RADIUS, WANDER_RADIUS
            );

            // Don't go too close to user unprompted
            const distToUser = newTarget.distanceTo(new THREE.Vector3(userPos.x, 0, userPos.z));
            if (distToUser < PROXIMITY_NEAR) {
                newTarget.add(new THREE.Vector3(
                    (Math.random() - 0.5) * 4,
                    0,
                    (Math.random() - 0.5) * 4
                ));
            }

            current.target = newTarget;
            current.isFollowingUser = false;

            // Run if going far, walk if nearby
            const tripDistance = robotPos.distanceTo(newTarget);
            if (tripDistance > 5) {
                setCurrentState('Running');
            } else {
                setCurrentState('Walking');
            }
            current.nextDecisionTime = Number.MAX_VALUE;
        } else if (roll < 0.7) {
            // Idle and look around
            current.nextDecisionTime = now + MIN_IDLE_TIME + Math.random() * MAX_IDLE_TIME;
            setCurrentState('Idle');
        } else if (roll < 0.85) {
            // Do a fun idle action
            const idleActions: CompanionState[] = ['Dance', 'Jump', 'Yes'];
            setCurrentState(idleActions[Math.floor(Math.random() * idleActions.length)]);
            current.nextDecisionTime = now + 3500;
        } else {
            // Go back home occasionally
            current.target = new THREE.Vector3(...homePosition);
            setCurrentState('Walking');
            current.nextDecisionTime = Number.MAX_VALUE;
        }
    }, [homePosition]);

    // Click handler
    const handlePointerDown = useCallback(() => {
        const current = stateRef.current;
        const now = Date.now();

        // Cycle through reactions
        const reactions: CompanionState[] = ['Wave', 'Dance', 'Jump', 'ThumbsUp', 'Yes'];
        const randomReaction = reactions[Math.floor(Math.random() * reactions.length)];

        setCurrentState(randomReaction);
        setEmotion('excited');
        current.emotion = 'excited';
        current.nextDecisionTime = now + 3000;

        // Show a status
        const messages = ['Hi!', '♪♪♪', 'Yay!', ':D', '!!!'];
        setStatusText(messages[Math.floor(Math.random() * messages.length)]);
        setTimeout(() => setStatusText(''), 2000);
    }, []);

    return (
        <group
            ref={group}
            dispose={null}
            scale={scale}
            onClick={handlePointerDown}
        >
            <primitive object={clone} />

            {/* Name Tag with emotion color */}
            <Float speed={2} rotationIntensity={0.2} floatIntensity={0.3}>
                <Text
                    position={[0, 2.5, 0]}
                    fontSize={0.2}
                    color={getEmotionColor()}
                    anchorX="center"
                    anchorY="middle"
                    outlineWidth={0.02}
                    outlineColor="#000000"
                >
                    {name}
                </Text>
            </Float>

            {/* Status/Emotion bubble */}
            {statusText && (
                <Float speed={4} rotationIntensity={0} floatIntensity={0.5}>
                    <Text
                        position={[0.5, 2.8, 0]}
                        fontSize={0.25}
                        color="#ffffff"
                        anchorX="center"
                        anchorY="middle"
                        outlineWidth={0.03}
                        outlineColor="#000000"
                    >
                        {statusText}
                    </Text>
                </Float>
            )}

            {/* Emotion indicator (small icon above head) */}
            {emotion !== 'idle' && (
                <Float speed={3} rotationIntensity={0.1} floatIntensity={0.4}>
                    <Text
                        position={[0, 3.0, 0]}
                        fontSize={0.15}
                        color={getEmotionColor()}
                        anchorX="center"
                        anchorY="middle"
                    >
                        {emotion === 'excited' ? '★' : emotion === 'happy' ? '♥' : '?'}
                    </Text>
                </Float>
            )}

            {/* Shadow */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                <circleGeometry args={[0.8, 32]} />
                <meshBasicMaterial color="#000000" opacity={0.3} transparent />
            </mesh>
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
    version: '2.0.0',
    kind: '3d',
    entry: 'index.tsx',
    description: 'A friendly robot companion that explores your space, tracks you with its head, and reacts to your presence!',
    author: 'StickerNest',
    tags: ['spatial', 'ai', 'companion', 'robot', 'interactive', 'pet'],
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
    },
    capabilities: {
        draggable: true,
        resizable: true,
        rotatable: true,
        supports3d: true,
    },
    io: {
        inputs: ['companion:setName', 'companion:toggle', 'companion:callOver'],
        outputs: ['companion:emotion', 'companion:nearUser'],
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

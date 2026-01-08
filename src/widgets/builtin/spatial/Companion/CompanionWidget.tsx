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
}

interface ObstacleInfo {
    position: THREE.Vector3;
    radius: number;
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

    // Access collision surfaces
    const getSurfacesByType = useCollisionStore((state) => state.getSurfacesByType);
    const getActiveSurfaces = useCollisionStore((state) => state.getActiveSurfaces);

    // Access widgets for obstacle avoidance
    const widgets = useCanvasStore((state) => state.widgets);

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
    });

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

    // Calculate avoidance steering
    const calculateAvoidance = useCallback((
        robotPos: THREE.Vector3,
        targetDir: THREE.Vector3,
        obstacles: ObstacleInfo[]
    ): THREE.Vector3 => {
        const avoidance = new THREE.Vector3();

        for (const obstacle of obstacles) {
            const toObstacle = new THREE.Vector3().subVectors(obstacle.position, robotPos);
            toObstacle.y = 0;
            const distance = toObstacle.length();

            if (distance < OBSTACLE_DETECTION_RADIUS + obstacle.radius) {
                // Push away from obstacle
                const pushStrength = 1 - (distance / (OBSTACLE_DETECTION_RADIUS + obstacle.radius));
                const pushDir = toObstacle.normalize().multiplyScalar(-pushStrength * OBSTACLE_AVOIDANCE_FORCE);
                avoidance.add(pushDir);
            }
        }

        return avoidance;
    }, []);

    // Main Logic Loop
    useFrame((state, delta) => {
        if (!group.current || !active) return;

        const now = state.clock.elapsedTime * 1000;
        const current = stateRef.current;
        const robotPos = group.current.position;
        const robotWorldPos = new THREE.Vector3();
        group.current.getWorldPosition(robotWorldPos);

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

                // Face the target
                const direction = new THREE.Vector3().subVectors(endPos, startPos);
                const targetAngle = Math.atan2(direction.x, direction.z);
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
                setStatusText('!');
                setTimeout(() => setStatusText(''), 1000);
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
        // HEAD TRACKING - Look at user
        // ====================================================================
        if (headBone.current) {
            const cameraWorldPos = camera.position.clone();
            const toCamera = cameraWorldPos.sub(robotWorldPos);
            const robotQuaternion = group.current.quaternion.clone().invert();
            toCamera.applyQuaternion(robotQuaternion);

            const targetY = Math.atan2(toCamera.x, toCamera.z);
            const horizontalDist = Math.sqrt(toCamera.x * toCamera.x + toCamera.z * toCamera.z);
            const targetX = -Math.atan2(toCamera.y - 1.5 / scale, horizontalDist);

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
                setStatusText('Hi there!');
                setTimeout(() => setStatusText(''), 2000);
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
        // FOLLOW MODE
        // ====================================================================
        if (current.isFollowingUser && !current.isPerching) {
            const userPos2D = new THREE.Vector3(camera.position.x, 0, camera.position.z);
            const robotPos2D = new THREE.Vector3(robotPos.x, 0, robotPos.z);
            const distToUser = robotPos2D.distanceTo(userPos2D);

            if (distToUser > FOLLOW_DISTANCE) {
                // Need to move closer
                const targetPos = userPos2D.clone();
                const toUser = new THREE.Vector3().subVectors(targetPos, robotPos2D).normalize();
                targetPos.sub(toUser.multiplyScalar(FOLLOW_DISTANCE * 0.8));

                current.target = targetPos;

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
        // MOVEMENT LOGIC (with obstacle avoidance)
        // ====================================================================
        const isWalking = current.state === 'Walking' || current.state === 'Running';

        if (isWalking && current.target && !current.isPerching) {
            let direction = new THREE.Vector3().subVectors(current.target, robotPos);
            direction.y = 0;
            const distance = direction.length();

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
                direction.normalize();
                const avoidance = calculateAvoidance(robotPos, direction, obstacles);
                direction.add(avoidance).normalize();

                // Move
                const speed = current.state === 'Running' ? RUN_SPEED : WALK_SPEED;
                robotPos.add(direction.multiplyScalar(speed * delta));

                // Face movement direction (smooth)
                const targetAngle = Math.atan2(direction.x, direction.z);
                const currentAngle = group.current.rotation.y;
                group.current.rotation.y = lerpAngle(currentAngle, targetAngle, 5 * delta);
            }
        }
        // Decision Logic (only if not following)
        else if (now > current.nextDecisionTime && !current.isFollowingUser && !current.isPerching) {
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
            setStatusText('?');
            setTimeout(() => setStatusText(''), 1500);
            current.nextDecisionTime = Number.MAX_VALUE;
            return;
        }

        // Maybe go to a table to perch
        if (tableSurfaces.length > 0 && roll < 0.2) {
            const randomTable = tableSurfaces[Math.floor(Math.random() * tableSurfaces.length)];
            current.target = new THREE.Vector3(randomTable.centroid.x, 0, randomTable.centroid.z);
            setCurrentState('Walking');
            setStatusText('~');
            setTimeout(() => setStatusText(''), 1500);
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
                    setStatusText('Following!');
                    setCurrentState('Jump');
                } else {
                    setStatusText('Free roam');
                    setCurrentState('Wave');
                }
                setTimeout(() => setStatusText(''), 2000);
                clickCount.current = 0;
                current.nextDecisionTime = now + 2000;
                return;
            }
        } else {
            clickCount.current = 1;
        }
        lastClickTime.current = now;

        // Normal single click - random reaction
        const reactions: CompanionState[] = ['Wave', 'Dance', 'Jump', 'ThumbsUp', 'Yes'];
        const randomReaction = reactions[Math.floor(Math.random() * reactions.length)];

        setCurrentState(randomReaction);
        setEmotion(lavaGameActive ? 'panic' : 'excited');
        current.emotion = lavaGameActive ? 'panic' : 'excited';
        current.nextDecisionTime = now + 3000;

        const messages = lavaGameActive
            ? ['HELP!', '🔥🔥🔥', 'HOT!', 'AAAH!', '😱']
            : ['Hi!', '♪♪♪', 'Yay!', ':D', '!!!'];
        setStatusText(messages[Math.floor(Math.random() * messages.length)]);
        setTimeout(() => setStatusText(''), 2000);
    }, [lavaGameActive]);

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

            {/* Emotion indicator */}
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

            {/* Mode indicator (follow/perching) */}
            {getModeIndicator() && (
                <Float speed={1.5} rotationIntensity={0} floatIntensity={0.2}>
                    <Text
                        position={[-0.4, 2.6, 0]}
                        fontSize={0.12}
                        anchorX="center"
                        anchorY="middle"
                    >
                        {getModeIndicator()}
                    </Text>
                </Float>
            )}

            {/* Shadow */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                <circleGeometry args={[0.8, 32]} />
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

/**
 * StickerNest - Companion Widget
 *
 * A 3D companion that wanders around the user's space.
 * Currently uses the RobotExpressive model from three.js examples.
 */

import React, { useEffect, useRef, useState, useMemo } from 'react';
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
const WANDER_RADIUS = 2; // meters
const MIN_IDLE_TIME = 3000; // ms
const MAX_IDLE_TIME = 8000; // ms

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
}

type CompanionState = 'Idle' | 'Walking' | 'Dance' | 'Wave' | 'Jump' | 'Yes' | 'No';

// ============================================================================
// Helper Functions
// ============================================================================

function getRandomPointInCircle(radius: number): THREE.Vector3 {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    return new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r);
}

// ============================================================================
// Companion Component
// ============================================================================

export function Companion3D({
    name = 'Robo-Friend',
    scale = 0.3,
    active = true,
}: CompanionProps) {
    const group = useRef<THREE.Group>(null);
    const { scene, animations } = useGLTF(MODEL_URL);
    // Clone scene using SkeletonUtils to properly handle skinned meshes
    // Regular scene.clone() breaks skeleton bindings, causing arms to disconnect
    const clone = useMemo(() => SkeletonUtils.clone(scene), [scene]);
    const { actions, names } = useAnimations(animations, group as any);

    // State
    const [currentState, setCurrentState] = useState<CompanionState>('Idle');
    const [targetPosition, setTargetPosition] = useState<THREE.Vector3 | null>(null);
    const [isCommunicating, setIsCommunicating] = useState(false);
    const [lastActionTime, setLastActionTime] = useState(0);

    // Refs for state without re-rendering loop
    const stateRef = useRef({
        state: 'Idle' as CompanionState,
        target: null as THREE.Vector3 | null,
        nextDecisionTime: 0,
    });

    // Load animations
    useEffect(() => {
        // Start with Idle
        if (actions['Idle']) actions['Idle'].reset().fadeIn(0.5).play();

        return () => {
            // Cleanup
            Object.keys(actions).forEach(key => actions[key]?.fadeOut(0.5));
        };
    }, [actions]);

    // Handle State Changes
    useEffect(() => {
        const currentAction = actions[currentState];
        const prevAction = actions[stateRef.current.state];

        if (stateRef.current.state !== currentState) {
            if (prevAction) prevAction.fadeOut(ANIM_TRANSITION_TIME);
            if (currentAction) {
                currentAction.reset().fadeIn(ANIM_TRANSITION_TIME).play();
                // If it's a one-off animation (like Wave), return to Idle after
                if (['Wave', 'Jump', 'Yes', 'No', 'Dance'].includes(currentState)) {
                    // We'll let the loop handle returning to idle/pick next action
                }
            }
            stateRef.current.state = currentState;
        }
    }, [currentState, actions]);

    // Main Logic Loop
    useFrame((state, delta) => {
        if (!group.current || !active) return;

        const now = state.clock.elapsedTime * 1000;
        const current = stateRef.current;

        // Movement Logic
        if (current.state === 'Walking' && current.target) {
            const position = group.current.position;
            const target = current.target;

            const direction = new THREE.Vector3().subVectors(target, position);
            direction.y = 0; // Keep on ground
            const distance = direction.length();

            if (distance < 0.1) {
                // Reached destination
                setCurrentState('Idle');
                current.target = null;
                current.nextDecisionTime = now + MIN_IDLE_TIME + Math.random() * (MAX_IDLE_TIME - MIN_IDLE_TIME);
            } else {
                // Move towards target
                direction.normalize();
                position.add(direction.multiplyScalar(WALK_SPEED * delta));

                // Face target
                const lookTarget = new THREE.Vector3().addVectors(position, direction);
                group.current.lookAt(lookTarget);
            }
        }
        // Decision Logic
        else if (now > current.nextDecisionTime && !isCommunicating) {
            // Decide what to do next
            const roll = Math.random();

            if (roll < 0.6) {
                // Walk somewhere new
                const newTarget = getRandomPointInCircle(WANDER_RADIUS);
                setTargetPosition(newTarget);
                current.target = newTarget;
                setCurrentState('Walking');
                // Set next decision time to "infinity" until we reach the target
                current.nextDecisionTime = Number.MAX_VALUE;
            } else if (roll < 0.8) {
                // Just idle longer
                current.nextDecisionTime = now + MIN_IDLE_TIME;
                setCurrentState('Idle');
            } else {
                // Do a fun action
                const funActions: CompanionState[] = ['Dance', 'Wave', 'Jump'];
                const randomAction = funActions[Math.floor(Math.random() * funActions.length)];
                setCurrentState(randomAction);
                // Reset to idle after a few seconds
                current.nextDecisionTime = now + 4000;
            }
        }

        // Auto-revert from fun actions if time is up
        if (['Dance', 'Wave', 'Jump'].includes(current.state) && now > current.nextDecisionTime) {
            setCurrentState('Idle');
            current.nextDecisionTime = now + MIN_IDLE_TIME;
        }
    });

    const handlePointerDown = () => {
        // Interacting makes it wave or respond
        setIsCommunicating(true);
        setCurrentState('Wave');
        setTimeout(() => {
            setIsCommunicating(false);
            stateRef.current.nextDecisionTime = 0; // Force new decision immediately
        }, 2000);
    };

    return (
        <group
            ref={group}
            dispose={null}
            scale={scale}
            onClick={handlePointerDown}
        >
            <primitive object={clone} />

            {/* Name Tag */}
            <Float speed={2} rotationIntensity={0.2} floatIntensity={0.2}>
                <Text
                    position={[0, 2.5, 0]}
                    fontSize={0.2}
                    color="#ffffff"
                    anchorX="center"
                    anchorY="middle"
                    outlineWidth={0.02}
                    outlineColor="#000000"
                >
                    {name}
                </Text>
            </Float>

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
    version: '1.0.0',
    kind: '3d',
    entry: 'index.tsx',
    description: 'A friendly robot companion that explores your space.',
    author: 'StickerNest',
    tags: ['spatial', 'ai', 'companion', 'robot', 'interactive'],
    inputs: {
        'companion:setName': {
            type: 'string',
            description: 'Set companion name',
        },
        'companion:toggle': {
            type: 'boolean',
            description: 'Toggle movement',
        },
    },
    outputs: {},
    capabilities: {
        draggable: true,
        resizable: true, // Though we handle scale internally via props usually
        rotatable: true,
        supports3d: true,
    },
    io: {
        inputs: ['companion:setName', 'companion:toggle'],
        outputs: [],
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

/**
 * DartBoardGame - VR Experience
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { DartBoard } from './DartBoard';
import { Dart } from './Dart';
import { ThrowController } from './ThrowController';
import { DartData, GrabState, ThrowData, DartConfig } from './types';
import { useXRHaptics } from '../../xr/widget-handles/hooks/useXRHaptics';

// Physics Constants
const GRAVITY = new THREE.Vector3(0, -9.81, 0);
const DRAG_COEFFICIENT = 0.5; // Air resistance
const STABILIZATION_FACTOR = 5.0; // How strongly flights correct orientation

// Pre-allocated scratch variables for physics calculations (avoid GC in useFrame)
const _tempVec3A = new THREE.Vector3();
const _tempVec3B = new THREE.Vector3();
const _tempVec3C = new THREE.Vector3();
const _tempVec2 = new THREE.Vector2();
const _tempQuat = new THREE.Quaternion();
const _tempMat4 = new THREE.Matrix4();
const _gravityDelta = new THREE.Vector3();
const _dragDelta = new THREE.Vector3();
const _velocityDelta = new THREE.Vector3();

export interface DartBoardGameProps {
    enabled?: boolean;
    position?: [number, number, number];
    onGameEnd?: (score: number) => void;
}

export function DartBoardGame({ enabled = true, position = [0, 1.6, -2.5], onGameEnd }: DartBoardGameProps) {
    const { camera } = useThree();
    const { triggerHaptic } = useXRHaptics();

    // Game State
    const [score, setScore] = useState(0);
    const [darts, setDarts] = useState<DartData[]>([]);

    // Hand State
    const [grabState, setGrabState] = useState<GrabState>({
        isGrabbed: false,
        grabTime: 0,
        positionHistory: [],
        rotationHistory: []
    });

    // Spawned Dart (Ready to grab)
    // We keep track if the user has grabbed the "spawned" dart.
    // If no dart is grabbed, we show one at spawn point.
    // If grabbed, we create a new DartData and add to 'darts' list (active).

    // Physics Refs
    const lastUpdate = useRef(Date.now());

    // Board Position (Vector3)
    const boardPos = new THREE.Vector3(...position);

    // Spawn Position Logic
    // Should float in front of user, slightly down.
    const spawnRef = useRef<THREE.Group>(null);

    useFrame(() => {
        if (spawnRef.current) {
            // Lerp spawn point to stay near camera but not jittery
            // Using scratch variables to avoid allocations
            _tempVec3A.copy(camera.position);
            _tempVec3B.set(0, 0, -1).applyQuaternion(camera.quaternion);
            _tempVec3A.add(_tempVec3B.multiplyScalar(0.4)); // 40cm in front
            _tempVec3A.y -= 0.2; // 20cm down
            _tempVec3A.x += 0.2; // 20cm right (assume right handed default? or center)

            spawnRef.current.position.lerp(_tempVec3A, 0.1);
            spawnRef.current.lookAt(camera.position);
            spawnRef.current.rotateY(Math.PI); // Face away from camera (face target)
            spawnRef.current.rotateX(Math.PI / 2); // Lay flat? or point forward?
            // Darts usually point forward.
        }
    });

    // Handle Grab
    const handleGrab = useCallback((hand: 'left' | 'right', pos: THREE.Vector3) => {
        // Logic: If hand is close to Spawn Point, allow grab.
        // Or just always allow grab if "summoning"?
        // User said: "The darts showd spawn so theyre in a very short reach."

        // Simple collision check with Spawn Point
        if (spawnRef.current) {
            const dist = pos.distanceTo(spawnRef.current.position);
            if (dist < 0.2) { // 20cm grab radius
                setGrabState({
                    isGrabbed: true,
                    hand,
                    grabTime: Date.now(),
                    positionHistory: [],
                    rotationHistory: []
                });

                // Create a new Active Dart
                const newDart: DartData = {
                    id: Math.random().toString(36).substr(2, 9),
                    config: { id: 'std', color: '#e04f5f', weight: 0.022, length: 0.15 },
                    flight: {
                        position: pos.clone(),
                        velocity: new THREE.Vector3(),
                        rotation: new THREE.Quaternion(), // Will be set by controller
                        angularVelocity: new THREE.Vector3(),
                        isStuck: false
                    }
                };

                setDarts(prev => [...prev, newDart]);
                triggerHaptic(hand, 0.5, 50);
            }
        }
    }, [triggerHaptic]);

    // Handle Throw (Release)
    const handleThrow = useCallback((data: ThrowData) => {
        setGrabState(prev => ({ ...prev, isGrabbed: false }));

        // Update the *last* added dart (the one we were holding)
        setDarts(prev => {
            const newDarts = [...prev];
            const activeDart = newDarts[newDarts.length - 1]; // The one we just added on grab
            if (activeDart) {
                activeDart.flight.velocity = data.velocity;
                activeDart.flight.position = data.position;
                activeDart.flight.rotation = data.rotation;
                // Add some spin?
            }
            return newDarts;
        });
    }, []);

    // Held Position Update
    const handleHeldUpdate = useCallback((pos: THREE.Vector3, rot: THREE.Quaternion) => {
        if (!grabState.isGrabbed) return;
        // Update visual of the dart being held (the last one in array)
        // Actually, we can just update mutable ref if performance matters, 
        // but for React state syncing, we might lag.
        // Better: The <Dart> component handles "isHeld" by checking if it matches the active ID?
        // Or we pass refs.

        // Optimization: Don't set state every frame. 
        // We'll use a ref for the "Held Dart Transform" and pass it down.
    }, [grabState.isGrabbed]);

    // Refs for Held Dart (to avoid re-renders)
    const heldPosRef = useRef(new THREE.Vector3());
    const heldRotRef = useRef(new THREE.Quaternion());

    const onHeldPosUpdate = (p: THREE.Vector3, r: THREE.Quaternion) => {
        heldPosRef.current.copy(p);
        heldRotRef.current.copy(r);
        // Also Force Update? 
        // The <Dart> component uses useFrame to read these refs if we pass them?
        // No, we passed values in props in previous step.
        // Let's change <Dart> to accept refs or just update its own local ref if we expose it?
        // Actually, standard React-Three pattern: 
        // Just update the dart data flight position directly in a mutable way for held loop?

        // We'll find the active dart index and update it in a Ref list, 
        // then useFrame to sync.
    };

    // Physics Loop
    useFrame((state, delta) => {
        if (!enabled) return;

        const time = state.clock.getElapsedTime(); // or just use delta

        // We iterate active darts
        setDarts(prevDarts => {
            let needsUpdate = false;

            const nextDarts = prevDarts.map((dart, i) => {
                // If held, do nothing (controller logic handles position, or we update it here from refs)
                if (grabState.isGrabbed && i === prevDarts.length - 1) {
                    // specific handling for held dart to sync with controller
                    // But actually ThrowController calls onHeldPosUpdate. 
                    // We can inject that position here if we want State to reflect it, 
                    // but simpler to let specific HeldDart component handle it.
                    // For now, let's assume 'Held' visual is handled by <Dart> reading props/refs.
                    return dart;
                }

                if (dart.flight.isStuck) return dart;

                // Physics Update
                needsUpdate = true;

                // Use scratch variables instead of cloning (avoid GC)
                const v = _tempVec3A.copy(dart.flight.velocity);
                const p = _tempVec3B.copy(dart.flight.position);

                // Gravity - use scratch variable
                _gravityDelta.copy(GRAVITY).multiplyScalar(delta);
                v.add(_gravityDelta);

                // Drag (Simplified Fd = -0.5 * Cd * A * rho * v^2)
                // v -= v * drag * delta
                _dragDelta.copy(v).multiplyScalar(delta * 0.1);
                v.sub(_dragDelta);

                // Move - use scratch variable
                _velocityDelta.copy(v).multiplyScalar(delta);
                p.add(_velocityDelta);

                // Orientation (Aerodynamics)
                // Dart tends to align with velocity vector
                if (v.length() > 0.5) {
                    // Reuse scratch quaternion and matrix
                    _tempVec3C.set(0, 0, 0);
                    _tempMat4.lookAt(_tempVec3C, v, _tempVec3C.set(0, 1, 0));
                    _tempQuat.setFromRotationMatrix(_tempMat4);
                    dart.flight.rotation.slerp(_tempQuat, delta * STABILIZATION_FACTOR);
                }

                // Collision Check with Board
                // Simple Plane/Cylinder Check
                // Board is at 'position', facing -Z? (or looking at camera?)
                // We approximated Board as a cylinder radius 0.225, thinkness 0.04
                // Position is center.

                // Check distance to board center plane
                // Let's assume board is facing +Z (normals pointing to user) for simplicity
                // or we transform dart pos to board local space.

                // boardPlaneNormal would be (0, 0, 1) - not needed as variable
                // We need actual board orientation.
                // We assume simple board at fixed pos for now.

                const distToBoard = p.distanceTo(boardPos);

                if (distToBoard < 0.3) {
                    // Detailed check
                    // Project P onto Board Plane
                    if (p.z < boardPos.z + 0.02 && p.z > boardPos.z - 0.02) {
                        // Check radius - use scratch Vector2
                        _tempVec2.set(p.x - boardPos.x, p.y - boardPos.y);
                        const distFromCenter = _tempVec2.length();
                        if (distFromCenter < 0.225) {
                            // HIT!
                            triggerHaptic('both', 0.8, 40);
                            // Play sound (mock)

                            // Score Calc
                            // (Simplified 100 points for now)

                            // Clone scratch variables when persisting to state
                            return {
                                ...dart,
                                flight: {
                                    ...dart.flight,
                                    position: p.clone(),
                                    isStuck: true,
                                    stuckPoint: p.clone()
                                },
                                scoreValue: 50
                            };
                        }
                    }
                }

                // Floor check
                if (p.y < 0) {
                    // Clone scratch variables when persisting to state
                    return {
                        ...dart,
                        flight: {
                            ...dart.flight,
                            position: p.clone(),
                            velocity: new THREE.Vector3(0, 0, 0),
                            isStuck: true, // Stuck in floor
                            stuckPoint: p.clone(),
                        }
                    };
                }

                // Clone scratch variables when persisting to state
                return {
                    ...dart,
                    flight: {
                        ...dart.flight,
                        position: p.clone(),
                        velocity: v.clone()
                    }
                };
            });

            return needsUpdate ? nextDarts : prevDarts;
        });
    });

    return (
        <group>
            {/* Spawn Point Visual (Floating Dart) */}
            {!grabState.isGrabbed && (
                <group ref={spawnRef}>
                    <mesh>
                        {/* Ghost Dart */}
                        {/*<Dart data={...} />*/}
                        <meshBasicMaterial color="white" wireframe opacity={0.5} transparent />
                    </mesh>
                    <Dart
                        data={{
                            id: 'spawn',
                            config: { color: 'white', id: 's', weight: 0, length: 0 },
                            flight: {
                                position: new THREE.Vector3(),
                                velocity: new THREE.Vector3(),
                                rotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2),
                                angularVelocity: new THREE.Vector3(),
                                isStuck: false
                            }
                        }}
                    />
                    <Text position={[0, 0.1, 0]} fontSize={0.05} color="white">Grab!</Text>
                </group>
            )}

            {/* The Board */}
            <DartBoard position={position} />

            {/* Active Darts */}
            {darts.map((dart, i) => {
                const isHeld = grabState.isGrabbed && i === darts.length - 1;
                return (
                    <Dart
                        key={dart.id}
                        data={dart}
                        isHeld={isHeld}
                        heldPosition={isHeld ? heldPosRef.current : undefined}
                        heldRotation={isHeld ? heldRotRef.current : undefined}
                    />
                );
            })}

            {/* Controller */}
            <ThrowController
                enabled={enabled}
                grabState={grabState}
                onGrab={handleGrab}
                onThrow={handleThrow}
                onHeldPositionUpdate={onHeldPosUpdate}
                onHaptic={triggerHaptic}
            />
        </group>
    );
}

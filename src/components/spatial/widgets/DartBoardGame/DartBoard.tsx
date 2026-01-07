import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';

export interface DartBoardProps {
    position?: [number, number, number];
    onHit?: (point: THREE.Vector3, score: number) => void;
}

export function DartBoard({ position = [0, 0, 0], onHit }: DartBoardProps) {
    // Simple procedural texture or geometry for dartboard

    // Dimensions (standard)
    // Outer diameter: 451mm (~0.45m)
    // Bullseye: 12.7mm

    const boardRadius = 0.225;
    const thickness = 0.04; // 4cm thick

    return (
        <group position={position}>
            {/* Main Board Body */}
            <mesh receiveShadow castShadow rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[boardRadius, boardRadius, thickness, 32]} />
                <meshStandardMaterial color="#1a1a1a" />
            </mesh>

            {/* Face (Rings) */}
            <group position={[0, 0, thickness / 2 + 0.001]}>
                {/* Outer Double Ring (Red/Green) */}
                <Ring radius={0.17} width={0.01} color="#e04f5f" />

                {/* Inner Triple Ring (Red/Green) */}
                <Ring radius={0.10} width={0.01} color="#4ade80" />

                {/* Bullseye Outer (Green) */}
                <mesh position={[0, 0, 0.001]}>
                    <circleGeometry args={[0.03, 32]} />
                    <meshStandardMaterial color="#4ade80" />
                </mesh>

                {/* Bullseye Inner (Red) */}
                <mesh position={[0, 0, 0.002]}>
                    <circleGeometry args={[0.012, 32]} />
                    <meshStandardMaterial color="#e04f5f" />
                </mesh>

                {/* Divider Lines (Spokes) */}
                {Array.from({ length: 20 }).map((_, i) => (
                    <mesh key={i} rotation={[0, 0, (i * Math.PI * 2) / 20]}>
                        <planeGeometry args={[0.002, boardRadius * 2]} />
                        <meshStandardMaterial color="#cccccc" />
                    </mesh>
                ))}

                {/* Numbers */}
                {Array.from({ length: 20 }).map((_, i) => {
                    const angle = (i * Math.PI * 2) / 20;
                    // Standard dartboard number order (approximate for now, just 1-20 sequentially for demo)
                    // Real order: 20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5
                    const numbers = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
                    const num = numbers[i];

                    return (
                        <group
                            key={i}
                            position={[
                                Math.sin(angle) * (boardRadius + 0.04),
                                Math.cos(angle) * (boardRadius + 0.04),
                                0
                            ]}
                            rotation={[0, 0, -angle]} // Keep text upright relative to center? or upright relative to world?
                        // Actually dartboard numbers are usually upright relative to the board center (rotated)
                        >
                            <Text
                                fontSize={0.04}
                                color="white"
                                anchorX="center"
                                anchorY="middle"
                                rotation={[0, 0, angle]} // Counter-rotate to stay upright? No, they usually follow the rim.
                            >
                                {num.toString()}
                            </Text>
                        </group>
                    );
                })}
            </group>

            {/* Wall Backing / Surround */}
            <mesh position={[0, 0, -0.02]} receiveShadow>
                <boxGeometry args={[0.6, 0.6, 0.02]} />
                <meshStandardMaterial color="#333" />
            </mesh>
        </group>
    );
}

function Ring({ radius, width, color }: { radius: number, width: number, color: string }) {
    return (
        <mesh position={[0, 0, 0]}>
            <ringGeometry args={[radius, radius + width, 32]} />
            <meshStandardMaterial color={color} side={THREE.DoubleSide} />
        </mesh>
    );
}

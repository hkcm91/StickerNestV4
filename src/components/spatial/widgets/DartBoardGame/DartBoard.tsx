import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Text } from '@react-three/drei';

export interface DartBoardProps {
    position?: [number, number, number];
    onHit?: (point: THREE.Vector3, score: number) => void;
}

export function DartBoard({ position = [0, 0, 0], onHit }: DartBoardProps) {
    const groupRef = useRef<THREE.Group>(null);
    const { camera } = useThree();

    useFrame(() => {
        if (groupRef.current) {
            // Billboard behavior: Look at camera
            // We only want yaw rotation usually, but for a hanging board, let's just face directly.
            // We look at camera position, but keeping UP vector (0,1,0) if possible?
            // Simple lookAt is fine for free floating widget.
            groupRef.current.lookAt(camera.position);
        }
    });

    const boardRadius = 0.225;
    const thickness = 0.04; // 4cm thick

    return (
        <group ref={groupRef} position={position}>
            {/* 
         Group looks at Camera (Z axis points to camera).
         Cylinder (Y-up). 
         We want Face (Top) to point to Camera (+Z).
         Rotate X -90 deg (-PI/2).
      */}
            <group rotation={[-Math.PI / 2, 0, 0]}>

                {/* Main Board Body */}
                <mesh receiveShadow castShadow>
                    <cylinderGeometry args={[boardRadius, boardRadius, thickness, 32]} />
                    <meshStandardMaterial color="#1a1a1a" />
                </mesh>

                {/* Face (Rings) */}
                <group position={[0, thickness / 2 + 0.001, 0]}> {/* On Top (+Y) */}

                    {/* Note: I moved this group to align with Cylinder Y-up structure for easier logic */}

                    {/* Outer Double Ring (Red/Green) */}
                    <Ring radius={0.17} width={0.01} color="#e04f5f" />

                    {/* Inner Triple Ring (Red/Green) */}
                    <Ring radius={0.10} width={0.01} color="#4ade80" />

                    {/* Bullseye Outer (Green) */}
                    <mesh position={[0, 0, 0.001]} rotation={[-Math.PI / 2, 0, 0]}>
                        <circleGeometry args={[0.03, 32]} />
                        <meshStandardMaterial color="#4ade80" />
                    </mesh>

                    {/* Bullseye Inner (Red) */}
                    <mesh position={[0, 0, 0.002]} rotation={[-Math.PI / 2, 0, 0]}>
                        <circleGeometry args={[0.012, 32]} />
                        <meshStandardMaterial color="#e04f5f" />
                    </mesh>

                    {/* Divider Lines (Spokes) */}
                    {Array.from({ length: 20 }).map((_, i) => (
                        <mesh key={i} rotation={[0, (i * Math.PI * 2) / 20, 0]} position={[0, 0.001, 0]}>
                            <boxGeometry args={[0.002, 0.001, boardRadius * 2]} />
                            <meshStandardMaterial color="#cccccc" />
                        </mesh>
                    ))}

                    {/* Numbers */}
                    {Array.from({ length: 20 }).map((_, i) => {
                        const angle = (i * Math.PI * 2) / 20;
                        // Standard dartboard number order (approximate for now, just 1-20 sequentially for demo)
                        const numbers = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
                        const num = numbers[i];

                        return (
                            <group
                                key={i}
                                position={[
                                    Math.sin(angle) * (boardRadius + 0.04),
                                    0,
                                    Math.cos(angle) * (boardRadius + 0.04),
                                ]}
                                rotation={[-Math.PI / 2, 0, -angle]}
                            >
                                <Text
                                    fontSize={0.04}
                                    color="white"
                                    anchorX="center"
                                    anchorY="middle"
                                    rotation={[0, 0, angle]}
                                >
                                    {num.toString()}
                                </Text>
                            </group>
                        );
                    })}
                </group>

                {/* Surround/Wall behind */}
                <mesh position={[0, -0.02, 0]} receiveShadow>
                    <boxGeometry args={[0.6, 0.02, 0.6]} />
                    <meshStandardMaterial color="#333" />
                </mesh>

            </group>
        </group>
    );
}

function Ring({ radius, width, color }: { radius: number, width: number, color: string }) {
    return (
        <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[radius, radius + width, 32]} />
            <meshStandardMaterial color={color} side={THREE.DoubleSide} />
        </mesh>
    );
}

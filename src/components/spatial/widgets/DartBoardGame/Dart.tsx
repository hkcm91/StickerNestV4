import React, { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DartData } from './types';

export interface DartProps {
    data: DartData;
    isHeld?: boolean;
    heldPosition?: THREE.Vector3;
    heldRotation?: THREE.Quaternion;
}

export function Dart({ data, isHeld, heldPosition, heldRotation }: DartProps) {
    // Visuals for a Dart
    const color = data.config.color;

    // Update transform based on physics or hold
    const meshRef = React.useRef<THREE.Group>(null);

    useFrame(() => {
        if (!meshRef.current) return;

        if (isHeld && heldPosition && heldRotation) {
            meshRef.current.position.copy(heldPosition);
            meshRef.current.quaternion.copy(heldRotation);
            // Adjust for grip offset?
            // Usually held by the barrel, so mesh origin should be barrel center.
        } else {
            // Physics controlled
            meshRef.current.position.copy(data.flight.position);
            meshRef.current.quaternion.copy(data.flight.rotation);

            // Visualize Stuck
            if (data.flight.isStuck && data.flight.stuckPoint) {
                meshRef.current.position.copy(data.flight.stuckPoint);
                // Rotation is fixed at impact
            }
        }
    });

    return (
        <group ref={meshRef}>
            {/* Tip (Needle) */}
            <mesh position={[0, 0, -0.06]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.001, 0.001, 0.03, 8]} />
                <meshStandardMaterial color="#888" metalness={0.8} roughness={0.2} />
            </mesh>

            {/* Barrel (Grip) */}
            <mesh position={[0, 0, -0.03]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.004, 0.004, 0.05, 12]} />
                <meshStandardMaterial color={color} metalness={0.6} roughness={0.4} />
            </mesh>

            {/* Shaft */}
            <mesh position={[0, 0, 0.01]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.002, 0.002, 0.04, 8]} />
                <meshStandardMaterial color="white" />
            </mesh>

            {/* Flights (Fins) */}
            <group position={[0, 0, 0.03]}>
                <mesh rotation={[0, 0, 0]}>
                    <boxGeometry args={[0.001, 0.03, 0.03]} />
                    <meshStandardMaterial color={color} />
                </mesh>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                    <boxGeometry args={[0.001, 0.03, 0.03]} />
                    <meshStandardMaterial color={color} />
                </mesh>
            </group>
        </group>
    );
}

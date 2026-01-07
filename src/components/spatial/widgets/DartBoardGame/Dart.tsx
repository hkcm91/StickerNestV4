import React, { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DartData } from './types';

// Pre-created shared geometries for all darts (avoid recreating per instance)
const SHARED_GEOMETRIES = {
    tip: new THREE.CylinderGeometry(0.001, 0.001, 0.03, 8),
    barrel: new THREE.CylinderGeometry(0.004, 0.004, 0.05, 12),
    shaft: new THREE.CylinderGeometry(0.002, 0.002, 0.04, 8),
    flight: new THREE.BoxGeometry(0.001, 0.03, 0.03),
};

// ============================================================================
// Material Pooling (avoid creating new materials for same colors)
// ============================================================================

interface MaterialConfig {
    color: string;
    metalness?: number;
    roughness?: number;
}

const dartMaterialCache = new Map<string, THREE.MeshStandardMaterial>();

/**
 * Get a pooled material by configuration. Returns cached material if same
 * config was requested before, otherwise creates and caches a new one.
 */
function getPooledMaterial(config: MaterialConfig): THREE.MeshStandardMaterial {
    const key = `${config.color}-${config.metalness ?? 0}-${config.roughness ?? 1}`;

    let material = dartMaterialCache.get(key);
    if (!material) {
        material = new THREE.MeshStandardMaterial({
            color: config.color,
            metalness: config.metalness ?? 0,
            roughness: config.roughness ?? 1,
        });
        dartMaterialCache.set(key, material);
    }

    return material;
}

export interface DartProps {
    data: DartData;
    isHeld?: boolean;
    heldPosition?: THREE.Vector3;
    heldRotation?: THREE.Quaternion;
}

export function Dart({ data, isHeld, heldPosition, heldRotation }: DartProps) {
    // Visuals for a Dart
    const color = data.config.color;

    // Use pooled materials (shared across all darts with same colors)
    const materials = useMemo(() => ({
        tip: getPooledMaterial({ color: '#888', metalness: 0.8, roughness: 0.2 }),
        barrel: getPooledMaterial({ color, metalness: 0.6, roughness: 0.4 }),
        shaft: getPooledMaterial({ color: 'white' }),
        flight: getPooledMaterial({ color }),
    }), [color]);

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
            {/* Tip (Needle) - using shared geometry */}
            <mesh
                position={[0, 0, -0.06]}
                rotation={[Math.PI / 2, 0, 0]}
                geometry={SHARED_GEOMETRIES.tip}
                material={materials.tip}
            />

            {/* Barrel (Grip) - using shared geometry */}
            <mesh
                position={[0, 0, -0.03]}
                rotation={[Math.PI / 2, 0, 0]}
                geometry={SHARED_GEOMETRIES.barrel}
                material={materials.barrel}
            />

            {/* Shaft - using shared geometry */}
            <mesh
                position={[0, 0, 0.01]}
                rotation={[Math.PI / 2, 0, 0]}
                geometry={SHARED_GEOMETRIES.shaft}
                material={materials.shaft}
            />

            {/* Flights (Fins) - using shared geometry */}
            <group position={[0, 0, 0.03]}>
                <mesh
                    rotation={[0, 0, 0]}
                    geometry={SHARED_GEOMETRIES.flight}
                    material={materials.flight}
                />
                <mesh
                    rotation={[0, 0, Math.PI / 2]}
                    geometry={SHARED_GEOMETRIES.flight}
                    material={materials.flight}
                />
            </group>
        </group>
    );
}

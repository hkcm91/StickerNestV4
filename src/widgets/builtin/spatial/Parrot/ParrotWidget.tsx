
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useAnimations, Float } from '@react-three/drei';
import * as THREE from 'three';
import { WidgetManifest } from '../../../../types/manifest';
import { BuiltinWidget } from '../../types';

// Standard Three.js example Parrot model
const MODEL_URL = 'https://raw.githubusercontent.com/mrdoob/three.js/master/examples/models/gltf/Parrot.glb';

// ============================================================================
// Manifest
// ============================================================================

export const ParrotWidgetManifest: WidgetManifest = {
    id: 'stickernest.parrot-companion',
    name: 'Parrot Companion',
    description: 'A colorful parrot that flies around your space.',
    version: '1.0.0',
    kind: '3d',
    category: 'spatial',
    entry: 'stickernest.parrot-companion',
    tags: ['spatial', '3d', 'animal', 'fly', 'companion'],
    inputs: {},
    outputs: {},
    size: {
        width: 300,
        height: 300,
    },
    capabilities: {
        draggable: true,
        resizable: true,
    },
};

// ============================================================================
// Types
// ============================================================================

export interface ParrotProps {
    radius?: number;
    height?: number;
    speed?: number;
    active?: boolean;
}

// ============================================================================
// Component
// ============================================================================

export function Parrot3D({
    radius = 5,
    height = 2,
    speed = 1,
    active = true,
}: ParrotProps) {
    const group = useRef<THREE.Group>(null);
    const { scene, animations } = useGLTF(MODEL_URL);
    const { actions } = useAnimations(animations, group as any);

    // State
    const [isFlying, setIsFlying] = useState(true);

    // Refs for animation state
    const timeRef = useRef(0);
    const flightPathRef = useRef({
        center: new THREE.Vector3(0, 0, 0),
        yOffset: height,
        currentAngle: 0
    });

    // Initialize/Play animation
    useEffect(() => {
        // The Parrot model typically has one clip named "parrot_A_"
        const action = actions['parrot_A_'];
        if (action) {
            action.reset().fadeIn(0.5).play();
            // Speed up the flapping a bit
            action.timeScale = 2.5 * speed;
        }
        return () => {
            action?.fadeOut(0.5);
        };
    }, [actions, speed]);

    // Flight Logic
    useFrame((state, delta) => {
        if (!group.current || !active) return;

        timeRef.current += delta * speed;

        // Circular flight path with some vertical waviness
        const angle = timeRef.current * 0.5;
        const r = radius;

        // Calculate target position
        const x = Math.cos(angle) * r;
        const z = Math.sin(angle) * r;

        // Add some noise/variation to height
        const y = height + Math.sin(timeRef.current * 1.5) * 0.5;

        const targetPos = new THREE.Vector3(x, y, z);

        // Smoothly look at the direction we are flying
        // Create a point just ahead in the flight path
        const lookAheadAngle = angle + 0.1;
        const lookAtX = Math.cos(lookAheadAngle) * r;
        const lookAtZ = Math.sin(lookAheadAngle) * r;
        const lookAtY = y; // Look level or bank slightly?

        const lookTarget = new THREE.Vector3(lookAtX, lookAtY, lookAtZ);

        // Update position
        group.current.position.lerp(targetPos, 0.1);
        group.current.lookAt(lookTarget);

        // Bank into the turn (roll)
        // Parrot local axis: usually Z is forward, Y is up, X is right
        // To bank left (turning left), we rotate Z
        group.current.rotateZ(0.2); // Constant bank for circular constant turn
    });

    return (
        <group ref={group} scale={0.03}>
            <primitive object={scene} />
        </group>
    );
}

// ============================================================================
// Wrapper (Widget Standard)
// ============================================================================

export const ParrotWidget = {
    manifest: ParrotWidgetManifest,
    component: (props: any) => {
        return (
            // Use Float to add a layer of idle hovering movement on top of the flight path
            <Float
                speed={2}
                rotationIntensity={0.2}
                floatIntensity={0.5}
                floatingRange={[0.1, 0.3]} // Small vertical range since we handle main movement manually
            >
                <Parrot3D {...props} />
            </Float>
        );
    },
};


import React, { useMemo } from 'react';
import { Gltf, Html } from '@react-three/drei';
import { useRoomComposer } from '../../../services/room-composer/useRoomComposer';
import { getRoomComposer } from '../../../services/room-composer/RoomComposer';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * RoomComposerRenderer
 * ====================
 * Renders the active room from the RoomComposer service.
 * Supports:
 * - Dynamic GLTF loading for room shell
 * - Dynamic decoration placement
 * - Connection to RoomComposer state
 */
export function RoomComposerRenderer() {
    const { currentRoom, isLoading } = useRoomComposer();
    const composer = useMemo(() => getRoomComposer(), []);

    // Memoize the room model URL
    const roomModelUrl = useMemo(() => {
        if (!currentRoom) return null;
        return (currentRoom.customProperties?.modelUrl as string) || null;
    }, [currentRoom]);

    // Memoize resolved decorations
    const decorationUrls = useMemo(() => {
        if (!currentRoom) return new Map<string, string>();
        const resolved = (currentRoom.customProperties?.resolvedDecorations as Record<string, string>) || {};
        return new Map(Object.entries(resolved));
    }, [currentRoom]);

    // Decoration placements
    const placedDecorations = useMemo(() => {
        if (!currentRoom) return [];

        // Get template from composer
        const template = composer.getTemplate(currentRoom.templateId);
        if (!template) return [];

        // Get placements from room state
        const placements: Array<{
            url: string;
            position: [number, number, number];
            rotation: [number, number, number];
            scale: [number, number, number];
            id: string;
        }> = [];

        for (const [slotId, decorationId] of currentRoom.decorations) {
            // Find the slot definition
            const slot = template.decorationSlots.find(s => s.id === slotId);

            // Find local decoration URL
            const url = decorationUrls.get(decorationId);

            if (slot && url) {
                placements.push({
                    url,
                    position: [slot.position.x, slot.position.y, slot.position.z],
                    rotation: [slot.rotation.x, slot.rotation.y, slot.rotation.z],
                    scale: slot.scale ? [slot.scale.x, slot.scale.y, slot.scale.z] : [1, 1, 1],
                    id: `${slotId}-${decorationId}`
                });
            }
        }

        return placements;
    }, [currentRoom, decorationUrls, composer]);

    if (!currentRoom) return null;

    return (
        <group name="room-composer-root">
            {/* Loading Indicator - Simplified without useProgress */}
            {isLoading && (
                <Html center>
                    <div style={{
                        color: 'white',
                        background: 'rgba(0,0,0,0.8)',
                        padding: '20px',
                        borderRadius: '12px',
                        fontFamily: 'sans-serif',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(255,255,255,0.1)'
                    }}>
                        <h3>Loading Room...</h3>
                    </div>
                </Html>
            )}

            {/* Main Room Shell */}
            {roomModelUrl && (
                <Gltf
                    src={roomModelUrl}
                    receiveShadow
                    castShadow
                />
            )}

            {/* Decorations */}
            {placedDecorations.map(placement => (
                <group
                    key={placement.id}
                    position={placement.position}
                    rotation={placement.rotation}
                    scale={placement.scale}
                >
                    <Gltf
                        src={placement.url}
                        receiveShadow
                        castShadow
                    />
                </group>
            ))}
        </group>
    );
}


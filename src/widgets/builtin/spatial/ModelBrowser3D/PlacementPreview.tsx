
import React, { useRef, useCallback, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR, useXRInputSourceState } from '@react-three/xr';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { usePlacedModelsStore, useIsPlacing } from './store/usePlacedModelsStore';
import { useCanvasStore } from '../../../../state/useCanvasStore';
import { ParrotWidgetManifest } from '../Parrot/ParrotWidget';
import type { WidgetInstance } from '../../../../types/domain';
import { useSpatialFeedback } from '../../../../hooks/useSpatialFeedback';

interface PlacementPreviewProps {
    feedback?: ReturnType<typeof useSpatialFeedback>;
}

export function PlacementPreview({ feedback: feedbackProp }: PlacementPreviewProps) {
    // Use prop or hook
    const hookFeedback = useSpatialFeedback();
    const feedback = feedbackProp || hookFeedback;

    const isPlacing = useIsPlacing();
    const placingUrl = usePlacedModelsStore((s) => s.placingModelUrl);
    const confirmPlacingStore = usePlacedModelsStore((s) => s.confirmPlacing);
    const cancelPlacingStore = usePlacedModelsStore((s) => s.cancelPlacing);
    const addWidget = useCanvasStore((s) => s.addWidget);
    // Get the widgets Map directly, then memoize the count to avoid infinite loops
    const widgetsMap = useCanvasStore((s) => s.widgets);
    const widgetCount = useMemo(() => widgetsMap?.size ?? 0, [widgetsMap]);
    const canvasId = useCanvasStore((s) => s.canvasId);

    // Wrap store actions with feedback
    const confirmPlacing = useCallback((position: { x: number; y: number; z: number }) => {
        feedback.place();

        if (placingUrl?.startsWith('widget:')) {
            const widgetDefId = placingUrl.replace('widget:', '');

            // Resolve manifest (Currently hardcoded for Parrot to avoid circular deps with builtin index)
            const manifest = widgetDefId === 'stickernest.parrot-companion' ? ParrotWidgetManifest : null;

            if (manifest) {
                // Create proper WidgetInstance
                const newWidget: WidgetInstance = {
                    id: `${widgetDefId}-${Date.now()}`,
                    canvasId: canvasId || 'sandbox',
                    widgetDefId,
                    version: manifest.version,
                    name: manifest.name,
                    position: { x: position.x * 100 + 500, y: position.z * 100 + 500 },
                    width: manifest.size?.width || 300,
                    height: manifest.size?.height || 300,
                    sizePreset: 'md',
                    rotation: 0,
                    zIndex: widgetCount + 10,
                    state: {
                        spatialPosition: [position.x, position.y, position.z]
                    },
                    visible: true,
                    locked: false,
                    opacity: 1,
                    metadata: { source: 'user', spatial: true }
                };

                addWidget(newWidget);
            }

            confirmPlacingStore(position);
        } else {
            confirmPlacingStore(position);
        }
    }, [feedback, confirmPlacingStore, placingUrl, addWidget, widgetCount, canvasId]);

    const cancelPlacing = useCallback(() => {
        feedback.cancel();
        cancelPlacingStore();
    }, [feedback, cancelPlacingStore]);

    const previewRef = useRef<THREE.Group>(null);
    const currentPositionRef = useRef<THREE.Vector3>(new THREE.Vector3());

    const rightController = useXRInputSourceState('controller', 'right');
    const { camera, raycaster, pointer } = useThree();
    const xrSession = useXR((state) => state.session);

    const groundPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
    const intersectionPoint = useRef(new THREE.Vector3());
    const localRaycaster = useRef(new THREE.Raycaster());

    useFrame(() => {
        if (!isPlacing || !previewRef.current) return;

        let hitPoint: THREE.Vector3 | null = null;

        if (xrSession && rightController?.object) {
            // VR mode - raycast from controller
            const position = new THREE.Vector3();
            const direction = new THREE.Vector3(0, 0, -1);
            const quaternion = new THREE.Quaternion();

            rightController.object.getWorldPosition(position);
            rightController.object.getWorldQuaternion(quaternion);
            direction.applyQuaternion(quaternion);

            localRaycaster.current.set(position, direction);

            if (localRaycaster.current.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
                hitPoint = intersectionPoint.current;
            }
        } else {
            // Desktop mode - raycast from mouse
            raycaster.setFromCamera(pointer, camera);
            if (raycaster.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
                hitPoint = intersectionPoint.current;
            }
        }

        if (hitPoint) {
            previewRef.current.position.copy(hitPoint);
            previewRef.current.visible = true;
            currentPositionRef.current.copy(hitPoint);
        } else {
            previewRef.current.visible = false;
        }
    });

    // Desktop click handler - place model on click
    const handleFloorClick = useCallback((e: ThreeEvent<MouseEvent>) => {
        if (!isPlacing || xrSession) return; // Only handle desktop clicks
        e.stopPropagation();

        const pos = currentPositionRef.current;
        console.log('[PlacementPreview] Desktop click to place at:', pos.x, pos.y, pos.z);
        confirmPlacing({ x: pos.x, y: pos.y, z: pos.z });
    }, [isPlacing, xrSession, confirmPlacing]);

    // Right-click to cancel placement
    const handleContextMenu = useCallback((e: ThreeEvent<MouseEvent>) => {
        if (!isPlacing) return;
        e.stopPropagation();
        console.log('[PlacementPreview] Right-click to cancel placement');
        cancelPlacing();
    }, [isPlacing, cancelPlacing]);

    if (!isPlacing || !placingUrl) return null;

    return (
        <>
            {/* Invisible floor plane for click capture in desktop mode */}
            {!xrSession && (
                <mesh
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={[0, 0.001, 0]}
                    onClick={handleFloorClick}
                    onContextMenu={handleContextMenu}
                >
                    <planeGeometry args={[100, 100]} />
                    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
            )}

            <group ref={previewRef}>
                {/* Ghost preview box */}
                <mesh>
                    <boxGeometry args={[0.5, 0.5, 0.5]} />
                    <meshBasicMaterial color="#8b5cf6" transparent opacity={0.3} wireframe />
                </mesh>

                {/* Placement marker */}
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                    <ringGeometry args={[0.2, 0.3, 32]} />
                    <meshBasicMaterial color="#22c55e" transparent opacity={0.5} />
                </mesh>
            </group>
        </>
    );
}

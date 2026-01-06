/**
 * HomeBuilder3D - Native 3D Widget Component
 *
 * Renders directly in the existing Three.js context (no separate Canvas).
 * Works with the Native3DWidgetManager for VR/AR experiences.
 *
 * Features:
 * - VR controller support for wall/floor placement
 * - Physics-enabled walls and floors
 * - Grid snapping
 * - Works alongside other spatial widgets
 * - Spatial context awareness (AR/VR mode, interaction mode)
 * - AR surface detection integration
 */

import { useRef, useState, useCallback, useEffect, Suspense } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR, useXRInputSourceState, useXREvent } from '@react-three/xr';
import { Physics } from '@react-three/rapier';
import { Text, Line } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingScene } from './components/BuildingRenderer';
import { useBuildingStore, useBuildingMode, usePlacementState, useGridConfig } from './store/useBuildingStore';
import { snapToGrid, WALL_HEIGHT } from './types';
import { useSpatial3DContext } from '../../../../components/spatial/scene/Spatial3DContext';

// ============================================================================
// Types
// ============================================================================

export interface HomeBuilder3DProps {
  /** Initial position offset */
  position?: [number, number, number];
  /** Show building grid */
  showGrid?: boolean;
  /** Initial building mode */
  initialMode?: 'select' | 'wall' | 'floor' | 'erase';
  /** Enable physics debug view */
  debug?: boolean;
}

// ============================================================================
// VR Placement Handler
// ============================================================================

function VRPlacementHandler() {
  const mode = useBuildingMode();
  const placement = usePlacementState();
  const grid = useGridConfig();

  // Get spatial context for edit mode checking and AR surface detection
  const { canEdit, isARMode, floorSurfaces, emitEvent } = useSpatial3DContext();

  const startPlacement = useBuildingStore((s) => s.startPlacement);
  const updatePreview = useBuildingStore((s) => s.updatePreview);
  const addFloorPoint = useBuildingStore((s) => s.addFloorPoint);
  const confirmPlacement = useBuildingStore((s) => s.confirmPlacement);
  const cancelPlacement = useBuildingStore((s) => s.cancelPlacement);
  const setMode = useBuildingStore((s) => s.setMode);

  // VR controller states
  const rightController = useXRInputSourceState('controller', 'right');
  const leftController = useXRInputSourceState('controller', 'left');

  const lastTriggerRef = useRef<number>(0);
  const pointerPositionRef = useRef(new THREE.Vector3());

  // Ground plane for raycasting (fallback when no AR surfaces detected)
  const groundPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const raycaster = useRef(new THREE.Raycaster());
  const intersectionPoint = useRef(new THREE.Vector3());

  // Get controller ray intersection with ground (or AR floor surfaces)
  const getControllerGroundPosition = useCallback(
    (controller: typeof rightController): [number, number, number] | null => {
      if (!controller?.object) return null;

      // Get controller world position and direction
      const position = new THREE.Vector3();
      const direction = new THREE.Vector3(0, 0, -1);
      const quaternion = new THREE.Quaternion();

      controller.object.getWorldPosition(position);
      controller.object.getWorldQuaternion(quaternion);
      direction.applyQuaternion(quaternion);

      // Set up raycaster
      raycaster.current.set(position, direction);

      // In AR mode, try to raycast against detected floor surfaces first
      if (isARMode && floorSurfaces.length > 0) {
        // Use AR surface centroids as snap targets
        let closestDistance = Infinity;
        let closestPoint: [number, number, number] | null = null;

        for (const surface of floorSurfaces) {
          // Create a plane at the surface centroid with the surface normal
          const surfacePlane = new THREE.Plane();
          surfacePlane.setFromNormalAndCoplanarPoint(
            surface.normal,
            surface.centroid
          );

          const testPoint = new THREE.Vector3();
          if (raycaster.current.ray.intersectPlane(surfacePlane, testPoint)) {
            // Check if point is within the surface bounding box (with margin)
            const margin = 0.5; // 50cm margin
            const expandedBox = surface.boundingBox.clone().expandByScalar(margin);
            if (expandedBox.containsPoint(testPoint)) {
              const dist = position.distanceTo(testPoint);
              if (dist < closestDistance) {
                closestDistance = dist;
                closestPoint = [testPoint.x, testPoint.y, testPoint.z];
              }
            }
          }
        }

        if (closestPoint) {
          // Snap to grid if enabled
          if (grid.enabled) {
            closestPoint = snapToGrid(closestPoint, grid.cellSize);
          }
          return closestPoint;
        }
      }

      // Fallback: raycast to Y=0 ground plane (for VR/desktop)
      if (raycaster.current.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
        let point: [number, number, number] = [
          intersectionPoint.current.x,
          0,
          intersectionPoint.current.z,
        ];

        // Snap to grid if enabled
        if (grid.enabled) {
          point = snapToGrid(point, grid.cellSize);
        }

        return point;
      }

      return null;
    },
    [grid, isARMode, floorSurfaces]
  );

  // Handle trigger press (right controller for primary actions)
  useXREvent('selectstart', (event) => {
    if (event.inputSource.handedness !== 'right') return;
    if (mode !== 'wall' && mode !== 'floor') return;

    // Check if editing is allowed (interaction mode)
    if (!canEdit) {
      console.log('[HomeBuilder3D] Editing disabled - interaction mode is view');
      return;
    }

    const point = getControllerGroundPosition(rightController);
    if (!point) return;

    if (mode === 'wall') {
      if (!placement.isPlacing) {
        startPlacement(point);
      } else {
        confirmPlacement();
        // Emit event for other widgets/systems to react
        emitEvent('element-placed', { type: 'wall', position: point }, 'home-builder');
      }
    } else if (mode === 'floor') {
      if (!placement.isPlacing) {
        startPlacement(point);
      } else {
        addFloorPoint(point);
      }
    }
  });

  // Handle squeeze (grip) for secondary actions
  useXREvent('squeeze', (event) => {
    if (event.inputSource.handedness === 'right') {
      // Right squeeze: confirm floor / cancel placement
      if (mode === 'floor' && placement.isPlacing && placement.points.length >= 3) {
        if (!canEdit) {
          console.log('[HomeBuilder3D] Cannot confirm floor - interaction mode is view');
          return;
        }
        confirmPlacement();
        // Emit event for floor placement
        emitEvent('element-placed', { type: 'floor', points: placement.points }, 'home-builder');
      } else if (placement.isPlacing) {
        cancelPlacement();
      }
    } else if (event.inputSource.handedness === 'left') {
      // Left squeeze: cycle through modes (allowed even in view mode for switching tools)
      const modes: Array<'select' | 'wall' | 'floor' | 'erase'> = ['select', 'wall', 'floor', 'erase'];
      const currentIndex = modes.indexOf(mode);
      const nextMode = modes[(currentIndex + 1) % modes.length];
      setMode(nextMode);
    }
  });

  // Update preview position based on right controller
  useFrame(() => {
    if (!placement.isPlacing) return;

    const point = getControllerGroundPosition(rightController);
    if (point) {
      updatePreview(point);
      pointerPositionRef.current.set(point[0], 0.01, point[2]);
    }
  });

  return null;
}

// ============================================================================
// Desktop/Mouse Placement Handler (for non-VR)
// ============================================================================

function DesktopPlacementHandler() {
  const { camera, raycaster: threeRaycaster, pointer } = useThree();
  const xrSession = useXR((state) => state.session);

  const mode = useBuildingMode();
  const placement = usePlacementState();
  const grid = useGridConfig();

  // Get spatial context for AR mode and floor surfaces
  const { isARMode, floorSurfaces } = useSpatial3DContext();

  const startPlacement = useBuildingStore((s) => s.startPlacement);
  const updatePreview = useBuildingStore((s) => s.updatePreview);
  const addFloorPoint = useBuildingStore((s) => s.addFloorPoint);
  const confirmPlacement = useBuildingStore((s) => s.confirmPlacement);
  const cancelPlacement = useBuildingStore((s) => s.cancelPlacement);

  const groundPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const intersectionPoint = useRef(new THREE.Vector3());

  // Skip desktop handling when in XR
  if (xrSession) return null;

  const getGroundPosition = useCallback((): [number, number, number] | null => {
    threeRaycaster.setFromCamera(pointer, camera);

    // In AR mode with passthrough, try AR floor surfaces first
    if (isARMode && floorSurfaces.length > 0) {
      let closestDistance = Infinity;
      let closestPoint: [number, number, number] | null = null;

      for (const surface of floorSurfaces) {
        const surfacePlane = new THREE.Plane();
        surfacePlane.setFromNormalAndCoplanarPoint(surface.normal, surface.centroid);

        const testPoint = new THREE.Vector3();
        if (threeRaycaster.ray.intersectPlane(surfacePlane, testPoint)) {
          const margin = 0.5;
          const expandedBox = surface.boundingBox.clone().expandByScalar(margin);
          if (expandedBox.containsPoint(testPoint)) {
            const dist = camera.position.distanceTo(testPoint);
            if (dist < closestDistance) {
              closestDistance = dist;
              closestPoint = [testPoint.x, testPoint.y, testPoint.z];
            }
          }
        }
      }

      if (closestPoint) {
        if (grid.enabled) {
          closestPoint = snapToGrid(closestPoint, grid.cellSize);
        }
        return closestPoint;
      }
    }

    // Fallback to Y=0 ground plane
    if (threeRaycaster.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
      let point: [number, number, number] = [
        intersectionPoint.current.x,
        0,
        intersectionPoint.current.z,
      ];

      if (grid.enabled) {
        point = snapToGrid(point, grid.cellSize);
      }

      return point;
    }

    return null;
  }, [camera, threeRaycaster, pointer, grid, isARMode, floorSurfaces]);

  // Update preview on mouse move
  useFrame(() => {
    if (!placement.isPlacing) return;
    const point = getGroundPosition();
    if (point) {
      updatePreview(point);
    }
  });

  return null;
}

// ============================================================================
// Mode Indicator (floating text in VR)
// ============================================================================

function VRModeIndicator() {
  const mode = useBuildingMode();
  const placement = usePlacementState();
  const { camera } = useThree();
  const textRef = useRef<THREE.Group>(null);

  // Get spatial context for edit/view mode display
  const { canEdit, isARMode, interactionMode } = useSpatial3DContext();

  // Position text in front of user's view
  useFrame(() => {
    if (!textRef.current) return;

    const forward = new THREE.Vector3(0, -0.3, -1);
    forward.applyQuaternion(camera.quaternion);
    textRef.current.position.copy(camera.position).add(forward);
    textRef.current.quaternion.copy(camera.quaternion);
  });

  const getModeText = () => {
    // Show view mode warning if not in edit mode
    if (!canEdit) {
      return 'VIEW MODE - Switch to Edit to build';
    }

    switch (mode) {
      case 'wall':
        return placement.isPlacing ? 'Wall: Click end point' : 'Wall: Click start point';
      case 'floor':
        if (!placement.isPlacing) return 'Floor: Click to start';
        if (placement.points.length < 3) return `Floor: ${placement.points.length}/3 points`;
        return `Floor: ${placement.points.length} pts (Squeeze to finish)`;
      case 'erase':
        return 'Erase: Point at element';
      case 'select':
        return 'Select: Point at element';
      default:
        return '';
    }
  };

  const modeColors: Record<string, string> = {
    view: '#f59e0b', // Amber for view mode warning
    wall: '#8b5cf6',
    floor: '#22c55e',
    erase: '#ef4444',
    select: '#3b82f6',
  };

  // Additional info line showing AR mode and controls
  const getInfoText = () => {
    const arIndicator = isARMode ? '[AR] ' : '';
    return `${arIndicator}L-Squeeze: Switch mode | R-Squeeze: Confirm/Cancel`;
  };

  return (
    <group ref={textRef}>
      <Text
        fontSize={0.04}
        color={!canEdit ? modeColors.view : (modeColors[mode] || '#ffffff')}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.002}
        outlineColor="#000000"
      >
        {getModeText()}
      </Text>
      <Text
        position={[0, -0.05, 0]}
        fontSize={0.025}
        color="#9ca3af"
        anchorX="center"
        anchorY="middle"
      >
        {getInfoText()}
      </Text>
    </group>
  );
}

// ============================================================================
// Controller Pointer Visualization
// ============================================================================

function ControllerPointer() {
  const rightController = useXRInputSourceState('controller', 'right');
  const lineRef = useRef<THREE.Line>(null);
  const markerRef = useRef<THREE.Mesh>(null);

  const groundPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const raycaster = useRef(new THREE.Raycaster());
  const intersectionPoint = useRef(new THREE.Vector3());

  useFrame(() => {
    if (!rightController?.object || !lineRef.current || !markerRef.current) return;

    // Get controller position and direction
    const position = new THREE.Vector3();
    const direction = new THREE.Vector3(0, 0, -1);
    const quaternion = new THREE.Quaternion();

    rightController.object.getWorldPosition(position);
    rightController.object.getWorldQuaternion(quaternion);
    direction.applyQuaternion(quaternion);

    // Raycast to ground
    raycaster.current.set(position, direction);

    if (raycaster.current.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
      // Update line
      const lineGeometry = lineRef.current.geometry as THREE.BufferGeometry;
      const positions = lineGeometry.attributes.position.array as Float32Array;
      positions[0] = position.x;
      positions[1] = position.y;
      positions[2] = position.z;
      positions[3] = intersectionPoint.current.x;
      positions[4] = intersectionPoint.current.y;
      positions[5] = intersectionPoint.current.z;
      lineGeometry.attributes.position.needsUpdate = true;

      // Update marker
      markerRef.current.position.copy(intersectionPoint.current);
      markerRef.current.position.y = 0.02;
      markerRef.current.visible = true;
    } else {
      markerRef.current.visible = false;
    }
  });

  return (
    <group>
      {/* Pointer ray */}
      <line ref={lineRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={2}
            array={new Float32Array([0, 0, 0, 0, 0, -10])}
            itemSize={3}
          />
        </bufferGeometry>
        <lineBasicMaterial color="#8b5cf6" transparent opacity={0.5} />
      </line>

      {/* Ground marker */}
      <mesh ref={markerRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.05, 0.08, 32]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.8} />
      </mesh>
    </group>
  );
}

// ============================================================================
// Main HomeBuilder3D Component
// ============================================================================

export function HomeBuilder3D({
  position = [0, 0, 0],
  showGrid = true,
  initialMode = 'wall',
  debug = false,
}: HomeBuilder3DProps) {
  const xrSession = useXR((state) => state.session);
  const setMode = useBuildingStore((s) => s.setMode);

  // Set initial mode
  useEffect(() => {
    setMode(initialMode);
  }, [initialMode, setMode]);

  return (
    <group name="home-builder-3d" position={position}>
      <Suspense fallback={null}>
        <Physics gravity={[0, -9.81, 0]} debug={debug}>
          {/* Building scene with walls, floors, grid */}
          <BuildingScene showGrid={showGrid} />

          {/* Ground plane for walking */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
            <planeGeometry args={[100, 100]} />
            <meshStandardMaterial color="#1a1a2e" transparent opacity={0.3} />
          </mesh>
        </Physics>
      </Suspense>

      {/* VR input handling */}
      {xrSession && (
        <>
          <VRPlacementHandler />
          <VRModeIndicator />
          <ControllerPointer />
        </>
      )}

      {/* Desktop input handling */}
      {!xrSession && <DesktopPlacementHandler />}
    </group>
  );
}

export default HomeBuilder3D;

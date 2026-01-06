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

import { useRef, useCallback, useEffect, Suspense } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR, useXRInputSourceState, useXREvent } from '@react-three/xr';
import { Physics } from '@react-three/rapier';
import { Text, Line } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingScene } from './components/BuildingRenderer';
import { useBuildingStore, useBuildingMode, usePlacementState } from './store/useBuildingStore';
import { WALL_HEIGHT } from './types';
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
  const { gl } = useThree();

  // Get spatial context for edit mode checking, AR surface detection, and grid
  const { canEdit, isARMode, floorSurfaces, emitEvent, snapToGridXZ } = useSpatial3DContext();

  const startPlacement = useBuildingStore((s) => s.startPlacement);
  const updatePreview = useBuildingStore((s) => s.updatePreview);
  const addFloorPoint = useBuildingStore((s) => s.addFloorPoint);
  const confirmPlacement = useBuildingStore((s) => s.confirmPlacement);
  const cancelPlacement = useBuildingStore((s) => s.cancelPlacement);
  const setMode = useBuildingStore((s) => s.setMode);

  // VR controller states
  const rightController = useXRInputSourceState('controller', 'right');

  // Refs for robust state tracking across event handlers
  const currentPointRef = useRef<[number, number, number] | null>(null);
  const modeRef = useRef(mode);
  const placementRef = useRef(placement);
  const canEditRef = useRef(canEdit);

  // Keep refs in sync with state
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    placementRef.current = placement;
  }, [placement]);

  useEffect(() => {
    canEditRef.current = canEdit;
  }, [canEdit]);

  // Ground plane for raycasting (fallback when no AR surfaces detected)
  const groundPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const raycaster = useRef(new THREE.Raycaster());
  const intersectionPoint = useRef(new THREE.Vector3());

  // Get controller ray intersection with ground (or AR floor surfaces)
  const getControllerGroundPosition = useCallback(
    (controller: typeof rightController): [number, number, number] | null => {
      if (!controller?.object) {
        console.log('[HomeBuilder3D] No controller object available');
        return null;
      }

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
        let closestDistance = Infinity;
        let closestPoint: [number, number, number] | null = null;

        for (const surface of floorSurfaces) {
          const surfacePlane = new THREE.Plane();
          surfacePlane.setFromNormalAndCoplanarPoint(
            surface.normal,
            surface.centroid
          );

          const testPoint = new THREE.Vector3();
          if (raycaster.current.ray.intersectPlane(surfacePlane, testPoint)) {
            const margin = 0.5;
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
          return snapToGridXZ(closestPoint);
        }
      }

      // Fallback: raycast to Y=0 ground plane (for VR/desktop)
      if (raycaster.current.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
        const point: [number, number, number] = [
          intersectionPoint.current.x,
          0,
          intersectionPoint.current.z,
        ];
        return snapToGridXZ(point);
      }

      return null;
    },
    [isARMode, floorSurfaces, snapToGridXZ]
  );

  // Handle trigger press (right controller for primary actions)
  // Use refs to ensure we have the latest state values in the callback
  useXREvent('selectstart', (event) => {
    if (event.inputSource.handedness !== 'right') return;

    const currentMode = modeRef.current;
    const currentPlacement = placementRef.current;
    const currentCanEdit = canEditRef.current;

    console.log('[HomeBuilder3D] selectstart triggered', {
      mode: currentMode,
      isPlacing: currentPlacement.isPlacing,
      canEdit: currentCanEdit
    });

    if (currentMode !== 'wall' && currentMode !== 'floor') {
      console.log('[HomeBuilder3D] Not in wall/floor mode, ignoring trigger');
      return;
    }

    if (!currentCanEdit) {
      console.log('[HomeBuilder3D] Editing disabled - interaction mode is view');
      return;
    }

    // Use the cached point from the last frame update
    const point = currentPointRef.current;
    if (!point) {
      console.log('[HomeBuilder3D] No valid point from controller raycast');
      return;
    }

    console.log('[HomeBuilder3D] Processing placement at', point);

    if (currentMode === 'wall') {
      if (!currentPlacement.isPlacing) {
        console.log('[HomeBuilder3D] Starting wall placement at', point);
        startPlacement(point);
      } else {
        console.log('[HomeBuilder3D] Confirming wall placement');
        confirmPlacement();
        emitEvent('element-placed', { type: 'wall', position: point }, 'home-builder');
      }
    } else if (currentMode === 'floor') {
      if (!currentPlacement.isPlacing) {
        console.log('[HomeBuilder3D] Starting floor placement at', point);
        startPlacement(point);
      } else {
        console.log('[HomeBuilder3D] Adding floor point at', point);
        addFloorPoint(point);
      }
    }
  });

  // Handle squeeze (grip) for secondary actions
  useXREvent('squeeze', (event) => {
    const currentMode = modeRef.current;
    const currentPlacement = placementRef.current;
    const currentCanEdit = canEditRef.current;

    console.log('[HomeBuilder3D] squeeze triggered', {
      handedness: event.inputSource.handedness,
      mode: currentMode
    });

    if (event.inputSource.handedness === 'right') {
      // Right squeeze: confirm floor / cancel placement
      if (currentMode === 'floor' && currentPlacement.isPlacing && currentPlacement.points.length >= 3) {
        if (!currentCanEdit) {
          console.log('[HomeBuilder3D] Cannot confirm floor - interaction mode is view');
          return;
        }
        console.log('[HomeBuilder3D] Confirming floor with', currentPlacement.points.length, 'points');
        confirmPlacement();
        emitEvent('element-placed', { type: 'floor', points: currentPlacement.points }, 'home-builder');
      } else if (currentPlacement.isPlacing) {
        console.log('[HomeBuilder3D] Canceling placement');
        cancelPlacement();
      }
    } else if (event.inputSource.handedness === 'left') {
      // Left squeeze: cycle through modes
      const modes: Array<'select' | 'wall' | 'floor' | 'erase'> = ['select', 'wall', 'floor', 'erase'];
      const currentIndex = modes.indexOf(currentMode);
      const nextMode = modes[(currentIndex + 1) % modes.length];
      console.log('[HomeBuilder3D] Switching mode from', currentMode, 'to', nextMode);
      setMode(nextMode);
    }
  });

  // Update preview position and cache controller position every frame
  useFrame(() => {
    const point = getControllerGroundPosition(rightController);
    currentPointRef.current = point;

    if (placement.isPlacing && point) {
      updatePreview(point);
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

  // Get spatial context for AR mode, floor surfaces, and grid
  const { isARMode, floorSurfaces, snapToGridXZ } = useSpatial3DContext();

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
        // Snap to grid using context function
        return snapToGridXZ(closestPoint);
      }
    }

    // Fallback to Y=0 ground plane
    if (threeRaycaster.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
      let point: [number, number, number] = [
        intersectionPoint.current.x,
        0,
        intersectionPoint.current.z,
      ];

      // Snap to grid using context function
      return snapToGridXZ(point);
    }

    return null;
  }, [camera, threeRaycaster, pointer, isARMode, floorSurfaces, snapToGridXZ]);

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

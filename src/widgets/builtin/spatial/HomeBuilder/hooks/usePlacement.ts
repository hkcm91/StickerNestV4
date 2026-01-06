/**
 * HomeBuilder Widget - Placement Hooks
 *
 * Hooks for handling wall and floor placement interactions.
 */

import { useCallback, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { Vector3, Raycaster, Plane } from 'three';
import {
  useBuildingStore,
  useBuildingMode,
  usePlacementState,
  useGridConfig,
} from '../store/useBuildingStore';
import { snapToGrid } from '../types';

// Ground plane for raycasting
const groundPlane = new Plane(new Vector3(0, 1, 0), 0);
const raycaster = new Raycaster();
const intersectionPoint = new Vector3();

/**
 * Hook for handling placement interactions
 */
export function usePlacement() {
  const { camera, gl } = useThree();
  const mode = useBuildingMode();
  const placement = usePlacementState();
  const grid = useGridConfig();

  const startPlacement = useBuildingStore((s) => s.startPlacement);
  const updatePreview = useBuildingStore((s) => s.updatePreview);
  const addFloorPoint = useBuildingStore((s) => s.addFloorPoint);
  const confirmPlacement = useBuildingStore((s) => s.confirmPlacement);
  const cancelPlacement = useBuildingStore((s) => s.cancelPlacement);

  /**
   * Get world position from pointer event
   */
  const getWorldPosition = useCallback(
    (event: { clientX: number; clientY: number }): [number, number, number] | null => {
      const rect = gl.domElement.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera({ x, y }, camera);

      if (raycaster.ray.intersectPlane(groundPlane, intersectionPoint)) {
        let point: [number, number, number] = [
          intersectionPoint.x,
          0,
          intersectionPoint.z,
        ];

        // Apply grid snapping
        if (grid.enabled) {
          point = snapToGrid(point, grid.cellSize);
        }

        return point;
      }

      return null;
    },
    [camera, gl.domElement, grid]
  );

  /**
   * Handle pointer down for starting placement
   */
  const handlePointerDown = useCallback(
    (event: { clientX: number; clientY: number; button?: number }) => {
      // Only handle left click
      if (event.button !== undefined && event.button !== 0) return;

      if (mode !== 'wall' && mode !== 'floor') return;

      const point = getWorldPosition(event);
      if (!point) return;

      if (mode === 'wall') {
        if (!placement.isPlacing) {
          // Start new wall
          startPlacement(point);
        } else {
          // Finish wall
          confirmPlacement();
        }
      } else if (mode === 'floor') {
        if (!placement.isPlacing) {
          // Start new floor
          startPlacement(point);
        } else {
          // Add point to floor
          addFloorPoint(point);
        }
      }
    },
    [mode, placement.isPlacing, getWorldPosition, startPlacement, confirmPlacement, addFloorPoint]
  );

  /**
   * Handle pointer move for preview
   */
  const handlePointerMove = useCallback(
    (event: { clientX: number; clientY: number }) => {
      if (!placement.isPlacing) return;

      const point = getWorldPosition(event);
      if (point) {
        updatePreview(point);
      }
    },
    [placement.isPlacing, getWorldPosition, updatePreview]
  );

  /**
   * Handle double click to finish floor placement
   */
  const handleDoubleClick = useCallback(() => {
    if (mode === 'floor' && placement.isPlacing && placement.points.length >= 3) {
      confirmPlacement();
    }
  }, [mode, placement.isPlacing, placement.points.length, confirmPlacement]);

  /**
   * Handle right click to cancel
   */
  const handleContextMenu = useCallback(
    (event: Event) => {
      event.preventDefault();
      if (placement.isPlacing) {
        cancelPlacement();
      }
    },
    [placement.isPlacing, cancelPlacement]
  );

  /**
   * Handle escape key to cancel
   */
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape' && placement.isPlacing) {
        cancelPlacement();
      } else if (event.key === 'Enter' && mode === 'floor' && placement.points.length >= 3) {
        confirmPlacement();
      }
    },
    [placement.isPlacing, placement.points.length, mode, cancelPlacement, confirmPlacement]
  );

  return {
    handlePointerDown,
    handlePointerMove,
    handleDoubleClick,
    handleContextMenu,
    handleKeyDown,
    getWorldPosition,
  };
}

/**
 * Hook for VR controller placement
 */
export function useVRPlacement() {
  const mode = useBuildingMode();
  const placement = usePlacementState();
  const grid = useGridConfig();

  const startPlacement = useBuildingStore((s) => s.startPlacement);
  const updatePreview = useBuildingStore((s) => s.updatePreview);
  const addFloorPoint = useBuildingStore((s) => s.addFloorPoint);
  const confirmPlacement = useBuildingStore((s) => s.confirmPlacement);
  const cancelPlacement = useBuildingStore((s) => s.cancelPlacement);

  /**
   * Handle controller trigger for placement
   */
  const handleTrigger = useCallback(
    (point: [number, number, number]) => {
      // Apply grid snapping
      const snappedPoint = grid.enabled ? snapToGrid(point, grid.cellSize) : point;

      if (mode === 'wall') {
        if (!placement.isPlacing) {
          startPlacement(snappedPoint);
        } else {
          confirmPlacement();
        }
      } else if (mode === 'floor') {
        if (!placement.isPlacing) {
          startPlacement(snappedPoint);
        } else {
          addFloorPoint(snappedPoint);
        }
      }
    },
    [mode, placement.isPlacing, grid, startPlacement, confirmPlacement, addFloorPoint]
  );

  /**
   * Handle controller grip to cancel
   */
  const handleGrip = useCallback(() => {
    if (placement.isPlacing) {
      cancelPlacement();
    }
  }, [placement.isPlacing, cancelPlacement]);

  /**
   * Handle thumbstick press to confirm floor
   */
  const handleThumbstickPress = useCallback(() => {
    if (mode === 'floor' && placement.points.length >= 3) {
      confirmPlacement();
    }
  }, [mode, placement.points.length, confirmPlacement]);

  /**
   * Update preview position from controller
   */
  const updateFromController = useCallback(
    (point: [number, number, number]) => {
      if (!placement.isPlacing) return;

      const snappedPoint = grid.enabled ? snapToGrid(point, grid.cellSize) : point;
      updatePreview(snappedPoint);
    },
    [placement.isPlacing, grid, updatePreview]
  );

  return {
    handleTrigger,
    handleGrip,
    handleThumbstickPress,
    updateFromController,
  };
}

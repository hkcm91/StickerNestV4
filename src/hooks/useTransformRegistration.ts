/**
 * useTransformRegistration Hook
 *
 * Auto-registers widgets with TransformService and provides computed world transforms.
 * This is the primary hook for integrating widget hierarchy transforms with canvas rendering.
 *
 * @module useTransformRegistration
 * @version 1.0.0
 */

import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { useTransformStore } from '../state/useTransformStore';
import { eventBus } from '../runtime/EventBus';
import type { Transform, Transform2D, Position2D } from '../types/transform';
import { createDefaultTransform2D } from '../types/transform';
import {
  toSpatialPosition,
  toSpatialRotation,
  PIXELS_PER_METER,
  DEFAULT_WIDGET_Z,
} from '../utils/spatialCoordinates';

// ============================================================================
// TYPES
// ============================================================================

export interface Spatial3DConfig {
  /** Enable 3D output for VR/AR rendering */
  enabled: boolean;
  /** Widget width in pixels (for scale conversion) */
  width?: number;
  /** Widget height in pixels (for scale conversion) */
  height?: number;
  /** Z-depth in meters (default: -2) */
  zOffset?: number;
}

export interface TransformRegistrationConfig {
  /** Local transform relative to parent */
  localTransform: {
    position: Position2D;
    rotation: number;
    scale?: { x: number; y: number };
  };
  /** Parent widget ID, or undefined/null if root */
  parentId?: string | null;
  /** Whether to auto-unregister on unmount (default: true) */
  autoUnregister?: boolean;
  /** Enable and configure 3D spatial output for VR/AR rendering */
  spatial3D?: Spatial3DConfig;
}

export interface UseTransformRegistrationReturn {
  /** Computed world transform (cascaded from parents) */
  worldTransform: Transform2D;
  /** Local transform (relative to parent) */
  localTransform: Transform2D;
  /** Set world position (computes local from parent) */
  setWorldPosition: (x: number, y: number) => void;
  /** Set local position (relative to parent) */
  setLocalPosition: (x: number, y: number) => void;
  /** Set world rotation */
  setWorldRotation: (rotation: number) => void;
  /** Set local rotation */
  setLocalRotation: (rotation: number) => void;
  /** Set world scale */
  setWorldScale: (scaleX: number, scaleY: number) => void;
  /** Set local scale */
  setLocalScale: (scaleX: number, scaleY: number) => void;
  /** Set full world transform */
  setWorldTransform: (transform: Transform2D) => void;
  /** Set full local transform */
  setLocalTransform: (transform: Partial<Transform2D>) => void;
  /** Change parent widget */
  setParent: (newParentId: string | null) => void;
  /** Get immediate children IDs */
  children: string[];
  /** Get all descendant IDs */
  getDescendants: () => string[];
  /** Whether this widget is registered in the transform hierarchy */
  isRegistered: boolean;
  /** Depth in hierarchy (0 = root) */
  depth: number;

  // === 3D Spatial Output (for VR/AR rendering) ===
  /** 3D position in meters [x, y, z] - only available if spatial3D.enabled */
  position3D: [number, number, number] | null;
  /** 3D rotation in radians [x, y, z] - only available if spatial3D.enabled */
  rotation3D: [number, number, number] | null;
  /** 3D scale [x, y, z] - only available if spatial3D.enabled */
  scale3D: [number, number, number] | null;
  /** Size in meters { width, height } - only available if spatial3D.enabled */
  size3D: { width: number; height: number } | null;
}

// ============================================================================
// DEFAULT VALUES
// ============================================================================

const DEFAULT_TRANSFORM_2D: Transform2D = {
  position: { x: 0, y: 0 },
  rotation: 0,
  scale: { x: 1, y: 1 },
};

// ============================================================================
// HOOK IMPLEMENTATION
// ============================================================================

/**
 * Hook that automatically registers a widget with the TransformService
 * and provides reactive world transforms for rendering.
 *
 * @param widgetId - The widget instance ID
 * @param config - Configuration including local transform and parent ID
 * @returns Object with world transform and transform manipulation functions
 *
 * @example
 * ```tsx
 * const { worldTransform, setWorldPosition } = useTransformRegistration(instance.id, {
 *   localTransform: { position: instance.position, rotation: instance.rotation },
 *   parentId: instance.parentId
 * });
 *
 * // Use worldTransform for rendering
 * style={{ left: worldTransform.position.x, top: worldTransform.position.y }}
 * ```
 */
export function useTransformRegistration(
  widgetId: string,
  config: TransformRegistrationConfig
): UseTransformRegistrationReturn {
  const { localTransform: configTransform, parentId, autoUnregister = true, spatial3D } = config;

  // Build full local transform with defaults
  const initialLocalTransform: Transform2D = {
    position: configTransform.position,
    rotation: configTransform.rotation,
    scale: configTransform.scale ?? { x: 1, y: 1 },
  };

  // Track previous parentId to detect changes
  const prevParentIdRef = useRef<string | null | undefined>(undefined);
  const prevLocalTransformRef = useRef<Transform2D | null>(null);

  // Local state for reactive updates
  const [worldTransform, setWorldTransformState] = useState<Transform2D>(initialLocalTransform);
  const [localTransformState, setLocalTransformState] = useState<Transform2D>(initialLocalTransform);
  const [children, setChildren] = useState<string[]>([]);
  const [depth, setDepth] = useState<number>(0);
  const [isRegistered, setIsRegistered] = useState(false);

  // Register/update on mount and when parentId changes
  useEffect(() => {
    const store = useTransformStore.getState();
    const currentParentId = parentId ?? null;

    if (!store.isRegistered(widgetId)) {
      // First time registration
      store.register(widgetId, currentParentId, initialLocalTransform);
      setIsRegistered(true);
    } else if (prevParentIdRef.current !== undefined && prevParentIdRef.current !== currentParentId) {
      // Parent changed - re-parent in hierarchy
      store.setParent(widgetId, currentParentId);
    }

    prevParentIdRef.current = currentParentId;

    // Get initial transforms after registration
    const world = store.getWorldTransform(widgetId) as Transform2D | null;
    const local = store.getLocalTransform(widgetId) as Transform2D | null;

    if (world) setWorldTransformState(world);
    if (local) setLocalTransformState(local);
    setChildren(store.getChildren(widgetId));
    setDepth(store.getAncestors(widgetId).length);
  }, [widgetId, parentId]); // Removed store from dependency

  // Update local transform when config changes (but not on every render)
  useEffect(() => {
    const store = useTransformStore.getState();
    if (!store.isRegistered(widgetId)) return;

    const hasPositionChanged =
      prevLocalTransformRef.current?.position.x !== initialLocalTransform.position.x ||
      prevLocalTransformRef.current?.position.y !== initialLocalTransform.position.y;

    const hasRotationChanged =
      prevLocalTransformRef.current?.rotation !== initialLocalTransform.rotation;

    const hasScaleChanged =
      prevLocalTransformRef.current?.scale.x !== initialLocalTransform.scale.x ||
      prevLocalTransformRef.current?.scale.y !== initialLocalTransform.scale.y;

    if (hasPositionChanged || hasRotationChanged || hasScaleChanged) {
      // Only update if the change came from outside (not from our own setters)
      const currentLocal = store.getLocalTransform(widgetId) as Transform2D | null;
      if (currentLocal) {
        const externalChange =
          currentLocal.position.x !== initialLocalTransform.position.x ||
          currentLocal.position.y !== initialLocalTransform.position.y ||
          currentLocal.rotation !== initialLocalTransform.rotation ||
          currentLocal.scale.x !== initialLocalTransform.scale.x ||
          currentLocal.scale.y !== initialLocalTransform.scale.y;

        if (externalChange) {
          store.setLocalTransform(widgetId, initialLocalTransform);
        }
      }
    }

    prevLocalTransformRef.current = { ...initialLocalTransform };
  }, [
    widgetId,
    // Removed store from dependency
    initialLocalTransform.position.x,
    initialLocalTransform.position.y,
    initialLocalTransform.rotation,
    initialLocalTransform.scale.x,
    initialLocalTransform.scale.y,
  ]);

  // Subscribe to transform changes
  useEffect(() => {
    const store = useTransformStore.getState();
    const unsubscribe = eventBus.onSimple(
      `widget:${widgetId}:transform`,
      (data: any) => {
        setWorldTransformState(data.worldTransform as Transform2D);
        const local = store.getLocalTransform(widgetId) as Transform2D | null;
        if (local) setLocalTransformState(local);
      }
    );

    return unsubscribe;
  }, [widgetId]); // Removed store

  // Subscribe to hierarchy changes for children and depth updates
  useEffect(() => {
    const store = useTransformStore.getState();
    const unsubscribe = eventBus.onSimple('hierarchy:changed', () => {
      setChildren(store.getChildren(widgetId));
      setDepth(store.getAncestors(widgetId).length);
    });

    return unsubscribe;
  }, [widgetId]); // Removed store from dependency

  // Unregister on unmount
  useEffect(() => {
    return () => {
      const store = useTransformStore.getState();
      if (autoUnregister && store.isRegistered(widgetId)) {
        store.unregister(widgetId, false); // Reparent children to grandparent
      }
    };
  }, [widgetId, autoUnregister]); // Removed store

  // === Transform Setters ===

  const setWorldPosition = useCallback(
    (x: number, y: number) => {
      const store = useTransformStore.getState();
      const currentWorld = store.getWorldTransform(widgetId) as Transform2D | null;
      if (!currentWorld) return;

      store.setWorldTransform(widgetId, {
        ...currentWorld,
        position: { x, y },
      });
    },
    [widgetId]
  );

  const setLocalPosition = useCallback(
    (x: number, y: number) => {
      useTransformStore.getState().setLocalTransform(widgetId, { position: { x, y } });
    },
    [widgetId]
  );

  const setWorldRotation = useCallback(
    (rotation: number) => {
      const store = useTransformStore.getState();
      const currentWorld = store.getWorldTransform(widgetId) as Transform2D | null;
      if (!currentWorld) return;

      store.setWorldTransform(widgetId, {
        ...currentWorld,
        rotation,
      });
    },
    [widgetId]
  );

  const setLocalRotation = useCallback(
    (rotation: number) => {
      useTransformStore.getState().setLocalTransform(widgetId, { rotation });
    },
    [widgetId]
  );

  const setWorldScale = useCallback(
    (scaleX: number, scaleY: number) => {
      const store = useTransformStore.getState();
      const currentWorld = store.getWorldTransform(widgetId) as Transform2D | null;
      if (!currentWorld) return;

      store.setWorldTransform(widgetId, {
        ...currentWorld,
        scale: { x: scaleX, y: scaleY },
      });
    },
    [widgetId]
  );

  const setLocalScale = useCallback(
    (scaleX: number, scaleY: number) => {
      useTransformStore.getState().setLocalTransform(widgetId, { scale: { x: scaleX, y: scaleY } });
    },
    [widgetId]
  );

  const setWorldTransform = useCallback(
    (transform: Transform2D) => {
      useTransformStore.getState().setWorldTransform(widgetId, transform);
    },
    [widgetId]
  );

  const setLocalTransform = useCallback(
    (transform: Partial<Transform2D>) => {
      useTransformStore.getState().setLocalTransform(widgetId, transform);
    },
    [widgetId]
  );

  const setParent = useCallback(
    (newParentId: string | null) => {
      useTransformStore.getState().setParent(widgetId, newParentId);
    },
    [widgetId]
  );

  const getDescendants = useCallback(
    () => useTransformStore.getState().getDescendants(widgetId),
    [widgetId]
  );

  // === 3D Spatial Computations ===
  // Convert 2D world transform to 3D coordinates for VR/AR rendering
  const position3D = useMemo((): [number, number, number] | null => {
    if (!spatial3D?.enabled) return null;
    const zOffset = spatial3D.zOffset ?? DEFAULT_WIDGET_Z;
    return toSpatialPosition(worldTransform.position, zOffset);
  }, [spatial3D?.enabled, spatial3D?.zOffset, worldTransform.position]);

  const rotation3D = useMemo((): [number, number, number] | null => {
    if (!spatial3D?.enabled) return null;
    return toSpatialRotation(worldTransform.rotation);
  }, [spatial3D?.enabled, worldTransform.rotation]);

  const scale3D = useMemo((): [number, number, number] | null => {
    if (!spatial3D?.enabled) return null;
    const baseScale = worldTransform.scale;
    return [baseScale.x, baseScale.y, 1];
  }, [spatial3D?.enabled, worldTransform.scale]);

  const size3D = useMemo((): { width: number; height: number } | null => {
    if (!spatial3D?.enabled) return null;
    const width = (spatial3D.width ?? 100) / PIXELS_PER_METER;
    const height = (spatial3D.height ?? 100) / PIXELS_PER_METER;
    return { width, height };
  }, [spatial3D?.enabled, spatial3D?.width, spatial3D?.height]);

  return {
    worldTransform,
    localTransform: localTransformState,
    setWorldPosition,
    setLocalPosition,
    setWorldRotation,
    setLocalRotation,
    setWorldScale,
    setLocalScale,
    setWorldTransform,
    setLocalTransform,
    setParent,
    children,
    getDescendants,
    isRegistered,
    depth,
    // 3D spatial output
    position3D,
    rotation3D,
    scale3D,
    size3D,
  };
}

export default useTransformRegistration;

/**
 * useTransformRegistration3D Hook
 *
 * 3D version of transform registration for VR/AR rendering.
 * Integrates widgets with TransformService using 3D transforms and
 * provides computed world transforms for Three.js rendering.
 *
 * @module useTransformRegistration3D
 * @version 1.0.0
 */

import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { useTransformStore } from '../state/useTransformStore';
import { eventBus } from '../runtime/EventBus';
import type { Transform, Transform3D, Position3D, Rotation3D, Scale3D } from '../types/transform';
import { createDefaultTransform3D, isTransform3D } from '../types/transform';

// ============================================================================
// TYPES
// ============================================================================

export interface TransformRegistration3DConfig {
  /** Local transform relative to parent in 3D space */
  localTransform: {
    position: Position3D;
    rotation: Rotation3D;
    scale?: Scale3D;
  };
  /** Parent widget ID, or undefined/null if root */
  parentId?: string | null;
  /** Whether to auto-unregister on unmount (default: true) */
  autoUnregister?: boolean;
}

export interface UseTransformRegistration3DReturn {
  /** Computed world transform in 3D space (cascaded from parents) */
  worldTransform: Transform3D;
  /** Local transform (relative to parent) */
  localTransform: Transform3D;
  /** Set world position (computes local from parent) */
  setWorldPosition: (x: number, y: number, z: number) => void;
  /** Set local position (relative to parent) */
  setLocalPosition: (x: number, y: number, z: number) => void;
  /** Set world rotation (Euler angles in degrees) */
  setWorldRotation: (x: number, y: number, z: number) => void;
  /** Set local rotation (Euler angles in degrees) */
  setLocalRotation: (x: number, y: number, z: number) => void;
  /** Set world scale */
  setWorldScale: (x: number, y: number, z: number) => void;
  /** Set local scale */
  setLocalScale: (x: number, y: number, z: number) => void;
  /** Set full world transform */
  setWorldTransform: (transform: Transform3D) => void;
  /** Set full local transform */
  setLocalTransform: (transform: Partial<Transform3D>) => void;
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
  /** Convert world transform to Three.js arrays [x, y, z] */
  position3D: [number, number, number];
  rotation3D: [number, number, number];
  scale3D: [number, number, number];
}

// ============================================================================
// DEFAULT VALUES
// ============================================================================

const DEFAULT_TRANSFORM_3D: Transform3D = {
  position: { x: 0, y: 0, z: 0 },
  rotation: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
};

/**
 * Convert degrees to radians for Three.js
 */
function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Ensure a transform is 3D, converting from 2D if needed
 */
function ensureTransform3D(transform: Transform | null): Transform3D {
  if (!transform) return { ...DEFAULT_TRANSFORM_3D };

  if (isTransform3D(transform)) {
    return transform;
  }

  // Convert 2D to 3D
  return {
    position: {
      x: transform.position.x,
      y: transform.position.y,
      z: 0,
    },
    rotation: {
      x: 0,
      y: 0,
      z: transform.rotation,
    },
    scale: {
      x: transform.scale.x,
      y: transform.scale.y,
      z: 1,
    },
  };
}

// ============================================================================
// HOOK IMPLEMENTATION
// ============================================================================

/**
 * Hook that registers a widget with TransformService for 3D hierarchical transforms.
 * Provides world transforms for VR/AR rendering with parent-child cascade.
 *
 * @param widgetId - The widget instance ID
 * @param config - Configuration including local 3D transform and parent ID
 * @returns Object with world transform and manipulation functions
 *
 * @example
 * ```tsx
 * const { position3D, rotation3D, scale3D, children } = useTransformRegistration3D(widget.id, {
 *   localTransform: {
 *     position: { x: 0, y: 1.5, z: -2 },
 *     rotation: { x: 0, y: 0, z: 0 },
 *   },
 *   parentId: widget.parentId
 * });
 *
 * return (
 *   <group position={position3D} rotation={rotation3D} scale={scale3D}>
 *     <WidgetMesh />
 *     {children.map(childId => <ChildWidget key={childId} id={childId} />)}
 *   </group>
 * );
 * ```
 */
export function useTransformRegistration3D(
  widgetId: string,
  config: TransformRegistration3DConfig
): UseTransformRegistration3DReturn {
  const { localTransform: configTransform, parentId, autoUnregister = true } = config;

  // Build full local transform with defaults
  const initialLocalTransform: Transform3D = {
    position: configTransform.position,
    rotation: configTransform.rotation,
    scale: configTransform.scale ?? { x: 1, y: 1, z: 1 },
  };

  // Store access
  const store = useTransformStore();

  // Track previous values
  const prevParentIdRef = useRef<string | null | undefined>(undefined);
  const prevLocalTransformRef = useRef<Transform3D | null>(null);

  // Local state for reactive updates
  const [worldTransform, setWorldTransformState] = useState<Transform3D>(initialLocalTransform);
  const [localTransformState, setLocalTransformState] = useState<Transform3D>(initialLocalTransform);
  const [children, setChildren] = useState<string[]>([]);
  const [isRegistered, setIsRegistered] = useState(false);

  // Register/update on mount and when parentId changes
  useEffect(() => {
    const currentParentId = parentId ?? null;

    if (!store.isRegistered(widgetId)) {
      // First time registration with 3D transform
      store.register(widgetId, currentParentId, initialLocalTransform);
      setIsRegistered(true);
    } else if (prevParentIdRef.current !== undefined && prevParentIdRef.current !== currentParentId) {
      // Parent changed - re-parent in hierarchy
      store.setParent(widgetId, currentParentId);
    }

    prevParentIdRef.current = currentParentId;

    // Get transforms after registration (may be 2D, convert to 3D)
    const world = store.getWorldTransform(widgetId);
    const local = store.getLocalTransform(widgetId);

    setWorldTransformState(ensureTransform3D(world));
    setLocalTransformState(ensureTransform3D(local));
    setChildren(store.getChildren(widgetId));
  }, [widgetId, parentId, store]);

  // Update local transform when config changes
  useEffect(() => {
    if (!store.isRegistered(widgetId)) return;

    const hasChanged =
      prevLocalTransformRef.current?.position.x !== initialLocalTransform.position.x ||
      prevLocalTransformRef.current?.position.y !== initialLocalTransform.position.y ||
      prevLocalTransformRef.current?.position.z !== initialLocalTransform.position.z ||
      prevLocalTransformRef.current?.rotation.x !== initialLocalTransform.rotation.x ||
      prevLocalTransformRef.current?.rotation.y !== initialLocalTransform.rotation.y ||
      prevLocalTransformRef.current?.rotation.z !== initialLocalTransform.rotation.z ||
      prevLocalTransformRef.current?.scale.x !== initialLocalTransform.scale.x ||
      prevLocalTransformRef.current?.scale.y !== initialLocalTransform.scale.y ||
      prevLocalTransformRef.current?.scale.z !== initialLocalTransform.scale.z;

    if (hasChanged) {
      store.setLocalTransform(widgetId, initialLocalTransform);
    }

    prevLocalTransformRef.current = { ...initialLocalTransform };
  }, [
    widgetId,
    store,
    initialLocalTransform.position.x,
    initialLocalTransform.position.y,
    initialLocalTransform.position.z,
    initialLocalTransform.rotation.x,
    initialLocalTransform.rotation.y,
    initialLocalTransform.rotation.z,
    initialLocalTransform.scale.x,
    initialLocalTransform.scale.y,
    initialLocalTransform.scale.z,
  ]);

  // Subscribe to transform changes
  useEffect(() => {
    const unsubscribe = eventBus.onSimple(
      `widget:${widgetId}:transform`,
      (data: { worldTransform: Transform }) => {
        setWorldTransformState(ensureTransform3D(data.worldTransform));
        const local = store.getLocalTransform(widgetId);
        setLocalTransformState(ensureTransform3D(local));
      }
    );

    return unsubscribe;
  }, [widgetId, store]);

  // Subscribe to hierarchy changes
  useEffect(() => {
    const unsubscribe = eventBus.onSimple('hierarchy:changed', () => {
      setChildren(store.getChildren(widgetId));
    });

    return unsubscribe;
  }, [widgetId, store]);

  // Unregister on unmount
  useEffect(() => {
    return () => {
      if (autoUnregister && store.isRegistered(widgetId)) {
        store.unregister(widgetId, false);
      }
    };
  }, [widgetId, store, autoUnregister]);

  // === Transform Setters ===

  const setWorldPosition = useCallback(
    (x: number, y: number, z: number) => {
      const current = ensureTransform3D(store.getWorldTransform(widgetId));
      store.setWorldTransform(widgetId, {
        ...current,
        position: { x, y, z },
      });
    },
    [store, widgetId]
  );

  const setLocalPosition = useCallback(
    (x: number, y: number, z: number) => {
      store.setLocalTransform(widgetId, { position: { x, y, z } });
    },
    [store, widgetId]
  );

  const setWorldRotation = useCallback(
    (x: number, y: number, z: number) => {
      const current = ensureTransform3D(store.getWorldTransform(widgetId));
      store.setWorldTransform(widgetId, {
        ...current,
        rotation: { x, y, z },
      });
    },
    [store, widgetId]
  );

  const setLocalRotation = useCallback(
    (x: number, y: number, z: number) => {
      store.setLocalTransform(widgetId, { rotation: { x, y, z } });
    },
    [store, widgetId]
  );

  const setWorldScale = useCallback(
    (x: number, y: number, z: number) => {
      const current = ensureTransform3D(store.getWorldTransform(widgetId));
      store.setWorldTransform(widgetId, {
        ...current,
        scale: { x, y, z },
      });
    },
    [store, widgetId]
  );

  const setLocalScale = useCallback(
    (x: number, y: number, z: number) => {
      store.setLocalTransform(widgetId, { scale: { x, y, z } });
    },
    [store, widgetId]
  );

  const setWorldTransform = useCallback(
    (transform: Transform3D) => {
      store.setWorldTransform(widgetId, transform);
    },
    [store, widgetId]
  );

  const setLocalTransform = useCallback(
    (transform: Partial<Transform3D>) => {
      store.setLocalTransform(widgetId, transform);
    },
    [store, widgetId]
  );

  const setParent = useCallback(
    (newParentId: string | null) => {
      store.setParent(widgetId, newParentId);
    },
    [store, widgetId]
  );

  const getDescendants = useCallback(
    () => store.getDescendants(widgetId),
    [store, widgetId]
  );

  // Compute depth
  const depth = useMemo(
    () => store.getAncestors(widgetId).length,
    [store, widgetId]
  );

  // Convert to Three.js-friendly arrays (position in meters, rotation in radians)
  const position3D = useMemo((): [number, number, number] => {
    return [
      worldTransform.position.x,
      worldTransform.position.y,
      worldTransform.position.z,
    ];
  }, [worldTransform.position]);

  const rotation3D = useMemo((): [number, number, number] => {
    // Convert degrees to radians for Three.js
    return [
      degToRad(worldTransform.rotation.x),
      degToRad(worldTransform.rotation.y),
      degToRad(worldTransform.rotation.z),
    ];
  }, [worldTransform.rotation]);

  const scale3D = useMemo((): [number, number, number] => {
    return [
      worldTransform.scale.x,
      worldTransform.scale.y,
      worldTransform.scale.z,
    ];
  }, [worldTransform.scale]);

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
    position3D,
    rotation3D,
    scale3D,
  };
}

export default useTransformRegistration3D;

/**
 * useWidgetTransform Hook
 *
 * Provides easy access to transform functionality for widgets in React components.
 * Handles transform state, updates, and subscriptions to transform changes.
 *
 * @module useWidgetTransform
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTransformStore } from '../state/useTransformStore';
import { eventBus } from '../runtime/EventBus';
import type {
  Transform,
  Transform2D,
  Transform3D,
  Position2D,
  Position3D,
  TransformChangeEvent,
} from '../types/transform';
import { isTransform3D, createDefaultTransform2D } from '../types/transform';

// ============================================================================
// TYPES
// ============================================================================

export interface UseWidgetTransformReturn {
  /** Current world transform (computed from hierarchy) */
  worldTransform: Transform | null;

  /** Current local transform (relative to parent) */
  localTransform: Transform | null;

  /** Parent widget ID */
  parentId: string | null;

  /** Child widget IDs */
  children: string[];

  /** Ancestor IDs (parent to root) */
  ancestors: string[];

  /** Whether this widget is registered */
  isRegistered: boolean;

  /** Hierarchy depth (0 = root) */
  depth: number;

  // Position setters
  /** Set local position (relative to parent) */
  setLocalPosition: (position: Position2D | Position3D) => void;

  /** Set world position (absolute) */
  setWorldPosition: (position: Position2D | Position3D) => void;

  // Rotation setters
  /** Set local rotation (relative to parent) */
  setLocalRotation: (rotation: number | { x: number; y: number; z: number }) => void;

  /** Set world rotation (absolute) */
  setWorldRotation: (rotation: number | { x: number; y: number; z: number }) => void;

  // Scale setters
  /** Set local scale */
  setLocalScale: (scale: { x: number; y: number; z?: number }) => void;

  // Full transform setters
  /** Set full local transform */
  setLocalTransform: (transform: Partial<Transform>) => void;

  /** Set full world transform */
  setWorldTransform: (transform: Transform) => void;

  // Hierarchy operations
  /** Change parent */
  setParent: (newParentId: string | null) => void;

  /** Get all descendants recursively */
  getDescendants: () => string[];
}

// ============================================================================
// HOOK IMPLEMENTATION
// ============================================================================

/**
 * Hook for working with widget transforms
 *
 * @param widgetId - The widget instance ID
 * @param options.autoRegister - Automatically register if not registered (default: false)
 * @param options.defaultTransform - Default transform for auto-registration
 * @param options.parentId - Parent ID for auto-registration
 */
export function useWidgetTransform(
  widgetId: string,
  options?: {
    autoRegister?: boolean;
    defaultTransform?: Transform;
    parentId?: string | null;
  }
): UseWidgetTransformReturn {
  const {
    autoRegister = false,
    defaultTransform = createDefaultTransform2D(),
    parentId: initialParentId = null,
  } = options ?? {};

  // Store access - use individual selectors to avoid re-renders on unrelated state changes
  const isRegistered = useTransformStore(state => state.isRegistered);
  const register = useTransformStore(state => state.register);
  const getWorldTransform = useTransformStore(state => state.getWorldTransform);
  const getLocalTransform = useTransformStore(state => state.getLocalTransform);
  const getParent = useTransformStore(state => state.getParent);
  const getChildren = useTransformStore(state => state.getChildren);
  const getAncestors = useTransformStore(state => state.getAncestors);
  const getDescendants = useTransformStore(state => state.getDescendants);
  const setLocalTransformStore = useTransformStore(state => state.setLocalTransform);
  const setWorldTransformStore = useTransformStore(state => state.setWorldTransform);
  const setParentStore = useTransformStore(state => state.setParent);

  // Local state for reactive updates
  const [worldTransform, setWorldTransform] = useState<Transform | null>(null);
  const [localTransform, setLocalTransformState] = useState<Transform | null>(null);

  // Check if registered
  const isWidgetRegistered = useMemo(
    () => isRegistered(widgetId),
    [isRegistered, widgetId]
  );

  // Auto-register if enabled and not registered
  useEffect(() => {
    if (autoRegister && !isRegistered(widgetId)) {
      register(widgetId, initialParentId, defaultTransform);
    }
  }, [autoRegister, widgetId, initialParentId, defaultTransform, isRegistered, register]);

  // Get initial transforms
  useEffect(() => {
    setWorldTransform(getWorldTransform(widgetId));
    setLocalTransformState(getLocalTransform(widgetId));
  }, [getWorldTransform, getLocalTransform, widgetId]);

  // Subscribe to transform changes via event bus
  useEffect(() => {
    const unsubscribe = eventBus.onSimple(
      `widget:${widgetId}:transform`,
      (data: { worldTransform: Transform }) => {
        setWorldTransform(data.worldTransform);
        setLocalTransformState(getLocalTransform(widgetId));
      }
    );

    return unsubscribe;
  }, [widgetId, getLocalTransform]);

  // Subscribe to reparenting events
  useEffect(() => {
    const unsubscribe = eventBus.onSimple(
      `widget:${widgetId}:reparented`,
      () => {
        // Refresh transforms after reparenting
        setWorldTransform(getWorldTransform(widgetId));
        setLocalTransformState(getLocalTransform(widgetId));
      }
    );

    return unsubscribe;
  }, [widgetId, getWorldTransform, getLocalTransform]);

  // Get hierarchy information
  const parentId = useMemo(() => getParent(widgetId), [getParent, widgetId]);
  const children = useMemo(() => getChildren(widgetId), [getChildren, widgetId]);
  const ancestors = useMemo(() => getAncestors(widgetId), [getAncestors, widgetId]);
  const depth = ancestors.length;

  // Get descendants
  const getDescendantsFn = useCallback(
    () => getDescendants(widgetId),
    [getDescendants, widgetId]
  );

  // ========== Position Setters ==========

  const setLocalPosition = useCallback(
    (position: Position2D | Position3D) => {
      setLocalTransformStore(widgetId, { position });
    },
    [setLocalTransformStore, widgetId]
  );

  const setWorldPosition = useCallback(
    (position: Position2D | Position3D) => {
      const currentWorld = getWorldTransform(widgetId);
      if (!currentWorld) return;

      const newWorld = { ...currentWorld, position } as Transform;
      setWorldTransformStore(widgetId, newWorld);
    },
    [getWorldTransform, setWorldTransformStore, widgetId]
  );

  // ========== Rotation Setters ==========

  const setLocalRotation = useCallback(
    (rotation: number | { x: number; y: number; z: number }) => {
      setLocalTransformStore(widgetId, { rotation } as Partial<Transform>);
    },
    [setLocalTransformStore, widgetId]
  );

  const setWorldRotation = useCallback(
    (rotation: number | { x: number; y: number; z: number }) => {
      const currentWorld = getWorldTransform(widgetId);
      if (!currentWorld) return;

      const newWorld = { ...currentWorld, rotation } as Transform;
      setWorldTransformStore(widgetId, newWorld);
    },
    [getWorldTransform, setWorldTransformStore, widgetId]
  );

  // ========== Scale Setters ==========

  const setLocalScale = useCallback(
    (scale: { x: number; y: number; z?: number }) => {
      setLocalTransformStore(widgetId, { scale } as Partial<Transform>);
    },
    [setLocalTransformStore, widgetId]
  );

  // ========== Full Transform Setters ==========

  const setLocalTransform = useCallback(
    (transform: Partial<Transform>) => {
      setLocalTransformStore(widgetId, transform);
    },
    [setLocalTransformStore, widgetId]
  );

  const setWorldTransformFull = useCallback(
    (transform: Transform) => {
      setWorldTransformStore(widgetId, transform);
    },
    [setWorldTransformStore, widgetId]
  );

  // ========== Hierarchy Operations ==========

  const setParent = useCallback(
    (newParentId: string | null) => {
      setParentStore(widgetId, newParentId);
    },
    [setParentStore, widgetId]
  );

  return {
    worldTransform,
    localTransform,
    parentId,
    children,
    ancestors,
    isRegistered: isWidgetRegistered,
    depth,

    setLocalPosition,
    setWorldPosition,
    setLocalRotation,
    setWorldRotation,
    setLocalScale,
    setLocalTransform,
    setWorldTransform: setWorldTransformFull,
    setParent,
    getDescendants: getDescendantsFn,
  };
}

// ============================================================================
// ADDITIONAL HOOKS
// ============================================================================

/**
 * Hook for watching transform changes on a widget
 * Lighter weight than useWidgetTransform - only subscribes to changes
 */
export function useTransformChanges(
  widgetId: string,
  callback: (event: TransformChangeEvent) => void
): void {
  const onTransformChange = useTransformStore(state => state.onTransformChange);

  useEffect(() => {
    return onTransformChange(widgetId, callback);
  }, [onTransformChange, widgetId, callback]);
}

/**
 * Hook for getting world position only (optimized for rendering)
 */
export function useWorldPosition(widgetId: string): Position2D | Position3D | null {
  const getWorldTransform = useTransformStore(state => state.getWorldTransform);
  const [position, setPosition] = useState<Position2D | Position3D | null>(null);

  // Get initial position
  useEffect(() => {
    const transform = getWorldTransform(widgetId);
    setPosition(transform?.position ?? null);
  }, [getWorldTransform, widgetId]);

  // Subscribe to changes
  useEffect(() => {
    const unsubscribe = eventBus.onSimple(
      `widget:${widgetId}:transform`,
      (data: { worldTransform: Transform }) => {
        setPosition(data.worldTransform.position);
      }
    );

    return unsubscribe;
  }, [widgetId]);

  return position;
}

/**
 * Hook for managing a group of widgets with a common parent
 */
export function useWidgetGroup(groupParentId: string): {
  children: string[];
  addChild: (childId: string, localTransform?: Transform) => void;
  removeChild: (childId: string) => void;
  moveAll: (deltaX: number, deltaY: number) => void;
} {
  const getChildren = useTransformStore(state => state.getChildren);
  const isRegistered = useTransformStore(state => state.isRegistered);
  const register = useTransformStore(state => state.register);
  const setParent = useTransformStore(state => state.setParent);
  const getWorldTransform = useTransformStore(state => state.getWorldTransform);
  const setWorldTransform = useTransformStore(state => state.setWorldTransform);
  const [children, setChildren] = useState<string[]>([]);

  // Get children
  useEffect(() => {
    setChildren(getChildren(groupParentId));
  }, [getChildren, groupParentId]);

  // Subscribe to hierarchy changes
  useEffect(() => {
    const unsubscribe = eventBus.onSimple('hierarchy:changed', () => {
      setChildren(getChildren(groupParentId));
    });

    return unsubscribe;
  }, [getChildren, groupParentId]);

  const addChild = useCallback(
    (childId: string, localTransform?: Transform) => {
      if (localTransform && !isRegistered(childId)) {
        register(childId, groupParentId, localTransform);
      } else {
        setParent(childId, groupParentId);
      }
    },
    [isRegistered, register, setParent, groupParentId]
  );

  const removeChild = useCallback(
    (childId: string) => {
      setParent(childId, null);
    },
    [setParent]
  );

  const moveAll = useCallback(
    (deltaX: number, deltaY: number) => {
      const parentTransform = getWorldTransform(groupParentId);
      if (!parentTransform) return;

      if (isTransform3D(parentTransform)) {
        setWorldTransform(groupParentId, {
          ...parentTransform,
          position: {
            x: parentTransform.position.x + deltaX,
            y: parentTransform.position.y + deltaY,
            z: parentTransform.position.z,
          },
        });
      } else {
        const t2d = parentTransform as Transform2D;
        setWorldTransform(groupParentId, {
          ...t2d,
          position: {
            x: t2d.position.x + deltaX,
            y: t2d.position.y + deltaY,
          },
        });
      }
    },
    [getWorldTransform, setWorldTransform, groupParentId]
  );

  return {
    children,
    addChild,
    removeChild,
    moveAll,
  };
}

/**
 * Hook to get transform as CSS transform string (for 2D transforms)
 */
export function useTransformCSS(widgetId: string): string {
  const getWorldTransform = useTransformStore(state => state.getWorldTransform);
  const [css, setCSS] = useState('');

  useEffect(() => {
    const transform = getWorldTransform(widgetId);
    if (transform && !isTransform3D(transform)) {
      const t2d = transform as Transform2D;
      setCSS(
        `translate(${t2d.position.x}px, ${t2d.position.y}px) rotate(${t2d.rotation}deg) scale(${t2d.scale.x}, ${t2d.scale.y})`
      );
    }
  }, [getWorldTransform, widgetId]);

  useEffect(() => {
    const unsubscribe = eventBus.onSimple(
      `widget:${widgetId}:transform`,
      (data: { worldTransform: Transform }) => {
        if (!isTransform3D(data.worldTransform)) {
          const t2d = data.worldTransform as Transform2D;
          setCSS(
            `translate(${t2d.position.x}px, ${t2d.position.y}px) rotate(${t2d.rotation}deg) scale(${t2d.scale.x}, ${t2d.scale.y})`
          );
        }
      }
    );

    return unsubscribe;
  }, [widgetId]);

  return css;
}

export default useWidgetTransform;

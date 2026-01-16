/**
 * StickerNest v2 - Transform Store (Zustand)
 *
 * Zustand store wrapping the TransformService for React integration.
 * Provides reactive access to the transform hierarchy.
 *
 * ARCHITECTURE NOTES:
 * - Wraps TransformService singleton for state management
 * - Provides selectors for efficient re-renders
 * - Handles persistence and hydration
 *
 * @module useTransformStore
 * @version 1.0.0
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  Transform,
  TransformNode,
  TransformChangeEvent,
  HierarchyChangeEvent,
} from '../types/transform';
import {
  TransformService,
  getTransformService,
  resetTransformService,
} from '../services/TransformService';

// ============================================================================
// TYPES
// ============================================================================

export interface TransformState {
  /** Version counter for triggering re-renders */
  version: number;

  /** Number of registered nodes */
  nodeCount: number;

  /** Root node IDs */
  roots: string[];

  /** Last transform change event (for debugging) */
  lastChange: TransformChangeEvent | null;

  /** Last hierarchy change event (for debugging) */
  lastHierarchyChange: HierarchyChangeEvent | null;
}

export interface TransformActions {
  // === Hierarchy Management ===

  /** Register a widget in the transform hierarchy */
  register: (id: string, parentId: string | null, localTransform: Transform) => void;

  /** Unregister a widget from the hierarchy */
  unregister: (id: string, cascade?: boolean) => void;

  /** Check if a widget is registered */
  isRegistered: (id: string) => boolean;

  /** Change a widget's parent */
  setParent: (id: string, newParentId: string | null) => void;

  // === Transform Operations ===

  /** Set local transform (relative to parent) */
  setLocalTransform: (id: string, transform: Partial<Transform>) => void;

  /** Set world transform (computes local from parent) */
  setWorldTransform: (id: string, worldTransform: Transform) => void;

  /** Get local transform */
  getLocalTransform: (id: string) => Transform | null;

  /** Get world transform */
  getWorldTransform: (id: string) => Transform | null;

  // === Hierarchy Queries ===

  /** Get immediate children */
  getChildren: (id: string) => string[];

  /** Get parent ID */
  getParent: (id: string) => string | null;

  /** Get all ancestors (parent to root) */
  getAncestors: (id: string) => string[];

  /** Get all descendants (BFS order) */
  getDescendants: (id: string) => string[];

  /** Get root node IDs */
  getRoots: () => string[];

  /** Get full node data */
  getNode: (id: string) => TransformNode | null;

  // === Event Subscriptions ===

  /** Subscribe to transform changes for a specific node */
  onTransformChange: (
    id: string,
    callback: (event: TransformChangeEvent) => void
  ) => () => void;

  /** Subscribe to hierarchy changes */
  onHierarchyChange: (
    callback: (event: HierarchyChangeEvent) => void
  ) => () => void;

  // === Utility ===

  /** Force update all dirty transforms */
  forceUpdate: () => void;

  /** Clear all nodes and reset */
  clear: () => void;

  /** Debug: Print hierarchy tree to console */
  debugPrintTree: () => void;
}

// ============================================================================
// INITIAL STATE
// ============================================================================

const initialState: TransformState = {
  version: 0,
  nodeCount: 0,
  roots: [],
  lastChange: null,
  lastHierarchyChange: null,
};

// ============================================================================
// STORE IMPLEMENTATION
// ============================================================================

export const useTransformStore = create<TransformState & TransformActions>()(
  subscribeWithSelector((set, get) => {
    // Get the service instance
    const service = getTransformService();

    // Helper to increment version and update state
    const incrementVersion = () => {
      set((state) => ({
        version: state.version + 1,
        nodeCount: service.getNodeCount(),
        roots: service.getRoots(),
      }));
    };

    // Subscribe to service events for state updates
    service.onHierarchyChange((event) => {
      set({
        lastHierarchyChange: event,
        nodeCount: service.getNodeCount(),
        roots: service.getRoots(),
      });
      incrementVersion();
    });

    return {
      ...initialState,

      // === Hierarchy Management ===

      register: (id: string, parentId: string | null, localTransform: Transform) => {
        service.register(id, parentId, localTransform);
        incrementVersion();
      },

      unregister: (id: string, cascade: boolean = true) => {
        service.unregister(id, cascade);
        incrementVersion();
      },

      isRegistered: (id: string) => {
        return service.isRegistered(id);
      },

      setParent: (id: string, newParentId: string | null) => {
        service.setParent(id, newParentId);
        // Version increment happens via hierarchy change subscription
      },

      // === Transform Operations ===

      setLocalTransform: (id: string, transform: Partial<Transform>) => {
        service.setLocalTransform(id, transform);
        incrementVersion();
      },

      setWorldTransform: (id: string, worldTransform: Transform) => {
        service.setWorldTransform(id, worldTransform);
        incrementVersion();
      },

      getLocalTransform: (id: string) => {
        return service.getLocalTransform(id);
      },

      getWorldTransform: (id: string) => {
        return service.getWorldTransform(id);
      },

      // === Hierarchy Queries ===

      getChildren: (id: string) => {
        return service.getChildren(id);
      },

      getParent: (id: string) => {
        return service.getParent(id);
      },

      getAncestors: (id: string) => {
        return service.getAncestors(id);
      },

      getDescendants: (id: string) => {
        return service.getDescendants(id);
      },

      getRoots: () => {
        return service.getRoots();
      },

      getNode: (id: string) => {
        return service.getNode(id);
      },

      // === Event Subscriptions ===

      onTransformChange: (
        id: string,
        callback: (event: TransformChangeEvent) => void
      ) => {
        return service.onTransformChange(id, (event) => {
          set({ lastChange: event });
          callback(event);
        });
      },

      onHierarchyChange: (callback: (event: HierarchyChangeEvent) => void) => {
        return service.onHierarchyChange(callback);
      },

      // === Utility ===

      forceUpdate: () => {
        service.forceUpdate();
        incrementVersion();
      },

      clear: () => {
        service.clear();
        set(initialState);
      },

      debugPrintTree: () => {
        service.debugPrintTree();
      },
    };
  })
);

// ============================================================================
// SELECTORS
// ============================================================================

/**
 * Select version for forcing re-renders
 */
export const selectVersion = (state: TransformState) => state.version;

/**
 * Select node count
 */
export const selectNodeCount = (state: TransformState) => state.nodeCount;

/**
 * Select root IDs
 */
export const selectRoots = (state: TransformState) => state.roots;

/**
 * Select last transform change
 */
export const selectLastChange = (state: TransformState) => state.lastChange;

/**
 * Select last hierarchy change
 */
export const selectLastHierarchyChange = (state: TransformState) =>
  state.lastHierarchyChange;

// ============================================================================
// SELECTOR FACTORIES
// ============================================================================

/**
 * Create a selector for a specific node's world transform
 * Note: This returns a function, not the transform directly
 */
export const selectWorldTransform = (id: string) => (state: TransformState & TransformActions) =>
  state.getWorldTransform(id);

/**
 * Create a selector for a specific node's local transform
 */
export const selectLocalTransform = (id: string) => (state: TransformState & TransformActions) =>
  state.getLocalTransform(id);

/**
 * Create a selector for a node's children
 */
export const selectChildren = (id: string) => (state: TransformState & TransformActions) =>
  state.getChildren(id);

/**
 * Create a selector for a node's parent
 */
export const selectParent = (id: string) => (state: TransformState & TransformActions) =>
  state.getParent(id);

/**
 * Create a selector for checking if node is registered
 */
export const selectIsRegistered = (id: string) => (state: TransformState & TransformActions) =>
  state.isRegistered(id);

// ============================================================================
// UTILITY EXPORTS
// ============================================================================

/**
 * Reset the transform store and service (for testing)
 */
export function resetTransformStore(): void {
  resetTransformService();
  useTransformStore.setState(initialState);
}

/**
 * Get the underlying service (for advanced use cases)
 */
export function getTransformServiceFromStore(): TransformService {
  return getTransformService();
}

/**
 * StickerNest v4 - Scene Graph Selectors
 *
 * React hooks for reading Scene Graph state.
 * These selectors provide optimized subscriptions to specific parts of the state.
 */

import { useShallow } from 'zustand/react/shallow';
import type { HierarchyNode, SlotConnection, WidgetManifestV4 } from '../../types/hierarchy';
import type { SlotRef } from './types';

// Note: The actual store import will be added when store.ts is created
// For now, we'll define the selectors as factory functions

/**
 * Create selector hooks for the Scene Graph Store.
 * Call this with the store hook to get the selectors.
 */
export const createSceneGraphSelectors = <T extends {
  nodes: Map<string, HierarchyNode>;
  connections: Map<string, SlotConnection>;
  manifests: Map<string, WidgetManifestV4>;
  selectedIds: Set<string>;
  expandedIds: Set<string>;
  draggingNodeId: string | null;
  draggingSlot: SlotRef | null;
  rootId: string | null;
  version: number;
}>(useStore: <U>(selector: (state: T) => U) => U) => {
  /**
   * Get all nodes as an array
   */
  const useNodes = () => useStore((state) => Array.from(state.nodes.values()));

  /**
   * Get a specific node by ID
   */
  const useNode = (id: string) => useStore((state) => state.nodes.get(id));

  /**
   * Get the root node
   */
  const useRoot = () => useStore((state) => state.rootId ? state.nodes.get(state.rootId) : null);

  /**
   * Get all selected node IDs
   */
  const useSelectedIds = () => useStore(useShallow((state) => Array.from(state.selectedIds)));

  /**
   * Get the count of selected nodes
   */
  const useSelectionCount = () => useStore((state) => state.selectedIds.size);

  /**
   * Check if a specific node is selected
   */
  const useIsSelected = (id: string) => useStore((state) => state.selectedIds.has(id));

  /**
   * Get all expanded node IDs
   */
  const useExpandedIds = () => useStore(useShallow((state) => Array.from(state.expandedIds)));

  /**
   * Check if a specific node is expanded
   */
  const useIsExpanded = (id: string) => useStore((state) => state.expandedIds.has(id));

  /**
   * Get the currently dragging node ID
   */
  const useDraggingNodeId = () => useStore((state) => state.draggingNodeId);

  /**
   * Get the currently dragging slot
   */
  const useDraggingSlot = () => useStore((state) => state.draggingSlot);

  /**
   * Check if any node is being dragged
   */
  const useIsDragging = () => useStore((state) => state.draggingNodeId !== null || state.draggingSlot !== null);

  /**
   * Get all connections as an array
   */
  const useConnections = () => useStore((state) => Array.from(state.connections.values()));

  /**
   * Get a specific connection by ID
   */
  const useConnection = (id: string) => useStore((state) => state.connections.get(id));

  /**
   * Get all manifests as an array
   */
  const useManifests = () => useStore((state) => Array.from(state.manifests.values()));

  /**
   * Get a specific manifest by ID
   */
  const useManifest = (id: string) => useStore((state) => state.manifests.get(id));

  /**
   * Get the version number (for reactivity triggers)
   */
  const useVersion = () => useStore((state) => state.version);

  return {
    useNodes,
    useNode,
    useRoot,
    useSelectedIds,
    useSelectionCount,
    useIsSelected,
    useExpandedIds,
    useIsExpanded,
    useDraggingNodeId,
    useDraggingSlot,
    useIsDragging,
    useConnections,
    useConnection,
    useManifests,
    useManifest,
    useVersion,
  };
};

// Re-export types used by selectors
export type { SlotRef } from './types';

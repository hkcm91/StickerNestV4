/**
 * StickerNest v4 - Scene Graph Hierarchy Helpers
 *
 * Pure helper functions for scene graph operations.
 * Extracted from SceneGraphService.ts for modularity.
 */

import type { HierarchyNode, SlotDefinition } from '../../../types/hierarchy';
import type { HistoryEntry } from '../types';

/**
 * Generate a unique ID using crypto.randomUUID
 */
export const generateId = (): string => crypto.randomUUID();

/**
 * Create a history entry for undo/redo operations
 */
export const createHistoryEntry = (
  type: HistoryEntry['type'],
  description: string,
  undoData: unknown,
  redoData: unknown
): HistoryEntry => ({
  id: generateId(),
  type,
  timestamp: Date.now(),
  description,
  undoData,
  redoData,
});

/**
 * Check if adding this parent would create a cycle in the hierarchy.
 * Prevents circular references in the node tree.
 *
 * @param nodes - Map of all nodes
 * @param nodeId - The node we want to reparent
 * @param newParentId - The proposed new parent
 * @returns true if reparenting would create a cycle
 */
export const wouldCreateCycle = (
  nodes: Map<string, HierarchyNode>,
  nodeId: string,
  newParentId: string
): boolean => {
  let current = newParentId;
  const visited = new Set<string>();

  while (current) {
    if (current === nodeId) return true;
    if (visited.has(current)) return true; // Already a cycle
    visited.add(current);

    const parent = nodes.get(current);
    current = parent?.parentId ?? '';
  }

  return false;
};

/**
 * Get slot definition from a node's widget slots
 *
 * @param node - The hierarchy node containing the widget
 * @param slotId - The ID of the slot to find
 * @returns The slot definition if found
 */
export const getSlotFromNode = (
  node: HierarchyNode,
  slotId: string
): SlotDefinition | undefined => {
  return node.widget?.slots.find((s) => s.id === slotId);
};

/**
 * Collect all connections involving a specific node
 *
 * @param connections - Map of all connections
 * @param nodeId - The node to find connections for
 * @returns Array of connections where the node is source or target
 */
export const collectConnectionsForNode = <T extends { id: string; from: { nodeId: string }; to: { nodeId: string } }>(
  connections: Map<string, T>,
  nodeId: string
): T[] => {
  const result: T[] = [];
  connections.forEach((conn) => {
    if (conn.from.nodeId === nodeId || conn.to.nodeId === nodeId) {
      result.push(conn);
    }
  });
  return result;
};

/**
 * Get all descendant node IDs recursively
 *
 * @param nodes - Map of all nodes
 * @param nodeId - Starting node ID
 * @returns Array of all descendant node IDs (not including the starting node)
 */
export const getDescendantIds = (
  nodes: Map<string, HierarchyNode>,
  nodeId: string
): string[] => {
  const descendants: string[] = [];
  const node = nodes.get(nodeId);
  if (!node) return descendants;

  const collect = (nId: string) => {
    const n = nodes.get(nId);
    if (!n) return;
    n.childIds.forEach((childId) => {
      descendants.push(childId);
      collect(childId);
    });
  };

  collect(nodeId);
  return descendants;
};

/**
 * Update sibling indices for all children of a parent
 *
 * @param nodes - Map of all nodes
 * @param childIds - Array of child IDs in order
 */
export const updateSiblingIndices = (
  nodes: Map<string, HierarchyNode>,
  childIds: string[]
): void => {
  childIds.forEach((id, idx) => {
    const sibling = nodes.get(id);
    if (sibling) sibling.siblingIndex = idx;
  });
};

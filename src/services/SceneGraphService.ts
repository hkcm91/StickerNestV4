/**
 * StickerNest v4 - Scene Graph Service
 *
 * The core engine service for managing the hierarchy of nodes in a scene.
 * Designed to support the "Lego snap" UX where:
 * - Users click slots to see compatible widgets
 * - Users drag to connect with visual feedback
 * - Invalid connections are prevented, not errored
 *
 * @module SceneGraphService
 * @version 4.0.0
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import type {
  HierarchyNode,
  HierarchyNodeType,
  SceneRootNode,
  SlotConnection,
  SlotDefinition,
  WidgetCategory,
  WidgetManifestV4,
  CanvasNavigationState,
  CreateCanvasOptions,
  CrossCanvasRoute,
  PublishedOutput,
} from '../types/hierarchy';
import {
  createCanvasNode,
  createCanvasNavigationState,
  getCanvasPath as getCanvasPathHelper,
  calculateCrossCanvasRoute,
  validateCrossCanvasConnection as validateCrossCanvasRouteHelper,
  getConnectionsCrossingCanvas as getConnectionsCrossingCanvasHelper,
} from '../types/hierarchy';
import { checkPortCompatibility, PortCompatibility } from '../types/portTypes';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Reference to a specific slot on a node
 */
export interface SlotRef {
  nodeId: string;
  slotId: string;
}

/**
 * Result of a compatibility check for UX feedback
 */
export interface SlotCompatibilityResult {
  compatible: boolean;
  level: 'exact' | 'coercible' | 'lossy' | 'incompatible';
  message: string;
  /** If lossy, show a warning */
  showWarning: boolean;
}

/**
 * Suggested connection for proximity-based suggestions
 */
export interface ConnectionSuggestion {
  from: SlotRef;
  to: SlotRef;
  confidence: number; // 0-1, higher = better match
  reason: string;
}

/**
 * History entry for undo/redo
 */
interface HistoryEntry {
  id: string;
  type: 'add' | 'remove' | 'update' | 'connect' | 'disconnect' | 'reparent' | 'batch';
  timestamp: number;
  description: string;
  /** Data to restore on undo */
  undoData: unknown;
  /** Data to restore on redo */
  redoData: unknown;
}

/**
 * Scene Graph Store State
 */
interface SceneGraphState {
  // === Data ===
  /** All nodes indexed by ID */
  nodes: Map<string, HierarchyNode>;
  /** Root node ID */
  rootId: string | null;
  /** All connections indexed by ID */
  connections: Map<string, SlotConnection>;
  /** Available widget manifests (from library) */
  manifests: Map<string, WidgetManifestV4>;

  // === UI State ===
  /** Currently selected node IDs */
  selectedIds: Set<string>;
  /** Node being dragged (for hierarchy reparenting) */
  draggingNodeId: string | null;
  /** Slot being dragged from (for wire connections) */
  draggingSlot: SlotRef | null;
  /** Expanded nodes in hierarchy view */
  expandedIds: Set<string>;

  // === History ===
  history: HistoryEntry[];
  historyIndex: number;
  maxHistorySize: number;

  // === Canvas Navigation (V5) ===
  /** Current canvas navigation state */
  canvasNavigation: CanvasNavigationState;

  // === Published Outputs (V5) ===
  /** Published canvas outputs for cross-canvas data sharing */
  publishedOutputs: Map<string, PublishedOutput>;

  // === Version for reactivity ===
  version: number;
}

/**
 * Scene Graph Store Actions
 */
interface SceneGraphActions {
  // === Node CRUD ===
  addNode: (node: HierarchyNode, parentId?: string | null) => void;
  removeNode: (id: string, options?: { cascade?: boolean }) => void;
  updateNode: (id: string, updates: Partial<HierarchyNode>) => void;
  getNode: (id: string) => HierarchyNode | undefined;

  // === Hierarchy Operations ===
  setParent: (nodeId: string, newParentId: string | null, siblingIndex?: number) => void;
  reorderSiblings: (parentId: string | null, orderedChildIds: string[]) => void;
  duplicateNode: (id: string, deep?: boolean) => HierarchyNode | null;

  // === Hierarchy Queries ===
  getRoot: () => SceneRootNode | null;
  getParent: (id: string) => HierarchyNode | null;
  getChildren: (id: string) => HierarchyNode[];
  getAncestors: (id: string) => HierarchyNode[];
  getDescendants: (id: string) => HierarchyNode[];
  getSiblings: (id: string) => HierarchyNode[];
  getDepth: (id: string) => number;

  // === Category Queries ===
  getNodesByType: (type: HierarchyNodeType) => HierarchyNode[];
  getNodesByCategory: (category: WidgetCategory) => HierarchyNode[];
  getNodesByTag: (tag: string) => HierarchyNode[];

  // === Connection Operations ===
  connect: (from: SlotRef, to: SlotRef) => SlotConnection | null;
  disconnect: (connectionId: string) => void;
  disconnectSlot: (nodeId: string, slotId: string) => void;
  getConnection: (id: string) => SlotConnection | undefined;
  getConnectionsFrom: (nodeId: string, slotId?: string) => SlotConnection[];
  getConnectionsTo: (nodeId: string, slotId?: string) => SlotConnection[];
  /** Get all connections where the node is either source or target */
  getConnectionsInvolving: (nodeId: string) => SlotConnection[];

  // === V5 Cross-Canvas Connection Methods ===

  /**
   * Create a cross-canvas connection with routing information.
   * @param from - Source slot reference
   * @param to - Target slot reference
   * @returns The created connection, or null if invalid
   */
  connectCrossCanvas: (from: SlotRef, to: SlotRef) => SlotConnection | null;

  /**
   * Get all connections that cross a specific canvas boundary.
   * @param canvasId - Canvas to check
   * @returns Connections crossing this canvas
   */
  getConnectionsCrossingCanvas: (canvasId: string) => SlotConnection[];

  /**
   * Validate whether a cross-canvas connection is allowed.
   * @param from - Source slot reference
   * @param to - Target slot reference
   * @returns Validation result
   */
  validateCrossCanvasConnection: (from: SlotRef, to: SlotRef) => { valid: boolean; reason?: string };

  /**
   * Publish a canvas output as a DataSource.
   * @param canvasId - Canvas owning the output
   * @param slotId - Slot to publish
   * @param options - Publication options
   */
  publishCanvasOutput: (canvasId: string, slotId: string, options?: {
    name?: string;
    visibility?: 'private' | 'canvas' | 'user' | 'public';
  }) => PublishedOutput | null;

  /**
   * Get all published outputs for a canvas.
   * @param canvasId - Canvas to query
   */
  getPublishedOutputs: (canvasId: string) => PublishedOutput[];

  // === UX Support Methods (Critical for Lego-snap experience) ===

  /**
   * Check if two slots can be connected.
   * Used for visual feedback during drag operations.
   */
  checkSlotCompatibility: (from: SlotRef, to: SlotRef) => SlotCompatibilityResult;

  /**
   * Get all slots across all nodes that are compatible with a given output slot.
   * Used for highlighting valid drop targets during drag-to-connect.
   */
  getCompatibleInputSlots: (fromSlot: SlotRef) => Array<SlotRef & { node: HierarchyNode; slot: SlotDefinition }>;

  /**
   * Get all widget manifests that could fill a given input slot.
   * Used for the click-to-connect picker UI.
   */
  getCompatibleManifestsForSlot: (nodeId: string, slotId: string) => WidgetManifestV4[];

  /**
   * Get existing nodes on canvas that have outputs compatible with a slot.
   * Used for "Already on canvas" section in picker.
   */
  getCompatibleNodesForSlot: (nodeId: string, slotId: string) => Array<{ node: HierarchyNode; outputSlot: SlotDefinition }>;

  /**
   * Suggest connections based on proximity of two nodes.
   * Used when user drops a widget near another widget.
   */
  suggestConnectionsForProximity: (nodeA: string, nodeB: string) => ConnectionSuggestion[];

  /**
   * Get empty required slots on a node.
   * Used to show which slots need filling.
   */
  getEmptyRequiredSlots: (nodeId: string) => SlotDefinition[];

  /**
   * Get all empty slots on a node.
   * Used for hierarchy panel display.
   */
  getEmptySlots: (nodeId: string) => SlotDefinition[];

  /**
   * Get the slot definition for a node's slot.
   */
  getSlotDefinition: (nodeId: string, slotId: string) => SlotDefinition | undefined;

  /**
   * Get the current value flowing through a slot (if connected).
   */
  getSlotValue: (nodeId: string, slotId: string) => unknown;

  // === Selection ===
  select: (id: string, additive?: boolean) => void;
  selectMultiple: (ids: string[]) => void;
  clearSelection: () => void;
  isSelected: (id: string) => boolean;

  // === Expansion (hierarchy view) ===
  toggleExpanded: (id: string) => void;
  expandTo: (id: string) => void; // Expand all ancestors
  collapseAll: () => void;
  expandAll: () => void;

  // === Drag State ===
  startDraggingNode: (id: string) => void;
  stopDraggingNode: () => void;
  startDraggingSlot: (slot: SlotRef) => void;
  stopDraggingSlot: () => void;

  // === History ===
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clearHistory: () => void;

  // === Manifest Management ===
  registerManifest: (manifest: WidgetManifestV4) => void;
  registerManifests: (manifests: WidgetManifestV4[]) => void;
  getManifest: (id: string) => WidgetManifestV4 | undefined;

  // === Canvas Navigation (V5 - Canvas as Node) ===
  /**
   * Enter a nested canvas, updating the navigation state.
   * @param canvasId - The canvas node ID to enter
   * @param transition - Animation style for the transition
   */
  enterCanvas: (canvasId: string, transition?: 'zoom' | 'replace' | 'overlay') => void;

  /**
   * Exit the current canvas, going back to the parent canvas.
   * @param levels - How many levels to go back (default 1)
   */
  exitCanvas: (levels?: number) => void;

  /**
   * Navigate directly to a canvas by its ID.
   * @param canvasId - The canvas to navigate to
   */
  gotoCanvas: (canvasId: string) => void;

  /**
   * Get the current canvas navigation state.
   */
  getCanvasNavigation: () => CanvasNavigationState;

  /**
   * Get the path from root to a specific canvas.
   * @param canvasId - The canvas ID to get the path for
   */
  getCanvasPath: (canvasId: string) => string[];

  /**
   * Get the currently active canvas node.
   */
  getCurrentCanvas: () => HierarchyNode | null;

  /**
   * Check if a canvas is currently in the navigation path.
   * @param canvasId - The canvas ID to check
   */
  isCanvasInPath: (canvasId: string) => boolean;

  /**
   * Create a new canvas node and optionally add it to the scene.
   * @param options - Canvas creation options
   * @param parentId - Parent node ID (defaults to current canvas)
   */
  createCanvas: (options?: CreateCanvasOptions, parentId?: string | null) => HierarchyNode;

  // === Serialization ===
  serialize: () => string;
  deserialize: (json: string) => void;
  reset: () => void;
}

type SceneGraphStore = SceneGraphState & SceneGraphActions;

// =============================================================================
// HELPERS
// =============================================================================

const generateId = (): string => crypto.randomUUID();

const createHistoryEntry = (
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
 * Check if adding this parent would create a cycle
 */
const wouldCreateCycle = (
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
 * Get slot definition from a node
 */
const getSlotFromNode = (
  node: HierarchyNode,
  slotId: string
): SlotDefinition | undefined => {
  return node.widget?.slots.find((s) => s.id === slotId);
};

// =============================================================================
// STORE IMPLEMENTATION
// =============================================================================

export const useSceneGraphStore = create<SceneGraphStore>()(
  subscribeWithSelector(
    immer((set, get) => ({
      // === Initial State ===
      nodes: new Map(),
      rootId: null,
      connections: new Map(),
      manifests: new Map(),
      selectedIds: new Set(),
      draggingNodeId: null,
      draggingSlot: null,
      expandedIds: new Set(),
      history: [],
      historyIndex: -1,
      maxHistorySize: 100,
      canvasNavigation: createCanvasNavigationState(''),
      publishedOutputs: new Map(),
      version: 0,

      // =================================================================
      // NODE CRUD
      // =================================================================

      addNode: (node, parentId = null) => {
        set((state) => {
          // Validate parent exists
          if (parentId && !state.nodes.has(parentId)) {
            console.warn(`[SceneGraph] Parent ${parentId} not found`);
            return;
          }

          // Set parent
          node.parentId = parentId;

          // Add to parent's children
          if (parentId) {
            const parent = state.nodes.get(parentId);
            if (parent) {
              parent.childIds.push(node.id);
              node.siblingIndex = parent.childIds.length - 1;
            }
          }

          // Add node
          state.nodes.set(node.id, node);

          // If this is root type, set as root
          if (node.type === 'root') {
            state.rootId = node.id;
          }

          // Auto-expand parent
          if (parentId) {
            state.expandedIds.add(parentId);
          }

          // History
          state.history = state.history.slice(0, state.historyIndex + 1);
          state.history.push(
            createHistoryEntry('add', `Add ${node.name}`, { nodeId: node.id }, { node: { ...node } })
          );
          state.historyIndex = state.history.length - 1;
          if (state.history.length > state.maxHistorySize) {
            state.history.shift();
            state.historyIndex--;
          }

          state.version++;
        });
      },

      removeNode: (id, options = { cascade: true }) => {
        set((state) => {
          const node = state.nodes.get(id);
          if (!node) return;

          // Store for undo - deep clone to preserve all data
          const removedNodes: HierarchyNode[] = [];
          const removedConnections: SlotConnection[] = [];

          // Collect all connections involving any node we're about to remove
          const collectConnectionsForNode = (nodeId: string) => {
            state.connections.forEach((conn) => {
              if (conn.from.nodeId === nodeId || conn.to.nodeId === nodeId) {
                // Only add if not already collected (avoid duplicates)
                if (!removedConnections.find((c) => c.id === conn.id)) {
                  removedConnections.push(structuredClone(conn));
                }
              }
            });
          };

          // Helper to remove a single node
          const removeOne = (nodeId: string) => {
            const n = state.nodes.get(nodeId);
            if (!n) return;

            // Deep clone node for undo (preserving widget.connections)
            removedNodes.push(structuredClone(n));

            // Collect connections before removing
            collectConnectionsForNode(nodeId);

            // Remove from parent's children
            if (n.parentId) {
              const parent = state.nodes.get(n.parentId);
              if (parent) {
                parent.childIds = parent.childIds.filter((cid) => cid !== nodeId);
              }
            }

            // Remove connections involving this node from the connections map
            state.connections.forEach((conn, connId) => {
              if (conn.from.nodeId === nodeId || conn.to.nodeId === nodeId) {
                state.connections.delete(connId);

                // Also remove from the target node's widget.connections
                if (conn.to.nodeId !== nodeId) {
                  const toNode = state.nodes.get(conn.to.nodeId);
                  if (toNode?.widget) {
                    toNode.widget.connections = toNode.widget.connections.filter(
                      (c) => c.id !== connId
                    );
                  }
                }
                // Also remove from source node's widget.connections if it references this
                if (conn.from.nodeId !== nodeId) {
                  const fromNode = state.nodes.get(conn.from.nodeId);
                  if (fromNode?.widget) {
                    fromNode.widget.connections = fromNode.widget.connections.filter(
                      (c) => c.id !== connId
                    );
                  }
                }
              }
            });

            // Remove node
            state.nodes.delete(nodeId);
            state.selectedIds.delete(nodeId);
            state.expandedIds.delete(nodeId);
          };

          if (options.cascade) {
            // Remove all descendants first (depth-first)
            const removeRecursive = (nodeId: string) => {
              const n = state.nodes.get(nodeId);
              if (!n) return;
              [...n.childIds].forEach(removeRecursive);
              removeOne(nodeId);
            };
            removeRecursive(id);
          } else {
            // Reparent children to grandparent
            const children = [...node.childIds];
            children.forEach((childId) => {
              const child = state.nodes.get(childId);
              if (child) {
                child.parentId = node.parentId;
                if (node.parentId) {
                  const grandparent = state.nodes.get(node.parentId);
                  grandparent?.childIds.push(childId);
                }
              }
            });
            removeOne(id);
          }

          // History - store in reverse order so undo restores parent before children
          state.history = state.history.slice(0, state.historyIndex + 1);
          state.history.push(
            createHistoryEntry(
              'remove',
              `Remove ${node.name}`,
              { nodes: removedNodes.reverse(), connections: removedConnections },
              { nodeId: id, cascade: options.cascade }
            )
          );
          state.historyIndex = state.history.length - 1;

          state.version++;
        });
      },

      updateNode: (id, updates) => {
        set((state) => {
          const node = state.nodes.get(id);
          if (!node) return;

          const oldValues: Partial<HierarchyNode> = {};
          (Object.keys(updates) as Array<keyof HierarchyNode>).forEach((key) => {
            oldValues[key] = node[key] as any;
          });

          Object.assign(node, updates);
          node.updatedAt = new Date().toISOString();

          // History
          state.history = state.history.slice(0, state.historyIndex + 1);
          state.history.push(
            createHistoryEntry('update', `Update ${node.name}`, { id, old: oldValues }, { id, new: updates })
          );
          state.historyIndex = state.history.length - 1;

          state.version++;
        });
      },

      getNode: (id) => get().nodes.get(id),

      // =================================================================
      // HIERARCHY OPERATIONS
      // =================================================================

      setParent: (nodeId, newParentId, siblingIndex) => {
        set((state) => {
          const node = state.nodes.get(nodeId);
          if (!node) return;

          // Prevent cycle
          if (newParentId && wouldCreateCycle(state.nodes, nodeId, newParentId)) {
            console.warn(`[SceneGraph] Would create cycle: ${nodeId} -> ${newParentId}`);
            return;
          }

          const oldParentId = node.parentId;
          const oldSiblingIndex = node.siblingIndex;

          // Remove from old parent
          if (oldParentId) {
            const oldParent = state.nodes.get(oldParentId);
            if (oldParent) {
              oldParent.childIds = oldParent.childIds.filter((id) => id !== nodeId);
              // Update sibling indices
              oldParent.childIds.forEach((id, idx) => {
                const sibling = state.nodes.get(id);
                if (sibling) sibling.siblingIndex = idx;
              });
            }
          }

          // Add to new parent
          node.parentId = newParentId;
          if (newParentId) {
            const newParent = state.nodes.get(newParentId);
            if (newParent) {
              const insertIndex = siblingIndex ?? newParent.childIds.length;
              newParent.childIds.splice(insertIndex, 0, nodeId);
              // Update sibling indices
              newParent.childIds.forEach((id, idx) => {
                const sibling = state.nodes.get(id);
                if (sibling) sibling.siblingIndex = idx;
              });
              // Auto-expand new parent
              state.expandedIds.add(newParentId);
            }
          } else {
            node.siblingIndex = 0;
          }

          // History
          state.history = state.history.slice(0, state.historyIndex + 1);
          state.history.push(
            createHistoryEntry(
              'reparent',
              `Move ${node.name}`,
              { nodeId, oldParentId, oldSiblingIndex },
              { nodeId, newParentId, siblingIndex }
            )
          );
          state.historyIndex = state.history.length - 1;

          state.version++;
        });
      },

      reorderSiblings: (parentId, orderedChildIds) => {
        set((state) => {
          const parent = parentId ? state.nodes.get(parentId) : null;
          if (parentId && !parent) return;

          // For root-level reordering, we don't have a parent
          const children = parentId
            ? parent!.childIds
            : Array.from(state.nodes.values())
                .filter((n) => !n.parentId && n.type !== 'root')
                .map((n) => n.id);

          // Validate all IDs are valid children
          if (!orderedChildIds.every((id) => children.includes(id))) {
            console.warn('[SceneGraph] Invalid child IDs in reorder');
            return;
          }

          if (parent) {
            parent.childIds = orderedChildIds;
          }

          orderedChildIds.forEach((id, idx) => {
            const child = state.nodes.get(id);
            if (child) child.siblingIndex = idx;
          });

          state.version++;
        });
      },

      duplicateNode: (id, deep = true) => {
        const state = get();
        const original = state.nodes.get(id);
        if (!original) return null;

        const cloneNode = (node: HierarchyNode, newParentId: string | null): HierarchyNode => {
          const clone: HierarchyNode = {
            ...JSON.parse(JSON.stringify(node)),
            id: generateId(),
            parentId: newParentId,
            name: `${node.name} (copy)`,
            childIds: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };

          // Clear connections (they reference old IDs)
          if (clone.widget) {
            clone.widget.connections = [];
          }

          return clone;
        };

        const clone = cloneNode(original, original.parentId);

        // Add clone
        get().addNode(clone, original.parentId);

        // Deep clone children
        if (deep) {
          const cloneChildren = (originalNode: HierarchyNode, cloneParentId: string) => {
            originalNode.childIds.forEach((childId) => {
              const child = state.nodes.get(childId);
              if (child) {
                const childClone = cloneNode(child, cloneParentId);
                get().addNode(childClone, cloneParentId);
                cloneChildren(child, childClone.id);
              }
            });
          };
          cloneChildren(original, clone.id);
        }

        return clone;
      },

      // =================================================================
      // HIERARCHY QUERIES
      // =================================================================

      getRoot: () => {
        const state = get();
        if (!state.rootId) return null;
        return state.nodes.get(state.rootId) as SceneRootNode | null;
      },

      getParent: (id) => {
        const node = get().nodes.get(id);
        if (!node?.parentId) return null;
        return get().nodes.get(node.parentId) ?? null;
      },

      getChildren: (id) => {
        const node = get().nodes.get(id);
        if (!node) return [];
        return node.childIds
          .map((cid) => get().nodes.get(cid))
          .filter((n): n is HierarchyNode => n !== undefined)
          .sort((a, b) => a.siblingIndex - b.siblingIndex);
      },

      getAncestors: (id) => {
        const ancestors: HierarchyNode[] = [];
        let current = get().nodes.get(id);

        while (current?.parentId) {
          const parent = get().nodes.get(current.parentId);
          if (!parent) break;
          ancestors.push(parent);
          current = parent;
        }

        return ancestors;
      },

      getDescendants: (id) => {
        const descendants: HierarchyNode[] = [];
        const node = get().nodes.get(id);
        if (!node) return [];

        const collect = (nodeId: string) => {
          const n = get().nodes.get(nodeId);
          if (!n) return;
          n.childIds.forEach((childId) => {
            const child = get().nodes.get(childId);
            if (child) {
              descendants.push(child);
              collect(childId);
            }
          });
        };

        collect(id);
        return descendants;
      },

      getSiblings: (id) => {
        const node = get().nodes.get(id);
        if (!node) return [];

        if (!node.parentId) {
          // Root-level siblings
          return Array.from(get().nodes.values()).filter(
            (n) => !n.parentId && n.id !== id && n.type !== 'root'
          );
        }

        return get()
          .getChildren(node.parentId)
          .filter((n) => n.id !== id);
      },

      getDepth: (id) => {
        return get().getAncestors(id).length;
      },

      // =================================================================
      // CATEGORY QUERIES
      // =================================================================

      getNodesByType: (type) => {
        return Array.from(get().nodes.values()).filter((n) => n.type === type);
      },

      getNodesByCategory: (category) => {
        return Array.from(get().nodes.values()).filter(
          (n) => n.type === 'widget' && n.widget?.categories.includes(category)
        );
      },

      getNodesByTag: (tag) => {
        return Array.from(get().nodes.values()).filter((n) => n.tags.includes(tag));
      },

      // =================================================================
      // CONNECTION OPERATIONS
      // =================================================================

      connect: (from, to) => {
        const state = get();

        // Validate nodes exist
        const fromNode = state.nodes.get(from.nodeId);
        const toNode = state.nodes.get(to.nodeId);
        if (!fromNode || !toNode) {
          console.warn('[SceneGraph] Node not found for connection');
          return null;
        }

        // Validate slots exist
        const fromSlot = getSlotFromNode(fromNode, from.slotId);
        const toSlot = getSlotFromNode(toNode, to.slotId);
        if (!fromSlot || !toSlot) {
          console.warn('[SceneGraph] Slot not found for connection');
          return null;
        }

        // Validate direction (output -> input)
        if (fromSlot.direction !== 'output' || toSlot.direction !== 'input') {
          console.warn('[SceneGraph] Invalid connection direction');
          return null;
        }

        // Check compatibility
        const compat = get().checkSlotCompatibility(from, to);
        if (!compat.compatible) {
          console.warn(`[SceneGraph] Incompatible slots: ${compat.message}`);
          return null;
        }

        // Check cardinality (single input can only have one connection)
        if (toSlot.cardinality === 'single') {
          const existingConnections = state.getConnectionsTo(to.nodeId, to.slotId);
          if (existingConnections.length > 0) {
            // Disconnect existing
            existingConnections.forEach((conn) => {
              get().disconnect(conn.id);
            });
          }
        }

        // Create connection
        const connection: SlotConnection = {
          id: generateId(),
          from,
          to,
          enabled: true,
        };

        set((s) => {
          s.connections.set(connection.id, connection);

          // Also store in node's widget.connections
          const node = s.nodes.get(to.nodeId);
          if (node?.widget) {
            node.widget.connections.push(connection);
          }

          // History
          s.history = s.history.slice(0, s.historyIndex + 1);
          s.history.push(
            createHistoryEntry(
              'connect',
              `Connect ${fromNode.name}.${from.slotId} → ${toNode.name}.${to.slotId}`,
              { connectionId: connection.id },
              { connection: { ...connection } }
            )
          );
          s.historyIndex = s.history.length - 1;

          s.version++;
        });

        return connection;
      },

      disconnect: (connectionId) => {
        set((state) => {
          const connection = state.connections.get(connectionId);
          if (!connection) return;

          // Remove from connections map
          state.connections.delete(connectionId);

          // Remove from node's widget.connections
          const toNode = state.nodes.get(connection.to.nodeId);
          if (toNode?.widget) {
            toNode.widget.connections = toNode.widget.connections.filter(
              (c) => c.id !== connectionId
            );
          }

          // History
          state.history = state.history.slice(0, state.historyIndex + 1);
          state.history.push(
            createHistoryEntry(
              'disconnect',
              `Disconnect`,
              { connection: { ...connection } },
              { connectionId }
            )
          );
          state.historyIndex = state.history.length - 1;

          state.version++;
        });
      },

      disconnectSlot: (nodeId, slotId) => {
        const state = get();
        const connections = [
          ...state.getConnectionsFrom(nodeId, slotId),
          ...state.getConnectionsTo(nodeId, slotId),
        ];
        connections.forEach((conn) => get().disconnect(conn.id));
      },

      getConnection: (id) => get().connections.get(id),

      getConnectionsFrom: (nodeId, slotId) => {
        return Array.from(get().connections.values()).filter(
          (c) => c.from.nodeId === nodeId && (!slotId || c.from.slotId === slotId)
        );
      },

      getConnectionsTo: (nodeId, slotId) => {
        return Array.from(get().connections.values()).filter(
          (c) => c.to.nodeId === nodeId && (!slotId || c.to.slotId === slotId)
        );
      },

      getConnectionsInvolving: (nodeId) => {
        return Array.from(get().connections.values()).filter(
          (c) => c.from.nodeId === nodeId || c.to.nodeId === nodeId
        );
      },

      // =================================================================
      // UX SUPPORT METHODS
      // =================================================================

      checkSlotCompatibility: (from, to) => {
        const state = get();

        const fromNode = state.nodes.get(from.nodeId);
        const toNode = state.nodes.get(to.nodeId);
        if (!fromNode || !toNode) {
          return { compatible: false, level: 'incompatible', message: 'Node not found', showWarning: false };
        }

        const fromSlot = getSlotFromNode(fromNode, from.slotId);
        const toSlot = getSlotFromNode(toNode, to.slotId);
        if (!fromSlot || !toSlot) {
          return { compatible: false, level: 'incompatible', message: 'Slot not found', showWarning: false };
        }

        // Must be output -> input
        if (fromSlot.direction !== 'output' || toSlot.direction !== 'input') {
          return { compatible: false, level: 'incompatible', message: 'Wrong direction', showWarning: false };
        }

        // Check type compatibility using portTypes
        const result = checkPortCompatibility(fromSlot.type, toSlot.type);

        return {
          compatible: result.canConnect,
          level: result.level === PortCompatibility.EXACT ? 'exact' :
                 result.level === PortCompatibility.SUBTYPE ? 'exact' :
                 result.level === PortCompatibility.COERCIBLE ? 'coercible' :
                 result.level === PortCompatibility.LOSSY ? 'lossy' : 'incompatible',
          message: result.message,
          showWarning: result.showWarning,
        };
      },

      getCompatibleInputSlots: (fromSlot) => {
        const state = get();
        const results: Array<SlotRef & { node: HierarchyNode; slot: SlotDefinition }> = [];

        const fromNode = state.nodes.get(fromSlot.nodeId);
        const fromSlotDef = fromNode ? getSlotFromNode(fromNode, fromSlot.slotId) : null;
        if (!fromSlotDef || fromSlotDef.direction !== 'output') return results;

        // Check all nodes for compatible input slots
        state.nodes.forEach((node) => {
          if (node.type !== 'widget' || !node.widget) return;
          if (node.id === fromSlot.nodeId) return; // Can't connect to self

          node.widget.slots.forEach((slot) => {
            if (slot.direction !== 'input') return;

            const compat = state.checkSlotCompatibility(fromSlot, {
              nodeId: node.id,
              slotId: slot.id,
            });

            if (compat.compatible) {
              results.push({
                nodeId: node.id,
                slotId: slot.id,
                node,
                slot,
              });
            }
          });
        });

        return results;
      },

      getCompatibleManifestsForSlot: (nodeId, slotId) => {
        const state = get();
        const node = state.nodes.get(nodeId);
        if (!node?.widget) return [];

        const slot = getSlotFromNode(node, slotId);
        if (!slot || slot.direction !== 'input') return [];

        const results: WidgetManifestV4[] = [];

        state.manifests.forEach((manifest) => {
          // Check if manifest has an output slot compatible with this input
          const hasCompatibleOutput = manifest.slots.some((manifestSlot) => {
            if (manifestSlot.direction !== 'output') return false;

            const compat = checkPortCompatibility(manifestSlot.type, slot.type);
            return compat.canConnect;
          });

          if (hasCompatibleOutput) {
            results.push(manifest);
          }
        });

        // Sort by suggested categories first
        if (slot.suggestedCategories?.length) {
          results.sort((a, b) => {
            const aInSuggested = slot.suggestedCategories!.includes(a.category) ? 0 : 1;
            const bInSuggested = slot.suggestedCategories!.includes(b.category) ? 0 : 1;
            return aInSuggested - bInSuggested;
          });
        }

        return results;
      },

      getCompatibleNodesForSlot: (nodeId, slotId) => {
        const state = get();
        const node = state.nodes.get(nodeId);
        if (!node?.widget) return [];

        const slot = getSlotFromNode(node, slotId);
        if (!slot || slot.direction !== 'input') return [];

        const results: Array<{ node: HierarchyNode; outputSlot: SlotDefinition }> = [];

        state.nodes.forEach((otherNode) => {
          if (otherNode.id === nodeId) return;
          if (otherNode.type !== 'widget' || !otherNode.widget) return;

          otherNode.widget.slots.forEach((otherSlot) => {
            if (otherSlot.direction !== 'output') return;

            const compat = checkPortCompatibility(otherSlot.type, slot.type);
            if (compat.canConnect) {
              results.push({ node: otherNode, outputSlot: otherSlot });
            }
          });
        });

        return results;
      },

      suggestConnectionsForProximity: (nodeAId, nodeBId) => {
        const state = get();
        const nodeA = state.nodes.get(nodeAId);
        const nodeB = state.nodes.get(nodeBId);

        if (!nodeA?.widget || !nodeB?.widget) return [];

        const suggestions: ConnectionSuggestion[] = [];

        // Check A outputs -> B inputs
        nodeA.widget.slots
          .filter((s) => s.direction === 'output')
          .forEach((outputSlot) => {
            nodeB.widget!.slots
              .filter((s) => s.direction === 'input')
              .forEach((inputSlot) => {
                const compat = checkPortCompatibility(outputSlot.type, inputSlot.type);
                if (compat.canConnect) {
                  // Calculate confidence based on:
                  // - Exact match = highest
                  // - Suggested category = higher
                  // - Required slot = higher
                  let confidence = 0.5;

                  if (compat.level === PortCompatibility.EXACT) confidence += 0.3;
                  if (inputSlot.suggestedCategories?.some((c) =>
                    nodeA.widget!.categories.includes(c)
                  )) {
                    confidence += 0.15;
                  }
                  if (inputSlot.required) confidence += 0.1;
                  if (compat.level === PortCompatibility.LOSSY) confidence -= 0.2;

                  suggestions.push({
                    from: { nodeId: nodeAId, slotId: outputSlot.id },
                    to: { nodeId: nodeBId, slotId: inputSlot.id },
                    confidence: Math.min(1, Math.max(0, confidence)),
                    reason: `Connect ${nodeA.name}.${outputSlot.name} → ${nodeB.name}.${inputSlot.name}`,
                  });
                }
              });
          });

        // Check B outputs -> A inputs
        nodeB.widget.slots
          .filter((s) => s.direction === 'output')
          .forEach((outputSlot) => {
            nodeA.widget!.slots
              .filter((s) => s.direction === 'input')
              .forEach((inputSlot) => {
                const compat = checkPortCompatibility(outputSlot.type, inputSlot.type);
                if (compat.canConnect) {
                  let confidence = 0.5;

                  if (compat.level === PortCompatibility.EXACT) confidence += 0.3;
                  if (inputSlot.suggestedCategories?.some((c) =>
                    nodeB.widget!.categories.includes(c)
                  )) {
                    confidence += 0.15;
                  }
                  if (inputSlot.required) confidence += 0.1;
                  if (compat.level === PortCompatibility.LOSSY) confidence -= 0.2;

                  suggestions.push({
                    from: { nodeId: nodeBId, slotId: outputSlot.id },
                    to: { nodeId: nodeAId, slotId: inputSlot.id },
                    confidence: Math.min(1, Math.max(0, confidence)),
                    reason: `Connect ${nodeB.name}.${outputSlot.name} → ${nodeA.name}.${inputSlot.name}`,
                  });
                }
              });
          });

        // Sort by confidence
        return suggestions.sort((a, b) => b.confidence - a.confidence);
      },

      getEmptyRequiredSlots: (nodeId) => {
        const state = get();
        const node = state.nodes.get(nodeId);
        if (!node?.widget) return [];

        return node.widget.slots.filter((slot) => {
          if (slot.direction !== 'input') return false;
          if (!slot.required) return false;

          // Check if connected
          const connections = state.getConnectionsTo(nodeId, slot.id);
          return connections.length === 0;
        });
      },

      getEmptySlots: (nodeId) => {
        const state = get();
        const node = state.nodes.get(nodeId);
        if (!node?.widget) return [];

        return node.widget.slots.filter((slot) => {
          if (slot.direction !== 'input') return false;

          const connections = state.getConnectionsTo(nodeId, slot.id);
          return connections.length === 0;
        });
      },

      getSlotDefinition: (nodeId, slotId) => {
        const node = get().nodes.get(nodeId);
        if (!node?.widget) return undefined;
        return getSlotFromNode(node, slotId);
      },

      getSlotValue: (_nodeId, _slotId) => {
        // TODO: Implement actual value propagation
        // This would integrate with the pipeline runtime
        return undefined;
      },

      // =================================================================
      // SELECTION
      // =================================================================

      select: (id, additive = false) => {
        set((state) => {
          if (!additive) {
            state.selectedIds.clear();
          }
          state.selectedIds.add(id);
          state.version++;
        });
      },

      selectMultiple: (ids) => {
        set((state) => {
          state.selectedIds.clear();
          ids.forEach((id) => state.selectedIds.add(id));
          state.version++;
        });
      },

      clearSelection: () => {
        set((state) => {
          state.selectedIds.clear();
          state.version++;
        });
      },

      isSelected: (id) => get().selectedIds.has(id),

      // =================================================================
      // EXPANSION
      // =================================================================

      toggleExpanded: (id) => {
        set((state) => {
          if (state.expandedIds.has(id)) {
            state.expandedIds.delete(id);
          } else {
            state.expandedIds.add(id);
          }
          state.version++;
        });
      },

      expandTo: (id) => {
        const ancestors = get().getAncestors(id);
        set((state) => {
          ancestors.forEach((a) => state.expandedIds.add(a.id));
          state.version++;
        });
      },

      collapseAll: () => {
        set((state) => {
          state.expandedIds.clear();
          state.version++;
        });
      },

      expandAll: () => {
        set((state) => {
          state.nodes.forEach((node) => {
            if (node.childIds.length > 0) {
              state.expandedIds.add(node.id);
            }
          });
          state.version++;
        });
      },

      // =================================================================
      // DRAG STATE
      // =================================================================

      startDraggingNode: (id) => {
        set((state) => {
          state.draggingNodeId = id;
        });
      },

      stopDraggingNode: () => {
        set((state) => {
          state.draggingNodeId = null;
        });
      },

      startDraggingSlot: (slot) => {
        set((state) => {
          state.draggingSlot = slot;
        });
      },

      stopDraggingSlot: () => {
        set((state) => {
          state.draggingSlot = null;
        });
      },

      // =================================================================
      // HISTORY
      // =================================================================

      undo: () => {
        set((state) => {
          if (state.historyIndex < 0) return;

          const entry = state.history[state.historyIndex];
          state.historyIndex--;

          // Restore state based on entry type
          switch (entry.type) {
            case 'add': {
              const { nodeId } = entry.undoData as { nodeId: string };
              const node = state.nodes.get(nodeId);
              if (node?.parentId) {
                const parent = state.nodes.get(node.parentId);
                if (parent) {
                  parent.childIds = parent.childIds.filter((id) => id !== nodeId);
                }
              }
              state.nodes.delete(nodeId);
              break;
            }
            case 'remove': {
              const { nodes, connections } = entry.undoData as {
                nodes: HierarchyNode[];
                connections: SlotConnection[];
              };
              // Restore nodes first (they're stored in parent-first order after reverse)
              nodes.forEach((n) => state.nodes.set(n.id, structuredClone(n)));
              // Restore parent-child relationships
              nodes.forEach((n) => {
                if (n.parentId) {
                  const parent = state.nodes.get(n.parentId);
                  if (parent && !parent.childIds.includes(n.id)) {
                    parent.childIds.push(n.id);
                  }
                }
              });
              // Restore connections to the connections map
              connections.forEach((c) => state.connections.set(c.id, structuredClone(c)));
              // Restore connections to target node's widget.connections
              connections.forEach((c) => {
                const toNode = state.nodes.get(c.to.nodeId);
                if (toNode?.widget) {
                  // Only add if not already present
                  if (!toNode.widget.connections.find((conn) => conn.id === c.id)) {
                    toNode.widget.connections.push(structuredClone(c));
                  }
                }
              });
              break;
            }
            case 'update': {
              const { id, old } = entry.undoData as { id: string; old: Partial<HierarchyNode> };
              const node = state.nodes.get(id);
              if (node) Object.assign(node, old);
              break;
            }
            case 'connect': {
              const { connectionId } = entry.undoData as { connectionId: string };
              const connection = state.connections.get(connectionId);
              if (connection) {
                // Remove from target node's widget.connections
                const toNode = state.nodes.get(connection.to.nodeId);
                if (toNode?.widget) {
                  toNode.widget.connections = toNode.widget.connections.filter(
                    (c) => c.id !== connectionId
                  );
                }
              }
              state.connections.delete(connectionId);
              break;
            }
            case 'disconnect': {
              const { connection } = entry.undoData as { connection: SlotConnection };
              state.connections.set(connection.id, connection);
              // Restore to target node's widget.connections
              const toNode = state.nodes.get(connection.to.nodeId);
              if (toNode?.widget) {
                if (!toNode.widget.connections.find((c) => c.id === connection.id)) {
                  toNode.widget.connections.push(connection);
                }
              }
              break;
            }
            case 'reparent': {
              const { nodeId, oldParentId, oldSiblingIndex } = entry.undoData as {
                nodeId: string;
                oldParentId: string | null;
                oldSiblingIndex: number;
              };
              // This would need to call setParent but we're in immer...
              // For now, direct manipulation
              const node = state.nodes.get(nodeId);
              if (node) {
                // Remove from current parent
                if (node.parentId) {
                  const currentParent = state.nodes.get(node.parentId);
                  if (currentParent) {
                    currentParent.childIds = currentParent.childIds.filter((id) => id !== nodeId);
                  }
                }
                // Add to old parent
                node.parentId = oldParentId;
                node.siblingIndex = oldSiblingIndex;
                if (oldParentId) {
                  const oldParent = state.nodes.get(oldParentId);
                  if (oldParent) {
                    oldParent.childIds.splice(oldSiblingIndex, 0, nodeId);
                  }
                }
              }
              break;
            }
          }

          state.version++;
        });
      },

      redo: () => {
        set((state) => {
          if (state.historyIndex >= state.history.length - 1) return;

          state.historyIndex++;
          const entry = state.history[state.historyIndex];

          // Apply redo based on entry type
          switch (entry.type) {
            case 'add': {
              const { node } = entry.redoData as { node: HierarchyNode };
              state.nodes.set(node.id, node);
              if (node.parentId) {
                const parent = state.nodes.get(node.parentId);
                if (parent && !parent.childIds.includes(node.id)) {
                  parent.childIds.push(node.id);
                }
              }
              break;
            }
            case 'remove': {
              const { nodeId, cascade } = entry.redoData as { nodeId: string; cascade: boolean };
              // Get all connections involving nodes we're about to remove
              const collectConnections = (nId: string): SlotConnection[] => {
                const conns: SlotConnection[] = [];
                state.connections.forEach((conn) => {
                  if (conn.from.nodeId === nId || conn.to.nodeId === nId) {
                    conns.push(conn);
                  }
                });
                return conns;
              };

              const removeRecursive = (id: string) => {
                const n = state.nodes.get(id);
                if (!n) return;

                // Remove connections involving this node
                const conns = collectConnections(id);
                conns.forEach((conn) => {
                  state.connections.delete(conn.id);
                  // Remove from target node's widget.connections
                  if (conn.to.nodeId !== id) {
                    const toNode = state.nodes.get(conn.to.nodeId);
                    if (toNode?.widget) {
                      toNode.widget.connections = toNode.widget.connections.filter(
                        (c) => c.id !== conn.id
                      );
                    }
                  }
                });

                if (cascade) {
                  [...n.childIds].forEach(removeRecursive);
                }

                // Remove from parent
                if (n.parentId) {
                  const parent = state.nodes.get(n.parentId);
                  if (parent) {
                    parent.childIds = parent.childIds.filter((cid) => cid !== id);
                  }
                }

                state.nodes.delete(id);
                state.selectedIds.delete(id);
                state.expandedIds.delete(id);
              };

              removeRecursive(nodeId);
              break;
            }
            case 'update': {
              const { id, new: updates } = entry.redoData as {
                id: string;
                new: Partial<HierarchyNode>;
              };
              const node = state.nodes.get(id);
              if (node) Object.assign(node, updates);
              break;
            }
            case 'connect': {
              const { connection } = entry.redoData as { connection: SlotConnection };
              state.connections.set(connection.id, connection);
              // Add to target node's widget.connections
              const toNode = state.nodes.get(connection.to.nodeId);
              if (toNode?.widget) {
                if (!toNode.widget.connections.find((c) => c.id === connection.id)) {
                  toNode.widget.connections.push(connection);
                }
              }
              break;
            }
            case 'disconnect': {
              const { connectionId } = entry.redoData as { connectionId: string };
              const connection = state.connections.get(connectionId);
              if (connection) {
                // Remove from target node's widget.connections
                const toNode = state.nodes.get(connection.to.nodeId);
                if (toNode?.widget) {
                  toNode.widget.connections = toNode.widget.connections.filter(
                    (c) => c.id !== connectionId
                  );
                }
              }
              state.connections.delete(connectionId);
              break;
            }
            case 'reparent': {
              const { nodeId, newParentId, siblingIndex } = entry.redoData as {
                nodeId: string;
                newParentId: string | null;
                siblingIndex?: number;
              };
              const node = state.nodes.get(nodeId);
              if (node) {
                if (node.parentId) {
                  const oldParent = state.nodes.get(node.parentId);
                  if (oldParent) {
                    oldParent.childIds = oldParent.childIds.filter((id) => id !== nodeId);
                  }
                }
                node.parentId = newParentId;
                if (newParentId) {
                  const newParent = state.nodes.get(newParentId);
                  if (newParent) {
                    const idx = siblingIndex ?? newParent.childIds.length;
                    newParent.childIds.splice(idx, 0, nodeId);
                    node.siblingIndex = idx;
                  }
                }
              }
              break;
            }
          }

          state.version++;
        });
      },

      canUndo: () => get().historyIndex >= 0,

      canRedo: () => get().historyIndex < get().history.length - 1,

      clearHistory: () => {
        set((state) => {
          state.history = [];
          state.historyIndex = -1;
        });
      },

      // =================================================================
      // MANIFEST MANAGEMENT
      // =================================================================

      registerManifest: (manifest) => {
        set((state) => {
          state.manifests.set(manifest.id, manifest);
        });
      },

      registerManifests: (manifests) => {
        set((state) => {
          manifests.forEach((m) => state.manifests.set(m.id, m));
        });
      },

      getManifest: (id) => get().manifests.get(id),

      // =================================================================
      // CANVAS NAVIGATION (V5 - Canvas as Node)
      // =================================================================

      enterCanvas: (canvasId, transition = 'zoom') => {
        set((state) => {
          const canvas = state.nodes.get(canvasId);
          if (!canvas || canvas.type !== 'canvas') {
            console.warn(`[SceneGraph] Cannot enter canvas: ${canvasId} is not a canvas node`);
            return;
          }

          const currentId = state.canvasNavigation.currentCanvasId;

          // Update navigation state
          state.canvasNavigation.previousCanvasId = currentId;
          state.canvasNavigation.currentCanvasId = canvasId;
          state.canvasNavigation.path.push(canvasId);
          state.canvasNavigation.transition = {
            active: true,
            from: currentId,
            to: canvasId,
            progress: 0,
            type: transition,
          };

          state.version++;
        });
      },

      exitCanvas: (levels = 1) => {
        set((state) => {
          const { path } = state.canvasNavigation;

          // Can't exit if at root or beyond
          if (path.length <= 1) {
            console.warn('[SceneGraph] Cannot exit canvas: already at root');
            return;
          }

          // Calculate how many levels to go back (capped at path length - 1)
          const actualLevels = Math.min(levels, path.length - 1);
          const newPath = path.slice(0, path.length - actualLevels);
          const newCurrentId = newPath[newPath.length - 1];

          state.canvasNavigation.previousCanvasId = state.canvasNavigation.currentCanvasId;
          state.canvasNavigation.currentCanvasId = newCurrentId;
          state.canvasNavigation.path = newPath;
          state.canvasNavigation.transition = {
            active: true,
            from: state.canvasNavigation.previousCanvasId,
            to: newCurrentId,
            progress: 0,
            type: 'zoom',
          };

          state.version++;
        });
      },

      gotoCanvas: (canvasId) => {
        const state = get();
        const canvas = state.nodes.get(canvasId);

        if (!canvas || (canvas.type !== 'canvas' && canvas.type !== 'root')) {
          console.warn(`[SceneGraph] Cannot goto canvas: ${canvasId} is not a canvas/root node`);
          return;
        }

        // Calculate the full path to the target canvas
        const newPath = getCanvasPathHelper(state.nodes, canvasId);

        set((s) => {
          s.canvasNavigation.previousCanvasId = s.canvasNavigation.currentCanvasId;
          s.canvasNavigation.currentCanvasId = canvasId;
          s.canvasNavigation.path = newPath;
          s.canvasNavigation.transition = {
            active: true,
            from: s.canvasNavigation.previousCanvasId,
            to: canvasId,
            progress: 0,
            type: 'zoom',
          };
          s.version++;
        });
      },

      getCanvasNavigation: () => get().canvasNavigation,

      getCanvasPath: (canvasId) => {
        return getCanvasPathHelper(get().nodes, canvasId);
      },

      getCurrentCanvas: () => {
        const state = get();
        const currentId = state.canvasNavigation.currentCanvasId;
        return currentId ? state.nodes.get(currentId) ?? null : null;
      },

      isCanvasInPath: (canvasId) => {
        return get().canvasNavigation.path.includes(canvasId);
      },

      createCanvas: (options = {}, parentId = null) => {
        const state = get();

        // Default to current canvas if no parent specified
        const actualParentId = parentId ?? state.canvasNavigation.currentCanvasId ?? state.rootId;

        // Create the canvas node
        const canvasNode = createCanvasNode(options, actualParentId);

        // Add it to the scene graph
        get().addNode(canvasNode, actualParentId);

        return canvasNode;
      },

      // =================================================================
      // V5 CROSS-CANVAS CONNECTIONS
      // =================================================================

      connectCrossCanvas: (from, to) => {
        const state = get();

        // Validate nodes exist
        const fromNode = state.nodes.get(from.nodeId);
        const toNode = state.nodes.get(to.nodeId);
        if (!fromNode || !toNode) {
          console.warn('[SceneGraph] Cross-canvas connect failed: node not found');
          return null;
        }

        // Calculate the cross-canvas route
        const route = calculateCrossCanvasRoute(state.nodes, from.nodeId, to.nodeId);

        // Validate the connection is allowed
        const validation = validateCrossCanvasRouteHelper(route);
        if (!validation.valid) {
          console.warn('[SceneGraph] Cross-canvas connect failed:', validation.reason);
          return null;
        }

        // Create the connection with routing info
        const connection: SlotConnection = {
          id: crypto.randomUUID(),
          from,
          to,
          enabled: true,
          crossCanvas: route,
        };

        // Add to store
        set((s) => {
          s.connections.set(connection.id, connection);

          // Add to target node's widget.connections if it's a widget
          if (toNode.type === 'widget' && toNode.widget) {
            toNode.widget.connections.push(connection);
          }

          s.version++;
        });

        console.log('[SceneGraph] Cross-canvas connection created:', {
          from: from.nodeId,
          to: to.nodeId,
          boundariesCrossed: route.boundariesCrossed,
          commonAncestor: route.commonAncestorId,
        });

        return connection;
      },

      getConnectionsCrossingCanvas: (canvasId) => {
        const state = get();
        const allConnections = Array.from(state.connections.values());
        return getConnectionsCrossingCanvasHelper(allConnections, canvasId);
      },

      validateCrossCanvasConnection: (from, to) => {
        const state = get();
        const route = calculateCrossCanvasRoute(state.nodes, from.nodeId, to.nodeId);
        return validateCrossCanvasRouteHelper(route);
      },

      publishCanvasOutput: (canvasId, slotId, options = {}) => {
        const state = get();
        const canvas = state.nodes.get(canvasId);

        if (!canvas || canvas.type !== 'canvas') {
          console.warn('[SceneGraph] Cannot publish output: not a canvas node');
          return null;
        }

        const { name = slotId, visibility = 'canvas' } = options;

        const published: PublishedOutput = {
          id: crypto.randomUUID(),
          canvasId,
          slotId,
          name,
          type: 'any', // TODO: Get actual type from canvas implicit outputs
          visibility,
          currentValue: null,
          subscribers: [],
        };

        set((s) => {
          s.publishedOutputs.set(published.id, published);
          s.version++;
        });

        console.log('[SceneGraph] Canvas output published:', { canvasId, slotId, name, visibility });

        return published;
      },

      getPublishedOutputs: (canvasId) => {
        const state = get();
        return Array.from(state.publishedOutputs.values())
          .filter((pub) => pub.canvasId === canvasId);
      },

      // =================================================================
      // SERIALIZATION
      // =================================================================

      serialize: () => {
        const state = get();
        return JSON.stringify({
          nodes: Array.from(state.nodes.entries()),
          connections: Array.from(state.connections.entries()),
          rootId: state.rootId,
        });
      },

      deserialize: (json) => {
        try {
          const data = JSON.parse(json);
          set((state) => {
            state.nodes = new Map(data.nodes);
            state.connections = new Map(data.connections);
            state.rootId = data.rootId;
            state.selectedIds.clear();
            state.expandedIds.clear();
            state.history = [];
            state.historyIndex = -1;
            state.version++;
          });
        } catch (e) {
          console.error('[SceneGraph] Failed to deserialize:', e);
        }
      },

      reset: () => {
        set((state) => {
          state.nodes.clear();
          state.connections.clear();
          state.rootId = null;
          state.selectedIds.clear();
          state.expandedIds.clear();
          state.draggingNodeId = null;
          state.draggingSlot = null;
          state.history = [];
          state.historyIndex = -1;
          state.version++;
        });
      },
    }))
  )
);

// =============================================================================
// CONVENIENCE HOOKS
// =============================================================================

/**
 * Hook to get nodes that can fill a specific slot.
 * Used by the slot picker UI.
 */
export const useCompatibleWidgetsForSlot = (nodeId: string, slotId: string) => {
  const manifests = useSceneGraphStore((s) => s.getCompatibleManifestsForSlot(nodeId, slotId));
  const existingNodes = useSceneGraphStore((s) => s.getCompatibleNodesForSlot(nodeId, slotId));
  return { manifests, existingNodes };
};

/**
 * Hook to get compatible slots during drag.
 * Used for highlighting valid drop targets.
 */
export const useCompatibleSlotsForDrag = () => {
  const draggingSlot = useSceneGraphStore((s) => s.draggingSlot);
  const getCompatibleInputSlots = useSceneGraphStore((s) => s.getCompatibleInputSlots);

  if (!draggingSlot) return [];
  return getCompatibleInputSlots(draggingSlot);
};

/**
 * Hook to check if a slot is empty.
 */
export const useIsSlotEmpty = (nodeId: string, slotId: string) => {
  const connections = useSceneGraphStore((s) => s.getConnectionsTo(nodeId, slotId));
  return connections.length === 0;
};

/**
 * Hook to get empty slots for a node.
 */
export const useEmptySlots = (nodeId: string) => {
  return useSceneGraphStore((s) => s.getEmptySlots(nodeId));
};

// =============================================================================
// SELECTORS
// =============================================================================

export const selectNodes = (state: SceneGraphStore) => state.nodes;
export const selectConnections = (state: SceneGraphStore) => state.connections;
export const selectSelectedIds = (state: SceneGraphStore) => state.selectedIds;
export const selectDraggingSlot = (state: SceneGraphStore) => state.draggingSlot;
export const selectVersion = (state: SceneGraphStore) => state.version;

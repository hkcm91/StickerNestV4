/**
 * StickerNest v4 - Scene Graph Types
 *
 * Type definitions for the Scene Graph Service.
 * Extracted from SceneGraphService.ts for modularity.
 */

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
  PublishedOutput,
} from '../../types/hierarchy';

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
export interface HistoryEntry {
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
export interface SceneGraphState {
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
export interface SceneGraphActions {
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
  getConnectionsInvolving: (nodeId: string) => SlotConnection[];

  // === V5 Cross-Canvas Connection Methods ===
  connectCrossCanvas: (from: SlotRef, to: SlotRef) => SlotConnection | null;
  getConnectionsCrossingCanvas: (canvasId: string) => SlotConnection[];
  validateCrossCanvasConnection: (from: SlotRef, to: SlotRef) => { valid: boolean; reason?: string };
  publishCanvasOutput: (canvasId: string, slotId: string, options?: {
    name?: string;
    visibility?: 'private' | 'canvas' | 'user' | 'public';
  }) => PublishedOutput | null;
  getPublishedOutputs: (canvasId: string) => PublishedOutput[];

  // === UX Support Methods (Critical for Lego-snap experience) ===
  checkSlotCompatibility: (from: SlotRef, to: SlotRef) => SlotCompatibilityResult;
  getCompatibleInputSlots: (fromSlot: SlotRef) => Array<SlotRef & { node: HierarchyNode; slot: SlotDefinition }>;
  getCompatibleManifestsForSlot: (nodeId: string, slotId: string) => WidgetManifestV4[];
  getCompatibleNodesForSlot: (nodeId: string, slotId: string) => Array<{ node: HierarchyNode; outputSlot: SlotDefinition }>;
  suggestConnectionsForProximity: (nodeA: string, nodeB: string) => ConnectionSuggestion[];
  getEmptyRequiredSlots: (nodeId: string) => SlotDefinition[];
  getEmptySlots: (nodeId: string) => SlotDefinition[];
  getSlotDefinition: (nodeId: string, slotId: string) => SlotDefinition | undefined;
  getSlotValue: (nodeId: string, slotId: string) => unknown;

  // === Selection ===
  select: (id: string, additive?: boolean) => void;
  selectMultiple: (ids: string[]) => void;
  clearSelection: () => void;
  isSelected: (id: string) => boolean;

  // === Expansion (hierarchy view) ===
  toggleExpanded: (id: string) => void;
  expandTo: (id: string) => void;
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
  enterCanvas: (canvasId: string, transition?: 'zoom' | 'replace' | 'overlay') => void;
  exitCanvas: (levels?: number) => void;
  gotoCanvas: (canvasId: string) => void;
  getCanvasNavigation: () => CanvasNavigationState;
  getCanvasPath: (canvasId: string) => string[];
  getCurrentCanvas: () => HierarchyNode | null;
  isCanvasInPath: (canvasId: string) => boolean;
  createCanvas: (options?: CreateCanvasOptions, parentId?: string | null) => HierarchyNode;

  // === Serialization ===
  serialize: () => string;
  deserialize: (json: string) => void;
  reset: () => void;
}

/**
 * Combined Scene Graph Store type
 */
export type SceneGraphStore = SceneGraphState & SceneGraphActions;

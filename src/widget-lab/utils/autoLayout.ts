/**
 * StickerNest Widget Lab - Auto Layout Algorithm
 *
 * A tree-based hierarchical layout algorithm for arranging nodes in the
 * Widget Lab node graph. Arranges nodes with parents above children and
 * siblings distributed horizontally with even spacing.
 *
 * @version 1.0.0
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * Input node for the auto-layout algorithm.
 */
export interface LayoutNode {
  /** Unique node identifier */
  id: string;
  /** Parent node ID (null for root nodes) */
  parentId: string | null;
  /** Optional node width for layout calculations */
  width?: number;
  /** Optional node height for layout calculations */
  height?: number;
}

/**
 * Position result for a node.
 */
export interface NodePosition {
  x: number;
  y: number;
}

/**
 * Spacing configuration for the layout algorithm.
 */
export interface LayoutSpacing {
  /** Horizontal gap between sibling nodes (default: 40) */
  horizontalGap: number;
  /** Vertical gap between parent and child levels (default: 120) */
  verticalGap: number;
}

/**
 * Configuration options for the auto-layout algorithm.
 */
export interface AutoLayoutOptions {
  /** Custom spacing parameters */
  spacing?: Partial<LayoutSpacing>;
  /** Starting X position for root nodes (default: 100) */
  startX?: number;
  /** Starting Y position for root nodes (default: 50) */
  startY?: number;
  /** Default node width if not specified (default: 260) */
  defaultNodeWidth?: number;
  /** Default node height if not specified (default: 100) */
  defaultNodeHeight?: number;
  /** Center children under their parent (default: true) */
  centerChildren?: boolean;
}

/**
 * Result of the auto-layout algorithm.
 */
export interface AutoLayoutResult {
  /** Map of node ID to calculated position */
  positions: Map<string, NodePosition>;
  /** Total width of the layout */
  totalWidth: number;
  /** Total height of the layout */
  totalHeight: number;
  /** Number of levels in the hierarchy */
  levelCount: number;
}

// =============================================================================
// INTERNAL TYPES
// =============================================================================

interface TreeNode {
  id: string;
  parentId: string | null;
  width: number;
  height: number;
  children: TreeNode[];
  // Calculated during layout
  x: number;
  y: number;
  subtreeWidth: number;
}

// =============================================================================
// DEFAULT VALUES
// =============================================================================

const DEFAULT_SPACING: LayoutSpacing = {
  horizontalGap: 40,
  verticalGap: 120,
};

const DEFAULT_OPTIONS: Required<AutoLayoutOptions> = {
  spacing: DEFAULT_SPACING,
  startX: 100,
  startY: 50,
  defaultNodeWidth: 260,
  defaultNodeHeight: 100,
  centerChildren: true,
};

// =============================================================================
// MAIN ALGORITHM
// =============================================================================

/**
 * Calculates positions for nodes using a top-down hierarchical tree layout.
 *
 * The algorithm:
 * 1. Builds a tree structure from the flat node list
 * 2. Calculates subtree widths bottom-up
 * 3. Assigns positions top-down, centering children under parents
 *
 * @param nodes - Array of nodes with ids and parentIds
 * @param options - Optional configuration for spacing and positioning
 * @returns Map of node IDs to their calculated positions
 *
 * @example
 * ```typescript
 * const nodes = [
 *   { id: 'root', parentId: null },
 *   { id: 'child1', parentId: 'root' },
 *   { id: 'child2', parentId: 'root' },
 *   { id: 'grandchild', parentId: 'child1' },
 * ];
 *
 * const result = calculateAutoLayout(nodes, {
 *   spacing: { horizontalGap: 50, verticalGap: 100 }
 * });
 *
 * // result.positions is a Map with calculated x, y for each node
 * ```
 */
export function calculateAutoLayout(
  nodes: LayoutNode[],
  options?: AutoLayoutOptions
): AutoLayoutResult {
  // Merge options with defaults
  const config: Required<AutoLayoutOptions> = {
    ...DEFAULT_OPTIONS,
    ...options,
    spacing: {
      ...DEFAULT_SPACING,
      ...options?.spacing,
    },
  };

  const spacing = config.spacing as LayoutSpacing;

  // Handle empty input
  if (nodes.length === 0) {
    return {
      positions: new Map(),
      totalWidth: 0,
      totalHeight: 0,
      levelCount: 0,
    };
  }

  // Build tree structure
  const treeNodes = buildTree(nodes, config);

  // Find root nodes (nodes without parents or with invalid parent references)
  const roots = treeNodes.filter(node => {
    if (node.parentId === null) return true;
    // Check if parent exists in the node list
    return !treeNodes.some(n => n.id === node.parentId);
  });

  // If no roots found, treat all nodes as roots
  if (roots.length === 0) {
    roots.push(...treeNodes);
  }

  // Calculate subtree widths for all trees
  roots.forEach(root => calculateSubtreeWidth(root, spacing.horizontalGap));

  // Calculate total width needed for all root trees
  const totalRootWidth = roots.reduce(
    (sum, root) => sum + root.subtreeWidth,
    0
  ) + (roots.length - 1) * spacing.horizontalGap;

  // Position all trees starting from startX
  let currentX = config.startX;
  let maxDepth = 0;

  roots.forEach(root => {
    const depth = positionTree(
      root,
      currentX,
      config.startY,
      spacing,
      config.centerChildren
    );
    maxDepth = Math.max(maxDepth, depth);
    currentX += root.subtreeWidth + spacing.horizontalGap;
  });

  // Build result map
  const positions = new Map<string, NodePosition>();
  const allTreeNodes = collectAllNodes(roots);

  let maxX = 0;
  let maxY = 0;

  allTreeNodes.forEach(node => {
    positions.set(node.id, { x: node.x, y: node.y });
    maxX = Math.max(maxX, node.x + node.width);
    maxY = Math.max(maxY, node.y + node.height);
  });

  return {
    positions,
    totalWidth: maxX - config.startX,
    totalHeight: maxY - config.startY,
    levelCount: maxDepth + 1,
  };
}

/**
 * Simplified version that just returns the positions Map.
 * Convenient for direct use with the node graph view.
 */
export function autoLayoutNodes(
  nodes: LayoutNode[],
  options?: AutoLayoutOptions
): Map<string, NodePosition> {
  return calculateAutoLayout(nodes, options).positions;
}

// =============================================================================
// TREE BUILDING
// =============================================================================

/**
 * Builds a tree structure from the flat node list.
 */
function buildTree(
  nodes: LayoutNode[],
  config: Required<AutoLayoutOptions>
): TreeNode[] {
  // Create tree nodes
  const treeNodeMap = new Map<string, TreeNode>();

  nodes.forEach(node => {
    const treeNode: TreeNode = {
      id: node.id,
      parentId: node.parentId,
      width: node.width ?? config.defaultNodeWidth,
      height: node.height ?? config.defaultNodeHeight,
      children: [],
      x: 0,
      y: 0,
      subtreeWidth: 0,
    };
    treeNodeMap.set(node.id, treeNode);
  });

  // Link children to parents
  treeNodeMap.forEach(node => {
    if (node.parentId !== null) {
      const parent = treeNodeMap.get(node.parentId);
      if (parent) {
        parent.children.push(node);
      }
    }
  });

  // Sort children by their original order (preserving input order)
  treeNodeMap.forEach(node => {
    node.children.sort((a, b) => {
      const indexA = nodes.findIndex(n => n.id === a.id);
      const indexB = nodes.findIndex(n => n.id === b.id);
      return indexA - indexB;
    });
  });

  return Array.from(treeNodeMap.values());
}

// =============================================================================
// SUBTREE WIDTH CALCULATION
// =============================================================================

/**
 * Calculates the width of each subtree (bottom-up).
 * The subtree width is the maximum of:
 * - The node's own width
 * - The sum of all children's subtree widths plus gaps
 */
function calculateSubtreeWidth(node: TreeNode, horizontalGap: number): number {
  if (node.children.length === 0) {
    // Leaf node - subtree width is just the node width
    node.subtreeWidth = node.width;
    return node.subtreeWidth;
  }

  // Calculate children's subtree widths first (recursive)
  const childrenTotalWidth = node.children.reduce((sum, child) => {
    return sum + calculateSubtreeWidth(child, horizontalGap);
  }, 0);

  // Add gaps between children
  const gapsWidth = (node.children.length - 1) * horizontalGap;

  // Subtree width is the max of node width and children spread
  node.subtreeWidth = Math.max(node.width, childrenTotalWidth + gapsWidth);

  return node.subtreeWidth;
}

// =============================================================================
// POSITION ASSIGNMENT
// =============================================================================

/**
 * Positions nodes in the tree (top-down).
 * Centers children under their parent within the subtree allocation.
 *
 * @returns The maximum depth of the tree
 */
function positionTree(
  node: TreeNode,
  startX: number,
  y: number,
  spacing: LayoutSpacing,
  centerChildren: boolean,
  depth: number = 0
): number {
  // Position this node centered in its subtree allocation
  if (centerChildren) {
    node.x = startX + (node.subtreeWidth - node.width) / 2;
  } else {
    node.x = startX;
  }
  node.y = y;

  if (node.children.length === 0) {
    return depth;
  }

  // Calculate total children width
  const childrenTotalWidth = node.children.reduce(
    (sum, child) => sum + child.subtreeWidth,
    0
  );
  const gapsWidth = (node.children.length - 1) * spacing.horizontalGap;
  const totalChildrenSpace = childrenTotalWidth + gapsWidth;

  // Start position for first child (centered under parent's subtree)
  let childX = startX + (node.subtreeWidth - totalChildrenSpace) / 2;
  const childY = y + node.height + spacing.verticalGap;

  // Position each child
  let maxChildDepth = depth;

  node.children.forEach(child => {
    const childDepth = positionTree(
      child,
      childX,
      childY,
      spacing,
      centerChildren,
      depth + 1
    );
    maxChildDepth = Math.max(maxChildDepth, childDepth);
    childX += child.subtreeWidth + spacing.horizontalGap;
  });

  return maxChildDepth;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Collects all nodes from all trees into a flat array.
 */
function collectAllNodes(roots: TreeNode[]): TreeNode[] {
  const result: TreeNode[] = [];

  function collect(node: TreeNode) {
    result.push(node);
    node.children.forEach(collect);
  }

  roots.forEach(collect);
  return result;
}

/**
 * Creates layout nodes from widget lab session data.
 * Utility function for integrating with the NodeGraphView.
 */
export function createLayoutNodesFromSession(
  widgetIds: string[],
  plannedNodes: Map<string, { id: string; parentId: string | null }>,
  widgetParentMap?: Map<string, string | null>
): LayoutNode[] {
  const layoutNodes: LayoutNode[] = [];

  // Add widget nodes
  widgetIds.forEach(id => {
    layoutNodes.push({
      id,
      parentId: widgetParentMap?.get(id) ?? null,
    });
  });

  // Add planned nodes
  plannedNodes.forEach(node => {
    layoutNodes.push({
      id: node.id,
      parentId: node.parentId,
    });
  });

  return layoutNodes;
}

/**
 * Applies layout positions to a mutable positions map.
 * Useful for updating existing positions incrementally.
 */
export function applyLayoutToPositions(
  existingPositions: Map<string, NodePosition>,
  layoutResult: AutoLayoutResult
): Map<string, NodePosition> {
  const merged = new Map(existingPositions);

  layoutResult.positions.forEach((position, nodeId) => {
    merged.set(nodeId, position);
  });

  return merged;
}

/**
 * Calculates layout with a fixed root node (e.g., canvas).
 * The root is placed at the specified position, and all other nodes
 * are arranged relative to it.
 */
export function calculateAutoLayoutWithRoot(
  rootId: string,
  rootPosition: NodePosition,
  nodes: LayoutNode[],
  options?: AutoLayoutOptions
): AutoLayoutResult {
  // Ensure root is in the nodes list
  const allNodes = nodes.some(n => n.id === rootId)
    ? nodes
    : [{ id: rootId, parentId: null }, ...nodes];

  // Calculate layout with root at origin
  const result = calculateAutoLayout(allNodes, {
    ...options,
    startX: rootPosition.x,
    startY: rootPosition.y,
  });

  return result;
}

// =============================================================================
// LAYOUT PRESETS
// =============================================================================

/**
 * Preset spacing configurations for common use cases.
 */
export const LAYOUT_PRESETS = {
  /** Compact layout with minimal spacing */
  compact: {
    horizontalGap: 24,
    verticalGap: 80,
  },
  /** Default comfortable spacing */
  default: {
    horizontalGap: 40,
    verticalGap: 120,
  },
  /** Spacious layout for complex graphs */
  spacious: {
    horizontalGap: 60,
    verticalGap: 160,
  },
  /** Wide layout emphasizing horizontal spread */
  wide: {
    horizontalGap: 80,
    verticalGap: 100,
  },
  /** Tall layout emphasizing vertical hierarchy */
  tall: {
    horizontalGap: 30,
    verticalGap: 180,
  },
} as const;

export type LayoutPreset = keyof typeof LAYOUT_PRESETS;

/**
 * Calculates layout using a preset configuration.
 */
export function calculateAutoLayoutWithPreset(
  nodes: LayoutNode[],
  preset: LayoutPreset,
  options?: Omit<AutoLayoutOptions, 'spacing'>
): AutoLayoutResult {
  return calculateAutoLayout(nodes, {
    ...options,
    spacing: LAYOUT_PRESETS[preset],
  });
}

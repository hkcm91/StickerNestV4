/**
 * StickerNest - Scene Hierarchy Types
 *
 * Defines the node structure for the scene graph hierarchy.
 * Supports widgets, entities, groups, prefabs, comments, and tilemaps.
 *
 * The hierarchy is a tree structure where:
 * - Root node is the scene itself
 * - Groups can contain other nodes
 * - Widgets, entities, tilemaps are leaf nodes or can contain children
 * - Prefabs are reusable node templates
 */

import type { GridConfig } from './spatial';

// ============================================================================
// Node Types
// ============================================================================

/** All supported hierarchy node types */
export type HierarchyNodeType =
  | 'root'      // Scene root node
  | 'group'     // Container for organizing nodes
  | 'widget'    // Widget instance
  | 'entity'    // Canvas entity (vector, text, image, etc.)
  | 'prefab'    // Reusable node template
  | 'comment'   // Developer comment/annotation
  | 'tilemap';  // Tile-based map layer

/** Node visibility states */
export type NodeVisibility = 'visible' | 'hidden' | 'locked';

/** Node expansion state in hierarchy panel */
export type NodeExpansion = 'expanded' | 'collapsed';

// ============================================================================
// Node Data Types (type-specific payloads)
// ============================================================================

/** Widget-specific node data */
export interface WidgetNodeData {
  /** Widget definition ID */
  widgetDefId: string;
  /** Widget instance ID */
  instanceId: string;
  /** Widget configuration */
  config?: Record<string, unknown>;
}

/** Entity-specific node data */
export interface EntityNodeData {
  /** Canvas entity ID */
  entityId: string;
  /** Entity type (vector, text, image, etc.) */
  entityType: string;
}

/** Group-specific node data */
export interface GroupNodeData {
  /** Group color for visual distinction */
  color?: string;
  /** Whether group contents are locked together */
  lockContents?: boolean;
}

/** Prefab-specific node data */
export interface PrefabNodeData {
  /** Source prefab ID */
  prefabId: string;
  /** Override properties from base prefab */
  overrides?: Record<string, unknown>;
}

/** Comment-specific node data */
export interface CommentNodeData {
  /** Comment text content */
  text: string;
  /** Author name/ID */
  author?: string;
  /** Comment color */
  color?: string;
}

/** TileMap-specific node data */
export interface TileMapNodeData {
  /** Reference to TileMap ID in TileMapStore */
  tileMapId: string;
  /** Grid configuration for this tilemap */
  gridConfig: GridConfig;
  /** Layer IDs within this tilemap */
  layers: string[];
  /** Map width in tiles */
  width: number;
  /** Map height in tiles */
  height: number;
  /** Tile width in pixels */
  tileWidth: number;
  /** Tile height in pixels */
  tileHeight: number;
}

// ============================================================================
// Transform
// ============================================================================

/** 2D Transform for hierarchy nodes */
export interface NodeTransform {
  /** X position */
  x: number;
  /** Y position */
  y: number;
  /** Width (optional - some nodes auto-size) */
  width?: number;
  /** Height (optional - some nodes auto-size) */
  height?: number;
  /** Rotation in degrees */
  rotation: number;
  /** Scale X */
  scaleX: number;
  /** Scale Y */
  scaleY: number;
  /** Z-index for layering */
  zIndex: number;
}

/** Default transform values */
export const DEFAULT_TRANSFORM: NodeTransform = {
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  zIndex: 0,
};

// ============================================================================
// Hierarchy Node
// ============================================================================

/** A single node in the scene hierarchy */
export interface HierarchyNode {
  /** Unique node ID */
  id: string;
  /** Node type */
  type: HierarchyNodeType;
  /** Display name */
  name: string;
  /** Parent node ID (null for root) */
  parentId: string | null;
  /** Child node IDs (ordered) */
  children: string[];
  /** Node transform */
  transform: NodeTransform;
  /** Visibility state */
  visibility: NodeVisibility;
  /** Expansion state in hierarchy panel */
  expansion: NodeExpansion;
  /** Is node selected */
  selected?: boolean;
  /** Custom tags for filtering/search */
  tags?: string[];
  /** Custom metadata */
  metadata?: Record<string, unknown>;
  /** Creation timestamp */
  createdAt: number;
  /** Last update timestamp */
  updatedAt: number;

  // Type-specific data (only one will be present based on type)
  /** Widget data (when type === 'widget') */
  widget?: WidgetNodeData;
  /** Entity data (when type === 'entity') */
  entity?: EntityNodeData;
  /** Group data (when type === 'group') */
  group?: GroupNodeData;
  /** Prefab data (when type === 'prefab') */
  prefab?: PrefabNodeData;
  /** Comment data (when type === 'comment') */
  comment?: CommentNodeData;
  /** TileMap data (when type === 'tilemap') */
  tilemap?: TileMapNodeData;
}

// ============================================================================
// Scene
// ============================================================================

/** Scene-level settings */
export interface SceneSettings {
  /** Scene background color */
  backgroundColor?: string;
  /** Scene background image URL */
  backgroundImage?: string;
  /** Scene width */
  width: number;
  /** Scene height */
  height: number;
  /** Default grid configuration for the scene */
  grid?: GridConfig;
  /** Snap to grid enabled */
  snapToGrid?: boolean;
  /** Show grid lines */
  showGrid?: boolean;
  /** Grid snap threshold in pixels */
  snapThreshold?: number;
}

/** Default scene settings */
export const DEFAULT_SCENE_SETTINGS: SceneSettings = {
  width: 1920,
  height: 1080,
  snapToGrid: true,
  showGrid: true,
  snapThreshold: 8,
};

/** Complete scene definition */
export interface Scene {
  /** Scene ID */
  id: string;
  /** Scene name */
  name: string;
  /** Root node ID */
  rootId: string;
  /** All nodes indexed by ID */
  nodes: Record<string, HierarchyNode>;
  /** Scene settings */
  settings: SceneSettings;
  /** Scene version for migrations */
  version: number;
  /** Creation timestamp */
  createdAt: number;
  /** Last update timestamp */
  updatedAt: number;
}

// ============================================================================
// Factory Functions
// ============================================================================

/** Generate unique node ID */
export function generateNodeId(type: HierarchyNodeType): string {
  return `${type}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
}

/** Generate unique scene ID */
export function generateSceneId(): string {
  return `scene-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
}

/** Create a base node with common properties */
function createBaseNode(
  type: HierarchyNodeType,
  name: string,
  parentId: string | null = null
): Omit<HierarchyNode, 'widget' | 'entity' | 'group' | 'prefab' | 'comment' | 'tilemap'> {
  const now = Date.now();
  return {
    id: generateNodeId(type),
    type,
    name,
    parentId,
    children: [],
    transform: { ...DEFAULT_TRANSFORM },
    visibility: 'visible',
    expansion: 'expanded',
    createdAt: now,
    updatedAt: now,
  };
}

/** Create a root node */
export function createRootNode(sceneName: string): HierarchyNode {
  return {
    ...createBaseNode('root', sceneName, null),
  };
}

/** Create a group node */
export function createGroupNode(
  name: string,
  parentId: string,
  options: Partial<GroupNodeData> = {}
): HierarchyNode {
  return {
    ...createBaseNode('group', name, parentId),
    group: {
      color: options.color,
      lockContents: options.lockContents ?? false,
    },
  };
}

/** Create a widget node */
export function createWidgetNode(
  name: string,
  parentId: string,
  data: WidgetNodeData
): HierarchyNode {
  return {
    ...createBaseNode('widget', name, parentId),
    widget: data,
  };
}

/** Create an entity node */
export function createEntityNode(
  name: string,
  parentId: string,
  data: EntityNodeData
): HierarchyNode {
  return {
    ...createBaseNode('entity', name, parentId),
    entity: data,
  };
}

/** Create a prefab node */
export function createPrefabNode(
  name: string,
  parentId: string,
  data: PrefabNodeData
): HierarchyNode {
  return {
    ...createBaseNode('prefab', name, parentId),
    prefab: data,
  };
}

/** Create a comment node */
export function createCommentNode(
  parentId: string,
  data: CommentNodeData
): HierarchyNode {
  return {
    ...createBaseNode('comment', 'Comment', parentId),
    comment: data,
  };
}

/** Create a tilemap node */
export function createTileMapNode(
  name: string,
  parentId: string,
  data: TileMapNodeData
): HierarchyNode {
  return {
    ...createBaseNode('tilemap', name, parentId),
    tilemap: data,
  };
}

/** Create a new scene with root node */
export function createScene(name: string, settings?: Partial<SceneSettings>): Scene {
  const rootNode = createRootNode(name);
  const now = Date.now();

  return {
    id: generateSceneId(),
    name,
    rootId: rootNode.id,
    nodes: { [rootNode.id]: rootNode },
    settings: { ...DEFAULT_SCENE_SETTINGS, ...settings },
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// Type Guards
// ============================================================================

export function isWidgetNode(node: HierarchyNode): node is HierarchyNode & { widget: WidgetNodeData } {
  return node.type === 'widget' && node.widget !== undefined;
}

export function isEntityNode(node: HierarchyNode): node is HierarchyNode & { entity: EntityNodeData } {
  return node.type === 'entity' && node.entity !== undefined;
}

export function isGroupNode(node: HierarchyNode): node is HierarchyNode & { group: GroupNodeData } {
  return node.type === 'group' && node.group !== undefined;
}

export function isPrefabNode(node: HierarchyNode): node is HierarchyNode & { prefab: PrefabNodeData } {
  return node.type === 'prefab' && node.prefab !== undefined;
}

export function isCommentNode(node: HierarchyNode): node is HierarchyNode & { comment: CommentNodeData } {
  return node.type === 'comment' && node.comment !== undefined;
}

export function isTileMapNode(node: HierarchyNode): node is HierarchyNode & { tilemap: TileMapNodeData } {
  return node.type === 'tilemap' && node.tilemap !== undefined;
}

export function isContainerNode(node: HierarchyNode): boolean {
  return node.type === 'root' || node.type === 'group';
}

// ============================================================================
// Utility Functions
// ============================================================================

/** Get all ancestor node IDs (from node to root) */
export function getAncestorIds(scene: Scene, nodeId: string): string[] {
  const ancestors: string[] = [];
  let current = scene.nodes[nodeId];

  while (current && current.parentId) {
    ancestors.push(current.parentId);
    current = scene.nodes[current.parentId];
  }

  return ancestors;
}

/** Get all descendant node IDs (depth-first) */
export function getDescendantIds(scene: Scene, nodeId: string): string[] {
  const descendants: string[] = [];
  const node = scene.nodes[nodeId];

  if (!node) return descendants;

  const stack = [...node.children];
  while (stack.length > 0) {
    const childId = stack.pop()!;
    descendants.push(childId);
    const child = scene.nodes[childId];
    if (child) {
      stack.push(...child.children);
    }
  }

  return descendants;
}

/** Check if nodeId is a descendant of ancestorId */
export function isDescendantOf(scene: Scene, nodeId: string, ancestorId: string): boolean {
  const ancestors = getAncestorIds(scene, nodeId);
  return ancestors.includes(ancestorId);
}

/** Get node depth in hierarchy (root = 0) */
export function getNodeDepth(scene: Scene, nodeId: string): number {
  return getAncestorIds(scene, nodeId).length;
}

/** Find nodes by type */
export function findNodesByType(scene: Scene, type: HierarchyNodeType): HierarchyNode[] {
  return Object.values(scene.nodes).filter((node) => node.type === type);
}

/** Find nodes by tag */
export function findNodesByTag(scene: Scene, tag: string): HierarchyNode[] {
  return Object.values(scene.nodes).filter((node) => node.tags?.includes(tag));
}

/** Get all tilemap nodes in the scene */
export function getTileMapNodes(scene: Scene): HierarchyNode[] {
  return findNodesByType(scene, 'tilemap');
}

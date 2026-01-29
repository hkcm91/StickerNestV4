/**
 * StickerNest - Scene Graph Service
 *
 * Manages the scene hierarchy and node operations.
 * Integrates with TileMapService for tilemap nodes and GridService for spatial operations.
 *
 * Responsibilities:
 * - Scene creation and management
 * - Node CRUD operations
 * - Hierarchy manipulation (reparent, reorder)
 * - Selection management
 * - TileMap node integration
 * - Scene-level grid configuration
 */

import {
  Scene,
  HierarchyNode,
  HierarchyNodeType,
  SceneSettings,
  NodeTransform,
  NodeVisibility,
  WidgetNodeData,
  EntityNodeData,
  GroupNodeData,
  PrefabNodeData,
  CommentNodeData,
  TileMapNodeData,
  createScene,
  createRootNode,
  createGroupNode,
  createWidgetNode,
  createEntityNode,
  createPrefabNode,
  createCommentNode,
  createTileMapNode,
  generateNodeId,
  getAncestorIds,
  getDescendantIds,
  isDescendantOf,
  isTileMapNode,
  DEFAULT_TRANSFORM,
} from '../types/hierarchy';
import { GridConfig, DEFAULT_GRID_CONFIG } from '../types/spatial';
import { TileMap, createTileMap } from '../types/tileMap';

// ============================================================================
// Types
// ============================================================================

/** Configuration for creating a tilemap node */
export interface TileMapNodeConfig {
  name: string;
  width?: number;
  height?: number;
  tileWidth?: number;
  tileHeight?: number;
  gridConfig?: Partial<GridConfig>;
}

/** Options for node operations */
export interface NodeOperationOptions {
  /** Skip updating timestamps */
  skipTimestamp?: boolean;
  /** Skip triggering change events */
  silent?: boolean;
}

/** Scene change event types */
export type SceneChangeType =
  | 'node-added'
  | 'node-removed'
  | 'node-updated'
  | 'node-moved'
  | 'node-reparented'
  | 'selection-changed'
  | 'settings-changed';

/** Scene change event */
export interface SceneChangeEvent {
  type: SceneChangeType;
  nodeId?: string;
  nodeIds?: string[];
  previousParentId?: string;
  newParentId?: string;
}

/** Change listener callback */
export type SceneChangeListener = (event: SceneChangeEvent) => void;

// ============================================================================
// Scene Graph Service
// ============================================================================

export class SceneGraphService {
  private scene: Scene;
  private selectedNodeIds: Set<string> = new Set();
  private listeners: SceneChangeListener[] = [];
  private tileMapRegistry: Map<string, TileMap> = new Map();

  constructor(sceneName: string = 'Untitled Scene', settings?: Partial<SceneSettings>) {
    this.scene = createScene(sceneName, settings);
  }

  // ============================================================================
  // Scene Management
  // ============================================================================

  /** Get the current scene */
  getScene(): Scene {
    return this.scene;
  }

  /** Load a scene */
  loadScene(scene: Scene): void {
    this.scene = scene;
    this.selectedNodeIds.clear();
    this.emit({ type: 'settings-changed' });
  }

  /** Get scene settings */
  getSettings(): SceneSettings {
    return this.scene.settings;
  }

  /** Update scene settings */
  updateSettings(settings: Partial<SceneSettings>): void {
    this.scene.settings = { ...this.scene.settings, ...settings };
    this.scene.updatedAt = Date.now();
    this.emit({ type: 'settings-changed' });
  }

  /** Get scene-level grid configuration */
  getSceneGridConfig(): GridConfig | undefined {
    return this.scene.settings.grid;
  }

  /** Set scene-level grid configuration */
  setSceneGridConfig(config: GridConfig): void {
    this.scene.settings.grid = config;
    this.scene.updatedAt = Date.now();
    this.emit({ type: 'settings-changed' });
  }

  /** Clear scene-level grid configuration */
  clearSceneGridConfig(): void {
    delete this.scene.settings.grid;
    this.scene.updatedAt = Date.now();
    this.emit({ type: 'settings-changed' });
  }

  // ============================================================================
  // Node Access
  // ============================================================================

  /** Get a node by ID */
  getNode(nodeId: string): HierarchyNode | undefined {
    return this.scene.nodes[nodeId];
  }

  /** Get the root node */
  getRootNode(): HierarchyNode {
    return this.scene.nodes[this.scene.rootId];
  }

  /** Get all nodes */
  getAllNodes(): HierarchyNode[] {
    return Object.values(this.scene.nodes);
  }

  /** Get nodes by type */
  getNodesByType(type: HierarchyNodeType): HierarchyNode[] {
    return this.getAllNodes().filter((node) => node.type === type);
  }

  /** Get child nodes of a parent */
  getChildren(parentId: string): HierarchyNode[] {
    const parent = this.getNode(parentId);
    if (!parent) return [];
    return parent.children
      .map((id) => this.getNode(id))
      .filter((node): node is HierarchyNode => node !== undefined);
  }

  /** Get parent node */
  getParent(nodeId: string): HierarchyNode | undefined {
    const node = this.getNode(nodeId);
    if (!node || !node.parentId) return undefined;
    return this.getNode(node.parentId);
  }

  // ============================================================================
  // Node Creation
  // ============================================================================

  /** Create a group node */
  createGroup(name: string, parentId?: string, data?: Partial<GroupNodeData>): string {
    const parent = parentId ?? this.scene.rootId;
    const node = createGroupNode(name, parent, data ?? {});
    return this.addNode(node, parent);
  }

  /** Create a widget node */
  createWidget(name: string, data: WidgetNodeData, parentId?: string): string {
    const parent = parentId ?? this.scene.rootId;
    const node = createWidgetNode(name, parent, data);
    return this.addNode(node, parent);
  }

  /** Create an entity node */
  createEntity(name: string, data: EntityNodeData, parentId?: string): string {
    const parent = parentId ?? this.scene.rootId;
    const node = createEntityNode(name, parent, data);
    return this.addNode(node, parent);
  }

  /** Create a prefab node */
  createPrefab(name: string, data: PrefabNodeData, parentId?: string): string {
    const parent = parentId ?? this.scene.rootId;
    const node = createPrefabNode(name, parent, data);
    return this.addNode(node, parent);
  }

  /** Create a comment node */
  createComment(data: CommentNodeData, parentId?: string): string {
    const parent = parentId ?? this.scene.rootId;
    const node = createCommentNode(parent, data);
    return this.addNode(node, parent);
  }

  /**
   * Create a tilemap node
   * This creates both the hierarchy node and the TileMap data
   */
  createTileMapNode(config: TileMapNodeConfig, parentId?: string): string {
    const parent = parentId ?? this.scene.rootId;
    const {
      name,
      width = 32,
      height = 32,
      tileWidth = 32,
      tileHeight = 32,
      gridConfig,
    } = config;

    // Create the TileMap data
    const tileMap = createTileMap({
      name,
      width,
      height,
      tileWidth,
      tileHeight,
    });

    // Build the grid config
    const fullGridConfig: GridConfig = {
      ...DEFAULT_GRID_CONFIG,
      cellWidth: tileWidth,
      cellHeight: tileHeight,
      ...gridConfig,
    };

    // Create tilemap node data
    const tileMapData: TileMapNodeData = {
      tileMapId: tileMap.id,
      gridConfig: fullGridConfig,
      layers: tileMap.layers.map((l) => l.id),
      width,
      height,
      tileWidth,
      tileHeight,
    };

    // Create the hierarchy node
    const node = createTileMapNode(name, parent, tileMapData);

    // Register the tilemap data
    this.tileMapRegistry.set(tileMap.id, tileMap);

    return this.addNode(node, parent);
  }

  /**
   * Get a tilemap node by ID
   */
  getTileMapNode(nodeId: string): HierarchyNode | undefined {
    const node = this.getNode(nodeId);
    if (node && isTileMapNode(node)) {
      return node;
    }
    return undefined;
  }

  /**
   * Get all tilemap nodes
   */
  getTileMapNodes(): HierarchyNode[] {
    return this.getNodesByType('tilemap');
  }

  /**
   * Get the TileMap data for a tilemap node
   */
  getTileMapData(nodeId: string): TileMap | undefined {
    const node = this.getTileMapNode(nodeId);
    if (!node || !node.tilemap) return undefined;
    return this.tileMapRegistry.get(node.tilemap.tileMapId);
  }

  /**
   * Update tilemap data in registry
   */
  updateTileMapData(tileMapId: string, tileMap: TileMap): void {
    this.tileMapRegistry.set(tileMapId, tileMap);
  }

  // ============================================================================
  // Node Operations
  // ============================================================================

  /** Add a node to the scene */
  private addNode(node: HierarchyNode, parentId: string): string {
    // Add node to scene
    this.scene.nodes[node.id] = node;

    // Add to parent's children
    const parent = this.getNode(parentId);
    if (parent) {
      parent.children.push(node.id);
      parent.updatedAt = Date.now();
    }

    this.scene.updatedAt = Date.now();
    this.emit({ type: 'node-added', nodeId: node.id });

    return node.id;
  }

  /** Remove a node and its descendants */
  removeNode(nodeId: string, options?: NodeOperationOptions): boolean {
    const node = this.getNode(nodeId);
    if (!node || node.type === 'root') return false;

    // Get all descendants to remove
    const descendantIds = getDescendantIds(this.scene, nodeId);
    const allIds = [nodeId, ...descendantIds];

    // Remove tilemap data if applicable
    for (const id of allIds) {
      const n = this.getNode(id);
      if (n && isTileMapNode(n) && n.tilemap) {
        this.tileMapRegistry.delete(n.tilemap.tileMapId);
      }
    }

    // Remove from parent's children
    if (node.parentId) {
      const parent = this.getNode(node.parentId);
      if (parent) {
        parent.children = parent.children.filter((id) => id !== nodeId);
        if (!options?.skipTimestamp) {
          parent.updatedAt = Date.now();
        }
      }
    }

    // Remove all nodes
    for (const id of allIds) {
      delete this.scene.nodes[id];
      this.selectedNodeIds.delete(id);
    }

    if (!options?.skipTimestamp) {
      this.scene.updatedAt = Date.now();
    }

    if (!options?.silent) {
      this.emit({ type: 'node-removed', nodeId, nodeIds: allIds });
    }

    return true;
  }

  /** Update a node's properties */
  updateNode(
    nodeId: string,
    updates: Partial<Omit<HierarchyNode, 'id' | 'type' | 'parentId' | 'children' | 'createdAt'>>,
    options?: NodeOperationOptions
  ): boolean {
    const node = this.getNode(nodeId);
    if (!node) return false;

    Object.assign(node, updates);

    if (!options?.skipTimestamp) {
      node.updatedAt = Date.now();
      this.scene.updatedAt = Date.now();
    }

    if (!options?.silent) {
      this.emit({ type: 'node-updated', nodeId });
    }

    return true;
  }

  /** Update a node's transform */
  updateTransform(nodeId: string, transform: Partial<NodeTransform>): boolean {
    const node = this.getNode(nodeId);
    if (!node) return false;

    node.transform = { ...node.transform, ...transform };
    node.updatedAt = Date.now();
    this.scene.updatedAt = Date.now();

    this.emit({ type: 'node-updated', nodeId });
    return true;
  }

  /** Set node visibility */
  setVisibility(nodeId: string, visibility: NodeVisibility): boolean {
    return this.updateNode(nodeId, { visibility });
  }

  /** Rename a node */
  renameNode(nodeId: string, name: string): boolean {
    return this.updateNode(nodeId, { name });
  }

  // ============================================================================
  // Hierarchy Operations
  // ============================================================================

  /** Move a node to a new parent */
  reparentNode(nodeId: string, newParentId: string, index?: number): boolean {
    const node = this.getNode(nodeId);
    const newParent = this.getNode(newParentId);

    if (!node || !newParent || node.type === 'root') return false;

    // Can't reparent to self or descendant
    if (nodeId === newParentId || isDescendantOf(this.scene, newParentId, nodeId)) {
      return false;
    }

    const oldParentId = node.parentId;

    // Remove from old parent
    if (oldParentId) {
      const oldParent = this.getNode(oldParentId);
      if (oldParent) {
        oldParent.children = oldParent.children.filter((id) => id !== nodeId);
        oldParent.updatedAt = Date.now();
      }
    }

    // Add to new parent
    if (index !== undefined && index >= 0 && index <= newParent.children.length) {
      newParent.children.splice(index, 0, nodeId);
    } else {
      newParent.children.push(nodeId);
    }

    node.parentId = newParentId;
    node.updatedAt = Date.now();
    newParent.updatedAt = Date.now();
    this.scene.updatedAt = Date.now();

    this.emit({
      type: 'node-reparented',
      nodeId,
      previousParentId: oldParentId ?? undefined,
      newParentId,
    });

    return true;
  }

  /** Reorder a node within its parent */
  reorderNode(nodeId: string, newIndex: number): boolean {
    const node = this.getNode(nodeId);
    if (!node || !node.parentId) return false;

    const parent = this.getNode(node.parentId);
    if (!parent) return false;

    const currentIndex = parent.children.indexOf(nodeId);
    if (currentIndex === -1) return false;

    // Remove from current position
    parent.children.splice(currentIndex, 1);

    // Insert at new position
    const clampedIndex = Math.max(0, Math.min(newIndex, parent.children.length));
    parent.children.splice(clampedIndex, 0, nodeId);

    parent.updatedAt = Date.now();
    this.scene.updatedAt = Date.now();

    this.emit({ type: 'node-moved', nodeId });

    return true;
  }

  /** Move node up in sibling order */
  moveNodeUp(nodeId: string): boolean {
    const node = this.getNode(nodeId);
    if (!node || !node.parentId) return false;

    const parent = this.getNode(node.parentId);
    if (!parent) return false;

    const currentIndex = parent.children.indexOf(nodeId);
    if (currentIndex <= 0) return false;

    return this.reorderNode(nodeId, currentIndex - 1);
  }

  /** Move node down in sibling order */
  moveNodeDown(nodeId: string): boolean {
    const node = this.getNode(nodeId);
    if (!node || !node.parentId) return false;

    const parent = this.getNode(node.parentId);
    if (!parent) return false;

    const currentIndex = parent.children.indexOf(nodeId);
    if (currentIndex === -1 || currentIndex >= parent.children.length - 1) return false;

    return this.reorderNode(nodeId, currentIndex + 1);
  }

  // ============================================================================
  // Selection
  // ============================================================================

  /** Get selected node IDs */
  getSelectedNodeIds(): string[] {
    return Array.from(this.selectedNodeIds);
  }

  /** Get selected nodes */
  getSelectedNodes(): HierarchyNode[] {
    return this.getSelectedNodeIds()
      .map((id) => this.getNode(id))
      .filter((node): node is HierarchyNode => node !== undefined);
  }

  /** Check if a node is selected */
  isSelected(nodeId: string): boolean {
    return this.selectedNodeIds.has(nodeId);
  }

  /** Select a node (optionally additive) */
  selectNode(nodeId: string, additive: boolean = false): void {
    if (!additive) {
      this.selectedNodeIds.clear();
    }
    this.selectedNodeIds.add(nodeId);

    // Update node selected state
    const node = this.getNode(nodeId);
    if (node) {
      node.selected = true;
    }

    this.emit({ type: 'selection-changed', nodeIds: this.getSelectedNodeIds() });
  }

  /** Deselect a node */
  deselectNode(nodeId: string): void {
    this.selectedNodeIds.delete(nodeId);

    const node = this.getNode(nodeId);
    if (node) {
      node.selected = false;
    }

    this.emit({ type: 'selection-changed', nodeIds: this.getSelectedNodeIds() });
  }

  /** Clear selection */
  clearSelection(): void {
    for (const nodeId of this.selectedNodeIds) {
      const node = this.getNode(nodeId);
      if (node) {
        node.selected = false;
      }
    }
    this.selectedNodeIds.clear();
    this.emit({ type: 'selection-changed', nodeIds: [] });
  }

  /** Select multiple nodes */
  selectNodes(nodeIds: string[]): void {
    this.clearSelection();
    for (const nodeId of nodeIds) {
      this.selectedNodeIds.add(nodeId);
      const node = this.getNode(nodeId);
      if (node) {
        node.selected = true;
      }
    }
    this.emit({ type: 'selection-changed', nodeIds: this.getSelectedNodeIds() });
  }

  // ============================================================================
  // Duplication
  // ============================================================================

  /** Duplicate a node and its descendants */
  duplicateNode(nodeId: string): string | null {
    const node = this.getNode(nodeId);
    if (!node || node.type === 'root') return null;

    const newNode = this.deepCloneNode(node);
    if (!newNode) return null;

    return newNode.id;
  }

  /** Deep clone a node and its descendants */
  private deepCloneNode(node: HierarchyNode, newParentId?: string): HierarchyNode | null {
    const parentId = newParentId ?? node.parentId;
    if (!parentId) return null;

    const now = Date.now();
    const newId = generateNodeId(node.type);

    // Clone the node
    const clonedNode: HierarchyNode = {
      ...JSON.parse(JSON.stringify(node)),
      id: newId,
      parentId,
      name: `${node.name} (copy)`,
      children: [],
      createdAt: now,
      updatedAt: now,
      selected: false,
    };

    // Handle tilemap-specific cloning
    if (isTileMapNode(node) && node.tilemap) {
      const originalTileMap = this.tileMapRegistry.get(node.tilemap.tileMapId);
      if (originalTileMap) {
        const clonedTileMap = createTileMap({
          name: `${originalTileMap.name} (copy)`,
          width: originalTileMap.width,
          height: originalTileMap.height,
          tileWidth: originalTileMap.tileWidth,
          tileHeight: originalTileMap.tileHeight,
        });
        // Copy layers and tiles
        clonedTileMap.layers = JSON.parse(JSON.stringify(originalTileMap.layers));
        clonedTileMap.tilesets = [...originalTileMap.tilesets];

        this.tileMapRegistry.set(clonedTileMap.id, clonedTileMap);
        clonedNode.tilemap = {
          ...clonedNode.tilemap!,
          tileMapId: clonedTileMap.id,
          layers: clonedTileMap.layers.map((l) => l.id),
        };
      }
    }

    // Add to scene
    this.scene.nodes[newId] = clonedNode;

    // Add to parent
    const parent = this.getNode(parentId);
    if (parent) {
      parent.children.push(newId);
      parent.updatedAt = now;
    }

    // Clone children
    for (const childId of node.children) {
      const child = this.getNode(childId);
      if (child) {
        const clonedChild = this.deepCloneNode(child, newId);
        if (clonedChild) {
          clonedNode.children.push(clonedChild.id);
        }
      }
    }

    this.scene.updatedAt = now;
    this.emit({ type: 'node-added', nodeId: newId });

    return clonedNode;
  }

  // ============================================================================
  // Event System
  // ============================================================================

  /** Subscribe to scene changes */
  subscribe(listener: SceneChangeListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  /** Emit a change event */
  private emit(event: SceneChangeEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  // ============================================================================
  // Serialization
  // ============================================================================

  /** Export scene to JSON */
  exportScene(): string {
    const exportData = {
      scene: this.scene,
      tilemaps: Object.fromEntries(this.tileMapRegistry),
    };
    return JSON.stringify(exportData, null, 2);
  }

  /** Import scene from JSON */
  importScene(json: string): void {
    const data = JSON.parse(json);
    this.scene = data.scene;
    this.tileMapRegistry = new Map(Object.entries(data.tilemaps || {}));
    this.selectedNodeIds.clear();
    this.emit({ type: 'settings-changed' });
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/** Create a new SceneGraphService instance */
export function createSceneGraphService(
  sceneName: string = 'Untitled Scene',
  settings?: Partial<SceneSettings>
): SceneGraphService {
  return new SceneGraphService(sceneName, settings);
}

// ============================================================================
// Singleton Instance (optional)
// ============================================================================

let defaultInstance: SceneGraphService | null = null;

/** Get or create the default SceneGraphService instance */
export function getSceneGraphService(): SceneGraphService {
  if (!defaultInstance) {
    defaultInstance = createSceneGraphService();
  }
  return defaultInstance;
}

/** Set the default SceneGraphService instance */
export function setDefaultSceneGraphService(service: SceneGraphService): void {
  defaultInstance = service;
}

export default SceneGraphService;

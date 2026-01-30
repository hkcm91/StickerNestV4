/**
 * StickerNest v2 - Transform Service
 *
 * Core service for managing hierarchical transforms in the scene graph.
 * Handles parent-child relationships, dirty flag propagation, and
 * world transform computation via BFS traversal.
 *
 * @module TransformService
 * @version 1.0.0
 */

import type {
  Transform,
  Transform2D,
  Transform3D,
  TransformNode,
  TransformChangeEvent,
  HierarchyChangeEvent,
} from '../types/transform';
import {
  isTransform3D,
  createDefaultTransform2D,
} from '../types/transform';
import { eventBus } from '../runtime/EventBus';

// ============================================================================
// TRANSFORM MATH UTILITIES
// ============================================================================

/**
 * Convert degrees to radians
 */
function degToRad(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Convert radians to degrees
 */
function radToDeg(radians: number): number {
  return (radians * 180) / Math.PI;
}

/**
 * Normalize angle to 0-360 range
 */
function normalizeAngle(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

/**
 * Combine two 2D transforms (parent * local = world)
 * Applies parent's rotation and scale to local position
 */
export function combineTransforms2D(
  parent: Transform2D,
  local: Transform2D
): Transform2D {
  // Rotate local position by parent rotation
  const rad = degToRad(parent.rotation);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Apply rotation to local position
  const rotatedX = local.position.x * cos - local.position.y * sin;
  const rotatedY = local.position.x * sin + local.position.y * cos;

  // Apply parent scale to rotated position, then add parent position
  return {
    position: {
      x: parent.position.x + rotatedX * parent.scale.x,
      y: parent.position.y + rotatedY * parent.scale.y,
    },
    rotation: normalizeAngle(parent.rotation + local.rotation),
    scale: {
      x: parent.scale.x * local.scale.x,
      y: parent.scale.y * local.scale.y,
    },
  };
}

/**
 * Combine two 3D transforms (parent * local = world)
 * Uses simplified Euler angle composition (good enough for most use cases)
 * For more accurate 3D rotation, use quaternions
 */
export function combineTransforms3D(
  parent: Transform3D,
  local: Transform3D
): Transform3D {
  // Apply parent rotation to local position using Euler angles
  // This is a simplified version - for accuracy, use quaternions
  const radX = degToRad(parent.rotation.x);
  const radY = degToRad(parent.rotation.y);
  const radZ = degToRad(parent.rotation.z);

  // Rotation matrices components
  const cosX = Math.cos(radX), sinX = Math.sin(radX);
  const cosY = Math.cos(radY), sinY = Math.sin(radY);
  const cosZ = Math.cos(radZ), sinZ = Math.sin(radZ);

  // Apply YXZ rotation order (common for camera-like rotations)
  let x = local.position.x;
  let y = local.position.y;
  let z = local.position.z;

  // Rotate around Y
  let temp = x;
  x = x * cosY + z * sinY;
  z = -temp * sinY + z * cosY;

  // Rotate around X
  temp = y;
  y = y * cosX - z * sinX;
  z = temp * sinX + z * cosX;

  // Rotate around Z
  temp = x;
  x = x * cosZ - y * sinZ;
  y = temp * sinZ + y * cosZ;

  // Apply scale and add parent position
  return {
    position: {
      x: parent.position.x + x * parent.scale.x,
      y: parent.position.y + y * parent.scale.y,
      z: parent.position.z + z * parent.scale.z,
    },
    rotation: {
      x: normalizeAngle(parent.rotation.x + local.rotation.x),
      y: normalizeAngle(parent.rotation.y + local.rotation.y),
      z: normalizeAngle(parent.rotation.z + local.rotation.z),
    },
    scale: {
      x: parent.scale.x * local.scale.x,
      y: parent.scale.y * local.scale.y,
      z: parent.scale.z * local.scale.z,
    },
  };
}

/**
 * Compute local transform from world transform and parent's world transform
 * Inverse of combineTransforms2D
 */
export function subtractTransforms2D(
  world: Transform2D,
  parent: Transform2D
): Transform2D {
  // Compute local rotation
  const localRotation = normalizeAngle(world.rotation - parent.rotation);

  // Compute local scale
  const localScaleX = parent.scale.x !== 0 ? world.scale.x / parent.scale.x : 1;
  const localScaleY = parent.scale.y !== 0 ? world.scale.y / parent.scale.y : 1;

  // Compute local position (inverse of rotation + scale)
  const dx = world.position.x - parent.position.x;
  const dy = world.position.y - parent.position.y;

  // Inverse scale
  const scaledX = parent.scale.x !== 0 ? dx / parent.scale.x : dx;
  const scaledY = parent.scale.y !== 0 ? dy / parent.scale.y : dy;

  // Inverse rotation
  const rad = degToRad(-parent.rotation);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const localX = scaledX * cos - scaledY * sin;
  const localY = scaledX * sin + scaledY * cos;

  return {
    position: { x: localX, y: localY },
    rotation: localRotation,
    scale: { x: localScaleX, y: localScaleY },
  };
}

/**
 * Compute local transform from world transform and parent's world transform (3D)
 */
export function subtractTransforms3D(
  world: Transform3D,
  parent: Transform3D
): Transform3D {
  // Simplified inverse - for accuracy, use quaternions
  const localRotation = {
    x: normalizeAngle(world.rotation.x - parent.rotation.x),
    y: normalizeAngle(world.rotation.y - parent.rotation.y),
    z: normalizeAngle(world.rotation.z - parent.rotation.z),
  };

  const localScale = {
    x: parent.scale.x !== 0 ? world.scale.x / parent.scale.x : 1,
    y: parent.scale.y !== 0 ? world.scale.y / parent.scale.y : 1,
    z: parent.scale.z !== 0 ? world.scale.z / parent.scale.z : 1,
  };

  // Inverse position computation (simplified)
  const dx = world.position.x - parent.position.x;
  const dy = world.position.y - parent.position.y;
  const dz = world.position.z - parent.position.z;

  const scaledX = parent.scale.x !== 0 ? dx / parent.scale.x : dx;
  const scaledY = parent.scale.y !== 0 ? dy / parent.scale.y : dy;
  const scaledZ = parent.scale.z !== 0 ? dz / parent.scale.z : dz;

  // Apply inverse rotation (simplified - use inverse rotation matrices for accuracy)
  const radX = degToRad(-parent.rotation.x);
  const radY = degToRad(-parent.rotation.y);
  const radZ = degToRad(-parent.rotation.z);

  const cosX = Math.cos(radX), sinX = Math.sin(radX);
  const cosY = Math.cos(radY), sinY = Math.sin(radY);
  const cosZ = Math.cos(radZ), sinZ = Math.sin(radZ);

  // Inverse ZXY rotation order
  let x = scaledX;
  let y = scaledY;
  let z = scaledZ;

  // Inverse Z
  let temp = x;
  x = x * cosZ + y * sinZ;
  y = -temp * sinZ + y * cosZ;

  // Inverse X
  temp = y;
  y = y * cosX + z * sinX;
  z = -temp * sinX + z * cosX;

  // Inverse Y
  temp = x;
  x = x * cosY - z * sinY;
  z = temp * sinY + z * cosY;

  return {
    position: { x, y, z },
    rotation: localRotation,
    scale: localScale,
  };
}

// ============================================================================
// TRANSFORM SERVICE CLASS
// ============================================================================

/**
 * Transform Service - Manages hierarchical transforms for widgets
 *
 * Features:
 * - Scene graph hierarchy (parent-child relationships)
 * - Dirty flag propagation for efficient updates
 * - BFS world transform computation
 * - Both 2D and 3D transform support
 * - Event emission for transform changes
 */
export class TransformService {
  /** Map of node ID to transform node */
  private nodes: Map<string, TransformNode> = new Map();

  /** Root node IDs (nodes without parents) */
  private roots: string[] = [];

  /** Event listeners for transform changes */
  private listeners: Map<string, Set<(event: TransformChangeEvent) => void>> = new Map();

  /** Event listeners for hierarchy changes */
  private hierarchyListeners: Set<(event: HierarchyChangeEvent) => void> = new Set();

  // ==========================================================================
  // HIERARCHY MANAGEMENT
  // ==========================================================================

  /**
   * Register a widget/node in the transform hierarchy
   *
   * @param id - Unique identifier for the node
   * @param parentId - Parent node ID, or null if root
   * @param localTransform - Initial local transform
   */
  register(
    id: string,
    parentId: string | null,
    localTransform: Transform
  ): void {
    // Check for circular reference
    if (parentId && this.wouldCreateCycle(id, parentId)) {
      console.warn(`[TransformService] Circular reference detected: ${id} -> ${parentId}`);
      return;
    }

    const node: TransformNode = {
      id,
      localTransform: { ...localTransform } as Transform,
      worldTransform: { ...localTransform } as Transform,
      parentId,
      childIds: [],
      dirty: true,
    };

    this.nodes.set(id, node);

    if (parentId) {
      const parent = this.nodes.get(parentId);
      if (parent && !parent.childIds.includes(id)) {
        parent.childIds.push(id);
      }
    } else {
      if (!this.roots.includes(id)) {
        this.roots.push(id);
      }
    }

    this.markDirty(id);
  }

  /**
   * Unregister a widget/node from the hierarchy
   *
   * @param id - Node ID to unregister
   * @param cascade - If true, also unregister all descendants. If false, reparent children to grandparent.
   */
  unregister(id: string, cascade: boolean = true): void {
    const node = this.nodes.get(id);
    if (!node) return;

    if (cascade) {
      // Recursively unregister all descendants
      for (const childId of [...node.childIds]) {
        this.unregister(childId, true);
      }
    } else {
      // Reparent children to this node's parent (grandparent)
      for (const childId of [...node.childIds]) {
        this.setParent(childId, node.parentId);
      }
    }

    // Remove from parent's children
    if (node.parentId) {
      const parent = this.nodes.get(node.parentId);
      if (parent) {
        parent.childIds = parent.childIds.filter((c) => c !== id);
      }
    } else {
      this.roots = this.roots.filter((r) => r !== id);
    }

    // Clean up listeners
    this.listeners.delete(id);

    this.nodes.delete(id);
  }

  /**
   * Check if a node is registered
   */
  isRegistered(id: string): boolean {
    return this.nodes.has(id);
  }

  /**
   * Change a widget's parent
   *
   * @param id - Node ID to reparent
   * @param newParentId - New parent ID, or null to make root
   */
  setParent(id: string, newParentId: string | null): void {
    const node = this.nodes.get(id);
    if (!node) return;

    // Check for circular reference
    if (newParentId && this.wouldCreateCycle(id, newParentId)) {
      console.warn(`[TransformService] Circular reference detected: ${id} -> ${newParentId}`);
      return;
    }

    const previousParentId = node.parentId;

    // No change needed
    if (previousParentId === newParentId) return;

    // Remove from old parent
    if (previousParentId) {
      const oldParent = this.nodes.get(previousParentId);
      if (oldParent) {
        oldParent.childIds = oldParent.childIds.filter((c) => c !== id);
      }
    } else {
      this.roots = this.roots.filter((r) => r !== id);
    }

    // Add to new parent
    node.parentId = newParentId;
    if (newParentId) {
      const newParent = this.nodes.get(newParentId);
      if (newParent && !newParent.childIds.includes(id)) {
        newParent.childIds.push(id);
      }
    } else {
      if (!this.roots.includes(id)) {
        this.roots.push(id);
      }
    }

    this.markDirty(id);

    // Emit hierarchy change event
    this.emitHierarchyChange({
      id,
      previousParentId,
      newParentId,
    });
  }

  /**
   * Check if setting parentId would create a cycle
   */
  private wouldCreateCycle(id: string, parentId: string): boolean {
    if (id === parentId) return true;

    // Walk up from parentId to see if we reach id
    let current = parentId;
    while (current) {
      const node = this.nodes.get(current);
      if (!node) break;
      if (node.parentId === id) return true;
      current = node.parentId || '';
    }
    return false;
  }

  // ==========================================================================
  // TRANSFORM OPERATIONS
  // ==========================================================================

  /**
   * Set local transform (relative to parent)
   *
   * @param id - Node ID
   * @param transform - Partial transform to merge with existing
   */
  setLocalTransform(id: string, transform: Partial<Transform>): void {
    const node = this.nodes.get(id);
    if (!node) return;

    const previousWorld = { ...node.worldTransform };

    // Merge transform properties
    if (isTransform3D(node.localTransform)) {
      const t3d = node.localTransform as Transform3D;
      const update = transform as Partial<Transform3D>;
      node.localTransform = {
        position: { ...t3d.position, ...update.position },
        rotation: update.rotation
          ? { ...t3d.rotation, ...update.rotation }
          : t3d.rotation,
        scale: { ...t3d.scale, ...update.scale },
      };
    } else {
      const t2d = node.localTransform as Transform2D;
      const update = transform as Partial<Transform2D>;
      node.localTransform = {
        position: { ...t2d.position, ...update.position },
        rotation: update.rotation !== undefined ? update.rotation : t2d.rotation,
        scale: { ...t2d.scale, ...update.scale },
      };
    }

    this.markDirty(id);

    // Force immediate update and emit
    this.updateIfDirty();
    this.emitTransformChange(id, previousWorld, node.worldTransform, 'local');
  }

  /**
   * Set world transform (computes local from parent)
   *
   * @param id - Node ID
   * @param worldTransform - Desired world transform
   */
  setWorldTransform(id: string, worldTransform: Transform): void {
    const node = this.nodes.get(id);
    if (!node) return;

    const previousWorld = { ...node.worldTransform };

    if (node.parentId) {
      const parent = this.nodes.get(node.parentId);
      if (parent) {
        // Ensure parent's world transform is up to date
        this.updateIfDirty();

        // Compute local from world - parent
        node.localTransform = this.subtractTransforms(
          worldTransform,
          parent.worldTransform
        );
      } else {
        node.localTransform = { ...worldTransform } as Transform;
      }
    } else {
      node.localTransform = { ...worldTransform } as Transform;
    }

    this.markDirty(id);

    // Force immediate update and emit
    this.updateIfDirty();
    this.emitTransformChange(id, previousWorld, node.worldTransform, 'world');
  }

  /**
   * Get local transform for a node
   */
  getLocalTransform(id: string): Transform | null {
    const node = this.nodes.get(id);
    return node ? { ...node.localTransform } as Transform : null;
  }

  /**
   * Get world transform for a node (recomputes if dirty)
   */
  getWorldTransform(id: string): Transform | null {
    this.updateIfDirty();
    const node = this.nodes.get(id);
    return node ? { ...node.worldTransform } as Transform : null;
  }

  // ==========================================================================
  // DIRTY FLAG MANAGEMENT
  // ==========================================================================

  /**
   * Mark a node and all its descendants as dirty
   */
  private markDirty(id: string): void {
    const node = this.nodes.get(id);
    if (!node) return;

    // Already dirty, skip
    if (node.dirty) return;

    node.dirty = true;

    // Mark all descendants dirty (children's world transforms depend on parent)
    for (const childId of node.childIds) {
      this.markDirty(childId);
    }
  }

  /**
   * Recompute world transforms for all dirty nodes using BFS
   */
  private updateIfDirty(): void {
    // Process roots first, then children (BFS ensures parents are updated before children)
    const queue = [...this.roots];

    while (queue.length > 0) {
      const id = queue.shift()!;
      const node = this.nodes.get(id);
      if (!node) continue;

      if (node.dirty) {
        this.computeWorldTransform(node);
        node.dirty = false;
      }

      // Add children to queue (they come after all current-level nodes)
      queue.push(...node.childIds);
    }
  }

  /**
   * Compute world transform for a single node
   */
  private computeWorldTransform(node: TransformNode): void {
    if (node.parentId) {
      const parent = this.nodes.get(node.parentId);
      if (parent) {
        node.worldTransform = this.combineTransforms(
          parent.worldTransform,
          node.localTransform
        );
        return;
      }
    }

    // No parent or parent not found - world = local
    node.worldTransform = { ...node.localTransform } as Transform;
  }

  // ==========================================================================
  // TRANSFORM MATH (INSTANCE METHODS)
  // ==========================================================================

  /**
   * Combine parent and local transforms to get world transform
   */
  private combineTransforms(parent: Transform, local: Transform): Transform {
    if (isTransform3D(parent) && isTransform3D(local)) {
      return combineTransforms3D(parent, local);
    }
    return combineTransforms2D(parent as Transform2D, local as Transform2D);
  }

  /**
   * Compute local transform from world and parent world transforms
   */
  private subtractTransforms(world: Transform, parent: Transform): Transform {
    if (isTransform3D(world) && isTransform3D(parent)) {
      return subtractTransforms3D(world, parent);
    }
    return subtractTransforms2D(world as Transform2D, parent as Transform2D);
  }

  // ==========================================================================
  // HIERARCHY QUERIES
  // ==========================================================================

  /**
   * Get all immediate child IDs
   */
  getChildren(id: string): string[] {
    return [...(this.nodes.get(id)?.childIds ?? [])];
  }

  /**
   * Get parent ID
   */
  getParent(id: string): string | null {
    return this.nodes.get(id)?.parentId ?? null;
  }

  /**
   * Get all ancestor IDs (from parent to root)
   */
  getAncestors(id: string): string[] {
    const ancestors: string[] = [];
    let current = this.nodes.get(id);

    while (current?.parentId) {
      ancestors.push(current.parentId);
      current = this.nodes.get(current.parentId);
    }

    return ancestors;
  }

  /**
   * Get all descendant IDs (BFS order)
   */
  getDescendants(id: string): string[] {
    const descendants: string[] = [];
    const queue = [...(this.nodes.get(id)?.childIds ?? [])];

    while (queue.length > 0) {
      const childId = queue.shift()!;
      descendants.push(childId);
      const child = this.nodes.get(childId);
      if (child) {
        queue.push(...child.childIds);
      }
    }

    return descendants;
  }

  /**
   * Get all root node IDs
   */
  getRoots(): string[] {
    return [...this.roots];
  }

  /**
   * Get the depth of a node in the hierarchy (0 for roots)
   */
  getDepth(id: string): number {
    return this.getAncestors(id).length;
  }

  /**
   * Get the full node data (for debugging/inspection)
   */
  getNode(id: string): TransformNode | null {
    const node = this.nodes.get(id);
    return node ? { ...node, childIds: [...node.childIds] } : null;
  }

  /**
   * Get total node count
   */
  getNodeCount(): number {
    return this.nodes.size;
  }

  // ==========================================================================
  // EVENT HANDLING
  // ==========================================================================

  /**
   * Subscribe to transform changes for a specific node
   */
  onTransformChange(
    id: string,
    callback: (event: TransformChangeEvent) => void
  ): () => void {
    if (!this.listeners.has(id)) {
      this.listeners.set(id, new Set());
    }
    this.listeners.get(id)!.add(callback);

    return () => {
      this.listeners.get(id)?.delete(callback);
    };
  }

  /**
   * Subscribe to hierarchy changes (any reparenting)
   */
  onHierarchyChange(
    callback: (event: HierarchyChangeEvent) => void
  ): () => void {
    this.hierarchyListeners.add(callback);
    return () => {
      this.hierarchyListeners.delete(callback);
    };
  }

  /**
   * Emit transform change event
   */
  private emitTransformChange(
    id: string,
    previousTransform: Transform,
    newTransform: Transform,
    space: 'local' | 'world'
  ): void {
    const event: TransformChangeEvent = {
      id,
      previousTransform,
      newTransform,
      space,
    };

    // Emit to local listeners
    this.listeners.get(id)?.forEach((callback) => {
      try {
        callback(event);
      } catch (error) {
        console.error(`[TransformService] Error in transform change listener:`, error);
      }
    });

    // Emit to global event bus
    eventBus.emitSimple(`widget:${id}:transform`, { worldTransform: newTransform });
    eventBus.emitSimple('transform:changed', event);
  }

  /**
   * Emit hierarchy change event
   */
  private emitHierarchyChange(event: HierarchyChangeEvent): void {
    this.hierarchyListeners.forEach((callback) => {
      try {
        callback(event);
      } catch (error) {
        console.error(`[TransformService] Error in hierarchy change listener:`, error);
      }
    });

    // Emit to global event bus
    eventBus.emitSimple(`widget:${event.id}:reparented`, {
      parentId: event.newParentId,
      previousParentId: event.previousParentId,
    });
    eventBus.emitSimple('hierarchy:changed', event);
  }

  // ==========================================================================
  // UTILITY METHODS
  // ==========================================================================

  /**
   * Clear all nodes and reset the service
   */
  clear(): void {
    this.nodes.clear();
    this.roots = [];
    this.listeners.clear();
    this.hierarchyListeners.clear();
  }

  /**
   * Force update all dirty nodes (useful for batch operations)
   */
  forceUpdate(): void {
    this.updateIfDirty();
  }

  /**
   * Debug: Print hierarchy tree
   */
  debugPrintTree(): void {
    const printNode = (id: string, indent: number): void => {
      const node = this.nodes.get(id);
      if (!node) return;

      const prefix = '  '.repeat(indent);
      const pos = isTransform3D(node.worldTransform)
        ? `(${node.worldTransform.position.x.toFixed(1)}, ${node.worldTransform.position.y.toFixed(1)}, ${node.worldTransform.position.z.toFixed(1)})`
        : `(${(node.worldTransform as Transform2D).position.x.toFixed(1)}, ${(node.worldTransform as Transform2D).position.y.toFixed(1)})`;

      console.log(`${prefix}${id} ${pos} ${node.dirty ? '[dirty]' : ''}`);

      for (const childId of node.childIds) {
        printNode(childId, indent + 1);
      }
    };

    console.log('=== Transform Hierarchy ===');
    for (const rootId of this.roots) {
      printNode(rootId, 0);
    }
    console.log('===========================');
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

/** Global transform service instance */
let transformServiceInstance: TransformService | null = null;

/**
 * Get the global TransformService instance (creates if needed)
 */
export function getTransformService(): TransformService {
  if (!transformServiceInstance) {
    transformServiceInstance = new TransformService();
  }
  return transformServiceInstance;
}

/**
 * Reset the global TransformService instance (useful for testing)
 */
export function resetTransformService(): void {
  transformServiceInstance?.clear();
  transformServiceInstance = null;
}

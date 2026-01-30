/**
 * StickerNest - Spawn Command Handler
 *
 * Handles widget spawn commands from sandboxed widgets.
 * Widgets run in iframes and can't directly modify the scene graph,
 * so they emit spawn commands that this handler processes.
 *
 * Features:
 * - Permission validation (widgets can only spawn allowed templates)
 * - Rate limiting (cooldown between spawns)
 * - Max spawned node tracking (prevents runaway spawning)
 * - Undo/redo integration
 *
 * @module SpawnCommandHandler
 * @version 1.0.0
 */

import { useSceneGraphStore } from '../services/SceneGraphService';
import type {
  SpawnNodeCommand,
  SpawnResponse,
  HierarchyNode,
  WidgetManifestV4,
} from '../types/hierarchy';
import { createWidgetNode } from '../types/hierarchy';
import type { WidgetCapabilities } from '../types/widgetCategory';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Context for spawn command execution
 */
export interface SpawnContext {
  /** ID of the widget instance making the request */
  requestingWidgetId: string;
  /** Manifest ID of the requesting widget */
  requestingManifestId: string;
  /** Display name of the requesting widget */
  requestingWidgetName: string;
  /** Canvas ID the widget belongs to */
  canvasId: string;
  /** Capabilities declared by the requesting widget */
  capabilities?: WidgetCapabilities;
}

/**
 * Tracking data for spawned nodes per widget
 */
interface SpawnTracking {
  /** Node IDs spawned by this widget */
  spawnedNodeIds: Set<string>;
  /** Timestamp of last spawn */
  lastSpawnTime: number;
}

// =============================================================================
// SPAWN COMMAND HANDLER
// =============================================================================

/**
 * Handles spawn commands from widgets with permission validation.
 */
export class SpawnCommandHandler {
  /** Track spawned nodes per widget instance */
  private spawnTracking: Map<string, SpawnTracking> = new Map();

  /** Default max spawned nodes if not specified */
  private defaultMaxSpawnedNodes = 100;

  /** Default cooldown if not specified */
  private defaultCooldownMs = 0;

  /**
   * Execute a spawn command with full validation.
   */
  async execute(
    command: SpawnNodeCommand,
    context: SpawnContext
  ): Promise<SpawnResponse> {
    try {
      // 1. Validate the command has required fields
      const validationError = this.validateCommand(command);
      if (validationError) {
        return { success: false, error: validationError };
      }

      // 2. Check spawn permission
      const permissionError = this.checkSpawnPermission(command, context);
      if (permissionError) {
        return { success: false, error: permissionError };
      }

      // 3. Check rate limiting (cooldown)
      const cooldownError = this.checkCooldown(context);
      if (cooldownError) {
        return { success: false, error: cooldownError };
      }

      // 4. Check max spawned nodes
      const maxNodesError = this.checkMaxSpawnedNodes(context);
      if (maxNodesError) {
        return { success: false, error: maxNodesError };
      }

      // 5. Resolve the manifest
      const manifest = this.resolveManifest(command);
      if (!manifest) {
        return {
          success: false,
          error: `Could not resolve manifest for templateId: ${command.templateId} or manifestId: ${command.manifestId}`,
        };
      }

      // 6. Create the node
      const node = this.createNode(command, manifest, context);

      // 7. Add to scene graph
      const sceneGraph = useSceneGraphStore.getState();
      const parentId = command.parentId ?? sceneGraph.rootId;
      sceneGraph.addNode(node, parentId);

      // 8. Track the spawned node
      this.trackSpawnedNode(context.requestingWidgetId, node.id);

      // 9. Return success response
      return {
        success: true,
        nodeId: node.id,
        metadata: {
          manifestId: manifest.id,
          templateId: command.templateId,
          position: command.position ?? { x: 0, y: 0 },
        },
      };
    } catch (error) {
      console.error('[SpawnCommandHandler] Spawn failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown spawn error',
      };
    }
  }

  /**
   * Validate the spawn command has required fields.
   */
  private validateCommand(command: SpawnNodeCommand): string | null {
    if (command.type !== 'node:spawn') {
      return `Invalid command type: ${command.type}`;
    }

    if (!command.templateId && !command.manifestId) {
      return 'Spawn command requires either templateId or manifestId';
    }

    return null;
  }

  /**
   * Check if the requesting widget has permission to spawn the target.
   */
  private checkSpawnPermission(
    command: SpawnNodeCommand,
    context: SpawnContext
  ): string | null {
    const canSpawn = context.capabilities?.canSpawn;

    // If no spawn permissions declared, deny
    if (!canSpawn || canSpawn.length === 0) {
      return `Widget "${context.requestingWidgetName}" does not have spawn permissions`;
    }

    const targetId = command.templateId ?? command.manifestId ?? '';

    // Check if any pattern matches
    const hasPermission = canSpawn.some((pattern) =>
      this.matchesPattern(pattern, targetId)
    );

    if (!hasPermission) {
      return `Widget "${context.requestingWidgetName}" is not allowed to spawn "${targetId}". Allowed: [${canSpawn.join(', ')}]`;
    }

    return null;
  }

  /**
   * Match a target ID against a permission pattern.
   * Supports:
   * - Exact match: 'enemy' matches 'enemy'
   * - Wildcard suffix: 'enemy.*' matches 'enemy.goblin', 'enemy.orc'
   * - Universal: '*' matches anything
   */
  private matchesPattern(pattern: string, targetId: string): boolean {
    // Universal wildcard
    if (pattern === '*') {
      return true;
    }

    // Suffix wildcard
    if (pattern.endsWith('.*')) {
      const prefix = pattern.slice(0, -2);
      return targetId.startsWith(prefix + '.') || targetId === prefix;
    }

    // Exact match
    return pattern === targetId;
  }

  /**
   * Check if the widget is within its spawn cooldown.
   */
  private checkCooldown(context: SpawnContext): string | null {
    const cooldownMs =
      context.capabilities?.spawnCooldownMs ?? this.defaultCooldownMs;

    if (cooldownMs <= 0) {
      return null;
    }

    const tracking = this.spawnTracking.get(context.requestingWidgetId);
    if (!tracking) {
      return null;
    }

    const elapsed = Date.now() - tracking.lastSpawnTime;
    if (elapsed < cooldownMs) {
      const remaining = cooldownMs - elapsed;
      return `Spawn on cooldown. Please wait ${remaining}ms`;
    }

    return null;
  }

  /**
   * Check if the widget has reached its max spawned nodes limit.
   */
  private checkMaxSpawnedNodes(context: SpawnContext): string | null {
    const maxNodes =
      context.capabilities?.maxSpawnedNodes ?? this.defaultMaxSpawnedNodes;

    const tracking = this.spawnTracking.get(context.requestingWidgetId);
    if (!tracking) {
      return null;
    }

    // Clean up destroyed nodes from tracking
    this.cleanupDestroyedNodes(context.requestingWidgetId);

    if (tracking.spawnedNodeIds.size >= maxNodes) {
      return `Maximum spawned nodes (${maxNodes}) reached. Destroy some nodes before spawning more.`;
    }

    return null;
  }

  /**
   * Remove destroyed nodes from tracking.
   */
  private cleanupDestroyedNodes(widgetId: string): void {
    const tracking = this.spawnTracking.get(widgetId);
    if (!tracking) return;

    const sceneGraph = useSceneGraphStore.getState();
    const toRemove: string[] = [];

    tracking.spawnedNodeIds.forEach((nodeId) => {
      if (!sceneGraph.nodes.has(nodeId)) {
        toRemove.push(nodeId);
      }
    });

    toRemove.forEach((nodeId) => tracking.spawnedNodeIds.delete(nodeId));
  }

  /**
   * Resolve the manifest from templateId or manifestId.
   */
  private resolveManifest(
    command: SpawnNodeCommand
  ): WidgetManifestV4 | null {
    const sceneGraph = useSceneGraphStore.getState();

    // First try manifestId directly
    if (command.manifestId) {
      const manifest = sceneGraph.getManifest(command.manifestId);
      if (manifest) {
        return manifest;
      }
    }

    // Then try templateId as manifest lookup
    if (command.templateId) {
      const manifest = sceneGraph.getManifest(command.templateId);
      if (manifest) {
        return manifest;
      }
    }

    // Could extend to look up templates from a template registry
    // For now, manifestId or templateId must be a registered manifest

    return null;
  }

  /**
   * Create a hierarchy node from the command and manifest.
   */
  private createNode(
    command: SpawnNodeCommand,
    manifest: WidgetManifestV4,
    context: SpawnContext
  ): HierarchyNode {
    // Use the helper from hierarchy.ts
    const node = createWidgetNode(
      manifest,
      command.name,
      command.parentId ?? null
    );

    // Apply position if specified
    if (command.position && node.transform) {
      node.transform.position = {
        x: command.position.x,
        y: command.position.y,
        z: node.transform.position.z,
      };
    }

    // Apply initial state if specified
    if (command.initialState && node.widget) {
      node.widget.state = {
        ...node.widget.state,
        ...command.initialState,
      };
    }

    // Apply tags if specified
    if (command.tags) {
      node.tags = [...node.tags, ...command.tags];
    }

    // Add metadata about who spawned this node
    if (!node.metadata) {
      node.metadata = {};
    }
    node.metadata.spawnedBy = context.requestingWidgetId;
    node.metadata.spawnedByManifest = context.requestingManifestId;
    node.metadata.spawnedAt = new Date().toISOString();

    return node;
  }

  /**
   * Track a spawned node for the requesting widget.
   */
  private trackSpawnedNode(widgetId: string, nodeId: string): void {
    let tracking = this.spawnTracking.get(widgetId);
    if (!tracking) {
      tracking = {
        spawnedNodeIds: new Set(),
        lastSpawnTime: 0,
      };
      this.spawnTracking.set(widgetId, tracking);
    }

    tracking.spawnedNodeIds.add(nodeId);
    tracking.lastSpawnTime = Date.now();
  }

  /**
   * Get spawned node IDs for a widget.
   */
  getSpawnedNodes(widgetId: string): string[] {
    const tracking = this.spawnTracking.get(widgetId);
    if (!tracking) return [];

    this.cleanupDestroyedNodes(widgetId);
    return Array.from(tracking.spawnedNodeIds);
  }

  /**
   * Clear tracking for a widget (call when widget is destroyed).
   */
  clearTracking(widgetId: string): void {
    this.spawnTracking.delete(widgetId);
  }

  /**
   * Destroy all nodes spawned by a widget.
   * Useful for cleanup when the spawning widget is destroyed.
   */
  destroySpawnedNodes(widgetId: string): void {
    const nodeIds = this.getSpawnedNodes(widgetId);
    const sceneGraph = useSceneGraphStore.getState();

    nodeIds.forEach((nodeId) => {
      try {
        sceneGraph.removeNode(nodeId, { cascade: true });
      } catch (e) {
        console.warn(`[SpawnCommandHandler] Failed to remove node ${nodeId}:`, e);
      }
    });

    this.clearTracking(widgetId);
  }
}

// =============================================================================
// SINGLETON INSTANCE
// =============================================================================

/** Singleton instance of the spawn command handler */
export const spawnCommandHandler = new SpawnCommandHandler();

// =============================================================================
// CONVENIENCE FUNCTIONS
// =============================================================================

/**
 * Execute a spawn command with the singleton handler.
 */
export async function executeSpawnCommand(
  command: SpawnNodeCommand,
  context: SpawnContext
): Promise<SpawnResponse> {
  return spawnCommandHandler.execute(command, context);
}

/**
 * Check if a widget has permission to spawn a target.
 */
export function hasSpawnPermission(
  targetId: string,
  capabilities?: WidgetCapabilities
): boolean {
  const canSpawn = capabilities?.canSpawn;
  if (!canSpawn || canSpawn.length === 0) {
    return false;
  }

  return canSpawn.some((pattern) => {
    if (pattern === '*') return true;
    if (pattern.endsWith('.*')) {
      const prefix = pattern.slice(0, -2);
      return targetId.startsWith(prefix + '.') || targetId === prefix;
    }
    return pattern === targetId;
  });
}

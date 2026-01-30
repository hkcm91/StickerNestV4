/**
 * StickerNest - GameObjectManager
 *
 * Manages the scene graph of GameObjects, providing:
 * - Creation and destruction of GameObjects
 * - Query system for finding GameObjects by tags, names, components
 * - Update loop management (update, fixedUpdate, lateUpdate)
 * - Performance-optimized iteration
 *
 * @module GameObjectManager
 * @version 1.0.0
 */

import type {
  IGameObject,
  IGameObjectManager,
  GameObjectConfig,
  GameObjectQuery,
  GameObjectTag,
} from '../types/gameObject';
import { GameObject } from './GameObject';
import { getTransformService } from '../services/TransformService';
import { eventBus } from '../runtime/EventBus';

// ============================================================================
// CONSTANTS
// ============================================================================

/** Default fixed update rate (60 Hz) */
const DEFAULT_FIXED_TIMESTEP = 1 / 60;

/** Maximum fixed updates per frame to prevent spiral of death */
const MAX_FIXED_UPDATES_PER_FRAME = 5;

// ============================================================================
// GAMEOBJECT MANAGER
// ============================================================================

/**
 * GameObjectManager - Manages the scene graph of GameObjects
 *
 * @example
 * ```typescript
 * const manager = new GameObjectManager();
 *
 * // Create GameObjects
 * const player = manager.create({ name: 'Player', tags: ['player'] });
 * const enemy1 = manager.create({ name: 'Goblin', tags: ['enemy', 'goblin'] });
 * const enemy2 = manager.create({ name: 'Orc', tags: ['enemy', 'orc'] });
 *
 * // Query GameObjects
 * const allEnemies = manager.findByTag('enemy');
 * const orcs = manager.find({ tags: ['enemy', 'orc'] });
 *
 * // Start the update loop
 * manager.start();
 *
 * // Later: manual update if needed
 * manager.update(0.016); // 60fps frame
 * ```
 */
export class GameObjectManager implements IGameObjectManager {
  /** Map of all GameObjects by ID */
  private gameObjects: Map<string, GameObject> = new Map();

  /** Index of GameObjects by tag for fast lookup */
  private tagIndex: Map<GameObjectTag, Set<string>> = new Map();

  /** Whether the update loop is running */
  private running: boolean = false;

  /** Whether updates are paused */
  private paused: boolean = false;

  /** Fixed timestep for physics updates */
  private fixedTimestep: number = DEFAULT_FIXED_TIMESTEP;

  /** Accumulated time for fixed updates */
  private fixedTimeAccumulator: number = 0;

  /** Last update timestamp */
  private lastUpdateTime: number = 0;

  /** Animation frame request ID */
  private animationFrameId: number | null = null;

  /** Transform service reference */
  private transformService = getTransformService();

  constructor() {
    // Bind the update loop
    this.updateLoop = this.updateLoop.bind(this);
  }

  // === CREATION / DESTRUCTION ===

  create(config?: GameObjectConfig): IGameObject {
    const gameObject = new GameObject(config);
    this.gameObjects.set(gameObject.id, gameObject);

    // Index tags
    gameObject.tags.forEach((tag) => {
      this.indexTag(gameObject.id, tag);
    });

    // Subscribe to tag changes
    this.watchTagChanges(gameObject);

    eventBus.emitSimple('gameObjectManager:created', { gameObject });

    return gameObject;
  }

  get(id: string): IGameObject | null {
    return this.gameObjects.get(id) ?? null;
  }

  destroy(id: string, cascade: boolean = true): boolean {
    const gameObject = this.gameObjects.get(id);
    if (!gameObject) return false;

    // If cascade, destroy children first
    if (cascade) {
      const childIds = [...gameObject.childIds];
      for (const childId of childIds) {
        this.destroy(childId, true);
      }
    }

    // Remove from tag index
    gameObject.tags.forEach((tag) => {
      this.unindexTag(gameObject.id, tag);
    });

    // Destroy the GameObject
    gameObject.destroy();

    // Remove from map
    this.gameObjects.delete(id);

    eventBus.emitSimple('gameObjectManager:destroyed', {
      gameObjectId: id,
      name: gameObject.name,
    });

    return true;
  }

  // === QUERY SYSTEM ===

  find(query: GameObjectQuery): IGameObject[] {
    let results: IGameObject[] = Array.from(this.gameObjects.values());

    // Filter by tags (AND logic)
    if (query.tags && query.tags.length > 0) {
      results = results.filter((go) => query.tags!.every((tag) => go.hasTag(tag)));
    }

    // Filter by any tags (OR logic)
    if (query.anyTags && query.anyTags.length > 0) {
      results = results.filter((go) =>
        query.anyTags!.some((tag) => go.hasTag(tag))
      );
    }

    // Filter by layer
    if (query.layer !== undefined) {
      results = results.filter((go) => go.layer === query.layer);
    }

    // Filter by name (partial match, case-insensitive)
    if (query.name) {
      const lowerName = query.name.toLowerCase();
      results = results.filter((go) =>
        go.name.toLowerCase().includes(lowerName)
      );
    }

    // Filter by enabled state
    if (query.enabled !== undefined) {
      results = results.filter((go) => go.enabled === query.enabled);
    }

    // Filter by component types
    if (query.hasComponents && query.hasComponents.length > 0) {
      results = results.filter((go) =>
        query.hasComponents!.every((type) => go.hasComponent(type))
      );
    }

    // Filter by parent
    if (query.parentId !== undefined) {
      results = results.filter((go) => go.parentId === query.parentId);
    }

    // Include descendants
    if (query.includeDescendants) {
      const ids = new Set(results.map((go) => go.id));
      const descendants: IGameObject[] = [];

      results.forEach((go) => {
        const descIds = this.transformService.getDescendants(go.id);
        descIds.forEach((descId) => {
          if (!ids.has(descId)) {
            const desc = this.gameObjects.get(descId);
            if (desc) {
              descendants.push(desc);
              ids.add(descId);
            }
          }
        });
      });

      results = [...results, ...descendants];
    }

    return results;
  }

  findFirst(query: GameObjectQuery): IGameObject | null {
    // Optimize for single result
    for (const gameObject of this.gameObjects.values()) {
      if (this.matchesQuery(gameObject, query)) {
        return gameObject;
      }
    }
    return null;
  }

  findByTag(tag: GameObjectTag): IGameObject[] {
    const ids = this.tagIndex.get(tag);
    if (!ids || ids.size === 0) return [];

    return Array.from(ids)
      .map((id) => this.gameObjects.get(id))
      .filter((go): go is GameObject => go !== undefined);
  }

  findByName(name: string): IGameObject[] {
    const lowerName = name.toLowerCase();
    return Array.from(this.gameObjects.values()).filter((go) =>
      go.name.toLowerCase().includes(lowerName)
    );
  }

  getRoots(): IGameObject[] {
    return Array.from(this.gameObjects.values()).filter(
      (go) => go.parentId === null
    );
  }

  getAll(): IGameObject[] {
    return Array.from(this.gameObjects.values());
  }

  getCount(): number {
    return this.gameObjects.size;
  }

  // === UPDATE LOOP ===

  start(): void {
    if (this.running) return;

    this.running = true;
    this.paused = false;
    this.lastUpdateTime = performance.now();
    this.fixedTimeAccumulator = 0;

    // Start all GameObjects
    this.gameObjects.forEach(async (go) => {
      if (!go.isStarted && go.enabled) {
        await go.start();
      }
    });

    // Start the animation frame loop
    this.animationFrameId = requestAnimationFrame(this.updateLoop);

    eventBus.emitSimple('gameObjectManager:started', {});
  }

  stop(): void {
    if (!this.running) return;

    this.running = false;

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    // Stop all GameObjects
    this.gameObjects.forEach(async (go) => {
      if (go.isStarted) {
        await go.stop();
      }
    });

    eventBus.emitSimple('gameObjectManager:stopped', {});
  }

  pause(): void {
    if (this.paused) return;
    this.paused = true;

    // Pause all GameObjects
    this.gameObjects.forEach((go) => {
      go.enabled = false;
    });

    eventBus.emitSimple('gameObjectManager:paused', {});
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.lastUpdateTime = performance.now();

    // Resume all GameObjects
    this.gameObjects.forEach((go) => {
      go.enabled = true;
    });

    eventBus.emitSimple('gameObjectManager:resumed', {});
  }

  update(deltaTime: number): void {
    if (this.paused) return;

    // Update transform service to compute world transforms
    this.transformService.forceUpdate();

    // Fixed update (physics)
    this.fixedTimeAccumulator += deltaTime;
    let fixedUpdates = 0;

    while (
      this.fixedTimeAccumulator >= this.fixedTimestep &&
      fixedUpdates < MAX_FIXED_UPDATES_PER_FRAME
    ) {
      this.fixedUpdate(this.fixedTimestep);
      this.fixedTimeAccumulator -= this.fixedTimestep;
      fixedUpdates++;
    }

    // Clamp accumulator to prevent spiral of death
    if (fixedUpdates >= MAX_FIXED_UPDATES_PER_FRAME) {
      this.fixedTimeAccumulator = 0;
    }

    // Regular update
    this.gameObjects.forEach((go) => {
      if (go.enabled && !go.isDestroyed) {
        go._update(deltaTime);
      }
    });

    // Late update
    this.gameObjects.forEach((go) => {
      if (go.enabled && !go.isDestroyed) {
        go._lateUpdate(deltaTime);
      }
    });
  }

  clear(): void {
    // Stop first
    this.stop();

    // Destroy all GameObjects
    const ids = Array.from(this.gameObjects.keys());
    ids.forEach((id) => this.destroy(id, false));

    // Clear indexes
    this.tagIndex.clear();
    this.gameObjects.clear();

    eventBus.emitSimple('gameObjectManager:cleared', {});
  }

  // === PRIVATE METHODS ===

  private updateLoop(currentTime: number): void {
    if (!this.running) return;

    const deltaTime = (currentTime - this.lastUpdateTime) / 1000; // Convert to seconds
    this.lastUpdateTime = currentTime;

    // Cap delta time to prevent huge jumps after tab switch
    const clampedDelta = Math.min(deltaTime, 0.1);

    this.update(clampedDelta);

    this.animationFrameId = requestAnimationFrame(this.updateLoop);
  }

  private fixedUpdate(fixedDeltaTime: number): void {
    this.gameObjects.forEach((go) => {
      if (go.enabled && !go.isDestroyed) {
        go._fixedUpdate(fixedDeltaTime);
      }
    });
  }

  private matchesQuery(gameObject: IGameObject, query: GameObjectQuery): boolean {
    // Check tags (AND)
    if (query.tags && query.tags.length > 0) {
      if (!query.tags.every((tag) => gameObject.hasTag(tag))) {
        return false;
      }
    }

    // Check anyTags (OR)
    if (query.anyTags && query.anyTags.length > 0) {
      if (!query.anyTags.some((tag) => gameObject.hasTag(tag))) {
        return false;
      }
    }

    // Check layer
    if (query.layer !== undefined && gameObject.layer !== query.layer) {
      return false;
    }

    // Check name
    if (query.name) {
      if (!gameObject.name.toLowerCase().includes(query.name.toLowerCase())) {
        return false;
      }
    }

    // Check enabled
    if (query.enabled !== undefined && gameObject.enabled !== query.enabled) {
      return false;
    }

    // Check components
    if (query.hasComponents && query.hasComponents.length > 0) {
      if (!query.hasComponents.every((type) => gameObject.hasComponent(type))) {
        return false;
      }
    }

    // Check parent
    if (query.parentId !== undefined && gameObject.parentId !== query.parentId) {
      return false;
    }

    return true;
  }

  private indexTag(gameObjectId: string, tag: GameObjectTag): void {
    if (!this.tagIndex.has(tag)) {
      this.tagIndex.set(tag, new Set());
    }
    this.tagIndex.get(tag)!.add(gameObjectId);
  }

  private unindexTag(gameObjectId: string, tag: GameObjectTag): void {
    this.tagIndex.get(tag)?.delete(gameObjectId);
  }

  private watchTagChanges(gameObject: GameObject): void {
    // Override addTag/removeTag to update index
    const originalAddTag = gameObject.addTag.bind(gameObject);
    const originalRemoveTag = gameObject.removeTag.bind(gameObject);

    gameObject.addTag = (tag: GameObjectTag) => {
      originalAddTag(tag);
      this.indexTag(gameObject.id, tag);
    };

    gameObject.removeTag = (tag: GameObjectTag) => {
      originalRemoveTag(tag);
      this.unindexTag(gameObject.id, tag);
    };
  }

  // === CONFIGURATION ===

  /**
   * Set the fixed timestep for physics updates
   */
  setFixedTimestep(timestep: number): void {
    this.fixedTimestep = Math.max(1 / 120, Math.min(timestep, 1 / 30));
  }

  /**
   * Get the current fixed timestep
   */
  getFixedTimestep(): number {
    return this.fixedTimestep;
  }

  // === UTILITY ===

  /**
   * Get the running state
   */
  get isRunning(): boolean {
    return this.running;
  }

  /**
   * Get the paused state
   */
  get isPaused(): boolean {
    return this.paused;
  }

  /**
   * Debug: Print all GameObjects
   */
  debugPrint(): void {
    console.log('=== GameObjectManager ===');
    console.log(`Total GameObjects: ${this.gameObjects.size}`);
    console.log(`Running: ${this.running}, Paused: ${this.paused}`);
    console.log('');

    this.getRoots().forEach((root) => {
      this.printGameObject(root as GameObject, 0);
    });

    console.log('=========================');
  }

  private printGameObject(gameObject: GameObject, depth: number): void {
    const indent = '  '.repeat(depth);
    const components = gameObject.components.map((c) => c.type).join(', ');
    const tags = Array.from(gameObject.tags).join(', ');

    console.log(
      `${indent}${gameObject.name} [${components}] tags:[${tags}] enabled:${gameObject.enabled}`
    );

    for (const childId of gameObject.childIds) {
      const child = this.gameObjects.get(childId);
      if (child) {
        this.printGameObject(child, depth + 1);
      }
    }
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

let gameObjectManagerInstance: GameObjectManager | null = null;

/**
 * Get the global GameObjectManager instance
 */
export function getGameObjectManager(): GameObjectManager {
  if (!gameObjectManagerInstance) {
    gameObjectManagerInstance = new GameObjectManager();
  }
  return gameObjectManagerInstance;
}

/**
 * Reset the global GameObjectManager instance (useful for testing)
 */
export function resetGameObjectManager(): void {
  gameObjectManagerInstance?.clear();
  gameObjectManagerInstance = null;
}

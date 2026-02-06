/**
 * StickerNest - Map Entity System
 *
 * Manages entities (characters, objects, decorations) on the map.
 * Provides CRUD operations, pathfinding, collision detection, and animation.
 *
 * Features:
 * - Entity spawn/despawn with lifecycle events
 * - Movement with pathfinding (A* algorithm)
 * - Collision detection
 * - Sprite animations
 * - Entity queries (by position, type, tag)
 * - Integration with SpatialEventBus
 * - Integration with MapCameraService (for following)
 */

import type {
  MapEntity,
  MapEntityType,
  MapEntityTemplate,
  FacingDirection,
  EntityAnimation,
  EntitySpawnEvent,
  EntityDespawnEvent,
  EntityMoveEvent,
} from '../types/mapLayer';
import type { GridCoord } from '../types/spatial';
import { createGridService, type IGridService } from './GridService';
import { getSpatialEventBus, SpatialEventBus } from './SpatialEventBus';
import { getMapCameraService, MapCameraService } from './MapCameraService';

// ============================================================================
// Types
// ============================================================================

interface MovementState {
  entityId: string;
  path: Array<GridCoord & { elevation: number }>;
  currentIndex: number;
  speed: number; // Tiles per second
  startTime: number;
  lastPosition: GridCoord & { elevation: number };
  resolve: () => void;
  reject: (error: Error) => void;
}

interface AnimationState {
  entityId: string;
  animation: EntityAnimation;
  currentFrame: number;
  lastFrameTime: number;
}

type EntityChangeCallback = (entities: Map<string, MapEntity>) => void;

// ============================================================================
// A* Pathfinding
// ============================================================================

interface PathNode {
  col: number;
  row: number;
  elevation: number;
  g: number; // Cost from start
  h: number; // Heuristic (estimated cost to end)
  f: number; // Total cost (g + h)
  parent: PathNode | null;
}

function manhattanDistance(a: GridCoord, b: GridCoord): number {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

function nodeKey(col: number, row: number, elevation: number): string {
  return `${col},${row},${elevation}`;
}

// ============================================================================
// Map Entity System
// ============================================================================

export class MapEntitySystem {
  private entities: Map<string, MapEntity> = new Map();
  private gridService: IGridService;
  private elevationHeight: number = 16;
  private eventBus: SpatialEventBus;
  private cameraService: MapCameraService;

  // Spatial index for quick lookups
  private positionIndex: Map<string, Set<string>> = new Map(); // "col,row,elev" -> entityIds

  // Movement tracking
  private activeMovements: Map<string, MovementState> = new Map();
  private movementFrameId: number | null = null;

  // Animation tracking
  private activeAnimations: Map<string, AnimationState> = new Map();
  private animationFrameId: number | null = null;

  // Collision data (provided externally, e.g., from tilemap)
  private walkableChecker: ((col: number, row: number, elevation: number) => boolean) | null = null;

  // Subscribers
  private subscribers: Set<EntityChangeCallback> = new Set();

  // Templates
  private templates: Map<string, MapEntityTemplate> = new Map();

  constructor(
    gridService?: IGridService,
    eventBus?: SpatialEventBus,
    cameraService?: MapCameraService,
    elevationHeight?: number
  ) {
    this.gridService = gridService || createGridService();
    this.eventBus = eventBus || getSpatialEventBus();
    this.cameraService = cameraService || getMapCameraService();
    this.elevationHeight = elevationHeight ?? 16;
  }

  /**
   * Set the elevation height (pixels per elevation unit)
   */
  setElevationHeight(height: number): void {
    this.elevationHeight = height;
  }

  // ============================================================================
  // State Access
  // ============================================================================

  /**
   * Get all entities
   */
  getEntities(): Map<string, MapEntity> {
    return new Map(this.entities);
  }

  /**
   * Get entity by ID
   */
  getEntity(id: string): MapEntity | null {
    return this.entities.get(id) || null;
  }

  /**
   * Subscribe to entity changes
   */
  subscribe(callback: EntityChangeCallback): () => void {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  /**
   * Notify subscribers
   */
  private notifySubscribers(): void {
    const entitiesCopy = this.getEntities();
    this.subscribers.forEach(cb => {
      try {
        cb(entitiesCopy);
      } catch (error) {
        console.error('[MapEntitySystem] Subscriber error:', error);
      }
    });
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  /**
   * Set the walkability checker function
   */
  setWalkableChecker(
    checker: (col: number, row: number, elevation: number) => boolean
  ): void {
    this.walkableChecker = checker;
  }

  /**
   * Register an entity template
   */
  registerTemplate(id: string, template: MapEntityTemplate): void {
    this.templates.set(id, template);
  }

  /**
   * Get a template by ID
   */
  getTemplate(id: string): MapEntityTemplate | null {
    return this.templates.get(id) || null;
  }

  // ============================================================================
  // Entity CRUD
  // ============================================================================

  /**
   * Spawn a new entity
   */
  spawn(entity: MapEntity): string {
    // Generate ID if not provided
    if (!entity.id) {
      entity = {
        ...entity,
        id: `entity_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`,
      };
    }

    // Add to entities
    this.entities.set(entity.id, entity);

    // Update spatial index
    this.addToPositionIndex(entity);

    // Update camera service
    const worldPos = this.gridService.gridToWorldWithElevation(
      entity.position,
      entity.position.elevation,
      this.elevationHeight
    );
    this.cameraService.updateEntityPosition(entity.id, worldPos);

    // Emit event
    this.eventBus.emit<EntitySpawnEvent>({
      type: 'entity:spawn',
      scope: 'entity',
      payload: { entity },
      gridPosition: entity.position,
      timestamp: Date.now(),
    });

    this.notifySubscribers();
    return entity.id;
  }

  /**
   * Spawn entity from a template
   */
  spawnFromTemplate(
    templateId: string,
    position: GridCoord & { elevation: number },
    overrides?: Partial<MapEntity>
  ): string | null {
    const template = this.templates.get(templateId);
    if (!template) {
      console.warn(`[MapEntitySystem] Template not found: ${templateId}`);
      return null;
    }

    const entity: MapEntity = {
      id: `entity_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`,
      type: template.type,
      name: template.name,
      position,
      offset: { x: 0, y: 0 },
      facing: 'south',
      sprite: {
        ...template.sprite,
        currentAnimation: undefined,
      },
      collision: template.collision,
      zIndex: null,
      visible: true,
      interactive: true,
      data: { ...template.defaultData },
      tags: [...(template.tags || [])],
      ...overrides,
    };

    return this.spawn(entity);
  }

  /**
   * Despawn an entity
   */
  despawn(entityId: string, reason: 'removed' | 'destroyed' | 'teleported' = 'removed'): void {
    const entity = this.entities.get(entityId);
    if (!entity) return;

    // Stop any active movement
    this.cancelMovement(entityId);

    // Stop any active animation
    this.stopAnimation(entityId);

    // Remove from spatial index
    this.removeFromPositionIndex(entity);

    // Remove from camera service
    this.cameraService.removeEntityPosition(entityId);

    // Remove from entities
    this.entities.delete(entityId);

    // Emit event
    this.eventBus.emit<EntityDespawnEvent>({
      type: 'entity:despawn',
      scope: 'entity',
      payload: { entityId, reason },
      gridPosition: entity.position,
      timestamp: Date.now(),
    });

    this.notifySubscribers();
  }

  /**
   * Update entity properties
   */
  update(entityId: string, updates: Partial<MapEntity>): void {
    const entity = this.entities.get(entityId);
    if (!entity) return;

    // Handle position change
    if (updates.position) {
      this.removeFromPositionIndex(entity);
    }

    // Apply updates
    const updated = { ...entity, ...updates };
    this.entities.set(entityId, updated);

    // Update spatial index if position changed
    if (updates.position) {
      this.addToPositionIndex(updated);

      // Update camera service
      const worldPos = this.gridService.gridToWorldWithElevation(
        updated.position,
        updated.position.elevation,
        this.elevationHeight
      );
      this.cameraService.updateEntityPosition(entityId, worldPos);
    }

    this.notifySubscribers();
  }

  // ============================================================================
  // Spatial Index
  // ============================================================================

  private positionKey(pos: GridCoord & { elevation: number }): string {
    return `${pos.col},${pos.row},${pos.elevation}`;
  }

  private addToPositionIndex(entity: MapEntity): void {
    const key = this.positionKey(entity.position);
    if (!this.positionIndex.has(key)) {
      this.positionIndex.set(key, new Set());
    }
    this.positionIndex.get(key)!.add(entity.id);
  }

  private removeFromPositionIndex(entity: MapEntity): void {
    const key = this.positionKey(entity.position);
    this.positionIndex.get(key)?.delete(entity.id);
  }

  // ============================================================================
  // Entity Queries
  // ============================================================================

  /**
   * Get entities at a specific position
   */
  getEntitiesAt(col: number, row: number, elevation?: number): MapEntity[] {
    const results: MapEntity[] = [];

    if (elevation !== undefined) {
      const key = `${col},${row},${elevation}`;
      const ids = this.positionIndex.get(key);
      if (ids) {
        for (const id of ids) {
          const entity = this.entities.get(id);
          if (entity) results.push(entity);
        }
      }
    } else {
      // Search all elevations
      for (const [key, ids] of this.positionIndex) {
        const [c, r] = key.split(',').map(Number);
        if (c === col && r === row) {
          for (const id of ids) {
            const entity = this.entities.get(id);
            if (entity) results.push(entity);
          }
        }
      }
    }

    return results;
  }

  /**
   * Get entities in a region
   */
  getEntitiesInRegion(
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number
  ): MapEntity[] {
    const results: MapEntity[] = [];

    for (const entity of this.entities.values()) {
      const { col, row } = entity.position;
      if (col >= startCol && col <= endCol && row >= startRow && row <= endRow) {
        results.push(entity);
      }
    }

    return results;
  }

  /**
   * Get entities by type
   */
  getEntitiesByType(type: MapEntityType): MapEntity[] {
    return Array.from(this.entities.values()).filter(e => e.type === type);
  }

  /**
   * Get entities by tag
   */
  getEntitiesByTag(tag: string): MapEntity[] {
    return Array.from(this.entities.values()).filter(e => e.tags.includes(tag));
  }

  /**
   * Get entities owned by a widget
   */
  getEntitiesByOwner(widgetId: string): MapEntity[] {
    return Array.from(this.entities.values()).filter(e => e.ownerWidgetId === widgetId);
  }

  // ============================================================================
  // Movement
  // ============================================================================

  /**
   * Move entity to position instantly
   */
  moveTo(entityId: string, to: GridCoord & { elevation: number }): void {
    const entity = this.entities.get(entityId);
    if (!entity) return;

    const from = entity.position;

    this.update(entityId, { position: to, offset: { x: 0, y: 0 } });

    // Emit event
    this.eventBus.emit<EntityMoveEvent>({
      type: 'entity:move',
      scope: 'entity',
      payload: { entityId, from, to },
      gridPosition: to,
      timestamp: Date.now(),
    });
  }

  /**
   * Move entity along a path (animated)
   */
  moveAlongPath(
    entityId: string,
    path: Array<GridCoord & { elevation: number }>,
    speed: number = 4 // Tiles per second
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const entity = this.entities.get(entityId);
      if (!entity) {
        reject(new Error('Entity not found'));
        return;
      }

      if (path.length === 0) {
        resolve();
        return;
      }

      // Cancel any existing movement
      this.cancelMovement(entityId);

      // Start movement
      this.activeMovements.set(entityId, {
        entityId,
        path,
        currentIndex: 0,
        speed,
        startTime: performance.now(),
        lastPosition: entity.position,
        resolve,
        reject,
      });

      // Start animation loop if not running
      if (!this.movementFrameId) {
        this.movementFrameId = requestAnimationFrame(this.updateMovements);
      }
    });
  }

  /**
   * Cancel entity movement
   */
  cancelMovement(entityId: string): void {
    const movement = this.activeMovements.get(entityId);
    if (movement) {
      movement.resolve();
      this.activeMovements.delete(entityId);
    }
  }

  /**
   * Update all active movements
   */
  private updateMovements = (): void => {
    const now = performance.now();
    const completedMovements: string[] = [];

    for (const [entityId, movement] of this.activeMovements) {
      const entity = this.entities.get(entityId);
      if (!entity) {
        completedMovements.push(entityId);
        continue;
      }

      const elapsed = (now - movement.startTime) / 1000;
      const tilesMoved = elapsed * movement.speed;

      // Calculate current position along path
      let currentIndex = Math.floor(tilesMoved);
      let fraction = tilesMoved - currentIndex;

      if (currentIndex >= movement.path.length) {
        // Movement complete
        const finalPos = movement.path[movement.path.length - 1];
        this.update(entityId, { position: finalPos, offset: { x: 0, y: 0 } });

        // Emit move event
        this.eventBus.emit<EntityMoveEvent>({
          type: 'entity:move',
          scope: 'entity',
          payload: {
            entityId,
            from: movement.lastPosition,
            to: finalPos,
            path: movement.path,
          },
          gridPosition: finalPos,
          timestamp: Date.now(),
        });

        completedMovements.push(entityId);
        movement.resolve();
        continue;
      }

      // Interpolate between tiles
      const currentTile = movement.path[currentIndex];
      const nextTile = movement.path[Math.min(currentIndex + 1, movement.path.length - 1)];

      // Update facing direction based on movement
      const facing = this.calculateFacing(currentTile, nextTile);

      // Calculate pixel offset for smooth movement
      const currentWorld = this.gridService.gridToWorld(currentTile);
      const nextWorld = this.gridService.gridToWorld(nextTile);

      const offsetX = (nextWorld.x - currentWorld.x) * fraction;
      const offsetY = (nextWorld.y - currentWorld.y) * fraction;

      this.update(entityId, {
        position: currentTile,
        offset: { x: offsetX, y: offsetY },
        facing,
      });
    }

    // Clean up completed movements
    for (const entityId of completedMovements) {
      this.activeMovements.delete(entityId);
    }

    // Continue loop if there are active movements
    if (this.activeMovements.size > 0) {
      this.movementFrameId = requestAnimationFrame(this.updateMovements);
    } else {
      this.movementFrameId = null;
    }
  };

  /**
   * Calculate facing direction based on movement
   */
  private calculateFacing(from: GridCoord, to: GridCoord): FacingDirection {
    const dx = to.col - from.col;
    const dy = to.row - from.row;

    if (dx === 0 && dy === 0) return 'south';

    // For isometric, directions are rotated 45 degrees
    if (dx > 0 && dy > 0) return 'southeast';
    if (dx > 0 && dy < 0) return 'northeast';
    if (dx < 0 && dy > 0) return 'southwest';
    if (dx < 0 && dy < 0) return 'northwest';
    if (dx > 0) return 'east';
    if (dx < 0) return 'west';
    if (dy > 0) return 'south';
    return 'north';
  }

  /**
   * Set entity facing direction
   */
  setFacing(entityId: string, facing: FacingDirection): void {
    this.update(entityId, { facing });
  }

  // ============================================================================
  // Pathfinding (A*)
  // ============================================================================

  /**
   * Find path between two positions
   */
  findPath(
    from: GridCoord & { elevation: number },
    to: GridCoord & { elevation: number },
    options?: {
      allowDiagonal?: boolean;
      maxCost?: number;
      avoidEntities?: boolean;
    }
  ): Array<GridCoord & { elevation: number }> | null {
    const allowDiagonal = options?.allowDiagonal ?? true;
    const maxCost = options?.maxCost ?? 1000;
    const avoidEntities = options?.avoidEntities ?? true;

    const openSet: PathNode[] = [];
    const closedSet = new Set<string>();

    const startNode: PathNode = {
      col: from.col,
      row: from.row,
      elevation: from.elevation,
      g: 0,
      h: manhattanDistance(from, to),
      f: 0,
      parent: null,
    };
    startNode.f = startNode.g + startNode.h;
    openSet.push(startNode);

    while (openSet.length > 0) {
      // Find node with lowest f cost
      openSet.sort((a, b) => a.f - b.f);
      const current = openSet.shift()!;

      // Check if reached goal
      if (current.col === to.col && current.row === to.row) {
        // Reconstruct path
        const path: Array<GridCoord & { elevation: number }> = [];
        let node: PathNode | null = current;
        while (node) {
          path.unshift({ col: node.col, row: node.row, elevation: node.elevation });
          node = node.parent;
        }
        return path;
      }

      const currentKey = nodeKey(current.col, current.row, current.elevation);
      closedSet.add(currentKey);

      // Get neighbors
      const neighbors = this.getNeighbors(current, allowDiagonal);

      for (const neighbor of neighbors) {
        const neighborKey = nodeKey(neighbor.col, neighbor.row, neighbor.elevation);

        if (closedSet.has(neighborKey)) continue;

        // Check walkability
        if (!this.isWalkable(neighbor.col, neighbor.row, neighbor.elevation, avoidEntities)) {
          continue;
        }

        const tentativeG = current.g + (allowDiagonal &&
          neighbor.col !== current.col && neighbor.row !== current.row ? 1.414 : 1);

        if (tentativeG > maxCost) continue;

        const existing = openSet.find(
          n => n.col === neighbor.col && n.row === neighbor.row && n.elevation === neighbor.elevation
        );

        if (existing) {
          if (tentativeG < existing.g) {
            existing.g = tentativeG;
            existing.f = existing.g + existing.h;
            existing.parent = current;
          }
        } else {
          const h = manhattanDistance(neighbor, to);
          openSet.push({
            col: neighbor.col,
            row: neighbor.row,
            elevation: neighbor.elevation,
            g: tentativeG,
            h,
            f: tentativeG + h,
            parent: current,
          });
        }
      }
    }

    // No path found
    return null;
  }

  /**
   * Get neighboring positions
   */
  private getNeighbors(
    pos: GridCoord & { elevation: number },
    allowDiagonal: boolean
  ): Array<GridCoord & { elevation: number }> {
    const neighbors: Array<GridCoord & { elevation: number }> = [
      { col: pos.col + 1, row: pos.row, elevation: pos.elevation },
      { col: pos.col - 1, row: pos.row, elevation: pos.elevation },
      { col: pos.col, row: pos.row + 1, elevation: pos.elevation },
      { col: pos.col, row: pos.row - 1, elevation: pos.elevation },
    ];

    if (allowDiagonal) {
      neighbors.push(
        { col: pos.col + 1, row: pos.row + 1, elevation: pos.elevation },
        { col: pos.col + 1, row: pos.row - 1, elevation: pos.elevation },
        { col: pos.col - 1, row: pos.row + 1, elevation: pos.elevation },
        { col: pos.col - 1, row: pos.row - 1, elevation: pos.elevation }
      );
    }

    return neighbors;
  }

  /**
   * Check if a position is walkable
   */
  isWalkable(col: number, row: number, elevation: number, checkEntities: boolean = true): boolean {
    // Check external walkability (tilemap)
    if (this.walkableChecker && !this.walkableChecker(col, row, elevation)) {
      return false;
    }

    // Check entity collisions
    if (checkEntities) {
      const entities = this.getEntitiesAt(col, row, elevation);
      for (const entity of entities) {
        if (entity.collision.type === 'solid') {
          return false;
        }
      }
    }

    return true;
  }

  // ============================================================================
  // Animation
  // ============================================================================

  /**
   * Play an animation on an entity
   */
  playAnimation(entityId: string, animationName: string): void {
    const entity = this.entities.get(entityId);
    if (!entity) return;

    const animation = entity.sprite.animations[animationName];
    if (!animation) {
      console.warn(`[MapEntitySystem] Animation not found: ${animationName}`);
      return;
    }

    // Stop current animation
    this.stopAnimation(entityId);

    // Start new animation
    this.activeAnimations.set(entityId, {
      entityId,
      animation: { ...animation, name: animationName },
      currentFrame: 0,
      lastFrameTime: performance.now(),
    });

    // Update sprite
    this.update(entityId, {
      sprite: {
        ...entity.sprite,
        currentAnimation: animation,
        frameIndex: animation.frames[0],
      },
    });

    // Start animation loop if not running
    if (!this.animationFrameId) {
      this.animationFrameId = requestAnimationFrame(this.updateAnimations);
    }
  }

  /**
   * Stop animation on an entity
   */
  stopAnimation(entityId: string): void {
    this.activeAnimations.delete(entityId);

    const entity = this.entities.get(entityId);
    if (entity) {
      this.update(entityId, {
        sprite: {
          ...entity.sprite,
          currentAnimation: undefined,
        },
      });
    }
  }

  /**
   * Update all active animations
   */
  private updateAnimations = (): void => {
    const now = performance.now();
    const completedAnimations: string[] = [];

    for (const [entityId, state] of this.activeAnimations) {
      const entity = this.entities.get(entityId);
      if (!entity) {
        completedAnimations.push(entityId);
        continue;
      }

      const elapsed = now - state.lastFrameTime;
      if (elapsed >= state.animation.frameDuration) {
        state.lastFrameTime = now;
        state.currentFrame++;

        if (state.currentFrame >= state.animation.frames.length) {
          if (state.animation.loop) {
            state.currentFrame = 0;
          } else {
            // Animation complete
            completedAnimations.push(entityId);
            state.animation.onComplete?.();
            continue;
          }
        }

        // Update frame
        const frameIndex = state.animation.frames[state.currentFrame];
        this.update(entityId, {
          sprite: {
            ...entity.sprite,
            frameIndex,
          },
        });
      }
    }

    // Clean up completed animations
    for (const entityId of completedAnimations) {
      this.stopAnimation(entityId);
    }

    // Continue loop if there are active animations
    if (this.activeAnimations.size > 0) {
      this.animationFrameId = requestAnimationFrame(this.updateAnimations);
    } else {
      this.animationFrameId = null;
    }
  };

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clear all entities
   */
  clear(): void {
    // Cancel all movements
    for (const entityId of this.activeMovements.keys()) {
      this.cancelMovement(entityId);
    }

    // Stop all animations
    for (const entityId of this.activeAnimations.keys()) {
      this.stopAnimation(entityId);
    }

    this.entities.clear();
    this.positionIndex.clear();
    this.notifySubscribers();
  }

  /**
   * Destroy the system
   */
  destroy(): void {
    this.clear();
    this.subscribers.clear();
    this.templates.clear();

    if (this.movementFrameId) {
      cancelAnimationFrame(this.movementFrameId);
    }
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
    }
  }
}

// ============================================================================
// Factory
// ============================================================================

let entitySystemInstance: MapEntitySystem | null = null;

/**
 * Get or create the global MapEntitySystem instance
 */
export function getMapEntitySystem(): MapEntitySystem {
  if (!entitySystemInstance) {
    entitySystemInstance = new MapEntitySystem();
  }
  return entitySystemInstance;
}

/**
 * Create a new isolated MapEntitySystem
 */
export function createMapEntitySystem(
  gridService?: IGridService,
  eventBus?: SpatialEventBus,
  cameraService?: MapCameraService,
  elevationHeight?: number
): MapEntitySystem {
  return new MapEntitySystem(gridService, eventBus, cameraService, elevationHeight);
}

export default MapEntitySystem;

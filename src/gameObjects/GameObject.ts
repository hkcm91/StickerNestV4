/**
 * StickerNest - GameObject Class
 *
 * The unified spatial object that solves the component composition problem.
 *
 * KEY INSIGHT: A GameObject owns ONE transform and can have MULTIPLE components.
 * This eliminates the need for manual position syncing between behaviors.
 *
 * BEFORE (manual syncing):
 *   enemyWidget       position(100,200)
 *   enemyPhysics      position(100,200)  <- DUPLICATE!
 *   enemyEntity       (no position)
 *   Pipeline: enemyPhysics.moved → enemyWidget.setPosition
 *
 * AFTER (unified):
 *   enemy = new GameObject({ transform: { position: { x: 100, y: 200 } } })
 *   enemy.addComponent(new WidgetComponent({ widgetDefId: 'GoblinSprite' }))
 *   enemy.addComponent(new PhysicsComponent({ mass: 1 }))
 *   enemy.addComponent(new EnemyAI({ aggroRange: 10 }))
 *   // ONE object, ONE position, all components share it!
 *
 * @module GameObject
 * @version 1.0.0
 */

import { v4 as uuidv4 } from 'uuid';
import type {
  IGameObject,
  IComponent,
  GameObjectConfig,
  GameObjectTag,
} from '../types/gameObject';
import type { Transform, Transform2D, Transform3D } from '../types/transform';
import {
  createDefaultTransform2D,
  createDefaultTransform3D,
  isTransform3D,
} from '../types/transform';
import { getTransformService } from '../services/TransformService';
import { Component } from './Component';
import { eventBus } from '../runtime/EventBus';

// ============================================================================
// GAMEOBJECT CLASS
// ============================================================================

/**
 * GameObject - A unified spatial object with component composition
 *
 * GameObjects represent entities in the scene with:
 * - A single transform (position, rotation, scale)
 * - Multiple components (behaviors)
 * - Tags for categorization and querying
 * - Parent-child hierarchy
 *
 * @example
 * ```typescript
 * // Create a player character
 * const player = new GameObject({
 *   name: 'Player',
 *   transform: { position: { x: 0, y: 0 } },
 *   tags: ['player', 'entity']
 * });
 *
 * // Add components
 * player.addComponent(new SpriteComponent({ sprite: 'player.png' }));
 * player.addComponent(new PhysicsComponent({ mass: 1 }));
 * player.addComponent(new PlayerController());
 *
 * // Start the GameObject (activates all components)
 * await player.start();
 * ```
 */
export class GameObject implements IGameObject {
  /** Unique identifier */
  public readonly id: string;

  /** Display name */
  public name: string;

  /** Whether this GameObject is active */
  private _enabled: boolean = true;

  /** Layer for grouping (rendering, physics) */
  public layer: number = 0;

  /** Tags for categorization */
  private _tags: Set<GameObjectTag> = new Set();

  /** Arbitrary metadata */
  public metadata: Record<string, unknown> = {};

  /** Attached components */
  private _components: IComponent[] = [];

  /** Whether the GameObject has been started */
  private _started: boolean = false;

  /** Whether the GameObject has been destroyed */
  private _destroyed: boolean = false;

  /** Transform service reference */
  private transformService = getTransformService();

  /** Unsubscribe function for transform events */
  private unsubscribeTransform: (() => void) | null = null;

  /** Unsubscribe function for hierarchy events */
  private unsubscribeHierarchy: (() => void) | null = null;

  constructor(config?: GameObjectConfig) {
    this.id = config?.id ?? uuidv4();
    this.name = config?.name ?? `GameObject_${this.id.slice(0, 8)}`;
    this._enabled = config?.enabled ?? true;
    this.layer = config?.layer ?? 0;
    this.metadata = config?.metadata ?? {};

    // Initialize tags
    if (config?.tags) {
      config.tags.forEach((tag) => this._tags.add(tag));
    }

    // Initialize transform
    const initialTransform = this.buildInitialTransform(config?.transform);
    this.transformService.register(this.id, config?.parentId ?? null, initialTransform);

    // Subscribe to transform changes
    this.setupTransformListeners();
  }

  // === GETTERS / SETTERS ===

  get enabled(): boolean {
    return this._enabled;
  }

  set enabled(value: boolean) {
    if (this._enabled === value) return;
    this._enabled = value;

    // Notify components
    this._components.forEach((component) => {
      if (value) {
        (component as Component).onResume?.();
      } else {
        (component as Component).onPause?.();
      }
    });

    eventBus.emitSimple('gameObject:enabled', { gameObjectId: this.id, enabled: value });
  }

  get tags(): ReadonlySet<GameObjectTag> {
    return this._tags;
  }

  get components(): readonly IComponent[] {
    return this._components;
  }

  // === TRANSFORM ACCESS ===

  get localTransform(): Transform {
    return this.transformService.getLocalTransform(this.id) ?? createDefaultTransform2D();
  }

  get worldTransform(): Transform {
    return this.transformService.getWorldTransform(this.id) ?? createDefaultTransform2D();
  }

  // === HIERARCHY ===

  get parentId(): string | null {
    return this.transformService.getParent(this.id);
  }

  get childIds(): readonly string[] {
    return this.transformService.getChildren(this.id);
  }

  // === TRANSFORM OPERATIONS ===

  setLocalPosition(x: number, y: number, z?: number): void {
    if (this._destroyed) return;

    if (z !== undefined) {
      this.transformService.setLocalTransform(this.id, {
        position: { x, y, z },
      });
    } else {
      this.transformService.setLocalTransform(this.id, {
        position: { x, y },
      });
    }
  }

  setWorldPosition(x: number, y: number, z?: number): void {
    if (this._destroyed) return;

    const current = this.worldTransform;
    if (isTransform3D(current)) {
      this.transformService.setWorldTransform(this.id, {
        ...current,
        position: { x, y, z: z ?? current.position.z },
      });
    } else {
      this.transformService.setWorldTransform(this.id, {
        ...current,
        position: { x, y },
      } as Transform2D);
    }
  }

  setLocalRotation(rotation: number | { x: number; y: number; z: number }): void {
    if (this._destroyed) return;

    this.transformService.setLocalTransform(this.id, {
      rotation,
    } as Partial<Transform>);
  }

  setLocalScale(x: number, y: number, z?: number): void {
    if (this._destroyed) return;

    if (z !== undefined) {
      this.transformService.setLocalTransform(this.id, {
        scale: { x, y, z },
      });
    } else {
      this.transformService.setLocalTransform(this.id, {
        scale: { x, y },
      });
    }
  }

  setParent(parent: IGameObject | string | null): void {
    if (this._destroyed) return;

    const parentId = typeof parent === 'string' ? parent : parent?.id ?? null;
    this.transformService.setParent(this.id, parentId);
  }

  // === COMPONENT MANAGEMENT ===

  addComponent<T extends IComponent>(component: T): T {
    if (this._destroyed) {
      throw new Error(
        `[GameObject] Cannot add component to destroyed GameObject: ${this.id}`
      );
    }

    // Check for duplicate component of same type
    const existing = this._components.find((c) => c.type === component.type);
    if (existing) {
      console.warn(
        `[GameObject] ${this.name} already has component of type ${component.type}. ` +
          `Use getComponent() to access it or remove it first.`
      );
    }

    // Attach component
    this._components.push(component);
    component.gameObject = this;

    // Call internal attach
    if (component instanceof Component) {
      component._attach(this);
    } else if (component.onAttach) {
      component.onAttach(this);
    }

    // If already started, start this component too
    if (this._started && this._enabled) {
      this.startComponent(component);
    }

    eventBus.emitSimple('gameObject:componentAdded', {
      gameObject: this,
      component,
    });

    return component;
  }

  removeComponent(componentOrId: IComponent | string): boolean {
    if (this._destroyed) return false;

    const id = typeof componentOrId === 'string' ? componentOrId : componentOrId.id;
    const index = this._components.findIndex((c) => c.id === id);

    if (index === -1) return false;

    const component = this._components[index];
    this._components.splice(index, 1);

    // Detach and destroy
    if (component instanceof Component) {
      component._stop();
      component._detach();
      component._destroy();
    } else {
      component.stop?.();
      component.onDetach?.();
      component.destroy?.();
    }

    eventBus.emitSimple('gameObject:componentRemoved', {
      gameObject: this,
      componentId: id,
      componentType: component.type,
    });

    return true;
  }

  getComponent<T extends IComponent>(type: string): T | null {
    return (this._components.find((c) => c.type === type) as T) ?? null;
  }

  getComponents<T extends IComponent>(type: string): T[] {
    return this._components.filter((c) => c.type === type) as T[];
  }

  hasComponent(type: string): boolean {
    return this._components.some((c) => c.type === type);
  }

  // === TAG MANAGEMENT ===

  addTag(tag: GameObjectTag): void {
    this._tags.add(tag);
  }

  removeTag(tag: GameObjectTag): void {
    this._tags.delete(tag);
  }

  hasTag(tag: GameObjectTag): boolean {
    return this._tags.has(tag);
  }

  // === LIFECYCLE ===

  async start(): Promise<void> {
    if (this._destroyed || this._started) return;

    this._started = true;

    // Start all components
    const startPromises = this._components.map((c) => this.startComponent(c));
    await Promise.all(startPromises);

    eventBus.emitSimple('gameObject:started', { gameObjectId: this.id });
  }

  async stop(): Promise<void> {
    if (this._destroyed || !this._started) return;

    // Stop all components
    const stopPromises = this._components.map((c) => this.stopComponent(c));
    await Promise.all(stopPromises);

    this._started = false;
    eventBus.emitSimple('gameObject:stopped', { gameObjectId: this.id });
  }

  destroy(): void {
    if (this._destroyed) return;

    this._destroyed = true;

    // Stop and destroy all components
    this._components.forEach((component) => {
      if (component instanceof Component) {
        component._stop();
        component._destroy();
      } else {
        component.stop?.();
        component.destroy?.();
      }
    });
    this._components = [];

    // Unsubscribe from events
    this.unsubscribeTransform?.();
    this.unsubscribeHierarchy?.();

    // Unregister from transform service
    this.transformService.unregister(this.id, true);

    // Clear tags and metadata
    this._tags.clear();
    this.metadata = {};

    eventBus.emitSimple('gameObject:destroyed', {
      gameObjectId: this.id,
      name: this.name,
    });
  }

  // === UPDATE METHODS (called by GameObjectManager) ===

  /**
   * Update all components (called every frame)
   * @internal
   */
  _update(deltaTime: number): void {
    if (!this._enabled || this._destroyed) return;

    for (const component of this._components) {
      if (component.enabled && component.lifecycle === 'running') {
        try {
          component.update?.(deltaTime);
        } catch (error) {
          console.error(
            `[GameObject] Error in ${component.type}.update():`,
            error
          );
        }
      }
    }
  }

  /**
   * Fixed update all components (called at fixed intervals)
   * @internal
   */
  _fixedUpdate(fixedDeltaTime: number): void {
    if (!this._enabled || this._destroyed) return;

    for (const component of this._components) {
      if (component.enabled && component.lifecycle === 'running') {
        try {
          component.fixedUpdate?.(fixedDeltaTime);
        } catch (error) {
          console.error(
            `[GameObject] Error in ${component.type}.fixedUpdate():`,
            error
          );
        }
      }
    }
  }

  /**
   * Late update all components (called after all updates)
   * @internal
   */
  _lateUpdate(deltaTime: number): void {
    if (!this._enabled || this._destroyed) return;

    for (const component of this._components) {
      if (component.enabled && component.lifecycle === 'running') {
        try {
          component.lateUpdate?.(deltaTime);
        } catch (error) {
          console.error(
            `[GameObject] Error in ${component.type}.lateUpdate():`,
            error
          );
        }
      }
    }
  }

  // === PRIVATE HELPERS ===

  private buildInitialTransform(
    partial?: Partial<Transform2D> | Partial<Transform3D>
  ): Transform {
    if (!partial) {
      return createDefaultTransform2D();
    }

    // Check if it's a 3D transform
    if (partial.position && 'z' in partial.position) {
      const base = createDefaultTransform3D();
      return {
        position: { ...base.position, ...partial.position },
        rotation:
          typeof partial.rotation === 'object'
            ? { ...base.rotation, ...partial.rotation }
            : base.rotation,
        scale: partial.scale ? { ...base.scale, ...partial.scale } : base.scale,
      };
    }

    // 2D transform
    const base = createDefaultTransform2D();
    return {
      position: { ...base.position, ...(partial.position as any) },
      rotation:
        typeof partial.rotation === 'number' ? partial.rotation : base.rotation,
      scale: partial.scale ? { ...base.scale, ...(partial.scale as any) } : base.scale,
    };
  }

  private setupTransformListeners(): void {
    // Subscribe to transform changes
    this.unsubscribeTransform = this.transformService.onTransformChange(
      this.id,
      (event) => {
        // Notify all components
        this._components.forEach((component) => {
          if (component instanceof Component) {
            component._notifyTransformChanged(
              event.previousTransform,
              event.newTransform
            );
          } else {
            component.onTransformChanged?.(
              event.previousTransform,
              event.newTransform
            );
          }
        });
      }
    );

    // Subscribe to hierarchy changes
    this.unsubscribeHierarchy = this.transformService.onHierarchyChange(
      (event) => {
        if (event.id !== this.id) return;

        // Notify all components
        this._components.forEach((component) => {
          if (component instanceof Component) {
            component._notifyHierarchyChanged(
              event.previousParentId,
              event.newParentId
            );
          } else {
            component.onHierarchyChanged?.(
              event.previousParentId,
              event.newParentId
            );
          }
        });
      }
    );
  }

  private async startComponent(component: IComponent): Promise<void> {
    if (!component.enabled) return;

    try {
      if (component instanceof Component) {
        await component._start();
      } else {
        await component.start?.();
      }
    } catch (error) {
      console.error(
        `[GameObject] Failed to start component ${component.type}:`,
        error
      );
    }
  }

  private async stopComponent(component: IComponent): Promise<void> {
    try {
      if (component instanceof Component) {
        await component._stop();
      } else {
        await component.stop?.();
      }
    } catch (error) {
      console.error(
        `[GameObject] Failed to stop component ${component.type}:`,
        error
      );
    }
  }

  // === UTILITY ===

  /**
   * Get a string representation of this GameObject
   */
  toString(): string {
    const componentTypes = this._components.map((c) => c.type).join(', ');
    return `GameObject(${this.name}, components: [${componentTypes}])`;
  }

  /**
   * Check if this GameObject is destroyed
   */
  get isDestroyed(): boolean {
    return this._destroyed;
  }

  /**
   * Check if this GameObject has been started
   */
  get isStarted(): boolean {
    return this._started;
  }
}

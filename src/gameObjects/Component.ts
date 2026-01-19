/**
 * StickerNest - Base Component Class
 *
 * Abstract base class for all components. Provides the foundation for
 * creating behaviors that can be attached to GameObjects.
 *
 * Components follow the Unity/Godot pattern:
 * - start() called once when component begins running
 * - update(deltaTime) called every frame
 * - fixedUpdate(fixedDeltaTime) called at fixed intervals for physics
 * - destroy() called when component is removed
 *
 * @module Component
 * @version 1.0.0
 */

import { v4 as uuidv4 } from 'uuid';
import type {
  IComponent,
  IGameObject,
  ComponentLifecycle,
  ComponentMetadata,
  ComponentConstructor,
} from '../types/gameObject';
import type { Transform } from '../types/transform';

// ============================================================================
// BASE COMPONENT CLASS
// ============================================================================

/**
 * Base Component class that all components should extend.
 *
 * @example
 * ```typescript
 * class HealthComponent extends Component {
 *   static override readonly TYPE = 'health';
 *
 *   public maxHealth = 100;
 *   public currentHealth = 100;
 *
 *   start() {
 *     console.log(`${this.gameObject?.name} has ${this.maxHealth} health`);
 *   }
 *
 *   takeDamage(amount: number) {
 *     this.currentHealth = Math.max(0, this.currentHealth - amount);
 *     if (this.currentHealth === 0) {
 *       this.gameObject?.destroy();
 *     }
 *   }
 * }
 * ```
 */
export abstract class Component implements IComponent {
  /** Component type identifier - override in subclasses */
  static readonly TYPE: string = 'component';

  /** Unique instance ID */
  public readonly id: string;

  /** Component type (from static TYPE) */
  public readonly type: string;

  /** Human-readable name */
  public name: string;

  /** Current lifecycle state */
  private _lifecycle: ComponentLifecycle = 'created';

  /** Reference to owning GameObject */
  private _gameObject: IGameObject | null = null;

  /** Whether this component is enabled */
  private _enabled: boolean = true;

  constructor(name?: string) {
    this.id = uuidv4();
    this.type = (this.constructor as typeof Component).TYPE;
    this.name = name ?? this.type;
  }

  // === GETTERS / SETTERS ===

  get lifecycle(): ComponentLifecycle {
    return this._lifecycle;
  }

  get gameObject(): IGameObject | null {
    return this._gameObject;
  }

  set gameObject(value: IGameObject | null) {
    this._gameObject = value;
  }

  get enabled(): boolean {
    return this._enabled;
  }

  set enabled(value: boolean) {
    if (this._enabled === value) return;
    this._enabled = value;

    if (value && this._lifecycle === 'paused') {
      this.onResume?.();
      this._lifecycle = 'running';
    } else if (!value && this._lifecycle === 'running') {
      this.onPause?.();
      this._lifecycle = 'paused';
    }
  }

  // === TRANSFORM SHORTCUTS ===

  /** Get the GameObject's world transform */
  protected get transform(): Transform | null {
    return this._gameObject?.worldTransform ?? null;
  }

  /** Get the GameObject's local transform */
  protected get localTransform(): Transform | null {
    return this._gameObject?.localTransform ?? null;
  }

  // === INTERNAL LIFECYCLE MANAGEMENT ===

  /**
   * Internal: Called by GameObject when component is attached
   * @internal
   */
  _attach(gameObject: IGameObject): void {
    this._gameObject = gameObject;
    this.onAttach?.(gameObject);
  }

  /**
   * Internal: Called by GameObject when component is detached
   * @internal
   */
  _detach(): void {
    this.onDetach?.();
    this._gameObject = null;
  }

  /**
   * Internal: Called to start the component
   * @internal
   */
  async _start(): Promise<void> {
    if (this._lifecycle !== 'created') return;

    this._lifecycle = 'starting';
    try {
      await this.start?.();
      this._lifecycle = 'running';
    } catch (error) {
      console.error(`[Component] Error starting ${this.type}:`, error);
      this._lifecycle = 'stopped';
      throw error;
    }
  }

  /**
   * Internal: Called to stop the component
   * @internal
   */
  async _stop(): Promise<void> {
    if (this._lifecycle !== 'running' && this._lifecycle !== 'paused') return;

    this._lifecycle = 'stopping';
    try {
      await this.stop?.();
      this._lifecycle = 'stopped';
    } catch (error) {
      console.error(`[Component] Error stopping ${this.type}:`, error);
      this._lifecycle = 'stopped';
      throw error;
    }
  }

  /**
   * Internal: Called to destroy the component
   * @internal
   */
  _destroy(): void {
    if (this._lifecycle === 'destroyed') return;

    try {
      this.destroy?.();
    } catch (error) {
      console.error(`[Component] Error destroying ${this.type}:`, error);
    }

    this._lifecycle = 'destroyed';
    this._gameObject = null;
  }

  /**
   * Internal: Called when transform changes
   * @internal
   */
  _notifyTransformChanged(previous: Transform, current: Transform): void {
    if (!this._enabled || this._lifecycle !== 'running') return;
    this.onTransformChanged?.(previous, current);
  }

  /**
   * Internal: Called when hierarchy changes
   * @internal
   */
  _notifyHierarchyChanged(
    previousParentId: string | null,
    newParentId: string | null
  ): void {
    if (!this._enabled || this._lifecycle !== 'running') return;
    this.onHierarchyChanged?.(previousParentId, newParentId);
  }

  // === LIFECYCLE METHODS (OVERRIDE IN SUBCLASSES) ===

  /** Called when component is attached to a GameObject */
  onAttach?(gameObject: IGameObject): void;

  /** Called when component is detached from a GameObject */
  onDetach?(): void;

  /** Called once when the component starts running */
  start?(): void | Promise<void>;

  /** Called every frame while running (deltaTime in seconds) */
  update?(deltaTime: number): void;

  /** Called at fixed intervals for physics (fixedDeltaTime in seconds) */
  fixedUpdate?(fixedDeltaTime: number): void;

  /** Called after all update() calls */
  lateUpdate?(deltaTime: number): void;

  /** Called when component is paused */
  onPause?(): void;

  /** Called when component is resumed */
  onResume?(): void;

  /** Called when component is stopped */
  stop?(): void | Promise<void>;

  /** Called when component is destroyed (cleanup) */
  destroy?(): void;

  /** Called when the GameObject's transform changes */
  onTransformChanged?(previousTransform: Transform, newTransform: Transform): void;

  /** Called when the GameObject is reparented */
  onHierarchyChanged?(
    previousParentId: string | null,
    newParentId: string | null
  ): void;
}

// ============================================================================
// COMPONENT REGISTRY
// ============================================================================

/**
 * Registry for component types.
 * Allows components to be registered and instantiated by type string.
 */
export class ComponentRegistry {
  private static instance: ComponentRegistry | null = null;
  private components: Map<string, ComponentMetadata> = new Map();

  private constructor() {}

  static getInstance(): ComponentRegistry {
    if (!ComponentRegistry.instance) {
      ComponentRegistry.instance = new ComponentRegistry();
    }
    return ComponentRegistry.instance;
  }

  /**
   * Register a component type
   */
  register(metadata: ComponentMetadata): void {
    if (this.components.has(metadata.type)) {
      console.warn(
        `[ComponentRegistry] Overwriting existing component type: ${metadata.type}`
      );
    }
    this.components.set(metadata.type, metadata);
  }

  /**
   * Unregister a component type
   */
  unregister(type: string): boolean {
    return this.components.delete(type);
  }

  /**
   * Get component metadata by type
   */
  get(type: string): ComponentMetadata | null {
    return this.components.get(type) ?? null;
  }

  /**
   * Check if a component type is registered
   */
  has(type: string): boolean {
    return this.components.has(type);
  }

  /**
   * Create a component instance by type
   */
  create<T extends IComponent>(
    type: string,
    ...args: any[]
  ): T | null {
    const metadata = this.components.get(type);
    if (!metadata) {
      console.warn(`[ComponentRegistry] Unknown component type: ${type}`);
      return null;
    }

    try {
      return new metadata.constructor(...args) as T;
    } catch (error) {
      console.error(
        `[ComponentRegistry] Failed to create component ${type}:`,
        error
      );
      return null;
    }
  }

  /**
   * Get all registered component types
   */
  getAll(): ComponentMetadata[] {
    return Array.from(this.components.values());
  }

  /**
   * Get component types by category
   */
  getByCategory(category: string): ComponentMetadata[] {
    return Array.from(this.components.values()).filter(
      (m) => m.category === category
    );
  }

  /**
   * Get all categories
   */
  getCategories(): string[] {
    const categories = new Set<string>();
    this.components.forEach((m) => categories.add(m.category));
    return Array.from(categories);
  }

  /**
   * Clear all registered components
   */
  clear(): void {
    this.components.clear();
  }
}

// ============================================================================
// DECORATOR FOR COMPONENT REGISTRATION
// ============================================================================

/**
 * Decorator to automatically register a component class
 *
 * @example
 * ```typescript
 * @RegisterComponent({
 *   type: 'health',
 *   displayName: 'Health',
 *   category: 'gameplay',
 *   description: 'Manages entity health and damage'
 * })
 * class HealthComponent extends Component { ... }
 * ```
 */
export function RegisterComponent(
  metadata: Omit<ComponentMetadata, 'constructor'>
) {
  return function <T extends ComponentConstructor>(constructor: T): T {
    ComponentRegistry.getInstance().register({
      ...metadata,
      constructor,
    });
    return constructor;
  };
}

// ============================================================================
// EXPORTS
// ============================================================================

/** Global component registry instance */
export const componentRegistry = ComponentRegistry.getInstance();

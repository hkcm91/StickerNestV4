/**
 * StickerNest - Unified Component System Types
 *
 * Core type definitions for the GameObject and Component system that enables
 * composable behaviors on spatial objects. This is the missing layer between
 * widgets (monolithic) and the transform hierarchy.
 *
 * KEY INSIGHT: GameObjects own a single Transform and have multiple Components attached.
 * Components share the same transform (no duplication/syncing needed).
 *
 * @module gameObject
 * @version 1.0.0
 */

import type { Transform, Transform2D, Transform3D } from './transform';

// ============================================================================
// COMPONENT TYPES
// ============================================================================

/**
 * Lifecycle state for components
 */
export type ComponentLifecycle =
  | 'created'     // Component created but not started
  | 'starting'    // Start() is being called
  | 'running'     // Component is active and receiving updates
  | 'paused'      // Component is paused (no updates)
  | 'stopping'    // Stop() is being called
  | 'stopped'     // Component has been stopped
  | 'destroyed';  // Component has been destroyed

/**
 * Core component interface - all components implement this
 */
export interface IComponent {
  /** Unique component instance ID */
  readonly id: string;

  /** Component type identifier (e.g., 'physics', 'widget', 'ai') */
  readonly type: string;

  /** Human-readable name */
  readonly name: string;

  /** Current lifecycle state */
  readonly lifecycle: ComponentLifecycle;

  /** Reference to owning GameObject (set when attached) */
  gameObject: IGameObject | null;

  /** Whether this component is enabled */
  enabled: boolean;

  // === LIFECYCLE METHODS ===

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

  // === TRANSFORM EVENTS ===

  /** Called when the GameObject's transform changes */
  onTransformChanged?(previousTransform: Transform, newTransform: Transform): void;

  /** Called when the GameObject is reparented */
  onHierarchyChanged?(previousParentId: string | null, newParentId: string | null): void;
}

/**
 * Constructor type for components
 */
export type ComponentConstructor<T extends IComponent = IComponent> = new (
  ...args: any[]
) => T;

/**
 * Component metadata for registration and discovery
 */
export interface ComponentMetadata {
  /** Component type identifier */
  type: string;

  /** Human-readable display name */
  displayName: string;

  /** Category for organization (e.g., 'physics', 'rendering', 'ai') */
  category: string;

  /** Description of what this component does */
  description: string;

  /** Required capabilities (for permission checking) */
  capabilities?: string[];

  /** Component constructor */
  constructor: ComponentConstructor;
}

// ============================================================================
// GAMEOBJECT TYPES
// ============================================================================

/**
 * Tags for categorizing and querying GameObjects
 */
export type GameObjectTag = string;

/**
 * GameObject configuration for creation
 */
export interface GameObjectConfig {
  /** Optional ID (auto-generated if not provided) */
  id?: string;

  /** Display name */
  name?: string;

  /** Initial transform */
  transform?: Partial<Transform2D> | Partial<Transform3D>;

  /** Parent GameObject ID */
  parentId?: string | null;

  /** Initial tags */
  tags?: GameObjectTag[];

  /** Initial enabled state */
  enabled?: boolean;

  /** Layer for rendering/physics grouping */
  layer?: number;

  /** Metadata for additional properties */
  metadata?: Record<string, unknown>;
}

/**
 * Core GameObject interface - a spatial object with components
 */
export interface IGameObject {
  /** Unique identifier */
  readonly id: string;

  /** Display name */
  name: string;

  /** Whether this GameObject is active */
  enabled: boolean;

  /** Layer for grouping (rendering, physics) */
  layer: number;

  /** Tags for categorization and queries */
  readonly tags: ReadonlySet<GameObjectTag>;

  /** Arbitrary metadata */
  metadata: Record<string, unknown>;

  // === TRANSFORM ACCESS ===

  /** Get local transform (relative to parent) */
  readonly localTransform: Transform;

  /** Get world transform (absolute position) */
  readonly worldTransform: Transform;

  // === HIERARCHY ===

  /** Parent GameObject ID */
  readonly parentId: string | null;

  /** Child GameObject IDs */
  readonly childIds: readonly string[];

  // === COMPONENT MANAGEMENT ===

  /** Get all attached components */
  readonly components: readonly IComponent[];

  /** Add a component to this GameObject */
  addComponent<T extends IComponent>(component: T): T;

  /** Remove a component from this GameObject */
  removeComponent(component: IComponent): boolean;
  removeComponent(componentId: string): boolean;

  /** Get a component by type */
  getComponent<T extends IComponent>(type: string): T | null;

  /** Get all components of a type */
  getComponents<T extends IComponent>(type: string): T[];

  /** Check if has a component of type */
  hasComponent(type: string): boolean;

  // === TAG MANAGEMENT ===

  /** Add a tag */
  addTag(tag: GameObjectTag): void;

  /** Remove a tag */
  removeTag(tag: GameObjectTag): void;

  /** Check if has a tag */
  hasTag(tag: GameObjectTag): boolean;

  // === TRANSFORM OPERATIONS ===

  /** Set local position */
  setLocalPosition(x: number, y: number, z?: number): void;

  /** Set world position */
  setWorldPosition(x: number, y: number, z?: number): void;

  /** Set local rotation */
  setLocalRotation(rotation: number | { x: number; y: number; z: number }): void;

  /** Set local scale */
  setLocalScale(x: number, y: number, z?: number): void;

  /** Set parent GameObject */
  setParent(parent: IGameObject | string | null): void;

  // === LIFECYCLE ===

  /** Start all components */
  start(): Promise<void>;

  /** Stop all components */
  stop(): Promise<void>;

  /** Destroy this GameObject and all components */
  destroy(): void;
}

// ============================================================================
// GAMEOBJECT MANAGER TYPES
// ============================================================================

/**
 * Query options for finding GameObjects
 */
export interface GameObjectQuery {
  /** Filter by tags (AND logic) */
  tags?: GameObjectTag[];

  /** Filter by any of these tags (OR logic) */
  anyTags?: GameObjectTag[];

  /** Filter by layer */
  layer?: number;

  /** Filter by name (partial match) */
  name?: string;

  /** Filter by enabled state */
  enabled?: boolean;

  /** Filter by having specific component types */
  hasComponents?: string[];

  /** Filter by parent ID */
  parentId?: string | null;

  /** Include descendants of matching objects */
  includeDescendants?: boolean;
}

/**
 * GameObjectManager interface - manages the scene graph of GameObjects
 */
export interface IGameObjectManager {
  /** Create a new GameObject */
  create(config?: GameObjectConfig): IGameObject;

  /** Get a GameObject by ID */
  get(id: string): IGameObject | null;

  /** Destroy a GameObject */
  destroy(id: string, cascade?: boolean): boolean;

  /** Find GameObjects matching query */
  find(query: GameObjectQuery): IGameObject[];

  /** Find first GameObject matching query */
  findFirst(query: GameObjectQuery): IGameObject | null;

  /** Find GameObjects by tag */
  findByTag(tag: GameObjectTag): IGameObject[];

  /** Find GameObjects by name */
  findByName(name: string): IGameObject[];

  /** Get all root GameObjects (no parent) */
  getRoots(): IGameObject[];

  /** Get all GameObjects */
  getAll(): IGameObject[];

  /** Get total count */
  getCount(): number;

  /** Start the update loop */
  start(): void;

  /** Stop the update loop */
  stop(): void;

  /** Pause updates */
  pause(): void;

  /** Resume updates */
  resume(): void;

  /** Manually trigger an update (deltaTime in seconds) */
  update(deltaTime: number): void;

  /** Clear all GameObjects */
  clear(): void;
}

// ============================================================================
// EVENT TYPES
// ============================================================================

/**
 * Event emitted when a GameObject is created
 */
export interface GameObjectCreatedEvent {
  gameObject: IGameObject;
}

/**
 * Event emitted when a GameObject is destroyed
 */
export interface GameObjectDestroyedEvent {
  gameObjectId: string;
  name: string;
}

/**
 * Event emitted when a component is added
 */
export interface ComponentAddedEvent {
  gameObject: IGameObject;
  component: IComponent;
}

/**
 * Event emitted when a component is removed
 */
export interface ComponentRemovedEvent {
  gameObject: IGameObject;
  componentId: string;
  componentType: string;
}

// ============================================================================
// UTILITY TYPES
// ============================================================================

/**
 * Type for component property serialization
 */
export interface SerializedComponent {
  id: string;
  type: string;
  enabled: boolean;
  properties: Record<string, unknown>;
}

/**
 * Type for GameObject serialization
 */
export interface SerializedGameObject {
  id: string;
  name: string;
  enabled: boolean;
  layer: number;
  tags: string[];
  metadata: Record<string, unknown>;
  localTransform: Transform;
  parentId: string | null;
  components: SerializedComponent[];
}

/**
 * Type for prefab definition
 */
export interface PrefabDefinition {
  id: string;
  name: string;
  description?: string;
  root: SerializedGameObject;
  children: SerializedGameObject[];
  parameters?: PrefabParameter[];
}

/**
 * Prefab parameter for customization
 */
export interface PrefabParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'color' | 'vector2' | 'vector3';
  default: unknown;
  target: string; // Path to property (e.g., "root.components.0.properties.speed")
  description?: string;
}

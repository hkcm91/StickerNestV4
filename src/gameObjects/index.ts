/**
 * StickerNest - GameObject System
 *
 * Unified component system for composable spatial objects.
 *
 * This module provides the missing layer between widgets (monolithic) and
 * pure data entities, enabling Unity/Godot-style component composition.
 *
 * @example
 * ```typescript
 * import {
 *   getGameObjectManager,
 *   GameObject,
 *   Component,
 *   PhysicsComponent,
 *   SpriteComponent
 * } from './gameObjects';
 *
 * // Get the manager
 * const manager = getGameObjectManager();
 *
 * // Create a game object with components
 * const enemy = manager.create({
 *   name: 'Goblin',
 *   transform: { position: { x: 100, y: 200 } },
 *   tags: ['enemy', 'monster']
 * });
 *
 * // Add components (behaviors)
 * enemy.addComponent(new SpriteComponent({ src: '/goblin.png' }));
 * enemy.addComponent(new PhysicsComponent({ mass: 1, gravityScale: 1 }));
 *
 * // Start the game loop
 * manager.start();
 *
 * // Query for enemies
 * const allEnemies = manager.findByTag('enemy');
 * ```
 *
 * @module gameObjects
 * @version 1.0.0
 */

// === CORE CLASSES ===
export { GameObject } from './GameObject';
export {
  Component,
  ComponentRegistry,
  componentRegistry,
  RegisterComponent,
} from './Component';
export {
  GameObjectManager,
  getGameObjectManager,
  resetGameObjectManager,
} from './GameObjectManager';

// === BUILT-IN COMPONENTS ===
export {
  WidgetComponent,
  SpriteComponent,
  TextComponent,
  type WidgetComponentConfig,
  type SpriteComponentConfig,
  type TextComponentConfig,
} from './components/WidgetComponent';

export {
  PhysicsComponent,
  RigidBodyComponent,
  type PhysicsComponentConfig,
  type PhysicsBodyType,
  type Vector2D,
  type CollisionEvent,
} from './components/PhysicsComponent';

// === TYPES ===
export type {
  IComponent,
  IGameObject,
  IGameObjectManager,
  ComponentLifecycle,
  ComponentMetadata,
  ComponentConstructor,
  GameObjectConfig,
  GameObjectQuery,
  GameObjectTag,
  GameObjectCreatedEvent,
  GameObjectDestroyedEvent,
  ComponentAddedEvent,
  ComponentRemovedEvent,
  SerializedComponent,
  SerializedGameObject,
  PrefabDefinition,
  PrefabParameter,
} from '../types/gameObject';

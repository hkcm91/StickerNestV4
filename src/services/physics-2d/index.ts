/**
 * StickerNest - 2D Physics Module
 *
 * Exports for the 2D physics engine system with scene-level physics configuration.
 *
 * Key concepts:
 * - Physics is OFF by default to save CPU
 * - Auto-enables when a widget with capabilities.physics = true is added
 * - Per-scene configuration for gravity, bounds, and debug options
 *
 * Usage:
 * ```typescript
 * import { physicsSceneBridge } from './services/physics-2d';
 *
 * // Initialize for a scene
 * physicsSceneBridge.initialize('my-scene');
 *
 * // Physics auto-enables when physics widgets are added
 * physicsSceneBridge.registerPhysicsWidget('widget-1', { physics: true });
 *
 * // Run physics step in your game loop
 * function gameLoop(deltaTime: number) {
 *   physicsSceneBridge.step(deltaTime); // Skips if disabled
 * }
 *
 * // Manual control
 * physicsSceneBridge.enablePhysics();
 * physicsSceneBridge.disablePhysics(true); // true = manual, prevents auto-enable
 * ```
 */

// Export singleton and default
export { physics2DEngine, default } from './Physics2DEngine';

// Export physics scene bridge for scene-level physics management
export {
  physicsSceneBridge,
  createPhysicsSceneBridge,
} from './PhysicsSceneBridge';

// Re-export types from the engine (which re-exports from types file)
export type {
  Vector2D,
  Rect,
  AABB,
  Circle,
  Polygon,
  CollisionShape,
  BodyType,
  BodyConfig,
  PhysicsBody,
  CollisionPair,
  RaycastHit,
  WorldConfig,
} from './Physics2DEngine';

// Export all types from the types file for direct access
export type {
  CollisionShapeType,
  CollisionEvent,
  Physics2DService,
} from '../../types/physics2d';

// Export scene physics types
export type {
  ScenePhysicsConfig,
  PhysicsCapabilities,
  ScenePhysicsEvents,
} from '../../types/scenePhysics';

export { DEFAULT_SCENE_PHYSICS_CONFIG } from '../../types/scenePhysics';

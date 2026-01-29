/**
 * StickerNest - 2D Physics Module
 *
 * Exports for the 2D physics engine system.
 */

// Export singleton and default
export { physics2DEngine, default } from './Physics2DEngine';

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

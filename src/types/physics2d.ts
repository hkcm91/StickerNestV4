/**
 * StickerNest - 2D Physics Types
 *
 * Type definitions for the 2D physics engine including collision shapes,
 * physics bodies, raycasting, and world configuration.
 *
 * @module physics2d
 * @version 1.0.0
 */

// ============================================================================
// VECTOR & MATH TYPES
// ============================================================================

export interface Vector2D {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ============================================================================
// COLLISION SHAPE TYPES
// ============================================================================

export type CollisionShapeType = 'aabb' | 'circle' | 'polygon';

export interface AABB {
  type: 'aabb';
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface Circle {
  type: 'circle';
  x: number;
  y: number;
  radius: number;
}

export interface Polygon {
  type: 'polygon';
  vertices: Vector2D[];
  centroid: Vector2D;
}

export type CollisionShape = AABB | Circle | Polygon;

// ============================================================================
// BODY TYPES
// ============================================================================

export type BodyType = 'dynamic' | 'kinematic' | 'static';

export interface BodyConfig {
  id: string;
  gameObjectId?: string;
  bodyType?: BodyType;
  position?: Vector2D;
  rotation?: number;
  shape?: CollisionShape;
  layer?: number;
  mask?: number;
  mass?: number;
  bounciness?: number;
  friction?: number;
  linearDamping?: number;
  angularDamping?: number;
  isTrigger?: boolean;
  fixedRotation?: boolean;
}

export interface PhysicsBody {
  id: string;
  gameObjectId: string;
  bodyType: BodyType;
  position: Vector2D;
  rotation: number;
  shape: CollisionShape;
  layer: number;
  mask: number;
  velocity: Vector2D;
  angularVelocity: number;
  force: Vector2D;
  torque: number;
  mass: number;
  inverseMass: number;
  bounciness: number;
  friction: number;
  linearDamping: number;
  angularDamping: number;
  isTrigger: boolean;
  fixedRotation: boolean;
}

// ============================================================================
// COLLISION TYPES
// ============================================================================

export interface CollisionPair {
  bodyA: PhysicsBody;
  bodyB: PhysicsBody;
  normal: Vector2D;
  penetration: number;
  contactPoint: Vector2D;
}

export interface CollisionEvent {
  self: { id: string; gameObjectId: string };
  other: { id: string; gameObjectId: string };
  contactPoint: Vector2D;
  normal: Vector2D;
  relativeVelocity: Vector2D;
}

// ============================================================================
// RAYCAST TYPES
// ============================================================================

export interface RaycastHit {
  bodyId: string;
  gameObjectId: string;
  point: Vector2D;
  normal: Vector2D;
  distance: number;
}

// ============================================================================
// WORLD CONFIGURATION
// ============================================================================

export interface WorldConfig {
  gravity?: Vector2D;
  cellSize?: number;
  iterations?: number;
}

// ============================================================================
// SERVICE INTERFACE
// ============================================================================

export interface Physics2DService {
  // World management
  createWorld(config?: WorldConfig): void;
  destroyWorld(): void;
  setGravity(gravity: Vector2D): void;
  getGravity(): Vector2D;

  // Body management
  createBody(config: BodyConfig): string;
  destroyBody(id: string): void;
  getBody(id: string): PhysicsBody | undefined;
  getAllBodies(): PhysicsBody[];

  // Body manipulation
  setPosition(id: string, pos: Vector2D): void;
  setVelocity(id: string, vel: Vector2D): void;
  setRotation(id: string, radians: number): void;
  applyForce(id: string, force: Vector2D): void;
  applyImpulse(id: string, impulse: Vector2D): void;
  applyTorque(id: string, torque: number): void;

  // Simulation
  step(dt: number): void;

  // Queries
  raycast(from: Vector2D, to: Vector2D, mask?: number): RaycastHit | null;
  raycastAll(from: Vector2D, to: Vector2D, mask?: number): RaycastHit[];
  pointQuery(point: Vector2D, mask?: number): string[];
  areaQuery(rect: Rect, mask?: number): string[];

  // TileMap integration
  createTileColliders(tileMapId: string, layerId: string): void;
  updateTileColliders(tileMapId: string, layerId: string): void;
  removeTileColliders(tileMapId: string): void;
}

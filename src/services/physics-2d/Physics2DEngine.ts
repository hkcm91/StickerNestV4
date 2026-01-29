/**
 * StickerNest - 2D Physics Engine
 *
 * A lightweight 2D physics engine providing collision detection and resolution
 * for canvas objects. Integrates with PhysicsComponent via event bus.
 *
 * Features:
 * - Multiple collision shapes (AABB, Circle, Polygon)
 * - Spatial hash grid for efficient broad-phase collision
 * - Collision layers and masks for filtering
 * - Physics-based collision response
 *
 * @module Physics2DEngine
 * @version 1.0.0
 */

import { eventBus } from '../eventBus';
import type { Vector2D, CollisionEvent } from '../../gameObjects/components/PhysicsComponent';

// ============================================================================
// TYPES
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

export interface PhysicsBody {
  id: string;
  gameObjectId: string;
  shape: CollisionShape;
  layer: number;
  mask: number;
  velocity: Vector2D;
  mass: number;
  bounciness: number;
  friction: number;
  isTrigger: boolean;
}

export interface CollisionPair {
  bodyA: PhysicsBody;
  bodyB: PhysicsBody;
  normal: Vector2D;
  penetration: number;
  contactPoint: Vector2D;
}

// ============================================================================
// SPATIAL HASH GRID
// ============================================================================

class SpatialHashGrid {
  private cellSize: number;
  private cells: Map<string, Set<string>> = new Map();

  constructor(cellSize: number = 100) {
    this.cellSize = cellSize;
  }

  private hash(x: number, y: number): string {
    const cx = Math.floor(x / this.cellSize);
    const cy = Math.floor(y / this.cellSize);
    return `${cx},${cy}`;
  }

  private getShapeBounds(shape: CollisionShape): AABB {
    if (shape.type === 'aabb') return shape;
    if (shape.type === 'circle') {
      return {
        type: 'aabb',
        minX: shape.x - shape.radius,
        minY: shape.y - shape.radius,
        maxX: shape.x + shape.radius,
        maxY: shape.y + shape.radius,
      };
    }
    const xs = shape.vertices.map(v => v.x);
    const ys = shape.vertices.map(v => v.y);
    return {
      type: 'aabb',
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    };
  }

  insert(id: string, shape: CollisionShape): void {
    const bounds = this.getShapeBounds(shape);
    const minCellX = Math.floor(bounds.minX / this.cellSize);
    const maxCellX = Math.floor(bounds.maxX / this.cellSize);
    const minCellY = Math.floor(bounds.minY / this.cellSize);
    const maxCellY = Math.floor(bounds.maxY / this.cellSize);

    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cy = minCellY; cy <= maxCellY; cy++) {
        const key = `${cx},${cy}`;
        if (!this.cells.has(key)) this.cells.set(key, new Set());
        this.cells.get(key)!.add(id);
      }
    }
  }

  query(shape: CollisionShape): Set<string> {
    const result = new Set<string>();
    const bounds = this.getShapeBounds(shape);
    const minCellX = Math.floor(bounds.minX / this.cellSize);
    const maxCellX = Math.floor(bounds.maxX / this.cellSize);
    const minCellY = Math.floor(bounds.minY / this.cellSize);
    const maxCellY = Math.floor(bounds.maxY / this.cellSize);

    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cy = minCellY; cy <= maxCellY; cy++) {
        const cell = this.cells.get(`${cx},${cy}`);
        if (cell) cell.forEach(id => result.add(id));
      }
    }
    return result;
  }

  clear(): void {
    this.cells.clear();
  }
}

// ============================================================================
// COLLISION DETECTION
// ============================================================================

function testAABBvsAABB(a: AABB, b: AABB): CollisionPair | null {
  const overlapX = Math.min(a.maxX, b.maxX) - Math.max(a.minX, b.minX);
  const overlapY = Math.min(a.maxY, b.maxY) - Math.max(a.minY, b.minY);
  if (overlapX <= 0 || overlapY <= 0) return null;

  const centerAX = (a.minX + a.maxX) / 2, centerAY = (a.minY + a.maxY) / 2;
  const centerBX = (b.minX + b.maxX) / 2, centerBY = (b.minY + b.maxY) / 2;
  const normal: Vector2D = overlapX < overlapY
    ? { x: centerBX > centerAX ? 1 : -1, y: 0 }
    : { x: 0, y: centerBY > centerAY ? 1 : -1 };

  return {
    bodyA: null!, bodyB: null!,
    normal,
    penetration: Math.min(overlapX, overlapY),
    contactPoint: { x: (centerAX + centerBX) / 2, y: (centerAY + centerBY) / 2 },
  };
}

function testCirclevsCircle(a: Circle, b: Circle): CollisionPair | null {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distSq = dx * dx + dy * dy;
  const radiiSum = a.radius + b.radius;
  if (distSq > radiiSum * radiiSum) return null;

  const dist = Math.sqrt(distSq);
  const normal: Vector2D = dist > 0.0001
    ? { x: dx / dist, y: dy / dist }
    : { x: 1, y: 0 };

  return {
    bodyA: null!, bodyB: null!,
    normal,
    penetration: radiiSum - dist,
    contactPoint: { x: a.x + normal.x * a.radius, y: a.y + normal.y * a.radius },
  };
}

function testAABBvsCircle(aabb: AABB, circle: Circle): CollisionPair | null {
  const closestX = Math.max(aabb.minX, Math.min(circle.x, aabb.maxX));
  const closestY = Math.max(aabb.minY, Math.min(circle.y, aabb.maxY));
  const dx = circle.x - closestX, dy = circle.y - closestY;
  const distSq = dx * dx + dy * dy;
  if (distSq > circle.radius * circle.radius) return null;

  const dist = Math.sqrt(distSq);
  const normal: Vector2D = dist > 0.0001
    ? { x: dx / dist, y: dy / dist }
    : { x: 1, y: 0 };

  return {
    bodyA: null!, bodyB: null!,
    normal,
    penetration: circle.radius - dist,
    contactPoint: { x: closestX, y: closestY },
  };
}

function testShapes(a: CollisionShape, b: CollisionShape): CollisionPair | null {
  if (a.type === 'aabb' && b.type === 'aabb') return testAABBvsAABB(a, b);
  if (a.type === 'circle' && b.type === 'circle') return testCirclevsCircle(a, b);
  if (a.type === 'aabb' && b.type === 'circle') return testAABBvsCircle(a, b);
  if (a.type === 'circle' && b.type === 'aabb') {
    const result = testAABBvsCircle(b, a);
    if (result) result.normal = { x: -result.normal.x, y: -result.normal.y };
    return result;
  }
  return null; // Polygon collisions can be added later
}

// ============================================================================
// PHYSICS 2D ENGINE
// ============================================================================

class Physics2DEngine {
  private bodies: Map<string, PhysicsBody> = new Map();
  private spatialGrid = new SpatialHashGrid(100);
  private activeCollisions: Set<string> = new Set();

  constructor() {
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    eventBus.on('physics:register', (data: { gameObjectId: string; componentId: string; layer: number; mask: number }) => {
      this.createBody(data.componentId, data.gameObjectId, data.layer, data.mask);
    });
    eventBus.on('physics:unregister', (data: { componentId: string }) => {
      this.removeBody(data.componentId);
    });
    eventBus.on('physics:updateShape', (data: { componentId: string; shape: CollisionShape }) => {
      const body = this.bodies.get(data.componentId);
      if (body) body.shape = data.shape;
    });
  }

  createBody(id: string, gameObjectId: string, layer = 1, mask = 0xffffffff): PhysicsBody {
    const body: PhysicsBody = {
      id, gameObjectId,
      shape: { type: 'aabb', minX: 0, minY: 0, maxX: 32, maxY: 32 },
      layer, mask,
      velocity: { x: 0, y: 0 },
      mass: 1, bounciness: 0.5, friction: 0.3, isTrigger: false,
    };
    this.bodies.set(id, body);
    return body;
  }

  removeBody(id: string): void {
    this.bodies.delete(id);
  }

  getBody(id: string): PhysicsBody | undefined {
    return this.bodies.get(id);
  }

  update(): void {
    this.spatialGrid.clear();
    for (const [id, body] of this.bodies) {
      this.spatialGrid.insert(id, body.shape);
    }

    const checked = new Set<string>();
    const newCollisions = new Set<string>();

    for (const [idA, bodyA] of this.bodies) {
      const candidates = this.spatialGrid.query(bodyA.shape);
      for (const idB of candidates) {
        if (idA === idB) continue;
        const pairKey = idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`;
        if (checked.has(pairKey)) continue;
        checked.add(pairKey);

        const bodyB = this.bodies.get(idB);
        if (!bodyB || !(bodyA.mask & bodyB.layer) || !(bodyB.mask & bodyA.layer)) continue;

        const collision = testShapes(bodyA.shape, bodyB.shape);
        if (collision) {
          collision.bodyA = bodyA;
          collision.bodyB = bodyB;
          newCollisions.add(pairKey);

          if (!this.activeCollisions.has(pairKey)) {
            this.emitCollisionEvent('enter', collision);
          }
          if (!bodyA.isTrigger && !bodyB.isTrigger) {
            this.resolveCollision(collision);
          }
        }
      }
    }

    for (const pairKey of this.activeCollisions) {
      if (!newCollisions.has(pairKey)) {
        const [idA, idB] = pairKey.split(':');
        this.emitCollisionExit(idA, idB);
      }
    }
    this.activeCollisions = newCollisions;
  }

  private resolveCollision(collision: CollisionPair): void {
    const { bodyA, bodyB, normal, penetration } = collision;
    const totalMass = bodyA.mass + bodyB.mass;
    const moveA = penetration * (bodyB.mass / totalMass);
    const moveB = penetration * (bodyA.mass / totalMass);

    this.moveShape(bodyA.shape, -normal.x * moveA, -normal.y * moveA);
    this.moveShape(bodyB.shape, normal.x * moveB, normal.y * moveB);

    const relVelX = bodyB.velocity.x - bodyA.velocity.x;
    const relVelY = bodyB.velocity.y - bodyA.velocity.y;
    const relVelNormal = relVelX * normal.x + relVelY * normal.y;
    if (relVelNormal > 0) return;

    const restitution = Math.min(bodyA.bounciness, bodyB.bounciness);
    const j = -(1 + restitution) * relVelNormal / (1 / bodyA.mass + 1 / bodyB.mass);

    bodyA.velocity.x -= (j / bodyA.mass) * normal.x;
    bodyA.velocity.y -= (j / bodyA.mass) * normal.y;
    bodyB.velocity.x += (j / bodyB.mass) * normal.x;
    bodyB.velocity.y += (j / bodyB.mass) * normal.y;

    eventBus.emit('physics:velocityUpdate', { id: bodyA.id, velocity: bodyA.velocity });
    eventBus.emit('physics:velocityUpdate', { id: bodyB.id, velocity: bodyB.velocity });
  }

  private moveShape(shape: CollisionShape, dx: number, dy: number): void {
    if (shape.type === 'aabb') {
      shape.minX += dx; shape.maxX += dx;
      shape.minY += dy; shape.maxY += dy;
    } else if (shape.type === 'circle') {
      shape.x += dx; shape.y += dy;
    } else if (shape.type === 'polygon') {
      shape.centroid.x += dx; shape.centroid.y += dy;
      shape.vertices.forEach(v => { v.x += dx; v.y += dy; });
    }
  }

  private emitCollisionEvent(type: 'enter' | 'exit', collision: CollisionPair): void {
    const event: CollisionEvent = {
      self: { id: collision.bodyA.gameObjectId } as any,
      other: { id: collision.bodyB.gameObjectId } as any,
      contactPoint: collision.contactPoint,
      normal: collision.normal,
      relativeVelocity: {
        x: collision.bodyB.velocity.x - collision.bodyA.velocity.x,
        y: collision.bodyB.velocity.y - collision.bodyA.velocity.y,
      },
    };
    eventBus.emit(`physics:collision${type === 'enter' ? 'Enter' : 'Exit'}`, event);
  }

  private emitCollisionExit(idA: string, idB: string): void {
    const bodyA = this.bodies.get(idA), bodyB = this.bodies.get(idB);
    if (!bodyA || !bodyB) return;
    eventBus.emit('physics:collisionExit', {
      self: { id: bodyA.gameObjectId }, other: { id: bodyB.gameObjectId },
      contactPoint: { x: 0, y: 0 }, normal: { x: 0, y: 0 },
      relativeVelocity: { x: 0, y: 0 },
    });
  }

  raycast(origin: Vector2D, direction: Vector2D, maxDist = 1000): { body: PhysicsBody; point: Vector2D; distance: number } | null {
    let closest: { body: PhysicsBody; point: Vector2D; distance: number } | null = null;
    for (const body of this.bodies.values()) {
      if (body.shape.type === 'circle') {
        const hit = this.rayCircleIntersect(origin, direction, body.shape, maxDist);
        if (hit && (!closest || hit.distance < closest.distance)) {
          closest = { body, point: hit.point, distance: hit.distance };
        }
      }
    }
    return closest;
  }

  private rayCircleIntersect(o: Vector2D, d: Vector2D, c: Circle, maxDist: number): { point: Vector2D; distance: number } | null {
    const ox = o.x - c.x, oy = o.y - c.y;
    const a = d.x * d.x + d.y * d.y;
    const b = 2 * (ox * d.x + oy * d.y);
    const cc = ox * ox + oy * oy - c.radius * c.radius;
    const disc = b * b - 4 * a * cc;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t < 0 || t > maxDist) return null;
    return { point: { x: o.x + d.x * t, y: o.y + d.y * t }, distance: t };
  }
}

export const physics2DEngine = new Physics2DEngine();
export default physics2DEngine;

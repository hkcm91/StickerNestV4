/**
 * StickerNest - 2D Physics Engine
 *
 * A lightweight 2D physics engine providing collision detection, resolution,
 * and physics simulation for canvas objects. Integrates with PhysicsComponent
 * via event bus and supports TileMap collision generation.
 *
 * @module Physics2DEngine
 * @version 2.0.0
 */

import { eventBus } from '../../runtime/EventBus';
import type {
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
  CollisionEvent,
  RaycastHit,
  WorldConfig,
  Physics2DService,
} from '../../types/physics2d';

// Re-export types for convenience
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
};

// ============================================================================
// SPATIAL HASH GRID
// ============================================================================

class SpatialHashGrid {
  private cellSize: number;
  private cells: Map<string, Set<string>> = new Map();

  constructor(cellSize: number = 100) {
    this.cellSize = cellSize;
  }

  getShapeBounds(shape: CollisionShape): AABB {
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

  queryRect(rect: Rect): Set<string> {
    const result = new Set<string>();
    const minCellX = Math.floor(rect.x / this.cellSize);
    const maxCellX = Math.floor((rect.x + rect.width) / this.cellSize);
    const minCellY = Math.floor(rect.y / this.cellSize);
    const maxCellY = Math.floor((rect.y + rect.height) / this.cellSize);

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
  return null;
}

function pointInShape(point: Vector2D, shape: CollisionShape): boolean {
  if (shape.type === 'aabb') {
    return point.x >= shape.minX && point.x <= shape.maxX &&
           point.y >= shape.minY && point.y <= shape.maxY;
  }
  if (shape.type === 'circle') {
    const dx = point.x - shape.x, dy = point.y - shape.y;
    return dx * dx + dy * dy <= shape.radius * shape.radius;
  }
  return false;
}

// ============================================================================
// PHYSICS 2D ENGINE
// ============================================================================

class Physics2DEngine implements Physics2DService {
  private bodies: Map<string, PhysicsBody> = new Map();
  private spatialGrid: SpatialHashGrid;
  private activeCollisions: Set<string> = new Set();
  private gravity: Vector2D = { x: 0, y: 980 };
  private iterations: number = 4;
  private tileColliderIds: Map<string, Set<string>> = new Map();

  constructor() {
    this.spatialGrid = new SpatialHashGrid(100);
    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    eventBus.onSimple('physics:register', (data: { gameObjectId: string; componentId: string; layer: number; mask: number }) => {
      this.createBody({ id: data.componentId, gameObjectId: data.gameObjectId, layer: data.layer, mask: data.mask });
    });
    eventBus.onSimple('physics:unregister', (data: { componentId: string }) => {
      this.destroyBody(data.componentId);
    });
    eventBus.onSimple('physics:updateShape', (data: { componentId: string; shape: CollisionShape }) => {
      const body = this.bodies.get(data.componentId);
      if (body) body.shape = data.shape;
    });
  }

  // ===========================================================================
  // WORLD MANAGEMENT
  // ===========================================================================

  createWorld(config?: WorldConfig): void {
    this.bodies.clear();
    this.activeCollisions.clear();
    this.tileColliderIds.clear();
    if (config?.gravity) this.gravity = { ...config.gravity };
    if (config?.cellSize) this.spatialGrid = new SpatialHashGrid(config.cellSize);
    if (config?.iterations) this.iterations = config.iterations;
  }

  destroyWorld(): void {
    this.bodies.clear();
    this.activeCollisions.clear();
    this.spatialGrid.clear();
    this.tileColliderIds.clear();
  }

  setGravity(gravity: Vector2D): void {
    this.gravity = { ...gravity };
  }

  getGravity(): Vector2D {
    return { ...this.gravity };
  }

  // ===========================================================================
  // BODY MANAGEMENT
  // ===========================================================================

  createBody(config: BodyConfig): string {
    const body: PhysicsBody = {
      id: config.id,
      gameObjectId: config.gameObjectId || config.id,
      bodyType: config.bodyType || 'dynamic',
      position: config.position ? { ...config.position } : { x: 0, y: 0 },
      rotation: config.rotation || 0,
      shape: config.shape || { type: 'aabb', minX: 0, minY: 0, maxX: 32, maxY: 32 },
      layer: config.layer ?? 1,
      mask: config.mask ?? 0xffffffff,
      velocity: { x: 0, y: 0 },
      angularVelocity: 0,
      force: { x: 0, y: 0 },
      torque: 0,
      mass: config.mass ?? 1,
      inverseMass: config.bodyType === 'static' ? 0 : 1 / (config.mass ?? 1),
      bounciness: config.bounciness ?? 0.5,
      friction: config.friction ?? 0.3,
      linearDamping: config.linearDamping ?? 0.01,
      angularDamping: config.angularDamping ?? 0.01,
      isTrigger: config.isTrigger ?? false,
      fixedRotation: config.fixedRotation ?? false,
    };
    this.syncShapeToPosition(body);
    this.bodies.set(config.id, body);
    return config.id;
  }

  destroyBody(id: string): void {
    this.bodies.delete(id);
  }

  getBody(id: string): PhysicsBody | undefined {
    return this.bodies.get(id);
  }

  getAllBodies(): PhysicsBody[] {
    return Array.from(this.bodies.values());
  }

  // ===========================================================================
  // BODY MANIPULATION
  // ===========================================================================

  setPosition(id: string, pos: Vector2D): void {
    const body = this.bodies.get(id);
    if (body) {
      body.position = { ...pos };
      this.syncShapeToPosition(body);
    }
  }

  setVelocity(id: string, vel: Vector2D): void {
    const body = this.bodies.get(id);
    if (body && body.bodyType === 'dynamic') {
      body.velocity = { ...vel };
    }
  }

  setRotation(id: string, radians: number): void {
    const body = this.bodies.get(id);
    if (body) body.rotation = radians;
  }

  applyForce(id: string, force: Vector2D): void {
    const body = this.bodies.get(id);
    if (body && body.bodyType === 'dynamic') {
      body.force.x += force.x;
      body.force.y += force.y;
    }
  }

  applyImpulse(id: string, impulse: Vector2D): void {
    const body = this.bodies.get(id);
    if (body && body.bodyType === 'dynamic') {
      body.velocity.x += impulse.x * body.inverseMass;
      body.velocity.y += impulse.y * body.inverseMass;
    }
  }

  applyTorque(id: string, torque: number): void {
    const body = this.bodies.get(id);
    if (body && body.bodyType === 'dynamic' && !body.fixedRotation) {
      body.torque += torque;
    }
  }

  private syncShapeToPosition(body: PhysicsBody): void {
    const shape = body.shape;
    if (shape.type === 'aabb') {
      const hw = (shape.maxX - shape.minX) / 2;
      const hh = (shape.maxY - shape.minY) / 2;
      shape.minX = body.position.x - hw;
      shape.maxX = body.position.x + hw;
      shape.minY = body.position.y - hh;
      shape.maxY = body.position.y + hh;
    } else if (shape.type === 'circle') {
      shape.x = body.position.x;
      shape.y = body.position.y;
    } else if (shape.type === 'polygon') {
      const dx = body.position.x - shape.centroid.x;
      const dy = body.position.y - shape.centroid.y;
      shape.centroid.x = body.position.x;
      shape.centroid.y = body.position.y;
      shape.vertices.forEach(v => { v.x += dx; v.y += dy; });
    }
  }

  // ===========================================================================
  // SIMULATION
  // ===========================================================================

  step(dt: number): void {
    // 1. Apply gravity and forces to dynamic bodies
    for (const body of this.bodies.values()) {
      if (body.bodyType === 'dynamic') {
        // Apply gravity
        body.velocity.x += this.gravity.x * dt;
        body.velocity.y += this.gravity.y * dt;

        // Apply accumulated forces (F = ma, so a = F/m = F * inverseMass)
        body.velocity.x += body.force.x * body.inverseMass * dt;
        body.velocity.y += body.force.y * body.inverseMass * dt;

        // Apply torque
        if (!body.fixedRotation) {
          body.angularVelocity += body.torque * body.inverseMass * dt;
        }

        // Apply damping
        body.velocity.x *= 1 - body.linearDamping;
        body.velocity.y *= 1 - body.linearDamping;
        body.angularVelocity *= 1 - body.angularDamping;

        // Clear forces
        body.force = { x: 0, y: 0 };
        body.torque = 0;
      }
    }

    // 2. Integrate velocities
    for (const body of this.bodies.values()) {
      if (body.bodyType === 'dynamic') {
        body.position.x += body.velocity.x * dt;
        body.position.y += body.velocity.y * dt;
        body.rotation += body.angularVelocity * dt;
        this.syncShapeToPosition(body);
      }
    }

    // 3. Update spatial hash
    this.spatialGrid.clear();
    for (const body of this.bodies.values()) {
      this.spatialGrid.insert(body.id, body.shape);
    }

    // 4. Detect and resolve collisions (multiple iterations for stability)
    const pairs = this.detectCollisions();
    for (let i = 0; i < this.iterations; i++) {
      for (const pair of pairs) {
        if (!pair.bodyA.isTrigger && !pair.bodyB.isTrigger) {
          this.resolveCollision(pair);
        }
      }
    }

    // 5. Emit collision events
    const newCollisions = new Set<string>();
    for (const pair of pairs) {
      const pairKey = pair.bodyA.id < pair.bodyB.id
        ? `${pair.bodyA.id}:${pair.bodyB.id}`
        : `${pair.bodyB.id}:${pair.bodyA.id}`;
      newCollisions.add(pairKey);

      if (!this.activeCollisions.has(pairKey)) {
        this.emitCollisionEvent('enter', pair);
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

  private detectCollisions(): CollisionPair[] {
    const pairs: CollisionPair[] = [];
    const checked = new Set<string>();

    for (const [idA, bodyA] of this.bodies) {
      const candidates = this.spatialGrid.query(bodyA.shape);
      for (const idB of candidates) {
        if (idA === idB) continue;
        const pairKey = idA < idB ? `${idA}:${idB}` : `${idB}:${idA}`;
        if (checked.has(pairKey)) continue;
        checked.add(pairKey);

        const bodyB = this.bodies.get(idB);
        if (!bodyB) continue;
        if (!(bodyA.mask & bodyB.layer) || !(bodyB.mask & bodyA.layer)) continue;

        const collision = testShapes(bodyA.shape, bodyB.shape);
        if (collision) {
          collision.bodyA = bodyA;
          collision.bodyB = bodyB;
          pairs.push(collision);
        }
      }
    }
    return pairs;
  }

  private resolveCollision(collision: CollisionPair): void {
    const { bodyA, bodyB, normal, penetration } = collision;

    // Skip if both are static/kinematic
    if (bodyA.bodyType !== 'dynamic' && bodyB.bodyType !== 'dynamic') return;

    // Position correction
    const totalInvMass = bodyA.inverseMass + bodyB.inverseMass;
    if (totalInvMass === 0) return;

    const correction = penetration / totalInvMass * 0.8; // Baumgarte stabilization
    if (bodyA.bodyType === 'dynamic') {
      bodyA.position.x -= normal.x * correction * bodyA.inverseMass;
      bodyA.position.y -= normal.y * correction * bodyA.inverseMass;
      this.syncShapeToPosition(bodyA);
    }
    if (bodyB.bodyType === 'dynamic') {
      bodyB.position.x += normal.x * correction * bodyB.inverseMass;
      bodyB.position.y += normal.y * correction * bodyB.inverseMass;
      this.syncShapeToPosition(bodyB);
    }

    // Velocity resolution
    const relVelX = bodyB.velocity.x - bodyA.velocity.x;
    const relVelY = bodyB.velocity.y - bodyA.velocity.y;
    const relVelNormal = relVelX * normal.x + relVelY * normal.y;

    if (relVelNormal > 0) return; // Separating

    const restitution = Math.min(bodyA.bounciness, bodyB.bounciness);
    const j = -(1 + restitution) * relVelNormal / totalInvMass;

    if (bodyA.bodyType === 'dynamic') {
      bodyA.velocity.x -= j * bodyA.inverseMass * normal.x;
      bodyA.velocity.y -= j * bodyA.inverseMass * normal.y;
    }
    if (bodyB.bodyType === 'dynamic') {
      bodyB.velocity.x += j * bodyB.inverseMass * normal.x;
      bodyB.velocity.y += j * bodyB.inverseMass * normal.y;
    }

    // Friction
    const tangentX = relVelX - relVelNormal * normal.x;
    const tangentY = relVelY - relVelNormal * normal.y;
    const tangentLen = Math.sqrt(tangentX * tangentX + tangentY * tangentY);
    if (tangentLen > 0.0001) {
      const tx = tangentX / tangentLen;
      const ty = tangentY / tangentLen;
      const frictionCoeff = Math.sqrt(bodyA.friction * bodyB.friction);
      const jt = Math.min(Math.abs(j * frictionCoeff), tangentLen / totalInvMass);

      if (bodyA.bodyType === 'dynamic') {
        bodyA.velocity.x += jt * bodyA.inverseMass * tx;
        bodyA.velocity.y += jt * bodyA.inverseMass * ty;
      }
      if (bodyB.bodyType === 'dynamic') {
        bodyB.velocity.x -= jt * bodyB.inverseMass * tx;
        bodyB.velocity.y -= jt * bodyB.inverseMass * ty;
      }
    }

    eventBus.emitSimple('physics:velocityUpdate', { id: bodyA.id, velocity: bodyA.velocity });
    eventBus.emitSimple('physics:velocityUpdate', { id: bodyB.id, velocity: bodyB.velocity });
  }

  // ===========================================================================
  // QUERIES
  // ===========================================================================

  raycast(from: Vector2D, to: Vector2D, mask: number = 0xffffffff): RaycastHit | null {
    const hits = this.raycastAll(from, to, mask);
    return hits.length > 0 ? hits[0] : null;
  }

  raycastAll(from: Vector2D, to: Vector2D, mask: number = 0xffffffff): RaycastHit[] {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const maxDist = Math.sqrt(dx * dx + dy * dy);
    if (maxDist < 0.0001) return [];

    const dirX = dx / maxDist;
    const dirY = dy / maxDist;
    const hits: RaycastHit[] = [];

    for (const body of this.bodies.values()) {
      if (!(mask & body.layer)) continue;

      const hit = this.rayShapeIntersect(from, { x: dirX, y: dirY }, body.shape, maxDist);
      if (hit) {
        hits.push({
          bodyId: body.id,
          gameObjectId: body.gameObjectId,
          point: hit.point,
          normal: hit.normal,
          distance: hit.distance,
        });
      }
    }

    hits.sort((a, b) => a.distance - b.distance);
    return hits;
  }

  private rayShapeIntersect(
    origin: Vector2D,
    dir: Vector2D,
    shape: CollisionShape,
    maxDist: number
  ): { point: Vector2D; normal: Vector2D; distance: number } | null {
    if (shape.type === 'circle') {
      return this.rayCircleIntersect(origin, dir, shape, maxDist);
    }
    if (shape.type === 'aabb') {
      return this.rayAABBIntersect(origin, dir, shape, maxDist);
    }
    return null;
  }

  private rayCircleIntersect(
    o: Vector2D,
    d: Vector2D,
    c: Circle,
    maxDist: number
  ): { point: Vector2D; normal: Vector2D; distance: number } | null {
    const ox = o.x - c.x, oy = o.y - c.y;
    const a = d.x * d.x + d.y * d.y;
    const b = 2 * (ox * d.x + oy * d.y);
    const cc = ox * ox + oy * oy - c.radius * c.radius;
    const disc = b * b - 4 * a * cc;
    if (disc < 0) return null;

    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t < 0 || t > maxDist) return null;

    const point = { x: o.x + d.x * t, y: o.y + d.y * t };
    const nx = point.x - c.x, ny = point.y - c.y;
    const nlen = Math.sqrt(nx * nx + ny * ny);
    return {
      point,
      normal: { x: nx / nlen, y: ny / nlen },
      distance: t,
    };
  }

  private rayAABBIntersect(
    o: Vector2D,
    d: Vector2D,
    aabb: AABB,
    maxDist: number
  ): { point: Vector2D; normal: Vector2D; distance: number } | null {
    let tmin = 0, tmax = maxDist;
    let normalX = 0, normalY = 0;

    // X slab
    if (Math.abs(d.x) < 0.0001) {
      if (o.x < aabb.minX || o.x > aabb.maxX) return null;
    } else {
      let t1 = (aabb.minX - o.x) / d.x;
      let t2 = (aabb.maxX - o.x) / d.x;
      let n = -1;
      if (t1 > t2) { [t1, t2] = [t2, t1]; n = 1; }
      if (t1 > tmin) { tmin = t1; normalX = n * Math.sign(d.x) * -1; normalY = 0; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    // Y slab
    if (Math.abs(d.y) < 0.0001) {
      if (o.y < aabb.minY || o.y > aabb.maxY) return null;
    } else {
      let t1 = (aabb.minY - o.y) / d.y;
      let t2 = (aabb.maxY - o.y) / d.y;
      let n = -1;
      if (t1 > t2) { [t1, t2] = [t2, t1]; n = 1; }
      if (t1 > tmin) { tmin = t1; normalX = 0; normalY = n * Math.sign(d.y) * -1; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }

    if (tmin < 0 || tmin > maxDist) return null;
    return {
      point: { x: o.x + d.x * tmin, y: o.y + d.y * tmin },
      normal: { x: normalX, y: normalY },
      distance: tmin,
    };
  }

  pointQuery(point: Vector2D, mask: number = 0xffffffff): string[] {
    const result: string[] = [];
    for (const body of this.bodies.values()) {
      if (!(mask & body.layer)) continue;
      if (pointInShape(point, body.shape)) {
        result.push(body.id);
      }
    }
    return result;
  }

  areaQuery(rect: Rect, mask: number = 0xffffffff): string[] {
    const candidates = this.spatialGrid.queryRect(rect);
    const result: string[] = [];

    const queryAABB: AABB = {
      type: 'aabb',
      minX: rect.x,
      minY: rect.y,
      maxX: rect.x + rect.width,
      maxY: rect.y + rect.height,
    };

    for (const id of candidates) {
      const body = this.bodies.get(id);
      if (!body || !(mask & body.layer)) continue;

      const bounds = this.spatialGrid.getShapeBounds(body.shape);
      if (testAABBvsAABB(queryAABB, bounds)) {
        result.push(id);
      }
    }
    return result;
  }

  // ===========================================================================
  // TILEMAP INTEGRATION
  // ===========================================================================

  createTileColliders(tileMapId: string, layerId: string): void {
    // Dynamic import to avoid circular dependencies
    const tileMapStore = this.getTileMapStore();
    if (!tileMapStore) {
      console.warn('TileMapStore not available, cannot create tile colliders');
      return;
    }

    const map = tileMapStore.getState().maps[tileMapId];
    if (!map) return;

    const layer = map.layers.find((l: { id: string }) => l.id === layerId);
    if (!layer) return;

    const colliderIds = new Set<string>();
    const gridService = this.getGridService();
    const tileSize = gridService?.getTileSize?.() ?? 32;

    for (const [key, tile] of Object.entries(layer.tiles || {})) {
      const tileData = tile as { tilesetId: string; tileIndex: number };
      const tileset = map.tilesets.find((t: { id: string }) => t.id === tileData.tilesetId);
      const props = tileset?.tileProperties?.[tileData.tileIndex];

      if (props?.solid) {
        const [col, row] = key.split(',').map(Number);
        const worldX = col * tileSize;
        const worldY = row * tileSize;

        const bodyId = `tile-${tileMapId}-${key}`;
        this.createBody({
          id: bodyId,
          gameObjectId: bodyId,
          bodyType: 'static',
          position: { x: worldX + tileSize / 2, y: worldY + tileSize / 2 },
          shape: {
            type: 'aabb',
            minX: worldX,
            minY: worldY,
            maxX: worldX + tileSize,
            maxY: worldY + tileSize,
          },
          friction: props.friction ?? 0.5,
          bounciness: props.bounciness ?? 0,
        });
        colliderIds.add(bodyId);
      }
    }

    this.tileColliderIds.set(tileMapId, colliderIds);
  }

  updateTileColliders(tileMapId: string, layerId: string): void {
    this.removeTileColliders(tileMapId);
    this.createTileColliders(tileMapId, layerId);
  }

  removeTileColliders(tileMapId: string): void {
    const colliderIds = this.tileColliderIds.get(tileMapId);
    if (colliderIds) {
      for (const id of colliderIds) {
        this.destroyBody(id);
      }
      this.tileColliderIds.delete(tileMapId);
    }
  }

  private getTileMapStore(): any {
    try {
      // Lazy import to avoid circular dependencies
      return require('../../state/tileMapStore').useTileMapStore;
    } catch {
      return null;
    }
  }

  private getGridService(): any {
    try {
      return require('../GridService').gridService;
    } catch {
      return null;
    }
  }

  // ===========================================================================
  // EVENT HELPERS
  // ===========================================================================

  private emitCollisionEvent(type: 'enter' | 'exit', collision: CollisionPair): void {
    const event: CollisionEvent = {
      self: { id: collision.bodyA.id, gameObjectId: collision.bodyA.gameObjectId },
      other: { id: collision.bodyB.id, gameObjectId: collision.bodyB.gameObjectId },
      contactPoint: collision.contactPoint,
      normal: collision.normal,
      relativeVelocity: {
        x: collision.bodyB.velocity.x - collision.bodyA.velocity.x,
        y: collision.bodyB.velocity.y - collision.bodyA.velocity.y,
      },
    };
    eventBus.emitSimple(`physics:collision${type === 'enter' ? 'Enter' : 'Exit'}`, event);
  }

  private emitCollisionExit(idA: string, idB: string): void {
    const bodyA = this.bodies.get(idA);
    const bodyB = this.bodies.get(idB);
    if (!bodyA || !bodyB) return;

    eventBus.emitSimple('physics:collisionExit', {
      self: { id: bodyA.id, gameObjectId: bodyA.gameObjectId },
      other: { id: bodyB.id, gameObjectId: bodyB.gameObjectId },
      contactPoint: { x: 0, y: 0 },
      normal: { x: 0, y: 0 },
      relativeVelocity: { x: 0, y: 0 },
    });
  }
}

export const physics2DEngine = new Physics2DEngine();
export default physics2DEngine;

/**
 * VR Physics Engine
 * =================
 * Rapier-based physics for VR interactions
 *
 * Features:
 * - Rigid body physics
 * - Collision detection
 * - Gravity and forces
 * - Hand/controller physics
 * - Throwable objects
 * - Snap physics
 * - Performance optimized for Quest
 */

import { EventEmitter } from 'events';

// Note: In real implementation, import from @dimforge/rapier3d-compat
// For now, we define the interfaces to match Rapier's API

// =============================================================================
// TYPES (Rapier-compatible)
// =============================================================================

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type RigidBodyType = 'dynamic' | 'kinematic' | 'fixed';

export type ColliderShape =
  | { type: 'box'; halfExtents: Vector3 }
  | { type: 'sphere'; radius: number }
  | { type: 'capsule'; halfHeight: number; radius: number }
  | { type: 'cylinder'; halfHeight: number; radius: number }
  | { type: 'convexHull'; vertices: Float32Array }
  | { type: 'trimesh'; vertices: Float32Array; indices: Uint32Array };

export interface RigidBodyConfig {
  id: string;
  type: RigidBodyType;
  position: Vector3;
  rotation: Quaternion;
  mass?: number;
  linearDamping?: number;
  angularDamping?: number;
  gravityScale?: number;
  canSleep?: boolean;
  ccd?: boolean; // Continuous collision detection
}

export interface ColliderConfig {
  shape: ColliderShape;
  friction?: number;
  restitution?: number;
  density?: number;
  isSensor?: boolean;
  collisionGroups?: number;
  solverGroups?: number;
}

export interface PhysicsObject {
  id: string;
  bodyHandle: number;
  colliderHandle: number;
  config: RigidBodyConfig;
  colliderConfig: ColliderConfig;
  isGrabbed: boolean;
  userData?: Record<string, unknown>;
}

export interface CollisionEvent {
  object1Id: string;
  object2Id: string;
  contactPoint: Vector3;
  contactNormal: Vector3;
  impulse: number;
  isSensor: boolean;
}

export interface RaycastHit {
  objectId: string;
  point: Vector3;
  normal: Vector3;
  distance: number;
}

export interface PhysicsConfig {
  gravity: Vector3;
  timestep: number;
  maxVelocityIterations: number;
  maxPositionIterations: number;
  predictionDistance?: number;
}

export type PhysicsEvent =
  | 'collision:start'
  | 'collision:end'
  | 'sensor:enter'
  | 'sensor:exit'
  | 'body:sleep'
  | 'body:wake';

// =============================================================================
// COLLISION GROUPS
// =============================================================================

export const CollisionGroups = {
  DEFAULT: 0x0001,
  STATIC: 0x0002,
  DYNAMIC: 0x0004,
  KINEMATIC: 0x0008,
  HAND: 0x0010,
  CONTROLLER: 0x0020,
  WIDGET: 0x0040,
  SENSOR: 0x0080,
  ALL: 0xFFFF,
} as const;

// =============================================================================
// VR PHYSICS ENGINE
// =============================================================================

export class VRPhysicsEngine extends EventEmitter {
  // Rapier world (simulated here, real implementation uses actual Rapier)
  private world: SimulatedPhysicsWorld;
  private objects: Map<string, PhysicsObject> = new Map();
  private handleToId: Map<number, string> = new Map();

  private config: PhysicsConfig;
  private isRunning: boolean = false;
  private lastStepTime: number = 0;
  private accumulator: number = 0;

  // Hand physics bodies
  private leftHandBody: PhysicsObject | null = null;
  private rightHandBody: PhysicsObject | null = null;

  constructor(config?: Partial<PhysicsConfig>) {
    super();

    this.config = {
      gravity: { x: 0, y: -9.81, z: 0 },
      timestep: 1 / 72, // Quest target framerate
      maxVelocityIterations: 4,
      maxPositionIterations: 1,
      predictionDistance: 0.002,
      ...config,
    };

    this.world = new SimulatedPhysicsWorld(this.config);
  }

  // ===========================================================================
  // INITIALIZATION
  // ===========================================================================

  async initialize(): Promise<void> {
    // In real implementation, this would init Rapier WASM
    // await RAPIER.init();
    // this.world = new RAPIER.World(this.config.gravity);

    this.createHandBodies();
    this.isRunning = true;
    this.lastStepTime = performance.now();
  }

  private createHandBodies(): void {
    // Create kinematic bodies for hands
    this.leftHandBody = this.createBody({
      id: '__left_hand__',
      type: 'kinematic',
      position: { x: -0.2, y: 1.0, z: -0.3 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    }, {
      shape: { type: 'sphere', radius: 0.05 },
      isSensor: true,
      collisionGroups: CollisionGroups.HAND,
    });

    this.rightHandBody = this.createBody({
      id: '__right_hand__',
      type: 'kinematic',
      position: { x: 0.2, y: 1.0, z: -0.3 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
    }, {
      shape: { type: 'sphere', radius: 0.05 },
      isSensor: true,
      collisionGroups: CollisionGroups.HAND,
    });
  }

  // ===========================================================================
  // BODY MANAGEMENT
  // ===========================================================================

  createBody(
    config: RigidBodyConfig,
    collider: ColliderConfig,
    userData?: Record<string, unknown>
  ): PhysicsObject {
    const bodyHandle = this.world.createRigidBody(config);
    const colliderHandle = this.world.createCollider(bodyHandle, collider);

    const physicsObject: PhysicsObject = {
      id: config.id,
      bodyHandle,
      colliderHandle,
      config,
      colliderConfig: collider,
      isGrabbed: false,
      userData,
    };

    this.objects.set(config.id, physicsObject);
    this.handleToId.set(bodyHandle, config.id);

    return physicsObject;
  }

  removeBody(id: string): boolean {
    const obj = this.objects.get(id);
    if (!obj) return false;

    this.world.removeRigidBody(obj.bodyHandle);
    this.objects.delete(id);
    this.handleToId.delete(obj.bodyHandle);

    return true;
  }

  getBody(id: string): PhysicsObject | undefined {
    return this.objects.get(id);
  }

  // ===========================================================================
  // BODY MANIPULATION
  // ===========================================================================

  setPosition(id: string, position: Vector3): void {
    const obj = this.objects.get(id);
    if (!obj) return;
    this.world.setBodyPosition(obj.bodyHandle, position);
  }

  setRotation(id: string, rotation: Quaternion): void {
    const obj = this.objects.get(id);
    if (!obj) return;
    this.world.setBodyRotation(obj.bodyHandle, rotation);
  }

  setLinearVelocity(id: string, velocity: Vector3): void {
    const obj = this.objects.get(id);
    if (!obj) return;
    this.world.setBodyLinearVelocity(obj.bodyHandle, velocity);
  }

  setAngularVelocity(id: string, velocity: Vector3): void {
    const obj = this.objects.get(id);
    if (!obj) return;
    this.world.setBodyAngularVelocity(obj.bodyHandle, velocity);
  }

  applyImpulse(id: string, impulse: Vector3, point?: Vector3): void {
    const obj = this.objects.get(id);
    if (!obj) return;
    this.world.applyImpulse(obj.bodyHandle, impulse, point);
  }

  applyForce(id: string, force: Vector3, point?: Vector3): void {
    const obj = this.objects.get(id);
    if (!obj) return;
    this.world.applyForce(obj.bodyHandle, force, point);
  }

  getPosition(id: string): Vector3 | null {
    const obj = this.objects.get(id);
    if (!obj) return null;
    return this.world.getBodyPosition(obj.bodyHandle);
  }

  getRotation(id: string): Quaternion | null {
    const obj = this.objects.get(id);
    if (!obj) return null;
    return this.world.getBodyRotation(obj.bodyHandle);
  }

  getLinearVelocity(id: string): Vector3 | null {
    const obj = this.objects.get(id);
    if (!obj) return null;
    return this.world.getBodyLinearVelocity(obj.bodyHandle);
  }

  // ===========================================================================
  // HAND PHYSICS
  // ===========================================================================

  updateHandPosition(
    handedness: 'left' | 'right',
    position: Vector3,
    rotation: Quaternion
  ): void {
    const hand = handedness === 'left' ? this.leftHandBody : this.rightHandBody;
    if (!hand) return;

    this.world.setBodyPosition(hand.bodyHandle, position);
    this.world.setBodyRotation(hand.bodyHandle, rotation);
  }

  // ===========================================================================
  // GRAB PHYSICS
  // ===========================================================================

  grabObject(objectId: string, handedness: 'left' | 'right'): boolean {
    const obj = this.objects.get(objectId);
    if (!obj || obj.isGrabbed) return false;

    // Switch to kinematic while grabbed
    this.world.setBodyType(obj.bodyHandle, 'kinematic');
    obj.isGrabbed = true;

    return true;
  }

  releaseObject(objectId: string, velocity?: Vector3, angularVelocity?: Vector3): boolean {
    const obj = this.objects.get(objectId);
    if (!obj || !obj.isGrabbed) return false;

    // Switch back to dynamic
    if (obj.config.type === 'dynamic') {
      this.world.setBodyType(obj.bodyHandle, 'dynamic');
    }

    // Apply throw velocity
    if (velocity) {
      this.world.setBodyLinearVelocity(obj.bodyHandle, velocity);
    }
    if (angularVelocity) {
      this.world.setBodyAngularVelocity(obj.bodyHandle, angularVelocity);
    }

    // Wake up the body
    this.world.wakeBody(obj.bodyHandle);

    obj.isGrabbed = false;

    return true;
  }

  moveGrabbedObject(objectId: string, position: Vector3, rotation: Quaternion): void {
    const obj = this.objects.get(objectId);
    if (!obj || !obj.isGrabbed) return;

    this.world.setBodyPosition(obj.bodyHandle, position);
    this.world.setBodyRotation(obj.bodyHandle, rotation);
  }

  // ===========================================================================
  // RAYCASTING
  // ===========================================================================

  raycast(
    origin: Vector3,
    direction: Vector3,
    maxDistance: number = 100,
    filterMask?: number
  ): RaycastHit | null {
    const hits = this.world.castRay(origin, direction, maxDistance, filterMask);
    if (hits.length === 0) return null;

    // Find nearest hit
    let nearest = hits[0];
    for (const hit of hits) {
      if (hit.distance < nearest.distance) {
        nearest = hit;
      }
    }

    const objectId = this.handleToId.get(nearest.bodyHandle);
    if (!objectId) return null;

    return {
      objectId,
      point: nearest.point,
      normal: nearest.normal,
      distance: nearest.distance,
    };
  }

  sphereCast(
    origin: Vector3,
    radius: number,
    direction: Vector3,
    maxDistance: number = 100
  ): RaycastHit[] {
    const hits = this.world.castShape(origin, radius, direction, maxDistance);

    return hits
      .map(hit => {
        const objectId = this.handleToId.get(hit.bodyHandle);
        if (!objectId) return null;
        return {
          objectId,
          point: hit.point,
          normal: hit.normal,
          distance: hit.distance,
        };
      })
      .filter((h): h is RaycastHit => h !== null);
  }

  // ===========================================================================
  // COLLISION QUERIES
  // ===========================================================================

  getContactsFor(id: string): CollisionEvent[] {
    const obj = this.objects.get(id);
    if (!obj) return [];

    return this.world.getContacts(obj.bodyHandle).map(contact => ({
      object1Id: id,
      object2Id: this.handleToId.get(contact.otherHandle) || 'unknown',
      contactPoint: contact.point,
      contactNormal: contact.normal,
      impulse: contact.impulse,
      isSensor: false,
    }));
  }

  isColliding(id1: string, id2: string): boolean {
    const obj1 = this.objects.get(id1);
    const obj2 = this.objects.get(id2);
    if (!obj1 || !obj2) return false;

    return this.world.areBodiesColliding(obj1.bodyHandle, obj2.bodyHandle);
  }

  // ===========================================================================
  // SIMULATION
  // ===========================================================================

  step(deltaTime?: number): void {
    if (!this.isRunning) return;

    const now = performance.now();
    const dt = deltaTime ?? (now - this.lastStepTime) / 1000;
    this.lastStepTime = now;

    // Fixed timestep with accumulator
    this.accumulator += dt;

    while (this.accumulator >= this.config.timestep) {
      this.world.step();
      this.processCollisionEvents();
      this.accumulator -= this.config.timestep;
    }
  }

  private processCollisionEvents(): void {
    const events = this.world.drainCollisionEvents();

    for (const event of events) {
      const id1 = this.handleToId.get(event.handle1);
      const id2 = this.handleToId.get(event.handle2);

      if (!id1 || !id2) continue;

      if (event.isSensor) {
        if (event.started) {
          this.emit('sensor:enter', { object1Id: id1, object2Id: id2 });
        } else {
          this.emit('sensor:exit', { object1Id: id1, object2Id: id2 });
        }
      } else {
        if (event.started) {
          this.emit('collision:start', {
            object1Id: id1,
            object2Id: id2,
            contactPoint: event.contactPoint,
            contactNormal: event.contactNormal,
            impulse: event.impulse,
            isSensor: false,
          } as CollisionEvent);
        } else {
          this.emit('collision:end', { object1Id: id1, object2Id: id2 });
        }
      }
    }
  }

  // ===========================================================================
  // CONFIGURATION
  // ===========================================================================

  setGravity(gravity: Vector3): void {
    this.config.gravity = gravity;
    this.world.setGravity(gravity);
  }

  pause(): void {
    this.isRunning = false;
  }

  resume(): void {
    this.isRunning = true;
    this.lastStepTime = performance.now();
  }

  // ===========================================================================
  // DEBUG
  // ===========================================================================

  getDebugLines(): { start: Vector3; end: Vector3; color: number }[] {
    return this.world.getDebugRenderData();
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  dispose(): void {
    this.isRunning = false;
    this.objects.clear();
    this.handleToId.clear();
    this.world.dispose();
    this.removeAllListeners();
  }
}

// =============================================================================
// SIMULATED PHYSICS WORLD (Placeholder for Rapier)
// =============================================================================

class SimulatedPhysicsWorld {
  private bodies: Map<number, {
    type: RigidBodyType;
    position: Vector3;
    rotation: Quaternion;
    linearVelocity: Vector3;
    angularVelocity: Vector3;
    mass: number;
    gravityScale: number;
  }> = new Map();

  private colliders: Map<number, ColliderConfig> = new Map();
  private nextHandle: number = 1;
  private config: PhysicsConfig;
  private collisionEvents: Array<{
    handle1: number;
    handle2: number;
    started: boolean;
    isSensor: boolean;
    contactPoint: Vector3;
    contactNormal: Vector3;
    impulse: number;
  }> = [];

  constructor(config: PhysicsConfig) {
    this.config = config;
  }

  createRigidBody(config: RigidBodyConfig): number {
    const handle = this.nextHandle++;
    this.bodies.set(handle, {
      type: config.type,
      position: { ...config.position },
      rotation: { ...config.rotation },
      linearVelocity: { x: 0, y: 0, z: 0 },
      angularVelocity: { x: 0, y: 0, z: 0 },
      mass: config.mass ?? 1,
      gravityScale: config.gravityScale ?? 1,
    });
    return handle;
  }

  createCollider(bodyHandle: number, config: ColliderConfig): number {
    const handle = this.nextHandle++;
    this.colliders.set(handle, config);
    return handle;
  }

  removeRigidBody(handle: number): void {
    this.bodies.delete(handle);
  }

  setBodyPosition(handle: number, position: Vector3): void {
    const body = this.bodies.get(handle);
    if (body) body.position = { ...position };
  }

  setBodyRotation(handle: number, rotation: Quaternion): void {
    const body = this.bodies.get(handle);
    if (body) body.rotation = { ...rotation };
  }

  setBodyLinearVelocity(handle: number, velocity: Vector3): void {
    const body = this.bodies.get(handle);
    if (body) body.linearVelocity = { ...velocity };
  }

  setBodyAngularVelocity(handle: number, velocity: Vector3): void {
    const body = this.bodies.get(handle);
    if (body) body.angularVelocity = { ...velocity };
  }

  setBodyType(handle: number, type: RigidBodyType): void {
    const body = this.bodies.get(handle);
    if (body) body.type = type;
  }

  getBodyPosition(handle: number): Vector3 {
    return { ...this.bodies.get(handle)?.position ?? { x: 0, y: 0, z: 0 } };
  }

  getBodyRotation(handle: number): Quaternion {
    return { ...this.bodies.get(handle)?.rotation ?? { x: 0, y: 0, z: 0, w: 1 } };
  }

  getBodyLinearVelocity(handle: number): Vector3 {
    return { ...this.bodies.get(handle)?.linearVelocity ?? { x: 0, y: 0, z: 0 } };
  }

  applyImpulse(handle: number, impulse: Vector3, _point?: Vector3): void {
    const body = this.bodies.get(handle);
    if (body && body.type === 'dynamic') {
      body.linearVelocity.x += impulse.x / body.mass;
      body.linearVelocity.y += impulse.y / body.mass;
      body.linearVelocity.z += impulse.z / body.mass;
    }
  }

  applyForce(handle: number, force: Vector3, _point?: Vector3): void {
    const body = this.bodies.get(handle);
    if (body && body.type === 'dynamic') {
      const dt = this.config.timestep;
      body.linearVelocity.x += (force.x / body.mass) * dt;
      body.linearVelocity.y += (force.y / body.mass) * dt;
      body.linearVelocity.z += (force.z / body.mass) * dt;
    }
  }

  wakeBody(_handle: number): void {
    // No-op in simulation
  }

  setGravity(gravity: Vector3): void {
    this.config.gravity = gravity;
  }

  step(): void {
    const dt = this.config.timestep;

    for (const body of this.bodies.values()) {
      if (body.type !== 'dynamic') continue;

      // Apply gravity
      body.linearVelocity.y += this.config.gravity.y * body.gravityScale * dt;

      // Integrate position
      body.position.x += body.linearVelocity.x * dt;
      body.position.y += body.linearVelocity.y * dt;
      body.position.z += body.linearVelocity.z * dt;

      // Simple floor collision
      if (body.position.y < 0) {
        body.position.y = 0;
        body.linearVelocity.y = -body.linearVelocity.y * 0.5; // Bounce
      }
    }
  }

  castRay(
    origin: Vector3,
    direction: Vector3,
    maxDistance: number,
    _filterMask?: number
  ): Array<{ bodyHandle: number; point: Vector3; normal: Vector3; distance: number }> {
    const hits: Array<{ bodyHandle: number; point: Vector3; normal: Vector3; distance: number }> = [];

    for (const [handle, body] of this.bodies) {
      // Simple sphere intersection test
      const dx = body.position.x - origin.x;
      const dy = body.position.y - origin.y;
      const dz = body.position.z - origin.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      if (dist < maxDistance) {
        hits.push({
          bodyHandle: handle,
          point: { ...body.position },
          normal: { x: 0, y: 1, z: 0 },
          distance: dist,
        });
      }
    }

    return hits;
  }

  castShape(
    origin: Vector3,
    radius: number,
    direction: Vector3,
    maxDistance: number
  ): Array<{ bodyHandle: number; point: Vector3; normal: Vector3; distance: number }> {
    return this.castRay(origin, direction, maxDistance);
  }

  getContacts(handle: number): Array<{
    otherHandle: number;
    point: Vector3;
    normal: Vector3;
    impulse: number;
  }> {
    return [];
  }

  areBodiesColliding(_handle1: number, _handle2: number): boolean {
    return false;
  }

  drainCollisionEvents() {
    const events = [...this.collisionEvents];
    this.collisionEvents = [];
    return events;
  }

  getDebugRenderData(): { start: Vector3; end: Vector3; color: number }[] {
    const lines: { start: Vector3; end: Vector3; color: number }[] = [];

    for (const body of this.bodies.values()) {
      // Draw velocity vector
      lines.push({
        start: { ...body.position },
        end: {
          x: body.position.x + body.linearVelocity.x * 0.1,
          y: body.position.y + body.linearVelocity.y * 0.1,
          z: body.position.z + body.linearVelocity.z * 0.1,
        },
        color: 0x00ff00,
      });
    }

    return lines;
  }

  dispose(): void {
    this.bodies.clear();
    this.colliders.clear();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let physicsInstance: VRPhysicsEngine | null = null;

export function getVRPhysicsEngine(): VRPhysicsEngine {
  if (!physicsInstance) {
    physicsInstance = new VRPhysicsEngine();
  }
  return physicsInstance;
}

export function disposeVRPhysicsEngine(): void {
  if (physicsInstance) {
    physicsInstance.dispose();
    physicsInstance = null;
  }
}

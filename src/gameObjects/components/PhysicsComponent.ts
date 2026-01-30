/**
 * StickerNest - PhysicsComponent
 *
 * A simple 2D physics component that demonstrates how physics behaviors
 * integrate with the GameObject system. This is a minimal implementation
 * for prototyping - production use should integrate with Rapier.
 *
 * KEY INSIGHT: Physics no longer needs a separate position!
 * The PhysicsComponent reads/writes to the GameObject's transform,
 * which is automatically shared with all other components (sprites, AI, etc).
 *
 * @example
 * ```typescript
 * const ball = manager.create({
 *   name: 'Ball',
 *   transform: { position: { x: 100, y: 50 } }
 * });
 *
 * ball.addComponent(new SpriteComponent({ src: '/ball.png' }));
 * ball.addComponent(new PhysicsComponent({
 *   mass: 1,
 *   gravityScale: 1,
 *   friction: 0.1,
 *   bounciness: 0.8
 * }));
 *
 * // Ball will fall, bounce, and the sprite automatically follows!
 * ```
 *
 * @module PhysicsComponent
 * @version 1.0.0
 */

import { Component, RegisterComponent } from '../Component';
import type { IGameObject } from '../../types/gameObject';
import type { Transform } from '../../types/transform';
import { isTransform3D } from '../../types/transform';
import { eventBus } from '../../runtime/EventBus';

// ============================================================================
// TYPES
// ============================================================================

/**
 * Physics body type
 */
export type PhysicsBodyType = 'dynamic' | 'kinematic' | 'static';

/**
 * Vector2D for physics calculations
 */
export interface Vector2D {
  x: number;
  y: number;
}

/**
 * Configuration for PhysicsComponent
 */
export interface PhysicsComponentConfig {
  /** Body type (default: 'dynamic') */
  bodyType?: PhysicsBodyType;

  /** Mass in kg (default: 1) */
  mass?: number;

  /** Gravity scale (0 = no gravity, 1 = full gravity) */
  gravityScale?: number;

  /** Linear drag (air resistance) */
  linearDrag?: number;

  /** Angular drag (rotation resistance) */
  angularDrag?: number;

  /** Bounciness / restitution (0 = no bounce, 1 = perfect bounce) */
  bounciness?: number;

  /** Friction coefficient */
  friction?: number;

  /** Initial velocity */
  velocity?: Vector2D;

  /** Whether to freeze X axis movement */
  freezeX?: boolean;

  /** Whether to freeze Y axis movement */
  freezeY?: boolean;

  /** Whether to freeze rotation */
  freezeRotation?: boolean;

  /** Collision layer (bitmask) */
  layer?: number;

  /** Collision mask (what layers to collide with) */
  mask?: number;
}

/**
 * Collision event data
 */
export interface CollisionEvent {
  /** This component's GameObject */
  self: IGameObject;

  /** The other GameObject */
  other: IGameObject;

  /** Contact point in world space */
  contactPoint: Vector2D;

  /** Contact normal */
  normal: Vector2D;

  /** Relative velocity at contact */
  relativeVelocity: Vector2D;
}

// ============================================================================
// CONSTANTS
// ============================================================================

/** Default gravity (pixels per second squared) */
const DEFAULT_GRAVITY: Vector2D = { x: 0, y: 980 };

/** Minimum velocity threshold (below this, velocity becomes zero) */
const VELOCITY_THRESHOLD = 0.01;

// ============================================================================
// PHYSICS COMPONENT
// ============================================================================

/**
 * PhysicsComponent - Simple 2D physics for GameObjects
 *
 * This is a minimal physics implementation for prototyping.
 * For production games, integrate with Rapier physics engine.
 */
@RegisterComponent({
  type: 'physics',
  displayName: 'Physics',
  category: 'physics',
  description: 'Adds simple 2D physics simulation to a GameObject',
})
export class PhysicsComponent extends Component {
  static override readonly TYPE = 'physics';

  // === CONFIGURATION ===

  /** Body type */
  public bodyType: PhysicsBodyType;

  /** Mass in kg */
  public mass: number;

  /** Gravity scale */
  public gravityScale: number;

  /** Linear drag */
  public linearDrag: number;

  /** Angular drag */
  public angularDrag: number;

  /** Bounciness */
  public bounciness: number;

  /** Friction */
  public friction: number;

  /** Freeze flags */
  public freezeX: boolean;
  public freezeY: boolean;
  public freezeRotation: boolean;

  /** Collision filtering */
  public layer: number;
  public mask: number;

  // === STATE ===

  /** Current velocity */
  private _velocity: Vector2D;

  /** Angular velocity (degrees per second) */
  private _angularVelocity: number = 0;

  /** Accumulated forces for this frame */
  private _accumulatedForce: Vector2D = { x: 0, y: 0 };

  /** Accumulated torque for this frame */
  private _accumulatedTorque: number = 0;

  /** Is grounded (touching floor) */
  private _isGrounded: boolean = false;

  /** Collision callbacks */
  private collisionEnterCallbacks: ((event: CollisionEvent) => void)[] = [];
  private collisionExitCallbacks: ((event: CollisionEvent) => void)[] = [];

  constructor(config: PhysicsComponentConfig = {}) {
    super('Physics');

    this.bodyType = config.bodyType ?? 'dynamic';
    this.mass = Math.max(0.001, config.mass ?? 1);
    this.gravityScale = config.gravityScale ?? 1;
    this.linearDrag = Math.max(0, config.linearDrag ?? 0.01);
    this.angularDrag = Math.max(0, config.angularDrag ?? 0.05);
    this.bounciness = Math.max(0, Math.min(1, config.bounciness ?? 0.5));
    this.friction = Math.max(0, Math.min(1, config.friction ?? 0.3));

    this.freezeX = config.freezeX ?? false;
    this.freezeY = config.freezeY ?? false;
    this.freezeRotation = config.freezeRotation ?? false;

    this.layer = config.layer ?? 1;
    this.mask = config.mask ?? 0xffffffff;

    this._velocity = config.velocity ? { ...config.velocity } : { x: 0, y: 0 };
  }

  // === GETTERS ===

  /** Get current velocity */
  get velocity(): Vector2D {
    return { ...this._velocity };
  }

  /** Set velocity */
  set velocity(v: Vector2D) {
    this._velocity = { ...v };
  }

  /** Get angular velocity */
  get angularVelocity(): number {
    return this._angularVelocity;
  }

  /** Set angular velocity */
  set angularVelocity(v: number) {
    this._angularVelocity = v;
  }

  /** Is the object on the ground */
  get isGrounded(): boolean {
    return this._isGrounded;
  }

  /** Get speed (magnitude of velocity) */
  get speed(): number {
    return Math.sqrt(
      this._velocity.x * this._velocity.x + this._velocity.y * this._velocity.y
    );
  }

  // === PHYSICS API ===

  /**
   * Apply a force (in Newtons) at center of mass
   */
  addForce(force: Vector2D): void {
    if (this.bodyType === 'static') return;

    this._accumulatedForce.x += force.x;
    this._accumulatedForce.y += force.y;
  }

  /**
   * Apply an impulse (instant velocity change)
   */
  addImpulse(impulse: Vector2D): void {
    if (this.bodyType === 'static') return;

    this._velocity.x += impulse.x / this.mass;
    this._velocity.y += impulse.y / this.mass;
  }

  /**
   * Apply torque (rotational force)
   */
  addTorque(torque: number): void {
    if (this.bodyType === 'static' || this.freezeRotation) return;
    this._accumulatedTorque += torque;
  }

  /**
   * Apply angular impulse
   */
  addAngularImpulse(impulse: number): void {
    if (this.bodyType === 'static' || this.freezeRotation) return;
    this._angularVelocity += impulse / this.mass;
  }

  /**
   * Set velocity directly
   */
  setVelocity(x: number, y: number): void {
    this._velocity.x = x;
    this._velocity.y = y;
  }

  /**
   * Stop all movement
   */
  stop(): void {
    this._velocity = { x: 0, y: 0 };
    this._angularVelocity = 0;
    this._accumulatedForce = { x: 0, y: 0 };
    this._accumulatedTorque = 0;
  }

  /**
   * Teleport to position (bypasses physics)
   */
  teleport(x: number, y: number): void {
    this.gameObject?.setWorldPosition(x, y);
    this.stop();
  }

  // === COLLISION CALLBACKS ===

  /**
   * Register callback for collision enter
   */
  onCollisionEnter(callback: (event: CollisionEvent) => void): () => void {
    this.collisionEnterCallbacks.push(callback);
    return () => {
      const index = this.collisionEnterCallbacks.indexOf(callback);
      if (index >= 0) this.collisionEnterCallbacks.splice(index, 1);
    };
  }

  /**
   * Register callback for collision exit
   */
  onCollisionExit(callback: (event: CollisionEvent) => void): () => void {
    this.collisionExitCallbacks.push(callback);
    return () => {
      const index = this.collisionExitCallbacks.indexOf(callback);
      if (index >= 0) this.collisionExitCallbacks.splice(index, 1);
    };
  }

  // === LIFECYCLE ===

  override start(): void {
    // Register with physics world (if one exists)
    eventBus.emitSimple('physics:register', {
      gameObjectId: this.gameObject?.id,
      componentId: this.id,
      layer: this.layer,
      mask: this.mask,
    });
  }

  override fixedUpdate(fixedDeltaTime: number): void {
    if (!this.gameObject || this.bodyType === 'static') return;

    if (this.bodyType === 'dynamic') {
      this.simulatePhysics(fixedDeltaTime);
    }
  }

  override destroy(): void {
    // Unregister from physics world
    eventBus.emitSimple('physics:unregister', {
      componentId: this.id,
    });

    this.collisionEnterCallbacks = [];
    this.collisionExitCallbacks = [];
  }

  // === PHYSICS SIMULATION ===

  private simulatePhysics(dt: number): void {
    if (!this.gameObject) return;

    // Get current position
    const transform = this.gameObject.worldTransform;
    let x = this.getPositionX(transform);
    let y = this.getPositionY(transform);
    let rotation = this.getRotation(transform);

    // Apply gravity
    if (this.gravityScale !== 0) {
      this._accumulatedForce.x += DEFAULT_GRAVITY.x * this.mass * this.gravityScale;
      this._accumulatedForce.y += DEFAULT_GRAVITY.y * this.mass * this.gravityScale;
    }

    // Apply forces (F = ma, so a = F/m)
    const ax = this._accumulatedForce.x / this.mass;
    const ay = this._accumulatedForce.y / this.mass;

    // Update velocity (v = v0 + a*dt)
    this._velocity.x += ax * dt;
    this._velocity.y += ay * dt;

    // Apply drag
    this._velocity.x *= 1 - this.linearDrag;
    this._velocity.y *= 1 - this.linearDrag;

    // Clamp small velocities to zero
    if (Math.abs(this._velocity.x) < VELOCITY_THRESHOLD) this._velocity.x = 0;
    if (Math.abs(this._velocity.y) < VELOCITY_THRESHOLD) this._velocity.y = 0;

    // Update angular velocity
    const angularAccel = this._accumulatedTorque / this.mass;
    this._angularVelocity += angularAccel * dt;
    this._angularVelocity *= 1 - this.angularDrag;

    if (Math.abs(this._angularVelocity) < VELOCITY_THRESHOLD) {
      this._angularVelocity = 0;
    }

    // Apply velocity constraints
    if (this.freezeX) this._velocity.x = 0;
    if (this.freezeY) this._velocity.y = 0;
    if (this.freezeRotation) this._angularVelocity = 0;

    // Update position (x = x0 + v*dt)
    x += this._velocity.x * dt;
    y += this._velocity.y * dt;
    rotation += this._angularVelocity * dt;

    // Simple ground collision (for demo purposes)
    const groundY = 600; // Configurable ground level
    if (y > groundY && this._velocity.y > 0) {
      y = groundY;
      this._velocity.y = -this._velocity.y * this.bounciness;
      this._velocity.x *= 1 - this.friction;
      this._isGrounded = true;

      // Emit collision event
      this.emitGroundCollision(x, y);
    } else {
      this._isGrounded = false;
    }

    // Update GameObject transform
    this.gameObject.setWorldPosition(x, y);

    if (!this.freezeRotation) {
      this.gameObject.setLocalRotation(rotation);
    }

    // Clear accumulated forces
    this._accumulatedForce = { x: 0, y: 0 };
    this._accumulatedTorque = 0;
  }

  private getPositionX(transform: Transform): number {
    return transform.position.x;
  }

  private getPositionY(transform: Transform): number {
    return transform.position.y;
  }

  private getRotation(transform: Transform): number {
    if (isTransform3D(transform)) {
      return transform.rotation.z;
    }
    return transform.rotation;
  }

  private emitGroundCollision(x: number, y: number): void {
    // Simple ground collision event (placeholder for actual collision system)
    eventBus.emitSimple('physics:groundCollision', {
      gameObjectId: this.gameObject?.id,
      position: { x, y },
      velocity: { ...this._velocity },
    });
  }

  /**
   * Trigger collision enter callbacks (called by physics world)
   * @internal
   */
  _triggerCollisionEnter(event: CollisionEvent): void {
    this.collisionEnterCallbacks.forEach((cb) => cb(event));
  }

  /**
   * Trigger collision exit callbacks (called by physics world)
   * @internal
   */
  _triggerCollisionExit(event: CollisionEvent): void {
    this.collisionExitCallbacks.forEach((cb) => cb(event));
  }
}

// ============================================================================
// RIGIDBODY COMPONENT (ALIAS)
// ============================================================================

/**
 * RigidBodyComponent - Alias for PhysicsComponent (Unity naming convention)
 */
@RegisterComponent({
  type: 'rigidbody',
  displayName: 'Rigidbody',
  category: 'physics',
  description: 'Adds rigid body physics to a GameObject',
})
export class RigidBodyComponent extends PhysicsComponent {
  static override readonly TYPE = 'rigidbody';
}

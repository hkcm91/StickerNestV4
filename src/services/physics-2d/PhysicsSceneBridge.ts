/**
 * StickerNest - Physics Scene Bridge
 *
 * Bridges the Physics2DEngine with the scene physics configuration.
 * Handles:
 * - Checking if physics is enabled before running simulation
 * - Syncing gravity and other settings from scene config
 * - Auto-enabling physics when physics widgets are added
 * - Managing the physics update loop with configurable timestep
 *
 * @module PhysicsSceneBridge
 * @version 1.0.0
 */

import { eventBus } from '../../runtime/EventBus';
import physics2DEngine from './Physics2DEngine';
import { useScenePhysicsStore } from '../../state/useScenePhysicsStore';
import type { ScenePhysicsConfig, PhysicsCapabilities } from '../../types/scenePhysics';
import type { Vector2D } from '../../types/physics2d';

// ============================================================================
// TYPES
// ============================================================================

interface PhysicsUpdateStats {
  /** Time spent in physics update (ms) */
  updateTime: number;
  /** Number of bodies simulated */
  bodyCount: number;
  /** Number of collision pairs detected */
  collisionCount: number;
  /** Current timestep used */
  timestep: number;
  /** Whether physics is currently enabled */
  enabled: boolean;
}

interface PhysicsSceneBridgeOptions {
  /**
   * Default scene ID to use if none specified.
   * @default 'default'
   */
  defaultSceneId?: string;

  /**
   * Whether to automatically sync gravity from scene config.
   * @default true
   */
  autoSyncGravity?: boolean;

  /**
   * Whether to emit performance stats.
   * @default false
   */
  emitStats?: boolean;
}

// ============================================================================
// PHYSICS SCENE BRIDGE
// ============================================================================

class PhysicsSceneBridge {
  private currentSceneId: string = 'default';
  private options: Required<PhysicsSceneBridgeOptions>;
  private accumulator: number = 0;
  private lastUpdateStats: PhysicsUpdateStats | null = null;
  private unsubscribers: Array<() => void> = [];
  private isInitialized: boolean = false;

  constructor(options: PhysicsSceneBridgeOptions = {}) {
    this.options = {
      defaultSceneId: options.defaultSceneId ?? 'default',
      autoSyncGravity: options.autoSyncGravity ?? true,
      emitStats: options.emitStats ?? false,
    };
  }

  // ===========================================================================
  // INITIALIZATION
  // ===========================================================================

  /**
   * Initialize the bridge with a scene.
   */
  initialize(sceneId?: string): void {
    if (this.isInitialized) {
      this.cleanup();
    }

    this.currentSceneId = sceneId ?? this.options.defaultSceneId;

    // Initialize scene in physics store
    const store = useScenePhysicsStore.getState();
    store.initScene(this.currentSceneId);
    store.setActiveScene(this.currentSceneId);

    // Set up event listeners
    this.setupEventListeners();

    // Sync initial gravity
    if (this.options.autoSyncGravity) {
      this.syncGravityFromConfig();
    }

    this.isInitialized = true;

    console.log(`[PhysicsSceneBridge] Initialized for scene: ${this.currentSceneId}`);
  }

  /**
   * Clean up listeners and reset state.
   */
  cleanup(): void {
    this.unsubscribers.forEach((unsub) => unsub());
    this.unsubscribers = [];
    this.accumulator = 0;
    this.isInitialized = false;
  }

  /**
   * Set up event listeners for physics events.
   */
  private setupEventListeners(): void {
    // Listen for config updates to sync gravity
    const unsubConfigUpdate = eventBus.onSimple(
      'scene:physics:configUpdated',
      (data: { sceneId: string; config: Partial<ScenePhysicsConfig> }) => {
        if (data.sceneId === this.currentSceneId && this.options.autoSyncGravity) {
          if (data.config.gravity) {
            physics2DEngine.setGravity(data.config.gravity);
          }
        }
      }
    );
    this.unsubscribers.push(unsubConfigUpdate);

    // Listen for physics enabled to sync gravity
    const unsubEnabled = eventBus.onSimple(
      'scene:physics:enabled',
      (data: { sceneId: string; config: ScenePhysicsConfig }) => {
        if (data.sceneId === this.currentSceneId) {
          physics2DEngine.setGravity(data.config.gravity);
          console.log(`[PhysicsSceneBridge] Physics enabled for scene: ${this.currentSceneId}`);
        }
      }
    );
    this.unsubscribers.push(unsubEnabled);

    // Listen for physics disabled
    const unsubDisabled = eventBus.onSimple(
      'scene:physics:disabled',
      (data: { sceneId: string }) => {
        if (data.sceneId === this.currentSceneId) {
          console.log(`[PhysicsSceneBridge] Physics disabled for scene: ${this.currentSceneId}`);
        }
      }
    );
    this.unsubscribers.push(unsubDisabled);
  }

  // ===========================================================================
  // PHYSICS CONTROL
  // ===========================================================================

  /**
   * Enable physics for the current scene.
   */
  enablePhysics(): void {
    const store = useScenePhysicsStore.getState();
    store.enablePhysics(this.currentSceneId);
    this.syncGravityFromConfig();
  }

  /**
   * Disable physics for the current scene.
   * @param manual - If true, prevents auto-enable from re-enabling
   */
  disablePhysics(manual: boolean = false): void {
    const store = useScenePhysicsStore.getState();
    store.disablePhysics(this.currentSceneId, manual);
  }

  /**
   * Toggle physics for the current scene.
   */
  togglePhysics(): void {
    const store = useScenePhysicsStore.getState();
    store.togglePhysics(this.currentSceneId);
  }

  /**
   * Check if physics is enabled for the current scene.
   */
  isPhysicsEnabled(): boolean {
    const store = useScenePhysicsStore.getState();
    return store.isPhysicsEnabled(this.currentSceneId);
  }

  /**
   * Get the current physics configuration.
   */
  getConfig(): ScenePhysicsConfig {
    const store = useScenePhysicsStore.getState();
    return store.getConfig(this.currentSceneId);
  }

  /**
   * Update the physics configuration.
   */
  updateConfig(config: Partial<ScenePhysicsConfig>): void {
    const store = useScenePhysicsStore.getState();
    store.updateConfig(config, this.currentSceneId);
  }

  // ===========================================================================
  // WIDGET TRACKING
  // ===========================================================================

  /**
   * Register a physics widget.
   * This may trigger auto-enable if configured.
   */
  registerPhysicsWidget(widgetId: string, capabilities: PhysicsCapabilities): void {
    const store = useScenePhysicsStore.getState();
    store.registerPhysicsWidget(widgetId, capabilities, this.currentSceneId);

    // Sync gravity if physics was just enabled
    if (this.isPhysicsEnabled()) {
      this.syncGravityFromConfig();
    }
  }

  /**
   * Unregister a physics widget.
   */
  unregisterPhysicsWidget(widgetId: string): void {
    const store = useScenePhysicsStore.getState();
    store.unregisterPhysicsWidget(widgetId, this.currentSceneId);
  }

  /**
   * Check if a widget has physics capabilities registered.
   */
  hasPhysicsWidget(widgetId: string): boolean {
    const store = useScenePhysicsStore.getState();
    return store.hasPhysicsWidget(widgetId, this.currentSceneId);
  }

  /**
   * Get the count of physics widgets in the scene.
   */
  getPhysicsWidgetCount(): number {
    const store = useScenePhysicsStore.getState();
    return store.getPhysicsWidgetCount(this.currentSceneId);
  }

  // ===========================================================================
  // SIMULATION
  // ===========================================================================

  /**
   * Run a physics simulation step.
   * This is the main entry point called from the game/render loop.
   *
   * @param deltaTime - Time since last frame in seconds
   * @returns Whether physics was actually simulated
   */
  step(deltaTime: number): boolean {
    // Skip if physics is disabled - no CPU cost
    if (!this.isPhysicsEnabled()) {
      this.lastUpdateStats = {
        updateTime: 0,
        bodyCount: 0,
        collisionCount: 0,
        timestep: 0,
        enabled: false,
      };
      return false;
    }

    const config = this.getConfig();
    const startTime = performance.now();

    // Clamp delta time to prevent spiral of death
    const maxDelta = config.timestep?.maxDelta ?? 0.1;
    const clampedDelta = Math.min(deltaTime, maxDelta);

    // Determine timestep strategy
    const fixedTimestep = config.timestep?.fixed;
    const useAccumulator = config.timestep?.useAccumulator ?? true;

    if (fixedTimestep && useAccumulator) {
      // Fixed timestep with accumulator
      this.accumulator += clampedDelta;

      while (this.accumulator >= fixedTimestep) {
        physics2DEngine.step(fixedTimestep);
        this.accumulator -= fixedTimestep;
      }
    } else if (fixedTimestep) {
      // Fixed timestep without accumulator (may drift)
      physics2DEngine.step(fixedTimestep);
    } else {
      // Variable timestep
      physics2DEngine.step(clampedDelta);
    }

    // Handle world bounds if configured
    if (config.worldBounds && config.boundsAction !== 'none') {
      this.handleWorldBounds(config);
    }

    // Update stats
    const endTime = performance.now();
    const bodies = physics2DEngine.getAllBodies();

    this.lastUpdateStats = {
      updateTime: endTime - startTime,
      bodyCount: bodies.length,
      collisionCount: 0, // Would need access to collision pair count
      timestep: fixedTimestep ?? clampedDelta,
      enabled: true,
    };

    // Emit stats if configured
    if (this.options.emitStats) {
      eventBus.emitSimple('physics:stats', this.lastUpdateStats);
    }

    return true;
  }

  /**
   * Handle bodies that have exited world bounds.
   */
  private handleWorldBounds(config: ScenePhysicsConfig): void {
    if (!config.worldBounds) return;

    const { width, height } = config.worldBounds;
    const bodies = physics2DEngine.getAllBodies();

    for (const body of bodies) {
      const pos = body.position;
      const outOfBounds =
        pos.x < 0 || pos.x > width || pos.y < 0 || pos.y > height;

      if (!outOfBounds) continue;

      switch (config.boundsAction) {
        case 'destroy':
          physics2DEngine.destroyBody(body.id);
          eventBus.emitSimple('physics:bodyDestroyed', {
            bodyId: body.id,
            gameObjectId: body.gameObjectId,
            reason: 'out-of-bounds',
          });
          break;

        case 'wrap':
          let newX = pos.x;
          let newY = pos.y;
          if (pos.x < 0) newX = width + pos.x;
          if (pos.x > width) newX = pos.x - width;
          if (pos.y < 0) newY = height + pos.y;
          if (pos.y > height) newY = pos.y - height;
          physics2DEngine.setPosition(body.id, { x: newX, y: newY });
          break;

        case 'bounce':
          // Bounce off world bounds
          if (pos.x < 0 || pos.x > width) {
            physics2DEngine.setVelocity(body.id, {
              x: -body.velocity.x * body.bounciness,
              y: body.velocity.y,
            });
            physics2DEngine.setPosition(body.id, {
              x: Math.max(0, Math.min(width, pos.x)),
              y: pos.y,
            });
          }
          if (pos.y < 0 || pos.y > height) {
            physics2DEngine.setVelocity(body.id, {
              x: body.velocity.x,
              y: -body.velocity.y * body.bounciness,
            });
            physics2DEngine.setPosition(body.id, {
              x: pos.x,
              y: Math.max(0, Math.min(height, pos.y)),
            });
          }
          break;
      }
    }
  }

  // ===========================================================================
  // GRAVITY
  // ===========================================================================

  /**
   * Set gravity for the current scene.
   */
  setGravity(gravity: Vector2D): void {
    const store = useScenePhysicsStore.getState();
    store.setGravity(gravity, this.currentSceneId);
    physics2DEngine.setGravity(gravity);
  }

  /**
   * Get current gravity.
   */
  getGravity(): Vector2D {
    return physics2DEngine.getGravity();
  }

  /**
   * Sync gravity from scene config to physics engine.
   */
  private syncGravityFromConfig(): void {
    const config = this.getConfig();
    physics2DEngine.setGravity(config.gravity);
  }

  // ===========================================================================
  // STATS
  // ===========================================================================

  /**
   * Get the last update stats.
   */
  getLastUpdateStats(): PhysicsUpdateStats | null {
    return this.lastUpdateStats;
  }

  // ===========================================================================
  // SCENE SWITCHING
  // ===========================================================================

  /**
   * Switch to a different scene.
   */
  switchScene(sceneId: string): void {
    if (this.currentSceneId === sceneId) return;

    this.currentSceneId = sceneId;

    const store = useScenePhysicsStore.getState();
    store.setActiveScene(sceneId);

    // Reset accumulator for new scene
    this.accumulator = 0;

    // Sync gravity
    if (this.options.autoSyncGravity) {
      this.syncGravityFromConfig();
    }

    console.log(`[PhysicsSceneBridge] Switched to scene: ${sceneId}`);
  }

  /**
   * Get the current scene ID.
   */
  getCurrentSceneId(): string {
    return this.currentSceneId;
  }
}

// ============================================================================
// SINGLETON INSTANCE
// ============================================================================

/**
 * Singleton instance of the physics scene bridge.
 * Use this for most operations.
 */
export const physicsSceneBridge = new PhysicsSceneBridge();

/**
 * Create a new physics scene bridge with custom options.
 * Use this if you need multiple bridges or custom configuration.
 */
export function createPhysicsSceneBridge(options?: PhysicsSceneBridgeOptions): PhysicsSceneBridge {
  return new PhysicsSceneBridge(options);
}

export default physicsSceneBridge;

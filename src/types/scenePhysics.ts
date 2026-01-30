/**
 * StickerNest - Scene Physics Configuration Types
 *
 * Configuration types for per-scene physics settings with opt-in behavior.
 * Physics is OFF by default but auto-enables when a physics widget is added.
 *
 * @module scenePhysics
 * @version 1.0.0
 */

import type { Vector2D } from './physics2d';

// ============================================================================
// SCENE PHYSICS CONFIGURATION
// ============================================================================

/**
 * Scene-level physics configuration.
 * Controls whether physics simulation runs and how it behaves.
 */
export interface ScenePhysicsConfig {
  /**
   * Whether physics simulation is enabled for this scene.
   * When false, physics step() is skipped entirely (no CPU cost).
   * @default false
   */
  enabled: boolean;

  /**
   * Whether to auto-enable physics when a physics widget is added.
   * If true, adding a widget with capabilities.physics = true will
   * automatically set enabled = true.
   * @default true
   */
  autoEnable: boolean;

  /**
   * Gravity vector applied to all dynamic bodies.
   * @default { x: 0, y: 980 } (downward gravity)
   */
  gravity: Vector2D;

  /**
   * World bounds for physics simulation.
   * Bodies exiting these bounds can be optionally destroyed or wrapped.
   * If undefined, world is unbounded.
   */
  worldBounds?: {
    width: number;
    height: number;
  };

  /**
   * What happens when a body exits world bounds.
   * - 'none': Nothing, body continues outside bounds
   * - 'destroy': Remove the body from simulation
   * - 'wrap': Wrap to opposite side
   * - 'bounce': Bounce off world bounds
   * @default 'none'
   */
  boundsAction?: 'none' | 'destroy' | 'wrap' | 'bounce';

  /**
   * Physics simulation timestep settings.
   */
  timestep?: {
    /**
     * Fixed timestep in seconds (for deterministic simulation).
     * If undefined, uses variable timestep from deltaTime.
     * @default undefined (variable timestep)
     */
    fixed?: number;

    /**
     * Maximum timestep to prevent spiral of death.
     * @default 0.1 (100ms)
     */
    maxDelta?: number;

    /**
     * Whether to use accumulator for fixed timestep.
     * @default true
     */
    useAccumulator?: boolean;
  };

  /**
   * Debug visualization options.
   */
  debug?: {
    /**
     * Show collision shapes.
     * @default false
     */
    showColliders: boolean;

    /**
     * Show velocity vectors.
     * @default false
     */
    showVelocity: boolean;

    /**
     * Show contact points.
     * @default false
     */
    showContacts: boolean;

    /**
     * Show spatial hash grid.
     * @default false
     */
    showGrid: boolean;
  };
}

/**
 * Default scene physics configuration.
 * Physics is OFF by default but will auto-enable when needed.
 */
export const DEFAULT_SCENE_PHYSICS_CONFIG: ScenePhysicsConfig = {
  enabled: false,
  autoEnable: true,
  gravity: { x: 0, y: 980 },
  boundsAction: 'none',
  timestep: {
    maxDelta: 0.1,
    useAccumulator: true,
  },
  debug: {
    showColliders: false,
    showVelocity: false,
    showContacts: false,
    showGrid: false,
  },
};

// ============================================================================
// PHYSICS WIDGET DETECTION
// ============================================================================

/**
 * Extended widget capabilities to include physics flag.
 * This extends WidgetCapabilities from widgetCategory.ts.
 */
export interface PhysicsCapabilities {
  /**
   * Whether this widget uses the physics engine.
   * When true and autoEnable is true, adding this widget
   * will automatically enable physics for the scene.
   */
  physics?: boolean;

  /**
   * Physics body type this widget creates.
   * - 'dynamic': Affected by forces and gravity
   * - 'kinematic': Moves but not affected by forces
   * - 'static': Never moves
   * @default 'dynamic'
   */
  physicsBodyType?: 'dynamic' | 'kinematic' | 'static';

  /**
   * Whether this widget acts as a trigger volume (no collision response).
   * @default false
   */
  physicsTrigger?: boolean;
}

/**
 * Scene physics event types emitted via eventBus.
 */
export interface ScenePhysicsEvents {
  /**
   * Emitted when physics is enabled for a scene.
   */
  'scene:physics:enabled': {
    sceneId: string;
    config: ScenePhysicsConfig;
  };

  /**
   * Emitted when physics is disabled for a scene.
   */
  'scene:physics:disabled': {
    sceneId: string;
  };

  /**
   * Emitted when physics config is updated.
   */
  'scene:physics:configUpdated': {
    sceneId: string;
    config: Partial<ScenePhysicsConfig>;
  };

  /**
   * Emitted when a physics widget is added (for auto-enable detection).
   */
  'scene:physics:widgetAdded': {
    sceneId: string;
    widgetId: string;
    capabilities: PhysicsCapabilities;
  };

  /**
   * Emitted when a physics widget is removed.
   */
  'scene:physics:widgetRemoved': {
    sceneId: string;
    widgetId: string;
  };
}

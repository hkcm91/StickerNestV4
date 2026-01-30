/**
 * StickerNest - Scene Physics Store
 *
 * Zustand store for managing per-scene physics configuration.
 * Provides methods to enable/disable physics and update settings.
 *
 * @module useScenePhysicsStore
 * @version 1.0.0
 */

import { create } from 'zustand';
import { subscribeWithSelector, persist } from 'zustand/middleware';
import type { ScenePhysicsConfig, PhysicsCapabilities } from '../types/scenePhysics';
import { DEFAULT_SCENE_PHYSICS_CONFIG } from '../types/scenePhysics';
import type { Vector2D } from '../types/physics2d';
import { eventBus } from '../runtime/EventBus';

// ============================================================================
// TYPES
// ============================================================================

/**
 * Tracked physics widget info
 */
interface TrackedPhysicsWidget {
  widgetId: string;
  capabilities: PhysicsCapabilities;
  addedAt: number;
}

/**
 * Per-scene physics state
 */
interface ScenePhysicsState {
  /** Physics configuration */
  config: ScenePhysicsConfig;
  /** Widgets with physics capabilities in this scene */
  physicsWidgets: Map<string, TrackedPhysicsWidget>;
  /** Number of physics widgets (for quick access) */
  physicsWidgetCount: number;
  /** Whether physics was manually disabled (prevents auto-enable) */
  manuallyDisabled: boolean;
}

/**
 * Store state - manages physics for multiple scenes
 */
interface ScenePhysicsStoreState {
  /** Per-scene physics state, keyed by scene ID */
  scenes: Map<string, ScenePhysicsState>;

  /** Currently active scene ID */
  activeSceneId: string | null;
}

/**
 * Store actions
 */
interface ScenePhysicsStoreActions {
  // === Scene Management ===

  /**
   * Set the active scene.
   */
  setActiveScene: (sceneId: string) => void;

  /**
   * Initialize physics state for a scene.
   */
  initScene: (sceneId: string, config?: Partial<ScenePhysicsConfig>) => void;

  /**
   * Remove physics state for a scene.
   */
  removeScene: (sceneId: string) => void;

  // === Physics Control ===

  /**
   * Enable physics for a scene.
   */
  enablePhysics: (sceneId?: string) => void;

  /**
   * Disable physics for a scene.
   * @param manual - If true, prevents auto-enable from re-enabling
   */
  disablePhysics: (sceneId?: string, manual?: boolean) => void;

  /**
   * Toggle physics enabled state.
   */
  togglePhysics: (sceneId?: string) => void;

  /**
   * Check if physics is enabled for a scene.
   */
  isPhysicsEnabled: (sceneId?: string) => boolean;

  // === Configuration ===

  /**
   * Update physics configuration for a scene.
   */
  updateConfig: (config: Partial<ScenePhysicsConfig>, sceneId?: string) => void;

  /**
   * Set gravity for a scene.
   */
  setGravity: (gravity: Vector2D, sceneId?: string) => void;

  /**
   * Set world bounds for a scene.
   */
  setWorldBounds: (bounds: { width: number; height: number } | undefined, sceneId?: string) => void;

  /**
   * Get physics configuration for a scene.
   */
  getConfig: (sceneId?: string) => ScenePhysicsConfig;

  /**
   * Reset physics configuration to defaults.
   */
  resetConfig: (sceneId?: string) => void;

  // === Widget Tracking ===

  /**
   * Register a physics widget (for auto-enable detection).
   */
  registerPhysicsWidget: (widgetId: string, capabilities: PhysicsCapabilities, sceneId?: string) => void;

  /**
   * Unregister a physics widget.
   */
  unregisterPhysicsWidget: (widgetId: string, sceneId?: string) => void;

  /**
   * Get count of physics widgets in a scene.
   */
  getPhysicsWidgetCount: (sceneId?: string) => number;

  /**
   * Check if a widget has physics capabilities.
   */
  hasPhysicsWidget: (widgetId: string, sceneId?: string) => boolean;

  // === Debug ===

  /**
   * Toggle debug visualization options.
   */
  toggleDebug: (option: keyof NonNullable<ScenePhysicsConfig['debug']>, sceneId?: string) => void;

  /**
   * Set all debug options at once.
   */
  setDebugOptions: (options: Partial<NonNullable<ScenePhysicsConfig['debug']>>, sceneId?: string) => void;
}

type ScenePhysicsStore = ScenePhysicsStoreState & ScenePhysicsStoreActions;

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Create default scene physics state
 */
function createDefaultSceneState(config?: Partial<ScenePhysicsConfig>): ScenePhysicsState {
  return {
    config: { ...DEFAULT_SCENE_PHYSICS_CONFIG, ...config },
    physicsWidgets: new Map(),
    physicsWidgetCount: 0,
    manuallyDisabled: false,
  };
}

/**
 * Clone a scene state immutably
 */
function cloneSceneState(scene: ScenePhysicsState): ScenePhysicsState {
  return {
    config: { ...scene.config },
    physicsWidgets: new Map(scene.physicsWidgets),
    physicsWidgetCount: scene.physicsWidgetCount,
    manuallyDisabled: scene.manuallyDisabled,
  };
}

// ============================================================================
// STORE
// ============================================================================

export const useScenePhysicsStore = create<ScenePhysicsStore>()(
  subscribeWithSelector(
    persist(
      (set, get) => ({
        // === Initial State ===
        scenes: new Map(),
        activeSceneId: null,

        // === Scene Management ===

        setActiveScene: (sceneId) => {
          const currentScenes = get().scenes;
          const newScenes = new Map(currentScenes);

          if (!newScenes.has(sceneId)) {
            newScenes.set(sceneId, createDefaultSceneState());
          }

          set({
            activeSceneId: sceneId,
            scenes: newScenes,
          });
        },

        initScene: (sceneId, config) => {
          const currentScenes = get().scenes;
          const newScenes = new Map(currentScenes);

          if (!newScenes.has(sceneId)) {
            newScenes.set(sceneId, createDefaultSceneState(config));
          } else if (config) {
            const scene = newScenes.get(sceneId)!;
            const newScene = cloneSceneState(scene);
            newScene.config = { ...newScene.config, ...config };
            newScenes.set(sceneId, newScene);
          }

          set({ scenes: newScenes });
        },

        removeScene: (sceneId) => {
          const currentScenes = get().scenes;
          const newScenes = new Map(currentScenes);
          newScenes.delete(sceneId);

          set({
            scenes: newScenes,
            activeSceneId: get().activeSceneId === sceneId ? null : get().activeSceneId,
          });
        },

        // === Physics Control ===

        enablePhysics: (sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          const scene = currentScenes.get(targetSceneId);

          if (scene && !scene.config.enabled) {
            const newScenes = new Map(currentScenes);
            const newScene = cloneSceneState(scene);
            newScene.config.enabled = true;
            newScene.manuallyDisabled = false;
            newScenes.set(targetSceneId, newScene);

            set({ scenes: newScenes });

            // Emit event
            eventBus.emitSimple('scene:physics:enabled', { sceneId: targetSceneId, config: newScene.config });
          }
        },

        disablePhysics: (sceneId, manual = false) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          const scene = currentScenes.get(targetSceneId);

          if (scene && scene.config.enabled) {
            const newScenes = new Map(currentScenes);
            const newScene = cloneSceneState(scene);
            newScene.config.enabled = false;
            newScene.manuallyDisabled = manual;
            newScenes.set(targetSceneId, newScene);

            set({ scenes: newScenes });

            // Emit event
            eventBus.emitSimple('scene:physics:disabled', { sceneId: targetSceneId });
          }
        },

        togglePhysics: (sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const isEnabled = get().isPhysicsEnabled(targetSceneId);
          if (isEnabled) {
            get().disablePhysics(targetSceneId, true);
          } else {
            get().enablePhysics(targetSceneId);
          }
        },

        isPhysicsEnabled: (sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return false;

          const scene = get().scenes.get(targetSceneId);
          return scene?.config.enabled ?? false;
        },

        // === Configuration ===

        updateConfig: (config, sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          const scene = currentScenes.get(targetSceneId);

          if (scene) {
            const newScenes = new Map(currentScenes);
            const newScene = cloneSceneState(scene);
            newScene.config = { ...newScene.config, ...config };
            newScenes.set(targetSceneId, newScene);

            set({ scenes: newScenes });

            // Emit event
            eventBus.emitSimple('scene:physics:configUpdated', { sceneId: targetSceneId, config });
          }
        },

        setGravity: (gravity, sceneId) => {
          get().updateConfig({ gravity }, sceneId);
        },

        setWorldBounds: (bounds, sceneId) => {
          get().updateConfig({ worldBounds: bounds }, sceneId);
        },

        getConfig: (sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return DEFAULT_SCENE_PHYSICS_CONFIG;

          const scene = get().scenes.get(targetSceneId);
          return scene?.config ?? DEFAULT_SCENE_PHYSICS_CONFIG;
        },

        resetConfig: (sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          const scene = currentScenes.get(targetSceneId);

          if (scene) {
            const newScenes = new Map(currentScenes);
            const newScene = cloneSceneState(scene);
            newScene.config = { ...DEFAULT_SCENE_PHYSICS_CONFIG };
            newScene.manuallyDisabled = false;
            newScenes.set(targetSceneId, newScene);

            set({ scenes: newScenes });
          }
        },

        // === Widget Tracking ===

        registerPhysicsWidget: (widgetId, capabilities, sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          let scene = currentScenes.get(targetSceneId);
          const newScenes = new Map(currentScenes);

          if (!scene) {
            scene = createDefaultSceneState();
          } else {
            scene = cloneSceneState(scene);
          }

          // Add widget to tracking
          scene.physicsWidgets.set(widgetId, {
            widgetId,
            capabilities,
            addedAt: Date.now(),
          });
          scene.physicsWidgetCount = scene.physicsWidgets.size;

          // Auto-enable physics if configured and not manually disabled
          let didAutoEnable = false;
          if (scene.config.autoEnable && !scene.manuallyDisabled && !scene.config.enabled) {
            scene.config = { ...scene.config, enabled: true };
            didAutoEnable = true;
          }

          newScenes.set(targetSceneId, scene);
          set({ scenes: newScenes });

          // Emit widget added event
          eventBus.emitSimple('scene:physics:widgetAdded', {
            sceneId: targetSceneId,
            widgetId,
            capabilities,
          });

          // Emit enabled event if we just auto-enabled
          if (didAutoEnable) {
            eventBus.emitSimple('scene:physics:enabled', {
              sceneId: targetSceneId,
              config: scene.config,
            });
          }
        },

        unregisterPhysicsWidget: (widgetId, sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          const scene = currentScenes.get(targetSceneId);

          if (scene) {
            const newScenes = new Map(currentScenes);
            const newScene = cloneSceneState(scene);
            newScene.physicsWidgets.delete(widgetId);
            newScene.physicsWidgetCount = newScene.physicsWidgets.size;
            newScenes.set(targetSceneId, newScene);

            set({ scenes: newScenes });

            // Emit widget removed event
            eventBus.emitSimple('scene:physics:widgetRemoved', {
              sceneId: targetSceneId,
              widgetId,
            });
          }
        },

        getPhysicsWidgetCount: (sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return 0;

          const scene = get().scenes.get(targetSceneId);
          return scene?.physicsWidgetCount ?? 0;
        },

        hasPhysicsWidget: (widgetId, sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return false;

          const scene = get().scenes.get(targetSceneId);
          return scene?.physicsWidgets.has(widgetId) ?? false;
        },

        // === Debug ===

        toggleDebug: (option, sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          const scene = currentScenes.get(targetSceneId);

          if (scene) {
            const newScenes = new Map(currentScenes);
            const newScene = cloneSceneState(scene);

            const currentDebug = newScene.config.debug ?? {
              showColliders: false,
              showVelocity: false,
              showContacts: false,
              showGrid: false,
            };

            newScene.config = {
              ...newScene.config,
              debug: {
                ...currentDebug,
                [option]: !currentDebug[option],
              },
            };

            newScenes.set(targetSceneId, newScene);
            set({ scenes: newScenes });
          }
        },

        setDebugOptions: (options, sceneId) => {
          const targetSceneId = sceneId ?? get().activeSceneId;
          if (!targetSceneId) return;

          const currentScenes = get().scenes;
          const scene = currentScenes.get(targetSceneId);

          if (scene) {
            const newScenes = new Map(currentScenes);
            const newScene = cloneSceneState(scene);

            const currentDebug = newScene.config.debug ?? {
              showColliders: false,
              showVelocity: false,
              showContacts: false,
              showGrid: false,
            };

            newScene.config = {
              ...newScene.config,
              debug: {
                ...currentDebug,
                ...options,
              },
            };

            newScenes.set(targetSceneId, newScene);
            set({ scenes: newScenes });
          }
        },
      }),
      {
        name: 'stickernest-scene-physics',
        // Only persist config, not runtime widget tracking
        partialize: (state) => ({
          scenes: new Map(
            Array.from(state.scenes.entries()).map(([id, scene]) => [
              id,
              {
                config: scene.config,
                physicsWidgets: new Map(),
                physicsWidgetCount: 0,
                manuallyDisabled: scene.manuallyDisabled,
              },
            ])
          ),
          activeSceneId: state.activeSceneId,
        }),
      }
    )
  )
);

// ============================================================================
// SELECTORS
// ============================================================================

/**
 * Select physics enabled state for active scene
 */
export const selectPhysicsEnabled = (state: ScenePhysicsStore): boolean => {
  if (!state.activeSceneId) return false;
  return state.scenes.get(state.activeSceneId)?.config.enabled ?? false;
};

/**
 * Select physics config for active scene
 */
export const selectPhysicsConfig = (state: ScenePhysicsStore): ScenePhysicsConfig => {
  if (!state.activeSceneId) return DEFAULT_SCENE_PHYSICS_CONFIG;
  return state.scenes.get(state.activeSceneId)?.config ?? DEFAULT_SCENE_PHYSICS_CONFIG;
};

/**
 * Select gravity for active scene
 */
export const selectGravity = (state: ScenePhysicsStore): Vector2D => {
  return selectPhysicsConfig(state).gravity;
};

/**
 * Select debug options for active scene
 */
export const selectDebugOptions = (state: ScenePhysicsStore) => {
  return selectPhysicsConfig(state).debug;
};

/**
 * Select physics widget count for active scene
 */
export const selectPhysicsWidgetCount = (state: ScenePhysicsStore): number => {
  if (!state.activeSceneId) return 0;
  return state.scenes.get(state.activeSceneId)?.physicsWidgetCount ?? 0;
};

// ============================================================================
// HOOKS
// ============================================================================

/**
 * Hook to get physics enabled state for active scene
 */
export const usePhysicsEnabled = () => {
  return useScenePhysicsStore(selectPhysicsEnabled);
};

/**
 * Hook to get physics config for active scene
 */
export const usePhysicsConfig = () => {
  return useScenePhysicsStore(selectPhysicsConfig);
};

/**
 * Hook to get gravity for active scene
 */
export const useGravity = () => {
  return useScenePhysicsStore(selectGravity);
};

export default useScenePhysicsStore;

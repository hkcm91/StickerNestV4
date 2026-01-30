/**
 * StickerNest - GameObject Store
 *
 * Zustand store for managing GameObjects in React.
 * Provides reactive state updates when GameObjects change.
 *
 * @module useGameObjectStore
 * @version 1.0.0
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  IGameObject,
  IComponent,
  GameObjectConfig,
  GameObjectQuery,
  GameObjectTag,
} from '../types/gameObject';
import {
  GameObjectManager,
  getGameObjectManager,
} from '../gameObjects/GameObjectManager';
import { eventBus } from '../runtime/EventBus';

// ============================================================================
// TYPES
// ============================================================================

/**
 * Store state
 */
interface GameObjectStoreState {
  /** Map of GameObject IDs to their data (for reactivity) */
  gameObjectIds: string[];

  /** Last update timestamp (for forcing re-renders) */
  lastUpdate: number;

  /** Whether the manager is running */
  isRunning: boolean;

  /** Whether the manager is paused */
  isPaused: boolean;

  /** Selected GameObject IDs (for editor) */
  selectedIds: Set<string>;
}

/**
 * Store actions
 */
interface GameObjectStoreActions {
  // === GAMEOBJECT MANAGEMENT ===

  /** Create a new GameObject */
  create: (config?: GameObjectConfig) => IGameObject;

  /** Get a GameObject by ID */
  get: (id: string) => IGameObject | null;

  /** Destroy a GameObject */
  destroy: (id: string, cascade?: boolean) => boolean;

  /** Find GameObjects matching query */
  find: (query: GameObjectQuery) => IGameObject[];

  /** Find first GameObject matching query */
  findFirst: (query: GameObjectQuery) => IGameObject | null;

  /** Find GameObjects by tag */
  findByTag: (tag: GameObjectTag) => IGameObject[];

  /** Find GameObjects by name */
  findByName: (name: string) => IGameObject[];

  /** Get all root GameObjects */
  getRoots: () => IGameObject[];

  /** Get all GameObjects */
  getAll: () => IGameObject[];

  /** Get total count */
  getCount: () => number;

  // === LIFECYCLE ===

  /** Start the update loop */
  start: () => void;

  /** Stop the update loop */
  stop: () => void;

  /** Pause updates */
  pause: () => void;

  /** Resume updates */
  resume: () => void;

  /** Clear all GameObjects */
  clear: () => void;

  // === SELECTION (FOR EDITOR) ===

  /** Select a GameObject */
  select: (id: string, additive?: boolean) => void;

  /** Deselect a GameObject */
  deselect: (id: string) => void;

  /** Clear selection */
  clearSelection: () => void;

  /** Get selected GameObjects */
  getSelected: () => IGameObject[];

  // === INTERNAL ===

  /** Refresh state from manager */
  _refresh: () => void;

  /** Get the underlying manager */
  _getManager: () => GameObjectManager;
}

type GameObjectStore = GameObjectStoreState & GameObjectStoreActions;

// ============================================================================
// STORE IMPLEMENTATION
// ============================================================================

export const useGameObjectStore = create<GameObjectStore>()(
  subscribeWithSelector((set, get) => {
    // Get the singleton manager
    const manager = getGameObjectManager();

    // Subscribe to manager events for reactivity
    const setupEventListeners = () => {
      eventBus.onSimple('gameObjectManager:created', () => get()._refresh());
      eventBus.onSimple('gameObjectManager:destroyed', () => get()._refresh());
      eventBus.onSimple('gameObjectManager:started', () =>
        set({ isRunning: true, isPaused: false })
      );
      eventBus.onSimple('gameObjectManager:stopped', () =>
        set({ isRunning: false })
      );
      eventBus.onSimple('gameObjectManager:paused', () => set({ isPaused: true }));
      eventBus.onSimple('gameObjectManager:resumed', () => set({ isPaused: false }));
      eventBus.onSimple('gameObjectManager:cleared', () =>
        set({ gameObjectIds: [], selectedIds: new Set() })
      );
    };

    // Initialize event listeners
    setupEventListeners();

    return {
      // === STATE ===
      gameObjectIds: [],
      lastUpdate: Date.now(),
      isRunning: false,
      isPaused: false,
      selectedIds: new Set(),

      // === GAMEOBJECT MANAGEMENT ===

      create: (config) => {
        const gameObject = manager.create(config);
        get()._refresh();
        return gameObject;
      },

      get: (id) => {
        return manager.get(id);
      },

      destroy: (id, cascade = true) => {
        const result = manager.destroy(id, cascade);
        if (result) {
          // Remove from selection
          const { selectedIds } = get();
          if (selectedIds.has(id)) {
            const newSelected = new Set(selectedIds);
            newSelected.delete(id);
            set({ selectedIds: newSelected });
          }
          get()._refresh();
        }
        return result;
      },

      find: (query) => {
        return manager.find(query);
      },

      findFirst: (query) => {
        return manager.findFirst(query);
      },

      findByTag: (tag) => {
        return manager.findByTag(tag);
      },

      findByName: (name) => {
        return manager.findByName(name);
      },

      getRoots: () => {
        return manager.getRoots();
      },

      getAll: () => {
        return manager.getAll();
      },

      getCount: () => {
        return manager.getCount();
      },

      // === LIFECYCLE ===

      start: () => {
        manager.start();
      },

      stop: () => {
        manager.stop();
      },

      pause: () => {
        manager.pause();
      },

      resume: () => {
        manager.resume();
      },

      clear: () => {
        manager.clear();
      },

      // === SELECTION ===

      select: (id, additive = false) => {
        const { selectedIds } = get();
        const newSelected = additive ? new Set(selectedIds) : new Set<string>();
        newSelected.add(id);
        set({ selectedIds: newSelected });
      },

      deselect: (id) => {
        const { selectedIds } = get();
        if (selectedIds.has(id)) {
          const newSelected = new Set(selectedIds);
          newSelected.delete(id);
          set({ selectedIds: newSelected });
        }
      },

      clearSelection: () => {
        set({ selectedIds: new Set() });
      },

      getSelected: () => {
        const { selectedIds } = get();
        return Array.from(selectedIds)
          .map((id) => manager.get(id))
          .filter((go): go is IGameObject => go !== null);
      },

      // === INTERNAL ===

      _refresh: () => {
        set({
          gameObjectIds: manager.getAll().map((go) => go.id),
          lastUpdate: Date.now(),
        });
      },

      _getManager: () => manager,
    };
  })
);

// ============================================================================
// SELECTORS
// ============================================================================

/**
 * Select a specific GameObject by ID
 */
export const selectGameObject = (id: string) => (state: GameObjectStore) =>
  state.get(id);

/**
 * Select all GameObject IDs
 */
export const selectGameObjectIds = (state: GameObjectStore) =>
  state.gameObjectIds;

/**
 * Select running state
 */
export const selectIsRunning = (state: GameObjectStore) => state.isRunning;

/**
 * Select paused state
 */
export const selectIsPaused = (state: GameObjectStore) => state.isPaused;

/**
 * Select selected GameObject IDs
 */
export const selectSelectedIds = (state: GameObjectStore) =>
  Array.from(state.selectedIds);

/**
 * Select count
 */
export const selectCount = (state: GameObjectStore) => state.getCount();

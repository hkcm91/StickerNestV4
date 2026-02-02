/**
 * StickerNest v4 - Scene Graph Service
 *
 * Barrel export for the Scene Graph module.
 * Re-exports all types, helpers, and selectors for external use.
 *
 * The main store (useSceneGraphStore) remains in SceneGraphService.ts
 * for backward compatibility with existing imports.
 */

// Types
export type {
  SlotRef,
  SlotCompatibilityResult,
  ConnectionSuggestion,
  HistoryEntry,
  SceneGraphState,
  SceneGraphActions,
  SceneGraphStore,
} from './types';

// Initial state
export { createInitialState, initialState } from './initial';

// Helpers
export {
  generateId,
  createHistoryEntry,
  wouldCreateCycle,
  getSlotFromNode,
  collectConnectionsForNode,
  getDescendantIds,
  updateSiblingIndices,
} from './helpers';

// Selectors
export { createSceneGraphSelectors } from './selectors';

/**
 * StickerNest v4 - Scene Graph Initial State
 *
 * Default/initial state values for the Scene Graph Store.
 * Extracted from SceneGraphService.ts for modularity.
 */

import { createCanvasNavigationState } from '../../types/hierarchy';
import type { SceneGraphState } from './types';

/**
 * Create initial state for the Scene Graph Store
 */
export const createInitialState = (): SceneGraphState => ({
  nodes: new Map(),
  rootId: null,
  connections: new Map(),
  manifests: new Map(),
  selectedIds: new Set(),
  draggingNodeId: null,
  draggingSlot: null,
  expandedIds: new Set(),
  history: [],
  historyIndex: -1,
  maxHistorySize: 100,
  canvasNavigation: createCanvasNavigationState(''),
  publishedOutputs: new Map(),
  version: 0,
});

/**
 * Initial state singleton (for backward compatibility)
 */
export const initialState = createInitialState();

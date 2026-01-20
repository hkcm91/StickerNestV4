/**
 * Canvas Store Initial State
 *
 * Default values for all canvas store state.
 */

import { initialCommandStackState } from '../../canvas/history';
import type { SelectionState, ViewportState, GridSettings, CanvasLockSettings, CanvasState } from './types';

// ==================
// Initial States
// ==================

export const initialSelectionState: SelectionState = {
  selectedIds: new Set(),
  primaryId: null,
  mode: 'single',
  isSelecting: false,
  selectionBox: null,
};

export const initialViewportState: ViewportState = {
  panX: 0,
  panY: 0,
  zoom: 1,
  width: 0,
  height: 0,
};

export const initialGridSettings: GridSettings = {
  snapToGrid: false,
  gridSize: 10,
  showGrid: false,
  snapToCenter: true,
  showCenterGuides: true,
};

export const initialCanvasLockSettings: CanvasLockSettings = {
  lockZoom: false,
  lockPan: false,
  lockAll: false,
};

export const initialState: CanvasState = {
  canvasId: '',
  userId: '',
  mode: 'edit',
  widgets: new Map(),
  groups: new Map(),
  entities: new Map(),
  pipelines: new Map(),
  selection: initialSelectionState,
  viewport: initialViewportState,
  grid: initialGridSettings,
  canvasLock: initialCanvasLockSettings,
  isPropertiesPanelOpen: false,
  isAISidebarOpen: false,
  isFullscreen: false,
  historyIndex: -1,
  history: [],
  maxHistorySize: 50,
  commandStack: initialCommandStackState,
};

/**
 * Canvas Store Types
 *
 * Type definitions for the canvas store state and actions.
 */

import type { WidgetInstance, Pipeline, WidgetGroup } from '../../types/domain';
import type { CanvasMode } from '../../types/runtime';
import type { Entity, EntityType } from '../../types/entities';
import type { Command, CommandStackState } from '../../canvas/history';

// ==================
// Selection Types
// ==================

/** Selection state */
export interface SelectionState {
  /** Set of selected widget IDs */
  selectedIds: Set<string>;
  /** Primary selection (for single-select operations) */
  primaryId: string | null;
  /** Selection mode */
  mode: 'single' | 'multi';
  /** Whether selection is active (user is selecting) */
  isSelecting: boolean;
  /** Selection box coordinates (for drag selection) */
  selectionBox: {
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null;
}

// ==================
// Viewport Types
// ==================

/** Canvas viewport state */
export interface ViewportState {
  /** Pan offset X */
  panX: number;
  /** Pan offset Y */
  panY: number;
  /** Zoom level (1 = 100%) */
  zoom: number;
  /** Canvas width */
  width: number;
  /** Canvas height */
  height: number;
}

// ==================
// Grid Types
// ==================

/** Grid/snap settings */
export interface GridSettings {
  /** Enable grid snap */
  snapToGrid: boolean;
  /** Grid size in pixels */
  gridSize: number;
  /** Show grid lines */
  showGrid: boolean;
  /** Snap to center lines */
  snapToCenter: boolean;
  /** Show center guides when dragging */
  showCenterGuides: boolean;
}

// ==================
// Canvas Lock Types
// ==================

/** Canvas lock settings for controlling navigation */
export interface CanvasLockSettings {
  /** Prevent zoom changes */
  lockZoom: boolean;
  /** Prevent pan/viewport movement */
  lockPan: boolean;
  /** Full canvas lock (no pan, no zoom) - convenience for both */
  lockAll: boolean;
}

// ==================
// Canvas State
// ==================

/** Snapshot for undo/redo */
export interface CanvasSnapshot {
  widgets: Map<string, WidgetInstance>;
  entities: Map<string, Entity>;
  pipelines: Map<string, Pipeline>;
  timestamp: number;
}

/** Canvas store state */
export interface CanvasState {
  // Core identifiers
  canvasId: string;
  userId: string;

  // Mode
  mode: CanvasMode;

  // Widgets
  widgets: Map<string, WidgetInstance>;

  // Groups
  groups: Map<string, WidgetGroup>;

  // Entities
  entities: Map<string, Entity>;

  // Pipelines
  pipelines: Map<string, Pipeline>;

  // Selection
  selection: SelectionState;

  // Viewport
  viewport: ViewportState;

  // Grid settings
  grid: GridSettings;

  // Canvas lock settings
  canvasLock: CanvasLockSettings;

  // UI state
  isPropertiesPanelOpen: boolean;
  isAISidebarOpen: boolean;
  isFullscreen: boolean;

  // Undo/redo history (DEPRECATED: snapshot-based, kept for backwards compatibility)
  historyIndex: number;
  history: CanvasSnapshot[];
  maxHistorySize: number;

  // Command-based history (new, more efficient)
  commandStack: CommandStackState;
}

// ==================
// Canvas Actions
// ==================

/** Canvas store actions */
export interface CanvasActions {
  // Initialization
  initialize: (canvasId: string, userId: string) => void;
  reset: () => void;
  /** Clear all canvas content (widgets, entities, pipelines, groups) while preserving settings */
  clearCanvas: () => void;

  // Mode
  setMode: (mode: CanvasMode) => void;
  toggleMode: () => void;

  // Widget CRUD
  addWidget: (widget: WidgetInstance) => void;
  updateWidget: (id: string, updates: Partial<WidgetInstance>) => void;
  removeWidget: (id: string) => void;
  getWidget: (id: string) => WidgetInstance | undefined;
  getWidgets: () => WidgetInstance[];

  // Entity CRUD
  addEntity: (entity: Entity) => void;
  updateEntity: (id: string, updates: Partial<Entity>) => void;
  removeEntity: (id: string) => void;
  getEntity: (id: string) => Entity | undefined;
  getEntities: () => Entity[];
  getEntitiesByType: (type: EntityType) => Entity[];
  getEntitiesByWidget: (widgetId: string) => Entity[];

  // Pipeline CRUD
  addPipeline: (pipeline: Pipeline) => void;
  updatePipeline: (id: string, updates: Partial<Pipeline>) => void;
  removePipeline: (id: string) => void;
  getPipeline: (id: string) => Pipeline | undefined;
  getPipelines: () => Pipeline[];

  // Selection
  select: (id: string, addToSelection?: boolean) => void;
  selectMultiple: (ids: string[]) => void;
  deselect: (id: string) => void;
  deselectAll: () => void;
  toggleSelection: (id: string) => void;
  selectAll: () => void;
  setSelectionBox: (box: SelectionState['selectionBox']) => void;
  getSelectedWidgets: () => WidgetInstance[];
  isSelected: (id: string) => boolean;

  // Viewport
  setViewport: (viewport: Partial<ViewportState>) => void;
  pan: (deltaX: number, deltaY: number) => void;
  zoom: (factor: number, centerX?: number, centerY?: number) => void;
  resetViewport: () => void;

  // Grid
  setGridSettings: (settings: Partial<GridSettings>) => void;
  toggleGrid: () => void;
  toggleSnapToGrid: () => void;

  // Canvas Lock
  setCanvasLock: (settings: Partial<CanvasLockSettings>) => void;
  toggleLockZoom: () => void;
  toggleLockPan: () => void;
  toggleLockAll: () => void;
  /** Check if zoom is currently locked (either directly or via lockAll) */
  isZoomLocked: () => boolean;
  /** Check if pan is currently locked (either directly or via lockAll) */
  isPanLocked: () => boolean;

  // UI
  setPropertiesPanelOpen: (open: boolean) => void;
  setAISidebarOpen: (open: boolean) => void;
  setFullscreen: (fullscreen: boolean) => void;
  toggleFullscreen: () => void;

  // History (undo/redo) - DEPRECATED: snapshot-based
  saveSnapshot: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;

  // Command-based history (new, preferred)
  executeCommand: (command: Command) => void;
  /** Record a command without executing it (for operations already applied during drag/resize) */
  recordCommand: (command: Command) => void;
  undoCommand: () => void;
  redoCommand: () => void;
  canUndoCommand: () => boolean;
  canRedoCommand: () => boolean;
  getUndoName: () => string | null;
  getRedoName: () => string | null;

  // Bulk operations
  moveSelectedWidgets: (deltaX: number, deltaY: number) => void;
  deleteSelectedWidgets: () => void;
  duplicateSelectedWidgets: () => void;
  alignSelectedWidgets: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  distributeSelectedWidgets: (direction: 'horizontal' | 'vertical') => void;
  matchSelectedWidgetsSize: (dimension: 'width' | 'height' | 'both') => void;

  // Z-index operations
  bringToFront: (id: string) => void;
  sendToBack: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;

  // Group operations
  createGroup: (widgetIds: string[], name?: string) => string;
  ungroup: (groupId: string) => void;
  groupSelectedWidgets: () => string | null;
  ungroupSelectedWidgets: () => void;
  addToGroup: (groupId: string, widgetIds: string[]) => void;
  removeFromGroup: (widgetIds: string[]) => void;
  getGroup: (groupId: string) => WidgetGroup | undefined;
  getGroups: () => WidgetGroup[];
  getWidgetsInGroup: (groupId: string) => WidgetInstance[];
  updateGroup: (groupId: string, updates: Partial<WidgetGroup>) => void;
  deleteGroup: (groupId: string) => void;

  // Lock/visibility operations
  toggleLock: (id: string) => void;
  toggleVisibility: (id: string) => void;
  setLocked: (id: string, locked: boolean) => void;
  setVisible: (id: string, visible: boolean) => void;
  lockSelectedWidgets: () => void;
  unlockSelectedWidgets: () => void;
  hideSelectedWidgets: () => void;
  showSelectedWidgets: () => void;

  // Layer helpers
  getLayerOrder: () => Array<{ id: string; type: 'widget' | 'group'; zIndex: number; name: string }>;
  setZIndex: (id: string, zIndex: number) => void;
  reorderLayers: (orderedIds: string[]) => void;

  // Grid alias for setGridSettings
  setGrid: (settings: Partial<GridSettings>) => void;
}

/** Combined store type */
export type CanvasStore = CanvasState & CanvasActions;

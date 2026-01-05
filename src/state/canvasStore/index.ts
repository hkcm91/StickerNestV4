/**
 * Canvas Store - Main Export
 *
 * Re-exports all canvas store functionality for backward compatibility.
 */

// Store
export { useCanvasStore } from './store';

// Types
export type {
  SelectionState,
  ViewportState,
  GridSettings,
  CanvasSnapshot,
  CanvasState,
  CanvasActions,
  CanvasStore,
} from './types';

// Initial state (for external use if needed)
export {
  initialSelectionState,
  initialViewportState,
  initialGridSettings,
  initialState,
} from './initial';

// Serialization utilities (for custom persistence if needed)
export { jsonReviver, jsonReplacer, mapStorage } from './serialization';

// Selector hooks
export {
  useWidgets,
  useWidget,
  useSelection,
  useSelectedIds,
  useSelectionCount,
  useIsWidgetSelected,
  useCanvasMode,
  useIsEditMode,
  useViewport,
  useGridSettings,
  useIsFullscreen,
  useIsPropertiesPanelOpen,
  useIsAISidebarOpen,
} from './selectors';

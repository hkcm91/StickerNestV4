/**
 * Canvas Store Selectors
 *
 * Reusable selector hooks for accessing canvas store state.
 */

import { useCanvasStore } from './store';

// ==================
// Widget Selectors
// ==================

/** Select widgets as array */
export const useWidgets = () => useCanvasStore(state => state.getWidgets());

/** Select a single widget */
export const useWidget = (id: string) => useCanvasStore(state => state.widgets.get(id));

// ==================
// Selection Selectors
// ==================

/** Select current selection */
export const useSelection = () => useCanvasStore(state => state.selection);

/** Select selected widget IDs */
export const useSelectedIds = () => useCanvasStore(state => Array.from(state.selection.selectedIds));

/** Get selected widgets count */
export const useSelectionCount = () => useCanvasStore(state => state.selection.selectedIds.size);

/** Check if widget is selected */
export const useIsWidgetSelected = (id: string) =>
  useCanvasStore(state => state.selection.selectedIds.has(id));

// ==================
// Mode Selectors
// ==================

/** Select canvas mode */
export const useCanvasMode = () => useCanvasStore(state => state.mode);

/** Check if in edit mode */
export const useIsEditMode = () => useCanvasStore(state => state.mode === 'edit');

// ==================
// Viewport Selectors
// ==================

/** Select viewport */
export const useViewport = () => useCanvasStore(state => state.viewport);

// ==================
// Grid Selectors
// ==================

/** Select grid settings */
export const useGridSettings = () => useCanvasStore(state => state.grid);

// ==================
// UI Selectors
// ==================

/** Check if in fullscreen mode */
export const useIsFullscreen = () => useCanvasStore(state => state.isFullscreen);

/** Check if properties panel is open */
export const useIsPropertiesPanelOpen = () => useCanvasStore(state => state.isPropertiesPanelOpen);

/** Check if AI sidebar is open */
export const useIsAISidebarOpen = () => useCanvasStore(state => state.isAISidebarOpen);

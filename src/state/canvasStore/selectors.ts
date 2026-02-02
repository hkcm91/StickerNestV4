/**
 * Canvas Store Selectors
 *
 * Reusable selector hooks for accessing canvas store state.
 */

import { useMemo } from 'react';
import { useCanvasStore } from './store';

// ==================
// Widget Selectors
// ==================

/** Select widgets as array - derived from Map to avoid unstable snapshots */
export const useWidgets = () => {
  const widgets = useCanvasStore(state => state?.widgets);
  return useMemo(() => (widgets ? Array.from(widgets.values()) : []), [widgets]);
};

/** Select a single widget - with defensive check for hydration */
export const useWidget = (id: string) => useCanvasStore(state => state?.widgets?.get(id));

// ==================
// Selection Selectors
// ==================

/** Select current selection - with defensive check for hydration */
export const useSelection = () => useCanvasStore(state => state?.selection ?? { selectedIds: new Set(), primaryId: null, mode: 'single', isSelecting: false, selectionBox: null });

/** Select selected widget IDs - derived from Set to avoid unstable snapshots */
export const useSelectedIds = () => {
  const selectedIds = useCanvasStore(state => state?.selection?.selectedIds);
  return useMemo(() => (selectedIds ? Array.from(selectedIds) : []), [selectedIds]);
};

/** Get selected widgets count - with defensive check for hydration */
export const useSelectionCount = () => useCanvasStore(state => state?.selection?.selectedIds?.size ?? 0);

/** Check if widget is selected - with defensive check for hydration */
export const useIsWidgetSelected = (id: string) =>
  useCanvasStore(state => state?.selection?.selectedIds?.has(id) ?? false);

// ==================
// Mode Selectors
// ==================

/** Select canvas mode - with defensive check for hydration (default to 'edit' to match initial state) */
export const useCanvasMode = () => useCanvasStore(state => state?.mode ?? 'edit');

/** Check if in edit mode - with defensive check for hydration */
export const useIsEditMode = () => useCanvasStore(state => state?.mode === 'edit');

// ==================
// Viewport Selectors
// ==================

/** Select viewport - with defensive check for hydration */
export const useViewport = () => useCanvasStore(state => state?.viewport ?? { panX: 0, panY: 0, zoom: 1, width: 0, height: 0 });

// ==================
// Grid Selectors
// ==================

/** Select grid settings - with defensive check for hydration */
export const useGridSettings = () => useCanvasStore(state => state?.grid ?? { snapToGrid: false, gridSize: 10, showGrid: false, snapToCenter: true, showCenterGuides: true });

// ==================
// UI Selectors
// ==================

/** Check if in fullscreen mode - with defensive check for hydration */
export const useIsFullscreen = () => useCanvasStore(state => state?.isFullscreen ?? false);

/** Check if properties panel is open - with defensive check for hydration */
export const useIsPropertiesPanelOpen = () => useCanvasStore(state => state?.isPropertiesPanelOpen ?? false);

/** Check if AI sidebar is open - with defensive check for hydration */
export const useIsAISidebarOpen = () => useCanvasStore(state => state?.isAISidebarOpen ?? false);

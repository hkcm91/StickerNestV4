/**
 * StickerNest Widget Lab - Stores
 *
 * Zustand stores for Widget Lab state management.
 */

export { usePortHighlightStore } from './usePortHighlightStore';
export type { PortHighlight, HighlightSource } from './usePortHighlightStore';

export {
  useLabCanvasStore,
  useLabWidgets,
  useLabWidgetsMap,
  useLabViewport,
  useLabSelectedIds,
  useLabIsRunning,
  useLabDebugMode,
  useLabHasUnsavedChanges,
} from './useLabCanvasStore';
export type {
  LabCanvasState,
  LabCanvasActions,
  LabCanvasStore,
  LabViewport,
} from './useLabCanvasStore';

/**
 * MainCanvas Types and Constants
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type { EventBus } from '../../runtime/EventBus';

// ============================================================================
// TYPES
// ============================================================================

export type CanvasMode = 'view' | 'edit' | 'preview';

export interface CanvasProperties {
  background: string;
  filter: string;
  opacity: number;
  blur: number;
  showGrid: boolean;
  gridSize: number;
  snapToGrid: boolean;
}

export interface MainCanvasProps {
  canvasId: string;
  /** Optional slug for generating embed URLs (falls back to canvasId if not provided) */
  canvasSlug?: string;
  mode?: CanvasMode;
  width?: number;
  height?: number;
  renderWidget: (widget: WidgetInstance) => React.ReactNode;
  onCanvasPropertiesChange?: (props: CanvasProperties) => void;
  onWidgetAdd?: (widget: WidgetInstance) => void;
  onWidgetRemove?: (widgetId: string) => void;
  onModeChange?: (mode: CanvasMode) => void;
  onStickerSpawnWidget?: (stickerId: string, widgetDefId: string, position: string) => void;
  externalWidgetManifests?: Map<string, WidgetManifest>;
  eventBus?: EventBus | null;
  children?: React.ReactNode;
  onDockWidget?: (widgetId: string) => void;
  className?: string;
  showModeToggle?: boolean;
  showZoomControls?: boolean;
  showMinimap?: boolean;
  showNavigator?: boolean;
  autoSaveInterval?: number;
  accentColor?: string;
  showModeHint?: boolean;
  backgroundStyle?: React.CSSProperties;
  constrainToCanvas?: boolean;
  initialWidgets?: WidgetInstance[];
  onSelectionChange?: (selectedIds: string[]) => void;
  /** Called when canvas is resized via drag handles */
  onCanvasResize?: (width: number, height: number) => void;
}

export interface MainCanvasRef {
  getProperties: () => CanvasProperties;
  setProperties: (props: Partial<CanvasProperties>) => void;
  addWidget: (widget: Omit<WidgetInstance, 'id' | 'canvasId'>) => string;
  updateWidget: (widgetId: string, updates: Partial<WidgetInstance>) => void;
  removeWidget: (widgetId: string) => void;
  getWidgets: () => WidgetInstance[];
  getSelectedIds: () => string[];
  save: () => Promise<void>;
  resetViewport: () => void;
  setMode: (mode: CanvasMode) => void;
  fitToView: () => void;
  fitToContent: () => void;
  centerCanvas: () => void;
  zoomTo: (zoom: number) => void;
}

// ============================================================================
// CONSTANTS
// ============================================================================

export const DEFAULT_PROPERTIES: CanvasProperties = {
  background: '#1a1a2e',
  filter: 'none',
  opacity: 1,
  blur: 0,
  showGrid: false,
  gridSize: 20,
  snapToGrid: true,
};

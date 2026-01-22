/**
 * Canvas Manager Types
 */

import type {
  Canvas,
  CanvasVisibility,
  WidgetInstance,
  Pipeline,
  StickerInstance,
  DockZone,
  DockedWidgetState,
} from '../../types/domain';
import type { Entity } from '../../types/entities';

// ==================
// Data Types
// ==================

/** Full canvas data including widgets, stickers, and all state */
export interface CanvasData {
  canvas: Canvas;
  widgets: WidgetInstance[];
  pipelines: Pipeline[];
  entities: Entity[];
  /** Stickers on the canvas */
  stickers?: StickerInstance[];
  /** Dock zones configuration */
  dockZones?: DockZone[];
  /** Docked widget states */
  dockedWidgets?: DockedWidgetState[];
}

/** Canvas list item for the canvas switcher */
export interface CanvasListItem {
  id: string;
  name: string;
  visibility: CanvasVisibility;
  width: number;
  height: number;
  widgetCount: number;
  thumbnailUrl?: string;
  updatedAt: string;
  hasPassword: boolean;
  viewCount?: number;
  slug?: string;
}

/** Result type for canvas operations */
export interface CanvasResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}

/** Share URL result */
export interface ShareUrlResult {
  url: string;
  slug: string;
  visibility: CanvasVisibility;
  hasPassword: boolean;
}

// ==================
// Storage Keys
// ==================

export const STORAGE_KEYS = {
  CANVAS_PREFIX: 'stickernest-canvas-',
  CANVAS_INDEX: 'stickernest-canvas-index',
  ACTIVE_CANVAS: 'stickernest-active-canvas',
  ACCESS_TOKENS: 'stickernest-access-tokens',
  DEMO_INITIALIZED: 'stickernest-demo-initialized',
} as const;

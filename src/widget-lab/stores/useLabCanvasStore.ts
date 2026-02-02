/**
 * StickerNest Widget Lab - Lab Canvas Store
 *
 * A simplified Zustand store for managing canvas state within the Widget Lab.
 * Provides:
 * - Widget instance management (add, update, remove)
 * - Viewport state (zoom, pan)
 * - Selection state
 * - Save-to-canvas functionality
 *
 * This store is designed to work independently but can sync with the main
 * canvas store when the user wants to save their lab work to a real canvas.
 */

import { create } from 'zustand';
import { devtools, subscribeWithSelector } from 'zustand/middleware';
import type { WidgetInstance, Pipeline } from '../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface LabViewport {
  zoom: number;
  panX: number;
  panY: number;
}

export interface LabCanvasState {
  /** Current canvas ID (for saving) */
  canvasId: string;
  /** Lab session ID */
  sessionId: string;
  /** All widgets in the lab canvas */
  widgets: Map<string, WidgetInstance>;
  /** Active pipeline for connection visualization */
  activePipeline: Pipeline | null;
  /** Viewport state */
  viewport: LabViewport;
  /** Selected widget IDs */
  selectedWidgetIds: Set<string>;
  /** Whether runtime is active */
  isRunning: boolean;
  /** Debug mode */
  debugMode: boolean;
  /** Unsaved changes flag */
  hasUnsavedChanges: boolean;
  /** Target canvas ID for saving */
  targetCanvasId: string | null;
}

export interface LabCanvasActions {
  // Initialization
  initialize: (sessionId: string, canvasId?: string) => void;
  reset: () => void;

  // Widget management
  setWidgets: (widgets: Map<string, WidgetInstance>) => void;
  addWidget: (widget: WidgetInstance) => void;
  updateWidget: (id: string, updates: Partial<WidgetInstance>) => void;
  removeWidget: (id: string) => void;
  clearWidgets: () => void;

  // Widget from node graph
  addWidgetFromNode: (
    nodeId: string,
    widgetDefId: string,
    position: { x: number; y: number },
    size?: { width: number; height: number }
  ) => string;

  // Pipeline
  setActivePipeline: (pipeline: Pipeline | null) => void;

  // Viewport
  setViewport: (viewport: Partial<LabViewport>) => void;
  pan: (deltaX: number, deltaY: number) => void;
  zoom: (factor: number) => void;
  resetViewport: () => void;
  fitToContent: () => void;

  // Selection
  selectWidget: (id: string, additive?: boolean) => void;
  selectWidgets: (ids: string[]) => void;
  deselectAll: () => void;

  // Runtime
  setIsRunning: (running: boolean) => void;
  toggleRunning: () => void;
  setDebugMode: (debug: boolean) => void;

  // Save functionality
  setTargetCanvasId: (canvasId: string | null) => void;
  saveToCanvas: (targetCanvasId: string) => Promise<{ success: boolean; widgetCount: number }>;
  markSaved: () => void;

  // Utility
  getWidgetById: (id: string) => WidgetInstance | undefined;
  getSelectedWidgets: () => WidgetInstance[];
}

export type LabCanvasStore = LabCanvasState & LabCanvasActions;

// =============================================================================
// INITIAL STATE
// =============================================================================

const initialViewport: LabViewport = {
  zoom: 1,
  panX: 50,
  panY: 50,
};

const initialState: LabCanvasState = {
  canvasId: '',
  sessionId: '',
  widgets: new Map(),
  activePipeline: null,
  viewport: { ...initialViewport },
  selectedWidgetIds: new Set(),
  isRunning: false,
  debugMode: false,
  hasUnsavedChanges: false,
  targetCanvasId: null,
};

// =============================================================================
// STORE
// =============================================================================

export const useLabCanvasStore = create<LabCanvasStore>()(
  subscribeWithSelector(
    devtools(
      (set, get) => ({
        ...initialState,

        // =====================================================================
        // INITIALIZATION
        // =====================================================================

        initialize: (sessionId: string, canvasId?: string) => {
          set({
            sessionId,
            canvasId: canvasId || `lab-canvas-${sessionId}`,
            widgets: new Map(),
            selectedWidgetIds: new Set(),
            hasUnsavedChanges: false,
          });
        },

        reset: () => {
          set({ ...initialState });
        },

        // =====================================================================
        // WIDGET MANAGEMENT
        // =====================================================================

        setWidgets: (widgets: Map<string, WidgetInstance>) => {
          set({ widgets: new Map(widgets), hasUnsavedChanges: true });
        },

        addWidget: (widget: WidgetInstance) => {
          set((state) => {
            const widgets = new Map(state.widgets);
            widgets.set(widget.id, widget);
            return { widgets, hasUnsavedChanges: true };
          });
        },

        updateWidget: (id: string, updates: Partial<WidgetInstance>) => {
          set((state) => {
            const widget = state.widgets.get(id);
            if (!widget) return state;

            const widgets = new Map(state.widgets);
            widgets.set(id, { ...widget, ...updates });
            return { widgets, hasUnsavedChanges: true };
          });
        },

        removeWidget: (id: string) => {
          set((state) => {
            const widgets = new Map(state.widgets);
            widgets.delete(id);

            const selectedWidgetIds = new Set(state.selectedWidgetIds);
            selectedWidgetIds.delete(id);

            return { widgets, selectedWidgetIds, hasUnsavedChanges: true };
          });
        },

        clearWidgets: () => {
          set({
            widgets: new Map(),
            selectedWidgetIds: new Set(),
            hasUnsavedChanges: true,
          });
        },

        addWidgetFromNode: (
          nodeId: string,
          widgetDefId: string,
          position: { x: number; y: number },
          size = { width: 280, height: 180 }
        ) => {
          const id = `lab-widget-${nodeId}-${Date.now()}`;
          const { canvasId } = get();

          const widget: WidgetInstance = {
            id,
            canvasId,
            widgetDefId,
            version: '1.0.0',
            position,
            sizePreset: 'md',
            width: size.width,
            height: size.height,
            rotation: 0,
            zIndex: get().widgets.size + 1,
            state: {},
            visible: true,
            locked: false,
            opacity: 1,
            metadata: {
              source: 'local',
              labNodeId: nodeId,
            },
          };

          get().addWidget(widget);
          return id;
        },

        // =====================================================================
        // PIPELINE
        // =====================================================================

        setActivePipeline: (pipeline: Pipeline | null) => {
          set({ activePipeline: pipeline });
        },

        // =====================================================================
        // VIEWPORT
        // =====================================================================

        setViewport: (viewport: Partial<LabViewport>) => {
          set((state) => ({
            viewport: { ...state.viewport, ...viewport },
          }));
        },

        pan: (deltaX: number, deltaY: number) => {
          set((state) => ({
            viewport: {
              ...state.viewport,
              panX: state.viewport.panX + deltaX,
              panY: state.viewport.panY + deltaY,
            },
          }));
        },

        zoom: (factor: number) => {
          set((state) => ({
            viewport: {
              ...state.viewport,
              zoom: Math.max(0.25, Math.min(2, state.viewport.zoom * factor)),
            },
          }));
        },

        resetViewport: () => {
          set({ viewport: { ...initialViewport } });
        },

        fitToContent: () => {
          const { widgets } = get();
          if (widgets.size === 0) {
            get().resetViewport();
            return;
          }

          // Calculate bounding box
          let minX = Infinity,
            minY = Infinity,
            maxX = -Infinity,
            maxY = -Infinity;

          widgets.forEach((w) => {
            minX = Math.min(minX, w.position.x);
            minY = Math.min(minY, w.position.y);
            maxX = Math.max(maxX, w.position.x + w.width);
            maxY = Math.max(maxY, w.position.y + w.height);
          });

          const contentWidth = maxX - minX;
          const contentHeight = maxY - minY;

          // Assume container is ~800x600 for calculation
          const containerWidth = 800;
          const containerHeight = 600;
          const padding = 60;

          const scaleX = (containerWidth - padding * 2) / contentWidth;
          const scaleY = (containerHeight - padding * 2) / contentHeight;
          const zoom = Math.min(scaleX, scaleY, 1.5);

          const panX = (containerWidth - contentWidth * zoom) / 2 - minX * zoom;
          const panY = (containerHeight - contentHeight * zoom) / 2 - minY * zoom;

          set({ viewport: { zoom, panX, panY } });
        },

        // =====================================================================
        // SELECTION
        // =====================================================================

        selectWidget: (id: string, additive = false) => {
          set((state) => {
            if (!id) {
              return { selectedWidgetIds: new Set() };
            }

            if (additive) {
              const selectedWidgetIds = new Set(state.selectedWidgetIds);
              if (selectedWidgetIds.has(id)) {
                selectedWidgetIds.delete(id);
              } else {
                selectedWidgetIds.add(id);
              }
              return { selectedWidgetIds };
            }

            return { selectedWidgetIds: new Set([id]) };
          });
        },

        selectWidgets: (ids: string[]) => {
          set({ selectedWidgetIds: new Set(ids) });
        },

        deselectAll: () => {
          set({ selectedWidgetIds: new Set() });
        },

        // =====================================================================
        // RUNTIME
        // =====================================================================

        setIsRunning: (running: boolean) => {
          set({ isRunning: running });
        },

        toggleRunning: () => {
          set((state) => ({ isRunning: !state.isRunning }));
        },

        setDebugMode: (debug: boolean) => {
          set({ debugMode: debug });
        },

        // =====================================================================
        // SAVE FUNCTIONALITY
        // =====================================================================

        setTargetCanvasId: (canvasId: string | null) => {
          set({ targetCanvasId: canvasId });
        },

        saveToCanvas: async (targetCanvasId: string) => {
          const { widgets } = get();

          if (widgets.size === 0) {
            return { success: false, widgetCount: 0 };
          }

          try {
            // Get existing canvas data
            const key = `stickernest-canvas-${targetCanvasId}`;
            const existingData = localStorage.getItem(key);
            const canvasData = existingData
              ? JSON.parse(existingData)
              : {
                  canvas: {
                    id: targetCanvasId,
                    userId: 'user',
                    name: 'My Canvas',
                    visibility: 'private',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    width: 1920,
                    height: 1080,
                    properties: {},
                  },
                  widgets: [],
                  pipelines: [],
                  entities: [],
                };

            // Generate new IDs for widgets to avoid conflicts
            const newWidgets = Array.from(widgets.values()).map((w) => ({
              ...w,
              id: `widget-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              canvasId: targetCanvasId,
              metadata: {
                ...w.metadata,
                source: 'widget-lab' as const,
                importedAt: new Date().toISOString(),
              },
            }));

            // Add to existing widgets
            canvasData.widgets = [...(canvasData.widgets || []), ...newWidgets];
            canvasData.canvas.updatedAt = new Date().toISOString();

            // Save
            localStorage.setItem(key, JSON.stringify(canvasData));

            // Update canvas index
            const indexKey = 'stickernest-canvas-index';
            const index: string[] = JSON.parse(localStorage.getItem(indexKey) || '[]');
            if (!index.includes(targetCanvasId)) {
              index.push(targetCanvasId);
              localStorage.setItem(indexKey, JSON.stringify(index));
            }

            console.log(
              `[LabCanvasStore] Saved ${newWidgets.length} widgets to canvas ${targetCanvasId}`
            );

            get().markSaved();
            return { success: true, widgetCount: newWidgets.length };
          } catch (error) {
            console.error('[LabCanvasStore] Failed to save to canvas:', error);
            return { success: false, widgetCount: 0 };
          }
        },

        markSaved: () => {
          set({ hasUnsavedChanges: false });
        },

        // =====================================================================
        // UTILITY
        // =====================================================================

        getWidgetById: (id: string) => {
          return get().widgets.get(id);
        },

        getSelectedWidgets: () => {
          const { widgets, selectedWidgetIds } = get();
          return Array.from(selectedWidgetIds)
            .map((id) => widgets.get(id))
            .filter((w): w is WidgetInstance => w !== undefined);
        },
      }),
      { name: 'lab-canvas-store' }
    )
  )
);

// =============================================================================
// SELECTORS
// =============================================================================

/** Get all widgets as an array */
export const useLabWidgets = () =>
  useLabCanvasStore((state) => Array.from(state.widgets.values()));

/** Get widgets map */
export const useLabWidgetsMap = () => useLabCanvasStore((state) => state.widgets);

/** Get viewport state */
export const useLabViewport = () => useLabCanvasStore((state) => state.viewport);

/** Get selected widget IDs */
export const useLabSelectedIds = () => useLabCanvasStore((state) => state.selectedWidgetIds);

/** Get running state */
export const useLabIsRunning = () => useLabCanvasStore((state) => state.isRunning);

/** Get debug mode */
export const useLabDebugMode = () => useLabCanvasStore((state) => state.debugMode);

/** Get unsaved changes flag */
export const useLabHasUnsavedChanges = () =>
  useLabCanvasStore((state) => state.hasUnsavedChanges);

export default useLabCanvasStore;

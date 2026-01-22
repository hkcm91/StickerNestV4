/**
 * Canvas Store
 *
 * Global state management for canvas, selection, entities, and mode.
 * Provides persistence middleware and reactive state updates.
 */

import { create } from 'zustand';
import { persist, devtools, subscribeWithSelector } from 'zustand/middleware';
import type { WidgetInstance, Pipeline, WidgetGroup } from '../../types/domain';
import type { CanvasMode } from '../../types/runtime';
import type { Entity, EntityType } from '../../types/entities';
import { commandStackOperations, type Command } from '../../canvas/history';
import type { CanvasStore, CanvasSnapshot, SelectionState, ViewportState, GridSettings, CanvasLockSettings } from './types';
import { initialState, initialSelectionState, initialViewportState, initialCanvasLockSettings } from './initial';
import { mapStorage } from './serialization';
import { getTransformService } from '../../services/TransformService';
import type { Transform2D } from '../../types/transform';

// ==================
// Transform Service Integration
// ==================

/**
 * Sync a widget's transform to the TransformService for hierarchy support.
 * This enables parent-child relationships where child transforms cascade from parents.
 */
function syncWidgetToTransformService(widget: WidgetInstance): void {
  const transformService = getTransformService();

  const localTransform: Transform2D = {
    position: widget.position,
    rotation: widget.rotation,
    scale: { x: 1, y: 1 }, // Scale managed via width/height
  };

  if (!transformService.isRegistered(widget.id)) {
    // Register new widget
    transformService.register(widget.id, widget.parentId ?? null, localTransform);
  } else {
    // Update existing registration
    transformService.setLocalTransform(widget.id, localTransform);

    // Handle parent change
    const currentParent = transformService.getParent(widget.id);
    const newParent = widget.parentId ?? null;
    if (currentParent !== newParent) {
      transformService.setParent(widget.id, newParent);
    }
  }
}

/**
 * Unregister a widget from the TransformService.
 */
function unregisterWidgetFromTransformService(widgetId: string, cascade: boolean = false): void {
  const transformService = getTransformService();
  if (transformService.isRegistered(widgetId)) {
    transformService.unregister(widgetId, cascade);
  }
}

function resolveSelectionTargets(
  selectionIds: Iterable<string>,
  widgets: Map<string, WidgetInstance>,
  groups: Map<string, WidgetGroup>
): { widgetIds: string[]; groupIds: Set<string> } {
  const widgetIds = new Set<string>();
  const groupIds = new Set<string>();

  for (const id of selectionIds) {
    const widget = widgets.get(id);
    if (widget) {
      widgetIds.add(id);
      if (widget.groupId) {
        groupIds.add(widget.groupId);
      }
      continue;
    }

    const group = groups.get(id);
    if (group) {
      groupIds.add(group.id);
      group.widgetIds.forEach(wId => widgetIds.add(wId));
    }
  }

  return { widgetIds: Array.from(widgetIds), groupIds };
}

// ==================
// Store Creation
// ==================

export const useCanvasStore = create<CanvasStore>()(
  subscribeWithSelector(
    devtools(
      persist(
      (set, get) => ({
        ...initialState,

        // ==================
        // Initialization
        // ==================

        initialize: (canvasId: string, userId: string) => {
          set({ canvasId, userId });
        },

        reset: () => {
          set({
            ...initialState,
            canvasId: get().canvasId,
            userId: get().userId,
          });
        },

        clearCanvas: () => {
          // Clear all widgets from TransformService
          const currentWidgets = get().widgets;
          if (currentWidgets) {
            currentWidgets.forEach((_, id) => {
              unregisterWidgetFromTransformService(id, false);
            });
          }

          // Clear widgets, entities, pipelines, and groups while preserving other settings
          set({
            widgets: new Map(),
            entities: new Map(),
            pipelines: new Map(),
            groups: new Map(),
            selection: { ...initialSelectionState },
            history: [],
            historyIndex: -1,
            commandStack: { undoStack: [], redoStack: [], isExecuting: false },
          });
        },

        // ==================
        // Mode
        // ==================

        setMode: (mode: CanvasMode) => {
          set({ mode });
          if (mode === 'view') {
            set({ selection: { ...initialSelectionState } });
          }
        },

        toggleMode: () => {
          const currentMode = get().mode;
          get().setMode(currentMode === 'edit' ? 'view' : 'edit');
        },

        // ==================
        // Widget CRUD
        // ==================

        addWidget: (widget: WidgetInstance) => {
          console.log('[CanvasStore] addWidget called:', widget.id, widget.widgetDefId);
          // Defensive check for store hydration
          const currentWidgets = get().widgets;
          if (!currentWidgets) {
            console.warn('[CanvasStore] addWidget skipped - store not hydrated');
            return;
          }

          // Skip if widget already exists to prevent unnecessary re-renders
          if (currentWidgets.has(widget.id)) {
            console.log('[CanvasStore] addWidget skipped - widget already exists:', widget.id);
            return;
          }

          const widgets = new Map(currentWidgets);
          const widgetWithContentSize: WidgetInstance = widget.contentSize
            ? widget
            : { ...widget, contentSize: { width: widget.width, height: widget.height } };
          widgets.set(widget.id, widgetWithContentSize);
          set({ widgets });

          // Sync to TransformService for hierarchy support
          syncWidgetToTransformService(widgetWithContentSize);

          console.log('[CanvasStore] widgets after add:', widgets.size, Array.from(widgets.keys()));
          get().saveSnapshot();
        },

        updateWidget: (id: string, updates: Partial<WidgetInstance>) => {
          // Defensive check for store hydration
          const currentWidgets = get().widgets;
          if (!currentWidgets) return;
          const widgets = new Map(currentWidgets);
          const existing = widgets.get(id);
          if (existing) {
            const updated = { ...existing, ...updates };
            widgets.set(id, updated);
            set({ widgets });

            // Sync transform changes to TransformService
            const hasTransformChange =
              updates.position !== undefined ||
              updates.rotation !== undefined ||
              updates.parentId !== undefined;
            if (hasTransformChange) {
              syncWidgetToTransformService(updated);
            }
          }
        },

        removeWidget: (id: string) => {
          console.log('[CanvasStore] removeWidget called:', id);
          console.trace('[CanvasStore] removeWidget stack trace');
          // Defensive check for store hydration
          const currentWidgets = get().widgets;
          const currentSelection = get().selection;
          if (!currentWidgets || !currentSelection) return;
          const widgets = new Map(currentWidgets);
          widgets.delete(id);
          const selection = { ...currentSelection };
          selection.selectedIds = new Set(selection.selectedIds ?? new Set());
          selection.selectedIds.delete(id);
          if (selection.primaryId === id) {
            selection.primaryId = selection.selectedIds.size > 0
              ? Array.from(selection.selectedIds)[0]
              : null;
          }
          set({ widgets, selection });

          // Unregister from TransformService (children reparent to grandparent)
          unregisterWidgetFromTransformService(id, false);

          get().saveSnapshot();
        },

        // Defensive checks for store hydration - widgets may be undefined during rehydration
        getWidget: (id: string) => get().widgets?.get(id),
        getWidgets: () => Array.from(get().widgets?.values() ?? []),

        // ==================
        // Entity CRUD
        // ==================

        addEntity: (entity: Entity) => {
          const entities = new Map(get().entities);
          entities.set(entity.id, entity);
          set({ entities });
        },

        updateEntity: (id: string, updates: Partial<Entity>) => {
          const entities = new Map(get().entities);
          const existing = entities.get(id);
          if (existing) {
            entities.set(id, { ...existing, ...updates, updatedAt: Date.now() } as Entity);
            set({ entities });
          }
        },

        removeEntity: (id: string) => {
          const entities = new Map(get().entities);
          entities.delete(id);
          set({ entities });
        },

        // Defensive checks for store hydration
        getEntity: (id: string) => get().entities?.get(id),
        getEntities: () => Array.from(get().entities?.values() ?? []),
        getEntitiesByType: (type: EntityType) => get().getEntities().filter(e => e.type === type),
        getEntitiesByWidget: (widgetId: string) => get().getEntities().filter(e => e.widgetInstanceId === widgetId),

        // ==================
        // Pipeline CRUD
        // ==================

        addPipeline: (pipeline: Pipeline) => {
          const pipelines = new Map(get().pipelines);
          pipelines.set(pipeline.id, pipeline);
          set({ pipelines });
        },

        updatePipeline: (id: string, updates: Partial<Pipeline>) => {
          const pipelines = new Map(get().pipelines);
          const existing = pipelines.get(id);
          if (existing) {
            pipelines.set(id, { ...existing, ...updates });
            set({ pipelines });
          }
        },

        removePipeline: (id: string) => {
          const pipelines = new Map(get().pipelines);
          pipelines.delete(id);
          set({ pipelines });
        },

        // Defensive checks for store hydration
        getPipeline: (id: string) => get().pipelines?.get(id),
        getPipelines: () => Array.from(get().pipelines?.values() ?? []),

        // ==================
        // Selection
        // ==================

        select: (id: string, addToSelection = false) => {
          const selection = { ...get().selection };
          selection.selectedIds = new Set(selection.selectedIds);
          if (addToSelection) {
            selection.selectedIds.add(id);
            selection.mode = 'multi';
          } else {
            selection.selectedIds.clear();
            selection.selectedIds.add(id);
            selection.mode = 'single';
          }
          selection.primaryId = id;
          set({ selection });
        },

        selectMultiple: (ids: string[]) => {
          const selection = { ...get().selection };
          selection.selectedIds = new Set(ids);
          selection.primaryId = ids.length > 0 ? ids[0] : null;
          selection.mode = ids.length > 1 ? 'multi' : 'single';
          set({ selection });
        },

        deselect: (id: string) => {
          const selection = { ...get().selection };
          selection.selectedIds = new Set(selection.selectedIds);
          selection.selectedIds.delete(id);
          if (selection.primaryId === id) {
            selection.primaryId = selection.selectedIds.size > 0
              ? Array.from(selection.selectedIds)[0]
              : null;
          }
          selection.mode = selection.selectedIds.size > 1 ? 'multi' : 'single';
          set({ selection });
        },

        deselectAll: () => {
          set({ selection: { ...initialSelectionState } });
        },

        toggleSelection: (id: string) => {
          const selection = get().selection;
          // Defensive check for store hydration
          if (!selection?.selectedIds) return;
          if (selection.selectedIds.has(id)) {
            get().deselect(id);
          } else {
            get().select(id, true);
          }
        },

        selectAll: () => {
          const widgets = get().getWidgets();
          const ids = widgets.map(w => w.id);
          get().selectMultiple(ids);
        },

        setSelectionBox: (box: SelectionState['selectionBox']) => {
          set({
            selection: {
              ...get().selection,
              selectionBox: box,
              isSelecting: box !== null,
            },
          });
        },

        getSelectedWidgets: () => {
          const selection = get().selection;
          const widgets = get().widgets;
          // Defensive check for store hydration
          if (!selection?.selectedIds || !widgets) return [];
          return Array.from(selection.selectedIds)
            .map(id => widgets.get(id))
            .filter((w): w is WidgetInstance => w !== undefined);
        },

        // Defensive check for store hydration
        isSelected: (id: string) => get().selection?.selectedIds?.has(id) ?? false,

        // ==================
        // Viewport
        // ==================

        setViewport: (viewport: Partial<ViewportState>) => {
          set({ viewport: { ...get().viewport, ...viewport } });
        },

        pan: (deltaX: number, deltaY: number) => {
          const viewport = get().viewport;
          set({
            viewport: {
              ...viewport,
              panX: viewport.panX + deltaX,
              panY: viewport.panY + deltaY,
            },
          });
        },

        zoom: (factor: number, centerX?: number, centerY?: number) => {
          const viewport = get().viewport;
          const newZoom = Math.max(0.1, Math.min(5, viewport.zoom * factor));
          let newPanX = viewport.panX;
          let newPanY = viewport.panY;
          if (centerX !== undefined && centerY !== undefined) {
            const zoomRatio = newZoom / viewport.zoom;
            newPanX = centerX - (centerX - viewport.panX) * zoomRatio;
            newPanY = centerY - (centerY - viewport.panY) * zoomRatio;
          }
          set({
            viewport: { ...viewport, zoom: newZoom, panX: newPanX, panY: newPanY },
          });
        },

        resetViewport: () => {
          set({ viewport: initialViewportState });
        },

        // ==================
        // Grid
        // ==================

        setGridSettings: (settings: Partial<GridSettings>) => {
          set({ grid: { ...get().grid, ...settings } });
        },

        toggleGrid: () => {
          const grid = get().grid;
          set({ grid: { ...grid, showGrid: !grid.showGrid } });
        },

        toggleSnapToGrid: () => {
          const grid = get().grid;
          set({ grid: { ...grid, snapToGrid: !grid.snapToGrid } });
        },

        // ==================
        // Canvas Lock
        // ==================

        setCanvasLock: (settings: Partial<CanvasLockSettings>) => {
          const currentLock = get().canvasLock;
          const newLock = { ...currentLock, ...settings };
          // If lockAll is being set to true, also set lockZoom and lockPan
          if (settings.lockAll === true) {
            newLock.lockZoom = true;
            newLock.lockPan = true;
          }
          // If lockAll is being set to false, also clear lockZoom and lockPan
          if (settings.lockAll === false) {
            newLock.lockZoom = false;
            newLock.lockPan = false;
          }
          set({ canvasLock: newLock });
        },

        toggleLockZoom: () => {
          const lock = get().canvasLock;
          const newLockZoom = !lock.lockZoom;
          set({
            canvasLock: {
              ...lock,
              lockZoom: newLockZoom,
              // If both are now locked, set lockAll
              lockAll: newLockZoom && lock.lockPan,
            },
          });
        },

        toggleLockPan: () => {
          const lock = get().canvasLock;
          const newLockPan = !lock.lockPan;
          set({
            canvasLock: {
              ...lock,
              lockPan: newLockPan,
              // If both are now locked, set lockAll
              lockAll: lock.lockZoom && newLockPan,
            },
          });
        },

        toggleLockAll: () => {
          const lock = get().canvasLock;
          const newLockAll = !lock.lockAll;
          set({
            canvasLock: {
              lockZoom: newLockAll,
              lockPan: newLockAll,
              lockAll: newLockAll,
            },
          });
        },

        isZoomLocked: () => {
          const lock = get().canvasLock;
          return lock.lockZoom || lock.lockAll;
        },

        isPanLocked: () => {
          const lock = get().canvasLock;
          return lock.lockPan || lock.lockAll;
        },

        // ==================
        // UI
        // ==================

        setPropertiesPanelOpen: (open: boolean) => set({ isPropertiesPanelOpen: open }),
        setAISidebarOpen: (open: boolean) => set({ isAISidebarOpen: open }),
        setFullscreen: (fullscreen: boolean) => set({ isFullscreen: fullscreen }),
        toggleFullscreen: () => set({ isFullscreen: !get().isFullscreen }),

        // ==================
        // History (Snapshot-based - DEPRECATED)
        // ==================

        saveSnapshot: () => {
          const state = get();
          // Defensive check for store hydration
          if (!state.widgets || !state.entities || !state.pipelines) return;
          const snapshot: CanvasSnapshot = {
            widgets: new Map(state.widgets),
            entities: new Map(state.entities),
            pipelines: new Map(state.pipelines),
            timestamp: Date.now(),
          };
          const history = state.history.slice(0, state.historyIndex + 1);
          history.push(snapshot);
          while (history.length > state.maxHistorySize) {
            history.shift();
          }
          set({ history, historyIndex: history.length - 1 });
        },

        undo: () => {
          const { historyIndex, history } = get();
          if (historyIndex > 0) {
            const snapshot = history[historyIndex - 1];
            set({
              widgets: new Map(snapshot.widgets),
              entities: new Map(snapshot.entities),
              pipelines: new Map(snapshot.pipelines),
              historyIndex: historyIndex - 1,
            });
          }
        },

        redo: () => {
          const { historyIndex, history } = get();
          if (historyIndex < history.length - 1) {
            const snapshot = history[historyIndex + 1];
            set({
              widgets: new Map(snapshot.widgets),
              entities: new Map(snapshot.entities),
              pipelines: new Map(snapshot.pipelines),
              historyIndex: historyIndex + 1,
            });
          }
        },

        canUndo: () => get().historyIndex > 0,
        canRedo: () => get().historyIndex < get().history.length - 1,

        // ==================
        // Command-Based History (New)
        // ==================

        executeCommand: (command: Command) => {
          const newStack = commandStackOperations.executeCommand(get().commandStack, command);
          set({ commandStack: newStack });
        },

        recordCommand: (command: Command) => {
          const currentStack = get().commandStack;
          const undoStack = [...currentStack.undoStack];
          const lastCommand = undoStack[undoStack.length - 1];
          if (lastCommand && command.merge) {
            const merged = command.merge(lastCommand);
            if (merged) {
              undoStack[undoStack.length - 1] = merged;
              set({ commandStack: { undoStack, redoStack: [], isExecuting: false } });
              return;
            }
          }
          undoStack.push(command);
          if (undoStack.length > 100) undoStack.shift();
          set({ commandStack: { undoStack, redoStack: [], isExecuting: false } });
        },

        undoCommand: () => {
          const newStack = commandStackOperations.undo(get().commandStack);
          set({ commandStack: newStack });
        },

        redoCommand: () => {
          const newStack = commandStackOperations.redo(get().commandStack);
          set({ commandStack: newStack });
        },

        canUndoCommand: () => commandStackOperations.canUndo(get().commandStack),
        canRedoCommand: () => commandStackOperations.canRedo(get().commandStack),
        getUndoName: () => commandStackOperations.getUndoName(get().commandStack),
        getRedoName: () => commandStackOperations.getRedoName(get().commandStack),

        // ==================
        // Bulk Operations
        // ==================

        moveSelectedWidgets: (deltaX: number, deltaY: number) => {
          const selectedWidgets = get().getSelectedWidgets();
          const widgets = new Map(get().widgets);
          const { snapToGrid, gridSize } = get().grid;
          selectedWidgets.forEach(widget => {
            let newX = widget.position.x + deltaX;
            let newY = widget.position.y + deltaY;
            if (snapToGrid) {
              newX = Math.round(newX / gridSize) * gridSize;
              newY = Math.round(newY / gridSize) * gridSize;
            }
            widgets.set(widget.id, { ...widget, position: { x: newX, y: newY } });
          });
          set({ widgets });
        },

        deleteSelectedWidgets: () => {
          const selection = get().selection;
          // Defensive check for store hydration
          if (!selection?.selectedIds) return;
          const selectedIds = Array.from(selection.selectedIds);
          selectedIds.forEach(id => get().removeWidget(id));
          get().deselectAll();
        },

        duplicateSelectedWidgets: () => {
          const selectedWidgets = get().getSelectedWidgets();
          const newIds: string[] = [];
          selectedWidgets.forEach(widget => {
            const newWidget: WidgetInstance = {
              ...widget,
              id: `${widget.id}-${Date.now().toString(36)}`,
              position: { x: widget.position.x + 20, y: widget.position.y + 20 },
            };
            get().addWidget(newWidget);
            newIds.push(newWidget.id);
          });
          get().selectMultiple(newIds);
        },

        alignSelectedWidgets: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
          const selectedWidgets = get().getSelectedWidgets();
          if (selectedWidgets.length < 2) return;
          const widgets = new Map(get().widgets);
          const bounds = selectedWidgets.reduce(
            (acc, w) => ({
              minX: Math.min(acc.minX, w.position.x),
              maxX: Math.max(acc.maxX, w.position.x + w.width),
              minY: Math.min(acc.minY, w.position.y),
              maxY: Math.max(acc.maxY, w.position.y + w.height),
            }),
            { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
          );
          const centerX = (bounds.minX + bounds.maxX) / 2;
          const centerY = (bounds.minY + bounds.maxY) / 2;
          selectedWidgets.forEach(widget => {
            let newX = widget.position.x;
            let newY = widget.position.y;
            switch (alignment) {
              case 'left': newX = bounds.minX; break;
              case 'center': newX = centerX - widget.width / 2; break;
              case 'right': newX = bounds.maxX - widget.width; break;
              case 'top': newY = bounds.minY; break;
              case 'middle': newY = centerY - widget.height / 2; break;
              case 'bottom': newY = bounds.maxY - widget.height; break;
            }
            widgets.set(widget.id, { ...widget, position: { x: newX, y: newY } });
          });
          set({ widgets });
          get().saveSnapshot();
        },

        distributeSelectedWidgets: (direction: 'horizontal' | 'vertical') => {
          const selectedWidgets = get().getSelectedWidgets();
          if (selectedWidgets.length < 3) return;
          const widgets = new Map(get().widgets);
          const sorted = [...selectedWidgets].sort((a, b) =>
            direction === 'horizontal' ? a.position.x - b.position.x : a.position.y - b.position.y
          );
          const first = sorted[0];
          const last = sorted[sorted.length - 1];
          if (direction === 'horizontal') {
            const totalSpan = (last.position.x + last.width) - first.position.x;
            const totalWidgetWidth = sorted.reduce((sum, w) => sum + w.width, 0);
            const spacing = (totalSpan - totalWidgetWidth) / (sorted.length - 1);
            let currentX = first.position.x;
            sorted.forEach((widget, index) => {
              if (index > 0) {
                widgets.set(widget.id, { ...widget, position: { x: currentX, y: widget.position.y } });
              }
              currentX += widget.width + spacing;
            });
          } else {
            const totalSpan = (last.position.y + last.height) - first.position.y;
            const totalWidgetHeight = sorted.reduce((sum, w) => sum + w.height, 0);
            const spacing = (totalSpan - totalWidgetHeight) / (sorted.length - 1);
            let currentY = first.position.y;
            sorted.forEach((widget, index) => {
              if (index > 0) {
                widgets.set(widget.id, { ...widget, position: { x: widget.position.x, y: currentY } });
              }
              currentY += widget.height + spacing;
            });
          }
          set({ widgets });
          get().saveSnapshot();
        },

        matchSelectedWidgetsSize: (dimension: 'width' | 'height' | 'both') => {
          const selectedWidgets = get().getSelectedWidgets();
          if (selectedWidgets.length < 2) return;

          // Use the primary selected widget (first one) as the reference
          // Defensive check for store hydration
          const primaryId = get().selection?.primaryId;
          const referenceWidget = primaryId
            ? selectedWidgets.find(w => w.id === primaryId) || selectedWidgets[0]
            : selectedWidgets[0];

          const widgets = new Map(get().widgets);
          selectedWidgets.forEach(widget => {
            if (widget.id === referenceWidget.id) return; // Skip reference widget
            const updates: Partial<typeof widget> = {};
            if (dimension === 'width' || dimension === 'both') {
              updates.width = referenceWidget.width;
            }
            if (dimension === 'height' || dimension === 'both') {
              updates.height = referenceWidget.height;
            }
            widgets.set(widget.id, { ...widget, ...updates });
          });
          set({ widgets });
          get().saveSnapshot();
        },

        // ==================
        // Z-index Operations
        // ==================

        bringToFront: (id: string) => {
          const widgets = get().getWidgets();
          const maxZ = Math.max(...widgets.map(w => w.zIndex), 0);
          get().updateWidget(id, { zIndex: maxZ + 1 });
          get().saveSnapshot();
        },

        sendToBack: (id: string) => {
          const widgets = get().getWidgets();
          const minZ = Math.min(...widgets.map(w => w.zIndex), 0);
          get().updateWidget(id, { zIndex: minZ - 1 });
          get().saveSnapshot();
        },

        bringForward: (id: string) => {
          const widget = get().getWidget(id);
          if (widget) {
            get().updateWidget(id, { zIndex: widget.zIndex + 1 });
            get().saveSnapshot();
          }
        },

        sendBackward: (id: string) => {
          const widget = get().getWidget(id);
          if (widget) {
            get().updateWidget(id, { zIndex: widget.zIndex - 1 });
            get().saveSnapshot();
          }
        },

        // ==================
        // Group Operations
        // ==================

        createGroup: (widgetIds: string[], name?: string) => {
          if (widgetIds.length < 2) return '';
          const groups = new Map(get().groups);
          const widgets = new Map(get().widgets);
          const canvasId = get().canvasId;
          const uniqueWidgetIds = Array.from(new Set(widgetIds)).filter(id => widgets.has(id));
          if (uniqueWidgetIds.length < 2) return '';

          const groupWidgets = uniqueWidgetIds.map(id => widgets.get(id)).filter(Boolean) as WidgetInstance[];
          if (groupWidgets.length < 2) return '';

          // Remove selected widgets from existing groups to avoid stale membership.
          const selectedSet = new Set(uniqueWidgetIds);
          const groupsToDelete = new Set<string>();
          groups.forEach((group, existingGroupId) => {
            const remainingIds = group.widgetIds.filter(id => !selectedSet.has(id));
            if (remainingIds.length === group.widgetIds.length) return;

            if (remainingIds.length < 2) {
              groupsToDelete.add(existingGroupId);
              remainingIds.forEach(id => {
                const widget = widgets.get(id);
                if (widget && widget.groupId === existingGroupId) {
                  widgets.set(id, { ...widget, groupId: undefined });
                }
              });
            } else {
              groups.set(existingGroupId, { ...group, widgetIds: remainingIds });
            }
          });
          groupsToDelete.forEach(id => groups.delete(id));

          const groupId = `group-${Date.now().toString(36)}-${Math.random().toString(36).substr(2, 6)}`;
          const bounds = {
            x: Math.min(...groupWidgets.map(w => w.position.x)),
            y: Math.min(...groupWidgets.map(w => w.position.y)),
            width: Math.max(...groupWidgets.map(w => w.position.x + w.width)) - Math.min(...groupWidgets.map(w => w.position.x)),
            height: Math.max(...groupWidgets.map(w => w.position.y + w.height)) - Math.min(...groupWidgets.map(w => w.position.y)),
          };
          const maxZIndex = Math.max(...groupWidgets.map(w => w.zIndex));
          const group: WidgetGroup = {
            id: groupId, canvasId, name: name || `Group ${groups.size + 1}`,
            widgetIds: uniqueWidgetIds, zIndex: maxZIndex, bounds, locked: false, visible: true,
          };
          uniqueWidgetIds.forEach(id => {
            const widget = widgets.get(id);
            if (widget) widgets.set(id, { ...widget, groupId });
          });
          groups.set(groupId, group);
          set({ groups, widgets });
          get().saveSnapshot();
          return groupId;
        },

        ungroup: (groupId: string) => {
          const groups = new Map(get().groups);
          const widgets = new Map(get().widgets);
          const group = groups.get(groupId);
          if (!group) return;
          group.widgetIds.forEach(id => {
            const widget = widgets.get(id);
            if (widget) {
              const { groupId: _, ...rest } = widget;
              widgets.set(id, rest as WidgetInstance);
            }
          });
          groups.delete(groupId);
          set({ groups, widgets });
          get().saveSnapshot();
        },

        groupSelectedWidgets: () => {
          const selection = get().selection;
          const widgets = get().widgets;
          const groups = get().groups;
          // Defensive check for store hydration
          if (!selection?.selectedIds || !widgets || !groups) return null;
          const { widgetIds } = resolveSelectionTargets(selection.selectedIds, widgets, groups);
          if (widgetIds.length < 2) return null;
          const unlocked = widgetIds.filter(id => {
            const w = widgets.get(id);
            return w && !w.locked;
          });
          if (unlocked.length < 2) return null;
          return get().createGroup(unlocked);
        },

        ungroupSelectedWidgets: () => {
          const selection = get().selection;
          const widgets = get().widgets;
          const groups = get().groups;
          // Defensive check for store hydration
          if (!selection?.selectedIds || !widgets || !groups) return;
          const { groupIds } = resolveSelectionTargets(selection.selectedIds, widgets, groups);
          if (groupIds.size === 0) return;
          groupIds.forEach(groupId => get().ungroup(groupId));
        },

        addToGroup: (groupId: string, widgetIds: string[]) => {
          const groups = new Map(get().groups);
          const widgets = new Map(get().widgets);
          const group = groups.get(groupId);
          if (!group) return;
          const newWidgetIds = [...new Set([...group.widgetIds, ...widgetIds])];
          widgetIds.forEach(id => {
            const widget = widgets.get(id);
            if (widget) widgets.set(id, { ...widget, groupId });
          });
          const groupWidgets = newWidgetIds.map(id => widgets.get(id)).filter(Boolean) as WidgetInstance[];
          const bounds = {
            x: Math.min(...groupWidgets.map(w => w.position.x)),
            y: Math.min(...groupWidgets.map(w => w.position.y)),
            width: Math.max(...groupWidgets.map(w => w.position.x + w.width)) - Math.min(...groupWidgets.map(w => w.position.x)),
            height: Math.max(...groupWidgets.map(w => w.position.y + w.height)) - Math.min(...groupWidgets.map(w => w.position.y)),
          };
          groups.set(groupId, { ...group, widgetIds: newWidgetIds, bounds });
          set({ groups, widgets });
          get().saveSnapshot();
        },

        removeFromGroup: (widgetIds: string[]) => {
          const groups = new Map(get().groups);
          const widgets = new Map(get().widgets);
          widgetIds.forEach(id => {
            const widget = widgets.get(id);
            if (widget?.groupId) {
              const group = groups.get(widget.groupId);
              if (group) {
                const newWidgetIds = group.widgetIds.filter(wId => wId !== id);
                if (newWidgetIds.length < 2) {
                  get().ungroup(widget.groupId);
                } else {
                  groups.set(widget.groupId, { ...group, widgetIds: newWidgetIds });
                }
              }
              const { groupId: _, ...rest } = widget;
              widgets.set(id, rest as WidgetInstance);
            }
          });
          set({ groups, widgets });
          get().saveSnapshot();
        },

        // Defensive checks for store hydration
        getGroup: (groupId: string) => get().groups?.get(groupId),
        getGroups: () => Array.from(get().groups?.values() ?? []),
        getWidgetsInGroup: (groupId: string) => {
          const groups = get().groups;
          const widgets = get().widgets;
          // Defensive check for store hydration
          if (!groups || !widgets) return [];
          const group = groups.get(groupId);
          if (!group) return [];
          return group.widgetIds.map(id => widgets.get(id)).filter(Boolean) as WidgetInstance[];
        },

        updateGroup: (groupId: string, updates: Partial<WidgetGroup>) => {
          const groups = new Map(get().groups);
          const group = groups.get(groupId);
          if (group) {
            groups.set(groupId, { ...group, ...updates });
            set({ groups });
          }
        },

        deleteGroup: (groupId: string) => {
          const group = get().groups.get(groupId);
          if (group) get().ungroup(groupId);
        },

        // ==================
        // Lock/Visibility Operations
        // ==================

        toggleLock: (id: string) => {
          const widget = get().getWidget(id);
          if (widget) {
            get().updateWidget(id, { locked: !widget.locked });
          } else {
            const group = get().getGroup(id);
            if (group) {
              get().updateGroup(id, { locked: !group.locked });
              group.widgetIds.forEach(wId => get().updateWidget(wId, { locked: !group.locked }));
            }
          }
        },

        toggleVisibility: (id: string) => {
          const widget = get().getWidget(id);
          if (widget) {
            get().updateWidget(id, { visible: widget.visible === false ? true : false });
          } else {
            const group = get().getGroup(id);
            if (group) {
              const newVisible = group.visible === false ? true : false;
              get().updateGroup(id, { visible: newVisible });
              group.widgetIds.forEach(wId => get().updateWidget(wId, { visible: newVisible }));
            }
          }
        },

        setLocked: (id: string, locked: boolean) => {
          const widget = get().getWidget(id);
          if (widget) {
            get().updateWidget(id, { locked });
          } else {
            const group = get().getGroup(id);
            if (group) {
              get().updateGroup(id, { locked });
              group.widgetIds.forEach(wId => get().updateWidget(wId, { locked }));
            }
          }
        },

        setVisible: (id: string, visible: boolean) => {
          const widget = get().getWidget(id);
          if (widget) {
            get().updateWidget(id, { visible });
          } else {
            const group = get().getGroup(id);
            if (group) {
              get().updateGroup(id, { visible });
              group.widgetIds.forEach(wId => get().updateWidget(wId, { visible }));
            }
          }
        },

        lockSelectedWidgets: () => {
          // Defensive check for store hydration
          get().selection?.selectedIds?.forEach(id => get().setLocked(id, true));
        },

        unlockSelectedWidgets: () => {
          // Defensive check for store hydration
          get().selection?.selectedIds?.forEach(id => get().setLocked(id, false));
        },

        hideSelectedWidgets: () => {
          // Defensive check for store hydration
          get().selection?.selectedIds?.forEach(id => get().setVisible(id, false));
          get().deselectAll();
        },

        showSelectedWidgets: () => {
          // Defensive check for store hydration
          get().selection?.selectedIds?.forEach(id => get().setVisible(id, true));
        },

        // ==================
        // Layer Helpers
        // ==================

        getLayerOrder: () => {
          const widgetsMap = get().widgets;
          const groupsMap = get().groups;
          // Defensive check for store hydration
          if (!widgetsMap || !groupsMap) return [];
          const widgets = Array.from(widgetsMap.values());
          const groups = Array.from(groupsMap.values());
          const ungroupedWidgets = widgets.filter(w => !w.groupId);
          const layers: Array<{ id: string; type: 'widget' | 'group'; zIndex: number; name: string }> = [];
          groups.forEach(g => {
            layers.push({ id: g.id, type: 'group', zIndex: g.zIndex, name: g.name });
          });
          ungroupedWidgets.forEach(w => {
            layers.push({
              id: w.id, type: 'widget', zIndex: w.zIndex,
              name: w.name || w.widgetDefId.split('/').pop() || w.id.slice(0, 8),
            });
          });
          return layers.sort((a, b) => b.zIndex - a.zIndex);
        },

        setZIndex: (id: string, zIndex: number) => {
          const widget = get().getWidget(id);
          if (widget) {
            get().updateWidget(id, { zIndex });
          } else {
            const group = get().getGroup(id);
            if (group) {
              get().updateGroup(id, { zIndex });
              group.widgetIds.forEach(wId => get().updateWidget(wId, { zIndex }));
            }
          }
          get().saveSnapshot();
        },

        reorderLayers: (orderedIds: string[]) => {
          const widgets = new Map(get().widgets);
          const groups = new Map(get().groups);
          orderedIds.forEach((id, index) => {
            const zIndex = orderedIds.length - index;
            const widget = widgets.get(id);
            if (widget) {
              widgets.set(id, { ...widget, zIndex });
            } else {
              const group = groups.get(id);
              if (group) {
                groups.set(id, { ...group, zIndex });
                group.widgetIds.forEach(wId => {
                  const w = widgets.get(wId);
                  if (w) widgets.set(wId, { ...w, zIndex });
                });
              }
            }
          });
          set({ widgets, groups });
          get().saveSnapshot();
        },

        setGrid: (settings: Partial<GridSettings>) => get().setGridSettings(settings),
      }),
      {
        name: 'stickernest-canvas-store',
        storage: mapStorage,
        partialize: (state) => ({
          canvasId: state.canvasId,
          userId: state.userId,
          widgets: state.widgets,
          entities: state.entities,
          pipelines: state.pipelines,
          grid: state.grid,
        }),
        // Custom merge function to handle corrupted localStorage data
        // This ensures widgets, entities, pipelines, and groups are always Maps
        // even if localStorage has undefined or invalid values
        merge: (persistedState, currentState) => {
          const persisted = persistedState as Partial<typeof currentState> | undefined;
          return {
            ...currentState,
            ...persisted,
            // Ensure Map properties are always valid Maps
            widgets: persisted?.widgets instanceof Map ? persisted.widgets : currentState.widgets,
            entities: persisted?.entities instanceof Map ? persisted.entities : currentState.entities,
            pipelines: persisted?.pipelines instanceof Map ? persisted.pipelines : currentState.pipelines,
            groups: persisted?.groups instanceof Map ? persisted.groups : currentState.groups,
            // Ensure selection is always valid
            selection: persisted?.selection && persisted.selection.selectedIds instanceof Set
              ? persisted.selection
              : currentState.selection,
          };
        },
      }
    ),
    { name: 'CanvasStore', enabled: import.meta.env.DEV }
    )
  )
);

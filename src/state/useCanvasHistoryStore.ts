/**
 * Canvas History Store
 *
 * Captures and replays snapshots across all canvas-related stores so undo/redo
 * reflects every change on the canvas (widgets, entities, stickers, appearance, sizing).
 */

import { create } from 'zustand';
import { useCanvasStore } from './useCanvasStore';
import { useCanvasEntityStore, type EntityGroup } from './useCanvasEntityStore';
import { useStickerStore } from './useStickerStore';
import {
  useCanvasAppearanceStore,
  type CanvasAppearanceState,
} from './useCanvasAppearanceStore';
import {
  useCanvasExtendedStore,
  type CanvasLockState,
  type CanvasScaleState,
} from './useCanvasExtendedStore';
import type {
  DockZone,
  DockedWidgetState,
  Pipeline,
  StickerInstance,
  WidgetGroup,
  WidgetInstance,
  CanvasSizingMode,
  CanvasPreviewScrollMode,
} from '../types/domain';
import type { Entity } from '../types/entities';
import type { CanvasEntity } from '../types/canvasEntity';
import type { GridSettings, ViewportState } from './canvasStore/types';

const MAX_HISTORY_SIZE = 100;
const SNAPSHOT_DEBOUNCE_MS = 150;
const MERGE_WINDOW_MS = 400;

export interface CanvasHistorySnapshot {
  timestamp: number;
  canvas: {
    canvasId: string;
    widgets: Map<string, WidgetInstance>;
    groups: Map<string, WidgetGroup>;
    entities: Map<string, Entity>;
    pipelines: Map<string, Pipeline>;
    viewport: ViewportState;
    grid: GridSettings;
  };
  renderEntities: {
    entities: Map<string, CanvasEntity>;
    groups: Map<string, EntityGroup>;
    nextZIndex: number;
  };
  stickers: {
    stickers: Map<string, StickerInstance>;
    dockZones: Map<string, DockZone>;
    dockedWidgets: Map<string, DockedWidgetState>;
  };
  appearance: CanvasAppearanceState;
  extended: {
    canvasDimensions: { width: number; height: number };
    canvasSizingMode: CanvasSizingMode;
    previewScrollMode: CanvasPreviewScrollMode;
    canvasLock: CanvasLockState;
    canvasScale: CanvasScaleState;
  };
}

interface CanvasHistoryState {
  history: CanvasHistorySnapshot[];
  index: number;
  isApplying: boolean;
  canUndo: boolean;
  canRedo: boolean;
  runtimeSync?: (snapshot: CanvasHistorySnapshot) => void;
}

interface CanvasHistoryActions {
  enqueueSnapshot: (reason?: string) => void;
  recordSnapshot: (reason?: string) => void;
  undo: () => boolean;
  redo: () => boolean;
  clear: () => void;
  setRuntimeSync: (sync: CanvasHistoryState['runtimeSync'] | null) => void;
}

let snapshotTimer: ReturnType<typeof setTimeout> | null = null;
let lastRecordedAt = 0;

const cloneMap = <K, V>(map: Map<K, V>): Map<K, V> => new Map(map);

const cloneAppearanceState = (state: CanvasAppearanceState): CanvasAppearanceState => ({
  glass: { ...state.glass },
  border: { ...state.border },
  grid: { ...state.grid },
  background: { ...state.background },
  colors: { ...state.colors },
  mask: { ...state.mask },
});

const cloneExtendedState = (state: {
  canvasDimensions: { width: number; height: number };
  canvasSizingMode: CanvasSizingMode;
  previewScrollMode: CanvasPreviewScrollMode;
  canvasLock: CanvasLockState;
  canvasScale: CanvasScaleState;
}): CanvasHistorySnapshot['extended'] => ({
  canvasDimensions: { ...state.canvasDimensions },
  canvasSizingMode: state.canvasSizingMode,
  previewScrollMode: state.previewScrollMode,
  canvasLock: { ...state.canvasLock },
  canvasScale: {
    ...state.canvasScale,
    scaleOrigin: { ...state.canvasScale.scaleOrigin },
  },
});

const createSnapshot = (): CanvasHistorySnapshot => {
  const canvasState = useCanvasStore.getState();
  const entityState = useCanvasEntityStore.getState();
  const stickerState = useStickerStore.getState();
  const appearanceState = useCanvasAppearanceStore.getState();
  const extendedState = useCanvasExtendedStore.getState();

  return {
    timestamp: Date.now(),
    canvas: {
      canvasId: canvasState.canvasId,
      widgets: cloneMap(canvasState.widgets),
      groups: cloneMap(canvasState.groups),
      entities: cloneMap(canvasState.entities),
      pipelines: cloneMap(canvasState.pipelines),
      viewport: { ...canvasState.viewport },
      grid: { ...canvasState.grid },
    },
    renderEntities: {
      entities: cloneMap(entityState.entities),
      groups: cloneMap(entityState.groups),
      nextZIndex: entityState.nextZIndex,
    },
    stickers: {
      stickers: cloneMap(stickerState.stickers),
      dockZones: cloneMap(stickerState.dockZones),
      dockedWidgets: cloneMap(stickerState.dockedWidgets),
    },
    appearance: cloneAppearanceState(appearanceState),
    extended: cloneExtendedState({
      canvasDimensions: extendedState.canvasDimensions,
      canvasSizingMode: extendedState.canvasSizingMode,
      previewScrollMode: extendedState.previewScrollMode,
      canvasLock: extendedState.canvasLock,
      canvasScale: extendedState.canvasScale,
    }),
  };
};

const applySnapshot = (snapshot: CanvasHistorySnapshot) => {
  const {
    canvas,
    renderEntities,
    stickers,
    appearance,
    extended,
  } = snapshot;

  useCanvasStore.setState((state) => {
    const validSelectedIds = new Set(
      Array.from(state.selection.selectedIds).filter((id) =>
        canvas.widgets.has(id) || canvas.groups.has(id)
      )
    );
    const primaryId = validSelectedIds.has(state.selection.primaryId ?? '')
      ? state.selection.primaryId
      : (validSelectedIds.size > 0 ? Array.from(validSelectedIds)[0] : null);
    return {
      widgets: cloneMap(canvas.widgets),
      groups: cloneMap(canvas.groups),
      entities: cloneMap(canvas.entities),
      pipelines: cloneMap(canvas.pipelines),
      viewport: { ...canvas.viewport },
      grid: { ...canvas.grid },
      selection: {
        ...state.selection,
        selectedIds: validSelectedIds,
        primaryId,
        mode: validSelectedIds.size > 1 ? 'multi' : 'single',
        isSelecting: false,
        selectionBox: null,
      },
    };
  });

  useCanvasEntityStore.setState((state) => {
    const validSelectedIds = new Set(
      Array.from(state.selection.selectedIds).filter((id) =>
        renderEntities.entities.has(id) || renderEntities.groups.has(id)
      )
    );
    const primaryId = validSelectedIds.has(state.selection.primaryId ?? '')
      ? state.selection.primaryId
      : (validSelectedIds.size > 0 ? Array.from(validSelectedIds)[0] : null);
    return {
      entities: cloneMap(renderEntities.entities),
      groups: cloneMap(renderEntities.groups),
      nextZIndex: renderEntities.nextZIndex,
      selection: {
        ...state.selection,
        selectedIds: validSelectedIds,
        primaryId,
        mode: validSelectedIds.size > 1 ? 'multi' : 'single',
        hoveredId: null,
      },
    };
  });

  useStickerStore.setState((state) => ({
    stickers: cloneMap(stickers.stickers),
    dockZones: cloneMap(stickers.dockZones),
    dockedWidgets: cloneMap(stickers.dockedWidgets),
    selectedStickerId: stickers.stickers.has(state.selectedStickerId ?? '')
      ? state.selectedStickerId
      : null,
    selectedDockZoneId: stickers.dockZones.has(state.selectedDockZoneId ?? '')
      ? state.selectedDockZoneId
      : null,
  }));

  useCanvasAppearanceStore.setState(() => ({
    glass: { ...appearance.glass },
    border: { ...appearance.border },
    grid: { ...appearance.grid },
    background: { ...appearance.background },
    colors: { ...appearance.colors },
    mask: { ...appearance.mask },
  }));

  useCanvasExtendedStore.setState(() => ({
    canvasDimensions: { ...extended.canvasDimensions },
    canvasSizingMode: extended.canvasSizingMode,
    previewScrollMode: extended.previewScrollMode,
    canvasLock: { ...extended.canvasLock },
    canvasScale: {
      ...extended.canvasScale,
      scaleOrigin: { ...extended.canvasScale.scaleOrigin },
    },
  }));
};

const updateAvailability = (history: CanvasHistorySnapshot[], index: number) => ({
  canUndo: index > 0,
  canRedo: index >= 0 && index < history.length - 1,
});

export const useCanvasHistoryStore = create<CanvasHistoryState & CanvasHistoryActions>((set, get) => ({
  history: [],
  index: -1,
  isApplying: false,
  canUndo: false,
  canRedo: false,
  runtimeSync: undefined,

  enqueueSnapshot: (reason) => {
    if (get().isApplying) return;
    if (snapshotTimer) {
      clearTimeout(snapshotTimer);
    }
    snapshotTimer = setTimeout(() => {
      snapshotTimer = null;
      get().recordSnapshot(reason);
    }, SNAPSHOT_DEBOUNCE_MS);
  },

  recordSnapshot: () => {
    if (get().isApplying) return;

    const snapshot = createSnapshot();
    const state = get();
    let history = state.history.slice(0, state.index + 1);

    if (history.length > 1 && snapshot.timestamp - lastRecordedAt < MERGE_WINDOW_MS) {
      history[history.length - 1] = snapshot;
    } else {
      history.push(snapshot);
    }

    if (history.length > MAX_HISTORY_SIZE) {
      history = history.slice(history.length - MAX_HISTORY_SIZE);
    }

    const index = history.length - 1;
    lastRecordedAt = snapshot.timestamp;
    set({ history, index, ...updateAvailability(history, index) }, false, 'history/record');
  },

  undo: () => {
    const state = get();
    if (state.index <= 0 || state.isApplying) return false;
    if (snapshotTimer) {
      clearTimeout(snapshotTimer);
      snapshotTimer = null;
    }

    const target = state.history[state.index - 1];
    set({ isApplying: true }, false, 'history/undo-start');
    applySnapshot(target);
    const runtimeSync = get().runtimeSync;
    if (runtimeSync) {
      runtimeSync(target);
    }
    const index = state.index - 1;
    set({ isApplying: false, index, ...updateAvailability(state.history, index) }, false, 'history/undo-complete');
    return true;
  },

  redo: () => {
    const state = get();
    if (state.index >= state.history.length - 1 || state.isApplying) return false;
    if (snapshotTimer) {
      clearTimeout(snapshotTimer);
      snapshotTimer = null;
    }

    const target = state.history[state.index + 1];
    set({ isApplying: true }, false, 'history/redo-start');
    applySnapshot(target);
    const runtimeSync = get().runtimeSync;
    if (runtimeSync) {
      runtimeSync(target);
    }
    const index = state.index + 1;
    set({ isApplying: false, index, ...updateAvailability(state.history, index) }, false, 'history/redo-complete');
    return true;
  },

  clear: () => {
    if (snapshotTimer) {
      clearTimeout(snapshotTimer);
      snapshotTimer = null;
    }
    set({ history: [], index: -1, ...updateAvailability([], -1) }, false, 'history/clear');
  },

  setRuntimeSync: (sync) => {
    set({ runtimeSync: sync ?? undefined }, false, 'history/runtime-sync');
  },
}));

let trackingRefCount = 0;
let trackingUnsubscribers: Array<() => void> = [];

export const startCanvasHistoryTracking = (): (() => void) => {
  trackingRefCount += 1;
  if (trackingRefCount > 1) {
    return () => {
      trackingRefCount = Math.max(trackingRefCount - 1, 0);
    };
  }

  const queueSnapshot = () => useCanvasHistoryStore.getState().enqueueSnapshot();

  trackingUnsubscribers = [
    useCanvasStore.subscribe((state) => state.widgets, queueSnapshot),
    useCanvasStore.subscribe((state) => state.groups, queueSnapshot),
    useCanvasStore.subscribe((state) => state.entities, queueSnapshot),
    useCanvasStore.subscribe((state) => state.pipelines, queueSnapshot),
    useCanvasStore.subscribe((state) => state.viewport, queueSnapshot),
    useCanvasStore.subscribe((state) => state.grid, queueSnapshot),
    useCanvasEntityStore.subscribe((state) => state.entities, queueSnapshot),
    useCanvasEntityStore.subscribe((state) => state.groups, queueSnapshot),
    useCanvasEntityStore.subscribe((state) => state.nextZIndex, queueSnapshot),
    useStickerStore.subscribe((state) => state.stickers, queueSnapshot),
    useStickerStore.subscribe((state) => state.dockZones, queueSnapshot),
    useStickerStore.subscribe((state) => state.dockedWidgets, queueSnapshot),
    useCanvasAppearanceStore.subscribe((state) => state.glass, queueSnapshot),
    useCanvasAppearanceStore.subscribe((state) => state.border, queueSnapshot),
    useCanvasAppearanceStore.subscribe((state) => state.grid, queueSnapshot),
    useCanvasAppearanceStore.subscribe((state) => state.background, queueSnapshot),
    useCanvasAppearanceStore.subscribe((state) => state.colors, queueSnapshot),
    useCanvasAppearanceStore.subscribe((state) => state.mask, queueSnapshot),
    useCanvasExtendedStore.subscribe((state) => state.canvasDimensions, queueSnapshot),
    useCanvasExtendedStore.subscribe((state) => state.canvasSizingMode, queueSnapshot),
    useCanvasExtendedStore.subscribe((state) => state.previewScrollMode, queueSnapshot),
    useCanvasExtendedStore.subscribe((state) => state.canvasLock, queueSnapshot),
    useCanvasExtendedStore.subscribe((state) => state.canvasScale, queueSnapshot),
  ];

  useCanvasHistoryStore.getState().enqueueSnapshot();

  return () => {
    trackingRefCount = Math.max(trackingRefCount - 1, 0);
    if (trackingRefCount > 0) return;

    trackingUnsubscribers.forEach((unsubscribe) => unsubscribe());
    trackingUnsubscribers = [];
    if (snapshotTimer) {
      clearTimeout(snapshotTimer);
      snapshotTimer = null;
    }
  };
};

export default useCanvasHistoryStore;

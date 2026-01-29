/**
 * StickerNest - TileMap Store
 *
 * Zustand store for managing tilemap state.
 * Supports multiple tilemaps, active selection, brush tools, and undo/redo.
 *
 * Features:
 * - Multiple tilemap management
 * - Active layer and tileset tracking
 * - Brush and tool state
 * - History for undo/redo
 * - Integration with grid system
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import {
  TileMap,
  TileMapLayer,
  Tile,
  TileRegion,
  TileBrush,
  TileWithPosition,
  TilesetDefinition,
  createTileMap,
  createTileMapLayer,
  createTilesetDefinition,
  createTile,
  getTileAt,
} from '../types/tileMap';
import * as TileMapService from '../services/TileMapService';

// ============================================================================
// Types
// ============================================================================

export type TileMapTool = 'brush' | 'eraser' | 'fill' | 'rectangle' | 'select' | 'eyedropper' | 'line';

export interface TileMapEditorState {
  /** Currently active tool */
  activeTool: TileMapTool;
  /** Current brush configuration */
  brush: TileBrush;
  /** Currently selected region (for copy/paste) */
  selectedRegion: TileRegion | null;
  /** Clipboard for copy/paste */
  clipboard: TileWithPosition[];
  /** Show grid overlay */
  showGrid: boolean;
  /** Current zoom level */
  zoom: number;
  /** Viewport offset */
  viewportOffset: { x: number; y: number };
}

export interface TileMapHistoryEntry {
  mapId: string;
  before: TileMap;
  after: TileMap;
  description: string;
}

export interface TileMapState {
  /** All loaded tilemaps */
  maps: Record<string, TileMap>;
  /** Currently active tilemap ID */
  activeMapId: string | null;
  /** Currently active layer ID */
  activeLayerId: string | null;
  /** Currently active tileset ID */
  activeTilesetId: string | null;
  /** Editor state */
  editor: TileMapEditorState;
  /** Undo history */
  history: TileMapHistoryEntry[];
  /** Current position in history */
  historyIndex: number;
  /** Maximum history entries */
  maxHistorySize: number;
}

export interface TileMapActions {
  // === Map Management ===
  /** Create a new tilemap */
  createMap: (name: string, width?: number, height?: number) => string;
  /** Load a tilemap */
  loadMap: (map: TileMap) => void;
  /** Delete a tilemap */
  deleteMap: (mapId: string) => void;
  /** Set active tilemap */
  setActiveMap: (mapId: string | null) => void;
  /** Update tilemap properties */
  updateMap: (mapId: string, updates: Partial<Omit<TileMap, 'id' | 'layers' | 'tilesets'>>) => void;
  /** Get tilemap by ID */
  getMap: (mapId: string) => TileMap | null;

  // === Layer Operations ===
  /** Add a layer to active map */
  addLayer: (name: string) => string | null;
  /** Remove a layer */
  removeLayer: (layerId: string) => void;
  /** Set active layer */
  setActiveLayer: (layerId: string | null) => void;
  /** Update layer properties */
  updateLayer: (layerId: string, updates: Partial<Omit<TileMapLayer, 'id' | 'tiles'>>) => void;
  /** Reorder layers */
  reorderLayers: (layerId: string, newZIndex: number) => void;
  /** Merge layers */
  mergeLayers: (sourceId: string, targetId: string) => void;

  // === Tileset Operations ===
  /** Add a tileset to active map */
  addTileset: (tileset: TilesetDefinition) => void;
  /** Remove a tileset */
  removeTileset: (tilesetId: string) => void;
  /** Set active tileset */
  setActiveTileset: (tilesetId: string | null) => void;

  // === Tile Operations ===
  /** Place a tile */
  placeTile: (x: number, y: number, tile?: Tile) => void;
  /** Remove a tile */
  removeTile: (x: number, y: number) => void;
  /** Fill a region */
  fillRegion: (region: TileRegion, tile?: Tile) => void;
  /** Clear a region */
  clearRegion: (region: TileRegion) => void;
  /** Flood fill from position */
  floodFill: (x: number, y: number, tile?: Tile) => void;
  /** Draw a line */
  drawLine: (x0: number, y0: number, x1: number, y1: number, tile?: Tile) => void;

  // === Selection & Clipboard ===
  /** Select a region */
  selectRegion: (region: TileRegion | null) => void;
  /** Copy selected region */
  copySelection: () => void;
  /** Paste clipboard at position */
  paste: (x: number, y: number) => void;

  // === Editor State ===
  /** Set active tool */
  setTool: (tool: TileMapTool) => void;
  /** Set brush tile */
  setBrush: (brush: Partial<TileBrush>) => void;
  /** Set zoom level */
  setZoom: (zoom: number) => void;
  /** Set viewport offset */
  setViewportOffset: (offset: { x: number; y: number }) => void;
  /** Toggle grid visibility */
  toggleGrid: () => void;
  /** Pick tile at position (eyedropper) */
  pickTile: (x: number, y: number) => Tile | null;

  // === History ===
  /** Record a history entry (internal) */
  recordHistory: (before: TileMap, after: TileMap, description: string) => void;
  /** Undo last action */
  undo: () => void;
  /** Redo last undone action */
  redo: () => void;
  /** Clear history */
  clearHistory: () => void;

  // === Utilities ===
  /** Reset store to initial state */
  reset: () => void;
}

// ============================================================================
// Default Values
// ============================================================================

const DEFAULT_BRUSH: TileBrush = {
  type: 'single',
  tiles: [],
};

const DEFAULT_EDITOR_STATE: TileMapEditorState = {
  activeTool: 'brush',
  brush: DEFAULT_BRUSH,
  selectedRegion: null,
  clipboard: [],
  showGrid: true,
  zoom: 1,
  viewportOffset: { x: 0, y: 0 },
};

const DEFAULT_STATE: TileMapState = {
  maps: {},
  activeMapId: null,
  activeLayerId: null,
  activeTilesetId: null,
  editor: DEFAULT_EDITOR_STATE,
  history: [],
  historyIndex: -1,
  maxHistorySize: 50,
};

// ============================================================================
// Store
// ============================================================================

type TileMapStore = TileMapState & TileMapActions;

export const useTileMapStore = create<TileMapStore>()(
  persist(
    (set, get) => ({
      // Initial state
      ...DEFAULT_STATE,

      // === Map Management ===
      createMap: (name, width = 32, height = 32) => {
        const map = createTileMap({
          name,
          width,
          height,
        });

        set((state) => ({
          maps: { ...state.maps, [map.id]: map },
          activeMapId: map.id,
          activeLayerId: map.layers[0]?.id ?? null,
        }));

        return map.id;
      },

      loadMap: (map) => {
        set((state) => ({
          maps: { ...state.maps, [map.id]: map },
          activeMapId: map.id,
          activeLayerId: map.layers[0]?.id ?? null,
          activeTilesetId: map.tilesets[0]?.id ?? null,
        }));
      },

      deleteMap: (mapId) => {
        set((state) => {
          const { [mapId]: _, ...remainingMaps } = state.maps;
          const newActiveMapId =
            state.activeMapId === mapId
              ? Object.keys(remainingMaps)[0] ?? null
              : state.activeMapId;

          return {
            maps: remainingMaps,
            activeMapId: newActiveMapId,
            activeLayerId: newActiveMapId
              ? remainingMaps[newActiveMapId]?.layers[0]?.id ?? null
              : null,
          };
        });
      },

      setActiveMap: (mapId) => {
        set((state) => {
          if (!mapId || !state.maps[mapId]) {
            return { activeMapId: null, activeLayerId: null, activeTilesetId: null };
          }
          const map = state.maps[mapId];
          return {
            activeMapId: mapId,
            activeLayerId: map.layers[0]?.id ?? null,
            activeTilesetId: map.tilesets[0]?.id ?? null,
          };
        });
      },

      updateMap: (mapId, updates) => {
        set((state) => {
          const map = state.maps[mapId];
          if (!map) return state;

          return {
            maps: {
              ...state.maps,
              [mapId]: { ...map, ...updates, updatedAt: Date.now() },
            },
          };
        });
      },

      getMap: (mapId) => {
        return get().maps[mapId] ?? null;
      },

      // === Layer Operations ===
      addLayer: (name) => {
        const { activeMapId, maps } = get();
        if (!activeMapId) return null;

        const map = maps[activeMapId];
        const newMap = TileMapService.addLayer(map, name);
        const newLayerId = newMap.layers[newMap.layers.length - 1].id;

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
          activeLayerId: newLayerId,
        }));

        return newLayerId;
      },

      removeLayer: (layerId) => {
        const { activeMapId, maps, activeLayerId } = get();
        if (!activeMapId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.removeLayer(map, layerId);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
          activeLayerId:
            activeLayerId === layerId
              ? newMap.layers[0]?.id ?? null
              : activeLayerId,
        }));
      },

      setActiveLayer: (layerId) => {
        set({ activeLayerId: layerId });
      },

      updateLayer: (layerId, updates) => {
        const { activeMapId, maps } = get();
        if (!activeMapId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.updateLayer(map, layerId, updates);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      reorderLayers: (layerId, newZIndex) => {
        const { activeMapId, maps } = get();
        if (!activeMapId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.reorderLayers(map, layerId, newZIndex);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      mergeLayers: (sourceId, targetId) => {
        const { activeMapId, maps, activeLayerId } = get();
        if (!activeMapId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.mergeLayers(map, sourceId, targetId);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
          activeLayerId: activeLayerId === sourceId ? targetId : activeLayerId,
        }));
      },

      // === Tileset Operations ===
      addTileset: (tileset) => {
        const { activeMapId, maps } = get();
        if (!activeMapId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.addTileset(map, tileset);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
          activeTilesetId: state.activeTilesetId ?? tileset.id,
        }));
      },

      removeTileset: (tilesetId) => {
        const { activeMapId, maps, activeTilesetId } = get();
        if (!activeMapId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.removeTileset(map, tilesetId);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
          activeTilesetId:
            activeTilesetId === tilesetId
              ? newMap.tilesets[0]?.id ?? null
              : activeTilesetId,
        }));
      },

      setActiveTileset: (tilesetId) => {
        set({ activeTilesetId: tilesetId });
      },

      // === Tile Operations ===
      placeTile: (x, y, tile) => {
        const { activeMapId, activeLayerId, maps, editor, activeTilesetId } = get();
        if (!activeMapId || !activeLayerId) return;

        const map = maps[activeMapId];
        const tileToPlace = tile ?? (editor.brush.tiles[0] && activeTilesetId
          ? { ...editor.brush.tiles[0], tilesetId: activeTilesetId }
          : null);

        if (!tileToPlace) return;

        const newMap = TileMapService.placeTile(map, activeLayerId, x, y, tileToPlace);
        get().recordHistory(map, newMap, `Place tile at (${x}, ${y})`);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      removeTile: (x, y) => {
        const { activeMapId, activeLayerId, maps } = get();
        if (!activeMapId || !activeLayerId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.removeTile(map, activeLayerId, x, y);
        get().recordHistory(map, newMap, `Remove tile at (${x}, ${y})`);

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      fillRegion: (region, tile) => {
        const { activeMapId, activeLayerId, maps, editor, activeTilesetId } = get();
        if (!activeMapId || !activeLayerId) return;

        const map = maps[activeMapId];
        const tileToPlace = tile ?? (editor.brush.tiles[0] && activeTilesetId
          ? { ...editor.brush.tiles[0], tilesetId: activeTilesetId }
          : null);

        if (!tileToPlace) return;

        const newMap = TileMapService.fillRegion(map, activeLayerId, region, tileToPlace);
        get().recordHistory(map, newMap, 'Fill region');

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      clearRegion: (region) => {
        const { activeMapId, activeLayerId, maps } = get();
        if (!activeMapId || !activeLayerId) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.clearRegion(map, activeLayerId, region);
        get().recordHistory(map, newMap, 'Clear region');

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      floodFill: (x, y, tile) => {
        const { activeMapId, activeLayerId, maps, editor, activeTilesetId } = get();
        if (!activeMapId || !activeLayerId) return;

        const map = maps[activeMapId];
        const tileToPlace = tile ?? (editor.brush.tiles[0] && activeTilesetId
          ? { ...editor.brush.tiles[0], tilesetId: activeTilesetId }
          : null);

        if (!tileToPlace) return;

        const newMap = TileMapService.floodFill(map, activeLayerId, x, y, tileToPlace);
        get().recordHistory(map, newMap, 'Flood fill');

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      drawLine: (x0, y0, x1, y1, tile) => {
        const { activeMapId, activeLayerId, maps, editor, activeTilesetId } = get();
        if (!activeMapId || !activeLayerId) return;

        const map = maps[activeMapId];
        const tileToPlace = tile ?? (editor.brush.tiles[0] && activeTilesetId
          ? { ...editor.brush.tiles[0], tilesetId: activeTilesetId }
          : null);

        if (!tileToPlace) return;

        const newMap = TileMapService.drawLine(map, activeLayerId, x0, y0, x1, y1, tileToPlace);
        get().recordHistory(map, newMap, 'Draw line');

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      // === Selection & Clipboard ===
      selectRegion: (region) => {
        set((state) => ({
          editor: { ...state.editor, selectedRegion: region },
        }));
      },

      copySelection: () => {
        const { activeMapId, activeLayerId, maps, editor } = get();
        if (!activeMapId || !activeLayerId || !editor.selectedRegion) return;

        const map = maps[activeMapId];
        const clipboard = TileMapService.copyRegion(map, activeLayerId, editor.selectedRegion);

        set((state) => ({
          editor: { ...state.editor, clipboard },
        }));
      },

      paste: (x, y) => {
        const { activeMapId, activeLayerId, maps, editor } = get();
        if (!activeMapId || !activeLayerId || editor.clipboard.length === 0) return;

        const map = maps[activeMapId];
        const newMap = TileMapService.pasteRegion(map, activeLayerId, editor.clipboard, x, y);
        get().recordHistory(map, newMap, 'Paste');

        set((state) => ({
          maps: { ...state.maps, [activeMapId]: newMap },
        }));
      },

      // === Editor State ===
      setTool: (tool) => {
        set((state) => ({
          editor: { ...state.editor, activeTool: tool },
        }));
      },

      setBrush: (brush) => {
        set((state) => ({
          editor: {
            ...state.editor,
            brush: { ...state.editor.brush, ...brush },
          },
        }));
      },

      setZoom: (zoom) => {
        set((state) => ({
          editor: { ...state.editor, zoom: Math.max(0.1, Math.min(4, zoom)) },
        }));
      },

      setViewportOffset: (offset) => {
        set((state) => ({
          editor: { ...state.editor, viewportOffset: offset },
        }));
      },

      toggleGrid: () => {
        set((state) => ({
          editor: { ...state.editor, showGrid: !state.editor.showGrid },
        }));
      },

      pickTile: (x, y) => {
        const { activeMapId, activeLayerId, maps } = get();
        if (!activeMapId || !activeLayerId) return null;

        const map = maps[activeMapId];
        const layer = map.layers.find((l) => l.id === activeLayerId);
        if (!layer) return null;

        const tile = getTileAt(layer, x, y);
        if (tile) {
          set((state) => ({
            editor: {
              ...state.editor,
              brush: { ...state.editor.brush, tiles: [tile] },
            },
            activeTilesetId: tile.tilesetId,
          }));
        }

        return tile;
      },

      // === History (internal helper) ===
      recordHistory: (before: TileMap, after: TileMap, description: string) => {
        set((state) => {
          const newHistory = state.history.slice(0, state.historyIndex + 1);
          newHistory.push({ mapId: before.id, before, after, description });

          if (newHistory.length > state.maxHistorySize) {
            newHistory.shift();
          }

          return {
            history: newHistory,
            historyIndex: newHistory.length - 1,
          };
        });
      },

      undo: () => {
        const { history, historyIndex, maps } = get();
        if (historyIndex < 0) return;

        const entry = history[historyIndex];
        set((state) => ({
          maps: { ...state.maps, [entry.mapId]: entry.before },
          historyIndex: state.historyIndex - 1,
        }));
      },

      redo: () => {
        const { history, historyIndex } = get();
        if (historyIndex >= history.length - 1) return;

        const entry = history[historyIndex + 1];
        set((state) => ({
          maps: { ...state.maps, [entry.mapId]: entry.after },
          historyIndex: state.historyIndex + 1,
        }));
      },

      clearHistory: () => {
        set({ history: [], historyIndex: -1 });
      },

      // === Utilities ===
      reset: () => {
        set(DEFAULT_STATE);
      },
    }),
    {
      name: 'stickernest-tilemap-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        maps: state.maps,
        activeMapId: state.activeMapId,
        editor: {
          showGrid: state.editor.showGrid,
          zoom: state.editor.zoom,
        },
      }),
    }
  )
);

// ============================================================================
// Selector Hooks
// ============================================================================

/** Get the active tilemap */
export function useActiveTileMap(): TileMap | null {
  return useTileMapStore((state) =>
    state.activeMapId ? state.maps[state.activeMapId] ?? null : null
  );
}

/** Get the active layer */
export function useActiveLayer(): TileMapLayer | null {
  return useTileMapStore((state) => {
    if (!state.activeMapId || !state.activeLayerId) return null;
    const map = state.maps[state.activeMapId];
    return map?.layers.find((l) => l.id === state.activeLayerId) ?? null;
  });
}

/** Get all tilemaps */
export function useTileMaps(): TileMap[] {
  return useTileMapStore(useShallow((state) => Object.values(state.maps)));
}

/** Get editor state */
export function useTileMapEditor(): TileMapEditorState {
  return useTileMapStore(useShallow((state) => state.editor));
}

/** Get current tool */
export function useActiveTool(): TileMapTool {
  return useTileMapStore((state) => state.editor.activeTool);
}

/** Check if can undo */
export function useCanUndo(): boolean {
  return useTileMapStore((state) => state.historyIndex >= 0);
}

/** Check if can redo */
export function useCanRedo(): boolean {
  return useTileMapStore((state) => state.historyIndex < state.history.length - 1);
}

export default useTileMapStore;

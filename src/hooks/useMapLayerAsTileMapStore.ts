/**
 * StickerNest - MapLayer-to-TileMapStore Adapter Hook
 *
 * Bridge that lets components expecting useTileMapStore's interface
 * (e.g., TileMapRenderer) consume data from MapLayerService instead.
 *
 * This solves the dual-state problem:
 *   - useTileMapStore  = Zustand store for the editor/authoring workflow
 *   - MapLayerService   = singleton service for the game/runtime workflow
 *
 * The hook reads reactive state from MapLayerService via useMapLayer()
 * and reshapes it into the TileMapState & TileMapActions interface.
 *
 * Read path:  MapLayerService state  -->  TileMapState shape
 * Write path: TileMapActions calls   -->  MapLayerService API methods
 *
 * Usage:
 * ```tsx
 * function GameRenderer() {
 *   const store = useMapLayerAsTileMapStore();
 *   const map = store.activeMapId ? store.maps[store.activeMapId] : null;
 *   const zoom = store.editor.zoom;
 *   // ... render tiles the same way TileMapRenderer does
 * }
 * ```
 */

import { useState, useCallback, useMemo, useRef } from 'react';
import { useMapLayer } from './useMapLayer';
import type {
  TileMapState,
  TileMapActions,
  TileMapEditorState,
  TileMapTool,
  TileMapHistoryEntry,
} from '../state/useTileMapStore';
import type {
  TileMap,
  TileMapLayer,
  Tile,
  TileBrush,
  TileRegion,
  TilesetDefinition,
} from '../types/tileMap';
import type { MapEntity } from '../types/mapLayer';
import { getTileAt } from '../types/tileMap';
import { getMapLayerService } from '../services/MapLayerService';

// ============================================================================
// Types
// ============================================================================

/**
 * The full store interface that TileMapRenderer (and similar consumers) expect.
 * Mirrors TileMapState & TileMapActions from useTileMapStore.
 */
export type TileMapStoreAdapter = TileMapState & TileMapActions;

/**
 * Entity snapshot returned alongside the store adapter for consumers
 * that also need to render entities (future rendering pass).
 */
export interface MapLayerEntitySnapshot {
  /** All entities keyed by ID */
  entities: Map<string, MapEntity>;
  /** Entity IDs sorted by depth for rendering */
  sortedEntityIds: string[];
}

/**
 * Return value of useMapLayerAsTileMapStore.
 * Extends the store adapter with entity data and a readiness flag.
 */
export interface UseMapLayerAsTileMapStoreReturn {
  /** Store-compatible adapter (same shape as useTileMapStore) */
  store: TileMapStoreAdapter;
  /** Entity data for rendering (separate from tile state) */
  entitySnapshot: MapLayerEntitySnapshot;
  /** Whether MapLayerService has a map loaded and is ready */
  isReady: boolean;
}

// ============================================================================
// Default Values
// ============================================================================

const DEFAULT_BRUSH: TileBrush = {
  type: 'single',
  tiles: [],
};

const EMPTY_HISTORY: TileMapHistoryEntry[] = [];

// ============================================================================
// Hook
// ============================================================================

/**
 * Adapter hook that bridges MapLayerService state into the
 * useTileMapStore interface expected by TileMapRenderer.
 *
 * Subscribes to camera and entity changes from MapLayerService so
 * the component re-renders when game state changes.
 */
export function useMapLayerAsTileMapStore(): UseMapLayerAsTileMapStoreReturn {
  const { api, state: mapLayerState, isAvailable } = useMapLayer({
    scopes: ['camera', 'tile', 'entity', 'layer', 'map'],
  });

  // Local editor state not backed by MapLayerService
  const [activeTool, setActiveTool] = useState<TileMapTool>('brush');
  const [showGrid, setShowGrid] = useState(true);
  const [brush, setBrushState] = useState<TileBrush>(DEFAULT_BRUSH);
  const [selectedRegion, setSelectedRegion] = useState<TileRegion | null>(null);
  const [clipboard, setClipboard] = useState<Tile[]>([]);

  // Track which layer/tileset the consumer considers "active"
  const [activeLayerIdOverride, setActiveLayerIdOverride] = useState<string | null>(null);
  const [activeTilesetIdOverride, setActiveTilesetIdOverride] = useState<string | null>(null);

  const serviceRef = useRef(getMapLayerService());

  // ---------------------------------------------------------------------------
  // Derived state from MapLayerService
  // ---------------------------------------------------------------------------

  const tileMap = mapLayerState.tileMap;
  const camera = mapLayerState.camera;
  const entities = mapLayerState.entities;

  // Resolve active IDs: use override if set, otherwise fall back to first available
  const activeMapId = tileMap?.id ?? null;

  const activeLayerId = useMemo(() => {
    if (activeLayerIdOverride && tileMap?.layers.some(l => l.id === activeLayerIdOverride)) {
      return activeLayerIdOverride;
    }
    return tileMap?.layers[0]?.id ?? null;
  }, [activeLayerIdOverride, tileMap?.layers]);

  const activeTilesetId = useMemo(() => {
    if (activeTilesetIdOverride && tileMap?.tilesets.some(t => t.id === activeTilesetIdOverride)) {
      return activeTilesetIdOverride;
    }
    return tileMap?.tilesets[0]?.id ?? null;
  }, [activeTilesetIdOverride, tileMap?.tilesets]);

  // Build the maps record (single entry keyed by the loaded map's ID)
  const maps: Record<string, TileMap> = useMemo(() => {
    if (!tileMap) return {};
    return { [tileMap.id]: tileMap };
  }, [tileMap]);

  // Map camera state to editor viewport state
  const viewportOffset = useMemo<{ x: number; y: number }>(() => {
    return {
      x: -camera.position.x + (camera.viewport.width / 2),
      y: -camera.position.y + (camera.viewport.height / 2),
    };
  }, [camera.position.x, camera.position.y, camera.viewport.width, camera.viewport.height]);

  const zoom = camera.zoom;

  // Assemble editor state
  const editor: TileMapEditorState = useMemo(() => ({
    activeTool,
    brush,
    selectedRegion,
    clipboard: clipboard.map((tile, i) => ({
      ...tile,
      position: { x: i, y: 0 },
      layerId: activeLayerId ?? '',
    })),
    showGrid,
    zoom,
    viewportOffset,
  }), [activeTool, brush, selectedRegion, clipboard, showGrid, zoom, viewportOffset, activeLayerId]);

  // ---------------------------------------------------------------------------
  // Entity snapshot for future rendering pass
  // ---------------------------------------------------------------------------

  const entitySnapshot: MapLayerEntitySnapshot = useMemo(() => {
    const sorted = Array.from(entities.values())
      .sort((a, b) => {
        // Sort by row first (depth), then by elevation, then by column
        const aDepth = a.position.row + a.position.elevation * 0.001;
        const bDepth = b.position.row + b.position.elevation * 0.001;
        if (aDepth !== bDepth) return aDepth - bDepth;
        return a.position.col - b.position.col;
      })
      .map(e => e.id);

    return {
      entities,
      sortedEntityIds: sorted,
    };
  }, [entities]);

  // ---------------------------------------------------------------------------
  // Action methods - Map management
  // ---------------------------------------------------------------------------

  const createMap = useCallback((name: string, width = 32, height = 32): string => {
    // Not supported through the adapter - maps are loaded via MapLayerService
    console.warn('[useMapLayerAsTileMapStore] createMap is not supported. Use MapLayerService.loadMap() instead.');
    return '';
  }, []);

  const loadMap = useCallback((map: TileMap): void => {
    serviceRef.current.loadMap(map);
  }, []);

  const deleteMap = useCallback((_mapId: string): void => {
    serviceRef.current.unloadMap();
  }, []);

  const setActiveMap = useCallback((_mapId: string | null): void => {
    // Single-map adapter: the loaded map is always active
    // No-op since MapLayerService holds one map at a time
  }, []);

  const updateMap = useCallback((mapId: string, updates: Partial<Omit<TileMap, 'id' | 'layers' | 'tilesets'>>): void => {
    // Not directly supported; configuration goes through MapLayerService.setConfig
    console.warn('[useMapLayerAsTileMapStore] updateMap is not directly supported.');
  }, []);

  const getMap = useCallback((mapId: string): TileMap | null => {
    if (tileMap && tileMap.id === mapId) return tileMap;
    return null;
  }, [tileMap]);

  // ---------------------------------------------------------------------------
  // Action methods - Layer operations
  // ---------------------------------------------------------------------------

  const addLayer = useCallback((name: string): string | null => {
    console.warn('[useMapLayerAsTileMapStore] addLayer is not supported through adapter.');
    return null;
  }, []);

  const removeLayer = useCallback((layerId: string): void => {
    serviceRef.current.removeLayer(layerId);
  }, []);

  const setActiveLayer = useCallback((layerId: string | null): void => {
    setActiveLayerIdOverride(layerId);
  }, []);

  const updateLayer = useCallback((layerId: string, updates: Partial<Omit<TileMapLayer, 'id' | 'tiles'>>): void => {
    if (updates.visible !== undefined) {
      serviceRef.current.setLayerVisibility(layerId, updates.visible);
    }
    if (updates.opacity !== undefined) {
      serviceRef.current.setLayerOpacity(layerId, updates.opacity);
    }
  }, []);

  const reorderLayers = useCallback((_layerId: string, _newZIndex: number): void => {
    // MapLayerService.reorderLayers takes a full ID array; partial support
    console.warn('[useMapLayerAsTileMapStore] reorderLayers: use api.reorderLayers() for full control.');
  }, []);

  const mergeLayers = useCallback((_sourceId: string, _targetId: string): void => {
    console.warn('[useMapLayerAsTileMapStore] mergeLayers is not supported through adapter.');
  }, []);

  // ---------------------------------------------------------------------------
  // Action methods - Tileset operations
  // ---------------------------------------------------------------------------

  const addTileset = useCallback((tileset: TilesetDefinition): void => {
    serviceRef.current.addTileset(tileset);
  }, []);

  const removeTileset = useCallback((tilesetId: string): void => {
    serviceRef.current.removeTileset(tilesetId);
  }, []);

  const setActiveTileset = useCallback((tilesetId: string | null): void => {
    setActiveTilesetIdOverride(tilesetId);
  }, []);

  // ---------------------------------------------------------------------------
  // Action methods - Tile operations (pass-through to MapLayerService)
  // ---------------------------------------------------------------------------

  const placeTile = useCallback((x: number, y: number, tile?: Tile): void => {
    const layerId = activeLayerIdOverride ?? tileMap?.layers[0]?.id;
    if (!layerId) return;

    const tileToPlace = tile ?? (brush.tiles[0] && activeTilesetIdOverride
      ? { ...brush.tiles[0], tilesetId: activeTilesetIdOverride }
      : null);

    if (!tileToPlace) return;
    serviceRef.current.setTile(layerId, x, y, tileToPlace);
  }, [activeLayerIdOverride, activeTilesetIdOverride, brush.tiles, tileMap?.layers]);

  const removeTile = useCallback((x: number, y: number): void => {
    const layerId = activeLayerIdOverride ?? tileMap?.layers[0]?.id;
    if (!layerId) return;
    serviceRef.current.setTile(layerId, x, y, null);
  }, [activeLayerIdOverride, tileMap?.layers]);

  const fillRegion = useCallback((region: TileRegion, tile?: Tile): void => {
    const layerId = activeLayerIdOverride ?? tileMap?.layers[0]?.id;
    if (!layerId) return;

    const tileToPlace = tile ?? (brush.tiles[0] && activeTilesetIdOverride
      ? { ...brush.tiles[0], tilesetId: activeTilesetIdOverride }
      : null);

    if (!tileToPlace) return;
    serviceRef.current.fillRegion(
      layerId,
      region.startX,
      region.startY,
      region.endX,
      region.endY,
      tileToPlace,
    );
  }, [activeLayerIdOverride, activeTilesetIdOverride, brush.tiles, tileMap?.layers]);

  const clearRegion = useCallback((region: TileRegion): void => {
    const layerId = activeLayerIdOverride ?? tileMap?.layers[0]?.id;
    if (!layerId) return;

    // Clear by setting each tile to null
    for (let y = region.startY; y <= region.endY; y++) {
      for (let x = region.startX; x <= region.endX; x++) {
        serviceRef.current.setTile(layerId, x, y, null);
      }
    }
  }, [activeLayerIdOverride, tileMap?.layers]);

  const floodFill = useCallback((x: number, y: number, tile?: Tile): void => {
    const layerId = activeLayerIdOverride ?? tileMap?.layers[0]?.id;
    if (!layerId) return;

    const tileToPlace = tile ?? (brush.tiles[0] && activeTilesetIdOverride
      ? { ...brush.tiles[0], tilesetId: activeTilesetIdOverride }
      : null);

    if (!tileToPlace) return;
    serviceRef.current.floodFill(layerId, x, y, tileToPlace);
  }, [activeLayerIdOverride, activeTilesetIdOverride, brush.tiles, tileMap?.layers]);

  const drawLine = useCallback((_x0: number, _y0: number, _x1: number, _y1: number, _tile?: Tile): void => {
    // MapLayerService does not have a drawLine command; no-op
    console.warn('[useMapLayerAsTileMapStore] drawLine is not supported through adapter.');
  }, []);

  // ---------------------------------------------------------------------------
  // Action methods - Selection & clipboard
  // ---------------------------------------------------------------------------

  const selectRegion = useCallback((region: TileRegion | null): void => {
    setSelectedRegion(region);
  }, []);

  const copySelection = useCallback((): void => {
    // Not implemented in adapter; editor-only workflow
    console.warn('[useMapLayerAsTileMapStore] copySelection is not supported through adapter.');
  }, []);

  const paste = useCallback((_x: number, _y: number): void => {
    console.warn('[useMapLayerAsTileMapStore] paste is not supported through adapter.');
  }, []);

  // ---------------------------------------------------------------------------
  // Action methods - Editor state
  // ---------------------------------------------------------------------------

  const setTool = useCallback((tool: TileMapTool): void => {
    setActiveTool(tool);
  }, []);

  const setBrush = useCallback((brushUpdate: Partial<TileBrush>): void => {
    setBrushState(prev => ({ ...prev, ...brushUpdate }));
  }, []);

  const setZoom = useCallback((newZoom: number): void => {
    const clamped = Math.max(0.1, Math.min(4, newZoom));
    serviceRef.current.setCameraZoom(clamped);
  }, []);

  const setViewportOffset = useCallback((offset: { x: number; y: number }): void => {
    // Convert viewport offset back to camera world position
    const vp = serviceRef.current.state.camera.viewport;
    serviceRef.current.setCameraPosition({
      x: -offset.x + (vp.width / 2),
      y: -offset.y + (vp.height / 2),
    });
  }, []);

  const toggleGrid = useCallback((): void => {
    setShowGrid(prev => !prev);
  }, []);

  const pickTile = useCallback((x: number, y: number): Tile | null => {
    const layerId = activeLayerIdOverride ?? tileMap?.layers[0]?.id;
    if (!layerId || !tileMap) return null;

    const layer = tileMap.layers.find(l => l.id === layerId);
    if (!layer) return null;

    const tile = getTileAt(layer, x, y);
    if (tile) {
      setBrushState(prev => ({ ...prev, tiles: [tile] }));
      setActiveTilesetIdOverride(tile.tilesetId);
    }
    return tile;
  }, [activeLayerIdOverride, tileMap]);

  // ---------------------------------------------------------------------------
  // Action methods - History (not supported in adapter, game state is live)
  // ---------------------------------------------------------------------------

  const recordHistory = useCallback(
    (_before: TileMap, _after: TileMap, _description: string): void => {
      // No-op: MapLayerService does not maintain undo history
    },
    [],
  );

  const undo = useCallback((): void => {
    console.warn('[useMapLayerAsTileMapStore] undo is not supported through adapter.');
  }, []);

  const redo = useCallback((): void => {
    console.warn('[useMapLayerAsTileMapStore] redo is not supported through adapter.');
  }, []);

  const clearHistory = useCallback((): void => {
    // No-op
  }, []);

  // ---------------------------------------------------------------------------
  // Action methods - Utilities
  // ---------------------------------------------------------------------------

  const reset = useCallback((): void => {
    serviceRef.current.unloadMap();
    setActiveTool('brush');
    setShowGrid(true);
    setBrushState(DEFAULT_BRUSH);
    setSelectedRegion(null);
    setClipboard([]);
    setActiveLayerIdOverride(null);
    setActiveTilesetIdOverride(null);
  }, []);

  // ---------------------------------------------------------------------------
  // Assemble the full store adapter
  // ---------------------------------------------------------------------------

  const store: TileMapStoreAdapter = useMemo(() => ({
    // --- State ---
    maps,
    activeMapId,
    activeLayerId,
    activeTilesetId,
    editor,
    history: EMPTY_HISTORY,
    historyIndex: -1,
    maxHistorySize: 0,

    // --- Map Management ---
    createMap,
    loadMap,
    deleteMap,
    setActiveMap,
    updateMap,
    getMap,

    // --- Layer Operations ---
    addLayer,
    removeLayer,
    setActiveLayer,
    updateLayer,
    reorderLayers,
    mergeLayers,

    // --- Tileset Operations ---
    addTileset,
    removeTileset,
    setActiveTileset,

    // --- Tile Operations ---
    placeTile,
    removeTile,
    fillRegion,
    clearRegion,
    floodFill,
    drawLine,

    // --- Selection & Clipboard ---
    selectRegion,
    copySelection,
    paste,

    // --- Editor State ---
    setTool,
    setBrush,
    setZoom,
    setViewportOffset,
    toggleGrid,
    pickTile,

    // --- History ---
    recordHistory,
    undo,
    redo,
    clearHistory,

    // --- Utilities ---
    reset,
  }), [
    maps,
    activeMapId,
    activeLayerId,
    activeTilesetId,
    editor,
    createMap,
    loadMap,
    deleteMap,
    setActiveMap,
    updateMap,
    getMap,
    addLayer,
    removeLayer,
    setActiveLayer,
    updateLayer,
    reorderLayers,
    mergeLayers,
    addTileset,
    removeTileset,
    setActiveTileset,
    placeTile,
    removeTile,
    fillRegion,
    clearRegion,
    floodFill,
    drawLine,
    selectRegion,
    copySelection,
    paste,
    setTool,
    setBrush,
    setZoom,
    setViewportOffset,
    toggleGrid,
    pickTile,
    recordHistory,
    undo,
    redo,
    clearHistory,
    reset,
  ]);

  return {
    store,
    entitySnapshot,
    isReady: isAvailable && tileMap !== null,
  };
}

// ============================================================================
// Convenience selector hooks (mirror useTileMapStore selector hooks)
// ============================================================================

/**
 * Get the active TileMap from MapLayerService, shaped like useActiveTileMap().
 */
export function useMapLayerActiveTileMap(): TileMap | null {
  const { store } = useMapLayerAsTileMapStore();
  return store.activeMapId ? store.maps[store.activeMapId] ?? null : null;
}

/**
 * Get the active layer from MapLayerService, shaped like useActiveLayer().
 */
export function useMapLayerActiveLayer(): TileMapLayer | null {
  const { store } = useMapLayerAsTileMapStore();
  if (!store.activeMapId || !store.activeLayerId) return null;
  const map = store.maps[store.activeMapId];
  return map?.layers.find(l => l.id === store.activeLayerId) ?? null;
}

export default useMapLayerAsTileMapStore;

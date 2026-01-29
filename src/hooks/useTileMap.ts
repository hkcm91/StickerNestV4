/**
 * StickerNest - useTileMap Hook
 *
 * Convenient hook for integrating tilemaps with widgets and components.
 * Provides a simplified API for common tilemap operations.
 *
 * Features:
 * - Active map and layer management
 * - Tile operations (place, remove, fill)
 * - Keyboard shortcuts support
 * - Undo/redo integration
 * - Tileset management
 */

import { useCallback, useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  useTileMapStore,
  TileMapTool,
  useActiveTileMap,
  useActiveLayer,
  useTileMapEditor,
  useCanUndo,
  useCanRedo,
} from '../state/useTileMapStore';
import {
  TileMap,
  TileMapLayer,
  Tile,
  TileRegion,
  TilesetDefinition,
  TilePosition,
  createTile,
  createTilesetDefinition,
  pixelToTile,
  tileToPixel,
  isWithinBounds,
  getTileAt,
  getTilesInRegion,
  getMapStats,
} from '../types/tileMap';

// ============================================================================
// Types
// ============================================================================

export interface UseTileMapOptions {
  /** Auto-enable keyboard shortcuts */
  enableKeyboardShortcuts?: boolean;
  /** Map ID to use (if not active map) */
  mapId?: string;
}

export interface UseTileMapReturn {
  // State
  map: TileMap | null;
  activeLayer: TileMapLayer | null;
  activeTool: TileMapTool;
  isEditing: boolean;
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  showGrid: boolean;

  // Map operations
  createMap: (name: string, width?: number, height?: number) => string;
  loadMap: (map: TileMap) => void;
  deleteMap: (mapId: string) => void;
  setActiveMap: (mapId: string | null) => void;

  // Layer operations
  addLayer: (name: string) => string | null;
  removeLayer: (layerId: string) => void;
  setActiveLayer: (layerId: string | null) => void;
  toggleLayerVisibility: (layerId: string) => void;

  // Tile operations
  placeTile: (x: number, y: number, tile?: Tile) => void;
  removeTile: (x: number, y: number) => void;
  getTile: (x: number, y: number) => Tile | null;
  fillRegion: (region: TileRegion, tile?: Tile) => void;
  clearRegion: (region: TileRegion) => void;
  floodFill: (x: number, y: number, tile?: Tile) => void;

  // Tileset operations
  addTileset: (tileset: TilesetDefinition) => void;
  createTilesetFromImage: (
    name: string,
    imageSrc: string,
    tileWidth: number,
    tileHeight: number,
    columns: number,
    rows: number
  ) => void;
  setActiveTileset: (tilesetId: string | null) => void;

  // Selection
  selectTile: (tilesetId: string, tileIndex: number) => void;
  selectRegion: (region: TileRegion | null) => void;
  copySelection: () => void;
  paste: (x: number, y: number) => void;

  // Tools
  setTool: (tool: TileMapTool) => void;
  toggleGrid: () => void;
  setZoom: (zoom: number) => void;

  // History
  undo: () => void;
  redo: () => void;

  // Utilities
  screenToTile: (screenX: number, screenY: number, containerRect: DOMRect) => TilePosition;
  tileToScreen: (tileX: number, tileY: number, containerRect: DOMRect) => { x: number; y: number };
  getStats: () => { totalTiles: number; layerCounts: Record<string, number>; usedTilesets: string[] } | null;
}

// ============================================================================
// Hook
// ============================================================================

export function useTileMap(options: UseTileMapOptions = {}): UseTileMapReturn {
  const { enableKeyboardShortcuts = false, mapId } = options;

  // Get state from store
  const map = useActiveTileMap();
  const activeLayer = useActiveLayer();
  const editor = useTileMapEditor();
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  // Get specific map if mapId provided
  const specificMap = useTileMapStore((state) =>
    mapId ? state.maps[mapId] ?? null : null
  );

  const effectiveMap = mapId ? specificMap : map;

  // Actions from store
  const {
    createMap: storeCreateMap,
    loadMap,
    deleteMap,
    setActiveMap,
    addLayer: storeAddLayer,
    removeLayer,
    setActiveLayer,
    updateLayer,
    placeTile: storePlaceTile,
    removeTile: storeRemoveTile,
    fillRegion: storeFillRegion,
    clearRegion: storeClearRegion,
    floodFill: storeFloodFill,
    addTileset,
    setActiveTileset,
    setBrush,
    selectRegion,
    copySelection,
    paste,
    setTool,
    toggleGrid,
    setZoom,
    undo,
    redo,
  } = useTileMapStore(
    useShallow((state) => ({
      createMap: state.createMap,
      loadMap: state.loadMap,
      deleteMap: state.deleteMap,
      setActiveMap: state.setActiveMap,
      addLayer: state.addLayer,
      removeLayer: state.removeLayer,
      setActiveLayer: state.setActiveLayer,
      updateLayer: state.updateLayer,
      placeTile: state.placeTile,
      removeTile: state.removeTile,
      fillRegion: state.fillRegion,
      clearRegion: state.clearRegion,
      floodFill: state.floodFill,
      addTileset: state.addTileset,
      setActiveTileset: state.setActiveTileset,
      setBrush: state.setBrush,
      selectRegion: state.selectRegion,
      copySelection: state.copySelection,
      paste: state.paste,
      setTool: state.setTool,
      toggleGrid: state.toggleGrid,
      setZoom: state.setZoom,
      undo: state.undo,
      redo: state.redo,
    }))
  );

  // Derived state
  const isEditing = editor.activeTool !== 'select';

  // Get tile at position
  const getTile = useCallback(
    (x: number, y: number): Tile | null => {
      if (!activeLayer) return null;
      return getTileAt(activeLayer, x, y);
    },
    [activeLayer]
  );

  // Toggle layer visibility
  const toggleLayerVisibility = useCallback(
    (layerId: string) => {
      if (!effectiveMap) return;
      const layer = effectiveMap.layers.find((l) => l.id === layerId);
      if (layer) {
        updateLayer(layerId, { visible: !layer.visible });
      }
    },
    [effectiveMap, updateLayer]
  );

  // Create tileset from image
  const createTilesetFromImage = useCallback(
    (
      name: string,
      imageSrc: string,
      tileWidth: number,
      tileHeight: number,
      columns: number,
      rows: number
    ) => {
      const tileset = createTilesetDefinition({
        name,
        imageSrc,
        tileWidth,
        tileHeight,
        columns,
        rows,
      });
      addTileset(tileset);
    },
    [addTileset]
  );

  // Select a tile for painting
  const selectTile = useCallback(
    (tilesetId: string, tileIndex: number) => {
      const tile = createTile(tilesetId, tileIndex);
      setBrush({ tiles: [tile] });
      setActiveTileset(tilesetId);
    },
    [setBrush, setActiveTileset]
  );

  // Convert screen coords to tile coords
  const screenToTile = useCallback(
    (screenX: number, screenY: number, containerRect: DOMRect): TilePosition => {
      if (!effectiveMap) return { x: 0, y: 0 };

      const viewportOffset = editor.viewportOffset;
      const zoom = editor.zoom;

      const canvasX = screenX - containerRect.left;
      const canvasY = screenY - containerRect.top;

      const worldX = (canvasX - viewportOffset.x) / zoom;
      const worldY = (canvasY - viewportOffset.y) / zoom;

      return pixelToTile(worldX, worldY, effectiveMap.tileWidth, effectiveMap.tileHeight);
    },
    [effectiveMap, editor.viewportOffset, editor.zoom]
  );

  // Convert tile coords to screen coords
  const tileToScreen = useCallback(
    (tileX: number, tileY: number, containerRect: DOMRect): { x: number; y: number } => {
      if (!effectiveMap) return { x: 0, y: 0 };

      const viewportOffset = editor.viewportOffset;
      const zoom = editor.zoom;

      const pixelPos = tileToPixel({ x: tileX, y: tileY }, effectiveMap.tileWidth, effectiveMap.tileHeight);

      return {
        x: pixelPos.x * zoom + viewportOffset.x + containerRect.left,
        y: pixelPos.y * zoom + viewportOffset.y + containerRect.top,
      };
    },
    [effectiveMap, editor.viewportOffset, editor.zoom]
  );

  // Get map statistics
  const getStats = useCallback(() => {
    if (!effectiveMap) return null;
    return getMapStats(effectiveMap);
  }, [effectiveMap]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!enableKeyboardShortcuts) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Tool shortcuts
      if (!e.ctrlKey && !e.metaKey) {
        switch (e.key.toLowerCase()) {
          case 'b':
            setTool('brush');
            break;
          case 'e':
            setTool('eraser');
            break;
          case 'f':
            setTool('fill');
            break;
          case 'r':
            setTool('rectangle');
            break;
          case 's':
            setTool('select');
            break;
          case 'i':
            setTool('eyedropper');
            break;
          case 'l':
            setTool('line');
            break;
          case 'g':
            toggleGrid();
            break;
        }
      }

      // Undo/Redo
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey) {
        if (e.key === 'z') {
          e.preventDefault();
          undo();
        } else if (e.key === 'y') {
          e.preventDefault();
          redo();
        }
      }

      // Redo with Ctrl+Shift+Z
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z') {
        e.preventDefault();
        redo();
      }

      // Copy/Paste
      if ((e.ctrlKey || e.metaKey) && e.key === 'c') {
        copySelection();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enableKeyboardShortcuts, setTool, toggleGrid, undo, redo, copySelection]);

  return {
    // State
    map: effectiveMap,
    activeLayer,
    activeTool: editor.activeTool,
    isEditing,
    canUndo,
    canRedo,
    zoom: editor.zoom,
    showGrid: editor.showGrid,

    // Map operations
    createMap: storeCreateMap,
    loadMap,
    deleteMap,
    setActiveMap,

    // Layer operations
    addLayer: storeAddLayer,
    removeLayer,
    setActiveLayer,
    toggleLayerVisibility,

    // Tile operations
    placeTile: storePlaceTile,
    removeTile: storeRemoveTile,
    getTile,
    fillRegion: storeFillRegion,
    clearRegion: storeClearRegion,
    floodFill: storeFloodFill,

    // Tileset operations
    addTileset,
    createTilesetFromImage,
    setActiveTileset,

    // Selection
    selectTile,
    selectRegion,
    copySelection,
    paste,

    // Tools
    setTool,
    toggleGrid,
    setZoom,

    // History
    undo,
    redo,

    // Utilities
    screenToTile,
    tileToScreen,
    getStats,
  };
}

export default useTileMap;

/**
 * StickerNest - TileMap Service
 *
 * Service for managing tilemap operations including:
 * - Tile placement and removal
 * - Region-based operations (fill, copy, paste)
 * - Layer management
 * - Tileset operations
 * - Flood fill algorithm
 * - Line drawing (Bresenham)
 */

import {
  TileMap,
  TileMapLayer,
  Tile,
  TilePosition,
  TileRegion,
  TilePlacementOptions,
  TileWithPosition,
  TilesetDefinition,
  tileKey,
  parseTileKey,
  getTileAt,
  setTileAt,
  isWithinBounds,
  createTileMapLayer,
  generateLayerId,
} from '../types/tileMap';

// ============================================================================
// Tile Operations
// ============================================================================

/**
 * Place a tile at a specific position
 */
export function placeTile(
  map: TileMap,
  layerId: string,
  x: number,
  y: number,
  tile: Tile,
  options: TilePlacementOptions = {}
): TileMap {
  const { overwrite = true, mergeMeta = false } = options;
  const pos: TilePosition = { x, y };

  if (!isWithinBounds(pos, map)) {
    return map;
  }

  const layerIndex = map.layers.findIndex((l) => l.id === layerId);
  if (layerIndex === -1) return map;

  const layer = map.layers[layerIndex];
  const existingTile = getTileAt(layer, x, y);

  if (existingTile && !overwrite) {
    return map;
  }

  const newTile = mergeMeta && existingTile
    ? { ...tile, metadata: { ...existingTile.metadata, ...tile.metadata } }
    : tile;

  const newTiles = setTileAt(layer.tiles, x, y, newTile);
  const newLayer = { ...layer, tiles: newTiles };
  const newLayers = [...map.layers];
  newLayers[layerIndex] = newLayer;

  return {
    ...map,
    layers: newLayers,
    updatedAt: Date.now(),
  };
}

/**
 * Remove a tile at a specific position
 */
export function removeTile(
  map: TileMap,
  layerId: string,
  x: number,
  y: number
): TileMap {
  const layerIndex = map.layers.findIndex((l) => l.id === layerId);
  if (layerIndex === -1) return map;

  const layer = map.layers[layerIndex];
  const newTiles = setTileAt(layer.tiles, x, y, null);
  const newLayer = { ...layer, tiles: newTiles };
  const newLayers = [...map.layers];
  newLayers[layerIndex] = newLayer;

  return {
    ...map,
    layers: newLayers,
    updatedAt: Date.now(),
  };
}

/**
 * Place multiple tiles at once (batch operation)
 */
export function placeTiles(
  map: TileMap,
  layerId: string,
  tiles: Array<{ x: number; y: number; tile: Tile }>,
  options: TilePlacementOptions = {}
): TileMap {
  let result = map;
  for (const { x, y, tile } of tiles) {
    result = placeTile(result, layerId, x, y, tile, options);
  }
  return result;
}

// ============================================================================
// Region Operations
// ============================================================================

/**
 * Fill a rectangular region with a tile
 */
export function fillRegion(
  map: TileMap,
  layerId: string,
  region: TileRegion,
  tile: Tile
): TileMap {
  const tiles: Array<{ x: number; y: number; tile: Tile }> = [];

  for (let y = region.startY; y <= region.endY; y++) {
    for (let x = region.startX; x <= region.endX; x++) {
      if (isWithinBounds({ x, y }, map)) {
        tiles.push({ x, y, tile });
      }
    }
  }

  return placeTiles(map, layerId, tiles);
}

/**
 * Clear a rectangular region
 */
export function clearRegion(
  map: TileMap,
  layerId: string,
  region: TileRegion
): TileMap {
  const layerIndex = map.layers.findIndex((l) => l.id === layerId);
  if (layerIndex === -1) return map;

  const layer = map.layers[layerIndex];
  let newTiles = { ...layer.tiles };

  for (let y = region.startY; y <= region.endY; y++) {
    for (let x = region.startX; x <= region.endX; x++) {
      const key = tileKey(x, y);
      delete newTiles[key];
    }
  }

  const newLayer = { ...layer, tiles: newTiles };
  const newLayers = [...map.layers];
  newLayers[layerIndex] = newLayer;

  return {
    ...map,
    layers: newLayers,
    updatedAt: Date.now(),
  };
}

/**
 * Copy tiles from a region (returns tiles with relative positions)
 */
export function copyRegion(
  map: TileMap,
  layerId: string,
  region: TileRegion
): TileWithPosition[] {
  const layer = map.layers.find((l) => l.id === layerId);
  if (!layer) return [];

  const tiles: TileWithPosition[] = [];

  for (let y = region.startY; y <= region.endY; y++) {
    for (let x = region.startX; x <= region.endX; x++) {
      const tile = getTileAt(layer, x, y);
      if (tile) {
        tiles.push({
          ...tile,
          position: { x: x - region.startX, y: y - region.startY },
          layerId,
        });
      }
    }
  }

  return tiles;
}

/**
 * Paste tiles at a position
 */
export function pasteRegion(
  map: TileMap,
  layerId: string,
  tiles: TileWithPosition[],
  offsetX: number,
  offsetY: number
): TileMap {
  const tilesToPlace = tiles.map((t) => ({
    x: t.position.x + offsetX,
    y: t.position.y + offsetY,
    tile: {
      tilesetId: t.tilesetId,
      tileIndex: t.tileIndex,
      rotation: t.rotation,
      flipX: t.flipX,
      flipY: t.flipY,
      metadata: t.metadata,
    },
  }));

  return placeTiles(map, layerId, tilesToPlace);
}

// ============================================================================
// Flood Fill
// ============================================================================

/**
 * Flood fill from a starting position
 */
export function floodFill(
  map: TileMap,
  layerId: string,
  startX: number,
  startY: number,
  tile: Tile,
  maxTiles: number = 10000
): TileMap {
  const layer = map.layers.find((l) => l.id === layerId);
  if (!layer) return map;

  const startPos: TilePosition = { x: startX, y: startY };
  if (!isWithinBounds(startPos, map)) return map;

  const targetTile = getTileAt(layer, startX, startY);
  const targetKey = targetTile ? `${targetTile.tilesetId}:${targetTile.tileIndex}` : null;
  const fillKey = `${tile.tilesetId}:${tile.tileIndex}`;

  // Don't fill if same tile
  if (targetKey === fillKey) return map;

  const visited = new Set<string>();
  const queue: TilePosition[] = [{ x: startX, y: startY }];
  const tilesToPlace: Array<{ x: number; y: number; tile: Tile }> = [];

  while (queue.length > 0 && tilesToPlace.length < maxTiles) {
    const pos = queue.shift()!;
    const key = tileKey(pos.x, pos.y);

    if (visited.has(key)) continue;
    if (!isWithinBounds(pos, map)) continue;

    const currentTile = getTileAt(layer, pos.x, pos.y);
    const currentKey = currentTile ? `${currentTile.tilesetId}:${currentTile.tileIndex}` : null;

    if (currentKey !== targetKey) continue;

    visited.add(key);
    tilesToPlace.push({ x: pos.x, y: pos.y, tile });

    // Add neighbors (4-directional)
    queue.push({ x: pos.x + 1, y: pos.y });
    queue.push({ x: pos.x - 1, y: pos.y });
    queue.push({ x: pos.x, y: pos.y + 1 });
    queue.push({ x: pos.x, y: pos.y - 1 });
  }

  return placeTiles(map, layerId, tilesToPlace);
}

// ============================================================================
// Line Drawing (Bresenham)
// ============================================================================

/**
 * Draw a line of tiles using Bresenham's algorithm
 */
export function drawLine(
  map: TileMap,
  layerId: string,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tile: Tile
): TileMap {
  const tiles: Array<{ x: number; y: number; tile: Tile }> = [];

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  let x = x0;
  let y = y0;

  while (true) {
    if (isWithinBounds({ x, y }, map)) {
      tiles.push({ x, y, tile });
    }

    if (x === x1 && y === y1) break;

    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }

  return placeTiles(map, layerId, tiles);
}

// ============================================================================
// Layer Operations
// ============================================================================

/**
 * Add a new layer to the tilemap
 */
export function addLayer(
  map: TileMap,
  name: string,
  options: Partial<TileMapLayer> = {}
): TileMap {
  const maxZIndex = Math.max(0, ...map.layers.map((l) => l.zIndex));
  const newLayer = createTileMapLayer({
    name,
    zIndex: maxZIndex + 1,
    ...options,
  });

  return {
    ...map,
    layers: [...map.layers, newLayer],
    updatedAt: Date.now(),
  };
}

/**
 * Remove a layer from the tilemap
 */
export function removeLayer(map: TileMap, layerId: string): TileMap {
  return {
    ...map,
    layers: map.layers.filter((l) => l.id !== layerId),
    updatedAt: Date.now(),
  };
}

/**
 * Update layer properties
 */
export function updateLayer(
  map: TileMap,
  layerId: string,
  updates: Partial<Omit<TileMapLayer, 'id' | 'tiles'>>
): TileMap {
  const layerIndex = map.layers.findIndex((l) => l.id === layerId);
  if (layerIndex === -1) return map;

  const newLayers = [...map.layers];
  newLayers[layerIndex] = { ...newLayers[layerIndex], ...updates };

  return {
    ...map,
    layers: newLayers,
    updatedAt: Date.now(),
  };
}

/**
 * Reorder layers by moving a layer to a new z-index
 */
export function reorderLayers(
  map: TileMap,
  layerId: string,
  newZIndex: number
): TileMap {
  const layer = map.layers.find((l) => l.id === layerId);
  if (!layer) return map;

  const oldZIndex = layer.zIndex;
  if (oldZIndex === newZIndex) return map;

  const newLayers = map.layers.map((l) => {
    if (l.id === layerId) {
      return { ...l, zIndex: newZIndex };
    }
    // Shift other layers
    if (oldZIndex < newZIndex && l.zIndex > oldZIndex && l.zIndex <= newZIndex) {
      return { ...l, zIndex: l.zIndex - 1 };
    }
    if (oldZIndex > newZIndex && l.zIndex >= newZIndex && l.zIndex < oldZIndex) {
      return { ...l, zIndex: l.zIndex + 1 };
    }
    return l;
  });

  return {
    ...map,
    layers: newLayers,
    updatedAt: Date.now(),
  };
}

/**
 * Merge two layers into one
 */
export function mergeLayers(
  map: TileMap,
  sourceLayerId: string,
  targetLayerId: string
): TileMap {
  const sourceLayer = map.layers.find((l) => l.id === sourceLayerId);
  const targetLayer = map.layers.find((l) => l.id === targetLayerId);

  if (!sourceLayer || !targetLayer) return map;

  // Merge tiles (source overwrites target)
  const mergedTiles = { ...targetLayer.tiles, ...sourceLayer.tiles };
  const mergedLayer = { ...targetLayer, tiles: mergedTiles };

  return {
    ...map,
    layers: map.layers
      .filter((l) => l.id !== sourceLayerId)
      .map((l) => (l.id === targetLayerId ? mergedLayer : l)),
    updatedAt: Date.now(),
  };
}

// ============================================================================
// Tileset Operations
// ============================================================================

/**
 * Add a tileset to the map
 */
export function addTileset(map: TileMap, tileset: TilesetDefinition): TileMap {
  return {
    ...map,
    tilesets: [...map.tilesets, tileset],
    updatedAt: Date.now(),
  };
}

/**
 * Remove a tileset from the map
 */
export function removeTileset(map: TileMap, tilesetId: string): TileMap {
  return {
    ...map,
    tilesets: map.tilesets.filter((t) => t.id !== tilesetId),
    updatedAt: Date.now(),
  };
}

/**
 * Get tileset by ID
 */
export function getTilesetById(map: TileMap, tilesetId: string): TilesetDefinition | null {
  return map.tilesets.find((t) => t.id === tilesetId) ?? null;
}

// ============================================================================
// Query Operations
// ============================================================================

/**
 * Get all tiles with a specific tileset and index
 */
export function findTilesByType(
  map: TileMap,
  tilesetId: string,
  tileIndex: number
): TileWithPosition[] {
  const results: TileWithPosition[] = [];

  for (const layer of map.layers) {
    for (const [key, tile] of Object.entries(layer.tiles)) {
      if (tile.tilesetId === tilesetId && tile.tileIndex === tileIndex) {
        const pos = parseTileKey(key);
        results.push({ ...tile, position: pos, layerId: layer.id });
      }
    }
  }

  return results;
}

/**
 * Get neighbors of a tile (4-directional)
 */
export function getTileNeighbors(
  layer: TileMapLayer,
  x: number,
  y: number
): { north: Tile | null; south: Tile | null; east: Tile | null; west: Tile | null } {
  return {
    north: getTileAt(layer, x, y - 1),
    south: getTileAt(layer, x, y + 1),
    east: getTileAt(layer, x + 1, y),
    west: getTileAt(layer, x - 1, y),
  };
}

/**
 * Check if a tile position is empty (no tile on any layer)
 */
export function isPositionEmpty(map: TileMap, x: number, y: number): boolean {
  for (const layer of map.layers) {
    if (getTileAt(layer, x, y)) return false;
  }
  return true;
}

// ============================================================================
// Map Operations
// ============================================================================

/**
 * Resize the tilemap
 */
export function resizeMap(
  map: TileMap,
  newWidth: number,
  newHeight: number,
  anchor: 'top-left' | 'center' = 'top-left'
): TileMap {
  const offsetX = anchor === 'center' ? Math.floor((newWidth - map.width) / 2) : 0;
  const offsetY = anchor === 'center' ? Math.floor((newHeight - map.height) / 2) : 0;

  const newLayers = map.layers.map((layer) => {
    const newTiles: Record<string, Tile> = {};

    for (const [key, tile] of Object.entries(layer.tiles)) {
      const pos = parseTileKey(key);
      const newX = pos.x + offsetX;
      const newY = pos.y + offsetY;

      if (newX >= 0 && newX < newWidth && newY >= 0 && newY < newHeight) {
        newTiles[tileKey(newX, newY)] = tile;
      }
    }

    return { ...layer, tiles: newTiles };
  });

  return {
    ...map,
    width: newWidth,
    height: newHeight,
    layers: newLayers,
    updatedAt: Date.now(),
  };
}

/**
 * Clear all tiles from the map
 */
export function clearMap(map: TileMap): TileMap {
  return {
    ...map,
    layers: map.layers.map((layer) => ({ ...layer, tiles: {} })),
    updatedAt: Date.now(),
  };
}

/**
 * Get statistics about the tilemap
 */
export function getMapStats(map: TileMap): {
  totalTiles: number;
  layerCounts: Record<string, number>;
  usedTilesets: string[];
} {
  const layerCounts: Record<string, number> = {};
  const usedTilesets = new Set<string>();
  let totalTiles = 0;

  for (const layer of map.layers) {
    const count = Object.keys(layer.tiles).length;
    layerCounts[layer.id] = count;
    totalTiles += count;

    for (const tile of Object.values(layer.tiles)) {
      usedTilesets.add(tile.tilesetId);
    }
  }

  return {
    totalTiles,
    layerCounts,
    usedTilesets: Array.from(usedTilesets),
  };
}

// ============================================================================
// GridService Integration
// ============================================================================

import { createGridService, IGridService } from './GridService';
import { GridType, GridConfig } from '../types/spatial';

/**
 * Create a GridService configured for a TileMap
 * This enables coordinate transforms for different grid types (ortho, iso, hex)
 */
export function createGridServiceForMap(
  map: TileMap,
  gridType: GridType = 'orthogonal'
): IGridService {
  return createGridService({
    type: gridType,
    cellWidth: map.tileWidth,
    cellHeight: map.tileHeight,
    originX: 0,
    originY: 0,
  });
}

/**
 * Convert screen coordinates to tile position using grid service
 */
export function screenToTilePosition(
  map: TileMap,
  screenX: number,
  screenY: number,
  viewport: { x: number; y: number; zoom: number },
  gridType: GridType = 'orthogonal'
): TilePosition {
  const gridService = createGridServiceForMap(map, gridType);
  const gridCoord = gridService.screenToGrid(
    { x: screenX, y: screenY },
    { x: viewport.x, y: viewport.y, zoom: viewport.zoom, width: 0, height: 0 }
  );
  return { x: gridCoord.col, y: gridCoord.row };
}

/**
 * Convert tile position to world coordinates using grid service
 */
export function tilePositionToWorld(
  map: TileMap,
  tilePos: TilePosition,
  gridType: GridType = 'orthogonal'
): { x: number; y: number } {
  const gridService = createGridServiceForMap(map, gridType);
  return gridService.gridToWorld({ col: tilePos.x, row: tilePos.y });
}

/**
 * Get visible tile positions in viewport using grid service
 */
export function getVisibleTilePositions(
  map: TileMap,
  viewport: { x: number; y: number; zoom: number; width: number; height: number },
  gridType: GridType = 'orthogonal'
): TilePosition[] {
  const gridService = createGridServiceForMap(map, gridType);
  const gridCoords = gridService.getVisibleCells(viewport);
  return gridCoords
    .map((gc) => ({ x: gc.col, y: gc.row }))
    .filter((pos) => isWithinBounds(pos, map));
}

/**
 * Get tile neighbors using grid service (supports hex grids)
 */
export function getTileNeighborsForGridType(
  map: TileMap,
  x: number,
  y: number,
  gridType: GridType = 'orthogonal'
): TilePosition[] {
  const gridService = createGridServiceForMap(map, gridType);
  const neighbors = gridService.getNeighbors({ col: x, row: y });
  return neighbors
    .map((gc) => ({ x: gc.col, y: gc.row }))
    .filter((pos) => isWithinBounds(pos, map));
}

/**
 * Calculate grid distance between two tile positions
 */
export function getTileDistance(
  a: TilePosition,
  b: TilePosition,
  gridType: GridType = 'orthogonal'
): number {
  const gridService = createGridService({ type: gridType, cellWidth: 1, cellHeight: 1 });
  return gridService.distance({ col: a.x, row: a.y }, { col: b.x, row: b.y });
}

/**
 * Get tiles along a line using appropriate algorithm for grid type
 */
export function getTilesAlongLine(
  map: TileMap,
  start: TilePosition,
  end: TilePosition,
  gridType: GridType = 'orthogonal'
): TilePosition[] {
  const gridService = createGridServiceForMap(map, gridType);
  const line = gridService.getLine(
    { col: start.x, row: start.y },
    { col: end.x, row: end.y }
  );
  return line
    .map((gc) => ({ x: gc.col, y: gc.row }))
    .filter((pos) => isWithinBounds(pos, map));
}

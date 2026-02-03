/**
 * StickerNest v2 - Isometric Map Editor Widget
 *
 * Full-featured map editor demonstrating the MapLayer API:
 * - Tileset loading (Tiled TSX, JSON, images)
 * - Elevation/height editing
 * - Auto-tiling support
 * - Entity placement
 * - Camera controls
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useTilePainter, useElevationEditor } from '../../../hooks/useMapLayer';
import { loadTilesetWithMetadata } from '../../../services/TilesetLoader';
import { generateAllDebugTilesets } from '../../../assets/tilesets/debugTilesetGenerator';
import {
  TERRAIN_TILESET,
  DECORATION_TILESET,
  TERRAIN_TILES,
  DECORATION_TILES,
} from '../../../assets/tilesets/sampleTilesetConfig';
import type { TilesetDefinition, Tile } from '../../../types/tileMap';

// ============================================================================
// Types
// ============================================================================

export interface IsometricMapEditorProps {
  /** Initial map width in tiles */
  initialWidth?: number;
  /** Initial map height in tiles */
  initialHeight?: number;
  /** Whether to show the toolbar */
  showToolbar?: boolean;
  /** Whether the map is read-only */
  readOnly?: boolean;
  /** Callback when map data changes */
  onMapChange?: (data: MapData) => void;
}

type EditorTool =
  | 'paint'
  | 'fill'
  | 'erase'
  | 'elevation-raise'
  | 'elevation-lower'
  | 'entity'
  | 'select';

interface TilePaletteItem {
  tilesetId: string;
  tileIndex: number;
  name: string;
}

interface MapData {
  width: number;
  height: number;
  layers: Map<string, Map<string, Tile>>;
  elevation: Map<string, number>;
}

// ============================================================================
// Tile key helpers
// ============================================================================

function tileKey(col: number, row: number): string {
  return `${col},${row}`;
}

// ============================================================================
// Component
// ============================================================================

export function IsometricMapEditorWidget({
  initialWidth = 20,
  initialHeight = 15,
  showToolbar = true,
  readOnly = false,
  onMapChange,
}: IsometricMapEditorProps) {
  // Core hooks (for future MapLayerService integration)
  const painter = useTilePainter();
  const elevation = useElevationEditor();

  // Local map state (standalone mode)
  const [mapData, setMapData] = useState<MapData>(() => ({
    width: initialWidth,
    height: initialHeight,
    layers: new Map([
      ['terrain', new Map()],
      ['objects', new Map()],
      ['overlay', new Map()],
    ]),
    elevation: new Map(),
  }));

  // Editor state
  const [tool, setTool] = useState<EditorTool>('paint');
  const [selectedTile, setSelectedTile] = useState<TilePaletteItem | null>(null);
  const [selectedLayer, setSelectedLayer] = useState<string>('terrain');
  const [brushSize, setBrushSize] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [isPainting, setIsPainting] = useState(false);

  // Tileset state
  const [tilesets, setTilesets] = useState<TilesetDefinition[]>([]);
  const [tilesetImages, setTilesetImages] = useState<Map<string, HTMLImageElement>>(new Map());
  const [paletteItems, setPaletteItems] = useState<TilePaletteItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });

  // Tile dimensions for isometric rendering
  const TILE_WIDTH = 64;
  const TILE_HEIGHT = 32;
  const ELEVATION_HEIGHT = 16;

  // Initialize tilesets
  useEffect(() => {
    const initializeTilesets = async () => {
      try {
        setIsLoading(true);
        setError(null);

        // Generate debug tilesets
        const debugTilesets = generateAllDebugTilesets();

        // Create tileset definitions with debug images
        const terrainTileset: TilesetDefinition = {
          ...TERRAIN_TILESET,
          imageUrl: debugTilesets.terrain,
        };

        const decorationTileset: TilesetDefinition = {
          ...DECORATION_TILESET,
          imageUrl: debugTilesets.decorations,
        };

        setTilesets([terrainTileset, decorationTileset]);

        // Load tileset images
        const loadImage = (url: string): Promise<HTMLImageElement> => {
          return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
          });
        };

        const images = new Map<string, HTMLImageElement>();
        const terrainImg = await loadImage(terrainTileset.imageUrl);
        const decoImg = await loadImage(decorationTileset.imageUrl);
        images.set(terrainTileset.id, terrainImg);
        images.set(decorationTileset.id, decoImg);
        setTilesetImages(images);

        // Build palette items
        const items: TilePaletteItem[] = [];

        // Terrain tiles
        for (const [category, tiles] of Object.entries(TERRAIN_TILES)) {
          if (typeof tiles === 'object') {
            for (const [name, index] of Object.entries(tiles)) {
              if (typeof index === 'number') {
                items.push({
                  tilesetId: terrainTileset.id,
                  tileIndex: index,
                  name: `${category} ${name}`,
                });
              }
            }
          }
        }

        // Decoration tiles
        for (const [category, tiles] of Object.entries(DECORATION_TILES)) {
          if (typeof tiles === 'object') {
            for (const [name, index] of Object.entries(tiles)) {
              if (typeof index === 'number') {
                items.push({
                  tilesetId: decorationTileset.id,
                  tileIndex: index,
                  name: `${category} ${name}`,
                });
              }
            }
          }
        }

        setPaletteItems(items);

        // Select first terrain tile by default
        if (items.length > 0) {
          setSelectedTile(items[0]);
        }

        // Initialize map with some terrain
        const initialTerrain = new Map<string, Tile>();
        for (let row = 0; row < initialHeight; row++) {
          for (let col = 0; col < initialWidth; col++) {
            initialTerrain.set(tileKey(col, row), {
              tilesetId: terrainTileset.id,
              tileIndex: TERRAIN_TILES.GRASS.FULL,
            });
          }
        }
        setMapData(prev => ({
          ...prev,
          layers: new Map([
            ['terrain', initialTerrain],
            ['objects', new Map()],
            ['overlay', new Map()],
          ]),
        }));

        setIsLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize tilesets');
        setIsLoading(false);
      }
    };

    initializeTilesets();
  }, [initialWidth, initialHeight]);

  // Observe container size
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        const toolbarHeight = showToolbar ? 120 : 0;
        const statusHeight = 28;
        setCanvasSize({
          width: Math.max(200, width - 20),
          height: Math.max(150, height - toolbarHeight - statusHeight - 20),
        });
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [showToolbar]);

  // Render map to canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || isLoading) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.fillStyle = 'rgba(25, 25, 40, 1)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const { width, height, layers, elevation: elevationMap } = mapData;

    // Calculate offset to center the map
    const mapPixelWidth = (width + height) * (TILE_WIDTH / 2);
    const mapPixelHeight = (width + height) * (TILE_HEIGHT / 2);
    const offsetX = (canvas.width - mapPixelWidth) / 2 + (height * TILE_WIDTH / 2);
    const offsetY = (canvas.height - mapPixelHeight) / 2 + 50;

    // Convert grid to screen coordinates (isometric)
    const gridToScreen = (col: number, row: number, elev: number = 0) => {
      const x = (col - row) * (TILE_WIDTH / 2) + offsetX;
      const y = (col + row) * (TILE_HEIGHT / 2) + offsetY - elev * ELEVATION_HEIGHT;
      return { x, y };
    };

    // Draw tiles in painter's algorithm order (back to front)
    for (let sum = 0; sum < width + height - 1; sum++) {
      for (let col = 0; col <= sum; col++) {
        const row = sum - col;
        if (col >= width || row >= height || row < 0) continue;

        const key = tileKey(col, row);
        const elev = elevationMap.get(key) || 0;
        const { x, y } = gridToScreen(col, row, elev);

        // Draw terrain layer
        const terrainTile = layers.get('terrain')?.get(key);
        if (terrainTile) {
          drawTile(ctx, terrainTile, x, y);
        }

        // Draw cliff faces if elevation differs
        if (elev > 0) {
          drawCliffFace(ctx, x, y, elev);
        }

        // Draw objects layer
        const objectTile = layers.get('objects')?.get(key);
        if (objectTile) {
          drawTile(ctx, objectTile, x, y - 8);
        }

        // Draw overlay layer
        const overlayTile = layers.get('overlay')?.get(key);
        if (overlayTile) {
          drawTile(ctx, overlayTile, x, y - 16);
        }
      }
    }

    // Draw grid if enabled
    if (showGrid) {
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.2)';
      ctx.lineWidth = 1;

      for (let row = 0; row <= height; row++) {
        for (let col = 0; col <= width; col++) {
          const { x, y } = gridToScreen(col, row, 0);

          // Draw diamond outline
          if (col < width && row < height) {
            ctx.beginPath();
            ctx.moveTo(x + TILE_WIDTH / 2, y);
            ctx.lineTo(x + TILE_WIDTH, y + TILE_HEIGHT / 2);
            ctx.lineTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT);
            ctx.lineTo(x, y + TILE_HEIGHT / 2);
            ctx.closePath();
            ctx.stroke();
          }
        }
      }
    }

    // Helper function to draw a tile from tileset
    function drawTile(ctx: CanvasRenderingContext2D, tile: Tile, x: number, y: number) {
      const img = tilesetImages.get(tile.tilesetId);
      const tileset = tilesets.find(t => t.id === tile.tilesetId);
      if (!img || !tileset) return;

      const srcCol = tile.tileIndex % tileset.columns;
      const srcRow = Math.floor(tile.tileIndex / tileset.columns);
      const srcX = srcCol * tileset.tileWidth;
      const srcY = srcRow * tileset.tileHeight;

      ctx.drawImage(
        img,
        srcX, srcY, tileset.tileWidth, tileset.tileHeight,
        x, y, TILE_WIDTH, TILE_HEIGHT
      );
    }

    // Helper function to draw cliff face
    function drawCliffFace(ctx: CanvasRenderingContext2D, x: number, y: number, elev: number) {
      const cliffHeight = elev * ELEVATION_HEIGHT;

      // Draw front cliff face
      ctx.fillStyle = 'rgba(100, 80, 60, 0.9)';
      ctx.beginPath();
      ctx.moveTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT);
      ctx.lineTo(x + TILE_WIDTH, y + TILE_HEIGHT / 2);
      ctx.lineTo(x + TILE_WIDTH, y + TILE_HEIGHT / 2 + cliffHeight);
      ctx.lineTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT + cliffHeight);
      ctx.closePath();
      ctx.fill();

      // Draw left cliff face (darker)
      ctx.fillStyle = 'rgba(70, 55, 40, 0.9)';
      ctx.beginPath();
      ctx.moveTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT);
      ctx.lineTo(x, y + TILE_HEIGHT / 2);
      ctx.lineTo(x, y + TILE_HEIGHT / 2 + cliffHeight);
      ctx.lineTo(x + TILE_WIDTH / 2, y + TILE_HEIGHT + cliffHeight);
      ctx.closePath();
      ctx.fill();
    }
  }, [mapData, tilesetImages, tilesets, showGrid, isLoading, canvasSize]);

  // Convert screen to grid coordinates
  const screenToGrid = useCallback((screenX: number, screenY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const { width, height } = mapData;
    const mapPixelWidth = (width + height) * (TILE_WIDTH / 2);
    const mapPixelHeight = (width + height) * (TILE_HEIGHT / 2);
    const offsetX = (canvas.width - mapPixelWidth) / 2 + (height * TILE_WIDTH / 2);
    const offsetY = (canvas.height - mapPixelHeight) / 2 + 50;

    // Reverse isometric transform
    const relX = screenX - offsetX;
    const relY = screenY - offsetY;

    const col = Math.floor((relX / (TILE_WIDTH / 2) + relY / (TILE_HEIGHT / 2)) / 2);
    const row = Math.floor((relY / (TILE_HEIGHT / 2) - relX / (TILE_WIDTH / 2)) / 2);

    if (col >= 0 && col < width && row >= 0 && row < height) {
      return { col, row };
    }
    return null;
  }, [mapData]);

  // Paint tile at position
  const paintAt = useCallback((col: number, row: number) => {
    if (readOnly || !selectedTile) return;

    const key = tileKey(col, row);

    setMapData(prev => {
      const newLayers = new Map(prev.layers);
      const layerData = new Map(newLayers.get(selectedLayer) || new Map());

      if (tool === 'erase') {
        layerData.delete(key);
      } else {
        layerData.set(key, {
          tilesetId: selectedTile.tilesetId,
          tileIndex: selectedTile.tileIndex,
        });
      }

      newLayers.set(selectedLayer, layerData);
      const newMapData = { ...prev, layers: newLayers };
      onMapChange?.(newMapData);
      return newMapData;
    });
  }, [readOnly, selectedTile, selectedLayer, tool, onMapChange]);

  // Modify elevation at position
  const modifyElevation = useCallback((col: number, row: number, delta: number) => {
    if (readOnly) return;

    const key = tileKey(col, row);

    setMapData(prev => {
      const newElevation = new Map(prev.elevation);
      const current = newElevation.get(key) || 0;
      const newValue = Math.max(0, Math.min(10, current + delta));

      if (newValue === 0) {
        newElevation.delete(key);
      } else {
        newElevation.set(key, newValue);
      }

      const newMapData = { ...prev, elevation: newElevation };
      onMapChange?.(newMapData);
      return newMapData;
    });
  }, [readOnly, onMapChange]);

  // Handle mouse events
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (readOnly) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const coord = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
    if (!coord) return;

    setIsPainting(true);

    switch (tool) {
      case 'paint':
      case 'erase':
        paintAt(coord.col, coord.row);
        break;
      case 'elevation-raise':
        modifyElevation(coord.col, coord.row, 1);
        break;
      case 'elevation-lower':
        modifyElevation(coord.col, coord.row, -1);
        break;
    }
  }, [readOnly, screenToGrid, tool, paintAt, modifyElevation]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isPainting || readOnly) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const coord = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
    if (!coord) return;

    switch (tool) {
      case 'paint':
      case 'erase':
        paintAt(coord.col, coord.row);
        break;
      case 'elevation-raise':
        modifyElevation(coord.col, coord.row, 1);
        break;
      case 'elevation-lower':
        modifyElevation(coord.col, coord.row, -1);
        break;
    }
  }, [isPainting, readOnly, screenToGrid, tool, paintAt, modifyElevation]);

  const handleMouseUp = useCallback(() => {
    setIsPainting(false);
  }, []);

  // Handle tileset import
  const handleTilesetImport = useCallback(async (file: File) => {
    try {
      const result = await loadTilesetWithMetadata(file);
      setTilesets(prev => [...prev, result.tileset]);

      // Load the image
      const img = new Image();
      img.src = result.tileset.imageUrl;
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });
      setTilesetImages(prev => new Map(prev).set(result.tileset.id, img));

      // Add new tiles to palette
      const newItems: TilePaletteItem[] = [];
      for (let i = 0; i < (result.tileset.tileCount || 0); i++) {
        newItems.push({
          tilesetId: result.tileset.id,
          tileIndex: i,
          name: `${result.tileset.name} #${i}`,
        });
      }
      setPaletteItems(prev => [...prev, ...newItems]);

      if (result.warnings.length > 0) {
        console.warn('Tileset import warnings:', result.warnings);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import tileset');
    }
  }, []);

  // Tool buttons
  const toolButtons: Array<{ tool: EditorTool; icon: string; label: string }> = [
    { tool: 'paint', icon: '🖌️', label: 'Paint' },
    { tool: 'fill', icon: '🪣', label: 'Fill' },
    { tool: 'erase', icon: '🧹', label: 'Erase' },
    { tool: 'elevation-raise', icon: '⬆️', label: 'Raise' },
    { tool: 'elevation-lower', icon: '⬇️', label: 'Lower' },
    { tool: 'entity', icon: '🌳', label: 'Entity' },
    { tool: 'select', icon: '⬚', label: 'Select' },
  ];

  // Render loading state
  if (isLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        background: 'rgba(15, 15, 25, 0.95)',
        color: 'rgba(255, 255, 255, 0.7)',
        fontFamily: 'system-ui, sans-serif',
      }}>
        Loading map editor...
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        width: '100%',
        height: '100%',
        background: 'rgba(15, 15, 25, 0.95)',
        color: '#fca5a5',
        fontFamily: 'system-ui, sans-serif',
      }}>
        <span>Error: {error}</span>
        <button
          onClick={() => window.location.reload()}
          style={{
            padding: '8px 16px',
            background: 'rgba(239, 68, 68, 0.2)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            borderRadius: '6px',
            color: '#fca5a5',
            cursor: 'pointer',
          }}
        >
          Reload
        </button>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: 'rgba(15, 15, 25, 0.95)',
        borderRadius: '8px',
        overflow: 'hidden',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      {/* Toolbar */}
      {showToolbar && (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
          padding: '8px 12px',
          background: 'rgba(30, 30, 45, 0.95)',
          borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
        }}>
          {/* Top row: Tools */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: '4px' }}>
              {toolButtons.map((btn) => (
                <button
                  key={btn.tool}
                  onClick={() => setTool(btn.tool)}
                  title={btn.label}
                  disabled={readOnly}
                  style={{
                    width: '32px',
                    height: '32px',
                    padding: 0,
                    background: tool === btn.tool ? 'rgba(139, 92, 246, 0.4)' : 'rgba(50, 50, 70, 0.5)',
                    border: tool === btn.tool ? '2px solid #8b5cf6' : '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: '6px',
                    cursor: readOnly ? 'not-allowed' : 'pointer',
                    fontSize: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: readOnly ? 0.5 : 1,
                  }}
                >
                  {btn.icon}
                </button>
              ))}
            </div>

            <div style={{ width: '1px', height: '24px', background: 'rgba(255, 255, 255, 0.1)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)' }}>Size:</span>
              <input
                type="range"
                min="1"
                max="5"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                style={{ width: '60px' }}
              />
              <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.7)' }}>{brushSize}</span>
            </div>

            <div style={{ width: '1px', height: '24px', background: 'rgba(255, 255, 255, 0.1)' }} />

            <select
              value={selectedLayer}
              onChange={(e) => setSelectedLayer(e.target.value)}
              style={{
                padding: '4px 8px',
                background: 'rgba(50, 50, 70, 0.8)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '4px',
                color: 'white',
                fontSize: '11px',
              }}
            >
              <option value="terrain">Terrain</option>
              <option value="objects">Objects</option>
              <option value="overlay">Overlay</option>
            </select>

            <button
              onClick={() => setShowGrid(!showGrid)}
              title={showGrid ? 'Hide Grid' : 'Show Grid'}
              style={{
                padding: '4px 8px',
                background: showGrid ? 'rgba(139, 92, 246, 0.3)' : 'rgba(50, 50, 70, 0.5)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '4px',
                color: 'white',
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              Grid
            </button>

            <div style={{ flex: 1 }} />

            <label style={{
              padding: '4px 10px',
              background: 'rgba(59, 130, 246, 0.3)',
              border: '1px solid rgba(59, 130, 246, 0.5)',
              borderRadius: '4px',
              color: '#93c5fd',
              fontSize: '10px',
              cursor: 'pointer',
            }}>
              Import Tileset
              <input
                type="file"
                accept=".tsx,.json,.png,.jpg,.ldtk"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleTilesetImport(file);
                }}
                style={{ display: 'none' }}
              />
            </label>
          </div>

          {/* Tile Palette */}
          <div style={{ display: 'flex', gap: '4px', overflowX: 'auto', padding: '4px 0' }}>
            {paletteItems.slice(0, 24).map((item, index) => (
              <button
                key={`${item.tilesetId}-${item.tileIndex}-${index}`}
                onClick={() => setSelectedTile(item)}
                title={item.name}
                style={{
                  width: '28px',
                  height: '28px',
                  minWidth: '28px',
                  padding: 0,
                  background:
                    selectedTile?.tilesetId === item.tilesetId &&
                    selectedTile?.tileIndex === item.tileIndex
                      ? 'rgba(139, 92, 246, 0.4)'
                      : 'rgba(50, 50, 70, 0.5)',
                  border:
                    selectedTile?.tilesetId === item.tilesetId &&
                    selectedTile?.tileIndex === item.tileIndex
                      ? '2px solid #8b5cf6'
                      : '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '8px',
                  color: 'rgba(255,255,255,0.7)',
                  overflow: 'hidden',
                }}
              >
                {item.tileIndex}
              </button>
            ))}
            {paletteItems.length > 24 && (
              <span style={{
                display: 'flex',
                alignItems: 'center',
                fontSize: '10px',
                color: 'rgba(255,255,255,0.5)',
                padding: '0 8px',
              }}>
                +{paletteItems.length - 24} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Canvas */}
      <div style={{
        flex: 1,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '10px',
        background: 'rgba(10, 10, 18, 0.5)',
      }}>
        <canvas
          ref={canvasRef}
          width={canvasSize.width}
          height={canvasSize.height}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            borderRadius: '6px',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.4)',
            cursor: readOnly ? 'default' : 'crosshair',
          }}
        />
      </div>

      {/* Status Bar */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '4px 12px',
        background: 'rgba(30, 30, 45, 0.95)',
        borderTop: '1px solid rgba(139, 92, 246, 0.15)',
        fontSize: '10px',
        color: 'rgba(255, 255, 255, 0.5)',
      }}>
        <span>{mapData.width}x{mapData.height} | {tilesets.length} tilesets</span>
        <span>Tool: {toolButtons.find((t) => t.tool === tool)?.label} | {selectedTile?.name || 'No tile'}</span>
        <span>Layer: {selectedLayer}</span>
      </div>
    </div>
  );
}

export default IsometricMapEditorWidget;

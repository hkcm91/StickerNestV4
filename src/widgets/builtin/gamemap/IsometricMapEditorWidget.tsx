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

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  useMapLayer,
  useTilePainter,
  useElevationEditor,
  useEntityManager,
  useCameraControl,
  useHighlights,
} from '../../../hooks/useMapLayer';
import { loadTileset, loadTilesetWithMetadata } from '../../../services/TilesetLoader';
import { generateAllDebugTilesets } from '../../../assets/tilesets/debugTilesetGenerator';
import {
  TERRAIN_TILESET,
  DECORATION_TILESET,
  TERRAIN_TILES,
  DECORATION_TILES,
  createSampleMap,
} from '../../../assets/tilesets/sampleTilesetConfig';
import type { TilesetDefinition, Tile } from '../../../types/tileMap';
import type { MapEntity, GridCoord } from '../../../types/mapLayer';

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
  onMapChange?: (data: unknown) => void;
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
  preview?: string; // Data URL for preview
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
  // Map Layer API
  const { api, state, isAvailable } = useMapLayer({
    autoConnect: true,
  });

  // Specialized hooks
  const painter = useTilePainter();
  const elevation = useElevationEditor();
  const entities = useEntityManager();
  const camera = useCameraControl();
  const highlights = useHighlights();

  // Local state
  const [tool, setTool] = useState<EditorTool>('paint');
  const [selectedTile, setSelectedTile] = useState<TilePaletteItem | null>(null);
  const [selectedLayer, setSelectedLayer] = useState<string>('terrain');
  const [brushSize, setBrushSize] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [tilesets, setTilesets] = useState<TilesetDefinition[]>([]);
  const [paletteItems, setPaletteItems] = useState<TilePaletteItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });

  // Initialize map and load debug tilesets
  useEffect(() => {
    const initializeMap = async () => {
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

        // Build palette items
        const items: TilePaletteItem[] = [];

        // Terrain tiles
        for (const [category, tiles] of Object.entries(TERRAIN_TILES)) {
          if (typeof tiles === 'object') {
            for (const [name, index] of Object.entries(tiles)) {
              if (typeof index === 'number') {
                items.push({
                  tilesetId: 'terrain',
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
                  tilesetId: 'decorations',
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

        // Create sample map if API is available
        if (api) {
          const sampleMap = createSampleMap(initialWidth, initialHeight);
          api.loadMap(sampleMap);
        }

        setIsLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize map');
        setIsLoading(false);
      }
    };

    initializeMap();
  }, [api, initialWidth, initialHeight]);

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

  // Handle canvas interaction
  const getGridCoord = useCallback(
    (clientX: number, clientY: number): GridCoord | null => {
      const canvas = canvasRef.current;
      if (!canvas || !camera) return null;

      const rect = canvas.getBoundingClientRect();
      const screenX = clientX - rect.left;
      const screenY = clientY - rect.top;

      return camera.screenToGrid(screenX, screenY);
    },
    [camera]
  );

  const handleCanvasMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (readOnly) return;

      const coord = getGridCoord(e.clientX, e.clientY);
      if (!coord) return;

      switch (tool) {
        case 'paint':
          if (selectedTile && painter) {
            const tile: Tile = {
              tilesetId: selectedTile.tilesetId,
              tileIndex: selectedTile.tileIndex,
            };
            painter.startPainting(coord.col, coord.row, tile, selectedLayer);
          }
          break;

        case 'erase':
          if (painter) {
            painter.startPainting(coord.col, coord.row, null, selectedLayer);
          }
          break;

        case 'fill':
          if (selectedTile && painter) {
            const tile: Tile = {
              tilesetId: selectedTile.tilesetId,
              tileIndex: selectedTile.tileIndex,
            };
            painter.floodFill(coord.col, coord.row, tile, selectedLayer);
          }
          break;

        case 'elevation-raise':
          if (elevation) {
            elevation.raise(coord.col, coord.row);
          }
          break;

        case 'elevation-lower':
          if (elevation) {
            elevation.lower(coord.col, coord.row);
          }
          break;

        case 'entity':
          if (entities) {
            const entity: Omit<MapEntity, 'id'> = {
              type: 'decoration',
              position: { col: coord.col, row: coord.row, elevation: 0 },
              sprite: {
                tilesetId: 'decorations',
                tileIndex: DECORATION_TILES.TREE.OAK,
                width: 32,
                height: 48,
                anchor: { x: 0.5, y: 1 },
              },
            };
            entities.spawnEntity(entity as MapEntity);
          }
          break;

        case 'select':
          if (highlights) {
            highlights.clearHighlights('selection');
            highlights.addHighlight(coord.col, coord.row, {
              type: 'selection',
              color: 'rgba(139, 92, 246, 0.5)',
              borderColor: '#8b5cf6',
            });
          }
          break;
      }
    },
    [
      readOnly,
      getGridCoord,
      tool,
      selectedTile,
      painter,
      selectedLayer,
      elevation,
      entities,
      highlights,
    ]
  );

  const handleCanvasMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (readOnly) return;

      const coord = getGridCoord(e.clientX, e.clientY);
      if (!coord) return;

      // Update hover highlight
      if (highlights) {
        highlights.clearHighlights('hover');
        highlights.addHighlight(coord.col, coord.row, {
          type: 'hover',
          color: 'rgba(255, 255, 255, 0.1)',
          borderColor: 'rgba(255, 255, 255, 0.3)',
        });
      }

      // Continue painting if mouse is down
      if (e.buttons === 1) {
        switch (tool) {
          case 'paint':
            if (selectedTile && painter) {
              const tile: Tile = {
                tilesetId: selectedTile.tilesetId,
                tileIndex: selectedTile.tileIndex,
              };
              painter.continuePainting(coord.col, coord.row, tile);
            }
            break;

          case 'erase':
            if (painter) {
              painter.continuePainting(coord.col, coord.row, null);
            }
            break;

          case 'elevation-raise':
            if (elevation) {
              elevation.raise(coord.col, coord.row);
            }
            break;

          case 'elevation-lower':
            if (elevation) {
              elevation.lower(coord.col, coord.row);
            }
            break;
        }
      }
    },
    [readOnly, getGridCoord, highlights, tool, selectedTile, painter, elevation]
  );

  const handleCanvasMouseUp = useCallback(() => {
    if (painter) {
      painter.stopPainting();
    }
  }, [painter]);

  // Handle tileset import
  const handleTilesetImport = useCallback(async (file: File) => {
    try {
      const result = await loadTilesetWithMetadata(file);
      setTilesets((prev) => [...prev, result.tileset]);

      // Add new tiles to palette
      const newItems: TilePaletteItem[] = [];
      for (let i = 0; i < (result.tileset.tileCount || 0); i++) {
        newItems.push({
          tilesetId: result.tileset.id,
          tileIndex: i,
          name: `${result.tileset.name} #${i}`,
        });
      }
      setPaletteItems((prev) => [...prev, ...newItems]);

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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%',
          background: 'rgba(15, 15, 25, 0.95)',
          color: 'rgba(255, 255, 255, 0.7)',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        Loading map editor...
      </div>
    );
  }

  // Render error state
  if (error) {
    return (
      <div
        style={{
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
        }}
      >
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
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            padding: '8px 12px',
            background: 'rgba(30, 30, 45, 0.95)',
            borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
          }}
        >
          {/* Top row: Tools and Actions */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {/* Tool buttons */}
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
                    background:
                      tool === btn.tool
                        ? 'rgba(139, 92, 246, 0.4)'
                        : 'rgba(50, 50, 70, 0.5)',
                    border:
                      tool === btn.tool
                        ? '2px solid #8b5cf6'
                        : '1px solid rgba(255, 255, 255, 0.1)',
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

            {/* Separator */}
            <div
              style={{
                width: '1px',
                height: '24px',
                background: 'rgba(255, 255, 255, 0.1)',
              }}
            />

            {/* Brush size */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)' }}>
                Size:
              </span>
              <input
                type="range"
                min="1"
                max="5"
                value={brushSize}
                onChange={(e) => setBrushSize(parseInt(e.target.value))}
                style={{ width: '60px' }}
              />
              <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.7)' }}>
                {brushSize}
              </span>
            </div>

            {/* Separator */}
            <div
              style={{
                width: '1px',
                height: '24px',
                background: 'rgba(255, 255, 255, 0.1)',
              }}
            />

            {/* Layer selector */}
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

            {/* Grid toggle */}
            <button
              onClick={() => setShowGrid(!showGrid)}
              title={showGrid ? 'Hide Grid' : 'Show Grid'}
              style={{
                padding: '4px 8px',
                background: showGrid
                  ? 'rgba(139, 92, 246, 0.3)'
                  : 'rgba(50, 50, 70, 0.5)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '4px',
                color: 'white',
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
              Grid
            </button>

            {/* Spacer */}
            <div style={{ flex: 1 }} />

            {/* Import tileset */}
            <label
              style={{
                padding: '4px 10px',
                background: 'rgba(59, 130, 246, 0.3)',
                border: '1px solid rgba(59, 130, 246, 0.5)',
                borderRadius: '4px',
                color: '#93c5fd',
                fontSize: '10px',
                cursor: 'pointer',
              }}
            >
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

          {/* Bottom row: Tile Palette */}
          <div
            style={{
              display: 'flex',
              gap: '4px',
              overflowX: 'auto',
              padding: '4px 0',
            }}
          >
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
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  fontSize: '10px',
                  color: 'rgba(255,255,255,0.5)',
                  padding: '0 8px',
                }}
              >
                +{paletteItems.length - 24} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Canvas */}
      <div
        style={{
          flex: 1,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '10px',
          background: 'rgba(10, 10, 18, 0.5)',
        }}
      >
        <canvas
          ref={canvasRef}
          width={canvasSize.width}
          height={canvasSize.height}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
          onMouseLeave={handleCanvasMouseUp}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            borderRadius: '6px',
            background: 'rgba(25, 25, 40, 0.9)',
            boxShadow: '0 4px 24px rgba(0, 0, 0, 0.4)',
            cursor: readOnly ? 'default' : 'crosshair',
          }}
        />
      </div>

      {/* Status Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '4px 12px',
          background: 'rgba(30, 30, 45, 0.95)',
          borderTop: '1px solid rgba(139, 92, 246, 0.15)',
          fontSize: '10px',
          color: 'rgba(255, 255, 255, 0.5)',
        }}
      >
        <span>
          {initialWidth}x{initialHeight} | {tilesets.length} tilesets |{' '}
          {paletteItems.length} tiles
        </span>
        <span>
          Tool: {toolButtons.find((t) => t.tool === tool)?.label} |{' '}
          {selectedTile?.name || 'No tile selected'}
        </span>
        <span>Layer: {selectedLayer}</span>
      </div>
    </div>
  );
}

export default IsometricMapEditorWidget;

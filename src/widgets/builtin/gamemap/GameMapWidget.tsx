/**
 * StickerNest v2 - Game Map Widget
 * Responsive game map that syncs with canvas toolbar grid settings
 */

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useCanvasAppearanceStore } from '../../../state/useCanvasAppearanceStore';
import type { TerrainType, MapCell, GameMapWidgetProps } from './types';
import { TERRAIN_PALETTE } from './types';

export function GameMapWidget({
  showToolbar = true,
  readOnly = false,
}: GameMapWidgetProps) {
  // Pull grid settings directly from canvas appearance store
  const grid = useCanvasAppearanceStore((s) => s.grid);

  // Local state for map data and painting
  const [cells, setCells] = useState<MapCell[]>([]);
  const [selectedTerrain, setSelectedTerrain] = useState<TerrainType>('grass');
  const [isPainting, setIsPainting] = useState(false);
  const [isErasing, setIsErasing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerSize, setContainerSize] = useState({ width: 400, height: 300 });

  // Observe container size for responsiveness
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        // Account for toolbar and status bar
        const toolbarHeight = showToolbar ? 80 : 0;
        const statusBarHeight = 24;
        setContainerSize({
          width: Math.max(100, width - 24), // padding
          height: Math.max(100, height - toolbarHeight - statusBarHeight - 24),
        });
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, [showToolbar]);

  // Calculate grid dimensions based on container size and grid settings
  const gridDimensions = useMemo(() => {
    const cellSize = grid.gridSize;
    const isIsometric = grid.gridType === 'isometric';

    if (isIsometric) {
      // For isometric, cells appear as diamonds
      const tileWidth = cellSize * 2;
      const tileHeight = cellSize;
      const cols = Math.max(3, Math.floor(containerSize.width / tileWidth));
      const rows = Math.max(3, Math.floor((containerSize.height * 2) / tileHeight) - 1);
      const canvasWidth = ((cols + rows) * tileWidth) / 2;
      const canvasHeight = ((cols + rows) * tileHeight) / 2 + tileHeight;
      return { rows, cols, cellSize, canvasWidth, canvasHeight, isIsometric };
    }

    // Regular grid
    const cols = Math.max(3, Math.floor(containerSize.width / cellSize));
    const rows = Math.max(3, Math.floor(containerSize.height / cellSize));
    return {
      rows,
      cols,
      cellSize,
      canvasWidth: cols * cellSize,
      canvasHeight: rows * cellSize,
      isIsometric: false,
    };
  }, [containerSize, grid.gridSize, grid.gridType]);

  // Get cell at coordinates
  const getCellAtPoint = useCallback(
    (x: number, y: number): { row: number; col: number } | null => {
      const { rows, cols, cellSize, isIsometric } = gridDimensions;

      if (isIsometric) {
        const tileWidth = cellSize * 2;
        const tileHeight = cellSize;
        const offsetX = (rows * tileWidth) / 2;

        const isoX = (x - offsetX) / tileWidth;
        const isoY = y / tileHeight;

        const col = Math.floor(isoX + isoY);
        const row = Math.floor(isoY - isoX);

        if (row >= 0 && row < rows && col >= 0 && col < cols) {
          return { row, col };
        }
      } else {
        const col = Math.floor(x / cellSize);
        const row = Math.floor(y / cellSize);

        if (row >= 0 && row < rows && col >= 0 && col < cols) {
          return { row, col };
        }
      }

      return null;
    },
    [gridDimensions]
  );

  // Paint cell
  const paintCell = useCallback(
    (row: number, col: number, terrain: TerrainType) => {
      if (readOnly) return;

      setCells((prev) => {
        const existingIndex = prev.findIndex(
          (c) => c.row === row && c.col === col
        );
        const newCell: MapCell = { row, col, terrain };

        if (existingIndex >= 0) {
          if (terrain === 'empty') {
            return prev.filter((_, i) => i !== existingIndex);
          }
          const updated = [...prev];
          updated[existingIndex] = newCell;
          return updated;
        }

        if (terrain !== 'empty') {
          return [...prev, newCell];
        }
        return prev;
      });
    },
    [readOnly]
  );

  // Draw the map
  const drawMap = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { rows, cols, cellSize, isIsometric } = gridDimensions;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw terrain cells
    cells.forEach((cell) => {
      const terrain = TERRAIN_PALETTE.find((t) => t.id === cell.terrain);
      if (!terrain) return;

      if (isIsometric) {
        const tileWidth = cellSize * 2;
        const tileHeight = cellSize;
        const offsetX = (rows * tileWidth) / 2;

        const screenX = ((cell.col - cell.row) * tileWidth) / 2 + offsetX;
        const screenY = ((cell.col + cell.row) * tileHeight) / 2;

        ctx.beginPath();
        ctx.moveTo(screenX, screenY + tileHeight / 2);
        ctx.lineTo(screenX + tileWidth / 2, screenY);
        ctx.lineTo(screenX + tileWidth, screenY + tileHeight / 2);
        ctx.lineTo(screenX + tileWidth / 2, screenY + tileHeight);
        ctx.closePath();
        ctx.fillStyle = terrain.color;
        ctx.fill();
      } else {
        ctx.fillStyle = terrain.color;
        ctx.fillRect(cell.col * cellSize, cell.row * cellSize, cellSize, cellSize);
      }
    });

    // Draw grid lines if enabled
    if (grid.showGrid) {
      ctx.strokeStyle = grid.gridColor;
      ctx.globalAlpha = grid.gridOpacity / 100;
      ctx.lineWidth = grid.gridLineWidth;

      if (isIsometric) {
        const tileWidth = cellSize * 2;
        const tileHeight = cellSize;
        const offsetX = (rows * tileWidth) / 2;

        for (let row = 0; row <= rows; row++) {
          for (let col = 0; col <= cols; col++) {
            const screenX = ((col - row) * tileWidth) / 2 + offsetX;
            const screenY = ((col + row) * tileHeight) / 2;

            if (col < cols) {
              ctx.beginPath();
              ctx.moveTo(screenX, screenY + tileHeight / 2);
              ctx.lineTo(screenX + tileWidth / 2, screenY + tileHeight);
              ctx.stroke();
            }

            if (row < rows) {
              ctx.beginPath();
              ctx.moveTo(screenX, screenY + tileHeight / 2);
              ctx.lineTo(screenX - tileWidth / 2, screenY + tileHeight);
              ctx.stroke();
            }
          }
        }
      } else {
        for (let i = 0; i <= cols; i++) {
          ctx.beginPath();
          ctx.moveTo(i * cellSize, 0);
          ctx.lineTo(i * cellSize, rows * cellSize);
          ctx.stroke();
        }
        for (let i = 0; i <= rows; i++) {
          ctx.beginPath();
          ctx.moveTo(0, i * cellSize);
          ctx.lineTo(cols * cellSize, i * cellSize);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 1;
    }
  }, [cells, gridDimensions, grid]);

  // Redraw when dependencies change
  useEffect(() => {
    drawMap();
  }, [drawMap]);

  // Mouse handlers
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      // Stop propagation to prevent parent canvas (MainCanvas/WidgetWrapper)
      // from intercepting clicks and starting a pan or drag
      e.stopPropagation();

      if (readOnly) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      const cell = getCellAtPoint(x, y);
      if (cell) {
        const terrain = e.button === 2 ? 'empty' : selectedTerrain;
        paintCell(cell.row, cell.col, terrain);
        setIsPainting(true);
        setIsErasing(e.button === 2);
      }
    },
    [readOnly, getCellAtPoint, selectedTerrain, paintCell]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      // Stop propagation during painting to prevent parent canvas panning
      if (isPainting) {
        e.stopPropagation();
      }

      if (!isPainting || readOnly) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x = (e.clientX - rect.left) * scaleX;
      const y = (e.clientY - rect.top) * scaleY;

      const cell = getCellAtPoint(x, y);
      if (cell) {
        const terrain = isErasing ? 'empty' : selectedTerrain;
        paintCell(cell.row, cell.col, terrain);
      }
    },
    [isPainting, isErasing, readOnly, getCellAtPoint, selectedTerrain, paintCell]
  );

  const handleMouseUp = useCallback(() => {
    setIsPainting(false);
    setIsErasing(false);
  }, []);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
  }, []);

  const clearMap = useCallback(() => {
    setCells([]);
  }, []);

  const currentTerrain = TERRAIN_PALETTE.find((t) => t.id === selectedTerrain);

  return (
    <div
      ref={containerRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: 'rgba(15, 15, 25, 0.9)',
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
            flexWrap: 'wrap',
            gap: '4px',
            padding: '6px 10px',
            background: 'rgba(30, 30, 45, 0.95)',
            borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
            alignItems: 'center',
          }}
        >
          {/* Grid info from canvas toolbar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 8px',
              background: 'rgba(139, 92, 246, 0.15)',
              borderRadius: '4px',
              fontSize: '10px',
              color: 'rgba(255,255,255,0.7)',
            }}
          >
            <span>{grid.gridType === 'isometric' ? '◇' : '▢'}</span>
            <span>{grid.gridSize}px</span>
            {grid.showGrid && <span style={{ color: '#8b5cf6' }}>Grid ON</span>}
          </div>

          {/* Terrain Palette */}
          <div style={{ display: 'flex', gap: '3px', marginLeft: '8px' }}>
            {TERRAIN_PALETTE.map((terrain) => (
              <button
                key={terrain.id}
                onClick={() => setSelectedTerrain(terrain.id)}
                title={terrain.name}
                style={{
                  width: '26px',
                  height: '26px',
                  padding: 0,
                  background: terrain.color === 'transparent'
                    ? 'repeating-conic-gradient(#808080 0% 25%, transparent 0% 50%) 50% / 8px 8px'
                    : terrain.color,
                  border: selectedTerrain === terrain.id
                    ? '2px solid #8b5cf6'
                    : '1px solid rgba(255,255,255,0.15)',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: selectedTerrain === terrain.id
                    ? '0 0 6px rgba(139, 92, 246, 0.5)'
                    : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                {terrain.emoji}
              </button>
            ))}
          </div>

          {/* Clear Button */}
          <button
            onClick={clearMap}
            style={{
              marginLeft: 'auto',
              padding: '4px 8px',
              fontSize: '10px',
              background: 'rgba(239, 68, 68, 0.25)',
              border: '1px solid rgba(239, 68, 68, 0.4)',
              borderRadius: '4px',
              color: '#fca5a5',
              cursor: 'pointer',
            }}
          >
            Clear
          </button>
        </div>
      )}

      {/* Canvas Container */}
      <div
        style={{
          flex: 1,
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '12px',
          background: 'rgba(10, 10, 18, 0.5)',
        }}
      >
        <canvas
          ref={canvasRef}
          width={gridDimensions.canvasWidth}
          height={gridDimensions.canvasHeight}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onContextMenu={handleContextMenu}
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            borderRadius: '4px',
            background: 'rgba(20, 20, 35, 0.8)',
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3)',
            cursor: readOnly ? 'default' : 'crosshair',
          }}
        />
      </div>

      {/* Status Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          padding: '3px 10px',
          background: 'rgba(30, 30, 45, 0.95)',
          borderTop: '1px solid rgba(139, 92, 246, 0.15)',
          fontSize: '9px',
          color: 'rgba(255,255,255,0.5)',
        }}
      >
        <span>
          {gridDimensions.rows}x{gridDimensions.cols} ({cells.length} tiles)
        </span>
        <span>
          {currentTerrain?.emoji} {currentTerrain?.name}
        </span>
      </div>
    </div>
  );
}

export default GameMapWidget;

/**
 * StickerNest - TileMap Renderer Component
 *
 * React component for rendering and interacting with tilemaps.
 * Supports pan, zoom, tile painting, and layer rendering.
 *
 * Features:
 * - Canvas-based rendering for performance
 * - Grid overlay
 * - Multi-layer support with opacity/blend modes
 * - Interactive tile placement
 * - Viewport pan and zoom
 */

import React, {
  useRef,
  useEffect,
  useState,
  useCallback,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import {
  TileMap,
  TileMapLayer,
  TilesetDefinition,
  pixelToTile,
  tileToPixel,
  getTileAt,
  getSortedLayers,
  tileKey,
  parseTileKey,
} from '../../types/tileMap';
import { useTileMapStore, TileMapTool } from '../../state/useTileMapStore';

// ============================================================================
// Types
// ============================================================================

export interface TileMapRendererProps {
  /** Tilemap to render (optional - uses store if not provided) */
  map?: TileMap;
  /** Width of the renderer */
  width?: number;
  /** Height of the renderer */
  height?: number;
  /** Enable editing interactions */
  editable?: boolean;
  /** Show grid overlay */
  showGrid?: boolean;
  /** Grid color */
  gridColor?: string;
  /** Callback when tile is clicked */
  onTileClick?: (x: number, y: number, button: number) => void;
  /** Callback when tile is hovered */
  onTileHover?: (x: number, y: number | null) => void;
  /** Custom class name */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
}

export interface TileMapRendererHandle {
  /** Center the viewport on a tile position */
  centerOn: (x: number, y: number) => void;
  /** Set zoom level */
  setZoom: (zoom: number) => void;
  /** Get current zoom */
  getZoom: () => number;
  /** Redraw the canvas */
  redraw: () => void;
  /** Convert screen coords to tile coords */
  screenToTile: (screenX: number, screenY: number) => { x: number; y: number };
}

interface TilesetImageCache {
  [tilesetId: string]: HTMLImageElement | null;
}

// ============================================================================
// Component
// ============================================================================

export const TileMapRenderer = forwardRef<TileMapRendererHandle, TileMapRendererProps>(
  (
    {
      map: propMap,
      width = 800,
      height = 600,
      editable = true,
      showGrid: propShowGrid,
      gridColor = '#8b5cf680',
      onTileClick,
      onTileHover,
      className,
      style,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageCache = useRef<TilesetImageCache>({});
    const [imagesLoaded, setImagesLoaded] = useState(false);

    // Get state from store if no map provided
    const storeMap = useTileMapStore((state) =>
      state.activeMapId ? state.maps[state.activeMapId] : null
    );
    const storeShowGrid = useTileMapStore((state) => state.editor.showGrid);
    const storeZoom = useTileMapStore((state) => state.editor.zoom);
    const storeOffset = useTileMapStore((state) => state.editor.viewportOffset);
    const activeTool = useTileMapStore((state) => state.editor.activeTool);
    const activeLayerId = useTileMapStore((state) => state.activeLayerId);

    const setZoomStore = useTileMapStore((state) => state.setZoom);
    const setViewportOffset = useTileMapStore((state) => state.setViewportOffset);
    const placeTile = useTileMapStore((state) => state.placeTile);
    const removeTile = useTileMapStore((state) => state.removeTile);
    const floodFill = useTileMapStore((state) => state.floodFill);
    const pickTile = useTileMapStore((state) => state.pickTile);

    const map = propMap ?? storeMap;
    const showGrid = propShowGrid ?? storeShowGrid;
    const zoom = storeZoom;
    const viewportOffset = storeOffset;

    // Hover state
    const [hoverTile, setHoverTile] = useState<{ x: number; y: number } | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [isPanning, setIsPanning] = useState(false);
    const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });

    // Load tileset images
    useEffect(() => {
      if (!map) return;

      const loadImages = async () => {
        const promises = map.tilesets.map((tileset) => {
          return new Promise<void>((resolve) => {
            if (imageCache.current[tileset.id]) {
              resolve();
              return;
            }

            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              imageCache.current[tileset.id] = img;
              resolve();
            };
            img.onerror = () => {
              imageCache.current[tileset.id] = null;
              resolve();
            };
            img.src = tileset.imageSrc;
          });
        });

        await Promise.all(promises);
        setImagesLoaded(true);
      };

      loadImages();
    }, [map?.tilesets]);

    // Convert screen coordinates to tile coordinates
    const screenToTile = useCallback(
      (screenX: number, screenY: number): { x: number; y: number } => {
        if (!map) return { x: 0, y: 0 };

        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };

        const rect = canvas.getBoundingClientRect();
        const canvasX = screenX - rect.left;
        const canvasY = screenY - rect.top;

        const worldX = (canvasX - viewportOffset.x) / zoom;
        const worldY = (canvasY - viewportOffset.y) / zoom;

        return pixelToTile(worldX, worldY, map.tileWidth, map.tileHeight);
      },
      [map, zoom, viewportOffset]
    );

    // Draw a single tile
    const drawTile = useCallback(
      (
        ctx: CanvasRenderingContext2D,
        tileset: TilesetDefinition,
        tileIndex: number,
        destX: number,
        destY: number,
        tileWidth: number,
        tileHeight: number,
        rotation: number = 0,
        flipX: boolean = false,
        flipY: boolean = false
      ) => {
        const img = imageCache.current[tileset.id];
        if (!img) return;

        const srcCol = tileIndex % tileset.columns;
        const srcRow = Math.floor(tileIndex / tileset.columns);
        const srcX = tileset.margin + srcCol * (tileset.tileWidth + (tileset.spacing ?? 0));
        const srcY = tileset.margin + srcRow * (tileset.tileHeight + (tileset.spacing ?? 0));

        ctx.save();

        // Handle transforms
        const centerX = destX + tileWidth / 2;
        const centerY = destY + tileHeight / 2;

        ctx.translate(centerX, centerY);

        if (rotation) {
          ctx.rotate((rotation * Math.PI) / 180);
        }

        if (flipX || flipY) {
          ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
        }

        ctx.drawImage(
          img,
          srcX,
          srcY,
          tileset.tileWidth,
          tileset.tileHeight,
          -tileWidth / 2,
          -tileHeight / 2,
          tileWidth,
          tileHeight
        );

        ctx.restore();
      },
      []
    );

    // Draw grid overlay
    const drawGrid = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !showGrid) return;

        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1 / zoom;

        const mapWidth = map.width * map.tileWidth;
        const mapHeight = map.height * map.tileHeight;

        // Vertical lines
        for (let x = 0; x <= map.width; x++) {
          const posX = x * map.tileWidth;
          ctx.beginPath();
          ctx.moveTo(posX, 0);
          ctx.lineTo(posX, mapHeight);
          ctx.stroke();
        }

        // Horizontal lines
        for (let y = 0; y <= map.height; y++) {
          const posY = y * map.tileHeight;
          ctx.beginPath();
          ctx.moveTo(0, posY);
          ctx.lineTo(mapWidth, posY);
          ctx.stroke();
        }
      },
      [map, showGrid, gridColor, zoom]
    );

    // Draw hover highlight
    const drawHoverHighlight = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !hoverTile || !editable) return;

        const { x, y } = hoverTile;
        if (x < 0 || x >= map.width || y < 0 || y >= map.height) return;

        const pixelPos = tileToPixel({ x, y }, map.tileWidth, map.tileHeight);

        ctx.fillStyle = 'rgba(139, 92, 246, 0.3)';
        ctx.fillRect(pixelPos.x, pixelPos.y, map.tileWidth, map.tileHeight);

        ctx.strokeStyle = 'rgba(139, 92, 246, 0.8)';
        ctx.lineWidth = 2 / zoom;
        ctx.strokeRect(pixelPos.x, pixelPos.y, map.tileWidth, map.tileHeight);
      },
      [map, hoverTile, editable, zoom]
    );

    // Main render function
    const render = useCallback(() => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx || !map) return;

      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Apply viewport transform
      ctx.save();
      ctx.translate(viewportOffset.x, viewportOffset.y);
      ctx.scale(zoom, zoom);

      // Draw background
      if (map.backgroundColor) {
        ctx.fillStyle = map.backgroundColor;
        ctx.fillRect(0, 0, map.width * map.tileWidth, map.height * map.tileHeight);
      }

      // Draw layers in order
      const sortedLayers = getSortedLayers(map);

      for (const layer of sortedLayers) {
        if (!layer.visible) continue;

        ctx.globalAlpha = layer.opacity;

        // Set blend mode
        if (layer.blendMode && layer.blendMode !== 'normal') {
          ctx.globalCompositeOperation = layer.blendMode as GlobalCompositeOperation;
        }

        // Apply tint if set
        if (layer.tintColor) {
          // Note: Canvas doesn't support tint directly, would need extra processing
        }

        // Draw tiles
        for (const [key, tile] of Object.entries(layer.tiles)) {
          const pos = parseTileKey(key);
          const tileset = map.tilesets.find((t) => t.id === tile.tilesetId);

          if (!tileset) continue;

          const pixelPos = tileToPixel(pos, map.tileWidth, map.tileHeight);

          drawTile(
            ctx,
            tileset,
            tile.tileIndex,
            pixelPos.x,
            pixelPos.y,
            map.tileWidth,
            map.tileHeight,
            tile.rotation ?? 0,
            tile.flipX ?? false,
            tile.flipY ?? false
          );
        }

        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }

      // Draw grid
      drawGrid(ctx);

      // Draw hover highlight
      drawHoverHighlight(ctx);

      ctx.restore();
    }, [map, viewportOffset, zoom, drawTile, drawGrid, drawHoverHighlight, imagesLoaded]);

    // Render on state changes
    useEffect(() => {
      render();
    }, [render]);

    // Handle mouse move
    const handleMouseMove = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        // Stop propagation to prevent parent canvas from panning during tile editing
        if (isDragging || isPanning) {
          e.stopPropagation();
        }

        const tilePos = screenToTile(e.clientX, e.clientY);

        if (isPanning) {
          const dx = e.clientX - lastMousePos.x;
          const dy = e.clientY - lastMousePos.y;
          setViewportOffset({
            x: viewportOffset.x + dx,
            y: viewportOffset.y + dy,
          });
          setLastMousePos({ x: e.clientX, y: e.clientY });
          return;
        }

        if (hoverTile?.x !== tilePos.x || hoverTile?.y !== tilePos.y) {
          setHoverTile(tilePos);
          onTileHover?.(tilePos.x, tilePos.y);
        }

        // Continuous painting while dragging
        if (isDragging && editable && map) {
          if (activeTool === 'brush') {
            placeTile(tilePos.x, tilePos.y);
          } else if (activeTool === 'eraser') {
            removeTile(tilePos.x, tilePos.y);
          }
        }
      },
      [
        screenToTile,
        isPanning,
        lastMousePos,
        viewportOffset,
        setViewportOffset,
        hoverTile,
        onTileHover,
        isDragging,
        editable,
        map,
        activeTool,
        placeTile,
        removeTile,
      ]
    );

    // Handle mouse down
    const handleMouseDown = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        // Stop propagation to prevent parent canvas (MainCanvas) from
        // starting a pan or interfering with tile editing
        e.stopPropagation();

        const tilePos = screenToTile(e.clientX, e.clientY);

        // Middle mouse button or space+click for panning
        if (e.button === 1 || (e.button === 0 && e.altKey)) {
          setIsPanning(true);
          setLastMousePos({ x: e.clientX, y: e.clientY });
          e.preventDefault();
          return;
        }

        if (!editable || !map) return;

        setIsDragging(true);
        setLastMousePos({ x: e.clientX, y: e.clientY });

        // Apply tool action
        if (e.button === 0) {
          switch (activeTool) {
            case 'brush':
              placeTile(tilePos.x, tilePos.y);
              break;
            case 'eraser':
              removeTile(tilePos.x, tilePos.y);
              break;
            case 'fill':
              floodFill(tilePos.x, tilePos.y);
              break;
            case 'eyedropper':
              pickTile(tilePos.x, tilePos.y);
              break;
          }
        } else if (e.button === 2) {
          // Right click erases
          removeTile(tilePos.x, tilePos.y);
        }

        onTileClick?.(tilePos.x, tilePos.y, e.button);
      },
      [
        screenToTile,
        editable,
        map,
        activeTool,
        placeTile,
        removeTile,
        floodFill,
        pickTile,
        onTileClick,
      ]
    );

    // Handle mouse up
    const handleMouseUp = useCallback(() => {
      setIsDragging(false);
      setIsPanning(false);
    }, []);

    // Handle mouse leave
    const handleMouseLeave = useCallback(() => {
      setHoverTile(null);
      setIsDragging(false);
      setIsPanning(false);
      onTileHover?.(0, null);
    }, [onTileHover]);

    // Handle wheel for zoom
    const handleWheel = useCallback(
      (e: React.WheelEvent<HTMLCanvasElement>) => {
        e.preventDefault();
        // Stop propagation to prevent parent canvas from also zooming
        e.stopPropagation();

        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = Math.max(0.1, Math.min(4, zoom * delta));

        // Zoom toward mouse position
        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;

          const worldX = (mouseX - viewportOffset.x) / zoom;
          const worldY = (mouseY - viewportOffset.y) / zoom;

          const newOffsetX = mouseX - worldX * newZoom;
          const newOffsetY = mouseY - worldY * newZoom;

          setViewportOffset({ x: newOffsetX, y: newOffsetY });
        }

        setZoomStore(newZoom);
      },
      [zoom, viewportOffset, setZoomStore, setViewportOffset]
    );

    // Prevent context menu
    const handleContextMenu = useCallback((e: React.MouseEvent) => {
      e.preventDefault();
    }, []);

    // Expose imperative handle
    useImperativeHandle(
      ref,
      () => ({
        centerOn: (x: number, y: number) => {
          if (!map) return;
          const pixelPos = tileToPixel({ x, y }, map.tileWidth, map.tileHeight);
          setViewportOffset({
            x: width / 2 - pixelPos.x * zoom,
            y: height / 2 - pixelPos.y * zoom,
          });
        },
        setZoom: (newZoom: number) => {
          setZoomStore(Math.max(0.1, Math.min(4, newZoom)));
        },
        getZoom: () => zoom,
        redraw: render,
        screenToTile,
      }),
      [map, width, height, zoom, setZoomStore, setViewportOffset, render, screenToTile]
    );

    if (!map) {
      return (
        <div
          className={className}
          style={{
            width,
            height,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#1f2937',
            color: '#9ca3af',
            ...style,
          }}
        >
          No tilemap loaded
        </div>
      );
    }

    return (
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className={className}
        style={{
          cursor: isPanning ? 'grabbing' : editable ? 'crosshair' : 'default',
          ...style,
        }}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
      />
    );
  }
);

TileMapRenderer.displayName = 'TileMapRenderer';

export default TileMapRenderer;

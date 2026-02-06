/**
 * StickerNest - Enhanced Isometric Map Renderer Component
 *
 * Advanced React component for rendering isometric tilemaps with elevation support.
 * Extends the standard TileMapRenderer with 3D-aware features including:
 * - Depth-sorted rendering using painter's algorithm
 * - Cliff face rendering for elevation transitions
 * - Ambient shading based on light direction
 * - Elevation-aware mouse picking
 * - Animated tile support
 * - Viewport culling with elevation margin
 *
 * Features:
 * - Canvas 2D rendering (WebGL-upgradeable architecture)
 * - Multi-pass rendering: ground -> cliffs -> decorations
 * - Configurable elevation height in pixels
 * - Debug overlay for elevation visualization
 *
 * @module IsometricMapRenderer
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
  Tile,
  getTileAt,
  getSortedLayers,
  tileKey,
  parseTileKey,
  DEFAULT_ELEVATION_HEIGHT,
} from '../../types/tileMap';
import { GridCoord, Viewport } from '../../types/spatial';
import { useTileMapStore, TileMapTool } from '../../state/useTileMapStore';
import {
  TileDepthSorter,
  createTileDepthSorter,
  DepthSortable,
  SortedRenderItem,
} from '../../services/TileDepthSorter';
import {
  CliffService,
  createCliffService,
  CliffFace,
  CliffFaceDirection,
  CliffSpriteInfo,
  DEFAULT_CLIFF_CONFIG,
} from '../../services/CliffService';
import { createGridService, IGridService } from '../../services/GridService';

// ============================================================================
// Types
// ============================================================================

/**
 * Light direction for shading calculations.
 * Values represent a normalized 2D direction vector where
 * positive X is east and positive Y is south.
 */
export interface LightDirection {
  /** X component of light direction (-1 to 1) */
  x: number;
  /** Y component of light direction (-1 to 1) */
  y: number;
}

/**
 * Props for the IsometricMapRenderer component.
 */
export interface IsometricMapRendererProps {
  /** Tilemap to render (optional - uses store if not provided) */
  map?: TileMap;
  /** Width of the renderer in pixels */
  width?: number;
  /** Height of the renderer in pixels */
  height?: number;
  /** Enable editing interactions */
  editable?: boolean;
  /** Show grid overlay */
  showGrid?: boolean;
  /** Debug: show elevation numbers on tiles */
  showElevationOverlay?: boolean;
  /** Pixels per elevation unit (default: 16) */
  elevationHeight?: number;
  /** Enable cliff face rendering */
  enableCliffRendering?: boolean;
  /** Enable ambient shading on tiles and cliffs */
  enableShading?: boolean;
  /** Direction of light source for shading (default: upper-right) */
  lightDirection?: LightDirection;
  /** Grid color for overlay */
  gridColor?: string;
  /** Callback when tile is clicked */
  onTileClick?: (x: number, y: number, elevation: number, button: number) => void;
  /** Callback when tile is hovered */
  onTileHover?: (x: number, y: number, elevation: number | null) => void;
  /** Custom class name */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
}

/**
 * Imperative handle for the IsometricMapRenderer component.
 * Provides programmatic control over the renderer.
 */
export interface IsometricMapRendererHandle {
  /** Center the viewport on a tile position */
  centerOn: (x: number, y: number, elevation?: number) => void;
  /** Set zoom level */
  setZoom: (zoom: number) => void;
  /** Get current zoom */
  getZoom: () => number;
  /** Redraw the canvas */
  redraw: () => void;
  /** Convert screen coords to tile coords with elevation */
  screenToTile: (
    screenX: number,
    screenY: number
  ) => { x: number; y: number; elevation: number };
  /** Get tile at world position accounting for elevation */
  getTileAtScreen: (
    screenX: number,
    screenY: number
  ) => { x: number; y: number; elevation: number; tile: Tile | null } | null;
}

/**
 * Cache for tileset images.
 */
interface TilesetImageCache {
  [tilesetId: string]: HTMLImageElement | null;
}

/**
 * Render item with tile reference for drawing.
 */
interface TileRenderItem extends SortedRenderItem {
  tile: Tile;
  layerId: string;
}

/**
 * Animation state for animated tiles.
 */
interface AnimationState {
  frame: number;
  lastFrameTime: number;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_LIGHT_DIRECTION: LightDirection = { x: 0.7, y: -0.3 };
const DEFAULT_GRID_COLOR = 'rgba(139, 92, 246, 0.4)';
const ELEVATION_FONT = '10px monospace';
const ELEVATION_OVERLAY_COLOR = 'rgba(255, 255, 255, 0.9)';
const ELEVATION_OVERLAY_BG = 'rgba(0, 0, 0, 0.6)';

// Shading values for different cliff face directions
const CLIFF_SHADING: Record<CliffFaceDirection, number> = {
  'front': 0.85,
  'left': 0.65,
  'right': 1.0,
  'front-left': 0.75,
  'front-right': 0.95,
  'back-left': 0.55,
  'back-right': 0.9,
};

// ============================================================================
// Component
// ============================================================================

export const IsometricMapRenderer = forwardRef<
  IsometricMapRendererHandle,
  IsometricMapRendererProps
>(
  (
    {
      map: propMap,
      width = 800,
      height = 600,
      editable = true,
      showGrid: propShowGrid,
      showElevationOverlay = false,
      elevationHeight = DEFAULT_ELEVATION_HEIGHT,
      enableCliffRendering = true,
      enableShading = true,
      lightDirection = DEFAULT_LIGHT_DIRECTION,
      gridColor = DEFAULT_GRID_COLOR,
      onTileClick,
      onTileHover,
      className,
      style,
    },
    ref
  ) => {
    // Refs
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageCache = useRef<TilesetImageCache>({});
    const animationRef = useRef<number | null>(null);
    const animationStates = useRef<Map<string, AnimationState>>(new Map());

    // State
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

    // Derived state
    const map = propMap ?? storeMap;
    const showGrid = propShowGrid ?? storeShowGrid;
    const zoom = storeZoom;
    const viewportOffset = storeOffset;

    // Services (memoized)
    const gridService = useMemo<IGridService>(() => {
      if (!map) return createGridService({ type: 'isometric' });
      return createGridService({
        type: 'isometric',
        cellWidth: map.tileWidth,
        cellHeight: map.tileHeight,
      });
    }, [map?.tileWidth, map?.tileHeight]);

    const depthSorter = useMemo<TileDepthSorter>(
      () =>
        createTileDepthSorter({
          elevationWeight: 1000,
          rowWeight: 100,
          colWeight: 1,
          tileHeight: map?.tileHeight ?? 32,
          elevationPixelOffset: elevationHeight,
        }),
      [map?.tileHeight, elevationHeight]
    );

    const cliffService = useMemo<CliffService>(() => {
      const service = createCliffService();
      service.setConfig({
        ...DEFAULT_CLIFF_CONFIG,
        elevationHeight,
      });
      return service;
    }, [elevationHeight]);

    // Build elevation map from tiles
    const elevationMap = useMemo<Map<string, number>>(() => {
      const elevMap = new Map<string, number>();
      if (!map) return elevMap;

      const layers = getSortedLayers(map);
      for (const layer of layers) {
        for (const [key, tile] of Object.entries(layer.tiles)) {
          const elevation = tile.elevation ?? 0;
          const existingElevation = elevMap.get(key) ?? 0;
          // Use the highest elevation at each position
          if (elevation > existingElevation) {
            elevMap.set(key, elevation);
          }
        }
      }
      return elevMap;
    }, [map]);

    // Hover state
    const [hoverTile, setHoverTile] = useState<{
      x: number;
      y: number;
      elevation: number;
    } | null>(null);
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

    // Build current viewport
    const currentViewport = useMemo<Viewport>(() => {
      return {
        x: -viewportOffset.x / zoom,
        y: -viewportOffset.y / zoom,
        width,
        height,
        zoom,
      };
    }, [viewportOffset, zoom, width, height]);

    // Convert screen coordinates to tile coordinates with elevation awareness
    const screenToTileWithElevation = useCallback(
      (
        screenX: number,
        screenY: number
      ): { x: number; y: number; elevation: number } => {
        if (!map) return { x: 0, y: 0, elevation: 0 };

        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0, elevation: 0 };

        const rect = canvas.getBoundingClientRect();
        const canvasX = screenX - rect.left;
        const canvasY = screenY - rect.top;

        // Convert to world coordinates
        const worldX = (canvasX - viewportOffset.x) / zoom;
        const worldY = (canvasY - viewportOffset.y) / zoom;

        // Use grid service to find tile with elevation awareness
        const result = gridService.worldToGridWithElevation(
          { x: worldX, y: worldY },
          elevationMap
        );

        return {
          x: result.coord.col,
          y: result.coord.row,
          elevation: result.elevation,
        };
      },
      [map, zoom, viewportOffset, gridService, elevationMap]
    );

    // Convert tile position to screen position
    const tileToScreen = useCallback(
      (col: number, row: number, elevation: number): { x: number; y: number } => {
        const worldPos = gridService.gridToWorldWithElevation(
          { col, row },
          elevation,
          elevationHeight
        );
        return {
          x: worldPos.x * zoom + viewportOffset.x,
          y: worldPos.y * zoom + viewportOffset.y,
        };
      },
      [gridService, elevationHeight, zoom, viewportOffset]
    );

    // Draw a single tile with optional shading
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
        flipY: boolean = false,
        shade: number = 1.0
      ) => {
        const img = imageCache.current[tileset.id];
        if (!img) return;

        const srcCol = tileIndex % tileset.columns;
        const srcRow = Math.floor(tileIndex / tileset.columns);
        const srcX =
          (tileset.margin ?? 0) +
          srcCol * (tileset.tileWidth + (tileset.spacing ?? 0));
        const srcY =
          (tileset.margin ?? 0) +
          srcRow * (tileset.tileHeight + (tileset.spacing ?? 0));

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

        // Apply shading
        if (enableShading && shade < 1.0) {
          ctx.globalAlpha = ctx.globalAlpha * shade;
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
      [enableShading]
    );

    // Get animated tile frame
    const getAnimatedTileIndex = useCallback(
      (
        tileset: TilesetDefinition,
        baseTileIndex: number,
        currentTime: number
      ): number => {
        const tileProps = tileset.tileProperties?.[baseTileIndex];
        if (
          !tileProps?.animationFrames ||
          tileProps.animationFrames.length === 0
        ) {
          return baseTileIndex;
        }

        const animKey = `${tileset.id}:${baseTileIndex}`;
        let animState = animationStates.current.get(animKey);

        if (!animState) {
          animState = { frame: 0, lastFrameTime: currentTime };
          animationStates.current.set(animKey, animState);
        }

        const frameDuration = tileProps.animationDuration ?? 200;
        const timeSinceLastFrame = currentTime - animState.lastFrameTime;

        if (timeSinceLastFrame >= frameDuration) {
          animState.frame =
            (animState.frame + 1) % tileProps.animationFrames.length;
          animState.lastFrameTime = currentTime;
        }

        return tileProps.animationFrames[animState.frame];
      },
      []
    );

    // Calculate tile shading based on position and elevation
    const calculateTileShade = useCallback(
      (col: number, row: number, elevation: number): number => {
        if (!enableShading) return 1.0;

        // Base ambient light
        let shade = 0.9;

        // Apply directional shading based on position
        // Higher tiles get more light from above
        shade += elevation * 0.02;

        // Apply directional light based on position
        const directionFactor =
          lightDirection.x * (col / 100) + lightDirection.y * (row / 100);
        shade += directionFactor * 0.1;

        return Math.max(0.5, Math.min(1.0, shade));
      },
      [enableShading, lightDirection]
    );

    // Draw cliff face with shading
    const drawCliffFace = useCallback(
      (
        ctx: CanvasRenderingContext2D,
        face: CliffFace,
        defaultTileset: TilesetDefinition | null
      ) => {
        if (!map) return;

        const screenPos = cliffService.getCliffScreenPosition(
          face,
          gridService,
          elevationHeight
        );

        // Get cliff sprite info from service
        const spriteInfo: CliffSpriteInfo = cliffService.getCliffSprite(face);
        const shading = CLIFF_SHADING[face.direction] ?? 1.0;

        // Find the correct tileset for cliff sprites
        const cliffTileset =
          map.tilesets.find((t) => t.id === spriteInfo.tilesetId) ??
          defaultTileset;

        if (spriteInfo.found && cliffTileset) {
          // Draw sprite-based cliff
          drawTile(
            ctx,
            cliffTileset,
            spriteInfo.spriteIndex,
            screenPos.x,
            screenPos.y,
            screenPos.width,
            screenPos.height,
            0,
            false,
            false,
            shading
          );
        } else {
          // Draw procedural cliff face (fallback)
          ctx.save();

          // Base color with shading
          const baseColor = `rgba(100, 80, 60, ${shading})`;

          ctx.fillStyle = baseColor;
          ctx.fillRect(
            screenPos.x,
            screenPos.y,
            screenPos.width,
            screenPos.height
          );

          // Add edge highlight/shadow for depth
          if (enableShading) {
            // Light edge (top or right depending on direction)
            if (
              face.direction === 'right' ||
              face.direction === 'front-right'
            ) {
              ctx.fillStyle = `rgba(255, 255, 255, 0.15)`;
              ctx.fillRect(
                screenPos.x,
                screenPos.y,
                screenPos.width,
                Math.min(2, screenPos.height * 0.1)
              );
            }

            // Shadow edge (left side)
            if (face.direction === 'left' || face.direction === 'front-left') {
              ctx.fillStyle = `rgba(0, 0, 0, 0.2)`;
              ctx.fillRect(
                screenPos.x,
                screenPos.y,
                Math.min(2, screenPos.width * 0.1),
                screenPos.height
              );
            }
          }

          ctx.restore();
        }
      },
      [map, cliffService, gridService, elevationHeight, drawTile, enableShading]
    );

    // Draw isometric grid overlay
    const drawIsometricGrid = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !showGrid) return;

        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1 / zoom;

        const halfW = map.tileWidth / 2;
        const halfH = map.tileHeight / 2;

        // Draw diamond grid
        for (let row = 0; row <= map.height; row++) {
          for (let col = 0; col <= map.width; col++) {
            const worldPos = gridService.gridToWorld({ col, row });
            const centerX = worldPos.x + halfW;
            const centerY = worldPos.y + halfH;

            // Draw diamond outline
            ctx.beginPath();
            ctx.moveTo(centerX, centerY - halfH); // top
            ctx.lineTo(centerX + halfW, centerY); // right
            ctx.lineTo(centerX, centerY + halfH); // bottom
            ctx.lineTo(centerX - halfW, centerY); // left
            ctx.closePath();
            ctx.stroke();
          }
        }
      },
      [map, showGrid, gridColor, zoom, gridService]
    );

    // Draw elevation overlay (debug)
    const drawElevationOverlay = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !showElevationOverlay) return;

        ctx.save();
        ctx.font = ELEVATION_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const halfW = map.tileWidth / 2;
        const halfH = map.tileHeight / 2;

        for (const [key, elevation] of elevationMap.entries()) {
          if (elevation === 0) continue;

          const pos = parseTileKey(key);
          const worldPos = gridService.gridToWorldWithElevation(
            { col: pos.x, row: pos.y },
            elevation,
            elevationHeight
          );

          const centerX = worldPos.x + halfW;
          const centerY = worldPos.y + halfH;

          // Draw background
          ctx.fillStyle = ELEVATION_OVERLAY_BG;
          ctx.fillRect(centerX - 10, centerY - 8, 20, 16);

          // Draw text
          ctx.fillStyle = ELEVATION_OVERLAY_COLOR;
          ctx.fillText(elevation.toString(), centerX, centerY);
        }

        ctx.restore();
      },
      [map, showElevationOverlay, elevationMap, gridService, elevationHeight]
    );

    // Draw hover highlight
    const drawHoverHighlight = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !hoverTile || !editable) return;

        const { x, y, elevation } = hoverTile;
        if (x < 0 || x >= map.width || y < 0 || y >= map.height) return;

        const worldPos = gridService.gridToWorldWithElevation(
          { col: x, row: y },
          elevation,
          elevationHeight
        );

        const halfW = map.tileWidth / 2;
        const halfH = map.tileHeight / 2;
        const centerX = worldPos.x + halfW;
        const centerY = worldPos.y + halfH;

        // Draw highlighted diamond
        ctx.fillStyle = 'rgba(139, 92, 246, 0.3)';
        ctx.beginPath();
        ctx.moveTo(centerX, centerY - halfH);
        ctx.lineTo(centerX + halfW, centerY);
        ctx.lineTo(centerX, centerY + halfH);
        ctx.lineTo(centerX - halfW, centerY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(139, 92, 246, 0.8)';
        ctx.lineWidth = 2 / zoom;
        ctx.stroke();
      },
      [map, hoverTile, editable, gridService, elevationHeight, zoom]
    );

    // Get visible tiles for current viewport
    const getVisibleTiles = useCallback((): TileRenderItem[] => {
      if (!map) return [];

      const items: TileRenderItem[] = [];
      const layers = getSortedLayers(map);

      // Get max elevation for viewport expansion
      let maxElevation = 0;
      elevationMap.forEach((elev) => {
        if (elev > maxElevation) maxElevation = elev;
      });

      // Expand viewport bounds to account for elevation
      const elevationMargin = maxElevation * elevationHeight;
      const expandedViewport: Viewport = {
        ...currentViewport,
        y: currentViewport.y - elevationMargin,
        height: currentViewport.height + elevationMargin * 2,
      };

      // Get visible cells from grid service
      const visibleCells = gridService.getVisibleCells(expandedViewport);

      // Build render items for each visible cell and layer
      for (const cell of visibleCells) {
        // Skip out-of-bounds cells
        if (
          cell.col < 0 ||
          cell.col >= map.width ||
          cell.row < 0 ||
          cell.row >= map.height
        ) {
          continue;
        }

        const key = tileKey(cell.col, cell.row);

        for (let layerIdx = 0; layerIdx < layers.length; layerIdx++) {
          const layer = layers[layerIdx];
          if (!layer.visible) continue;

          const tile = layer.tiles[key];
          if (!tile) continue;

          const elevation = tile.elevation ?? 0;

          items.push({
            id: `${layer.id}:${key}`,
            col: cell.col,
            row: cell.row,
            elevation,
            layerIndex: layerIdx,
            type: 'tile',
            tile,
            layerId: layer.id,
            depth: 0, // Will be calculated
            screenY: 0, // Will be calculated
          });
        }
      }

      // Sort by depth using TileDepthSorter
      const sortedItems = depthSorter.sort(items);

      // Map back to TileRenderItem with calculated depth
      return sortedItems.map((sorted) => ({
        ...(items.find((i) => i.id === sorted.id)!),
        depth: sorted.depth,
        screenY: sorted.screenY,
      }));
    }, [
      map,
      currentViewport,
      gridService,
      depthSorter,
      elevationMap,
      elevationHeight,
    ]);

    // Get all cliff faces for visible tiles
    const getVisibleCliffs = useCallback((): CliffFace[] => {
      if (!map || !enableCliffRendering) return [];

      const faces: CliffFace[] = [];
      const layers = getSortedLayers(map);

      // Get all unique elevated positions
      const elevatedPositions = new Set<string>();
      for (const layer of layers) {
        for (const [key, tile] of Object.entries(layer.tiles)) {
          if (tile.elevation && tile.elevation > 0) {
            elevatedPositions.add(key);
          }
        }
      }

      // Detect cliffs for each elevated position
      for (const posKey of elevatedPositions) {
        const detectedFaces = cliffService.detectCliffFacesFromMap(
          parseTileKey(posKey).x,
          parseTileKey(posKey).y,
          elevationMap
        );

        // Filter to only visible faces
        for (const face of detectedFaces) {
          if (cliffService.isCliffFaceVisible(face)) {
            faces.push(face);
          }
        }
      }

      // Sort for proper rendering order
      return cliffService.sortCliffFacesForRendering(faces);
    }, [map, enableCliffRendering, cliffService, elevationMap]);

    // Main render function
    const render = useCallback(
      (timestamp: number = performance.now()) => {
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
          const mapPixelWidth = map.width * map.tileWidth;
          const mapPixelHeight = map.height * map.tileHeight;
          ctx.fillRect(0, 0, mapPixelWidth, mapPixelHeight);
        }

        // === PASS 1: Render depth-sorted tiles ===
        const visibleTiles = getVisibleTiles();
        const sortedLayers = getSortedLayers(map);

        for (const renderItem of visibleTiles) {
          const layer = sortedLayers.find((l) => l.id === renderItem.layerId);
          if (!layer) continue;

          const tileset = map.tilesets.find(
            (t) => t.id === renderItem.tile.tilesetId
          );
          if (!tileset) continue;

          // Get world position with elevation
          const worldPos = gridService.gridToWorldWithElevation(
            { col: renderItem.col, row: renderItem.row },
            renderItem.elevation,
            elevationHeight
          );

          // Get animated tile index if applicable
          let tileIndex = renderItem.tile.tileIndex;
          if (tileset.tileProperties?.[tileIndex]?.animationFrames) {
            tileIndex = getAnimatedTileIndex(tileset, tileIndex, timestamp);
          }

          // Calculate shading
          const shade = calculateTileShade(
            renderItem.col,
            renderItem.row,
            renderItem.elevation
          );

          // Apply layer opacity
          ctx.globalAlpha = layer.opacity;

          // Apply blend mode
          if (layer.blendMode && layer.blendMode !== 'normal') {
            ctx.globalCompositeOperation =
              layer.blendMode as GlobalCompositeOperation;
          }

          // Draw the tile
          drawTile(
            ctx,
            tileset,
            tileIndex,
            worldPos.x,
            worldPos.y,
            map.tileWidth,
            map.tileHeight,
            renderItem.tile.rotation ?? 0,
            renderItem.tile.flipX ?? false,
            renderItem.tile.flipY ?? false,
            shade
          );

          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
        }

        // === PASS 2: Render cliff faces ===
        const visibleCliffs = getVisibleCliffs();

        // Try to find a cliff tileset
        const cliffTileset =
          map.tilesets.find((t) => t.cliffConfig) ?? map.tilesets[0] ?? null;

        for (const face of visibleCliffs) {
          drawCliffFace(ctx, face, cliffTileset);
        }

        // === PASS 3: Draw overlays ===
        drawIsometricGrid(ctx);
        drawElevationOverlay(ctx);
        drawHoverHighlight(ctx);

        ctx.restore();

        // Schedule next frame if there are animations
        const hasAnimations = map.tilesets.some(
          (ts) =>
            ts.tileProperties &&
            Object.values(ts.tileProperties).some((p) => p.animationFrames)
        );
        if (hasAnimations && imagesLoaded) {
          animationRef.current = requestAnimationFrame(render);
        }
      },
      [
        map,
        viewportOffset,
        zoom,
        getVisibleTiles,
        getVisibleCliffs,
        gridService,
        elevationHeight,
        getAnimatedTileIndex,
        calculateTileShade,
        drawTile,
        drawCliffFace,
        drawIsometricGrid,
        drawElevationOverlay,
        drawHoverHighlight,
        imagesLoaded,
      ]
    );

    // Render on state changes
    useEffect(() => {
      if (imagesLoaded) {
        render();
      }
      return () => {
        if (animationRef.current) {
          cancelAnimationFrame(animationRef.current);
        }
      };
    }, [render, imagesLoaded]);

    // Handle mouse move
    const handleMouseMove = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        // Stop propagation to prevent parent canvas from panning during tile editing
        if (isDragging || isPanning) {
          e.stopPropagation();
        }

        const tilePos = screenToTileWithElevation(e.clientX, e.clientY);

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

        if (
          hoverTile?.x !== tilePos.x ||
          hoverTile?.y !== tilePos.y ||
          hoverTile?.elevation !== tilePos.elevation
        ) {
          setHoverTile(tilePos);
          onTileHover?.(tilePos.x, tilePos.y, tilePos.elevation);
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
        screenToTileWithElevation,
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

        const tilePos = screenToTileWithElevation(e.clientX, e.clientY);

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

        onTileClick?.(tilePos.x, tilePos.y, tilePos.elevation, e.button);
      },
      [
        screenToTileWithElevation,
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
      onTileHover?.(0, 0, null);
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
        centerOn: (x: number, y: number, elevation: number = 0) => {
          if (!map) return;
          const worldPos = gridService.gridToWorldWithElevation(
            { col: x, row: y },
            elevation,
            elevationHeight
          );
          setViewportOffset({
            x: width / 2 - worldPos.x * zoom - (map.tileWidth / 2) * zoom,
            y: height / 2 - worldPos.y * zoom - (map.tileHeight / 2) * zoom,
          });
        },
        setZoom: (newZoom: number) => {
          setZoomStore(Math.max(0.1, Math.min(4, newZoom)));
        },
        getZoom: () => zoom,
        redraw: () => render(),
        screenToTile: screenToTileWithElevation,
        getTileAtScreen: (
          screenX: number,
          screenY: number
        ): {
          x: number;
          y: number;
          elevation: number;
          tile: Tile | null;
        } | null => {
          if (!map) return null;
          const pos = screenToTileWithElevation(screenX, screenY);
          const layers = getSortedLayers(map);

          // Find tile at position from topmost layer down
          for (let i = layers.length - 1; i >= 0; i--) {
            const layer = layers[i];
            const tile = getTileAt(layer, pos.x, pos.y);
            if (tile && (tile.elevation ?? 0) === pos.elevation) {
              return { ...pos, tile };
            }
          }

          return { ...pos, tile: null };
        },
      }),
      [
        map,
        width,
        height,
        zoom,
        gridService,
        elevationHeight,
        setZoomStore,
        setViewportOffset,
        render,
        screenToTileWithElevation,
      ]
    );

    // Render placeholder if no map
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
          No isometric tilemap loaded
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

IsometricMapRenderer.displayName = 'IsometricMapRenderer';

export default IsometricMapRenderer;

/**
 * StickerNest - GameViewport Component
 *
 * Wraps a self-contained Canvas2D tile renderer and connects it to
 * MapLayerService, providing a game-oriented viewport that:
 *
 * - Renders tile layers from the active map in MapLayerService
 * - Draws an entity overlay (colored shapes at entity positions)
 * - Supports pan (middle-click / alt+click drag) and zoom (mouse wheel)
 * - Forwards pointer events (click, hover) to MapLayerService's SpatialEventBus
 * - Shows a "No map loaded" placeholder when no map is active
 *
 * Unlike TileMapRenderer (which reads from useTileMapStore), this component
 * reads all state from MapLayerService via the useMapLayer() hook, keeping
 * game/runtime state cleanly separated from editor state.
 *
 * Data flow:
 *   MapLayerService (camera, tiles, entities)
 *        |
 *   useMapLayer() hook (reactive subscriptions)
 *        |
 *   GameViewport canvas render
 *        |
 *   pointer events --> MapLayerService.emit() --> SpatialEventBus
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
import { useMapLayer } from '../../hooks/useMapLayer';
import { getMapLayerService } from '../../services/MapLayerService';
import type {
  MapEntity,
  MapEntityType,
  TileClickEvent,
  TileHoverEvent,
  EntityClickEvent,
} from '../../types/mapLayer';
import type {
  TileMap,
  TileMapLayer,
  TilesetDefinition,
} from '../../types/tileMap';
import {
  pixelToTile,
  tileToPixel,
  getSortedLayers,
  parseTileKey,
} from '../../types/tileMap';

// ============================================================================
// Constants
// ============================================================================

/** Dark-theme palette matching the gamemap widget suite */
const COLORS = {
  bg: 'rgba(12, 12, 20, 0.97)',
  bgPanel: 'rgba(20, 20, 32, 0.95)',
  border: 'rgba(139, 92, 246, 0.15)',
  accent: '#8b5cf6',
  accentLight: '#a78bfa',
  accentDim: 'rgba(139, 92, 246, 0.35)',
  text: 'rgba(255, 255, 255, 0.9)',
  textMuted: 'rgba(255, 255, 255, 0.55)',
  textDim: 'rgba(255, 255, 255, 0.35)',
  grid: 'rgba(139, 92, 246, 0.25)',
  hoverFill: 'rgba(139, 92, 246, 0.2)',
  hoverStroke: 'rgba(139, 92, 246, 0.6)',
};

/** Entity shape colors keyed by MapEntityType */
const ENTITY_COLORS: Record<MapEntityType, string> = {
  character: '#4ade80',
  object: '#fbbf24',
  decoration: '#60a5fa',
  trigger: 'rgba(248, 113, 113, 0.5)',
  marker: '#c084fc',
  particle: '#e879f9',
  custom: '#94a3b8',
};

// ============================================================================
// Types
// ============================================================================

export interface GameViewportProps {
  /** Canvas width in pixels (default: 800) */
  width?: number;
  /** Canvas height in pixels (default: 600) */
  height?: number;
  /** Rendering mode (default: 'orthogonal') */
  mode?: 'orthogonal' | 'isometric';
  /** Show grid overlay (default: true) */
  showGrid?: boolean;
  /** Show entity overlay (default: true) */
  showEntities?: boolean;
  /** Enable pointer events for interaction (default: true) */
  interactive?: boolean;
  /** Grid color override */
  gridColor?: string;
  /** Callback when a tile is clicked */
  onTileClick?: (col: number, row: number, button: number) => void;
  /** Callback when a tile is hovered */
  onTileHover?: (col: number, row: number | null) => void;
  /** Callback when an entity is clicked */
  onEntityClick?: (entityId: string, button: number) => void;
  /** Custom class name */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
}

export interface GameViewportHandle {
  /** Center the viewport on a tile position */
  centerOn: (col: number, row: number) => void;
  /** Set zoom level (clamped 0.1 - 4) */
  setZoom: (zoom: number) => void;
  /** Get current zoom */
  getZoom: () => number;
  /** Force a canvas redraw */
  redraw: () => void;
  /** Convert screen coordinates to tile coordinates */
  screenToTile: (screenX: number, screenY: number) => { col: number; row: number };
}

interface TilesetImageCache {
  [tilesetId: string]: HTMLImageElement | null;
}

// ============================================================================
// Helpers
// ============================================================================

/** Clamp zoom to allowed range */
function clampZoom(z: number): number {
  return Math.max(0.1, Math.min(4, z));
}

/**
 * Compute the canvas-space offset so that the MapLayerService camera center
 * corresponds to the center of the viewport.
 *
 * Transform order: translate(offset) then scale(zoom).
 * So screen = offset + world * zoom.
 * For the camera center to map to viewport center:
 *   vpW/2 = offset.x + cam.x * zoom
 *   offset.x = vpW/2 - cam.x * zoom
 */
function cameraToOffset(
  camX: number,
  camY: number,
  zoom: number,
  vpWidth: number,
  vpHeight: number
): { x: number; y: number } {
  return {
    x: vpWidth / 2 - camX * zoom,
    y: vpHeight / 2 - camY * zoom,
  };
}

// ============================================================================
// Component
// ============================================================================

export const GameViewport = forwardRef<GameViewportHandle, GameViewportProps>(
  (
    {
      width = 800,
      height = 600,
      mode = 'orthogonal',
      showGrid = true,
      showEntities = true,
      interactive = true,
      gridColor = COLORS.grid,
      onTileClick,
      onTileHover,
      onEntityClick,
      className,
      style,
    },
    ref
  ) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageCache = useRef<TilesetImageCache>({});
    const [imagesLoaded, setImagesLoaded] = useState(false);
    const rafId = useRef<number>(0);
    const serviceRef = useRef(getMapLayerService());

    // -----------------------------------------------------------------------
    // MapLayerService reactive state
    // -----------------------------------------------------------------------

    const { api, state: mapState, isAvailable } = useMapLayer({
      scopes: ['camera', 'tile', 'entity', 'layer', 'map'],
    });

    const map = mapState.tileMap;
    const camera = mapState.camera;
    const entities = mapState.entities;

    // -----------------------------------------------------------------------
    // Local interaction state
    // -----------------------------------------------------------------------

    const [hoverTile, setHoverTile] = useState<{ col: number; row: number } | null>(null);
    const [isPanning, setIsPanning] = useState(false);
    const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });

    // -----------------------------------------------------------------------
    // Derived camera values
    // -----------------------------------------------------------------------

    const zoom = camera.zoom;
    const viewportOffset = useMemo(
      () => cameraToOffset(camera.position.x, camera.position.y, zoom, width, height),
      [camera.position.x, camera.position.y, zoom, width, height]
    );

    // -----------------------------------------------------------------------
    // Sorted entities for depth-correct rendering
    // -----------------------------------------------------------------------

    const sortedEntities = useMemo(() => {
      return Array.from(entities.values())
        .filter((e) => e.visible)
        .sort((a, b) => {
          const aDepth = a.position.row + a.position.elevation * 0.001;
          const bDepth = b.position.row + b.position.elevation * 0.001;
          if (aDepth !== bDepth) return aDepth - bDepth;
          return a.position.col - b.position.col;
        });
    }, [entities]);

    // -----------------------------------------------------------------------
    // Sync viewport dimensions to MapLayerService camera
    // -----------------------------------------------------------------------

    useEffect(() => {
      const service = serviceRef.current;
      try {
        service.getServices().cameraService.setViewport(width, height);
      } catch {
        // cameraService may not expose setViewport in all builds
      }
    }, [width, height]);

    // -----------------------------------------------------------------------
    // Tileset image loader
    // -----------------------------------------------------------------------

    useEffect(() => {
      if (!map) return;

      let cancelled = false;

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
              if (!cancelled) imageCache.current[tileset.id] = img;
              resolve();
            };
            img.onerror = () => {
              if (!cancelled) imageCache.current[tileset.id] = null;
              resolve();
            };
            img.src = tileset.imageSrc;
          });
        });

        await Promise.all(promises);
        if (!cancelled) setImagesLoaded(true);
      };

      loadImages();
      return () => {
        cancelled = true;
      };
    }, [map?.tilesets]);

    // -----------------------------------------------------------------------
    // Screen <-> World coordinate conversion
    // -----------------------------------------------------------------------

    const screenToWorld = useCallback(
      (screenX: number, screenY: number): { x: number; y: number } => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };

        const rect = canvas.getBoundingClientRect();
        const canvasX = screenX - rect.left;
        const canvasY = screenY - rect.top;

        return {
          x: (canvasX - viewportOffset.x) / zoom,
          y: (canvasY - viewportOffset.y) / zoom,
        };
      },
      [viewportOffset, zoom]
    );

    const screenToTile = useCallback(
      (screenX: number, screenY: number): { col: number; row: number } => {
        if (!map) return { col: 0, row: 0 };
        const world = screenToWorld(screenX, screenY);
        const tilePos = pixelToTile(world.x, world.y, map.tileWidth, map.tileHeight);
        return { col: tilePos.x, row: tilePos.y };
      },
      [map, screenToWorld]
    );

    // -----------------------------------------------------------------------
    // Drawing helpers
    // -----------------------------------------------------------------------

    /** Draw a single tile from a tileset sprite sheet */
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
        const srcX = (tileset.margin ?? 0) + srcCol * (tileset.tileWidth + (tileset.spacing ?? 0));
        const srcY = (tileset.margin ?? 0) + srcRow * (tileset.tileHeight + (tileset.spacing ?? 0));

        ctx.save();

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

    /** Draw the grid overlay */
    const drawGrid = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !showGrid) return;

        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1 / zoom;

        const mapPixelW = map.width * map.tileWidth;
        const mapPixelH = map.height * map.tileHeight;

        for (let x = 0; x <= map.width; x++) {
          const px = x * map.tileWidth;
          ctx.beginPath();
          ctx.moveTo(px, 0);
          ctx.lineTo(px, mapPixelH);
          ctx.stroke();
        }

        for (let y = 0; y <= map.height; y++) {
          const py = y * map.tileHeight;
          ctx.beginPath();
          ctx.moveTo(0, py);
          ctx.lineTo(mapPixelW, py);
          ctx.stroke();
        }
      },
      [map, showGrid, gridColor, zoom]
    );

    /** Draw hover highlight on the hovered tile */
    const drawHoverHighlight = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !hoverTile || !interactive) return;

        const { col, row } = hoverTile;
        if (col < 0 || col >= map.width || row < 0 || row >= map.height) return;

        const px = col * map.tileWidth;
        const py = row * map.tileHeight;

        ctx.fillStyle = COLORS.hoverFill;
        ctx.fillRect(px, py, map.tileWidth, map.tileHeight);

        ctx.strokeStyle = COLORS.hoverStroke;
        ctx.lineWidth = 2 / zoom;
        ctx.strokeRect(px, py, map.tileWidth, map.tileHeight);
      },
      [map, hoverTile, interactive, zoom]
    );

    /** Draw entity shapes on top of tiles */
    const drawEntities = useCallback(
      (ctx: CanvasRenderingContext2D) => {
        if (!map || !showEntities) return;

        for (const entity of sortedEntities) {
          const worldX =
            entity.position.col * map.tileWidth + entity.offset.x;
          const worldY =
            entity.position.row * map.tileHeight + entity.offset.y;

          const centerX = worldX + map.tileWidth / 2;
          const centerY = worldY + map.tileHeight / 2;

          const color = ENTITY_COLORS[entity.type] ?? ENTITY_COLORS.custom;
          const opacity = entity.sprite?.opacity ?? 1;

          ctx.save();
          ctx.globalAlpha = opacity;

          if (entity.type === 'character') {
            // Characters: filled circle with border
            const radius = Math.min(map.tileWidth, map.tileHeight) * 0.35;
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.lineWidth = 2 / zoom;
            ctx.stroke();

            // Direction indicator (small notch in facing direction)
            const dirAngle = facingToAngle(entity.facing);
            if (dirAngle !== null) {
              const notchX = centerX + Math.cos(dirAngle) * radius * 0.7;
              const notchY = centerY + Math.sin(dirAngle) * radius * 0.7;
              ctx.beginPath();
              ctx.arc(notchX, notchY, radius * 0.25, 0, Math.PI * 2);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
              ctx.fill();
            }

            // Name label above entity
            if (entity.name) {
              ctx.font = `${Math.max(10, 12 / zoom)}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'bottom';
              ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
              ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
              ctx.lineWidth = 3 / zoom;
              ctx.strokeText(entity.name, centerX, worldY - 4 / zoom);
              ctx.fillText(entity.name, centerX, worldY - 4 / zoom);
            }
          } else if (entity.type === 'object') {
            // Objects: filled rounded rectangle
            const rectW = map.tileWidth * 0.6;
            const rectH = map.tileHeight * 0.6;
            const rx = centerX - rectW / 2;
            const ry = centerY - rectH / 2;
            const cornerR = Math.min(rectW, rectH) * 0.15;

            ctx.beginPath();
            roundRect(ctx, rx, ry, rectW, rectH, cornerR);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.lineWidth = 2 / zoom;
            ctx.stroke();
          } else if (entity.type === 'trigger') {
            // Triggers: dashed rectangle outline (semi-transparent)
            ctx.setLineDash([4 / zoom, 4 / zoom]);
            ctx.strokeStyle = color;
            ctx.lineWidth = 2 / zoom;
            ctx.strokeRect(worldX + 2, worldY + 2, map.tileWidth - 4, map.tileHeight - 4);
            ctx.setLineDash([]);
          } else if (entity.type === 'marker') {
            // Markers: diamond shape
            ctx.beginPath();
            ctx.moveTo(centerX, worldY + map.tileHeight * 0.15);
            ctx.lineTo(worldX + map.tileWidth * 0.85, centerY);
            ctx.lineTo(centerX, worldY + map.tileHeight * 0.85);
            ctx.lineTo(worldX + map.tileWidth * 0.15, centerY);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
            ctx.lineWidth = 2 / zoom;
            ctx.stroke();
          } else {
            // Decorations, particles, custom: small circle
            const radius = Math.min(map.tileWidth, map.tileHeight) * 0.2;
            ctx.beginPath();
            ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.lineWidth = 1.5 / zoom;
            ctx.stroke();
          }

          ctx.restore();
        }
      },
      [map, showEntities, sortedEntities, zoom]
    );

    // -----------------------------------------------------------------------
    // Main render function
    // -----------------------------------------------------------------------

    const render = useCallback(() => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx || !map) return;

      // Clear
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Apply camera transform
      ctx.save();
      ctx.translate(viewportOffset.x, viewportOffset.y);
      ctx.scale(zoom, zoom);

      // Background fill
      if (map.backgroundColor) {
        ctx.fillStyle = map.backgroundColor;
        ctx.fillRect(0, 0, map.width * map.tileWidth, map.height * map.tileHeight);
      }

      // Draw tile layers in z-order
      const sortedLayers = getSortedLayers(map);

      for (const layer of sortedLayers) {
        if (!layer.visible) continue;

        ctx.globalAlpha = layer.opacity;

        if (layer.blendMode && layer.blendMode !== 'normal') {
          ctx.globalCompositeOperation = layer.blendMode as GlobalCompositeOperation;
        }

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

      // Draw grid overlay
      drawGrid(ctx);

      // Draw entity overlay
      drawEntities(ctx);

      // Draw hover highlight
      drawHoverHighlight(ctx);

      ctx.restore();
    }, [map, viewportOffset, zoom, drawTile, drawGrid, drawEntities, drawHoverHighlight, imagesLoaded]);

    // -----------------------------------------------------------------------
    // Trigger render via requestAnimationFrame on state changes
    // -----------------------------------------------------------------------

    useEffect(() => {
      if (rafId.current) {
        cancelAnimationFrame(rafId.current);
      }
      rafId.current = requestAnimationFrame(() => {
        render();
        rafId.current = 0;
      });
      return () => {
        if (rafId.current) {
          cancelAnimationFrame(rafId.current);
        }
      };
    }, [render]);

    // -----------------------------------------------------------------------
    // Pointer event helpers
    // -----------------------------------------------------------------------

    /** Find the topmost entity at a tile position */
    const findEntityAtTile = useCallback(
      (col: number, row: number): MapEntity | null => {
        // Search in reverse order (topmost entity first)
        for (let i = sortedEntities.length - 1; i >= 0; i--) {
          const entity = sortedEntities[i];
          if (
            entity.interactive &&
            entity.position.col === col &&
            entity.position.row === row
          ) {
            return entity;
          }
        }
        return null;
      },
      [sortedEntities]
    );

    /** Emit a tile:click event to MapLayerService's SpatialEventBus */
    const emitTileClick = useCallback(
      (col: number, row: number, button: 0 | 1 | 2, e: React.MouseEvent) => {
        if (!map) return;

        const layerId = map.layers[0]?.id ?? null;
        const layer = layerId ? map.layers.find((l) => l.id === layerId) : null;
        const tileKey = `${col},${row}`;
        const tile = layer ? layer.tiles[tileKey] ?? null : null;

        const event: TileClickEvent = {
          type: 'tile:click',
          scope: 'tile',
          payload: {
            button,
            modifiers: {
              shift: e.shiftKey,
              ctrl: e.ctrlKey || e.metaKey,
              alt: e.altKey,
            },
            tile,
            layerId,
          },
          gridPosition: { col, row, elevation: 0 },
          screenPosition: { x: e.clientX, y: e.clientY },
          timestamp: Date.now(),
        };

        api.emit(event);
      },
      [map, api]
    );

    /** Emit a tile:hover event */
    const emitTileHover = useCallback(
      (col: number, row: number, entering: boolean) => {
        if (!map) return;

        const layerId = map.layers[0]?.id ?? null;
        const layer = layerId ? map.layers.find((l) => l.id === layerId) : null;
        const key = `${col},${row}`;
        const tile = layer ? layer.tiles[key] ?? null : null;

        const event: TileHoverEvent = {
          type: 'tile:hover',
          scope: 'tile',
          payload: {
            tile,
            layerId,
            entering,
          },
          gridPosition: { col, row, elevation: 0 },
          timestamp: Date.now(),
        };

        api.emit(event);
      },
      [map, api]
    );

    /** Emit an entity:click event */
    const emitEntityClick = useCallback(
      (entityId: string, button: 0 | 1 | 2, e: React.MouseEvent) => {
        const entity = entities.get(entityId);
        if (!entity) return;

        const event: EntityClickEvent = {
          type: 'entity:click',
          scope: 'entity',
          payload: {
            entityId,
            button,
            modifiers: {
              shift: e.shiftKey,
              ctrl: e.ctrlKey || e.metaKey,
              alt: e.altKey,
            },
          },
          gridPosition: entity.position,
          screenPosition: { x: e.clientX, y: e.clientY },
          timestamp: Date.now(),
        };

        api.emit(event);
      },
      [entities, api]
    );

    // -----------------------------------------------------------------------
    // Mouse handlers
    // -----------------------------------------------------------------------

    const handleMouseMove = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!interactive) return;

        if (isPanning) {
          const dx = e.clientX - lastMousePos.x;
          const dy = e.clientY - lastMousePos.y;

          // Convert screen delta to world delta and update camera position
          const newCamX = camera.position.x - dx / zoom;
          const newCamY = camera.position.y - dy / zoom;
          api.setCameraPosition({ x: newCamX, y: newCamY });

          setLastMousePos({ x: e.clientX, y: e.clientY });
          return;
        }

        const tile = screenToTile(e.clientX, e.clientY);

        if (hoverTile?.col !== tile.col || hoverTile?.row !== tile.row) {
          // Emit leave event for old tile
          if (hoverTile) {
            emitTileHover(hoverTile.col, hoverTile.row, false);
          }
          // Emit enter event for new tile
          emitTileHover(tile.col, tile.row, true);

          setHoverTile(tile);
          onTileHover?.(tile.col, tile.row);
        }
      },
      [
        interactive,
        isPanning,
        lastMousePos,
        camera.position.x,
        camera.position.y,
        zoom,
        api,
        screenToTile,
        hoverTile,
        emitTileHover,
        onTileHover,
      ]
    );

    const handleMouseDown = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!interactive) return;

        // Middle mouse button or alt+click for panning
        if (e.button === 1 || (e.button === 0 && e.altKey)) {
          setIsPanning(true);
          setLastMousePos({ x: e.clientX, y: e.clientY });
          e.preventDefault();
          return;
        }

        if (!map) return;

        const tile = screenToTile(e.clientX, e.clientY);
        const button = e.button as 0 | 1 | 2;

        // Check for entity click first
        const entity = findEntityAtTile(tile.col, tile.row);
        if (entity) {
          emitEntityClick(entity.id, button, e);
          onEntityClick?.(entity.id, button);
        }

        // Always emit tile click
        emitTileClick(tile.col, tile.row, button, e);
        onTileClick?.(tile.col, tile.row, button);
      },
      [
        interactive,
        map,
        screenToTile,
        findEntityAtTile,
        emitTileClick,
        emitEntityClick,
        onTileClick,
        onEntityClick,
      ]
    );

    const handleMouseUp = useCallback(() => {
      setIsPanning(false);
    }, []);

    const handleMouseLeave = useCallback(() => {
      if (hoverTile) {
        emitTileHover(hoverTile.col, hoverTile.row, false);
      }
      setHoverTile(null);
      setIsPanning(false);
      onTileHover?.(0, null);
    }, [hoverTile, emitTileHover, onTileHover]);

    const handleWheel = useCallback(
      (e: React.WheelEvent<HTMLCanvasElement>) => {
        if (!interactive) return;
        e.preventDefault();

        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = clampZoom(zoom * delta);

        // Zoom toward the mouse position:
        // Keep the world point under the mouse at the same screen position.
        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          const mouseScreenX = e.clientX - rect.left;
          const mouseScreenY = e.clientY - rect.top;

          // World point under mouse at current zoom
          const worldX = (mouseScreenX - viewportOffset.x) / zoom;
          const worldY = (mouseScreenY - viewportOffset.y) / zoom;

          // New camera position so the same world point stays under the mouse:
          // mouseScreenX = vpW/2 - newCamX * newZoom + worldX * newZoom
          // newCamX = worldX - (mouseScreenX - vpW/2) / newZoom
          const newCamX = worldX - (mouseScreenX - width / 2) / newZoom;
          const newCamY = worldY - (mouseScreenY - height / 2) / newZoom;

          api.setCameraPosition({ x: newCamX, y: newCamY });
        }

        api.setCameraZoom(newZoom);
      },
      [interactive, zoom, viewportOffset, width, height, api]
    );

    const handleContextMenu = useCallback((e: React.MouseEvent) => {
      e.preventDefault();
    }, []);

    // -----------------------------------------------------------------------
    // Imperative handle
    // -----------------------------------------------------------------------

    useImperativeHandle(
      ref,
      () => ({
        centerOn: (col: number, row: number) => {
          if (!map) return;
          const worldX = col * map.tileWidth + map.tileWidth / 2;
          const worldY = row * map.tileHeight + map.tileHeight / 2;
          api.setCameraPosition({ x: worldX, y: worldY });
        },
        setZoom: (z: number) => {
          api.setCameraZoom(clampZoom(z));
        },
        getZoom: () => zoom,
        redraw: render,
        screenToTile,
      }),
      [map, api, zoom, render, screenToTile]
    );

    // -----------------------------------------------------------------------
    // Render: no map placeholder
    // -----------------------------------------------------------------------

    if (!map) {
      return (
        <div
          className={className}
          style={{
            width,
            height,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: COLORS.bg,
            border: `1px solid ${COLORS.border}`,
            borderRadius: 8,
            color: COLORS.textMuted,
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSize: 14,
            gap: 8,
            userSelect: 'none',
            ...style,
          }}
        >
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ opacity: 0.4 }}
          >
            <rect x="3" y="3" width="7" height="7" />
            <rect x="14" y="3" width="7" height="7" />
            <rect x="3" y="14" width="7" height="7" />
            <rect x="14" y="14" width="7" height="7" />
          </svg>
          <span>No map loaded</span>
          <span style={{ fontSize: 11, color: COLORS.textDim }}>
            Load a map via MapLayerService to begin
          </span>
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // Render: canvas
    // -----------------------------------------------------------------------

    return (
      <div
        className={className}
        style={{
          position: 'relative',
          width,
          height,
          overflow: 'hidden',
          backgroundColor: COLORS.bg,
          border: `1px solid ${COLORS.border}`,
          borderRadius: 4,
          ...style,
        }}
      >
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          style={{
            display: 'block',
            cursor: isPanning
              ? 'grabbing'
              : interactive
                ? 'crosshair'
                : 'default',
            pointerEvents: interactive ? 'auto' : 'none',
          }}
          onMouseMove={handleMouseMove}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onWheel={handleWheel}
          onContextMenu={handleContextMenu}
        />

        {/* HUD overlay: zoom level indicator */}
        <div
          style={{
            position: 'absolute',
            bottom: 6,
            right: 8,
            fontSize: 11,
            fontFamily: 'monospace',
            color: COLORS.textDim,
            pointerEvents: 'none',
            userSelect: 'none',
          }}
        >
          {Math.round(zoom * 100)}%
        </div>

        {/* HUD overlay: hovered tile coordinates */}
        {interactive && hoverTile && (
          <div
            style={{
              position: 'absolute',
              bottom: 6,
              left: 8,
              fontSize: 11,
              fontFamily: 'monospace',
              color: COLORS.textDim,
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            ({hoverTile.col}, {hoverTile.row})
          </div>
        )}
      </div>
    );
  }
);

GameViewport.displayName = 'GameViewport';

// ============================================================================
// Utility functions
// ============================================================================

/** Convert entity facing direction to an angle in radians */
function facingToAngle(facing: string): number | null {
  switch (facing) {
    case 'north':
      return -Math.PI / 2;
    case 'south':
      return Math.PI / 2;
    case 'east':
      return 0;
    case 'west':
      return Math.PI;
    case 'northeast':
      return -Math.PI / 4;
    case 'northwest':
      return (-3 * Math.PI) / 4;
    case 'southeast':
      return Math.PI / 4;
    case 'southwest':
      return (3 * Math.PI) / 4;
    default:
      return null;
  }
}

/** Draw a rounded rectangle path (compatible with older browsers) */
function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
  }
}

export default GameViewport;

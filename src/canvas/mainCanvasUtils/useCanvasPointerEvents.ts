/**
 * Canvas Pointer Event Handlers Hook
 *
 * Handles pointer events for panning, marquee selection, and canvas clicks.
 */

import { useCallback, useRef } from 'react';
import type { RefObject, MutableRefObject } from 'react';
import type { WidgetInstance } from '../../types/domain';
import type { CanvasEntity } from '../../types/canvasEntity';
import type { EventBus } from '../../runtime/EventBus';
import type { ViewportMode } from '../../state/useViewportModeStore';
import type { CanvasMode } from './types';
import { getWidgetLayout } from './helpers';
import { useActiveTool, useToolStore } from '../../state/useToolStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useTileMapStore } from '../../state/useTileMapStore';
import { useSelectionStore } from '../../state/useSelectionStore';

interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
}

interface NavHook {
  isPanning: boolean;
  setIsPanning: (val: boolean) => void;
  panStartRef: MutableRefObject<{ x: number; y: number; panX: number; panY: number } | null>;
  isMarqueeSelecting: boolean;
  setIsMarqueeSelecting: (val: boolean) => void;
  marqueeStartRef: MutableRefObject<{ x: number; y: number } | null>;
  marqueeRect: { x: number; y: number; width: number; height: number } | null;
  setMarqueeRect: (val: { x: number; y: number; width: number; height: number } | null) => void;
  isCanvasBackground: (e: any) => boolean;
}

interface StickerHook {
  selectSticker: (id: string | null) => void;
}

interface DragResizeHook {
  canvasSize: { width: number; height: number };
}

interface UseCanvasPointerEventsOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  mode: CanvasMode;
  viewport: Viewport;
  setViewport: (viewport: Partial<Viewport>) => void;
  navHook: NavHook;
  stickerHook: StickerHook;
  deselectEntities: () => void;
  dragResizeHook: DragResizeHook;
  widgets: WidgetInstance[];
  canvasEntities: CanvasEntity[];
  selectEntities: (ids: string[], replace?: boolean) => void;
  viewportMode: ViewportMode;
  setSelectedIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  isCanvasResizeMode: boolean;
  setIsCanvasResizeMode: (val: boolean) => void;
  eventBus: EventBus | null;
  canvasId: string;
}

export function useCanvasPointerEvents({
  containerRef,
  mode,
  viewport,
  setViewport,
  navHook,
  stickerHook,
  deselectEntities,
  dragResizeHook,
  widgets,
  canvasEntities,
  selectEntities,
  viewportMode,
  setSelectedIds,
  isCanvasResizeMode,
  setIsCanvasResizeMode,
  eventBus,
  canvasId,
}: UseCanvasPointerEventsOptions) {
  // Get active tool to check if creation tool is selected
  const activeTool = useActiveTool();

  // Track if we're in a tool creation click (not panning)
  const isToolClickRef = useRef(false);
  const toolClickPosRef = useRef<{ x: number; y: number } | null>(null);

  // Track pointer start position for detecting actual pan movement
  const pointerStartPosRef = useRef<{ x: number; y: number } | null>(null);
  // Track if actual movement occurred (for distinguishing pan vs click)
  const didActuallyPanRef = useRef(false);

  // Check if current tool creates entities on click
  const isCreationTool = activeTool.category === 'shape' ||
    activeTool.category === 'text' ||
    activeTool.category === 'image' ||
    activeTool.category === 'button';

  // Check if a widget is actively being edited (e.g., tilemap painting).
  // When a widget is in edit mode, suppress canvas navigation to prevent
  // panning conflicts with the widget's own interaction handlers.
  const activeEditId = useSelectionStore(state => state.activeEditId);
  const tileMapActiveTool = useTileMapStore(state => state.editor.activeTool);
  const hasTileMapBrush = useTileMapStore(state => state.editor.brush.tiles.length > 0);
  const isEditingWidget = !!activeEditId;
  const hasTileMapPlacementTool = isEditingWidget && (
    tileMapActiveTool === 'brush' ||
    tileMapActiveTool === 'eraser' ||
    tileMapActiveTool === 'fill' ||
    tileMapActiveTool === 'line' ||
    tileMapActiveTool === 'rectangle' ||
    tileMapActiveTool === 'eyedropper'
  );

  // Check if hand or zoom tool is active
  const isHandTool = activeTool.category === 'hand' || activeTool.category === 'pan';
  const isZoomTool = activeTool.category === 'zoom';
  const zoomMode = activeTool.zoomMode ?? 'in';

  // Get zoom function from canvas store
  const zoom = useCanvasStore(state => state.zoom);

  // Canvas pointer handlers
  const handleCanvasPointerDown = useCallback((e: React.PointerEvent) => {
    if (!navHook.isCanvasBackground(e)) return;

    // Right click = marquee selection in edit mode
    if (e.button === 2 && mode === 'edit') {
      if (!(e.shiftKey || e.ctrlKey || e.metaKey)) {
        setSelectedIds(new Set());
        stickerHook.selectSticker(null);
        deselectEntities();
      }
      navHook.marqueeStartRef.current = { x: e.clientX, y: e.clientY };
      navHook.setIsMarqueeSelecting(true);
      navHook.setMarqueeRect({ x: e.clientX, y: e.clientY, width: 0, height: 0 });
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      e.preventDefault();
      return;
    }

    // Left click with creation tool or active tilemap tool = don't pan, wait for click
    // When the user has a tile/entity selected for placement, suppress navigation
    // to prevent panning when they intend to place content
    if (e.button === 0 && mode === 'edit' && (isCreationTool || hasTileMapPlacementTool)) {
      isToolClickRef.current = true;
      toolClickPosRef.current = { x: e.clientX, y: e.clientY };
      // Don't prevent default or start panning - let the click event fire
      return;
    }

    // Zoom tool click - zoom in or out centered on click position
    if (e.button === 0 && isZoomTool) {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const centerX = e.clientX - rect.left;
        const centerY = e.clientY - rect.top;
        // Alt key reverses zoom direction (industry standard)
        const actualMode = e.altKey ? (zoomMode === 'in' ? 'out' : 'in') : zoomMode;
        const factor = actualMode === 'in' ? 1.5 : 0.667;
        zoom(factor, centerX, centerY);
      }
      e.preventDefault();
      return;
    }

    // Hand tool or left click = panning (only when not using creation tool)
    if (e.button === 0) {
      navHook.setIsPanning(true);
      navHook.panStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: viewport.panX,
        panY: viewport.panY,
      };
      // Track start position to detect actual pan movement
      pointerStartPosRef.current = { x: e.clientX, y: e.clientY };
      didActuallyPanRef.current = false;
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      e.preventDefault();
    }
  }, [navHook, mode, stickerHook, viewport, setSelectedIds, deselectEntities, isCreationTool, hasTileMapPlacementTool, isZoomTool, zoomMode, zoom, containerRef]);

  const handleCanvasPointerMove = useCallback((e: React.PointerEvent) => {
    // If we started a tool click but user is dragging, convert to pan
    if (isToolClickRef.current && toolClickPosRef.current) {
      const dx = Math.abs(e.clientX - toolClickPosRef.current.x);
      const dy = Math.abs(e.clientY - toolClickPosRef.current.y);
      // If moved more than 5px, cancel tool click and start panning
      if (dx > 5 || dy > 5) {
        isToolClickRef.current = false;
        navHook.setIsPanning(true);
        navHook.panStartRef.current = {
          x: toolClickPosRef.current.x,
          y: toolClickPosRef.current.y,
          panX: viewport.panX,
          panY: viewport.panY,
        };
        toolClickPosRef.current = null;
      }
    }

    // Marquee selection
    if (navHook.isMarqueeSelecting && navHook.marqueeStartRef.current) {
      const containerRect = containerRef.current?.getBoundingClientRect();
      if (!containerRect) return;

      const { x: startX, y: startY } = navHook.marqueeStartRef.current;
      const currentX = e.clientX;
      const currentY = e.clientY;

      navHook.setMarqueeRect({
        x: Math.min(startX, currentX),
        y: Math.min(startY, currentY),
        width: Math.abs(currentX - startX),
        height: Math.abs(currentY - startY),
      });

      // Convert to canvas coordinates and select intersecting widgets
      const startCanvasX = (startX - containerRect.left - viewport.panX) / viewport.zoom;
      const startCanvasY = (startY - containerRect.top - viewport.panY) / viewport.zoom;
      const currentCanvasX = (currentX - containerRect.left - viewport.panX) / viewport.zoom;
      const currentCanvasY = (currentY - containerRect.top - viewport.panY) / viewport.zoom;

      const box = {
        x: Math.min(startCanvasX, currentCanvasX),
        y: Math.min(startCanvasY, currentCanvasY),
        width: Math.abs(currentCanvasX - startCanvasX),
        height: Math.abs(currentCanvasY - startCanvasY),
      };

      const intersecting = widgets.filter(w => {
        if (w.locked) return false;
        // Use effective layout for hit testing in current viewport mode
        const layout = getWidgetLayout(w, viewportMode);
        if (!layout.visible) return false;
        return !(layout.position.x > box.x + box.width || layout.position.x + layout.width < box.x ||
          layout.position.y > box.y + box.height || layout.position.y + layout.height < box.y);
      });

      const hasSelectionModifier = e.shiftKey || e.ctrlKey || e.metaKey;

      if (hasSelectionModifier) {
        setSelectedIds(prev => {
          const next = new Set(prev);
          intersecting.forEach(w => next.add(w.id));
          return next;
        });
      } else {
        setSelectedIds(new Set(intersecting.map(w => w.id)));
      }

      const intersectingEntities = canvasEntities.filter((entity) => {
        if (entity.locked || entity.visible === false) return false;
        return !(entity.x > box.x + box.width || entity.x + entity.width < box.x ||
          entity.y > box.y + box.height || entity.y + entity.height < box.y);
      });

      const intersectingEntityIds = intersectingEntities.map((entity) => entity.id);

      if (hasSelectionModifier) {
        if (intersectingEntityIds.length > 0) {
          selectEntities(intersectingEntityIds, false);
        }
      } else if (intersectingEntityIds.length > 0) {
        selectEntities(intersectingEntityIds, true);
      } else {
        deselectEntities();
      }
      return;
    }

    // Panning
    if (!navHook.isPanning || !navHook.panStartRef.current) return;
    const deltaX = e.clientX - navHook.panStartRef.current.x;
    const deltaY = e.clientY - navHook.panStartRef.current.y;

    // Track if actual movement occurred (threshold of 3px)
    if (pointerStartPosRef.current) {
      const moveDist = Math.abs(deltaX) + Math.abs(deltaY);
      if (moveDist > 3) {
        didActuallyPanRef.current = true;
      }
    }

    setViewport({
      panX: navHook.panStartRef.current.panX + deltaX,
      panY: navHook.panStartRef.current.panY + deltaY,
    });
  }, [
    navHook,
    viewport,
    widgets,
    canvasEntities,
    selectEntities,
    deselectEntities,
    viewportMode,
    setSelectedIds,
    setViewport,
    containerRef,
  ]);

  const handleCanvasPointerUp = useCallback((e: React.PointerEvent) => {
    // Reset tool click tracking
    if (isToolClickRef.current) {
      isToolClickRef.current = false;
      toolClickPosRef.current = null;
      // Don't return - let click event fire naturally
    }

    if (navHook.isMarqueeSelecting) {
      navHook.setIsMarqueeSelecting(false);
      navHook.marqueeStartRef.current = null;
      navHook.setMarqueeRect(null);
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
      return;
    }
    if (!navHook.isPanning) return;
    navHook.setIsPanning(false);
    navHook.panStartRef.current = null;
    // Reset pointer start tracking (but keep didActuallyPanRef for click handler)
    pointerStartPosRef.current = null;
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
  }, [navHook]);

  // Canvas click handler
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const isBackground = navHook.isCanvasBackground(e);
    const isContainer = target.dataset.canvasContainer !== undefined;
    const isResizeHandle = target.dataset.canvasResizeHandle !== undefined;

    if (isCanvasResizeMode && !isResizeHandle) {
      setIsCanvasResizeMode(false);
    }

    // Only deselect if we didn't actually pan (using movement tracking instead of isPanning flag)
    // This fixes the bug where deselection was blocked after panning because isPanning doesn't reset in time
    const wasPanning = didActuallyPanRef.current;
    didActuallyPanRef.current = false; // Reset for next interaction

    if (!wasPanning && (isBackground || isContainer)) {
      setSelectedIds(new Set());
      stickerHook.selectSticker(null);
      deselectEntities();
    }

    // Emit canvas click event
    if (isBackground && eventBus && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      const canvasX = (screenX - viewport.panX) / viewport.zoom;
      const canvasY = (screenY - viewport.panY) / viewport.zoom;

      if (canvasX >= 0 && canvasX <= dragResizeHook.canvasSize.width &&
        canvasY >= 0 && canvasY <= dragResizeHook.canvasSize.height) {
        eventBus.emit({
          type: 'canvas.click',
          scope: 'canvas',
          payload: {
            x: screenX,
            y: screenY,
            canvasX: Math.round(canvasX),
            canvasY: Math.round(canvasY),
            button: e.button,
            shiftKey: e.shiftKey,
            ctrlKey: e.ctrlKey,
            altKey: e.altKey,
            sourceCanvasId: canvasId,
          },
          timestamp: Date.now(),
        });
      }
    }
  }, [isCanvasResizeMode, navHook.isPanning, stickerHook, eventBus, viewport, dragResizeHook.canvasSize, canvasId, setSelectedIds, setIsCanvasResizeMode, containerRef]);

  return {
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasClick,
  };
}

/**
 * StickerNest - useGraphInteraction Hook
 * Handles pan, zoom, selection, and node dragging in the graph view
 */

import { useState, useCallback, useRef, useEffect } from 'react';

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface DragState {
  isDragging: boolean;
  nodeId: string | null;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
}

export interface SelectionState {
  selectedNodes: Set<string>;
  hoveredNode: string | null;
}

export interface UseGraphInteractionOptions {
  minZoom?: number;
  maxZoom?: number;
  zoomStep?: number;
  onNodeSelect?: (nodeId: string) => void;
  onNodeDrag?: (nodeId: string, x: number, y: number) => void;
  onNodeDragEnd?: (nodeId: string, x: number, y: number) => void;
}

export interface UseGraphInteractionReturn {
  viewport: ViewportState;
  selection: SelectionState;
  dragState: DragState;

  // Viewport controls
  setViewport: (viewport: ViewportState) => void;
  pan: (deltaX: number, deltaY: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomTo: (zoom: number) => void;
  resetView: () => void;
  fitToContent: (contentWidth: number, contentHeight: number, containerWidth: number, containerHeight: number) => void;

  // Selection controls
  selectNode: (nodeId: string, addToSelection?: boolean) => void;
  deselectNode: (nodeId: string) => void;
  clearSelection: () => void;
  setHoveredNode: (nodeId: string | null) => void;

  // Drag controls
  startNodeDrag: (nodeId: string, clientX: number, clientY: number, nodeX: number, nodeY: number) => void;
  updateNodeDrag: (clientX: number, clientY: number) => { x: number; y: number } | null;
  endNodeDrag: () => void;

  // Pan controls
  startPan: (clientX: number, clientY: number) => void;
  updatePan: (clientX: number, clientY: number) => void;
  endPan: () => void;
  isPanning: boolean;

  // Event handlers for container
  handleWheel: (e: React.WheelEvent) => void;
  handleMouseDown: (e: React.MouseEvent) => void;
  handleMouseMove: (e: React.MouseEvent) => void;
  handleMouseUp: (e: React.MouseEvent) => void;
}

const DEFAULT_OPTIONS = {
  minZoom: 0.25,
  maxZoom: 2,
  zoomStep: 0.1,
};

export function useGraphInteraction(options: UseGraphInteractionOptions = {}): UseGraphInteractionReturn {
  const {
    minZoom = DEFAULT_OPTIONS.minZoom,
    maxZoom = DEFAULT_OPTIONS.maxZoom,
    zoomStep = DEFAULT_OPTIONS.zoomStep,
    onNodeSelect,
    onNodeDrag,
    onNodeDragEnd,
  } = options;

  const [viewport, setViewport] = useState<ViewportState>({ x: 0, y: 0, zoom: 1 });
  const [selection, setSelection] = useState<SelectionState>({
    selectedNodes: new Set(),
    hoveredNode: null
  });
  const [dragState, setDragState] = useState<DragState>({
    isDragging: false,
    nodeId: null,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
  });
  const [isPanning, setIsPanning] = useState(false);
  const panStart = useRef({ x: 0, y: 0, viewportX: 0, viewportY: 0 });

  // Viewport controls
  const pan = useCallback((deltaX: number, deltaY: number) => {
    setViewport(prev => ({
      ...prev,
      x: prev.x + deltaX,
      y: prev.y + deltaY,
    }));
  }, []);

  const zoomIn = useCallback(() => {
    setViewport(prev => ({
      ...prev,
      zoom: Math.min(maxZoom, prev.zoom + zoomStep),
    }));
  }, [maxZoom, zoomStep]);

  const zoomOut = useCallback(() => {
    setViewport(prev => ({
      ...prev,
      zoom: Math.max(minZoom, prev.zoom - zoomStep),
    }));
  }, [minZoom, zoomStep]);

  const zoomTo = useCallback((zoom: number) => {
    setViewport(prev => ({
      ...prev,
      zoom: Math.max(minZoom, Math.min(maxZoom, zoom)),
    }));
  }, [minZoom, maxZoom]);

  const resetView = useCallback(() => {
    setViewport({ x: 0, y: 0, zoom: 1 });
  }, []);

  const fitToContent = useCallback((
    contentWidth: number,
    contentHeight: number,
    containerWidth: number,
    containerHeight: number
  ) => {
    const scaleX = containerWidth / contentWidth;
    const scaleY = containerHeight / contentHeight;
    const zoom = Math.max(minZoom, Math.min(maxZoom, Math.min(scaleX, scaleY) * 0.9));

    setViewport({
      x: (containerWidth - contentWidth * zoom) / 2,
      y: (containerHeight - contentHeight * zoom) / 2,
      zoom,
    });
  }, [minZoom, maxZoom]);

  // Selection controls
  const selectNode = useCallback((nodeId: string, addToSelection = false) => {
    setSelection(prev => {
      const newSelected = addToSelection ? new Set(prev.selectedNodes) : new Set<string>();
      newSelected.add(nodeId);
      return { ...prev, selectedNodes: newSelected };
    });
    onNodeSelect?.(nodeId);
  }, [onNodeSelect]);

  const deselectNode = useCallback((nodeId: string) => {
    setSelection(prev => {
      const newSelected = new Set(prev.selectedNodes);
      newSelected.delete(nodeId);
      return { ...prev, selectedNodes: newSelected };
    });
  }, []);

  const clearSelection = useCallback(() => {
    setSelection(prev => ({ ...prev, selectedNodes: new Set() }));
  }, []);

  const setHoveredNode = useCallback((nodeId: string | null) => {
    setSelection(prev => ({ ...prev, hoveredNode: nodeId }));
  }, []);

  // Drag controls
  const startNodeDrag = useCallback((
    nodeId: string,
    clientX: number,
    clientY: number,
    nodeX: number,
    nodeY: number
  ) => {
    setDragState({
      isDragging: true,
      nodeId,
      startX: clientX,
      startY: clientY,
      offsetX: nodeX,
      offsetY: nodeY,
    });
  }, []);

  const updateNodeDrag = useCallback((clientX: number, clientY: number) => {
    if (!dragState.isDragging || !dragState.nodeId) return null;

    const deltaX = (clientX - dragState.startX) / viewport.zoom;
    const deltaY = (clientY - dragState.startY) / viewport.zoom;

    const newX = dragState.offsetX + deltaX;
    const newY = dragState.offsetY + deltaY;

    onNodeDrag?.(dragState.nodeId, newX, newY);

    return { x: newX, y: newY };
  }, [dragState, viewport.zoom, onNodeDrag]);

  const endNodeDrag = useCallback(() => {
    if (dragState.isDragging && dragState.nodeId) {
      onNodeDragEnd?.(dragState.nodeId, dragState.offsetX, dragState.offsetY);
    }
    setDragState({
      isDragging: false,
      nodeId: null,
      startX: 0,
      startY: 0,
      offsetX: 0,
      offsetY: 0,
    });
  }, [dragState, onNodeDragEnd]);

  // Pan controls
  const startPan = useCallback((clientX: number, clientY: number) => {
    setIsPanning(true);
    panStart.current = {
      x: clientX,
      y: clientY,
      viewportX: viewport.x,
      viewportY: viewport.y
    };
  }, [viewport.x, viewport.y]);

  const updatePan = useCallback((clientX: number, clientY: number) => {
    if (!isPanning) return;

    const deltaX = clientX - panStart.current.x;
    const deltaY = clientY - panStart.current.y;

    setViewport(prev => ({
      ...prev,
      x: panStart.current.viewportX + deltaX,
      y: panStart.current.viewportY + deltaY,
    }));
  }, [isPanning]);

  const endPan = useCallback(() => {
    setIsPanning(false);
  }, []);

  // Event handlers
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();

    if (e.ctrlKey || e.metaKey) {
      // Zoom
      const delta = e.deltaY > 0 ? -zoomStep : zoomStep;
      setViewport(prev => ({
        ...prev,
        zoom: Math.max(minZoom, Math.min(maxZoom, prev.zoom + delta)),
      }));
    } else {
      // Pan
      setViewport(prev => ({
        ...prev,
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY,
      }));
    }
  }, [minZoom, maxZoom, zoomStep]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Middle mouse button or space+click for panning
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      e.preventDefault();
      startPan(e.clientX, e.clientY);
    }
  }, [startPan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      updatePan(e.clientX, e.clientY);
    } else if (dragState.isDragging) {
      updateNodeDrag(e.clientX, e.clientY);
    }
  }, [isPanning, dragState.isDragging, updatePan, updateNodeDrag]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      endPan();
    }
    if (dragState.isDragging) {
      endNodeDrag();
    }
  }, [isPanning, dragState.isDragging, endPan, endNodeDrag]);

  return {
    viewport,
    selection,
    dragState,
    setViewport,
    pan,
    zoomIn,
    zoomOut,
    zoomTo,
    resetView,
    fitToContent,
    selectNode,
    deselectNode,
    clearSelection,
    setHoveredNode,
    startNodeDrag,
    updateNodeDrag,
    endNodeDrag,
    startPan,
    updatePan,
    endPan,
    isPanning,
    handleWheel,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
  };
}

export default useGraphInteraction;

/**
 * StickerNest v2 - MainCanvas
 *
 * The unified, optimized canvas component combining the best of Canvas2 navigation
 * with editor capabilities. Full gesture support for mobile and desktop.
 *
 * Mode Behavior:
 * - 'view': Read-only interaction with widgets (click behaviors work)
 * - 'edit': Full editing - drag, resize, select stickers/widgets, open properties
 * - 'preview': Same as view but indicates preview context
 *
 * @see ./mainCanvas/types.ts for type definitions
 * @see ./mainCanvas/helpers.ts for helper functions
 * @see ./mainCanvas/useCanvasPointerEvents.ts for pointer event handling
 */

import React, {
  useRef,
  useState,
  useCallback,
  useEffect,
  useMemo,
  memo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { useCanvasGestures } from '../hooks/useCanvasGestures';
import { useViewportIsolation } from '../hooks/useViewportIsolation';
import { useCanvasController } from '../hooks/useCanvasController';
import { useCanvasEntityEvents } from '../hooks/useCanvasEntityEvents';
import { useToolCanvasInteraction } from '../hooks/useToolCanvasInteraction';
import { useDesignToolEvents } from '../hooks/useDesignToolEvents';
import { WidgetWrapper, CanvasControlsLayout, CanvasNavigator, Minimap, CanvasMaskOverlay } from './components';
import { useSafeArea, useViewport } from '../hooks/useResponsive';
import { StickerFrame } from '../components/StickerFrame';
import { StickerPropertiesPanel } from '../components/StickerPropertiesPanel';
import { CanvasEntityLayer } from '../components/editor/CanvasEntityLayer';
import { useCanvasEntitiesMap, useCanvasEntityStore } from '../state/useCanvasEntityStore';
import { DEFAULT_CANVAS_SETTINGS, type WidgetInstance } from '../types/domain';
import {
  useViewportModeStore,
  useInitializeViewportForDevice,
} from '../state/useViewportModeStore';
import { useDeviceCanvas, useContainerDimensions } from '../hooks/useDeviceCanvas';
import {
  useMainCanvasWidgets,
  useMainCanvasStickers,
  useMainCanvasNavigation,
  useMainCanvasDragResize,
  useCanvasKeyboardShortcuts,
  useCanvasPresence,
} from './hooks';
import { ConnectedRemoteCursors } from '../components/canvas/RemoteCursors';
import { useAuth } from '../contexts/AuthContext';
import { CanvasBackground } from './components/CanvasBackground';
import { CanvasResizeHandles } from './components/CanvasResizeHandles';
import { MarqueeSelection } from './components/MarqueeSelection';
import { CanvasEmptyState } from './components/CanvasEmptyState';
import { fitCanvasToView } from './utils/navigationHelpers';
import { useBorderSettings } from '../state/useCanvasAppearanceStore';
import { useCanvasUndoRedo } from '../hooks/useCanvasUndoRedo';
import { useCanvasHistoryTracking } from '../hooks/useCanvasHistoryTracking';
import { useCanvasWidgetBridge } from '../hooks/useCanvasWidgetBridge';

// Import from modular structure
import {
  type CanvasMode,
  type CanvasProperties,
  type MainCanvasProps,
  type MainCanvasRef,
  DEFAULT_PROPERTIES,
  applyViewportLayout,
  useCanvasPointerEvents,
} from './mainCanvasUtils';

// Re-export types for external use
export type { CanvasMode, CanvasProperties, MainCanvasProps, MainCanvasRef };

// ============================================================================
// CANVAS COMPONENT
// ============================================================================

export const MainCanvas = memo(forwardRef<MainCanvasRef, MainCanvasProps>(function MainCanvas(
  {
    canvasId,
    canvasSlug,
    mode: initialMode = 'view',
    width = 1920,
    height = 1080,
    renderWidget,
    onCanvasPropertiesChange,
    onWidgetAdd,
    onWidgetRemove,
    onModeChange,
    externalWidgetManifests,
    eventBus = null,
    children,
    onDockWidget,
    className = '',
    showModeToggle = true,
    showZoomControls = true,
    showMinimap = true,
    showNavigator = true,
    autoSaveInterval = 30000,
    accentColor = '#8b5cf6',
    showModeHint = true,
    backgroundStyle,
    constrainToCanvas = false,
    initialWidgets,
    onSelectionChange,
    onCanvasResize,
  },
  ref
) {
  // Refs
  const containerRef = useRef<HTMLDivElement>(null);

  // Auth context for presence
  const { user, isAuthenticated } = useAuth();

  // Local state
  const [internalMode, setInternalMode] = useState<CanvasMode>(initialMode);
  const mode = initialMode;
  const setMode = setInternalMode;
  const [properties, setProperties] = useState<CanvasProperties>(DEFAULT_PROPERTIES);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Initialize viewport mode for current device (auto-switches to mobile on mobile devices)
  useInitializeViewportForDevice();

  // Get viewport info early (needed for dimension calculations)
  const { isMobile } = useViewport();

  // Viewport mode for responsive layouts (mobile vs web)
  const viewportMode = useViewportModeStore((state) => state.activeMode);
  const mobileWidth = useViewportModeStore((state) => state.mobileWidth);
  const mobileHeight = useViewportModeStore((state) => state.mobileHeight);

  // Get device-native canvas dimensions (for mobile devices)
  const deviceCanvas = useDeviceCanvas({
    defaultWidth: width,
    defaultHeight: height,
  });

  // Get container dimensions with proper measurement (for fit-to-view)
  const containerDimensions = useContainerDimensions(containerRef);

  // Compute effective canvas dimensions based on viewport mode and device
  // On mobile DEVICES (not just mobile mode), use device-native dimensions
  // On desktop in mobile MODE (for preview), use the configured mobile dimensions
  const effectiveWidth = isMobile
    ? deviceCanvas.width // Mobile device: use actual screen width
    : viewportMode === 'mobile'
      ? mobileWidth // Desktop in mobile preview mode
      : width; // Desktop in web mode

  const effectiveHeight = isMobile
    ? deviceCanvas.height // Mobile device: use actual screen height
    : viewportMode === 'mobile'
      ? mobileHeight // Desktop in mobile preview mode
      : height; // Desktop in web mode

  // Notify parent of selection changes
  useEffect(() => {
    onSelectionChange?.(Array.from(selectedIds));
  }, [selectedIds, onSelectionChange]);
  const [isCanvasResizeMode, setIsCanvasResizeMode] = useState(false);

  // Canvas controller for widget-driven property changes
  const canvasController = useCanvasController({
    eventBus,
    canvasId,
    initialBackground: { type: 'color', color: properties.background },
  });

  // Wire canvas events to entity creation (text, shapes, images from tool widgets)
  useCanvasEntityEvents({
    eventBus,
    canvasId,
    enabled: mode === 'edit',
  });

  // Canvas Widget Bridge - makes canvas behave like a widget for pipeline inputs
  // This enables widgets to communicate with canvas entities (e.g., text styling widgets)
  useCanvasWidgetBridge({
    eventBus,
    canvasId,
    enabled: !!eventBus,
    debug: true, // Enable debug logging temporarily to verify it's working
  });

  // Tool-canvas interaction for creating shapes/text/images from toolbar
  // Create a dummy eventBus for when none is provided (hooks must be called unconditionally)
  const dummyEventBusRef = useRef({ emit: () => { }, on: () => () => {}, off: () => { } } as any);
  const toolInteraction = useToolCanvasInteraction({
    eventBus: eventBus || dummyEventBusRef.current,
    canvasId,
    enabled: mode === 'edit' && !!eventBus,
  });

  // Design tool events - handles canvas:add-text, canvas:add-shape, etc.
  // Note: runtime is null here since MainCanvas doesn't use CanvasRuntime
  useDesignToolEvents({
    eventBus: eventBus || dummyEventBusRef.current,
    runtime: null,
    canvasId,
    enabled: mode === 'edit' && !!eventBus,
  });

  // Listen for canvas.click events and create entities based on active tool
  useEffect(() => {
    if (!eventBus || mode !== 'edit') return;

    const { activeTool, createTextAtPosition, createShapeAtPosition, createButtonAtPosition, openImagePicker } = toolInteraction;

    const handleCanvasClick = (event: any) => {
      if (event.type !== 'canvas.click') return;
      const { canvasX, canvasY } = event.payload;

      switch (activeTool.category) {
        case 'text':
          createTextAtPosition(canvasX, canvasY);
          break;
        case 'shape':
          if (activeTool.shapeType) {
            createShapeAtPosition(canvasX, canvasY, activeTool.shapeType);
          }
          break;
        case 'image':
          openImagePicker(canvasX, canvasY);
          break;
        case 'button':
          createButtonAtPosition(canvasX, canvasY);
          break;
        // 'select' and other categories don't create anything
      }
    };

    const unsubscribe = eventBus.on('*', handleCanvasClick);
    return unsubscribe;
  }, [eventBus, mode, toolInteraction]);

  // Viewport isolation
  useViewportIsolation({
    enabled: true,
    preventPullToRefresh: true,
    preventPageZoom: true,
  });

  // Border settings for mask overlay
  const borderSettings = useBorderSettings();

  // Undo/Redo system
  const { undo, redo } = useCanvasUndoRedo();
  useCanvasHistoryTracking(true);

  // Canvas gestures
  const gestures = useCanvasGestures(containerRef, {
    settings: DEFAULT_CANVAS_SETTINGS,
    enabled: true,
    mode: mode === 'preview' ? 'view' : mode,
    canvasBounds: { width: effectiveWidth, height: effectiveHeight },
  });

  // Widget management hook
  const widgetHook = useMainCanvasWidgets({
    canvasId,
    initialWidgets,
    autoSaveInterval,
    onWidgetAdd,
    onWidgetRemove,
    eventBus,
  });

  // Sync widgets with hook state
  const [widgets, setWidgets] = useState<WidgetInstance[]>([]);
  // Keep a ref for synchronous access (avoids stale closure in getWidgets)
  const widgetsRef = useRef<WidgetInstance[]>(widgetHook.widgets);
  widgetsRef.current = widgetHook.widgets; // Update synchronously every render
  useEffect(() => {
    setWidgets(widgetHook.widgets);
  }, [widgetHook.widgets]);

  // Drag/resize hook
  const dragResizeHook = useMainCanvasDragResize({
    widgets,
    setWidgets: widgetHook.setWidgets,
    selectedIds,
    viewport: gestures.viewport,
    properties,
    mode,
    isCanvasResizeMode,
    setIsCanvasResizeMode,
    deselectAll: () => setSelectedIds(new Set()),
    selectSticker: () => { },
    setHasUnsavedChanges,
    initialWidth: effectiveWidth,
    initialHeight: effectiveHeight,
    onCanvasResize,
    viewportMode,
  });

  // Initialize/update canvas size when dimensions or viewport mode changes
  useEffect(() => {
    dragResizeHook.initCanvasSize(effectiveWidth, effectiveHeight);
  }, [effectiveWidth, effectiveHeight, viewportMode]);

  // Track if initial fit has been performed (per-device-type)
  const initialFitDoneRef = useRef(false);
  const lastIsMobileRef = useRef<boolean | null>(null);

  // Reset fit tracking when switching between mobile/desktop
  if (lastIsMobileRef.current !== null && lastIsMobileRef.current !== isMobile) {
    initialFitDoneRef.current = false;
  }
  lastIsMobileRef.current = isMobile;

  // Store setViewport in a ref to avoid dependency issues
  const setViewportRef = useRef(gestures.setViewport);
  setViewportRef.current = gestures.setViewport;

  // Auto-fit canvas to view on mobile (runs once after container is measured)
  useEffect(() => {
    // Only run on mobile devices
    if (!isMobile) return;
    // Skip if already fitted
    if (initialFitDoneRef.current) return;

    const container = containerRef.current;
    if (!container) return;

    // Use the canvas size from the hook (which uses effectiveWidth/Height)
    const canvasWidth = dragResizeHook.canvasSize.width;
    const canvasHeight = dragResizeHook.canvasSize.height;

    // Skip if canvas size isn't initialized yet
    if (canvasWidth < 100 || canvasHeight < 100) return;

    let retryCount = 0;
    const maxRetries = 10;
    let cancelled = false;
    let pendingTimeout: ReturnType<typeof setTimeout> | null = null;
    let pendingRaf: number | null = null;

    // Wait for container to have valid dimensions
    const attemptFit = (): boolean => {
      if (cancelled) return true; // Pretend success to stop retries

      const rect = container.getBoundingClientRect();

      // Use container dimensions if valid, otherwise fallback to window dimensions
      // minus estimated toolbar/header heights
      let containerWidth = rect.width;
      let containerHeight = rect.height;

      // Fallback to window dimensions if container not measured
      if (containerWidth < 100 || containerHeight < 100) {
        containerWidth = window.innerWidth;
        containerHeight = window.innerHeight - 150; // Subtract header/toolbar estimate
      }

      // Still invalid? Try again later
      if (containerWidth < 100 || containerHeight < 100) {
        return false;
      }

      // Calculate fit: scale canvas to fit container with padding
      const padding = 16;
      const availableWidth = containerWidth - padding * 2;
      const availableHeight = containerHeight - padding * 2;

      // Calculate zoom to fit canvas in container
      const scaleX = availableWidth / canvasWidth;
      const scaleY = availableHeight / canvasHeight;
      const zoom = Math.min(scaleX, scaleY, 1); // Don't zoom beyond 100%

      // Calculate pan to center canvas
      const scaledWidth = canvasWidth * zoom;
      const scaledHeight = canvasHeight * zoom;
      const panX = (containerWidth - scaledWidth) / 2;
      const panY = (containerHeight - scaledHeight) / 2;

      setViewportRef.current({ zoom, panX, panY });
      initialFitDoneRef.current = true;
      return true;
    };

    // Retry loop with increasing delays
    const scheduleRetry = () => {
      if (cancelled) return;

      if (retryCount >= maxRetries) {
        // Last resort: just center with zoom 1
        const fallbackPanX = Math.max(0, (window.innerWidth - canvasWidth) / 2);
        const fallbackPanY = Math.max(0, (window.innerHeight - 150 - canvasHeight) / 2);
        setViewportRef.current({ zoom: 1, panX: fallbackPanX, panY: fallbackPanY });
        initialFitDoneRef.current = true;
        return;
      }

      retryCount++;
      const delay = retryCount * 50; // 50ms, 100ms, 150ms, etc.

      pendingRaf = requestAnimationFrame(() => {
        if (cancelled) return;
        if (!attemptFit()) {
          pendingTimeout = setTimeout(scheduleRetry, delay);
        }
      });
    };

    // Try immediately
    if (!attemptFit()) {
      scheduleRetry();
    }

    // Cleanup on unmount
    return () => {
      cancelled = true;
      if (pendingTimeout) clearTimeout(pendingTimeout);
      if (pendingRaf) cancelAnimationFrame(pendingRaf);
    };
  }, [isMobile, dragResizeHook.canvasSize.width, dragResizeHook.canvasSize.height]);

  // Sticker hook
  const stickerHook = useMainCanvasStickers({
    canvasId,
    mode,
    externalWidgetManifests,
    addWidget: widgetHook.addWidget,
    setWidgets: widgetHook.setWidgets,
    deselectAll: () => setSelectedIds(new Set()),
    setIsCanvasResizeMode,
    isCanvasResizeMode,
  });

  // Navigation hook
  const navHook = useMainCanvasNavigation({
    containerRef,
    canvasSize: dragResizeHook.canvasSize,
    viewport: gestures.viewport,
    setViewport: gestures.setViewport,
    zoomIn: gestures.zoomIn,
    zoomOut: gestures.zoomOut,
    widgets,
    mode,
    selectedIds,
    selectedStickerId: stickerHook.selectedStickerId,
    isCanvasResizeMode,
    showStickerProperties: stickerHook.showStickerProperties,
    removeWidget: widgetHook.removeWidget,
    saveCanvas: widgetHook.saveCanvas,
    deselectAll: () => setSelectedIds(new Set()),
    selectSticker: stickerHook.selectSticker,
    handleStickerDelete: stickerHook.handleStickerDelete,
    handleCloseStickerProperties: stickerHook.handleCloseStickerProperties,
    setIsCanvasResizeMode,
  });

  const canvasEntitiesMap = useCanvasEntitiesMap();
  const canvasEntities = useMemo(() => Array.from(canvasEntitiesMap.values()), [canvasEntitiesMap]);
  const deselectEntities = useCanvasEntityStore((s) => s.deselectAll);
  const selectEntities = useCanvasEntityStore((s) => s.selectEntities);

  // Presence tracking for collaborative editing
  const {
    remoteCursors,
    remoteSelections,
    updateCursor: updatePresenceCursor,
    updateSelection: updatePresenceSelection,
    collaboratorCount,
  } = useCanvasPresence({
    canvasId: canvasId || '',
    enabled: isAuthenticated && !!canvasId,
    containerRef,
    viewport: gestures.viewport,
  });

  // Update presence selection when selection changes
  useEffect(() => {
    if (isAuthenticated && canvasId) {
      updatePresenceSelection(Array.from(selectedIds));
    }
  }, [selectedIds, isAuthenticated, canvasId, updatePresenceSelection]);

  // Auto-fit and center canvas when viewport mode changes (desktop mode switching)
  // Track the previous viewport mode to detect changes
  const prevViewportModeRef = useRef(viewportMode);
  useEffect(() => {
    // Only run when viewport mode actually changes (not on initial render)
    if (prevViewportModeRef.current === viewportMode) return;
    prevViewportModeRef.current = viewportMode;

    // Wait for container to be measured
    if (!containerDimensions.measured) return;

    const containerSize = {
      width: containerDimensions.width,
      height: containerDimensions.height,
    };

    // For mobile devices with screen-sized canvas, just center
    if (isMobile && Math.abs(effectiveWidth - containerSize.width) < 50) {
      setViewportRef.current({
        zoom: 1,
        panX: (containerSize.width - effectiveWidth) / 2,
        panY: (containerSize.height - effectiveHeight) / 2,
      });
    } else {
      // Fit canvas to view
      const newViewport = fitCanvasToView(
        effectiveWidth,
        effectiveHeight,
        containerSize,
        isMobile ? 16 : 40
      );
      setViewportRef.current(newViewport);
    }
  }, [viewportMode, containerDimensions.measured, containerDimensions.width, containerDimensions.height, effectiveWidth, effectiveHeight, isMobile]);

  // Comprehensive keyboard shortcuts for copy/paste/cut/delete/group/ungroup
  useCanvasKeyboardShortcuts({
    canvasId,
    mode,
    widgets,
    stickers: stickerHook.stickers,
    selectedWidgetIds: selectedIds,
    selectedStickerId: stickerHook.selectedStickerId,
    addWidgets: (newWidgets) => {
      console.log('[MainCanvas] addWidgets called with', newWidgets.length, 'widgets');
      newWidgets.forEach(w => {
        console.log('[MainCanvas] Adding widget:', w.id, w.widgetDefId);
        widgetHook.addWidgetWithId(w);
      });
    },
    removeWidgets: (widgetIds) => {
      console.log('[MainCanvas] removeWidgets called with', widgetIds.length, 'ids');
      widgetIds.forEach(id => widgetHook.removeWidget(id));
    },
    updateWidget: widgetHook.updateWidget,
    addStickers: stickerHook.addStickers,
    removeStickers: stickerHook.removeStickers,
    setSelectedWidgetIds: setSelectedIds,
    setSelectedStickerId: stickerHook.selectSticker,
    viewport: gestures.viewport,
    containerRef,
    enabled: mode === 'edit',
  });

  // Keyboard shortcuts for undo/redo (kept separate for clarity)
  useEffect(() => {
    const handleUndoRedo = (e: KeyboardEvent) => {
      // Only handle when not typing in an input
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      const hasModifier = e.ctrlKey || e.metaKey;

      // Ctrl+Z or Cmd+Z for undo
      if (hasModifier && key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }

      // Ctrl+Y or Cmd+Shift+Z for redo
      if (hasModifier && (key === 'y' || (key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
        return;
      }
    };

    window.addEventListener('keydown', handleUndoRedo);
    return () => window.removeEventListener('keydown', handleUndoRedo);
  }, [undo, redo]);

  // Selection handler
  const handleSelect = useCallback((id: string, additive: boolean) => {
    if (isCanvasResizeMode) setIsCanvasResizeMode(false);
    setSelectedIds(prev => {
      const next = new Set(additive ? prev : []);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }, [isCanvasResizeMode]);

  // Mode change handler
  const handleModeChange = useCallback((newMode: CanvasMode) => {
    setMode(newMode);
    onModeChange?.(newMode);
    if (newMode === 'view' || newMode === 'preview') {
      setSelectedIds(new Set());
      stickerHook.selectSticker(null);
      stickerHook.handleCloseStickerProperties();
    }
  }, [onModeChange, stickerHook]);

  // Canvas pointer event handlers (extracted to hook)
  const {
    handleCanvasPointerDown,
    handleCanvasPointerMove,
    handleCanvasPointerUp,
    handleCanvasClick,
  } = useCanvasPointerEvents({
    containerRef,
    mode,
    viewport: gestures.viewport,
    setViewport: gestures.setViewport,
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
  });

  // Imperative handle
  useImperativeHandle(ref, () => ({
    getProperties: () => properties,
    setProperties: (p) => {
      setProperties(prev => { const next = { ...prev, ...p }; onCanvasPropertiesChange?.(next); return next; });
      setHasUnsavedChanges(true);
    },
    addWidget: widgetHook.addWidget,
    updateWidget: widgetHook.updateWidget,
    removeWidget: widgetHook.removeWidget,
    getWidgets: () => widgetsRef.current,
    getSelectedIds: () => Array.from(selectedIds),
    save: widgetHook.saveCanvas,
    resetViewport: gestures.resetViewport,
    setMode: handleModeChange,
    fitToView: navHook.handleFitToView,
    fitToContent: navHook.handleFitToContent,
    centerCanvas: navHook.handleCenterCanvas,
    zoomTo: navHook.handleZoomTo,
  }), [properties, onCanvasPropertiesChange, widgetHook, widgets, selectedIds, gestures.resetViewport, handleModeChange, navHook]);

  // ============================================================================
  // RENDER
  // ============================================================================

  const { viewport } = gestures;
  const safeArea = useSafeArea();
  const { canvasSize } = dragResizeHook;

  return (
    <div
      ref={containerRef}
      data-canvas-container
      className={`canvas2 ${className}`}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        backgroundColor: 'transparent',
        touchAction: 'none',
        overscrollBehavior: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        cursor: navHook.isPanning ? 'grabbing' : (mode === 'edit' ? toolInteraction.getToolCursor() : 'default'),
      }}
      onClick={handleCanvasClick}
      onPointerDown={handleCanvasPointerDown}
      onPointerMove={(e) => {
        handleCanvasPointerMove(e);
        // Update presence cursor position
        if (isAuthenticated && canvasId) {
          updatePresenceCursor(e.clientX, e.clientY);
        }
      }}
      onPointerUp={handleCanvasPointerUp}
      onPointerLeave={(e) => {
        handleCanvasPointerUp(e);
      }}
      onPointerCancel={handleCanvasPointerUp}
      onDoubleClick={dragResizeHook.handleCanvasDoubleClick}
      onContextMenu={(e) => {
        // Prevent context menu during marquee selection or on canvas background in edit mode
        if (mode === 'edit' && (navHook.isMarqueeSelecting || navHook.isCanvasBackground(e as any))) {
          e.preventDefault();
        }
      }}
    >
      {/* Canvas Background */}
      <CanvasBackground
        canvasId={canvasId}
        viewport={viewport}
        canvasSize={canvasSize}
        properties={properties}
        canvasController={canvasController}
        backgroundStyle={backgroundStyle}
        mode={mode}
        isPanning={navHook.isPanning}
        isCanvasResizeMode={isCanvasResizeMode}
      />

      {/* Canvas Resize Handles */}
      {isCanvasResizeMode && (
        <CanvasResizeHandles
          viewport={viewport}
          canvasSize={canvasSize}
          accentColor={accentColor}
          onResizeStart={dragResizeHook.handleCanvasResizeStart}
          onResizeMove={dragResizeHook.handleCanvasResizeMove}
          onResizeEnd={dragResizeHook.handleCanvasResizeEnd}
        />
      )}

      {/* Widget Transform Container */}
      <div
        data-canvas-transform
        style={{
          position: 'absolute',
          transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
          width: canvasSize.width,
          height: canvasSize.height,
          zIndex: 10,
          pointerEvents: 'auto',
        }}
      >
        {/* Empty State */}
        {widgets.length === 0 && stickerHook.stickers.length === 0 && canvasEntitiesMap.size === 0 && (
          <CanvasEmptyState mode={mode} />
        )}

        {/* Widgets */}
        {widgets.map(widget => {
          // Apply viewport-specific layout (mobile vs web mode)
          const effectiveWidget = applyViewportLayout(widget, viewportMode);

          // Skip rendering if widget is hidden in this viewport mode
          if (!effectiveWidget.visible) return null;

          return (
            <WidgetWrapper
              key={widget.id}
              widget={effectiveWidget}
              isSelected={selectedIds.has(widget.id)}
              isEditMode={mode === 'edit'}
              accentColor={accentColor}
              canvasSlug={canvasSlug}
              onSelect={handleSelect}
              onDragStart={dragResizeHook.handleDragStart}
              onDragMove={dragResizeHook.handleDragMove}
              onDragEnd={dragResizeHook.handleDragEnd}
              onResizeStart={dragResizeHook.handleResizeStart}
              onDelete={widgetHook.removeWidget}
              onUpdateWidget={widgetHook.updateWidget}
              onClose={stickerHook.widgetToStickerMap.has(widget.id) ? stickerHook.handleWidgetClose : undefined}
              onDock={onDockWidget}
            >
              {renderWidget(effectiveWidget)}
            </WidgetWrapper>
          );
        })}

        {/* Stickers */}
        {stickerHook.stickers.map((sticker) => (
          <StickerFrame
            key={sticker.id}
            sticker={sticker}
            isSelected={stickerHook.selectedStickerId === sticker.id}
            isEditMode={mode === 'edit'}
            viewport={viewport}
            onSelect={stickerHook.handleStickerSelect}
            onMove={stickerHook.handleStickerMove}
            onResize={stickerHook.handleStickerResize}
            onRotate={stickerHook.handleStickerRotate}
            onClick={stickerHook.handleStickerClick}
            onDoubleClick={stickerHook.handleStickerDoubleClick}
            onContextMenu={stickerHook.handleStickerContextMenu}
            onDelete={stickerHook.handleStickerDelete}
            onOpenProperties={stickerHook.handleStickerOpenProperties}
            canvasBounds={{ width: canvasSize.width, height: canvasSize.height }}
            gridSnap={properties.snapToGrid}
            gridSize={properties.gridSize}
          />
        ))}

        {/* Canvas Entities */}
        <CanvasEntityLayer
          isEditing={mode === 'edit'}
          zoom={viewport.zoom}
          snapToGrid={properties.snapToGrid}
          gridSize={properties.gridSize}
        />

        {/* Remote Cursors for collaborative editing */}
        {canvasId && remoteCursors.length > 0 && (
          <ConnectedRemoteCursors
            canvasId={canvasId}
            zoom={viewport.zoom}
            showLabels={true}
            showSelections={true}
          />
        )}
      </div>

      {/* Marquee Selection Box */}
      {navHook.isMarqueeSelecting && navHook.marqueeRect && (
        <MarqueeSelection rect={navHook.marqueeRect} accentColor={accentColor} />
      )}

      {/* Canvas Mask Overlay - hides content outside canvas bounds */}
      <CanvasMaskOverlay
        viewport={viewport}
        canvasSize={canvasSize}
        borderRadius={borderSettings.radius}
      />

      {/* Controls */}
      <CanvasControlsLayout
        mode={mode}
        onModeChange={handleModeChange}
        zoom={viewport.zoom}
        onZoomIn={gestures.zoomIn}
        onZoomOut={gestures.zoomOut}
        onZoomReset={gestures.resetViewport}
        hasUnsavedChanges={hasUnsavedChanges}
        showModeToggle={showModeToggle}
        showZoomControls={showZoomControls}
        accentColor={accentColor}
        showModeHint={showModeHint}
      />

      {/* Navigator */}
      {!isMobile && showNavigator && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            right: safeArea.right + 8,
            transform: 'translateY(-50%)',
            zIndex: 100,
          }}
        >
          <CanvasNavigator
            zoom={viewport.zoom}
            onFitToView={navHook.handleFitToView}
            onFitToContent={navHook.handleFitToContent}
            onZoomTo={navHook.handleZoomTo}
            onCenterCanvas={navHook.handleCenterCanvas}
            hasContent={widgets.length > 0}
            accentColor={accentColor}
          />
        </div>
      )}

      {/* Minimap */}
      {!isMobile && showMinimap && (
        <div
          style={{
            position: 'absolute',
            bottom: safeArea.bottom + 60,
            left: safeArea.left + 8,
            zIndex: 99,
          }}
        >
          <Minimap
            canvasWidth={canvasSize.width}
            canvasHeight={canvasSize.height}
            viewportZoom={viewport.zoom}
            viewportPanX={viewport.panX}
            viewportPanY={viewport.panY}
            containerWidth={containerRef.current?.clientWidth || 800}
            containerHeight={containerRef.current?.clientHeight || 600}
            widgets={widgets.map(w => applyViewportLayout(w, viewportMode)).filter(w => w.visible !== false)}
            onNavigate={navHook.handleMinimapNavigate}
            accentColor={accentColor}
          />
        </div>
      )}

      {/* Sticker Properties Panel */}
      {stickerHook.showStickerProperties && stickerHook.editingSticker && (
        <StickerPropertiesPanel
          sticker={stickerHook.editingSticker}
          availableWidgets={stickerHook.availableWidgets}
          onClose={stickerHook.handleCloseStickerProperties}
          onDelete={stickerHook.handleStickerDelete}
        />
      )}

      {/* Children */}
      {children && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 100 }}>
          <div style={{ position: 'relative', width: '100%', height: '100%', pointerEvents: 'none' }}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}));

export default MainCanvas;

// Re-export types for backwards compatibility
export type { MainCanvasProps as Canvas2Props, MainCanvasRef as Canvas2Ref };
export { MainCanvas as Canvas2 };

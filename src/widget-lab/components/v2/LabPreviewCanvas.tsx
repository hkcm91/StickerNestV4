/**
 * StickerNest Widget Lab - Lab Preview Canvas
 *
 * A simplified canvas for the Widget Lab that renders actual widgets
 * in sandboxed iframes. Syncs with the node graph hierarchy and can
 * save widgets to the user's main canvas.
 *
 * This is a "dumbed down" version of MainCanvas focused on:
 * - Rendering widgets from the pipeline hierarchy
 * - Basic pan/zoom navigation
 * - Widget iframe sandboxing
 * - Save-to-canvas functionality
 */

import React, {
  useState,
  useCallback,
  useRef,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import { LabWidgetRenderer, type LabWidgetRendererRef } from './LabWidgetRenderer';
import { EventBus } from '../../../runtime/EventBus';
import type { RuntimeContext } from '../../../runtime/RuntimeContext';
import { getBuiltinWidget } from '../../../widgets/builtin';
import { BuiltinWidgetWrapper } from '../../../components/BuiltinWidgetWrapper';
import { getTransformService } from '../../../services/TransformService';
import type { WidgetInstance, Pipeline } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';
import type { WidgetLabSession } from '../../../types/widgetLabExtended';
import type { Transform2D } from '../../../types/transform';

// =============================================================================
// TYPES
// =============================================================================

export interface LabPreviewCanvasRef {
  /** Get all widgets currently on the canvas */
  getWidgets(): WidgetInstance[];
  /** Save widgets to a target canvas */
  saveToCanvas(targetCanvasId: string): Promise<void>;
  /** Reset viewport to default */
  resetViewport(): void;
  /** Fit all content into view */
  fitToContent(): void;
}

export interface LabPreviewCanvasProps {
  /** Widget Lab session containing pipelines and widgets */
  session: WidgetLabSession;
  /** Map of widget definition IDs to manifests */
  manifests: Map<string, WidgetManifest>;
  /** Widgets created from pipelines, keyed by widget instance ID */
  widgetsMap: Map<string, WidgetInstance> | null;
  /** Currently active pipeline */
  activePipeline?: Pipeline | null;
  /** Selected node IDs from the node graph */
  selectedNodeIds?: Set<string>;
  /** Whether runtime is active (widgets receive events) */
  isRunning?: boolean;
  /** Whether debug mode is enabled */
  debugMode?: boolean;
  /** Canvas dimensions */
  canvasWidth?: number;
  canvasHeight?: number;
  /** Callback when a widget is selected */
  onSelectWidget?: (widgetId: string) => void;
  /** Callback when widget position changes */
  onWidgetMove?: (widgetId: string, position: { x: number; y: number }) => void;
  /** Callback when widget size changes */
  onWidgetResize?: (widgetId: string, size: { width: number; height: number }) => void;
  /** Optional event bus for widget communication */
  eventBus?: EventBus | null;
  /** Runtime context (used for rendering React builtin widgets like main canvas) */
  runtime?: RuntimeContext;
  /** Optional canvas ID filter (defaults to all widgets in map) */
  canvasId?: string;
}

interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const LabPreviewCanvas = forwardRef<LabPreviewCanvasRef, LabPreviewCanvasProps>(
  function LabPreviewCanvas(
    {
      session,
      manifests,
      widgetsMap,
      activePipeline,
      selectedNodeIds = new Set(),
      isRunning = false,
      debugMode = false,
      canvasWidth = 1200,
      canvasHeight = 800,
      onSelectWidget,
      onWidgetMove,
      onWidgetResize,
      eventBus: externalEventBus,
      runtime,
      canvasId,
    },
    ref
  ) {
    // Refs
    const containerRef = useRef<HTMLDivElement>(null);
    const widgetRenderersRef = useRef<Map<string, LabWidgetRendererRef>>(new Map());
    const eventBusRef = useRef<EventBus>(externalEventBus || new EventBus());

    // Viewport state
    const [viewport, setViewport] = useState<Viewport>({
      zoom: 1,
      panX: 50,
      panY: 50,
    });

    // Interaction state
    const [isPanning, setIsPanning] = useState(false);
    const [panStart, setPanStart] = useState({ x: 0, y: 0 });
    const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const [showGrid, setShowGrid] = useState(true);

    // Convert widgetsMap to array for rendering
    const widgets = useMemo(() => {
      const widgetList = widgetsMap ? Array.from(widgetsMap.values()) : [];
      if (!canvasId) return widgetList;
      return widgetList.filter((widget) => widget.canvasId === canvasId);
    }, [widgetsMap, canvasId]);

    const widgetWorldTransforms = useMemo(() => {
      const transformService = getTransformService();
      const transforms = new Map<string, { position: { x: number; y: number }; rotation: number }>();

      widgets.forEach((widget) => {
        const world = transformService.getWorldTransform(widget.id) as Transform2D | null;
        transforms.set(widget.id, {
          position: world?.position ?? widget.position,
          rotation: world?.rotation ?? (widget.rotation || 0),
        });
      });

      return transforms;
    }, [widgets]);

    // ==========================================================================
    // VIEWPORT HANDLERS
    // ==========================================================================

    const handleWheel = useCallback((e: React.WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        setViewport((prev) => ({
          ...prev,
          zoom: Math.max(0.25, Math.min(2, prev.zoom + delta)),
        }));
      } else {
        // Pan with scroll
        setViewport((prev) => ({
          ...prev,
          panX: prev.panX - e.deltaX * 0.5,
          panY: prev.panY - e.deltaY * 0.5,
        }));
      }
    }, []);

    const handleMouseDown = useCallback(
      (e: React.MouseEvent) => {
        // Middle click or space+click or alt+click to pan
        if (e.button === 1 || (e.button === 0 && e.altKey)) {
          setIsPanning(true);
          setPanStart({ x: e.clientX - viewport.panX, y: e.clientY - viewport.panY });
          e.preventDefault();
        }
      },
      [viewport.panX, viewport.panY]
    );

    const handleMouseMove = useCallback(
      (e: React.MouseEvent) => {
        if (isPanning) {
          setViewport((prev) => ({
            ...prev,
            panX: e.clientX - panStart.x,
            panY: e.clientY - panStart.y,
          }));
        } else if (draggedWidgetId && onWidgetMove) {
          const rect = containerRef.current?.getBoundingClientRect();
          if (rect) {
            const x = (e.clientX - rect.left - viewport.panX) / viewport.zoom - dragOffset.x;
            const y = (e.clientY - rect.top - viewport.panY) / viewport.zoom - dragOffset.y;
            onWidgetMove(draggedWidgetId, { x: Math.round(x), y: Math.round(y) });
          }
        }
      },
      [isPanning, panStart, draggedWidgetId, viewport, dragOffset, onWidgetMove]
    );

    const handleMouseUp = useCallback(() => {
      setIsPanning(false);
      setDraggedWidgetId(null);
    }, []);

    // ==========================================================================
    // WIDGET INTERACTION HANDLERS
    // ==========================================================================

    const handleWidgetMouseDown = useCallback(
      (e: React.MouseEvent, widget: WidgetInstance) => {
        e.stopPropagation();
        if (e.button === 0 && !e.altKey) {
          // Start drag
          const target = e.currentTarget as HTMLElement;
          const rect = target.getBoundingClientRect();
          setDragOffset({
            x: (e.clientX - rect.left) / viewport.zoom,
            y: (e.clientY - rect.top) / viewport.zoom,
          });
          setDraggedWidgetId(widget.id);
          onSelectWidget?.(widget.id);
        }
      },
      [viewport.zoom, onSelectWidget]
    );

    const handleCanvasClick = useCallback(
      (e: React.MouseEvent) => {
        // Deselect when clicking canvas background
        if (e.target === e.currentTarget) {
          onSelectWidget?.('');
        }
      },
      [onSelectWidget]
    );

    // ==========================================================================
    // ZOOM CONTROLS
    // ==========================================================================

    const handleZoomIn = useCallback(() => {
      setViewport((prev) => ({ ...prev, zoom: Math.min(2, prev.zoom + 0.25) }));
    }, []);

    const handleZoomOut = useCallback(() => {
      setViewport((prev) => ({ ...prev, zoom: Math.max(0.25, prev.zoom - 0.25) }));
    }, []);

    const handleResetViewport = useCallback(() => {
      setViewport({ zoom: 1, panX: 50, panY: 50 });
    }, []);

    const handleFitToContent = useCallback(() => {
      if (widgets.length === 0) {
        handleResetViewport();
        return;
      }

      const container = containerRef.current;
      if (!container) return;

      // Calculate bounding box of all widgets
      let minX = Infinity,
        minY = Infinity,
        maxX = -Infinity,
        maxY = -Infinity;
      widgets.forEach((w) => {
        const renderPosition = widgetWorldTransforms.get(w.id)?.position ?? w.position;
        minX = Math.min(minX, renderPosition.x);
        minY = Math.min(minY, renderPosition.y);
        maxX = Math.max(maxX, renderPosition.x + w.width);
        maxY = Math.max(maxY, renderPosition.y + w.height);
      });

      const contentWidth = maxX - minX;
      const contentHeight = maxY - minY;
      const padding = 60;
      const containerRect = container.getBoundingClientRect();

      const scaleX = (containerRect.width - padding * 2) / contentWidth;
      const scaleY = (containerRect.height - padding * 2) / contentHeight;
      const zoom = Math.min(scaleX, scaleY, 1.5);

      const panX = (containerRect.width - contentWidth * zoom) / 2 - minX * zoom;
      const panY = (containerRect.height - contentHeight * zoom) / 2 - minY * zoom;

      setViewport({ zoom, panX, panY });
    }, [widgets, widgetWorldTransforms, handleResetViewport]);

    // ==========================================================================
    // IMPERATIVE HANDLE
    // ==========================================================================

    useImperativeHandle(
      ref,
      () => ({
        getWidgets: () => widgets,
        saveToCanvas: async (targetCanvasId: string) => {
          // Save widgets to localStorage for the target canvas
          const key = `stickernest-canvas-${targetCanvasId}`;
          const existingData = localStorage.getItem(key);
          const canvasData = existingData ? JSON.parse(existingData) : { widgets: [] };

          // Add lab widgets to the canvas
          const labWidgets = widgets.map((w) => ({
            ...w,
            canvasId: targetCanvasId,
            metadata: { ...w.metadata, source: 'widget-lab' as const },
          }));

          localStorage.setItem(
            key,
            JSON.stringify({
              ...canvasData,
              widgets: [...(canvasData.widgets || []), ...labWidgets],
            })
          );

          console.log(`[LabPreviewCanvas] Saved ${labWidgets.length} widgets to canvas ${targetCanvasId}`);
        },
        resetViewport: handleResetViewport,
        fitToContent: handleFitToContent,
      }),
      [widgets, handleResetViewport, handleFitToContent]
    );

    // ==========================================================================
    // RENDER CONNECTION LINES
    // ==========================================================================

    const renderConnections = useMemo(() => {
      if (!activePipeline || widgets.length < 2) return null;

      const widgetById = new Map(widgets.map((w) => [w.id, w]));

      return (
        <svg
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 5000,
            height: 5000,
            pointerEvents: 'none',
            overflow: 'visible',
          }}
        >
          {activePipeline.connections.map((conn) => {
            // Find widgets by matching node IDs
            const fromNode = activePipeline.nodes.find((n) => n.id === conn.from.nodeId);
            const toNode = activePipeline.nodes.find((n) => n.id === conn.to.nodeId);

            const fromWidget = fromNode?.widgetInstanceId
              ? widgetById.get(fromNode.widgetInstanceId)
              : null;
            const toWidget = toNode?.widgetInstanceId
              ? widgetById.get(toNode.widgetInstanceId)
              : null;

            if (!fromWidget || !toWidget) return null;

            const fromTransform = widgetWorldTransforms.get(fromWidget.id);
            const toTransform = widgetWorldTransforms.get(toWidget.id);

            const fromPosition = fromTransform?.position ?? fromWidget.position;
            const toPosition = toTransform?.position ?? toWidget.position;

            const startX = fromPosition.x + fromWidget.width;
            const startY = fromPosition.y + fromWidget.height / 2;
            const endX = toPosition.x;
            const endY = toPosition.y + toWidget.height / 2;
            const controlOffset = Math.abs(endX - startX) / 2;

            return (
              <g key={conn.id}>
                <path
                  d={`M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`}
                  stroke={isRunning ? theme.accentPurple : 'rgba(139, 92, 246, 0.5)'}
                  strokeWidth={2}
                  fill="none"
                  opacity={0.7}
                />
                {isRunning && (
                  <circle r={4} fill={theme.accentPurple}>
                    <animateMotion
                      dur="1.5s"
                      repeatCount="indefinite"
                      path={`M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`}
                    />
                  </circle>
                )}
              </g>
            );
          })}
        </svg>
      );
    }, [activePipeline, widgets, widgetWorldTransforms, isRunning]);

    // ==========================================================================
    // RENDER
    // ==========================================================================

    return (
      <div
        ref={containerRef}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f0f23 100%)',
          cursor: isPanning ? 'grabbing' : draggedWidgetId ? 'move' : 'default',
        }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleCanvasClick}
      >
        {/* Grid Background */}
        {showGrid && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundImage: `
                linear-gradient(rgba(139, 92, 246, 0.05) 1px, transparent 1px),
                linear-gradient(90deg, rgba(139, 92, 246, 0.05) 1px, transparent 1px)
              `,
              backgroundSize: `${40 * viewport.zoom}px ${40 * viewport.zoom}px`,
              backgroundPosition: `${viewport.panX}px ${viewport.panY}px`,
              pointerEvents: 'none',
            }}
          />
        )}

        {/* Canvas Bounds Indicator */}
        <div
          style={{
            position: 'absolute',
            left: viewport.panX,
            top: viewport.panY,
            width: canvasWidth * viewport.zoom,
            height: canvasHeight * viewport.zoom,
            border: '1px dashed rgba(139, 92, 246, 0.3)',
            borderRadius: 8,
            pointerEvents: 'none',
          }}
        />

        {/* Transformed Content Layer */}
        <div
          style={{
            position: 'absolute',
            transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.zoom})`,
            transformOrigin: '0 0',
          }}
        >
          {/* Connection Lines */}
          {renderConnections}

          {/* Widgets */}
          {widgets.map((widget) => {
            const builtin = getBuiltinWidget(widget.widgetDefId);
            const manifest = manifests.get(widget.widgetDefId) || builtin?.manifest || null;
            const isSelected = selectedNodeIds.has(widget.id);
            const worldTransform = widgetWorldTransforms.get(widget.id);
            const renderPosition = worldTransform?.position ?? widget.position;
            const renderRotation = worldTransform?.rotation ?? widget.rotation;
            const hasBuiltinComponent = Boolean(builtin?.component && runtime);

            return (
              <div
                key={widget.id}
                onMouseDown={(e) => handleWidgetMouseDown(e, widget)}
                style={{
                  position: 'absolute',
                  left: renderPosition.x,
                  top: renderPosition.y,
                  width: widget.width,
                  height: widget.height,
                  transform: renderRotation ? `rotate(${renderRotation}deg)` : undefined,
                  opacity: widget.opacity ?? 1,
                  cursor: 'move',
                  zIndex: widget.zIndex,
                  border: isSelected
                    ? `2px solid ${theme.accentPurple}`
                    : '1px solid rgba(139, 92, 246, 0.3)',
                  borderRadius: 8,
                  overflow: 'hidden',
                  boxShadow: isSelected
                    ? `0 0 0 2px ${theme.accentPurple}40, 0 8px 32px rgba(0, 0, 0, 0.4)`
                    : '0 4px 16px rgba(0, 0, 0, 0.3)',
                  transition: draggedWidgetId === widget.id ? 'none' : 'box-shadow 0.15s',
                }}
              >
                {hasBuiltinComponent ? (
                  // Mirror main canvas behavior for React builtins
                  <BuiltinWidgetWrapper
                    instance={widget}
                    component={builtin!.component!}
                    runtime={runtime!}
                  />
                ) : (
                  // HTML/generated widgets render in sandboxed iframes
                  <LabWidgetRenderer
                    ref={(rendererRef) => {
                      if (rendererRef) {
                        widgetRenderersRef.current.set(widget.id, rendererRef);
                      } else {
                        widgetRenderersRef.current.delete(widget.id);
                      }
                    }}
                    widget={widget}
                    manifest={manifest}
                    eventBus={eventBusRef.current}
                    isRunning={isRunning}
                    debugMode={debugMode}
                  />
                )}

                {/* Debug Overlay */}
                {debugMode && (
                  <>
                    {/* Z-Index Badge */}
                    <div
                      style={{
                        position: 'absolute',
                        top: -8,
                        left: -8,
                        padding: '2px 6px',
                        background: theme.accentPurple,
                        borderRadius: 4,
                        fontSize: 9,
                        fontWeight: 600,
                        color: 'white',
                      }}
                    >
                      z:{widget.zIndex}
                    </div>

                    {/* Widget ID */}
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 4,
                        left: 4,
                        padding: '2px 4px',
                        background: 'rgba(0, 0, 0, 0.7)',
                        borderRadius: 3,
                        fontSize: 8,
                        fontFamily: 'monospace',
                        color: theme.text.tertiary,
                      }}
                    >
                      {widget.id.slice(0, 8)}
                    </div>
                  </>
                )}

                {/* Running Indicator */}
                {isRunning && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 6,
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: theme.success,
                      boxShadow: `0 0 8px ${theme.success}`,
                      animation: 'pulse 2s infinite',
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Empty State */}
        {widgets.length === 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: theme.text.tertiary,
              gap: 12,
            }}
          >
            <SNIcon name="widget" size="xl" style={{ opacity: 0.5 }} />
            <div style={{ fontSize: 14, fontWeight: 500 }}>No widgets in preview</div>
            <div style={{ fontSize: 12, opacity: 0.7 }}>
              Add widgets from the pipeline to see them here
            </div>
          </div>
        )}

        {/* Bottom Toolbar */}
        <div
          style={{
            position: 'absolute',
            bottom: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: 6,
            background: 'rgba(15, 23, 42, 0.9)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${theme.border}`,
            borderRadius: 8,
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
          }}
        >
          <ToolbarButton icon="minus" onClick={handleZoomOut} title="Zoom Out" />
          <div
            style={{
              padding: '4px 8px',
              fontSize: 11,
              color: theme.text.secondary,
              minWidth: 50,
              textAlign: 'center',
            }}
          >
            {Math.round(viewport.zoom * 100)}%
          </div>
          <ToolbarButton icon="plus" onClick={handleZoomIn} title="Zoom In" />

          <div style={{ width: 1, height: 20, background: theme.border, margin: '0 4px' }} />

          <ToolbarButton icon="maximize" onClick={handleFitToContent} title="Fit to Content" />
          <ToolbarButton
            icon="grid"
            onClick={() => setShowGrid(!showGrid)}
            active={showGrid}
            title="Toggle Grid"
          />

          <div style={{ width: 1, height: 20, background: theme.border, margin: '0 4px' }} />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 8px',
              background: isRunning ? 'rgba(34, 197, 94, 0.2)' : 'transparent',
              borderRadius: 4,
            }}
          >
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: isRunning ? theme.success : theme.text.tertiary,
              }}
            />
            <span style={{ fontSize: 10, color: isRunning ? theme.success : theme.text.tertiary }}>
              {isRunning ? 'Running' : 'Paused'}
            </span>
          </div>
        </div>

        {/* Widget Count Badge */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            padding: '6px 12px',
            background: 'rgba(15, 23, 42, 0.9)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            fontSize: 12,
          }}
        >
          <span style={{ fontWeight: 600, color: theme.accentPurple }}>{widgets.length}</span>
          <span style={{ color: theme.text.secondary, marginLeft: 4 }}>
            widget{widgets.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Help Hint */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            padding: '6px 10px',
            background: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            fontSize: 10,
            color: theme.text.tertiary,
          }}
        >
          Scroll to pan | Alt+Drag to pan | Ctrl+Scroll to zoom
        </div>
      </div>
    );
  }
);

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface ToolbarButtonProps {
  icon: string;
  onClick: () => void;
  title?: string;
  active?: boolean;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({ icon, onClick, title, active = false }) => (
  <button
    onClick={onClick}
    title={title}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 28,
      height: 28,
      padding: 0,
      background: active ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
      border: 'none',
      borderRadius: 4,
      color: active ? theme.accentPurple : theme.text.secondary,
      cursor: 'pointer',
      transition: 'all 0.15s',
    }}
  >
    <SNIcon name={icon as any} size="sm" />
  </button>
);

export default LabPreviewCanvas;

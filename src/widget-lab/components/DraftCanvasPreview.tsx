/**
 * StickerNest - Draft Canvas Preview
 *
 * Renders a draft widget in a proper canvas-style preview with frames,
 * similar to how widgets appear on the main canvas. Uses LabWidgetRenderer
 * to ensure consistent rendering with the rest of the app.
 */

import React, { useState, useCallback, useRef, useMemo } from 'react';
import { theme } from '../theme';
import { LabWidgetRenderer } from './v2/LabWidgetRenderer';
import { EventBus } from '../../runtime/EventBus';
import { SNIcon } from '../../shared-ui/SNIcon';
import type { DraftWidget } from '../../ai/DraftManager';
import type { WidgetInstance } from '../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface DraftCanvasPreviewProps {
  /** The draft widget to preview */
  draft: DraftWidget;
  /** Optional custom width for the preview */
  width?: number;
  /** Optional custom height for the preview */
  height?: number;
  /** Whether to show the grid background */
  showGrid?: boolean;
  /** Whether to show the widget frame border */
  showFrame?: boolean;
  /** Debug mode - shows additional info */
  debugMode?: boolean;
  /** Callback when widget errors */
  onError?: (error: Error) => void;
  /** Callback when widget is ready */
  onReady?: () => void;
}

interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const DraftCanvasPreview: React.FC<DraftCanvasPreviewProps> = ({
  draft,
  width,
  height,
  showGrid = true,
  showFrame = true,
  debugMode = false,
  onError,
  onReady,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const eventBusRef = useRef<EventBus>(new EventBus());

  // Viewport state
  const [viewport, setViewport] = useState<Viewport>({
    zoom: 1,
    panX: 0,
    panY: 0,
  });

  // Interaction state
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  // Calculate widget dimensions from manifest or defaults
  const widgetWidth = width || draft.manifest.size?.width || 320;
  const widgetHeight = height || draft.manifest.size?.height || 200;

  // Create a WidgetInstance from the draft for the renderer
  const widgetInstance: WidgetInstance = useMemo(() => ({
    id: draft.id,
    widgetDefId: draft.manifest.id,
    name: draft.manifest.name,
    canvasId: 'draft-preview',
    position: { x: 0, y: 0 },
    sizePreset: 'md' as const,
    width: widgetWidth,
    height: widgetHeight,
    rotation: 0,
    zIndex: 1,
    locked: false,
    visible: true,
    opacity: 1,
    state: {},
    settings: {},
    metadata: {
      source: 'generated' as const,
      createdAt: draft.createdAt,
    },
  }), [draft, widgetWidth, widgetHeight]);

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
      }
    },
    [isPanning, panStart]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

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
    setViewport({ zoom: 1, panX: 0, panY: 0 });
  }, []);

  const handleFitToContent = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const padding = 60;

    const scaleX = (containerRect.width - padding * 2) / widgetWidth;
    const scaleY = (containerRect.height - padding * 2) / widgetHeight;
    const zoom = Math.min(scaleX, scaleY, 1.5);

    const panX = (containerRect.width - widgetWidth * zoom) / 2;
    const panY = (containerRect.height - widgetHeight * zoom) / 2;

    setViewport({ zoom, panX, panY });
  }, [widgetWidth, widgetHeight]);

  // ==========================================================================
  // RENDERER CALLBACKS
  // ==========================================================================

  const handleWidgetReady = useCallback(() => {
    setIsReady(true);
    onReady?.();
  }, [onReady]);

  const handleWidgetError = useCallback((error: Error) => {
    setHasError(true);
    onError?.(error);
  }, [onError]);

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
        cursor: isPanning ? 'grabbing' : 'default',
      }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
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

      {/* Transformed Content Layer */}
      <div
        style={{
          position: 'absolute',
          transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {/* Widget Frame */}
        <div
          style={{
            position: 'relative',
            width: widgetWidth,
            height: widgetHeight,
            border: showFrame
              ? `2px solid ${theme.accentPurple}`
              : '1px solid rgba(139, 92, 246, 0.3)',
            borderRadius: 8,
            overflow: 'hidden',
            boxShadow: showFrame
              ? `0 0 0 2px ${theme.accentPurple}40, 0 8px 32px rgba(0, 0, 0, 0.4)`
              : '0 4px 16px rgba(0, 0, 0, 0.3)',
            background: 'transparent',
          }}
        >
          {/* Widget Content via LabWidgetRenderer */}
          <LabWidgetRenderer
            widget={widgetInstance}
            manifest={draft.manifest}
            eventBus={eventBusRef.current}
            isRunning={true}
            debugMode={debugMode}
            generatedHtml={draft.html}
            onReady={handleWidgetReady}
            onError={handleWidgetError}
          />

          {/* Frame Label */}
          {showFrame && (
            <div
              style={{
                position: 'absolute',
                top: -24,
                left: 0,
                padding: '3px 10px',
                background: theme.accentPurple,
                borderRadius: '6px 6px 0 0',
                fontSize: 11,
                fontWeight: 600,
                color: 'white',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: widgetWidth,
              }}
            >
              {draft.manifest.name}
            </div>
          )}

          {/* Debug Overlay */}
          {debugMode && (
            <>
              {/* Widget Size Badge */}
              <div
                style={{
                  position: 'absolute',
                  top: -8,
                  right: -8,
                  padding: '2px 6px',
                  background: theme.bg.tertiary,
                  borderRadius: 4,
                  fontSize: 9,
                  fontWeight: 600,
                  color: theme.text.secondary,
                  border: `1px solid ${theme.border}`,
                }}
              >
                {widgetWidth}x{widgetHeight}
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
                {draft.manifest.id}
              </div>
            </>
          )}

          {/* Ready Indicator */}
          {isReady && (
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
              }}
            />
          )}

          {/* Error Indicator */}
          {hasError && (
            <div
              style={{
                position: 'absolute',
                top: 6,
                right: 6,
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: theme.error,
                boxShadow: `0 0 8px ${theme.error}`,
              }}
            />
          )}
        </div>
      </div>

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
        <ToolbarButton icon="refresh-cw" onClick={handleResetViewport} title="Reset View" />

        <div style={{ width: 1, height: 20, background: theme.border, margin: '0 4px' }} />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 8px',
            background: isReady ? 'rgba(34, 197, 94, 0.2)' : 'transparent',
            borderRadius: 4,
          }}
        >
          <div
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: hasError ? theme.error : (isReady ? theme.success : theme.text.tertiary),
            }}
          />
          <span style={{ fontSize: 10, color: hasError ? theme.error : (isReady ? theme.success : theme.text.tertiary) }}>
            {hasError ? 'Error' : (isReady ? 'Ready' : 'Loading')}
          </span>
        </div>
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
        Scroll to pan | Ctrl+Scroll to zoom
      </div>

      {/* Widget Info Badge */}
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
        <span style={{ fontWeight: 600, color: theme.accentPurple }}>{draft.manifest.name}</span>
        <span style={{ color: theme.text.tertiary, marginLeft: 8, fontSize: 10 }}>
          {widgetWidth}x{widgetHeight}
        </span>
      </div>
    </div>
  );
};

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

export default DraftCanvasPreview;

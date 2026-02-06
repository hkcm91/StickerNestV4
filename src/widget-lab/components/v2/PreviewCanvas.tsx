/**
 * StickerNest Widget Lab - Preview Canvas
 *
 * A sandboxed 2D/3D canvas for testing widgets with:
 * - Runtime simulation
 * - Debug overlays
 * - Connection visualization
 * - Floating error badges
 * - 3D Preview mode
 */

import React, { useState, useRef, useCallback, useEffect, useMemo, Suspense, lazy } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import { RuntimeContext } from '../../../runtime/RuntimeContext';
import { LabPreviewCanvas, LabPreviewCanvasRef } from './LabPreviewCanvas';
import { useLabCanvasStore } from '../../stores';
import type { WidgetLabSession } from '../../../types/widgetLabExtended';
import type { WidgetInstance, Pipeline, PipelineNode } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';

// Lazy load 3D preview to avoid loading Three.js if not needed
const Preview3D = lazy(() => import('./Preview3D'));

// =============================================================================
// TYPES
// =============================================================================

type PreviewMode = '2d' | '3d' | 'live';

export interface PreviewCanvasProps {
  session: WidgetLabSession;
  runtime: RuntimeContext;
  widgetsMap: Map<string, WidgetInstance> | null;
  /** Widget manifests for live preview mode */
  manifests?: Map<string, WidgetManifest>;
  pipelines?: Pipeline[];
  connectionActivity?: Map<string, number>;
  demoActive?: boolean;
  demoStatus?: 'idle' | 'loading' | 'ready' | 'error';
  demoLabel?: string;
  onTriggerDemo?: () => void;
  onSelectWidget?: (widgetId: string) => void;
  onSelectPlanned?: (nodeId: string) => void;
  /** Callback when widgets are saved to a canvas */
  onSaveToCanvas?: (targetCanvasId: string) => Promise<void>;
  // Timeline and debug controls
  onToggleDebug?: () => void;
  onSeek?: (time: number) => void;
  onSkip?: () => void;
  onStep?: () => void;
  onClearTimeline?: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const PreviewCanvas: React.FC<PreviewCanvasProps> = ({
  session,
  runtime,
  widgetsMap,
  manifests,
  pipelines = [],
  connectionActivity,
  demoActive = false,
  demoStatus = 'idle',
  demoLabel,
  onTriggerDemo,
  onSelectWidget,
  onSelectPlanned,
  onSaveToCanvas,
  onToggleDebug,
  onSeek,
  onSkip,
  onStep,
  onClearTimeline,
}) => {
  const canvasRef = useRef<HTMLDivElement>(null);
  const livePreviewRef = useRef<LabPreviewCanvasRef>(null);
  const [zoom, setZoom] = useState(session.preview.viewport.zoom);
  const [pan, setPan] = useState(session.preview.viewport.pan);
  const [isRunning, setIsRunning] = useState(session.preview.running);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('live');
  const [consoleMessages, setConsoleMessages] = useState<Array<{ type: 'log' | 'warn' | 'error'; message: string; timestamp: Date }>>([]);
  const [isSaving, setIsSaving] = useState(false);

  // Initialize lab canvas store when in live mode
  const labCanvasStore = useLabCanvasStore();

  // Sync widgets to lab canvas store when in live mode
  useEffect(() => {
    if (previewMode === 'live' && widgetsMap) {
      labCanvasStore.initialize(session.sessionId);
      labCanvasStore.setWidgets(widgetsMap);
    }
  }, [previewMode, widgetsMap, session.sessionId]);

  // Handle save to canvas
  const handleSaveToCanvas = useCallback(async () => {
    if (isSaving) return;

    const targetCanvasId = 'default-canvas'; // TODO: Allow user to select canvas
    setIsSaving(true);

    try {
      if (livePreviewRef.current) {
        await livePreviewRef.current.saveToCanvas(targetCanvasId);
      }
      onSaveToCanvas?.(targetCanvasId);
    } catch (error) {
      console.error('[PreviewCanvas] Save failed:', error);
    } finally {
      setIsSaving(false);
    }
  }, [isSaving, onSaveToCanvas]);

  // Convert widgetsMap to array for rendering
  const widgets = widgetsMap ? Array.from(widgetsMap.values()) : [];
  const widgetCount = widgets.length;

  // Get latest console message for status bar
  const latestMessage = consoleMessages[consoleMessages.length - 1];
  const errorCount = consoleMessages.filter(m => m.type === 'error').length;
  const warningCount = consoleMessages.filter(m => m.type === 'warn').length;

  const pipelineConnections = useMemo(() => {
    if (!pipelines.length || !widgetsMap) return [];

    const widgetList = Array.from(widgetsMap.values());
    const widgetById = new Map(widgetList.map(widget => [widget.id, widget]));
    const widgetByDef = new Map(widgetList.map(widget => [widget.widgetDefId, widget]));

    const resolveWidget = (node: PipelineNode | undefined) => {
      if (!node?.widgetInstanceId) return null;
      return (
        widgetById.get(node.widgetInstanceId) ||
        widgetByDef.get(node.widgetInstanceId) ||
        (node.label ? widgetByDef.get(node.label) : null)
      );
    };

    const now = Date.now();
    const activeWindow = 1500;

    return pipelines.flatMap(pipeline =>
      pipeline.connections.map(conn => {
        const fromNode = pipeline.nodes.find(node => node.id === conn.from.nodeId);
        const toNode = pipeline.nodes.find(node => node.id === conn.to.nodeId);
        const fromWidget = resolveWidget(fromNode);
        const toWidget = resolveWidget(toNode);
        if (!fromWidget || !toWidget) return null;

        const activityTime = connectionActivity?.get(conn.id) || 0;
        const isActive = activityTime > 0 && now - activityTime < activeWindow;

        return {
          id: `${pipeline.id}-${conn.id}`,
          from: {
            x: fromWidget.position.x + fromWidget.width / 2,
            y: fromWidget.position.y + fromWidget.height / 2,
          },
          to: {
            x: toWidget.position.x + toWidget.width / 2,
            y: toWidget.position.y + toWidget.height / 2,
          },
          active: isActive,
        };
      }).filter(Boolean) as Array<{ id: string; from: { x: number; y: number }; to: { x: number; y: number }; active: boolean }>
    );
  }, [pipelines, widgetsMap, connectionActivity]);

  const toggleRunning = useCallback(() => {
    setIsRunning(prev => !prev);
  }, []);

  const togglePreviewMode = useCallback(() => {
    setPreviewMode(prev => prev === '2d' ? '3d' : '2d');
  }, []);

  useEffect(() => {
    if (!demoActive || !onTriggerDemo || !isRunning) return;
    const interval = setInterval(() => onTriggerDemo(), 1200);
    return () => clearInterval(interval);
  }, [demoActive, isRunning, onTriggerDemo]);

  // Render Live mode (actual iframed widgets)
  if (previewMode === 'live') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          background: '#1a1a2e',
        }}
      >
        <LabPreviewCanvas
          ref={livePreviewRef}
          session={session}
          widgetsMap={widgetsMap}
          manifests={manifests || new Map()}
          activePipeline={pipelines[0] || null}
          isRunning={isRunning}
          debugMode={session.debugMode}
          runtime={runtime}
          eventBus={runtime.eventBus}
          canvasId={runtime.canvasId}
          onSelectWidget={onSelectWidget}
        />

        {/* Mode Toggle */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 160,
            display: 'flex',
            gap: 2,
            padding: 3,
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(8px)',
            borderRadius: 6,
          }}
        >
          <ModeToggleButton
            label="2D"
            active={false}
            onClick={() => setPreviewMode('2d')}
          />
          <ModeToggleButton
            label="3D"
            active={false}
            onClick={() => setPreviewMode('3d')}
          />
          <ModeToggleButton
            label="Live"
            active={true}
            onClick={() => {}}
          />
        </div>

        {/* Save to Canvas Button */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            display: 'flex',
            gap: 8,
          }}
        >
          <button
            onClick={handleSaveToCanvas}
            disabled={isSaving || widgetCount === 0}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              background: isSaving
                ? 'rgba(139, 92, 246, 0.4)'
                : 'linear-gradient(135deg, rgba(139, 92, 246, 0.9) 0%, rgba(168, 85, 247, 0.9) 100%)',
              backdropFilter: 'blur(8px)',
              border: 'none',
              borderRadius: 6,
              color: 'white',
              fontSize: 12,
              fontWeight: 600,
              cursor: isSaving || widgetCount === 0 ? 'not-allowed' : 'pointer',
              opacity: widgetCount === 0 ? 0.5 : 1,
              transition: 'all 0.2s',
            }}
          >
            <SNIcon name={isSaving ? 'refresh' : 'save'} size="xs" />
            {isSaving ? 'Saving...' : 'Save to Canvas'}
          </button>
        </div>

        {/* Status Bar */}
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            left: 12,
            right: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '8px 12px',
            background: 'rgba(15, 23, 42, 0.9)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${theme.border}`,
            borderRadius: 8,
          }}
        >
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 8px',
            background: 'rgba(34, 197, 94, 0.2)',
            borderRadius: 4,
          }}>
            <div style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: theme.success,
              boxShadow: `0 0 8px ${theme.success}`,
            }} />
            <span style={{ fontSize: 11, color: theme.success }}>
              Live Preview
            </span>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 8px',
            background: 'rgba(139, 92, 246, 0.2)',
            borderRadius: 4,
          }}>
            <SNIcon name="widget" size="xs" style={{ color: theme.accentPurple }} />
            <span style={{ fontSize: 11, color: theme.accentPurple }}>
              {widgetCount} widget{widgetCount !== 1 ? 's' : ''}
            </span>
          </div>

          <div style={{ flex: 1 }} />

          <span style={{ fontSize: 11, color: theme.text.tertiary }}>
            Widgets render in sandboxed iframes
          </span>
        </div>
      </div>
    );
  }

  // Render 3D mode
  if (previewMode === '3d') {
    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          background: '#1a1a2e',
        }}
      >
        <Suspense
          fallback={
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: theme.text.tertiary,
              }}
            >
              Loading 3D Preview...
            </div>
          }
        >
          <Preview3D
            session={session}
            widgetsMap={widgetsMap}
            debugMode={session.debugMode}
            onSelectWidget={onSelectWidget}
            onSelectPlanned={onSelectPlanned}
          />
        </Suspense>

        {/* Mode Toggle */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 60,
            display: 'flex',
            gap: 2,
            padding: 3,
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(8px)',
            borderRadius: 6,
          }}
        >
          <ModeToggleButton
            label="2D"
            active={false}
            onClick={() => setPreviewMode('2d')}
          />
          <ModeToggleButton
            label="3D"
            active={true}
            onClick={() => {}}
          />
          <ModeToggleButton
            label="Live"
            active={false}
            onClick={() => setPreviewMode('live')}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        background: '#1a1a2e',
      }}
    >
      {/* Canvas Area */}
      <div
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f0f23 100%)',
        }}
      >
        {/* Grid Pattern Overlay */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: `
              linear-gradient(rgba(139, 92, 246, 0.05) 1px, transparent 1px),
              linear-gradient(90deg, rgba(139, 92, 246, 0.05) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
            pointerEvents: 'none',
          }}
        />

        {/* Empty State */}
        {widgetCount === 0 && (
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
            <div style={{ fontSize: 12, opacity: 0.7 }}>Add widgets to see them here</div>
          </div>
        )}

        {/* Actual Widgets from widgetsMap */}
        {widgets.map(widget => (
          <WidgetPreviewItem
            key={widget.id}
            widget={widget}
            debugMode={session.debugMode}
            showOverlays={session.preview.overlays}
            isRunning={isRunning}
            onClick={() => onSelectWidget?.(widget.id)}
          />
        ))}

        {/* Connection Lines */}
        {(session.preview.overlays.connections && (session.debugMode || demoActive) && (pipelineConnections.length > 0 || widgets.length >= 2)) && (
          <svg
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
            }}
          >
            {pipelineConnections.length > 0 ? (
              pipelineConnections.map(conn => (
                <ConnectionLine
                  key={conn.id}
                  from={conn.from}
                  to={conn.to}
                  active={conn.active}
                />
              ))
            ) : (
              widgets.slice(0, -1).map((widget, i) => {
                const nextWidget = widgets[i + 1];
                if (!nextWidget) return null;
                return (
                  <ConnectionLine
                    key={`connection-${widget.id}-${nextWidget.id}`}
                    from={{
                      x: widget.position.x + widget.width / 2,
                      y: widget.position.y + widget.height / 2,
                    }}
                    to={{
                      x: nextWidget.position.x + nextWidget.width / 2,
                      y: nextWidget.position.y + nextWidget.height / 2,
                    }}
                    active={isRunning}
                  />
                );
              })
            )}
          </svg>
        )}
      </div>

      {/* Mode Indicator */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          display: 'flex',
          gap: 8,
        }}
      >
        <div
          style={{
            padding: '6px 12px',
            background: 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            color: theme.text.tertiary,
            fontSize: 12,
          }}
        >
          Canvas {session.sessionId.slice(0, 6)}
        </div>
        <button
          onClick={toggleRunning}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 14px',
            background: isRunning ? theme.accentPurple : 'rgba(15, 23, 42, 0.8)',
            backdropFilter: 'blur(8px)',
            border: `1px solid ${isRunning ? theme.accentPurple : theme.border}`,
            borderRadius: 6,
            color: isRunning ? 'white' : theme.text.secondary,
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          {isRunning ? (
            <>
              <SNIcon name="pause" size="xs" />
              Running
            </>
          ) : (
            <>
              <SNIcon name="play" size="xs" />
              Runtime
            </>
          )}
        </button>
        {demoStatus !== 'idle' && (
          <div
            style={{
              padding: '6px 10px',
              background: demoStatus === 'error'
                ? 'rgba(239, 68, 68, 0.12)'
                : demoStatus === 'loading'
                  ? 'rgba(245, 158, 11, 0.12)'
                  : 'rgba(34, 197, 94, 0.12)',
              border: `1px solid ${
                demoStatus === 'error'
                  ? theme.error
                  : demoStatus === 'loading'
                    ? theme.warning
                    : theme.success
              }`,
              borderRadius: 6,
              color: demoStatus === 'error'
                ? theme.error
                : demoStatus === 'loading'
                  ? theme.warning
                  : theme.success,
              fontSize: 11,
              fontWeight: 500,
            }}
          >
            {demoStatus === 'loading'
              ? 'Demo Loading'
              : demoStatus === 'error'
                ? 'Demo Error'
                : `Demo: ${demoLabel || 'Pipeline'}`}
          </div>
        )}
        {demoActive && onTriggerDemo && (
          <button
            onClick={onTriggerDemo}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: 'rgba(59, 130, 246, 0.15)',
              border: `1px solid rgba(59, 130, 246, 0.6)`,
              borderRadius: 6,
              color: '#3b82f6',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <SNIcon name="zap" size="xs" />
            Trigger
          </button>
        )}
      </div>

      {/* Mode Toggle */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          right: 140,
          display: 'flex',
          gap: 2,
          padding: 3,
          background: 'rgba(15, 23, 42, 0.8)',
          backdropFilter: 'blur(8px)',
          borderRadius: 6,
        }}
      >
        <ModeToggleButton
          label="2D"
          active={true}
          onClick={() => {}}
        />
        <ModeToggleButton
          label="3D"
          active={false}
          onClick={() => setPreviewMode('3d')}
        />
        <ModeToggleButton
          label="Live"
          active={false}
          onClick={() => setPreviewMode('live')}
        />
      </div>

      {/* Zoom Controls */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          display: 'flex',
          gap: 4,
        }}
      >
        <ControlButton
          icon="minus"
          onClick={() => setZoom(z => Math.max(0.25, z - 0.1))}
        />
        <div style={{
          padding: '6px 10px',
          background: 'rgba(15, 23, 42, 0.8)',
          backdropFilter: 'blur(8px)',
          border: `1px solid ${theme.border}`,
          borderRadius: 6,
          fontSize: 11,
          color: theme.text.secondary,
        }}>
          {Math.round(zoom * 100)}%
        </div>
        <ControlButton
          icon="plus"
          onClick={() => setZoom(z => Math.min(2, z + 0.1))}
        />
      </div>

      {/* Bottom Console Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 12,
          left: 12,
          right: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '8px 12px',
          background: 'rgba(15, 23, 42, 0.9)',
          backdropFilter: 'blur(8px)',
          border: `1px solid ${theme.border}`,
          borderRadius: 8,
        }}
      >
        {/* Widget Count Badge */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '4px 8px',
          background: 'rgba(139, 92, 246, 0.2)',
          borderRadius: 4,
        }}>
          <SNIcon name="widget" size="xs" style={{ color: theme.accentPurple }} />
          <span style={{ fontSize: 11, color: theme.accentPurple }}>
            {widgetCount} widget{widgetCount !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Warning/Error Count */}
        {(warningCount > 0 || errorCount > 0) && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 8px',
            background: errorCount > 0 ? 'rgba(239, 68, 68, 0.2)' : 'rgba(245, 158, 11, 0.2)',
            borderRadius: 4,
          }}>
            <SNIcon
              name={errorCount > 0 ? 'alertCircle' : 'alertTriangle'}
              size="xs"
              style={{ color: errorCount > 0 ? theme.error : theme.warning }}
            />
            <span style={{ fontSize: 11, color: errorCount > 0 ? theme.error : theme.warning }}>
              {errorCount > 0 ? `${errorCount} error${errorCount !== 1 ? 's' : ''}` : `${warningCount} warning${warningCount !== 1 ? 's' : ''}`}
            </span>
          </div>
        )}

        {/* Status Text */}
        <span style={{ fontSize: 11, color: theme.text.tertiary }}>
          {isRunning ? 'Runtime active' : 'Runtime paused'}
        </span>
        {latestMessage && (
          <span style={{
            fontSize: 11,
            color: latestMessage.type === 'error' ? theme.error : latestMessage.type === 'warn' ? theme.warning : theme.text.secondary,
            maxWidth: 200,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {latestMessage.message}
          </span>
        )}

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Zoom Level */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          color: theme.text.tertiary,
          fontSize: 11,
        }}>
          <SNIcon name="zoomIn" size="xs" />
          <span>{Math.round(zoom * 100)}%</span>
        </div>

        {/* Debug Toggle */}
        <button
          onClick={onToggleDebug}
          style={{
            padding: '4px 8px',
            background: session.debugMode ? theme.accentPurple : theme.bg.tertiary,
            border: `1px solid ${session.debugMode ? theme.accentPurple : theme.border}`,
            borderRadius: 4,
            color: session.debugMode ? 'white' : theme.text.tertiary,
            fontSize: 10,
            cursor: 'pointer',
          }}
        >
          Debug {session.debugMode ? 'ON' : 'OFF'}
        </button>

        {/* Console Icon */}
        <SNIcon name="terminal" size="sm" style={{ color: theme.text.tertiary }} />
      </div>

      {/* Playback Timeline */}
      <div
        style={{
          position: 'absolute',
          bottom: 60,
          left: 12,
          right: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 12px',
          background: 'rgba(15, 23, 42, 0.9)',
          backdropFilter: 'blur(8px)',
          border: `1px solid ${theme.border}`,
          borderRadius: 8,
        }}
      >
        {/* Play/Pause */}
        <button
          onClick={toggleRunning}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: theme.text.secondary,
            cursor: 'pointer',
          }}
        >
          <SNIcon name={isRunning ? 'pause' : 'play'} size="sm" />
        </button>

        {/* Skip */}
        <button
          onClick={onSkip}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: theme.text.tertiary,
            cursor: 'pointer',
          }}
          title="Skip to end"
        >
          <SNIcon name="skipForward" size="sm" />
        </button>

        {/* Time Display */}
        <div style={{
          padding: '3px 8px',
          background: theme.bg.tertiary,
          borderRadius: 4,
          fontSize: 11,
          color: theme.text.primary,
          fontFamily: 'monospace',
        }}>
          {formatTime(session.timeline.currentTime)}
        </div>

        {/* Timeline Slider */}
        <TimelineSlider
          currentTime={session.timeline.currentTime}
          duration={session.timeline.duration}
          onSeek={onSeek}
        />

        {/* Duration */}
        <span style={{ fontSize: 11, color: theme.text.tertiary }}>
          {session.timeline.duration > 0 ? formatTime(session.timeline.duration) : '--:--'}
        </span>

        {/* Step Button */}
        <button
          onClick={onStep}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: theme.text.tertiary,
            cursor: 'pointer',
          }}
          title="Step forward"
        >
          <SNIcon name="chevronRight" size="sm" />
        </button>

        {/* Delete/Clear Timeline Button */}
        <button
          onClick={onClearTimeline}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: theme.text.tertiary,
            cursor: 'pointer',
          }}
          title="Clear timeline"
        >
          <SNIcon name="trash2" size="sm" />
        </button>
      </div>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface WidgetPreviewItemProps {
  widget: WidgetInstance;
  debugMode: boolean;
  showOverlays: any;
  isRunning: boolean;
  onClick?: () => void;
}

const WidgetPreviewItem: React.FC<WidgetPreviewItemProps> = ({
  widget,
  debugMode,
  showOverlays,
  isRunning,
  onClick,
}) => {
  const hasError = widget.state?.error;
  const errorMessage = widget.state?.errorMessage || 'Widget error';

  return (
    <div
      onClick={onClick}
      style={{
        position: 'absolute',
        left: widget.position.x,
        top: widget.position.y,
        width: widget.width,
        height: widget.height,
        transform: `rotate(${widget.rotation}deg)`,
        opacity: widget.opacity ?? 1,
        cursor: 'pointer',
        transition: 'box-shadow 0.2s ease',
      }}
    >
      {/* Error Badge */}
      {hasError && debugMode && showOverlays.validation && (
        <div
          style={{
            position: 'absolute',
            top: -30,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            background: 'rgba(239, 68, 68, 0.9)',
            borderRadius: 6,
            whiteSpace: 'nowrap',
            zIndex: 10,
          }}
        >
          <SNIcon name="alertTriangle" size="xs" style={{ color: 'white' }} />
          <span style={{ fontSize: 12, color: 'white', fontWeight: 500 }}>
            {errorMessage}
          </span>
        </div>
      )}

      {/* Widget Content */}
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: 12,
          background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.2) 0%, rgba(168, 85, 247, 0.1) 100%)',
          border: debugMode ? `2px solid ${theme.accentPurple}` : '1px solid rgba(139, 92, 246, 0.3)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 12,
          gap: 8,
          overflow: 'hidden',
        }}
      >
        {/* Widget Icon */}
        <SNIcon name="widget" size="lg" style={{ color: theme.accentPurple, opacity: 0.7 }} />

        {/* Widget Name */}
        <div style={{
          fontSize: 12,
          fontWeight: 500,
          color: theme.text.primary,
          textAlign: 'center',
          maxWidth: '100%',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {widget.name || widget.widgetDefId}
        </div>

        {/* Widget ID (debug mode) */}
        {debugMode && (
          <div style={{
            fontSize: 9,
            color: theme.text.tertiary,
            fontFamily: 'monospace',
          }}>
            {widget.id.slice(0, 8)}...
          </div>
        )}

        {/* Running Indicator */}
        {isRunning && (
          <div style={{
            position: 'absolute',
            top: 8,
            right: 8,
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: theme.success,
            boxShadow: `0 0 8px ${theme.success}`,
            animation: 'pulse 2s infinite',
          }} />
        )}
      </div>

      {/* Debug Bounds */}
      {debugMode && showOverlays.bounds && (
        <div
          style={{
            position: 'absolute',
            inset: -2,
            border: `2px dashed ${theme.accentPurple}`,
            borderRadius: 14,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Data Flow Indicator */}
      {debugMode && showOverlays.dataFlow && (
        <div
          style={{
            position: 'absolute',
            bottom: -8,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 16,
            height: 16,
            borderRadius: '50%',
            background: theme.success,
            border: '2px solid white',
            boxShadow: `0 0 8px ${theme.success}`,
          }}
        />
      )}

      {/* Z-Index Label */}
      {debugMode && (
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
      )}
    </div>
  );
};

interface ConnectionLineProps {
  from: { x: number; y: number };
  to: { x: number; y: number };
  active?: boolean;
}

const ConnectionLine: React.FC<ConnectionLineProps> = ({ from, to, active }) => {
  const controlX1 = from.x + (to.x - from.x) * 0.5;
  const controlY1 = from.y;
  const controlX2 = from.x + (to.x - from.x) * 0.5;
  const controlY2 = to.y;

  return (
    <g>
      <path
        d={`M ${from.x} ${from.y} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${to.x} ${to.y}`}
        fill="none"
        stroke="rgba(139, 92, 246, 0.6)"
        strokeWidth={2}
        strokeDasharray={active ? undefined : '6 4'}
      />
      {active && (
        <circle r={4} fill={theme.accentPurple}>
          <animateMotion
            dur="1.5s"
            repeatCount="indefinite"
            path={`M ${from.x} ${from.y} C ${controlX1} ${controlY1}, ${controlX2} ${controlY2}, ${to.x} ${to.y}`}
          />
        </circle>
      )}
    </g>
  );
};

interface ControlButtonProps {
  icon: string;
  onClick: () => void;
}

const ControlButton: React.FC<ControlButtonProps> = ({ icon, onClick }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 28,
      height: 28,
      padding: 0,
      background: 'rgba(15, 23, 42, 0.8)',
      backdropFilter: 'blur(8px)',
      border: `1px solid ${theme.border}`,
      borderRadius: 6,
      color: theme.text.secondary,
      cursor: 'pointer',
    }}
  >
    <SNIcon name={icon as any} size="sm" />
  </button>
);

interface ModeToggleButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

const ModeToggleButton: React.FC<ModeToggleButtonProps> = ({ label, active, onClick }) => (
  <button
    onClick={onClick}
    style={{
      padding: '4px 10px',
      background: active ? theme.accentPurple : 'transparent',
      border: 'none',
      borderRadius: 4,
      color: active ? 'white' : theme.text.tertiary,
      fontSize: 11,
      fontWeight: 500,
      cursor: 'pointer',
      transition: 'all 0.15s',
    }}
  >
    {label}
  </button>
);

// Helper to format milliseconds as MM:SS
function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

interface TimelineSliderProps {
  currentTime: number;
  duration: number;
  onSeek?: (time: number) => void;
}

const TimelineSlider: React.FC<TimelineSliderProps> = ({ currentTime, duration, onSeek }) => {
  const sliderRef = useRef<HTMLDivElement>(null);
  const progress = duration > 0 ? Math.min((currentTime / duration) * 100, 100) : 0;

  const handleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!sliderRef.current || !onSeek || duration <= 0) return;

    const rect = sliderRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percent = Math.max(0, Math.min(clickX / rect.width, 1));
    const newTime = percent * duration;
    onSeek(newTime);
  }, [onSeek, duration]);

  const handleDrag = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return; // Only respond to left mouse button
    handleClick(e);
  }, [handleClick]);

  return (
    <div
      ref={sliderRef}
      onClick={handleClick}
      onMouseMove={handleDrag}
      style={{
        flex: 1,
        height: 4,
        background: theme.bg.tertiary,
        borderRadius: 2,
        position: 'relative',
        cursor: 'pointer',
      }}
    >
      {/* Progress */}
      <div style={{
        position: 'absolute',
        left: 0,
        top: 0,
        height: '100%',
        width: `${progress}%`,
        background: theme.accentPurple,
        borderRadius: 2,
        pointerEvents: 'none',
      }} />
      {/* Handle */}
      <div style={{
        position: 'absolute',
        left: `${progress}%`,
        top: '50%',
        transform: 'translate(-50%, -50%)',
        width: 12,
        height: 12,
        background: 'white',
        borderRadius: '50%',
        boxShadow: '0 2px 4px rgba(0, 0, 0, 0.3)',
        pointerEvents: 'none',
      }} />
    </div>
  );
};

export default PreviewCanvas;

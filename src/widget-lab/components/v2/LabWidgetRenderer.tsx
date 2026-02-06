/**
 * StickerNest Widget Lab - Lab Widget Renderer
 *
 * Renders individual widgets in sandboxed iframes for the Widget Lab.
 * A simplified version of the main app's widget rendering without
 * all the editing/interaction complexity.
 *
 * Features:
 * - Creates iframe sandbox for widget
 * - Handles widget initialization and communication
 * - Cleans up on unmount
 * - Supports both builtin and generated widgets
 */

import React, {
  useRef,
  useEffect,
  useCallback,
  useState,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { WidgetSandboxHost } from '../../../runtime/WidgetSandboxHost';
import { EventBus } from '../../../runtime/EventBus';
import { BUILTIN_WIDGETS } from '../../../widgets/builtin';
import { theme } from '../../theme';
import type { WidgetInstance } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';

// =============================================================================
// TYPES
// =============================================================================

export interface LabWidgetRendererRef {
  /** Get the current widget state */
  getState(): any;
  /** Update widget state */
  setState(patch: any): void;
  /** Force refresh the widget */
  refresh(): void;
  /** Check if widget is ready */
  isReady(): boolean;
}

export interface LabWidgetRendererProps {
  /** Widget instance to render */
  widget: WidgetInstance;
  /** Widget manifest (null if not found) */
  manifest: WidgetManifest | null;
  /** Event bus for widget communication */
  eventBus: EventBus;
  /** Whether the runtime is active */
  isRunning?: boolean;
  /** Debug mode - shows additional info */
  debugMode?: boolean;
  /** Optional generated HTML for AI-created widgets */
  generatedHtml?: string;
  /** Callback when widget errors */
  onError?: (error: Error) => void;
  /** Callback when widget is ready */
  onReady?: () => void;
}

type RenderState = 'loading' | 'ready' | 'error' | 'not-found';

// =============================================================================
// COMPONENT
// =============================================================================

export const LabWidgetRenderer = forwardRef<LabWidgetRendererRef, LabWidgetRendererProps>(
  function LabWidgetRenderer(
    {
      widget,
      manifest: manifestProp,
      eventBus,
      isRunning = false,
      debugMode = false,
      generatedHtml: generatedHtmlProp,
      onError,
      onReady,
    },
    ref
  ) {
    // Check for generated content in widget metadata (for AI-generated widgets)
    const generatedContent = widget.metadata?.generatedContent;
    const generatedHtml = generatedHtmlProp || generatedContent?.html;
    const manifest = manifestProp || generatedContent?.manifest;

    // Refs
    const containerRef = useRef<HTMLDivElement>(null);
    const sandboxRef = useRef<WidgetSandboxHost | null>(null);

    // Refs for values that change frequently but should NOT trigger sandbox recreation.
    // The widget object reference changes on every parent re-render (e.g. position/size
    // updates during drag), and callback refs may be unstable. Using refs prevents the
    // sandbox useEffect from re-running and destroying/recreating the iframe.
    const widgetRef = useRef(widget);
    widgetRef.current = widget;
    const onErrorRef = useRef(onError);
    onErrorRef.current = onError;
    const onReadyRef = useRef(onReady);
    onReadyRef.current = onReady;
    const generatedHtmlRef = useRef(generatedHtml);
    generatedHtmlRef.current = generatedHtml;
    const manifestRef = useRef(manifest);
    manifestRef.current = manifest;

    // State
    const [renderState, setRenderState] = useState<RenderState>('loading');
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // ==========================================================================
    // SANDBOX MANAGEMENT
    // ==========================================================================

    const createSandbox = useCallback(async () => {
      const currentWidget = widgetRef.current;
      const currentManifest = manifestRef.current;
      const currentGeneratedHtml = generatedHtmlRef.current;

      if (!containerRef.current || !currentManifest) {
        setRenderState('not-found');
        return;
      }

      // Clean up existing sandbox
      if (sandboxRef.current) {
        sandboxRef.current.destroy();
        sandboxRef.current = null;
      }

      try {
        // Check for builtin widget
        const builtin = BUILTIN_WIDGETS[currentWidget.widgetDefId];

        // Resolve builtin HTML (can be string or lazy function)
        let builtinHtml: string | undefined;
        if (builtin?.html) {
          builtinHtml = typeof builtin.html === 'function' ? builtin.html() : builtin.html;
        }

        // Determine asset base URL
        const source = currentWidget.metadata?.source;
        const hasInlineHtml = Boolean(currentGeneratedHtml || builtinHtml);
        const assetBaseUrl = hasInlineHtml
          ? ''
          : source === 'local'
            ? `/test-widgets/${currentWidget.widgetDefId}`
            : `/widgets/${currentWidget.widgetDefId}`;

        // Create sandbox host
        const sandbox = WidgetSandboxHost.fromConfig(
          {
            widgetInstance: currentWidget,
            manifest: currentManifest,
            assetBaseUrl,
            debugEnabled: debugMode,
            generatedHtml: currentGeneratedHtml || builtinHtml,
          },
          eventBus
        );

        // Set debug callback
        sandbox.setDebugCallback((msg) => {
          if (debugMode) {
            console.log(`[LabWidget:${currentManifest.name}]`, msg.level, msg.message, msg.data);
          }
        });

        // Mount sandbox
        await sandbox.mount(containerRef.current);

        sandboxRef.current = sandbox;
        setRenderState('ready');
        onReadyRef.current?.();
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Failed to create widget sandbox');
        console.error('[LabWidgetRenderer] Error creating sandbox:', error);
        setRenderState('error');
        setErrorMessage(error.message);
        onErrorRef.current?.(error);
      }
    }, [eventBus, debugMode]);

    // ==========================================================================
    // LIFECYCLE
    // ==========================================================================

    // Mount sandbox when the widget identity or manifest changes.
    // Uses stable identity values (widget.id, widgetDefId, manifest.id) instead of
    // object references to prevent unnecessary iframe destruction/recreation.
    useEffect(() => {
      if (manifest) {
        createSandbox();
      }

      return () => {
        // Cleanup on unmount or identity change
        if (sandboxRef.current) {
          sandboxRef.current.destroy();
          sandboxRef.current = null;
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [widget.id, widget.widgetDefId, manifest?.id, manifest?.version, eventBus, debugMode]);

    // Handle size changes without recreating the sandbox
    useEffect(() => {
      if (sandboxRef.current && renderState === 'ready') {
        sandboxRef.current.sendResize(widget.width, widget.height);
      }
    }, [widget.width, widget.height, renderState]);

    // ==========================================================================
    // IMPERATIVE HANDLE
    // ==========================================================================

    useImperativeHandle(
      ref,
      () => ({
        getState: () => sandboxRef.current?.getState() || {},
        setState: (patch) => sandboxRef.current?.setState(patch),
        refresh: () => {
          setRenderState('loading');
          createSandbox();
        },
        isReady: () => renderState === 'ready',
      }),
      [createSandbox, renderState]
    );

    // ==========================================================================
    // RENDER STATES
    // ==========================================================================

    // Always render the container - sandbox needs to mount to it
    // State overlays are displayed on top during loading/error states
    return (
      <div
        ref={containerRef}
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          background: 'transparent',
        }}
      >
        {/* No manifest - widget not found */}
        {!manifest && (
          <div style={styles.stateContainer}>
            <div style={styles.iconWrapper}>
              <span style={{ fontSize: 24 }}>❓</span>
            </div>
            <div style={styles.stateTitle}>Widget Not Found</div>
            <div style={styles.stateSubtitle}>{widget.widgetDefId}</div>
          </div>
        )}

        {/* Loading state overlay */}
        {manifest && renderState === 'loading' && (
          <div style={styles.stateContainer}>
            <div style={styles.spinner} />
            <div style={styles.stateTitle}>Loading Widget</div>
            <div style={styles.stateSubtitle}>{manifest.name}</div>
          </div>
        )}

        {/* Error state overlay */}
        {manifest && renderState === 'error' && (
          <div style={styles.stateContainer}>
            <div style={styles.iconWrapper}>
              <span style={{ fontSize: 24, color: theme.error }}>⚠️</span>
            </div>
            <div style={{ ...styles.stateTitle, color: theme.error }}>Widget Error</div>
            <div style={styles.stateSubtitle}>{errorMessage || 'Unknown error'}</div>
          </div>
        )}
      </div>
    );
  }
);

// =============================================================================
// STYLES
// =============================================================================

const styles: Record<string, React.CSSProperties> = {
  stateContainer: {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1) 0%, rgba(168, 85, 247, 0.05) 100%)',
    padding: 16,
    gap: 8,
    zIndex: 10,
  },
  iconWrapper: {
    width: 48,
    height: 48,
    borderRadius: '50%',
    background: 'rgba(139, 92, 246, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateTitle: {
    fontSize: 13,
    fontWeight: 600,
    color: theme.text.primary,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontSize: 11,
    color: theme.text.tertiary,
    textAlign: 'center',
    maxWidth: '90%',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  spinner: {
    width: 24,
    height: 24,
    border: `2px solid ${theme.border}`,
    borderTopColor: theme.accentPurple,
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
};

// Add keyframes for spinner animation
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement('style');
  styleSheet.textContent = `
    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
  `;
  if (!document.getElementById('lab-widget-renderer-styles')) {
    styleSheet.id = 'lab-widget-renderer-styles';
    document.head.appendChild(styleSheet);
  }
}

export default LabWidgetRenderer;

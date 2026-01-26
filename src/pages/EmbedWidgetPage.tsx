/**
 * StickerNest v2 - Embed Widget Page
 * Minimal view for embedding individual widgets in iframes
 *
 * Supports:
 * - Built-in widgets: /embed/widget/builtin/{widgetDefId}
 * - Widget instances: /embed/widget/{canvasId}/{widgetId}
 *
 * Query params:
 * - width: Widget width (default: 400)
 * - height: Widget height (default: 300)
 * - theme: 'dark' | 'light' (default: 'dark')
 * - state: Base64 encoded initial state JSON
 * - branding: 'show' | 'hide' (default: 'show')
 * - token: Embed access token (required for gated widgets)
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { WidgetInstance } from '../types/domain';
import { RuntimeContext } from '../runtime/RuntimeContext';
import { BuiltinWidgetWrapper } from '../components/BuiltinWidgetWrapper';
import { getBuiltinWidget, BUILTIN_WIDGETS } from '../widgets/builtin';
import { getCanvasManager, type CanvasData } from '../services/canvasManager';
import { useContainerDimensions } from '../hooks/useDeviceCanvas';
import { useContentGate, ContentGateOverlay } from '../components/ContentGate';

type EmbedMode = 'builtin' | 'instance';

const EmbedWidgetPage: React.FC = () => {
  const params = useParams<{ widgetDefId?: string; canvasId?: string; widgetId?: string }>();
  const [searchParams] = useSearchParams();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const containerDimensions = useContainerDimensions(containerRef);

  const [widgetInstance, setWidgetInstance] = useState<WidgetInstance | null>(null);
  const [runtime, setRuntime] = useState<RuntimeContext | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tokenValidation, setTokenValidation] = useState<{
    validated: boolean;
    isValid: boolean;
    widgetId: string | null;
    mode: string | null;
    error: string | null;
  }>({ validated: false, isValid: false, widgetId: null, mode: null, error: null });

  // Parse query params
  const queryWidth = parseInt(searchParams.get('width') || '0', 10) || undefined;
  const queryHeight = parseInt(searchParams.get('height') || '0', 10) || undefined;
  const theme = (searchParams.get('theme') || 'dark') as 'dark' | 'light';
  const showBranding = searchParams.get('branding') !== 'hide';
  const stateParam = searchParams.get('state');
  const embedToken = searchParams.get('token');

  // Content gating hook for widget instances
  const canvasId = params.canvasId || null;
  const widgetId = params.widgetId || null;
  const { result: gateResult, isLoading: gateLoading } = useContentGate(
    canvasId,
    widgetId || undefined,
    'widget'
  );

  // Determine embed mode
  const embedMode: EmbedMode = params.widgetDefId ? 'builtin' : 'instance';

  // Parse initial state from query param
  const initialState = useMemo(() => {
    if (!stateParam) return {};
    try {
      return JSON.parse(atob(stateParam));
    } catch (e) {
      console.warn('Failed to parse state param:', e);
      return {};
    }
  }, [stateParam]);

  // Calculate widget dimensions
  const widgetWidth = queryWidth || (containerDimensions.measured ? containerDimensions.width : 400);
  const widgetHeight = queryHeight || (containerDimensions.measured ? containerDimensions.height : 300);

  // Validate embed token on mount
  useEffect(() => {
    const validateToken = async () => {
      if (!embedToken) {
        // No token provided - will rely on content gating
        setTokenValidation({
          validated: true,
          isValid: false,
          widgetId: null,
          mode: null,
          error: null,
        });
        return;
      }

      try {
        const response = await fetch(`/api/embed/widget/validate?token=${encodeURIComponent(embedToken)}`);
        const data = await response.json();

        if (data.success && data.isValid) {
          setTokenValidation({
            validated: true,
            isValid: true,
            widgetId: data.widgetId,
            mode: data.mode,
            error: null,
          });
        } else {
          setTokenValidation({
            validated: true,
            isValid: false,
            widgetId: null,
            mode: null,
            error: data.error || 'Invalid token',
          });
        }
      } catch (err) {
        console.error('Token validation failed:', err);
        setTokenValidation({
          validated: true,
          isValid: false,
          widgetId: null,
          mode: null,
          error: 'Failed to validate token',
        });
      }
    };

    validateToken();
  }, [embedToken]);

  useEffect(() => {
    if (embedMode === 'builtin') {
      loadBuiltinWidget();
    } else {
      loadWidgetInstance();
    }
  }, [embedMode, params.widgetDefId, params.canvasId, params.widgetId]);

  const loadBuiltinWidget = () => {
    const widgetDefId = params.widgetDefId;
    if (!widgetDefId) {
      setError('Widget definition ID is required');
      setIsLoading(false);
      return;
    }

    // Check if it's a valid builtin widget
    const builtinWidget = getBuiltinWidget(widgetDefId);
    if (!builtinWidget) {
      setError(`Widget "${widgetDefId}" not found`);
      setIsLoading(false);
      return;
    }

    // Create a virtual widget instance
    const instance: WidgetInstance = {
      id: `embed-${widgetDefId}-${Date.now()}`,
      canvasId: 'embed-canvas',
      widgetDefId,
      position: { x: 0, y: 0 },
      width: widgetWidth,
      height: widgetHeight,
      rotation: 0,
      zIndex: 1,
      sizePreset: 'md',
      state: { ...initialState },
      visible: true,
      locked: false,
      opacity: 1,
    };

    // Create runtime context
    const newRuntime = new RuntimeContext('embed-viewer', 'embed-canvas');
    newRuntime.addWidgetInstance(instance);

    setWidgetInstance(instance);
    setRuntime(newRuntime);
    setIsLoading(false);
  };

  const loadWidgetInstance = async () => {
    const { canvasId, widgetId } = params;
    if (!canvasId || !widgetId) {
      setError('Canvas ID and Widget ID are required');
      setIsLoading(false);
      return;
    }

    try {
      const manager = getCanvasManager('embed-viewer');

      // Try to load by slug first, then by ID
      let result = await manager.loadCanvasBySlug(canvasId);
      if (!result.success) {
        result = await manager.loadCanvasById(canvasId);
      }

      if (!result.success || !result.data) {
        setError(result.error || 'Failed to load canvas');
        setIsLoading(false);
        return;
      }

      // Find the widget in the canvas
      const widget = result.data.widgets.find(w => w.id === widgetId);
      if (!widget) {
        setError('Widget not found in canvas');
        setIsLoading(false);
        return;
      }

      // Create runtime context
      const newRuntime = new RuntimeContext('embed-viewer', canvasId);
      newRuntime.addWidgetInstance(widget);

      setWidgetInstance(widget);
      setRuntime(newRuntime);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load widget');
    } finally {
      setIsLoading(false);
    }
  };

  // Get widget content
  const getWidgetContent = () => {
    if (!widgetInstance || !runtime) return null;

    const builtin = getBuiltinWidget(widgetInstance.widgetDefId);
    if (builtin?.component) {
      return (
        <BuiltinWidgetWrapper
          instance={widgetInstance}
          component={builtin.component}
          runtime={runtime}
        />
      );
    }

    // For non-React widgets, we'd need sandboxing
    // For now, show a placeholder
    return (
      <div style={styles.unsupported}>
        <span>Widget type not supported for embedding</span>
      </div>
    );
  };

  // Loading state
  if (isLoading) {
    return (
      <div style={{ ...styles.container, ...getThemeStyles(theme) }}>
        <div style={styles.spinner} />
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div style={{ ...styles.container, ...getThemeStyles(theme) }}>
        <div style={styles.errorText}>{error}</div>
      </div>
    );
  }

  // No widget loaded
  if (!widgetInstance || !runtime) {
    return (
      <div style={{ ...styles.container, ...getThemeStyles(theme) }}>
        <div style={styles.errorText}>No widget to display</div>
      </div>
    );
  }

  // Check if content is gated and user has access
  const hasGatedAccess =
    tokenValidation.isValid || // Has valid embed token
    gateResult.hasAccess || // Has purchased access
    !gateResult.isGated; // Content is not gated

  // Wrap widget content with content gate if needed
  const renderWidgetWithGating = () => {
    const widgetContent = (
      <div
        style={{
          width: widgetWidth,
          height: widgetHeight,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {getWidgetContent()}
      </div>
    );

    // If content is gated and user doesn't have access, show gate overlay
    if (gateResult.isGated && !hasGatedAccess && embedMode === 'instance') {
      return (
        <ContentGateOverlay
          gate={gateResult.gate}
          hasAccess={hasGatedAccess}
          reason={gateResult.reason}
          product={gateResult.product}
          onPurchaseClick={(product) => {
            // In embed context, open marketplace in new window
            window.open(`${window.location.origin}/marketplace/${product.slug}`, '_blank');
          }}
          className="w-full h-full"
        >
          {widgetContent}
        </ContentGateOverlay>
      );
    }

    return widgetContent;
  };

  return (
    <div
      ref={containerRef}
      style={{
        ...styles.embedContainer,
        ...getThemeStyles(theme),
        width: queryWidth || '100%',
        height: queryHeight || '100%',
      }}
    >
      {renderWidgetWithGating()}

      {/* Branding watermark */}
      {showBranding && (
        <a
          href={`${window.location.origin}`}
          target="_blank"
          rel="noopener noreferrer"
          style={styles.watermark}
        >
          Made with StickerNest
        </a>
      )}
    </div>
  );
};

const getThemeStyles = (theme: 'dark' | 'light'): React.CSSProperties => {
  if (theme === 'light') {
    return {
      background: '#ffffff',
      color: '#1a1a2e',
    };
  }
  return {
    background: '#0f0f19',
    color: '#f0f4f8',
  };
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: '100%',
    height: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  embedContainer: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  spinner: {
    width: 32,
    height: 32,
    border: '2px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 14,
    textAlign: 'center',
    padding: 20,
  },
  unsupported: {
    width: '100%',
    height: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#94a3b8',
    fontSize: 12,
  },
  watermark: {
    position: 'absolute',
    bottom: 4,
    right: 8,
    color: 'rgba(148, 163, 184, 0.5)',
    fontSize: 9,
    textDecoration: 'none',
    padding: '2px 6px',
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 3,
  },
};

// Add keyframes for spinner animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (typeof document !== 'undefined' && !document.querySelector('style[data-embed-widget]')) {
  styleSheet.setAttribute('data-embed-widget', 'true');
  document.head.appendChild(styleSheet);
}

export default EmbedWidgetPage;

/**
 * StickerNest v4 - Embeddable Pipeline Component
 *
 * A self-contained component for rendering and interacting with
 * embedded pipeline products. Handles:
 * - Pipeline loading and initialization
 * - Widget rendering with state persistence
 * - Anonymous session management
 * - Theme and branding customization
 * - Purchase prompts when needed
 */

import React, { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { usePipelineProductStore } from '../../state/usePipelineProductStore';
import { WidgetLoader } from '../../runtime/WidgetLoader';
import { WidgetSandboxHost } from '../../runtime/WidgetSandboxHost';
import { EventBus } from '../../runtime/EventBus';
import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type {
  PipelineProduct,
  PipelineProductDefinition,
  PipelineWidgetTemplate,
  PipelineEmbedConfig,
} from '../../types/pipelineProduct';

// ==================
// Types
// ==================

export interface EmbeddablePipelineProps {
  /** Pipeline slug or ID to load */
  pipelineSlug: string;
  /** Optional embed token for private pipelines */
  token?: string;
  /** Theme override */
  theme?: 'light' | 'dark' | 'system';
  /** Show StickerNest branding */
  showBranding?: boolean;
  /** Custom branding */
  customBranding?: {
    logoUrl?: string;
    primaryColor?: string;
  };
  /** Session ID for restoring a session */
  sessionId?: string;
  /** Callback when pipeline is ready */
  onReady?: (product: PipelineProduct) => void;
  /** Callback when state changes */
  onStateChange?: (widgetStates: Record<string, Record<string, unknown>>) => void;
  /** Callback when user interaction happens */
  onInteraction?: (widgetId: string, action: string) => void;
  /** Callback when purchase is required */
  onPurchaseRequired?: (product: PipelineProduct) => void;
  /** Callback for errors */
  onError?: (error: string) => void;
  /** Additional CSS class */
  className?: string;
  /** Inline styles */
  style?: React.CSSProperties;
}

interface LoadedPipelineState {
  product: PipelineProduct;
  definition: PipelineProductDefinition;
  canUse: boolean;
  requiresPurchase: boolean;
}

// ==================
// Component
// ==================

export const EmbeddablePipeline: React.FC<EmbeddablePipelineProps> = ({
  pipelineSlug,
  token,
  theme = 'light',
  showBranding = true,
  customBranding,
  sessionId,
  onReady,
  onStateChange,
  onInteraction,
  onPurchaseRequired,
  onError,
  className,
  style,
}) => {
  // Store hooks
  const loadEmbeddedPipeline = usePipelineProductStore((s) => s.loadEmbeddedPipeline);
  const updateWidgetState = usePipelineProductStore((s) => s.updateWidgetState);
  const saveSessionState = usePipelineProductStore((s) => s.saveSessionState);
  const activePipeline = usePipelineProductStore((s) => s.activePipeline);
  const isLoading = usePipelineProductStore((s) => s.isLoading);
  const error = usePipelineProductStore((s) => s.error);

  // Local state
  const [loadedPipeline, setLoadedPipeline] = useState<LoadedPipelineState | null>(null);
  const [interactionCount, setInteractionCount] = useState(0);
  const startTimeRef = useRef<number>(Date.now());
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Detect system theme preference
  const [systemTheme, setSystemTheme] = useState<'light' | 'dark'>('light');
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemTheme(mediaQuery.matches ? 'dark' : 'light');

    const handler = (e: MediaQueryListEvent) => {
      setSystemTheme(e.matches ? 'dark' : 'light');
    };

    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  const effectiveTheme = theme === 'system' ? systemTheme : theme;

  // Load pipeline on mount
  useEffect(() => {
    async function loadPipeline() {
      const result = await loadEmbeddedPipeline(pipelineSlug, {
        token,
        theme,
        sessionId,
      });

      if (result) {
        setLoadedPipeline({
          product: result.product,
          definition: result.product.definition as PipelineProductDefinition,
          canUse: result.canUse,
          requiresPurchase: !result.canUse,
        });

        if (result.canUse) {
          onReady?.(result.product);
        } else {
          onPurchaseRequired?.(result.product);
        }
      }
    }

    loadPipeline();
  }, [pipelineSlug, token, theme, sessionId, loadEmbeddedPipeline, onReady, onPurchaseRequired]);

  // Handle errors
  useEffect(() => {
    if (error) {
      onError?.(error);
    }
  }, [error, onError]);

  // Auto-save timer
  useEffect(() => {
    if (activePipeline?.isDirty) {
      autoSaveTimerRef.current = setTimeout(() => {
        const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);
        saveSessionState(activePipeline.widgetStates, {
          interactionCount,
          totalTimeSpent: timeSpent,
        });
        onStateChange?.(activePipeline.widgetStates);
      }, 3000);
    }

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [activePipeline?.isDirty, activePipeline?.widgetStates, interactionCount, saveSessionState, onStateChange]);

  // Save on unmount
  useEffect(() => {
    return () => {
      if (activePipeline?.isDirty) {
        const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);
        saveSessionState(activePipeline.widgetStates, {
          interactionCount,
          totalTimeSpent: timeSpent,
        });
      }
    };
  }, []);

  // Handle widget state updates
  const handleWidgetStateChange = useCallback(
    (widgetId: string, newState: Record<string, unknown>) => {
      updateWidgetState(widgetId, newState);
      setInteractionCount((c) => c + 1);
      onInteraction?.(widgetId, 'state-change');
    },
    [updateWidgetState, onInteraction]
  );

  // Handle widget interactions
  const handleWidgetInteraction = useCallback(
    (widgetId: string, action: string) => {
      setInteractionCount((c) => c + 1);
      onInteraction?.(widgetId, action);
    },
    [onInteraction]
  );

  // Theme styles
  const themeStyles: React.CSSProperties = {
    backgroundColor: effectiveTheme === 'dark' ? '#1a1a1a' : '#ffffff',
    color: effectiveTheme === 'dark' ? '#ffffff' : '#1a1a1a',
  };

  // Loading state
  if (isLoading) {
    return (
      <div
        className={`pipeline-embed pipeline-embed--loading ${className || ''}`}
        style={{ ...themeStyles, ...style }}
      >
        <div className="pipeline-embed__loader">
          <div className="pipeline-embed__spinner" />
          <span>Loading pipeline...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div
        className={`pipeline-embed pipeline-embed--error ${className || ''}`}
        style={{ ...themeStyles, ...style }}
      >
        <div className="pipeline-embed__error">
          <span className="pipeline-embed__error-icon">!</span>
          <span>{error}</span>
        </div>
      </div>
    );
  }

  // Not loaded yet
  if (!loadedPipeline) {
    return null;
  }

  // Purchase required state
  if (loadedPipeline.requiresPurchase) {
    return (
      <div
        className={`pipeline-embed pipeline-embed--purchase-required ${className || ''}`}
        style={{ ...themeStyles, ...style }}
      >
        <PurchasePrompt
          product={loadedPipeline.product}
          theme={effectiveTheme}
          onPurchase={() => onPurchaseRequired?.(loadedPipeline.product)}
        />
      </div>
    );
  }

  // Render pipeline
  const { definition } = loadedPipeline;
  const layout = definition.layout;

  return (
    <div
      className={`pipeline-embed pipeline-embed--${effectiveTheme} ${className || ''}`}
      style={{
        ...themeStyles,
        borderRadius: layout.borderRadius ?? 8,
        padding: layout.padding ?? 16,
        ...style,
      }}
    >
      {/* Pipeline Container */}
      <div
        className="pipeline-embed__container"
        style={{
          display: layout.mode === 'stack-vertical' ? 'flex' : layout.mode === 'stack-horizontal' ? 'flex' : 'block',
          flexDirection: layout.mode === 'stack-vertical' ? 'column' : 'row',
          gap: layout.gap ?? 16,
          width: '100%',
          height: '100%',
          position: 'relative',
        }}
      >
        {definition.widgets.map((widget) => (
          <PipelineWidget
            key={widget.templateId}
            template={widget}
            state={activePipeline?.widgetStates[widget.templateId] ?? widget.defaultState ?? {}}
            onStateChange={(newState) => handleWidgetStateChange(widget.templateId, newState)}
            onInteraction={(action) => handleWidgetInteraction(widget.templateId, action)}
            theme={effectiveTheme}
            layout={layout}
          />
        ))}
      </div>

      {/* Branding */}
      {showBranding && (
        <PipelineBranding
          customBranding={customBranding}
          theme={effectiveTheme}
          position={loadedPipeline.product.brandingPosition}
        />
      )}
    </div>
  );
};

// ==================
// Sub-components
// ==================

interface PipelineWidgetProps {
  template: PipelineWidgetTemplate;
  state: Record<string, unknown>;
  onStateChange: (newState: Record<string, unknown>) => void;
  onInteraction: (action: string) => void;
  theme: 'light' | 'dark';
  layout: PipelineProductDefinition['layout'];
}

const PipelineWidget: React.FC<PipelineWidgetProps> = ({
  template,
  state,
  onStateChange,
  onInteraction,
  theme,
  layout,
}) => {
  // Calculate widget styles based on layout mode
  const widgetStyles: React.CSSProperties = {
    width: layout.mode === 'free' ? template.width : undefined,
    height: layout.mode === 'free' ? template.height : undefined,
    flex: layout.mode === 'stack-vertical' || layout.mode === 'stack-horizontal' ? 1 : undefined,
    position: layout.mode === 'free' ? 'absolute' : 'relative',
    left: layout.mode === 'free' ? template.position.x : undefined,
    top: layout.mode === 'free' ? template.position.y : undefined,
    backgroundColor: theme === 'dark' ? '#2a2a2a' : '#f5f5f5',
    borderRadius: 8,
    overflow: 'hidden',
  };

  return (
    <div
      className={`pipeline-widget ${template.isHero ? 'pipeline-widget--hero' : ''}`}
      style={widgetStyles}
      data-widget-id={template.templateId}
      data-widget-def={template.widgetDefId}
    >
      {/* Widget content rendered via widget runtime */}
      <div className="pipeline-widget__content" style={{ width: '100%', height: '100%' }}>
        <PipelineWidgetHost
          templateId={template.templateId}
          widgetDefId={template.widgetDefId}
          name={template.name || template.widgetDefId}
          state={state}
          onStateChange={onStateChange}
          onInteraction={onInteraction}
          theme={theme}
          width={template.width}
          height={template.height}
        />
      </div>
    </div>
  );
};

interface PipelineWidgetHostProps {
  templateId: string;
  widgetDefId: string;
  name: string;
  state: Record<string, unknown>;
  onStateChange: (newState: Record<string, unknown>) => void;
  onInteraction: (action: string) => void;
  theme: 'light' | 'dark';
  width?: number;
  height?: number;
}

/**
 * Host component that renders actual widgets using the widget runtime.
 * Manages iframe sandbox lifecycle and message passing.
 */
const PipelineWidgetHost: React.FC<PipelineWidgetHostProps> = ({
  templateId,
  widgetDefId,
  name,
  state,
  onStateChange,
  onInteraction,
  theme,
  width,
  height,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sandboxHostRef = useRef<WidgetSandboxHost | null>(null);
  const eventBusRef = useRef<EventBus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);

  // Create EventBus once
  useEffect(() => {
    eventBusRef.current = new EventBus();
    return () => {
      eventBusRef.current = null;
    };
  }, []);

  // Mount widget sandbox
  useEffect(() => {
    const container = containerRef.current;
    const eventBus = eventBusRef.current;

    if (!container || !eventBus) return;

    let mounted = true;

    async function loadAndMountWidget() {
      try {
        setIsLoading(true);
        setLoadError(null);

        // Create a widget loader
        const storageBaseUrl = '/api/storage';
        const widgetLoader = new WidgetLoader(storageBaseUrl);

        // Create a minimal widget instance for the loader
        const widgetInstance: WidgetInstance = {
          id: templateId,
          widgetDefId,
          canvasId: `pipeline-${templateId}`,
          position: { x: 0, y: 0 },
          width: width || 300,
          height: height || 200,
          sizePreset: 'custom',
          zIndex: 1,
          rotation: 0,
          state: state,
          metadata: {},
        };

        // Load widget manifest and create sandbox
        const sandboxHost = await widgetLoader.createSandbox(
          widgetInstance,
          'anonymous', // userId for anonymous embed context
          eventBus,
          false // debug disabled
        );

        if (!mounted) {
          return;
        }

        sandboxHostRef.current = sandboxHost;

        // Mount the sandbox into the container
        await sandboxHost.mount(container);

        setIsLoading(false);
        setIsReady(true);

        // Subscribe to widget events
        const unsubStateChange = eventBus.on('widget:stateChanged', (event) => {
          if (event.sourceWidgetId === templateId && event.payload?.state) {
            onStateChange(event.payload.state as Record<string, unknown>);
          }
        });

        // Listen for widget output events (interactions)
        const unsubInteraction = eventBus.on('widget:output', (event) => {
          if (event.sourceWidgetId === templateId) {
            onInteraction('output');
          }
        });

        // Also listen for generic events from the widget
        const unsubEvent = eventBus.on('*', (event) => {
          if (event.sourceWidgetId === templateId && event.type !== 'widget:stateChanged') {
            onInteraction(event.type);
          }
        });

        // Return cleanup for subscriptions
        return () => {
          unsubStateChange();
          unsubInteraction();
          unsubEvent();
        };
      } catch (error) {
        if (mounted) {
          console.error('[PipelineWidgetHost] Failed to load widget:', error);
          setLoadError(error instanceof Error ? error.message : 'Failed to load widget');
          setIsLoading(false);
        }
      }
    }

    const cleanupPromise = loadAndMountWidget();

    return () => {
      mounted = false;

      // Cleanup sandbox host
      if (sandboxHostRef.current) {
        sandboxHostRef.current.unmount();
        sandboxHostRef.current = null;
      }

      // Cleanup event subscriptions
      cleanupPromise.then((cleanup) => cleanup?.());
    };
  }, [templateId, widgetDefId, width, height]); // Don't include state to avoid remounting on state changes

  // Send state updates to widget when state changes externally
  useEffect(() => {
    if (sandboxHostRef.current && isReady) {
      sandboxHostRef.current.setState(state);
    }
  }, [state, isReady]);

  // Loading state
  if (isLoading) {
    return (
      <div
        className="pipeline-widget-host pipeline-widget-host--loading"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          color: theme === 'dark' ? '#888' : '#666',
        }}
      >
        <div className="pipeline-embed__spinner" style={{ width: 20, height: 20 }} />
      </div>
    );
  }

  // Error state - show fallback placeholder
  if (loadError) {
    return (
      <div
        className="pipeline-widget-host pipeline-widget-host--error"
        style={{
          padding: 16,
          textAlign: 'center',
          color: theme === 'dark' ? '#888' : '#666',
        }}
      >
        <div style={{ fontSize: 24, marginBottom: 8, opacity: 0.5 }}>[ ]</div>
        <div style={{ fontWeight: 500 }}>{name}</div>
        <div style={{ fontSize: 12, opacity: 0.7, marginTop: 4 }}>{widgetDefId}</div>
        <div style={{ fontSize: 11, color: '#dc2626', marginTop: 8 }}>
          Widget unavailable
        </div>
      </div>
    );
  }

  // Widget container
  return (
    <div
      ref={containerRef}
      className="pipeline-widget-host"
      style={{
        width: '100%',
        height: '100%',
        minHeight: 100,
      }}
    />
  );
};

interface PurchasePromptProps {
  product: PipelineProduct;
  theme: 'light' | 'dark';
  onPurchase: () => void;
}

const PurchasePrompt: React.FC<PurchasePromptProps> = ({ product, theme, onPurchase }) => {
  const formatPrice = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  return (
    <div
      className="pipeline-purchase-prompt"
      style={{
        padding: 32,
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
      }}
    >
      {product.thumbnailUrl && (
        <img
          src={product.thumbnailUrl}
          alt={product.name}
          style={{
            width: 80,
            height: 80,
            borderRadius: 12,
            objectFit: 'cover',
          }}
        />
      )}

      <div>
        <h3 style={{ margin: 0, marginBottom: 4 }}>{product.name}</h3>
        {product.tagline && (
          <p style={{ margin: 0, opacity: 0.7 }}>{product.tagline}</p>
        )}
      </div>

      <div style={{ fontSize: 24, fontWeight: 600 }}>
        {product.isFree ? 'Free' : formatPrice(product.oneTimePrice || 0)}
      </div>

      <button
        onClick={onPurchase}
        style={{
          padding: '12px 32px',
          fontSize: 16,
          fontWeight: 500,
          border: 'none',
          borderRadius: 8,
          cursor: 'pointer',
          backgroundColor: theme === 'dark' ? '#fff' : '#000',
          color: theme === 'dark' ? '#000' : '#fff',
        }}
      >
        {product.isFree ? 'Get Started' : 'Purchase'}
      </button>

      <p style={{ fontSize: 12, opacity: 0.5 }}>
        One-time purchase. Use forever.
      </p>
    </div>
  );
};

interface PipelineBrandingProps {
  customBranding?: {
    logoUrl?: string;
    primaryColor?: string;
  };
  theme: 'light' | 'dark';
  position?: string;
}

const PipelineBranding: React.FC<PipelineBrandingProps> = ({
  customBranding,
  theme,
  position = 'bottom-right',
}) => {
  const positionStyles: Record<string, React.CSSProperties> = {
    'top-left': { top: 8, left: 8 },
    'top-right': { top: 8, right: 8 },
    'bottom-left': { bottom: 8, left: 8 },
    'bottom-right': { bottom: 8, right: 8 },
  };

  return (
    <a
      href="https://stickernest.com"
      target="_blank"
      rel="noopener noreferrer"
      className="pipeline-branding"
      style={{
        position: 'absolute',
        ...positionStyles[position],
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: '4px 8px',
        borderRadius: 4,
        fontSize: 10,
        fontWeight: 500,
        textDecoration: 'none',
        color: theme === 'dark' ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)',
        backgroundColor: theme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
        transition: 'opacity 0.2s',
      }}
    >
      {customBranding?.logoUrl ? (
        <img src={customBranding.logoUrl} alt="" style={{ height: 12 }} />
      ) : (
        <>
          <span style={{ fontSize: 12 }}>[ ]</span>
          <span>StickerNest</span>
        </>
      )}
    </a>
  );
};

// ==================
// CSS (inline for portability)
// ==================

const styles = `
.pipeline-embed {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  min-height: 200px;
  position: relative;
  box-sizing: border-box;
}

.pipeline-embed--loading,
.pipeline-embed--error {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

.pipeline-embed__loader {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.pipeline-embed__spinner {
  width: 24px;
  height: 24px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  border-radius: 50%;
  animation: pipeline-spin 0.8s linear infinite;
}

@keyframes pipeline-spin {
  to { transform: rotate(360deg); }
}

.pipeline-embed__error {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #dc2626;
}

.pipeline-embed__error-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #dc2626;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
}

.pipeline-widget {
  transition: box-shadow 0.2s;
}

.pipeline-widget:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.pipeline-widget--hero {
  z-index: 1;
}
`;

// Inject styles
if (typeof document !== 'undefined') {
  const styleElement = document.createElement('style');
  styleElement.textContent = styles;
  document.head.appendChild(styleElement);
}

export default EmbeddablePipeline;

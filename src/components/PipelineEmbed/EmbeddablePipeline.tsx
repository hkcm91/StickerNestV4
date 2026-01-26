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

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { usePipelineProductStore } from '../../state/usePipelineProductStore';
import { DemoDataProvider } from '../marketplace/demo/DemoDataProvider';
import { DemoModeOverlay } from '../marketplace/demo/DemoModeOverlay';
import type {
  PipelineProduct,
  PipelineProductDefinition,
  PipelineWidgetTemplate,
  PipelineEmbedConfig,
} from '../../types/pipelineProduct';
import type { DemoDataset } from '../../services/api/store';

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

  // Demo mode props
  /** Enable demo mode - no state persistence, watermark visible */
  demoMode?: boolean;
  /** Show purchase CTA overlay in demo mode */
  showPurchaseCTA?: boolean;
  /** Callback when purchase is clicked in demo mode */
  onPurchaseClick?: () => void;
  /** Demo data sources for widgets that need database data */
  demoDataSources?: Record<string, DemoDataset>;
  /** Product info for demo overlay (price display) */
  demoProductInfo?: {
    name: string;
    price: number | 'Free';
    detailsUrl: string;
  };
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
  // Demo mode props
  demoMode = false,
  showPurchaseCTA = false,
  onPurchaseClick,
  demoDataSources,
  demoProductInfo,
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
        demoMode, // Pass demo mode flag
      });

      if (result) {
        // In demo mode, always allow use (bypass purchase requirement)
        const canUse = demoMode ? true : result.canUse;

        setLoadedPipeline({
          product: result.product,
          definition: result.product.definition as PipelineProductDefinition,
          canUse,
          requiresPurchase: demoMode ? false : !result.canUse,
        });

        if (canUse) {
          onReady?.(result.product);
        } else {
          onPurchaseRequired?.(result.product);
        }
      }
    }

    loadPipeline();
  }, [pipelineSlug, token, theme, sessionId, demoMode, loadEmbeddedPipeline, onReady, onPurchaseRequired]);

  // Handle errors
  useEffect(() => {
    if (error) {
      onError?.(error);
    }
  }, [error, onError]);

  // Auto-save timer (skip in demo mode - no persistence)
  useEffect(() => {
    // Skip auto-save in demo mode
    if (demoMode) {
      return;
    }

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
  }, [activePipeline?.isDirty, activePipeline?.widgetStates, interactionCount, saveSessionState, onStateChange, demoMode]);

  // Save on unmount (skip in demo mode - no persistence)
  useEffect(() => {
    return () => {
      // Skip save in demo mode
      if (demoMode) {
        return;
      }

      if (activePipeline?.isDirty) {
        const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);
        saveSessionState(activePipeline.widgetStates, {
          interactionCount,
          totalTimeSpent: timeSpent,
        });
      }
    };
  }, [demoMode]);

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

  // Wrapper component to optionally add DemoDataProvider
  const PipelineContent = () => (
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
  );

  return (
    <div
      className={`pipeline-embed pipeline-embed--${effectiveTheme} ${demoMode ? 'pipeline-embed--demo' : ''} ${className || ''}`}
      style={{
        ...themeStyles,
        borderRadius: layout.borderRadius ?? 8,
        padding: layout.padding ?? 16,
        position: 'relative',
        ...style,
      }}
    >
      {/* Pipeline Container - wrap with DemoDataProvider in demo mode */}
      {demoMode ? (
        <DemoDataProvider demoData={demoDataSources}>
          <PipelineContent />
        </DemoDataProvider>
      ) : (
        <PipelineContent />
      )}

      {/* Demo Mode Overlay */}
      {demoMode && showPurchaseCTA && demoProductInfo && (
        <DemoModeOverlay
          productName={demoProductInfo.name}
          price={demoProductInfo.price}
          onPurchase={() => onPurchaseClick?.()}
          onViewDetails={() => {
            if (typeof window !== 'undefined') {
              window.location.href = demoProductInfo.detailsUrl;
            }
          }}
        />
      )}

      {/* Branding (hide in demo mode with CTA as it overlaps) */}
      {showBranding && !(demoMode && showPurchaseCTA) && (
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
      {/* Widget content would be rendered here via widget runtime */}
      <div className="pipeline-widget__content">
        <WidgetPlaceholder
          name={template.name || template.widgetDefId}
          widgetDefId={template.widgetDefId}
          state={state}
          onStateChange={onStateChange}
          onInteraction={onInteraction}
          theme={theme}
        />
      </div>
    </div>
  );
};

interface WidgetPlaceholderProps {
  name: string;
  widgetDefId: string;
  state: Record<string, unknown>;
  onStateChange: (newState: Record<string, unknown>) => void;
  onInteraction: (action: string) => void;
  theme: 'light' | 'dark';
}

const WidgetPlaceholder: React.FC<WidgetPlaceholderProps> = ({
  name,
  widgetDefId,
  state,
  onStateChange,
  onInteraction,
  theme,
}) => {
  // This is a placeholder - in production, this would load the actual widget
  // via the widget runtime system

  return (
    <div
      className="widget-placeholder"
      style={{
        padding: 16,
        textAlign: 'center',
        color: theme === 'dark' ? '#888' : '#666',
      }}
    >
      <div className="widget-placeholder__icon" style={{ fontSize: 32, marginBottom: 8 }}>
        [ ]
      </div>
      <div className="widget-placeholder__name" style={{ fontWeight: 500 }}>
        {name}
      </div>
      <div className="widget-placeholder__id" style={{ fontSize: 12, opacity: 0.7 }}>
        {widgetDefId}
      </div>
      {Object.keys(state).length > 0 && (
        <div className="widget-placeholder__state" style={{ marginTop: 8, fontSize: 11 }}>
          State: {JSON.stringify(state).slice(0, 50)}...
        </div>
      )}
    </div>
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

/* Demo mode styles */
.pipeline-embed--demo {
  min-height: 300px;
}

.pipeline-embed--demo .pipeline-embed__container {
  padding-bottom: 60px; /* Space for overlay CTA bar */
}
`;

// Inject styles
if (typeof document !== 'undefined') {
  const styleElement = document.createElement('style');
  styleElement.textContent = styles;
  document.head.appendChild(styleElement);
}

export default EmbeddablePipeline;

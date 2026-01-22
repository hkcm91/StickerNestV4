/**
 * StickerNest v2 - AI-Enhanced Error Boundary
 * React error boundary with AI-powered error analysis and recovery suggestions
 */

import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AIDebugService } from '../../services/dev/AIDebugService';
import { useAIDebugStore } from '../../state/useAIDebugStore';

// ============================================
// Types
// ============================================

interface Props {
  children: ReactNode;
  /** Fallback UI to show when error occurs */
  fallback?: ReactNode | ((props: FallbackProps) => ReactNode);
  /** Called when error is caught */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  /** Whether to show AI analysis */
  showAnalysis?: boolean;
  /** Whether to auto-recover after timeout */
  autoRecoverMs?: number;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorId: string | null;
  isAnalyzing: boolean;
  analysis: string | null;
  recovering: boolean;
}

interface FallbackProps {
  error: Error;
  errorInfo: ErrorInfo | null;
  errorId: string | null;
  analysis: string | null;
  isAnalyzing: boolean;
  reset: () => void;
  analyze: () => void;
}

// ============================================
// Styles
// ============================================

const styles = {
  container: {
    padding: 24,
    background: 'rgba(15, 15, 25, 0.98)',
    border: '1px solid rgba(239, 68, 68, 0.4)',
    borderRadius: 12,
    margin: 16,
    maxWidth: 600,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  icon: {
    fontSize: 32,
  },
  title: {
    color: '#f87171',
    fontSize: 18,
    fontWeight: 600,
    margin: 0,
  },
  subtitle: {
    color: '#94a3b8',
    fontSize: 13,
    margin: 0,
    marginTop: 4,
  },
  errorBox: {
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  errorName: {
    color: '#f87171',
    fontSize: 14,
    fontWeight: 600,
    marginBottom: 4,
  },
  errorMessage: {
    color: '#fca5a5',
    fontSize: 13,
    wordBreak: 'break-word' as const,
    fontFamily: 'monospace',
  },
  stackTrace: {
    background: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 6,
    padding: 12,
    marginTop: 12,
    maxHeight: 150,
    overflow: 'auto',
    fontFamily: 'monospace',
    fontSize: 11,
    color: '#94a3b8',
    whiteSpace: 'pre-wrap' as const,
  },
  analysisBox: {
    background: 'rgba(139, 92, 246, 0.1)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  analysisHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#a78bfa',
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 8,
  },
  analysisText: {
    color: '#e2e8f0',
    fontSize: 13,
    lineHeight: 1.6,
    whiteSpace: 'pre-wrap' as const,
  },
  actions: {
    display: 'flex',
    gap: 12,
    marginTop: 16,
  },
  button: {
    padding: '10px 20px',
    border: 'none',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  primaryButton: {
    background: 'rgba(139, 92, 246, 0.8)',
    color: '#fff',
  },
  secondaryButton: {
    background: 'rgba(100, 116, 139, 0.3)',
    color: '#e2e8f0',
    border: '1px solid rgba(100, 116, 139, 0.4)',
  },
  dangerButton: {
    background: 'rgba(239, 68, 68, 0.8)',
    color: '#fff',
  },
  loadingDots: {
    display: 'inline-flex',
    gap: 4,
    marginLeft: 8,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: '#a78bfa',
    animation: 'bounce 1.4s infinite ease-in-out both',
  },
};

// ============================================
// Default Fallback UI
// ============================================

const DefaultFallback: React.FC<FallbackProps> = ({
  error,
  errorInfo,
  analysis,
  isAnalyzing,
  reset,
  analyze,
}) => {
  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.icon}>💥</span>
        <div>
          <h2 style={styles.title}>Something went wrong</h2>
          <p style={styles.subtitle}>
            The application encountered an error. AI analysis available.
          </p>
        </div>
      </div>

      {/* Error Details */}
      <div style={styles.errorBox}>
        <div style={styles.errorName}>{error.name}</div>
        <div style={styles.errorMessage}>{error.message}</div>
        {error.stack && (
          <div style={styles.stackTrace}>
            {error.stack.split('\n').slice(0, 8).join('\n')}
          </div>
        )}
      </div>

      {/* AI Analysis */}
      {(analysis || isAnalyzing) && (
        <div style={styles.analysisBox}>
          <div style={styles.analysisHeader}>
            <span>🤖</span>
            AI Analysis
            {isAnalyzing && (
              <div style={styles.loadingDots}>
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    style={{
                      ...styles.dot,
                      animationDelay: `${i * 0.16}s`,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
          {analysis && <div style={styles.analysisText}>{analysis}</div>}
          {isAnalyzing && !analysis && (
            <div style={{ color: '#94a3b8', fontSize: 12 }}>
              Analyzing error with AI...
            </div>
          )}
        </div>
      )}

      {/* Component Stack */}
      {errorInfo?.componentStack && (
        <details style={{ marginBottom: 16 }}>
          <summary style={{ color: '#94a3b8', fontSize: 12, cursor: 'pointer' }}>
            Component Stack
          </summary>
          <div style={{ ...styles.stackTrace, marginTop: 8 }}>
            {errorInfo.componentStack}
          </div>
        </details>
      )}

      {/* Actions */}
      <div style={styles.actions}>
        <button
          style={{ ...styles.button, ...styles.primaryButton }}
          onClick={reset}
        >
          Try Again
        </button>
        {!analysis && !isAnalyzing && (
          <button
            style={{ ...styles.button, ...styles.secondaryButton }}
            onClick={analyze}
          >
            🤖 Analyze with AI
          </button>
        )}
        <button
          style={{ ...styles.button, ...styles.secondaryButton }}
          onClick={() => window.location.reload()}
        >
          Reload Page
        </button>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1); }
        }
      `}</style>
    </div>
  );
};

// ============================================
// Error Boundary Component
// ============================================

export class AIErrorBoundary extends Component<Props, State> {
  private autoRecoverTimer?: ReturnType<typeof setTimeout>;

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      isAnalyzing: false,
      analysis: null,
      recovering: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Capture error for AI analysis
    const errorId = AIDebugService.captureError(error, {
      componentStack: errorInfo.componentStack || undefined,
    });

    this.setState({ errorInfo, errorId });

    // Add to store for AI Debug Assistant
    useAIDebugStore.getState().addError({
      id: errorId,
      error,
      context: { componentStack: errorInfo.componentStack || undefined },
      timestamp: Date.now(),
      analyzed: false,
    });

    // Call onError callback if provided
    this.props.onError?.(error, errorInfo);

    // Auto-analyze if enabled
    if (this.props.showAnalysis !== false) {
      this.analyzeError();
    }

    // Auto-recover if enabled
    if (this.props.autoRecoverMs) {
      this.autoRecoverTimer = setTimeout(() => {
        this.reset();
      }, this.props.autoRecoverMs);
    }

    // Log to console
    console.error('[AIErrorBoundary] Caught error:', error);
    console.error('[AIErrorBoundary] Component stack:', errorInfo.componentStack);
  }

  componentWillUnmount(): void {
    if (this.autoRecoverTimer) {
      clearTimeout(this.autoRecoverTimer);
    }
  }

  analyzeError = async (): Promise<void> => {
    const { error } = this.state;
    if (!error || this.state.isAnalyzing) return;

    this.setState({ isAnalyzing: true });

    try {
      const analysis = await AIDebugService.explainError(error, {
        componentStack: this.state.errorInfo?.componentStack || undefined,
      });
      this.setState({ analysis, isAnalyzing: false });
    } catch (err) {
      console.error('[AIErrorBoundary] Analysis failed:', err);
      this.setState({
        analysis: 'Unable to analyze error. Please check the console for details.',
        isAnalyzing: false,
      });
    }
  };

  reset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      isAnalyzing: false,
      analysis: null,
      recovering: false,
    });
  };

  render(): ReactNode {
    const { hasError, error, errorInfo, errorId, isAnalyzing, analysis } = this.state;
    const { children, fallback } = this.props;

    if (hasError && error) {
      const fallbackProps: FallbackProps = {
        error,
        errorInfo,
        errorId,
        analysis,
        isAnalyzing,
        reset: this.reset,
        analyze: this.analyzeError,
      };

      // Custom fallback
      if (fallback) {
        if (typeof fallback === 'function') {
          return fallback(fallbackProps);
        }
        return fallback;
      }

      // Default fallback
      return <DefaultFallback {...fallbackProps} />;
    }

    return children;
  }
}

// ============================================
// Hook for Functional Components
// ============================================

/**
 * Hook to manually trigger error capture for AI analysis
 */
export function useAIErrorCapture() {
  const captureError = (error: Error, context?: { componentStack?: string }) => {
    const errorId = AIDebugService.captureError(error, context);
    useAIDebugStore.getState().addError({
      id: errorId,
      error,
      context: context || {},
      timestamp: Date.now(),
      analyzed: false,
    });
    return errorId;
  };

  const recordAction = (action: string) => {
    AIDebugService.recordAction(action);
  };

  return { captureError, recordAction };
}

export default AIErrorBoundary;

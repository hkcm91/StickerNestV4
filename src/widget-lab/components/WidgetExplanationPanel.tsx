/**
 * Widget Explanation Panel
 * Displays AI-generated explanations for widgets
 * Shows summary, features, and data flow information
 */

import React, { useState, useCallback } from 'react';
import { theme } from '../theme';
import { getWidgetExplainer, type WidgetExplanation } from '../../ai/AIWidgetExplainer';
import { useWidgetExplanationStore } from '../../state/useWidgetExplanationStore';
import type { WidgetManifest } from '../../types/manifest';

export interface WidgetExplanationPanelProps {
  manifest: WidgetManifest;
  html: string;
  compact?: boolean;
}

export const WidgetExplanationPanel: React.FC<WidgetExplanationPanelProps> = ({
  manifest,
  html,
  compact = false,
}) => {
  const [error, setError] = useState<string | null>(null);

  const {
    getExplanation,
    setExplanation,
    hasExplanation,
    isLoading,
    setLoading,
  } = useWidgetExplanationStore();

  const widgetId = manifest.id;
  const version = manifest.version;
  const explanation = getExplanation(widgetId, version);
  const loading = isLoading(widgetId);
  const hasExisting = hasExplanation(widgetId, version);

  const handleExplain = useCallback(async (forceRefresh = false) => {
    setError(null);
    setLoading(widgetId, true);

    try {
      const explainer = getWidgetExplainer();
      const result = await explainer.explain(manifest, html, forceRefresh);
      setExplanation(widgetId, version, result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate explanation');
    } finally {
      setLoading(widgetId, false);
    }
  }, [manifest, html, widgetId, version, setExplanation, setLoading]);

  // Compact view - just shows summary with explain button
  if (compact) {
    return (
      <div style={{
        padding: '8px 12px',
        background: theme.bg.tertiary,
        borderRadius: '6px',
        fontSize: '12px',
      }}>
        {loading ? (
          <div style={{ color: theme.text.tertiary, fontStyle: 'italic' }}>
            Analyzing widget...
          </div>
        ) : explanation ? (
          <div style={{ color: theme.text.secondary, lineHeight: 1.5 }}>
            {explanation.summary}
          </div>
        ) : (
          <button
            onClick={() => handleExplain()}
            style={{
              background: 'transparent',
              border: 'none',
              color: theme.accent,
              fontSize: '12px',
              cursor: 'pointer',
              padding: 0,
              textDecoration: 'underline',
            }}
          >
            What does this widget do?
          </button>
        )}
      </div>
    );
  }

  // Full view with all details
  return (
    <div style={{
      background: theme.bg.tertiary,
      borderRadius: '8px',
      overflow: 'hidden',
    }}>
      {/* Header */}
      <div style={{
        padding: '10px 14px',
        borderBottom: `1px solid ${theme.border}`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div style={{
          fontSize: '11px',
          fontWeight: 500,
          color: theme.text.secondary,
          textTransform: 'uppercase',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
        }}>
          <span style={{ fontSize: '14px' }}>&#x1F9E0;</span>
          AI Explanation
        </div>
        <button
          onClick={() => handleExplain(hasExisting)}
          disabled={loading}
          style={{
            padding: '4px 10px',
            background: loading ? theme.bg.secondary : theme.accentMuted,
            border: 'none',
            borderRadius: '4px',
            color: loading ? theme.text.tertiary : theme.accent,
            fontSize: '10px',
            cursor: loading ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          {loading ? (
            <>
              <LoadingSpinner />
              Analyzing...
            </>
          ) : hasExisting ? (
            'Refresh'
          ) : (
            'Explain'
          )}
        </button>
      </div>

      {/* Content */}
      <div style={{ padding: '14px' }}>
        {error && (
          <div style={{
            padding: '10px',
            background: 'rgba(239, 68, 68, 0.1)',
            borderRadius: '6px',
            color: theme.error,
            fontSize: '12px',
            marginBottom: '12px',
          }}>
            {error}
          </div>
        )}

        {loading && !explanation ? (
          <div style={{
            padding: '20px',
            textAlign: 'center',
            color: theme.text.tertiary,
            fontSize: '13px',
          }}>
            <LoadingSpinner size={20} />
            <div style={{ marginTop: '8px' }}>Analyzing widget code...</div>
          </div>
        ) : explanation ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Summary */}
            <div>
              <div style={{
                fontSize: '14px',
                fontWeight: 500,
                color: theme.text.primary,
                lineHeight: 1.5,
              }}>
                {explanation.summary}
              </div>
            </div>

            {/* Functionality */}
            {explanation.functionality && explanation.functionality !== explanation.summary && (
              <div>
                <div style={{
                  fontSize: '10px',
                  fontWeight: 500,
                  color: theme.text.tertiary,
                  textTransform: 'uppercase',
                  marginBottom: '6px',
                }}>
                  How it works
                </div>
                <div style={{
                  fontSize: '12px',
                  color: theme.text.secondary,
                  lineHeight: 1.6,
                }}>
                  {explanation.functionality}
                </div>
              </div>
            )}

            {/* Features */}
            {explanation.features && explanation.features.length > 0 && (
              <div>
                <div style={{
                  fontSize: '10px',
                  fontWeight: 500,
                  color: theme.text.tertiary,
                  textTransform: 'uppercase',
                  marginBottom: '6px',
                }}>
                  Features
                </div>
                <ul style={{
                  margin: 0,
                  paddingLeft: '16px',
                  fontSize: '12px',
                  color: theme.text.secondary,
                  lineHeight: 1.8,
                }}>
                  {explanation.features.map((feature, i) => (
                    <li key={i}>{feature}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Data Flow */}
            {explanation.dataFlow && (
              <div>
                <div style={{
                  fontSize: '10px',
                  fontWeight: 500,
                  color: theme.text.tertiary,
                  textTransform: 'uppercase',
                  marginBottom: '6px',
                }}>
                  Data Flow
                </div>
                <div style={{
                  fontSize: '12px',
                  color: theme.text.secondary,
                  lineHeight: 1.6,
                  padding: '8px 10px',
                  background: theme.bg.secondary,
                  borderRadius: '4px',
                  borderLeft: `2px solid ${theme.accent}`,
                }}>
                  {explanation.dataFlow}
                </div>
              </div>
            )}

            {/* Use Case */}
            {explanation.useCase && (
              <div>
                <div style={{
                  fontSize: '10px',
                  fontWeight: 500,
                  color: theme.text.tertiary,
                  textTransform: 'uppercase',
                  marginBottom: '6px',
                }}>
                  When to use
                </div>
                <div style={{
                  fontSize: '12px',
                  color: theme.success,
                  lineHeight: 1.6,
                  fontStyle: 'italic',
                }}>
                  {explanation.useCase}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div style={{
            padding: '20px',
            textAlign: 'center',
            color: theme.text.tertiary,
            fontSize: '13px',
          }}>
            <div style={{ marginBottom: '8px' }}>
              Click "Explain" to generate an AI description of what this widget does.
            </div>
            <div style={{ fontSize: '11px' }}>
              Powered by AI analysis of the widget's code and manifest.
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/** Simple loading spinner */
const LoadingSpinner: React.FC<{ size?: number }> = ({ size = 12 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    style={{
      animation: 'spin 1s linear infinite',
    }}
  >
    <style>
      {`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}
    </style>
    <circle
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="3"
      fill="none"
      strokeDasharray="31.4 31.4"
      strokeLinecap="round"
    />
  </svg>
);

export default WidgetExplanationPanel;

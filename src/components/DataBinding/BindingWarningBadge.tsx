/**
 * Binding Warning Badge Component
 *
 * Displays warnings for missing or incompatible field mappings.
 * Can be shown as inline badge or expandable panel.
 */

import React, { useState, useCallback } from 'react';
import { AlertTriangle, X, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import type { BindingWarning } from '../../types/data-api';

// ============================================
// Types
// ============================================

interface BindingWarningBadgeProps {
  /** List of binding warnings */
  warnings: BindingWarning[];
  /** Variant: badge (inline) or panel (expandable) */
  variant?: 'badge' | 'panel';
  /** Callback to open binding configuration */
  onConfigure?: () => void;
  /** Callback to dismiss warnings */
  onDismiss?: () => void;
  /** Show configure button */
  showConfigureButton?: boolean;
  /** Accent color */
  accentColor?: string;
}

// ============================================
// Warning Code Messages
// ============================================

const WARNING_MESSAGES: Record<string, string> = {
  FIELD_MISSING: 'Field no longer exists in schema',
  TYPE_MISMATCH: 'Field type is not compatible',
  REQUIRED_UNMAPPED: 'Required field is not mapped',
};

// ============================================
// Badge Variant
// ============================================

const WarningBadge: React.FC<BindingWarningBadgeProps> = ({
  warnings,
  onConfigure,
  accentColor = '#f59e0b',
}) => {
  if (warnings.length === 0) return null;

  return (
    <button
      onClick={onConfigure}
      title={`${warnings.length} binding warning${warnings.length > 1 ? 's' : ''}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '4px 8px',
        background: 'rgba(245, 158, 11, 0.15)',
        border: '1px solid rgba(245, 158, 11, 0.3)',
        borderRadius: 4,
        color: '#fbbf24',
        fontSize: 11,
        fontWeight: 500,
        cursor: onConfigure ? 'pointer' : 'default',
        transition: 'all 0.2s ease',
      }}
    >
      <AlertTriangle size={12} />
      <span>{warnings.length}</span>
    </button>
  );
};

// ============================================
// Panel Variant
// ============================================

const WarningPanel: React.FC<BindingWarningBadgeProps> = ({
  warnings,
  onConfigure,
  onDismiss,
  showConfigureButton = true,
  accentColor = '#f59e0b',
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [isDismissed, setIsDismissed] = useState(false);

  const handleDismiss = useCallback(() => {
    setIsDismissed(true);
    onDismiss?.();
  }, [onDismiss]);

  if (warnings.length === 0 || isDismissed) return null;

  return (
    <div
      style={{
        background: 'rgba(245, 158, 11, 0.1)',
        border: '1px solid rgba(245, 158, 11, 0.25)',
        borderRadius: 8,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 12px',
          cursor: 'pointer',
        }}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={16} style={{ color: '#fbbf24' }} />
          <span style={{ fontSize: 13, fontWeight: 500, color: '#fbbf24' }}>
            Binding Warning{warnings.length > 1 ? 's' : ''}
          </span>
          <span
            style={{
              fontSize: 11,
              color: '#fcd34d',
              background: 'rgba(252, 211, 77, 0.2)',
              padding: '2px 6px',
              borderRadius: 10,
            }}
          >
            {warnings.length}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDismiss();
            }}
            style={{
              background: 'none',
              border: 'none',
              padding: 4,
              cursor: 'pointer',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title="Dismiss"
          >
            <X size={14} />
          </button>
          {isExpanded ? (
            <ChevronUp size={14} style={{ color: '#94a3b8' }} />
          ) : (
            <ChevronDown size={14} style={{ color: '#94a3b8' }} />
          )}
        </div>
      </div>

      {/* Content */}
      {isExpanded && (
        <div
          style={{
            padding: '0 12px 12px',
          }}
        >
          <p style={{ fontSize: 12, color: '#cbd5e1', margin: '0 0 12px' }}>
            Some mapped fields have issues:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {warnings.map((warning, index) => (
              <div
                key={`${warning.role}-${warning.field}-${index}`}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: '8px 10px',
                  background: 'rgba(0, 0, 0, 0.2)',
                  borderRadius: 6,
                }}
              >
                <div
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: '#fbbf24',
                    marginTop: 5,
                    flexShrink: 0,
                  }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: '#e2e8f0' }}>
                    <strong>"{warning.role}"</strong>
                    {warning.field && (
                      <>
                        <span style={{ color: '#94a3b8' }}> mapped to </span>
                        <strong>"{warning.field}"</strong>
                      </>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
                    {warning.message || WARNING_MESSAGES[warning.code] || warning.code}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          {showConfigureButton && onConfigure && (
            <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
              <button
                onClick={onConfigure}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '8px 14px',
                  background: 'rgba(251, 191, 36, 0.2)',
                  border: '1px solid rgba(251, 191, 36, 0.3)',
                  borderRadius: 6,
                  color: '#fbbf24',
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                }}
              >
                <Settings size={14} />
                Reconfigure Binding
              </button>
              <button
                onClick={handleDismiss}
                style={{
                  padding: '8px 14px',
                  background: 'transparent',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: 6,
                  color: '#94a3b8',
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                Dismiss
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================
// Main Component
// ============================================

export const BindingWarningBadge: React.FC<BindingWarningBadgeProps> = (props) => {
  const { variant = 'badge' } = props;

  if (props.warnings.length === 0) return null;

  if (variant === 'panel') {
    return <WarningPanel {...props} />;
  }

  return <WarningBadge {...props} />;
};

// ============================================
// Inline Warning (for field-level display)
// ============================================

interface InlineWarningProps {
  warning: BindingWarning;
}

export const InlineWarning: React.FC<InlineWarningProps> = ({ warning }) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '4px 8px',
        background: 'rgba(245, 158, 11, 0.1)',
        borderRadius: 4,
        fontSize: 11,
        color: '#fbbf24',
      }}
    >
      <AlertTriangle size={12} />
      <span>{warning.message || WARNING_MESSAGES[warning.code] || 'Binding issue'}</span>
    </div>
  );
};

export default BindingWarningBadge;

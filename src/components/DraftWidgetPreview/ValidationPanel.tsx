/**
 * StickerNest - ValidationPanel Component
 * Displays validation results for draft widgets
 */

import React from 'react';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import type { ValidationResult, ValidationError, ValidationWarning } from '../../types/widgetLab';

export interface ValidationPanelProps {
  /** Validation results */
  validation: ValidationResult | null;
  /** Whether validation is in progress */
  isValidating?: boolean;
  /** Called to run validation */
  onValidate?: () => void;
}

const ErrorItem: React.FC<{ error: ValidationError }> = ({ error }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 8,
      padding: '8px 12px',
      background: 'rgba(239, 68, 68, 0.1)',
      borderRadius: 6,
      borderLeft: '3px solid #ef4444',
    }}
  >
    <SNIcon name="alertCircle" size={14} style={{ color: '#ef4444', marginTop: 2 }} />
    <div>
      <div style={{ fontSize: 11, fontWeight: 600, color: '#ef4444', marginBottom: 2 }}>
        {error.code}
      </div>
      <div style={{ fontSize: 12, color: 'rgba(255, 255, 255, 0.8)' }}>
        {error.message}
      </div>
      {error.field && (
        <div style={{ fontSize: 10, color: 'rgba(255, 255, 255, 0.5)', marginTop: 4 }}>
          Field: <code style={{ background: 'rgba(255, 255, 255, 0.1)', padding: '1px 4px', borderRadius: 2 }}>{error.field}</code>
        </div>
      )}
    </div>
  </div>
);

const WarningItem: React.FC<{ warning: ValidationWarning }> = ({ warning }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-start',
      gap: 8,
      padding: '8px 12px',
      background: 'rgba(245, 158, 11, 0.1)',
      borderRadius: 6,
      borderLeft: '3px solid #f59e0b',
    }}
  >
    <SNIcon name="alertTriangle" size={14} style={{ color: '#f59e0b', marginTop: 2 }} />
    <div>
      <div style={{ fontSize: 11, fontWeight: 600, color: '#f59e0b', marginBottom: 2 }}>
        {warning.code}
      </div>
      <div style={{ fontSize: 12, color: 'rgba(255, 255, 255, 0.8)' }}>
        {warning.message}
      </div>
      {warning.suggestion && (
        <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.6)', marginTop: 4, fontStyle: 'italic' }}>
          💡 {warning.suggestion}
        </div>
      )}
    </div>
  </div>
);

export const ValidationPanel: React.FC<ValidationPanelProps> = ({
  validation,
  isValidating = false,
  onValidate,
}) => {
  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: 16,
    background: 'rgba(20, 20, 30, 0.6)',
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  };

  const titleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.9)',
  };

  const summaryStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    background: validation?.valid
      ? 'rgba(34, 197, 94, 0.1)'
      : 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    border: `1px solid ${validation?.valid ? '#22c55e40' : '#ef444440'}`,
  };

  const statusIconStyle: React.CSSProperties = {
    color: validation?.valid ? '#22c55e' : '#ef4444',
  };

  const issuesContainerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    maxHeight: 300,
    overflowY: 'auto',
  };

  const emptyStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    color: 'rgba(255, 255, 255, 0.5)',
    textAlign: 'center',
  };

  if (!validation && !isValidating) {
    return (
      <div style={containerStyle}>
        <div style={headerStyle}>
          <div style={titleStyle}>
            <SNIcon name="checkCircle" size={14} />
            <span>Validation</span>
          </div>
        </div>

        <div style={emptyStyle}>
          <SNIcon name="search" size={24} style={{ marginBottom: 8, opacity: 0.5 }} />
          <div style={{ fontSize: 12, marginBottom: 12 }}>No validation run yet</div>
          <SNButton
            size="sm"
            variant="primary"
            leftIcon="play"
            onClick={onValidate}
          >
            Run Validation
          </SNButton>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <div style={titleStyle}>
          <SNIcon name="checkCircle" size={14} />
          <span>Validation</span>
        </div>
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon={isValidating ? 'loader' : 'refreshCw'}
          onClick={onValidate}
          disabled={isValidating}
        >
          {isValidating ? 'Validating...' : 'Re-validate'}
        </SNButton>
      </div>

      {/* Summary */}
      {validation && (
        <div style={summaryStyle}>
          <SNIcon
            name={validation.valid ? 'checkCircle' : 'xCircle'}
            size={20}
            style={statusIconStyle}
          />
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255, 255, 255, 0.9)' }}>
              {validation.valid ? 'All checks passed' : 'Validation failed'}
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.6)', marginTop: 2 }}>
              {validation.errors.length} error{validation.errors.length !== 1 ? 's' : ''} · {validation.warnings.length} warning{validation.warnings.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
      )}

      {/* Errors */}
      {validation && validation.errors.length > 0 && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#ef4444', marginBottom: 8 }}>
            Errors ({validation.errors.length})
          </div>
          <div style={issuesContainerStyle}>
            {validation.errors.map((error, index) => (
              <ErrorItem key={`error-${index}`} error={error} />
            ))}
          </div>
        </div>
      )}

      {/* Warnings */}
      {validation && validation.warnings.length > 0 && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#f59e0b', marginBottom: 8 }}>
            Warnings ({validation.warnings.length})
          </div>
          <div style={issuesContainerStyle}>
            {validation.warnings.map((warning, index) => (
              <WarningItem key={`warning-${index}`} warning={warning} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ValidationPanel;

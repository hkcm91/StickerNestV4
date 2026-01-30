/**
 * StickerNest - TestResultsPanel Component
 * Displays test results for draft widgets
 */

import React from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import type { TestResult } from '../../types/widgetLab';

export interface TestResultsPanelProps {
  /** Test results to display */
  results: TestResult[];
  /** Whether tests are running */
  isTesting?: boolean;
  /** Called to run tests */
  onRunTests?: () => void;
}

const TestResultItem: React.FC<{ result: TestResult }> = ({ result }) => {
  const statusColor = result.passed ? '#22c55e' : '#ef4444';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '10px 12px',
        background: result.passed ? 'rgba(34, 197, 94, 0.05)' : 'rgba(239, 68, 68, 0.05)',
        borderRadius: 6,
        borderLeft: `3px solid ${statusColor}`,
      }}
    >
      <SNIcon
        name={result.passed ? 'checkCircle' : 'xCircle'}
        size={16}
        style={{ color: statusColor }}
      />

      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 12, fontWeight: 500, color: 'rgba(255, 255, 255, 0.9)' }}>
          {result.name}
        </div>
        {result.message && (
          <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.6)', marginTop: 2 }}>
            {result.message}
          </div>
        )}
        {result.error && (
          <div style={{ fontSize: 11, color: '#ef4444', marginTop: 4, fontFamily: 'monospace' }}>
            {result.error}
          </div>
        )}
      </div>

      <div style={{ fontSize: 10, color: 'rgba(255, 255, 255, 0.4)', fontFamily: 'monospace' }}>
        {result.duration}ms
      </div>
    </div>
  );
};

export const TestResultsPanel: React.FC<TestResultsPanelProps> = ({
  results,
  isTesting = false,
  onRunTests,
}) => {
  const passedCount = results.filter(r => r.passed).length;
  const failedCount = results.filter(r => !r.passed).length;
  const totalDuration = results.reduce((sum, r) => sum + (r.duration || 0), 0);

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
    gap: 16,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 8,
  };

  const statStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
  };

  const resultsListStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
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

  if (results.length === 0 && !isTesting) {
    return (
      <div style={containerStyle}>
        <div style={headerStyle}>
          <div style={titleStyle}>
            <SNIcon name="testTube" size={14} />
            <span>Test Results</span>
          </div>
        </div>

        <div style={emptyStyle}>
          <SNIcon name="testTube" size={24} style={{ marginBottom: 8, opacity: 0.5 }} />
          <div style={{ fontSize: 12, marginBottom: 12 }}>No tests run yet</div>
          <SNButton
            size="sm"
            variant="primary"
            leftIcon="play"
            onClick={onRunTests}
          >
            Run Tests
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
          <SNIcon name="testTube" size={14} />
          <span>Test Results</span>
        </div>
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon={isTesting ? 'loader' : 'play'}
          onClick={onRunTests}
          disabled={isTesting}
        >
          {isTesting ? 'Running...' : 'Run Tests'}
        </SNButton>
      </div>

      {/* Summary */}
      {results.length > 0 && (
        <div style={summaryStyle}>
          <div style={{ ...statStyle, color: '#22c55e' }}>
            <SNIcon name="checkCircle" size={14} />
            <span>{passedCount} passed</span>
          </div>
          {failedCount > 0 && (
            <div style={{ ...statStyle, color: '#ef4444' }}>
              <SNIcon name="xCircle" size={14} />
              <span>{failedCount} failed</span>
            </div>
          )}
          <div style={{ ...statStyle, color: 'rgba(255, 255, 255, 0.5)', marginLeft: 'auto' }}>
            <SNIcon name="clock" size={14} />
            <span>{totalDuration}ms</span>
          </div>
        </div>
      )}

      {/* Progress indicator while testing */}
      {isTesting && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: 16,
            color: 'rgba(255, 255, 255, 0.7)',
          }}
        >
          <SNIcon name="loader" size={16} style={{ animation: 'spin 1s linear infinite' }} />
          <span style={{ fontSize: 12 }}>Running tests...</span>
        </div>
      )}

      {/* Results list */}
      {results.length > 0 && (
        <div style={resultsListStyle}>
          {results.map((result) => (
            <TestResultItem key={result.testId} result={result} />
          ))}
        </div>
      )}
    </div>
  );
};

export default TestResultsPanel;

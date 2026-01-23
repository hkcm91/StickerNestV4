/**
 * StickerNest v2 - Test Reports Dashboard
 * Visual test results with AI-powered failure analysis
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  useTestReportStore,
  selectSelectedReport,
  selectFilteredTests,
  type ReportComparison,
} from '../../state/useTestReportStore';
import type {
  TestReport,
  TestResult,
  FailurePattern,
  TestTrend,
  BrowserComparison,
  FlakyTestInfo,
  FlakyTestSummary,
  CoverageReport,
  FileCoverage,
} from '../../services/dev/TestReportService';

// ============================================
// Stats Card Component
// ============================================

function StatCard({
  label,
  value,
  color,
  percentage,
}: {
  label: string;
  value: number;
  color: string;
  percentage?: number;
}) {
  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '16px',
        flex: 1,
        minWidth: '140px',
      }}
    >
      <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
        <span style={{ color, fontSize: '28px', fontWeight: 600 }}>{value}</span>
        {percentage !== undefined && (
          <span style={{ color: '#6b7280', fontSize: '12px' }}>
            ({percentage}%)
          </span>
        )}
      </div>
    </div>
  );
}

// ============================================
// Pass Rate Indicator
// ============================================

function PassRateRing({ rate }: { rate: number }) {
  const radius = 45;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (rate / 100) * circumference;

  const color = rate >= 90 ? '#10b981' : rate >= 70 ? '#f59e0b' : '#ef4444';

  return (
    <div style={{ position: 'relative', width: '120px', height: '120px' }}>
      <svg width="120" height="120" style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke="#374151"
          strokeWidth="10"
        />
        <circle
          cx="60"
          cy="60"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span style={{ color, fontSize: '24px', fontWeight: 600 }}>{rate}%</span>
        <span style={{ color: '#6b7280', fontSize: '11px' }}>Pass Rate</span>
      </div>
    </div>
  );
}

// ============================================
// Test Result Row
// ============================================

function TestResultRow({
  test,
  onSelect,
}: {
  test: TestResult;
  onSelect: () => void;
}) {
  const statusColors: Record<string, string> = {
    passed: '#10b981',
    failed: '#ef4444',
    skipped: '#6b7280',
    timedOut: '#f59e0b',
    interrupted: '#8b5cf6',
  };

  const statusIcons: Record<string, string> = {
    passed: '✓',
    failed: '✕',
    skipped: '⊘',
    timedOut: '⏱',
    interrupted: '⚠',
  };

  return (
    <div
      onClick={onSelect}
      style={{
        display: 'flex',
        alignItems: 'center',
        padding: '12px 16px',
        background: '#1f2937',
        borderRadius: '8px',
        marginBottom: '8px',
        cursor: 'pointer',
        transition: 'background 0.2s',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = '#374151';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = '#1f2937';
      }}
    >
      {/* Status Icon */}
      <div
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '50%',
          background: `${statusColors[test.status]}20`,
          color: statusColors[test.status],
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 600,
          fontSize: '14px',
          marginRight: '12px',
        }}
      >
        {statusIcons[test.status]}
      </div>

      {/* Test Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            color: 'white',
            fontSize: '13px',
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {test.title}
        </div>
        <div style={{ color: '#6b7280', fontSize: '11px', marginTop: '2px' }}>
          {test.file}:{test.line}
        </div>
      </div>

      {/* Duration & Retries */}
      <div style={{ textAlign: 'right' }}>
        <div style={{ color: '#9ca3af', fontSize: '12px' }}>
          {(test.duration / 1000).toFixed(2)}s
        </div>
        {test.retries > 0 && (
          <div style={{ color: '#f59e0b', fontSize: '10px' }}>
            {test.retries} retry
          </div>
        )}
      </div>

      {/* Browser */}
      <div
        style={{
          marginLeft: '16px',
          padding: '4px 8px',
          background: '#374151',
          borderRadius: '4px',
          fontSize: '10px',
          color: '#9ca3af',
          textTransform: 'capitalize',
        }}
      >
        {test.browserName}
      </div>
    </div>
  );
}

// ============================================
// Test Detail Modal
// ============================================

function TestDetailModal({
  test,
  onClose,
}: {
  test: TestResult;
  onClose: () => void;
}) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.8)',
        zIndex: 10000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: '#111827',
          borderRadius: '16px',
          width: '100%',
          maxWidth: '800px',
          maxHeight: '80vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px',
            borderBottom: '1px solid #374151',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <div>
            <h2 style={{ margin: 0, color: 'white', fontSize: '18px' }}>
              {test.title}
            </h2>
            <p style={{ margin: '8px 0 0', color: '#6b7280', fontSize: '12px' }}>
              {test.file}:{test.line}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent',
              border: 'none',
              color: '#6b7280',
              fontSize: '20px',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '20px' }}>
          {/* Status */}
          <div style={{ marginBottom: '20px' }}>
            <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
              Status
            </div>
            <div
              style={{
                display: 'inline-block',
                padding: '6px 12px',
                borderRadius: '6px',
                background:
                  test.status === 'passed'
                    ? '#065f4620'
                    : test.status === 'failed'
                      ? '#7f1d1d20'
                      : '#374151',
                color:
                  test.status === 'passed'
                    ? '#10b981'
                    : test.status === 'failed'
                      ? '#ef4444'
                      : '#9ca3af',
                fontSize: '13px',
                fontWeight: 500,
                textTransform: 'uppercase',
              }}
            >
              {test.status}
            </div>
          </div>

          {/* Error */}
          {test.error && (
            <div style={{ marginBottom: '20px' }}>
              <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
                Error
              </div>
              <div
                style={{
                  background: '#7f1d1d20',
                  border: '1px solid #7f1d1d',
                  borderRadius: '8px',
                  padding: '12px',
                }}
              >
                <div style={{ color: '#fca5a5', fontSize: '13px', marginBottom: '8px' }}>
                  {test.error.message}
                </div>
                {test.error.stack && (
                  <pre
                    style={{
                      margin: 0,
                      color: '#6b7280',
                      fontSize: '11px',
                      fontFamily: 'Monaco, Consolas, monospace',
                      overflow: 'auto',
                      maxHeight: '200px',
                    }}
                  >
                    {test.error.stack}
                  </pre>
                )}
              </div>
            </div>
          )}

          {/* Attachments */}
          {test.attachments.length > 0 && (
            <div>
              <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
                Attachments
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {test.attachments.map((att, i) => (
                  <div
                    key={i}
                    style={{
                      background: '#374151',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span>📎</span>
                    <span style={{ color: '#e5e7eb', fontSize: '12px' }}>
                      {att.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================
// Failure Pattern Card
// ============================================

function FailurePatternCard({ pattern }: { pattern: FailurePattern }) {
  const severityColors = {
    minor: '#6b7280',
    major: '#f59e0b',
    critical: '#ef4444',
  };

  const categoryIcons = {
    selector: '🎯',
    timing: '⏱️',
    network: '🌐',
    assertion: '✅',
    setup: '⚙️',
    unknown: '❓',
  };

  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '16px',
        borderLeft: `4px solid ${severityColors[pattern.severity]}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        <span style={{ fontSize: '20px' }}>{categoryIcons[pattern.category]}</span>
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '8px',
            }}
          >
            <span style={{ color: 'white', fontSize: '14px', fontWeight: 500 }}>
              {pattern.pattern}
            </span>
            <span
              style={{
                padding: '2px 8px',
                borderRadius: '12px',
                background: `${severityColors[pattern.severity]}20`,
                color: severityColors[pattern.severity],
                fontSize: '11px',
                textTransform: 'uppercase',
              }}
            >
              {pattern.severity}
            </span>
          </div>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '12px' }}>
            Affects {pattern.count} test(s)
          </div>
          <div
            style={{
              background: '#065f4620',
              borderRadius: '8px',
              padding: '12px',
            }}
          >
            <div style={{ color: '#10b981', fontSize: '11px', marginBottom: '4px' }}>
              💡 Suggested Fix
            </div>
            <div style={{ color: '#a7f3d0', fontSize: '12px' }}>
              {pattern.suggestedFix}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Trend Chart (Simple)
// ============================================

function TrendChart({ trends }: { trends: TestTrend[] }) {
  if (trends.length < 2) {
    return (
      <div style={{ color: '#6b7280', textAlign: 'center', padding: '40px' }}>
        Not enough data for trends. Run more tests to see historical data.
      </div>
    );
  }

  const maxTotal = Math.max(...trends.map((t) => t.stats.total));
  const chartHeight = 150;

  return (
    <div style={{ padding: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: '4px', height: chartHeight }}>
        {trends.map((trend, i) => {
          const passedHeight = (trend.stats.passed / maxTotal) * chartHeight;
          const failedHeight = (trend.stats.failed / maxTotal) * chartHeight;

          return (
            <div
              key={i}
              style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column-reverse',
                gap: '2px',
              }}
              title={`${trend.date}: ${trend.stats.passed} passed, ${trend.stats.failed} failed`}
            >
              <div
                style={{
                  height: passedHeight,
                  background: '#10b981',
                  borderRadius: '2px 2px 0 0',
                  minHeight: trend.stats.passed > 0 ? '2px' : '0',
                }}
              />
              <div
                style={{
                  height: failedHeight,
                  background: '#ef4444',
                  borderRadius: '2px 2px 0 0',
                  minHeight: trend.stats.failed > 0 ? '2px' : '0',
                }}
              />
            </div>
          );
        })}
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: '8px',
          color: '#6b7280',
          fontSize: '10px',
        }}
      >
        <span>{trends[0]?.date}</span>
        <span>{trends[trends.length - 1]?.date}</span>
      </div>
      {/* Legend */}
      <div style={{ display: 'flex', gap: '16px', justifyContent: 'center', marginTop: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '12px', height: '12px', background: '#10b981', borderRadius: '2px' }} />
          <span style={{ color: '#9ca3af', fontSize: '11px' }}>Passed</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: '12px', height: '12px', background: '#ef4444', borderRadius: '2px' }} />
          <span style={{ color: '#9ca3af', fontSize: '11px' }}>Failed</span>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Browser Comparison
// ============================================

function BrowserComparisonCard({ comparison }: { comparison: BrowserComparison }) {
  const browserIcons: Record<string, string> = {
    chromium: '🌐',
    firefox: '🦊',
    webkit: '🧭',
  };

  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '16px',
        flex: 1,
        minWidth: '200px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
        <span style={{ fontSize: '20px' }}>{browserIcons[comparison.browser] || '🌐'}</span>
        <span style={{ color: 'white', fontSize: '14px', fontWeight: 500, textTransform: 'capitalize' }}>
          {comparison.browser}
        </span>
      </div>

      <div style={{ display: 'flex', gap: '16px', marginBottom: '12px' }}>
        <div>
          <div style={{ color: '#10b981', fontSize: '20px', fontWeight: 600 }}>
            {comparison.stats.passed}
          </div>
          <div style={{ color: '#6b7280', fontSize: '10px' }}>Passed</div>
        </div>
        <div>
          <div style={{ color: '#ef4444', fontSize: '20px', fontWeight: 600 }}>
            {comparison.stats.failed}
          </div>
          <div style={{ color: '#6b7280', fontSize: '10px' }}>Failed</div>
        </div>
        <div>
          <div style={{ color: '#9ca3af', fontSize: '20px', fontWeight: 600 }}>
            {comparison.stats.passRate}%
          </div>
          <div style={{ color: '#6b7280', fontSize: '10px' }}>Pass Rate</div>
        </div>
      </div>

      {comparison.uniqueFailures.length > 0 && (
        <div>
          <div style={{ color: '#f59e0b', fontSize: '11px', marginBottom: '6px' }}>
            ⚠️ Unique Failures ({comparison.uniqueFailures.length})
          </div>
          <div style={{ color: '#9ca3af', fontSize: '11px' }}>
            {comparison.uniqueFailures.slice(0, 3).join(', ')}
            {comparison.uniqueFailures.length > 3 && ` +${comparison.uniqueFailures.length - 3} more`}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// Flaky Test Card
// ============================================

function FlakyTestCard({ test }: { test: FlakyTestInfo }) {
  const scoreColor =
    test.flakinessScore >= 80 ? '#ef4444' :
    test.flakinessScore >= 60 ? '#f59e0b' :
    test.flakinessScore >= 40 ? '#eab308' :
    '#10b981';

  const actionColors: Record<string, { bg: string; text: string }> = {
    quarantine: { bg: '#7f1d1d', text: '#fecaca' },
    fix: { bg: '#78350f', text: '#fcd34d' },
    monitor: { bg: '#1e3a5f', text: '#93c5fd' },
    ignore: { bg: '#374151', text: '#9ca3af' },
  };

  const actionIcons: Record<string, string> = {
    quarantine: '🔒',
    fix: '🔧',
    monitor: '👀',
    ignore: '💤',
  };

  // Render mini history chart
  const renderHistory = () => {
    const history = test.recentHistory.slice(-10);
    return (
      <div style={{ display: 'flex', gap: '2px', alignItems: 'flex-end', height: '20px' }}>
        {history.map((h, i) => (
          <div
            key={i}
            style={{
              width: '8px',
              height: '100%',
              borderRadius: '2px',
              background: h.status === 'passed' ? '#10b981' :
                          h.status === 'failed' ? '#ef4444' : '#6b7280',
              opacity: h.retries > 0 ? 0.6 : 1,
            }}
            title={`${new Date(h.timestamp).toLocaleDateString()}: ${h.status}${h.retries > 0 ? ` (${h.retries} retries)` : ''}`}
          />
        ))}
      </div>
    );
  };

  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '16px',
        borderLeft: `4px solid ${scoreColor}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
        {/* Flakiness Score Circle */}
        <div
          style={{
            width: '50px',
            height: '50px',
            borderRadius: '50%',
            background: `${scoreColor}20`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <span style={{ color: scoreColor, fontSize: '16px', fontWeight: 700 }}>
            {test.flakinessScore}
          </span>
        </div>

        {/* Test Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
            <div>
              <div style={{
                color: 'white',
                fontSize: '14px',
                fontWeight: 500,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}>
                {test.title}
              </div>
              <div style={{ color: '#6b7280', fontSize: '11px', marginTop: '2px' }}>
                {test.file}
              </div>
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '12px',
                background: actionColors[test.suggestedAction].bg,
                color: actionColors[test.suggestedAction].text,
                fontSize: '11px',
                fontWeight: 500,
                textTransform: 'uppercase',
              }}
            >
              <span>{actionIcons[test.suggestedAction]}</span>
              {test.suggestedAction}
            </div>
          </div>

          {/* Stats Row */}
          <div style={{ display: 'flex', gap: '16px', marginBottom: '12px' }}>
            <div>
              <div style={{ color: '#6b7280', fontSize: '10px' }}>Total Runs</div>
              <div style={{ color: '#e5e7eb', fontSize: '13px', fontWeight: 500 }}>{test.totalRuns}</div>
            </div>
            <div>
              <div style={{ color: '#6b7280', fontSize: '10px' }}>Pass Rate</div>
              <div style={{ color: '#10b981', fontSize: '13px', fontWeight: 500 }}>
                {test.totalRuns > 0 ? Math.round((test.passCount / test.totalRuns) * 100) : 0}%
              </div>
            </div>
            <div>
              <div style={{ color: '#6b7280', fontSize: '10px' }}>State Flips</div>
              <div style={{ color: '#f59e0b', fontSize: '13px', fontWeight: 500 }}>{test.stateFlips}</div>
            </div>
            <div>
              <div style={{ color: '#6b7280', fontSize: '10px' }}>Retried Runs</div>
              <div style={{ color: '#8b5cf6', fontSize: '13px', fontWeight: 500 }}>{test.retriedRuns}</div>
            </div>
            <div>
              <div style={{ color: '#6b7280', fontSize: '10px' }}>Avg Duration</div>
              <div style={{ color: '#9ca3af', fontSize: '13px', fontWeight: 500 }}>
                {(test.avgDuration / 1000).toFixed(1)}s
              </div>
            </div>
          </div>

          {/* History */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ color: '#6b7280', fontSize: '10px' }}>Recent:</div>
            {renderHistory()}
            <div
              style={{
                marginLeft: 'auto',
                padding: '2px 8px',
                borderRadius: '4px',
                background: test.confidence === 'high' ? '#065f4620' :
                           test.confidence === 'medium' ? '#78350f20' : '#37415120',
                color: test.confidence === 'high' ? '#a7f3d0' :
                       test.confidence === 'medium' ? '#fcd34d' : '#9ca3af',
                fontSize: '10px',
              }}
            >
              {test.confidence} confidence
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================
// Flaky Tests View
// ============================================

interface FlakyTestsViewProps {
  summary: FlakyTestSummary;
  onRefresh: () => void;
  isLoading: boolean;
}

function FlakyTestsView({ summary, onRefresh, isLoading }: FlakyTestsViewProps) {
  const trendColors: Record<string, { bg: string; text: string; icon: string }> = {
    improving: { bg: '#065f4620', text: '#10b981', icon: '📈' },
    worsening: { bg: '#7f1d1d20', text: '#ef4444', icon: '📉' },
    stable: { bg: '#37415120', text: '#9ca3af', icon: '➡️' },
  };

  const categoryLabels = {
    critical: { label: 'Critical', color: '#ef4444', desc: 'Score 80-100' },
    high: { label: 'High', color: '#f59e0b', desc: 'Score 60-80' },
    medium: { label: 'Medium', color: '#eab308', desc: 'Score 40-60' },
    low: { label: 'Low', color: '#10b981', desc: 'Score 20-40' },
  };

  return (
    <div>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '24px',
      }}>
        <div>
          <h2 style={{ margin: 0, color: 'white', fontSize: '18px' }}>
            Flaky Test Detection
          </h2>
          <p style={{ margin: '8px 0 0', color: '#6b7280', fontSize: '13px' }}>
            Analyzed {summary.reportsAnalyzed} reports from{' '}
            {new Date(summary.timeWindow.from).toLocaleDateString()} to{' '}
            {new Date(summary.timeWindow.to).toLocaleDateString()}
          </p>
        </div>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          style={{
            padding: '8px 16px',
            background: isLoading ? '#374151' : '#3b82f6',
            border: 'none',
            borderRadius: '8px',
            color: 'white',
            cursor: isLoading ? 'not-allowed' : 'pointer',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          {isLoading ? '⏳' : '🔄'} {isLoading ? 'Analyzing...' : 'Refresh Analysis'}
        </button>
      </div>

      {/* Summary Stats */}
      <div style={{
        display: 'flex',
        gap: '16px',
        marginBottom: '24px',
        flexWrap: 'wrap',
      }}>
        <div style={{
          background: '#1f2937',
          borderRadius: '12px',
          padding: '16px',
          flex: 1,
          minWidth: '150px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
            Tests Analyzed
          </div>
          <div style={{ color: '#3b82f6', fontSize: '28px', fontWeight: 600 }}>
            {summary.totalTestsAnalyzed}
          </div>
        </div>

        <div style={{
          background: '#1f2937',
          borderRadius: '12px',
          padding: '16px',
          flex: 1,
          minWidth: '150px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
            Flaky Tests
          </div>
          <div style={{
            color: summary.flakyTestCount > 0 ? '#f59e0b' : '#10b981',
            fontSize: '28px',
            fontWeight: 600,
          }}>
            {summary.flakyTestCount}
          </div>
        </div>

        <div style={{
          background: '#1f2937',
          borderRadius: '12px',
          padding: '16px',
          flex: 1,
          minWidth: '150px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
            Flakiness Rate
          </div>
          <div style={{
            color: summary.overallFlakinessRate > 10 ? '#ef4444' :
                   summary.overallFlakinessRate > 5 ? '#f59e0b' : '#10b981',
            fontSize: '28px',
            fontWeight: 600,
          }}>
            {summary.overallFlakinessRate.toFixed(1)}%
          </div>
        </div>

        <div style={{
          background: trendColors[summary.trend].bg,
          borderRadius: '12px',
          padding: '16px',
          flex: 1,
          minWidth: '150px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
            Trend
          </div>
          <div style={{
            color: trendColors[summary.trend].text,
            fontSize: '20px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            textTransform: 'capitalize',
          }}>
            <span>{trendColors[summary.trend].icon}</span>
            {summary.trend}
          </div>
        </div>
      </div>

      {/* Category Breakdown */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '24px',
      }}>
        {(Object.keys(categoryLabels) as Array<keyof typeof categoryLabels>).map((cat) => (
          <div
            key={cat}
            style={{
              flex: 1,
              background: '#1f2937',
              borderRadius: '8px',
              padding: '12px',
              borderTop: `3px solid ${categoryLabels[cat].color}`,
            }}
          >
            <div style={{ color: categoryLabels[cat].color, fontSize: '20px', fontWeight: 600 }}>
              {summary.byCategory[cat].length}
            </div>
            <div style={{ color: '#e5e7eb', fontSize: '12px' }}>{categoryLabels[cat].label}</div>
            <div style={{ color: '#6b7280', fontSize: '10px' }}>{categoryLabels[cat].desc}</div>
          </div>
        ))}
      </div>

      {/* Flaky Tests List */}
      {summary.flakyTests.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {summary.flakyTests.map((test) => (
            <FlakyTestCard key={test.testKey} test={test} />
          ))}
        </div>
      ) : (
        <div style={{
          background: '#065f4620',
          borderRadius: '12px',
          padding: '40px',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>🎉</div>
          <div style={{ color: '#10b981', fontSize: '18px', fontWeight: 600, marginBottom: '8px' }}>
            No Flaky Tests Detected!
          </div>
          <div style={{ color: '#6b7280', fontSize: '13px' }}>
            Your test suite appears stable. Keep up the good work!
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// Coverage Components
// ============================================

/** Coverage bar visualization */
function CoverageBar({
  percentage,
  threshold,
  color,
}: {
  percentage: number;
  threshold: number;
  color?: string;
}) {
  const barColor = color || (
    percentage >= threshold ? '#10b981' :
    percentage >= threshold * 0.8 ? '#f59e0b' :
    '#ef4444'
  );

  return (
    <div style={{
      height: '8px',
      background: '#374151',
      borderRadius: '4px',
      overflow: 'hidden',
      position: 'relative',
    }}>
      <div style={{
        width: `${Math.min(percentage, 100)}%`,
        height: '100%',
        background: barColor,
        borderRadius: '4px',
        transition: 'width 0.3s ease',
      }} />
      {/* Threshold marker */}
      <div style={{
        position: 'absolute',
        left: `${threshold}%`,
        top: 0,
        bottom: 0,
        width: '2px',
        background: '#9ca3af',
        opacity: 0.5,
      }} />
    </div>
  );
}

/** Single file coverage card */
function FileCoverageCard({ file, thresholds }: { file: FileCoverage; thresholds: CoverageReport['thresholds'] }) {
  const [expanded, setExpanded] = useState(false);

  const overallPct = file.lines.percentage;
  const statusColor = overallPct >= thresholds.lines ? '#10b981' :
                      overallPct >= thresholds.lines * 0.8 ? '#f59e0b' :
                      '#ef4444';

  return (
    <div style={{
      background: '#1f2937',
      borderRadius: '8px',
      padding: '12px 16px',
      marginBottom: '8px',
    }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          cursor: 'pointer',
        }}
        onClick={() => setExpanded(!expanded)}
      >
        {/* Coverage circle */}
        <div style={{
          width: '44px',
          height: '44px',
          borderRadius: '50%',
          background: `${statusColor}15`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}>
          <span style={{ color: statusColor, fontSize: '13px', fontWeight: 600 }}>
            {overallPct}%
          </span>
        </div>

        {/* File info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            color: 'white',
            fontSize: '13px',
            fontWeight: 500,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {file.filename}
          </div>
          <div style={{
            color: '#6b7280',
            fontSize: '11px',
            marginTop: '2px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}>
            {file.path}
          </div>
        </div>

        {/* Quick stats */}
        <div style={{ display: 'flex', gap: '16px', color: '#9ca3af', fontSize: '11px' }}>
          <span title="Lines">{file.lines.covered}/{file.lines.total} lines</span>
          <span title="Functions">{file.functions.covered}/{file.functions.total} funcs</span>
        </div>

        {/* Expand icon */}
        <span style={{ color: '#6b7280', fontSize: '12px' }}>
          {expanded ? '▼' : '▶'}
        </span>
      </div>

      {/* Expanded details */}
      {expanded && (
        <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #374151' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
            {/* Statements */}
            <div>
              <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '6px' }}>
                Statements
              </div>
              <CoverageBar percentage={file.statements.percentage} threshold={thresholds.statements} />
              <div style={{ color: 'white', fontSize: '12px', marginTop: '4px' }}>
                {file.statements.percentage}% ({file.statements.covered}/{file.statements.total})
              </div>
            </div>

            {/* Branches */}
            <div>
              <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '6px' }}>
                Branches
              </div>
              <CoverageBar percentage={file.branches.percentage} threshold={thresholds.branches} />
              <div style={{ color: 'white', fontSize: '12px', marginTop: '4px' }}>
                {file.branches.percentage}% ({file.branches.covered}/{file.branches.total})
              </div>
            </div>

            {/* Functions */}
            <div>
              <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '6px' }}>
                Functions
              </div>
              <CoverageBar percentage={file.functions.percentage} threshold={thresholds.functions} />
              <div style={{ color: 'white', fontSize: '12px', marginTop: '4px' }}>
                {file.functions.percentage}% ({file.functions.covered}/{file.functions.total})
              </div>
            </div>

            {/* Lines */}
            <div>
              <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '6px' }}>
                Lines
              </div>
              <CoverageBar percentage={file.lines.percentage} threshold={thresholds.lines} />
              <div style={{ color: 'white', fontSize: '12px', marginTop: '4px' }}>
                {file.lines.percentage}% ({file.lines.covered}/{file.lines.total})
              </div>
            </div>
          </div>

          {/* Uncovered lines */}
          {file.uncoveredLines.length > 0 && (
            <div style={{ marginTop: '12px' }}>
              <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '6px' }}>
                Uncovered Lines ({file.uncoveredLines.length})
              </div>
              <div style={{
                color: '#ef4444',
                fontSize: '11px',
                fontFamily: 'monospace',
                background: '#7f1d1d20',
                padding: '8px',
                borderRadius: '4px',
                maxHeight: '60px',
                overflow: 'auto',
              }}>
                {file.uncoveredLines.slice(0, 50).join(', ')}
                {file.uncoveredLines.length > 50 && ` ...and ${file.uncoveredLines.length - 50} more`}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Coverage summary ring (like pass rate ring) */
function CoverageRing({ percentage, label, threshold }: { percentage: number; label: string; threshold: number }) {
  const radius = 35;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  const color = percentage >= threshold ? '#10b981' :
                percentage >= threshold * 0.8 ? '#f59e0b' :
                '#ef4444';

  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ position: 'relative', width: '84px', height: '84px', margin: '0 auto' }}>
        <svg width="84" height="84" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="42" cy="42" r={radius} fill="none" stroke="#374151" strokeWidth="6" />
          <circle
            cx="42" cy="42" r={radius}
            fill="none" stroke={color} strokeWidth="6"
            strokeDasharray={circumference} strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 0.5s ease' }}
          />
        </svg>
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <span style={{ color, fontSize: '16px', fontWeight: 600 }}>{percentage}%</span>
        </div>
      </div>
      <div style={{ color: '#9ca3af', fontSize: '11px', marginTop: '8px' }}>{label}</div>
    </div>
  );
}

/** Main coverage view */
interface CoverageViewProps {
  report: CoverageReport;
  onRefresh: () => void;
  onLoadMock: () => void;
}

function CoverageView({ report, onRefresh, onLoadMock }: CoverageViewProps) {
  const [sortBy, setSortBy] = useState<'path' | 'coverage' | 'uncovered'>('coverage');
  const [filterType, setFilterType] = useState<'all' | 'low' | 'uncovered'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const sortedFiles = useMemo(() => {
    let files = [...report.files];

    // Filter
    if (filterType === 'low') {
      files = files.filter(f => f.lines.percentage < report.thresholds.lines && f.lines.percentage > 0);
    } else if (filterType === 'uncovered') {
      files = files.filter(f => f.lines.percentage === 0);
    }

    // Search
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      files = files.filter(f =>
        f.path.toLowerCase().includes(query) ||
        f.filename.toLowerCase().includes(query)
      );
    }

    // Sort
    switch (sortBy) {
      case 'coverage':
        files.sort((a, b) => a.lines.percentage - b.lines.percentage);
        break;
      case 'uncovered':
        files.sort((a, b) => b.uncoveredLines.length - a.uncoveredLines.length);
        break;
      case 'path':
      default:
        files.sort((a, b) => a.path.localeCompare(b.path));
    }

    return files;
  }, [report.files, sortBy, filterType, searchQuery, report.thresholds.lines]);

  // Check thresholds
  const passesThresholds = {
    statements: report.summary.statements.percentage >= report.thresholds.statements,
    branches: report.summary.branches.percentage >= report.thresholds.branches,
    functions: report.summary.functions.percentage >= report.thresholds.functions,
    lines: report.summary.lines.percentage >= report.thresholds.lines,
  };
  const allPass = Object.values(passesThresholds).every(Boolean);

  return (
    <div>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '24px',
      }}>
        <div>
          <h2 style={{ margin: 0, color: 'white', fontSize: '18px' }}>
            Code Coverage Report
          </h2>
          <p style={{ margin: '8px 0 0', color: '#6b7280', fontSize: '13px' }}>
            {report.name} • {report.files.length} files • {new Date(report.timestamp).toLocaleString()}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={onLoadMock}
            style={{
              padding: '8px 16px',
              background: '#374151',
              border: '1px solid #4b5563',
              borderRadius: '8px',
              color: '#9ca3af',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            Load Demo
          </button>
          <button
            onClick={onRefresh}
            style={{
              padding: '8px 16px',
              background: '#3b82f6',
              border: 'none',
              borderRadius: '8px',
              color: 'white',
              cursor: 'pointer',
              fontSize: '13px',
            }}
          >
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Overall Status */}
      <div style={{
        background: allPass ? '#065f4620' : '#7f1d1d20',
        borderRadius: '12px',
        padding: '16px 20px',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
      }}>
        <span style={{ fontSize: '24px' }}>{allPass ? '✅' : '⚠️'}</span>
        <div>
          <div style={{ color: allPass ? '#10b981' : '#ef4444', fontSize: '14px', fontWeight: 600 }}>
            {allPass ? 'All coverage thresholds met!' : 'Coverage below thresholds'}
          </div>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginTop: '4px' }}>
            Thresholds: Statements {report.thresholds.statements}% • Branches {report.thresholds.branches}% • Functions {report.thresholds.functions}% • Lines {report.thresholds.lines}%
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{
        display: 'flex',
        gap: '16px',
        marginBottom: '24px',
        background: '#1f2937',
        borderRadius: '12px',
        padding: '20px',
        justifyContent: 'space-around',
      }}>
        <CoverageRing
          percentage={report.summary.statements.percentage}
          label="Statements"
          threshold={report.thresholds.statements}
        />
        <CoverageRing
          percentage={report.summary.branches.percentage}
          label="Branches"
          threshold={report.thresholds.branches}
        />
        <CoverageRing
          percentage={report.summary.functions.percentage}
          label="Functions"
          threshold={report.thresholds.functions}
        />
        <CoverageRing
          percentage={report.summary.lines.percentage}
          label="Lines"
          threshold={report.thresholds.lines}
        />
      </div>

      {/* Quick Stats */}
      <div style={{ display: 'flex', gap: '16px', marginBottom: '24px' }}>
        <div style={{
          flex: 1,
          background: '#1f2937',
          borderRadius: '12px',
          padding: '16px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>Files Covered</div>
          <div style={{ color: '#10b981', fontSize: '24px', fontWeight: 600 }}>
            {report.files.filter(f => f.lines.percentage > 0).length}
          </div>
        </div>
        <div style={{
          flex: 1,
          background: '#1f2937',
          borderRadius: '12px',
          padding: '16px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>Low Coverage</div>
          <div style={{ color: '#f59e0b', fontSize: '24px', fontWeight: 600 }}>
            {report.lowCoverageFiles.length}
          </div>
        </div>
        <div style={{
          flex: 1,
          background: '#1f2937',
          borderRadius: '12px',
          padding: '16px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>No Coverage</div>
          <div style={{ color: '#ef4444', fontSize: '24px', fontWeight: 600 }}>
            {report.uncoveredFiles.length}
          </div>
        </div>
        <div style={{
          flex: 1,
          background: '#1f2937',
          borderRadius: '12px',
          padding: '16px',
        }}>
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>Total Lines</div>
          <div style={{ color: '#3b82f6', fontSize: '24px', fontWeight: 600 }}>
            {report.summary.lines.total.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '16px', alignItems: 'center' }}>
        <input
          type="text"
          placeholder="Search files..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            flex: 1,
            padding: '10px 14px',
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: '8px',
            color: 'white',
            fontSize: '13px',
          }}
        />
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as typeof filterType)}
          style={{
            padding: '10px 14px',
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: '8px',
            color: 'white',
            fontSize: '13px',
          }}
        >
          <option value="all">All Files ({report.files.length})</option>
          <option value="low">Low Coverage ({report.lowCoverageFiles.length})</option>
          <option value="uncovered">No Coverage ({report.uncoveredFiles.length})</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          style={{
            padding: '10px 14px',
            background: '#1f2937',
            border: '1px solid #374151',
            borderRadius: '8px',
            color: 'white',
            fontSize: '13px',
          }}
        >
          <option value="coverage">Sort by Coverage</option>
          <option value="uncovered">Sort by Uncovered Lines</option>
          <option value="path">Sort by Path</option>
        </select>
      </div>

      {/* File List */}
      <div style={{ maxHeight: '500px', overflow: 'auto' }}>
        {sortedFiles.length > 0 ? (
          sortedFiles.map((file) => (
            <FileCoverageCard key={file.path} file={file} thresholds={report.thresholds} />
          ))
        ) : (
          <div style={{
            background: '#1f2937',
            borderRadius: '12px',
            padding: '40px',
            textAlign: 'center',
            color: '#6b7280',
          }}>
            No files match your search criteria
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================
// Report Comparison View
// ============================================

interface DeltaStatProps {
  label: string;
  delta: number;
  baseValue: number;
  compareValue: number;
  positiveIsGood?: boolean;
}

function DeltaStat({ label, delta, baseValue, compareValue, positiveIsGood = true }: DeltaStatProps) {
  const isPositive = delta > 0;
  const isGood = positiveIsGood ? isPositive : !isPositive;
  const color = delta === 0 ? '#6b7280' : isGood ? '#10b981' : '#ef4444';

  return (
    <div
      style={{
        background: '#1f2937',
        borderRadius: '12px',
        padding: '16px',
        flex: 1,
        minWidth: '150px',
      }}
    >
      <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
        {label}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
        <span style={{ color: '#6b7280', fontSize: '18px' }}>{baseValue}</span>
        <span style={{ color: '#4b5563', fontSize: '16px' }}>→</span>
        <span style={{ color: 'white', fontSize: '18px', fontWeight: 600 }}>{compareValue}</span>
      </div>
      {delta !== 0 && (
        <div style={{ color, fontSize: '13px', marginTop: '6px', fontWeight: 500 }}>
          {isPositive ? '+' : ''}{delta} ({isGood ? '✓' : '✕'})
        </div>
      )}
    </div>
  );
}

interface TestListSectionProps {
  title: string;
  tests: string[];
  icon: string;
  color: string;
  bgColor: string;
}

function TestListSection({ title, tests, icon, color, bgColor }: TestListSectionProps) {
  if (tests.length === 0) return null;

  return (
    <div
      style={{
        background: bgColor,
        borderRadius: '12px',
        padding: '16px',
        borderLeft: `4px solid ${color}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
        <span style={{ fontSize: '16px' }}>{icon}</span>
        <span style={{ color, fontWeight: 600, fontSize: '14px' }}>
          {title} ({tests.length})
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {tests.map((test, i) => (
          <div
            key={i}
            style={{
              color: '#e5e7eb',
              fontSize: '12px',
              padding: '6px 10px',
              background: 'rgba(0, 0, 0, 0.2)',
              borderRadius: '6px',
            }}
          >
            {test}
          </div>
        ))}
      </div>
    </div>
  );
}

interface ReportComparisonViewProps {
  comparison: ReportComparison;
  onClose: () => void;
}

function ReportComparisonView({ comparison, onClose }: ReportComparisonViewProps) {
  const { baseReport, compareReport, summary } = comparison;

  const formatDuration = (ms: number) => {
    const seconds = ms / 1000;
    return seconds >= 60 ? `${(seconds / 60).toFixed(1)}m` : `${seconds.toFixed(1)}s`;
  };

  const durationDeltaPercent = Math.round(
    (summary.durationDelta / (baseReport.duration || 1)) * 100
  );

  return (
    <div>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '24px',
        }}
      >
        <div>
          <h2 style={{ margin: 0, color: 'white', fontSize: '18px' }}>
            Report Comparison
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
            <span style={{ color: '#9ca3af', fontSize: '13px' }}>
              {baseReport.name} ({new Date(baseReport.timestamp).toLocaleDateString()})
            </span>
            <span style={{ color: '#4b5563' }}>→</span>
            <span style={{ color: '#60a5fa', fontSize: '13px' }}>
              {compareReport.name} ({new Date(compareReport.timestamp).toLocaleDateString()})
            </span>
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            padding: '8px 16px',
            background: '#374151',
            border: 'none',
            borderRadius: '8px',
            color: '#9ca3af',
            cursor: 'pointer',
            fontSize: '13px',
          }}
        >
          ← Back to Overview
        </button>
      </div>

      {/* Summary Stats */}
      <div
        style={{
          display: 'flex',
          gap: '16px',
          marginBottom: '24px',
          flexWrap: 'wrap',
        }}
      >
        <DeltaStat
          label="Total Tests"
          delta={summary.totalDelta}
          baseValue={baseReport.stats.total}
          compareValue={compareReport.stats.total}
        />
        <DeltaStat
          label="Passed"
          delta={summary.passedDelta}
          baseValue={baseReport.stats.passed}
          compareValue={compareReport.stats.passed}
          positiveIsGood={true}
        />
        <DeltaStat
          label="Failed"
          delta={summary.failedDelta}
          baseValue={baseReport.stats.failed}
          compareValue={compareReport.stats.failed}
          positiveIsGood={false}
        />
        <div
          style={{
            background: '#1f2937',
            borderRadius: '12px',
            padding: '16px',
            flex: 1,
            minWidth: '150px',
          }}
        >
          <div style={{ color: '#9ca3af', fontSize: '12px', marginBottom: '8px' }}>
            Duration
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px' }}>
            <span style={{ color: '#6b7280', fontSize: '18px' }}>{formatDuration(baseReport.duration)}</span>
            <span style={{ color: '#4b5563', fontSize: '16px' }}>→</span>
            <span style={{ color: 'white', fontSize: '18px', fontWeight: 600 }}>{formatDuration(compareReport.duration)}</span>
          </div>
          {summary.durationDelta !== 0 && (
            <div
              style={{
                color: durationDeltaPercent < 0 ? '#10b981' : '#f59e0b',
                fontSize: '13px',
                marginTop: '6px',
                fontWeight: 500,
              }}
            >
              {durationDeltaPercent > 0 ? '+' : ''}{durationDeltaPercent}%
            </div>
          )}
        </div>
      </div>

      {/* Pass Rate Comparison */}
      <div
        style={{
          background: '#1f2937',
          borderRadius: '12px',
          padding: '20px',
          marginBottom: '24px',
        }}
      >
        <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '14px' }}>
          Pass Rate Change
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#6b7280', fontSize: '11px', marginBottom: '4px' }}>Before</div>
            <div
              style={{
                fontSize: '32px',
                fontWeight: 600,
                color: baseReport.stats.passRate >= 90 ? '#10b981' : baseReport.stats.passRate >= 70 ? '#f59e0b' : '#ef4444',
              }}
            >
              {baseReport.stats.passRate}%
            </div>
          </div>
          <div style={{ fontSize: '24px', color: '#4b5563' }}>→</div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#6b7280', fontSize: '11px', marginBottom: '4px' }}>After</div>
            <div
              style={{
                fontSize: '32px',
                fontWeight: 600,
                color: compareReport.stats.passRate >= 90 ? '#10b981' : compareReport.stats.passRate >= 70 ? '#f59e0b' : '#ef4444',
              }}
            >
              {compareReport.stats.passRate}%
            </div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{ color: '#6b7280', fontSize: '11px', marginBottom: '4px' }}>Delta</div>
            <div
              style={{
                fontSize: '24px',
                fontWeight: 600,
                color: compareReport.stats.passRate >= baseReport.stats.passRate ? '#10b981' : '#ef4444',
              }}
            >
              {compareReport.stats.passRate >= baseReport.stats.passRate ? '+' : ''}
              {(compareReport.stats.passRate - baseReport.stats.passRate).toFixed(1)}%
            </div>
          </div>
        </div>
      </div>

      {/* Test Changes */}
      <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '16px' }}>
        Test Changes
      </h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <TestListSection
          title="Fixed Tests"
          tests={summary.fixedTests}
          icon="✅"
          color="#10b981"
          bgColor="#065f4620"
        />
        <TestListSection
          title="Broken Tests"
          tests={summary.brokenTests}
          icon="❌"
          color="#ef4444"
          bgColor="#7f1d1d20"
        />
        <TestListSection
          title="New Tests"
          tests={summary.newTests}
          icon="➕"
          color="#3b82f6"
          bgColor="#1e3a5f20"
        />
        <TestListSection
          title="Removed Tests"
          tests={summary.removedTests}
          icon="➖"
          color="#6b7280"
          bgColor="#37415120"
        />
        <TestListSection
          title="Became Flaky"
          tests={summary.flakyTests}
          icon="⚠️"
          color="#f59e0b"
          bgColor="#78350f20"
        />

        {summary.fixedTests.length === 0 &&
          summary.brokenTests.length === 0 &&
          summary.newTests.length === 0 &&
          summary.removedTests.length === 0 &&
          summary.flakyTests.length === 0 && (
            <div style={{ color: '#6b7280', textAlign: 'center', padding: '40px' }}>
              No changes detected between these reports
            </div>
          )}
      </div>
    </div>
  );
}

// ============================================
// File Drop Zone Component
// ============================================

interface FileDropZoneProps {
  onFileDrop: (file: File) => void;
  isActive: boolean;
  children: React.ReactNode;
}

function FileDropZone({ onFileDrop, isActive, children }: FileDropZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Only set false if we're leaving the drop zone entirely
    if (dropZoneRef.current && !dropZoneRef.current.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type === 'application/json' || file.name.endsWith('.json')) {
        onFileDrop(file);
      }
    }
  }, [onFileDrop]);

  return (
    <div
      ref={dropZoneRef}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      style={{ position: 'relative', minHeight: '100%' }}
    >
      {children}

      {/* Drop overlay */}
      {isDragOver && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(59, 130, 246, 0.15)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            style={{
              background: '#1f2937',
              border: '3px dashed #3b82f6',
              borderRadius: '24px',
              padding: '60px 80px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            }}
          >
            <div style={{ fontSize: '64px' }}>📊</div>
            <div style={{ color: 'white', fontSize: '24px', fontWeight: 600 }}>
              Drop Playwright Report
            </div>
            <div style={{ color: '#9ca3af', fontSize: '14px' }}>
              Release to import JSON report
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================
// Upload Zone Component (for empty state)
// ============================================

interface UploadZoneProps {
  onFileDrop: (file: File) => void;
  onBrowseClick: () => void;
  onLoadDemo: () => void;
}

// ============================================
// Export Utilities
// ============================================

interface ExportableAnalysis {
  report: TestReport;
  analysis: {
    summary: string;
    riskAssessment: string;
    estimatedFixTime: string;
    recommendations: string[];
    failurePatterns: FailurePattern[];
  };
}

function generateMarkdownExport({ report, analysis }: ExportableAnalysis): string {
  const timestamp = new Date(report.timestamp).toLocaleString();
  const { stats } = report;

  let md = `# Test Report Analysis

## Report Overview
- **Report Name:** ${report.name}
- **Date:** ${timestamp}
- **Duration:** ${(report.duration / 1000).toFixed(1)}s

## Test Results
| Metric | Count | Percentage |
|--------|-------|------------|
| Total | ${stats.total} | 100% |
| Passed | ${stats.passed} | ${Math.round((stats.passed / stats.total) * 100)}% |
| Failed | ${stats.failed} | ${Math.round((stats.failed / stats.total) * 100)}% |
| Skipped | ${stats.skipped} | ${Math.round((stats.skipped / stats.total) * 100)}% |
| Flaky | ${stats.flaky} | ${Math.round((stats.flaky / stats.total) * 100)}% |

**Pass Rate:** ${stats.passRate}%

---

## AI Analysis Summary

${analysis.summary}

### Risk Assessment
- **Level:** ${analysis.riskAssessment.toUpperCase()}
- **Estimated Fix Time:** ${analysis.estimatedFixTime}

### Recommendations
${analysis.recommendations.map((rec, i) => `${i + 1}. ${rec}`).join('\n')}

`;

  if (analysis.failurePatterns.length > 0) {
    md += `### Failure Patterns

`;
    analysis.failurePatterns.forEach((pattern, i) => {
      md += `#### ${i + 1}. ${pattern.pattern}
- **Category:** ${pattern.category}
- **Severity:** ${pattern.severity}
- **Affected Tests:** ${pattern.count}
- **Affected Files:** ${pattern.affectedFiles.slice(0, 5).join(', ')}${pattern.affectedFiles.length > 5 ? ` (+${pattern.affectedFiles.length - 5} more)` : ''}

**Suggested Fix:**
> ${pattern.suggestedFix}

`;
    });
  }

  md += `---

*Generated by StickerNest Test Reports Dashboard*
*Exported on ${new Date().toLocaleString()}*
`;

  return md;
}

function downloadMarkdown(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for older browsers
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      document.body.removeChild(textarea);
      return true;
    } catch {
      document.body.removeChild(textarea);
      return false;
    }
  }
}

// ============================================
// Upload Zone Component (for empty state)
// ============================================

function UploadZone({ onFileDrop, onBrowseClick, onLoadDemo }: UploadZoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const file = files[0];
      if (file.type === 'application/json' || file.name.endsWith('.json')) {
        onFileDrop(file);
      }
    }
  }, [onFileDrop]);

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      style={{
        textAlign: 'center',
        padding: '60px 20px',
        color: '#6b7280',
        border: isDragOver ? '3px dashed #3b82f6' : '3px dashed #374151',
        borderRadius: '16px',
        background: isDragOver ? 'rgba(59, 130, 246, 0.1)' : 'transparent',
        transition: 'all 0.2s ease',
        margin: '20px',
      }}
    >
      <div style={{
        fontSize: '64px',
        marginBottom: '16px',
        transform: isDragOver ? 'scale(1.1)' : 'scale(1)',
        transition: 'transform 0.2s ease',
      }}>
        {isDragOver ? '📥' : '📊'}
      </div>
      <h2 style={{ color: 'white', margin: '0 0 8px', fontSize: '20px' }}>
        {isDragOver ? 'Drop to Import' : 'Import Test Report'}
      </h2>
      <p style={{ margin: '0 0 24px', maxWidth: '400px', marginInline: 'auto' }}>
        Drag and drop a Playwright JSON report here, or use the buttons below
      </p>
      <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
        <button
          onClick={onBrowseClick}
          style={{
            padding: '12px 24px',
            background: '#3b82f6',
            border: 'none',
            borderRadius: '8px',
            color: 'white',
            cursor: 'pointer',
            fontWeight: 500,
            fontSize: '14px',
          }}
        >
          📁 Browse Files
        </button>
        <button
          onClick={onLoadDemo}
          style={{
            padding: '12px 24px',
            background: '#374151',
            border: '1px solid #4b5563',
            borderRadius: '8px',
            color: 'white',
            cursor: 'pointer',
            fontSize: '14px',
          }}
        >
          Load Demo Report
        </button>
      </div>
      <p style={{ margin: '24px 0 0', fontSize: '12px', color: '#4b5563' }}>
        Supports: playwright-report.json, test-results.json
      </p>
    </div>
  );
}

// ============================================
// Main Component
// ============================================

export function TestReports() {
  const {
    reports,
    selectedReportId,
    currentAnalysis,
    isAnalyzing,
    trends,
    browserComparisons,
    compareReportId,
    currentComparison,
    flakyTestSummary,
    isLoadingFlaky,
    coverageReports,
    selectedCoverageId,
    isLoadingCoverage,
    activeView,
    filterStatus,
    searchQuery,
    error,
    loadReport,
    loadMockReport,
    selectReport,
    analyzeReport,
    loadTrends,
    compareBrowsers,
    setCompareReport,
    compareReports,
    clearComparison,
    detectFlakyTests,
    loadCoverageReport,
    loadMockCoverageReport,
    selectCoverageReport,
    refreshCoverageReports,
    setActiveView,
    setFilterStatus,
    setSearchQuery,
    clearError,
  } = useTestReportStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedTest, setSelectedTest] = useState<TestResult | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // Handle export to markdown
  const handleExportMarkdown = useCallback(() => {
    if (!report || !currentAnalysis) return;

    const markdown = generateMarkdownExport({
      report,
      analysis: currentAnalysis,
    });

    const filename = `test-analysis-${report.name.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}.md`;
    downloadMarkdown(markdown, filename);
  }, [report, currentAnalysis]);

  // Handle copy to clipboard
  const handleCopyAnalysis = useCallback(async () => {
    if (!report || !currentAnalysis) return;

    const markdown = generateMarkdownExport({
      report,
      analysis: currentAnalysis,
    });

    const success = await copyToClipboard(markdown);
    if (success) {
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  }, [report, currentAnalysis]);

  const report = useTestReportStore(selectSelectedReport);
  const filteredTests = useTestReportStore(selectFilteredTests);
  const selectedCoverageReport = coverageReports.find((r) => r.id === selectedCoverageId) ?? null;

  // Process file (shared between drag-drop and file input)
  const processFile = useCallback((file: File) => {
    setUploadError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        const report = loadReport(json);
        loadTrends();
        compareBrowsers(report.id);
      } catch (err) {
        console.error('Failed to parse JSON:', err);
        setUploadError('Failed to parse report. Please ensure it\'s a valid Playwright JSON report.');
      }
    };
    reader.onerror = () => {
      setUploadError('Failed to read file. Please try again.');
    };
    reader.readAsText(file);
  }, [loadReport, loadTrends, compareBrowsers]);

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      processFile(file);
    },
    [processFile]
  );

  const handleLoadMock = useCallback(() => {
    const report = loadMockReport();
    loadTrends();
    compareBrowsers(report.id);
  }, [loadMockReport, loadTrends, compareBrowsers]);

  return (
    <FileDropZone onFileDrop={processFile} isActive={!!report}>
      <div
        style={{
          minHeight: '100vh',
          background: '#111827',
          padding: '24px',
        }}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '24px',
          }}
        >
          <div>
            <h1 style={{ margin: 0, color: 'white', fontSize: '24px', fontWeight: 600 }}>
              📊 Test Reports
            </h1>
            <p style={{ margin: '8px 0 0', color: '#6b7280', fontSize: '14px' }}>
              AI-Powered Test Analysis & Insights
            </p>
          </div>

          <div style={{ display: 'flex', gap: '12px' }}>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleFileUpload}
              style={{ display: 'none' }}
            />
            {report && (
              <>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    padding: '10px 20px',
                    background: '#3b82f6',
                    border: 'none',
                    borderRadius: '8px',
                    color: 'white',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  📁 Import Report
                </button>
                <button
                  onClick={handleLoadMock}
                  style={{
                    padding: '10px 20px',
                    background: '#374151',
                    border: '1px solid #4b5563',
                    borderRadius: '8px',
                    color: 'white',
                    cursor: 'pointer',
                  }}
                >
                  Load Demo Report
                </button>
              </>
            )}
          </div>
        </div>

        {/* Error */}
        {(error || uploadError) && (
          <div
            style={{
              padding: '12px 16px',
              background: '#7f1d1d',
              borderRadius: '8px',
              color: '#fecaca',
              marginBottom: '16px',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>{error || uploadError}</span>
            <button
              onClick={() => {
                if (error) clearError();
                if (uploadError) setUploadError(null);
              }}
              style={{ background: 'transparent', border: 'none', color: '#fecaca', cursor: 'pointer' }}
            >
              ✕
            </button>
          </div>
        )}

        {!report ? (
          <UploadZone
            onFileDrop={processFile}
            onBrowseClick={() => fileInputRef.current?.click()}
            onLoadDemo={handleLoadMock}
          />
        ) : (
        <>
          {/* Overview Stats */}
          <div
            style={{
              display: 'flex',
              gap: '16px',
              marginBottom: '24px',
              flexWrap: 'wrap',
            }}
          >
            <div
              style={{
                background: '#1f2937',
                borderRadius: '12px',
                padding: '20px',
                display: 'flex',
                alignItems: 'center',
                gap: '20px',
              }}
            >
              <PassRateRing rate={report.stats.passRate} />
              <div>
                <div style={{ color: 'white', fontSize: '16px', fontWeight: 600 }}>
                  {report.name}
                </div>
                <div style={{ color: '#6b7280', fontSize: '12px', marginTop: '4px' }}>
                  {new Date(report.timestamp).toLocaleString()}
                </div>
                <div style={{ color: '#9ca3af', fontSize: '12px', marginTop: '4px' }}>
                  Duration: {(report.duration / 1000).toFixed(1)}s
                </div>
              </div>
            </div>

            <StatCard label="Total Tests" value={report.stats.total} color="#3b82f6" />
            <StatCard
              label="Passed"
              value={report.stats.passed}
              color="#10b981"
              percentage={Math.round((report.stats.passed / report.stats.total) * 100)}
            />
            <StatCard
              label="Failed"
              value={report.stats.failed}
              color="#ef4444"
              percentage={Math.round((report.stats.failed / report.stats.total) * 100)}
            />
            <StatCard label="Flaky" value={report.stats.flaky} color="#f59e0b" />
          </div>

          {/* Tabs */}
          <div
            style={{
              display: 'flex',
              gap: '4px',
              marginBottom: '24px',
              background: '#1f2937',
              padding: '4px',
              borderRadius: '8px',
              width: 'fit-content',
            }}
          >
            {(['overview', 'failures', 'flaky', 'trends', 'browsers', 'compare', 'coverage'] as const).map((view) => (
              <button
                key={view}
                onClick={() => {
                  setActiveView(view);
                  // Auto-detect flaky tests when switching to flaky view
                  if (view === 'flaky' && !flakyTestSummary && !isLoadingFlaky) {
                    detectFlakyTests();
                  }
                  // Auto-load mock coverage if none exists when switching to coverage view
                  if (view === 'coverage' && coverageReports.length === 0 && !isLoadingCoverage) {
                    loadMockCoverageReport();
                  }
                }}
                style={{
                  padding: '8px 16px',
                  background: activeView === view ? '#3b82f6' : 'transparent',
                  border: 'none',
                  borderRadius: '6px',
                  color: activeView === view ? 'white' : '#9ca3af',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 500,
                  textTransform: 'capitalize',
                }}
              >
                {view === 'compare' ? '⚖️ Compare' : view === 'flaky' ? '⚡ Flaky' : view === 'coverage' ? '📊 Coverage' : view}
              </button>
            ))}
          </div>

          {/* Content */}
          {activeView === 'overview' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '24px' }}>
              {/* Test List */}
              <div>
                {/* Filters */}
                <div
                  style={{
                    display: 'flex',
                    gap: '12px',
                    marginBottom: '16px',
                    alignItems: 'center',
                  }}
                >
                  <input
                    type="text"
                    placeholder="Search tests..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      background: '#1f2937',
                      border: '1px solid #374151',
                      borderRadius: '8px',
                      color: 'white',
                      fontSize: '13px',
                    }}
                  />
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
                    style={{
                      padding: '10px 14px',
                      background: '#1f2937',
                      border: '1px solid #374151',
                      borderRadius: '8px',
                      color: 'white',
                      fontSize: '13px',
                    }}
                  >
                    <option value="all">All Tests</option>
                    <option value="passed">Passed</option>
                    <option value="failed">Failed</option>
                    <option value="skipped">Skipped</option>
                    <option value="flaky">Flaky</option>
                  </select>
                </div>

                {/* Tests */}
                <div style={{ maxHeight: '600px', overflow: 'auto' }}>
                  {filteredTests.map((test) => (
                    <TestResultRow
                      key={test.id}
                      test={test}
                      onSelect={() => setSelectedTest(test)}
                    />
                  ))}
                  {filteredTests.length === 0 && (
                    <div style={{ color: '#6b7280', textAlign: 'center', padding: '40px' }}>
                      No tests match your filters
                    </div>
                  )}
                </div>
              </div>

              {/* AI Analysis Sidebar */}
              <div>
                <div
                  style={{
                    background: '#1f2937',
                    borderRadius: '12px',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      padding: '16px',
                      borderBottom: '1px solid #374151',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span>🤖</span>
                      <span style={{ color: 'white', fontWeight: 500 }}>AI Analysis</span>
                    </div>
                    <button
                      onClick={() => analyzeReport(report.id)}
                      disabled={isAnalyzing}
                      style={{
                        padding: '6px 12px',
                        background: isAnalyzing ? '#374151' : '#7c3aed',
                        border: 'none',
                        borderRadius: '6px',
                        color: 'white',
                        cursor: isAnalyzing ? 'not-allowed' : 'pointer',
                        fontSize: '12px',
                      }}
                    >
                      {isAnalyzing ? 'Analyzing...' : 'Analyze Failures'}
                    </button>
                  </div>

                  <div style={{ padding: '16px' }}>
                    {currentAnalysis ? (
                      <>
                        <div
                          style={{
                            padding: '12px',
                            background: '#111827',
                            borderRadius: '8px',
                            marginBottom: '16px',
                          }}
                        >
                          <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '4px' }}>
                            Summary
                          </div>
                          <div style={{ color: 'white', fontSize: '13px' }}>
                            {currentAnalysis.summary}
                          </div>
                        </div>

                        <div style={{ marginBottom: '16px' }}>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: '8px',
                            }}
                          >
                            <span style={{ color: '#9ca3af', fontSize: '11px' }}>Risk Level</span>
                            <span
                              style={{
                                padding: '4px 8px',
                                borderRadius: '4px',
                                fontSize: '11px',
                                fontWeight: 500,
                                textTransform: 'uppercase',
                                background:
                                  currentAnalysis.riskAssessment === 'critical'
                                    ? '#7f1d1d'
                                    : currentAnalysis.riskAssessment === 'high'
                                      ? '#7f1d1d80'
                                      : currentAnalysis.riskAssessment === 'medium'
                                        ? '#78350f'
                                        : '#065f46',
                                color:
                                  currentAnalysis.riskAssessment === 'critical' ||
                                  currentAnalysis.riskAssessment === 'high'
                                    ? '#fecaca'
                                    : currentAnalysis.riskAssessment === 'medium'
                                      ? '#fcd34d'
                                      : '#a7f3d0',
                              }}
                            >
                              {currentAnalysis.riskAssessment}
                            </span>
                          </div>
                          <div style={{ color: '#6b7280', fontSize: '12px' }}>
                            Est. fix time: {currentAnalysis.estimatedFixTime}
                          </div>
                        </div>

                        {currentAnalysis.recommendations.length > 0 && (
                          <div>
                            <div style={{ color: '#9ca3af', fontSize: '11px', marginBottom: '8px' }}>
                              Recommendations
                            </div>
                            {currentAnalysis.recommendations.map((rec, i) => (
                              <div
                                key={i}
                                style={{
                                  display: 'flex',
                                  gap: '8px',
                                  color: '#e5e7eb',
                                  fontSize: '12px',
                                  marginBottom: '6px',
                                }}
                              >
                                <span>•</span>
                                <span>{rec}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Export Buttons */}
                        <div
                          style={{
                            marginTop: '16px',
                            paddingTop: '16px',
                            borderTop: '1px solid #374151',
                            display: 'flex',
                            gap: '8px',
                          }}
                        >
                          <button
                            onClick={handleExportMarkdown}
                            style={{
                              flex: 1,
                              padding: '8px 12px',
                              background: '#374151',
                              border: 'none',
                              borderRadius: '6px',
                              color: '#e5e7eb',
                              cursor: 'pointer',
                              fontSize: '11px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                            }}
                          >
                            <span>📥</span>
                            Export .md
                          </button>
                          <button
                            onClick={handleCopyAnalysis}
                            style={{
                              flex: 1,
                              padding: '8px 12px',
                              background: copySuccess ? '#065f46' : '#374151',
                              border: 'none',
                              borderRadius: '6px',
                              color: copySuccess ? '#a7f3d0' : '#e5e7eb',
                              cursor: 'pointer',
                              fontSize: '11px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              transition: 'background 0.2s, color 0.2s',
                            }}
                          >
                            <span>{copySuccess ? '✓' : '📋'}</span>
                            {copySuccess ? 'Copied!' : 'Copy'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <div style={{ color: '#6b7280', textAlign: 'center', padding: '20px' }}>
                        Click "Analyze Failures" to get AI-powered insights
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeView === 'failures' && (
            <div>
              {currentAnalysis && currentAnalysis.failurePatterns.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {currentAnalysis.failurePatterns.map((pattern, i) => (
                    <FailurePatternCard key={i} pattern={pattern} />
                  ))}
                </div>
              ) : (
                <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px' }}>
                  {report.stats.failed === 0
                    ? '🎉 All tests passed! No failures to analyze.'
                    : 'Run AI Analysis to see failure patterns'}
                </div>
              )}
            </div>
          )}

          {activeView === 'trends' && (
            <div
              style={{
                background: '#1f2937',
                borderRadius: '12px',
                padding: '20px',
              }}
            >
              <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '16px' }}>
                Test Results Over Time
              </h3>
              <TrendChart trends={trends} />
            </div>
          )}

          {activeView === 'browsers' && (
            <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
              {browserComparisons.length > 0 ? (
                browserComparisons.map((comp) => (
                  <BrowserComparisonCard key={comp.browser} comparison={comp} />
                ))
              ) : (
                <div style={{ color: '#6b7280', textAlign: 'center', padding: '60px', width: '100%' }}>
                  Run tests across multiple browsers to see comparison
                </div>
              )}
            </div>
          )}

          {activeView === 'flaky' && (
            <div>
              {isLoadingFlaky ? (
                <div style={{ textAlign: 'center', padding: '60px' }}>
                  <div style={{
                    width: '48px',
                    height: '48px',
                    margin: '0 auto 16px',
                    border: '3px solid rgba(245, 158, 11, 0.2)',
                    borderTopColor: '#f59e0b',
                    borderRadius: '50%',
                    animation: 'spin 1s linear infinite',
                  }} />
                  <div style={{ color: '#9ca3af', fontSize: '14px' }}>
                    Analyzing test history for flaky patterns...
                  </div>
                </div>
              ) : flakyTestSummary ? (
                <FlakyTestsView
                  summary={flakyTestSummary}
                  onRefresh={() => detectFlakyTests()}
                  isLoading={isLoadingFlaky}
                />
              ) : (
                <div style={{
                  background: '#1f2937',
                  borderRadius: '12px',
                  padding: '60px',
                  textAlign: 'center',
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚡</div>
                  <h3 style={{ color: 'white', margin: '0 0 8px', fontSize: '18px' }}>
                    Flaky Test Detection
                  </h3>
                  <p style={{ color: '#6b7280', margin: '0 0 24px', fontSize: '13px' }}>
                    Analyze your test history to identify tests that pass and fail inconsistently.
                    <br />
                    Import multiple test reports to enable historical analysis.
                  </p>
                  <button
                    onClick={() => detectFlakyTests()}
                    style={{
                      padding: '12px 24px',
                      background: '#f59e0b',
                      border: 'none',
                      borderRadius: '8px',
                      color: 'white',
                      cursor: 'pointer',
                      fontWeight: 500,
                      fontSize: '14px',
                    }}
                  >
                    🔍 Detect Flaky Tests
                  </button>
                </div>
              )}
            </div>
          )}

          {activeView === 'compare' && (
            <div>
              {currentComparison ? (
                <ReportComparisonView
                  comparison={currentComparison}
                  onClose={() => {
                    clearComparison();
                    setActiveView('overview');
                  }}
                />
              ) : (
                <div
                  style={{
                    background: '#1f2937',
                    borderRadius: '12px',
                    padding: '24px',
                  }}
                >
                  <h3 style={{ margin: '0 0 16px', color: 'white', fontSize: '16px' }}>
                    Compare Test Reports
                  </h3>
                  <p style={{ color: '#6b7280', fontSize: '13px', marginBottom: '20px' }}>
                    Select two reports to compare and see what changed between test runs.
                  </p>

                  {reports.length < 2 ? (
                    <div style={{ color: '#f59e0b', textAlign: 'center', padding: '40px' }}>
                      You need at least 2 reports to compare. Import more reports or load demo data.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {/* Base Report Selection */}
                      <div>
                        <label style={{ color: '#9ca3af', fontSize: '12px', display: 'block', marginBottom: '8px' }}>
                          Base Report (Before)
                        </label>
                        <select
                          value={selectedReportId || ''}
                          onChange={(e) => selectReport(e.target.value || null)}
                          style={{
                            width: '100%',
                            padding: '12px',
                            background: '#111827',
                            border: '1px solid #374151',
                            borderRadius: '8px',
                            color: 'white',
                            fontSize: '13px',
                          }}
                        >
                          <option value="">Select base report...</option>
                          {reports.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name} - {new Date(r.timestamp).toLocaleString()} ({r.stats.passRate}% pass)
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Compare Report Selection */}
                      <div>
                        <label style={{ color: '#9ca3af', fontSize: '12px', display: 'block', marginBottom: '8px' }}>
                          Compare Report (After)
                        </label>
                        <select
                          value={compareReportId || ''}
                          onChange={(e) => setCompareReport(e.target.value || null)}
                          style={{
                            width: '100%',
                            padding: '12px',
                            background: '#111827',
                            border: '1px solid #374151',
                            borderRadius: '8px',
                            color: 'white',
                            fontSize: '13px',
                          }}
                        >
                          <option value="">Select report to compare...</option>
                          {reports
                            .filter((r) => r.id !== selectedReportId)
                            .map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} - {new Date(r.timestamp).toLocaleString()} ({r.stats.passRate}% pass)
                              </option>
                            ))}
                        </select>
                      </div>

                      {/* Compare Button */}
                      <button
                        onClick={() => {
                          if (selectedReportId && compareReportId) {
                            compareReports(selectedReportId, compareReportId);
                          }
                        }}
                        disabled={!selectedReportId || !compareReportId}
                        style={{
                          padding: '14px 24px',
                          background: selectedReportId && compareReportId ? '#3b82f6' : '#374151',
                          border: 'none',
                          borderRadius: '8px',
                          color: selectedReportId && compareReportId ? 'white' : '#6b7280',
                          cursor: selectedReportId && compareReportId ? 'pointer' : 'not-allowed',
                          fontWeight: 500,
                          fontSize: '14px',
                          marginTop: '8px',
                        }}
                      >
                        ⚖️ Compare Reports
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {activeView === 'coverage' && (
            <div>
              {selectedCoverageReport ? (
                <CoverageView
                  report={selectedCoverageReport}
                  onRefresh={() => refreshCoverageReports()}
                  onLoadMock={() => loadMockCoverageReport()}
                />
              ) : (
                <div
                  style={{
                    background: '#1f2937',
                    borderRadius: '12px',
                    padding: '40px',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
                  <h3 style={{ margin: '0 0 8px', color: 'white', fontSize: '18px' }}>
                    No Coverage Report Loaded
                  </h3>
                  <p style={{ color: '#9ca3af', fontSize: '13px', marginBottom: '24px' }}>
                    Upload a coverage report (Istanbul/V8 JSON format) or load demo data to visualize test coverage.
                  </p>
                  <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                    <label
                      style={{
                        padding: '12px 24px',
                        background: '#3b82f6',
                        border: 'none',
                        borderRadius: '8px',
                        color: 'white',
                        cursor: 'pointer',
                        fontWeight: 500,
                        fontSize: '14px',
                      }}
                    >
                      📁 Upload Coverage Report
                      <input
                        type="file"
                        accept=".json"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = (event) => {
                              try {
                                const json = JSON.parse(event.target?.result as string);
                                loadCoverageReport(json, file.name.replace('.json', ''));
                              } catch (err) {
                                console.error('Failed to parse coverage file:', err);
                              }
                            };
                            reader.readAsText(file);
                          }
                        }}
                      />
                    </label>
                    <button
                      onClick={() => loadMockCoverageReport()}
                      style={{
                        padding: '12px 24px',
                        background: '#374151',
                        border: 'none',
                        borderRadius: '8px',
                        color: 'white',
                        cursor: 'pointer',
                        fontWeight: 500,
                        fontSize: '14px',
                      }}
                    >
                      🧪 Load Demo Data
                    </button>
                  </div>
                  <p style={{ color: '#6b7280', fontSize: '11px', marginTop: '16px' }}>
                    Supported formats: Istanbul JSON, V8/Vitest coverage JSON
                  </p>
                </div>
              )}
            </div>
          )}
        </>
      )}

        {/* Test Detail Modal */}
        {selectedTest && (
          <TestDetailModal test={selectedTest} onClose={() => setSelectedTest(null)} />
        )}
      </div>
    </FileDropZone>
  );
}

export default TestReports;

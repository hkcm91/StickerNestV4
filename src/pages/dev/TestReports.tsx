/**
 * StickerNest v2 - Test Reports Dashboard
 * Visual test results with AI-powered failure analysis
 */

import React, { useState, useCallback, useMemo, useRef } from 'react';
import {
  useTestReportStore,
  selectSelectedReport,
  selectFilteredTests,
} from '../../state/useTestReportStore';
import type {
  TestReport,
  TestResult,
  FailurePattern,
  TestTrend,
  BrowserComparison,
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
    setActiveView,
    setFilterStatus,
    setSearchQuery,
    clearError,
  } = useTestReportStore();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedTest, setSelectedTest] = useState<TestResult | null>(null);

  const report = useTestReportStore(selectSelectedReport);
  const filteredTests = useTestReportStore(selectFilteredTests);

  const handleFileUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const json = JSON.parse(event.target?.result as string);
          const report = loadReport(json);
          loadTrends();
          compareBrowsers(report.id);
        } catch (err) {
          console.error('Failed to parse JSON:', err);
        }
      };
      reader.readAsText(file);
    },
    [loadReport, loadTrends, compareBrowsers]
  );

  const handleLoadMock = useCallback(() => {
    const report = loadMockReport();
    loadTrends();
    compareBrowsers(report.id);
  }, [loadMockReport, loadTrends, compareBrowsers]);

  return (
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
        </div>
      </div>

      {/* Error */}
      {error && (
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
          <span>{error}</span>
          <button
            onClick={clearError}
            style={{ background: 'transparent', border: 'none', color: '#fecaca', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>
      )}

      {!report ? (
        <div
          style={{
            textAlign: 'center',
            padding: '80px 20px',
            color: '#6b7280',
          }}
        >
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>📊</div>
          <h2 style={{ color: 'white', margin: '0 0 8px' }}>No Reports Loaded</h2>
          <p>Import a Playwright JSON report or load the demo report to get started.</p>
        </div>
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
            {(['overview', 'failures', 'trends', 'browsers'] as const).map((view) => (
              <button
                key={view}
                onClick={() => setActiveView(view)}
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
                {view}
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
        </>
      )}

      {/* Test Detail Modal */}
      {selectedTest && (
        <TestDetailModal test={selectedTest} onClose={() => setSelectedTest(null)} />
      )}
    </div>
  );
}

export default TestReports;

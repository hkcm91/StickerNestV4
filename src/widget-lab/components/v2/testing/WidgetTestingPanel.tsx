/**
 * StickerNest Widget Lab - Widget Testing Panel
 *
 * Consolidated testing panel that provides:
 * - Lifecycle hook testing
 * - Event simulation
 * - Data binding tests
 * - Protocol compliance checks
 * - Theme auditing
 * - Test reports & publish readiness
 */

import React, { useState, useCallback, useMemo } from 'react';
import { SNIcon } from '../../../../shared-ui/SNIcon';
import { theme } from '../../../theme';
import type { WidgetInstance } from '../../../../types/domain';
import type { WidgetManifest } from '../../../../types/manifest';
import type {
  LifecycleTestResult,
  EventSimulationResult,
  DataBindingTestResult,
  ProtocolComplianceResult,
  ThemeAuditResult,
  WidgetTestReport,
  PublishReadinessReport,
  HierarchyTestResult,
  AccessibilityTestResult,
} from '../../../types/testing.types';

import {
  getLifecycleTestService,
  getEventSimulatorService,
  getDataBindingTestService,
  getProtocolComplianceService,
  getThemeAuditService,
  getTestReportService,
  getHierarchyTestService,
  getAccessibilityTestService,
  getPackagingService,
  getPerformanceProfilerService,
} from '../../../services';
import type { PerformanceMetrics } from '../../../services/PerformanceProfilerService';
import { PermissionAuditPanel } from '../permissions/PermissionAuditPanel';
import { AITrustSettings } from '../permissions/AITrustSettings';
import { AIMemoryViewer } from '../ai-memory';
import { useAIMemory } from '../../../../hooks/useAIMemory';

// =============================================================================
// TYPES
// =============================================================================

type TestingTab = 'lifecycle' | 'events' | 'data' | 'hierarchy' | 'accessibility' | 'compliance' | 'theme' | 'performance' | 'permissions' | 'memory' | 'report' | 'publish';

interface WidgetTestingPanelProps {
  widget: WidgetInstance | null;
  manifest: WidgetManifest | null;
  onClose?: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const WidgetTestingPanel: React.FC<WidgetTestingPanelProps> = ({
  widget,
  manifest,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TestingTab>('lifecycle');
  const [isRunning, setIsRunning] = useState(false);

  // Test results state
  const [lifecycleResult, setLifecycleResult] = useState<LifecycleTestResult | null>(null);
  const [eventResults, setEventResults] = useState<EventSimulationResult[]>([]);
  const [dataBindingResults, setDataBindingResults] = useState<DataBindingTestResult[]>([]);
  const [hierarchyResult, setHierarchyResult] = useState<HierarchyTestResult | null>(null);
  const [accessibilityResult, setAccessibilityResult] = useState<AccessibilityTestResult | null>(null);
  const [complianceResult, setComplianceResult] = useState<ProtocolComplianceResult | null>(null);
  const [themeAuditResult, setThemeAuditResult] = useState<ThemeAuditResult | null>(null);
  const [fullReport, setFullReport] = useState<WidgetTestReport | null>(null);
  const [readinessReport, setReadinessReport] = useState<PublishReadinessReport | null>(null);

  const tabs: Array<{ id: TestingTab; label: string; icon: string }> = [
    { id: 'lifecycle', label: 'Lifecycle', icon: 'activity' },
    { id: 'events', label: 'Events', icon: 'zap' },
    { id: 'data', label: 'Data', icon: 'database' },
    { id: 'hierarchy', label: 'Hierarchy', icon: 'gitBranch' },
    { id: 'accessibility', label: 'A11y', icon: 'eye' },
    { id: 'compliance', label: 'Compliance', icon: 'shield' },
    { id: 'theme', label: 'Theme', icon: 'palette' },
    { id: 'performance', label: 'Perf', icon: 'gauge' },
    { id: 'permissions', label: 'Permissions', icon: 'shield' },
    { id: 'memory', label: 'Memory', icon: 'database' },
    { id: 'report', label: 'Report', icon: 'fileText' },
    { id: 'publish', label: 'Publish', icon: 'package' },
  ];

  // ===========================================================================
  // HANDLERS
  // ===========================================================================

  const runLifecycleTests = useCallback(async () => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const result = await getLifecycleTestService().testWidget(widget, manifest);
      setLifecycleResult(result);
    } finally {
      setIsRunning(false);
    }
  }, [widget, manifest]);

  const simulateEvent = useCallback(async (eventType: string) => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const result = await getEventSimulatorService().simulateEvent(widget, {
        type: eventType as any,
      });
      setEventResults(prev => [...prev, result]);
    } finally {
      setIsRunning(false);
    }
  }, [widget]);

  const runDataBindingTests = useCallback(async () => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const results = await getDataBindingTestService().runAllTests(widget, manifest);
      setDataBindingResults(results);
    } finally {
      setIsRunning(false);
    }
  }, [widget, manifest]);

  const runComplianceChecks = useCallback(async () => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const code = widget.metadata?.generatedContent?.html;
      const result = await getProtocolComplianceService().runAllChecks(widget, manifest, code);
      setComplianceResult(result);
    } finally {
      setIsRunning(false);
    }
  }, [widget, manifest]);

  const runThemeAudit = useCallback(async () => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const code = widget.metadata?.generatedContent?.html;
      const result = await getThemeAuditService().auditWidget(widget, code);
      setThemeAuditResult(result);
    } finally {
      setIsRunning(false);
    }
  }, [widget]);

  const runHierarchyTests = useCallback(async () => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const result = await getHierarchyTestService().runAllTests(widget, manifest);
      setHierarchyResult(result);
    } finally {
      setIsRunning(false);
    }
  }, [widget, manifest]);

  const runAccessibilityTests = useCallback(async () => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const html = widget.metadata?.generatedContent?.html || '';
      const result = await getAccessibilityTestService().runAllTests(widget, 'AA', html);
      setAccessibilityResult(result);
    } finally {
      setIsRunning(false);
    }
  }, [widget]);

  const generateFullReport = useCallback(async () => {
    if (!widget) return;
    setIsRunning(true);
    try {
      const report = await getTestReportService().generateReport(widget, manifest);
      setFullReport(report);

      // Also generate readiness report
      const readiness = getTestReportService().generatePublishReadinessReport(widget, manifest, report);
      setReadinessReport(readiness);

      // Update individual results
      if (report.lifecycle) setLifecycleResult(report.lifecycle);
      if (report.dataBinding) setDataBindingResults(report.dataBinding);
      if (report.compliance) setComplianceResult(report.compliance);
      if (report.themeAudit) setThemeAuditResult(report.themeAudit);
    } finally {
      setIsRunning(false);
    }
  }, [widget, manifest]);

  const exportReport = useCallback((format: 'markdown' | 'json') => {
    if (!fullReport) return;

    const content = format === 'markdown'
      ? getTestReportService().exportAsMarkdown(fullReport)
      : getTestReportService().exportAsJSON(fullReport);

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `widget-test-report.${format === 'markdown' ? 'md' : 'json'}`;
    a.click();
    URL.revokeObjectURL(url);
  }, [fullReport]);

  // ===========================================================================
  // RENDER HELPERS
  // ===========================================================================

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pass':
      case 'compliant':
        return theme.success;
      case 'fail':
      case 'non-compliant':
        return theme.error;
      case 'warning':
      case 'warnings-only':
      case 'partial':
        return theme.warning;
      default:
        return theme.text.tertiary;
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pass':
      case 'compliant':
        return 'check';
      case 'fail':
      case 'non-compliant':
        return 'x';
      case 'warning':
      case 'warnings-only':
      case 'partial':
        return 'alertTriangle';
      default:
        return 'circle';
    }
  };

  // ===========================================================================
  // RENDER
  // ===========================================================================

  if (!widget) {
    return (
      <div style={styles.emptyState}>
        <SNIcon name="testTube" size="lg" style={{ opacity: 0.5 }} />
        <p>Select a widget to test</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerTitle}>
          <SNIcon name="testTube" size="sm" />
          <span>Widget Testing</span>
        </div>
        {onClose && (
          <button onClick={onClose} style={styles.closeButton}>
            <SNIcon name="x" size="sm" />
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              ...styles.tab,
              ...(activeTab === tab.id ? styles.tabActive : {}),
            }}
          >
            <SNIcon name={tab.icon as any} size="xs" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={styles.content}>
        {activeTab === 'lifecycle' && (
          <LifecycleTab
            result={lifecycleResult}
            isRunning={isRunning}
            onRun={runLifecycleTests}
          />
        )}
        {activeTab === 'events' && (
          <EventsTab
            widget={widget}
            results={eventResults}
            isRunning={isRunning}
            onSimulate={simulateEvent}
            onClear={() => setEventResults([])}
          />
        )}
        {activeTab === 'data' && (
          <DataBindingTab
            results={dataBindingResults}
            isRunning={isRunning}
            onRun={runDataBindingTests}
          />
        )}
        {activeTab === 'hierarchy' && (
          <HierarchyTab
            result={hierarchyResult}
            isRunning={isRunning}
            onRun={runHierarchyTests}
          />
        )}
        {activeTab === 'accessibility' && (
          <AccessibilityTab
            result={accessibilityResult}
            isRunning={isRunning}
            onRun={runAccessibilityTests}
          />
        )}
        {activeTab === 'compliance' && (
          <ComplianceTab
            result={complianceResult}
            isRunning={isRunning}
            onRun={runComplianceChecks}
          />
        )}
        {activeTab === 'theme' && (
          <ThemeAuditTab
            result={themeAuditResult}
            isRunning={isRunning}
            onRun={runThemeAudit}
          />
        )}
        {activeTab === 'performance' && (
          <PerformanceTab
            widget={widget}
            manifest={manifest}
          />
        )}
        {activeTab === 'permissions' && (
          <PermissionsTab />
        )}
        {activeTab === 'memory' && (
          <MemoryTab widgetId={widget.id} widgetName={manifest?.name} />
        )}
        {activeTab === 'report' && (
          <ReportTab
            report={fullReport}
            readinessReport={readinessReport}
            isRunning={isRunning}
            onGenerate={generateFullReport}
            onExport={exportReport}
          />
        )}
        {activeTab === 'publish' && (
          <PublishTab
            widget={widget}
            manifest={manifest}
          />
        )}
      </div>
    </div>
  );
};

// =============================================================================
// TAB COMPONENTS
// =============================================================================

interface LifecycleTabProps {
  result: LifecycleTestResult | null;
  isRunning: boolean;
  onRun: () => void;
}

const LifecycleTab: React.FC<LifecycleTabProps> = ({ result, isRunning, onRun }) => (
  <div style={styles.tabContent}>
    <div style={styles.tabHeader}>
      <h3 style={styles.tabTitle}>Lifecycle Hook Testing</h3>
      <p style={styles.tabDescription}>
        Test onMount, onDestroy, and onDataChange hooks
      </p>
    </div>

    <button
      onClick={onRun}
      disabled={isRunning}
      style={styles.runButton}
    >
      {isRunning ? 'Running...' : 'Run Lifecycle Tests'}
    </button>

    {result && (
      <div style={styles.results}>
        <div style={styles.statusBadge(result.status)}>
          <SNIcon name={result.status === 'pass' ? 'check' : result.status === 'fail' ? 'x' : 'alertTriangle'} size="xs" />
          <span>{result.status.toUpperCase()}</span>
        </div>

        <div style={styles.resultList}>
          {result.hooks.map((hook, i) => (
            <div key={i} style={styles.resultItem}>
              <div style={styles.resultIcon(hook.status)}>
                <SNIcon name={hook.status === 'pass' ? 'check' : hook.status === 'fail' ? 'x' : 'minus'} size="xs" />
              </div>
              <span style={styles.resultLabel}>{hook.hook}</span>
              <span style={styles.resultValue}>{hook.duration}ms</span>
            </div>
          ))}
        </div>

        {result.errors.length > 0 && (
          <div style={styles.errorList}>
            {result.errors.map((error, i) => (
              <div key={i} style={styles.errorItem}>{error}</div>
            ))}
          </div>
        )}
      </div>
    )}
  </div>
);

interface EventsTabProps {
  widget: WidgetInstance;
  results: EventSimulationResult[];
  isRunning: boolean;
  onSimulate: (eventType: string) => void;
  onClear: () => void;
}

const EventsTab: React.FC<EventsTabProps> = ({ widget, results, isRunning, onSimulate, onClear }) => {
  const eventTypes = getEventSimulatorService().getAvailableEventTypes(widget);
  const detectedHandlers = getEventSimulatorService().getDetectedHandlers(widget);

  return (
    <div style={styles.tabContent}>
      <div style={styles.tabHeader}>
        <h3 style={styles.tabTitle}>Event Simulation</h3>
        <p style={styles.tabDescription}>
          Simulate user interactions and custom events
        </p>
      </div>

      {detectedHandlers.length > 0 && (
        <div style={styles.infoBox}>
          <SNIcon name="info" size="xs" />
          <span>Detected handlers: {detectedHandlers.join(', ')}</span>
        </div>
      )}

      <div style={styles.buttonGrid}>
        {eventTypes.slice(0, 8).map(eventType => (
          <button
            key={eventType}
            onClick={() => onSimulate(eventType)}
            disabled={isRunning}
            style={styles.eventButton}
          >
            {eventType}
          </button>
        ))}
      </div>

      {results.length > 0 && (
        <>
          <div style={styles.sectionHeader}>
            <span>Event History ({results.length})</span>
            <button onClick={onClear} style={styles.clearButton}>Clear</button>
          </div>
          <div style={styles.eventHistory}>
            {results.slice(-10).reverse().map((result, i) => (
              <div key={i} style={styles.eventItem}>
                <span style={styles.eventType}>{result.event.type}</span>
                <span style={styles.eventStatus(result.status)}>{result.status}</span>
                <span style={styles.eventDuration}>{result.duration}ms</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

interface DataBindingTabProps {
  results: DataBindingTestResult[];
  isRunning: boolean;
  onRun: () => void;
}

const DataBindingTab: React.FC<DataBindingTabProps> = ({ results, isRunning, onRun }) => (
  <div style={styles.tabContent}>
    <div style={styles.tabHeader}>
      <h3 style={styles.tabTitle}>Data Binding Tests</h3>
      <p style={styles.tabDescription}>
        Test widget behavior with various data scenarios
      </p>
    </div>

    <button
      onClick={onRun}
      disabled={isRunning}
      style={styles.runButton}
    >
      {isRunning ? 'Running...' : 'Run All Data Tests'}
    </button>

    {results.length > 0 && (
      <div style={styles.results}>
        <div style={styles.resultList}>
          {results.map((result, i) => (
            <div key={i} style={styles.resultItem}>
              <div style={styles.resultIcon(result.status)}>
                <SNIcon name={result.status === 'pass' ? 'check' : result.status === 'fail' ? 'x' : 'alertTriangle'} size="xs" />
              </div>
              <span style={styles.resultLabel}>{result.scenario}</span>
              <span style={styles.resultValue}>{result.renderTime?.toFixed(1)}ms</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

interface HierarchyTabProps {
  result: HierarchyTestResult | null;
  isRunning: boolean;
  onRun: () => void;
}

const HierarchyTab: React.FC<HierarchyTabProps> = ({ result, isRunning, onRun }) => (
  <div style={styles.tabContent}>
    <div style={styles.tabHeader}>
      <h3 style={styles.tabTitle}>Hierarchy Testing</h3>
      <p style={styles.tabDescription}>
        Test parent-child relationships, transform inheritance, and event bubbling
      </p>
    </div>

    <button
      onClick={onRun}
      disabled={isRunning}
      style={styles.runButton}
    >
      {isRunning ? 'Running...' : 'Run Hierarchy Tests'}
    </button>

    {result && (
      <div style={styles.results}>
        <div style={styles.statusBadge(result.status)}>
          <SNIcon name={result.status === 'pass' ? 'check' : result.status === 'fail' ? 'x' : 'alertTriangle'} size="xs" />
          <span>{result.status.toUpperCase()}</span>
        </div>

        <div style={styles.statsRow}>
          <div style={styles.stat}>
            <span style={styles.statValue}>{result.tests.length}</span>
            <span style={styles.statLabel}>Tests</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.success }}>{result.tests.filter(t => t.passed).length}</span>
            <span style={styles.statLabel}>Passed</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.error }}>{result.tests.filter(t => !t.passed).length}</span>
            <span style={styles.statLabel}>Failed</span>
          </div>
        </div>

        <div style={styles.resultList}>
          {result.tests.map((test, i) => (
            <div key={i} style={styles.resultItem}>
              <div style={styles.resultIcon(test.passed ? 'pass' : 'fail')}>
                <SNIcon name={test.passed ? 'check' : 'x'} size="xs" />
              </div>
              <div style={{ flex: 1 }}>
                <span style={styles.resultLabel}>{test.name}</span>
                {!test.passed && test.message && (
                  <div style={{ fontSize: 11, color: theme.text.tertiary, marginTop: 2 }}>{test.message}</div>
                )}
              </div>
              <span style={styles.resultValue}>{test.category}</span>
            </div>
          ))}
        </div>

        {result.issues.length > 0 && (
          <div style={styles.errorList}>
            {result.issues.map((issue, i) => (
              <div key={i} style={styles.errorItem}>{issue}</div>
            ))}
          </div>
        )}
      </div>
    )}
  </div>
);

interface AccessibilityTabProps {
  result: AccessibilityTestResult | null;
  isRunning: boolean;
  onRun: () => void;
}

const AccessibilityTab: React.FC<AccessibilityTabProps> = ({ result, isRunning, onRun }) => (
  <div style={styles.tabContent}>
    <div style={styles.tabHeader}>
      <h3 style={styles.tabTitle}>Accessibility Testing</h3>
      <p style={styles.tabDescription}>
        WCAG 2.1 compliance checks (Level AA)
      </p>
    </div>

    <button
      onClick={onRun}
      disabled={isRunning}
      style={styles.runButton}
    >
      {isRunning ? 'Running...' : 'Run Accessibility Tests'}
    </button>

    {result && (
      <div style={styles.results}>
        <div style={styles.statusBadge(result.status)}>
          <SNIcon name={result.status === 'pass' ? 'check' : result.status === 'fail' ? 'x' : 'alertTriangle'} size="xs" />
          <span>{result.status.toUpperCase()}</span>
        </div>

        <div style={styles.statsRow}>
          <div style={styles.stat}>
            <span style={styles.statValue}>{result.issues.length}</span>
            <span style={styles.statLabel}>Issues</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.success }}>{result.passedCriteria.length}</span>
            <span style={styles.statLabel}>Passed</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.error }}>{result.failedCriteria.length}</span>
            <span style={styles.statLabel}>Failed</span>
          </div>
        </div>

        {result.passedCriteria.length > 0 && (
          <>
            <div style={styles.sectionHeader}>
              <span>Passed Criteria</span>
            </div>
            <div style={styles.resultList}>
              {result.passedCriteria.slice(0, 5).map((criteria, i) => (
                <div key={i} style={styles.resultItem}>
                  <div style={styles.resultIcon('pass')}>
                    <SNIcon name="check" size="xs" />
                  </div>
                  <span style={styles.resultLabel}>{criteria}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {result.issues.length > 0 && (
          <>
            <div style={styles.sectionHeader}>
              <span>Issues Found</span>
            </div>
            <div style={styles.resultList}>
              {result.issues.map((issue, i) => (
                <div key={i} style={styles.complianceItem}>
                  <div style={styles.resultIcon(issue.severity === 'critical' || issue.severity === 'serious' ? 'fail' : 'warning')}>
                    <SNIcon name={issue.severity === 'critical' || issue.severity === 'serious' ? 'x' : 'alertTriangle'} size="xs" />
                  </div>
                  <div style={styles.complianceContent}>
                    <span style={styles.complianceId}>{issue.criterion}</span>
                    <span style={styles.complianceMessage}>{issue.message}</span>
                    {issue.suggestion && (
                      <span style={styles.complianceSuggestion}>{issue.suggestion}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {result.recommendations.length > 0 && (
          <>
            <div style={styles.sectionHeader}>
              <span>Recommendations</span>
            </div>
            <div style={styles.recommendationList}>
              {result.recommendations.map((rec, i) => (
                <div key={i} style={styles.recommendationItem}>
                  <SNIcon name="info" size="xs" />
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    )}
  </div>
);

interface ComplianceTabProps {
  result: ProtocolComplianceResult | null;
  isRunning: boolean;
  onRun: () => void;
}

const ComplianceTab: React.FC<ComplianceTabProps> = ({ result, isRunning, onRun }) => (
  <div style={styles.tabContent}>
    <div style={styles.tabHeader}>
      <h3 style={styles.tabTitle}>Protocol Compliance</h3>
      <p style={styles.tabDescription}>
        Verify widget follows StickerNest protocols
      </p>
    </div>

    <button
      onClick={onRun}
      disabled={isRunning}
      style={styles.runButton}
    >
      {isRunning ? 'Running...' : 'Run Compliance Checks'}
    </button>

    {result && (
      <div style={styles.results}>
        <div style={styles.statusBadge(result.overallStatus === 'compliant' ? 'pass' : result.overallStatus === 'non-compliant' ? 'fail' : 'warning')}>
          <SNIcon name={result.overallStatus === 'compliant' ? 'check' : result.overallStatus === 'non-compliant' ? 'x' : 'alertTriangle'} size="xs" />
          <span>{result.overallStatus.toUpperCase()}</span>
        </div>

        <div style={styles.statsRow}>
          <div style={styles.stat}>
            <span style={styles.statValue}>{result.checksPassed}</span>
            <span style={styles.statLabel}>Passed</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.error }}>{result.checksFailed}</span>
            <span style={styles.statLabel}>Failed</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.warning }}>{result.checksWarning}</span>
            <span style={styles.statLabel}>Warnings</span>
          </div>
        </div>

        <div style={styles.resultList}>
          {result.results.filter(r => !r.passed).map((check, i) => (
            <div key={i} style={styles.complianceItem}>
              <div style={styles.resultIcon(check.severity === 'error' ? 'fail' : 'warning')}>
                <SNIcon name={check.severity === 'error' ? 'x' : 'alertTriangle'} size="xs" />
              </div>
              <div style={styles.complianceContent}>
                <span style={styles.complianceId}>{check.checkId}</span>
                <span style={styles.complianceMessage}>{check.message}</span>
                {check.suggestion && (
                  <span style={styles.complianceSuggestion}>{check.suggestion}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);

interface ThemeAuditTabProps {
  result: ThemeAuditResult | null;
  isRunning: boolean;
  onRun: () => void;
}

const ThemeAuditTab: React.FC<ThemeAuditTabProps> = ({ result, isRunning, onRun }) => (
  <div style={styles.tabContent}>
    <div style={styles.tabHeader}>
      <h3 style={styles.tabTitle}>Theme Audit</h3>
      <p style={styles.tabDescription}>
        Check for hardcoded values that should use theme tokens
      </p>
    </div>

    <button
      onClick={onRun}
      disabled={isRunning}
      style={styles.runButton}
    >
      {isRunning ? 'Running...' : 'Run Theme Audit'}
    </button>

    {result && (
      <div style={styles.results}>
        <div style={styles.statusBadge(result.status)}>
          <SNIcon name={result.status === 'pass' ? 'check' : result.status === 'fail' ? 'x' : 'alertTriangle'} size="xs" />
          <span>{result.status.toUpperCase()}</span>
        </div>

        <div style={styles.statsRow}>
          <div style={styles.stat}>
            <span style={styles.statValue}>{result.hardcodedValues.length}</span>
            <span style={styles.statLabel}>Hardcoded</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.success }}>{result.tokenUsage.total}</span>
            <span style={styles.statLabel}>Tokens Used</span>
          </div>
        </div>

        {result.suggestions.length > 0 && (
          <>
            <div style={styles.sectionHeader}>
              <span>Suggestions</span>
            </div>
            <div style={styles.suggestionList}>
              {result.suggestions.slice(0, 10).map((suggestion, i) => (
                <div key={i} style={styles.suggestionItem}>
                  <code style={styles.suggestionOriginal}>{suggestion.original}</code>
                  <SNIcon name="arrowRight" size="xs" style={{ color: theme.text.tertiary }} />
                  <code style={styles.suggestionReplacement}>{suggestion.suggested}</code>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    )}
  </div>
);

interface PerformanceTabProps {
  widget: WidgetInstance;
  manifest: WidgetManifest | null;
}

const PerformanceTab: React.FC<PerformanceTabProps> = ({ widget, manifest }) => {
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [metrics, setMetrics] = React.useState<PerformanceMetrics | null>(null);

  const runAnalysis = React.useCallback(async () => {
    setIsAnalyzing(true);
    try {
      const result = await getPerformanceProfilerService().analyzePerformance(widget, manifest);
      setMetrics(result);
    } finally {
      setIsAnalyzing(false);
    }
  }, [widget, manifest]);

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case 'A': return theme.success;
      case 'B': return '#84cc16';
      case 'C': return theme.warning;
      case 'D': return '#f97316';
      case 'F': return theme.error;
      default: return theme.text.tertiary;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return theme.error;
      case 'warning': return theme.warning;
      case 'suggestion': return theme.info;
      default: return theme.text.tertiary;
    }
  };

  return (
    <div style={styles.tabContent}>
      <div style={styles.tabHeader}>
        <h3 style={styles.tabTitle}>Performance Profiling</h3>
        <p style={styles.tabDescription}>
          Analyze render time, memory usage, and bundle size
        </p>
      </div>

      <button
        onClick={runAnalysis}
        disabled={isAnalyzing}
        style={styles.runButton}
      >
        {isAnalyzing ? 'Analyzing...' : 'Run Performance Analysis'}
      </button>

      {metrics && (
        <div style={styles.results}>
          {/* Performance Score */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: 16,
            background: theme.bg.secondary,
            borderRadius: 8,
            marginBottom: 16,
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: `${getGradeColor(metrics.score.grade)}20`,
              border: `3px solid ${getGradeColor(metrics.score.grade)}`,
            }}>
              <span style={{
                fontSize: 28,
                fontWeight: 700,
                color: getGradeColor(metrics.score.grade),
              }}>
                {metrics.score.grade}
              </span>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                Performance Score: {metrics.score.overall}/100
              </div>
              <div style={{ fontSize: 12, color: theme.text.tertiary, marginTop: 4 }}>
                Render: {metrics.score.render} | Memory: {metrics.score.memory} | Bundle: {metrics.score.bundle}
              </div>
            </div>
          </div>

          {/* Metrics Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 12,
            marginBottom: 16,
          }}>
            <div style={{
              padding: 12,
              background: theme.bg.secondary,
              borderRadius: 6,
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {metrics.renderTime.averageRender.toFixed(1)}ms
              </div>
              <div style={{ fontSize: 11, color: theme.text.tertiary }}>Avg Render</div>
            </div>
            <div style={{
              padding: 12,
              background: theme.bg.secondary,
              borderRadius: 6,
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {formatPerfBytes(metrics.memory.estimatedHeapSize)}
              </div>
              <div style={{ fontSize: 11, color: theme.text.tertiary }}>Memory</div>
            </div>
            <div style={{
              padding: 12,
              background: theme.bg.secondary,
              borderRadius: 6,
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 20, fontWeight: 600 }}>
                {formatPerfBytes(metrics.bundle.totalSize)}
              </div>
              <div style={{ fontSize: 11, color: theme.text.tertiary }}>Bundle Size</div>
            </div>
          </div>

          {/* Detailed Metrics */}
          <div style={styles.sectionHeader}>
            <span>Detailed Metrics</span>
          </div>
          <div style={styles.resultList}>
            <div style={styles.resultItem}>
              <span style={styles.resultLabel}>Initial Render</span>
              <span style={styles.resultValue}>{metrics.renderTime.initialRender.toFixed(1)}ms</span>
            </div>
            <div style={styles.resultItem}>
              <span style={styles.resultLabel}>Max Render</span>
              <span style={styles.resultValue}>{metrics.renderTime.maxRender.toFixed(1)}ms</span>
            </div>
            <div style={styles.resultItem}>
              <span style={styles.resultLabel}>DOM Nodes</span>
              <span style={styles.resultValue}>{metrics.memory.domNodes}</span>
            </div>
            <div style={styles.resultItem}>
              <span style={styles.resultLabel}>Event Listeners</span>
              <span style={styles.resultValue}>{metrics.memory.eventListeners}</span>
            </div>
            <div style={styles.resultItem}>
              <span style={styles.resultLabel}>Lines of Code</span>
              <span style={styles.resultValue}>{metrics.bundle.complexity.linesOfCode}</span>
            </div>
            <div style={styles.resultItem}>
              <span style={styles.resultLabel}>Cyclomatic Complexity</span>
              <span style={styles.resultValue}>{metrics.bundle.complexity.cyclomaticComplexity}</span>
            </div>
          </div>

          {/* Recommendations */}
          {metrics.recommendations.length > 0 && (
            <>
              <div style={styles.sectionHeader}>
                <span>Recommendations</span>
              </div>
              <div style={styles.resultList}>
                {metrics.recommendations.map((rec, i) => (
                  <div key={i} style={{
                    ...styles.complianceItem,
                    borderLeft: `3px solid ${getSeverityColor(rec.severity)}`,
                  }}>
                    <div style={styles.complianceContent}>
                      <span style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: getSeverityColor(rec.severity),
                      }}>
                        {rec.title}
                      </span>
                      <span style={styles.complianceMessage}>{rec.description}</span>
                      <span style={styles.complianceSuggestion}>{rec.suggestion}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

function formatPerfBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ReportTabProps {
  report: WidgetTestReport | null;
  readinessReport: PublishReadinessReport | null;
  isRunning: boolean;
  onGenerate: () => void;
  onExport: (format: 'markdown' | 'json') => void;
}

const ReportTab: React.FC<ReportTabProps> = ({ report, readinessReport, isRunning, onGenerate, onExport }) => (
  <div style={styles.tabContent}>
    <div style={styles.tabHeader}>
      <h3 style={styles.tabTitle}>Test Report & Readiness</h3>
      <p style={styles.tabDescription}>
        Generate comprehensive test report and check publish readiness
      </p>
    </div>

    <button
      onClick={onGenerate}
      disabled={isRunning}
      style={styles.runButton}
    >
      {isRunning ? 'Generating...' : 'Generate Full Report'}
    </button>

    {report && (
      <div style={styles.results}>
        {/* Readiness Status */}
        {readinessReport && (
          <div style={styles.readinessBox(readinessReport.ready)}>
            <div style={styles.readinessHeader}>
              <SNIcon name={readinessReport.ready ? 'check' : 'x'} size="sm" />
              <span>{readinessReport.ready ? 'Ready to Publish' : 'Not Ready to Publish'}</span>
            </div>
            {readinessReport.blockers.length > 0 && (
              <div style={styles.blockerList}>
                {readinessReport.blockers.map((blocker, i) => (
                  <div key={i} style={styles.blockerItem}>
                    <SNIcon name="x" size="xs" />
                    <span>{blocker}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Summary Stats */}
        <div style={styles.statsRow}>
          <div style={styles.stat}>
            <span style={styles.statValue}>{report.summary.totalTests}</span>
            <span style={styles.statLabel}>Total</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.success }}>{report.summary.passed}</span>
            <span style={styles.statLabel}>Passed</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.error }}>{report.summary.failed}</span>
            <span style={styles.statLabel}>Failed</span>
          </div>
          <div style={styles.stat}>
            <span style={{ ...styles.statValue, color: theme.warning }}>{report.summary.warnings}</span>
            <span style={styles.statLabel}>Warnings</span>
          </div>
        </div>

        {/* Export Buttons */}
        <div style={styles.exportButtons}>
          <button onClick={() => onExport('markdown')} style={styles.exportButton}>
            <SNIcon name="fileText" size="xs" />
            Export Markdown
          </button>
          <button onClick={() => onExport('json')} style={styles.exportButton}>
            <SNIcon name="code" size="xs" />
            Export JSON
          </button>
        </div>

        {/* Recommendations */}
        {report.recommendations.length > 0 && (
          <>
            <div style={styles.sectionHeader}>
              <span>Recommendations</span>
            </div>
            <div style={styles.recommendationList}>
              {report.recommendations.map((rec, i) => (
                <div key={i} style={styles.recommendationItem}>
                  <SNIcon name="info" size="xs" />
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    )}
  </div>
);

interface PublishTabProps {
  widget: WidgetInstance;
  manifest: WidgetManifest | null;
}

const PublishTab: React.FC<PublishTabProps> = ({ widget, manifest }) => {
  const [isAnalyzing, setIsAnalyzing] = React.useState(false);
  const [packageResult, setPackageResult] = React.useState<{
    valid: boolean;
    errors: string[];
    warnings: string[];
    assets: Array<{ name: string; type: string; size: number }>;
    totalSize: string;
  } | null>(null);

  const analyzePackage = React.useCallback(async () => {
    setIsAnalyzing(true);
    try {
      const packagingService = getPackagingService();
      const assets = packagingService.analyzeAssets(widget, manifest);
      const validation = packagingService.validatePackage(widget, manifest, assets);
      const sizeBreakdown = packagingService.getSizeBreakdown(assets);

      setPackageResult({
        valid: validation.valid,
        errors: validation.errors.map(e => e.message),
        warnings: validation.warnings.map(w => w.message),
        assets: assets.filter(a => a.included).map(a => ({
          name: a.name,
          type: a.type,
          size: a.size,
        })),
        totalSize: sizeBreakdown.formatted.total,
      });
    } finally {
      setIsAnalyzing(false);
    }
  }, [widget, manifest]);

  const handleExportPackage = React.useCallback(async () => {
    const packagingService = getPackagingService();
    const result = await packagingService.createPackage(widget, manifest);

    if (result.success && result.bundle) {
      const blob = await packagingService.exportAsZip(result.bundle);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${manifest?.name || 'widget'}-${manifest?.version || '1.0.0'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  }, [widget, manifest]);

  return (
    <div style={styles.tabContent}>
      <div style={styles.tabHeader}>
        <h3 style={styles.tabTitle}>Package & Publish</h3>
        <p style={styles.tabDescription}>
          Prepare your widget for distribution to Widgitte marketplace
        </p>
      </div>

      <button
        onClick={analyzePackage}
        disabled={isAnalyzing}
        style={styles.runButton}
      >
        {isAnalyzing ? 'Analyzing...' : 'Analyze Package'}
      </button>

      {packageResult && (
        <div style={styles.results}>
          <div style={styles.statusBadge(packageResult.valid ? 'pass' : 'fail')}>
            <SNIcon name={packageResult.valid ? 'check' : 'x'} size="xs" />
            <span>{packageResult.valid ? 'READY TO PACKAGE' : 'NOT READY'}</span>
          </div>

          <div style={styles.statsRow}>
            <div style={styles.stat}>
              <span style={styles.statValue}>{packageResult.assets.length}</span>
              <span style={styles.statLabel}>Assets</span>
            </div>
            <div style={styles.stat}>
              <span style={styles.statValue}>{packageResult.totalSize}</span>
              <span style={styles.statLabel}>Size</span>
            </div>
          </div>

          {packageResult.errors.length > 0 && (
            <div style={styles.errorList}>
              {packageResult.errors.map((error, i) => (
                <div key={i} style={styles.errorItem}>{error}</div>
              ))}
            </div>
          )}

          {packageResult.warnings.length > 0 && (
            <>
              <div style={styles.sectionHeader}>
                <span>Warnings</span>
              </div>
              <div style={styles.recommendationList}>
                {packageResult.warnings.map((warning, i) => (
                  <div key={i} style={styles.recommendationItem}>
                    <SNIcon name="alertTriangle" size="xs" />
                    <span>{warning}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {packageResult.assets.length > 0 && (
            <>
              <div style={styles.sectionHeader}>
                <span>Package Contents</span>
              </div>
              <div style={styles.resultList}>
                {packageResult.assets.map((asset, i) => (
                  <div key={i} style={styles.resultItem}>
                    <div style={styles.resultIcon('pass')}>
                      <SNIcon name="file" size="xs" />
                    </div>
                    <span style={styles.resultLabel}>{asset.name}</span>
                    <span style={styles.resultValue}>{formatBytes(asset.size)}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {packageResult.valid && (
            <div style={{ marginTop: 16 }}>
              <button onClick={handleExportPackage} style={styles.runButton}>
                <SNIcon name="download" size="xs" />
                Export Package
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const PermissionsTab: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = React.useState<'audit' | 'settings'>('audit');

  return (
    <div style={styles.tabContent}>
      <div style={styles.tabHeader}>
        <h3 style={styles.tabTitle}>AI Permissions</h3>
        <p style={styles.tabDescription}>
          Manage AI widget permissions, view audit history, and configure trust settings
        </p>
      </div>

      {/* Sub-tabs */}
      <div style={{
        display: 'flex',
        gap: 8,
        marginBottom: 16,
      }}>
        <button
          onClick={() => setActiveSubTab('audit')}
          style={{
            padding: '8px 16px',
            background: activeSubTab === 'audit' ? theme.accentPurple : theme.bg.secondary,
            border: 'none',
            borderRadius: 6,
            color: activeSubTab === 'audit' ? 'white' : theme.text.primary,
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Audit & History
        </button>
        <button
          onClick={() => setActiveSubTab('settings')}
          style={{
            padding: '8px 16px',
            background: activeSubTab === 'settings' ? theme.accentPurple : theme.bg.secondary,
            border: 'none',
            borderRadius: 6,
            color: activeSubTab === 'settings' ? 'white' : theme.text.primary,
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Trust Settings
        </button>
      </div>

      {/* Content */}
      <div style={{
        flex: 1,
        minHeight: 400,
        borderRadius: 8,
        overflow: 'hidden',
      }}>
        {activeSubTab === 'audit' && <PermissionAuditPanel />}
        {activeSubTab === 'settings' && <AITrustSettings />}
      </div>
    </div>
  );
};

interface MemoryTabProps {
  widgetId: string;
  widgetName?: string;
}

const MemoryTab: React.FC<MemoryTabProps> = ({ widgetId, widgetName }) => {
  const {
    memories,
    filteredMemories,
    selectedMemory,
    stats,
    isLoading,
    error,
    forget,
    forgetAll,
    updateImportance,
    selectMemory,
    recall,
    refreshStats,
    search,
  } = useAIMemory(widgetId);

  const handleSelectMemory = React.useCallback((memory: any) => {
    selectMemory(memory.id);
  }, [selectMemory]);

  const handleSearch = React.useCallback(async (query: string) => {
    if (query.trim()) {
      await search(query);
    }
  }, [search]);

  return (
    <div style={{ height: '100%', minHeight: 500 }}>
      <AIMemoryViewer
        widgetId={widgetId}
        widgetName={widgetName}
        memories={memories}
        stats={stats}
        isLoading={isLoading}
        error={error}
        selectedMemoryId={selectedMemory?.id}
        onSelectMemory={handleSelectMemory}
        onDeleteMemory={forget}
        onDeleteAll={forgetAll}
        onUpdateImportance={updateImportance}
        onSearch={handleSearch}
        onRefresh={() => recall()}
        onRefreshStats={refreshStats}
      />
    </div>
  );
};

// =============================================================================
// STYLES
// =============================================================================

const styles: Record<string, React.CSSProperties | ((...args: any[]) => React.CSSProperties)> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: theme.bg.primary,
    color: theme.text.primary,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    borderBottom: `1px solid ${theme.border}`,
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 600,
  },
  closeButton: {
    padding: 4,
    background: 'transparent',
    border: 'none',
    borderRadius: 4,
    color: theme.text.tertiary,
    cursor: 'pointer',
  },
  tabs: {
    display: 'flex',
    padding: '0 8px',
    borderBottom: `1px solid ${theme.border}`,
    overflowX: 'auto',
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '10px 12px',
    background: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: theme.text.tertiary,
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  tabActive: {
    color: theme.text.primary,
    borderBottomColor: theme.accentPurple,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 16,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 12,
    color: theme.text.tertiary,
  },
  tabContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  tabHeader: {
    marginBottom: 8,
  },
  tabTitle: {
    margin: 0,
    fontSize: 14,
    fontWeight: 600,
  },
  tabDescription: {
    margin: '4px 0 0',
    fontSize: 12,
    color: theme.text.tertiary,
  },
  runButton: {
    padding: '10px 16px',
    background: theme.accentPurple,
    border: 'none',
    borderRadius: 6,
    color: 'white',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
  results: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  statusBadge: (status: string) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    background: status === 'pass' ? 'rgba(34, 197, 94, 0.15)' :
      status === 'fail' ? 'rgba(239, 68, 68, 0.15)' :
      'rgba(245, 158, 11, 0.15)',
    borderRadius: 6,
    color: status === 'pass' ? theme.success :
      status === 'fail' ? theme.error :
      theme.warning,
    fontSize: 12,
    fontWeight: 500,
    alignSelf: 'flex-start',
  }),
  resultList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  resultItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    background: theme.bg.secondary,
    borderRadius: 6,
  },
  resultIcon: (status: string) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: status === 'pass' ? 'rgba(34, 197, 94, 0.2)' :
      status === 'fail' ? 'rgba(239, 68, 68, 0.2)' :
      'rgba(107, 114, 128, 0.2)',
    color: status === 'pass' ? theme.success :
      status === 'fail' ? theme.error :
      theme.text.tertiary,
  }),
  resultLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: 500,
  },
  resultValue: {
    fontSize: 11,
    color: theme.text.tertiary,
    fontFamily: 'monospace',
  },
  errorList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    padding: 12,
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 6,
    border: `1px solid ${theme.error}30`,
  },
  errorItem: {
    fontSize: 11,
    color: theme.error,
  },
  infoBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    background: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 6,
    fontSize: 11,
    color: theme.info,
  },
  buttonGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: 8,
  },
  eventButton: {
    padding: '8px 12px',
    background: theme.bg.secondary,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 11,
    cursor: 'pointer',
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontSize: 12,
    fontWeight: 500,
    color: theme.text.secondary,
  },
  clearButton: {
    padding: '4px 8px',
    background: 'transparent',
    border: 'none',
    color: theme.text.tertiary,
    fontSize: 11,
    cursor: 'pointer',
  },
  eventHistory: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    maxHeight: 200,
    overflow: 'auto',
  },
  eventItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 10px',
    background: theme.bg.secondary,
    borderRadius: 4,
    fontSize: 11,
  },
  eventType: {
    flex: 1,
    fontWeight: 500,
  },
  eventStatus: (status: string) => ({
    padding: '2px 6px',
    borderRadius: 3,
    background: status === 'handled' ? 'rgba(34, 197, 94, 0.15)' :
      status === 'error' ? 'rgba(239, 68, 68, 0.15)' :
      'rgba(107, 114, 128, 0.15)',
    color: status === 'handled' ? theme.success :
      status === 'error' ? theme.error :
      theme.text.tertiary,
    fontSize: 10,
  }),
  eventDuration: {
    color: theme.text.tertiary,
    fontFamily: 'monospace',
  },
  statsRow: {
    display: 'flex',
    gap: 16,
    padding: '12px 0',
  },
  stat: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 600,
  },
  statLabel: {
    fontSize: 10,
    color: theme.text.tertiary,
    textTransform: 'uppercase',
  },
  complianceItem: {
    display: 'flex',
    gap: 8,
    padding: '10px 12px',
    background: theme.bg.secondary,
    borderRadius: 6,
  },
  complianceContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    flex: 1,
  },
  complianceId: {
    fontSize: 10,
    color: theme.text.tertiary,
    fontFamily: 'monospace',
  },
  complianceMessage: {
    fontSize: 12,
  },
  complianceSuggestion: {
    fontSize: 11,
    color: theme.accentPurple,
    fontStyle: 'italic',
  },
  suggestionList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  suggestionItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 10px',
    background: theme.bg.secondary,
    borderRadius: 4,
  },
  suggestionOriginal: {
    padding: '2px 6px',
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 3,
    color: theme.error,
    fontSize: 11,
  },
  suggestionReplacement: {
    padding: '2px 6px',
    background: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 3,
    color: theme.success,
    fontSize: 11,
  },
  readinessBox: (ready: boolean) => ({
    padding: 16,
    background: ready ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)',
    border: `1px solid ${ready ? theme.success : theme.error}30`,
    borderRadius: 8,
  }),
  readinessHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 600,
  },
  blockerList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    marginTop: 12,
  },
  blockerItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    color: theme.error,
  },
  exportButtons: {
    display: 'flex',
    gap: 8,
  },
  exportButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 12px',
    background: theme.bg.secondary,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 12,
    cursor: 'pointer',
  },
  recommendationList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  recommendationItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    background: 'rgba(59, 130, 246, 0.1)',
    borderRadius: 6,
    fontSize: 12,
    color: theme.info,
  },
};

export default WidgetTestingPanel;

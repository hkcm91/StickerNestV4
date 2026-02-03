/**
 * StickerNest Widget Lab - Test Report Service
 *
 * Generates comprehensive test reports for widgets and pipelines.
 * Supports multiple export formats: Markdown, JSON.
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type {
  WidgetTestReport,
  PipelineTestReport,
  LifecycleTestResult,
  DataBindingTestResult,
  ProtocolComplianceResult,
  ThemeAuditResult,
  PublishReadinessReport,
  PublishReadinessCheck,
  PublishReadinessResult,
} from '../types/testing.types';

import { getLifecycleTestService } from './LifecycleTestService';
import { getDataBindingTestService } from './DataBindingTestService';
import { getProtocolComplianceService } from './ProtocolComplianceService';
import { getThemeAuditService } from './ThemeAuditService';

// =============================================================================
// PUBLISH READINESS CHECKS
// =============================================================================

const PUBLISH_READINESS_CHECKS: PublishReadinessCheck[] = [
  {
    id: 'manifest-complete',
    name: 'Manifest Complete',
    description: 'Widget has all required manifest fields',
    required: true,
    check: (widget, manifest) => ({
      checkId: 'manifest-complete',
      passed: !!(manifest?.id && manifest?.name && manifest?.version),
      required: true,
      message: manifest?.id && manifest?.name && manifest?.version
        ? 'Manifest has required fields'
        : 'Missing required manifest fields (id, name, version)',
    }),
  },
  {
    id: 'no-compliance-errors',
    name: 'No Compliance Errors',
    description: 'Widget passes all required protocol checks',
    required: true,
    check: (widget, manifest, testReport) => ({
      checkId: 'no-compliance-errors',
      passed: testReport?.compliance?.checksFailed === 0,
      required: true,
      message: testReport?.compliance?.checksFailed === 0
        ? 'No compliance errors'
        : `${testReport?.compliance?.checksFailed} compliance error(s)`,
    }),
  },
  {
    id: 'lifecycle-tests-pass',
    name: 'Lifecycle Tests Pass',
    description: 'Widget lifecycle hooks work correctly',
    required: true,
    check: (widget, manifest, testReport) => ({
      checkId: 'lifecycle-tests-pass',
      passed: testReport?.lifecycle?.status === 'pass',
      required: true,
      message: testReport?.lifecycle?.status === 'pass'
        ? 'Lifecycle tests pass'
        : testReport?.lifecycle?.status === 'partial'
          ? 'Some lifecycle tests failed'
          : 'Lifecycle tests not run or failed',
    }),
  },
  {
    id: 'has-description',
    name: 'Has Description',
    description: 'Widget has a meaningful description',
    required: false,
    check: (widget, manifest) => ({
      checkId: 'has-description',
      passed: !!(manifest?.description && manifest.description.length > 20),
      required: false,
      message: manifest?.description && manifest.description.length > 20
        ? 'Has description'
        : 'Missing or short description',
    }),
  },
  {
    id: 'has-category',
    name: 'Has Category',
    description: 'Widget is categorized for marketplace',
    required: false,
    check: (widget, manifest) => ({
      checkId: 'has-category',
      passed: !!manifest?.category,
      required: false,
      message: manifest?.category
        ? `Category: ${manifest.category}`
        : 'Missing category',
    }),
  },
  {
    id: 'has-tags',
    name: 'Has Tags',
    description: 'Widget has searchable tags',
    required: false,
    check: (widget, manifest) => ({
      checkId: 'has-tags',
      passed: !!(manifest?.tags && manifest.tags.length > 0),
      required: false,
      message: manifest?.tags && manifest.tags.length > 0
        ? `${manifest.tags.length} tag(s)`
        : 'Missing tags',
    }),
  },
  {
    id: 'theme-audit-pass',
    name: 'Theme Audit Pass',
    description: 'Widget uses theme tokens properly',
    required: false,
    check: (widget, manifest, testReport) => ({
      checkId: 'theme-audit-pass',
      passed: testReport?.themeAudit?.status !== 'fail',
      required: false,
      message: testReport?.themeAudit?.status === 'pass'
        ? 'Theme audit passed'
        : testReport?.themeAudit?.status === 'warning'
          ? 'Theme audit has warnings'
          : 'Theme audit failed or not run',
    }),
  },
  {
    id: 'data-binding-tests-pass',
    name: 'Data Binding Tests Pass',
    description: 'Widget handles various data scenarios',
    required: false,
    check: (widget, manifest, testReport) => {
      const failedTests = testReport?.dataBinding?.filter(t => t.status === 'fail').length || 0;
      return {
        checkId: 'data-binding-tests-pass',
        passed: failedTests === 0,
        required: false,
        message: failedTests === 0
          ? 'Data binding tests pass'
          : `${failedTests} data binding test(s) failed`,
      };
    },
  },
];

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class TestReportService {
  private reports: Map<string, WidgetTestReport> = new Map();
  private pipelineReports: Map<string, PipelineTestReport> = new Map();

  /**
   * Generate comprehensive test report for a widget
   */
  async generateReport(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    options: {
      runLifecycle?: boolean;
      runDataBinding?: boolean;
      runCompliance?: boolean;
      runThemeAudit?: boolean;
    } = {}
  ): Promise<WidgetTestReport> {
    const {
      runLifecycle = true,
      runDataBinding = true,
      runCompliance = true,
      runThemeAudit = true,
    } = options;

    const startTime = Date.now();
    const code = widget.metadata?.generatedContent?.html;

    // Run tests
    let lifecycle: LifecycleTestResult | undefined;
    let dataBinding: DataBindingTestResult[] | undefined;
    let compliance: ProtocolComplianceResult | undefined;
    let themeAudit: ThemeAuditResult | undefined;

    if (runLifecycle) {
      lifecycle = await getLifecycleTestService().testWidget(widget, manifest);
    }

    if (runDataBinding) {
      dataBinding = await getDataBindingTestService().runAllTests(widget, manifest);
    }

    if (runCompliance) {
      compliance = await getProtocolComplianceService().runAllChecks(widget, manifest, code);
    }

    if (runThemeAudit) {
      themeAudit = await getThemeAuditService().auditWidget(widget, code);
    }

    // Calculate summary
    const summary = this.calculateSummary(lifecycle, dataBinding, compliance, themeAudit);

    // Determine overall status and readiness
    const overallStatus = summary.failed > 0 ? 'fail' : summary.warnings > 0 ? 'warning' : 'pass';
    const { readyForPublish, blockers, recommendations } = this.assessReadiness(
      widget,
      manifest,
      { lifecycle, dataBinding, compliance, themeAudit }
    );

    const report: WidgetTestReport = {
      widgetId: widget.id,
      widgetDefId: widget.widgetDefId,
      widgetName: widget.name || manifest?.name || 'Unknown Widget',
      version: manifest?.version,
      timestamp: Date.now(),
      duration: Date.now() - startTime,
      lifecycle,
      dataBinding,
      compliance,
      themeAudit,
      summary,
      overallStatus,
      readyForPublish,
      blockers,
      recommendations,
    };

    this.reports.set(widget.id, report);
    return report;
  }

  /**
   * Generate publish readiness report
   */
  generatePublishReadinessReport(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    testReport?: WidgetTestReport
  ): PublishReadinessReport {
    const results: PublishReadinessResult[] = [];

    for (const check of PUBLISH_READINESS_CHECKS) {
      results.push(check.check(widget, manifest, testReport));
    }

    const requiredPassed = results.filter(r => r.required && r.passed).length;
    const requiredFailed = results.filter(r => r.required && !r.passed).length;
    const optionalPassed = results.filter(r => !r.required && r.passed).length;
    const optionalFailed = results.filter(r => !r.required && !r.passed).length;

    const blockers = results
      .filter(r => r.required && !r.passed)
      .map(r => r.message);

    const suggestions = results
      .filter(r => !r.required && !r.passed)
      .map(r => r.message);

    return {
      widgetId: widget.id,
      timestamp: Date.now(),
      ready: requiredFailed === 0,
      requiredChecksPassed: requiredPassed,
      requiredChecksFailed: requiredFailed,
      optionalChecksPassed: optionalPassed,
      optionalChecksFailed: optionalFailed,
      results,
      blockers,
      suggestions,
    };
  }

  /**
   * Export report as Markdown
   */
  exportAsMarkdown(report: WidgetTestReport): string {
    const lines: string[] = [];

    // Header
    lines.push(`# Widget Test Report: ${report.widgetName}`);
    lines.push('');
    lines.push(`**Version:** ${report.version || 'N/A'}`);
    lines.push(`**Date:** ${new Date(report.timestamp).toISOString()}`);
    lines.push(`**Duration:** ${report.duration}ms`);
    lines.push(`**Status:** ${this.getStatusEmoji(report.overallStatus)} ${report.overallStatus.toUpperCase()}`);
    lines.push(`**Ready for Publish:** ${report.readyForPublish ? '✓ Yes' : '✗ No'}`);
    lines.push('');

    // Summary
    lines.push('## Summary');
    lines.push('');
    lines.push(`| Metric | Value |`);
    lines.push(`|--------|-------|`);
    lines.push(`| Total Tests | ${report.summary.totalTests} |`);
    lines.push(`| Passed | ${report.summary.passed} |`);
    lines.push(`| Failed | ${report.summary.failed} |`);
    lines.push(`| Warnings | ${report.summary.warnings} |`);
    lines.push(`| Skipped | ${report.summary.skipped} |`);
    lines.push('');

    // Blockers
    if (report.blockers.length > 0) {
      lines.push('## Blockers');
      lines.push('');
      for (const blocker of report.blockers) {
        lines.push(`- ✗ ${blocker}`);
      }
      lines.push('');
    }

    // Lifecycle Results
    if (report.lifecycle) {
      lines.push('## Lifecycle Tests');
      lines.push('');
      lines.push(`**Status:** ${this.getStatusEmoji(report.lifecycle.status)} ${report.lifecycle.status}`);
      lines.push('');
      lines.push('| Hook | Status | Duration |');
      lines.push('|------|--------|----------|');
      for (const hook of report.lifecycle.hooks) {
        lines.push(`| ${hook.hook} | ${this.getStatusEmoji(hook.status)} ${hook.status} | ${hook.duration}ms |`);
      }
      lines.push('');
    }

    // Compliance Results
    if (report.compliance) {
      lines.push('## Protocol Compliance');
      lines.push('');
      lines.push(`**Status:** ${this.getStatusEmoji(report.compliance.overallStatus === 'compliant' ? 'pass' : 'fail')} ${report.compliance.overallStatus}`);
      lines.push(`**Checks:** ${report.compliance.checksPassed}/${report.compliance.checksRun} passed`);
      lines.push('');

      const failedChecks = report.compliance.results.filter(r => !r.passed);
      if (failedChecks.length > 0) {
        lines.push('### Issues');
        lines.push('');
        for (const check of failedChecks) {
          const emoji = check.severity === 'error' ? '✗' : check.severity === 'warning' ? '⚠' : 'ℹ';
          lines.push(`- ${emoji} **${check.checkId}:** ${check.message}`);
          if (check.suggestion) {
            lines.push(`  - Suggestion: ${check.suggestion}`);
          }
        }
        lines.push('');
      }
    }

    // Data Binding Results
    if (report.dataBinding && report.dataBinding.length > 0) {
      lines.push('## Data Binding Tests');
      lines.push('');
      lines.push('| Scenario | Status | Render Time |');
      lines.push('|----------|--------|-------------|');
      for (const test of report.dataBinding) {
        lines.push(`| ${test.scenario} | ${this.getStatusEmoji(test.status)} ${test.status} | ${test.renderTime?.toFixed(2) || 'N/A'}ms |`);
      }
      lines.push('');
    }

    // Theme Audit Results
    if (report.themeAudit) {
      lines.push('## Theme Audit');
      lines.push('');
      lines.push(`**Status:** ${this.getStatusEmoji(report.themeAudit.status)} ${report.themeAudit.status}`);
      lines.push(`**Hardcoded Values:** ${report.themeAudit.hardcodedValues.length}`);
      lines.push(`**Theme Tokens Used:** ${report.themeAudit.tokenUsage.total}`);
      lines.push('');

      if (report.themeAudit.suggestions.length > 0) {
        lines.push('### Suggestions');
        lines.push('');
        for (const suggestion of report.themeAudit.suggestions.slice(0, 10)) {
          lines.push(`- \`${suggestion.original}\` → \`${suggestion.suggested}\``);
        }
        lines.push('');
      }
    }

    // Recommendations
    if (report.recommendations.length > 0) {
      lines.push('## Recommendations');
      lines.push('');
      for (const rec of report.recommendations) {
        lines.push(`- ${rec}`);
      }
      lines.push('');
    }

    // Footer
    lines.push('---');
    lines.push(`*Generated by StickerNest Widget Lab*`);

    return lines.join('\n');
  }

  /**
   * Export report as JSON
   */
  exportAsJSON(report: WidgetTestReport): string {
    return JSON.stringify(report, null, 2);
  }

  /**
   * Get cached report for a widget
   */
  getReport(widgetId: string): WidgetTestReport | undefined {
    return this.reports.get(widgetId);
  }

  /**
   * Clear cached reports
   */
  clearReports(): void {
    this.reports.clear();
    this.pipelineReports.clear();
  }

  // ===========================================================================
  // PRIVATE METHODS
  // ===========================================================================

  private calculateSummary(
    lifecycle?: LifecycleTestResult,
    dataBinding?: DataBindingTestResult[],
    compliance?: ProtocolComplianceResult,
    themeAudit?: ThemeAuditResult
  ): WidgetTestReport['summary'] {
    let totalTests = 0;
    let passed = 0;
    let failed = 0;
    let warnings = 0;
    let skipped = 0;

    // Count lifecycle results
    if (lifecycle) {
      for (const hook of lifecycle.hooks) {
        totalTests++;
        if (hook.status === 'pass') passed++;
        else if (hook.status === 'fail') failed++;
        else if (hook.status === 'skip') skipped++;
      }
    }

    // Count data binding results
    if (dataBinding) {
      for (const test of dataBinding) {
        totalTests++;
        if (test.status === 'pass') passed++;
        else if (test.status === 'fail') failed++;
        else if (test.status === 'warning') warnings++;
      }
    }

    // Count compliance results
    if (compliance) {
      for (const result of compliance.results) {
        totalTests++;
        if (result.passed) passed++;
        else if (result.severity === 'error') failed++;
        else if (result.severity === 'warning') warnings++;
      }
    }

    // Count theme audit
    if (themeAudit) {
      totalTests++;
      if (themeAudit.status === 'pass') passed++;
      else if (themeAudit.status === 'fail') failed++;
      else if (themeAudit.status === 'warning') warnings++;
    }

    return { totalTests, passed, failed, warnings, skipped };
  }

  private assessReadiness(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    results: {
      lifecycle?: LifecycleTestResult;
      dataBinding?: DataBindingTestResult[];
      compliance?: ProtocolComplianceResult;
      themeAudit?: ThemeAuditResult;
    }
  ): {
    readyForPublish: boolean;
    blockers: string[];
    recommendations: string[];
  } {
    const blockers: string[] = [];
    const recommendations: string[] = [];

    // Check manifest
    if (!manifest?.id) blockers.push('Missing manifest ID');
    if (!manifest?.name) blockers.push('Missing manifest name');
    if (!manifest?.version) blockers.push('Missing manifest version');

    // Check compliance
    if (results.compliance?.checksFailed && results.compliance.checksFailed > 0) {
      blockers.push(`${results.compliance.checksFailed} protocol compliance error(s)`);
    }
    if (results.compliance?.checksWarning && results.compliance.checksWarning > 0) {
      recommendations.push(`${results.compliance.checksWarning} protocol compliance warning(s)`);
    }

    // Check lifecycle
    if (results.lifecycle?.status === 'fail') {
      blockers.push('Lifecycle tests failed');
    } else if (results.lifecycle?.status === 'partial') {
      recommendations.push('Some lifecycle tests failed');
    }

    // Check theme audit
    if (results.themeAudit?.status === 'fail') {
      recommendations.push('Consider using theme tokens instead of hardcoded values');
    }

    // Check data binding
    const failedDataTests = results.dataBinding?.filter(t => t.status === 'fail').length || 0;
    if (failedDataTests > 0) {
      recommendations.push(`${failedDataTests} data binding test(s) failed`);
    }

    // Additional recommendations
    if (!manifest?.description || manifest.description.length < 20) {
      recommendations.push('Add a meaningful description for better discoverability');
    }
    if (!manifest?.tags || manifest.tags.length === 0) {
      recommendations.push('Add tags to improve searchability');
    }

    return {
      readyForPublish: blockers.length === 0,
      blockers,
      recommendations,
    };
  }

  private getStatusEmoji(status: string): string {
    switch (status) {
      case 'pass':
      case 'compliant':
        return '✓';
      case 'fail':
      case 'non-compliant':
        return '✗';
      case 'warning':
      case 'warnings-only':
      case 'partial':
        return '⚠';
      case 'skip':
        return '○';
      default:
        return '?';
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: TestReportService | null = null;

export function getTestReportService(): TestReportService {
  if (!instance) {
    instance = new TestReportService();
  }
  return instance;
}

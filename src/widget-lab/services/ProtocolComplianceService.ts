/**
 * StickerNest Widget Lab - Protocol Compliance Service
 *
 * Validates widgets against the StickerNest widget protocol:
 * - Manifest completeness
 * - Data/view separation
 * - Pipeline I/O declarations
 * - Lifecycle implementation
 * - Theme token usage
 * - Naming conventions
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type {
  ComplianceCheck,
  ComplianceCheckCategory,
  ComplianceCheckResult,
  ComplianceSeverity,
  ProtocolComplianceResult,
} from '../types/testing.types';

// =============================================================================
// COMPLIANCE CHECKS
// =============================================================================

const COMPLIANCE_CHECKS: ComplianceCheck[] = [
  // Manifest Checks
  {
    id: 'manifest-id',
    category: 'manifest',
    name: 'Manifest ID',
    description: 'Widget must have a valid ID',
    severity: 'error',
    check: (widget, manifest) => {
      const hasId = manifest?.id && typeof manifest.id === 'string' && manifest.id.length > 0;
      const validFormat = manifest?.id?.match(/^[a-z0-9_.-]+:[a-z0-9_.-]+$/i);
      return {
        checkId: 'manifest-id',
        passed: hasId && !!validFormat,
        severity: 'error',
        message: hasId
          ? validFormat
            ? 'Manifest has valid ID format'
            : `Invalid ID format: "${manifest?.id}". Expected: "namespace:widget-name"`
          : 'Missing manifest ID',
        suggestion: hasId ? undefined : 'Add id field to manifest in format "namespace:widget-name"',
      };
    },
  },
  {
    id: 'manifest-name',
    category: 'manifest',
    name: 'Manifest Name',
    description: 'Widget must have a display name',
    severity: 'error',
    check: (widget, manifest) => {
      const hasName = manifest?.name && typeof manifest.name === 'string' && manifest.name.length > 0;
      return {
        checkId: 'manifest-name',
        passed: hasName,
        severity: 'error',
        message: hasName ? 'Manifest has name' : 'Missing manifest name',
        suggestion: hasName ? undefined : 'Add name field to manifest',
      };
    },
  },
  {
    id: 'manifest-version',
    category: 'manifest',
    name: 'Manifest Version',
    description: 'Widget must have a semantic version',
    severity: 'error',
    check: (widget, manifest) => {
      const hasVersion = manifest?.version && typeof manifest.version === 'string';
      const validSemver = manifest?.version?.match(/^\d+\.\d+\.\d+(-[a-z0-9.]+)?$/i);
      return {
        checkId: 'manifest-version',
        passed: hasVersion && !!validSemver,
        severity: 'error',
        message: hasVersion
          ? validSemver
            ? 'Manifest has valid semantic version'
            : `Invalid version format: "${manifest?.version}". Expected: "major.minor.patch"`
          : 'Missing manifest version',
        suggestion: hasVersion ? undefined : 'Add version field in semver format (e.g., "1.0.0")',
      };
    },
  },
  {
    id: 'manifest-category',
    category: 'manifest',
    name: 'Manifest Category',
    description: 'Widget should have a category',
    severity: 'warning',
    check: (widget, manifest) => {
      const hasCategory = manifest?.category && typeof manifest.category === 'string';
      const validCategories = ['display', 'input', 'data', 'logic', 'media', 'social', 'utility'];
      const isValid = hasCategory && validCategories.includes(manifest?.category || '');
      return {
        checkId: 'manifest-category',
        passed: isValid,
        severity: 'warning',
        message: hasCategory
          ? isValid
            ? `Category: ${manifest?.category}`
            : `Unknown category: "${manifest?.category}". Known: ${validCategories.join(', ')}`
          : 'Missing category',
        suggestion: hasCategory ? undefined : `Add category field. Valid: ${validCategories.join(', ')}`,
      };
    },
  },
  {
    id: 'manifest-description',
    category: 'manifest',
    name: 'Manifest Description',
    description: 'Widget should have a description',
    severity: 'info',
    check: (widget, manifest) => {
      const hasDescription = manifest?.description && manifest.description.length > 10;
      return {
        checkId: 'manifest-description',
        passed: hasDescription,
        severity: 'info',
        message: hasDescription
          ? 'Has description'
          : 'Missing or too short description',
        suggestion: hasDescription ? undefined : 'Add a meaningful description (>10 chars)',
      };
    },
  },

  // Data Binding Checks
  {
    id: 'data-binding-declared',
    category: 'data-binding',
    name: 'Data Binding Declaration',
    description: 'Widget should declare required and optional data fields',
    severity: 'warning',
    check: (widget, manifest) => {
      const hasInputs = manifest?.inputs && Object.keys(manifest.inputs).length > 0;
      return {
        checkId: 'data-binding-declared',
        passed: hasInputs,
        severity: 'warning',
        message: hasInputs
          ? `Declares ${Object.keys(manifest!.inputs!).length} input(s)`
          : 'No data bindings declared',
        suggestion: hasInputs ? undefined : 'Declare inputs for widget data requirements',
      };
    },
  },
  {
    id: 'data-view-separation',
    category: 'data-binding',
    name: 'Data/View Separation',
    description: 'Widget should not embed data storage logic',
    severity: 'error',
    check: (widget, manifest, code) => {
      const html = code || widget.metadata?.generatedContent?.html || '';
      const violations: string[] = [];

      // Check for localStorage/sessionStorage access
      if (/localStorage\./i.test(html)) {
        violations.push('Direct localStorage access');
      }
      if (/sessionStorage\./i.test(html)) {
        violations.push('Direct sessionStorage access');
      }
      // Check for IndexedDB access
      if (/indexedDB/i.test(html)) {
        violations.push('Direct IndexedDB access');
      }
      // Check for fetch/XMLHttpRequest for data persistence
      if (/fetch\s*\([^)]*(?:POST|PUT|PATCH|DELETE)/i.test(html)) {
        violations.push('Direct data mutation API calls');
      }

      return {
        checkId: 'data-view-separation',
        passed: violations.length === 0,
        severity: 'error',
        message: violations.length === 0
          ? 'Respects data/view separation'
          : `Violations: ${violations.join(', ')}`,
        suggestion: violations.length > 0
          ? 'Use WidgetAPI methods for state persistence instead of direct storage access'
          : undefined,
      };
    },
  },

  // Pipeline I/O Checks
  {
    id: 'pipeline-inputs-typed',
    category: 'pipeline-io',
    name: 'Pipeline Inputs Typed',
    description: 'All pipeline inputs should have type declarations',
    severity: 'warning',
    check: (widget, manifest) => {
      if (!manifest?.inputs) {
        return {
          checkId: 'pipeline-inputs-typed',
          passed: true,
          severity: 'warning',
          message: 'No inputs to check',
        };
      }

      const untypedInputs = Object.entries(manifest.inputs)
        .filter(([, schema]) => !schema.type)
        .map(([name]) => name);

      return {
        checkId: 'pipeline-inputs-typed',
        passed: untypedInputs.length === 0,
        severity: 'warning',
        message: untypedInputs.length === 0
          ? 'All inputs have types'
          : `Untyped inputs: ${untypedInputs.join(', ')}`,
        suggestion: untypedInputs.length > 0
          ? 'Add type field to all input declarations'
          : undefined,
      };
    },
  },
  {
    id: 'pipeline-outputs-typed',
    category: 'pipeline-io',
    name: 'Pipeline Outputs Typed',
    description: 'All pipeline outputs should have type declarations',
    severity: 'warning',
    check: (widget, manifest) => {
      if (!manifest?.outputs) {
        return {
          checkId: 'pipeline-outputs-typed',
          passed: true,
          severity: 'warning',
          message: 'No outputs to check',
        };
      }

      const untypedOutputs = Object.entries(manifest.outputs)
        .filter(([, schema]) => !schema.type)
        .map(([name]) => name);

      return {
        checkId: 'pipeline-outputs-typed',
        passed: untypedOutputs.length === 0,
        severity: 'warning',
        message: untypedOutputs.length === 0
          ? 'All outputs have types'
          : `Untyped outputs: ${untypedOutputs.join(', ')}`,
        suggestion: untypedOutputs.length > 0
          ? 'Add type field to all output declarations'
          : undefined,
      };
    },
  },

  // Event Naming Checks
  {
    id: 'event-naming-convention',
    category: 'events',
    name: 'Event Naming Convention',
    description: 'Events should follow naming conventions (noun:verb format)',
    severity: 'info',
    check: (widget, manifest) => {
      const events = manifest?.events?.emits || [];
      const invalidEvents = events.filter(e => !e.includes(':') && !e.includes('-'));

      return {
        checkId: 'event-naming-convention',
        passed: invalidEvents.length === 0,
        severity: 'info',
        message: invalidEvents.length === 0
          ? 'Event names follow conventions'
          : `Non-standard event names: ${invalidEvents.join(', ')}`,
        suggestion: invalidEvents.length > 0
          ? 'Use "entity:action" format (e.g., "item:selected", "data:changed")'
          : undefined,
      };
    },
  },

  // Lifecycle Checks
  {
    id: 'lifecycle-cleanup',
    category: 'lifecycle',
    name: 'Lifecycle Cleanup',
    description: 'Widget should clean up resources on destroy',
    severity: 'warning',
    check: (widget, manifest, code) => {
      const html = code || widget.metadata?.generatedContent?.html || '';

      // Check if widget adds event listeners
      const addsListeners = /addEventListener/i.test(html);
      // Check if widget has cleanup
      const hasCleanup = /removeEventListener|onDestroy|cleanup|dispose/i.test(html);

      const needsCleanup = addsListeners && !hasCleanup;

      return {
        checkId: 'lifecycle-cleanup',
        passed: !needsCleanup,
        severity: 'warning',
        message: needsCleanup
          ? 'Adds event listeners without cleanup'
          : 'Lifecycle cleanup looks good',
        suggestion: needsCleanup
          ? 'Add removeEventListener calls in onDestroy or cleanup function'
          : undefined,
      };
    },
  },

  // State Persistence Checks
  {
    id: 'state-ui-only',
    category: 'state-persistence',
    name: 'State is UI-Only',
    description: 'Widget state should only contain UI state, not data',
    severity: 'info',
    check: (widget, manifest) => {
      const stateSchema = manifest?.stateSchema;
      if (!stateSchema?.fields) {
        return {
          checkId: 'state-ui-only',
          passed: true,
          severity: 'info',
          message: 'No state schema to check',
        };
      }

      // Look for data-like field names that suggest data storage
      const dataPatterns = ['records', 'items', 'list', 'data', 'content', 'users', 'posts'];
      const suspiciousFields = stateSchema.fields.filter(f =>
        dataPatterns.some(p => f.name.toLowerCase().includes(p))
      );

      return {
        checkId: 'state-ui-only',
        passed: suspiciousFields.length === 0,
        severity: 'info',
        message: suspiciousFields.length === 0
          ? 'State appears to be UI-only'
          : `Potential data storage in state: ${suspiciousFields.map(f => f.name).join(', ')}`,
        suggestion: suspiciousFields.length > 0
          ? 'Consider moving data fields to external data binding'
          : undefined,
      };
    },
  },

  // File Size Check
  {
    id: 'file-size',
    category: 'file-structure',
    name: 'File Size',
    description: 'Widget code should be under 500 lines',
    severity: 'warning',
    check: (widget, manifest, code) => {
      const html = code || widget.metadata?.generatedContent?.html || '';
      const lineCount = html.split('\n').length;

      return {
        checkId: 'file-size',
        passed: lineCount <= 500,
        severity: 'warning',
        message: lineCount <= 500
          ? `${lineCount} lines`
          : `${lineCount} lines (exceeds 500 line limit)`,
        suggestion: lineCount > 500
          ? 'Consider breaking into smaller, modular components'
          : undefined,
      };
    },
  },

  // Naming Convention Checks
  {
    id: 'naming-kebab-case',
    category: 'naming-conventions',
    name: 'Kebab Case ID',
    description: 'Widget ID should use kebab-case',
    severity: 'info',
    check: (widget, manifest) => {
      const id = manifest?.id || '';
      const namePart = id.split(':')[1] || id;
      const isKebabCase = /^[a-z0-9]+(-[a-z0-9]+)*$/.test(namePart);

      return {
        checkId: 'naming-kebab-case',
        passed: isKebabCase,
        severity: 'info',
        message: isKebabCase
          ? 'ID uses kebab-case'
          : `ID "${namePart}" should be kebab-case`,
        suggestion: isKebabCase
          ? undefined
          : 'Use kebab-case for widget ID (e.g., "my-widget-name")',
      };
    },
  },
];

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class ProtocolComplianceService {
  private results: Map<string, ProtocolComplianceResult> = new Map();
  private checks: ComplianceCheck[] = [...COMPLIANCE_CHECKS];

  /**
   * Run all compliance checks on a widget
   */
  async runAllChecks(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    code?: string
  ): Promise<ProtocolComplianceResult> {
    const startTime = Date.now();
    const results: ComplianceCheckResult[] = [];

    for (const check of this.checks) {
      const result = check.check(widget, manifest, code);
      results.push(result);
    }

    const checksPassed = results.filter(r => r.passed).length;
    const checksFailed = results.filter(r => !r.passed && r.severity === 'error').length;
    const checksWarning = results.filter(r => !r.passed && r.severity === 'warning').length;

    const overallStatus: ProtocolComplianceResult['overallStatus'] =
      checksFailed > 0 ? 'non-compliant' :
      checksWarning > 0 ? 'warnings-only' :
      'compliant';

    const byCategory = this.groupByCategory(results);

    const result: ProtocolComplianceResult = {
      widgetId: widget.id,
      widgetDefId: widget.widgetDefId,
      timestamp: Date.now(),
      overallStatus,
      checksRun: results.length,
      checksPassed,
      checksFailed,
      checksWarning,
      results,
      byCategory,
    };

    this.results.set(widget.id, result);
    return result;
  }

  /**
   * Run checks for a specific category
   */
  async runCategoryChecks(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    category: ComplianceCheckCategory,
    code?: string
  ): Promise<ComplianceCheckResult[]> {
    const categoryChecks = this.checks.filter(c => c.category === category);
    return categoryChecks.map(check => check.check(widget, manifest, code));
  }

  /**
   * Run a single check by ID
   */
  runCheck(
    checkId: string,
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    code?: string
  ): ComplianceCheckResult | null {
    const check = this.checks.find(c => c.id === checkId);
    if (!check) return null;
    return check.check(widget, manifest, code);
  }

  /**
   * Get available checks
   */
  getAvailableChecks(): Array<{
    id: string;
    category: ComplianceCheckCategory;
    name: string;
    description: string;
    severity: ComplianceSeverity;
  }> {
    return this.checks.map(({ id, category, name, description, severity }) => ({
      id,
      category,
      name,
      description,
      severity,
    }));
  }

  /**
   * Get checks by category
   */
  getChecksByCategory(): Record<ComplianceCheckCategory, ComplianceCheck[]> {
    const result: Partial<Record<ComplianceCheckCategory, ComplianceCheck[]>> = {};

    for (const check of this.checks) {
      if (!result[check.category]) {
        result[check.category] = [];
      }
      result[check.category]!.push(check);
    }

    return result as Record<ComplianceCheckCategory, ComplianceCheck[]>;
  }

  /**
   * Add custom check
   */
  addCheck(check: ComplianceCheck): void {
    this.checks.push(check);
  }

  /**
   * Remove custom check
   */
  removeCheck(checkId: string): boolean {
    const index = this.checks.findIndex(c => c.id === checkId);
    if (index !== -1) {
      this.checks.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Get cached result for a widget
   */
  getResult(widgetId: string): ProtocolComplianceResult | undefined {
    return this.results.get(widgetId);
  }

  /**
   * Clear cached results
   */
  clearResults(): void {
    this.results.clear();
  }

  /**
   * Get summary of compliance status
   */
  getSummary(result: ProtocolComplianceResult): string {
    const lines: string[] = [
      `[COMPLIANCE REPORT: ${result.widgetDefId}]`,
      '━'.repeat(40),
    ];

    const statusIcon = {
      compliant: '✓',
      'warnings-only': '⚠',
      'non-compliant': '✗',
    }[result.overallStatus];

    lines.push(`Status: ${statusIcon} ${result.overallStatus.toUpperCase()}`);
    lines.push(`Checks: ${result.checksPassed}/${result.checksRun} passed`);

    if (result.checksFailed > 0) {
      lines.push(`Errors: ${result.checksFailed}`);
    }
    if (result.checksWarning > 0) {
      lines.push(`Warnings: ${result.checksWarning}`);
    }

    lines.push('');
    lines.push('By Category:');

    for (const [category, stats] of Object.entries(result.byCategory)) {
      const categoryIcon = stats.failed > 0 ? '✗' : stats.warnings > 0 ? '⚠' : '✓';
      lines.push(`  ${categoryIcon} ${category}: ${stats.passed} passed, ${stats.failed} failed, ${stats.warnings} warnings`);
    }

    return lines.join('\n');
  }

  // ===========================================================================
  // PRIVATE METHODS
  // ===========================================================================

  private groupByCategory(results: ComplianceCheckResult[]): ProtocolComplianceResult['byCategory'] {
    const categories: ComplianceCheckCategory[] = [
      'manifest',
      'data-binding',
      'pipeline-io',
      'lifecycle',
      'state-persistence',
      'theme-tokens',
      'file-structure',
      'naming-conventions',
      'events',
    ];

    const byCategory: ProtocolComplianceResult['byCategory'] = {} as any;

    for (const category of categories) {
      const categoryResults = results.filter(r => {
        const check = this.checks.find(c => c.id === r.checkId);
        return check?.category === category;
      });

      byCategory[category] = {
        passed: categoryResults.filter(r => r.passed).length,
        failed: categoryResults.filter(r => !r.passed && r.severity === 'error').length,
        warnings: categoryResults.filter(r => !r.passed && r.severity === 'warning').length,
      };
    }

    return byCategory;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: ProtocolComplianceService | null = null;

export function getProtocolComplianceService(): ProtocolComplianceService {
  if (!instance) {
    instance = new ProtocolComplianceService();
  }
  return instance;
}

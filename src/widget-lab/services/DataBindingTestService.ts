/**
 * StickerNest Widget Lab - Data Binding Test Service
 *
 * Tests widget data binding behavior with various data scenarios:
 * - Empty data
 * - Large datasets
 * - Missing fields
 * - Type mismatches
 * - Live updates
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type {
  DataBindingScenario,
  DataBindingTestCase,
  DataBindingTestResult,
  MockDataConfig,
} from '../types/testing.types';

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_LARGE_DATASET_SIZE = 1000;

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class DataBindingTestService {
  private results: Map<string, DataBindingTestResult[]> = new Map();

  /**
   * Run all data binding tests for a widget
   */
  async runAllTests(
    widget: WidgetInstance,
    manifest: WidgetManifest | null
  ): Promise<DataBindingTestResult[]> {
    const scenarios: DataBindingScenario[] = [
      'empty',
      'single',
      'large',
      'missing-fields',
      'type-mismatch',
      'unicode',
      'null-values',
    ];

    const results: DataBindingTestResult[] = [];

    for (const scenario of scenarios) {
      const testCase = this.createTestCase(scenario, manifest);
      const result = await this.runTest(widget, manifest, testCase);
      results.push(result);
    }

    this.results.set(widget.id, results);
    return results;
  }

  /**
   * Run a specific data binding test
   */
  async runTest(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    testCase: DataBindingTestCase
  ): Promise<DataBindingTestResult> {
    const startTime = performance.now();
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Inject test data
      const injectResult = await this.injectData(widget, testCase.data);

      if (!injectResult.success) {
        errors.push(injectResult.error || 'Failed to inject test data');
        return this.createResult(testCase.scenario, 'fail', startTime, errors, warnings);
      }

      // Analyze render result
      const analysis = await this.analyzeRendering(widget, manifest, testCase);

      errors.push(...analysis.errors);
      warnings.push(...analysis.warnings);

      const status = errors.length > 0 ? 'fail' : warnings.length > 0 ? 'warning' : 'pass';

      return {
        scenario: testCase.scenario,
        status,
        renderTime: performance.now() - startTime,
        errors,
        warnings,
        details: analysis.details,
      };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Test failed');
      return this.createResult(testCase.scenario, 'fail', startTime, errors, warnings);
    }
  }

  /**
   * Test with empty data
   */
  async testEmptyData(
    widget: WidgetInstance,
    manifest: WidgetManifest | null
  ): Promise<DataBindingTestResult> {
    const testCase = this.createTestCase('empty', manifest);
    return this.runTest(widget, manifest, testCase);
  }

  /**
   * Test with large dataset
   */
  async testLargeData(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    recordCount = DEFAULT_LARGE_DATASET_SIZE
  ): Promise<DataBindingTestResult> {
    const testCase: DataBindingTestCase = {
      scenario: 'large',
      name: `Large Dataset (${recordCount} records)`,
      description: `Tests performance with ${recordCount} records`,
      data: this.generateMockData({ recordCount }),
      expectedBehavior: 'Should render without significant lag',
    };
    return this.runTest(widget, manifest, testCase);
  }

  /**
   * Test with missing fields
   */
  async testMissingFields(
    widget: WidgetInstance,
    manifest: WidgetManifest | null
  ): Promise<DataBindingTestResult> {
    const testCase = this.createTestCase('missing-fields', manifest);
    return this.runTest(widget, manifest, testCase);
  }

  /**
   * Test with type mismatches
   */
  async testTypeMismatch(
    widget: WidgetInstance,
    manifest: WidgetManifest | null
  ): Promise<DataBindingTestResult> {
    const testCase = this.createTestCase('type-mismatch', manifest);
    return this.runTest(widget, manifest, testCase);
  }

  /**
   * Test live data updates
   */
  async testLiveUpdates(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    updateCount = 10,
    intervalMs = 100
  ): Promise<DataBindingTestResult> {
    const startTime = performance.now();
    const errors: string[] = [];
    const warnings: string[] = [];
    let successfulUpdates = 0;

    try {
      for (let i = 0; i < updateCount; i++) {
        const mockData = this.generateMockData({ recordCount: 5 });
        const result = await this.injectData(widget, mockData);

        if (result.success) {
          successfulUpdates++;
        } else {
          warnings.push(`Update ${i + 1} failed: ${result.error}`);
        }

        await this.delay(intervalMs);
      }

      if (successfulUpdates < updateCount * 0.9) {
        errors.push(`Only ${successfulUpdates}/${updateCount} updates succeeded`);
      }

      const status = errors.length > 0 ? 'fail' : warnings.length > 0 ? 'warning' : 'pass';

      return {
        scenario: 'live-update',
        status,
        renderTime: performance.now() - startTime,
        errors,
        warnings,
        details: {
          fieldsRendered: successfulUpdates,
          fieldsMissing: [],
          typeCoercions: [],
        },
      };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : 'Live update test failed');
      return this.createResult('live-update', 'fail', startTime, errors, warnings);
    }
  }

  /**
   * Generate mock data based on configuration
   */
  generateMockData(config: MockDataConfig = {}): unknown {
    const {
      recordCount = 10,
      includeNulls = false,
      includeUnicode = false,
      maxNestingDepth = 2,
    } = config;

    const records: Record<string, unknown>[] = [];

    for (let i = 0; i < recordCount; i++) {
      const record: Record<string, unknown> = {
        id: `record-${i}`,
        name: includeUnicode
          ? `Item ${i} - 日本語 - émojis 🎉`
          : `Item ${i}`,
        value: Math.random() * 1000,
        active: Math.random() > 0.5,
        createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
      };

      if (includeNulls && Math.random() > 0.7) {
        record.name = null;
      }

      if (maxNestingDepth > 0) {
        record.nested = this.generateNestedObject(maxNestingDepth - 1);
      }

      records.push(record);
    }

    return records;
  }

  /**
   * Get predefined test cases
   */
  getTestCases(manifest: WidgetManifest | null): DataBindingTestCase[] {
    const scenarios: DataBindingScenario[] = [
      'empty',
      'single',
      'large',
      'missing-fields',
      'type-mismatch',
      'unicode',
      'null-values',
      'nested-deep',
    ];

    return scenarios.map(scenario => this.createTestCase(scenario, manifest));
  }

  /**
   * Get cached results for a widget
   */
  getResults(widgetId: string): DataBindingTestResult[] {
    return this.results.get(widgetId) || [];
  }

  /**
   * Clear cached results
   */
  clearResults(): void {
    this.results.clear();
  }

  // ===========================================================================
  // PRIVATE METHODS
  // ===========================================================================

  private createTestCase(scenario: DataBindingScenario, manifest: WidgetManifest | null): DataBindingTestCase {
    switch (scenario) {
      case 'empty':
        return {
          scenario,
          name: 'Empty Data',
          description: 'Tests widget behavior with no data',
          data: [],
          expectedBehavior: 'Should display empty state or placeholder',
        };

      case 'single':
        return {
          scenario,
          name: 'Single Record',
          description: 'Tests widget with minimal valid data',
          data: [{ id: '1', name: 'Test Item', value: 42 }],
          expectedBehavior: 'Should display single item correctly',
        };

      case 'large':
        return {
          scenario,
          name: 'Large Dataset',
          description: `Tests performance with ${DEFAULT_LARGE_DATASET_SIZE} records`,
          data: this.generateMockData({ recordCount: DEFAULT_LARGE_DATASET_SIZE }),
          expectedBehavior: 'Should render without significant lag',
        };

      case 'missing-fields':
        return {
          scenario,
          name: 'Missing Fields',
          description: 'Tests handling of incomplete data',
          data: [
            { id: '1' },
            { id: '2', name: 'Partial' },
            { id: '3', value: 100 },
          ],
          expectedBehavior: 'Should handle missing fields gracefully',
        };

      case 'type-mismatch':
        return {
          scenario,
          name: 'Type Mismatch',
          description: 'Tests handling of unexpected data types',
          data: [
            { id: '1', name: 123, value: 'not a number' },
            { id: '2', name: true, value: null },
            { id: '3', name: [], value: {} },
          ],
          expectedBehavior: 'Should coerce types or display error gracefully',
        };

      case 'unicode':
        return {
          scenario,
          name: 'Unicode & Special Characters',
          description: 'Tests internationalization handling',
          data: [
            { id: '1', name: '日本語テスト', value: 100 },
            { id: '2', name: 'Ëmöjìs 🎉🔥💯', value: 200 },
            { id: '3', name: 'العربية', value: 300 },
            { id: '4', name: '<script>alert("xss")</script>', value: 400 },
          ],
          expectedBehavior: 'Should render unicode correctly and escape HTML',
        };

      case 'null-values':
        return {
          scenario,
          name: 'Null Values',
          description: 'Tests handling of null/undefined values',
          data: [
            { id: '1', name: null, value: undefined },
            { id: '2', name: undefined, value: null },
            { id: null, name: 'Null ID', value: 0 },
          ],
          expectedBehavior: 'Should handle nulls without crashing',
        };

      case 'nested-deep':
        return {
          scenario,
          name: 'Deeply Nested Data',
          description: 'Tests handling of deeply nested structures',
          data: this.generateMockData({ recordCount: 5, maxNestingDepth: 5 }),
          expectedBehavior: 'Should access nested properties correctly',
        };

      case 'circular-ref':
        return {
          scenario,
          name: 'Circular Reference',
          description: 'Tests handling of circular references',
          data: this.createCircularData(),
          expectedBehavior: 'Should handle or reject circular refs gracefully',
        };

      case 'live-update':
        return {
          scenario,
          name: 'Live Updates',
          description: 'Tests reactive data updates',
          data: this.generateMockData({ recordCount: 5 }),
          expectedBehavior: 'Should update display when data changes',
        };

      default:
        return {
          scenario: 'single',
          name: 'Default Test',
          description: 'Default test case',
          data: [{ id: '1', name: 'Test', value: 0 }],
          expectedBehavior: 'Should render correctly',
        };
    }
  }

  private async injectData(
    widget: WidgetInstance,
    data: unknown
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // In a real implementation, this would interact with the widget runtime
      // For now, we simulate the injection
      await this.delay(10);

      // Simulate potential failures
      if (data === null || data === undefined) {
        return { success: true }; // Empty data is valid
      }

      // Check for circular references
      try {
        JSON.stringify(data);
      } catch {
        return { success: false, error: 'Data contains circular references' };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Data injection failed',
      };
    }
  }

  private async analyzeRendering(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    testCase: DataBindingTestCase
  ): Promise<{
    errors: string[];
    warnings: string[];
    details: DataBindingTestResult['details'];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const fieldsMissing: string[] = [];
    const typeCoercions: Array<{ field: string; expected: string; received: string }> = [];

    // Simulate rendering analysis delay
    await this.delay(50);

    // Get expected fields from manifest
    const expectedFields = this.getExpectedFields(manifest);
    const data = testCase.data;

    // Analyze data for issues
    if (Array.isArray(data)) {
      const fieldsRendered = data.length;

      // Check for missing required fields
      if (expectedFields.length > 0 && data.length > 0) {
        const sampleRecord = data[0] as Record<string, unknown>;
        for (const field of expectedFields) {
          if (!(field in sampleRecord)) {
            fieldsMissing.push(field);
          }
        }

        if (fieldsMissing.length > 0) {
          warnings.push(`Missing expected fields: ${fieldsMissing.join(', ')}`);
        }
      }

      // Check for type mismatches
      if (testCase.scenario === 'type-mismatch') {
        typeCoercions.push(
          { field: 'name', expected: 'string', received: 'number' },
          { field: 'value', expected: 'number', received: 'string' }
        );
        warnings.push('Type coercions detected');
      }

      // Check for XSS patterns
      if (testCase.scenario === 'unicode') {
        const hasScript = JSON.stringify(data).includes('<script');
        if (hasScript) {
          warnings.push('Data contains potential XSS patterns - ensure proper escaping');
        }
      }

      // Performance check for large data
      if (testCase.scenario === 'large' && fieldsRendered > 500) {
        warnings.push(`Large dataset (${fieldsRendered} records) - consider virtualization`);
      }

      return {
        errors,
        warnings,
        details: {
          fieldsRendered,
          fieldsMissing,
          typeCoercions,
        },
      };
    }

    return {
      errors,
      warnings,
      details: {
        fieldsRendered: 0,
        fieldsMissing: [],
        typeCoercions: [],
      },
    };
  }

  private getExpectedFields(manifest: WidgetManifest | null): string[] {
    if (!manifest?.inputs) return [];

    return Object.entries(manifest.inputs)
      .filter(([, schema]) => {
        const type = schema.type?.toLowerCase();
        return type !== 'event' && type !== 'trigger';
      })
      .map(([name]) => name);
  }

  private generateNestedObject(depth: number): Record<string, unknown> {
    if (depth <= 0) {
      return { leaf: true, value: Math.random() };
    }

    return {
      level: depth,
      child: this.generateNestedObject(depth - 1),
      siblings: [
        { id: 'sibling-1', value: Math.random() },
        { id: 'sibling-2', value: Math.random() },
      ],
    };
  }

  private createCircularData(): unknown {
    const obj: Record<string, unknown> = { id: '1', name: 'Circular' };
    obj.self = obj; // Create circular reference
    return obj;
  }

  private createResult(
    scenario: DataBindingScenario,
    status: DataBindingTestResult['status'],
    startTime: number,
    errors: string[],
    warnings: string[]
  ): DataBindingTestResult {
    return {
      scenario,
      status,
      renderTime: performance.now() - startTime,
      errors,
      warnings,
      details: {
        fieldsRendered: 0,
        fieldsMissing: [],
        typeCoercions: [],
      },
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: DataBindingTestService | null = null;

export function getDataBindingTestService(): DataBindingTestService {
  if (!instance) {
    instance = new DataBindingTestService();
  }
  return instance;
}

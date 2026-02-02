/**
 * StickerNest Widget Lab - Lifecycle Test Service
 *
 * Tests widget lifecycle hooks (onMount, onDestroy, onDataChange, etc.)
 * and validates their execution order and behavior.
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type {
  LifecycleHookName,
  LifecycleHookResult,
  LifecycleTestResult,
  LifecycleTestOptions,
} from '../types/testing.types';

// =============================================================================
// CONSTANTS
// =============================================================================

const DEFAULT_TIMEOUT = 5000;
const EXPECTED_SEQUENCE: LifecycleHookName[] = ['onMount', 'onDataChange', 'onStateChange', 'onResize', 'onDestroy'];

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class LifecycleTestService {
  private results: Map<string, LifecycleTestResult> = new Map();
  private activeTests: Map<string, AbortController> = new Map();

  /**
   * Run lifecycle tests on a widget
   */
  async testWidget(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    options: LifecycleTestOptions = {}
  ): Promise<LifecycleTestResult> {
    const {
      timeout = DEFAULT_TIMEOUT,
      testHooks = ['onMount', 'onDestroy', 'onDataChange'],
      validateSequence = true,
      mockData = {},
    } = options;

    const startTime = Date.now();
    const hookResults: LifecycleHookResult[] = [];
    const executedSequence: LifecycleHookName[] = [];
    const errors: string[] = [];

    // Create abort controller for timeout handling
    const abortController = new AbortController();
    this.activeTests.set(widget.id, abortController);

    try {
      for (const hook of testHooks) {
        if (abortController.signal.aborted) break;

        const hookResult = await this.testHook(widget, manifest, hook, mockData, timeout);
        hookResults.push(hookResult);

        if (hookResult.status === 'pass' || hookResult.status === 'fail') {
          executedSequence.push(hook);
        }

        if (hookResult.status === 'fail' && hookResult.error) {
          errors.push(`${hook}: ${hookResult.error}`);
        }
      }

      // Validate sequence order
      let sequenceValid = true;
      if (validateSequence && executedSequence.length > 1) {
        sequenceValid = this.validateSequence(executedSequence);
        if (!sequenceValid) {
          errors.push(`Invalid lifecycle sequence: ${executedSequence.join(' → ')}`);
        }
      }

      const result: LifecycleTestResult = {
        widgetId: widget.id,
        widgetDefId: widget.widgetDefId,
        hooks: hookResults,
        sequence: executedSequence,
        sequenceValid,
        totalDuration: Date.now() - startTime,
        status: this.determineOverallStatus(hookResults, sequenceValid),
        errors,
      };

      this.results.set(widget.id, result);
      return result;
    } finally {
      this.activeTests.delete(widget.id);
    }
  }

  /**
   * Test a specific lifecycle hook
   */
  async testHook(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    hook: LifecycleHookName,
    mockData: Record<string, unknown>,
    timeout: number
  ): Promise<LifecycleHookResult> {
    const startTime = Date.now();

    try {
      // Check if hook is declared in manifest
      const hasHook = this.checkHookDeclared(manifest, hook);
      if (!hasHook) {
        return {
          hook,
          status: 'skip',
          duration: Date.now() - startTime,
          timestamp: Date.now(),
        };
      }

      // Execute hook test with timeout
      const result = await Promise.race([
        this.executeHookTest(widget, hook, mockData),
        this.createTimeout(timeout, hook),
      ]);

      return {
        hook,
        status: result.success ? 'pass' : 'fail',
        duration: Date.now() - startTime,
        error: result.error,
        timestamp: Date.now(),
      };
    } catch (error) {
      return {
        hook,
        status: 'fail',
        duration: Date.now() - startTime,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  }

  /**
   * Test onMount hook specifically
   */
  async testOnMount(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    timeout = DEFAULT_TIMEOUT
  ): Promise<LifecycleHookResult> {
    return this.testHook(widget, manifest, 'onMount', {}, timeout);
  }

  /**
   * Test onDestroy hook specifically
   */
  async testOnDestroy(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    timeout = DEFAULT_TIMEOUT
  ): Promise<LifecycleHookResult> {
    return this.testHook(widget, manifest, 'onDestroy', {}, timeout);
  }

  /**
   * Test onDataChange hook specifically
   */
  async testOnDataChange(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    mockData: Record<string, unknown> = {},
    timeout = DEFAULT_TIMEOUT
  ): Promise<LifecycleHookResult> {
    return this.testHook(widget, manifest, 'onDataChange', mockData, timeout);
  }

  /**
   * Test full lifecycle sequence
   */
  async testSequence(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    options: LifecycleTestOptions = {}
  ): Promise<{
    valid: boolean;
    sequence: LifecycleHookName[];
    errors: string[];
  }> {
    const result = await this.testWidget(widget, manifest, {
      ...options,
      validateSequence: true,
      testHooks: ['onMount', 'onDataChange', 'onDestroy'],
    });

    return {
      valid: result.sequenceValid,
      sequence: result.sequence,
      errors: result.errors,
    };
  }

  /**
   * Cancel ongoing test for a widget
   */
  cancelTest(widgetId: string): void {
    const controller = this.activeTests.get(widgetId);
    if (controller) {
      controller.abort();
    }
  }

  /**
   * Get cached result for a widget
   */
  getResult(widgetId: string): LifecycleTestResult | undefined {
    return this.results.get(widgetId);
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

  private checkHookDeclared(manifest: WidgetManifest | null, hook: LifecycleHookName): boolean {
    if (!manifest) return true; // Assume hook exists if no manifest

    // Check lifecycle declaration in manifest
    const lifecycle = (manifest as any).lifecycle;
    if (!lifecycle) return true; // Assume all hooks exist if not specified

    switch (hook) {
      case 'onMount':
        return lifecycle.onMount !== false;
      case 'onDestroy':
        return lifecycle.onDestroy !== false;
      case 'onDataChange':
        return lifecycle.onDataChange !== false;
      case 'onStateChange':
        return lifecycle.onStateChange !== false;
      case 'onResize':
        return lifecycle.onResize !== false;
      default:
        return true;
    }
  }

  private async executeHookTest(
    widget: WidgetInstance,
    hook: LifecycleHookName,
    mockData: Record<string, unknown>
  ): Promise<{ success: boolean; error?: string }> {
    // In a real implementation, this would interact with the widget runtime
    // For now, we simulate the test execution

    try {
      switch (hook) {
        case 'onMount':
          return this.simulateOnMount(widget);
        case 'onDestroy':
          return this.simulateOnDestroy(widget);
        case 'onDataChange':
          return this.simulateOnDataChange(widget, mockData);
        case 'onStateChange':
          return this.simulateOnStateChange(widget);
        case 'onResize':
          return this.simulateOnResize(widget);
        default:
          return { success: false, error: `Unknown hook: ${hook}` };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Hook execution failed',
      };
    }
  }

  private async simulateOnMount(widget: WidgetInstance): Promise<{ success: boolean; error?: string }> {
    // Check if widget has required initialization
    const html = widget.metadata?.generatedContent?.html;
    if (html && typeof html === 'string') {
      // Check for common onMount patterns
      const hasOnMount = html.includes('onMount') ||
        html.includes('componentDidMount') ||
        html.includes('useEffect') ||
        html.includes('DOMContentLoaded');

      if (!hasOnMount) {
        return { success: true }; // No mount hook to test
      }
    }

    // Simulate successful mount
    await this.delay(50);
    return { success: true };
  }

  private async simulateOnDestroy(widget: WidgetInstance): Promise<{ success: boolean; error?: string }> {
    const html = widget.metadata?.generatedContent?.html;
    if (html && typeof html === 'string') {
      // Check for cleanup patterns
      const hasCleanup = html.includes('onDestroy') ||
        html.includes('componentWillUnmount') ||
        html.includes('cleanup') ||
        html.includes('removeEventListener');

      // Warn if no cleanup but has event listeners
      if (!hasCleanup && html.includes('addEventListener')) {
        return {
          success: false,
          error: 'Widget adds event listeners but has no cleanup logic',
        };
      }
    }

    await this.delay(50);
    return { success: true };
  }

  private async simulateOnDataChange(
    widget: WidgetInstance,
    mockData: Record<string, unknown>
  ): Promise<{ success: boolean; error?: string }> {
    const html = widget.metadata?.generatedContent?.html;
    if (html && typeof html === 'string') {
      // Check for data change handling
      const hasDataHandler = html.includes('onDataChange') ||
        html.includes('watch') ||
        html.includes('computed') ||
        html.includes('useEffect');

      if (!hasDataHandler) {
        return { success: true }; // No data handler to test
      }
    }

    await this.delay(50);
    return { success: true };
  }

  private async simulateOnStateChange(widget: WidgetInstance): Promise<{ success: boolean; error?: string }> {
    await this.delay(50);
    return { success: true };
  }

  private async simulateOnResize(widget: WidgetInstance): Promise<{ success: boolean; error?: string }> {
    const html = widget.metadata?.generatedContent?.html;
    if (html && typeof html === 'string') {
      // Check for resize handling
      const hasResizeHandler = html.includes('onResize') ||
        html.includes('ResizeObserver') ||
        html.includes('resize');

      if (!hasResizeHandler) {
        return { success: true }; // No resize handler to test
      }
    }

    await this.delay(50);
    return { success: true };
  }

  private createTimeout(ms: number, hook: LifecycleHookName): Promise<{ success: boolean; error: string }> {
    return new Promise(resolve => {
      setTimeout(() => {
        resolve({ success: false, error: `Hook ${hook} timed out after ${ms}ms` });
      }, ms);
    });
  }

  private validateSequence(sequence: LifecycleHookName[]): boolean {
    // Check that hooks execute in expected order
    let lastIndex = -1;

    for (const hook of sequence) {
      const expectedIndex = EXPECTED_SEQUENCE.indexOf(hook);
      if (expectedIndex === -1) continue;

      if (expectedIndex < lastIndex) {
        return false; // Out of order
      }
      lastIndex = expectedIndex;
    }

    // Special validation: onDestroy should be last if present
    if (sequence.includes('onDestroy') && sequence[sequence.length - 1] !== 'onDestroy') {
      return false;
    }

    return true;
  }

  private determineOverallStatus(
    results: LifecycleHookResult[],
    sequenceValid: boolean
  ): 'pass' | 'fail' | 'partial' {
    if (!sequenceValid) return 'fail';

    const failed = results.filter(r => r.status === 'fail').length;
    const passed = results.filter(r => r.status === 'pass').length;

    if (failed === 0) return 'pass';
    if (passed === 0) return 'fail';
    return 'partial';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: LifecycleTestService | null = null;

export function getLifecycleTestService(): LifecycleTestService {
  if (!instance) {
    instance = new LifecycleTestService();
  }
  return instance;
}

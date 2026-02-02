/**
 * StickerNest - Widget Lab Service
 *
 * Main service for AI-powered widget generation in the Widget Lab.
 *
 * @version 1.0.0
 */

import type { WidgetManifest } from '../types/manifest';
import type { WidgetCategory } from '../types/widgetCategory';
import type {
  DraftWidget,
  GenerateWidgetRequest,
  PlanPipelineRequest,
  PipelinePlan,
  PlannedWidget,
  PlannedConnection,
  ValidationResult,
  ValidationError,
  ValidationWarning,
  TestResult,
  GenerationStatus,
} from '../types/widgetLab';
import {
  generateDraftId,
  generatePlanId,
  createDraft as createEmptyDraft,
  addRevision,
} from '../types/widgetLab';
import {
  inferCategoryFromPrompt,
  generateTagSuggestions,
} from './WidgetLabService.prompts';
import { getRuntimeApiKey } from '../ai/providers/runtimeApiKey';

// =============================================================================
// SERVICE TYPES
// =============================================================================

/** Service configuration */
export interface WidgetLabServiceConfig {
  maxRetries: number;
  retryDelayMs: number;
  enablePartialSuccess: boolean;
}

const DEFAULT_CONFIG: WidgetLabServiceConfig = {
  maxRetries: 2,
  retryDelayMs: 1000,
  enablePartialSuccess: true,
};

// =============================================================================
// MAIN SERVICE CLASS
// =============================================================================

/**
 * Widget Lab Service - orchestrates AI widget generation
 */
export class WidgetLabService {
  private config: WidgetLabServiceConfig;
  private plans: Map<string, PipelinePlan> = new Map();
  private drafts: Map<string, DraftWidget> = new Map();

  constructor(config: Partial<WidgetLabServiceConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ===========================================================================
  // SINGLE WIDGET GENERATION
  // ===========================================================================

  /**
   * Generate a single widget from a request.
   */
  async generateWidget(request: GenerateWidgetRequest): Promise<DraftWidget> {
    const draftId = generateDraftId();
    const now = Date.now();

    // Create initial draft in planning status
    let draft: DraftWidget = {
      draftId,
      status: 'planning',
      prompt: request.prompt,
      createdAt: now,
      updatedAt: now,
      revisions: [],
      currentRevision: -1,
    };

    this.drafts.set(draftId, draft);

    try {
      // Infer category and tags if not provided
      const categoryHint = request.categoryHint || inferCategoryFromPrompt(request.prompt);
      const tagHints = request.tagHints || generateTagSuggestions(request.prompt);

      // Update draft to generating status
      draft = this.updateDraftStatus(draftId, 'generating');

      // Call the real widget generator API
      const apiRequest = {
        description: request.prompt,
        mode: 'new' as const,
        quality: 'standard' as const,
        style: (request.styleHint as 'minimal' | 'polished' | 'glass' | 'neon' | 'retro' | 'elaborate') || 'polished',
      };

      const apiKeys = {
        anthropic: getRuntimeApiKey('anthropic') || undefined,
        replicate: getRuntimeApiKey('replicate') || undefined,
      };

      const response = await fetch('/api/widget-generator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requests: [apiRequest],
          apiKeys,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Generation failed' }));
        throw new Error(errorData.error || `API error: ${response.status}`);
      }

      const result = await response.json();

      if (result.errors && result.errors.length > 0) {
        throw new Error(result.errors[0]);
      }

      if (!result.widgets || result.widgets.length === 0) {
        throw new Error('No widget generated');
      }

      const generated = result.widgets[0];

      draft = {
        ...draft,
        status: 'validating',
        interpretation: generated.explanation || `Creating a widget based on: "${request.prompt.slice(0, 50)}..."`,
        manifest: {
          ...generated.manifest,
          // Ensure category and tags are set
          category: generated.manifest?.category || categoryHint || 'display',
          tags: generated.manifest?.tags || tagHints || ['generated'],
        },
        html: generated.html,
        updatedAt: Date.now(),
      };

      // Validate the draft
      draft = this.updateDraftStatus(draftId, 'validating');
      const validation = await this.validateDraft(draft);
      draft.validation = validation;

      // Update final status
      draft = this.updateDraftStatus(
        draftId,
        validation.valid ? 'preview' : 'error',
        validation.valid ? undefined : validation.errors.map(e => e.message).join(', ')
      );

      // Add revision for undo/redo
      draft = addRevision(draft, 'Initial generation');
      this.drafts.set(draftId, draft);

      return draft;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Generation failed';
      draft = this.updateDraftStatus(draftId, 'error', errorMessage);
      return draft;
    }
  }

  // ===========================================================================
  // PIPELINE PLANNING
  // ===========================================================================

  /**
   * Plan a multi-widget pipeline.
   */
  async planPipeline(request: PlanPipelineRequest): Promise<PipelinePlan> {
    const planId = generatePlanId();
    const now = Date.now();

    const plan: PipelinePlan = {
      planId,
      prompt: request.prompt,
      status: 'planning',
      widgets: [],
      connections: [],
      complexity: 'moderate',
      explanation: '',
      createdAt: now,
      updatedAt: now,
    };

    this.plans.set(planId, plan);

    try {
      // TODO: Integrate with actual AI planning service
      await this.delay(1500);

      // Create placeholder widgets based on prompt analysis
      const widgets: PlannedWidget[] = [
        {
          tempId: 'widget-1',
          name: 'Data Source',
          category: 'data',
          description: 'Provides input data for the pipeline',
          purpose: 'Source of data',
          inputs: [],
          outputs: [{ name: 'data', type: 'any', description: 'Output data' }],
          order: 1,
          dependencies: [],
        },
        {
          tempId: 'widget-2',
          name: 'Processor',
          category: 'logic',
          description: 'Processes and transforms the data',
          purpose: 'Data transformation',
          inputs: [{ name: 'input', type: 'any', description: 'Input data', required: true }],
          outputs: [{ name: 'output', type: 'any', description: 'Processed data' }],
          order: 2,
          dependencies: ['widget-1'],
        },
        {
          tempId: 'widget-3',
          name: 'Display',
          category: 'display',
          description: 'Displays the final result',
          purpose: 'Visual output',
          inputs: [{ name: 'data', type: 'any', description: 'Data to display', required: true }],
          outputs: [],
          order: 3,
          dependencies: ['widget-2'],
        },
      ];

      const connections: PlannedConnection[] = [
        {
          fromWidget: 'widget-1',
          fromPort: 'data',
          toWidget: 'widget-2',
          toPort: 'input',
        },
        {
          fromWidget: 'widget-2',
          fromPort: 'output',
          toWidget: 'widget-3',
          toPort: 'data',
        },
      ];

      // Update plan
      plan.widgets = widgets;
      plan.connections = connections;
      plan.complexity = widgets.length <= 2 ? 'simple' : widgets.length <= 5 ? 'moderate' : 'complex';
      plan.explanation = `This pipeline will process data through ${widgets.length} connected widgets.`;
      plan.status = 'review';
      plan.updatedAt = Date.now();

      this.plans.set(planId, plan);
      return plan;
    } catch (error) {
      plan.status = 'error';
      plan.explanation = error instanceof Error ? error.message : 'Planning failed';
      this.plans.set(planId, plan);
      return plan;
    }
  }

  // ===========================================================================
  // PIPELINE EXECUTION
  // ===========================================================================

  /**
   * Execute a pipeline plan, generating widgets sequentially.
   */
  async *executePipelinePlan(planId: string): AsyncGenerator<DraftWidget> {
    const plan = this.plans.get(planId);
    if (!plan) {
      throw new Error(`Pipeline plan not found: ${planId}`);
    }

    if (plan.status !== 'approved' && plan.status !== 'review') {
      throw new Error(`Pipeline plan is not ready for execution: ${plan.status}`);
    }

    plan.status = 'generating';
    this.plans.set(planId, plan);

    // Sort widgets by order
    const sortedWidgets = [...plan.widgets].sort((a, b) => a.order - b.order);

    for (const plannedWidget of sortedWidgets) {
      plannedWidget.status = 'generating';
      plan.updatedAt = Date.now();
      this.plans.set(planId, plan);

      const request: GenerateWidgetRequest = {
        prompt: `${plannedWidget.description}\n\nPurpose: ${plannedWidget.purpose}`,
        categoryHint: plannedWidget.category,
        outputType: 'inline',
      };

      const draft = await this.generateWidget(request);

      if (draft.status !== 'error') {
        plannedWidget.status = 'preview';
        plannedWidget.draftId = draft.draftId;
        yield draft;
      } else {
        plannedWidget.status = 'error';
        if (!this.config.enablePartialSuccess) {
          plan.status = 'error';
          this.plans.set(planId, plan);
          return;
        }
      }
    }

    plan.status = 'testing';
    plan.updatedAt = Date.now();
    this.plans.set(planId, plan);
  }

  // ===========================================================================
  // VALIDATION
  // ===========================================================================

  /**
   * Validate a draft widget.
   */
  async validateDraft(draft: DraftWidget): Promise<ValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    if (!draft.manifest) {
      errors.push({ code: 'MISSING_MANIFEST', message: 'Draft is missing manifest' });
    } else {
      if (!draft.manifest.id) {
        errors.push({ code: 'MISSING_ID', message: 'Manifest is missing id' });
      }
      if (!draft.manifest.name) {
        errors.push({ code: 'MISSING_NAME', message: 'Manifest is missing name' });
      }
      if (!draft.manifest.category) {
        warnings.push({ code: 'MISSING_CATEGORY', message: 'Manifest is missing category', suggestion: 'Add a category' });
      }
      if (!draft.manifest.tags || draft.manifest.tags.length === 0) {
        warnings.push({ code: 'MISSING_TAGS', message: 'Manifest has no tags', suggestion: 'Add relevant tags' });
      }
    }

    if (!draft.html) {
      errors.push({ code: 'MISSING_HTML', message: 'Draft is missing HTML content' });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // ===========================================================================
  // TESTING
  // ===========================================================================

  /**
   * Run tests on a draft widget.
   */
  async runTests(draft: DraftWidget): Promise<TestResult[]> {
    const results: TestResult[] = [];
    const startTime = Date.now();

    results.push({
      testId: 'manifest-valid',
      name: 'Manifest Validity',
      passed: !!draft.manifest && !!draft.manifest.id && !!draft.manifest.name,
      message: draft.manifest ? 'Manifest is valid' : 'Manifest is missing or invalid',
      duration: Date.now() - startTime,
    });

    results.push({
      testId: 'html-present',
      name: 'HTML Content',
      passed: !!draft.html && draft.html.length > 50,
      message: draft.html ? 'HTML content is present' : 'HTML content is missing',
      duration: Date.now() - startTime,
    });

    results.push({
      testId: 'category-valid',
      name: 'Category Assignment',
      passed: !!draft.manifest?.category,
      message: draft.manifest?.category ? `Category: ${draft.manifest.category}` : 'Missing category',
      duration: Date.now() - startTime,
    });

    draft.testResults = results;
    this.drafts.set(draft.draftId, draft);

    return results;
  }

  // ===========================================================================
  // CONFIRMATION
  // ===========================================================================

  /**
   * Confirm a draft and save it to the registry.
   */
  async confirmDraft(draft: DraftWidget): Promise<string> {
    if (!draft.manifest || !draft.html) {
      throw new Error('Cannot confirm draft: missing manifest or HTML');
    }

    draft.status = 'confirmed';
    draft.updatedAt = Date.now();
    this.drafts.set(draft.draftId, draft);

    // TODO: Save to actual widget registry
    draft.status = 'saved';
    draft.updatedAt = Date.now();
    this.drafts.set(draft.draftId, draft);

    return draft.draftId;
  }

  // ===========================================================================
  // HELPER METHODS
  // ===========================================================================

  getDraft(draftId: string): DraftWidget | undefined {
    return this.drafts.get(draftId);
  }

  getPlan(planId: string): PipelinePlan | undefined {
    return this.plans.get(planId);
  }

  approvePlan(planId: string): boolean {
    const plan = this.plans.get(planId);
    if (!plan || plan.status !== 'review') return false;
    plan.status = 'approved';
    plan.updatedAt = Date.now();
    this.plans.set(planId, plan);
    return true;
  }

  cancelPlan(planId: string): boolean {
    const plan = this.plans.get(planId);
    if (!plan) return false;
    plan.status = 'cancelled';
    plan.updatedAt = Date.now();
    this.plans.set(planId, plan);
    return true;
  }

  // ===========================================================================
  // PRIVATE HELPERS
  // ===========================================================================

  private updateDraftStatus(
    draftId: string,
    status: GenerationStatus,
    error?: string
  ): DraftWidget {
    const draft = this.drafts.get(draftId);
    if (!draft) throw new Error(`Draft not found: ${draftId}`);

    draft.status = status;
    draft.error = error;
    draft.updatedAt = Date.now();
    this.drafts.set(draftId, draft);

    return draft;
  }

  private createPlaceholderManifest(
    prompt: string,
    category?: WidgetCategory,
    tags?: string[]
  ): Partial<WidgetManifest> {
    return {
      id: `user:generated-${Date.now()}`,
      name: 'Generated Widget',
      version: '1.0.0',
      description: prompt.slice(0, 200),
      category: category || 'display',
      tags: tags || ['generated'],
      capabilities: {
        draggable: true,
        resizable: true,
      },
    };
  }

  private createPlaceholderHtml(prompt: string): string {
    return `<div style="padding: 20px; background: linear-gradient(135deg, #1a1a3a, #2a2a4a); border-radius: 12px; color: white; font-family: system-ui;">
  <h3 style="margin: 0 0 12px; font-size: 16px;">Generated Widget</h3>
  <p style="margin: 0; font-size: 14px; opacity: 0.8;">${prompt.slice(0, 100)}...</p>
</div>`;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let serviceInstance: WidgetLabService | null = null;

export function getWidgetLabService(): WidgetLabService {
  if (!serviceInstance) {
    serviceInstance = new WidgetLabService();
  }
  return serviceInstance;
}

export function createWidgetLabService(
  config?: Partial<WidgetLabServiceConfig>
): WidgetLabService {
  return new WidgetLabService(config);
}

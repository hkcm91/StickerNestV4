/**
 * Self-Refine Loop Service
 *
 * Enables AI widgets to improve their outputs through iterative refinement.
 * Implements the Self-Refine pattern: Generate -> Evaluate -> Critique -> Refine
 *
 * Key features:
 * - Iterative output refinement with AI-based evaluation
 * - Pattern learning from successful refinements
 * - Pattern application to new tasks
 * - Event emission for progress tracking
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { eventBus } from '../../runtime/EventBus';
import { getDefaultLearningProvider, createMockLearningProvider } from './AIProviderAdapter';
import type { LearnedPattern } from '../../types/ai-memory';
import type {
  RefinementStep,
  RefineResult,
  EvaluationResult,
  CritiqueResult,
  CritiqueIssue,
  RefineConfig,
  AILearningRecordRow,
  RefineStartEvent,
  RefineIterationEvent,
  RefineCompleteEvent,
} from '../../types/ai-learning';

// ============================================
// Types
// ============================================

/**
 * AI provider interface for the service to use
 */
export interface AIProvider {
  /** Generate a completion for a prompt */
  complete(prompt: string): Promise<string>;
  /** Generate an embedding for text */
  embed?(text: string): Promise<number[] | null>;
}

/**
 * Options for the refine method
 */
export interface RefineOptions extends Partial<RefineConfig> {
  /** Initial output to refine (if not generating from scratch) */
  initialOutput?: string;
}

// ============================================
// Default AI Provider
// ============================================

/**
 * Lazy-loaded default AI provider
 *
 * Uses the real AI provider system by default (via AIProviderAdapter).
 * Falls back to mock provider in development mode or when API is unavailable.
 */
let _defaultAIProvider: AIProvider | null = null;

function getDefaultProvider(): AIProvider {
  if (!_defaultAIProvider) {
    // Use real provider by default, wrapped via the adapter
    try {
      _defaultAIProvider = getDefaultLearningProvider();
      console.log('[SelfRefineService] Using real AI provider via adapter');
    } catch (error) {
      // Fall back to mock if provider creation fails
      console.warn('[SelfRefineService] Failed to create AI provider, using mock:', error);
      _defaultAIProvider = createMockLearningProvider();
    }
  }
  return _defaultAIProvider;
}

/**
 * Reset the default provider (useful for testing)
 */
export function resetDefaultAIProvider(): void {
  _defaultAIProvider = null;
}

/**
 * Set a custom default provider (useful for testing)
 */
export function setDefaultAIProvider(provider: AIProvider): void {
  _defaultAIProvider = provider;
}

// ============================================
// Self-Refine Service Class
// ============================================

export class SelfRefineService {
  private userId: string;
  private widgetId: string;
  private aiProvider: AIProvider;
  private defaultConfig: RefineConfig;

  constructor(
    userId: string,
    widgetId: string,
    aiProvider?: AIProvider,
    config?: Partial<RefineConfig>
  ) {
    this.userId = userId;
    this.widgetId = widgetId;
    this.aiProvider = aiProvider ?? getDefaultProvider();
    this.defaultConfig = {
      maxIterations: config?.maxIterations ?? 3,
      scoreThreshold: config?.scoreThreshold ?? 0.85,
      minImprovement: config?.minImprovement ?? 0.05,
      applyPatterns: config?.applyPatterns ?? true,
      learnPatterns: config?.learnPatterns ?? true,
      domain: config?.domain,
      evaluationCriteria: config?.evaluationCriteria,
    };
  }

  // ============================================
  // Core Self-Refine Loop
  // ============================================

  /**
   * Main refinement loop that iteratively improves an output
   */
  async refine(
    task: string,
    initialOutput: string,
    options?: RefineOptions
  ): Promise<RefineResult> {
    const config = { ...this.defaultConfig, ...options };
    const sessionId = this.generateSessionId();
    const iterations: RefinementStep[] = [];
    const patternsApplied: string[] = [];

    // Emit start event
    this.emitRefineStart(sessionId, task, config);

    let currentOutput = initialOutput;
    let previousScore = 0;

    // Apply learned patterns if enabled
    if (config.applyPatterns && config.domain) {
      const patterns = await this.getRelevantPatterns(task, config.domain);
      if (patterns.length > 0) {
        const patternResult = await this.applyPatterns(task, currentOutput, patterns);
        currentOutput = patternResult.output;
        patternsApplied.push(...patternResult.appliedPatternIds);
      }
    }

    // Evaluate initial output
    const initialEvaluation = await this.evaluateOutput(task, currentOutput);
    previousScore = initialEvaluation.score;

    // Create initial step
    const initialStep: RefinementStep = {
      iteration: 0,
      output: currentOutput,
      score: initialEvaluation.score,
      critique: initialEvaluation.weaknesses,
      improvements: [],
      timestamp: new Date(),
    };
    iterations.push(initialStep);

    // Check if already good enough
    if (initialEvaluation.score >= config.scoreThreshold) {
      const result = this.buildResult(
        initialOutput,
        currentOutput,
        iterations,
        patternsApplied,
        'score_threshold'
      );
      this.emitRefineComplete(sessionId, result, []);
      return result;
    }

    // Refinement loop
    for (let i = 1; i <= config.maxIterations; i++) {
      // Generate critique
      const critique = await this.generateCritique(task, currentOutput);

      // Generate refined output
      const refinedOutput = await this.generateRefinedOutput(
        task,
        currentOutput,
        critique,
        initialEvaluation.suggestions
      );

      // Evaluate refined output
      const evaluation = await this.evaluateOutput(task, refinedOutput);

      // Determine improvements made
      const improvements = this.identifyImprovements(
        initialEvaluation,
        evaluation,
        critique
      );

      // Create step
      const step: RefinementStep = {
        iteration: i,
        output: refinedOutput,
        score: evaluation.score,
        critique: evaluation.weaknesses,
        improvements,
        timestamp: new Date(),
      };
      iterations.push(step);

      // Emit iteration event
      const continuing = this.shouldContinue(
        evaluation.score,
        previousScore,
        config,
        i
      );
      this.emitRefineIteration(sessionId, step, continuing);

      // Check stop conditions
      if (evaluation.score >= config.scoreThreshold) {
        const result = this.buildResult(
          initialOutput,
          refinedOutput,
          iterations,
          patternsApplied,
          'score_threshold'
        );
        await this.maybeLearnPatterns(task, iterations, config);
        this.emitRefineComplete(sessionId, result, []);
        return result;
      }

      const improvement = evaluation.score - previousScore;
      if (improvement < config.minImprovement) {
        const result = this.buildResult(
          initialOutput,
          refinedOutput,
          iterations,
          patternsApplied,
          'no_improvement'
        );
        await this.maybeLearnPatterns(task, iterations, config);
        this.emitRefineComplete(sessionId, result, []);
        return result;
      }

      currentOutput = refinedOutput;
      previousScore = evaluation.score;
    }

    // Max iterations reached
    const finalOutput = iterations[iterations.length - 1].output;
    const result = this.buildResult(
      initialOutput,
      finalOutput,
      iterations,
      patternsApplied,
      'max_iterations'
    );
    await this.maybeLearnPatterns(task, iterations, config);
    this.emitRefineComplete(sessionId, result, []);
    return result;
  }

  // ============================================
  // Evaluation Methods
  // ============================================

  /**
   * Evaluate an output and return a score with feedback
   */
  async evaluateOutput(task: string, output: string): Promise<EvaluationResult> {
    const prompt = this.buildEvaluationPrompt(task, output);
    const response = await this.aiProvider.complete(prompt);
    return this.parseEvaluationResponse(response);
  }

  /**
   * Generate a detailed critique of the output
   */
  async generateCritique(task: string, output: string): Promise<string[]> {
    const prompt = this.buildCritiquePrompt(task, output);
    const response = await this.aiProvider.complete(prompt);
    return this.parseCritiqueResponse(response);
  }

  /**
   * Extract reusable patterns from a refinement history
   */
  extractPatterns(refinementHistory: RefinementStep[]): Array<{
    trigger: string;
    transformation: string;
    improvement: number;
  }> {
    const patterns: Array<{
      trigger: string;
      transformation: string;
      improvement: number;
    }> = [];

    for (let i = 1; i < refinementHistory.length; i++) {
      const prev = refinementHistory[i - 1];
      const curr = refinementHistory[i];
      const improvement = curr.score - prev.score;

      // Only extract patterns from significant improvements
      if (improvement >= 0.1) {
        // Match critiques to improvements
        for (const critique of prev.critique) {
          for (const imp of curr.improvements) {
            patterns.push({
              trigger: critique,
              transformation: imp,
              improvement,
            });
          }
        }
      }
    }

    return patterns;
  }

  // ============================================
  // Pattern Learning Methods
  // ============================================

  /**
   * Learn from a successful refinement and save patterns
   */
  async learnFromRefinement(
    task: string,
    steps: RefinementStep[],
    domain: string
  ): Promise<string[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const extractedPatterns = this.extractPatterns(steps);
    const patternIds: string[] = [];

    for (const pattern of extractedPatterns) {
      const embedding = await this.generateEmbedding(
        `${task} ${pattern.trigger} ${pattern.transformation}`
      );

      const { data, error } = await supabaseClient
        .from('ai_learning_records')
        .insert({
          user_id: this.userId,
          widget_id: this.widgetId,
          learning_type: 'self_refine',
          task_domain: domain,
          pattern_type: 'prompt_improvement',
          pattern_content: {
            trigger: pattern.trigger,
            transformation: pattern.transformation,
            improvement: pattern.improvement,
            task_context: task.substring(0, 200),
          },
          confidence: Math.min(pattern.improvement * 2, 1),
          embedding,
        })
        .select('id')
        .single();

      if (!error && data) {
        patternIds.push(data.id);
      }
    }

    return patternIds;
  }

  /**
   * Get patterns relevant to a task using embedding search
   */
  async getRelevantPatterns(
    task: string,
    domain: string,
    limit: number = 5
  ): Promise<LearnedPattern[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const embedding = await this.generateEmbedding(task);

    if (embedding) {
      // Use semantic search if embedding is available
      const { data, error } = await supabaseClient.rpc('search_learning_patterns', {
        p_user_id: this.userId,
        p_widget_id: this.widgetId,
        p_embedding: embedding,
        p_match_threshold: 0.7,
        p_match_count: limit,
      });

      if (!error && data) {
        return data.map((row: any) => this.rowToPattern(row));
      }
    }

    // Fallback to domain-based lookup
    const { data, error } = await supabaseClient
      .from('ai_learning_records')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .eq('task_domain', domain)
      .eq('learning_type', 'self_refine')
      .gte('confidence', 0.5)
      .order('confidence', { ascending: false })
      .limit(limit);

    if (error || !data) {
      return [];
    }

    return data.map((row: AILearningRecordRow) => this.rowToPattern(row));
  }

  /**
   * Apply learned patterns to a task and output
   */
  async applyPatterns(
    task: string,
    output: string,
    patterns: LearnedPattern[]
  ): Promise<{ output: string; appliedPatternIds: string[] }> {
    if (patterns.length === 0) {
      return { output, appliedPatternIds: [] };
    }

    const appliedPatternIds: string[] = [];
    let currentOutput = output;

    // Build a prompt that incorporates the patterns
    const patternInstructions = patterns
      .map((p) => {
        const content = p.patternContent as {
          trigger?: string;
          transformation?: string;
        };
        return `- If "${content.trigger}", then "${content.transformation}"`;
      })
      .join('\n');

    const prompt = `Given this task: "${task}"

And this output:
${currentOutput}

Apply these learned improvement patterns where applicable:
${patternInstructions}

Return the improved output:`;

    const improved = await this.aiProvider.complete(prompt);

    // Track which patterns were applied
    for (const pattern of patterns) {
      const content = pattern.patternContent as { trigger?: string };
      if (content.trigger && output.toLowerCase().includes(content.trigger.toLowerCase())) {
        appliedPatternIds.push(pattern.id);
        await this.updatePatternUsage(pattern.id, true);
      }
    }

    return { output: improved, appliedPatternIds };
  }

  // ============================================
  // Private Helper Methods
  // ============================================

  /**
   * Generate a refined output based on critique
   */
  private async generateRefinedOutput(
    task: string,
    currentOutput: string,
    critique: string[],
    suggestions: string[]
  ): Promise<string> {
    const prompt = `Task: ${task}

Current output:
${currentOutput}

Issues identified:
${critique.map((c) => `- ${c}`).join('\n')}

Suggestions for improvement:
${suggestions.map((s) => `- ${s}`).join('\n')}

Generate an improved version that addresses these issues:`;

    return this.aiProvider.complete(prompt);
  }

  /**
   * Build the evaluation prompt
   */
  private buildEvaluationPrompt(task: string, output: string): string {
    return `Evaluate the following output for the given task.

Task: ${task}

Output:
${output}

Provide your evaluation in JSON format:
{
  "score": <number 0-1>,
  "strengths": [<list of strengths>],
  "weaknesses": [<list of weaknesses>],
  "suggestions": [<list of suggestions>]
}`;
  }

  /**
   * Build the critique prompt
   */
  private buildCritiquePrompt(task: string, output: string): string {
    return `Critically analyze the following output for the given task.
Identify specific issues that need improvement.

Task: ${task}

Output:
${output}

List the specific issues (one per line):`;
  }

  /**
   * Parse the AI evaluation response
   */
  private parseEvaluationResponse(response: string): EvaluationResult {
    try {
      // Try to parse as JSON
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          score: Math.max(0, Math.min(1, parsed.score ?? 0.5)),
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
          weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses : [],
          suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
        };
      }
    } catch {
      // Fall through to default
    }

    // Default response if parsing fails
    return {
      score: 0.5,
      strengths: [],
      weaknesses: ['Unable to parse evaluation'],
      suggestions: ['Try again with clearer criteria'],
    };
  }

  /**
   * Parse the AI critique response
   */
  private parseCritiqueResponse(response: string): string[] {
    // Split by newlines and filter empty lines
    return response
      .split('\n')
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter((line) => line.length > 0);
  }

  /**
   * Identify improvements between two evaluations
   */
  private identifyImprovements(
    previous: EvaluationResult,
    current: EvaluationResult,
    critique: string[]
  ): string[] {
    const improvements: string[] = [];

    // Check for addressed weaknesses
    for (const weakness of previous.weaknesses) {
      if (!current.weaknesses.includes(weakness)) {
        improvements.push(`Addressed: ${weakness}`);
      }
    }

    // Check for new strengths
    for (const strength of current.strengths) {
      if (!previous.strengths.includes(strength)) {
        improvements.push(`Added: ${strength}`);
      }
    }

    // If no specific improvements found, note the score change
    if (improvements.length === 0 && current.score > previous.score) {
      improvements.push(
        `Overall quality improved by ${((current.score - previous.score) * 100).toFixed(1)}%`
      );
    }

    return improvements;
  }

  /**
   * Check if refinement should continue
   */
  private shouldContinue(
    currentScore: number,
    previousScore: number,
    config: RefineConfig,
    iteration: number
  ): boolean {
    if (currentScore >= config.scoreThreshold) return false;
    if (iteration >= config.maxIterations) return false;
    if (currentScore - previousScore < config.minImprovement) return false;
    return true;
  }

  /**
   * Build the final result object
   */
  private buildResult(
    initialOutput: string,
    finalOutput: string,
    iterations: RefinementStep[],
    patternsApplied: string[],
    stopReason: RefineResult['stopReason']
  ): RefineResult {
    const initialScore = iterations[0]?.score ?? 0;
    const finalScore = iterations[iterations.length - 1]?.score ?? 0;

    return {
      initialOutput,
      finalOutput,
      iterations,
      totalIterations: iterations.length,
      improvementDelta: finalScore - initialScore,
      patternsApplied,
      success: finalScore > initialScore,
      stopReason,
    };
  }

  /**
   * Learn patterns if enabled and refinement was successful
   */
  private async maybeLearnPatterns(
    task: string,
    steps: RefinementStep[],
    config: RefineConfig
  ): Promise<void> {
    if (!config.learnPatterns || !config.domain) return;

    const initialScore = steps[0]?.score ?? 0;
    const finalScore = steps[steps.length - 1]?.score ?? 0;

    // Only learn from significant improvements
    if (finalScore - initialScore >= 0.1) {
      await this.learnFromRefinement(task, steps, config.domain);
    }
  }

  /**
   * Generate embedding for semantic search
   */
  private async generateEmbedding(text: string): Promise<number[] | null> {
    if (this.aiProvider.embed) {
      return this.aiProvider.embed(text);
    }

    // Fallback to API endpoint
    try {
      const response = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) return null;

      const { embedding } = await response.json();
      return embedding;
    } catch {
      return null;
    }
  }

  /**
   * Update pattern usage statistics
   */
  private async updatePatternUsage(
    patternId: string,
    success: boolean
  ): Promise<void> {
    if (isLocalDevMode || !supabaseClient) return;

    const column = success ? 'success_count' : 'failure_count';

    // Try RPC first (if it exists)
    const { error: rpcError } = await supabaseClient.rpc('increment_pattern_usage', {
      p_pattern_id: patternId,
      p_success: success,
    });

    // If RPC doesn't exist, fall back to manual update
    if (rpcError) {
      // Fetch current value, increment, and update
      const { data: current } = await supabaseClient
        .from('ai_learning_records')
        .select(column)
        .eq('id', patternId)
        .single();

      if (current) {
        const currentValue = (current as Record<string, number>)[column] || 0;
        await supabaseClient
          .from('ai_learning_records')
          .update({
            [column]: currentValue + 1,
            last_used_at: new Date().toISOString(),
          })
          .eq('id', patternId);
      }
    }
  }

  /**
   * Convert a database row to LearnedPattern
   */
  private rowToPattern(row: AILearningRecordRow | any): LearnedPattern {
    return {
      id: row.id,
      learningType: row.learning_type,
      taskDomain: row.task_domain,
      patternType: row.pattern_type,
      patternContent: row.pattern_content,
      successCount: row.success_count ?? 0,
      failureCount: row.failure_count ?? 0,
      confidence: row.confidence ?? 0.5,
      createdAt: new Date(row.created_at),
      lastUsedAt: row.last_used_at ? new Date(row.last_used_at) : undefined,
    };
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    return `refine_${this.widgetId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // ============================================
  // Event Emission
  // ============================================

  private emitRefineStart(
    sessionId: string,
    task: string,
    config: RefineConfig
  ): void {
    const event: RefineStartEvent = {
      sessionId,
      task,
      config,
      timestamp: Date.now(),
    };
    eventBus.emitSimple('ai:refine:start', event);
  }

  private emitRefineIteration(
    sessionId: string,
    step: RefinementStep,
    continuing: boolean
  ): void {
    const event: RefineIterationEvent = {
      sessionId,
      step,
      continuing,
      timestamp: Date.now(),
    };
    eventBus.emitSimple('ai:refine:iteration', event);
  }

  private emitRefineComplete(
    sessionId: string,
    result: RefineResult,
    patternsLearned: string[]
  ): void {
    const event: RefineCompleteEvent = {
      sessionId,
      result,
      patternsLearned,
      timestamp: Date.now(),
    };
    eventBus.emitSimple('ai:refine:complete', event);
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, SelfRefineService>();

export function getSelfRefineService(
  userId: string,
  widgetId: string,
  aiProvider?: AIProvider,
  config?: Partial<RefineConfig>
): SelfRefineService {
  const cacheKey = `${userId}:${widgetId}`;
  let service = serviceCache.get(cacheKey);

  if (!service) {
    service = new SelfRefineService(userId, widgetId, aiProvider, config);
    serviceCache.set(cacheKey, service);
  }

  return service;
}

/**
 * Clear all cached services
 */
export function clearSelfRefineServices(): void {
  serviceCache.clear();
}

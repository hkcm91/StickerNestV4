/**
 * AI Learning Orchestrator
 *
 * Coordinates all three AI learning systems:
 * - Self-Refine Loop: Iterative output improvement
 * - User Feedback (RLHF-lite): Learning from user corrections
 * - Tool Practice: Building tool proficiency
 *
 * Provides unified interface for AI widgets to improve over time.
 */

import { eventBus } from '../../runtime/EventBus';
import { getSelfRefineService, type AIProvider } from './SelfRefineService';
import { getUserFeedbackService } from './UserFeedbackService';
import { getToolPracticeService } from './ToolPracticeService';
import type {
  RefineResult,
  RefineConfig,
  FeedbackTrends,
  WeakArea,
  ImprovementInsight,
  ToolProficiency,
  PracticeRecommendation,
  SkillGap,
  FeedbackHistoryEntry,
  SubmitFeedbackInput,
  PreferencePattern,
  LearnedStrategy,
  PracticeScenario,
  SessionResults,
} from '../../types/ai-learning';
import type { LearnedPattern } from '../../types/ai-memory';

// ============================================
// Types
// ============================================

export interface LearningStatus {
  /** Whether AI learning is enabled */
  enabled: boolean;
  /** Self-refine loop status */
  selfRefine: {
    enabled: boolean;
    totalRefinements: number;
    averageImprovement: number;
    patternsLearned: number;
  };
  /** User feedback status */
  userFeedback: {
    enabled: boolean;
    totalFeedback: number;
    averageRating: number;
    trendDirection: 'improving' | 'declining' | 'stable' | 'unknown';
    correctionsLearned: number;
  };
  /** Tool practice status */
  toolPractice: {
    enabled: boolean;
    totalSessions: number;
    overallProficiency: number;
    toolsTracked: number;
    strategiesLearned: number;
  };
}

export interface LearningInsights {
  /** Summary of what the AI has learned */
  summary: string;
  /** Key improvements made */
  improvements: string[];
  /** Areas needing attention */
  areasToImprove: string[];
  /** Recommended actions */
  recommendations: string[];
  /** Confidence in insights (0-1) */
  confidence: number;
}

export interface UnifiedLearningConfig {
  /** Enable self-refine loop */
  enableSelfRefine: boolean;
  /** Enable user feedback learning */
  enableUserFeedback: boolean;
  /** Enable tool practice */
  enableToolPractice: boolean;
  /** Auto-apply learned patterns to outputs */
  autoApplyPatterns: boolean;
  /** Auto-enhance prompts with feedback */
  autoEnhancePrompts: boolean;
  /** Minimum confidence to apply patterns */
  minPatternConfidence: number;
  /** Custom AI provider for refinement */
  aiProvider?: AIProvider;
}

export const DEFAULT_LEARNING_CONFIG: UnifiedLearningConfig = {
  enableSelfRefine: true,
  enableUserFeedback: true,
  enableToolPractice: true,
  autoApplyPatterns: true,
  autoEnhancePrompts: true,
  minPatternConfidence: 0.7,
};

export interface AIGenerationInput {
  task: string;
  initialOutput?: string;
  domain?: string;
  toolId?: string;
}

export interface AIGenerationResult {
  output: string;
  refined: boolean;
  refinementResult?: RefineResult;
  patternsApplied: string[];
  feedbackEnhanced: boolean;
  confidence: number;
}

// ============================================
// Event Types
// ============================================

export interface LearningCycleStartEvent {
  sessionId: string;
  widgetId: string;
  enabledSystems: string[];
  timestamp: number;
}

export interface LearningCycleCompleteEvent {
  sessionId: string;
  widgetId: string;
  improvements: string[];
  patternsLearned: number;
  timestamp: number;
}

// ============================================
// AI Learning Orchestrator
// ============================================

export class AILearningOrchestrator {
  private userId: string;
  private widgetId: string;
  private config: UnifiedLearningConfig;

  constructor(
    userId: string,
    widgetId: string,
    config: Partial<UnifiedLearningConfig> = {}
  ) {
    this.userId = userId;
    this.widgetId = widgetId;
    this.config = { ...DEFAULT_LEARNING_CONFIG, ...config };
  }

  // ============================================
  // Unified Generation with Learning
  // ============================================

  /**
   * Generate output with full learning pipeline applied
   */
  async generateWithLearning(
    input: AIGenerationInput
  ): Promise<AIGenerationResult> {
    const { task, initialOutput, domain = 'general', toolId } = input;
    let output = initialOutput || '';
    let refined = false;
    let refinementResult: RefineResult | undefined;
    let patternsApplied: string[] = [];
    let feedbackEnhanced = false;
    let confidence = 0.5;

    // Step 1: Enhance task prompt with learned preferences
    let enhancedTask = task;
    if (this.config.enableUserFeedback && this.config.autoEnhancePrompts) {
      const feedbackService = getUserFeedbackService(this.userId, this.widgetId);
      const enhancement = await feedbackService.enhancePromptWithFeedback(task, domain);
      if (enhancement.confidence >= this.config.minPatternConfidence) {
        enhancedTask = enhancement.enhancedPrompt;
        feedbackEnhanced = true;
        confidence = Math.max(confidence, enhancement.confidence * 0.8);
      }
    }

    // Step 2: Apply tool strategies if applicable
    if (this.config.enableToolPractice && toolId) {
      const practiceService = getToolPracticeService(this.userId, this.widgetId);
      const strategies = await practiceService.getStrategies(toolId);
      if (strategies.length > 0) {
        patternsApplied.push(...strategies.map(s => `strategy:${s.id}`));
        // Strategies would be applied by the AI provider during generation
      }
    }

    // Step 3: Self-refine the output if enabled
    if (this.config.enableSelfRefine && output) {
      const refineService = getSelfRefineService(
        this.userId,
        this.widgetId,
        this.config.aiProvider
      );

      const refineConfig: Partial<RefineConfig> = {
        domain,
        applyPatterns: this.config.autoApplyPatterns,
        learnPatterns: true,
      };

      refinementResult = await refineService.refine(enhancedTask, output, refineConfig);

      if (refinementResult.success && refinementResult.improvementDelta > 0) {
        output = refinementResult.finalOutput;
        refined = true;
        patternsApplied.push(...refinementResult.patternsApplied);
        confidence = Math.max(
          confidence,
          (refinementResult.iterations[refinementResult.totalIterations - 1]?.score || 0) * 0.9
        );
      }
    }

    return {
      output,
      refined,
      refinementResult,
      patternsApplied,
      feedbackEnhanced,
      confidence,
    };
  }

  // ============================================
  // Learning Status
  // ============================================

  /**
   * Get comprehensive learning status
   */
  async getLearningStatus(): Promise<LearningStatus> {
    const selfRefineStats = await this.getSelfRefineStats();
    const feedbackStats = await this.getFeedbackStats();
    const practiceStats = await this.getPracticeStats();

    return {
      enabled: this.config.enableSelfRefine ||
               this.config.enableUserFeedback ||
               this.config.enableToolPractice,
      selfRefine: {
        enabled: this.config.enableSelfRefine,
        ...selfRefineStats,
      },
      userFeedback: {
        enabled: this.config.enableUserFeedback,
        ...feedbackStats,
      },
      toolPractice: {
        enabled: this.config.enableToolPractice,
        ...practiceStats,
      },
    };
  }

  private async getSelfRefineStats() {
    if (!this.config.enableSelfRefine) {
      return {
        totalRefinements: 0,
        averageImprovement: 0,
        patternsLearned: 0,
      };
    }

    // Import supabaseClient dynamically to avoid circular dependencies
    const { supabaseClient, isLocalDevMode } = await import('../supabaseClient');

    if (isLocalDevMode || !supabaseClient) {
      return {
        totalRefinements: 0,
        averageImprovement: 0,
        patternsLearned: 0,
      };
    }

    try {
      // Query all self_refine records for this user/widget
      const { data, count, error } = await supabaseClient
        .from('ai_learning_records')
        .select('*', { count: 'exact' })
        .eq('user_id', this.userId)
        .eq('widget_id', this.widgetId)
        .eq('learning_type', 'self_refine');

      if (error || !data) {
        console.warn('[AILearningOrchestrator] Failed to fetch self-refine stats:', error);
        return {
          totalRefinements: 0,
          averageImprovement: 0,
          patternsLearned: 0,
        };
      }

      const totalRefinements = count ?? data.length;

      // Calculate average improvement from confidence scores
      // (confidence in self_refine records represents the improvement score)
      const averageImprovement = totalRefinements > 0
        ? data.reduce((sum, record) => sum + (record.confidence ?? 0), 0) / totalRefinements
        : 0;

      // Count unique patterns by creating a set of stringified pattern contents
      const uniquePatterns = new Set<string>();
      for (const record of data) {
        if (record.pattern_content) {
          // Create a unique key from the pattern content
          const patternKey = JSON.stringify(record.pattern_content);
          uniquePatterns.add(patternKey);
        }
      }
      const patternsLearned = uniquePatterns.size;

      return {
        totalRefinements,
        averageImprovement,
        patternsLearned,
      };
    } catch (error) {
      console.warn('[AILearningOrchestrator] Error fetching self-refine stats:', error);
      return {
        totalRefinements: 0,
        averageImprovement: 0,
        patternsLearned: 0,
      };
    }
  }

  private async getFeedbackStats() {
    if (!this.config.enableUserFeedback) {
      return {
        totalFeedback: 0,
        averageRating: 0,
        trendDirection: 'unknown' as const,
        correctionsLearned: 0,
      };
    }

    const service = getUserFeedbackService(this.userId, this.widgetId);
    const trends = await service.analyzeFeedbackTrends();

    return {
      totalFeedback: Object.values(trends.ratingDistribution).reduce((a, b) => a + b, 0),
      averageRating: trends.averageRating,
      trendDirection: trends.trendDirection,
      correctionsLearned: 0, // Would need to track this
    };
  }

  private async getPracticeStats() {
    if (!this.config.enableToolPractice) {
      return {
        totalSessions: 0,
        overallProficiency: 0,
        toolsTracked: 0,
        strategiesLearned: 0,
      };
    }

    const service = getToolPracticeService(this.userId, this.widgetId);
    const recommendations = await service.getRecommendedPractice();

    return {
      totalSessions: 0, // Would need to aggregate from history
      overallProficiency: recommendations.length > 0 ? 0.5 : 0.8,
      toolsTracked: recommendations.length,
      strategiesLearned: 0, // Would need to count from patterns
    };
  }

  // ============================================
  // Insights Generation
  // ============================================

  /**
   * Generate comprehensive learning insights
   */
  async generateInsights(): Promise<LearningInsights> {
    const status = await this.getLearningStatus();
    const improvements: string[] = [];
    const areasToImprove: string[] = [];
    const recommendations: string[] = [];

    // Analyze self-refine patterns
    if (status.selfRefine.enabled) {
      if (status.selfRefine.patternsLearned > 0) {
        improvements.push(
          `Learned ${status.selfRefine.patternsLearned} refinement patterns`
        );
      }
      if (status.selfRefine.averageImprovement > 0.1) {
        improvements.push(
          `Average output improvement: ${(status.selfRefine.averageImprovement * 100).toFixed(1)}%`
        );
      }
    }

    // Analyze user feedback
    if (status.userFeedback.enabled) {
      if (status.userFeedback.averageRating >= 4) {
        improvements.push(
          `High user satisfaction: ${status.userFeedback.averageRating.toFixed(1)}/5 average`
        );
      } else if (status.userFeedback.averageRating < 3) {
        areasToImprove.push(
          `User satisfaction below average: ${status.userFeedback.averageRating.toFixed(1)}/5`
        );
        recommendations.push('Review user feedback for common complaints');
      }

      if (status.userFeedback.trendDirection === 'improving') {
        improvements.push('User satisfaction trend is improving');
      } else if (status.userFeedback.trendDirection === 'declining') {
        areasToImprove.push('User satisfaction trend is declining');
        recommendations.push('Analyze recent corrections for patterns');
      }
    }

    // Analyze tool practice
    if (status.toolPractice.enabled) {
      if (status.toolPractice.overallProficiency >= 0.8) {
        improvements.push(
          `High tool proficiency: ${(status.toolPractice.overallProficiency * 100).toFixed(0)}%`
        );
      } else {
        areasToImprove.push(
          `Tool proficiency needs work: ${(status.toolPractice.overallProficiency * 100).toFixed(0)}%`
        );
        recommendations.push('Schedule more practice sessions');
      }
    }

    // Generate summary
    const summaryParts: string[] = [];
    if (improvements.length > 0) {
      summaryParts.push(`${improvements.length} areas of strength identified`);
    }
    if (areasToImprove.length > 0) {
      summaryParts.push(`${areasToImprove.length} areas need attention`);
    }

    return {
      summary: summaryParts.join('. ') || 'No learning data yet',
      improvements,
      areasToImprove,
      recommendations,
      confidence: improvements.length > 0 ? 0.7 : 0.3,
    };
  }

  // ============================================
  // Self-Refine Delegation
  // ============================================

  /**
   * Refine an output using the self-refine loop
   */
  async refine(
    task: string,
    output: string,
    config?: Partial<RefineConfig>
  ): Promise<RefineResult> {
    const service = getSelfRefineService(
      this.userId,
      this.widgetId,
      this.config.aiProvider
    );
    return service.refine(task, output, config);
  }

  /**
   * Get learned patterns from refinement
   */
  async getRefinementPatterns(domain?: string): Promise<LearnedPattern[]> {
    const service = getSelfRefineService(
      this.userId,
      this.widgetId,
      this.config.aiProvider
    );
    return service.getRelevantPatterns('', domain || 'general');
  }

  // ============================================
  // User Feedback Delegation
  // ============================================

  /**
   * Submit user feedback
   */
  async submitFeedback(input: SubmitFeedbackInput): Promise<string> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.submitFeedback(input);
  }

  /**
   * Submit a quick rating
   */
  async submitRating(
    taskDescription: string,
    aiOutput: string,
    rating: 1 | 2 | 3 | 4 | 5
  ): Promise<string> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.submitRating(taskDescription, aiOutput, rating);
  }

  /**
   * Submit a correction
   */
  async submitCorrection(
    taskDescription: string,
    aiOutput: string,
    original: string,
    corrected: string
  ): Promise<string> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.submitCorrection(taskDescription, aiOutput, original, corrected);
  }

  /**
   * Get feedback trends
   */
  async getFeedbackTrends(timeRange?: { start: Date; end: Date }): Promise<FeedbackTrends> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.analyzeFeedbackTrends(undefined, timeRange);
  }

  /**
   * Get weak areas
   */
  async getWeakAreas(): Promise<WeakArea[]> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.identifyWeakAreas();
  }

  /**
   * Get improvement insights
   */
  async getImprovementInsights(): Promise<ImprovementInsight[]> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.extractImprovementInsights();
  }

  /**
   * Get preference patterns
   */
  async getPreferencePatterns(domain: string): Promise<PreferencePattern[]> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.getPreferencePatterns(domain);
  }

  /**
   * Get feedback history
   */
  async getFeedbackHistory(limit?: number): Promise<FeedbackHistoryEntry[]> {
    const service = getUserFeedbackService(this.userId, this.widgetId);
    return service.getFeedbackHistory(limit);
  }

  // ============================================
  // Tool Practice Delegation
  // ============================================

  /**
   * Start a practice session
   */
  async startPractice(toolId: string, difficulty?: number): Promise<string> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    const session = await service.startSession(toolId, difficulty);
    return session.id;
  }

  /**
   * Complete a practice session
   */
  async completePractice(sessionId: string, results: SessionResults): Promise<void> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    return service.completeSession(sessionId, results);
  }

  /**
   * Generate a practice scenario
   */
  async generateScenario(toolId: string, difficulty?: number): Promise<PracticeScenario> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    const actualDifficulty = difficulty ?? await service.getDifficultyForTool(toolId);
    return service.generateScenario(toolId, actualDifficulty);
  }

  /**
   * Validate a scenario result
   */
  async validateScenario(scenario: PracticeScenario, result: unknown): Promise<boolean> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    return service.validateScenarioResult(scenario, result);
  }

  /**
   * Get tool proficiency
   */
  async getToolProficiency(toolId: string): Promise<ToolProficiency> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    return service.getToolProficiency(toolId);
  }

  /**
   * Get all skill gaps
   */
  async getSkillGaps(): Promise<SkillGap[]> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    return service.getSkillGaps();
  }

  /**
   * Get practice recommendations
   */
  async getPracticeRecommendations(): Promise<PracticeRecommendation[]> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    return service.getRecommendedPractice();
  }

  /**
   * Get tool strategies
   */
  async getToolStrategies(toolId: string): Promise<LearnedStrategy[]> {
    const service = getToolPracticeService(this.userId, this.widgetId);
    return service.getStrategies(toolId);
  }

  // ============================================
  // Learning Cycle Events
  // ============================================

  /**
   * Run a full learning cycle
   */
  async runLearningCycle(): Promise<void> {
    const sessionId = crypto.randomUUID();
    const enabledSystems: string[] = [];

    if (this.config.enableSelfRefine) enabledSystems.push('self-refine');
    if (this.config.enableUserFeedback) enabledSystems.push('user-feedback');
    if (this.config.enableToolPractice) enabledSystems.push('tool-practice');

    eventBus.emitSimple('ai:learning:cycle:start', {
      sessionId,
      widgetId: this.widgetId,
      enabledSystems,
      timestamp: Date.now(),
    } as LearningCycleStartEvent);

    const improvements: string[] = [];
    let patternsLearned = 0;

    // Learn from user feedback
    if (this.config.enableUserFeedback) {
      const feedbackService = getUserFeedbackService(this.userId, this.widgetId);

      // Learn from corrections
      const correctionPatterns = await feedbackService.learnFromCorrections();
      patternsLearned += correctionPatterns.length;
      if (correctionPatterns.length > 0) {
        improvements.push(`Learned ${correctionPatterns.length} correction patterns`);
      }

      // Learn from ratings
      const preferencePatterns = await feedbackService.learnFromRatings();
      patternsLearned += preferencePatterns.length;
      if (preferencePatterns.length > 0) {
        improvements.push(`Learned ${preferencePatterns.length} preference patterns`);
      }
    }

    eventBus.emitSimple('ai:learning:cycle:complete', {
      sessionId,
      widgetId: this.widgetId,
      improvements,
      patternsLearned,
      timestamp: Date.now(),
    } as LearningCycleCompleteEvent);
  }

  // ============================================
  // Configuration
  // ============================================

  /**
   * Update configuration
   */
  updateConfig(config: Partial<UnifiedLearningConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): UnifiedLearningConfig {
    return { ...this.config };
  }
}

// ============================================
// Factory
// ============================================

const orchestratorCache = new Map<string, AILearningOrchestrator>();

/**
 * Get or create an AI Learning Orchestrator instance
 */
export function getAILearningOrchestrator(
  userId: string,
  widgetId: string,
  config?: Partial<UnifiedLearningConfig>
): AILearningOrchestrator {
  const cacheKey = `${userId}:${widgetId}`;

  if (!orchestratorCache.has(cacheKey)) {
    orchestratorCache.set(
      cacheKey,
      new AILearningOrchestrator(userId, widgetId, config)
    );
  }

  const orchestrator = orchestratorCache.get(cacheKey)!;

  // Update config if provided
  if (config) {
    orchestrator.updateConfig(config);
  }

  return orchestrator;
}

/**
 * Clear all cached orchestrators (for testing)
 */
export function clearAILearningOrchestrators(): void {
  orchestratorCache.clear();
}

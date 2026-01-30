/**
 * Tool Practice Service
 *
 * Manages AI tool practice sessions, proficiency tracking,
 * and strategy learning for building AI widget competency.
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { eventBus } from '../../runtime/EventBus';
import type { PracticeSession } from '../../types/ai-memory';
import type {
  PracticeScenario,
  SessionResults,
  StrategyStep,
  ToolProficiency,
  SkillGap,
  PracticeRecommendation,
  Sandbox,
  SandboxExecutionResult,
  LearnedStrategy,
  PracticeSessionRow,
  CreateScenarioOptions,
  ValidateScenarioOptions,
  DIFFICULTY_LEVELS,
  PROFICIENCY_THRESHOLDS,
  DEFAULT_PROFICIENCY_TARGET,
  REFRESH_THRESHOLD_DAYS,
  MIN_SCENARIOS_FOR_PROFICIENCY,
} from '../../types/ai-learning';

// ============================================
// Constants
// ============================================

const DIFFICULTY_LEVELS_VALUES = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
  EXPERT: 4,
  MASTER: 5,
} as const;

const PROFICIENCY_THRESHOLDS_VALUES = {
  NOVICE: 0.2,
  BEGINNER: 0.4,
  INTERMEDIATE: 0.6,
  ADVANCED: 0.8,
  EXPERT: 0.95,
} as const;

const DEFAULT_PROFICIENCY_TARGET_VALUE = 0.8;
const REFRESH_THRESHOLD_DAYS_VALUE = 14;
const MIN_SCENARIOS_FOR_PROFICIENCY_VALUE = 5;

// ============================================
// In-memory stores for local dev mode
// ============================================

interface LocalStore {
  sessions: Map<string, PracticeSession>;
  proficiencies: Map<string, ToolProficiency>;
  strategies: Map<string, LearnedStrategy[]>;
  sandboxes: Map<string, Sandbox>;
}

const localStore: LocalStore = {
  sessions: new Map(),
  proficiencies: new Map(),
  strategies: new Map(),
  sandboxes: new Map(),
};

// ============================================
// Tool Practice Service Class
// ============================================

export class ToolPracticeService {
  private userId: string;
  private widgetId: string;

  constructor(userId: string, widgetId: string) {
    this.userId = userId;
    this.widgetId = widgetId;
  }

  // ============================================
  // Session Management
  // ============================================

  /**
   * Start a new practice session for a tool
   */
  async startSession(toolId: string, difficulty?: number): Promise<PracticeSession> {
    const actualDifficulty = difficulty ?? await this.getDifficultyForTool(toolId);

    const session: PracticeSession = {
      id: `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      toolId,
      difficultyLevel: actualDifficulty,
      scenariosAttempted: 0,
      scenariosPassed: 0,
      strategiesLearned: [],
      startedAt: new Date(),
    };

    if (isLocalDevMode || !supabaseClient) {
      localStore.sessions.set(session.id, session);
    } else {
      const { data, error } = await supabaseClient
        .from('ai_practice_sessions')
        .insert({
          user_id: this.userId,
          widget_id: this.widgetId,
          tool_id: toolId,
          difficulty_level: actualDifficulty,
          scenarios_attempted: 0,
          scenarios_passed: 0,
          strategies_learned: [],
          started_at: session.startedAt.toISOString(),
        })
        .select('id')
        .single();

      if (error) {
        throw new Error(`Failed to start practice session: ${error.message}`);
      }

      session.id = data.id;
    }

    // Emit event
    eventBus.emitSimple('ai:practice:start', {
      sessionId: session.id,
      toolId,
      difficulty: actualDifficulty,
    });

    return session;
  }

  /**
   * Complete a practice session with results
   */
  async completeSession(sessionId: string, results: SessionResults): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      const session = localStore.sessions.get(sessionId);
      if (session) {
        session.scenariosAttempted = results.scenariosAttempted;
        session.scenariosPassed = results.scenariosPassed;
        session.strategiesLearned = results.strategiesLearned;
        session.completedAt = new Date();
        localStore.sessions.set(sessionId, session);

        // Update proficiency
        await this.updateProficiency(
          session.toolId,
          results.scenariosPassed > 0,
          session.difficultyLevel
        );
      }
    } else {
      // Get session to find toolId
      const { data: sessionData, error: fetchError } = await supabaseClient
        .from('ai_practice_sessions')
        .select('tool_id, difficulty_level')
        .eq('id', sessionId)
        .eq('user_id', this.userId)
        .single();

      if (fetchError) {
        throw new Error(`Failed to fetch session: ${fetchError.message}`);
      }

      const { error } = await supabaseClient
        .from('ai_practice_sessions')
        .update({
          scenarios_attempted: results.scenariosAttempted,
          scenarios_passed: results.scenariosPassed,
          strategies_learned: results.strategiesLearned,
          completed_at: new Date().toISOString(),
        })
        .eq('id', sessionId)
        .eq('user_id', this.userId);

      if (error) {
        throw new Error(`Failed to complete session: ${error.message}`);
      }

      // Update proficiency based on results
      const successRate = results.scenariosAttempted > 0
        ? results.scenariosPassed / results.scenariosAttempted
        : 0;

      await this.updateProficiency(
        sessionData.tool_id,
        successRate >= 0.5,
        sessionData.difficulty_level
      );
    }

    // Get current proficiency for event
    const session = isLocalDevMode || !supabaseClient
      ? localStore.sessions.get(sessionId)
      : null;
    const toolId = session?.toolId ?? sessionId;
    const proficiency = await this.getToolProficiency(toolId);

    // Emit completion event
    eventBus.emitSimple('ai:practice:complete', {
      sessionId,
      toolId,
      results,
      newProficiency: proficiency.proficiencyScore,
    });
  }

  /**
   * Get the currently active session for a tool
   */
  async getActiveSession(toolId: string): Promise<PracticeSession | null> {
    if (isLocalDevMode || !supabaseClient) {
      const sessions = Array.from(localStore.sessions.values());
      for (const session of sessions) {
        if (session.toolId === toolId && !session.completedAt) {
          return session;
        }
      }
      return null;
    }

    const { data, error } = await supabaseClient
      .from('ai_practice_sessions')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .eq('tool_id', toolId)
      .is('completed_at', null)
      .order('started_at', { ascending: false })
      .limit(1)
      .single();

    if (error || !data) {
      return null;
    }

    return this.rowToSession(data);
  }

  /**
   * Get session history for a tool
   */
  async getSessionHistory(toolId: string, limit: number = 10): Promise<PracticeSession[]> {
    if (isLocalDevMode || !supabaseClient) {
      const sessions = Array.from(localStore.sessions.values())
        .filter(s => s.toolId === toolId)
        .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime())
        .slice(0, limit);
      return sessions;
    }

    const { data, error } = await supabaseClient
      .from('ai_practice_sessions')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .eq('tool_id', toolId)
      .order('started_at', { ascending: false })
      .limit(limit);

    if (error) {
      throw new Error(`Failed to fetch session history: ${error.message}`);
    }

    return (data || []).map(row => this.rowToSession(row));
  }

  // ============================================
  // Scenario Generation
  // ============================================

  /**
   * Generate a practice scenario for a tool
   */
  async generateScenario(toolId: string, difficulty: number): Promise<PracticeScenario> {
    const scenario: PracticeScenario = {
      id: `scenario_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      toolId,
      difficulty,
      description: this.getScenarioDescription(toolId, difficulty),
      inputs: this.generateScenarioInputs(toolId, difficulty),
      expectedOutput: this.generateExpectedOutput(toolId, difficulty),
      hints: this.generateHints(toolId, difficulty),
      timeLimit: this.getTimeLimit(difficulty),
    };

    // Emit scenario event
    eventBus.emitSimple('ai:practice:scenario', {
      sessionId: null,
      scenario,
      attemptNumber: 1,
    });

    return scenario;
  }

  /**
   * Validate the result of a scenario attempt
   */
  validateScenarioResult(
    scenario: PracticeScenario,
    result: unknown,
    options: ValidateScenarioOptions = {}
  ): boolean {
    const { strict = false, tolerancePercent = 10 } = options;

    if (strict) {
      return JSON.stringify(result) === JSON.stringify(scenario.expectedOutput);
    }

    // Flexible validation for different types
    if (typeof scenario.expectedOutput === 'number' && typeof result === 'number') {
      const tolerance = scenario.expectedOutput * (tolerancePercent / 100);
      return Math.abs(result - scenario.expectedOutput) <= tolerance;
    }

    if (typeof scenario.expectedOutput === 'string' && typeof result === 'string') {
      return result.toLowerCase().includes(scenario.expectedOutput.toLowerCase());
    }

    if (typeof scenario.expectedOutput === 'boolean') {
      return result === scenario.expectedOutput;
    }

    if (Array.isArray(scenario.expectedOutput) && Array.isArray(result)) {
      if (scenario.expectedOutput.length !== result.length) return false;
      return scenario.expectedOutput.every((item, idx) => {
        if (typeof item === 'object') {
          return JSON.stringify(item) === JSON.stringify(result[idx]);
        }
        return item === result[idx];
      });
    }

    // Object comparison
    if (typeof scenario.expectedOutput === 'object' && typeof result === 'object') {
      return JSON.stringify(scenario.expectedOutput) === JSON.stringify(result);
    }

    return result === scenario.expectedOutput;
  }

  /**
   * Calculate appropriate difficulty based on history
   */
  async getDifficultyForTool(toolId: string): Promise<number> {
    const proficiency = await this.getToolProficiency(toolId);

    // Start at beginner for new tools
    if (proficiency.totalAttempts < MIN_SCENARIOS_FOR_PROFICIENCY_VALUE) {
      return DIFFICULTY_LEVELS_VALUES.BEGINNER;
    }

    // Map proficiency to difficulty
    if (proficiency.proficiencyScore < PROFICIENCY_THRESHOLDS_VALUES.BEGINNER) {
      return DIFFICULTY_LEVELS_VALUES.BEGINNER;
    } else if (proficiency.proficiencyScore < PROFICIENCY_THRESHOLDS_VALUES.INTERMEDIATE) {
      return DIFFICULTY_LEVELS_VALUES.INTERMEDIATE;
    } else if (proficiency.proficiencyScore < PROFICIENCY_THRESHOLDS_VALUES.ADVANCED) {
      return DIFFICULTY_LEVELS_VALUES.ADVANCED;
    } else if (proficiency.proficiencyScore < PROFICIENCY_THRESHOLDS_VALUES.EXPERT) {
      return DIFFICULTY_LEVELS_VALUES.EXPERT;
    }

    return DIFFICULTY_LEVELS_VALUES.MASTER;
  }

  // ============================================
  // Skill Tracking
  // ============================================

  /**
   * Get proficiency score for a tool (0-1)
   */
  async getToolProficiency(toolId: string): Promise<ToolProficiency> {
    if (isLocalDevMode || !supabaseClient) {
      const existing = localStore.proficiencies.get(toolId);
      if (existing) return existing;

      // Return default proficiency
      return {
        toolId,
        proficiencyScore: 0,
        totalAttempts: 0,
        successRate: 0,
        currentDifficulty: DIFFICULTY_LEVELS_VALUES.BEGINNER,
        strategiesKnown: 0,
      };
    }

    // Calculate proficiency from session history
    const { data, error } = await supabaseClient
      .from('ai_practice_sessions')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .eq('tool_id', toolId)
      .not('completed_at', 'is', null);

    if (error) {
      throw new Error(`Failed to get proficiency: ${error.message}`);
    }

    if (!data || data.length === 0) {
      return {
        toolId,
        proficiencyScore: 0,
        totalAttempts: 0,
        successRate: 0,
        currentDifficulty: DIFFICULTY_LEVELS_VALUES.BEGINNER,
        strategiesKnown: 0,
      };
    }

    const totalAttempts = data.reduce((sum, s) => sum + s.scenarios_attempted, 0);
    const totalPassed = data.reduce((sum, s) => sum + s.scenarios_passed, 0);
    const successRate = totalAttempts > 0 ? totalPassed / totalAttempts : 0;

    // Calculate proficiency with recency weighting
    const proficiencyScore = this.calculateWeightedProficiency(data);

    // Count unique strategies
    const allStrategies = new Set<string>();
    data.forEach(s => s.strategies_learned?.forEach((str: string) => allStrategies.add(str)));

    // Get most recent session for last practiced date
    const sortedSessions = data.sort(
      (a, b) => new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime()
    );
    const lastSession = sortedSessions[0];

    return {
      toolId,
      proficiencyScore,
      totalAttempts,
      successRate,
      lastPracticedAt: lastSession ? new Date(lastSession.completed_at) : undefined,
      currentDifficulty: lastSession?.difficulty_level ?? DIFFICULTY_LEVELS_VALUES.BEGINNER,
      strategiesKnown: allStrategies.size,
    };
  }

  /**
   * Update proficiency after practice
   */
  async updateProficiency(
    toolId: string,
    success: boolean,
    difficulty: number
  ): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      const existing = localStore.proficiencies.get(toolId) || {
        toolId,
        proficiencyScore: 0,
        totalAttempts: 0,
        successRate: 0,
        currentDifficulty: DIFFICULTY_LEVELS_VALUES.BEGINNER,
        strategiesKnown: 0,
      };

      existing.totalAttempts += 1;
      const successCount = Math.round(existing.successRate * (existing.totalAttempts - 1)) +
        (success ? 1 : 0);
      existing.successRate = successCount / existing.totalAttempts;

      // Update proficiency score with difficulty weighting
      const difficultyMultiplier = difficulty / DIFFICULTY_LEVELS_VALUES.MASTER;
      const baseChange = success ? 0.05 : -0.03;
      const adjustedChange = baseChange * difficultyMultiplier;

      existing.proficiencyScore = Math.max(
        0,
        Math.min(1, existing.proficiencyScore + adjustedChange)
      );
      existing.currentDifficulty = difficulty;
      existing.lastPracticedAt = new Date();

      localStore.proficiencies.set(toolId, existing);
      return;
    }

    // In production, proficiency is calculated from session history
    // This method triggers recalculation on next getToolProficiency call
  }

  /**
   * Get tools that need more practice
   */
  async getSkillGaps(): Promise<SkillGap[]> {
    const gaps: SkillGap[] = [];
    const knownTools = await this.getKnownTools();

    for (const toolId of knownTools) {
      const proficiency = await this.getToolProficiency(toolId);
      const gap = DEFAULT_PROFICIENCY_TARGET_VALUE - proficiency.proficiencyScore;

      if (gap > 0.1) {
        gaps.push({
          toolId,
          currentProficiency: proficiency.proficiencyScore,
          targetProficiency: DEFAULT_PROFICIENCY_TARGET_VALUE,
          gap,
          recommendedPractice: this.getRecommendedPracticeDescription(toolId, proficiency),
        });
      }
    }

    // Sort by largest gap first
    return gaps.sort((a, b) => b.gap - a.gap);
  }

  /**
   * Get recommended tools to practice next
   */
  async getRecommendedPractice(): Promise<PracticeRecommendation[]> {
    const recommendations: PracticeRecommendation[] = [];
    const knownTools = await this.getKnownTools();

    for (const toolId of knownTools) {
      const proficiency = await this.getToolProficiency(toolId);

      // Check for low proficiency
      if (proficiency.proficiencyScore < PROFICIENCY_THRESHOLDS_VALUES.INTERMEDIATE) {
        recommendations.push({
          toolId,
          reason: proficiency.totalAttempts === 0 ? 'new_tool' : 'low_proficiency',
          suggestedDifficulty: await this.getDifficultyForTool(toolId),
          estimatedScenarios: this.estimateScenariosNeeded(proficiency),
        });
        continue;
      }

      // Check for staleness
      if (proficiency.lastPracticedAt) {
        const daysSincePractice = Math.floor(
          (Date.now() - proficiency.lastPracticedAt.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (daysSincePractice > REFRESH_THRESHOLD_DAYS_VALUE) {
          recommendations.push({
            toolId,
            reason: 'needs_refresh',
            suggestedDifficulty: Math.max(
              DIFFICULTY_LEVELS_VALUES.BEGINNER,
              proficiency.currentDifficulty - 1
            ),
            estimatedScenarios: 3,
          });
          continue;
        }
      }

      // Check for skill gap
      if (proficiency.proficiencyScore < DEFAULT_PROFICIENCY_TARGET_VALUE) {
        recommendations.push({
          toolId,
          reason: 'skill_gap',
          suggestedDifficulty: await this.getDifficultyForTool(toolId),
          estimatedScenarios: this.estimateScenariosNeeded(proficiency),
        });
      }
    }

    // Sort by priority: new_tool > low_proficiency > skill_gap > needs_refresh
    const priority: Record<string, number> = {
      new_tool: 4,
      low_proficiency: 3,
      skill_gap: 2,
      needs_refresh: 1,
    };

    return recommendations.sort((a, b) => priority[b.reason] - priority[a.reason]);
  }

  // ============================================
  // Strategy Learning
  // ============================================

  /**
   * Record a successful strategy
   */
  async recordStrategy(
    toolId: string,
    scenario: PracticeScenario,
    steps: StrategyStep[]
  ): Promise<string> {
    const strategy: LearnedStrategy = {
      id: `strategy_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      toolId,
      scenarioType: this.getScenarioType(scenario),
      steps,
      successCount: 1,
      createdAt: new Date(),
    };

    if (isLocalDevMode || !supabaseClient) {
      const existing = localStore.strategies.get(toolId) || [];
      existing.push(strategy);
      localStore.strategies.set(toolId, existing);
    } else {
      // Store in ai_learning_records table
      const { data, error } = await supabaseClient
        .from('ai_learning_records')
        .insert({
          user_id: this.userId,
          widget_id: this.widgetId,
          learning_type: 'tool_practice',
          task_domain: toolId,
          pattern_type: 'strategy',
          pattern_content: {
            scenarioType: strategy.scenarioType,
            steps: strategy.steps,
          },
          success_count: 1,
          confidence: 0.6,
        })
        .select('id')
        .single();

      if (error) {
        throw new Error(`Failed to record strategy: ${error.message}`);
      }

      strategy.id = data.id;
    }

    // Emit strategy learned event
    eventBus.emitSimple('ai:practice:strategy:learned', {
      toolId,
      strategyId: strategy.id,
      scenarioType: strategy.scenarioType,
    });

    return strategy.id;
  }

  /**
   * Get learned strategies for a tool
   */
  async getStrategies(toolId: string): Promise<LearnedStrategy[]> {
    if (isLocalDevMode || !supabaseClient) {
      return localStore.strategies.get(toolId) || [];
    }

    const { data, error } = await supabaseClient
      .from('ai_learning_records')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .eq('task_domain', toolId)
      .eq('pattern_type', 'strategy')
      .eq('learning_type', 'tool_practice');

    if (error) {
      throw new Error(`Failed to get strategies: ${error.message}`);
    }

    return (data || []).map(row => ({
      id: row.id,
      toolId: row.task_domain,
      scenarioType: row.pattern_content.scenarioType,
      steps: row.pattern_content.steps,
      successCount: row.success_count,
      lastUsedAt: row.last_used_at ? new Date(row.last_used_at) : undefined,
      createdAt: new Date(row.created_at),
    }));
  }

  /**
   * Apply the best matching strategy to a scenario
   */
  async applyStrategy(
    toolId: string,
    scenario: PracticeScenario
  ): Promise<StrategyStep[] | null> {
    const strategies = await this.getStrategies(toolId);
    const scenarioType = this.getScenarioType(scenario);

    // Find matching strategy
    const matchingStrategies = strategies.filter(s => s.scenarioType === scenarioType);

    if (matchingStrategies.length === 0) {
      return null;
    }

    // Return strategy with highest success count
    const bestStrategy = matchingStrategies.reduce((best, current) =>
      current.successCount > best.successCount ? current : best
    );

    // Update last used timestamp
    if (!isLocalDevMode && supabaseClient) {
      await supabaseClient
        .from('ai_learning_records')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', bestStrategy.id);
    }

    return bestStrategy.steps;
  }

  // ============================================
  // Sandbox Execution
  // ============================================

  /**
   * Create an isolated sandbox for safe execution
   */
  createSandbox(toolId: string): Sandbox {
    const sandbox: Sandbox = {
      id: `sandbox_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      toolId,
      createdAt: new Date(),
      state: 'active',
      context: {},
    };

    localStore.sandboxes.set(sandbox.id, sandbox);
    return sandbox;
  }

  /**
   * Execute code safely within a sandbox
   */
  async executeSafe(sandbox: Sandbox, code: string): Promise<SandboxExecutionResult> {
    const startTime = Date.now();

    try {
      // Validate sandbox exists and is active
      const currentSandbox = localStore.sandboxes.get(sandbox.id);
      if (!currentSandbox || currentSandbox.state !== 'active') {
        return {
          success: false,
          error: 'Sandbox not found or not active',
          duration: Date.now() - startTime,
        };
      }

      // Create a safe execution context
      const safeContext = this.createSafeContext(sandbox.context);

      // Execute the code with timeout
      const result = await this.executeWithTimeout(code, safeContext, 5000);

      return {
        success: true,
        result,
        duration: Date.now() - startTime,
      };
    } catch (error) {
      const sandboxEntry = localStore.sandboxes.get(sandbox.id);
      if (sandboxEntry) {
        sandboxEntry.state = 'error';
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown execution error',
        duration: Date.now() - startTime,
      };
    }
  }

  /**
   * Clean up sandbox resources
   */
  cleanupSandbox(sandboxId: string): void {
    const sandbox = localStore.sandboxes.get(sandboxId);
    if (sandbox) {
      sandbox.state = 'completed';
      localStore.sandboxes.delete(sandboxId);
    }
  }

  // ============================================
  // Private Helpers
  // ============================================

  private rowToSession(row: PracticeSessionRow): PracticeSession {
    return {
      id: row.id,
      toolId: row.tool_id,
      difficultyLevel: row.difficulty_level,
      scenariosAttempted: row.scenarios_attempted,
      scenariosPassed: row.scenarios_passed,
      strategiesLearned: row.strategies_learned || [],
      startedAt: new Date(row.started_at),
      completedAt: row.completed_at ? new Date(row.completed_at) : undefined,
    };
  }

  private calculateWeightedProficiency(sessions: PracticeSessionRow[]): number {
    if (sessions.length === 0) return 0;

    // Sort by date, most recent first
    const sorted = sessions.sort(
      (a, b) => new Date(b.completed_at || 0).getTime() - new Date(a.completed_at || 0).getTime()
    );

    let weightedSum = 0;
    let weightSum = 0;

    sorted.forEach((session, index) => {
      // Exponential decay for older sessions
      const weight = Math.pow(0.8, index);
      const sessionRate = session.scenarios_attempted > 0
        ? session.scenarios_passed / session.scenarios_attempted
        : 0;

      // Factor in difficulty
      const difficultyBonus = session.difficulty_level / DIFFICULTY_LEVELS_VALUES.MASTER;
      const adjustedRate = sessionRate * (0.7 + 0.3 * difficultyBonus);

      weightedSum += adjustedRate * weight;
      weightSum += weight;
    });

    return weightSum > 0 ? weightedSum / weightSum : 0;
  }

  private async getKnownTools(): Promise<string[]> {
    if (isLocalDevMode || !supabaseClient) {
      const tools = new Set<string>();
      localStore.sessions.forEach(s => tools.add(s.toolId));
      localStore.proficiencies.forEach(p => tools.add(p.toolId));
      return Array.from(tools);
    }

    const { data, error } = await supabaseClient
      .from('ai_practice_sessions')
      .select('tool_id')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId);

    if (error) {
      return [];
    }

    return Array.from(new Set((data || []).map(row => row.tool_id)));
  }

  private getRecommendedPracticeDescription(
    toolId: string,
    proficiency: ToolProficiency
  ): string {
    if (proficiency.totalAttempts === 0) {
      return `Start practicing ${toolId} with beginner scenarios`;
    }

    if (proficiency.proficiencyScore < PROFICIENCY_THRESHOLDS_VALUES.BEGINNER) {
      return `Focus on basic ${toolId} operations with guided hints`;
    }

    if (proficiency.proficiencyScore < PROFICIENCY_THRESHOLDS_VALUES.INTERMEDIATE) {
      return `Practice ${toolId} with intermediate complexity scenarios`;
    }

    return `Challenge yourself with advanced ${toolId} scenarios`;
  }

  private estimateScenariosNeeded(proficiency: ToolProficiency): number {
    const gap = DEFAULT_PROFICIENCY_TARGET_VALUE - proficiency.proficiencyScore;
    // Estimate ~5 scenarios per 0.1 proficiency gain
    return Math.ceil(gap * 50);
  }

  private getScenarioDescription(toolId: string, difficulty: number): string {
    const descriptions: Record<number, string> = {
      1: `Basic ${toolId} operation with guided steps`,
      2: `Intermediate ${toolId} task with some complexity`,
      3: `Advanced ${toolId} scenario requiring multiple steps`,
      4: `Expert ${toolId} challenge with edge cases`,
      5: `Master-level ${toolId} problem with constraints`,
    };
    return descriptions[difficulty] || descriptions[1];
  }

  private generateScenarioInputs(
    toolId: string,
    difficulty: number
  ): Record<string, unknown> {
    // Generate appropriate inputs based on tool and difficulty
    return {
      toolId,
      difficulty,
      timestamp: Date.now(),
      params: {},
    };
  }

  private generateExpectedOutput(toolId: string, difficulty: number): unknown {
    // Placeholder - in real implementation, this would be tool-specific
    return {
      success: true,
      toolId,
      difficulty,
    };
  }

  private generateHints(toolId: string, difficulty: number): string[] {
    const hintCount = Math.max(1, DIFFICULTY_LEVELS_VALUES.MASTER - difficulty + 1);
    return Array.from({ length: hintCount }, (_, i) => `Hint ${i + 1} for ${toolId}`);
  }

  private getTimeLimit(difficulty: number): number {
    // Time limit in seconds, scales with difficulty
    const baseTime = 30;
    return baseTime + (difficulty - 1) * 30;
  }

  private getScenarioType(scenario: PracticeScenario): string {
    // Categorize scenario based on its characteristics
    return `${scenario.toolId}_d${scenario.difficulty}`;
  }

  private createSafeContext(context: Record<string, unknown>): Record<string, unknown> {
    // Create a sandboxed context with limited capabilities
    return {
      ...context,
      console: {
        log: (...args: unknown[]) => console.log('[Sandbox]', ...args),
        error: (...args: unknown[]) => console.error('[Sandbox]', ...args),
      },
      Math,
      JSON,
      Date,
      Array,
      Object,
      String,
      Number,
      Boolean,
    };
  }

  private async executeWithTimeout(
    code: string,
    context: Record<string, unknown>,
    timeoutMs: number
  ): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('Execution timeout'));
      }, timeoutMs);

      try {
        // Create a function with the context variables
        const contextKeys = Object.keys(context);
        const contextValues = Object.values(context);

        // Using Function constructor for sandboxed execution
        // Note: In production, consider using a proper sandboxing library
        const fn = new Function(...contextKeys, `'use strict'; return (${code});`);
        const result = fn(...contextValues);

        clearTimeout(timer);
        resolve(result);
      } catch (error) {
        clearTimeout(timer);
        reject(error);
      }
    });
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, ToolPracticeService>();

export function getToolPracticeService(
  userId: string,
  widgetId: string
): ToolPracticeService {
  const cacheKey = `${userId}:${widgetId}`;
  let service = serviceCache.get(cacheKey);

  if (!service) {
    service = new ToolPracticeService(userId, widgetId);
    serviceCache.set(cacheKey, service);
  }

  return service;
}

/**
 * Clear all cached services
 */
export function clearToolPracticeServices(): void {
  serviceCache.clear();
}

/**
 * Clear local store (for testing)
 */
export function clearLocalStore(): void {
  localStore.sessions.clear();
  localStore.proficiencies.clear();
  localStore.strategies.clear();
  localStore.sandboxes.clear();
}

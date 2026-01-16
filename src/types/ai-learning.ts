/**
 * AI Learning Type Definitions
 *
 * Types for the AI Learning system including tool practice,
 * proficiency tracking, and strategy learning.
 */

// ============================================
// Practice Scenario Types
// ============================================

export interface PracticeScenario {
  id: string;
  toolId: string;
  difficulty: number;
  description: string;
  inputs: Record<string, unknown>;
  expectedOutput: unknown;
  hints?: string[];
  timeLimit?: number; // seconds
}

export interface SessionResults {
  scenariosAttempted: number;
  scenariosPassed: number;
  strategiesLearned: string[];
  averageTimePerScenario?: number;
}

export interface StrategyStep {
  action: string;
  reasoning: string;
  result?: unknown;
}

// ============================================
// Proficiency Types
// ============================================

export interface ToolProficiency {
  toolId: string;
  proficiencyScore: number; // 0-1
  totalAttempts: number;
  successRate: number;
  lastPracticedAt?: Date;
  currentDifficulty: number;
  strategiesKnown: number;
}

export interface SkillGap {
  toolId: string;
  currentProficiency: number;
  targetProficiency: number;
  gap: number;
  recommendedPractice: string;
}

export interface PracticeRecommendation {
  toolId: string;
  reason: 'low_proficiency' | 'needs_refresh' | 'new_tool' | 'skill_gap';
  suggestedDifficulty: number;
  estimatedScenarios: number;
}

// ============================================
// Sandbox Types
// ============================================

export interface Sandbox {
  id: string;
  toolId: string;
  createdAt: Date;
  state: 'active' | 'completed' | 'error';
  context: Record<string, unknown>;
}

export interface SandboxExecutionResult {
  success: boolean;
  result?: unknown;
  error?: string;
  duration: number; // milliseconds
}

// ============================================
// Strategy Types
// ============================================

export interface LearnedStrategy {
  id: string;
  toolId: string;
  scenarioType: string;
  steps: StrategyStep[];
  successCount: number;
  lastUsedAt?: Date;
  createdAt: Date;
}

// ============================================
// Database Row Types
// ============================================

export interface PracticeSessionRow {
  id: string;
  user_id: string;
  widget_id: string;
  tool_id: string;
  difficulty_level: number;
  scenarios_attempted: number;
  scenarios_passed: number;
  strategies_learned: string[];
  started_at: string;
  completed_at: string | null;
}

export interface ToolProficiencyRow {
  tool_id: string;
  proficiency_score: number;
  total_attempts: number;
  success_rate: number;
  last_practiced_at: string | null;
  current_difficulty: number;
  strategies_known: number;
}

// ============================================
// Event Types
// ============================================

export interface PracticeStartEvent {
  sessionId: string;
  toolId: string;
  difficulty: number;
}

export interface PracticeScenarioEvent {
  sessionId: string;
  scenario: PracticeScenario;
  attemptNumber: number;
}

export interface PracticeCompleteEvent {
  sessionId: string;
  toolId: string;
  results: SessionResults;
  newProficiency: number;
}

export interface StrategyLearnedEvent {
  toolId: string;
  strategyId: string;
  scenarioType: string;
}

// ============================================
// Service Types
// ============================================

export interface CreateScenarioOptions {
  toolId: string;
  difficulty: number;
  scenarioType?: string;
}

export interface ValidateScenarioOptions {
  strict?: boolean;
  tolerancePercent?: number;
}

export interface GetProficiencyOptions {
  includeHistory?: boolean;
  historyLimit?: number;
}

// ============================================
// Constants
// ============================================

export const DIFFICULTY_LEVELS = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
  EXPERT: 4,
  MASTER: 5,
} as const;

export const PROFICIENCY_THRESHOLDS = {
  NOVICE: 0.2,
  BEGINNER: 0.4,
  INTERMEDIATE: 0.6,
  ADVANCED: 0.8,
  EXPERT: 0.95,
} as const;

export const DEFAULT_PROFICIENCY_TARGET = 0.8;
export const REFRESH_THRESHOLD_DAYS = 14; // Days before suggesting refresh
export const MIN_SCENARIOS_FOR_PROFICIENCY = 5;

// ============================================
// Self-Refine Loop Types (Phase 5a)
// ============================================

/**
 * A single step in the refinement process
 */
export interface RefinementStep {
  /** Iteration number (0-indexed) */
  iteration: number;
  /** The output at this iteration */
  output: string;
  /** Quality score from 0-1 */
  score: number;
  /** Specific critiques identified */
  critique: string[];
  /** Improvements made in this iteration */
  improvements: string[];
  /** Timestamp of this iteration */
  timestamp?: Date;
}

/**
 * Result of a complete refinement process
 */
export interface RefineResult {
  /** The original output before refinement */
  initialOutput: string;
  /** The final refined output */
  finalOutput: string;
  /** All iterations performed */
  iterations: RefinementStep[];
  /** Total number of iterations performed */
  totalIterations: number;
  /** Improvement in score (final - initial) */
  improvementDelta: number;
  /** IDs of patterns that were applied */
  patternsApplied: string[];
  /** Whether the refinement was successful */
  success: boolean;
  /** Reason for stopping (score_threshold, max_iterations, no_improvement) */
  stopReason: 'score_threshold' | 'max_iterations' | 'no_improvement';
}

/**
 * Result of evaluating an output
 */
export interface EvaluationResult {
  /** Overall quality score from 0-1 */
  score: number;
  /** Identified strengths in the output */
  strengths: string[];
  /** Identified weaknesses to address */
  weaknesses: string[];
  /** Specific suggestions for improvement */
  suggestions: string[];
  /** Confidence in this evaluation (0-1) */
  confidence?: number;
}

/**
 * Critique of an output with actionable feedback
 */
export interface CritiqueResult {
  /** Overall assessment */
  summary: string;
  /** Specific issues identified */
  issues: CritiqueIssue[];
  /** Priority order for addressing issues */
  priorityOrder: string[];
}

/**
 * A single issue identified in a critique
 */
export interface CritiqueIssue {
  /** Unique identifier for the issue */
  id: string;
  /** Category of the issue */
  category: 'accuracy' | 'clarity' | 'completeness' | 'style' | 'relevance';
  /** Description of the issue */
  description: string;
  /** Severity from 1-5 (5 being most severe) */
  severity: number;
  /** Suggested fix */
  suggestion?: string;
  /** Location in the output (if applicable) */
  location?: string;
}

/**
 * Configuration for the refinement process
 */
export interface RefineConfig {
  /** Maximum number of refinement iterations */
  maxIterations: number;
  /** Score threshold to stop refinement (considered "good enough") */
  scoreThreshold: number;
  /** Minimum improvement required to continue */
  minImprovement: number;
  /** Whether to apply learned patterns */
  applyPatterns: boolean;
  /** Whether to learn new patterns from this refinement */
  learnPatterns: boolean;
  /** Domain for pattern matching */
  domain?: string;
  /** Custom evaluation criteria */
  evaluationCriteria?: string[];
}

/**
 * Default configuration values for refinement
 */
export const DEFAULT_REFINE_CONFIG: RefineConfig = {
  maxIterations: 3,
  scoreThreshold: 0.85,
  minImprovement: 0.05,
  applyPatterns: true,
  learnPatterns: true,
};

// ============================================
// Self-Refine Event Types
// ============================================

/**
 * Event emitted when refinement starts
 */
export interface RefineStartEvent {
  /** Unique refinement session ID */
  sessionId: string;
  /** The task being refined */
  task: string;
  /** Configuration used */
  config: RefineConfig;
  /** Timestamp */
  timestamp: number;
}

/**
 * Event emitted after each iteration
 */
export interface RefineIterationEvent {
  /** Refinement session ID */
  sessionId: string;
  /** The iteration step */
  step: RefinementStep;
  /** Whether more iterations will follow */
  continuing: boolean;
  /** Timestamp */
  timestamp: number;
}

/**
 * Event emitted when refinement completes
 */
export interface RefineCompleteEvent {
  /** Refinement session ID */
  sessionId: string;
  /** The final result */
  result: RefineResult;
  /** Patterns learned (if any) */
  patternsLearned: string[];
  /** Timestamp */
  timestamp: number;
}

// ============================================
// AI Learning Record Types
// ============================================

/**
 * Row type for ai_learning_records table
 */
export interface AILearningRecordRow {
  id: string;
  user_id: string;
  widget_id: string;
  learning_type: string;
  task_domain: string;
  pattern_type: string;
  pattern_content: Record<string, unknown>;
  success_count: number;
  failure_count: number;
  confidence: number;
  created_at: string;
  last_used_at: string | null;
  embedding: number[] | null;
}

// ============================================
// Type Guards
// ============================================

export function isRefinementStep(obj: unknown): obj is RefinementStep {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'iteration' in obj &&
    'output' in obj &&
    'score' in obj &&
    'critique' in obj &&
    'improvements' in obj
  );
}

export function isEvaluationResult(obj: unknown): obj is EvaluationResult {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'score' in obj &&
    'strengths' in obj &&
    'weaknesses' in obj &&
    'suggestions' in obj
  );
}

export function isRefineResult(obj: unknown): obj is RefineResult {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'initialOutput' in obj &&
    'finalOutput' in obj &&
    'iterations' in obj &&
    'totalIterations' in obj &&
    'improvementDelta' in obj
  );
}

// ============================================
// User Feedback Types (Phase 5b: RLHF-lite)
// ============================================

export interface DateRange {
  start: Date;
  end: Date;
}

export interface FeedbackTrends {
  /** Overall average rating across all feedback */
  averageRating: number;
  /** Distribution of ratings (count per rating level) */
  ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
  /** Direction of trend based on recent vs older feedback */
  trendDirection: 'improving' | 'declining' | 'stable';
  /** Percentage change in average rating over the period */
  changePercent: number;
  /** Start of the analysis period */
  periodStart: Date;
  /** End of the analysis period */
  periodEnd: Date;
}

export interface WeakArea {
  /** The domain or task type with issues */
  domain: string;
  /** Average rating for this domain */
  averageRating: number;
  /** Number of feedback entries for this domain */
  feedbackCount: number;
  /** Extracted common complaints from feedback text */
  commonComplaints: string[];
  /** AI-generated or extracted suggestions for improvement */
  suggestedImprovements: string[];
}

export interface ImprovementInsight {
  /** The pattern or theme identified from corrections */
  pattern: string;
  /** How many times this pattern appeared */
  frequency: number;
  /** Confidence score for this insight (0-1) */
  confidence: number;
  /** Example corrections that demonstrate this pattern */
  examples: Array<{ original: string; corrected: string }>;
}

// ============================================
// Preference Patterns
// ============================================

export interface PreferencePattern {
  /** Unique identifier for this pattern */
  id: string;
  /** The domain this preference applies to */
  domain: string;
  /** Description of what users prefer */
  preferenceDescription: string;
  /** Confidence in this preference (0-1) */
  confidence: number;
  /** Number of feedback entries supporting this pattern */
  supportingFeedbackCount: number;
  /** When this pattern was first identified */
  discoveredAt: Date;
  /** When this pattern was last updated */
  updatedAt: Date;
}

// ============================================
// Learned Pattern Types (from corrections)
// ============================================

export interface CorrectionPattern {
  /** Unique identifier */
  id: string;
  /** Category of correction (tone, accuracy, format, etc.) */
  category: string;
  /** What the AI typically does wrong */
  originalPattern: string;
  /** What users prefer instead */
  preferredPattern: string;
  /** Number of times this correction was made */
  occurrences: number;
  /** Confidence score (0-1) */
  confidence: number;
  /** Example corrections */
  examples: Array<{ original: string; corrected: string; taskContext?: string }>;
}

// ============================================
// Confidence Adjustment
// ============================================

export interface ConfidenceAdjustment {
  /** The domain being adjusted */
  domain: string;
  /** Base confidence level */
  baseConfidence: number;
  /** Adjustment factor based on feedback (-1 to 1) */
  adjustmentFactor: number;
  /** Final adjusted confidence */
  adjustedConfidence: number;
  /** Number of feedback entries used for calculation */
  feedbackCount: number;
  /** Reasoning for the adjustment */
  reason: string;
}

// ============================================
// Feedback History Entry (for UI display)
// ============================================

export interface FeedbackHistoryEntry {
  id: string;
  taskDescription: string;
  aiOutput: string;
  rating: 1 | 2 | 3 | 4 | 5;
  feedbackText?: string;
  corrections?: Array<{ original: string; corrected: string }>;
  createdAt: Date;
  domain?: string;
}

// ============================================
// Feedback Stats Summary
// ============================================

export interface FeedbackStats {
  /** Total number of feedback entries */
  totalFeedback: number;
  /** Average rating across all feedback */
  averageRating: number;
  /** Trends analysis */
  trends: FeedbackTrends | null;
  /** Identified weak areas */
  weakAreas: WeakArea[];
  /** Whether stats are still loading */
  isLoading: boolean;
  /** Any error that occurred */
  error: string | null;
}

// ============================================
// Feedback Database Row Types
// ============================================

export interface AIFeedbackHistoryRow {
  id: string;
  user_id: string;
  widget_id: string;
  task_description: string;
  ai_output: string;
  rating: number;
  feedback_text: string | null;
  corrections: Array<{ original: string; corrected: string }> | null;
  created_at: string;
}

// ============================================
// Feedback Event Payloads
// ============================================

export interface FeedbackSubmittedEvent {
  widgetId: string;
  feedbackId: string;
  rating: number;
  hasCorrections: boolean;
  domain?: string;
}

export interface FeedbackAnalyzedEvent {
  widgetId: string;
  analysisType: 'trends' | 'weakAreas' | 'insights';
  resultCount: number;
}

export interface PatternLearnedEvent {
  widgetId: string;
  patternType: 'correction' | 'preference' | 'rating';
  patternId: string;
  domain: string;
  confidence: number;
}

// ============================================
// Feedback Service Input Types
// ============================================

export interface SubmitFeedbackInput {
  taskDescription: string;
  aiOutput: string;
  rating: 1 | 2 | 3 | 4 | 5;
  feedbackText?: string;
  corrections?: Array<{ original: string; corrected: string }>;
  domain?: string;
}

export interface PromptEnhancement {
  /** The enhanced prompt with feedback-based additions */
  enhancedPrompt: string;
  /** What preferences were applied */
  appliedPreferences: string[];
  /** Confidence in the enhancement */
  confidence: number;
}

// ============================================
// Feedback Type Guards
// ============================================

export function isFeedbackTrends(obj: unknown): obj is FeedbackTrends {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'averageRating' in obj &&
    'ratingDistribution' in obj &&
    'trendDirection' in obj &&
    'changePercent' in obj
  );
}

export function isWeakArea(obj: unknown): obj is WeakArea {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'domain' in obj &&
    'averageRating' in obj &&
    'feedbackCount' in obj &&
    'commonComplaints' in obj
  );
}

export function isImprovementInsight(obj: unknown): obj is ImprovementInsight {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'pattern' in obj &&
    'frequency' in obj &&
    'confidence' in obj &&
    'examples' in obj
  );
}

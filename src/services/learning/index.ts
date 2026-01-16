/**
 * Learning Services
 *
 * Barrel export for AI learning-related services.
 */

// Self-Refine Loop Service
export {
  SelfRefineService,
  getSelfRefineService,
  clearSelfRefineServices,
  resetDefaultAIProvider,
  setDefaultAIProvider,
  type AIProvider,
  type RefineOptions,
} from './SelfRefineService';

// AI Provider Adapter (bridges learning services to full AI provider system)
export {
  createLearningAIProvider,
  getDefaultLearningProvider,
  isLearningAIAvailable,
  createMockLearningProvider,
  createLearningAIProviderWithFallback,
  type AdapterConfig,
  type ProviderType,
} from './AIProviderAdapter';

// User Feedback Service (RLHF-lite)
export {
  UserFeedbackService,
  getUserFeedbackService,
  clearUserFeedbackServices,
} from './UserFeedbackService';

// Tool Practice Service
export {
  ToolPracticeService,
  getToolPracticeService,
  clearToolPracticeServices,
} from './ToolPracticeService';

// AI Learning Orchestrator
export {
  AILearningOrchestrator,
  getAILearningOrchestrator,
  clearAILearningOrchestrators,
  DEFAULT_LEARNING_CONFIG,
  type LearningStatus,
  type LearningInsights,
  type UnifiedLearningConfig,
  type AIGenerationInput,
  type AIGenerationResult,
  type LearningCycleStartEvent,
  type LearningCycleCompleteEvent,
} from './AILearningOrchestrator';

// Re-export types from the types module for convenience
export type {
  // Self-Refine types
  RefinementStep,
  RefineResult,
  EvaluationResult,
  CritiqueResult,
  CritiqueIssue,
  RefineConfig,
  RefineStartEvent,
  RefineIterationEvent,
  RefineCompleteEvent,
  AILearningRecordRow,

  // User Feedback types
  DateRange,
  FeedbackTrends,
  WeakArea,
  ImprovementInsight,
  PreferencePattern,
  CorrectionPattern,
  ConfidenceAdjustment,
  FeedbackHistoryEntry,
  FeedbackStats,
  AIFeedbackHistoryRow,
  FeedbackSubmittedEvent,
  FeedbackAnalyzedEvent,
  PatternLearnedEvent,
  SubmitFeedbackInput,
  PromptEnhancement,

  // Tool Practice types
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
  ToolProficiencyRow,
  PracticeStartEvent,
  PracticeScenarioEvent,
  PracticeCompleteEvent,
  StrategyLearnedEvent,
  CreateScenarioOptions,
  ValidateScenarioOptions,
  GetProficiencyOptions,
} from '../../types/ai-learning';

export {
  DEFAULT_REFINE_CONFIG,
  DIFFICULTY_LEVELS,
  PROFICIENCY_THRESHOLDS,
  DEFAULT_PROFICIENCY_TARGET,
  REFRESH_THRESHOLD_DAYS,
  MIN_SCENARIOS_FOR_PROFICIENCY,
} from '../../types/ai-learning';

// Type guards
export {
  isRefinementStep,
  isEvaluationResult,
  isRefineResult,
  isFeedbackTrends,
  isWeakArea,
  isImprovementInsight,
} from '../../types/ai-learning';

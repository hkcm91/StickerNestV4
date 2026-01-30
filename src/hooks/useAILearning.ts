/**
 * AI Learning Hooks
 *
 * React hooks for the unified AI Learning system.
 * Provides access to all three learning subsystems through a single interface.
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import {
  getAILearningOrchestrator,
  type LearningStatus,
  type LearningInsights,
  type UnifiedLearningConfig,
  type AIGenerationInput,
  type AIGenerationResult,
} from '../services/learning';
import type {
  RefineResult,
  RefineConfig,
  FeedbackTrends,
  WeakArea,
  ImprovementInsight,
  ToolProficiency,
  PracticeRecommendation,
  SkillGap,
  SubmitFeedbackInput,
  PracticeScenario,
  SessionResults,
  LearnedStrategy,
} from '../types/ai-learning';
import { useAuthStore } from '../state/authStore';
import { eventBus } from '../runtime/EventBus';

// ============================================
// Main Hook: useAILearning
// ============================================

export interface UseAILearningOptions {
  /** Initial configuration */
  config?: Partial<UnifiedLearningConfig>;
  /** Auto-fetch status on mount */
  autoFetchStatus?: boolean;
  /** Refresh interval for status (ms, 0 to disable) */
  statusRefreshInterval?: number;
}

export interface UseAILearningReturn {
  // Status
  status: LearningStatus | null;
  insights: LearningInsights | null;
  isLoading: boolean;
  error: string | null;

  // Unified generation
  generateWithLearning: (input: AIGenerationInput) => Promise<AIGenerationResult>;

  // Self-refine
  refine: (task: string, output: string, config?: Partial<RefineConfig>) => Promise<RefineResult>;

  // User feedback
  submitFeedback: (input: SubmitFeedbackInput) => Promise<string>;
  submitRating: (taskDescription: string, aiOutput: string, rating: 1|2|3|4|5) => Promise<string>;
  submitCorrection: (taskDescription: string, aiOutput: string, original: string, corrected: string) => Promise<string>;
  getFeedbackTrends: () => Promise<FeedbackTrends>;
  getWeakAreas: () => Promise<WeakArea[]>;

  // Tool practice
  startPractice: (toolId: string, difficulty?: number) => Promise<string>;
  completePractice: (sessionId: string, results: SessionResults) => Promise<void>;
  generateScenario: (toolId: string, difficulty?: number) => Promise<PracticeScenario>;
  validateScenario: (scenario: PracticeScenario, result: unknown) => Promise<boolean>;
  getToolProficiency: (toolId: string) => Promise<ToolProficiency>;

  // Actions
  refreshStatus: () => Promise<void>;
  runLearningCycle: () => Promise<void>;
  updateConfig: (config: Partial<UnifiedLearningConfig>) => void;
}

/**
 * Main AI Learning hook - provides unified access to all learning systems
 */
export function useAILearning(
  widgetId: string,
  options: UseAILearningOptions = {}
): UseAILearningReturn {
  const { config, autoFetchStatus = true, statusRefreshInterval = 0 } = options;
  const user = useAuthStore((s) => s.user);
  const userId = user?.id || 'anonymous';

  const [status, setStatus] = useState<LearningStatus | null>(null);
  const [insights, setInsights] = useState<LearningInsights | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const orchestratorRef = useRef(getAILearningOrchestrator(userId, widgetId, config));

  // Update orchestrator when user changes
  useEffect(() => {
    orchestratorRef.current = getAILearningOrchestrator(userId, widgetId, config);
  }, [userId, widgetId, config]);

  // Refresh status
  const refreshStatus = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [newStatus, newInsights] = await Promise.all([
        orchestratorRef.current.getLearningStatus(),
        orchestratorRef.current.generateInsights(),
      ]);
      setStatus(newStatus);
      setInsights(newInsights);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch learning status');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetchStatus) {
      refreshStatus();
    }
  }, [autoFetchStatus, refreshStatus]);

  // Status refresh interval
  useEffect(() => {
    if (statusRefreshInterval > 0) {
      const interval = setInterval(refreshStatus, statusRefreshInterval);
      return () => clearInterval(interval);
    }
  }, [statusRefreshInterval, refreshStatus]);

  // Subscribe to learning events
  useEffect(() => {
    const unsubscribes = [
      eventBus.onSimple('ai:learning:cycle:complete', () => refreshStatus()),
      eventBus.onSimple('ai:feedback:submitted', () => refreshStatus()),
      eventBus.onSimple('ai:practice:complete', () => refreshStatus()),
      eventBus.onSimple('ai:refine:complete', () => refreshStatus()),
    ];
    return () => unsubscribes.forEach((unsub) => unsub());
  }, [refreshStatus]);

  // Unified generation
  const generateWithLearning = useCallback(
    async (input: AIGenerationInput): Promise<AIGenerationResult> => {
      return orchestratorRef.current.generateWithLearning(input);
    },
    []
  );

  // Self-refine
  const refine = useCallback(
    async (task: string, output: string, refineConfig?: Partial<RefineConfig>): Promise<RefineResult> => {
      return orchestratorRef.current.refine(task, output, refineConfig);
    },
    []
  );

  // User feedback
  const submitFeedback = useCallback(
    async (input: SubmitFeedbackInput): Promise<string> => {
      return orchestratorRef.current.submitFeedback(input);
    },
    []
  );

  const submitRating = useCallback(
    async (taskDescription: string, aiOutput: string, rating: 1|2|3|4|5): Promise<string> => {
      return orchestratorRef.current.submitRating(taskDescription, aiOutput, rating);
    },
    []
  );

  const submitCorrection = useCallback(
    async (taskDescription: string, aiOutput: string, original: string, corrected: string): Promise<string> => {
      return orchestratorRef.current.submitCorrection(taskDescription, aiOutput, original, corrected);
    },
    []
  );

  const getFeedbackTrends = useCallback(async (): Promise<FeedbackTrends> => {
    return orchestratorRef.current.getFeedbackTrends();
  }, []);

  const getWeakAreas = useCallback(async (): Promise<WeakArea[]> => {
    return orchestratorRef.current.getWeakAreas();
  }, []);

  // Tool practice
  const startPractice = useCallback(
    async (toolId: string, difficulty?: number): Promise<string> => {
      return orchestratorRef.current.startPractice(toolId, difficulty);
    },
    []
  );

  const completePractice = useCallback(
    async (sessionId: string, results: SessionResults): Promise<void> => {
      return orchestratorRef.current.completePractice(sessionId, results);
    },
    []
  );

  const generateScenario = useCallback(
    async (toolId: string, difficulty?: number): Promise<PracticeScenario> => {
      return orchestratorRef.current.generateScenario(toolId, difficulty);
    },
    []
  );

  const validateScenario = useCallback(
    async (scenario: PracticeScenario, result: unknown): Promise<boolean> => {
      return orchestratorRef.current.validateScenario(scenario, result);
    },
    []
  );

  const getToolProficiency = useCallback(
    async (toolId: string): Promise<ToolProficiency> => {
      return orchestratorRef.current.getToolProficiency(toolId);
    },
    []
  );

  // Actions
  const runLearningCycle = useCallback(async () => {
    setIsLoading(true);
    try {
      await orchestratorRef.current.runLearningCycle();
      await refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run learning cycle');
    } finally {
      setIsLoading(false);
    }
  }, [refreshStatus]);

  const updateConfig = useCallback((newConfig: Partial<UnifiedLearningConfig>) => {
    orchestratorRef.current.updateConfig(newConfig);
  }, []);

  return {
    // Status
    status,
    insights,
    isLoading,
    error,

    // Unified generation
    generateWithLearning,

    // Self-refine
    refine,

    // User feedback
    submitFeedback,
    submitRating,
    submitCorrection,
    getFeedbackTrends,
    getWeakAreas,

    // Tool practice
    startPractice,
    completePractice,
    generateScenario,
    validateScenario,
    getToolProficiency,

    // Actions
    refreshStatus,
    runLearningCycle,
    updateConfig,
  };
}

// ============================================
// Specialized Hooks
// ============================================

/**
 * Hook for learning status only (lightweight)
 */
export function useLearningStatus(widgetId: string): {
  status: LearningStatus | null;
  insights: LearningInsights | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const { status, insights, isLoading, refreshStatus } = useAILearning(widgetId, {
    autoFetchStatus: true,
    statusRefreshInterval: 30000, // Refresh every 30s
  });

  return { status, insights, isLoading, refresh: refreshStatus };
}

/**
 * Hook for feedback-only interactions
 */
export function useFeedbackQuick(widgetId: string): {
  submitRating: (taskDesc: string, output: string, rating: 1|2|3|4|5) => Promise<void>;
  submitCorrection: (taskDesc: string, output: string, original: string, corrected: string) => Promise<void>;
  isSubmitting: boolean;
  lastSubmissionId: string | null;
} {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastSubmissionId, setLastSubmissionId] = useState<string | null>(null);

  const { submitRating: doSubmitRating, submitCorrection: doSubmitCorrection } = useAILearning(
    widgetId,
    { autoFetchStatus: false }
  );

  const submitRating = useCallback(
    async (taskDesc: string, output: string, rating: 1|2|3|4|5) => {
      setIsSubmitting(true);
      try {
        const id = await doSubmitRating(taskDesc, output, rating);
        setLastSubmissionId(id);
      } finally {
        setIsSubmitting(false);
      }
    },
    [doSubmitRating]
  );

  const submitCorrection = useCallback(
    async (taskDesc: string, output: string, original: string, corrected: string) => {
      setIsSubmitting(true);
      try {
        const id = await doSubmitCorrection(taskDesc, output, original, corrected);
        setLastSubmissionId(id);
      } finally {
        setIsSubmitting(false);
      }
    },
    [doSubmitCorrection]
  );

  return { submitRating, submitCorrection, isSubmitting, lastSubmissionId };
}

/**
 * Hook for skill gaps and practice recommendations
 */
export function usePracticeRecommendations(widgetId: string): {
  skillGaps: SkillGap[];
  recommendations: PracticeRecommendation[];
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id || 'anonymous';

  const [skillGaps, setSkillGaps] = useState<SkillGap[]>([]);
  const [recommendations, setRecommendations] = useState<PracticeRecommendation[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    const orchestrator = getAILearningOrchestrator(userId, widgetId);
    const [gaps, recs] = await Promise.all([
      orchestrator.getSkillGaps(),
      orchestrator.getPracticeRecommendations(),
    ]);
    setSkillGaps(gaps);
    setRecommendations(recs);
    setIsLoading(false);
  }, [userId, widgetId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { skillGaps, recommendations, isLoading, refresh };
}

/**
 * Hook for getting strategies for a specific tool
 */
export function useToolStrategies(widgetId: string, toolId: string): {
  strategies: LearnedStrategy[];
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id || 'anonymous';

  const [strategies, setStrategies] = useState<LearnedStrategy[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    const orchestrator = getAILearningOrchestrator(userId, widgetId);
    const result = await orchestrator.getToolStrategies(toolId);
    setStrategies(result);
    setIsLoading(false);
  }, [userId, widgetId, toolId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { strategies, isLoading, refresh };
}

/**
 * Hook for improvement insights
 */
export function useImprovementInsights(widgetId: string): {
  insights: ImprovementInsight[];
  weakAreas: WeakArea[];
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const user = useAuthStore((s) => s.user);
  const userId = user?.id || 'anonymous';

  const [insights, setInsights] = useState<ImprovementInsight[]>([]);
  const [weakAreas, setWeakAreas] = useState<WeakArea[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    const orchestrator = getAILearningOrchestrator(userId, widgetId);
    const [newInsights, newWeakAreas] = await Promise.all([
      orchestrator.getImprovementInsights(),
      orchestrator.getWeakAreas(),
    ]);
    setInsights(newInsights);
    setWeakAreas(newWeakAreas);
    setIsLoading(false);
  }, [userId, widgetId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { insights, weakAreas, isLoading, refresh };
}

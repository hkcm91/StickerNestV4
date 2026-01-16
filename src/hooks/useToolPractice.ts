/**
 * Tool Practice React Hooks
 *
 * React hooks for interacting with the Tool Practice system,
 * allowing AI widgets to practice tool usage and track proficiency.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  ToolPracticeService,
  getToolPracticeService,
} from '../services/learning/ToolPracticeService';
import type { PracticeSession } from '../types/ai-memory';
import type {
  PracticeScenario,
  SessionResults,
  ToolProficiency,
  SkillGap,
  PracticeRecommendation,
  StrategyStep,
  ValidateScenarioOptions,
} from '../types/ai-learning';

// ============================================
// useToolPractice Hook
// ============================================

interface UseToolPracticeOptions {
  /** Auto-fetch proficiency on mount */
  autoFetch?: boolean;
}

interface UseToolPracticeResult {
  // State
  currentScenario: PracticeScenario | null;
  currentSession: PracticeSession | null;
  proficiency: ToolProficiency | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  startPractice: (difficulty?: number) => Promise<void>;
  submitAnswer: (answer: unknown) => Promise<boolean>;
  skipScenario: () => Promise<void>;
  endSession: () => Promise<SessionResults | null>;
  getNextScenario: () => Promise<PracticeScenario | null>;
  recordStrategy: (steps: StrategyStep[]) => Promise<void>;
  refreshProficiency: () => Promise<void>;

  // Scenario helpers
  getHint: (hintIndex: number) => string | null;
  getTimeRemaining: () => number | null;
}

export function useToolPractice(
  toolId: string,
  options: UseToolPracticeOptions = {}
): UseToolPracticeResult {
  const { user } = useAuth();
  const { autoFetch = true } = options;

  // State
  const [currentScenario, setCurrentScenario] = useState<PracticeScenario | null>(null);
  const [currentSession, setCurrentSession] = useState<PracticeSession | null>(null);
  const [proficiency, setProficiency] = useState<ToolProficiency | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const serviceRef = useRef<ToolPracticeService | null>(null);
  const scenarioStartTime = useRef<number | null>(null);
  const scenarioResults = useRef<{ attempted: number; passed: number; strategies: string[] }>({
    attempted: 0,
    passed: 0,
    strategies: [],
  });

  // Initialize service
  useEffect(() => {
    if (user?.id && toolId) {
      serviceRef.current = getToolPracticeService(user.id, toolId);
    }
  }, [user?.id, toolId]);

  // Auto-fetch proficiency
  useEffect(() => {
    if (autoFetch && serviceRef.current) {
      refreshProficiency();
    }
  }, [autoFetch, user?.id, toolId]);

  // Refresh proficiency
  const refreshProficiency = useCallback(async () => {
    if (!serviceRef.current) return;

    try {
      const prof = await serviceRef.current.getToolProficiency(toolId);
      setProficiency(prof);
    } catch (err) {
      console.error('Failed to fetch proficiency:', err);
    }
  }, [toolId]);

  // Start a practice session
  const startPractice = useCallback(async (difficulty?: number) => {
    if (!serviceRef.current) {
      setError('Service not initialized');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const session = await serviceRef.current.startSession(toolId, difficulty);
      setCurrentSession(session);

      // Reset results tracking
      scenarioResults.current = { attempted: 0, passed: 0, strategies: [] };

      // Generate first scenario
      const scenario = await serviceRef.current.generateScenario(
        toolId,
        session.difficultyLevel
      );
      setCurrentScenario(scenario);
      scenarioStartTime.current = Date.now();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to start practice';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [toolId]);

  // Submit an answer for the current scenario
  const submitAnswer = useCallback(async (answer: unknown): Promise<boolean> => {
    if (!serviceRef.current || !currentScenario) {
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      const isCorrect = serviceRef.current.validateScenarioResult(
        currentScenario,
        answer
      );

      scenarioResults.current.attempted += 1;
      if (isCorrect) {
        scenarioResults.current.passed += 1;
      }

      // Update proficiency
      await serviceRef.current.updateProficiency(
        toolId,
        isCorrect,
        currentScenario.difficulty
      );

      // Refresh proficiency display
      await refreshProficiency();

      return isCorrect;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit answer';
      setError(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [currentScenario, toolId, refreshProficiency]);

  // Skip current scenario
  const skipScenario = useCallback(async () => {
    scenarioResults.current.attempted += 1;
    await getNextScenario();
  }, []);

  // Get next scenario
  const getNextScenario = useCallback(async (): Promise<PracticeScenario | null> => {
    if (!serviceRef.current || !currentSession) {
      return null;
    }

    setIsLoading(true);

    try {
      const scenario = await serviceRef.current.generateScenario(
        toolId,
        currentSession.difficultyLevel
      );
      setCurrentScenario(scenario);
      scenarioStartTime.current = Date.now();
      return scenario;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to get next scenario';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [currentSession, toolId]);

  // End the current session
  const endSession = useCallback(async (): Promise<SessionResults | null> => {
    if (!serviceRef.current || !currentSession) {
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const results: SessionResults = {
        scenariosAttempted: scenarioResults.current.attempted,
        scenariosPassed: scenarioResults.current.passed,
        strategiesLearned: scenarioResults.current.strategies,
        averageTimePerScenario: scenarioResults.current.attempted > 0
          ? (Date.now() - (currentSession.startedAt.getTime())) / scenarioResults.current.attempted / 1000
          : undefined,
      };

      await serviceRef.current.completeSession(currentSession.id, results);

      // Clear state
      setCurrentSession(null);
      setCurrentScenario(null);
      scenarioResults.current = { attempted: 0, passed: 0, strategies: [] };

      // Refresh proficiency
      await refreshProficiency();

      return results;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to end session';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [currentSession, refreshProficiency]);

  // Record a successful strategy
  const recordStrategy = useCallback(async (steps: StrategyStep[]) => {
    if (!serviceRef.current || !currentScenario) {
      return;
    }

    try {
      const strategyId = await serviceRef.current.recordStrategy(
        toolId,
        currentScenario,
        steps
      );
      scenarioResults.current.strategies.push(strategyId);
    } catch (err) {
      console.error('Failed to record strategy:', err);
    }
  }, [toolId, currentScenario]);

  // Get hint for current scenario
  const getHint = useCallback((hintIndex: number): string | null => {
    if (!currentScenario?.hints || hintIndex >= currentScenario.hints.length) {
      return null;
    }
    return currentScenario.hints[hintIndex];
  }, [currentScenario]);

  // Get time remaining for current scenario
  const getTimeRemaining = useCallback((): number | null => {
    if (!currentScenario?.timeLimit || !scenarioStartTime.current) {
      return null;
    }

    const elapsed = (Date.now() - scenarioStartTime.current) / 1000;
    const remaining = currentScenario.timeLimit - elapsed;
    return Math.max(0, remaining);
  }, [currentScenario]);

  return {
    currentScenario,
    currentSession,
    proficiency,
    isLoading,
    error,
    startPractice,
    submitAnswer,
    skipScenario,
    endSession,
    getNextScenario,
    recordStrategy,
    refreshProficiency,
    getHint,
    getTimeRemaining,
  };
}

// ============================================
// usePracticeStats Hook
// ============================================

interface UsePracticeStatsOptions {
  /** Widget ID to fetch stats for */
  widgetId?: string;
  /** Auto-fetch on mount */
  autoFetch?: boolean;
}

interface UsePracticeStatsResult {
  // Data
  skillGaps: SkillGap[];
  recommendations: PracticeRecommendation[];
  overallProgress: number; // 0-1

  // State
  isLoading: boolean;
  error: string | null;

  // Actions
  refresh: () => Promise<void>;
  getProficiencyForTool: (toolId: string) => Promise<ToolProficiency | null>;
}

export function usePracticeStats(
  options: UsePracticeStatsOptions = {}
): UsePracticeStatsResult {
  const { user } = useAuth();
  const { widgetId = 'default', autoFetch = true } = options;

  // State
  const [skillGaps, setSkillGaps] = useState<SkillGap[]>([]);
  const [recommendations, setRecommendations] = useState<PracticeRecommendation[]>([]);
  const [overallProgress, setOverallProgress] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs
  const serviceRef = useRef<ToolPracticeService | null>(null);

  // Initialize service
  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getToolPracticeService(user.id, widgetId);
    }
  }, [user?.id, widgetId]);

  // Refresh all stats
  const refresh = useCallback(async () => {
    if (!serviceRef.current) return;

    setIsLoading(true);
    setError(null);

    try {
      const [gaps, recs] = await Promise.all([
        serviceRef.current.getSkillGaps(),
        serviceRef.current.getRecommendedPractice(),
      ]);

      setSkillGaps(gaps);
      setRecommendations(recs);

      // Calculate overall progress
      if (gaps.length > 0) {
        const avgProficiency = gaps.reduce(
          (sum, gap) => sum + gap.currentProficiency,
          0
        ) / gaps.length;
        setOverallProgress(avgProficiency);
      } else {
        // No gaps means good progress
        setOverallProgress(0.8);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch stats';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetch && serviceRef.current) {
      refresh();
    }
  }, [autoFetch, user?.id, widgetId]);

  // Get proficiency for a specific tool
  const getProficiencyForTool = useCallback(
    async (toolId: string): Promise<ToolProficiency | null> => {
      if (!serviceRef.current) return null;

      try {
        return await serviceRef.current.getToolProficiency(toolId);
      } catch (err) {
        console.error('Failed to get proficiency for tool:', err);
        return null;
      }
    },
    []
  );

  return {
    skillGaps,
    recommendations,
    overallProgress,
    isLoading,
    error,
    refresh,
    getProficiencyForTool,
  };
}

// ============================================
// usePracticeSession Hook (for active session tracking)
// ============================================

interface UsePracticeSessionResult {
  sessions: PracticeSession[];
  activeSession: PracticeSession | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function usePracticeSession(toolId: string): UsePracticeSessionResult {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<PracticeSession[]>([]);
  const [activeSession, setActiveSession] = useState<PracticeSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const serviceRef = useRef<ToolPracticeService | null>(null);

  useEffect(() => {
    if (user?.id && toolId) {
      serviceRef.current = getToolPracticeService(user.id, toolId);
      refresh();
    }
  }, [user?.id, toolId]);

  const refresh = useCallback(async () => {
    if (!serviceRef.current) return;

    setIsLoading(true);
    setError(null);

    try {
      const [history, active] = await Promise.all([
        serviceRef.current.getSessionHistory(toolId, 10),
        serviceRef.current.getActiveSession(toolId),
      ]);

      setSessions(history);
      setActiveSession(active);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch sessions';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [toolId]);

  return {
    sessions,
    activeSession,
    isLoading,
    error,
    refresh,
  };
}

// ============================================
// useStrategies Hook
// ============================================

interface UseStrategiesResult {
  strategies: StrategyStep[][];
  isLoading: boolean;
  error: string | null;
  applyBestStrategy: (scenario: PracticeScenario) => Promise<StrategyStep[] | null>;
  recordStrategy: (scenario: PracticeScenario, steps: StrategyStep[]) => Promise<string | null>;
  refresh: () => Promise<void>;
}

export function useStrategies(toolId: string): UseStrategiesResult {
  const { user } = useAuth();
  const [strategies, setStrategies] = useState<StrategyStep[][]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const serviceRef = useRef<ToolPracticeService | null>(null);

  useEffect(() => {
    if (user?.id && toolId) {
      serviceRef.current = getToolPracticeService(user.id, toolId);
      refresh();
    }
  }, [user?.id, toolId]);

  const refresh = useCallback(async () => {
    if (!serviceRef.current) return;

    setIsLoading(true);
    setError(null);

    try {
      const learnedStrategies = await serviceRef.current.getStrategies(toolId);
      setStrategies(learnedStrategies.map(s => s.steps));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch strategies';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [toolId]);

  const applyBestStrategy = useCallback(
    async (scenario: PracticeScenario): Promise<StrategyStep[] | null> => {
      if (!serviceRef.current) return null;

      try {
        return await serviceRef.current.applyStrategy(toolId, scenario);
      } catch (err) {
        console.error('Failed to apply strategy:', err);
        return null;
      }
    },
    [toolId]
  );

  const recordStrategy = useCallback(
    async (scenario: PracticeScenario, steps: StrategyStep[]): Promise<string | null> => {
      if (!serviceRef.current) return null;

      try {
        const id = await serviceRef.current.recordStrategy(toolId, scenario, steps);
        await refresh();
        return id;
      } catch (err) {
        console.error('Failed to record strategy:', err);
        return null;
      }
    },
    [toolId, refresh]
  );

  return {
    strategies,
    isLoading,
    error,
    applyBestStrategy,
    recordStrategy,
    refresh,
  };
}

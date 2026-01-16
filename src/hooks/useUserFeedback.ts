/**
 * User Feedback React Hooks
 *
 * React hooks for interacting with the User Feedback service (RLHF-lite).
 * These hooks provide easy access to feedback submission and analysis
 * for AI widgets.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  UserFeedbackService,
  getUserFeedbackService,
} from '../services/learning/UserFeedbackService';
import type { FeedbackEntry } from '../types/ai-memory';
import type {
  FeedbackTrends,
  WeakArea,
  FeedbackHistoryEntry,
  DateRange,
  ImprovementInsight,
  PreferencePattern,
  ConfidenceAdjustment,
  PromptEnhancement,
} from '../types/ai-learning';

// ============================================
// useUserFeedback Hook
// ============================================

interface UseUserFeedbackResult {
  /** Submit full feedback entry */
  submitFeedback: (entry: FeedbackEntry) => Promise<string>;
  /** Quick rating submission */
  submitRating: (taskId: string, rating: 1 | 2 | 3 | 4 | 5) => Promise<string>;
  /** Submit a correction */
  submitCorrection: (
    taskId: string,
    original: string,
    corrected: string
  ) => Promise<string>;
  /** Feedback history for this widget */
  feedbackHistory: FeedbackHistoryEntry[];
  /** Whether data is loading */
  isLoading: boolean;
  /** Any error that occurred */
  error: string | null;
  /** Refresh feedback history */
  refresh: () => Promise<void>;
}

/**
 * Hook for submitting and viewing user feedback for a widget
 *
 * @example
 * ```tsx
 * function AIWidget({ widgetId }) {
 *   const { submitRating, submitCorrection, feedbackHistory } = useUserFeedback(widgetId);
 *
 *   const handleRating = async (rating) => {
 *     await submitRating('task-123', rating);
 *   };
 *
 *   return (
 *     <div>
 *       <RatingStars onRate={handleRating} />
 *       <FeedbackList feedback={feedbackHistory} />
 *     </div>
 *   );
 * }
 * ```
 */
export function useUserFeedback(widgetId: string): UseUserFeedbackResult {
  const { user } = useAuth();
  const [feedbackHistory, setFeedbackHistory] = useState<FeedbackHistoryEntry[]>(
    []
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const serviceRef = useRef<UserFeedbackService | null>(null);

  // Initialize service
  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getUserFeedbackService(user.id, widgetId);
    }
  }, [user?.id, widgetId]);

  // Fetch feedback history on mount
  const refresh = useCallback(async () => {
    if (!serviceRef.current) return;

    setIsLoading(true);
    setError(null);

    try {
      // Use the service's internal method via analysis to get history
      // We'll need to call a method that returns the history
      const relevant = await serviceRef.current.getRelevantFeedback('', 100);
      setFeedbackHistory(relevant);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load feedback';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (serviceRef.current) {
      refresh();
    }
  }, [user?.id, widgetId, refresh]);

  // Submit full feedback
  const submitFeedback = useCallback(
    async (entry: FeedbackEntry): Promise<string> => {
      if (!serviceRef.current) {
        throw new Error('Feedback service not initialized');
      }

      setIsLoading(true);
      setError(null);

      try {
        const id = await serviceRef.current.submitFeedback(entry);

        // Add to local state immediately
        const newEntry: FeedbackHistoryEntry = {
          id,
          taskDescription: entry.taskDescription,
          aiOutput: entry.aiOutput,
          rating: entry.rating,
          feedbackText: entry.feedbackText,
          corrections: entry.corrections,
          createdAt: new Date(),
        };

        setFeedbackHistory((prev) => [newEntry, ...prev]);
        return id;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to submit feedback';
        setError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Quick rating submission
  const submitRating = useCallback(
    async (taskId: string, rating: 1 | 2 | 3 | 4 | 5): Promise<string> => {
      if (!serviceRef.current) {
        throw new Error('Feedback service not initialized');
      }

      return serviceRef.current.submitRating(taskId, rating);
    },
    []
  );

  // Submit correction
  const submitCorrection = useCallback(
    async (
      taskId: string,
      original: string,
      corrected: string
    ): Promise<string> => {
      if (!serviceRef.current) {
        throw new Error('Feedback service not initialized');
      }

      return serviceRef.current.submitCorrection(taskId, original, corrected);
    },
    []
  );

  return {
    submitFeedback,
    submitRating,
    submitCorrection,
    feedbackHistory,
    isLoading,
    error,
    refresh,
  };
}

// ============================================
// useFeedbackStats Hook
// ============================================

interface UseFeedbackStatsResult {
  /** Feedback trends analysis */
  trends: FeedbackTrends | null;
  /** Identified weak areas */
  weakAreas: WeakArea[];
  /** Improvement insights from corrections */
  insights: ImprovementInsight[];
  /** Whether data is loading */
  isLoading: boolean;
  /** Any error that occurred */
  error: string | null;
  /** Refresh all stats */
  refresh: () => Promise<void>;
}

interface UseFeedbackStatsOptions {
  /** Time range for trend analysis */
  timeRange?: DateRange;
  /** Domain to filter by */
  domain?: string;
  /** Auto-fetch on mount */
  autoFetch?: boolean;
}

/**
 * Hook for analyzing feedback statistics and trends
 *
 * @example
 * ```tsx
 * function FeedbackDashboard({ widgetId }) {
 *   const { trends, weakAreas, isLoading } = useFeedbackStats(widgetId);
 *
 *   if (isLoading) return <Spinner />;
 *
 *   return (
 *     <div>
 *       <TrendsChart trends={trends} />
 *       <WeakAreasList areas={weakAreas} />
 *     </div>
 *   );
 * }
 * ```
 */
export function useFeedbackStats(
  widgetId: string,
  options: UseFeedbackStatsOptions = {}
): UseFeedbackStatsResult {
  const { user } = useAuth();
  const { timeRange, domain, autoFetch = true } = options;

  const [trends, setTrends] = useState<FeedbackTrends | null>(null);
  const [weakAreas, setWeakAreas] = useState<WeakArea[]>([]);
  const [insights, setInsights] = useState<ImprovementInsight[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const serviceRef = useRef<UserFeedbackService | null>(null);

  // Initialize service
  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getUserFeedbackService(user.id, widgetId);
    }
  }, [user?.id, widgetId]);

  // Fetch all stats
  const refresh = useCallback(async () => {
    if (!serviceRef.current) return;

    setIsLoading(true);
    setError(null);

    try {
      // Fetch all stats in parallel
      const [trendsData, weakAreasData, insightsData] = await Promise.all([
        serviceRef.current.analyzeFeedbackTrends(domain, timeRange),
        serviceRef.current.identifyWeakAreas(),
        serviceRef.current.extractImprovementInsights(),
      ]);

      setTrends(trendsData);
      setWeakAreas(weakAreasData);
      setInsights(insightsData);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load stats';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [domain, timeRange]);

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetch && serviceRef.current) {
      refresh();
    }
  }, [autoFetch, user?.id, widgetId, refresh]);

  return {
    trends,
    weakAreas,
    insights,
    isLoading,
    error,
    refresh,
  };
}

// ============================================
// useFeedbackLearning Hook
// ============================================

interface UseFeedbackLearningResult {
  /** Learned preference patterns */
  preferences: PreferencePattern[];
  /** Learn from corrections */
  learnFromCorrections: () => Promise<void>;
  /** Learn from ratings */
  learnFromRatings: () => Promise<void>;
  /** Get confidence adjustment for domain */
  getConfidenceAdjustment: (domain: string) => Promise<ConfidenceAdjustment>;
  /** Enhance prompt with learned feedback */
  enhancePrompt: (
    basePrompt: string,
    domain: string
  ) => Promise<PromptEnhancement>;
  /** Whether learning is in progress */
  isLearning: boolean;
  /** Any error that occurred */
  error: string | null;
}

/**
 * Hook for learning from feedback and enhancing AI prompts
 *
 * @example
 * ```tsx
 * function AIPromptBuilder({ widgetId }) {
 *   const { enhancePrompt, preferences, learnFromCorrections } = useFeedbackLearning(widgetId);
 *
 *   const generatePrompt = async (basePrompt) => {
 *     const { enhancedPrompt, appliedPreferences } = await enhancePrompt(basePrompt, 'writing');
 *     return enhancedPrompt;
 *   };
 *
 *   return (
 *     <div>
 *       <PreferenceList preferences={preferences} />
 *       <button onClick={learnFromCorrections}>Learn from corrections</button>
 *     </div>
 *   );
 * }
 * ```
 */
export function useFeedbackLearning(
  widgetId: string,
  domain?: string
): UseFeedbackLearningResult {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<PreferencePattern[]>([]);
  const [isLearning, setIsLearning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const serviceRef = useRef<UserFeedbackService | null>(null);

  // Initialize service
  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getUserFeedbackService(user.id, widgetId);
    }
  }, [user?.id, widgetId]);

  // Load existing preferences
  useEffect(() => {
    const loadPreferences = async () => {
      if (!serviceRef.current || !domain) return;

      try {
        const prefs = await serviceRef.current.getPreferencePatterns(domain);
        setPreferences(prefs);
      } catch (err) {
        console.error('Failed to load preferences:', err);
      }
    };

    loadPreferences();
  }, [user?.id, widgetId, domain]);

  // Learn from corrections
  const learnFromCorrections = useCallback(async () => {
    if (!serviceRef.current) return;

    setIsLearning(true);
    setError(null);

    try {
      await serviceRef.current.learnFromCorrections();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Learning failed';
      setError(message);
    } finally {
      setIsLearning(false);
    }
  }, []);

  // Learn from ratings
  const learnFromRatings = useCallback(async () => {
    if (!serviceRef.current) return;

    setIsLearning(true);
    setError(null);

    try {
      const patterns = await serviceRef.current.learnFromRatings();
      // Update local preferences with newly learned patterns
      if (domain) {
        const domainPatterns = patterns.filter((p) => p.domain === domain);
        setPreferences((prev) => [...domainPatterns, ...prev]);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Learning failed';
      setError(message);
    } finally {
      setIsLearning(false);
    }
  }, [domain]);

  // Get confidence adjustment
  const getConfidenceAdjustment = useCallback(
    async (targetDomain: string): Promise<ConfidenceAdjustment> => {
      if (!serviceRef.current) {
        return {
          domain: targetDomain,
          baseConfidence: 0.5,
          adjustmentFactor: 0,
          adjustedConfidence: 0.5,
          feedbackCount: 0,
          reason: 'Service not initialized',
        };
      }

      return serviceRef.current.calculateConfidenceAdjustment(targetDomain);
    },
    []
  );

  // Enhance prompt with feedback
  const enhancePrompt = useCallback(
    async (
      basePrompt: string,
      targetDomain: string
    ): Promise<PromptEnhancement> => {
      if (!serviceRef.current) {
        return {
          enhancedPrompt: basePrompt,
          appliedPreferences: [],
          confidence: 0.5,
        };
      }

      return serviceRef.current.enhancePromptWithFeedback(basePrompt, targetDomain);
    },
    []
  );

  return {
    preferences,
    learnFromCorrections,
    learnFromRatings,
    getConfidenceAdjustment,
    enhancePrompt,
    isLearning,
    error,
  };
}

// ============================================
// Export Types
// ============================================

export type {
  UseUserFeedbackResult,
  UseFeedbackStatsResult,
  UseFeedbackStatsOptions,
  UseFeedbackLearningResult,
};

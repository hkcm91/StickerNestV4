/**
 * AI Memory React Hooks
 *
 * React hooks for interacting with the AI Memory system.
 */

import { useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  AIMemoryService,
  getAIMemoryService,
} from '../services/AIMemoryService';
import {
  useAIMemoryStore,
  useFilteredMemories,
  useSelectedMemory,
  useMemoryStats,
  useMemoryLoading,
  useMemoryError,
} from '../state/useAIMemoryStore';
import type {
  MemoryType,
  MemoryEntry,
  RecallOptions,
  SearchOptions,
  CreateMemoryInput,
  MemoryStats,
} from '../types/ai-memory';

// ============================================
// useAIMemory Hook
// ============================================

interface UseAIMemoryOptions {
  /** Auto-fetch memories on mount */
  autoFetch?: boolean;
  /** Initial recall options */
  recallOptions?: RecallOptions;
}

interface UseAIMemoryResult {
  // Data
  memories: MemoryEntry[];
  filteredMemories: MemoryEntry[];
  selectedMemory: MemoryEntry | null;
  stats: MemoryStats | null;

  // State
  isLoading: boolean;
  error: string | null;

  // Actions
  remember: (input: CreateMemoryInput) => Promise<string>;
  recall: (options?: RecallOptions) => Promise<void>;
  search: (query: string, options?: SearchOptions) => Promise<MemoryEntry[]>;
  forget: (memoryId: string) => Promise<void>;
  forgetAll: () => Promise<void>;
  updateImportance: (memoryId: string, importance: number) => Promise<void>;
  selectMemory: (id: string | null) => void;
  refreshStats: () => Promise<void>;

  // Filters
  setTypeFilter: (type: MemoryType | 'all') => void;
  setSearchQuery: (query: string) => void;
  setMinImportance: (importance: number) => void;
}

export function useAIMemory(
  widgetId: string,
  options: UseAIMemoryOptions = {}
): UseAIMemoryResult {
  const { user } = useAuth();
  const { autoFetch = true, recallOptions } = options;

  const store = useAIMemoryStore();
  const filteredMemories = useFilteredMemories();
  const selectedMemory = useSelectedMemory();
  const stats = useMemoryStats();
  const isLoading = useMemoryLoading();
  const error = useMemoryError();

  const serviceRef = useRef<AIMemoryService | null>(null);

  // Initialize service
  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getAIMemoryService(user.id, widgetId);
      store.setCurrentWidget(widgetId);
    }
  }, [user?.id, widgetId]);

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetch && serviceRef.current) {
      recall(recallOptions);
      refreshStats();
    }
  }, [autoFetch, user?.id, widgetId]);

  // Remember a new memory
  const remember = useCallback(
    async (input: CreateMemoryInput): Promise<string> => {
      if (!serviceRef.current) {
        throw new Error('Memory service not initialized');
      }

      store.setLoading(true);
      store.setError(null);

      try {
        const id = await serviceRef.current.remember(input);

        // Add to local store immediately
        store.addMemory({
          id,
          type: input.type,
          content: input.content,
          metadata: input.metadata,
          importance: input.importance ?? 0.5,
          accessCount: 0,
          lastAccessedAt: new Date(),
          createdAt: new Date(),
          expiresAt: input.expiresAt,
        });

        return id;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to remember';
        store.setError(message);
        throw err;
      } finally {
        store.setLoading(false);
      }
    },
    []
  );

  // Recall memories
  const recall = useCallback(
    async (options?: RecallOptions): Promise<void> => {
      if (!serviceRef.current) return;

      store.setLoading(true);
      store.setError(null);

      try {
        const memories = await serviceRef.current.recall(options);
        store.setMemories(memories);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to recall';
        store.setError(message);
      } finally {
        store.setLoading(false);
      }
    },
    []
  );

  // Search memories
  const search = useCallback(
    async (query: string, options?: SearchOptions): Promise<MemoryEntry[]> => {
      if (!serviceRef.current) return [];

      store.setLoading(true);
      store.setError(null);

      try {
        const results = await serviceRef.current.search(query, options);
        return results;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Search failed';
        store.setError(message);
        return [];
      } finally {
        store.setLoading(false);
      }
    },
    []
  );

  // Forget a memory
  const forget = useCallback(async (memoryId: string): Promise<void> => {
    if (!serviceRef.current) return;

    store.setLoading(true);
    store.setError(null);

    try {
      await serviceRef.current.forget(memoryId);
      store.removeMemory(memoryId);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to forget';
      store.setError(message);
      throw err;
    } finally {
      store.setLoading(false);
    }
  }, []);

  // Forget all memories
  const forgetAll = useCallback(async (): Promise<void> => {
    if (!serviceRef.current) return;

    store.setLoading(true);
    store.setError(null);

    try {
      await serviceRef.current.forgetAll();
      store.setMemories([]);
      store.setStats(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to forget all';
      store.setError(message);
      throw err;
    } finally {
      store.setLoading(false);
    }
  }, []);

  // Update importance
  const updateImportance = useCallback(
    async (memoryId: string, importance: number): Promise<void> => {
      if (!serviceRef.current) return;

      try {
        await serviceRef.current.updateImportance(memoryId, importance);
        store.updateMemory(memoryId, { importance });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to update';
        store.setError(message);
        throw err;
      }
    },
    []
  );

  // Refresh stats
  const refreshStats = useCallback(async (): Promise<void> => {
    if (!serviceRef.current) return;

    try {
      const newStats = await serviceRef.current.getStats();
      store.setStats(newStats);
    } catch (err) {
      console.error('Failed to refresh stats:', err);
    }
  }, []);

  return {
    memories: store.memories,
    filteredMemories,
    selectedMemory,
    stats,
    isLoading,
    error,
    remember,
    recall,
    search,
    forget,
    forgetAll,
    updateImportance,
    selectMemory: store.setSelectedMemory,
    refreshStats,
    setTypeFilter: store.setTypeFilter,
    setSearchQuery: store.setSearchQuery,
    setMinImportance: store.setMinImportance,
  };
}

// ============================================
// useConversationMemory Hook
// ============================================

interface UseConversationMemoryResult {
  history: MemoryEntry[];
  addTurn: (
    role: 'user' | 'assistant',
    content: string,
    sessionId: string,
    turnIndex: number
  ) => Promise<string>;
  getHistory: (sessionId?: string, limit?: number) => Promise<void>;
  isLoading: boolean;
}

export function useConversationMemory(
  widgetId: string
): UseConversationMemoryResult {
  const { user } = useAuth();
  const store = useAIMemoryStore();
  const serviceRef = useRef<AIMemoryService | null>(null);

  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getAIMemoryService(user.id, widgetId);
    }
  }, [user?.id, widgetId]);

  const history = store.memories.filter((m) => m.type === 'conversation');

  const addTurn = useCallback(
    async (
      role: 'user' | 'assistant',
      content: string,
      sessionId: string,
      turnIndex: number
    ): Promise<string> => {
      if (!serviceRef.current) {
        throw new Error('Service not initialized');
      }

      const id = await serviceRef.current.addConversationTurn(
        role,
        content,
        sessionId,
        turnIndex
      );

      store.addMemory({
        id,
        type: 'conversation',
        content,
        metadata: { role, sessionId, turnIndex },
        importance: 0.5,
        accessCount: 0,
        lastAccessedAt: new Date(),
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });

      return id;
    },
    []
  );

  const getHistory = useCallback(
    async (sessionId?: string, limit: number = 20): Promise<void> => {
      if (!serviceRef.current) return;

      store.setLoading(true);
      try {
        const memories = await serviceRef.current.getConversationHistory(
          sessionId,
          limit
        );
        // Replace conversation memories in store
        const nonConversation = store.memories.filter(
          (m) => m.type !== 'conversation'
        );
        store.setMemories([...memories, ...nonConversation]);
      } finally {
        store.setLoading(false);
      }
    },
    []
  );

  return {
    history,
    addTurn,
    getHistory,
    isLoading: store.isLoading,
  };
}

// ============================================
// useFactMemory Hook
// ============================================

interface UseFactMemoryResult {
  facts: MemoryEntry[];
  learnFact: (
    content: string,
    subject: string,
    confidence?: number,
    source?: 'stated' | 'inferred'
  ) => Promise<string>;
  getFactsAbout: (subject: string) => Promise<MemoryEntry[]>;
  isLoading: boolean;
}

export function useFactMemory(widgetId: string): UseFactMemoryResult {
  const { user } = useAuth();
  const store = useAIMemoryStore();
  const serviceRef = useRef<AIMemoryService | null>(null);

  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getAIMemoryService(user.id, widgetId);
    }
  }, [user?.id, widgetId]);

  const facts = store.memories.filter((m) => m.type === 'fact');

  const learnFact = useCallback(
    async (
      content: string,
      subject: string,
      confidence: number = 0.8,
      source: 'stated' | 'inferred' = 'stated'
    ): Promise<string> => {
      if (!serviceRef.current) {
        throw new Error('Service not initialized');
      }

      const id = await serviceRef.current.learnFact(
        content,
        subject,
        confidence,
        source
      );

      store.addMemory({
        id,
        type: 'fact',
        content,
        metadata: { subject, confidence, source },
        importance: confidence,
        accessCount: 0,
        lastAccessedAt: new Date(),
        createdAt: new Date(),
      });

      return id;
    },
    []
  );

  const getFactsAbout = useCallback(
    async (subject: string): Promise<MemoryEntry[]> => {
      if (!serviceRef.current) return [];
      return serviceRef.current.getFactsAbout(subject);
    },
    []
  );

  return {
    facts,
    learnFact,
    getFactsAbout,
    isLoading: store.isLoading,
  };
}

// ============================================
// usePreferenceMemory Hook
// ============================================

interface UsePreferenceMemoryResult {
  preferences: MemoryEntry[];
  learnPreference: (
    content: string,
    category: string,
    strength?: number
  ) => Promise<string>;
  getPreferences: (category?: string) => Promise<MemoryEntry[]>;
  isLoading: boolean;
}

export function usePreferenceMemory(widgetId: string): UsePreferenceMemoryResult {
  const { user } = useAuth();
  const store = useAIMemoryStore();
  const serviceRef = useRef<AIMemoryService | null>(null);

  useEffect(() => {
    if (user?.id && widgetId) {
      serviceRef.current = getAIMemoryService(user.id, widgetId);
    }
  }, [user?.id, widgetId]);

  const preferences = store.memories.filter((m) => m.type === 'preference');

  const learnPreference = useCallback(
    async (
      content: string,
      category: string,
      strength: number = 0.7
    ): Promise<string> => {
      if (!serviceRef.current) {
        throw new Error('Service not initialized');
      }

      const id = await serviceRef.current.learnPreference(
        content,
        category,
        strength
      );

      store.addMemory({
        id,
        type: 'preference',
        content,
        metadata: { category, strength },
        importance: strength,
        accessCount: 0,
        lastAccessedAt: new Date(),
        createdAt: new Date(),
      });

      return id;
    },
    []
  );

  const getPreferences = useCallback(
    async (category?: string): Promise<MemoryEntry[]> => {
      if (!serviceRef.current) return [];
      return serviceRef.current.getPreferences(category);
    },
    []
  );

  return {
    preferences,
    learnPreference,
    getPreferences,
    isLoading: store.isLoading,
  };
}

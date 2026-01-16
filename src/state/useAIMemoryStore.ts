/**
 * AI Memory Zustand Store
 *
 * Manages UI state for AI memory viewing and management.
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  MemoryEntry,
  MemoryType,
  MemoryStats,
} from '../types/ai-memory';

// ============================================
// Types
// ============================================

interface AIMemoryState {
  // Current widget context
  currentWidgetId: string | null;

  // Memory list state
  memories: MemoryEntry[];
  filteredMemories: MemoryEntry[];
  isLoading: boolean;
  error: string | null;

  // Filters
  typeFilter: MemoryType | 'all';
  searchQuery: string;
  minImportance: number;

  // Stats
  stats: MemoryStats | null;

  // Selection
  selectedMemoryId: string | null;

  // Actions
  setCurrentWidget: (widgetId: string | null) => void;
  setMemories: (memories: MemoryEntry[]) => void;
  addMemory: (memory: MemoryEntry) => void;
  updateMemory: (id: string, updates: Partial<MemoryEntry>) => void;
  removeMemory: (id: string) => void;
  setTypeFilter: (type: MemoryType | 'all') => void;
  setSearchQuery: (query: string) => void;
  setMinImportance: (importance: number) => void;
  setStats: (stats: MemoryStats | null) => void;
  setSelectedMemory: (id: string | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearAll: () => void;
}

// ============================================
// Store Implementation
// ============================================

export const useAIMemoryStore = create<AIMemoryState>()(
  subscribeWithSelector((set, get) => ({
    currentWidgetId: null,
    memories: [],
    filteredMemories: [],
    isLoading: false,
    error: null,
    typeFilter: 'all',
    searchQuery: '',
    minImportance: 0,
    stats: null,
    selectedMemoryId: null,

    setCurrentWidget: (widgetId) => {
      set({
        currentWidgetId: widgetId,
        memories: [],
        filteredMemories: [],
        stats: null,
        selectedMemoryId: null,
      });
    },

    setMemories: (memories) => {
      set({ memories });
      get().applyFilters();
    },

    addMemory: (memory) => {
      set((state) => ({
        memories: [memory, ...state.memories],
      }));
      get().applyFilters();
    },

    updateMemory: (id, updates) => {
      set((state) => ({
        memories: state.memories.map((m) =>
          m.id === id ? { ...m, ...updates } : m
        ),
      }));
      get().applyFilters();
    },

    removeMemory: (id) => {
      set((state) => ({
        memories: state.memories.filter((m) => m.id !== id),
        selectedMemoryId:
          state.selectedMemoryId === id ? null : state.selectedMemoryId,
      }));
      get().applyFilters();
    },

    setTypeFilter: (type) => {
      set({ typeFilter: type });
      get().applyFilters();
    },

    setSearchQuery: (query) => {
      set({ searchQuery: query });
      get().applyFilters();
    },

    setMinImportance: (importance) => {
      set({ minImportance: importance });
      get().applyFilters();
    },

    setStats: (stats) => set({ stats }),

    setSelectedMemory: (id) => set({ selectedMemoryId: id }),

    setLoading: (loading) => set({ isLoading: loading }),

    setError: (error) => set({ error }),

    clearAll: () =>
      set({
        currentWidgetId: null,
        memories: [],
        filteredMemories: [],
        isLoading: false,
        error: null,
        typeFilter: 'all',
        searchQuery: '',
        minImportance: 0,
        stats: null,
        selectedMemoryId: null,
      }),

    // Private helper to apply filters
    applyFilters: () => {
      const state = get();
      let filtered = [...state.memories];

      // Type filter
      if (state.typeFilter !== 'all') {
        filtered = filtered.filter((m) => m.type === state.typeFilter);
      }

      // Importance filter
      if (state.minImportance > 0) {
        filtered = filtered.filter((m) => m.importance >= state.minImportance);
      }

      // Search filter
      if (state.searchQuery.trim()) {
        const query = state.searchQuery.toLowerCase();
        filtered = filtered.filter(
          (m) =>
            m.content.toLowerCase().includes(query) ||
            JSON.stringify(m.metadata).toLowerCase().includes(query)
        );
      }

      set({ filteredMemories: filtered });
    },
  }))
);

// ============================================
// Selector Hooks
// ============================================

export const useMemoryTypeFilter = () =>
  useAIMemoryStore((state) => state.typeFilter);

export const useMemorySearchQuery = () =>
  useAIMemoryStore((state) => state.searchQuery);

export const useFilteredMemories = () =>
  useAIMemoryStore((state) => state.filteredMemories);

export const useSelectedMemory = () => {
  const memories = useAIMemoryStore((state) => state.memories);
  const selectedId = useAIMemoryStore((state) => state.selectedMemoryId);
  return memories.find((m) => m.id === selectedId) ?? null;
};

export const useMemoryStats = () =>
  useAIMemoryStore((state) => state.stats);

export const useMemoryLoading = () =>
  useAIMemoryStore((state) => state.isLoading);

export const useMemoryError = () =>
  useAIMemoryStore((state) => state.error);

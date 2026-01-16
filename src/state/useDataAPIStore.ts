/**
 * DataAPI Zustand Store
 *
 * Manages cached data, subscriptions, and optimistic updates
 * for the DataAPI system.
 */

import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  DataSource,
  QueryOptions,
  QueryResult,
  Subscription,
  DataChangeEvent,
  DataBindingConfig,
} from '../types/data-api';

// ============================================
// Types
// ============================================

interface CachedQuery {
  key: string;
  source: DataSource;
  options: QueryOptions;
  result: QueryResult;
  timestamp: number;
  subscription?: Subscription;
}

interface OptimisticUpdate {
  id: string;
  type: 'create' | 'update' | 'delete';
  data: Record<string, unknown>;
  timestamp: number;
}

interface DataAPIState {
  // Cached queries
  cache: Map<string, CachedQuery>;
  // Active subscriptions
  activeSubscriptions: Map<string, Subscription>;
  // Optimistic updates pending confirmation
  optimisticUpdates: Map<string, OptimisticUpdate>;
  // Loading states
  loading: Map<string, boolean>;
  // Errors
  errors: Map<string, string>;
  // Widget bindings
  bindings: Map<string, DataBindingConfig>;

  // Actions
  setCacheEntry: (key: string, entry: CachedQuery) => void;
  invalidateCache: (pattern?: string) => void;
  setLoading: (key: string, loading: boolean) => void;
  setError: (key: string, error: string | null) => void;
  addOptimisticUpdate: (update: OptimisticUpdate) => void;
  removeOptimisticUpdate: (id: string) => void;
  addSubscription: (key: string, subscription: Subscription) => void;
  removeSubscription: (key: string) => void;
  setBinding: (widgetInstanceId: string, config: DataBindingConfig) => void;
  removeBinding: (widgetInstanceId: string) => void;
  getQueryKey: (source: DataSource, options?: QueryOptions) => string;
  getCachedResult: <T>(key: string) => QueryResult<T> | null;
  reset: () => void;
}

// ============================================
// Store Implementation
// ============================================

const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export const useDataAPIStore = create<DataAPIState>()(
  subscribeWithSelector((set, get) => ({
    cache: new Map(),
    activeSubscriptions: new Map(),
    optimisticUpdates: new Map(),
    loading: new Map(),
    errors: new Map(),
    bindings: new Map(),

    setCacheEntry: (key, entry) => {
      set((state) => {
        const newCache = new Map(state.cache);
        newCache.set(key, entry);
        return { cache: newCache };
      });
    },

    invalidateCache: (pattern) => {
      set((state) => {
        if (!pattern) {
          // Clear all cache
          return { cache: new Map() };
        }

        // Clear matching entries
        const newCache = new Map(state.cache);
        for (const key of newCache.keys()) {
          if (key.includes(pattern)) {
            newCache.delete(key);
          }
        }
        return { cache: newCache };
      });
    },

    setLoading: (key, loading) => {
      set((state) => {
        const newLoading = new Map(state.loading);
        if (loading) {
          newLoading.set(key, true);
        } else {
          newLoading.delete(key);
        }
        return { loading: newLoading };
      });
    },

    setError: (key, error) => {
      set((state) => {
        const newErrors = new Map(state.errors);
        if (error) {
          newErrors.set(key, error);
        } else {
          newErrors.delete(key);
        }
        return { errors: newErrors };
      });
    },

    addOptimisticUpdate: (update) => {
      set((state) => {
        const newUpdates = new Map(state.optimisticUpdates);
        newUpdates.set(update.id, update);
        return { optimisticUpdates: newUpdates };
      });
    },

    removeOptimisticUpdate: (id) => {
      set((state) => {
        const newUpdates = new Map(state.optimisticUpdates);
        newUpdates.delete(id);
        return { optimisticUpdates: newUpdates };
      });
    },

    addSubscription: (key, subscription) => {
      set((state) => {
        const newSubs = new Map(state.activeSubscriptions);
        // Unsubscribe existing if present
        const existing = newSubs.get(key);
        if (existing) {
          existing.unsubscribe();
        }
        newSubs.set(key, subscription);
        return { activeSubscriptions: newSubs };
      });
    },

    removeSubscription: (key) => {
      set((state) => {
        const newSubs = new Map(state.activeSubscriptions);
        const existing = newSubs.get(key);
        if (existing) {
          existing.unsubscribe();
          newSubs.delete(key);
        }
        return { activeSubscriptions: newSubs };
      });
    },

    setBinding: (widgetInstanceId, config) => {
      set((state) => {
        const newBindings = new Map(state.bindings);
        newBindings.set(widgetInstanceId, config);
        return { bindings: newBindings };
      });
    },

    removeBinding: (widgetInstanceId) => {
      set((state) => {
        const newBindings = new Map(state.bindings);
        newBindings.delete(widgetInstanceId);
        return { bindings: newBindings };
      });
    },

    getQueryKey: (source, options) => {
      return `${source.schema}:${JSON.stringify(options ?? {})}`;
    },

    getCachedResult: <T>(key: string): QueryResult<T> | null => {
      const entry = get().cache.get(key);
      if (!entry) return null;

      // Check if cache is still valid
      if (Date.now() - entry.timestamp > CACHE_TTL) {
        return null;
      }

      return entry.result as QueryResult<T>;
    },

    reset: () => {
      const state = get();
      // Unsubscribe all active subscriptions
      for (const sub of state.activeSubscriptions.values()) {
        sub.unsubscribe();
      }

      set({
        cache: new Map(),
        activeSubscriptions: new Map(),
        optimisticUpdates: new Map(),
        loading: new Map(),
        errors: new Map(),
        bindings: new Map(),
      });
    },
  }))
);

// ============================================
// Selector Hooks
// ============================================

export const useDataLoading = (key: string) =>
  useDataAPIStore((state) => state.loading.get(key) ?? false);

export const useDataError = (key: string) =>
  useDataAPIStore((state) => state.errors.get(key) ?? null);

export const useWidgetBinding = (widgetInstanceId: string) =>
  useDataAPIStore((state) => state.bindings.get(widgetInstanceId) ?? null);

export const useIsSubscribed = (key: string) =>
  useDataAPIStore((state) => state.activeSubscriptions.has(key));

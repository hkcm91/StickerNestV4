/**
 * DataAPI React Hooks
 *
 * React hooks for querying, subscribing, and mutating data
 * through the DataAPI system.
 */

import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  DataAPIService,
  getDataAPIService,
  dataSource,
} from '../services/DataAPIService';
import {
  useDataAPIStore,
  useDataLoading,
  useDataError,
  useWidgetBinding,
} from '../state/useDataAPIStore';
import type {
  DataSource,
  QueryOptions,
  QueryResult,
  SubscribeOptions,
  DataChangeEvent,
  DataBindingConfig,
} from '../types/data-api';

// ============================================
// useDataQuery Hook
// ============================================

interface UseDataQueryOptions<T> extends QueryOptions {
  /** Skip the query (useful for conditional fetching) */
  skip?: boolean;
  /** Callback when data changes */
  onSuccess?: (data: T[]) => void;
  /** Callback on error */
  onError?: (error: Error) => void;
  /** Refetch interval in milliseconds */
  refetchInterval?: number;
}

interface UseDataQueryResult<T> {
  data: T[];
  count: number;
  hasMore: boolean;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  fetchMore: () => Promise<void>;
}

export function useDataQuery<T = Record<string, unknown>>(
  source: DataSource | string,
  options: UseDataQueryOptions<T> = {}
): UseDataQueryResult<T> {
  const { user } = useAuth();
  const {
    skip = false,
    onSuccess,
    onError,
    refetchInterval,
    ...queryOptions
  } = options;

  const store = useDataAPIStore();
  const normalizedSource = useMemo(
    () => (typeof source === 'string' ? dataSource(source) : source),
    [source]
  );
  const queryKey = store.getQueryKey(normalizedSource, queryOptions);

  const isLoading = useDataLoading(queryKey);
  const error = useDataError(queryKey);

  const [localData, setLocalData] = useState<T[]>([]);
  const [count, setCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const serviceRef = useRef<DataAPIService | null>(null);

  // Get or create service
  useEffect(() => {
    if (user?.id) {
      serviceRef.current = getDataAPIService(user.id);
    }
  }, [user?.id]);

  // Fetch function
  const fetch = useCallback(async () => {
    if (!serviceRef.current || skip) return;

    store.setLoading(queryKey, true);
    store.setError(queryKey, null);

    try {
      const result = await serviceRef.current.query<T>(
        normalizedSource,
        queryOptions
      );

      setLocalData(result.data);
      setCount(result.count);
      setHasMore(result.hasMore);

      // Cache the result
      store.setCacheEntry(queryKey, {
        key: queryKey,
        source: normalizedSource,
        options: queryOptions,
        result: result as QueryResult,
        timestamp: Date.now(),
      });

      onSuccess?.(result.data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Query failed';
      store.setError(queryKey, message);
      onError?.(err instanceof Error ? err : new Error(message));
    } finally {
      store.setLoading(queryKey, false);
    }
  }, [normalizedSource, queryOptions, queryKey, skip, onSuccess, onError]);

  // Initial fetch
  useEffect(() => {
    if (!skip) {
      // Check cache first
      const cached = store.getCachedResult<T>(queryKey);
      if (cached) {
        setLocalData(cached.data as T[]);
        setCount(cached.count);
        setHasMore(cached.hasMore);
      } else {
        fetch();
      }
    }
  }, [queryKey, skip]);

  // Refetch interval
  useEffect(() => {
    if (!refetchInterval || skip) return;

    const interval = setInterval(fetch, refetchInterval);
    return () => clearInterval(interval);
  }, [refetchInterval, skip, fetch]);

  // Fetch more for pagination
  const fetchMore = useCallback(async () => {
    if (!serviceRef.current || !hasMore || isLoading) return;

    const newOffset = (queryOptions.offset ?? 0) + (queryOptions.limit ?? 50);
    const result = await serviceRef.current.query<T>(normalizedSource, {
      ...queryOptions,
      offset: newOffset,
    });

    setLocalData((prev) => [...prev, ...result.data]);
    setHasMore(result.hasMore);
  }, [normalizedSource, queryOptions, hasMore, isLoading]);

  return {
    data: localData,
    count,
    hasMore,
    isLoading,
    error,
    refetch: fetch,
    fetchMore,
  };
}

// ============================================
// useDataSubscription Hook
// ============================================

interface UseDataSubscriptionOptions<T> extends SubscribeOptions {
  /** Skip subscription */
  skip?: boolean;
  /** Callback when data updates */
  onUpdate?: (data: T[], event: DataChangeEvent) => void;
}

export function useDataSubscription<T = Record<string, unknown>>(
  source: DataSource | string,
  options: UseDataSubscriptionOptions<T> = {}
): { data: T[]; isConnected: boolean } {
  const { user } = useAuth();
  const { skip = false, onUpdate, ...subscribeOptions } = options;

  const store = useDataAPIStore();
  const normalizedSource = useMemo(
    () => (typeof source === 'string' ? dataSource(source) : source),
    [source]
  );
  const subscriptionKey = `sub:${store.getQueryKey(normalizedSource, subscribeOptions)}`;

  const [data, setData] = useState<T[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!user?.id || skip) return;

    const service = getDataAPIService(user.id);

    const subscription = service.subscribe<T>(
      normalizedSource,
      (newData, event) => {
        setData(newData);
        setIsConnected(true);
        onUpdate?.(newData, event);
      },
      subscribeOptions
    );

    store.addSubscription(subscriptionKey, subscription);

    return () => {
      store.removeSubscription(subscriptionKey);
      setIsConnected(false);
    };
  }, [user?.id, normalizedSource, subscriptionKey, skip]);

  return { data, isConnected };
}

// ============================================
// useDataMutation Hook
// ============================================

interface MutationCallbacks<T> {
  onSuccess?: (data: T) => void;
  onError?: (error: Error) => void;
}

interface UseDataMutationResult<T> {
  create: (data: Partial<T>, callbacks?: MutationCallbacks<T>) => Promise<T>;
  update: (
    id: string,
    data: Partial<T>,
    callbacks?: MutationCallbacks<T>
  ) => Promise<T>;
  remove: (id: string, callbacks?: MutationCallbacks<void>) => Promise<void>;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
}

export function useDataMutation<T = Record<string, unknown>>(
  source: DataSource | string
): UseDataMutationResult<T> {
  const { user } = useAuth();
  const store = useDataAPIStore();
  const normalizedSource = useMemo(
    () => (typeof source === 'string' ? dataSource(source) : source),
    [source]
  );

  const [isCreating, setIsCreating] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const create = useCallback(
    async (data: Partial<T>, callbacks?: MutationCallbacks<T>): Promise<T> => {
      if (!user?.id) throw new Error('Not authenticated');

      setIsCreating(true);
      const optimisticId = `opt_${Date.now()}`;

      try {
        // Add optimistic update
        store.addOptimisticUpdate({
          id: optimisticId,
          type: 'create',
          data: data as Record<string, unknown>,
          timestamp: Date.now(),
        });

        const service = getDataAPIService(user.id);
        const result = await service.create<T>(normalizedSource, data);

        // Invalidate cache
        store.invalidateCache(normalizedSource.schema);

        callbacks?.onSuccess?.(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Create failed');
        callbacks?.onError?.(error);
        throw error;
      } finally {
        store.removeOptimisticUpdate(optimisticId);
        setIsCreating(false);
      }
    },
    [user?.id, normalizedSource]
  );

  const update = useCallback(
    async (
      id: string,
      data: Partial<T>,
      callbacks?: MutationCallbacks<T>
    ): Promise<T> => {
      if (!user?.id) throw new Error('Not authenticated');

      setIsUpdating(true);
      const optimisticId = `opt_${id}_${Date.now()}`;

      try {
        store.addOptimisticUpdate({
          id: optimisticId,
          type: 'update',
          data: { id, ...data } as Record<string, unknown>,
          timestamp: Date.now(),
        });

        const service = getDataAPIService(user.id);
        const result = await service.update<T>(normalizedSource, id, data);

        store.invalidateCache(normalizedSource.schema);

        callbacks?.onSuccess?.(result);
        return result;
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Update failed');
        callbacks?.onError?.(error);
        throw error;
      } finally {
        store.removeOptimisticUpdate(optimisticId);
        setIsUpdating(false);
      }
    },
    [user?.id, normalizedSource]
  );

  const remove = useCallback(
    async (id: string, callbacks?: MutationCallbacks<void>): Promise<void> => {
      if (!user?.id) throw new Error('Not authenticated');

      setIsDeleting(true);
      const optimisticId = `opt_del_${id}_${Date.now()}`;

      try {
        store.addOptimisticUpdate({
          id: optimisticId,
          type: 'delete',
          data: { id },
          timestamp: Date.now(),
        });

        const service = getDataAPIService(user.id);
        await service.delete(normalizedSource, id);

        store.invalidateCache(normalizedSource.schema);

        callbacks?.onSuccess?.();
      } catch (err) {
        const error = err instanceof Error ? err : new Error('Delete failed');
        callbacks?.onError?.(error);
        throw error;
      } finally {
        store.removeOptimisticUpdate(optimisticId);
        setIsDeleting(false);
      }
    },
    [user?.id, normalizedSource]
  );

  return {
    create,
    update,
    remove,
    isCreating,
    isUpdating,
    isDeleting,
  };
}

// ============================================
// useWidgetData Hook (for Widget Binding)
// ============================================

interface UseWidgetDataResult<T> {
  data: T[];
  current: T | null;
  isLoading: boolean;
  error: string | null;
  binding: DataBindingConfig | null;
  create: (data: Partial<T>) => Promise<T>;
  update: (id: string, data: Partial<T>) => Promise<T>;
  remove: (id: string) => Promise<void>;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

export function useWidgetData<T = Record<string, unknown>>(
  widgetInstanceId: string
): UseWidgetDataResult<T> {
  const binding = useWidgetBinding(widgetInstanceId);

  // If no binding, return empty state
  const queryResult = useDataQuery<T>(
    binding?.source ?? { schema: '' },
    {
      skip: !binding,
      ...(binding?.defaultQuery ?? {}),
    }
  );

  const mutation = useDataMutation<T>(binding?.source ?? { schema: '' });

  return {
    data: queryResult.data,
    current: queryResult.data[0] ?? null,
    isLoading: queryResult.isLoading,
    error: queryResult.error,
    binding,
    create: mutation.create,
    update: mutation.update,
    remove: mutation.remove,
    canCreate: binding?.canCreate ?? false,
    canUpdate: binding?.canUpdate ?? false,
    canDelete: binding?.canDelete ?? false,
  };
}

// ============================================
// useDataRecord Hook (Single Record)
// ============================================

interface UseDataRecordResult<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  update: (data: Partial<T>) => Promise<T>;
  remove: () => Promise<void>;
}

export function useDataRecord<T = Record<string, unknown>>(
  source: DataSource | string,
  id: string | null
): UseDataRecordResult<T> {
  const { user } = useAuth();
  const normalizedSource = useMemo(
    () => (typeof source === 'string' ? dataSource(source) : source),
    [source]
  );

  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user?.id || !id) return;

    setIsLoading(true);
    setError(null);

    try {
      const service = getDataAPIService(user.id);
      const result = await service.get<T>(normalizedSource, id);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch record');
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, normalizedSource, id]);

  useEffect(() => {
    if (id) {
      fetch();
    } else {
      setData(null);
    }
  }, [id, fetch]);

  const mutation = useDataMutation<T>(normalizedSource);

  const update = useCallback(
    async (updateData: Partial<T>): Promise<T> => {
      if (!id) throw new Error('No record ID');
      const result = await mutation.update(id, updateData);
      setData(result);
      return result;
    },
    [id, mutation]
  );

  const remove = useCallback(async (): Promise<void> => {
    if (!id) throw new Error('No record ID');
    await mutation.remove(id);
    setData(null);
  }, [id, mutation]);

  return {
    data,
    isLoading,
    error,
    refetch: fetch,
    update,
    remove,
  };
}

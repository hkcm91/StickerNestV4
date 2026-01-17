/**
 * useDataBinding Hook
 *
 * Connects a widget to a data source with support for:
 * - Query and subscription to data via DataAPI
 * - Field mappings transformation
 * - Real-time updates
 * - Search/filter/sort with debouncing
 * - Pagination with loadMore
 * - CRUD mutations
 */

import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  getDataAPIService,
  dataSource as createDataSource,
} from '../services/DataAPIService';
import type {
  DataSource,
  QueryOptions,
  WhereClause,
  OrderByClause,
  Subscription,
  DataChangeEvent,
} from '../types/data-api';
import type { DataFeature } from '../types/view-widget';

// ============================================
// Types
// ============================================

/** Filter type for useDataBinding */
export interface QueryFilter {
  field: string;
  operator: WhereClause['operator'];
  value: unknown;
}

/** Order by type for useDataBinding */
export interface OrderBy {
  field: string;
  direction: 'asc' | 'desc';
}

export interface UseDataBindingOptions {
  /** Data source (e.g., 'schema.my_schema' or 'bridge.notion.db-id') */
  source: string;
  /** Field mappings: widget role -> schema field */
  mappings: Record<string, string>;
  /** Features to enable */
  features?: DataFeature[];
  /** Initial query options */
  initialQuery?: QueryOptions;
  /** Auto-fetch on mount (default: true) */
  autoFetch?: boolean;
  /** Subscribe to real-time updates (default: false) */
  subscribe?: boolean;
  /** Debounce delay for search in ms (default: 300) */
  searchDebounceMs?: number;
  /** Page size for pagination (default: 50) */
  pageSize?: number;
}

export interface UseDataBindingReturn<T> {
  // Data
  data: T[];
  selectedItem: T | null;
  isLoading: boolean;
  error: string | null;

  // Pagination
  hasMore: boolean;
  totalCount: number;
  loadMore: () => Promise<void>;

  // Features
  search: (query: string) => void;
  filter: (filters: QueryFilter[]) => void;
  sort: (orderBy: OrderBy[]) => void;

  // Selection
  select: (id: string) => void;
  clearSelection: () => void;

  // Mutations (if enabled)
  create?: (data: Partial<T>) => Promise<T>;
  update?: (id: string, data: Partial<T>) => Promise<T>;
  remove?: (id: string) => Promise<void>;

  // Actions
  refresh: () => Promise<void>;
  getMappedField: (role: string, record: T) => unknown;
}

// ============================================
// Debounce Helper
// ============================================

function useDebouncedCallback<Args extends unknown[]>(
  callback: (...args: Args) => void,
  delay: number
): (...args: Args) => void {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  return useCallback(
    (...args: Args) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        callback(...args);
      }, delay);
    },
    [callback, delay]
  );
}

// ============================================
// Main Hook
// ============================================

export function useDataBinding<T extends Record<string, unknown> = Record<string, unknown>>(
  options: UseDataBindingOptions
): UseDataBindingReturn<T> {
  const {
    source,
    mappings,
    features = [],
    initialQuery = {},
    autoFetch = true,
    subscribe = false,
    searchDebounceMs = 300,
    pageSize = 50,
  } = options;

  const { user } = useAuth();

  // State
  const [data, setData] = useState<T[]>([]);
  const [selectedItem, setSelectedItem] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);

  // Query state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filters, setFilters] = useState<QueryFilter[]>([]);
  const [orderBy, setOrderBy] = useState<OrderBy[]>(initialQuery.orderBy ?? []);
  const [offset, setOffset] = useState(0);

  // Refs
  const subscriptionRef = useRef<Subscription | null>(null);
  const isMountedRef = useRef(true);

  // Memoize data source
  const dataSource = useMemo<DataSource>(
    () => createDataSource(source),
    [source]
  );

  // Memoize feature checks
  const canSearch = features.includes('search');
  const canFilter = features.includes('filter');
  const canSort = features.includes('sort');
  const canCreate = features.includes('create');
  const canEdit = features.includes('edit_inline');
  const canDelete = features.includes('delete');

  // Build query options
  const buildQueryOptions = useCallback(
    (overrideOffset?: number): QueryOptions => {
      const whereClause: WhereClause[] = [
        ...(initialQuery.where ?? []),
        ...filters.map((f) => ({
          field: f.field,
          operator: f.operator,
          value: f.value,
        })),
      ];

      // Add search filter if search is active
      if (searchQuery && canSearch) {
        // Search across all mapped text fields using ilike
        const textMappings = Object.values(mappings);
        if (textMappings.length > 0) {
          // For simplicity, search in first mapped field
          // A more sophisticated implementation would support OR across fields
          whereClause.push({
            field: textMappings[0],
            operator: 'ilike',
            value: `%${searchQuery}%`,
          });
        }
      }

      return {
        where: whereClause.length > 0 ? whereClause : undefined,
        orderBy: orderBy.length > 0 ? orderBy : initialQuery.orderBy,
        limit: pageSize,
        offset: overrideOffset ?? offset,
        include: initialQuery.include,
        select: initialQuery.select,
      };
    },
    [initialQuery, filters, searchQuery, orderBy, offset, pageSize, mappings, canSearch]
  );

  // Fetch data
  const fetchData = useCallback(
    async (resetOffset = true) => {
      if (!user?.id) {
        setError('Not authenticated');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const service = getDataAPIService(user.id);
        const newOffset = resetOffset ? 0 : offset;
        const queryOptions = buildQueryOptions(newOffset);

        const result = await service.query<T>(dataSource, queryOptions);

        if (!isMountedRef.current) return;

        if (resetOffset) {
          setData(result.data);
          setOffset(0);
        } else {
          // Append for pagination
          setData((prev) => [...prev, ...result.data]);
        }

        setTotalCount(result.count);
        setHasMore(result.hasMore);
      } catch (err) {
        if (!isMountedRef.current) return;
        setError(err instanceof Error ? err.message : 'Failed to fetch data');
      } finally {
        if (isMountedRef.current) {
          setIsLoading(false);
        }
      }
    },
    [user?.id, dataSource, buildQueryOptions, offset]
  );

  // Subscribe to real-time updates
  useEffect(() => {
    if (!user?.id || !subscribe) {
      return;
    }

    // Clean up previous subscription
    if (subscriptionRef.current) {
      subscriptionRef.current.unsubscribe();
      subscriptionRef.current = null;
    }

    const service = getDataAPIService(user.id);
    const queryOptions = buildQueryOptions(0);

    const subscription = service.subscribe<T>(
      dataSource,
      (records: T[], event: DataChangeEvent) => {
        if (!isMountedRef.current) return;

        setData(records);

        // Update selected item if it changed
        if (selectedItem && event.type === 'update' && event.new) {
          const itemId = (selectedItem as Record<string, unknown>).id;
          if (event.new.id === itemId) {
            setSelectedItem(event.new as T);
          }
        }

        // Clear selection if item was deleted
        if (selectedItem && event.type === 'delete' && event.old) {
          const itemId = (selectedItem as Record<string, unknown>).id;
          if (event.old.id === itemId) {
            setSelectedItem(null);
          }
        }
      },
      {
        ...queryOptions,
        fetchInitial: true,
      }
    );

    subscriptionRef.current = subscription;

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
        subscriptionRef.current = null;
      }
    };
  }, [user?.id, subscribe, dataSource, buildQueryOptions, selectedItem]);

  // Auto-fetch on mount
  useEffect(() => {
    if (autoFetch && !subscribe) {
      fetchData(true);
    }
  }, [autoFetch, subscribe]);

  // Refetch when filters/sort change
  useEffect(() => {
    if (!subscribe) {
      fetchData(true);
    }
  }, [filters, orderBy, searchQuery]);

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
      }
    };
  }, []);

  // Debounced search
  const debouncedSetSearch = useDebouncedCallback(
    (query: string) => {
      setSearchQuery(query);
    },
    searchDebounceMs
  );

  // Actions
  const search = useCallback(
    (query: string) => {
      if (!canSearch) {
        console.warn('Search feature not enabled for this binding');
        return;
      }
      debouncedSetSearch(query);
    },
    [canSearch, debouncedSetSearch]
  );

  const filter = useCallback(
    (newFilters: QueryFilter[]) => {
      if (!canFilter) {
        console.warn('Filter feature not enabled for this binding');
        return;
      }
      setFilters(newFilters);
    },
    [canFilter]
  );

  const sort = useCallback(
    (newOrderBy: OrderBy[]) => {
      if (!canSort) {
        console.warn('Sort feature not enabled for this binding');
        return;
      }
      setOrderBy(newOrderBy);
    },
    [canSort]
  );

  const select = useCallback(
    (id: string) => {
      const item = data.find((d) => (d as Record<string, unknown>).id === id);
      setSelectedItem(item ?? null);
    },
    [data]
  );

  const clearSelection = useCallback(() => {
    setSelectedItem(null);
  }, []);

  const loadMore = useCallback(async () => {
    if (!hasMore || isLoading) return;
    setOffset((prev) => prev + pageSize);
    await fetchData(false);
  }, [hasMore, isLoading, pageSize, fetchData]);

  const refresh = useCallback(async () => {
    await fetchData(true);
  }, [fetchData]);

  const getMappedField = useCallback(
    (role: string, record: T): unknown => {
      const fieldName = mappings[role];
      if (!fieldName) return null;
      return record[fieldName] ?? null;
    },
    [mappings]
  );

  // Mutation functions (conditionally created)
  const create = useMemo(() => {
    if (!canCreate || !user?.id) return undefined;

    return async (createData: Partial<T>): Promise<T> => {
      const service = getDataAPIService(user.id);
      const result = await service.create<T>(dataSource, createData);
      // Refresh to get updated list
      await fetchData(true);
      return result;
    };
  }, [canCreate, user?.id, dataSource, fetchData]);

  const update = useMemo(() => {
    if (!canEdit || !user?.id) return undefined;

    return async (id: string, updateData: Partial<T>): Promise<T> => {
      const service = getDataAPIService(user.id);
      const result = await service.update<T>(dataSource, id, updateData);
      // Refresh to get updated list
      await fetchData(true);
      return result;
    };
  }, [canEdit, user?.id, dataSource, fetchData]);

  const remove = useMemo(() => {
    if (!canDelete || !user?.id) return undefined;

    return async (id: string): Promise<void> => {
      const service = getDataAPIService(user.id);
      await service.delete(dataSource, id);
      // Clear selection if deleted item was selected
      if (selectedItem && (selectedItem as Record<string, unknown>).id === id) {
        setSelectedItem(null);
      }
      // Refresh to get updated list
      await fetchData(true);
    };
  }, [canDelete, user?.id, dataSource, selectedItem, fetchData]);

  return {
    // Data
    data,
    selectedItem,
    isLoading,
    error,

    // Pagination
    hasMore,
    totalCount,
    loadMore,

    // Features
    search,
    filter,
    sort,

    // Selection
    select,
    clearSelection,

    // Mutations
    create,
    update,
    remove,

    // Actions
    refresh,
    getMappedField,
  };
}

export default useDataBinding;

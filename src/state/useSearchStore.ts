/**
 * StickerNest v2 - Search Store (Zustand)
 * ========================================
 *
 * State management for the unified search system.
 * Phase 3 of the Social Features Roadmap.
 *
 * ## Features
 *
 * - Unified search across canvases, users, and widgets
 * - Debounced search input
 * - Filter tabs for search type
 * - Pagination with "Load More"
 * - Loading and error states
 * - Search history (optional)
 *
 * ## Usage
 *
 * ```tsx
 * const { query, results, search, setFilter, loadMore, clearResults } = useSearchStore();
 *
 * // Perform search
 * await search('demo widgets');
 *
 * // Filter by type
 * setFilter('widgets');
 *
 * // Load more results
 * await loadMore();
 *
 * // Clear results
 * clearResults();
 * ```
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { SearchService } from '../services/SearchService';
import type {
  CanvasSearchResult,
  UserSearchResult,
  WidgetSearchResult,
} from '../services/SearchService';

// ============================================
// Types
// ============================================

export type SearchFilter = 'all' | 'canvases' | 'users' | 'widgets';

export interface SearchPagination {
  page: number;
  hasMore: boolean;
  total: number;
  totalPages: number;
}

export interface SearchResults {
  canvases: CanvasSearchResult[];
  users: UserSearchResult[];
  widgets: WidgetSearchResult[];
}

export interface SearchState {
  /** Current search query */
  query: string;

  /** Search results by type */
  results: SearchResults;

  /** Active filter tab */
  activeFilter: SearchFilter;

  /** Loading state */
  isLoading: boolean;

  /** Error message if any */
  error: string | null;

  /** Pagination info per type */
  pagination: {
    canvases: SearchPagination;
    users: SearchPagination;
    widgets: SearchPagination;
  };

  /** Search suggestions for autocomplete */
  suggestions: string[];

  /** Whether suggestions are loading */
  suggestionsLoading: boolean;

  /** Recent search queries (limited to 10) */
  recentSearches: string[];
}

export interface SearchActions {
  /** Perform a search with the given query */
  search: (query: string) => Promise<void>;

  /** Set the active filter */
  setFilter: (filter: SearchFilter) => void;

  /** Load more results for the current filter */
  loadMore: () => Promise<void>;

  /** Clear all search results */
  clearResults: () => void;

  /** Update the query (without searching) */
  setQuery: (query: string) => void;

  /** Get search suggestions */
  fetchSuggestions: (query: string) => Promise<void>;

  /** Clear suggestions */
  clearSuggestions: () => void;

  /** Add to recent searches */
  addToRecentSearches: (query: string) => void;

  /** Clear recent searches */
  clearRecentSearches: () => void;

  /** Reset the store */
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialPagination: SearchPagination = {
  page: 1,
  hasMore: false,
  total: 0,
  totalPages: 0,
};

const initialState: SearchState = {
  query: '',
  results: {
    canvases: [],
    users: [],
    widgets: [],
  },
  activeFilter: 'all',
  isLoading: false,
  error: null,
  pagination: {
    canvases: { ...initialPagination },
    users: { ...initialPagination },
    widgets: { ...initialPagination },
  },
  suggestions: [],
  suggestionsLoading: false,
  recentSearches: [],
};

// ============================================
// Store
// ============================================

export const useSearchStore = create<SearchState & SearchActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      search: async (query: string) => {
        const trimmedQuery = query.trim();
        if (!trimmedQuery) {
          get().clearResults();
          return;
        }

        set({ query: trimmedQuery, isLoading: true, error: null });

        try {
          const { activeFilter } = get();
          const result = await SearchService.searchAll(trimmedQuery, activeFilter);

          if (result) {
            set({
              results: {
                canvases: result.canvases.items,
                users: result.users.items,
                widgets: result.widgets.items,
              },
              pagination: {
                canvases: {
                  page: 1,
                  hasMore: result.canvases.items.length < result.canvases.total,
                  total: result.canvases.total,
                  totalPages: Math.ceil(result.canvases.total / 20),
                },
                users: {
                  page: 1,
                  hasMore: result.users.items.length < result.users.total,
                  total: result.users.total,
                  totalPages: Math.ceil(result.users.total / 20),
                },
                widgets: {
                  page: 1,
                  hasMore: result.widgets.items.length < result.widgets.total,
                  total: result.widgets.total,
                  totalPages: Math.ceil(result.widgets.total / 20),
                },
              },
              isLoading: false,
            });

            // Add to recent searches
            get().addToRecentSearches(trimmedQuery);
          } else {
            set({
              results: { canvases: [], users: [], widgets: [] },
              pagination: {
                canvases: { ...initialPagination },
                users: { ...initialPagination },
                widgets: { ...initialPagination },
              },
              isLoading: false,
            });
          }
        } catch (error) {
          console.error('[useSearchStore] Search failed:', error);
          set({
            error: error instanceof Error ? error.message : 'Search failed',
            isLoading: false,
          });
        }
      },

      setFilter: (filter: SearchFilter) => {
        const { query, activeFilter } = get();
        if (filter === activeFilter) return;

        set({ activeFilter: filter });

        // Re-search with new filter if we have a query
        if (query) {
          get().search(query);
        }
      },

      loadMore: async () => {
        const { query, activeFilter, pagination, isLoading } = get();

        if (isLoading || !query) return;

        // Determine which type to load more for
        const type = activeFilter === 'all' ? null : activeFilter;
        if (!type) {
          // For 'all', we'd need to load more for the type with results
          // For simplicity, we skip load more for 'all' filter
          return;
        }

        const currentPagination = pagination[type as keyof typeof pagination];
        if (!currentPagination.hasMore) return;

        set({ isLoading: true });

        try {
          const nextPage = currentPagination.page + 1;

          switch (type) {
            case 'canvases': {
              const result = await SearchService.searchCanvases(query, {
                page: nextPage,
                limit: 20,
              });
              set((state) => ({
                results: {
                  ...state.results,
                  canvases: [...state.results.canvases, ...result.items],
                },
                pagination: {
                  ...state.pagination,
                  canvases: {
                    page: nextPage,
                    hasMore: result.hasMore,
                    total: result.total,
                    totalPages: result.totalPages,
                  },
                },
              }));
              break;
            }
            case 'users': {
              const result = await SearchService.searchUsers(query, {
                page: nextPage,
                limit: 20,
              });
              set((state) => ({
                results: {
                  ...state.results,
                  users: [...state.results.users, ...result.items],
                },
                pagination: {
                  ...state.pagination,
                  users: {
                    page: nextPage,
                    hasMore: result.hasMore,
                    total: result.total,
                    totalPages: result.totalPages,
                  },
                },
              }));
              break;
            }
            case 'widgets': {
              const result = await SearchService.searchWidgets(query, {
                page: nextPage,
                limit: 20,
              });
              set((state) => ({
                results: {
                  ...state.results,
                  widgets: [...state.results.widgets, ...result.items],
                },
                pagination: {
                  ...state.pagination,
                  widgets: {
                    page: nextPage,
                    hasMore: result.hasMore,
                    total: result.total,
                    totalPages: result.totalPages,
                  },
                },
              }));
              break;
            }
          }

          set({ isLoading: false });
        } catch (error) {
          console.error('[useSearchStore] Load more failed:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to load more',
            isLoading: false,
          });
        }
      },

      clearResults: () => {
        set({
          query: '',
          results: { canvases: [], users: [], widgets: [] },
          pagination: {
            canvases: { ...initialPagination },
            users: { ...initialPagination },
            widgets: { ...initialPagination },
          },
          error: null,
        });
      },

      setQuery: (query: string) => {
        set({ query });
      },

      fetchSuggestions: async (query: string) => {
        if (!query || query.length < 2) {
          set({ suggestions: [] });
          return;
        }

        set({ suggestionsLoading: true });

        try {
          const suggestions = await SearchService.getSuggestions(query);
          set({ suggestions, suggestionsLoading: false });
        } catch (error) {
          console.error('[useSearchStore] Fetch suggestions failed:', error);
          set({ suggestions: [], suggestionsLoading: false });
        }
      },

      clearSuggestions: () => {
        set({ suggestions: [] });
      },

      addToRecentSearches: (query: string) => {
        set((state) => {
          const filtered = state.recentSearches.filter((q) => q !== query);
          return {
            recentSearches: [query, ...filtered].slice(0, 10),
          };
        });
      },

      clearRecentSearches: () => {
        set({ recentSearches: [] });
      },

      reset: () => {
        set(initialState);
      },
    }),
    { name: 'SearchStore', enabled: import.meta.env.DEV }
  )
);

// ============================================
// Selector Hooks
// ============================================

/**
 * Get all search results
 */
export const useSearchResults = () =>
  useSearchStore(useShallow((state) => state.results));

/**
 * Get canvas search results
 */
export const useCanvasResults = () =>
  useSearchStore(useShallow((state) => state.results.canvases));

/**
 * Get user search results
 */
export const useUserResults = () =>
  useSearchStore(useShallow((state) => state.results.users));

/**
 * Get widget search results
 */
export const useWidgetResults = () =>
  useSearchStore(useShallow((state) => state.results.widgets));

/**
 * Get search loading state
 */
export const useSearchLoading = () =>
  useSearchStore((state) => state.isLoading);

/**
 * Get search error
 */
export const useSearchError = () =>
  useSearchStore((state) => state.error);

/**
 * Get active filter
 */
export const useActiveFilter = () =>
  useSearchStore((state) => state.activeFilter);

/**
 * Get search query
 */
export const useSearchQuery = () =>
  useSearchStore((state) => state.query);

/**
 * Get search suggestions
 */
export const useSearchSuggestions = () =>
  useSearchStore(useShallow((state) => state.suggestions));

/**
 * Get recent searches
 */
export const useRecentSearches = () =>
  useSearchStore(useShallow((state) => state.recentSearches));

/**
 * Get total result count for current filter
 */
export const useTotalResults = () =>
  useSearchStore((state) => {
    const { activeFilter, pagination } = state;
    if (activeFilter === 'all') {
      return (
        pagination.canvases.total +
        pagination.users.total +
        pagination.widgets.total
      );
    }
    return pagination[activeFilter].total;
  });

/**
 * Check if there are more results to load
 */
export const useHasMoreResults = () =>
  useSearchStore((state) => {
    const { activeFilter, pagination } = state;
    if (activeFilter === 'all') {
      return (
        pagination.canvases.hasMore ||
        pagination.users.hasMore ||
        pagination.widgets.hasMore
      );
    }
    return pagination[activeFilter].hasMore;
  });

export default useSearchStore;

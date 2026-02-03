/**
 * StickerNest v2 - useSearchStore Tests
 * Comprehensive unit tests for the Search Store including:
 * - Initial state
 * - Search operations with filtering
 * - Pagination and load more
 * - Suggestions and recent searches
 * - Error handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useSearchStore, type SearchFilter } from '../useSearchStore';
import { SearchService } from '../../services/SearchService';

// Mock the SearchService
vi.mock('../../services/SearchService', () => ({
  SearchService: {
    searchAll: vi.fn(),
    searchCanvases: vi.fn(),
    searchUsers: vi.fn(),
    searchWidgets: vi.fn(),
    getSuggestions: vi.fn(),
  },
}));

describe('useSearchStore', () => {
  const mockCanvasResult = {
    id: 'canvas-1',
    title: 'Beautiful Stickers',
    description: 'A collection of beautiful stickers',
    thumbnailUrl: 'https://example.com/thumb.jpg',
    authorId: 'user-1',
    authorUsername: 'alice',
    likeCount: 10,
    createdAt: new Date().toISOString(),
  };

  const mockUserResult = {
    id: 'user-1',
    username: 'alice_designs',
    displayName: 'Alice Chen',
    avatarUrl: 'https://example.com/alice.jpg',
    bio: 'Sticker designer',
    followerCount: 100,
    isFollowing: false,
  };

  const mockWidgetResult = {
    id: 'widget-1',
    name: 'Clock Widget',
    description: 'A beautiful clock widget',
    thumbnailUrl: 'https://example.com/clock.jpg',
    authorId: 'user-2',
    authorUsername: 'bob',
    category: 'utility',
    installCount: 500,
  };

  const mockSearchAllResult = {
    canvases: { items: [mockCanvasResult], total: 1 },
    users: { items: [mockUserResult], total: 1 },
    widgets: { items: [mockWidgetResult], total: 1 },
  };

  // Reset store state before each test
  beforeEach(() => {
    useSearchStore.setState({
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
        canvases: { page: 1, hasMore: false, total: 0, totalPages: 0 },
        users: { page: 1, hasMore: false, total: 0, totalPages: 0 },
        widgets: { page: 1, hasMore: false, total: 0, totalPages: 0 },
      },
      suggestions: [],
      suggestionsLoading: false,
      recentSearches: [],
    });

    vi.clearAllMocks();
  });

  afterEach(() => {
    useSearchStore.getState().reset();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useSearchStore.getState();

      expect(state.query).toBe('');
      expect(state.results.canvases).toEqual([]);
      expect(state.results.users).toEqual([]);
      expect(state.results.widgets).toEqual([]);
      expect(state.activeFilter).toBe('all');
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.suggestions).toEqual([]);
      expect(state.suggestionsLoading).toBe(false);
      expect(state.recentSearches).toEqual([]);
    });
  });

  describe('search', () => {
    it('should perform search and update results', async () => {
      vi.mocked(SearchService.searchAll).mockResolvedValue(mockSearchAllResult);

      const { search } = useSearchStore.getState();
      await search('stickers');

      const state = useSearchStore.getState();
      expect(state.query).toBe('stickers');
      expect(state.results.canvases).toHaveLength(1);
      expect(state.results.users).toHaveLength(1);
      expect(state.results.widgets).toHaveLength(1);
      expect(state.isLoading).toBe(false);
    });

    it('should trim query whitespace', async () => {
      vi.mocked(SearchService.searchAll).mockResolvedValue(mockSearchAllResult);

      const { search } = useSearchStore.getState();
      await search('  stickers  ');

      expect(useSearchStore.getState().query).toBe('stickers');
      expect(SearchService.searchAll).toHaveBeenCalledWith('stickers', 'all');
    });

    it('should clear results for empty query', async () => {
      useSearchStore.setState({
        query: 'stickers',
        results: {
          canvases: [mockCanvasResult],
          users: [mockUserResult],
          widgets: [mockWidgetResult],
        },
      });

      const { search } = useSearchStore.getState();
      await search('   ');

      const state = useSearchStore.getState();
      expect(state.query).toBe('');
      expect(state.results.canvases).toEqual([]);
      expect(SearchService.searchAll).not.toHaveBeenCalled();
    });

    it('should set loading state during search', async () => {
      vi.mocked(SearchService.searchAll).mockImplementation(async () => {
        expect(useSearchStore.getState().isLoading).toBe(true);
        return mockSearchAllResult;
      });

      const { search } = useSearchStore.getState();
      await search('test');

      expect(useSearchStore.getState().isLoading).toBe(false);
    });

    it('should handle search errors', async () => {
      vi.mocked(SearchService.searchAll).mockRejectedValue(new Error('Search failed'));

      const { search } = useSearchStore.getState();
      await search('test');

      const state = useSearchStore.getState();
      expect(state.error).toBe('Search failed');
      expect(state.isLoading).toBe(false);
    });

    it('should update pagination state', async () => {
      vi.mocked(SearchService.searchAll).mockResolvedValue({
        canvases: { items: [mockCanvasResult], total: 50 },
        users: { items: [mockUserResult], total: 25 },
        widgets: { items: [mockWidgetResult], total: 100 },
      });

      const { search } = useSearchStore.getState();
      await search('test');

      const state = useSearchStore.getState();
      expect(state.pagination.canvases.total).toBe(50);
      expect(state.pagination.canvases.hasMore).toBe(true);
      expect(state.pagination.users.total).toBe(25);
      expect(state.pagination.widgets.total).toBe(100);
    });

    it('should add query to recent searches', async () => {
      vi.mocked(SearchService.searchAll).mockResolvedValue(mockSearchAllResult);

      const { search } = useSearchStore.getState();
      await search('stickers');

      expect(useSearchStore.getState().recentSearches).toContain('stickers');
    });

    it('should pass active filter to search', async () => {
      useSearchStore.setState({ activeFilter: 'canvases' });
      vi.mocked(SearchService.searchAll).mockResolvedValue(mockSearchAllResult);

      const { search } = useSearchStore.getState();
      await search('test');

      expect(SearchService.searchAll).toHaveBeenCalledWith('test', 'canvases');
    });

    it('should handle null result gracefully', async () => {
      vi.mocked(SearchService.searchAll).mockResolvedValue(null as any);

      const { search } = useSearchStore.getState();
      await search('test');

      const state = useSearchStore.getState();
      expect(state.results.canvases).toEqual([]);
      expect(state.results.users).toEqual([]);
      expect(state.results.widgets).toEqual([]);
    });
  });

  describe('setFilter', () => {
    it('should update active filter', () => {
      const { setFilter } = useSearchStore.getState();
      setFilter('canvases');

      expect(useSearchStore.getState().activeFilter).toBe('canvases');
    });

    it('should re-search with new filter if query exists', async () => {
      vi.mocked(SearchService.searchAll).mockResolvedValue(mockSearchAllResult);

      useSearchStore.setState({ query: 'stickers' });

      const { setFilter } = useSearchStore.getState();
      setFilter('users');

      // Wait for async search
      await vi.waitFor(() => {
        expect(SearchService.searchAll).toHaveBeenCalledWith('stickers', 'users');
      });
    });

    it('should not re-search if filter is the same', async () => {
      useSearchStore.setState({ query: 'stickers', activeFilter: 'canvases' });

      const { setFilter } = useSearchStore.getState();
      setFilter('canvases');

      expect(SearchService.searchAll).not.toHaveBeenCalled();
    });

    it('should not search if no query', () => {
      const { setFilter } = useSearchStore.getState();
      setFilter('users');

      expect(useSearchStore.getState().activeFilter).toBe('users');
      expect(SearchService.searchAll).not.toHaveBeenCalled();
    });
  });

  describe('loadMore', () => {
    beforeEach(() => {
      useSearchStore.setState({
        query: 'test',
        results: {
          canvases: [mockCanvasResult],
          users: [],
          widgets: [],
        },
        pagination: {
          canvases: { page: 1, hasMore: true, total: 50, totalPages: 3 },
          users: { page: 1, hasMore: false, total: 0, totalPages: 0 },
          widgets: { page: 1, hasMore: false, total: 0, totalPages: 0 },
        },
      });
    });

    it('should load more canvases when filter is canvases', async () => {
      useSearchStore.setState({ activeFilter: 'canvases' });

      const moreCanvases = { ...mockCanvasResult, id: 'canvas-2' };
      vi.mocked(SearchService.searchCanvases).mockResolvedValue({
        items: [moreCanvases],
        total: 50,
        hasMore: true,
        totalPages: 3,
      });

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      const state = useSearchStore.getState();
      expect(state.results.canvases).toHaveLength(2);
      expect(state.pagination.canvases.page).toBe(2);
      expect(SearchService.searchCanvases).toHaveBeenCalledWith('test', { page: 2, limit: 20 });
    });

    it('should load more users when filter is users', async () => {
      useSearchStore.setState({
        activeFilter: 'users',
        pagination: {
          ...useSearchStore.getState().pagination,
          users: { page: 1, hasMore: true, total: 50, totalPages: 3 },
        },
      });

      vi.mocked(SearchService.searchUsers).mockResolvedValue({
        items: [mockUserResult],
        total: 50,
        hasMore: true,
        totalPages: 3,
      });

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      expect(SearchService.searchUsers).toHaveBeenCalledWith('test', { page: 2, limit: 20 });
    });

    it('should load more widgets when filter is widgets', async () => {
      useSearchStore.setState({
        activeFilter: 'widgets',
        pagination: {
          ...useSearchStore.getState().pagination,
          widgets: { page: 1, hasMore: true, total: 50, totalPages: 3 },
        },
      });

      vi.mocked(SearchService.searchWidgets).mockResolvedValue({
        items: [mockWidgetResult],
        total: 50,
        hasMore: true,
        totalPages: 3,
      });

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      expect(SearchService.searchWidgets).toHaveBeenCalledWith('test', { page: 2, limit: 20 });
    });

    it('should not load more when filter is all', async () => {
      useSearchStore.setState({ activeFilter: 'all' });

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      expect(SearchService.searchCanvases).not.toHaveBeenCalled();
      expect(SearchService.searchUsers).not.toHaveBeenCalled();
      expect(SearchService.searchWidgets).not.toHaveBeenCalled();
    });

    it('should not load more if no more pages', async () => {
      useSearchStore.setState({
        activeFilter: 'canvases',
        pagination: {
          ...useSearchStore.getState().pagination,
          canvases: { page: 1, hasMore: false, total: 1, totalPages: 1 },
        },
      });

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      expect(SearchService.searchCanvases).not.toHaveBeenCalled();
    });

    it('should not load more if already loading', async () => {
      useSearchStore.setState({
        activeFilter: 'canvases',
        isLoading: true,
      });

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      expect(SearchService.searchCanvases).not.toHaveBeenCalled();
    });

    it('should not load more if no query', async () => {
      useSearchStore.setState({
        query: '',
        activeFilter: 'canvases',
      });

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      expect(SearchService.searchCanvases).not.toHaveBeenCalled();
    });

    it('should handle load more errors', async () => {
      useSearchStore.setState({ activeFilter: 'canvases' });
      vi.mocked(SearchService.searchCanvases).mockRejectedValue(new Error('Load failed'));

      const { loadMore } = useSearchStore.getState();
      await loadMore();

      const state = useSearchStore.getState();
      expect(state.error).toBe('Load failed');
      expect(state.isLoading).toBe(false);
    });
  });

  describe('clearResults', () => {
    it('should clear all results and reset pagination', () => {
      useSearchStore.setState({
        query: 'test',
        results: {
          canvases: [mockCanvasResult],
          users: [mockUserResult],
          widgets: [mockWidgetResult],
        },
        pagination: {
          canvases: { page: 3, hasMore: true, total: 50, totalPages: 3 },
          users: { page: 2, hasMore: false, total: 10, totalPages: 1 },
          widgets: { page: 1, hasMore: true, total: 100, totalPages: 5 },
        },
        error: 'Some error',
      });

      const { clearResults } = useSearchStore.getState();
      clearResults();

      const state = useSearchStore.getState();
      expect(state.query).toBe('');
      expect(state.results.canvases).toEqual([]);
      expect(state.results.users).toEqual([]);
      expect(state.results.widgets).toEqual([]);
      expect(state.pagination.canvases.page).toBe(1);
      expect(state.pagination.canvases.total).toBe(0);
      expect(state.error).toBeNull();
    });
  });

  describe('setQuery', () => {
    it('should update query without searching', () => {
      const { setQuery } = useSearchStore.getState();
      setQuery('new query');

      expect(useSearchStore.getState().query).toBe('new query');
      expect(SearchService.searchAll).not.toHaveBeenCalled();
    });
  });

  describe('fetchSuggestions', () => {
    it('should fetch suggestions for query', async () => {
      vi.mocked(SearchService.getSuggestions).mockResolvedValue([
        'stickers',
        'sticker art',
        'sticker pack',
      ]);

      const { fetchSuggestions } = useSearchStore.getState();
      await fetchSuggestions('stick');

      const state = useSearchStore.getState();
      expect(state.suggestions).toEqual(['stickers', 'sticker art', 'sticker pack']);
      expect(state.suggestionsLoading).toBe(false);
    });

    it('should not fetch suggestions for short query', async () => {
      const { fetchSuggestions } = useSearchStore.getState();
      await fetchSuggestions('s');

      expect(SearchService.getSuggestions).not.toHaveBeenCalled();
      expect(useSearchStore.getState().suggestions).toEqual([]);
    });

    it('should clear suggestions for empty query', async () => {
      useSearchStore.setState({ suggestions: ['existing', 'suggestions'] });

      const { fetchSuggestions } = useSearchStore.getState();
      await fetchSuggestions('');

      expect(useSearchStore.getState().suggestions).toEqual([]);
    });

    it('should set loading state during fetch', async () => {
      vi.mocked(SearchService.getSuggestions).mockImplementation(async () => {
        expect(useSearchStore.getState().suggestionsLoading).toBe(true);
        return [];
      });

      const { fetchSuggestions } = useSearchStore.getState();
      await fetchSuggestions('test');

      expect(useSearchStore.getState().suggestionsLoading).toBe(false);
    });

    it('should handle errors gracefully', async () => {
      vi.mocked(SearchService.getSuggestions).mockRejectedValue(new Error('Failed'));

      const { fetchSuggestions } = useSearchStore.getState();
      await fetchSuggestions('test');

      const state = useSearchStore.getState();
      expect(state.suggestions).toEqual([]);
      expect(state.suggestionsLoading).toBe(false);
    });
  });

  describe('clearSuggestions', () => {
    it('should clear suggestions', () => {
      useSearchStore.setState({ suggestions: ['a', 'b', 'c'] });

      const { clearSuggestions } = useSearchStore.getState();
      clearSuggestions();

      expect(useSearchStore.getState().suggestions).toEqual([]);
    });
  });

  describe('Recent Searches', () => {
    describe('addToRecentSearches', () => {
      it('should add query to recent searches', () => {
        const { addToRecentSearches } = useSearchStore.getState();
        addToRecentSearches('stickers');

        expect(useSearchStore.getState().recentSearches).toContain('stickers');
      });

      it('should move duplicate to front', () => {
        useSearchStore.setState({
          recentSearches: ['a', 'b', 'c'],
        });

        const { addToRecentSearches } = useSearchStore.getState();
        addToRecentSearches('b');

        const recent = useSearchStore.getState().recentSearches;
        expect(recent[0]).toBe('b');
        expect(recent.filter((q) => q === 'b')).toHaveLength(1);
      });

      it('should limit to 10 recent searches', () => {
        useSearchStore.setState({
          recentSearches: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
        });

        const { addToRecentSearches } = useSearchStore.getState();
        addToRecentSearches('11');

        const recent = useSearchStore.getState().recentSearches;
        expect(recent).toHaveLength(10);
        expect(recent[0]).toBe('11');
        expect(recent).not.toContain('10');
      });
    });

    describe('clearRecentSearches', () => {
      it('should clear recent searches', () => {
        useSearchStore.setState({
          recentSearches: ['a', 'b', 'c'],
        });

        const { clearRecentSearches } = useSearchStore.getState();
        clearRecentSearches();

        expect(useSearchStore.getState().recentSearches).toEqual([]);
      });
    });
  });

  describe('reset', () => {
    it('should reset to initial state', () => {
      useSearchStore.setState({
        query: 'test',
        results: {
          canvases: [mockCanvasResult],
          users: [mockUserResult],
          widgets: [mockWidgetResult],
        },
        activeFilter: 'users',
        isLoading: true,
        error: 'Error',
        suggestions: ['a', 'b'],
        recentSearches: ['x', 'y'],
      });

      const { reset } = useSearchStore.getState();
      reset();

      const state = useSearchStore.getState();
      expect(state.query).toBe('');
      expect(state.results.canvases).toEqual([]);
      expect(state.activeFilter).toBe('all');
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.suggestions).toEqual([]);
      expect(state.recentSearches).toEqual([]);
    });
  });
});

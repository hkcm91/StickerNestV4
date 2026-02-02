/**
 * StickerNest v2 - Search Service
 * ================================
 *
 * Unified service for searching canvases, users, and widgets.
 * Phase 3 of the Social Features Roadmap.
 *
 * ## Usage
 *
 * ```tsx
 * import { SearchService } from '@/services/SearchService';
 *
 * // Search canvases
 * const canvases = await SearchService.searchCanvases('landscape', { page: 1, limit: 20 });
 *
 * // Search users
 * const users = await SearchService.searchUsers('john', { page: 1, limit: 10 });
 *
 * // Search widgets
 * const widgets = await SearchService.searchWidgets('clock', { page: 1, limit: 20 });
 *
 * // Unified search
 * const all = await SearchService.searchAll('demo');
 * ```
 */

import {
  searchApi,
  type CanvasSearchResult,
  type UserSearchResult,
  type WidgetSearchResult,
  type UnifiedSearchResult,
} from './api/search';

// ============================================
// Types
// ============================================

export interface SearchOptions {
  page?: number;
  limit?: number;
}

export interface WidgetSearchOptions extends SearchOptions {
  type?: 'canvas_widget' | 'system_widget';
}

export interface SearchResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
}

// Re-export result types for convenience
export type {
  CanvasSearchResult,
  UserSearchResult,
  WidgetSearchResult,
  UnifiedSearchResult,
} from './api/search';

// ============================================
// Search Service
// ============================================

export const SearchService = {
  /**
   * Search canvases by name or description
   * Only returns public canvases
   */
  async searchCanvases(
    query: string,
    options: SearchOptions = {}
  ): Promise<SearchResult<CanvasSearchResult>> {
    const { page = 1, limit = 20 } = options;

    try {
      const response = await searchApi.searchCanvases(query, page, limit);

      if (response.success && response.data) {
        return {
          items: response.data.items,
          total: response.data.total,
          page: response.data.page,
          pageSize: response.data.pageSize,
          totalPages: response.data.totalPages,
          hasMore: response.data.page < response.data.totalPages,
        };
      }

      return {
        items: [],
        total: 0,
        page: 1,
        pageSize: limit,
        totalPages: 0,
        hasMore: false,
      };
    } catch (error) {
      console.error('[SearchService] Failed to search canvases:', error);
      return {
        items: [],
        total: 0,
        page: 1,
        pageSize: limit,
        totalPages: 0,
        hasMore: false,
      };
    }
  },

  /**
   * Search users by username or display name
   * Respects privacy settings (private profiles are hidden)
   */
  async searchUsers(
    query: string,
    options: SearchOptions = {}
  ): Promise<SearchResult<UserSearchResult>> {
    const { page = 1, limit = 20 } = options;

    try {
      const response = await searchApi.searchUsers(query, page, limit);

      if (response.success && response.data) {
        return {
          items: response.data.items,
          total: response.data.total,
          page: response.data.page,
          pageSize: response.data.pageSize,
          totalPages: response.data.totalPages,
          hasMore: response.data.page < response.data.totalPages,
        };
      }

      return {
        items: [],
        total: 0,
        page: 1,
        pageSize: limit,
        totalPages: 0,
        hasMore: false,
      };
    } catch (error) {
      console.error('[SearchService] Failed to search users:', error);
      return {
        items: [],
        total: 0,
        page: 1,
        pageSize: limit,
        totalPages: 0,
        hasMore: false,
      };
    }
  },

  /**
   * Search widgets by name, type, category, or tags
   * Only returns published widgets
   */
  async searchWidgets(
    query: string,
    options: WidgetSearchOptions = {}
  ): Promise<SearchResult<WidgetSearchResult>> {
    const { page = 1, limit = 20, type } = options;

    try {
      const response = await searchApi.searchWidgets(query, { page, limit, type });

      if (response.success && response.data) {
        return {
          items: response.data.items,
          total: response.data.total,
          page: response.data.page,
          pageSize: response.data.pageSize,
          totalPages: response.data.totalPages,
          hasMore: response.data.page < response.data.totalPages,
        };
      }

      return {
        items: [],
        total: 0,
        page: 1,
        pageSize: limit,
        totalPages: 0,
        hasMore: false,
      };
    } catch (error) {
      console.error('[SearchService] Failed to search widgets:', error);
      return {
        items: [],
        total: 0,
        page: 1,
        pageSize: limit,
        totalPages: 0,
        hasMore: false,
      };
    }
  },

  /**
   * Unified search across canvases, users, and widgets
   * Returns results from all types in a single response
   */
  async searchAll(
    query: string,
    type: 'all' | 'canvases' | 'users' | 'widgets' = 'all',
    options: SearchOptions = {}
  ): Promise<UnifiedSearchResult | null> {
    const { page = 1, limit = 20 } = options;

    try {
      const response = await searchApi.searchAll(query, type, page, limit);

      if (response.success && response.data) {
        return response.data;
      }

      return null;
    } catch (error) {
      console.error('[SearchService] Failed to perform unified search:', error);
      return null;
    }
  },

  /**
   * Get search suggestions for autocomplete
   * Returns an array of suggested search terms
   */
  async getSuggestions(query: string): Promise<string[]> {
    if (!query || query.length < 2) {
      return [];
    }

    try {
      const response = await searchApi.getSuggestions(query);

      if (response.success && response.data) {
        return response.data.suggestions;
      }

      return [];
    } catch (error) {
      console.error('[SearchService] Failed to get suggestions:', error);
      return [];
    }
  },
};

export default SearchService;

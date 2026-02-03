/**
 * SearchService Tests
 *
 * Tests for unified search operations: searching canvases, users, widgets,
 * unified search across all types, and autocomplete suggestions.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SearchService } from '../SearchService';
import type {
  CanvasSearchResult,
  UserSearchResult,
  WidgetSearchResult,
  UnifiedSearchResult,
} from '../api/search';

// Mock search results
const mockCanvasResult: CanvasSearchResult = {
  id: 'canvas-1',
  name: 'Amazing Landscape',
  slug: 'amazing-landscape',
  description: 'A beautiful landscape design',
  thumbnailUrl: 'https://example.com/thumb.png',
  visibility: 'public',
  viewCount: 150,
  createdAt: '2024-01-15T10:00:00Z',
  updatedAt: '2024-01-20T15:00:00Z',
  owner: {
    id: 'user-1',
    username: 'artist',
    displayName: 'Creative Artist',
    avatarUrl: 'https://example.com/avatar.png',
    isVerified: true,
  },
};

const mockUserResult: UserSearchResult = {
  id: 'user-1',
  username: 'john_doe',
  displayName: 'John Doe',
  avatarUrl: 'https://example.com/john.png',
  bio: 'Designer and creator',
  isVerified: true,
  isCreator: true,
  followerCount: 500,
  followingCount: 200,
  canvasCount: 25,
  createdAt: '2023-01-01T00:00:00Z',
};

const mockWidgetResult: WidgetSearchResult = {
  id: 'widget-1',
  slug: 'clock-widget',
  name: 'Digital Clock',
  description: 'A customizable digital clock widget',
  shortDescription: 'Digital clock',
  itemType: 'canvas_widget',
  category: 'utilities',
  tags: ['clock', 'time', 'utility'],
  thumbnailUrl: 'https://example.com/widget-thumb.png',
  previewUrls: ['https://example.com/preview1.png'],
  isFree: true,
  rating: 4.5,
  ratingCount: 100,
  downloads: 5000,
  installCount: 4500,
  isFeatured: true,
  isVerified: true,
  isOfficial: false,
  creator: {
    id: 'creator-1',
    username: 'widget_maker',
    displayName: 'Widget Maker',
    avatarUrl: 'https://example.com/creator.png',
    isVerified: true,
  },
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-15T00:00:00Z',
};

const mockUnifiedResult: UnifiedSearchResult = {
  canvases: {
    items: [mockCanvasResult],
    total: 1,
  },
  users: {
    items: [mockUserResult],
    total: 1,
  },
  widgets: {
    items: [mockWidgetResult],
    total: 1,
  },
  query: 'test',
  type: 'all',
  page: 1,
  pageSize: 20,
  total: 3,
  totalPages: 1,
};

// Mock searchApi
vi.mock('../api/search', () => ({
  searchApi: {
    searchCanvases: vi.fn(),
    searchUsers: vi.fn(),
    searchWidgets: vi.fn(),
    searchAll: vi.fn(),
    getSuggestions: vi.fn(),
  },
}));

import { searchApi } from '../api/search';

describe('SearchService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================
  // searchCanvases
  // ==========================================
  describe('searchCanvases', () => {
    it('should search canvases successfully', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [mockCanvasResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchCanvases('landscape');

      expect(result.items).toHaveLength(1);
      expect(result.items[0].name).toBe('Amazing Landscape');
      expect(result.total).toBe(1);
      expect(result.hasMore).toBe(false);
      expect(searchApi.searchCanvases).toHaveBeenCalledWith('landscape', 1, 20);
    });

    it('should handle pagination correctly', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [mockCanvasResult],
          total: 50,
          page: 2,
          pageSize: 10,
          totalPages: 5,
        },
      });

      const result = await SearchService.searchCanvases('test', { page: 2, limit: 10 });

      expect(result.page).toBe(2);
      expect(result.pageSize).toBe(10);
      expect(result.hasMore).toBe(true);
      expect(result.totalPages).toBe(5);
      expect(searchApi.searchCanvases).toHaveBeenCalledWith('test', 2, 10);
    });

    it('should return empty result when API fails', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: false,
        error: { message: 'Server error', code: 'SERVER_ERROR' },
      });

      const result = await SearchService.searchCanvases('test');

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });

    it('should handle network errors', async () => {
      vi.mocked(searchApi.searchCanvases).mockRejectedValue(new Error('Network error'));

      const result = await SearchService.searchCanvases('test');

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should use default options when not provided', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        },
      });

      await SearchService.searchCanvases('query');

      expect(searchApi.searchCanvases).toHaveBeenCalledWith('query', 1, 20);
    });

    it('should correctly calculate hasMore', async () => {
      // Last page case
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [mockCanvasResult],
          total: 20,
          page: 2,
          pageSize: 10,
          totalPages: 2,
        },
      });

      const result = await SearchService.searchCanvases('test', { page: 2 });

      expect(result.hasMore).toBe(false);
    });
  });

  // ==========================================
  // searchUsers
  // ==========================================
  describe('searchUsers', () => {
    it('should search users successfully', async () => {
      vi.mocked(searchApi.searchUsers).mockResolvedValue({
        success: true,
        data: {
          items: [mockUserResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchUsers('john');

      expect(result.items).toHaveLength(1);
      expect(result.items[0].username).toBe('john_doe');
      expect(result.items[0].isVerified).toBe(true);
      expect(searchApi.searchUsers).toHaveBeenCalledWith('john', 1, 20);
    });

    it('should handle pagination', async () => {
      vi.mocked(searchApi.searchUsers).mockResolvedValue({
        success: true,
        data: {
          items: [mockUserResult],
          total: 100,
          page: 5,
          pageSize: 10,
          totalPages: 10,
        },
      });

      const result = await SearchService.searchUsers('user', { page: 5, limit: 10 });

      expect(result.page).toBe(5);
      expect(result.hasMore).toBe(true);
    });

    it('should return empty result on failure', async () => {
      vi.mocked(searchApi.searchUsers).mockResolvedValue({
        success: false,
        error: { message: 'Search failed', code: 'SEARCH_ERROR' },
      });

      const result = await SearchService.searchUsers('test');

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should handle exceptions', async () => {
      vi.mocked(searchApi.searchUsers).mockRejectedValue(new Error('Connection failed'));

      const result = await SearchService.searchUsers('test');

      expect(result.items).toEqual([]);
    });

    it('should include user stats in results', async () => {
      vi.mocked(searchApi.searchUsers).mockResolvedValue({
        success: true,
        data: {
          items: [mockUserResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchUsers('john');

      expect(result.items[0].followerCount).toBe(500);
      expect(result.items[0].followingCount).toBe(200);
      expect(result.items[0].canvasCount).toBe(25);
    });
  });

  // ==========================================
  // searchWidgets
  // ==========================================
  describe('searchWidgets', () => {
    it('should search widgets successfully', async () => {
      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: true,
        data: {
          items: [mockWidgetResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchWidgets('clock');

      expect(result.items).toHaveLength(1);
      expect(result.items[0].name).toBe('Digital Clock');
      expect(result.items[0].category).toBe('utilities');
      expect(searchApi.searchWidgets).toHaveBeenCalledWith('clock', {
        page: 1,
        limit: 20,
        type: undefined,
      });
    });

    it('should filter by widget type', async () => {
      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: true,
        data: {
          items: [mockWidgetResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      await SearchService.searchWidgets('clock', { type: 'canvas_widget' });

      expect(searchApi.searchWidgets).toHaveBeenCalledWith('clock', {
        page: 1,
        limit: 20,
        type: 'canvas_widget',
      });
    });

    it('should handle system widget type', async () => {
      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: true,
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        },
      });

      await SearchService.searchWidgets('system', { type: 'system_widget' });

      expect(searchApi.searchWidgets).toHaveBeenCalledWith('system', {
        page: 1,
        limit: 20,
        type: 'system_widget',
      });
    });

    it('should handle pagination', async () => {
      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: true,
        data: {
          items: [mockWidgetResult],
          total: 45,
          page: 3,
          pageSize: 15,
          totalPages: 3,
        },
      });

      const result = await SearchService.searchWidgets('widget', { page: 3, limit: 15 });

      expect(result.page).toBe(3);
      expect(result.hasMore).toBe(false);
    });

    it('should return empty result on failure', async () => {
      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: false,
        error: { message: 'Search error', code: 'ERROR' },
      });

      const result = await SearchService.searchWidgets('test');

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should handle exceptions', async () => {
      vi.mocked(searchApi.searchWidgets).mockRejectedValue(new Error('API error'));

      const result = await SearchService.searchWidgets('test');

      expect(result.items).toEqual([]);
    });

    it('should include widget metadata in results', async () => {
      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: true,
        data: {
          items: [mockWidgetResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchWidgets('clock');

      expect(result.items[0].rating).toBe(4.5);
      expect(result.items[0].downloads).toBe(5000);
      expect(result.items[0].isFree).toBe(true);
      expect(result.items[0].isFeatured).toBe(true);
    });
  });

  // ==========================================
  // searchAll
  // ==========================================
  describe('searchAll', () => {
    it('should perform unified search successfully', async () => {
      vi.mocked(searchApi.searchAll).mockResolvedValue({
        success: true,
        data: mockUnifiedResult,
      });

      const result = await SearchService.searchAll('test');

      expect(result).not.toBeNull();
      expect(result!.canvases.items).toHaveLength(1);
      expect(result!.users.items).toHaveLength(1);
      expect(result!.widgets.items).toHaveLength(1);
      expect(result!.total).toBe(3);
      expect(searchApi.searchAll).toHaveBeenCalledWith('test', 'all', 1, 20);
    });

    it('should filter by type - canvases only', async () => {
      const canvasOnlyResult: UnifiedSearchResult = {
        ...mockUnifiedResult,
        users: { items: [], total: 0 },
        widgets: { items: [], total: 0 },
        type: 'canvases',
        total: 1,
      };

      vi.mocked(searchApi.searchAll).mockResolvedValue({
        success: true,
        data: canvasOnlyResult,
      });

      const result = await SearchService.searchAll('test', 'canvases');

      expect(result!.canvases.items).toHaveLength(1);
      expect(result!.users.items).toHaveLength(0);
      expect(result!.widgets.items).toHaveLength(0);
      expect(searchApi.searchAll).toHaveBeenCalledWith('test', 'canvases', 1, 20);
    });

    it('should filter by type - users only', async () => {
      vi.mocked(searchApi.searchAll).mockResolvedValue({
        success: true,
        data: {
          ...mockUnifiedResult,
          canvases: { items: [], total: 0 },
          widgets: { items: [], total: 0 },
          type: 'users',
        },
      });

      await SearchService.searchAll('test', 'users');

      expect(searchApi.searchAll).toHaveBeenCalledWith('test', 'users', 1, 20);
    });

    it('should filter by type - widgets only', async () => {
      vi.mocked(searchApi.searchAll).mockResolvedValue({
        success: true,
        data: {
          ...mockUnifiedResult,
          canvases: { items: [], total: 0 },
          users: { items: [], total: 0 },
          type: 'widgets',
        },
      });

      await SearchService.searchAll('test', 'widgets');

      expect(searchApi.searchAll).toHaveBeenCalledWith('test', 'widgets', 1, 20);
    });

    it('should handle pagination options', async () => {
      vi.mocked(searchApi.searchAll).mockResolvedValue({
        success: true,
        data: mockUnifiedResult,
      });

      await SearchService.searchAll('test', 'all', { page: 3, limit: 50 });

      expect(searchApi.searchAll).toHaveBeenCalledWith('test', 'all', 3, 50);
    });

    it('should return null on failure', async () => {
      vi.mocked(searchApi.searchAll).mockResolvedValue({
        success: false,
        error: { message: 'Search failed', code: 'ERROR' },
      });

      const result = await SearchService.searchAll('test');

      expect(result).toBeNull();
    });

    it('should return null on exception', async () => {
      vi.mocked(searchApi.searchAll).mockRejectedValue(new Error('Network error'));

      const result = await SearchService.searchAll('test');

      expect(result).toBeNull();
    });
  });

  // ==========================================
  // getSuggestions
  // ==========================================
  describe('getSuggestions', () => {
    it('should return search suggestions', async () => {
      const mockSuggestions = ['clock widget', 'clock design', 'clock template'];

      vi.mocked(searchApi.getSuggestions).mockResolvedValue({
        success: true,
        data: { suggestions: mockSuggestions },
      });

      const result = await SearchService.getSuggestions('clock');

      expect(result).toEqual(mockSuggestions);
      expect(searchApi.getSuggestions).toHaveBeenCalledWith('clock');
    });

    it('should return empty array for short queries', async () => {
      const result = await SearchService.getSuggestions('c');

      expect(result).toEqual([]);
      expect(searchApi.getSuggestions).not.toHaveBeenCalled();
    });

    it('should return empty array for empty query', async () => {
      const result = await SearchService.getSuggestions('');

      expect(result).toEqual([]);
      expect(searchApi.getSuggestions).not.toHaveBeenCalled();
    });

    it('should accept queries of exactly 2 characters', async () => {
      vi.mocked(searchApi.getSuggestions).mockResolvedValue({
        success: true,
        data: { suggestions: ['test'] },
      });

      const result = await SearchService.getSuggestions('ab');

      expect(result).toEqual(['test']);
      expect(searchApi.getSuggestions).toHaveBeenCalledWith('ab');
    });

    it('should return empty array on failure', async () => {
      vi.mocked(searchApi.getSuggestions).mockResolvedValue({
        success: false,
        error: { message: 'Suggestions failed', code: 'ERROR' },
      });

      const result = await SearchService.getSuggestions('test');

      expect(result).toEqual([]);
    });

    it('should return empty array on exception', async () => {
      vi.mocked(searchApi.getSuggestions).mockRejectedValue(new Error('API error'));

      const result = await SearchService.getSuggestions('test');

      expect(result).toEqual([]);
    });
  });

  // ==========================================
  // Response Transformations
  // ==========================================
  describe('Response Transformations', () => {
    it('should preserve all canvas properties', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [mockCanvasResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchCanvases('test');
      const canvas = result.items[0];

      expect(canvas.id).toBe('canvas-1');
      expect(canvas.name).toBe('Amazing Landscape');
      expect(canvas.slug).toBe('amazing-landscape');
      expect(canvas.description).toBe('A beautiful landscape design');
      expect(canvas.thumbnailUrl).toBe('https://example.com/thumb.png');
      expect(canvas.visibility).toBe('public');
      expect(canvas.viewCount).toBe(150);
      expect(canvas.owner.id).toBe('user-1');
      expect(canvas.owner.isVerified).toBe(true);
    });

    it('should preserve all user properties', async () => {
      vi.mocked(searchApi.searchUsers).mockResolvedValue({
        success: true,
        data: {
          items: [mockUserResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchUsers('test');
      const user = result.items[0];

      expect(user.id).toBe('user-1');
      expect(user.username).toBe('john_doe');
      expect(user.displayName).toBe('John Doe');
      expect(user.bio).toBe('Designer and creator');
      expect(user.isVerified).toBe(true);
      expect(user.isCreator).toBe(true);
    });

    it('should preserve all widget properties', async () => {
      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: true,
        data: {
          items: [mockWidgetResult],
          total: 1,
          page: 1,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchWidgets('test');
      const widget = result.items[0];

      expect(widget.id).toBe('widget-1');
      expect(widget.slug).toBe('clock-widget');
      expect(widget.name).toBe('Digital Clock');
      expect(widget.category).toBe('utilities');
      expect(widget.tags).toContain('clock');
      expect(widget.rating).toBe(4.5);
      expect(widget.downloads).toBe(5000);
      expect(widget.creator?.username).toBe('widget_maker');
    });
  });

  // ==========================================
  // Edge Cases
  // ==========================================
  describe('Edge Cases', () => {
    it('should handle null data in API response', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: undefined as any,
      });

      const result = await SearchService.searchCanvases('test');

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should handle empty search results', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        },
      });

      const result = await SearchService.searchCanvases('nonexistent');

      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
      expect(result.hasMore).toBe(false);
    });

    it('should handle special characters in query', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        },
      });

      await SearchService.searchCanvases('test&query=special');

      expect(searchApi.searchCanvases).toHaveBeenCalledWith('test&query=special', 1, 20);
    });

    it('should handle unicode characters in query', async () => {
      vi.mocked(searchApi.searchUsers).mockResolvedValue({
        success: true,
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        },
      });

      await SearchService.searchUsers('test');

      expect(searchApi.searchUsers).toHaveBeenCalled();
    });

    it('should handle very long queries', async () => {
      const longQuery = 'a'.repeat(1000);

      vi.mocked(searchApi.searchWidgets).mockResolvedValue({
        success: true,
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 20,
          totalPages: 0,
        },
      });

      await SearchService.searchWidgets(longQuery);

      expect(searchApi.searchWidgets).toHaveBeenCalledWith(longQuery, expect.any(Object));
    });

    it('should handle page number exceeding total pages', async () => {
      vi.mocked(searchApi.searchCanvases).mockResolvedValue({
        success: true,
        data: {
          items: [],
          total: 10,
          page: 100,
          pageSize: 20,
          totalPages: 1,
        },
      });

      const result = await SearchService.searchCanvases('test', { page: 100 });

      expect(result.hasMore).toBe(false);
    });
  });
});

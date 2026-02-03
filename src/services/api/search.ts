/**
 * Search API Module
 * Global search and autocomplete with privacy-aware user search
 * Phase 3 of the Social Features Roadmap
 */

import { request } from './client';
import { supabaseClient } from '../supabaseClient';
import type {
  ApiResponse,
  PaginatedResponse,
  ExtendedUserProfile,
  SearchResults,
  SearchQuery,
} from './types';

// ============================================
// Types
// ============================================

export interface SearchOptions {
  page?: number;
  limit?: number;
  type?: 'canvas_widget' | 'system_widget';
}

export interface CanvasSearchResult {
  id: string;
  name: string;
  slug?: string;
  description?: string;
  thumbnailUrl?: string;
  visibility: string;
  viewCount: number;
  createdAt: string;
  updatedAt?: string;
  owner: {
    id: string;
    username: string;
    displayName?: string;
    avatarUrl?: string;
    isVerified: boolean;
  };
}

export interface UserSearchResult {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  bio?: string;
  isVerified: boolean;
  isCreator: boolean;
  followerCount: number;
  followingCount: number;
  canvasCount: number;
  createdAt?: string;
}

export interface WidgetSearchResult {
  id: string;
  slug: string;
  name: string;
  description?: string;
  shortDescription?: string;
  itemType: string;
  category: string;
  tags: string[];
  thumbnailUrl?: string;
  previewUrls?: string[];
  isFree: boolean;
  oneTimePrice?: number;
  monthlyPrice?: number;
  yearlyPrice?: number;
  rating: number;
  ratingCount: number;
  downloads: number;
  installCount?: number;
  isFeatured: boolean;
  isVerified: boolean;
  isOfficial?: boolean;
  creator?: {
    id: string;
    username: string;
    displayName?: string;
    avatarUrl?: string;
    isVerified: boolean;
  };
  createdAt: string;
  updatedAt?: string;
}

export interface UnifiedSearchResult {
  canvases: {
    items: CanvasSearchResult[];
    total: number;
  };
  users: {
    items: UserSearchResult[];
    total: number;
  };
  widgets: {
    items: WidgetSearchResult[];
    total: number;
  };
  query: string;
  type: string;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// Enhanced user search result with relationship info
export interface EnhancedUserSearchResult extends ExtendedUserProfile {
  isFollowing: boolean;
  isFollower: boolean;
  isFriend: boolean; // Mutual followers are friends
}

// ============================================
// Search API
// ============================================

export const searchApi = {
  /**
   * Global search across all types
   */
  async search(query: SearchQuery): Promise<ApiResponse<SearchResults>> {
    const params = new URLSearchParams();
    params.set('q', query.q);
    if (query.type) params.set('type', query.type);
    if (query.page) params.set('page', String(query.page));
    if (query.pageSize) params.set('pageSize', String(query.pageSize));
    if (query.sortBy) params.set('sortBy', query.sortBy);
    return request<SearchResults>(`/search?${params.toString()}`, {
      method: 'GET',
    });
  },

  /**
   * Unified search across canvases, users, and widgets
   */
  async searchAll(
    q: string,
    type: 'all' | 'canvases' | 'users' | 'widgets' = 'all',
    page = 1,
    limit = 20
  ): Promise<ApiResponse<UnifiedSearchResult>> {
    const params = new URLSearchParams();
    params.set('q', q);
    params.set('type', type);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return request<UnifiedSearchResult>(`/search?${params.toString()}`, {
      method: 'GET',
    });
  },

  /**
   * Search canvases by name/description
   */
  async searchCanvases(
    q: string,
    page = 1,
    pageSize = 20
  ): Promise<ApiResponse<PaginatedResponse<CanvasSearchResult>>> {
    return request<PaginatedResponse<CanvasSearchResult>>(
      `/search/canvases?q=${encodeURIComponent(q)}&page=${page}&limit=${pageSize}`,
      { method: 'GET' }
    );
  },

  /**
   * Search users by username/display name
   */
  async searchUsers(
    q: string,
    page = 1,
    pageSize = 20
  ): Promise<ApiResponse<PaginatedResponse<UserSearchResult>>> {
    return request<PaginatedResponse<UserSearchResult>>(
      `/search/users?q=${encodeURIComponent(q)}&page=${page}&limit=${pageSize}`,
      { method: 'GET' }
    );
  },

  /**
   * Search widgets by name/type/category
   */
  async searchWidgets(
    q: string,
    options: SearchOptions = {}
  ): Promise<ApiResponse<PaginatedResponse<WidgetSearchResult>>> {
    const { page = 1, limit = 20, type } = options;
    const params = new URLSearchParams();
    params.set('q', q);
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (type) params.set('type', type);

    return request<PaginatedResponse<WidgetSearchResult>>(
      `/search/widgets?${params.toString()}`,
      { method: 'GET' }
    );
  },

  /**
   * Get search suggestions (autocomplete)
   */
  async getSuggestions(q: string): Promise<ApiResponse<{ suggestions: string[] }>> {
    return request<{ suggestions: string[] }>(
      `/search/suggestions?q=${encodeURIComponent(q)}`,
      { method: 'GET' }
    );
  },

  /**
   * Enhanced privacy-aware user search
   * Uses the database function that respects user privacy settings
   */
  async searchUsersEnhanced(
    q: string,
    options: {
      searchBy?: 'username' | 'email' | 'displayName' | 'all';
      page?: number;
      pageSize?: number;
    } = {}
  ): Promise<ApiResponse<PaginatedResponse<EnhancedUserSearchResult>>> {
    const { searchBy = 'all', page = 1, pageSize = 20 } = options;

    try {
      // Try Supabase RPC function first for privacy-aware search
      if (supabaseClient) {
        const offset = (page - 1) * pageSize;

        const { data, error } = await supabaseClient.rpc('search_users_with_privacy', {
          p_query: q,
          p_search_by: searchBy,
          p_limit: pageSize,
          p_offset: offset,
        });

        if (error) {
          console.warn('[searchApi] RPC error, falling back:', error);
          throw error;
        }

        if (data) {
          const items: EnhancedUserSearchResult[] = data.map(
            (row: {
              id: string;
              username: string;
              display_name: string | null;
              avatar_url: string | null;
              bio: string | null;
              is_verified: boolean;
              is_creator: boolean;
              follower_count: number;
              following_count: number;
              canvas_count: number;
              is_following: boolean;
              is_follower: boolean;
              is_friend: boolean;
            }) => ({
              id: row.id,
              username: row.username || 'user',
              displayName: row.display_name || row.username || 'User',
              email: undefined, // Never expose email in search results
              avatarUrl: row.avatar_url || undefined,
              bio: row.bio || undefined,
              isVerified: row.is_verified || false,
              isCreator: row.is_creator || false,
              followersCount: row.follower_count || 0,
              followingCount: row.following_count || 0,
              canvasCount: row.canvas_count || 0,
              createdAt: new Date().toISOString(),
              isFollowing: row.is_following || false,
              isFollower: row.is_follower || false,
              isFriend: row.is_friend || false,
              role: 'user' as const,
              stats: {
                publicCanvases: row.canvas_count || 0,
                followers: row.follower_count || 0,
                following: row.following_count || 0,
                totalViews: 0,
              },
            })
          );

          return {
            success: true,
            data: {
              items,
              total: items.length,
              page,
              pageSize,
              totalPages: Math.ceil(items.length / pageSize),
            },
          };
        }
      }

      // Fallback to regular search
      const basicResult = await searchApi.searchUsers(q, page, pageSize);
      if (basicResult.success && basicResult.data) {
        const items: EnhancedUserSearchResult[] = basicResult.data.items.map((user) => ({
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          email: undefined,
          avatarUrl: user.avatarUrl || undefined,
          bio: user.bio || undefined,
          isVerified: user.isVerified || false,
          isCreator: user.isCreator || false,
          role: 'user' as const,
          createdAt: user.createdAt || new Date().toISOString(),
          stats: {
            publicCanvases: user.canvasCount || 0,
            followers: user.followerCount || 0,
            following: user.followingCount || 0,
            totalViews: 0,
          },
          isFollowing: false,
          isFollower: false,
          isFriend: false,
        }));

        return {
          success: true,
          data: {
            ...basicResult.data,
            items,
          },
        };
      }

      return {
        success: false,
        error: { message: 'Search failed', code: 'SEARCH_ERROR' },
      };
    } catch (error) {
      console.error('[searchApi] Enhanced search failed:', error);
      return {
        success: false,
        error: { message: 'Search failed', code: 'SEARCH_ERROR' },
      };
    }
  },

  /**
   * Search users by exact email (for canvas invitations)
   * Only returns users who have enabled email search
   */
  async searchUserByEmail(
    email: string
  ): Promise<ApiResponse<EnhancedUserSearchResult | null>> {
    try {
      const result = await searchApi.searchUsersEnhanced(email, {
        searchBy: 'email',
        pageSize: 1,
      });

      if (result.success && result.data && result.data.items.length > 0) {
        return {
          success: true,
          data: result.data.items[0],
        };
      }

      return {
        success: true,
        data: null, // User not found or has email search disabled
      };
    } catch (error) {
      console.error('[searchApi] Email search failed:', error);
      return {
        success: false,
        error: { message: 'Email search failed', code: 'EMAIL_SEARCH_ERROR' },
      };
    }
  },
};

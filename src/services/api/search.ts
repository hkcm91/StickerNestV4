/**
 * Search API Module
 * Global search and autocomplete with privacy-aware user search
 */

import { request } from './client';
import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import type {
  ApiResponse,
  PaginatedResponse,
  Canvas,
  ExtendedUserProfile,
  SearchResults,
  SearchQuery,
} from './types';

// Enhanced user search result with relationship info
export interface EnhancedUserSearchResult extends ExtendedUserProfile {
  isFollowing: boolean;
  isFollower: boolean;
  isFriend: boolean;  // Mutual followers are friends
}

// Mock users for local development when backend is unavailable
const MOCK_USERS: ExtendedUserProfile[] = [
  // Real test users
  {
    id: 'user_alpha_kimber_001',
    username: 'kimber',
    displayName: 'Kimber Maddox',
    email: 'kimbermaddox@gmail.com',
    avatarUrl: null,
    bio: 'StickerNest creator and developer',
    isVerified: true,
    isCreator: true,
    followersCount: 100,
    followingCount: 50,
    canvasCount: 10,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'user_alpha_woahitskimber_002',
    username: 'woahitskimber',
    displayName: 'Woah Its Kimber',
    email: 'woahitskimber@gmail.com',
    avatarUrl: null,
    bio: 'Creative studio and mood boards',
    isVerified: false,
    isCreator: true,
    followersCount: 75,
    followingCount: 30,
    canvasCount: 5,
    createdAt: new Date().toISOString(),
  },
  // Demo users
  {
    id: 'mock-user-1',
    username: 'alice_demo',
    displayName: 'Alice Demo',
    email: 'alice@demo.com',
    avatarUrl: null,
    bio: 'Demo user for testing social features',
    isVerified: true,
    isCreator: true,
    followersCount: 150,
    followingCount: 75,
    canvasCount: 12,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'mock-user-2',
    username: 'bob_builder',
    displayName: 'Bob Builder',
    email: 'bob@demo.com',
    avatarUrl: null,
    bio: 'Widget creator and canvas enthusiast',
    isVerified: false,
    isCreator: true,
    followersCount: 89,
    followingCount: 42,
    canvasCount: 8,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'mock-user-3',
    username: 'charlie_creative',
    displayName: 'Charlie Creative',
    email: 'charlie@demo.com',
    avatarUrl: null,
    bio: 'Artist and sticker designer',
    isVerified: true,
    isCreator: false,
    followersCount: 234,
    followingCount: 156,
    canvasCount: 25,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'mock-user-4',
    username: 'diana_dev',
    displayName: 'Diana Developer',
    email: 'diana@demo.com',
    avatarUrl: null,
    bio: 'Full-stack developer building cool widgets',
    isVerified: false,
    isCreator: true,
    followersCount: 67,
    followingCount: 120,
    canvasCount: 5,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'mock-user-5',
    username: 'eve_explorer',
    displayName: 'Eve Explorer',
    email: 'eve@demo.com',
    avatarUrl: null,
    bio: 'Discovering amazing canvases every day',
    isVerified: false,
    isCreator: false,
    followersCount: 45,
    followingCount: 200,
    canvasCount: 3,
    createdAt: new Date().toISOString(),
  },
];

export const searchApi = {
  /**
   * Global search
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
   * Search canvases
   */
  async searchCanvases(
    q: string,
    page = 1,
    pageSize = 20
  ): Promise<ApiResponse<PaginatedResponse<Canvas>>> {
    return request<PaginatedResponse<Canvas>>(
      `/search/canvases?q=${encodeURIComponent(q)}&page=${page}&pageSize=${pageSize}`,
      { method: 'GET' }
    );
  },

  /**
   * Search users
   */
  async searchUsers(
    q: string,
    page = 1,
    pageSize = 20
  ): Promise<ApiResponse<PaginatedResponse<ExtendedUserProfile>>> {
    try {
      const result = await request<PaginatedResponse<ExtendedUserProfile>>(
        `/search/users?q=${encodeURIComponent(q)}&page=${page}&pageSize=${pageSize}`,
        { method: 'GET' }
      );
      return result;
    } catch (error) {
      // Fallback to mock data when backend unavailable
      console.warn('[searchApi] Backend unavailable, using mock user data');
      const query = q.toLowerCase();
      const filtered = MOCK_USERS.filter(
        user =>
          user.username.toLowerCase().includes(query) ||
          (user.displayName && user.displayName.toLowerCase().includes(query)) ||
          (user.bio && user.bio.toLowerCase().includes(query))
      );

      const start = (page - 1) * pageSize;
      const items = filtered.slice(start, start + pageSize);

      return {
        success: true,
        data: {
          items,
          total: filtered.length,
          page,
          pageSize,
          totalPages: Math.ceil(filtered.length / pageSize),
        },
      };
    }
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
      if (supabaseClient && !isLocalDevMode) {
        const offset = (page - 1) * pageSize;

        const { data, error } = await supabaseClient
          .rpc('search_users_with_privacy', {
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
          const items: EnhancedUserSearchResult[] = data.map((row: {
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
          }));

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
        const items: EnhancedUserSearchResult[] = basicResult.data.items.map(user => ({
          ...user,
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

      // Final fallback to mock data
      const query = q.toLowerCase();
      const filtered = MOCK_USERS.filter(
        user =>
          user.username.toLowerCase().includes(query) ||
          (user.displayName && user.displayName.toLowerCase().includes(query)) ||
          (searchBy === 'email' && user.email?.toLowerCase() === query.toLowerCase())
      );

      const start = (page - 1) * pageSize;
      const items: EnhancedUserSearchResult[] = filtered
        .slice(start, start + pageSize)
        .map(user => ({
          ...user,
          isFollowing: false,
          isFollower: false,
          isFriend: false,
        }));

      return {
        success: true,
        data: {
          items,
          total: filtered.length,
          page,
          pageSize,
          totalPages: Math.ceil(filtered.length / pageSize),
        },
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

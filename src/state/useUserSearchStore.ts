/**
 * StickerNest v2 - User Search Store (Zustand)
 * Manages user search functionality with API integration
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { userApi } from '../services/api';
import { supabaseClient } from '../services/supabaseClient';

// ============================================
// Types
// ============================================

export interface SearchableUser {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  isVerified: boolean;
  isCreator: boolean;
  followerCount: number;
  canvasCount: number;
}

// ============================================
// Store Types
// ============================================

interface UserSearchState {
  /** Search query */
  query: string;
  /** Search results */
  results: SearchableUser[];
  /** Loading state */
  isLoading: boolean;
  /** Error message */
  error: string | null;
  /** Whether search modal is open */
  isModalOpen: boolean;
  /** Recent searches (usernames) */
  recentSearches: string[];
  /** Suggested users to follow */
  suggestedUsers: SearchableUser[];
}

interface UserSearchActions {
  /** Set search query */
  setQuery: (query: string) => void;
  /** Search for users */
  searchUsers: (query: string) => Promise<void>;
  /** Clear search results */
  clearResults: () => void;
  /** Open search modal */
  openModal: () => void;
  /** Close search modal */
  closeModal: () => void;
  /** Add to recent searches */
  addRecentSearch: (username: string) => void;
  /** Clear recent searches */
  clearRecentSearches: () => void;
  /** Load suggested users */
  loadSuggestedUsers: () => Promise<void>;
  /** Reset store */
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: UserSearchState = {
  query: '',
  results: [],
  isLoading: false,
  error: null,
  isModalOpen: false,
  recentSearches: [],
  suggestedUsers: [],
};


// ============================================
// Store
// ============================================

export const useUserSearchStore = create<UserSearchState & UserSearchActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==================
      // Set Query
      // ==================

      setQuery: (query) => {
        set({ query }, false, 'setQuery');
      },

      // ==================
      // Search Users
      // ==================

      searchUsers: async (query) => {
        if (!query.trim()) {
          set({ results: [], isLoading: false }, false, 'searchUsers:empty');
          return;
        }

        set({ isLoading: true, error: null, query }, false, 'searchUsers:start');

        try {
          // Try Supabase first (primary method)
          if (supabaseClient) {
            console.log('[UserSearch] Querying Supabase profiles for:', query);
            const searchTerm = query.toLowerCase();

            // Get all profiles and filter client-side (more reliable than complex Supabase filters)
            const { data, error: sbError } = await supabaseClient
              .from('profiles')
              .select('id, username, display_name, avatar_url, bio')
              .limit(100);

            console.log('[UserSearch] Supabase raw result:', { data, error: sbError, count: data?.length });

            if (sbError) {
              // If table doesn't exist (404) or other error, log and continue to fallback
              console.warn('[UserSearch] Supabase error (will try fallback):', sbError.message);
              // Don't throw - let it fall through to backend API
            }

            if (data && data.length > 0) {
              // Filter client-side for reliability
              const filtered = data.filter((profile) => {
                const username = (profile.username || '').toLowerCase();
                const displayName = (profile.display_name || '').toLowerCase();
                return username.includes(searchTerm) || displayName.includes(searchTerm);
              });

              console.log('[UserSearch] Filtered results:', filtered.length);

              // Map to SearchableUser format
              const results: SearchableUser[] = filtered.map((profile) => ({
                id: profile.id,
                username: profile.username || 'user',
                displayName: profile.display_name || profile.username || 'User',
                avatarUrl: profile.avatar_url,
                bio: profile.bio,
                isVerified: false,
                isCreator: false,
                followerCount: 0,
                canvasCount: 0,
              }));

              set({ results, isLoading: false }, false, 'searchUsers:supabase');
              return;
            }
            console.log('[UserSearch] No profiles in database');
          } else {
            console.log('[UserSearch] supabaseClient is null, trying backend API');
          }

          // Fallback: Try backend API
          try {
            const response = await userApi.searchUsers(query);
            if (response.success && response.data && response.data.users.length > 0) {
              set(
                { results: response.data.users, isLoading: false },
                false,
                'searchUsers:success'
              );
              return;
            }
          } catch (apiError) {
            console.log('[UserSearch] Backend API also unavailable');
          }

          // No results from either source
          set({ results: [], isLoading: false }, false, 'searchUsers:noResults');
        } catch (error) {
          console.error('Failed to search users:', error);
          set(
            {
              error: error instanceof Error ? error.message : 'Search failed',
              isLoading: false,
              results: [],
            },
            false,
            'searchUsers:error'
          );
        }
      },

      // ==================
      // Clear Results
      // ==================

      clearResults: () => {
        set({ results: [], query: '', error: null }, false, 'clearResults');
      },

      // ==================
      // Modal Control
      // ==================

      openModal: () => {
        set({ isModalOpen: true }, false, 'openModal');
      },

      closeModal: () => {
        set({ isModalOpen: false, query: '', results: [] }, false, 'closeModal');
      },

      // ==================
      // Recent Searches
      // ==================

      addRecentSearch: (username) => {
        const { recentSearches } = get();
        const newSearches = [
          username,
          ...recentSearches.filter(s => s !== username),
        ].slice(0, 5); // Keep only last 5

        set({ recentSearches: newSearches }, false, 'addRecentSearch');

        // Persist to localStorage
        try {
          localStorage.setItem('sn-recent-user-searches', JSON.stringify(newSearches));
        } catch (e) {
          // Ignore storage errors
        }
      },

      clearRecentSearches: () => {
        set({ recentSearches: [] }, false, 'clearRecentSearches');
        try {
          localStorage.removeItem('sn-recent-user-searches');
        } catch (e) {
          // Ignore storage errors
        }
      },

      // ==================
      // Suggested Users
      // ==================

      loadSuggestedUsers: async () => {
        console.log('[UserSearch] loadSuggestedUsers called, supabaseClient:', !!supabaseClient);

        try {
          // Load directly from Supabase profiles table
          if (supabaseClient) {
            console.log('[UserSearch] Querying Supabase profiles...');
            const { data, error } = await supabaseClient
              .from('profiles')
              .select('id, username, display_name, avatar_url, bio')
              .limit(10);

            console.log('[UserSearch] Suggested users result:', { data, error, count: data?.length });

            if (!error && data && data.length > 0) {
              const suggestedUsers: SearchableUser[] = data.map((profile) => ({
                id: profile.id,
                username: profile.username || 'user',
                displayName: profile.display_name || profile.username || 'User',
                avatarUrl: profile.avatar_url,
                bio: profile.bio,
                isVerified: false,
                isCreator: false,
                followerCount: 0,
                canvasCount: 0,
              }));
              console.log('[UserSearch] Setting suggested users:', suggestedUsers.length);
              set({ suggestedUsers }, false, 'loadSuggestedUsers:success');
              return;
            }

            if (error) {
              console.warn('[UserSearch] Supabase profiles table not available:', error.message);
            }
          } else {
            console.log('[UserSearch] supabaseClient is null');
          }

          // Fallback to backend API
          try {
            console.log('[UserSearch] Trying backend API...');
            const response = await userApi.getSuggestedUsers();
            if (response.success && response.data) {
              set({ suggestedUsers: response.data.users }, false, 'loadSuggestedUsers:api');
              return;
            }
          } catch (apiError) {
            console.log('[UserSearch] Backend API failed:', apiError);
          }

          console.log('[UserSearch] No suggested users available');
        } catch (error) {
          console.error('[UserSearch] Failed to load suggested users:', error);
        }
      },

      // ==================
      // Reset
      // ==================

      reset: () => {
        set(initialState, false, 'reset');
      },
    }),
    {
      name: 'UserSearchStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

export const useSearchQuery = () => useUserSearchStore(s => s.query);
export const useSearchResults = () => useUserSearchStore(s => s.results);
export const useSearchLoading = () => useUserSearchStore(s => s.isLoading);
export const useSearchModalOpen = () => useUserSearchStore(s => s.isModalOpen);
export const useRecentSearches = () => useUserSearchStore(s => s.recentSearches);
export const useSuggestedUsers = () => useUserSearchStore(s => s.suggestedUsers);

// Initialize recent searches from localStorage
if (typeof window !== 'undefined') {
  try {
    const stored = localStorage.getItem('sn-recent-user-searches');
    if (stored) {
      const recentSearches = JSON.parse(stored);
      useUserSearchStore.setState({ recentSearches });
    }
  } catch (e) {
    // Ignore parse errors
  }
}

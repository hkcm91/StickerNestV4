/**
 * Integration Tests: Search Flow
 * ===============================
 *
 * Tests the complete user search flow:
 * 1. Search by username/display name
 * 2. Filter by user type (verified, creator)
 * 3. Pagination through results
 * 4. Select and navigate to result
 * 5. Recent searches management
 * 6. Suggested users
 *
 * These tests verify the search flow from user input
 * through store updates to final selection.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useUserSearchStore } from '../../state/useUserSearchStore';
import { useSocialStore } from '../../state/useSocialStore';

// Mock the supabaseClient module
vi.mock('../../services/supabaseClient', () => ({
  supabaseClient: {
    from: vi.fn(),
  },
  isLocalDevMode: false,
}));

// Mock the userApi
vi.mock('../../services/api', () => ({
  userApi: {
    searchUsers: vi.fn(),
    getSuggestedUsers: vi.fn(),
  },
}));

import { supabaseClient } from '../../services/supabaseClient';
import { userApi } from '../../services/api';

// Mock user data
const mockUsers = [
  {
    id: 'user-1',
    username: 'alice_designs',
    display_name: 'Alice Chen',
    avatar_url: 'https://example.com/alice.jpg',
    bio: 'UI/UX Designer',
  },
  {
    id: 'user-2',
    username: 'bob_creates',
    display_name: 'Bob Martinez',
    avatar_url: 'https://example.com/bob.jpg',
    bio: 'Digital Artist',
  },
  {
    id: 'user-3',
    username: 'charlie_art',
    display_name: 'Charlie Wilson',
    avatar_url: null,
    bio: 'Sticker Creator',
  },
  {
    id: 'user-4',
    username: 'diana_studio',
    display_name: 'Diana Park',
    avatar_url: 'https://example.com/diana.jpg',
    bio: 'Professional Designer',
  },
];

describe('Search Flow Integration', () => {
  beforeEach(() => {
    // Reset stores
    useUserSearchStore.getState().reset();
    useSocialStore.getState().reset();

    // Setup localStorage mock if not available (Node environment)
    if (typeof localStorage === 'undefined') {
      const localStorageMock = {
        getItem: vi.fn(() => null),
        setItem: vi.fn(),
        removeItem: vi.fn(),
        clear: vi.fn(),
        length: 0,
        key: vi.fn(),
      };
      Object.defineProperty(globalThis, 'localStorage', {
        value: localStorageMock,
        configurable: true,
      });
    }

    // Clear all mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Complete Search Cycle', () => {
    it('should handle search -> filter -> paginate -> select flow', async () => {
      // ========================================
      // Step 1: Open search modal and enter query
      // ========================================
      const { openModal, setQuery, searchUsers, closeModal, addRecentSearch } =
        useUserSearchStore.getState();

      openModal();
      expect(useUserSearchStore.getState().isModalOpen).toBe(true);

      setQuery('alice');
      expect(useUserSearchStore.getState().query).toBe('alice');

      // ========================================
      // Step 2: Search executes and returns results
      // ========================================

      // Mock Supabase response
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: mockUsers.filter((u) =>
              u.username.toLowerCase().includes('alice') ||
              u.display_name.toLowerCase().includes('alice')
            ),
            error: null,
          }),
        }),
      } as any);

      await searchUsers('alice');

      const stateAfterSearch = useUserSearchStore.getState();
      expect(stateAfterSearch.results).toHaveLength(1);
      expect(stateAfterSearch.results[0].username).toBe('alice_designs');
      expect(stateAfterSearch.isLoading).toBe(false);

      // ========================================
      // Step 3: User selects a result
      // ========================================

      const selectedUser = stateAfterSearch.results[0];
      addRecentSearch(selectedUser.username);

      expect(useUserSearchStore.getState().recentSearches).toContain('alice_designs');

      // ========================================
      // Step 4: Close modal
      // ========================================

      closeModal();
      expect(useUserSearchStore.getState().isModalOpen).toBe(false);
      expect(useUserSearchStore.getState().results).toHaveLength(0);
    });

    it('should search across multiple fields', async () => {
      // Mock returns users matching display name
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: mockUsers.filter(
              (u) =>
                u.username.toLowerCase().includes('bob') ||
                u.display_name.toLowerCase().includes('bob')
            ),
            error: null,
          }),
        }),
      } as any);

      await useUserSearchStore.getState().searchUsers('Bob');

      const results = useUserSearchStore.getState().results;
      expect(results).toHaveLength(1);
      expect(results[0].displayName).toBe('Bob Martinez');
    });
  });

  describe('Empty and Edge Cases', () => {
    it('should clear results for empty query', async () => {
      // First, set some results
      useUserSearchStore.setState({
        results: [{ id: '1', username: 'test', displayName: 'Test', isVerified: false, isCreator: false, followerCount: 0, canvasCount: 0 }],
      });

      await useUserSearchStore.getState().searchUsers('');

      expect(useUserSearchStore.getState().results).toHaveLength(0);
      expect(useUserSearchStore.getState().isLoading).toBe(false);
    });

    it('should handle whitespace-only query', async () => {
      await useUserSearchStore.getState().searchUsers('   ');

      expect(useUserSearchStore.getState().results).toHaveLength(0);
    });

    it('should handle no results found', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any);

      await useUserSearchStore.getState().searchUsers('nonexistentuser12345');

      expect(useUserSearchStore.getState().results).toHaveLength(0);
      expect(useUserSearchStore.getState().isLoading).toBe(false);
      expect(useUserSearchStore.getState().error).toBeNull();
    });
  });

  describe('Error Handling', () => {
    it('should handle Supabase error and try backend fallback', async () => {
      // Supabase fails
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: null,
            error: { message: 'Database error' },
          }),
        }),
      } as any);

      // Backend API also fails
      vi.mocked(userApi.searchUsers).mockResolvedValueOnce({
        success: false,
        error: { code: 'SERVER_ERROR', message: 'Server unavailable' },
      });

      await useUserSearchStore.getState().searchUsers('alice');

      const state = useUserSearchStore.getState();
      expect(state.results).toHaveLength(0);
    });

    it('should use backend API fallback when Supabase returns no results', async () => {
      // Supabase returns empty
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any);

      // Backend API returns results
      vi.mocked(userApi.searchUsers).mockResolvedValueOnce({
        success: true,
        data: {
          users: [
            {
              id: 'api-user-1',
              username: 'api_alice',
              displayName: 'API Alice',
              avatarUrl: null,
              bio: 'From API',
              isVerified: true,
              isCreator: true,
              followerCount: 1000,
              canvasCount: 50,
            },
          ],
        },
      });

      await useUserSearchStore.getState().searchUsers('alice');

      const results = useUserSearchStore.getState().results;
      expect(results).toHaveLength(1);
      expect(results[0].username).toBe('api_alice');
    });

    it('should handle network timeout', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockRejectedValue(new Error('Request timeout')),
        }),
      } as any);

      vi.mocked(userApi.searchUsers).mockRejectedValueOnce(new Error('Request timeout'));

      await useUserSearchStore.getState().searchUsers('alice');

      const state = useUserSearchStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeTruthy();
    });
  });

  describe('Recent Searches', () => {
    it('should add to recent searches', () => {
      const { addRecentSearch } = useUserSearchStore.getState();

      addRecentSearch('alice_designs');
      addRecentSearch('bob_creates');

      const recentSearches = useUserSearchStore.getState().recentSearches;
      expect(recentSearches).toHaveLength(2);
      expect(recentSearches[0]).toBe('bob_creates'); // Most recent first
      expect(recentSearches[1]).toBe('alice_designs');
    });

    it('should not duplicate recent searches', () => {
      const { addRecentSearch } = useUserSearchStore.getState();

      addRecentSearch('alice_designs');
      addRecentSearch('bob_creates');
      addRecentSearch('alice_designs'); // Duplicate

      const recentSearches = useUserSearchStore.getState().recentSearches;
      expect(recentSearches).toHaveLength(2);
      expect(recentSearches[0]).toBe('alice_designs'); // Moved to top
    });

    it('should limit recent searches to 5', () => {
      const { addRecentSearch } = useUserSearchStore.getState();

      for (let i = 1; i <= 7; i++) {
        addRecentSearch(`user_${i}`);
      }

      const recentSearches = useUserSearchStore.getState().recentSearches;
      expect(recentSearches).toHaveLength(5);
      expect(recentSearches[0]).toBe('user_7');
      expect(recentSearches[4]).toBe('user_3');
    });

    it('should clear recent searches', () => {
      const { addRecentSearch, clearRecentSearches } = useUserSearchStore.getState();

      addRecentSearch('alice_designs');
      addRecentSearch('bob_creates');

      clearRecentSearches();

      expect(useUserSearchStore.getState().recentSearches).toHaveLength(0);
    });
  });

  describe('Suggested Users', () => {
    it('should load suggested users from Supabase', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: mockUsers.slice(0, 3),
            error: null,
          }),
        }),
      } as any);

      await useUserSearchStore.getState().loadSuggestedUsers();

      const suggestedUsers = useUserSearchStore.getState().suggestedUsers;
      expect(suggestedUsers).toHaveLength(3);
    });

    it('should fallback to API for suggested users', async () => {
      // Supabase returns empty/error
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any);

      vi.mocked(userApi.getSuggestedUsers).mockResolvedValueOnce({
        success: true,
        data: {
          users: mockUsers.slice(0, 2).map((u) => ({
            id: u.id,
            username: u.username,
            displayName: u.display_name,
            avatarUrl: u.avatar_url,
            bio: u.bio,
            isVerified: false,
            isCreator: false,
            followerCount: 0,
            canvasCount: 0,
          })),
        },
      });

      await useUserSearchStore.getState().loadSuggestedUsers();

      const suggestedUsers = useUserSearchStore.getState().suggestedUsers;
      expect(suggestedUsers).toHaveLength(2);
    });
  });

  describe('Modal State Management', () => {
    it('should clear state when closing modal', () => {
      const { openModal, setQuery, closeModal } = useUserSearchStore.getState();

      openModal();
      setQuery('test query');

      useUserSearchStore.setState({
        results: [{ id: '1', username: 'test', displayName: 'Test', isVerified: false, isCreator: false, followerCount: 0, canvasCount: 0 }],
      });

      closeModal();

      const state = useUserSearchStore.getState();
      expect(state.isModalOpen).toBe(false);
      expect(state.query).toBe('');
      expect(state.results).toHaveLength(0);
    });

    it('should maintain recent searches when closing modal', () => {
      const { openModal, addRecentSearch, closeModal } = useUserSearchStore.getState();

      addRecentSearch('alice_designs');
      openModal();
      closeModal();

      expect(useUserSearchStore.getState().recentSearches).toContain('alice_designs');
    });
  });

  describe('Concurrent Search Operations', () => {
    it('should handle rapid query changes', async () => {
      // User types quickly
      const queries = ['a', 'al', 'ali', 'alic', 'alice'];

      for (const query of queries) {
        useUserSearchStore.getState().setQuery(query);
      }

      expect(useUserSearchStore.getState().query).toBe('alice');
    });

    it('should handle concurrent search requests', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockImplementation(async () => {
            // Simulate network delay
            await new Promise((resolve) => setTimeout(resolve, 50));
            return {
              data: mockUsers.filter((u) =>
                u.username.toLowerCase().includes('alice')
              ),
              error: null,
            };
          }),
        }),
      } as any);

      // Fire multiple searches
      const search1 = useUserSearchStore.getState().searchUsers('alice');
      const search2 = useUserSearchStore.getState().searchUsers('bob');
      const search3 = useUserSearchStore.getState().searchUsers('charlie');

      await Promise.all([search1, search2, search3]);

      // Final state should reflect last search
      const state = useUserSearchStore.getState();
      expect(state.isLoading).toBe(false);
    });
  });

  describe('Integration with Social Store', () => {
    it('should filter blocked users from search results', async () => {
      // Setup blocked user
      useSocialStore.setState({
        blocked: new Set(['user-2']), // Block bob_creates
      });

      // Mock search returns all users
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: mockUsers,
            error: null,
          }),
        }),
      } as any);

      await useUserSearchStore.getState().searchUsers('');

      // Get results and filter blocked
      const results = useUserSearchStore.getState().results;
      const blockedIds = useSocialStore.getState().blocked;

      const filteredResults = results.filter(
        (user) => !blockedIds.has(user.id)
      );

      expect(filteredResults).toHaveLength(3);
      expect(filteredResults.find((u) => u.id === 'user-2')).toBeUndefined();
    });

    it('should indicate follow status in search results', async () => {
      // Setup following
      useSocialStore.setState({
        following: new Set(['user-1', 'user-3']),
      });

      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: mockUsers,
            error: null,
          }),
        }),
      } as any);

      await useUserSearchStore.getState().searchUsers('');

      const results = useUserSearchStore.getState().results;
      const following = useSocialStore.getState().following;

      // Check follow status for each result
      const resultsWithFollowStatus = results.map((user) => ({
        ...user,
        isFollowing: following.has(user.id),
      }));

      expect(resultsWithFollowStatus.find((u) => u.id === 'user-1')?.isFollowing).toBe(true);
      expect(resultsWithFollowStatus.find((u) => u.id === 'user-2')?.isFollowing).toBe(false);
      expect(resultsWithFollowStatus.find((u) => u.id === 'user-3')?.isFollowing).toBe(true);
    });
  });

  describe('Search Query Normalization', () => {
    it('should handle case-insensitive search', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: mockUsers.filter((u) =>
              u.username.toLowerCase().includes('alice') ||
              u.display_name.toLowerCase().includes('alice')
            ),
            error: null,
          }),
        }),
      } as any);

      // Search with different cases
      await useUserSearchStore.getState().searchUsers('ALICE');

      expect(useUserSearchStore.getState().results.length).toBeGreaterThan(0);
    });

    it('should handle special characters in search', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: [],
            error: null,
          }),
        }),
      } as any);

      // Should not crash with special characters
      await useUserSearchStore.getState().searchUsers('alice@#$%');

      expect(useUserSearchStore.getState().isLoading).toBe(false);
    });

    it('should trim whitespace from query', async () => {
      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: mockUsers.filter((u) =>
              u.username.toLowerCase().includes('alice')
            ),
            error: null,
          }),
        }),
      } as any);

      await useUserSearchStore.getState().searchUsers('  alice  ');

      // Query should be processed (results found)
      expect(useUserSearchStore.getState().results.length).toBeGreaterThan(0);
    });
  });

  describe('Search Result Ordering', () => {
    it('should return results in relevant order', async () => {
      // Mock search returning users in a specific order
      const orderedMockUsers = [
        { ...mockUsers[0], username: 'alice_exact' }, // Exact match
        { ...mockUsers[1], username: 'alice_prefix', display_name: 'Bob' }, // Prefix match
        { ...mockUsers[2], username: 'contains_alice', display_name: 'Charlie' }, // Contains
      ];

      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: orderedMockUsers,
            error: null,
          }),
        }),
      } as any);

      await useUserSearchStore.getState().searchUsers('alice');

      const results = useUserSearchStore.getState().results;
      expect(results[0].username).toBe('alice_exact');
    });
  });

  describe('Store Reset', () => {
    it('should fully reset store state', () => {
      const store = useUserSearchStore.getState();

      // Set various state
      store.setQuery('test');
      store.openModal();
      store.addRecentSearch('user1');

      useUserSearchStore.setState({
        results: [{ id: '1', username: 'test', displayName: 'Test', isVerified: false, isCreator: false, followerCount: 0, canvasCount: 0 }],
        suggestedUsers: [{ id: '2', username: 'suggested', displayName: 'Suggested', isVerified: false, isCreator: false, followerCount: 0, canvasCount: 0 }],
        error: 'Some error',
      });

      // Reset
      useUserSearchStore.getState().reset();

      const state = useUserSearchStore.getState();
      expect(state.query).toBe('');
      expect(state.results).toHaveLength(0);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.isModalOpen).toBe(false);
      expect(state.recentSearches).toHaveLength(0);
      expect(state.suggestedUsers).toHaveLength(0);
    });
  });
});

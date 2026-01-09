/**
 * StickerNest v2 - useSocialStore Tests
 * Comprehensive unit tests for the Social Store including:
 * - Initialization and reset
 * - Relationship management (follow, unfollow, block, mute)
 * - Query functions (isFollowing, isBlocked, isFriend, etc.)
 * - Profile caching
 * - Online status management
 * - Privacy settings
 * - Optimistic updates and rollbacks
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useSocialStore } from '../useSocialStore';
import type { SocialProfile, SocialPrivacyMode } from '../useSocialStore';
import { SocialGraphService } from '../../services/social/SocialGraphService';

// Mock the SocialGraphService
vi.mock('../../services/social/SocialGraphService', () => ({
  SocialGraphService: {
    followUser: vi.fn(),
    unfollowUser: vi.fn(),
    getFollowing: vi.fn(),
    getFollowers: vi.fn(),
    getBlockedUsers: vi.fn(),
    blockUser: vi.fn(),
    unblockUser: vi.fn(),
  },
}));

describe('useSocialStore', () => {
  // Reset store state before each test
  beforeEach(() => {
    useSocialStore.setState({
      currentUserId: null,
      following: new Set(),
      followers: new Set(),
      blocked: new Set(),
      muted: new Set(),
      onlineFriends: new Set(),
      profileCache: new Map(),
      settings: {
        enabled: true,
        privacyMode: 'friends',
        showOnlineStatus: true,
        showActivityFeed: true,
        allowComments: true,
        showNotificationBadge: true,
      },
      isLoading: false,
      error: null,
      lastSyncAt: null,
    });

    // Reset all mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    // Clean up after each test
    useSocialStore.getState().reset();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useSocialStore.getState();

      expect(state.currentUserId).toBeNull();
      expect(state.following).toBeInstanceOf(Set);
      expect(state.following.size).toBe(0);
      expect(state.followers).toBeInstanceOf(Set);
      expect(state.followers.size).toBe(0);
      expect(state.blocked).toBeInstanceOf(Set);
      expect(state.blocked.size).toBe(0);
      expect(state.muted).toBeInstanceOf(Set);
      expect(state.muted.size).toBe(0);
      expect(state.onlineFriends).toBeInstanceOf(Set);
      expect(state.profileCache).toBeInstanceOf(Map);
      expect(state.settings.enabled).toBe(true);
      expect(state.settings.privacyMode).toBe('friends');
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
    });
  });

  describe('Initialization', () => {
    it('should initialize with user ID and sync relationships', async () => {
      const mockFollowing = [
        { id: 'user-1', username: 'alice', avatarUrl: null, bio: 'Bio 1' },
        { id: 'user-2', username: 'bob', avatarUrl: null, bio: 'Bio 2' },
      ];
      const mockFollowers = [
        { id: 'user-3', username: 'charlie', avatarUrl: null, bio: 'Bio 3' },
      ];
      const mockBlocked: unknown[] = [];

      vi.mocked(SocialGraphService.getFollowing).mockResolvedValue(mockFollowing);
      vi.mocked(SocialGraphService.getFollowers).mockResolvedValue(mockFollowers);
      vi.mocked(SocialGraphService.getBlockedUsers).mockResolvedValue(mockBlocked);

      const { initialize } = useSocialStore.getState();
      await initialize('current-user-id');

      const state = useSocialStore.getState();
      expect(state.currentUserId).toBe('current-user-id');
      expect(state.following.has('user-1')).toBe(true);
      expect(state.following.has('user-2')).toBe(true);
      expect(state.followers.has('user-3')).toBe(true);
      expect(state.isLoading).toBe(false);
      expect(state.lastSyncAt).toBeTruthy();
    });

    it('should set loading state during initialization', async () => {
      vi.mocked(SocialGraphService.getFollowing).mockResolvedValue([]);
      vi.mocked(SocialGraphService.getFollowers).mockResolvedValue([]);
      vi.mocked(SocialGraphService.getBlockedUsers).mockResolvedValue([]);

      const { initialize } = useSocialStore.getState();
      const initPromise = initialize('user-id');

      // Check loading state is true during initialization
      expect(useSocialStore.getState().isLoading).toBe(true);

      await initPromise;

      // Check loading state is false after initialization
      expect(useSocialStore.getState().isLoading).toBe(false);
    });

    it('should handle initialization errors', async () => {
      const error = new Error('Network error');
      vi.mocked(SocialGraphService.getFollowing).mockRejectedValue(error);

      const { initialize } = useSocialStore.getState();
      await initialize('user-id');

      const state = useSocialStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBe('Network error');
    });

    it('should use mock data when backend is unavailable', async () => {
      const backendError = new Error('Backend server unavailable');
      vi.mocked(SocialGraphService.getFollowing).mockRejectedValue(backendError);

      const { initialize } = useSocialStore.getState();
      await initialize('user-id');

      const state = useSocialStore.getState();
      expect(state.following.size).toBeGreaterThan(0); // Should have mock data
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull(); // Error cleared due to fallback
    });

    it('should reset store on reset', () => {
      useSocialStore.setState({
        currentUserId: 'user-123',
        following: new Set(['user-1', 'user-2']),
        followers: new Set(['user-3']),
      });

      const { reset } = useSocialStore.getState();
      reset();

      const state = useSocialStore.getState();
      expect(state.currentUserId).toBeNull();
      expect(state.following.size).toBe(0);
      expect(state.followers.size).toBe(0);
    });
  });

  describe('Relationship Management - Follow', () => {
    it('should follow a user', async () => {
      vi.mocked(SocialGraphService.followUser).mockResolvedValue();

      const { followUser } = useSocialStore.getState();
      await followUser('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(true);
      expect(state.error).toBeNull();
      expect(SocialGraphService.followUser).toHaveBeenCalledWith('user-1');
    });

    it('should not follow if already following', async () => {
      useSocialStore.setState({
        following: new Set(['user-1']),
      });

      const { followUser } = useSocialStore.getState();
      await followUser('user-1');

      expect(SocialGraphService.followUser).not.toHaveBeenCalled();
    });

    it('should not follow blocked users', async () => {
      useSocialStore.setState({
        blocked: new Set(['user-1']),
      });

      const { followUser } = useSocialStore.getState();
      await followUser('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(false);
      expect(state.error).toBe('Cannot follow a blocked user');
      expect(SocialGraphService.followUser).not.toHaveBeenCalled();
    });

    it('should rollback follow on error', async () => {
      const error = new Error('Follow failed');
      vi.mocked(SocialGraphService.followUser).mockRejectedValue(error);

      const { followUser } = useSocialStore.getState();
      await followUser('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(false);
      expect(state.error).toBe('Follow failed');
    });

    it('should unfollow a user', async () => {
      useSocialStore.setState({
        following: new Set(['user-1', 'user-2']),
      });
      vi.mocked(SocialGraphService.unfollowUser).mockResolvedValue();

      const { unfollowUser } = useSocialStore.getState();
      await unfollowUser('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(false);
      expect(state.following.has('user-2')).toBe(true);
      expect(state.error).toBeNull();
      expect(SocialGraphService.unfollowUser).toHaveBeenCalledWith('user-1');
    });

    it('should not unfollow if not following', async () => {
      const { unfollowUser } = useSocialStore.getState();
      await unfollowUser('user-1');

      expect(SocialGraphService.unfollowUser).not.toHaveBeenCalled();
    });

    it('should rollback unfollow on error', async () => {
      useSocialStore.setState({
        following: new Set(['user-1']),
      });
      const error = new Error('Unfollow failed');
      vi.mocked(SocialGraphService.unfollowUser).mockRejectedValue(error);

      const { unfollowUser } = useSocialStore.getState();
      await unfollowUser('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(true);
      expect(state.error).toBe('Unfollow failed');
    });

    it('should toggle follow - follow when not following', async () => {
      vi.mocked(SocialGraphService.followUser).mockResolvedValue();

      const { toggleFollow } = useSocialStore.getState();
      await toggleFollow('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(true);
    });

    it('should toggle follow - unfollow when following', async () => {
      useSocialStore.setState({
        following: new Set(['user-1']),
      });
      vi.mocked(SocialGraphService.unfollowUser).mockResolvedValue();

      const { toggleFollow } = useSocialStore.getState();
      await toggleFollow('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(false);
    });
  });

  describe('Relationship Management - Block', () => {
    it('should block a user', async () => {
      vi.mocked(SocialGraphService.blockUser).mockResolvedValue();

      const { blockUser } = useSocialStore.getState();
      await blockUser('user-1');

      const state = useSocialStore.getState();
      expect(state.blocked.has('user-1')).toBe(true);
      expect(state.error).toBeNull();
      expect(SocialGraphService.blockUser).toHaveBeenCalledWith('user-1');
    });

    it('should not block if already blocked', async () => {
      useSocialStore.setState({
        blocked: new Set(['user-1']),
      });

      const { blockUser } = useSocialStore.getState();
      await blockUser('user-1');

      expect(SocialGraphService.blockUser).not.toHaveBeenCalled();
    });

    it('should unfollow when blocking a user', async () => {
      useSocialStore.setState({
        following: new Set(['user-1']),
      });
      vi.mocked(SocialGraphService.blockUser).mockResolvedValue();

      const { blockUser } = useSocialStore.getState();
      await blockUser('user-1');

      const state = useSocialStore.getState();
      expect(state.blocked.has('user-1')).toBe(true);
      expect(state.following.has('user-1')).toBe(false);
    });

    it('should rollback block on error', async () => {
      const error = new Error('Block failed');
      vi.mocked(SocialGraphService.blockUser).mockRejectedValue(error);

      const { blockUser } = useSocialStore.getState();
      await blockUser('user-1');

      const state = useSocialStore.getState();
      expect(state.blocked.has('user-1')).toBe(false);
      expect(state.error).toBe('Block failed');
    });

    it('should unblock a user', async () => {
      useSocialStore.setState({
        blocked: new Set(['user-1', 'user-2']),
      });
      vi.mocked(SocialGraphService.unblockUser).mockResolvedValue();

      const { unblockUser } = useSocialStore.getState();
      await unblockUser('user-1');

      const state = useSocialStore.getState();
      expect(state.blocked.has('user-1')).toBe(false);
      expect(state.blocked.has('user-2')).toBe(true);
      expect(state.error).toBeNull();
      expect(SocialGraphService.unblockUser).toHaveBeenCalledWith('user-1');
    });

    it('should not unblock if not blocked', async () => {
      const { unblockUser } = useSocialStore.getState();
      await unblockUser('user-1');

      expect(SocialGraphService.unblockUser).not.toHaveBeenCalled();
    });

    it('should rollback unblock on error', async () => {
      useSocialStore.setState({
        blocked: new Set(['user-1']),
      });
      const error = new Error('Unblock failed');
      vi.mocked(SocialGraphService.unblockUser).mockRejectedValue(error);

      const { unblockUser } = useSocialStore.getState();
      await unblockUser('user-1');

      const state = useSocialStore.getState();
      expect(state.blocked.has('user-1')).toBe(true);
      expect(state.error).toBe('Unblock failed');
    });
  });

  describe('Relationship Management - Mute', () => {
    it('should mute a user', () => {
      const { muteUser } = useSocialStore.getState();
      muteUser('user-1');

      const state = useSocialStore.getState();
      expect(state.muted.has('user-1')).toBe(true);
    });

    it('should mute multiple users', () => {
      const { muteUser } = useSocialStore.getState();
      muteUser('user-1');
      muteUser('user-2');
      muteUser('user-3');

      const state = useSocialStore.getState();
      expect(state.muted.size).toBe(3);
      expect(state.muted.has('user-1')).toBe(true);
      expect(state.muted.has('user-2')).toBe(true);
      expect(state.muted.has('user-3')).toBe(true);
    });

    it('should unmute a user', () => {
      useSocialStore.setState({
        muted: new Set(['user-1', 'user-2']),
      });

      const { unmuteUser } = useSocialStore.getState();
      unmuteUser('user-1');

      const state = useSocialStore.getState();
      expect(state.muted.has('user-1')).toBe(false);
      expect(state.muted.has('user-2')).toBe(true);
    });
  });

  describe('Query Functions', () => {
    beforeEach(() => {
      useSocialStore.setState({
        following: new Set(['user-1', 'user-2']),
        followers: new Set(['user-1', 'user-3']),
        blocked: new Set(['user-4']),
        muted: new Set(['user-5']),
        onlineFriends: new Set(['user-1']),
      });
    });

    it('should check if following a user', () => {
      const { isFollowing } = useSocialStore.getState();

      expect(isFollowing('user-1')).toBe(true);
      expect(isFollowing('user-2')).toBe(true);
      expect(isFollowing('user-3')).toBe(false);
    });

    it('should check if a user is a follower', () => {
      const { isFollower } = useSocialStore.getState();

      expect(isFollower('user-1')).toBe(true);
      expect(isFollower('user-3')).toBe(true);
      expect(isFollower('user-2')).toBe(false);
    });

    it('should check if a user is blocked', () => {
      const { isBlocked } = useSocialStore.getState();

      expect(isBlocked('user-4')).toBe(true);
      expect(isBlocked('user-1')).toBe(false);
    });

    it('should check if a user is muted', () => {
      const { isMuted } = useSocialStore.getState();

      expect(isMuted('user-5')).toBe(true);
      expect(isMuted('user-1')).toBe(false);
    });

    it('should check if a user is online', () => {
      const { isOnline } = useSocialStore.getState();

      expect(isOnline('user-1')).toBe(true);
      expect(isOnline('user-2')).toBe(false);
    });

    it('should check if a user is a friend (mutual follow)', () => {
      const { isFriend } = useSocialStore.getState();

      expect(isFriend('user-1')).toBe(true); // Both following and follower
      expect(isFriend('user-2')).toBe(false); // Only following
      expect(isFriend('user-3')).toBe(false); // Only follower
    });
  });

  describe('Profile Cache', () => {
    it('should cache a profile', () => {
      const profile: SocialProfile = {
        id: 'user-1',
        username: 'alice',
        avatarUrl: 'https://example.com/avatar.jpg',
        bio: 'Test bio',
        fetchedAt: Date.now(),
      };

      const { cacheProfile } = useSocialStore.getState();
      cacheProfile(profile);

      const state = useSocialStore.getState();
      expect(state.profileCache.has('user-1')).toBe(true);
      expect(state.profileCache.get('user-1')?.username).toBe('alice');
    });

    it('should get cached profile', () => {
      const profile: SocialProfile = {
        id: 'user-1',
        username: 'alice',
        avatarUrl: null,
        bio: null,
        fetchedAt: Date.now(),
      };

      useSocialStore.setState({
        profileCache: new Map([['user-1', profile]]),
      });

      const { getCachedProfile } = useSocialStore.getState();
      const cached = getCachedProfile('user-1');

      expect(cached).toBeDefined();
      expect(cached?.username).toBe('alice');
    });

    it('should return undefined for non-cached profile', () => {
      const { getCachedProfile } = useSocialStore.getState();
      const cached = getCachedProfile('non-existent');

      expect(cached).toBeUndefined();
    });

    it('should update fetchedAt when caching profile', () => {
      const beforeTime = Date.now();

      const profile: SocialProfile = {
        id: 'user-1',
        username: 'alice',
        avatarUrl: null,
        bio: null,
        fetchedAt: beforeTime - 10000,
      };

      const { cacheProfile } = useSocialStore.getState();
      cacheProfile(profile);

      const cached = useSocialStore.getState().profileCache.get('user-1');
      expect(cached?.fetchedAt).toBeGreaterThanOrEqual(beforeTime);
    });

    it('should clear stale profiles', () => {
      const now = Date.now();
      const oldProfile: SocialProfile = {
        id: 'user-old',
        username: 'old',
        avatarUrl: null,
        bio: null,
        fetchedAt: now - 10 * 60 * 1000, // 10 minutes ago
      };
      const recentProfile: SocialProfile = {
        id: 'user-recent',
        username: 'recent',
        avatarUrl: null,
        bio: null,
        fetchedAt: now - 1 * 60 * 1000, // 1 minute ago
      };

      useSocialStore.setState({
        profileCache: new Map([
          ['user-old', oldProfile],
          ['user-recent', recentProfile],
        ]),
      });

      const { clearStaleProfiles } = useSocialStore.getState();
      clearStaleProfiles(5 * 60 * 1000); // 5 minutes max age

      const cache = useSocialStore.getState().profileCache;
      expect(cache.has('user-old')).toBe(false);
      expect(cache.has('user-recent')).toBe(true);
    });

    it('should use default max age when clearing stale profiles', () => {
      const now = Date.now();
      const oldProfile: SocialProfile = {
        id: 'user-old',
        username: 'old',
        avatarUrl: null,
        bio: null,
        fetchedAt: now - 10 * 60 * 1000, // 10 minutes ago
      };

      useSocialStore.setState({
        profileCache: new Map([['user-old', oldProfile]]),
      });

      const { clearStaleProfiles } = useSocialStore.getState();
      clearStaleProfiles(); // Use default 5 minutes

      const cache = useSocialStore.getState().profileCache;
      expect(cache.has('user-old')).toBe(false);
    });
  });

  describe('Online Status Management', () => {
    it('should set online friends', () => {
      const { setOnlineFriends } = useSocialStore.getState();
      setOnlineFriends(['user-1', 'user-2', 'user-3']);

      const state = useSocialStore.getState();
      expect(state.onlineFriends.size).toBe(3);
      expect(state.onlineFriends.has('user-1')).toBe(true);
      expect(state.onlineFriends.has('user-2')).toBe(true);
      expect(state.onlineFriends.has('user-3')).toBe(true);
    });

    it('should replace existing online friends when setting', () => {
      useSocialStore.setState({
        onlineFriends: new Set(['user-1', 'user-2']),
      });

      const { setOnlineFriends } = useSocialStore.getState();
      setOnlineFriends(['user-3', 'user-4']);

      const state = useSocialStore.getState();
      expect(state.onlineFriends.size).toBe(2);
      expect(state.onlineFriends.has('user-1')).toBe(false);
      expect(state.onlineFriends.has('user-3')).toBe(true);
    });

    it('should add online friend', () => {
      const { addOnlineFriend } = useSocialStore.getState();
      addOnlineFriend('user-1');

      const state = useSocialStore.getState();
      expect(state.onlineFriends.has('user-1')).toBe(true);
    });

    it('should add multiple online friends', () => {
      const { addOnlineFriend } = useSocialStore.getState();
      addOnlineFriend('user-1');
      addOnlineFriend('user-2');
      addOnlineFriend('user-3');

      const state = useSocialStore.getState();
      expect(state.onlineFriends.size).toBe(3);
    });

    it('should remove online friend', () => {
      useSocialStore.setState({
        onlineFriends: new Set(['user-1', 'user-2', 'user-3']),
      });

      const { removeOnlineFriend } = useSocialStore.getState();
      removeOnlineFriend('user-2');

      const state = useSocialStore.getState();
      expect(state.onlineFriends.size).toBe(2);
      expect(state.onlineFriends.has('user-2')).toBe(false);
      expect(state.onlineFriends.has('user-1')).toBe(true);
      expect(state.onlineFriends.has('user-3')).toBe(true);
    });
  });

  describe('Settings Management', () => {
    it('should update settings partially', () => {
      const { updateSettings } = useSocialStore.getState();
      updateSettings({
        showOnlineStatus: false,
        allowComments: false,
      });

      const state = useSocialStore.getState();
      expect(state.settings.showOnlineStatus).toBe(false);
      expect(state.settings.allowComments).toBe(false);
      // Other settings should remain unchanged
      expect(state.settings.enabled).toBe(true);
      expect(state.settings.privacyMode).toBe('friends');
    });

    it('should update single setting', () => {
      const { updateSettings } = useSocialStore.getState();
      updateSettings({ showActivityFeed: false });

      const state = useSocialStore.getState();
      expect(state.settings.showActivityFeed).toBe(false);
    });

    it('should toggle social layer enabled state', () => {
      const { toggleSocialLayer } = useSocialStore.getState();

      toggleSocialLayer();
      expect(useSocialStore.getState().settings.enabled).toBe(false);

      toggleSocialLayer();
      expect(useSocialStore.getState().settings.enabled).toBe(true);
    });

    it('should set privacy mode to public', () => {
      const { setPrivacyMode } = useSocialStore.getState();
      setPrivacyMode('public');

      const state = useSocialStore.getState();
      expect(state.settings.privacyMode).toBe('public');
    });

    it('should set privacy mode to hidden', () => {
      const { setPrivacyMode } = useSocialStore.getState();
      setPrivacyMode('hidden');

      const state = useSocialStore.getState();
      expect(state.settings.privacyMode).toBe('hidden');
    });

    it('should set privacy mode to friends', () => {
      useSocialStore.setState({
        settings: {
          enabled: true,
          privacyMode: 'public',
          showOnlineStatus: true,
          showActivityFeed: true,
          allowComments: true,
          showNotificationBadge: true,
        },
      });

      const { setPrivacyMode } = useSocialStore.getState();
      setPrivacyMode('friends');

      const state = useSocialStore.getState();
      expect(state.settings.privacyMode).toBe('friends');
    });
  });

  describe('Sync Relationships', () => {
    it('should sync relationships from backend', async () => {
      useSocialStore.setState({
        currentUserId: 'current-user',
      });

      const mockFollowing = [
        { id: 'user-1', username: 'alice', avatarUrl: null, bio: 'Bio 1' },
      ];
      const mockFollowers = [
        { id: 'user-2', username: 'bob', avatarUrl: null, bio: 'Bio 2' },
      ];
      const mockBlocked = [
        { id: 'user-3', username: 'charlie', avatarUrl: null },
      ];

      vi.mocked(SocialGraphService.getFollowing).mockResolvedValue(mockFollowing);
      vi.mocked(SocialGraphService.getFollowers).mockResolvedValue(mockFollowers);
      vi.mocked(SocialGraphService.getBlockedUsers).mockResolvedValue(mockBlocked);

      const { syncRelationships } = useSocialStore.getState();
      await syncRelationships();

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(true);
      expect(state.followers.has('user-2')).toBe(true);
      expect(state.blocked.has('user-3')).toBe(true);
      expect(state.lastSyncAt).toBeTruthy();
    });

    it('should not sync if no current user', async () => {
      const { syncRelationships } = useSocialStore.getState();
      await syncRelationships();

      expect(SocialGraphService.getFollowing).not.toHaveBeenCalled();
      expect(SocialGraphService.getFollowers).not.toHaveBeenCalled();
      expect(SocialGraphService.getBlockedUsers).not.toHaveBeenCalled();
    });

    it('should cache profiles during sync', async () => {
      useSocialStore.setState({
        currentUserId: 'current-user',
      });

      const mockFollowing = [
        { id: 'user-1', username: 'alice', avatarUrl: 'avatar1.jpg', bio: 'Bio 1' },
      ];
      const mockFollowers = [
        { id: 'user-2', username: 'bob', avatarUrl: 'avatar2.jpg', bio: 'Bio 2' },
      ];
      const mockBlocked: unknown[] = [];

      vi.mocked(SocialGraphService.getFollowing).mockResolvedValue(mockFollowing);
      vi.mocked(SocialGraphService.getFollowers).mockResolvedValue(mockFollowers);
      vi.mocked(SocialGraphService.getBlockedUsers).mockResolvedValue(mockBlocked);

      const { syncRelationships } = useSocialStore.getState();
      await syncRelationships();

      const cache = useSocialStore.getState().profileCache;
      expect(cache.has('user-1')).toBe(true);
      expect(cache.has('user-2')).toBe(true);
      expect(cache.get('user-1')?.username).toBe('alice');
      expect(cache.get('user-2')?.username).toBe('bob');
    });

    it('should handle sync errors with backend unavailable fallback', async () => {
      useSocialStore.setState({
        currentUserId: 'current-user',
      });

      const error = new Error('Backend server unavailable');
      vi.mocked(SocialGraphService.getFollowing).mockRejectedValue(error);

      const { syncRelationships } = useSocialStore.getState();
      await syncRelationships();

      const state = useSocialStore.getState();
      // Should have mock data
      expect(state.following.size).toBeGreaterThan(0);
      expect(state.error).toBeNull(); // Error cleared due to fallback
    });

    it('should handle sync errors without fallback for non-network errors', async () => {
      useSocialStore.setState({
        currentUserId: 'current-user',
      });

      const error = new Error('Unauthorized');
      vi.mocked(SocialGraphService.getFollowing).mockRejectedValue(error);

      const { syncRelationships } = useSocialStore.getState();
      await syncRelationships();

      const state = useSocialStore.getState();
      expect(state.error).toBe('Unauthorized');
      expect(state.isLoading).toBe(false);
    });
  });

  describe('Internal State Management', () => {
    it('should set loading state', () => {
      const { setLoading } = useSocialStore.getState();

      setLoading(true);
      expect(useSocialStore.getState().isLoading).toBe(true);

      setLoading(false);
      expect(useSocialStore.getState().isLoading).toBe(false);
    });

    it('should set error state', () => {
      const { setError } = useSocialStore.getState();

      setError('Test error');
      expect(useSocialStore.getState().error).toBe('Test error');

      setError(null);
      expect(useSocialStore.getState().error).toBeNull();
    });
  });

  describe('Selector Hooks', () => {
    it('should select current user ID', () => {
      useSocialStore.setState({
        currentUserId: 'user-123',
      });

      // Note: We can't directly test hooks in this context without React
      // but we can test that the state is accessible
      const state = useSocialStore.getState();
      expect(state.currentUserId).toBe('user-123');
    });

    it('should select following as Set', () => {
      useSocialStore.setState({
        following: new Set(['user-1', 'user-2']),
      });

      const state = useSocialStore.getState();
      expect(Array.from(state.following)).toEqual(['user-1', 'user-2']);
    });

    it('should select followers as Set', () => {
      useSocialStore.setState({
        followers: new Set(['user-3', 'user-4']),
      });

      const state = useSocialStore.getState();
      expect(Array.from(state.followers)).toEqual(['user-3', 'user-4']);
    });

    it('should calculate friend count', () => {
      useSocialStore.setState({
        following: new Set(['user-1', 'user-2', 'user-3']),
        followers: new Set(['user-1', 'user-3', 'user-4']),
      });

      // Count mutual follows
      const state = useSocialStore.getState();
      let friendCount = 0;
      for (const userId of state.following) {
        if (state.followers.has(userId)) friendCount++;
      }

      expect(friendCount).toBe(2); // user-1 and user-3 are mutual
    });
  });

  describe('Edge Cases', () => {
    it('should handle following and unfollowing the same user rapidly', async () => {
      vi.mocked(SocialGraphService.followUser).mockResolvedValue();
      vi.mocked(SocialGraphService.unfollowUser).mockResolvedValue();

      const { followUser, unfollowUser } = useSocialStore.getState();

      await followUser('user-1');
      await unfollowUser('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(false);
    });

    it('should handle blocking and unblocking the same user rapidly', async () => {
      vi.mocked(SocialGraphService.blockUser).mockResolvedValue();
      vi.mocked(SocialGraphService.unblockUser).mockResolvedValue();

      const { blockUser, unblockUser } = useSocialStore.getState();

      await blockUser('user-1');
      await unblockUser('user-1');

      const state = useSocialStore.getState();
      expect(state.blocked.has('user-1')).toBe(false);
    });

    it('should maintain Set integrity when operations fail', async () => {
      const error = new Error('Operation failed');
      vi.mocked(SocialGraphService.followUser).mockRejectedValue(error);

      const { followUser } = useSocialStore.getState();
      await followUser('user-1');

      const state = useSocialStore.getState();
      expect(state.following).toBeInstanceOf(Set);
      expect(state.following.size).toBe(0);
    });

    it('should handle empty relationship lists', async () => {
      useSocialStore.setState({
        currentUserId: 'current-user',
      });

      vi.mocked(SocialGraphService.getFollowing).mockResolvedValue([]);
      vi.mocked(SocialGraphService.getFollowers).mockResolvedValue([]);
      vi.mocked(SocialGraphService.getBlockedUsers).mockResolvedValue([]);

      const { syncRelationships } = useSocialStore.getState();
      await syncRelationships();

      const state = useSocialStore.getState();
      expect(state.following.size).toBe(0);
      expect(state.followers.size).toBe(0);
      expect(state.blocked.size).toBe(0);
    });

    it('should handle duplicate profile caching', () => {
      const profile1: SocialProfile = {
        id: 'user-1',
        username: 'alice',
        avatarUrl: null,
        bio: 'First bio',
        fetchedAt: Date.now(),
      };

      const profile2: SocialProfile = {
        id: 'user-1',
        username: 'alice_updated',
        avatarUrl: 'avatar.jpg',
        bio: 'Updated bio',
        fetchedAt: Date.now(),
      };

      const { cacheProfile } = useSocialStore.getState();
      cacheProfile(profile1);
      cacheProfile(profile2);

      const cache = useSocialStore.getState().profileCache;
      expect(cache.size).toBe(1);
      expect(cache.get('user-1')?.bio).toBe('Updated bio');
    });
  });

  describe('Complex Scenarios', () => {
    it('should handle full user journey: follow, become friends, block', async () => {
      vi.mocked(SocialGraphService.followUser).mockResolvedValue();
      vi.mocked(SocialGraphService.blockUser).mockResolvedValue();

      const { followUser, blockUser, isFriend, isBlocked } = useSocialStore.getState();

      // Follow user
      await followUser('user-1');
      expect(useSocialStore.getState().following.has('user-1')).toBe(true);

      // They follow back
      useSocialStore.setState({
        followers: new Set(['user-1']),
      });
      expect(isFriend('user-1')).toBe(true);

      // Block them
      await blockUser('user-1');
      expect(isBlocked('user-1')).toBe(true);
      expect(useSocialStore.getState().following.has('user-1')).toBe(false);
      expect(isFriend('user-1')).toBe(false);
    });

    it('should handle privacy mode changes', () => {
      const { setPrivacyMode } = useSocialStore.getState();

      const modes: SocialPrivacyMode[] = ['public', 'friends', 'hidden'];

      modes.forEach((mode) => {
        setPrivacyMode(mode);
        expect(useSocialStore.getState().settings.privacyMode).toBe(mode);
      });
    });

    it('should maintain consistent state across multiple operations', async () => {
      vi.mocked(SocialGraphService.followUser).mockResolvedValue();
      vi.mocked(SocialGraphService.blockUser).mockResolvedValue();

      const { followUser, muteUser, blockUser, addOnlineFriend } = useSocialStore.getState();

      await followUser('user-1');
      muteUser('user-2');
      await blockUser('user-3');
      addOnlineFriend('user-1');

      const state = useSocialStore.getState();
      expect(state.following.has('user-1')).toBe(true);
      expect(state.muted.has('user-2')).toBe(true);
      expect(state.blocked.has('user-3')).toBe(true);
      expect(state.onlineFriends.has('user-1')).toBe(true);
    });
  });
});

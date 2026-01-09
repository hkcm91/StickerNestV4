/**
 * StickerNest v2 - useNotificationStore Tests
 * Tests for the notification state management including
 * notification creation, grouping, read/unread state, pagination, and real-time updates
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useNotificationStore } from './useNotificationStore';
import type { Notification, NotificationType } from './useNotificationStore';
import { NotificationService } from '../services/social/NotificationService';

// Mock NotificationService
vi.mock('../services/social/NotificationService', () => ({
  NotificationService: {
    getNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    subscribeToNotifications: vi.fn(),
  },
}));

describe('useNotificationStore', () => {
  // Helper to create mock notifications
  const createMockNotification = (
    overrides: Partial<Notification> = {}
  ): Notification => ({
    id: `notif-${Date.now()}-${Math.random()}`,
    recipient_id: 'user-123',
    actor_id: 'actor-456',
    type: 'like',
    object_type: 'widget',
    object_id: 'widget-789',
    message: 'liked your widget',
    metadata: null,
    read_at: null,
    created_at: new Date().toISOString(),
    profiles: {
      id: 'actor-456',
      username: 'testuser',
      avatar_url: null,
    },
    ...overrides,
  });

  // Reset store state before each test
  beforeEach(() => {
    useNotificationStore.setState({
      notifications: [],
      groups: [],
      unreadCount: 0,
      readIds: new Set(),
      offset: 0,
      hasMore: true,
      isLoading: false,
      error: null,
      lastFetchedAt: null,
      filter: {},
      isSubscribed: false,
      pageSize: 20,
    });

    // Clear all mocks
    vi.clearAllMocks();
  });

  afterEach(() => {
    useNotificationStore.setState({
      notifications: [],
      groups: [],
      unreadCount: 0,
      readIds: new Set(),
      offset: 0,
      hasMore: true,
      isLoading: false,
      error: null,
      lastFetchedAt: null,
      filter: {},
      isSubscribed: false,
      pageSize: 20,
    });
  });

  describe('Notification Creation and Management', () => {
    it('should add a notification with addNotification', () => {
      const { addNotification } = useNotificationStore.getState();
      const notification = createMockNotification({
        id: 'notif-1',
        type: 'follow',
      });

      addNotification(notification);

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0].id).toBe('notif-1');
      expect(state.notifications[0].type).toBe('follow');
    });

    it('should increment unreadCount when adding unread notification', () => {
      const { addNotification } = useNotificationStore.getState();
      const notification = createMockNotification({
        id: 'notif-1',
        read_at: null,
      });

      addNotification(notification);

      const state = useNotificationStore.getState();
      expect(state.unreadCount).toBe(1);
    });

    it('should not increment unreadCount when adding read notification', () => {
      const { addNotification } = useNotificationStore.getState();
      const notification = createMockNotification({
        id: 'notif-1',
        read_at: new Date().toISOString(),
      });

      addNotification(notification);

      const state = useNotificationStore.getState();
      expect(state.unreadCount).toBe(0);
    });

    it('should prevent duplicate notifications', () => {
      const { addNotification } = useNotificationStore.getState();
      const notification = createMockNotification({ id: 'notif-1' });

      addNotification(notification);
      addNotification(notification); // Try to add same notification again

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
    });

    it('should prepend new notifications to the list', () => {
      const { addNotification } = useNotificationStore.getState();

      addNotification(createMockNotification({ id: 'notif-1' }));
      addNotification(createMockNotification({ id: 'notif-2' }));
      addNotification(createMockNotification({ id: 'notif-3' }));

      const state = useNotificationStore.getState();
      expect(state.notifications[0].id).toBe('notif-3'); // Most recent first
      expect(state.notifications[1].id).toBe('notif-2');
      expect(state.notifications[2].id).toBe('notif-1');
    });

    it('should handle different notification types', () => {
      const { addNotification } = useNotificationStore.getState();

      const types: NotificationType[] = [
        'follow',
        'like',
        'comment',
        'mention',
        'fork',
        'system',
      ];

      types.forEach((type, index) => {
        addNotification(
          createMockNotification({
            id: `notif-${index}`,
            type,
          })
        );
      });

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(6);
      types.forEach((type, index) => {
        expect(state.notifications[5 - index].type).toBe(type); // Reversed because prepended
      });
    });

    it('should remove a notification with removeNotification', () => {
      const { addNotification, removeNotification } =
        useNotificationStore.getState();

      addNotification(createMockNotification({ id: 'notif-1' }));
      addNotification(createMockNotification({ id: 'notif-2' }));

      expect(useNotificationStore.getState().notifications).toHaveLength(2);

      removeNotification('notif-1');

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
      expect(state.notifications[0].id).toBe('notif-2');
    });

    it('should decrement unreadCount when removing unread notification', () => {
      const { addNotification, removeNotification } =
        useNotificationStore.getState();

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );
      expect(useNotificationStore.getState().unreadCount).toBe(1);

      removeNotification('notif-1');

      expect(useNotificationStore.getState().unreadCount).toBe(0);
    });

    it('should not decrement unreadCount when removing read notification', () => {
      const { addNotification, removeNotification } =
        useNotificationStore.getState();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          read_at: new Date().toISOString(),
        })
      );
      addNotification(
        createMockNotification({ id: 'notif-2', read_at: null })
      );

      expect(useNotificationStore.getState().unreadCount).toBe(1);

      removeNotification('notif-1');

      expect(useNotificationStore.getState().unreadCount).toBe(1); // Unchanged
    });

    it('should enforce MAX_NOTIFICATIONS limit (200)', () => {
      const { addNotification } = useNotificationStore.getState();

      // Add 250 notifications
      for (let i = 0; i < 250; i++) {
        addNotification(createMockNotification({ id: `notif-${i}` }));
      }

      const state = useNotificationStore.getState();
      expect(state.notifications.length).toBeLessThanOrEqual(200);
      // Most recent 200 should be kept
      expect(state.notifications[0].id).toBe('notif-249');
    });
  });

  describe('Notification Grouping', () => {
    it('should create notification groups', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      // Add notifications of same type and object
      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
        })
      );
      addNotification(
        createMockNotification({
          id: 'notif-2',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      expect(state.groups.length).toBeGreaterThan(0);
      // Should group both likes together
      const likeGroup = state.groups.find((g) => g.type === 'like');
      expect(likeGroup?.count).toBe(2);
    });

    it('should separate groups by notification type', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
        })
      );
      addNotification(
        createMockNotification({
          id: 'notif-2',
          type: 'comment',
          object_type: 'widget',
          object_id: 'widget-123',
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      expect(state.groups.length).toBeGreaterThanOrEqual(2);
      const likeGroup = state.groups.find((g) => g.type === 'like');
      const commentGroup = state.groups.find((g) => g.type === 'comment');
      expect(likeGroup).toBeDefined();
      expect(commentGroup).toBeDefined();
    });

    it('should separate groups by object', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
        })
      );
      addNotification(
        createMockNotification({
          id: 'notif-2',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-456',
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      expect(state.groups.length).toBeGreaterThanOrEqual(2);
    });

    it('should mark group as unread if any notification is unread', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
          read_at: new Date().toISOString(),
        })
      );
      addNotification(
        createMockNotification({
          id: 'notif-2',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
          read_at: null, // Unread
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      const likeGroup = state.groups.find((g) => g.type === 'like');
      expect(likeGroup?.isUnread).toBe(true);
    });

    it('should deduplicate actors in groups', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      // Same actor likes twice
      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
          actor_id: 'actor-1',
          profiles: {
            id: 'actor-1',
            username: 'user1',
            avatar_url: null,
          },
        })
      );
      addNotification(
        createMockNotification({
          id: 'notif-2',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
          actor_id: 'actor-1',
          profiles: {
            id: 'actor-1',
            username: 'user1',
            avatar_url: null,
          },
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      const likeGroup = state.groups.find((g) => g.type === 'like');
      expect(likeGroup?.actors).toHaveLength(1);
    });

    it('should sort groups by most recent', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      const oldDate = new Date(Date.now() - 86400000).toISOString(); // 1 day ago
      const newDate = new Date().toISOString();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'like',
          object_type: 'widget',
          object_id: 'widget-123',
          created_at: oldDate,
        })
      );
      addNotification(
        createMockNotification({
          id: 'notif-2',
          type: 'comment',
          object_type: 'widget',
          object_id: 'widget-456',
          created_at: newDate,
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      expect(state.groups.length).toBeGreaterThanOrEqual(2);
      // Most recent group should be first
      expect(state.groups[0].type).toBe('comment');
    });
  });

  describe('Read/Unread State Management', () => {
    it('should mark notification as read', async () => {
      const { addNotification, markAsRead } = useNotificationStore.getState();

      vi.mocked(NotificationService.markAsRead).mockResolvedValue(undefined);

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );
      expect(useNotificationStore.getState().unreadCount).toBe(1);

      await markAsRead('notif-1');

      const state = useNotificationStore.getState();
      expect(state.readIds.has('notif-1')).toBe(true);
      expect(state.unreadCount).toBe(0);
      expect(NotificationService.markAsRead).toHaveBeenCalledWith('notif-1');
    });

    it('should optimistically update read state', async () => {
      const { addNotification, markAsRead } = useNotificationStore.getState();

      // Mock a slow API call
      vi.mocked(NotificationService.markAsRead).mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 100))
      );

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );

      const markPromise = markAsRead('notif-1');

      // Should be marked as read immediately (optimistic)
      const state = useNotificationStore.getState();
      expect(state.readIds.has('notif-1')).toBe(true);
      expect(state.unreadCount).toBe(0);

      await markPromise;
    });

    it('should rollback on mark as read failure', async () => {
      const { addNotification, markAsRead } = useNotificationStore.getState();

      vi.mocked(NotificationService.markAsRead).mockRejectedValue(
        new Error('Network error')
      );

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );
      expect(useNotificationStore.getState().unreadCount).toBe(1);

      await markAsRead('notif-1');

      const state = useNotificationStore.getState();
      // Should rollback
      expect(state.readIds.has('notif-1')).toBe(false);
      expect(state.unreadCount).toBe(1);
      expect(state.error).toContain('Network error');
    });

    it('should mark all notifications as read', async () => {
      const { addNotification, markAllAsRead } =
        useNotificationStore.getState();

      vi.mocked(NotificationService.markAllAsRead).mockResolvedValue(undefined);

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );
      addNotification(
        createMockNotification({ id: 'notif-2', read_at: null })
      );
      addNotification(
        createMockNotification({ id: 'notif-3', read_at: null })
      );

      expect(useNotificationStore.getState().unreadCount).toBe(3);

      await markAllAsRead();

      const state = useNotificationStore.getState();
      expect(state.readIds.has('notif-1')).toBe(true);
      expect(state.readIds.has('notif-2')).toBe(true);
      expect(state.readIds.has('notif-3')).toBe(true);
      expect(state.unreadCount).toBe(0);
      expect(NotificationService.markAllAsRead).toHaveBeenCalled();
    });

    it('should check if notification is read with isRead', () => {
      const { addNotification, isRead } = useNotificationStore.getState();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          read_at: new Date().toISOString(),
        })
      );
      addNotification(
        createMockNotification({ id: 'notif-2', read_at: null })
      );

      expect(isRead('notif-1')).toBe(true);
      expect(isRead('notif-2')).toBe(false);
      expect(isRead('non-existent')).toBe(true); // Returns true for non-existent
    });

    it('should consider optimistic readIds in isRead', async () => {
      const { addNotification, markAsRead, isRead } =
        useNotificationStore.getState();

      vi.mocked(NotificationService.markAsRead).mockResolvedValue(undefined);

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );

      expect(isRead('notif-1')).toBe(false);

      await markAsRead('notif-1');

      expect(isRead('notif-1')).toBe(true);
    });

    it('should update unread count correctly', () => {
      const { addNotification } = useNotificationStore.getState();

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );
      expect(useNotificationStore.getState().unreadCount).toBe(1);

      addNotification(
        createMockNotification({ id: 'notif-2', read_at: null })
      );
      expect(useNotificationStore.getState().unreadCount).toBe(2);

      addNotification(
        createMockNotification({
          id: 'notif-3',
          read_at: new Date().toISOString(),
        })
      );
      expect(useNotificationStore.getState().unreadCount).toBe(2); // Unchanged
    });
  });

  describe('Fetching and Pagination', () => {
    it('should fetch notifications successfully', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      const mockNotifications = [
        createMockNotification({ id: 'notif-1' }),
        createMockNotification({ id: 'notif-2' }),
      ];

      vi.mocked(NotificationService.getNotifications).mockResolvedValue(
        mockNotifications
      );

      await fetchNotifications();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(2);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.lastFetchedAt).toBeGreaterThan(0);
      expect(NotificationService.getNotifications).toHaveBeenCalledWith(20, 0);
    });

    it('should set loading state during fetch', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([]), 100))
      );

      const fetchPromise = fetchNotifications();

      // Should be loading
      expect(useNotificationStore.getState().isLoading).toBe(true);

      await fetchPromise;

      // Should not be loading anymore
      expect(useNotificationStore.getState().isLoading).toBe(false);
    });

    it('should skip fetch if already loading', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([]), 100))
      );

      const promise1 = fetchNotifications();
      const promise2 = fetchNotifications(); // Should be skipped

      await Promise.all([promise1, promise2]);

      // Should only be called once
      expect(NotificationService.getNotifications).toHaveBeenCalledTimes(1);
    });

    it('should use cache within freshness window (1 minute)', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockResolvedValue([]);

      // First fetch
      await fetchNotifications();
      expect(NotificationService.getNotifications).toHaveBeenCalledTimes(1);

      // Second fetch within 1 minute - should use cache
      await fetchNotifications();
      expect(NotificationService.getNotifications).toHaveBeenCalledTimes(1);
    });

    it('should bypass cache with forceRefresh', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockResolvedValue([]);

      await fetchNotifications();
      expect(NotificationService.getNotifications).toHaveBeenCalledTimes(1);

      // Force refresh should bypass cache
      await fetchNotifications(true);
      expect(NotificationService.getNotifications).toHaveBeenCalledTimes(2);
    });

    it('should calculate unread count after fetch', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      const mockNotifications = [
        createMockNotification({ id: 'notif-1', read_at: null }),
        createMockNotification({ id: 'notif-2', read_at: null }),
        createMockNotification({
          id: 'notif-3',
          read_at: new Date().toISOString(),
        }),
      ];

      vi.mocked(NotificationService.getNotifications).mockResolvedValue(
        mockNotifications
      );

      await fetchNotifications();

      expect(useNotificationStore.getState().unreadCount).toBe(2);
    });

    it('should update pagination state after fetch', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      const mockNotifications = Array.from({ length: 20 }, (_, i) =>
        createMockNotification({ id: `notif-${i}` })
      );

      vi.mocked(NotificationService.getNotifications).mockResolvedValue(
        mockNotifications
      );

      await fetchNotifications();

      const state = useNotificationStore.getState();
      expect(state.offset).toBe(20);
      expect(state.hasMore).toBe(true); // Length equals pageSize
    });

    it('should set hasMore to false when fetching less than pageSize', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      const mockNotifications = Array.from({ length: 5 }, (_, i) =>
        createMockNotification({ id: `notif-${i}` })
      );

      vi.mocked(NotificationService.getNotifications).mockResolvedValue(
        mockNotifications
      );

      await fetchNotifications();

      expect(useNotificationStore.getState().hasMore).toBe(false);
    });

    it('should load more notifications', async () => {
      const { fetchNotifications, loadMore } =
        useNotificationStore.getState();

      // Initial fetch
      const initialNotifications = Array.from({ length: 20 }, (_, i) =>
        createMockNotification({ id: `notif-${i}` })
      );
      vi.mocked(NotificationService.getNotifications).mockResolvedValue(
        initialNotifications
      );
      await fetchNotifications();

      // Load more
      const moreNotifications = Array.from({ length: 10 }, (_, i) =>
        createMockNotification({ id: `notif-${i + 20}` })
      );
      vi.mocked(NotificationService.getNotifications).mockResolvedValue(
        moreNotifications
      );
      await loadMore();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(30);
      expect(state.offset).toBe(30);
      expect(NotificationService.getNotifications).toHaveBeenCalledWith(20, 20);
    });

    it('should not load more if already loading', async () => {
      const { loadMore } = useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve([]), 100))
      );

      const promise1 = loadMore();
      const promise2 = loadMore(); // Should be skipped

      await Promise.all([promise1, promise2]);

      expect(NotificationService.getNotifications).toHaveBeenCalledTimes(1);
    });

    it('should not load more if hasMore is false', async () => {
      const { loadMore } = useNotificationStore.getState();

      useNotificationStore.setState({ hasMore: false });

      await loadMore();

      expect(NotificationService.getNotifications).not.toHaveBeenCalled();
    });

    it('should refresh notifications', async () => {
      const { fetchNotifications, refresh, addNotification } =
        useNotificationStore.getState();

      // Add some existing notifications
      addNotification(createMockNotification({ id: 'old-notif' }));

      const newNotifications = [
        createMockNotification({ id: 'notif-1' }),
        createMockNotification({ id: 'notif-2' }),
      ];

      vi.mocked(NotificationService.getNotifications).mockResolvedValue(
        newNotifications
      );

      await refresh();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(2);
      expect(state.offset).toBe(2);
      expect(state.hasMore).toBe(false); // Only 2 notifications, less than pageSize (20)
      // Old notifications should be cleared
      expect(
        state.notifications.find((n) => n.id === 'old-notif')
      ).toBeUndefined();
    });

    it('should handle fetch errors gracefully', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockRejectedValue(
        new Error('Network error')
      );

      await fetchNotifications();

      const state = useNotificationStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.error).toContain('Network error');
    });

    it('should use mock notifications when backend is unavailable', async () => {
      const { fetchNotifications } = useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockRejectedValue(
        new Error('Backend server unavailable')
      );

      await fetchNotifications();

      const state = useNotificationStore.getState();
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull(); // No error when using mocks
      expect(state.notifications.length).toBeGreaterThan(0); // Has mock notifications
      expect(state.notifications[0].id).toContain('mock-notif');
    });
  });

  describe('Real-time Subscriptions', () => {
    it('should subscribe to real-time notifications', () => {
      const { subscribe } = useNotificationStore.getState();

      const mockUnsubscribe = vi.fn();
      vi.mocked(NotificationService.subscribeToNotifications).mockReturnValue(
        mockUnsubscribe
      );

      const unsubscribe = subscribe();

      expect(useNotificationStore.getState().isSubscribed).toBe(true);
      expect(
        NotificationService.subscribeToNotifications
      ).toHaveBeenCalled();

      // Test unsubscribe
      unsubscribe();
      expect(useNotificationStore.getState().isSubscribed).toBe(false);
      expect(mockUnsubscribe).toHaveBeenCalled();
    });

    it('should handle INSERT events from subscription', () => {
      const { subscribe } = useNotificationStore.getState();

      let callback: any;
      vi.mocked(NotificationService.subscribeToNotifications).mockImplementation(
        (cb) => {
          callback = cb;
          return () => {};
        }
      );

      subscribe();

      const newNotification = createMockNotification({ id: 'realtime-1' });
      callback({ eventType: 'INSERT', new: newNotification });

      const state = useNotificationStore.getState();
      expect(state.notifications.find((n) => n.id === 'realtime-1')).toBeDefined();
    });

    it('should handle DELETE events from subscription', () => {
      const { subscribe, addNotification } = useNotificationStore.getState();

      addNotification(createMockNotification({ id: 'notif-1' }));

      let callback: any;
      vi.mocked(NotificationService.subscribeToNotifications).mockImplementation(
        (cb) => {
          callback = cb;
          return () => {};
        }
      );

      subscribe();

      callback({ eventType: 'DELETE', old: { id: 'notif-1' } });

      const state = useNotificationStore.getState();
      expect(
        state.notifications.find((n) => n.id === 'notif-1')
      ).toBeUndefined();
    });

    it('should handle UPDATE events from subscription', () => {
      const { subscribe, addNotification } = useNotificationStore.getState();

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );

      let callback: any;
      vi.mocked(NotificationService.subscribeToNotifications).mockImplementation(
        (cb) => {
          callback = cb;
          return () => {};
        }
      );

      subscribe();

      const updatedNotification = createMockNotification({
        id: 'notif-1',
        read_at: new Date().toISOString(),
      });
      callback({ eventType: 'UPDATE', new: updatedNotification });

      const state = useNotificationStore.getState();
      expect(state.readIds.has('notif-1')).toBe(true);
    });

    it('should set subscribed status', () => {
      const { setSubscribed } = useNotificationStore.getState();

      setSubscribed(true);
      expect(useNotificationStore.getState().isSubscribed).toBe(true);

      setSubscribed(false);
      expect(useNotificationStore.getState().isSubscribed).toBe(false);
    });
  });

  describe('Filtering', () => {
    it('should set notification filter', () => {
      const { setFilter } = useNotificationStore.getState();

      const filter = {
        types: ['like', 'comment'] as NotificationType[],
        unreadOnly: true,
      };

      setFilter(filter);

      const state = useNotificationStore.getState();
      expect(state.filter).toEqual(filter);
    });

    it('should clear notification filter', () => {
      const { setFilter, clearFilter } = useNotificationStore.getState();

      setFilter({ types: ['like'], unreadOnly: true });
      expect(useNotificationStore.getState().filter).not.toEqual({});

      clearFilter();

      expect(useNotificationStore.getState().filter).toEqual({});
    });
  });

  describe('Store State Management', () => {
    it('should set loading state', () => {
      const { setLoading } = useNotificationStore.getState();

      setLoading(true);
      expect(useNotificationStore.getState().isLoading).toBe(true);

      setLoading(false);
      expect(useNotificationStore.getState().isLoading).toBe(false);
    });

    it('should set error state', () => {
      const { setError } = useNotificationStore.getState();

      setError('Test error');
      expect(useNotificationStore.getState().error).toBe('Test error');

      setError(null);
      expect(useNotificationStore.getState().error).toBeNull();
    });

    it('should reset store to initial state', () => {
      const { addNotification, markAsRead, setLoading, setError, reset } =
        useNotificationStore.getState();

      // Modify state
      addNotification(createMockNotification({ id: 'notif-1' }));
      markAsRead('notif-1');
      setLoading(true);
      setError('Error');

      reset();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(0);
      expect(state.groups).toHaveLength(0);
      expect(state.unreadCount).toBe(0);
      expect(state.readIds.size).toBe(0);
      expect(state.offset).toBe(0);
      expect(state.hasMore).toBe(true);
      expect(state.isLoading).toBe(false);
      expect(state.error).toBeNull();
      expect(state.lastFetchedAt).toBeNull();
      expect(state.filter).toEqual({});
      expect(state.isSubscribed).toBe(false);
    });
  });

  describe('Persistence', () => {
    it('should persist readIds across store instances', () => {
      const { addNotification, markAsRead } = useNotificationStore.getState();

      addNotification(
        createMockNotification({ id: 'notif-1', read_at: null })
      );
      markAsRead('notif-1');

      const readIds = useNotificationStore.getState().readIds;
      expect(readIds.has('notif-1')).toBe(true);

      // Note: Actual persistence testing would require mocking localStorage
      // The store is configured to only persist readIds, not notifications
    });
  });

  describe('Edge Cases', () => {
    it('should handle notifications without profiles', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'system',
          actor_id: null,
          profiles: null,
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
      expect(state.groups.length).toBeGreaterThan(0);
    });

    it('should handle notifications without object', () => {
      const { addNotification, recalculateGroups } =
        useNotificationStore.getState();

      addNotification(
        createMockNotification({
          id: 'notif-1',
          type: 'follow',
          object_type: null,
          object_id: null,
        })
      );

      recalculateGroups();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(1);
    });

    it('should handle marking non-existent notification as read', async () => {
      const { markAsRead } = useNotificationStore.getState();

      vi.mocked(NotificationService.markAsRead).mockResolvedValue(undefined);

      await markAsRead('non-existent');

      const state = useNotificationStore.getState();
      expect(state.readIds.has('non-existent')).toBe(true);
    });

    it('should handle removing non-existent notification', () => {
      const { removeNotification } = useNotificationStore.getState();

      // Should not throw
      removeNotification('non-existent');

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(0);
    });

    it('should handle empty notification list', async () => {
      const { fetchNotifications, markAllAsRead } =
        useNotificationStore.getState();

      vi.mocked(NotificationService.getNotifications).mockResolvedValue([]);
      vi.mocked(NotificationService.markAllAsRead).mockResolvedValue(undefined);

      await fetchNotifications();
      await markAllAsRead();

      const state = useNotificationStore.getState();
      expect(state.notifications).toHaveLength(0);
      expect(state.unreadCount).toBe(0);
    });
  });
});

/**
 * StickerNest - Sandbox API Handlers
 * Extracted from WidgetSandboxHost.ts for modularity
 * Handles social, document, and storage API requests from widgets
 */

import { useFeedStore } from '../state/useFeedStore';
import { useSocialStore } from '../state/useSocialStore';
import { useNotificationStore } from '../state/useNotificationStore';
import { useHaloDocumentStore } from '../state/useHaloDocumentStore';
import { searchApi } from '../services/api/search';
import type { EventBus } from './EventBus';

export interface ApiHandlerContext {
  widgetInstanceId: string;
  widgetName: string;
  canvasId: string;
  eventBus: EventBus;
}

/**
 * Handle social API requests (getFeed, getNotifications, etc.)
 */
export async function handleSocialApiRequest(
  action: string,
  data: any,
  _context: ApiHandlerContext
): Promise<any> {
  switch (action) {
    case 'social:getFeed': {
      const feedStore = useFeedStore.getState();
      const { type = 'global', limit = 20, userId } = data || {};

      // Fetch feed from store (will use mock data if backend unavailable)
      await feedStore.fetchFeed(type, userId);

      // Get cached activities
      const feedKey = type === 'user' ? `user:${userId}` :
                      type === 'friends' ? 'friends' :
                      type === 'canvas' ? `canvas:${userId}` : 'global';
      const cacheEntry = feedStore.feedCache.get(feedKey);

      return {
        activities: cacheEntry?.activities?.slice(0, limit) || [],
        hasMore: cacheEntry?.hasMore || false
      };
    }

    case 'social:getFollowing': {
      const socialStore = useSocialStore.getState();
      return {
        following: Array.from(socialStore.following),
        profiles: Array.from(socialStore.profileCache.values())
      };
    }

    case 'social:getFollowers': {
      const socialStore = useSocialStore.getState();
      return {
        followers: Array.from(socialStore.followers),
        profiles: Array.from(socialStore.profileCache.values())
      };
    }

    case 'social:getNotifications': {
      const notifStore = useNotificationStore.getState();
      await notifStore.fetchNotifications();
      return {
        notifications: notifStore.notifications,
        unreadCount: notifStore.unreadCount
      };
    }

    case 'social:isFollowing': {
      const socialStore = useSocialStore.getState();
      return { isFollowing: socialStore.isFollowing(data.userId) };
    }

    case 'social:follow': {
      const socialStore = useSocialStore.getState();
      await socialStore.followUser(data.userId);
      return { success: true };
    }

    case 'social:unfollow': {
      const socialStore = useSocialStore.getState();
      await socialStore.unfollowUser(data.userId);
      return { success: true };
    }

    case 'social:getCurrentUser': {
      const socialStore = useSocialStore.getState();
      return {
        userId: socialStore.currentUserId,
        following: Array.from(socialStore.following),
        followers: Array.from(socialStore.followers)
      };
    }

    case 'social:getProfile': {
      const socialStore = useSocialStore.getState();
      const { userId } = data || {};

      if (!userId) {
        throw new Error('userId is required for getProfile');
      }

      // Check cache first
      const cached = socialStore.profileCache.get(userId);
      if (cached) {
        return {
          profile: {
            ...cached,
            isFollowing: socialStore.isFollowing(userId)
          }
        };
      }

      // Try to find user via search API (has mock fallback)
      try {
        const searchResult = await searchApi.searchUsers(userId.slice(0, 8), 1, 5);
        if (searchResult.success && searchResult.data?.items?.length > 0) {
          // Find exact match or use first result
          const foundUser = searchResult.data.items.find(u => u.id === userId)
                        || searchResult.data.items[0];
          return {
            profile: {
              id: foundUser.id,
              username: foundUser.username,
              displayName: foundUser.displayName || foundUser.username,
              bio: foundUser.bio || '',
              avatarUrl: foundUser.avatarUrl || null,
              followersCount: foundUser.followersCount || 0,
              followingCount: foundUser.followingCount || 0,
              isFollowing: socialStore.isFollowing(foundUser.id)
            }
          };
        }
      } catch (err) {
        console.warn('[SandboxApiHandlers] Search API failed, using fallback profile');
      }

      // Return mock profile as fallback
      return {
        profile: {
          id: userId,
          username: `user_${userId.slice(0, 6)}`,
          displayName: `User ${userId.slice(0, 6)}`,
          bio: '',
          avatarUrl: null,
          followersCount: 0,
          followingCount: 0,
          isFollowing: socialStore.isFollowing(userId)
        }
      };
    }

    case 'social:searchUsers': {
      const { query, page = 1, pageSize = 20 } = data || {};

      if (!query) {
        return { users: [], total: 0 };
      }

      // Use searchApi which has mock fallback
      const result = await searchApi.searchUsers(query, page, pageSize);

      if (result.success && result.data) {
        // Check follow status for each user
        const socialStore = useSocialStore.getState();
        const usersWithFollowStatus = result.data.items.map(user => ({
          ...user,
          isFollowing: socialStore.isFollowing(user.id)
        }));

        return {
          users: usersWithFollowStatus,
          total: result.data.total,
          page: result.data.page,
          pageSize: result.data.pageSize,
          totalPages: result.data.totalPages
        };
      }

      return { users: [], total: 0 };
    }

    default:
      throw new Error(`Unknown social action: ${action}`);
  }
}

/**
 * Handle document API requests (list, get, create, update, delete, search)
 * Provides unified document storage accessible from any widget
 */
export async function handleDocumentApiRequest(
  action: string,
  data: any,
  context: ApiHandlerContext
): Promise<any> {
  const store = useHaloDocumentStore.getState();

  console.log(`[SandboxApiHandlers] 📄 Document API: ${action}`, data);

  // Check if store is initialized (has been loaded from IndexedDB)
  if (store.isLoading) {
    console.warn('[SandboxApiHandlers] HaloDocumentStore is still loading, waiting...');
    // Wait a bit for initialization to complete
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  switch (action) {
    case 'document:list': {
      const documents = store.getAllMetadata();
      return { documents };
    }

    case 'document:get': {
      const { id } = data || {};
      if (!id) {
        throw new Error('document:get requires id');
      }
      const document = await store.getDocument(id);
      return { document: document || null };
    }

    case 'document:create': {
      const { title, content, contentType, category, tags, sourceType } = data || {};
      console.log('[SandboxApiHandlers] 📄 Creating document:', { title, contentType, category });

      const document = await store.createDocument({
        title: title || 'Untitled',
        content: content || '',
        contentType: contentType || 'text',
        category: category || 'general',
        tags: tags || [],
        sourceWidgetId: context.widgetInstanceId,
        sourceCanvasId: context.canvasId,
        sourceType: sourceType || 'manual',
        starred: false,
        archived: false,
      });

      console.log('[SandboxApiHandlers] ✅ Document created:', document.id, document.title);

      // Emit event for other widgets (e.g., NoteHub) to refresh
      context.eventBus.emit({
        type: 'document:created',
        scope: 'canvas',
        payload: { document },
        sourceWidgetId: context.widgetInstanceId,
        timestamp: Date.now()
      });

      return { document };
    }

    case 'document:update': {
      const { id, updates } = data || {};
      if (!id) {
        throw new Error('document:update requires id');
      }
      const document = await store.updateDocument(id, updates || {});

      if (document) {
        // Emit event for other widgets to refresh
        context.eventBus.emit({
          type: 'document:updated',
          scope: 'canvas',
          payload: { document },
          sourceWidgetId: context.widgetInstanceId,
          timestamp: Date.now()
        });
      }

      return { document: document || null };
    }

    case 'document:delete': {
      const { id } = data || {};
      if (!id) {
        throw new Error('document:delete requires id');
      }
      const success = await store.deleteDocument(id);

      if (success) {
        // Emit event for other widgets to refresh
        context.eventBus.emit({
          type: 'document:deleted',
          scope: 'canvas',
          payload: { id },
          sourceWidgetId: context.widgetInstanceId,
          timestamp: Date.now()
        });
      }

      return { success };
    }

    case 'document:search': {
      const { query } = data || {};
      if (!query) {
        return { documents: [] };
      }
      const documents = await store.searchDocuments(query);
      return { documents };
    }

    case 'document:getByCategory': {
      const { category } = data || {};
      if (!category) {
        throw new Error('document:getByCategory requires category');
      }
      const documents = await store.getByCategory(category);
      return { documents };
    }

    case 'document:toggleStarred': {
      const { id } = data || {};
      if (!id) {
        throw new Error('document:toggleStarred requires id');
      }
      await store.toggleStarred(id);
      return { success: true };
    }

    case 'document:toggleArchived': {
      const { id } = data || {};
      if (!id) {
        throw new Error('document:toggleArchived requires id');
      }
      await store.toggleArchived(id);
      return { success: true };
    }

    case 'document:getStats': {
      const stats = store.getStats();
      return stats;
    }

    default:
      throw new Error(`Unknown document action: ${action}`);
  }
}

/**
 * Storage capability handler
 */
export class StorageCapability {
  private storageData: Map<string, any> = new Map();
  private widgetInstanceId: string;

  constructor(widgetInstanceId: string) {
    this.widgetInstanceId = widgetInstanceId;
  }

  handle(action: string, params: any): any {
    const storageKey = `widget:${this.widgetInstanceId}:${params.key || ''}`;

    switch (action) {
      case 'get':
        return this.storageData.get(storageKey) ?? null;
      case 'set':
        this.storageData.set(storageKey, params.value);
        return true;
      case 'remove':
        this.storageData.delete(storageKey);
        return true;
      case 'keys':
        const prefix = `widget:${this.widgetInstanceId}:`;
        return Array.from(this.storageData.keys())
          .filter(k => k.startsWith(prefix))
          .map(k => k.slice(prefix.length));
      case 'clear':
        const toDelete = Array.from(this.storageData.keys())
          .filter(k => k.startsWith(`widget:${this.widgetInstanceId}:`));
        toDelete.forEach(k => this.storageData.delete(k));
        return true;
      default:
        return { error: `Unknown storage action: ${action}` };
    }
  }
}

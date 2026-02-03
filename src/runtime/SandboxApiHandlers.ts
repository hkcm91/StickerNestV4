/**
 * StickerNest - Sandbox API Handlers
 * Extracted from WidgetSandboxHost.ts for modularity
 * Handles social, document, and storage API requests from widgets
 */

import { useFeedStore } from '../state/useFeedStore';
import { useSocialStore } from '../state/useSocialStore';
import { useNotificationStore } from '../state/useNotificationStore';
import { useFollowStore } from '../state/useFollowStore';
import { useHaloDocumentStore } from '../state/useHaloDocumentStore';
import { searchApi } from '../services/api/search';
import { SupabaseFollowService } from '../services/social/SupabaseFollowService';
import { PresenceManager } from './PresenceManager';
import { requestWidgetConsent, checkRememberedConsent } from '../state/useWidgetConsentStore';
import type { ConsentActionType } from '../components/WidgetConsentDialog';
import type { EventBus } from './EventBus';
import type { SocialUser, FollowUser, ActivityEvent, Collaborator, CanvasStats, FollowCounts } from './types/social.types';

/** Widget permissions for API access */
export type WidgetPermission =
  | 'social:read'      // Read feed, profiles, following/followers lists
  | 'social:write'     // Follow/unfollow users
  | 'document:read'    // Read documents
  | 'document:write'   // Create/update/delete documents
  | 'storage:read'     // Read widget storage
  | 'storage:write';   // Write widget storage

export interface ApiHandlerContext {
  widgetInstanceId: string;
  /** Widget ID from manifest (e.g., 'stickernest.notes' or 'third-party.my-widget') */
  widgetId: string;
  widgetName: string;
  canvasId: string;
  eventBus: EventBus;
  /** Permissions granted to this widget for API calls */
  permissions?: WidgetPermission[];
}

/**
 * Check if context has required permission
 * Returns true if permissions are not specified (backwards compatibility)
 * or if the required permission is in the list
 */
function hasPermission(context: ApiHandlerContext, permission: WidgetPermission): boolean {
  // If permissions not specified, allow all (backwards compatibility)
  if (!context.permissions) return true;
  return context.permissions.includes(permission);
}

/**
 * Map permission types to consent action types
 */
const PERMISSION_TO_CONSENT_ACTION: Record<string, ConsentActionType> = {
  'social:write': 'social:follow',
  'document:write': 'document:create',
  'storage:write': 'storage:write',
};

/**
 * Check permission, requesting user consent for third-party widgets if needed.
 * Built-in widgets (stickernest.*) get automatic approval.
 * Third-party widgets will show a consent dialog if they don't have the permission.
 */
async function requirePermissionWithConsent(
  context: ApiHandlerContext,
  permission: WidgetPermission,
  action: string,
  actionDescription?: string,
  actionDetails?: Record<string, unknown>
): Promise<void> {
  // Built-in widgets always have permission
  if (context.widgetId.startsWith('stickernest.')) {
    return;
  }

  // Check if widget has declared permission
  if (hasPermission(context, permission)) {
    return;
  }

  // For third-party widgets without declared permission, request consent
  const consentActionType = PERMISSION_TO_CONSENT_ACTION[permission] || ('document:create' as ConsentActionType);

  // First check if we have a remembered decision
  const remembered = checkRememberedConsent(context.widgetId, consentActionType);
  if (remembered !== null) {
    if (!remembered) {
      throw new Error(`Permission denied: ${action} was blocked by user`);
    }
    return; // User previously approved
  }

  // Request consent from user
  const allowed = await requestWidgetConsent({
    widgetInstanceId: context.widgetInstanceId,
    widgetId: context.widgetId,
    widgetName: context.widgetName,
    actionType: consentActionType,
    actionDescription: actionDescription || `This widget wants to perform: ${action}`,
    actionDetails,
    allowRemember: true,
  });

  if (!allowed) {
    throw new Error(`Permission denied: ${action} was blocked by user`);
  }
}

/**
 * Throw error if permission is missing (synchronous version for backwards compatibility)
 */
function requirePermission(context: ApiHandlerContext, permission: WidgetPermission, action: string): void {
  // Built-in widgets always have permission
  if (context.widgetId?.startsWith('stickernest.')) {
    return;
  }

  if (!hasPermission(context, permission)) {
    throw new Error(`Permission denied: ${action} requires '${permission}' permission`);
  }
}

/**
 * Handle social API requests (getFeed, getNotifications, etc.)
 */
export async function handleSocialApiRequest(
  action: string,
  data: any,
  context: ApiHandlerContext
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
      const { userId } = data || {};
      const socialStore = useSocialStore.getState();
      const targetId = userId || socialStore.currentUserId;

      // Try to get from service first
      try {
        const result = await SupabaseFollowService.getFollowing(targetId);
        const followUsers: FollowUser[] = result.items.map(item => ({
          id: item.id,
          username: item.username,
          displayName: item.displayName || null,
          avatarUrl: item.avatarUrl || null,
          bio: item.bio || null,
          followedAt: item.followedAt
        }));
        return followUsers;
      } catch (err) {
        // Fallback to local store
        const followingIds = Array.from(socialStore.following);
        return followingIds.map(id => {
          const profile = socialStore.profileCache.get(id);
          return {
            id,
            username: profile?.username || `user_${id.slice(0, 6)}`,
            displayName: profile?.username || null,
            avatarUrl: profile?.avatarUrl || null,
            bio: profile?.bio || null
          } as FollowUser;
        });
      }
    }

    case 'social:getFollowers': {
      const { userId } = data || {};
      const socialStore = useSocialStore.getState();
      const targetId = userId || socialStore.currentUserId;

      // Try to get from service first
      try {
        const result = await SupabaseFollowService.getFollowers(targetId);
        const followUsers: FollowUser[] = result.items.map(item => ({
          id: item.id,
          username: item.username,
          displayName: item.displayName || null,
          avatarUrl: item.avatarUrl || null,
          bio: item.bio || null,
          followedAt: item.followedAt
        }));
        return followUsers;
      } catch (err) {
        // Fallback to local store
        const followerIds = Array.from(socialStore.followers);
        return followerIds.map(id => {
          const profile = socialStore.profileCache.get(id);
          return {
            id,
            username: profile?.username || `user_${id.slice(0, 6)}`,
            displayName: profile?.username || null,
            avatarUrl: profile?.avatarUrl || null,
            bio: profile?.bio || null
          } as FollowUser;
        });
      }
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
      // Require write permission with consent for follow action
      await requirePermissionWithConsent(
        context,
        'social:write',
        action,
        `Follow user @${data.userId?.slice(0, 8) || 'unknown'}`,
        { userId: data.userId }
      );

      const socialStore = useSocialStore.getState();
      await socialStore.followUser(data.userId);
      return { success: true };
    }

    case 'social:unfollow': {
      // Require write permission with consent for unfollow action
      await requirePermissionWithConsent(
        context,
        'social:write',
        action,
        `Unfollow user @${data.userId?.slice(0, 8) || 'unknown'}`,
        { userId: data.userId }
      );

      const socialStore = useSocialStore.getState();
      await socialStore.unfollowUser(data.userId);
      return { success: true };
    }

    case 'social:getCurrentUser': {
      const socialStore = useSocialStore.getState();
      if (!socialStore.currentUserId) {
        return null;
      }

      // Get cached profile for current user
      const currentUserProfile = socialStore.profileCache.get(socialStore.currentUserId);

      return {
        id: socialStore.currentUserId,
        username: currentUserProfile?.username || `user_${socialStore.currentUserId.slice(0, 6)}`,
        displayName: currentUserProfile?.username || null,
        avatarUrl: currentUserProfile?.avatarUrl || null
      } as SocialUser;
    }

    case 'social:getFollowCounts': {
      const { userId } = data || {};
      const socialStore = useSocialStore.getState();
      const targetId = userId || socialStore.currentUserId;

      if (!targetId) {
        return { followers: 0, following: 0 } as FollowCounts;
      }

      // Try to get counts from service
      try {
        const counts = await SupabaseFollowService.getCounts(targetId);
        return counts as FollowCounts;
      } catch (err) {
        // Fallback to local store data
        const isCurrentUser = targetId === socialStore.currentUserId;
        return {
          followers: isCurrentUser ? socialStore.followers.size : 0,
          following: isCurrentUser ? socialStore.following.size : 0
        } as FollowCounts;
      }
    }

    case 'social:getActivityFeed': {
      const { feedType = 'global', limit = 20, offset = 0, objectType } = data || {};
      const feedStore = useFeedStore.getState();

      // Fetch feed from store
      await feedStore.fetchFeed(feedType, data?.userId);

      // Get cached activities
      const feedKey = feedType === 'user' ? `user:${data?.userId}` :
                      feedType === 'friends' ? 'friends' :
                      feedType === 'canvas' ? `canvas:${data?.userId}` : 'global';
      const cacheEntry = feedStore.feedCache.get(feedKey);
      let activities = cacheEntry?.activities || [];

      // Filter by object type if specified
      if (objectType) {
        activities = activities.filter(a => a.object_type === objectType);
      }

      // Apply pagination
      const paginatedActivities = activities.slice(offset, offset + limit);

      // Transform to widget-friendly format
      const transformedActivities: ActivityEvent[] = paginatedActivities.map(a => ({
        id: a.id,
        actorId: a.actor_id,
        actor: {
          id: a.profiles?.id || a.actor_id,
          username: a.profiles?.username || 'unknown',
          displayName: a.profiles?.display_name || a.profiles?.username || null,
          avatarUrl: a.profiles?.avatar_url || null
        },
        verb: a.verb,
        objectType: a.object_type as 'widget' | 'canvas' | 'user' | 'comment',
        objectId: a.object_id,
        metadata: a.metadata as Record<string, unknown> | undefined,
        createdAt: a.created_at
      }));

      return transformedActivities;
    }

    case 'social:getOnlineUsers': {
      const { canvasId } = data || {};
      const presences = PresenceManager.getAllPresences();

      // Filter by canvas if specified
      let onlineUsers = presences.filter(p => p.status !== 'away' && p.userId);

      // Return user IDs
      return onlineUsers.map(p => p.userId).filter(Boolean) as string[];
    }

    case 'social:isUserOnline': {
      const { userId } = data || {};
      if (!userId) {
        return false;
      }

      // Check social store for online friends
      const socialStore = useSocialStore.getState();
      if (socialStore.onlineFriends.has(userId)) {
        return true;
      }

      // Check presence manager
      const presences = PresenceManager.getAllPresences();
      return presences.some(p => p.userId === userId && p.status !== 'away');
    }

    case 'social:getCanvasCollaborators': {
      const { canvasId } = data || {};
      if (!canvasId) {
        return [] as Collaborator[];
      }

      // Get presences on this canvas
      const presences = PresenceManager.getAllPresences();
      const canvasPresences = presences.filter(p => p.userId);

      // Get social store for profile data
      const socialStore = useSocialStore.getState();

      // Build collaborator list
      const collaborators: Collaborator[] = canvasPresences.map(p => {
        const profile = p.userId ? socialStore.profileCache.get(p.userId) : undefined;
        return {
          userId: p.userId || p.id,
          username: profile?.username || p.displayName || `User ${(p.userId || p.id).slice(-4)}`,
          displayName: profile?.username || p.displayName || null,
          avatarUrl: profile?.avatarUrl || null,
          role: 'viewer' as const, // Default role - would need canvas permissions system
          isOnline: p.status !== 'away',
          cursor: p.cursor ? { x: p.cursor.x, y: p.cursor.y } : undefined
        };
      });

      return collaborators;
    }

    case 'social:getCanvasStats': {
      const { canvasId } = data || {};
      if (!canvasId) {
        return { views: 0, likes: 0, forks: 0 } as CanvasStats;
      }

      // TODO: Implement actual canvas stats from backend
      // For now, return mock stats
      return {
        views: 0,
        likes: 0,
        forks: 0,
        comments: 0,
        collaborators: PresenceManager.getAllPresences().length
      } as CanvasStats;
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
      // Require write permission for document creation
      requirePermission(context, 'document:write', action);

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
      // Require write permission for document updates
      requirePermission(context, 'document:write', action);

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

      // Require write permission with consent for document deletion (high-risk)
      await requirePermissionWithConsent(
        context,
        'document:write',
        action,
        `Permanently delete document (ID: ${id.slice(0, 8)}...)`,
        { documentId: id }
      );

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
      // Require write permission for starring documents
      requirePermission(context, 'document:write', action);

      const { id } = data || {};
      if (!id) {
        throw new Error('document:toggleStarred requires id');
      }
      await store.toggleStarred(id);
      return { success: true };
    }

    case 'document:toggleArchived': {
      // Require write permission for archiving documents
      requirePermission(context, 'document:write', action);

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

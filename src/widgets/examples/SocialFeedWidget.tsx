/**
 * SocialFeedWidget - Example Widget Demonstrating Social API
 * ==========================================================
 *
 * This widget demonstrates how to use the Widget Social API (API.social)
 * and subscribe to social events. It serves as a reference implementation
 * for widget developers.
 *
 * Features demonstrated:
 * - Using API.social methods to fetch data
 * - Subscribing to social events
 * - Handling real-time updates
 * - Proper cleanup on destroy
 *
 * @example
 * // Widget manifest.json
 * {
 *   "id": "stickernest.social-feed-example",
 *   "name": "Social Feed Example",
 *   "version": "1.0.0",
 *   "capabilities": ["social:read"]
 * }
 */

import React, { useEffect, useState, useCallback } from 'react';

// ============================================================================
// TYPES
// ============================================================================

interface SocialUser {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
}

interface Activity {
  id: string;
  actorId: string;
  actor: SocialUser;
  verb: string;
  objectType: string;
  objectId: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

interface FollowCounts {
  followers: number;
  following: number;
}

// ============================================================================
// WIDGET API TYPE (for TypeScript support)
// ============================================================================

// This would normally come from the WidgetAPI types, but we define it here
// for the example to be self-contained
declare global {
  interface Window {
    WidgetAPI: {
      onMount: (handler: (ctx: any) => void) => () => void;
      onDestroy: (handler: () => void) => () => void;
      on: (type: string, handler: (payload: any) => void) => () => void;
      social: {
        getCurrentUser: () => Promise<SocialUser | null>;
        getFollowers: (userId?: string) => Promise<SocialUser[]>;
        getFollowing: (userId?: string) => Promise<SocialUser[]>;
        isFollowing: (userId: string) => Promise<boolean>;
        getFollowCounts: (userId?: string) => Promise<FollowCounts>;
        getActivityFeed: (
          type: 'global' | 'friends' | 'user',
          options?: { limit?: number }
        ) => Promise<Activity[]>;
        getOnlineUsers: (canvasId?: string) => Promise<string[]>;
        isUserOnline: (userId: string) => Promise<boolean>;
      };
      log: (msg: string, data?: any) => void;
      error: (msg: string, data?: any) => void;
    };
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Format a timestamp as a relative time string
 */
function formatRelativeTime(timestamp: string): string {
  const now = new Date();
  const then = new Date(timestamp);
  const diffMs = now.getTime() - then.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return then.toLocaleDateString();
}

/**
 * Get a human-readable activity description
 */
function getActivityDescription(activity: Activity): string {
  const verbMap: Record<string, string> = {
    published: 'published',
    liked: 'liked',
    followed: 'followed',
    commented: 'commented on',
    forked: 'forked',
    updated: 'updated',
  };

  const objectMap: Record<string, string> = {
    widget: 'a widget',
    canvas: 'a canvas',
    user: 'a user',
    comment: 'a comment',
  };

  const verb = verbMap[activity.verb] || activity.verb;
  const object = objectMap[activity.objectType] || activity.objectType;
  const name = (activity.metadata?.name as string) || '';

  return `${verb} ${object}${name ? ` "${name}"` : ''}`;
}

// ============================================================================
// COMPONENTS
// ============================================================================

/**
 * Avatar component with fallback
 */
const Avatar: React.FC<{ user: SocialUser; size?: number }> = ({
  user,
  size = 32,
}) => {
  const initials = (user.displayName || user.username || '?')
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (user.avatarUrl) {
    return (
      <img
        src={user.avatarUrl}
        alt={user.username}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        backgroundColor: '#6366f1',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: size * 0.4,
        fontWeight: 600,
      }}
    >
      {initials}
    </div>
  );
};

/**
 * Activity item component
 */
const ActivityItem: React.FC<{ activity: Activity }> = ({ activity }) => {
  return (
    <div
      style={{
        display: 'flex',
        gap: '12px',
        padding: '12px',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
      }}
    >
      <Avatar user={activity.actor} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '14px' }}>
          <strong style={{ color: '#e0e0e0' }}>
            {activity.actor.displayName || activity.actor.username}
          </strong>
          <span style={{ color: '#888', marginLeft: '4px' }}>
            {getActivityDescription(activity)}
          </span>
        </div>
        <div style={{ fontSize: '12px', color: '#666', marginTop: '4px' }}>
          {formatRelativeTime(activity.createdAt)}
        </div>
      </div>
    </div>
  );
};

/**
 * Feed type selector
 */
const FeedSelector: React.FC<{
  selected: 'global' | 'friends' | 'user';
  onSelect: (type: 'global' | 'friends' | 'user') => void;
}> = ({ selected, onSelect }) => {
  const options: { value: 'global' | 'friends' | 'user'; label: string }[] = [
    { value: 'global', label: 'Global' },
    { value: 'friends', label: 'Friends' },
    { value: 'user', label: 'My Activity' },
  ];

  return (
    <div
      style={{
        display: 'flex',
        gap: '4px',
        padding: '8px',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
      }}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onSelect(opt.value)}
          style={{
            padding: '6px 12px',
            borderRadius: '16px',
            border: 'none',
            backgroundColor:
              selected === opt.value ? '#6366f1' : 'rgba(255,255,255,0.1)',
            color: selected === opt.value ? 'white' : '#888',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: 500,
            transition: 'all 0.2s',
          }}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
};

/**
 * Stats display component
 */
const StatsBar: React.FC<{
  user: SocialUser | null;
  counts: FollowCounts;
  onlineCount: number;
}> = ({ user, counts, onlineCount }) => {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-around',
        padding: '12px',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        backgroundColor: 'rgba(255,255,255,0.02)',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '18px', fontWeight: 600, color: '#e0e0e0' }}>
          {counts.followers}
        </div>
        <div style={{ fontSize: '11px', color: '#888' }}>Followers</div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '18px', fontWeight: 600, color: '#e0e0e0' }}>
          {counts.following}
        </div>
        <div style={{ fontSize: '11px', color: '#888' }}>Following</div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '18px', fontWeight: 600, color: '#22c55e' }}>
          {onlineCount}
        </div>
        <div style={{ fontSize: '11px', color: '#888' }}>Online</div>
      </div>
    </div>
  );
};

// ============================================================================
// MAIN WIDGET COMPONENT
// ============================================================================

/**
 * SocialFeedWidget - Main component
 *
 * This widget demonstrates:
 * 1. Fetching data via API.social methods
 * 2. Subscribing to social events for real-time updates
 * 3. Proper cleanup of event subscriptions
 */
const SocialFeedWidget: React.FC = () => {
  // State
  const [currentUser, setCurrentUser] = useState<SocialUser | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [feedType, setFeedType] = useState<'global' | 'friends' | 'user'>(
    'global'
  );
  const [followCounts, setFollowCounts] = useState<FollowCounts>({
    followers: 0,
    following: 0,
  });
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ============================================================================
  // DATA FETCHING
  // ============================================================================

  /**
   * Fetch initial data from the Social API
   */
  const fetchData = useCallback(async () => {
    const API = window.WidgetAPI;
    if (!API?.social) {
      setError('Social API not available');
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      // Fetch data in parallel for better performance
      const [user, feed, counts, online] = await Promise.all([
        API.social.getCurrentUser(),
        API.social.getActivityFeed(feedType, { limit: 20 }),
        API.social.getFollowCounts(),
        API.social.getOnlineUsers(),
      ]);

      setCurrentUser(user);
      setActivities(feed);
      setFollowCounts(counts);
      setOnlineUsers(online);

      API.log('Social data loaded', { user, feedCount: feed.length });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load data';
      setError(message);
      API.error('Failed to load social data', err);
    } finally {
      setIsLoading(false);
    }
  }, [feedType]);

  // ============================================================================
  // EVENT SUBSCRIPTIONS
  // ============================================================================

  useEffect(() => {
    const API = window.WidgetAPI;
    if (!API) return;

    // Store unsubscribe functions for cleanup
    const unsubscribers: Array<() => void> = [];

    // --------------------------------------------
    // Subscribe to new activities
    // --------------------------------------------
    const unsubActivity = API.on('social:activity-new', (payload: any) => {
      API.log('Received new activity', payload);

      const { activity } = payload;
      setActivities((prev) => {
        // Check for duplicates
        if (prev.some((a) => a.id === activity.id)) {
          return prev;
        }
        // Add to beginning of list
        return [activity, ...prev].slice(0, 50); // Keep max 50 items
      });
    });
    unsubscribers.push(unsubActivity);

    // --------------------------------------------
    // Subscribe to new followers
    // --------------------------------------------
    const unsubFollow = API.on('social:follow-new', (payload: any) => {
      API.log('New follower', payload);

      setFollowCounts((prev) => ({
        ...prev,
        followers: prev.followers + 1,
      }));
    });
    unsubscribers.push(unsubFollow);

    // --------------------------------------------
    // Subscribe to unfollows
    // --------------------------------------------
    const unsubUnfollow = API.on('social:follow-removed', (payload: any) => {
      API.log('Follower removed', payload);

      setFollowCounts((prev) => ({
        ...prev,
        followers: Math.max(0, prev.followers - 1),
      }));
    });
    unsubscribers.push(unsubUnfollow);

    // --------------------------------------------
    // Subscribe to presence changes
    // --------------------------------------------
    const unsubPresenceJoin = API.on('social:presence-joined', (payload: any) => {
      API.log('User joined', payload);

      setOnlineUsers((prev) => {
        if (prev.includes(payload.userId)) return prev;
        return [...prev, payload.userId];
      });
    });
    unsubscribers.push(unsubPresenceJoin);

    const unsubPresenceLeft = API.on('social:presence-left', (payload: any) => {
      API.log('User left', payload);

      setOnlineUsers((prev) => prev.filter((id) => id !== payload.userId));
    });
    unsubscribers.push(unsubPresenceLeft);

    // --------------------------------------------
    // Cleanup on unmount
    // --------------------------------------------
    return () => {
      API.log('Cleaning up social event subscriptions');
      unsubscribers.forEach((unsub) => unsub());
    };
  }, []);

  // ============================================================================
  // LIFECYCLE
  // ============================================================================

  useEffect(() => {
    const API = window.WidgetAPI;
    if (!API) return;

    // Register mount handler
    const unsubMount = API.onMount((context: any) => {
      API.log('SocialFeedWidget mounted', context);
      fetchData();
    });

    // Register destroy handler
    const unsubDestroy = API.onDestroy(() => {
      API.log('SocialFeedWidget destroyed');
    });

    // If already initialized, fetch data immediately
    fetchData();

    return () => {
      unsubMount();
      unsubDestroy();
    };
  }, [fetchData]);

  // Refetch when feed type changes
  useEffect(() => {
    fetchData();
  }, [feedType, fetchData]);

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        backgroundColor: '#1a1a1a',
        color: '#e0e0e0',
        borderRadius: '8px',
        overflow: 'hidden',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
        }}
      >
        {currentUser && <Avatar user={currentUser} size={36} />}
        <div>
          <div style={{ fontWeight: 600 }}>
            {currentUser?.displayName || currentUser?.username || 'Social Feed'}
          </div>
          <div style={{ fontSize: '12px', color: '#888' }}>
            {currentUser ? `@${currentUser.username}` : 'Not logged in'}
          </div>
        </div>
      </div>

      {/* Stats */}
      <StatsBar
        user={currentUser}
        counts={followCounts}
        onlineCount={onlineUsers.length}
      />

      {/* Feed Type Selector */}
      <FeedSelector selected={feedType} onSelect={setFeedType} />

      {/* Feed Content */}
      <div style={{ flex: 1, overflow: 'auto' }}>
        {isLoading && (
          <div
            style={{
              padding: '40px',
              textAlign: 'center',
              color: '#888',
            }}
          >
            Loading...
          </div>
        )}

        {error && (
          <div
            style={{
              padding: '20px',
              textAlign: 'center',
              color: '#ef4444',
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              margin: '12px',
              borderRadius: '8px',
            }}
          >
            {error}
          </div>
        )}

        {!isLoading && !error && activities.length === 0 && (
          <div
            style={{
              padding: '40px',
              textAlign: 'center',
              color: '#888',
            }}
          >
            No activity yet
          </div>
        )}

        {!isLoading &&
          !error &&
          activities.map((activity) => (
            <ActivityItem key={activity.id} activity={activity} />
          ))}
      </div>

      {/* Footer */}
      <div
        style={{
          padding: '8px 16px',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          fontSize: '11px',
          color: '#666',
          textAlign: 'center',
        }}
      >
        Social Feed Example Widget - Demonstrating API.social
      </div>
    </div>
  );
};

export default SocialFeedWidget;

// ============================================================================
// WIDGET MANIFEST (for reference)
// ============================================================================
/*
{
  "id": "stickernest.social-feed-example",
  "name": "Social Feed Example",
  "description": "Example widget demonstrating the Social API",
  "version": "1.0.0",
  "author": "StickerNest",
  "category": "social",
  "tags": ["social", "feed", "example"],
  "capabilities": [
    "social:read"
  ],
  "inputs": [],
  "outputs": [],
  "defaultSize": {
    "width": 320,
    "height": 480
  },
  "minSize": {
    "width": 280,
    "height": 300
  }
}
*/

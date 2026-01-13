/**
 * StickerNest v2 - Activity Feed Panel
 * Display activity stream (global, following, or user-specific)
 */

import React, { useState, useEffect, useCallback, CSSProperties } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { feedApi, type Activity } from '../../services/api/social';
import { isLocalDevMode } from '../../services/supabaseClient';

// ============================================
// Types
// ============================================

export type FeedType = 'global' | 'following' | 'user';

interface ActivityFeedPanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Feed type to display */
  feedType?: FeedType;
  /** User ID (for user-specific feed) */
  userId?: string;
  /** Callback when user profile is clicked */
  onViewProfile?: (userId: string) => void;
  /** Callback when canvas is clicked */
  onViewCanvas?: (canvasId: string) => void;
  /** Callback when comment is clicked */
  onViewComments?: (targetType: string, targetId: string) => void;
}

interface ExtendedActivity extends Activity {
  actor?: {
    id: string;
    username: string;
    displayName?: string;
    avatarUrl?: string;
  };
  target?: {
    name?: string;
    thumbnailUrl?: string;
  };
  likeCount?: number;
  commentCount?: number;
  isLikedByCurrentUser?: boolean;
}

// ============================================
// Mock Data
// ============================================

const MOCK_ACTIVITIES: ExtendedActivity[] = [
  {
    id: 'act-1',
    actorId: 'user-alice',
    type: 'published',
    objectType: 'canvas',
    objectId: 'canvas-1',
    visibility: 'public',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    actor: {
      id: 'user-alice',
      username: 'alice_designs',
      displayName: 'Alice Chen',
    },
    target: {
      name: 'Summer Vibes Collection',
    },
    likeCount: 24,
    commentCount: 5,
  },
  {
    id: 'act-2',
    actorId: 'user-bob',
    type: 'liked',
    objectType: 'canvas',
    objectId: 'canvas-2',
    visibility: 'public',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    actor: {
      id: 'user-bob',
      username: 'bob_creates',
      displayName: 'Bob Martinez',
    },
    target: {
      name: 'Pixel Art Pack',
    },
  },
  {
    id: 'act-3',
    actorId: 'user-charlie',
    type: 'commented',
    objectType: 'canvas',
    objectId: 'canvas-1',
    visibility: 'public',
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    metadata: { comment: 'Love this design! The colors are perfect.' },
    actor: {
      id: 'user-charlie',
      username: 'charlie_art',
      displayName: 'Charlie Wilson',
    },
    target: {
      name: 'Summer Vibes Collection',
    },
  },
  {
    id: 'act-4',
    actorId: 'user-designer',
    type: 'followed',
    objectType: 'user',
    objectId: 'user-alice',
    visibility: 'public',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    actor: {
      id: 'user-designer',
      username: 'pro_designer',
      displayName: 'Pro Designer',
    },
    target: {
      name: 'Alice Chen',
    },
  },
  {
    id: 'act-5',
    actorId: 'user-alice',
    type: 'forked',
    objectType: 'canvas',
    objectId: 'canvas-3',
    visibility: 'public',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    actor: {
      id: 'user-alice',
      username: 'alice_designs',
      displayName: 'Alice Chen',
    },
    target: {
      name: 'Retro Gaming Icons',
    },
  },
];

// ============================================
// Component
// ============================================

export const ActivityFeedPanel: React.FC<ActivityFeedPanelProps> = ({
  isOpen,
  onClose,
  feedType = 'global',
  userId,
  onViewProfile,
  onViewCanvas,
  onViewComments,
}) => {
  const [activities, setActivities] = useState<ExtendedActivity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  // Load activities
  useEffect(() => {
    if (!isOpen) return;

    const loadActivities = async () => {
      setIsLoading(true);
      setPage(1);

      try {
        if (isLocalDevMode) {
          await new Promise((r) => setTimeout(r, 300));
          const filtered = activeFilter
            ? MOCK_ACTIVITIES.filter((a) => a.type === activeFilter)
            : MOCK_ACTIVITIES;
          setActivities(filtered);
          setHasMore(false);
        } else {
          const response = await feedApi.getFeed(feedType, {
            userId,
            page: 1,
            pageSize: 20,
            activityType: activeFilter || undefined,
          });

          if (response.success && response.data) {
            setActivities(response.data.items as ExtendedActivity[]);
            setHasMore(response.data.items.length >= 20);
          }
        }
      } catch (error) {
        console.error('Failed to load activities:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadActivities();
  }, [isOpen, feedType, userId, activeFilter]);

  // Load more activities
  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) return;

    setIsLoadingMore(true);

    try {
      if (!isLocalDevMode) {
        const response = await feedApi.getFeed(feedType, {
          userId,
          page: page + 1,
          pageSize: 20,
          activityType: activeFilter || undefined,
        });

        if (response.success && response.data) {
          setActivities((prev) => [...prev, ...(response.data!.items as ExtendedActivity[])]);
          setHasMore(response.data.items.length >= 20);
          setPage((p) => p + 1);
        }
      }
    } catch (error) {
      console.error('Failed to load more activities:', error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [feedType, userId, page, activeFilter, isLoadingMore, hasMore]);

  // Handle keyboard (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Format relative time
  const formatRelativeTime = (dateStr: string): string => {
    const now = Date.now();
    const date = new Date(dateStr).getTime();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  // Get activity icon
  const getActivityIcon = (type: string): string => {
    switch (type) {
      case 'published': return 'upload';
      case 'liked': return 'heart';
      case 'commented': return 'messageCircle';
      case 'forked': return 'gitBranch';
      case 'followed': return 'userPlus';
      case 'shared': return 'share';
      default: return 'activity';
    }
  };

  // Get activity icon color
  const getActivityIconColor = (type: string): string => {
    switch (type) {
      case 'published': return '#22c55e';
      case 'liked': return '#ef4444';
      case 'commented': return '#3b82f6';
      case 'forked': return '#8b5cf6';
      case 'followed': return '#f59e0b';
      case 'shared': return '#06b6d4';
      default: return '#64748b';
    }
  };

  // Get activity text
  const getActivityText = (activity: ExtendedActivity): React.ReactNode => {
    const actorName = activity.actor?.displayName || activity.actor?.username || 'Someone';
    const targetName = activity.target?.name || activity.objectId;

    switch (activity.type) {
      case 'published':
        return (
          <>
            <strong>{actorName}</strong> published <strong>{targetName}</strong>
          </>
        );
      case 'liked':
        return (
          <>
            <strong>{actorName}</strong> liked <strong>{targetName}</strong>
          </>
        );
      case 'commented':
        return (
          <>
            <strong>{actorName}</strong> commented on <strong>{targetName}</strong>
          </>
        );
      case 'forked':
        return (
          <>
            <strong>{actorName}</strong> forked <strong>{targetName}</strong>
          </>
        );
      case 'followed':
        return (
          <>
            <strong>{actorName}</strong> started following <strong>{targetName}</strong>
          </>
        );
      case 'shared':
        return (
          <>
            <strong>{actorName}</strong> shared <strong>{targetName}</strong>
          </>
        );
      default:
        return (
          <>
            <strong>{actorName}</strong> {activity.type}
          </>
        );
    }
  };

  // Filter options
  const FILTERS = [
    { value: null, label: 'All' },
    { value: 'published', label: 'Published' },
    { value: 'liked', label: 'Liked' },
    { value: 'commented', label: 'Comments' },
    { value: 'followed', label: 'Follows' },
  ];

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div style={styles.overlay} onClick={onClose} aria-hidden="true" />

      {/* Panel */}
      <div
        style={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="activity-feed-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <SNIcon name="activity" size={20} color="#8b5cf6" />
            <h2 id="activity-feed-title" style={styles.title}>
              {feedType === 'global' ? 'Activity Feed' : feedType === 'following' ? 'Following Activity' : 'User Activity'}
            </h2>
          </div>
          <SNIconButton
            icon="x"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close"
          />
        </div>

        {/* Filters */}
        <div style={styles.filters}>
          {FILTERS.map((filter) => (
            <button
              key={filter.value || 'all'}
              style={{
                ...styles.filterButton,
                ...(activeFilter === filter.value ? styles.filterButtonActive : {}),
              }}
              onClick={() => setActiveFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Loading State */}
          {isLoading && (
            <div style={styles.loadingState}>
              <div style={styles.spinner} />
              <span>Loading activity...</span>
            </div>
          )}

          {/* Empty State */}
          {!isLoading && activities.length === 0 && (
            <div style={styles.emptyState}>
              <SNIcon name="activity" size={48} color="#64748b" />
              <span style={styles.emptyTitle}>No activity yet</span>
              <span style={styles.emptyDescription}>
                {feedType === 'following'
                  ? 'Follow more people to see their activity here'
                  : 'Check back later for updates'}
              </span>
            </div>
          )}

          {/* Activity List */}
          {!isLoading && activities.length > 0 && (
            <div style={styles.activityList}>
              {activities.map((activity) => {
                const metadata = activity.metadata as Record<string, string> | undefined;

                return (
                  <div key={activity.id} style={styles.activityItem}>
                    {/* Avatar */}
                    <button
                      style={styles.avatarButton}
                      onClick={() => activity.actor && onViewProfile?.(activity.actor.id)}
                    >
                      {activity.actor?.avatarUrl ? (
                        <img
                          src={activity.actor.avatarUrl}
                          alt=""
                          style={styles.avatarImg}
                        />
                      ) : (
                        <div style={styles.avatarPlaceholder}>
                          <span style={styles.avatarText}>
                            {(activity.actor?.displayName || activity.actor?.username || '?')[0].toUpperCase()}
                          </span>
                        </div>
                      )}
                      <div
                        style={{
                          ...styles.activityTypeIcon,
                          background: getActivityIconColor(activity.type),
                        }}
                      >
                        <SNIcon
                          name={getActivityIcon(activity.type)}
                          size={10}
                          color="#fff"
                        />
                      </div>
                    </button>

                    {/* Content */}
                    <div style={styles.activityContent}>
                      <p style={styles.activityText}>
                        {getActivityText(activity)}
                      </p>

                      {/* Comment preview */}
                      {activity.type === 'commented' && metadata?.comment && (
                        <p style={styles.commentPreview}>
                          "{metadata.comment.length > 100
                            ? metadata.comment.slice(0, 100) + '...'
                            : metadata.comment}"
                        </p>
                      )}

                      {/* Engagement stats */}
                      {(activity.likeCount !== undefined || activity.commentCount !== undefined) && (
                        <div style={styles.engagementStats}>
                          {activity.likeCount !== undefined && (
                            <span style={styles.engagementStat}>
                              <SNIcon name="heart" size={12} color="#ef4444" />
                              {activity.likeCount}
                            </span>
                          )}
                          {activity.commentCount !== undefined && (
                            <button
                              style={styles.engagementStat}
                              onClick={() => onViewComments?.(activity.objectType, activity.objectId)}
                            >
                              <SNIcon name="messageCircle" size={12} color="#3b82f6" />
                              {activity.commentCount}
                            </button>
                          )}
                        </div>
                      )}

                      <span style={styles.activityTime}>
                        {formatRelativeTime(activity.createdAt)}
                      </span>
                    </div>

                    {/* View button */}
                    {activity.objectType === 'canvas' && (
                      <SNButton
                        variant="ghost"
                        size="sm"
                        onClick={() => onViewCanvas?.(activity.objectId)}
                      >
                        View
                      </SNButton>
                    )}
                  </div>
                );
              })}

              {/* Load More */}
              {hasMore && (
                <div style={styles.loadMoreContainer}>
                  <SNButton
                    variant="ghost"
                    onClick={loadMore}
                    disabled={isLoadingMore}
                  >
                    {isLoadingMore ? 'Loading...' : 'Load More'}
                  </SNButton>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.7)',
    zIndex: 9998,
  },
  panel: {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '90%',
    maxWidth: 520,
    maxHeight: '85vh',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 16,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    flexDirection: 'column',
    zIndex: 9999,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '20px 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  filters: {
    display: 'flex',
    gap: 8,
    padding: '12px 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
    overflowX: 'auto',
  },
  filterButton: {
    padding: '6px 12px',
    background: 'rgba(15, 15, 25, 0.4)',
    border: '1px solid rgba(139, 92, 246, 0.1)',
    borderRadius: 16,
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'all 0.15s',
  },
  filterButtonActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    borderColor: 'rgba(139, 92, 246, 0.3)',
    color: '#8b5cf6',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '16px 24px',
  },
  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 48,
    color: '#64748b',
    fontSize: 14,
  },
  spinner: {
    width: 32,
    height: 32,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 48,
    textAlign: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  emptyDescription: {
    fontSize: 13,
    color: '#64748b',
  },
  activityList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  activityItem: {
    display: 'flex',
    gap: 12,
    padding: 14,
    background: 'rgba(15, 15, 25, 0.4)',
    borderRadius: 12,
  },
  avatarButton: {
    position: 'relative',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    flexShrink: 0,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 44,
    height: 44,
    borderRadius: '50%',
    objectFit: 'cover',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: 600,
    color: '#fff',
  },
  activityTypeIcon: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 18,
    height: 18,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid rgba(30, 30, 46, 0.98)',
  },
  activityContent: {
    flex: 1,
    minWidth: 0,
  },
  activityText: {
    fontSize: 14,
    lineHeight: 1.4,
    color: '#cbd5e1',
    margin: 0,
  },
  commentPreview: {
    fontSize: 13,
    lineHeight: 1.4,
    color: '#94a3b8',
    margin: '8px 0 0 0',
    padding: '8px 12px',
    background: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 8,
    fontStyle: 'italic',
  },
  engagementStats: {
    display: 'flex',
    gap: 12,
    marginTop: 8,
  },
  engagementStat: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
    color: '#64748b',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
  },
  activityTime: {
    display: 'block',
    fontSize: 11,
    color: '#64748b',
    marginTop: 6,
  },
  loadMoreContainer: {
    display: 'flex',
    justifyContent: 'center',
    padding: '16px 0',
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-activity-feed-styles]')) {
  styleSheet.setAttribute('data-activity-feed-styles', '');
  document.head.appendChild(styleSheet);
}

export default ActivityFeedPanel;

/**
 * StickerNest v2 - User Profile Panel
 * Full user profile view with stats, actions, and activity
 */

import React, { useState, useEffect, useCallback, CSSProperties, useMemo } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { useFollowStore, useUserFollow } from '../../state/useFollowStore';
import { useBlockStore } from '../../state/useBlockStore';
import { usePresenceStore, formatLastSeen } from '../../state/usePresenceStore';
import { OnlineStatusIndicator } from './OnlineStatusIndicator';
import { profileApi, feedApi, type Activity } from '../../services/api/social';
import { isLocalDevMode } from '../../services/supabaseClient';

// ============================================
// Types
// ============================================

export interface UserProfile {
  id: string;
  userId: string;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  website?: string | null;
  location?: string | null;
  createdAt?: string;
  isOnline?: boolean;
  lastSeen?: string;
  followerCount?: number;
  followingCount?: number;
  canvasCount?: number;
}

interface UserProfilePanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** User ID to display */
  userId: string;
  /** Optional pre-loaded profile data */
  initialProfile?: UserProfile | null;
  /** Current user ID (to show edit mode for own profile) */
  currentUserId?: string;
  /** Callback when message action is clicked */
  onMessage?: (userId: string) => void;
  /** Callback when block action completes */
  onBlock?: (userId: string) => void;
  /** Callback to view followers */
  onViewFollowers?: (userId: string) => void;
  /** Callback to view following */
  onViewFollowing?: (userId: string) => void;
}

// ============================================
// Mock Data
// ============================================

const MOCK_PROFILES: Record<string, UserProfile> = {
  'user-alice': {
    id: 'user-alice',
    userId: 'user-alice',
    username: 'alice_designs',
    displayName: 'Alice Chen',
    avatarUrl: null,
    bio: 'Digital artist & sticker enthusiast. Creating cute designs for everyone to enjoy! 🎨',
    website: 'https://alice.design',
    location: 'San Francisco, CA',
    createdAt: '2024-06-15T00:00:00Z',
    isOnline: true,
    followerCount: 1234,
    followingCount: 567,
    canvasCount: 42,
  },
  'user-bob': {
    id: 'user-bob',
    userId: 'user-bob',
    username: 'bob_creates',
    displayName: 'Bob Martinez',
    avatarUrl: null,
    bio: 'Pixel artist and game designer. Love retro aesthetics!',
    location: 'Austin, TX',
    createdAt: '2024-07-20T00:00:00Z',
    isOnline: false,
    lastSeen: new Date(Date.now() - 3600000).toISOString(),
    followerCount: 890,
    followingCount: 234,
    canvasCount: 28,
  },
};

const MOCK_ACTIVITIES: Activity[] = [
  {
    id: 'act-1',
    actorId: 'user-alice',
    type: 'published',
    objectType: 'canvas',
    objectId: 'canvas-1',
    visibility: 'public',
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    metadata: { canvasName: 'Summer Vibes Collection' },
  },
  {
    id: 'act-2',
    actorId: 'user-alice',
    type: 'liked',
    objectType: 'canvas',
    objectId: 'canvas-2',
    visibility: 'public',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    metadata: { canvasName: 'Pixel Art Pack' },
  },
];

// ============================================
// Component
// ============================================

export const UserProfilePanel: React.FC<UserProfilePanelProps> = ({
  isOpen,
  onClose,
  userId,
  initialProfile,
  currentUserId,
  onMessage,
  onBlock,
  onViewFollowers,
  onViewFollowing,
}) => {
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile || null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'about' | 'activity'>('about');
  const [showMoreActions, setShowMoreActions] = useState(false);

  const { isFollowing, followerCount, followingCount, isToggling, toggleFollow } = useUserFollow(userId);
  const isBlocked = useBlockStore((s) => s.isBlocked(userId));
  const blockUser = useBlockStore((s) => s.blockUser);

  // Presence tracking for online status
  const isUserOnline = usePresenceStore((s) => s.isUserOnline);
  const getUserLastSeen = usePresenceStore((s) => s.getUserLastSeen);

  // Get real-time online status from presence store
  const isOnline = useMemo(() => isUserOnline(userId), [isUserOnline, userId]);
  const lastSeenTimestamp = useMemo(() => getUserLastSeen(userId), [getUserLastSeen, userId]);

  const isOwnProfile = currentUserId === userId;

  // Load profile data
  useEffect(() => {
    if (!isOpen || !userId) return;

    const loadProfile = async () => {
      setIsLoading(true);

      try {
        if (isLocalDevMode) {
          // Use mock data
          await new Promise((r) => setTimeout(r, 300));
          const mockProfile = MOCK_PROFILES[userId] || {
            id: userId,
            userId,
            username: `user_${userId.slice(-4)}`,
            displayName: `User ${userId.slice(-4)}`,
            bio: 'A StickerNest creator',
            createdAt: '2024-01-01T00:00:00Z',
            followerCount: Math.floor(Math.random() * 1000),
            followingCount: Math.floor(Math.random() * 500),
            canvasCount: Math.floor(Math.random() * 50),
          };
          setProfile(mockProfile);
          setActivities(MOCK_ACTIVITIES);
        } else {
          // Fetch from API
          const response = await profileApi.getUserProfile(userId);
          if (response.success && response.data) {
            setProfile({
              id: response.data.id,
              userId: response.data.userId,
              username: response.data.userId, // API should return username
              displayName: response.data.displayName,
              bio: response.data.bio,
              website: response.data.website,
              location: response.data.location,
            });
          }

          // Load activities
          const activityResponse = await feedApi.getFeed('user', { userId, pageSize: 10 });
          if (activityResponse.success && activityResponse.data) {
            setActivities(activityResponse.data.items);
          }
        }
      } catch (error) {
        console.error('Failed to load profile:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadProfile();
  }, [isOpen, userId]);

  // Handle keyboard (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showMoreActions) {
          setShowMoreActions(false);
        } else {
          onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showMoreActions, onClose]);

  // Format date
  const formatDate = (dateStr?: string): string => {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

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

  // Handle block
  const handleBlock = useCallback(async () => {
    const success = await blockUser(userId);
    if (success) {
      onBlock?.(userId);
      setShowMoreActions(false);
    }
  }, [userId, blockUser, onBlock]);

  // Activity icon mapping
  const getActivityIcon = (type: string): string => {
    switch (type) {
      case 'published': return 'upload';
      case 'liked': return 'heart';
      case 'commented': return 'messageCircle';
      case 'forked': return 'gitBranch';
      case 'followed': return 'userPlus';
      default: return 'activity';
    }
  };

  // Activity description
  const getActivityDescription = (activity: Activity): string => {
    const metadata = activity.metadata as Record<string, string> | undefined;
    switch (activity.type) {
      case 'published':
        return `Published "${metadata?.canvasName || 'a canvas'}"`;
      case 'liked':
        return `Liked "${metadata?.canvasName || 'a canvas'}"`;
      case 'commented':
        return `Commented on "${metadata?.canvasName || 'a canvas'}"`;
      case 'forked':
        return `Forked "${metadata?.canvasName || 'a canvas'}"`;
      case 'followed':
        return `Started following ${metadata?.username || 'someone'}`;
      default:
        return activity.type;
    }
  };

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
        aria-labelledby="profile-panel-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <SNIconButton
            icon="x"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close"
          />
        </div>

        {/* Loading State */}
        {isLoading && (
          <div style={styles.loadingState}>
            <div style={styles.spinner} />
            <span>Loading profile...</span>
          </div>
        )}

        {/* Profile Content */}
        {!isLoading && profile && (
          <>
            {/* Profile Header */}
            <div style={styles.profileHeader}>
              {/* Avatar */}
              <div style={styles.avatarContainer}>
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" style={styles.avatarImg} />
                ) : (
                  <div style={styles.avatarPlaceholder}>
                    <span style={styles.avatarText}>
                      {(profile.displayName || profile.username)[0].toUpperCase()}
                    </span>
                  </div>
                )}
                {/* Use real-time presence status, fallback to profile data */}
                {(isOnline || profile.isOnline) && <div style={styles.onlineIndicator} />}
              </div>

              {/* Names */}
              <h2 id="profile-panel-title" style={styles.displayName}>
                {profile.displayName || profile.username}
              </h2>
              <span style={styles.username}>@{profile.username}</span>

              {/* Online Status - use real-time presence data */}
              <div style={styles.statusContainer}>
                {isOnline || profile.isOnline ? (
                  <OnlineStatusIndicator status="online" showLabel size="sm" />
                ) : lastSeenTimestamp ? (
                  <OnlineStatusIndicator
                    status="offline"
                    showLabel
                    showLastSeen
                    lastSeen={new Date(lastSeenTimestamp).toISOString()}
                    size="sm"
                  />
                ) : profile.lastSeen ? (
                  <span style={styles.lastSeen}>
                    Last seen {formatRelativeTime(profile.lastSeen)}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Stats */}
            <div style={styles.stats}>
              <button
                style={styles.statItem}
                onClick={() => onViewFollowers?.(userId)}
              >
                <span style={styles.statValue}>
                  {profile.followerCount ?? followerCount}
                </span>
                <span style={styles.statLabel}>Followers</span>
              </button>
              <button
                style={styles.statItem}
                onClick={() => onViewFollowing?.(userId)}
              >
                <span style={styles.statValue}>
                  {profile.followingCount ?? followingCount}
                </span>
                <span style={styles.statLabel}>Following</span>
              </button>
              {profile.canvasCount !== undefined && (
                <div style={styles.statItem}>
                  <span style={styles.statValue}>{profile.canvasCount}</span>
                  <span style={styles.statLabel}>Canvases</span>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            {!isOwnProfile && !isBlocked && (
              <div style={styles.actions}>
                <SNButton
                  variant={isFollowing ? 'ghost' : 'primary'}
                  onClick={toggleFollow}
                  disabled={isToggling}
                  style={styles.actionButton}
                >
                  <SNIcon name={isFollowing ? 'userMinus' : 'userPlus'} size={16} />
                  {isToggling ? '...' : isFollowing ? 'Following' : 'Follow'}
                </SNButton>

                <SNButton
                  variant="ghost"
                  onClick={() => onMessage?.(userId)}
                  style={styles.actionButton}
                >
                  <SNIcon name="messageCircle" size={16} />
                  Message
                </SNButton>

                <div style={styles.moreActionsContainer}>
                  <SNIconButton
                    icon="moreHorizontal"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowMoreActions(!showMoreActions)}
                    aria-label="More actions"
                  />
                  {showMoreActions && (
                    <div style={styles.moreActionsMenu}>
                      <button
                        style={styles.menuItem}
                        onClick={handleBlock}
                      >
                        <SNIcon name="userX" size={14} color="#ef4444" />
                        Block User
                      </button>
                      <button style={styles.menuItem}>
                        <SNIcon name="flag" size={14} color="#f59e0b" />
                        Report User
                      </button>
                      <button style={styles.menuItem}>
                        <SNIcon name="share" size={14} />
                        Share Profile
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Blocked Notice */}
            {isBlocked && (
              <div style={styles.blockedNotice}>
                <SNIcon name="alertCircle" size={16} color="#ef4444" />
                <span>You have blocked this user</span>
              </div>
            )}

            {/* Own Profile Edit Button */}
            {isOwnProfile && (
              <div style={styles.actions}>
                <SNButton variant="ghost" style={styles.actionButton}>
                  <SNIcon name="edit2" size={16} />
                  Edit Profile
                </SNButton>
                <SNButton variant="ghost" style={styles.actionButton}>
                  <SNIcon name="settings" size={16} />
                  Settings
                </SNButton>
              </div>
            )}

            {/* Tabs */}
            <div style={styles.tabs}>
              <button
                style={{
                  ...styles.tab,
                  ...(activeTab === 'about' ? styles.tabActive : {}),
                }}
                onClick={() => setActiveTab('about')}
              >
                About
              </button>
              <button
                style={{
                  ...styles.tab,
                  ...(activeTab === 'activity' ? styles.tabActive : {}),
                }}
                onClick={() => setActiveTab('activity')}
              >
                Activity
              </button>
            </div>

            {/* Tab Content */}
            <div style={styles.tabContent}>
              {/* About Tab */}
              {activeTab === 'about' && (
                <div style={styles.aboutContent}>
                  {profile.bio && (
                    <div style={styles.bioSection}>
                      <p style={styles.bio}>{profile.bio}</p>
                    </div>
                  )}

                  <div style={styles.infoList}>
                    {profile.location && (
                      <div style={styles.infoItem}>
                        <SNIcon name="mapPin" size={14} color="#64748b" />
                        <span>{profile.location}</span>
                      </div>
                    )}
                    {profile.website && (
                      <div style={styles.infoItem}>
                        <SNIcon name="link" size={14} color="#64748b" />
                        <a
                          href={profile.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={styles.link}
                        >
                          {profile.website.replace(/^https?:\/\//, '')}
                        </a>
                      </div>
                    )}
                    {profile.createdAt && (
                      <div style={styles.infoItem}>
                        <SNIcon name="calendar" size={14} color="#64748b" />
                        <span>Joined {formatDate(profile.createdAt)}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Activity Tab */}
              {activeTab === 'activity' && (
                <div style={styles.activityContent}>
                  {activities.length === 0 ? (
                    <div style={styles.emptyActivity}>
                      <SNIcon name="activity" size={32} color="#64748b" />
                      <span>No recent activity</span>
                    </div>
                  ) : (
                    activities.map((activity) => (
                      <div key={activity.id} style={styles.activityItem}>
                        <div style={styles.activityIcon}>
                          <SNIcon
                            name={getActivityIcon(activity.type)}
                            size={14}
                            color="#8b5cf6"
                          />
                        </div>
                        <div style={styles.activityInfo}>
                          <span style={styles.activityText}>
                            {getActivityDescription(activity)}
                          </span>
                          <span style={styles.activityTime}>
                            {formatRelativeTime(activity.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Not Found State */}
        {!isLoading && !profile && (
          <div style={styles.notFoundState}>
            <SNIcon name="userX" size={48} color="#64748b" />
            <span style={styles.notFoundText}>User not found</span>
          </div>
        )}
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
    maxWidth: 420,
    maxHeight: '85vh',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 20,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    flexDirection: 'column',
    zIndex: 9999,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'flex-end',
    padding: '12px 16px 0',
  },
  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 80,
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
  profileHeader: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: '0 24px 20px',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatarPlaceholder: {
    width: 96,
    height: 96,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '4px solid rgba(139, 92, 246, 0.3)',
  },
  avatarImg: {
    width: 96,
    height: 96,
    borderRadius: '50%',
    objectFit: 'cover',
    border: '4px solid rgba(139, 92, 246, 0.3)',
  },
  avatarText: {
    fontSize: 36,
    fontWeight: 700,
    color: '#fff',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: '#22c55e',
    border: '3px solid rgba(30, 30, 46, 0.98)',
  },
  displayName: {
    fontSize: 22,
    fontWeight: 700,
    color: '#f1f5f9',
    margin: 0,
    textAlign: 'center',
  },
  username: {
    fontSize: 14,
    color: '#8b5cf6',
    marginTop: 4,
  },
  lastSeen: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 4,
  },
  statusContainer: {
    marginTop: 8,
    display: 'flex',
    justifyContent: 'center',
  },
  stats: {
    display: 'flex',
    justifyContent: 'center',
    gap: 32,
    padding: '16px 24px',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  statItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 2,
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    color: 'inherit',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 700,
    color: '#f1f5f9',
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
  },
  actions: {
    display: 'flex',
    justifyContent: 'center',
    gap: 12,
    padding: '16px 24px',
  },
  actionButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  moreActionsContainer: {
    position: 'relative',
  },
  moreActionsMenu: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 8,
    background: 'rgba(20, 20, 35, 0.98)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    padding: 8,
    minWidth: 160,
    zIndex: 10,
  },
  menuItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '10px 14px',
    background: 'none',
    border: 'none',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 13,
    cursor: 'pointer',
    textAlign: 'left',
  },
  blockedNotice: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '12px 24px',
    background: 'rgba(239, 68, 68, 0.1)',
    color: '#ef4444',
    fontSize: 13,
  },
  tabs: {
    display: 'flex',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  tab: {
    flex: 1,
    padding: '14px 16px',
    background: 'none',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: '#64748b',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  tabActive: {
    color: '#8b5cf6',
    borderBottomColor: '#8b5cf6',
  },
  tabContent: {
    flex: 1,
    overflow: 'auto',
    padding: '20px 24px',
  },
  aboutContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  bioSection: {
    padding: 0,
  },
  bio: {
    fontSize: 14,
    lineHeight: 1.6,
    color: '#cbd5e1',
    margin: 0,
    whiteSpace: 'pre-wrap',
  },
  infoList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  infoItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 14,
    color: '#94a3b8',
  },
  link: {
    color: '#8b5cf6',
    textDecoration: 'none',
  },
  activityContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  emptyActivity: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
    padding: 40,
    color: '#64748b',
    fontSize: 14,
  },
  activityItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    background: 'rgba(15, 15, 25, 0.4)',
    borderRadius: 10,
  },
  activityIcon: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: 'rgba(139, 92, 246, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  activityInfo: {
    flex: 1,
  },
  activityText: {
    display: 'block',
    fontSize: 13,
    color: '#f1f5f9',
    lineHeight: 1.4,
  },
  activityTime: {
    display: 'block',
    fontSize: 11,
    color: '#64748b',
    marginTop: 4,
  },
  notFoundState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 80,
    color: '#64748b',
  },
  notFoundText: {
    fontSize: 16,
    fontWeight: 500,
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-profile-panel-styles]')) {
  styleSheet.setAttribute('data-profile-panel-styles', '');
  document.head.appendChild(styleSheet);
}

export default UserProfilePanel;

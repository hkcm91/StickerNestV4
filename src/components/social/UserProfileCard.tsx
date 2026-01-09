/**
 * StickerNest v2 - User Profile Card
 * Compact user card for hover previews and lists
 */

import React, { useState, CSSProperties } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { useUserFollow } from '../../state/useFollowStore';
import { useBlockStore } from '../../state/useBlockStore';

// ============================================
// Types
// ============================================

export interface UserCardData {
  id: string;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  isOnline?: boolean;
  followerCount?: number;
  followingCount?: number;
  isFriend?: boolean;
  mutualFriendsCount?: number;
}

interface UserProfileCardProps {
  /** User data to display */
  user: UserCardData;
  /** Current user ID (to hide actions on own profile) */
  currentUserId?: string;
  /** Card variant */
  variant?: 'default' | 'compact' | 'minimal';
  /** Whether to show follow/message actions */
  showActions?: boolean;
  /** Callback when profile is clicked */
  onViewProfile?: (userId: string) => void;
  /** Callback when message button is clicked */
  onMessage?: (userId: string) => void;
  /** Optional style overrides */
  style?: CSSProperties;
}

// ============================================
// Component
// ============================================

export const UserProfileCard: React.FC<UserProfileCardProps> = ({
  user,
  currentUserId,
  variant = 'default',
  showActions = true,
  onViewProfile,
  onMessage,
  style,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const { isFollowing, isToggling, toggleFollow } = useUserFollow(user.id);
  const isBlocked = useBlockStore((s) => s.isBlocked(user.id));

  const isOwnProfile = currentUserId === user.id;

  // Get variant styles
  const getVariantStyles = () => {
    switch (variant) {
      case 'compact':
        return {
          container: styles.containerCompact,
          avatar: styles.avatarCompact,
          avatarText: styles.avatarTextCompact,
        };
      case 'minimal':
        return {
          container: styles.containerMinimal,
          avatar: styles.avatarMinimal,
          avatarText: styles.avatarTextMinimal,
        };
      default:
        return {
          container: styles.container,
          avatar: styles.avatar,
          avatarText: styles.avatarText,
        };
    }
  };

  const variantStyles = getVariantStyles();

  if (isBlocked) {
    return (
      <div style={{ ...variantStyles.container, ...styles.blockedContainer, ...style }}>
        <div style={styles.blockedContent}>
          <SNIcon name="userX" size={18} color="#64748b" />
          <span style={styles.blockedText}>Blocked user</span>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        ...variantStyles.container,
        ...(isHovered ? styles.containerHovered : {}),
        ...style,
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Main Content Row */}
      <div style={styles.mainRow}>
        {/* Avatar */}
        <button
          style={styles.avatarButton}
          onClick={() => onViewProfile?.(user.id)}
          aria-label={`View ${user.displayName || user.username}'s profile`}
        >
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" style={variantStyles.avatar as CSSProperties} />
          ) : (
            <div style={variantStyles.avatar}>
              <span style={variantStyles.avatarText}>
                {(user.displayName || user.username)[0].toUpperCase()}
              </span>
            </div>
          )}
          {user.isOnline && <div style={styles.onlineIndicator} />}
        </button>

        {/* Info */}
        <div style={styles.info}>
          <button
            style={styles.nameButton}
            onClick={() => onViewProfile?.(user.id)}
          >
            <span style={styles.displayName}>
              {user.displayName || user.username}
            </span>
            {user.isFriend && (
              <span style={styles.friendBadge}>
                <SNIcon name="users" size={10} color="#8b5cf6" />
              </span>
            )}
          </button>
          <span style={styles.username}>@{user.username}</span>

          {/* Bio (only in default variant) */}
          {variant === 'default' && user.bio && (
            <p style={styles.bio}>
              {user.bio.length > 80 ? user.bio.slice(0, 80) + '...' : user.bio}
            </p>
          )}

          {/* Stats (only in default variant) */}
          {variant === 'default' && (user.followerCount !== undefined || user.mutualFriendsCount !== undefined) && (
            <div style={styles.stats}>
              {user.followerCount !== undefined && (
                <span style={styles.stat}>
                  <strong>{user.followerCount}</strong> followers
                </span>
              )}
              {user.mutualFriendsCount !== undefined && user.mutualFriendsCount > 0 && (
                <span style={styles.mutualFriends}>
                  {user.mutualFriendsCount} mutual
                </span>
              )}
            </div>
          )}
        </div>

        {/* Actions */}
        {showActions && !isOwnProfile && variant !== 'minimal' && (
          <div style={styles.actions}>
            {variant === 'compact' ? (
              // Compact: single follow button
              <SNButton
                variant={isFollowing ? 'ghost' : 'primary'}
                size="sm"
                onClick={() => toggleFollow()}
                disabled={isToggling}
                style={styles.followButtonCompact}
              >
                {isToggling ? '...' : isFollowing ? 'Following' : 'Follow'}
              </SNButton>
            ) : (
              // Default: follow + message buttons
              <>
                <SNButton
                  variant={isFollowing ? 'ghost' : 'primary'}
                  size="sm"
                  onClick={() => toggleFollow()}
                  disabled={isToggling}
                >
                  <SNIcon name={isFollowing ? 'userCheck' : 'userPlus'} size={14} />
                  {isToggling ? '...' : isFollowing ? 'Following' : 'Follow'}
                </SNButton>
                <SNButton
                  variant="ghost"
                  size="sm"
                  onClick={() => onMessage?.(user.id)}
                  style={styles.messageButton}
                >
                  <SNIcon name="messageCircle" size={14} />
                </SNButton>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// Hover Card Wrapper (for popover use)
// ============================================

interface UserHoverCardProps {
  user: UserCardData;
  currentUserId?: string;
  onViewProfile?: (userId: string) => void;
  onMessage?: (userId: string) => void;
  children: React.ReactNode;
  /** Delay before showing card (ms) */
  showDelay?: number;
}

export const UserHoverCard: React.FC<UserHoverCardProps> = ({
  user,
  currentUserId,
  onViewProfile,
  onMessage,
  children,
  showDelay = 300,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [timeoutId, setTimeoutId] = useState<NodeJS.Timeout | null>(null);

  const handleMouseEnter = () => {
    const id = setTimeout(() => setIsVisible(true), showDelay);
    setTimeoutId(id);
  };

  const handleMouseLeave = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      setTimeoutId(null);
    }
    setIsVisible(false);
  };

  return (
    <div
      style={styles.hoverCardWrapper}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}
      {isVisible && (
        <div style={styles.hoverCardPopover}>
          <UserProfileCard
            user={user}
            currentUserId={currentUserId}
            variant="default"
            showActions={true}
            onViewProfile={onViewProfile}
            onMessage={onMessage}
          />
        </div>
      )}
    </div>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  // Default variant
  container: {
    display: 'flex',
    flexDirection: 'column',
    padding: 16,
    background: 'rgba(30, 30, 46, 0.98)',
    borderRadius: 14,
    border: '1px solid rgba(139, 92, 246, 0.15)',
    transition: 'border-color 0.15s, transform 0.15s',
  },
  containerHovered: {
    borderColor: 'rgba(139, 92, 246, 0.3)',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    objectFit: 'cover',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 700,
    color: '#fff',
  },

  // Compact variant
  containerCompact: {
    display: 'flex',
    flexDirection: 'column',
    padding: 12,
    background: 'rgba(15, 15, 25, 0.4)',
    borderRadius: 10,
    border: '1px solid rgba(139, 92, 246, 0.1)',
    transition: 'border-color 0.15s',
  },
  avatarCompact: {
    width: 40,
    height: 40,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    objectFit: 'cover',
  },
  avatarTextCompact: {
    fontSize: 14,
    fontWeight: 600,
    color: '#fff',
  },

  // Minimal variant
  containerMinimal: {
    display: 'flex',
    flexDirection: 'column',
    padding: '8px 0',
  },
  avatarMinimal: {
    width: 32,
    height: 32,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    objectFit: 'cover',
  },
  avatarTextMinimal: {
    fontSize: 12,
    fontWeight: 600,
    color: '#fff',
  },

  // Blocked state
  blockedContainer: {
    opacity: 0.6,
  },
  blockedContent: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: 8,
  },
  blockedText: {
    fontSize: 13,
    color: '#64748b',
    fontStyle: 'italic',
  },

  // Common
  mainRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatarButton: {
    position: 'relative',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    flexShrink: 0,
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 14,
    height: 14,
    borderRadius: '50%',
    background: '#22c55e',
    border: '2px solid rgba(30, 30, 46, 0.98)',
  },
  info: {
    flex: 1,
    minWidth: 0,
  },
  nameButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    textAlign: 'left',
  },
  displayName: {
    fontSize: 15,
    fontWeight: 600,
    color: '#f1f5f9',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  friendBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    height: 18,
    borderRadius: '50%',
    background: 'rgba(139, 92, 246, 0.15)',
    flexShrink: 0,
  },
  username: {
    display: 'block',
    fontSize: 13,
    color: '#64748b',
    marginTop: 1,
  },
  bio: {
    fontSize: 13,
    lineHeight: 1.4,
    color: '#94a3b8',
    margin: '8px 0 0 0',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
  stats: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
  },
  stat: {
    fontSize: 12,
    color: '#64748b',
  },
  mutualFriends: {
    fontSize: 12,
    color: '#8b5cf6',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  followButtonCompact: {
    minWidth: 80,
  },
  messageButton: {
    padding: '8px',
  },

  // Hover card
  hoverCardWrapper: {
    position: 'relative',
    display: 'inline-block',
  },
  hoverCardPopover: {
    position: 'absolute',
    top: '100%',
    left: 0,
    marginTop: 8,
    zIndex: 1000,
    minWidth: 280,
    maxWidth: 320,
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
  },
};

export default UserProfileCard;

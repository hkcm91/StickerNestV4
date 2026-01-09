/**
 * StickerNest v2 - Friends List Panel
 * Displays the user's friends (mutual followers) with actions
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { useFriends, type Friend } from '../../hooks/useFriends';

// ============================================
// Types
// ============================================

interface FriendsListPanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** User ID to show friends for (defaults to current user) */
  userId?: string;
  /** Callback when a friend is selected */
  onFriendSelect?: (friend: Friend) => void;
  /** Callback to invite friend to canvas */
  onInviteToCanvas?: (friend: Friend) => void;
  /** Callback to message friend */
  onMessage?: (friend: Friend) => void;
}

// ============================================
// Component
// ============================================

export const FriendsListPanel: React.FC<FriendsListPanelProps> = ({
  isOpen,
  onClose,
  userId,
  onFriendSelect,
  onInviteToCanvas,
  onMessage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);

  const {
    friends,
    friendCount,
    isLoading,
    error,
    loadFriends,
    refresh,
  } = useFriends({ userId, autoLoad: isOpen });

  // Handle keyboard events (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Filter friends by search query
  const filteredFriends = searchQuery.trim()
    ? friends.filter(
        (friend) =>
          friend.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
          friend.displayName?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : friends;

  // Handle friend selection
  const handleFriendClick = useCallback((friend: Friend) => {
    setSelectedFriendId(friend.id);
    onFriendSelect?.(friend);
  }, [onFriendSelect]);

  // Format "friends since" date
  const formatFriendsSince = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Friends since today';
    if (diffDays === 1) return 'Friends since yesterday';
    if (diffDays < 7) return `Friends for ${diffDays} days`;
    if (diffDays < 30) return `Friends for ${Math.floor(diffDays / 7)} weeks`;
    if (diffDays < 365) return `Friends for ${Math.floor(diffDays / 30)} months`;
    return `Friends for ${Math.floor(diffDays / 365)} years`;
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
        aria-labelledby="friends-list-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <SNIcon name="heart" size={20} color="#ec4899" />
            <h2 id="friends-list-title" style={styles.title}>
              Friends
            </h2>
            <span style={styles.count}>{friendCount}</span>
          </div>
          <SNIconButton
            icon="x"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close"
          />
        </div>

        {/* Search */}
        <div style={styles.searchSection}>
          <div style={styles.searchContainer}>
            <SNIcon name="search" size={16} color="#64748b" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search friends..."
              style={styles.searchInput}
            />
            {searchQuery && (
              <button
                style={styles.clearButton}
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <SNIcon name="x" size={14} color="#64748b" />
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Loading State */}
          {isLoading && (
            <div style={styles.loadingState}>
              <div style={styles.spinner} />
              <span>Loading friends...</span>
            </div>
          )}

          {/* Error State */}
          {error && !isLoading && (
            <div style={styles.errorState}>
              <SNIcon name="alertCircle" size={32} color="#ef4444" />
              <span>{error}</span>
              <SNButton variant="ghost" size="sm" onClick={refresh}>
                Try Again
              </SNButton>
            </div>
          )}

          {/* Empty State */}
          {!isLoading && !error && friends.length === 0 && (
            <div style={styles.emptyState}>
              <SNIcon name="heart" size={48} color="#64748b" />
              <span style={styles.emptyTitle}>No friends yet</span>
              <span style={styles.emptyDescription}>
                When you and another user follow each other, you become friends!
              </span>
            </div>
          )}

          {/* No Results State */}
          {!isLoading && !error && friends.length > 0 && filteredFriends.length === 0 && (
            <div style={styles.emptyState}>
              <SNIcon name="search" size={32} color="#64748b" />
              <span style={styles.emptyTitle}>No friends found</span>
              <span style={styles.emptyDescription}>
                Try a different search term
              </span>
            </div>
          )}

          {/* Friends List */}
          {!isLoading && !error && filteredFriends.length > 0 && (
            <div style={styles.friendsList}>
              {filteredFriends.map((friend) => (
                <div
                  key={friend.id}
                  style={{
                    ...styles.friendItem,
                    ...(selectedFriendId === friend.id ? styles.friendItemSelected : {}),
                  }}
                  onClick={() => handleFriendClick(friend)}
                >
                  {/* Avatar */}
                  <div style={styles.avatar}>
                    {friend.avatarUrl ? (
                      <img
                        src={friend.avatarUrl}
                        alt={friend.username}
                        style={styles.avatarImg}
                      />
                    ) : (
                      <span style={styles.avatarText}>
                        {(friend.displayName || friend.username)[0].toUpperCase()}
                      </span>
                    )}
                    {/* Online indicator (placeholder) */}
                    <div style={styles.onlineIndicator} />
                  </div>

                  {/* Info */}
                  <div style={styles.friendInfo}>
                    <div style={styles.nameRow}>
                      <span style={styles.displayName}>
                        {friend.displayName || friend.username}
                      </span>
                      {friend.isVerified && (
                        <SNIcon name="check" size={12} color="#8b5cf6" />
                      )}
                    </div>
                    <span style={styles.username}>@{friend.username}</span>
                    <span style={styles.friendsSince}>
                      {formatFriendsSince(friend.friendsSince)}
                    </span>
                  </div>

                  {/* Actions */}
                  <div style={styles.actions}>
                    {onMessage && (
                      <SNIconButton
                        icon="messageCircle"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMessage(friend);
                        }}
                        aria-label={`Message ${friend.username}`}
                      />
                    )}
                    {onInviteToCanvas && (
                      <SNIconButton
                        icon="userPlus"
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInviteToCanvas(friend);
                        }}
                        aria-label={`Invite ${friend.username} to canvas`}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {!isLoading && friends.length > 0 && (
          <div style={styles.footer}>
            <span style={styles.footerText}>
              {filteredFriends.length} of {friendCount} friends
            </span>
            <SNButton variant="ghost" size="sm" onClick={refresh}>
              <SNIcon name="refreshCw" size={14} />
              Refresh
            </SNButton>
          </div>
        )}
      </div>
    </>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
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
    maxWidth: 480,
    maxHeight: '80vh',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 16,
    border: '1px solid rgba(236, 72, 153, 0.2)',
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
    borderBottom: '1px solid rgba(236, 72, 153, 0.1)',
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
  count: {
    padding: '2px 8px',
    background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 600,
    color: '#ec4899',
  },
  searchSection: {
    padding: '12px 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  searchContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 14px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
  },
  searchInput: {
    flex: 1,
    background: 'none',
    border: 'none',
    outline: 'none',
    color: '#f1f5f9',
    fontSize: 14,
    fontFamily: 'inherit',
  },
  clearButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    borderRadius: 4,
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
    border: '3px solid rgba(236, 72, 153, 0.2)',
    borderTopColor: '#ec4899',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  errorState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 48,
    color: '#ef4444',
    fontSize: 14,
    textAlign: 'center',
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
    maxWidth: 280,
    lineHeight: 1.5,
  },
  friendsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  friendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 10,
    background: 'rgba(15, 15, 25, 0.4)',
    border: '1px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  friendItemSelected: {
    background: 'rgba(236, 72, 153, 0.1)',
    borderColor: 'rgba(236, 72, 153, 0.3)',
  },
  avatar: {
    position: 'relative',
    width: 48,
    height: 48,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: '50%',
    background: '#22c55e',
    border: '2px solid rgba(30, 30, 46, 0.98)',
  },
  friendInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  displayName: {
    fontSize: 15,
    fontWeight: 600,
    color: '#f1f5f9',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  username: {
    display: 'block',
    fontSize: 13,
    color: '#64748b',
    marginBottom: 2,
  },
  friendsSince: {
    display: 'block',
    fontSize: 11,
    color: '#94a3b8',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 24px',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
    background: 'rgba(15, 15, 25, 0.4)',
  },
  footerText: {
    fontSize: 12,
    color: '#64748b',
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-friends-list-styles]')) {
  styleSheet.setAttribute('data-friends-list-styles', '');
  document.head.appendChild(styleSheet);
}

export default FriendsListPanel;

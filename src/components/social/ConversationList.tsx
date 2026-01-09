/**
 * StickerNest v2 - Conversation List Component
 * Displays list of DM conversations with unread badges
 */

import React, { useEffect, useState, CSSProperties } from 'react';
import {
  useDirectMessageStore,
  useConversations,
  useTotalUnread,
  DMConversation,
} from '../../state/useDirectMessageStore';
import { formatDistanceToNow } from 'date-fns';

// ============================================
// Types
// ============================================

export interface ConversationListProps {
  /** Called when a conversation is selected */
  onSelectConversation: (conversationId: string) => void;
  /** Currently selected conversation ID */
  selectedId?: string | null;
  /** Optional style overrides */
  style?: CSSProperties;
  /** Max height for scrolling */
  maxHeight?: string | number;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: '#1a1a2e',
    borderRadius: '12px',
    overflow: 'hidden',
  },
  header: {
    padding: '16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    color: '#ffffff',
    fontSize: '16px',
    fontWeight: 600,
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  totalBadge: {
    backgroundColor: '#ff4757',
    color: '#ffffff',
    fontSize: '11px',
    fontWeight: 600,
    padding: '2px 6px',
    borderRadius: '10px',
    minWidth: '18px',
    textAlign: 'center',
  },
  list: {
    flex: 1,
    overflowY: 'auto',
    padding: '8px',
  },
  emptyState: {
    padding: '40px 20px',
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  emptyIcon: {
    fontSize: '48px',
    marginBottom: '12px',
    opacity: 0.5,
  },
  emptyText: {
    fontSize: '14px',
    marginBottom: '8px',
  },
  emptyHint: {
    fontSize: '12px',
    opacity: 0.7,
  },
  conversationItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
    marginBottom: '4px',
  },
  conversationItemHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  conversationItemSelected: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderLeft: '3px solid #6366f1',
  },
  avatar: {
    width: '48px',
    height: '48px',
    borderRadius: '50%',
    backgroundColor: 'rgba(99, 102, 241, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#a5b4fc',
    fontSize: '18px',
    fontWeight: 600,
    flexShrink: 0,
    position: 'relative',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
  },
  onlineIndicator: {
    position: 'absolute',
    bottom: '2px',
    right: '2px',
    width: '12px',
    height: '12px',
    backgroundColor: '#10b981',
    borderRadius: '50%',
    border: '2px solid #1a1a2e',
  },
  conversationInfo: {
    flex: 1,
    minWidth: 0,
  },
  conversationHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '4px',
  },
  username: {
    color: '#ffffff',
    fontSize: '14px',
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  timestamp: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: '11px',
    flexShrink: 0,
  },
  previewRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  preview: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: '13px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    flex: 1,
  },
  previewUnread: {
    color: '#ffffff',
    fontWeight: 500,
  },
  unreadBadge: {
    backgroundColor: '#6366f1',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: 600,
    padding: '2px 6px',
    borderRadius: '10px',
    minWidth: '16px',
    textAlign: 'center',
    flexShrink: 0,
  },
  loadingState: {
    padding: '40px 20px',
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  spinner: {
    width: '32px',
    height: '32px',
    border: '3px solid rgba(99, 102, 241, 0.2)',
    borderTopColor: '#6366f1',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    margin: '0 auto 12px',
  },
};

// ============================================
// Component
// ============================================

export function ConversationList({
  onSelectConversation,
  selectedId,
  style,
  maxHeight = '400px',
}: ConversationListProps): React.ReactElement {
  const conversations = useConversations();
  const totalUnread = useTotalUnread();
  const isLoading = useDirectMessageStore((s) => s.isLoadingConversations);
  const loadConversations = useDirectMessageStore((s) => s.loadConversations);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Load conversations on mount
  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Format relative time
  const formatTime = (dateStr: string): string => {
    try {
      return formatDistanceToNow(new Date(dateStr), { addSuffix: true });
    } catch {
      return '';
    }
  };

  // Get initials for avatar
  const getInitials = (conv: DMConversation): string => {
    const name = conv.otherUser?.displayName || conv.otherUser?.username || '?';
    return name.charAt(0).toUpperCase();
  };

  // Render conversation item
  const renderConversation = (conv: DMConversation) => {
    const isSelected = conv.id === selectedId;
    const isHovered = conv.id === hoveredId;
    const hasUnread = conv.unreadCount > 0;

    return (
      <div
        key={conv.id}
        style={{
          ...styles.conversationItem,
          ...(isHovered && !isSelected ? styles.conversationItemHover : {}),
          ...(isSelected ? styles.conversationItemSelected : {}),
        }}
        onClick={() => onSelectConversation(conv.id)}
        onMouseEnter={() => setHoveredId(conv.id)}
        onMouseLeave={() => setHoveredId(null)}
        role="button"
        tabIndex={0}
        aria-label={`Conversation with ${conv.otherUser?.displayName || conv.otherUser?.username}${hasUnread ? `, ${conv.unreadCount} unread messages` : ''}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectConversation(conv.id);
          }
        }}
      >
        {/* Avatar */}
        <div style={styles.avatar}>
          {conv.otherUser?.avatarUrl ? (
            <img
              src={conv.otherUser.avatarUrl}
              alt=""
              style={styles.avatarImage as CSSProperties}
            />
          ) : (
            getInitials(conv)
          )}
        </div>

        {/* Info */}
        <div style={styles.conversationInfo}>
          <div style={styles.conversationHeader}>
            <span style={styles.username}>
              {conv.otherUser?.displayName || conv.otherUser?.username || 'Unknown User'}
            </span>
            <span style={styles.timestamp}>
              {formatTime(conv.lastMessageAt)}
            </span>
          </div>
          <div style={styles.previewRow}>
            <span
              style={{
                ...styles.preview,
                ...(hasUnread ? styles.previewUnread : {}),
              }}
            >
              {conv.lastMessagePreview || 'No messages yet'}
            </span>
            {hasUnread && (
              <span style={styles.unreadBadge}>
                {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ ...styles.container, ...style }}>
      {/* Header */}
      <div style={styles.header}>
        <h3 style={styles.title}>
          Messages
          {totalUnread > 0 && (
            <span style={styles.totalBadge}>
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </h3>
      </div>

      {/* List */}
      <div style={{ ...styles.list, maxHeight }}>
        {isLoading ? (
          <div style={styles.loadingState}>
            <div style={styles.spinner} />
            <p>Loading conversations...</p>
          </div>
        ) : conversations.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>💬</div>
            <p style={styles.emptyText}>No conversations yet</p>
            <p style={styles.emptyHint}>
              Start a conversation by messaging a friend or collaborator
            </p>
          </div>
        ) : (
          conversations.map(renderConversation)
        )}
      </div>

      {/* Spinner animation */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default ConversationList;

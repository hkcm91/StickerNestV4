/**
 * StickerNest v2 - Notification Center
 * Bell icon dropdown for viewing notifications
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { SNButton } from '../../shared-ui/SNButton';
import { usePendingInvitationCount } from '../../hooks/useInviteRealtime';
import { useEventBus } from '../../hooks/useEventBus';

// ============================================
// Types
// ============================================

export type NotificationType =
  | 'follow'
  | 'friend'
  | 'invitation'
  | 'canvas_activity'
  | 'mention'
  | 'comment';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  avatarUrl?: string | null;
  avatarInitial?: string;
  isRead: boolean;
  actionUrl?: string;
  createdAt: string;
}


// ... (imports remain)

interface NotificationCenterProps {
  /** Current user ID */
  userId?: string;
  /** Current user email */
  userEmail?: string;
  /** Callback when a notification is clicked */
  onNotificationClick?: (notification: Notification) => void;
  /** Callback to open friends list */
  onOpenFriends?: () => void;
  /** Callback to open invitations */
  onOpenInvitations?: () => void;
  /** Render a simple icon without background/border */
  simpleIcon?: boolean;
}

// ... (NotificationType, Notification interface remain)

const MOCK_NOTIFICATIONS: Notification[] = [
  {
    id: 'n1',
    type: 'friend',
    title: 'New Friend!',
    message: 'You and Alice are now friends',
    avatarInitial: 'A',
    isRead: false,
    createdAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
  },
  {
    id: 'n2',
    type: 'follow',
    title: 'New Follower',
    message: 'Bob started following you',
    avatarInitial: 'B',
    isRead: false,
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
  {
    id: 'n3',
    type: 'invitation',
    title: 'Canvas Invitation',
    message: 'Charlie invited you to "Summer Project"',
    avatarInitial: 'C',
    isRead: true,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
];

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  userId,
  userEmail,
  onNotificationClick,
  onOpenFriends,
  onOpenInvitations,
  simpleIcon = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>(MOCK_NOTIFICATIONS);
  const [isLoading, setIsLoading] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const eventBus = useEventBus();

  // Get pending invitation count
  const pendingInvites = usePendingInvitationCount(userId, userEmail);

  // Calculate unread count
  const unreadCount = notifications.filter((n) => !n.isRead).length + pendingInvites;

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Listen for social events to add notifications
  useEffect(() => {
    const unsubscribe = eventBus.subscribe((event) => {
      if (event.type === 'social:friendship-new') {
        const payload = event.payload as { friendId: string; friendDisplayName?: string };
        const newNotification: Notification = {
          id: `friend-${Date.now()}`,
          type: 'friend',
          title: 'New Friend!',
          message: `You and ${payload.friendDisplayName || 'someone'} are now friends`,
          avatarInitial: (payload.friendDisplayName || 'F')[0].toUpperCase(),
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        setNotifications((prev) => [newNotification, ...prev]);
      }

      if (event.type === 'social:follow-new') {
        const payload = event.payload as { followerId: string };
        const newNotification: Notification = {
          id: `follow-${Date.now()}`,
          type: 'follow',
          title: 'New Follower',
          message: 'Someone started following you',
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        setNotifications((prev) => [newNotification, ...prev]);
      }

      if (event.type === 'social:invitation-new') {
        const newNotification: Notification = {
          id: `invite-${Date.now()}`,
          type: 'invitation',
          title: 'Canvas Invitation',
          message: 'You have a new canvas invitation',
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        setNotifications((prev) => [newNotification, ...prev]);
      }
    });

    return unsubscribe;
  }, [eventBus]);

  // Handle notification click
  const handleNotificationClick = useCallback((notification: Notification) => {
    // Mark as read
    setNotifications((prev) =>
      prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n))
    );
    onNotificationClick?.(notification);
    setIsOpen(false);
  }, [onNotificationClick]);

  // Mark all as read
  const handleMarkAllRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  // Format time ago
  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Now';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    return `${diffDays}d`;
  };

  // Get icon for notification type
  const getNotificationIcon = (type: NotificationType): IconName => {
    switch (type) {
      case 'follow':
        return 'userPlus';
      case 'friend':
        return 'heart';
      case 'invitation':
        return 'mail';
      case 'canvas_activity':
        return 'layout';
      case 'mention':
        return 'atSign';
      case 'comment':
        return 'messageCircle';
      default:
        return 'bell';
    }
  };

  // Get color for notification type
  const getNotificationColor = (type: NotificationType): string => {
    switch (type) {
      case 'friend':
        return '#ec4899';
      case 'follow':
        return '#8b5cf6';
      case 'invitation':
        return '#3b82f6';
      case 'canvas_activity':
        return '#22c55e';
      case 'mention':
        return '#f59e0b';
      case 'comment':
        return '#06b6d4';
      default:
        return '#64748b';
    }
  };

  return (
    <div style={styles.container} ref={dropdownRef}>
      {/* Bell Button */}
      <button
        style={{
          ...styles.bellButton,
          ...(simpleIcon ? {
            background: 'transparent',
            border: 'none',
            width: 'auto',
            height: 'auto',
            padding: 0,
          } : {}),
        }}
        onClick={() => setIsOpen(!isOpen)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <SNIcon name="bell" size={simpleIcon ? 20 : 20} color={simpleIcon ? "#94a3b8" : "#94a3b8"} />
        {unreadCount > 0 && (
          <span style={{
            ...styles.badge,
            ...(simpleIcon ? {
              top: -6,
              right: -6,
              border: '2px solid rgba(20, 20, 35, 0.98)', // Match new navbar bg
            } : {})
          }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div style={styles.dropdown}>
          {/* ... (dropdown content remains) */}
          {/* Header */}
          <div style={styles.header}>
            <span style={styles.title}>Notifications</span>
            {notifications.some((n) => !n.isRead) && (
              <button style={styles.markReadButton} onClick={handleMarkAllRead}>
                Mark all read
              </button>
            )}
          </div>

          {/* Quick Actions */}
          <div style={styles.quickActions}>
            {onOpenFriends && (
              <button
                style={styles.quickAction}
                onClick={() => {
                  onOpenFriends();
                  setIsOpen(false);
                }}
              >
                <SNIcon name="heart" size={16} color="#ec4899" />
                <span>Friends</span>
              </button>
            )}
            {onOpenInvitations && (
              <button
                style={styles.quickAction}
                onClick={() => {
                  onOpenInvitations();
                  setIsOpen(false);
                }}
              >
                <SNIcon name="mail" size={16} color="#8b5cf6" />
                <span>Invitations</span>
                {pendingInvites > 0 && (
                  <span style={styles.quickActionBadge}>{pendingInvites}</span>
                )}
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div style={styles.list}>
            {notifications.length === 0 ? (
              <div style={styles.emptyState}>
                <SNIcon name="bell" size={32} color="#64748b" />
                <span>No notifications</span>
              </div>
            ) : (
              notifications.slice(0, 10).map((notification) => (
                <button
                  key={notification.id}
                  style={{
                    ...styles.notificationItem,
                    ...(!notification.isRead ? styles.notificationUnread : {}),
                  }}
                  onClick={() => handleNotificationClick(notification)}
                >
                  {/* Icon/Avatar */}
                  <div
                    style={{
                      ...styles.notificationIcon,
                      background: `${getNotificationColor(notification.type)}20`,
                    }}
                  >
                    {notification.avatarUrl ? (
                      <img
                        src={notification.avatarUrl}
                        alt=""
                        style={styles.notificationAvatar}
                      />
                    ) : notification.avatarInitial ? (
                      <span style={{ color: getNotificationColor(notification.type) }}>
                        {notification.avatarInitial}
                      </span>
                    ) : (
                      <SNIcon
                        name={getNotificationIcon(notification.type)}
                        size={16}
                        color={getNotificationColor(notification.type)}
                      />
                    )}
                  </div>

                  {/* Content */}
                  <div style={styles.notificationContent}>
                    <span style={styles.notificationTitle}>
                      {notification.title}
                    </span>
                    <span style={styles.notificationMessage}>
                      {notification.message}
                    </span>
                  </div>

                  {/* Time & Unread Indicator */}
                  <div style={styles.notificationMeta}>
                    <span style={styles.notificationTime}>
                      {formatTimeAgo(notification.createdAt)}
                    </span>
                    {!notification.isRead && <div style={styles.unreadDot} />}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 10 && (
            <div style={styles.footer}>
              <button style={styles.viewAllButton}>
                View all notifications
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ... (styles remain)


// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
  },
  bellButton: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    padding: '0 5px',
    background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
    borderRadius: 9,
    fontSize: 10,
    fontWeight: 700,
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid rgba(30, 30, 46, 0.98)',
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 8,
    width: 360,
    maxHeight: 480,
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    overflow: 'hidden',
    zIndex: 9999,
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  title: {
    fontSize: 15,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  markReadButton: {
    padding: '4px 8px',
    background: 'none',
    border: 'none',
    color: '#8b5cf6',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  quickActions: {
    display: 'flex',
    gap: 8,
    padding: '10px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  quickAction: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 12px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s',
    flex: 1,
    justifyContent: 'center',
  },
  quickActionBadge: {
    padding: '1px 5px',
    background: '#8b5cf6',
    borderRadius: 10,
    fontSize: 10,
    fontWeight: 600,
    color: '#fff',
  },
  list: {
    flex: 1,
    overflow: 'auto',
    maxHeight: 320,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 32,
    color: '#64748b',
    fontSize: 13,
  },
  notificationItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    width: '100%',
    padding: '12px 16px',
    background: 'transparent',
    border: 'none',
    borderBottom: '1px solid rgba(139, 92, 246, 0.05)',
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'background 0.15s',
  },
  notificationUnread: {
    background: 'rgba(139, 92, 246, 0.05)',
  },
  notificationIcon: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    fontSize: 14,
    fontWeight: 600,
  },
  notificationAvatar: {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
  },
  notificationContent: {
    flex: 1,
    minWidth: 0,
  },
  notificationTitle: {
    display: 'block',
    fontSize: 13,
    fontWeight: 600,
    color: '#f1f5f9',
    marginBottom: 2,
  },
  notificationMessage: {
    display: 'block',
    fontSize: 12,
    color: '#94a3b8',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  notificationMeta: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 6,
    flexShrink: 0,
  },
  notificationTime: {
    fontSize: 11,
    color: '#64748b',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: '#8b5cf6',
  },
  footer: {
    padding: '10px 16px',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
  },
  viewAllButton: {
    width: '100%',
    padding: '8px 16px',
    background: 'rgba(139, 92, 246, 0.1)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#a78bfa',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
};

export default NotificationCenter;

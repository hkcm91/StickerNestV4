/**
 * StickerNest v2 - Follow Request Panel
 * Manage pending follow requests (incoming and outgoing)
 */

import React, { useState, useEffect, useCallback, CSSProperties } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { isLocalDevMode } from '../../services/supabaseClient';
import { useFollowRequestStore } from '../../state/useFollowRequestStore';

// ============================================
// Types
// ============================================

export interface FollowRequest {
  id: string;
  userId: string;
  username: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  requestedAt: string;
  mutualFriendsCount?: number;
}

interface FollowRequestPanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Tab to show initially */
  initialTab?: 'incoming' | 'outgoing';
  /** Callback when request is accepted */
  onAccept?: (userId: string) => void;
  /** Callback when request is declined */
  onDecline?: (userId: string) => void;
  /** Callback when outgoing request is cancelled */
  onCancel?: (userId: string) => void;
  /** Callback when user profile is clicked */
  onViewProfile?: (userId: string) => void;
}

// ============================================
// Mock Data
// ============================================

const MOCK_INCOMING_REQUESTS: FollowRequest[] = [
  {
    id: 'req-1',
    userId: 'user-new-1',
    username: 'creative_artist',
    displayName: 'Creative Artist',
    bio: 'Digital art enthusiast',
    requestedAt: new Date(Date.now() - 3600000).toISOString(),
    mutualFriendsCount: 3,
  },
  {
    id: 'req-2',
    userId: 'user-new-2',
    username: 'pixel_master',
    displayName: 'Pixel Master',
    bio: 'Retro game artist',
    requestedAt: new Date(Date.now() - 86400000).toISOString(),
    mutualFriendsCount: 1,
  },
  {
    id: 'req-3',
    userId: 'user-new-3',
    username: 'design_lover',
    displayName: 'Design Lover',
    requestedAt: new Date(Date.now() - 172800000).toISOString(),
    mutualFriendsCount: 0,
  },
];

const MOCK_OUTGOING_REQUESTS: FollowRequest[] = [
  {
    id: 'req-out-1',
    userId: 'user-pending-1',
    username: 'famous_creator',
    displayName: 'Famous Creator',
    bio: 'Top sticker creator',
    requestedAt: new Date(Date.now() - 7200000).toISOString(),
  },
];

// ============================================
// Component
// ============================================

export const FollowRequestPanel: React.FC<FollowRequestPanelProps> = ({
  isOpen,
  onClose,
  initialTab = 'incoming',
  onAccept,
  onDecline,
  onCancel,
  onViewProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'incoming' | 'outgoing'>(initialTab);

  // Get state and actions from the store
  const {
    incomingRequests: storeIncomingRequests,
    outgoingRequests: storeOutgoingRequests,
    isLoading: storeIsLoading,
    processingIds,
    loadRequests,
    accept,
    decline,
    cancel,
  } = useFollowRequestStore();

  // Use mock data in local dev mode, otherwise use store data
  const [localIncoming, setLocalIncoming] = useState<FollowRequest[]>([]);
  const [localOutgoing, setLocalOutgoing] = useState<FollowRequest[]>([]);
  const [localLoading, setLocalLoading] = useState(true);
  const [localProcessingIds, setLocalProcessingIds] = useState<Set<string>>(new Set());

  // Determine which data to use
  const incomingRequests = isLocalDevMode ? localIncoming : storeIncomingRequests;
  const outgoingRequests = isLocalDevMode ? localOutgoing : storeOutgoingRequests;
  const isLoading = isLocalDevMode ? localLoading : storeIsLoading;

  // Helper to check if a request is being processed
  const isProcessingRequest = (requestId: string) =>
    isLocalDevMode ? localProcessingIds.has(requestId) : processingIds.has(requestId);

  // Load requests
  useEffect(() => {
    if (!isOpen) return;

    const loadData = async () => {
      if (isLocalDevMode) {
        setLocalLoading(true);
        await new Promise((r) => setTimeout(r, 300));
        setLocalIncoming(MOCK_INCOMING_REQUESTS);
        setLocalOutgoing(MOCK_OUTGOING_REQUESTS);
        setLocalLoading(false);
      } else {
        // Call the store's loadRequests action
        await loadRequests();
      }
    };

    loadData();
  }, [isOpen, loadRequests]);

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

  // Handle accept request
  const handleAccept = useCallback(async (request: FollowRequest) => {
    if (isLocalDevMode) {
      setLocalProcessingIds((prev) => new Set(prev).add(request.id));
    }

    try {
      if (isLocalDevMode) {
        await new Promise((r) => setTimeout(r, 300));
        setLocalIncoming((prev) => prev.filter((r) => r.id !== request.id));
      } else {
        // Call the store's accept action
        const success = await accept(request.id);
        if (!success) {
          console.error('Failed to accept request');
          return;
        }
      }

      onAccept?.(request.userId);
    } catch (error) {
      console.error('Failed to accept request:', error);
    } finally {
      if (isLocalDevMode) {
        setLocalProcessingIds((prev) => {
          const next = new Set(prev);
          next.delete(request.id);
          return next;
        });
      }
    }
  }, [onAccept, accept]);

  // Handle decline request
  const handleDecline = useCallback(async (request: FollowRequest) => {
    if (isLocalDevMode) {
      setLocalProcessingIds((prev) => new Set(prev).add(request.id));
    }

    try {
      if (isLocalDevMode) {
        await new Promise((r) => setTimeout(r, 300));
        setLocalIncoming((prev) => prev.filter((r) => r.id !== request.id));
      } else {
        // Call the store's decline action
        const success = await decline(request.id);
        if (!success) {
          console.error('Failed to decline request');
          return;
        }
      }

      onDecline?.(request.userId);
    } catch (error) {
      console.error('Failed to decline request:', error);
    } finally {
      if (isLocalDevMode) {
        setLocalProcessingIds((prev) => {
          const next = new Set(prev);
          next.delete(request.id);
          return next;
        });
      }
    }
  }, [onDecline, decline]);

  // Handle cancel outgoing request
  const handleCancel = useCallback(async (request: FollowRequest) => {
    if (isLocalDevMode) {
      setLocalProcessingIds((prev) => new Set(prev).add(request.id));
    }

    try {
      if (isLocalDevMode) {
        await new Promise((r) => setTimeout(r, 300));
        setLocalOutgoing((prev) => prev.filter((r) => r.id !== request.id));
      } else {
        // Call the store's cancel action
        const success = await cancel(request.id);
        if (!success) {
          console.error('Failed to cancel request');
          return;
        }
      }

      onCancel?.(request.userId);
    } catch (error) {
      console.error('Failed to cancel request:', error);
    } finally {
      if (isLocalDevMode) {
        setLocalProcessingIds((prev) => {
          const next = new Set(prev);
          next.delete(request.id);
          return next;
        });
      }
    }
  }, [onCancel, cancel]);

  if (!isOpen) return null;

  const currentRequests = activeTab === 'incoming' ? incomingRequests : outgoingRequests;

  return (
    <>
      {/* Overlay */}
      <div style={styles.overlay} onClick={onClose} aria-hidden="true" />

      {/* Panel */}
      <div
        style={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="follow-requests-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <SNIcon name="userPlus" size={20} color="#8b5cf6" />
            <h2 id="follow-requests-title" style={styles.title}>
              Follow Requests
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

        {/* Tabs */}
        <div style={styles.tabs}>
          <button
            style={{
              ...styles.tab,
              ...(activeTab === 'incoming' ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab('incoming')}
          >
            Incoming
            {incomingRequests.length > 0 && (
              <span style={styles.badge}>{incomingRequests.length}</span>
            )}
          </button>
          <button
            style={{
              ...styles.tab,
              ...(activeTab === 'outgoing' ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab('outgoing')}
          >
            Sent
            {outgoingRequests.length > 0 && (
              <span style={styles.badgeOutgoing}>{outgoingRequests.length}</span>
            )}
          </button>
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Loading State */}
          {isLoading && (
            <div style={styles.loadingState}>
              <div style={styles.spinner} />
              <span>Loading requests...</span>
            </div>
          )}

          {/* Empty State */}
          {!isLoading && currentRequests.length === 0 && (
            <div style={styles.emptyState}>
              <SNIcon
                name={activeTab === 'incoming' ? 'inbox' : 'send'}
                size={48}
                color="#64748b"
              />
              <span style={styles.emptyTitle}>
                {activeTab === 'incoming'
                  ? 'No pending requests'
                  : 'No sent requests'}
              </span>
              <span style={styles.emptyDescription}>
                {activeTab === 'incoming'
                  ? "You don't have any follow requests to review"
                  : "You haven't sent any follow requests"}
              </span>
            </div>
          )}

          {/* Request List */}
          {!isLoading && currentRequests.length > 0 && (
            <div style={styles.requestList}>
              {currentRequests.map((request) => {
                const isProcessing = isProcessingRequest(request.id);

                return (
                  <div key={request.id} style={styles.requestItem}>
                    {/* Avatar */}
                    <button
                      style={styles.avatarButton}
                      onClick={() => onViewProfile?.(request.userId)}
                    >
                      {request.avatarUrl ? (
                        <img
                          src={request.avatarUrl}
                          alt=""
                          style={styles.avatarImg}
                        />
                      ) : (
                        <div style={styles.avatarPlaceholder}>
                          <span style={styles.avatarText}>
                            {(request.displayName || request.username)[0].toUpperCase()}
                          </span>
                        </div>
                      )}
                    </button>

                    {/* Info */}
                    <div style={styles.requestInfo}>
                      <button
                        style={styles.nameButton}
                        onClick={() => onViewProfile?.(request.userId)}
                      >
                        <span style={styles.displayName}>
                          {request.displayName || request.username}
                        </span>
                        <span style={styles.username}>@{request.username}</span>
                      </button>
                      <div style={styles.requestMeta}>
                        <span style={styles.requestTime}>
                          {formatRelativeTime(request.requestedAt)}
                        </span>
                        {request.mutualFriendsCount !== undefined && request.mutualFriendsCount > 0 && (
                          <span style={styles.mutualFriends}>
                            {request.mutualFriendsCount} mutual friend{request.mutualFriendsCount > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div style={styles.requestActions}>
                      {activeTab === 'incoming' ? (
                        <>
                          <SNButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleAccept(request)}
                            disabled={isProcessing}
                          >
                            {isProcessing ? '...' : 'Accept'}
                          </SNButton>
                          <SNButton
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDecline(request)}
                            disabled={isProcessing}
                          >
                            Decline
                          </SNButton>
                        </>
                      ) : (
                        <SNButton
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCancel(request)}
                          disabled={isProcessing}
                        >
                          {isProcessing ? '...' : 'Cancel'}
                        </SNButton>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer hint */}
        {!isLoading && activeTab === 'incoming' && incomingRequests.length > 0 && (
          <div style={styles.footer}>
            <SNIcon name="info" size={14} color="#64748b" />
            <span style={styles.footerText}>
              Accepting a request will let them see your posts and activity
            </span>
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
    maxWidth: 460,
    maxHeight: '80vh',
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
  tabs: {
    display: 'flex',
    padding: '0 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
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
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 20,
    height: 20,
    padding: '0 6px',
    borderRadius: 10,
    background: '#8b5cf6',
    color: '#fff',
    fontSize: 11,
    fontWeight: 600,
  },
  badgeOutgoing: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 20,
    height: 20,
    padding: '0 6px',
    borderRadius: 10,
    background: 'rgba(100, 116, 139, 0.3)',
    color: '#94a3b8',
    fontSize: 11,
    fontWeight: 600,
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
  requestList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  requestItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    background: 'rgba(15, 15, 25, 0.4)',
    borderRadius: 12,
  },
  avatarButton: {
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    flexShrink: 0,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImg: {
    width: 48,
    height: 48,
    borderRadius: '50%',
    objectFit: 'cover',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
  },
  requestInfo: {
    flex: 1,
    minWidth: 0,
  },
  nameButton: {
    display: 'block',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    textAlign: 'left',
  },
  displayName: {
    display: 'block',
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  username: {
    display: 'block',
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  requestMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  requestTime: {
    fontSize: 11,
    color: '#64748b',
  },
  mutualFriends: {
    fontSize: 11,
    color: '#8b5cf6',
  },
  requestActions: {
    display: 'flex',
    gap: 8,
    flexShrink: 0,
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 24px',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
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
if (!document.querySelector('[data-follow-request-panel-styles]')) {
  styleSheet.setAttribute('data-follow-request-panel-styles', '');
  document.head.appendChild(styleSheet);
}

export default FollowRequestPanel;

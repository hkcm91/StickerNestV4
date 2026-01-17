/**
 * StickerNest v2 - Pending Invitations Panel
 * View and respond to canvas collaboration invitations
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { supabaseClient, isLocalDevMode } from '../../services/supabaseClient';
import { CanvasPermissionService } from '../../services/permissions/CanvasPermissionService';
import type { CanvasInvitation, InvitationStatus } from '../../services/permissions/types';

// ============================================
// Types
// ============================================

interface PendingInvitationsPanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Current user ID */
  userId?: string;
  /** Current user email */
  userEmail?: string;
  /** Callback when invitation is accepted */
  onAccepted?: (invitation: CanvasInvitation) => void;
  /** Callback when invitation is declined */
  onDeclined?: (invitation: CanvasInvitation) => void;
  /** Callback to view canvas after accepting */
  onViewCanvas?: (canvasId: string) => void;
}

interface ExtendedInvitation extends CanvasInvitation {
  canvasName?: string;
  inviterName?: string;
  inviterAvatar?: string;
}

// ============================================
// Mock Data
// ============================================

const MOCK_INVITATIONS: ExtendedInvitation[] = [
  {
    id: 'inv-1',
    canvasId: 'canvas-1',
    canvasName: 'Summer Project',
    targetUserId: 'user-1',
    email: null,
    role: 'editor',
    status: 'pending',
    token: 'token-1',
    invitedBy: 'inviter-1',
    inviterName: 'Alice Demo',
    inviterAvatar: null,
    message: 'Would love your help on this project!',
    canInvite: true,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 'inv-2',
    canvasId: 'canvas-2',
    canvasName: 'Brand Guidelines',
    targetUserId: 'user-1',
    email: null,
    role: 'viewer',
    status: 'pending',
    token: 'token-2',
    invitedBy: 'inviter-2',
    inviterName: 'Bob Builder',
    inviterAvatar: null,
    message: null,
    canInvite: false,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  },
];

// ============================================
// Component
// ============================================

export const PendingInvitationsPanel: React.FC<PendingInvitationsPanelProps> = ({
  isOpen,
  onClose,
  userId,
  userEmail,
  onAccepted,
  onDeclined,
  onViewCanvas,
}) => {
  const [invitations, setInvitations] = useState<ExtendedInvitation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [recentlyAccepted, setRecentlyAccepted] = useState<string | null>(null);

  // Load invitations
  const loadInvitations = useCallback(async () => {
    if (!userId && !userEmail) return;

    setIsLoading(true);
    setError(null);

    try {
      if (isLocalDevMode || !supabaseClient) {
        await new Promise((r) => setTimeout(r, 300));
        setInvitations(MOCK_INVITATIONS);
        return;
      }

      // Query pending invitations for this user
      let query = supabaseClient
        .from('canvas_invitations')
        .select(`
          *,
          canvases:canvas_id (name),
          profiles:invited_by (username, display_name, avatar_url)
        `)
        .eq('status', 'pending');

      // Filter by userId or email
      if (userId && userEmail) {
        query = query.or(`target_user_id.eq.${userId},email.eq.${userEmail}`);
      } else if (userId) {
        query = query.eq('target_user_id', userId);
      } else if (userEmail) {
        query = query.eq('email', userEmail);
      }

      const { data, error: queryError } = await query.order('created_at', { ascending: false });

      if (queryError) {
        const errorMsg = queryError.message?.toLowerCase() || '';
        const errorCode = (queryError as { code?: string }).code;

        // Handle table not found gracefully - show empty state instead of error
        if (errorCode === 'PGRST116' || errorCode === '42P01' ||
            errorMsg.includes('relation') || errorMsg.includes('does not exist') ||
            errorMsg.includes('404')) {
          console.warn('[PendingInvitations] canvas_invitations table not found - showing empty state');
          setInvitations([]);
          return;
        }
        throw new Error(queryError.message);
      }

      const mapped: ExtendedInvitation[] = (data || []).map((row: {
        id: string;
        canvas_id: string;
        target_user_id: string | null;
        email: string | null;
        role: 'owner' | 'editor' | 'viewer';
        status: InvitationStatus;
        token: string;
        invited_by: string;
        message: string | null;
        can_invite: boolean;
        expires_at: string | null;
        created_at: string;
        canvases?: { name: string } | null;
        profiles?: { username: string; display_name: string | null; avatar_url: string | null } | null;
      }) => ({
        id: row.id,
        canvasId: row.canvas_id,
        canvasName: row.canvases?.name || 'Untitled Canvas',
        targetUserId: row.target_user_id,
        email: row.email,
        role: row.role,
        status: row.status,
        token: row.token,
        invitedBy: row.invited_by,
        inviterName: row.profiles?.display_name || row.profiles?.username || 'Unknown',
        inviterAvatar: row.profiles?.avatar_url || null,
        message: row.message,
        canInvite: row.can_invite,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
      }));

      setInvitations(mapped);
    } catch (err) {
      console.error('[PendingInvitations] Load error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load invitations');
    } finally {
      setIsLoading(false);
    }
  }, [userId, userEmail]);

  // Load on open
  useEffect(() => {
    if (isOpen) {
      loadInvitations();
    }
  }, [isOpen, loadInvitations]);

  // Handle keyboard (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Accept invitation
  const handleAccept = useCallback(async (invitation: ExtendedInvitation) => {
    setProcessingId(invitation.id);
    setError(null);

    try {
      const result = await CanvasPermissionService.respondToInvitation(
        invitation.token,
        'accept'
      );

      if (result.success) {
        setRecentlyAccepted(invitation.id);
        setInvitations((prev) =>
          prev.map((inv) =>
            inv.id === invitation.id ? { ...inv, status: 'accepted' as InvitationStatus } : inv
          )
        );
        onAccepted?.(invitation);

        // Remove from list after delay
        setTimeout(() => {
          setInvitations((prev) => prev.filter((inv) => inv.id !== invitation.id));
          setRecentlyAccepted(null);
        }, 2000);
      } else {
        setError(result.error || 'Failed to accept invitation');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept invitation');
    } finally {
      setProcessingId(null);
    }
  }, [onAccepted]);

  // Decline invitation
  const handleDecline = useCallback(async (invitation: ExtendedInvitation) => {
    setProcessingId(invitation.id);
    setError(null);

    try {
      const result = await CanvasPermissionService.respondToInvitation(
        invitation.token,
        'decline'
      );

      if (result.success) {
        setInvitations((prev) => prev.filter((inv) => inv.id !== invitation.id));
        onDeclined?.(invitation);
      } else {
        setError(result.error || 'Failed to decline invitation');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to decline invitation');
    } finally {
      setProcessingId(null);
    }
  }, [onDeclined]);

  // Format time ago
  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  // Get role display text
  const getRoleDisplay = (role: string): { text: string; color: string } => {
    switch (role) {
      case 'editor':
        return { text: 'Editor', color: '#8b5cf6' };
      case 'viewer':
        return { text: 'Viewer', color: '#64748b' };
      default:
        return { text: role, color: '#64748b' };
    }
  };

  if (!isOpen) return null;

  const pendingCount = invitations.filter((i) => i.status === 'pending').length;

  return (
    <>
      {/* Overlay */}
      <div style={styles.overlay} onClick={onClose} aria-hidden="true" />

      {/* Panel */}
      <div
        style={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invitations-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <SNIcon name="mail" size={20} color="#8b5cf6" />
            <h2 id="invitations-title" style={styles.title}>
              Invitations
            </h2>
            {pendingCount > 0 && (
              <span style={styles.count}>{pendingCount}</span>
            )}
          </div>
          <SNIconButton
            icon="x"
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close"
          />
        </div>

        {/* Error Banner */}
        {error && (
          <div style={styles.errorBanner}>
            <SNIcon name="alertCircle" size={14} color="#ef4444" />
            <span>{error}</span>
            <button style={styles.dismissError} onClick={() => setError(null)}>
              <SNIcon name="x" size={12} color="#ef4444" />
            </button>
          </div>
        )}

        {/* Content */}
        <div style={styles.content}>
          {/* Loading State */}
          {isLoading && (
            <div style={styles.loadingState}>
              <div style={styles.spinner} />
              <span>Loading invitations...</span>
            </div>
          )}

          {/* Empty State */}
          {!isLoading && invitations.length === 0 && (
            <div style={styles.emptyState}>
              <SNIcon name="inbox" size={48} color="#64748b" />
              <span style={styles.emptyTitle}>No pending invitations</span>
              <span style={styles.emptyDescription}>
                When someone invites you to collaborate on a canvas, it will appear here.
              </span>
            </div>
          )}

          {/* Invitations List */}
          {!isLoading && invitations.length > 0 && (
            <div style={styles.invitationsList}>
              {invitations.map((invitation) => {
                const roleInfo = getRoleDisplay(invitation.role);
                const isProcessing = processingId === invitation.id;
                const isAccepted = recentlyAccepted === invitation.id;

                return (
                  <div
                    key={invitation.id}
                    style={{
                      ...styles.invitationItem,
                      ...(isAccepted ? styles.invitationAccepted : {}),
                    }}
                  >
                    {/* Inviter Avatar */}
                    <div style={styles.avatar}>
                      {invitation.inviterAvatar ? (
                        <img
                          src={invitation.inviterAvatar}
                          alt={invitation.inviterName}
                          style={styles.avatarImg}
                        />
                      ) : (
                        <span style={styles.avatarText}>
                          {(invitation.inviterName || 'U')[0].toUpperCase()}
                        </span>
                      )}
                    </div>

                    {/* Info */}
                    <div style={styles.invitationInfo}>
                      <div style={styles.invitationHeader}>
                        <span style={styles.inviterName}>
                          {invitation.inviterName}
                        </span>
                        <span style={styles.timeAgo}>
                          {formatTimeAgo(invitation.createdAt)}
                        </span>
                      </div>

                      <div style={styles.canvasRow}>
                        <SNIcon name="layout" size={12} color="#8b5cf6" />
                        <span style={styles.canvasName}>
                          {invitation.canvasName}
                        </span>
                        <span style={{ ...styles.roleBadge, color: roleInfo.color }}>
                          {roleInfo.text}
                        </span>
                      </div>

                      {invitation.message && (
                        <div style={styles.message}>
                          "{invitation.message}"
                        </div>
                      )}

                      {/* Actions */}
                      {!isAccepted && (
                        <div style={styles.actions}>
                          <SNButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleAccept(invitation)}
                            disabled={isProcessing}
                          >
                            {isProcessing ? 'Accepting...' : 'Accept'}
                          </SNButton>
                          <SNButton
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDecline(invitation)}
                            disabled={isProcessing}
                          >
                            Decline
                          </SNButton>
                        </div>
                      )}

                      {/* Accepted State */}
                      {isAccepted && (
                        <div style={styles.acceptedRow}>
                          <SNIcon name="check" size={14} color="#22c55e" />
                          <span style={styles.acceptedText}>Accepted!</span>
                          {onViewCanvas && (
                            <button
                              style={styles.viewCanvasLink}
                              onClick={() => onViewCanvas(invitation.canvasId)}
                            >
                              View Canvas
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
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
    maxWidth: 520,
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
  count: {
    padding: '2px 8px',
    background: 'rgba(139, 92, 246, 0.2)',
    borderRadius: 12,
    fontSize: 12,
    fontWeight: 600,
    color: '#a78bfa',
  },
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 24px',
    background: 'rgba(239, 68, 68, 0.1)',
    borderBottom: '1px solid rgba(239, 68, 68, 0.2)',
    color: '#ef4444',
    fontSize: 13,
  },
  dismissError: {
    marginLeft: 'auto',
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
    maxWidth: 280,
    lineHeight: 1.5,
  },
  invitationsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  invitationItem: {
    display: 'flex',
    gap: 14,
    padding: 16,
    borderRadius: 12,
    background: 'rgba(15, 15, 25, 0.4)',
    border: '1px solid rgba(139, 92, 246, 0.1)',
    transition: 'all 0.2s',
  },
  invitationAccepted: {
    background: 'rgba(34, 197, 94, 0.1)',
    borderColor: 'rgba(34, 197, 94, 0.3)',
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)',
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
    fontSize: 16,
    fontWeight: 600,
    color: '#fff',
  },
  invitationInfo: {
    flex: 1,
    minWidth: 0,
  },
  invitationHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  inviterName: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  timeAgo: {
    fontSize: 11,
    color: '#64748b',
  },
  canvasRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  canvasName: {
    fontSize: 13,
    color: '#94a3b8',
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  roleBadge: {
    fontSize: 11,
    fontWeight: 500,
    padding: '2px 6px',
    background: 'rgba(139, 92, 246, 0.1)',
    borderRadius: 4,
  },
  message: {
    fontSize: 12,
    color: '#94a3b8',
    fontStyle: 'italic',
    marginBottom: 12,
    lineHeight: 1.4,
  },
  actions: {
    display: 'flex',
    gap: 8,
  },
  acceptedRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  acceptedText: {
    fontSize: 13,
    fontWeight: 500,
    color: '#22c55e',
  },
  viewCanvasLink: {
    marginLeft: 'auto',
    fontSize: 12,
    color: '#8b5cf6',
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    textDecoration: 'underline',
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-invitations-styles]')) {
  styleSheet.setAttribute('data-invitations-styles', '');
  document.head.appendChild(styleSheet);
}

export default PendingInvitationsPanel;

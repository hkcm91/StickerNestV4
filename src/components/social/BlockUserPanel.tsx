/**
 * StickerNest v2 - Block User Panel
 * Modal for blocking/unblocking users and viewing blocked list
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import {
  useBlockStore,
  useBlockedUsers,
  type BlockReason,
  type BlockedUser,
} from '../../state/useBlockStore';

// ============================================
// Types
// ============================================

interface BlockUserPanelProps {
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** User to block (for direct block mode) */
  userToBlock?: {
    id: string;
    username: string;
    displayName?: string | null;
    avatarUrl?: string | null;
  } | null;
  /** Mode: 'list' to show blocked users, 'block' to block a specific user */
  mode?: 'list' | 'block';
  /** Callback when block action completes */
  onBlocked?: (userId: string) => void;
  /** Callback when unblock action completes */
  onUnblocked?: (userId: string) => void;
}

// ============================================
// Reason Options
// ============================================

const REASON_OPTIONS: { value: BlockReason; label: string; description: string }[] = [
  {
    value: 'spam',
    label: 'Spam',
    description: 'This user is sending unwanted promotional content',
  },
  {
    value: 'harassment',
    label: 'Harassment',
    description: 'This user is being abusive or harassing',
  },
  {
    value: 'inappropriate',
    label: 'Inappropriate Content',
    description: 'This user is sharing inappropriate content',
  },
  {
    value: 'other',
    label: 'Other',
    description: 'Another reason not listed above',
  },
];

// ============================================
// Component
// ============================================

export const BlockUserPanel: React.FC<BlockUserPanelProps> = ({
  isOpen,
  onClose,
  userToBlock,
  mode = 'list',
  onBlocked,
  onUnblocked,
}) => {
  const [selectedReason, setSelectedReason] = useState<BlockReason | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showConfirm, setShowConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const blockedUsers = useBlockedUsers();
  const blockUser = useBlockStore((s) => s.blockUser);
  const unblockUser = useBlockStore((s) => s.unblockUser);
  const loadBlockedUsers = useBlockStore((s) => s.loadBlockedUsers);
  const isLoading = useBlockStore((s) => s.isLoading);

  // Load blocked users on open
  useEffect(() => {
    if (isOpen && mode === 'list') {
      loadBlockedUsers();
    }
  }, [isOpen, mode, loadBlockedUsers]);

  // Handle keyboard (Escape to close)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showConfirm) {
          setShowConfirm(null);
        } else {
          onClose();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showConfirm, onClose]);

  // Reset state on close
  useEffect(() => {
    if (!isOpen) {
      setSelectedReason(null);
      setShowConfirm(null);
      setError(null);
      setSuccess(null);
    }
  }, [isOpen]);

  // Handle block
  const handleBlock = useCallback(async () => {
    if (!userToBlock) return;

    setIsProcessing(true);
    setError(null);

    const success = await blockUser(userToBlock.id, selectedReason || undefined);

    if (success) {
      setSuccess(`${userToBlock.displayName || userToBlock.username} has been blocked`);
      onBlocked?.(userToBlock.id);
      setTimeout(() => {
        onClose();
      }, 1500);
    } else {
      setError('Failed to block user. Please try again.');
    }

    setIsProcessing(false);
  }, [userToBlock, selectedReason, blockUser, onBlocked, onClose]);

  // Handle unblock
  const handleUnblock = useCallback(async (user: BlockedUser) => {
    setIsProcessing(true);
    setError(null);

    const success = await unblockUser(user.userId);

    if (success) {
      setShowConfirm(null);
      onUnblocked?.(user.userId);
    } else {
      setError('Failed to unblock user. Please try again.');
    }

    setIsProcessing(false);
  }, [unblockUser, onUnblocked]);

  // Format blocked date
  const formatBlockedDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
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
        aria-labelledby="block-panel-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerLeft}>
            <SNIcon name="userX" size={20} color="#ef4444" />
            <h2 id="block-panel-title" style={styles.title}>
              {mode === 'block' ? 'Block User' : 'Blocked Users'}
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

        {/* Error Banner */}
        {error && (
          <div style={styles.errorBanner}>
            <SNIcon name="alertCircle" size={14} color="#ef4444" />
            <span>{error}</span>
          </div>
        )}

        {/* Success Banner */}
        {success && (
          <div style={styles.successBanner}>
            <SNIcon name="check" size={14} color="#22c55e" />
            <span>{success}</span>
          </div>
        )}

        {/* Content */}
        <div style={styles.content}>
          {/* Block Mode */}
          {mode === 'block' && userToBlock && (
            <div style={styles.blockMode}>
              {/* User Card */}
              <div style={styles.userCard}>
                <div style={styles.avatar}>
                  {userToBlock.avatarUrl ? (
                    <img
                      src={userToBlock.avatarUrl}
                      alt={userToBlock.username}
                      style={styles.avatarImg}
                    />
                  ) : (
                    <span style={styles.avatarText}>
                      {(userToBlock.displayName || userToBlock.username)[0].toUpperCase()}
                    </span>
                  )}
                </div>
                <div style={styles.userInfo}>
                  <span style={styles.displayName}>
                    {userToBlock.displayName || userToBlock.username}
                  </span>
                  <span style={styles.username}>@{userToBlock.username}</span>
                </div>
              </div>

              {/* Warning */}
              <div style={styles.warning}>
                <SNIcon name="alertTriangle" size={16} color="#f59e0b" />
                <span>
                  Blocking this user will:
                  <ul style={styles.warningList}>
                    <li>Prevent them from seeing your profile</li>
                    <li>Remove them from your followers</li>
                    <li>Prevent them from messaging or inviting you</li>
                    <li>Hide their content from you</li>
                  </ul>
                </span>
              </div>

              {/* Reason Selection */}
              <div style={styles.reasonSection}>
                <label style={styles.reasonLabel}>
                  Why are you blocking this user? (optional)
                </label>
                <div style={styles.reasonOptions}>
                  {REASON_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      style={{
                        ...styles.reasonOption,
                        ...(selectedReason === option.value
                          ? styles.reasonOptionSelected
                          : {}),
                      }}
                      onClick={() =>
                        setSelectedReason(
                          selectedReason === option.value ? null : option.value
                        )
                      }
                    >
                      <span style={styles.reasonOptionLabel}>{option.label}</span>
                      <span style={styles.reasonOptionDesc}>{option.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div style={styles.actions}>
                <SNButton variant="ghost" onClick={onClose} disabled={isProcessing}>
                  Cancel
                </SNButton>
                <SNButton
                  variant="primary"
                  onClick={handleBlock}
                  disabled={isProcessing}
                  style={{ background: '#ef4444' }}
                >
                  {isProcessing ? 'Blocking...' : 'Block User'}
                </SNButton>
              </div>
            </div>
          )}

          {/* List Mode */}
          {mode === 'list' && (
            <>
              {/* Loading State */}
              {isLoading && (
                <div style={styles.loadingState}>
                  <div style={styles.spinner} />
                  <span>Loading blocked users...</span>
                </div>
              )}

              {/* Empty State */}
              {!isLoading && blockedUsers.length === 0 && (
                <div style={styles.emptyState}>
                  <SNIcon name="userCheck" size={48} color="#22c55e" />
                  <span style={styles.emptyTitle}>No blocked users</span>
                  <span style={styles.emptyDescription}>
                    You haven't blocked anyone yet
                  </span>
                </div>
              )}

              {/* Blocked Users List */}
              {!isLoading && blockedUsers.length > 0 && (
                <div style={styles.blockedList}>
                  {blockedUsers.map((user) => (
                    <div key={user.userId} style={styles.blockedItem}>
                      <div style={styles.avatar}>
                        {user.avatarUrl ? (
                          <img
                            src={user.avatarUrl}
                            alt={user.username}
                            style={styles.avatarImg}
                          />
                        ) : (
                          <span style={styles.avatarText}>
                            {(user.displayName || user.username)[0].toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div style={styles.blockedInfo}>
                        <span style={styles.displayName}>
                          {user.displayName || user.username}
                        </span>
                        <span style={styles.username}>@{user.username}</span>
                        <span style={styles.blockedDate}>
                          Blocked on {formatBlockedDate(user.blockedAt)}
                          {user.reason && ` · ${user.reason}`}
                        </span>
                      </div>
                      {showConfirm === user.userId ? (
                        <div style={styles.confirmButtons}>
                          <SNButton
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowConfirm(null)}
                            disabled={isProcessing}
                          >
                            Cancel
                          </SNButton>
                          <SNButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleUnblock(user)}
                            disabled={isProcessing}
                          >
                            {isProcessing ? '...' : 'Confirm'}
                          </SNButton>
                        </div>
                      ) : (
                        <SNButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowConfirm(user.userId)}
                        >
                          Unblock
                        </SNButton>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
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
    maxWidth: 480,
    maxHeight: '80vh',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 16,
    border: '1px solid rgba(239, 68, 68, 0.2)',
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
    borderBottom: '1px solid rgba(239, 68, 68, 0.1)',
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
  errorBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 24px',
    background: 'rgba(239, 68, 68, 0.1)',
    color: '#ef4444',
    fontSize: 13,
  },
  successBanner: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 24px',
    background: 'rgba(34, 197, 94, 0.1)',
    color: '#22c55e',
    fontSize: 13,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '20px 24px',
  },
  blockMode: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  userCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    background: 'rgba(15, 15, 25, 0.6)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.1)',
  },
  avatar: {
    width: 48,
    height: 48,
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
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
  },
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  displayName: {
    display: 'block',
    fontSize: 15,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  username: {
    display: 'block',
    fontSize: 13,
    color: '#64748b',
  },
  warning: {
    display: 'flex',
    gap: 12,
    padding: 16,
    background: 'rgba(245, 158, 11, 0.1)',
    borderRadius: 10,
    fontSize: 13,
    color: '#fbbf24',
    lineHeight: 1.5,
  },
  warningList: {
    margin: '8px 0 0 0',
    paddingLeft: 16,
    color: '#94a3b8',
  },
  reasonSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  reasonLabel: {
    fontSize: 13,
    fontWeight: 500,
    color: '#94a3b8',
  },
  reasonOptions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  reasonOption: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    padding: '12px 14px',
    background: 'rgba(15, 15, 25, 0.4)',
    border: '1px solid rgba(139, 92, 246, 0.1)',
    borderRadius: 8,
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  reasonOptionSelected: {
    background: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  reasonOptionLabel: {
    fontSize: 13,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  reasonOptionDesc: {
    fontSize: 11,
    color: '#64748b',
  },
  actions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 12,
    paddingTop: 8,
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
    border: '3px solid rgba(239, 68, 68, 0.2)',
    borderTopColor: '#ef4444',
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
  blockedList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  blockedItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    background: 'rgba(15, 15, 25, 0.4)',
    borderRadius: 10,
  },
  blockedInfo: {
    flex: 1,
    minWidth: 0,
  },
  blockedDate: {
    display: 'block',
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  confirmButtons: {
    display: 'flex',
    gap: 8,
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-block-panel-styles]')) {
  styleSheet.setAttribute('data-block-panel-styles', '');
  document.head.appendChild(styleSheet);
}

export default BlockUserPanel;

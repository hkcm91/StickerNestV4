/**
 * Share Management Panel
 *
 * Manages sharing settings for a content item.
 * Allows adding/removing collaborators with different permission levels.
 */

import React, { useState, useCallback } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { SNInput } from '../../shared-ui/SNInput';
import { SNTooltip } from '../../shared-ui/SNTooltip';
import { useContentVaultStore } from '../../state/useContentVaultStore';
import type { ContentItem, ContentShare, SharePermission, CreateShareInput } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface ShareManagementPanelProps {
  /** Content item to manage sharing for */
  item: ContentItem;
  /** Current shares */
  shares: ContentShare[];
  /** Whether the panel is open */
  isOpen: boolean;
  /** Callback when panel is closed */
  onClose: () => void;
  /** Callback when sharing changes */
  onShareChange?: () => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  panel: {
    display: 'flex',
    flexDirection: 'column',
    width: 360,
    height: '100%',
    background: 'var(--sn-glass-bg, rgba(15, 15, 36, 0.9))',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 'var(--sn-radius-lg, 12px)',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'rgba(59, 130, 246, 0.2)',
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    margin: 0,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 16,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--sn-text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: 12,
  },
  visibilityOptions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  visibilityOption: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '2px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  visibilityOptionSelected: {
    background: 'rgba(139, 92, 246, 0.15)',
    border: '2px solid rgba(139, 92, 246, 0.5)',
  },
  visibilityIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 8,
  },
  visibilityContent: {
    flex: 1,
  },
  visibilityName: {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--sn-text-primary)',
  },
  visibilityDesc: {
    fontSize: 12,
    color: 'var(--sn-text-muted)',
    marginTop: 2,
  },
  addShareForm: {
    display: 'flex',
    gap: 8,
    marginBottom: 16,
  },
  shareList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  shareItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
  },
  shareAvatar: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.3), rgba(236, 72, 153, 0.3))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
  },
  shareInfo: {
    flex: 1,
    minWidth: 0,
  },
  shareName: {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--sn-text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  shareMeta: {
    fontSize: 11,
    color: 'var(--sn-text-muted)',
    marginTop: 2,
  },
  shareActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  permissionSelect: {
    padding: '4px 8px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 6,
    color: 'var(--sn-text-primary)',
    fontSize: 12,
    cursor: 'pointer',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
    color: 'var(--sn-text-secondary)',
    textAlign: 'center',
  },
  linkSection: {
    padding: 12,
    background: 'rgba(59, 130, 246, 0.1)',
    border: '1px solid rgba(59, 130, 246, 0.2)',
    borderRadius: 8,
  },
  linkLabel: {
    fontSize: 12,
    color: 'var(--sn-text-secondary)',
    marginBottom: 8,
  },
  linkInput: {
    display: 'flex',
    gap: 8,
  },
  encryptionWarning: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    background: 'rgba(245, 158, 11, 0.1)',
    border: '1px solid rgba(245, 158, 11, 0.2)',
    borderRadius: 8,
    marginBottom: 16,
  },
  warningText: {
    fontSize: 12,
    color: 'var(--sn-text-primary)',
    lineHeight: 1.5,
  },
};

// ============================================
// Permission Labels
// ============================================

const permissionLabels: Record<SharePermission, string> = {
  view: 'Can view',
  edit: 'Can edit',
  admin: 'Admin',
};

const permissionColors: Record<SharePermission, string> = {
  view: '#94a3b8',
  edit: '#3b82f6',
  admin: '#8b5cf6',
};

// ============================================
// Component
// ============================================

export const ShareManagementPanel: React.FC<ShareManagementPanelProps> = ({
  item,
  shares,
  isOpen,
  onClose,
  onShareChange,
}) => {
  // Store
  const shareItem = useContentVaultStore((s) => s.shareItem);
  const removeShare = useContentVaultStore((s) => s.removeShare);
  const updateItem = useContentVaultStore((s) => s.updateItem);

  // Local state
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState<SharePermission>('view');
  const [isSharing, setIsSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Handle add share
  const handleAddShare = useCallback(async () => {
    if (!email.trim()) return;

    setIsSharing(true);
    setError(null);

    try {
      await shareItem({
        contentId: item.id,
        sharedWithEmail: email.trim(),
        permission,
      });
      setEmail('');
      onShareChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to share');
    } finally {
      setIsSharing(false);
    }
  }, [email, permission, item.id, shareItem, onShareChange]);

  // Handle remove share
  const handleRemoveShare = useCallback(async (shareId: string) => {
    try {
      await removeShare(shareId);
      onShareChange?.();
    } catch (err) {
      console.error('Failed to remove share:', err);
    }
  }, [removeShare, onShareChange]);

  // Handle visibility change
  const handleVisibilityChange = useCallback(async (visibility: 'private' | 'shared' | 'public') => {
    try {
      await updateItem(item.id, { visibility });
      onShareChange?.();
    } catch (err) {
      console.error('Failed to update visibility:', err);
    }
  }, [item.id, updateItem, onShareChange]);

  // Handle copy link
  const handleCopyLink = useCallback(() => {
    const url = `${window.location.origin}/content/${item.id}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }, [item.id]);

  // Get initials from email
  const getInitials = (email: string) => {
    const parts = email.split('@')[0].split(/[._-]/);
    return parts.slice(0, 2).map(p => p[0]?.toUpperCase() || '').join('');
  };

  // Format date
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  if (!isOpen) return null;

  const isE2E = item.encryptionMode === 'e2e';

  return (
    <div style={styles.panel}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerIcon}>
          <SNIcon name="share-2" size="sm" />
        </div>
        <h3 style={styles.title}>Share Settings</h3>
        <SNIconButton icon="x" size="sm" variant="ghost" onClick={onClose} />
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* E2E Warning */}
        {isE2E && (
          <div style={styles.encryptionWarning}>
            <SNIcon name="lock" size="sm" style={{ color: '#f59e0b', marginTop: 2 }} />
            <div style={styles.warningText}>
              This content is end-to-end encrypted. Sharing requires the recipient to have access to the decryption key.
            </div>
          </div>
        )}

        {/* Visibility */}
        <div style={styles.section}>
          <div style={styles.sectionTitle}>Visibility</div>
          <div style={styles.visibilityOptions}>
            <div
              style={{
                ...styles.visibilityOption,
                ...(item.visibility === 'private' ? styles.visibilityOptionSelected : {}),
              }}
              onClick={() => handleVisibilityChange('private')}
            >
              <div style={{ ...styles.visibilityIcon, background: 'rgba(239, 68, 68, 0.2)' }}>
                <SNIcon name="lock" size="sm" style={{ color: '#ef4444' }} />
              </div>
              <div style={styles.visibilityContent}>
                <div style={styles.visibilityName}>Private</div>
                <div style={styles.visibilityDesc}>Only you can access</div>
              </div>
            </div>

            <div
              style={{
                ...styles.visibilityOption,
                ...(item.visibility === 'shared' ? styles.visibilityOptionSelected : {}),
              }}
              onClick={() => handleVisibilityChange('shared')}
            >
              <div style={{ ...styles.visibilityIcon, background: 'rgba(59, 130, 246, 0.2)' }}>
                <SNIcon name="users" size="sm" style={{ color: '#3b82f6' }} />
              </div>
              <div style={styles.visibilityContent}>
                <div style={styles.visibilityName}>Shared</div>
                <div style={styles.visibilityDesc}>Specific people you invite</div>
              </div>
            </div>

            <div
              style={{
                ...styles.visibilityOption,
                ...(item.visibility === 'public' ? styles.visibilityOptionSelected : {}),
              }}
              onClick={() => handleVisibilityChange('public')}
            >
              <div style={{ ...styles.visibilityIcon, background: 'rgba(34, 197, 94, 0.2)' }}>
                <SNIcon name="globe" size="sm" style={{ color: '#22c55e' }} />
              </div>
              <div style={styles.visibilityContent}>
                <div style={styles.visibilityName}>Public</div>
                <div style={styles.visibilityDesc}>Anyone with the link</div>
              </div>
            </div>
          </div>
        </div>

        {/* Share Link (for public or shared items) */}
        {(item.visibility === 'public' || item.visibility === 'shared') && (
          <div style={styles.section}>
            <div style={styles.linkSection}>
              <div style={styles.linkLabel}>Share Link</div>
              <div style={styles.linkInput}>
                <SNInput
                  value={`${window.location.origin}/content/${item.id}`}
                  readOnly
                  size="sm"
                />
                <SNButton
                  variant="secondary"
                  size="sm"
                  leftIcon={copiedLink ? 'check' : 'copy'}
                  onClick={handleCopyLink}
                >
                  {copiedLink ? 'Copied!' : 'Copy'}
                </SNButton>
              </div>
            </div>
          </div>
        )}

        {/* Add People */}
        {item.visibility !== 'private' && (
          <div style={styles.section}>
            <div style={styles.sectionTitle}>People with access</div>

            {/* Add share form */}
            <div style={styles.addShareForm}>
              <SNInput
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                size="sm"
                style={{ flex: 1 }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddShare();
                }}
              />
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value as SharePermission)}
                style={styles.permissionSelect}
              >
                <option value="view">View</option>
                <option value="edit">Edit</option>
                <option value="admin">Admin</option>
              </select>
              <SNButton
                variant="primary"
                size="sm"
                leftIcon="plus"
                onClick={handleAddShare}
                loading={isSharing}
                disabled={!email.trim()}
              >
                Add
              </SNButton>
            </div>

            {error && (
              <div style={{ color: '#ef4444', fontSize: 12, marginBottom: 12 }}>
                {error}
              </div>
            )}

            {/* Share list */}
            {shares.length === 0 ? (
              <div style={styles.emptyState}>
                <SNIcon name="user-plus" size="lg" style={{ opacity: 0.3 }} />
                <div style={{ fontSize: 13 }}>No one has been added yet</div>
              </div>
            ) : (
              <div style={styles.shareList}>
                {shares.map((share) => (
                  <div key={share.id} style={styles.shareItem}>
                    <div style={styles.shareAvatar}>
                      {share.sharedWithEmail
                        ? getInitials(share.sharedWithEmail)
                        : <SNIcon name="user" size="sm" />}
                    </div>
                    <div style={styles.shareInfo}>
                      <div style={styles.shareName}>
                        {share.sharedWithEmail || 'User'}
                      </div>
                      <div style={styles.shareMeta}>
                        Added {formatDate(share.createdAt)}
                        {!share.acceptedAt && ' • Pending'}
                      </div>
                    </div>
                    <div style={styles.shareActions}>
                      <SNTooltip content={permissionLabels[share.permission]}>
                        <span
                          style={{
                            ...styles.permissionSelect,
                            background: `${permissionColors[share.permission]}20`,
                            borderColor: `${permissionColors[share.permission]}40`,
                            color: permissionColors[share.permission],
                          }}
                        >
                          {permissionLabels[share.permission]}
                        </span>
                      </SNTooltip>
                      <SNIconButton
                        icon="trash-2"
                        size="xs"
                        variant="ghost"
                        onClick={() => handleRemoveShare(share.id)}
                        tooltip="Remove access"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ShareManagementPanel;

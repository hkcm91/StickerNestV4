/**
 * StickerNest v2 - Add Collaborator Panel
 * Unified UI for searching users and adding them to a canvas
 */

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { FollowButton } from '../public/FollowButton';
import { searchApi, type EnhancedUserSearchResult } from '../../services/api/search';
import { CanvasPermissionService } from '../../services/permissions/CanvasPermissionService';
import { useFollowStore } from '../../state/useFollowStore';
import type { CollabRole } from '../../services/permissions/types';

// ============================================
// Types
// ============================================

interface AddCollaboratorPanelProps {
  /** Canvas ID to add collaborators to */
  canvasId: string;
  /** Whether panel is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Callback when collaborator added successfully */
  onCollaboratorAdded?: (userId: string, role: CollabRole) => void;
  /** Current collaborator IDs to exclude from search */
  existingCollaboratorIds?: string[];
}

type SearchMode = 'username' | 'email';

// ============================================
// Component
// ============================================

export const AddCollaboratorPanel: React.FC<AddCollaboratorPanelProps> = ({
  canvasId,
  isOpen,
  onClose,
  onCollaboratorAdded,
  existingCollaboratorIds = [],
}) => {
  // Search state
  const [searchMode, setSearchMode] = useState<SearchMode>('username');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<EnhancedUserSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Invite state
  const [selectedUser, setSelectedUser] = useState<EnhancedUserSearchResult | null>(null);
  const [selectedRole, setSelectedRole] = useState<CollabRole>('viewer');
  const [canInviteOthers, setCanInviteOthers] = useState(false);
  const [inviteMessage, setInviteMessage] = useState('');
  const [isInviting, setIsInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);

  // Follow store
  const toggleFollow = useFollowStore((s) => s.toggleFollow);
  const isFollowing = useFollowStore((s) => s.isFollowing);
  const isTogglingFollow = useFollowStore((s) => s.isTogglingFollow);

  const inputRef = useRef<HTMLInputElement>(null);
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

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

  // Reset state when panel closes
  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setResults([]);
      setSelectedUser(null);
      setInviteSuccess(false);
      setInviteError(null);
    }
  }, [isOpen]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // Debounced search
  const performSearch = useCallback(async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      setResults([]);
      return;
    }

    setIsSearching(true);
    setSearchError(null);

    try {
      const response = await searchApi.searchUsersEnhanced(searchQuery, {
        searchBy: searchMode === 'email' ? 'email' : 'all',
        pageSize: 10,
      });

      if (response.success && response.data) {
        // Filter out existing collaborators
        const filteredResults = response.data.items.filter(
          user => !existingCollaboratorIds.includes(user.id)
        );
        setResults(filteredResults);
      } else {
        setResults([]);
        if (searchMode === 'email' && searchQuery.includes('@')) {
          setSearchError('No user found with that email, or they have disabled email search');
        }
      }
    } catch (error) {
      console.error('Search failed:', error);
      setSearchError('Search failed. Please try again.');
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [searchMode, existingCollaboratorIds]);

  // Handle query change with debounce
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!query.trim()) {
      setResults([]);
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      performSearch(query);
    }, 300);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [query, performSearch]);

  // Handle user selection
  const handleSelectUser = useCallback((user: EnhancedUserSearchResult) => {
    setSelectedUser(user);
    setQuery('');
    setResults([]);
    setInviteError(null);
  }, []);

  // Handle sending invitation
  const handleSendInvite = useCallback(async () => {
    if (!selectedUser) return;

    setIsInviting(true);
    setInviteError(null);

    try {
      const result = await CanvasPermissionService.createInvitation(canvasId, {
        targetUserId: selectedUser.id,
        role: selectedRole,
        canInvite: canInviteOthers,
        message: inviteMessage || undefined,
      });

      if (result.success) {
        setInviteSuccess(true);
        onCollaboratorAdded?.(selectedUser.id, selectedRole);

        // Reset after short delay
        setTimeout(() => {
          setSelectedUser(null);
          setInviteSuccess(false);
          setInviteMessage('');
          setCanInviteOthers(false);
          setSelectedRole('viewer');
        }, 1500);
      } else {
        setInviteError(result.error || 'Failed to send invitation');
      }
    } catch (error) {
      console.error('Failed to send invitation:', error);
      setInviteError(error instanceof Error ? error.message : 'Failed to send invitation');
    } finally {
      setIsInviting(false);
    }
  }, [selectedUser, canvasId, selectedRole, canInviteOthers, inviteMessage, onCollaboratorAdded]);

  // Handle follow toggle
  const handleFollowToggle = useCallback((userId: string) => {
    toggleFollow(userId);
  }, [toggleFollow]);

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
        aria-labelledby="add-collaborator-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <h2 id="add-collaborator-title" style={styles.title}>Add Collaborator</h2>
          <SNIconButton icon="x" variant="ghost" size="sm" onClick={onClose} aria-label="Close" />
        </div>

        {/* Search Mode Tabs */}
        <div style={styles.tabs}>
          <button
            style={{
              ...styles.tab,
              ...(searchMode === 'username' ? styles.tabActive : {}),
            }}
            onClick={() => setSearchMode('username')}
          >
            <SNIcon name="user" size={14} />
            <span>Username</span>
          </button>
          <button
            style={{
              ...styles.tab,
              ...(searchMode === 'email' ? styles.tabActive : {}),
            }}
            onClick={() => setSearchMode('email')}
          >
            <SNIcon name="mail" size={14} />
            <span>Email</span>
          </button>
        </div>

        {/* Search Input */}
        {!selectedUser && (
          <div style={styles.searchSection}>
            <div style={styles.inputContainer}>
              <SNIcon name="search" size="sm" color="#64748b" />
              <input
                ref={inputRef}
                type={searchMode === 'email' ? 'email' : 'text'}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  searchMode === 'email'
                    ? 'Enter exact email address...'
                    : 'Search by username or display name...'
                }
                style={styles.input}
              />
              {isSearching && <div style={styles.spinner} />}
            </div>

            {searchError && (
              <div style={styles.errorMessage}>
                <SNIcon name="alertCircle" size={14} color="#ef4444" />
                <span>{searchError}</span>
              </div>
            )}

            {/* Search Results */}
            {results.length > 0 && (
              <div style={styles.results}>
                {results.map((user) => (
                  <div key={user.id} style={styles.resultItem}>
                    <button
                      style={styles.userButton}
                      onClick={() => handleSelectUser(user)}
                    >
                      <div style={styles.avatar}>
                        {user.avatarUrl ? (
                          <img src={user.avatarUrl} alt={user.username} style={styles.avatarImg} />
                        ) : (
                          <span style={styles.avatarText}>
                            {(user.displayName || user.username)[0].toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div style={styles.userInfo}>
                        <div style={styles.userNameRow}>
                          <span style={styles.displayName}>
                            {user.displayName || user.username}
                          </span>
                          {user.isVerified && (
                            <SNIcon name="check" size={12} color="#8b5cf6" />
                          )}
                          {user.isFriend && (
                            <span style={styles.friendBadge}>Friend</span>
                          )}
                          {!user.isFriend && user.isFollowing && (
                            <span style={styles.followingBadge}>Following</span>
                          )}
                          {!user.isFriend && user.isFollower && (
                            <span style={styles.followerBadge}>Follows you</span>
                          )}
                        </div>
                        <span style={styles.username}>@{user.username}</span>
                      </div>
                    </button>

                    <FollowButton
                      isFollowing={isFollowing(user.id)}
                      isLoading={isTogglingFollow === user.id}
                      onClick={() => handleFollowToggle(user.id)}
                      size="sm"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Empty State */}
            {query.trim() && results.length === 0 && !isSearching && !searchError && (
              <div style={styles.emptyState}>
                <SNIcon name="userX" size={32} color="#64748b" />
                <span>No users found</span>
                {searchMode === 'email' && (
                  <span style={styles.emptyHint}>
                    Make sure the email is correct and the user has enabled email search
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Selected User & Invite Form */}
        {selectedUser && (
          <div style={styles.inviteSection}>
            {/* Selected User Card */}
            <div style={styles.selectedUserCard}>
              <div style={styles.avatar}>
                {selectedUser.avatarUrl ? (
                  <img src={selectedUser.avatarUrl} alt={selectedUser.username} style={styles.avatarImg} />
                ) : (
                  <span style={styles.avatarText}>
                    {(selectedUser.displayName || selectedUser.username)[0].toUpperCase()}
                  </span>
                )}
              </div>
              <div style={styles.userInfo}>
                <span style={styles.displayName}>
                  {selectedUser.displayName || selectedUser.username}
                </span>
                <span style={styles.username}>@{selectedUser.username}</span>
              </div>
              <SNIconButton
                icon="x"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedUser(null)}
              />
            </div>

            {/* Role Selection */}
            <div style={styles.formGroup}>
              <label style={styles.label}>Role</label>
              <div style={styles.roleButtons}>
                {(['viewer', 'editor'] as CollabRole[]).map((role) => (
                  <button
                    key={role}
                    style={{
                      ...styles.roleButton,
                      ...(selectedRole === role ? styles.roleButtonActive : {}),
                    }}
                    onClick={() => setSelectedRole(role)}
                  >
                    <SNIcon
                      name={role === 'editor' ? 'edit' : 'eye'}
                      size={14}
                    />
                    <span>{role === 'editor' ? 'Editor' : 'Viewer'}</span>
                  </button>
                ))}
              </div>
              <span style={styles.roleDescription}>
                {selectedRole === 'editor'
                  ? 'Can view, edit, and add widgets to the canvas'
                  : 'Can only view the canvas'}
              </span>
            </div>

            {/* Can Invite Toggle */}
            <div style={styles.formGroup}>
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={canInviteOthers}
                  onChange={(e) => setCanInviteOthers(e.target.checked)}
                  style={styles.checkbox}
                />
                <span>Allow them to invite others</span>
              </label>
            </div>

            {/* Message */}
            <div style={styles.formGroup}>
              <label style={styles.label}>Message (optional)</label>
              <textarea
                value={inviteMessage}
                onChange={(e) => setInviteMessage(e.target.value)}
                placeholder="Add a personal message..."
                style={styles.textarea}
                rows={2}
              />
            </div>

            {/* Error Message */}
            {inviteError && (
              <div style={styles.errorMessage}>
                <SNIcon name="alertCircle" size={14} color="#ef4444" />
                <span>{inviteError}</span>
              </div>
            )}

            {/* Success Message */}
            {inviteSuccess && (
              <div style={styles.successMessage}>
                <SNIcon name="check" size={14} color="#10b981" />
                <span>Invitation sent!</span>
              </div>
            )}

            {/* Send Button */}
            <SNButton
              variant="primary"
              fullWidth
              onClick={handleSendInvite}
              disabled={isInviting || inviteSuccess}
            >
              {isInviting ? 'Sending...' : inviteSuccess ? 'Sent!' : 'Send Invitation'}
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
    maxWidth: 500,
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
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  tabs: {
    display: 'flex',
    gap: 8,
    padding: '12px 24px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 16px',
    background: 'transparent',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  tabActive: {
    background: 'rgba(139, 92, 246, 0.1)',
    borderColor: 'rgba(139, 92, 246, 0.4)',
    color: '#a78bfa',
  },
  searchSection: {
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    overflowY: 'auto',
    flex: 1,
  },
  inputContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
  },
  input: {
    flex: 1,
    background: 'none',
    border: 'none',
    outline: 'none',
    color: '#f1f5f9',
    fontSize: 14,
    fontFamily: 'inherit',
  },
  spinner: {
    width: 16,
    height: 16,
    border: '2px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  results: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    maxHeight: 300,
    overflowY: 'auto',
  },
  resultItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 8,
    background: 'rgba(139, 92, 246, 0.05)',
    transition: 'background 0.15s',
  },
  userButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    padding: 0,
    background: 'none',
    border: 'none',
    textAlign: 'left',
    cursor: 'pointer',
    minWidth: 0,
  },
  avatar: {
    width: 40,
    height: 40,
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
  userInfo: {
    flex: 1,
    minWidth: 0,
  },
  userNameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
    flexWrap: 'wrap',
  },
  displayName: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  username: {
    display: 'block',
    fontSize: 12,
    color: '#64748b',
  },
  friendBadge: {
    padding: '2px 6px',
    background: 'linear-gradient(135deg, rgba(236, 72, 153, 0.2) 0%, rgba(139, 92, 246, 0.2) 100%)',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 600,
    color: '#ec4899',
    border: '1px solid rgba(236, 72, 153, 0.3)',
  },
  followingBadge: {
    padding: '2px 6px',
    background: 'rgba(139, 92, 246, 0.2)',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 500,
    color: '#a78bfa',
  },
  followerBadge: {
    padding: '2px 6px',
    background: 'rgba(16, 185, 129, 0.2)',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 500,
    color: '#10b981',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 32,
    color: '#64748b',
    fontSize: 14,
    textAlign: 'center',
  },
  emptyHint: {
    fontSize: 12,
    color: '#64748b',
    maxWidth: 280,
  },
  inviteSection: {
    padding: 24,
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  selectedUserCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    background: 'rgba(139, 92, 246, 0.1)',
    borderRadius: 8,
    border: '1px solid rgba(139, 92, 246, 0.2)',
  },
  formGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  label: {
    fontSize: 13,
    fontWeight: 500,
    color: '#94a3b8',
  },
  roleButtons: {
    display: 'flex',
    gap: 8,
  },
  roleButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 16px',
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s',
    flex: 1,
    justifyContent: 'center',
  },
  roleButtonActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    borderColor: 'rgba(139, 92, 246, 0.4)',
    color: '#a78bfa',
  },
  roleDescription: {
    fontSize: 12,
    color: '#64748b',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    color: '#f1f5f9',
    cursor: 'pointer',
  },
  checkbox: {
    width: 16,
    height: 16,
    accentColor: '#8b5cf6',
    cursor: 'pointer',
  },
  textarea: {
    padding: 12,
    background: 'rgba(15, 15, 25, 0.6)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 13,
    fontFamily: 'inherit',
    resize: 'none',
    outline: 'none',
  },
  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    color: '#ef4444',
    fontSize: 13,
  },
  successMessage: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    background: 'rgba(16, 185, 129, 0.1)',
    borderRadius: 8,
    color: '#10b981',
    fontSize: 13,
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;
if (!document.querySelector('[data-add-collaborator-styles]')) {
  styleSheet.setAttribute('data-add-collaborator-styles', '');
  document.head.appendChild(styleSheet);
}

export default AddCollaboratorPanel;

/**
 * StickerNest v4 - Delete Confirmation Modal
 *
 * A reusable confirmation modal for delete actions.
 * Shows warning about the action and requires explicit confirmation.
 */

import React, { useState, useEffect, useCallback } from 'react';

// =============================================================================
// Types
// =============================================================================

interface DeleteConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
  title: string;
  itemName: string;
  itemType?: string;
  warning?: string;
}

// =============================================================================
// Component
// =============================================================================

export const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  itemName,
  itemType = 'item',
  warning,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState('');

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      setConfirmText('');
      setError(null);
      setIsDeleting(false);
    }
  }, [isOpen]);

  // Handle confirm
  const handleConfirm = useCallback(async () => {
    if (confirmText.toLowerCase() !== 'delete') return;

    setIsDeleting(true);
    setError(null);

    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete');
    } finally {
      setIsDeleting(false);
    }
  }, [confirmText, onConfirm, onClose]);

  // Close on escape
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, isDeleting, onClose]);

  // Handle enter key to confirm
  useEffect(() => {
    const handleEnter = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && isOpen && confirmText.toLowerCase() === 'delete') {
        handleConfirm();
      }
    };
    window.addEventListener('keydown', handleEnter);
    return () => window.removeEventListener('keydown', handleEnter);
  }, [isOpen, confirmText, handleConfirm]);

  if (!isOpen) return null;

  const canDelete = confirmText.toLowerCase() === 'delete';

  return (
    <div style={styles.overlay} onClick={() => !isDeleting && onClose()}>
      <div style={styles.modal} onClick={e => e.stopPropagation()}>
        {/* Warning Icon */}
        <div style={styles.iconWrapper}>
          <div style={styles.iconBg}>
            <span style={styles.icon}>!</span>
          </div>
        </div>

        {/* Title */}
        <h2 style={styles.title}>{title}</h2>

        {/* Message */}
        <p style={styles.message}>
          Are you sure you want to delete <strong>{itemName}</strong>?
        </p>

        {/* Warning */}
        {warning && (
          <div style={styles.warningBox}>
            <span style={styles.warningIcon}>!</span>
            <span>{warning}</span>
          </div>
        )}

        {/* Info */}
        <p style={styles.info}>
          This action cannot be undone. All data associated with this {itemType} will be permanently deleted.
        </p>

        {/* Confirmation Input */}
        <div style={styles.confirmSection}>
          <label style={styles.confirmLabel}>
            Type <strong>delete</strong> to confirm:
          </label>
          <input
            type="text"
            value={confirmText}
            onChange={e => setConfirmText(e.target.value)}
            placeholder="delete"
            style={styles.confirmInput}
            disabled={isDeleting}
            autoFocus
          />
        </div>

        {/* Error Message */}
        {error && (
          <div style={styles.errorMessage}>
            <span style={styles.errorIcon}>!</span>
            <span>{error}</span>
          </div>
        )}

        {/* Actions */}
        <div style={styles.actions}>
          <button
            onClick={onClose}
            disabled={isDeleting}
            style={styles.cancelButton}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!canDelete || isDeleting}
            style={{
              ...styles.deleteButton,
              ...(!canDelete ? styles.deleteButtonDisabled : {}),
            }}
          >
            {isDeleting ? (
              <>
                <span style={styles.spinner}></span>
                Deleting...
              </>
            ) : (
              'Delete'
            )}
          </button>
        </div>
      </div>

      {/* Keyframes for spinner */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// Styles
// =============================================================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1001,
    padding: 20,
  },
  modal: {
    background: 'var(--sn-bg-secondary, #1a1a2e)',
    borderRadius: 16,
    width: '100%',
    maxWidth: 440,
    padding: 32,
    textAlign: 'center',
    border: '1px solid rgba(239, 68, 68, 0.2)',
  },
  iconWrapper: {
    marginBottom: 20,
  },
  iconBg: {
    width: 64,
    height: 64,
    margin: '0 auto',
    borderRadius: '50%',
    background: 'rgba(239, 68, 68, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 32,
    fontWeight: 700,
    color: '#ef4444',
  },
  title: {
    margin: '0 0 12px',
    fontSize: 22,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  message: {
    margin: '0 0 16px',
    fontSize: 15,
    color: '#94a3b8',
    lineHeight: 1.5,
  },
  warningBox: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: '12px 16px',
    margin: '0 0 16px',
    background: 'rgba(251, 191, 36, 0.1)',
    border: '1px solid rgba(251, 191, 36, 0.3)',
    borderRadius: 8,
    color: '#fbbf24',
    fontSize: 14,
    textAlign: 'left',
  },
  warningIcon: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: 'rgba(251, 191, 36, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 12,
    fontWeight: 700,
    flexShrink: 0,
  },
  info: {
    margin: '0 0 20px',
    fontSize: 13,
    color: '#64748b',
  },
  confirmSection: {
    marginBottom: 20,
    textAlign: 'left',
  },
  confirmLabel: {
    display: 'block',
    marginBottom: 8,
    fontSize: 14,
    color: '#94a3b8',
  },
  confirmInput: {
    width: '100%',
    padding: '12px 16px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 15,
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  },
  errorMessage: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: '12px 16px',
    marginBottom: 20,
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    color: '#ef4444',
    fontSize: 14,
  },
  errorIcon: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    background: 'rgba(239, 68, 68, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 12,
    fontWeight: 700,
    flexShrink: 0,
  },
  actions: {
    display: 'flex',
    gap: 12,
    justifyContent: 'center',
  },
  cancelButton: {
    padding: '12px 24px',
    background: 'var(--sn-bg-tertiary, #252540)',
    border: '1px solid var(--sn-border, #333)',
    borderRadius: 8,
    color: '#f1f5f9',
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  deleteButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 24px',
    background: '#ef4444',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  deleteButtonDisabled: {
    background: 'var(--sn-bg-tertiary, #252540)',
    color: '#64748b',
    cursor: 'not-allowed',
  },
  spinner: {
    width: 16,
    height: 16,
    border: '2px solid rgba(255, 255, 255, 0.3)',
    borderTopColor: '#fff',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
};

export default DeleteConfirmationModal;

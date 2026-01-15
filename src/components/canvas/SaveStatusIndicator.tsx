/**
 * StickerNest v2 - Save Status Indicator
 *
 * Displays autosave status with visual feedback.
 * Shows pending changes, saving spinner, saved confirmation, or error state.
 */

import React from 'react';
import { Loader2, Check, AlertCircle, CloudOff } from 'lucide-react';
import type { AutosaveStatus } from '../../hooks/useAutosave';
import styles from './SaveStatusIndicator.module.css';

// =============================================================================
// Types
// =============================================================================

interface SaveStatusIndicatorProps {
  /** Current autosave status */
  status: AutosaveStatus;
  /** Error message (when status is 'error') */
  error?: string | null;
  /** Last saved timestamp */
  lastSaved?: number;
  /** Compact mode - icon only */
  compact?: boolean;
  /** Custom class name */
  className?: string;
}

// =============================================================================
// Helpers
// =============================================================================

function formatLastSaved(timestamp: number): string {
  if (!timestamp) return '';

  const now = Date.now();
  const diff = now - timestamp;

  if (diff < 60000) {
    return 'just now';
  } else if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return `${minutes}m ago`;
  } else {
    const hours = Math.floor(diff / 3600000);
    return `${hours}h ago`;
  }
}

// =============================================================================
// Component
// =============================================================================

export const SaveStatusIndicator: React.FC<SaveStatusIndicatorProps> = ({
  status,
  error,
  lastSaved,
  compact = false,
  className = '',
}) => {
  // Don't render anything when idle
  if (status === 'idle') {
    return null;
  }

  const getStatusContent = () => {
    switch (status) {
      case 'pending':
        return {
          icon: <CloudOff size={14} />,
          text: 'Unsaved changes',
          variant: 'pending' as const,
        };
      case 'saving':
        return {
          icon: <Loader2 size={14} className={styles.spinner} />,
          text: 'Saving...',
          variant: 'saving' as const,
        };
      case 'saved':
        return {
          icon: <Check size={14} />,
          text: lastSaved ? `Saved ${formatLastSaved(lastSaved)}` : 'Saved',
          variant: 'saved' as const,
        };
      case 'error':
        return {
          icon: <AlertCircle size={14} />,
          text: error || 'Save failed',
          variant: 'error' as const,
        };
      default:
        return null;
    }
  };

  const content = getStatusContent();
  if (!content) return null;

  return (
    <div
      className={`${styles.indicator} ${styles[content.variant]} ${compact ? styles.compact : ''} ${className}`}
      title={compact ? content.text : undefined}
    >
      <span className={styles.icon}>{content.icon}</span>
      {!compact && <span className={styles.text}>{content.text}</span>}
    </div>
  );
};

export default SaveStatusIndicator;

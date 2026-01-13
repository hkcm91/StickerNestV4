/**
 * StickerNest v2 - Collaboration Conflict Toast
 * Toast notification for real-time collaboration conflicts
 */

import React, { useEffect, useState } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';

// ============================================
// Types
// ============================================

export type ConflictType =
  | 'widget:concurrent_edit'
  | 'widget:deleted_while_editing'
  | 'widget:move_conflict'
  | 'canvas:concurrent_update'
  | 'stale_data';

export interface CollaborationConflict {
  id: string;
  type: ConflictType;
  targetId: string;
  targetName?: string;
  localChange: Record<string, unknown>;
  remoteChange: Record<string, unknown>;
  remoteUserId: string;
  remoteUserName?: string;
  timestamp: number;
  resolution?: 'local_wins' | 'remote_wins' | 'merged' | 'dismissed';
}

interface ConflictToastProps {
  conflict: CollaborationConflict;
  onResolve: (conflictId: string, resolution: 'local_wins' | 'remote_wins' | 'dismiss') => void;
  onDismiss: () => void;
  duration?: number;
}

// ============================================
// Component
// ============================================

export const ConflictToast: React.FC<ConflictToastProps> = ({
  conflict,
  onResolve,
  onDismiss,
  duration = 10000,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);

  // Auto-dismiss after duration (but don't auto-resolve)
  useEffect(() => {
    const timer = setTimeout(() => {
      handleDismiss();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration]);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => {
      setIsVisible(false);
      onDismiss();
    }, 300);
  };

  const handleResolve = (resolution: 'local_wins' | 'remote_wins' | 'dismiss') => {
    onResolve(conflict.id, resolution);
    handleDismiss();
  };

  if (!isVisible) return null;

  const conflictInfo = getConflictInfo(conflict.type);

  return (
    <div
      style={{
        ...styles.container,
        ...(isExiting ? styles.containerExiting : {}),
      }}
      role="alert"
      aria-live="assertive"
    >
      {/* Warning icon */}
      <div style={styles.iconContainer}>
        <SNIcon name="alert-triangle" size={24} color="#f59e0b" />
      </div>

      {/* Content */}
      <div style={styles.content}>
        <span style={styles.title}>{conflictInfo.title}</span>
        <span style={styles.message}>
          {conflict.remoteUserName || 'Another user'} {conflictInfo.message}
          {conflict.targetName && ` on "${conflict.targetName}"`}
        </span>
      </div>

      {/* Resolution Actions */}
      <div style={styles.actions}>
        <button
          style={styles.keepMineButton}
          onClick={() => handleResolve('local_wins')}
          title="Keep your changes"
        >
          Keep Mine
        </button>
        <button
          style={styles.acceptTheirsButton}
          onClick={() => handleResolve('remote_wins')}
          title="Accept their changes"
        >
          Accept Theirs
        </button>
        <button
          style={styles.dismissButton}
          onClick={() => handleResolve('dismiss')}
          aria-label="Dismiss conflict"
        >
          <SNIcon name="x" size={16} color="#64748b" />
        </button>
      </div>

      {/* Progress bar */}
      <div style={styles.progressBar}>
        <div
          style={{
            ...styles.progressFill,
            animationDuration: `${duration}ms`,
          }}
        />
      </div>
    </div>
  );
};

// ============================================
// Helper Functions
// ============================================

function getConflictInfo(type: ConflictType): { title: string; message: string } {
  switch (type) {
    case 'widget:concurrent_edit':
      return {
        title: 'Edit Conflict',
        message: 'made changes at the same time as you',
      };
    case 'widget:deleted_while_editing':
      return {
        title: 'Widget Deleted',
        message: 'deleted a widget you were editing',
      };
    case 'widget:move_conflict':
      return {
        title: 'Move Conflict',
        message: 'moved the same widget as you',
      };
    case 'canvas:concurrent_update':
      return {
        title: 'Canvas Conflict',
        message: 'updated canvas settings at the same time',
      };
    case 'stale_data':
      return {
        title: 'Outdated Data',
        message: 'has newer changes that may overwrite yours',
      };
    default:
      return {
        title: 'Sync Conflict',
        message: 'made conflicting changes',
      };
  }
}

// ============================================
// Conflict Toast Container (manages multiple toasts)
// ============================================

interface ConflictToastContainerProps {
  conflicts: CollaborationConflict[];
  onResolve: (conflictId: string, resolution: 'local_wins' | 'remote_wins' | 'dismiss') => void;
  onDismiss: (conflictId: string) => void;
}

export const ConflictToastContainer: React.FC<ConflictToastContainerProps> = ({
  conflicts,
  onResolve,
  onDismiss,
}) => {
  // Only show up to 3 conflicts at a time
  const visibleConflicts = conflicts.slice(0, 3);
  const hiddenCount = Math.max(0, conflicts.length - 3);

  return (
    <div style={styles.toastContainer}>
      {visibleConflicts.map((conflict, index) => (
        <div
          key={conflict.id}
          style={{
            ...styles.toastWrapper,
            transform: `translateY(${index * -8}px)`,
            zIndex: 10000 - index,
          }}
        >
          <ConflictToast
            conflict={conflict}
            onResolve={onResolve}
            onDismiss={() => onDismiss(conflict.id)}
          />
        </div>
      ))}
      {hiddenCount > 0 && (
        <div style={styles.moreIndicator}>
          +{hiddenCount} more conflict{hiddenCount > 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  toastContainer: {
    position: 'fixed',
    bottom: 24,
    right: 24,
    display: 'flex',
    flexDirection: 'column-reverse',
    gap: 8,
    zIndex: 10000,
  },
  toastWrapper: {
    transition: 'transform 0.2s ease-out',
  },
  container: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 12,
    border: '1px solid rgba(245, 158, 11, 0.4)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(245, 158, 11, 0.1)',
    animation: 'conflictSlideIn 0.3s ease-out',
    overflow: 'hidden',
    minWidth: 380,
    maxWidth: 480,
  },
  containerExiting: {
    animation: 'conflictSlideOut 0.3s ease-in forwards',
  },
  iconContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 8,
    background: 'rgba(245, 158, 11, 0.15)',
    flexShrink: 0,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f59e0b',
  },
  message: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 1.4,
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  keepMineButton: {
    padding: '6px 10px',
    background: 'rgba(59, 130, 246, 0.2)',
    border: '1px solid rgba(59, 130, 246, 0.4)',
    borderRadius: 6,
    color: '#60a5fa',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s',
    whiteSpace: 'nowrap',
  },
  acceptTheirsButton: {
    padding: '6px 10px',
    background: 'rgba(34, 197, 94, 0.2)',
    border: '1px solid rgba(34, 197, 94, 0.4)',
    borderRadius: 6,
    color: '#4ade80',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.15s',
    whiteSpace: 'nowrap',
  },
  dismissButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    borderRadius: 4,
    opacity: 0.7,
    transition: 'opacity 0.15s',
  },
  progressBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    background: 'rgba(245, 158, 11, 0.2)',
  },
  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #f59e0b 0%, #ef4444 100%)',
    animation: 'conflictProgress linear forwards',
  },
  moreIndicator: {
    fontSize: 11,
    color: '#64748b',
    textAlign: 'right',
    paddingRight: 8,
  },
};

// Add keyframe animations
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes conflictSlideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  @keyframes conflictSlideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
  @keyframes conflictProgress {
    from { width: 100%; }
    to { width: 0%; }
  }
`;
if (!document.querySelector('[data-conflict-toast-styles]')) {
  styleSheet.setAttribute('data-conflict-toast-styles', '');
  document.head.appendChild(styleSheet);
}

export default ConflictToast;

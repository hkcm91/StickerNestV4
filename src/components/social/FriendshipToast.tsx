/**
 * StickerNest v2 - Friendship Toast
 * Toast notification for new/lost friendships
 */

import React, { useEffect, useState } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';

// ============================================
// Types
// ============================================

interface FriendshipToastProps {
  /** Type of friendship event */
  type: 'new_friend' | 'lost_friend';
  /** Friend's display name */
  displayName: string;
  /** Friend's avatar URL */
  avatarUrl?: string | null;
  /** Duration in ms before auto-hide */
  duration?: number;
  /** Callback when toast is dismissed */
  onDismiss?: () => void;
  /** Callback to view friend's profile */
  onViewProfile?: () => void;
}

// ============================================
// Component
// ============================================

export const FriendshipToast: React.FC<FriendshipToastProps> = ({
  type,
  displayName,
  avatarUrl,
  duration = 5000,
  onDismiss,
  onViewProfile,
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);

  // Auto-dismiss after duration
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => {
        setIsVisible(false);
        onDismiss?.();
      }, 300);
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onDismiss]);

  // Handle manual dismiss
  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => {
      setIsVisible(false);
      onDismiss?.();
    }, 300);
  };

  if (!isVisible) return null;

  const isNewFriend = type === 'new_friend';

  return (
    <div
      style={{
        ...styles.container,
        ...(isExiting ? styles.containerExiting : {}),
      }}
      role="alert"
      aria-live="polite"
    >
      {/* Confetti icon for new friends */}
      {isNewFriend && (
        <div style={styles.confettiIcon}>
          <SNIcon name="heart" size={20} color="#ec4899" />
        </div>
      )}

      {/* Avatar */}
      <div style={styles.avatar}>
        {avatarUrl ? (
          <img src={avatarUrl} alt={displayName} style={styles.avatarImg} />
        ) : (
          <span style={styles.avatarText}>
            {displayName[0].toUpperCase()}
          </span>
        )}
      </div>

      {/* Content */}
      <div style={styles.content}>
        <span style={styles.title}>
          {isNewFriend ? 'New Friend!' : 'Friendship ended'}
        </span>
        <span style={styles.message}>
          {isNewFriend
            ? `You and ${displayName} are now friends!`
            : `You and ${displayName} are no longer friends`}
        </span>
      </div>

      {/* Actions */}
      <div style={styles.actions}>
        {onViewProfile && isNewFriend && (
          <button style={styles.viewButton} onClick={onViewProfile}>
            View
          </button>
        )}
        <button
          style={styles.dismissButton}
          onClick={handleDismiss}
          aria-label="Dismiss"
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
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'fixed',
    bottom: 24,
    right: 24,
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '14px 16px',
    background: 'rgba(30, 30, 46, 0.98)',
    backdropFilter: 'blur(20px)',
    borderRadius: 12,
    border: '1px solid rgba(236, 72, 153, 0.3)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    zIndex: 10000,
    animation: 'slideIn 0.3s ease-out',
    overflow: 'hidden',
  },
  containerExiting: {
    animation: 'slideOut 0.3s ease-in forwards',
  },
  confettiIcon: {
    animation: 'pulse 1s ease-in-out infinite',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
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
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: 0,
  },
  title: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
  },
  message: {
    fontSize: 12,
    color: '#94a3b8',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginLeft: 8,
  },
  viewButton: {
    padding: '6px 12px',
    background: 'linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)',
    border: 'none',
    borderRadius: 6,
    color: '#fff',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.15s',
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
    background: 'rgba(139, 92, 246, 0.2)',
  },
  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #ec4899 0%, #8b5cf6 100%)',
    animation: 'progress linear forwards',
  },
};

// Add keyframe animations
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
  @keyframes pulse {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.1); }
  }
  @keyframes progress {
    from { width: 100%; }
    to { width: 0%; }
  }
`;
if (!document.querySelector('[data-friendship-toast-styles]')) {
  styleSheet.setAttribute('data-friendship-toast-styles', '');
  document.head.appendChild(styleSheet);
}

export default FriendshipToast;

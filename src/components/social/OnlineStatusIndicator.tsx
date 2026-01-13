/**
 * StickerNest v2 - Online Status Indicator
 * Display user online/offline status with various styles
 */

import React, { CSSProperties } from 'react';

// ============================================
// Types
// ============================================

export type OnlineStatus = 'online' | 'away' | 'busy' | 'offline';

interface OnlineStatusIndicatorProps {
  /** Current status */
  status: OnlineStatus;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Show text label alongside indicator */
  showLabel?: boolean;
  /** Custom label text */
  labelText?: string;
  /** Last seen timestamp (for offline status) */
  lastSeen?: string;
  /** Whether to show last seen time */
  showLastSeen?: boolean;
  /** Whether to animate the online status */
  animated?: boolean;
  /** Optional style overrides */
  style?: CSSProperties;
}

// ============================================
// Status Config
// ============================================

const STATUS_CONFIG: Record<OnlineStatus, { color: string; label: string }> = {
  online: { color: '#22c55e', label: 'Online' },
  away: { color: '#f59e0b', label: 'Away' },
  busy: { color: '#ef4444', label: 'Do Not Disturb' },
  offline: { color: '#64748b', label: 'Offline' },
};

const SIZE_CONFIG = {
  sm: { dot: 8, border: 2, fontSize: 11 },
  md: { dot: 12, border: 2, fontSize: 12 },
  lg: { dot: 16, border: 3, fontSize: 13 },
};

// ============================================
// Component
// ============================================

export const OnlineStatusIndicator: React.FC<OnlineStatusIndicatorProps> = ({
  status,
  size = 'md',
  showLabel = false,
  labelText,
  lastSeen,
  showLastSeen = false,
  animated = true,
  style,
}) => {
  const config = STATUS_CONFIG[status];
  const sizeConfig = SIZE_CONFIG[size];

  // Format last seen time
  const formatLastSeen = (dateStr: string): string => {
    const now = Date.now();
    const date = new Date(dateStr).getTime();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  const displayLabel = labelText || config.label;
  const showLastSeenText = showLastSeen && status === 'offline' && lastSeen;

  return (
    <div
      style={{
        ...styles.container,
        ...style,
      }}
    >
      {/* Status Dot */}
      <div
        style={{
          ...styles.dot,
          width: sizeConfig.dot,
          height: sizeConfig.dot,
          background: config.color,
          boxShadow: animated && status === 'online'
            ? `0 0 0 ${sizeConfig.border}px rgba(34, 197, 94, 0.2)`
            : 'none',
          animation: animated && status === 'online' ? 'pulse 2s infinite' : 'none',
        }}
      />

      {/* Label */}
      {showLabel && (
        <span
          style={{
            ...styles.label,
            fontSize: sizeConfig.fontSize,
            color: status === 'online' ? config.color : '#94a3b8',
          }}
        >
          {showLastSeenText
            ? `Last seen ${formatLastSeen(lastSeen!)}`
            : displayLabel}
        </span>
      )}
    </div>
  );
};

// ============================================
// Positioned Indicator (for avatars)
// ============================================

interface PositionedStatusIndicatorProps {
  status: OnlineStatus;
  size?: 'sm' | 'md' | 'lg';
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  borderColor?: string;
}

export const PositionedStatusIndicator: React.FC<PositionedStatusIndicatorProps> = ({
  status,
  size = 'sm',
  position = 'bottom-right',
  borderColor = 'rgba(30, 30, 46, 0.98)',
}) => {
  const config = STATUS_CONFIG[status];
  const sizeConfig = SIZE_CONFIG[size];

  const getPositionStyles = (): CSSProperties => {
    const offset = -2;
    switch (position) {
      case 'bottom-left':
        return { bottom: offset, left: offset };
      case 'top-right':
        return { top: offset, right: offset };
      case 'top-left':
        return { top: offset, left: offset };
      default:
        return { bottom: offset, right: offset };
    }
  };

  return (
    <div
      style={{
        ...styles.positionedDot,
        ...getPositionStyles(),
        width: sizeConfig.dot,
        height: sizeConfig.dot,
        background: config.color,
        borderWidth: sizeConfig.border,
        borderColor,
        animation: status === 'online' ? 'pulse 2s infinite' : 'none',
      }}
    />
  );
};

// ============================================
// Status Badge (with background)
// ============================================

interface StatusBadgeProps {
  status: OnlineStatus;
  showLabel?: boolean;
  lastSeen?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  showLabel = true,
  lastSeen,
}) => {
  const config = STATUS_CONFIG[status];

  const formatLastSeen = (dateStr: string): string => {
    const now = Date.now();
    const date = new Date(dateStr).getTime();
    const diff = now - date;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  return (
    <div
      style={{
        ...styles.badge,
        background: `${config.color}20`,
        borderColor: `${config.color}40`,
      }}
    >
      <div
        style={{
          ...styles.badgeDot,
          background: config.color,
        }}
      />
      {showLabel && (
        <span style={{ ...styles.badgeLabel, color: config.color }}>
          {status === 'offline' && lastSeen
            ? `Last seen ${formatLastSeen(lastSeen)}`
            : config.label}
        </span>
      )}
    </div>
  );
};

// ============================================
// Status Selector (for settings)
// ============================================

interface StatusSelectorProps {
  currentStatus: OnlineStatus;
  onChange: (status: OnlineStatus) => void;
  disabled?: boolean;
}

export const StatusSelector: React.FC<StatusSelectorProps> = ({
  currentStatus,
  onChange,
  disabled = false,
}) => {
  const statuses: OnlineStatus[] = ['online', 'away', 'busy', 'offline'];

  return (
    <div style={styles.selector}>
      {statuses.map((status) => {
        const config = STATUS_CONFIG[status];
        const isSelected = currentStatus === status;

        return (
          <button
            key={status}
            style={{
              ...styles.selectorOption,
              ...(isSelected ? styles.selectorOptionSelected : {}),
              borderColor: isSelected ? `${config.color}60` : 'transparent',
              background: isSelected ? `${config.color}15` : 'transparent',
            }}
            onClick={() => onChange(status)}
            disabled={disabled}
          >
            <div
              style={{
                ...styles.selectorDot,
                background: config.color,
              }}
            />
            <span
              style={{
                ...styles.selectorLabel,
                color: isSelected ? config.color : '#94a3b8',
              }}
            >
              {config.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  container: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    borderRadius: '50%',
    flexShrink: 0,
  },
  label: {
    fontWeight: 500,
  },
  positionedDot: {
    position: 'absolute',
    borderRadius: '50%',
    borderStyle: 'solid',
  },
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    borderRadius: 12,
    border: '1px solid',
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: '50%',
  },
  badgeLabel: {
    fontSize: 12,
    fontWeight: 500,
  },
  selector: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  selectorOption: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 14px',
    border: '1px solid',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  selectorOptionSelected: {},
  selectorDot: {
    width: 10,
    height: 10,
    borderRadius: '50%',
  },
  selectorLabel: {
    fontSize: 14,
    fontWeight: 500,
  },
};

// Add keyframe animation
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes pulse {
    0%, 100% {
      opacity: 1;
      transform: scale(1);
    }
    50% {
      opacity: 0.8;
      transform: scale(1.1);
    }
  }
`;
if (!document.querySelector('[data-online-status-styles]')) {
  styleSheet.setAttribute('data-online-status-styles', '');
  document.head.appendChild(styleSheet);
}

export default OnlineStatusIndicator;

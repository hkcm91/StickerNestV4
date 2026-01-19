/**
 * StickerNest v2 - Sync Status Badge
 *
 * Badge component that displays the sync/connection status of a data source.
 */

import React from 'react';
import { Check, RefreshCw, AlertTriangle, Unplug } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { SourceStatus } from '../../../state/useDatabaseManagerStore';

// ============================================
// Types
// ============================================

interface SyncStatusBadgeProps {
  /** The current status */
  status: SourceStatus;
  /** Whether to show the icon */
  showIcon?: boolean;
  /** Whether to show the label */
  showLabel?: boolean;
  /** Custom className */
  className?: string;
}

// ============================================
// Status Configs
// ============================================

const STATUS_CONFIG: Record<
  SourceStatus,
  { label: string; color: string; bg: string; Icon: LucideIcon }
> = {
  active: {
    label: 'Active',
    color: '#10b981',
    bg: 'rgba(16, 185, 129, 0.15)',
    Icon: Check,
  },
  syncing: {
    label: 'Syncing',
    color: '#f59e0b',
    bg: 'rgba(245, 158, 11, 0.15)',
    Icon: RefreshCw,
  },
  error: {
    label: 'Error',
    color: '#ef4444',
    bg: 'rgba(239, 68, 68, 0.15)',
    Icon: AlertTriangle,
  },
  disconnected: {
    label: 'Disconnected',
    color: 'rgba(255, 255, 255, 0.4)',
    bg: 'rgba(255, 255, 255, 0.05)',
    Icon: Unplug,
  },
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  badge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '3px 8px',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 500,
  },

  icon: {
    flexShrink: 0,
  },

  spinning: {
    animation: 'dm-spin 1s linear infinite',
  },
};

// ============================================
// Component
// ============================================

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  status,
  showIcon = true,
  showLabel = true,
  className,
}) => {
  const config = STATUS_CONFIG[status];
  const { Icon, label, color, bg } = config;

  return (
    <span
      className={className}
      style={{
        ...styles.badge,
        color,
        background: bg,
      }}
    >
      {showIcon && (
        <Icon
          size={10}
          style={{
            ...styles.icon,
            ...(status === 'syncing' ? styles.spinning : {}),
          }}
        />
      )}
      {showLabel && <span>{label}</span>}
    </span>
  );
};

export default SyncStatusBadge;

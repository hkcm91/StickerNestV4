/**
 * StickerNest - DraftStatusBadge
 * Visual badge showing draft widget generation status
 */

import React from 'react';
import type { GenerationStatus } from '../../types/widgetLab';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';

export interface DraftStatusBadgeProps {
  /** The generation status to display */
  status: GenerationStatus;
  /** Size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Show label text */
  showLabel?: boolean;
  /** Custom className */
  className?: string;
}

interface StatusConfig {
  icon: IconName;
  label: string;
  color: string;
  bgColor: string;
  spin?: boolean;
}

const STATUS_CONFIG: Record<GenerationStatus, StatusConfig> = {
  idle: {
    icon: 'circle',
    label: 'Idle',
    color: '#64748b',
    bgColor: 'rgba(100, 116, 139, 0.15)',
  },
  planning: {
    icon: 'loading',
    label: 'Planning',
    color: '#3b82f6',
    bgColor: 'rgba(59, 130, 246, 0.15)',
    spin: true,
  },
  generating: {
    icon: 'loading',
    label: 'Generating',
    color: '#3b82f6',
    bgColor: 'rgba(59, 130, 246, 0.15)',
    spin: true,
  },
  validating: {
    icon: 'loading',
    label: 'Validating',
    color: '#f59e0b',
    bgColor: 'rgba(245, 158, 11, 0.15)',
    spin: true,
  },
  preview: {
    icon: 'eye',
    label: 'Preview',
    color: '#8b5cf6',
    bgColor: 'rgba(139, 92, 246, 0.15)',
  },
  testing: {
    icon: 'flask',
    label: 'Testing',
    color: '#f59e0b',
    bgColor: 'rgba(245, 158, 11, 0.15)',
  },
  editing: {
    icon: 'edit',
    label: 'Editing',
    color: '#3b82f6',
    bgColor: 'rgba(59, 130, 246, 0.15)',
  },
  confirmed: {
    icon: 'check',
    label: 'Confirmed',
    color: '#22c55e',
    bgColor: 'rgba(34, 197, 94, 0.15)',
  },
  saved: {
    icon: 'checkCircle',
    label: 'Saved',
    color: '#22c55e',
    bgColor: 'rgba(34, 197, 94, 0.15)',
  },
  error: {
    icon: 'alertCircle',
    label: 'Error',
    color: '#ef4444',
    bgColor: 'rgba(239, 68, 68, 0.15)',
  },
};

const SIZE_STYLES = {
  sm: {
    padding: '2px 6px',
    fontSize: '10px',
    iconSize: 10 as const,
    gap: 3,
  },
  md: {
    padding: '4px 8px',
    fontSize: '11px',
    iconSize: 12 as const,
    gap: 4,
  },
  lg: {
    padding: '6px 12px',
    fontSize: '12px',
    iconSize: 14 as const,
    gap: 5,
  },
};

export const DraftStatusBadge: React.FC<DraftStatusBadgeProps> = ({
  status,
  size = 'md',
  showLabel = true,
  className = '',
}) => {
  const config = STATUS_CONFIG[status];
  const sizeStyle = SIZE_STYLES[size];

  const badgeStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: sizeStyle.gap,
    padding: sizeStyle.padding,
    fontSize: sizeStyle.fontSize,
    fontWeight: 500,
    color: config.color,
    background: config.bgColor,
    borderRadius: 'var(--sn-radius-full, 9999px)',
    whiteSpace: 'nowrap',
  };

  return (
    <span className={`draft-status-badge ${className}`} style={badgeStyle}>
      <SNIcon
        name={config.icon}
        size={sizeStyle.iconSize}
        spin={config.spin}
        style={{ color: config.color }}
      />
      {showLabel && <span>{config.label}</span>}
    </span>
  );
};

export default DraftStatusBadge;

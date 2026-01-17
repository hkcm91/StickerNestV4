/**
 * NotionFieldIcon Component
 *
 * Displays type-specific icons for Notion property types.
 * Used in DatabasePicker and SchemaMapper for visual type identification.
 */

import React from 'react';
import type { NotionPropertyType } from '../../services/bridges/types';

// ============================================
// Icon Mapping
// ============================================

/**
 * SVG path data for each Notion property type icon
 */
const ICON_PATHS: Record<NotionPropertyType, string> = {
  title: 'M5 5v14h14V5H5zm2 2h10v2H7V7zm0 4h10v2H7v-2zm0 4h6v2H7v-2z',
  rich_text: 'M3 3v18h18V3H3zm16 16H5V5h14v14zM7 7h10v2H7V7zm0 4h10v2H7v-2zm0 4h7v2H7v-2z',
  number: 'M3 5h2v14H3V5zm16 0h2v14h-2V5zm-5.5 0l-3 14h-3l3-14h3z',
  select: 'M12 2l10 18H2L12 2zm0 4.5L6.5 17h11L12 6.5z',
  multi_select: 'M3 5h2v2H3V5zm4 0h14v2H7V5zM3 11h2v2H3v-2zm4 0h14v2H7v-2zM3 17h2v2H3v-2zm4 0h14v2H7v-2z',
  date: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11zM9 11H7v2h2v-2zm4 0h-2v2h2v-2zm4 0h-2v2h2v-2zm-8 4H7v2h2v-2zm4 0h-2v2h2v-2z',
  people: 'M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 2 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  files: 'M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5c0-1.38 1.12-2.5 2.5-2.5s2.5 1.12 2.5 2.5v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H9.5v9.5c0 1.38 1.12 2.5 2.5 2.5s2.5-1.12 2.5-2.5V5c0-2.21-1.79-4-4-4S6.5 2.79 6.5 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1z',
  checkbox: 'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zm-11.3-4.3l-1.4-1.4 4.2-4.3 2.1 2.1 5.1-5.1 1.4 1.4-6.5 6.6-2.1-2.1-2.8 2.8z',
  url: 'M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z',
  email: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z',
  phone_number: 'M6.62 10.79c1.44 2.83 3.76 5.15 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.24 1.02l-2.21 2.2z',
  formula: 'M19.5 9.5l-2.5 2.5 2.5 2.5-1.5 1.5-4-4 4-4 1.5 1.5zm-15 5l2.5-2.5-2.5-2.5 1.5-1.5 4 4-4 4-1.5-1.5zM10.5 17l2-10h1l-2 10h-1z',
  relation: 'M17 7h-4v2h4c1.65 0 3 1.35 3 3s-1.35 3-3 3h-4v2h4c2.76 0 5-2.24 5-5s-2.24-5-5-5zm-6 8H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-2zm-1-4h4v2H10v-2z',
  rollup: 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12zm-7-1h2v-4h4V9h-4V5h-2v4H9v2h4z',
  created_time: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z',
  created_by: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z',
  last_edited_time: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm-1.5-2.5l5-5-1.4-1.4-3.6 3.6-1.6-1.6-1.4 1.4 3 3z',
  last_edited_by: 'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.996.996 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  status: 'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
  unique_id: 'M17 3H7c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H7V5h10v14zm-5-9c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z',
};

/**
 * Color mapping for Notion property types
 */
const ICON_COLORS: Record<NotionPropertyType, string> = {
  title: '#6366f1', // indigo
  rich_text: '#8b5cf6', // violet
  number: '#3b82f6', // blue
  select: '#10b981', // emerald
  multi_select: '#14b8a6', // teal
  date: '#f59e0b', // amber
  people: '#ec4899', // pink
  files: '#84cc16', // lime
  checkbox: '#22c55e', // green
  url: '#0ea5e9', // sky
  email: '#6366f1', // indigo
  phone_number: '#8b5cf6', // violet
  formula: '#f97316', // orange
  relation: '#06b6d4', // cyan
  rollup: '#a855f7', // purple
  created_time: '#64748b', // slate
  created_by: '#64748b', // slate
  last_edited_time: '#64748b', // slate
  last_edited_by: '#64748b', // slate
  status: '#eab308', // yellow
  unique_id: '#6366f1', // indigo
};

/**
 * Human-readable labels for Notion property types
 */
export const NOTION_TYPE_LABELS: Record<NotionPropertyType, string> = {
  title: 'Title',
  rich_text: 'Text',
  number: 'Number',
  select: 'Select',
  multi_select: 'Multi-select',
  date: 'Date',
  people: 'Person',
  files: 'Files',
  checkbox: 'Checkbox',
  url: 'URL',
  email: 'Email',
  phone_number: 'Phone',
  formula: 'Formula',
  relation: 'Relation',
  rollup: 'Rollup',
  created_time: 'Created time',
  created_by: 'Created by',
  last_edited_time: 'Edited time',
  last_edited_by: 'Edited by',
  status: 'Status',
  unique_id: 'ID',
};

// ============================================
// Component Props
// ============================================

export interface NotionFieldIconProps {
  /** The Notion property type */
  type: NotionPropertyType;
  /** Icon size in pixels (default: 16) */
  size?: number;
  /** Override the default color */
  color?: string;
  /** Additional CSS class */
  className?: string;
  /** Whether to show type label as tooltip */
  showTooltip?: boolean;
}

// ============================================
// Component
// ============================================

export const NotionFieldIcon: React.FC<NotionFieldIconProps> = ({
  type,
  size = 16,
  color,
  className,
  showTooltip = false,
}) => {
  const iconPath = ICON_PATHS[type] || ICON_PATHS.rich_text;
  const iconColor = color || ICON_COLORS[type] || '#64748b';
  const label = NOTION_TYPE_LABELS[type] || type;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={iconColor}
      className={className}
      style={{
        flexShrink: 0,
        display: 'inline-block',
        verticalAlign: 'middle',
      }}
      aria-label={label}
      role="img"
    >
      {showTooltip && <title>{label}</title>}
      <path d={iconPath} />
    </svg>
  );
};

// ============================================
// Badge Variant (Icon + Label)
// ============================================

export interface NotionFieldBadgeProps extends Omit<NotionFieldIconProps, 'showTooltip'> {
  /** Show the type label */
  showLabel?: boolean;
}

export const NotionFieldBadge: React.FC<NotionFieldBadgeProps> = ({
  type,
  size = 14,
  color,
  className,
  showLabel = true,
}) => {
  const iconColor = color || ICON_COLORS[type] || '#64748b';
  const label = NOTION_TYPE_LABELS[type] || type;

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '2px 6px',
        borderRadius: '4px',
        backgroundColor: `${iconColor}20`,
        fontSize: '11px',
        fontWeight: 500,
        color: iconColor,
        textTransform: 'uppercase',
        letterSpacing: '0.02em',
      }}
    >
      <NotionFieldIcon type={type} size={size} color={iconColor} />
      {showLabel && <span>{label}</span>}
    </span>
  );
};

export default NotionFieldIcon;

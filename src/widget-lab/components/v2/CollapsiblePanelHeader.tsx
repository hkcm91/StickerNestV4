/**
 * CollapsiblePanelHeader - Header component for collapsible panels
 *
 * Provides a consistent collapse/expand mechanism with:
 * - Title and optional icon
 * - Collapse toggle button
 * - Smooth animations
 * - Keyboard accessibility
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';

export interface CollapsiblePanelHeaderProps {
  /** Panel title */
  title: string;
  /** Optional icon name */
  icon?: string;
  /** Whether the panel is collapsed */
  isCollapsed: boolean;
  /** Callback when collapse state changes */
  onToggleCollapse: () => void;
  /** Direction the panel collapses to: 'left', 'right', or 'down' */
  collapseDirection?: 'left' | 'right' | 'down';
  /** Additional header content (badges, buttons, etc.) */
  children?: React.ReactNode;
  /** Custom styles */
  style?: React.CSSProperties;
}

export const CollapsiblePanelHeader: React.FC<CollapsiblePanelHeaderProps> = ({
  title,
  icon,
  isCollapsed,
  onToggleCollapse,
  collapseDirection = 'left',
  children,
  style,
}) => {
  // Determine chevron direction based on collapse direction and state
  const getChevronIcon = () => {
    if (collapseDirection === 'down') {
      return isCollapsed ? 'chevron-down' : 'chevron-up';
    }
    if (collapseDirection === 'right') {
      return isCollapsed ? 'chevron-left' : 'chevron-right';
    }
    // Default: left
    return isCollapsed ? 'chevron-right' : 'chevron-left';
  };

  const getTooltip = () => {
    return isCollapsed ? `Expand ${title}` : `Collapse ${title}`;
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '10px 12px',
        background: theme.bg.tertiary,
        borderBottom: `1px solid ${theme.border}`,
        userSelect: 'none',
        ...style,
      }}
    >
      {/* Collapse Toggle Button */}
      <button
        onClick={onToggleCollapse}
        title={getTooltip()}
        aria-label={getTooltip()}
        aria-expanded={!isCollapsed}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 20,
          height: 20,
          padding: 0,
          background: 'transparent',
          border: 'none',
          borderRadius: 4,
          cursor: 'pointer',
          color: theme.text.secondary,
          transition: 'all 0.15s ease',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = theme.bg.secondary;
          e.currentTarget.style.color = theme.text.primary;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
          e.currentTarget.style.color = theme.text.secondary;
        }}
      >
        <SNIcon name={getChevronIcon()} size={14} />
      </button>

      {/* Icon */}
      {icon && !isCollapsed && (
        <SNIcon name={icon} size={14} style={{ color: theme.accent }} />
      )}

      {/* Title */}
      {!isCollapsed && (
        <span
          style={{
            flex: 1,
            fontSize: 12,
            fontWeight: 600,
            color: theme.text.primary,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {title}
        </span>
      )}

      {/* Additional content */}
      {!isCollapsed && children}
    </div>
  );
};

/**
 * CollapsedPanelTab - Vertical tab shown when panel is collapsed
 *
 * Displays the panel title vertically and acts as a clickable area
 * to expand the panel.
 */
export interface CollapsedPanelTabProps {
  /** Panel title */
  title: string;
  /** Optional icon name */
  icon?: string;
  /** Callback to expand the panel */
  onExpand: () => void;
  /** Position of the tab: 'left' or 'right' */
  position?: 'left' | 'right';
  /** Custom styles */
  style?: React.CSSProperties;
}

export const CollapsedPanelTab: React.FC<CollapsedPanelTabProps> = ({
  title,
  icon,
  onExpand,
  position = 'left',
  style,
}) => {
  return (
    <button
      onClick={onExpand}
      title={`Expand ${title}`}
      aria-label={`Expand ${title}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 8,
        width: 32,
        height: '100%',
        padding: '12px 0',
        background: theme.bg.secondary,
        border: 'none',
        borderLeft: position === 'right' ? `1px solid ${theme.border}` : 'none',
        borderRight: position === 'left' ? `1px solid ${theme.border}` : 'none',
        cursor: 'pointer',
        transition: 'background 0.15s ease',
        ...style,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = theme.bg.tertiary;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = theme.bg.secondary;
      }}
    >
      {/* Expand indicator */}
      <SNIcon
        name={position === 'left' ? 'chevron-right' : 'chevron-left'}
        size={12}
        style={{ color: theme.text.tertiary }}
      />

      {/* Icon */}
      {icon && (
        <SNIcon name={icon} size={14} style={{ color: theme.accent }} />
      )}

      {/* Vertical Title */}
      <span
        style={{
          writingMode: 'vertical-rl',
          textOrientation: 'mixed',
          transform: position === 'left' ? 'rotate(180deg)' : 'none',
          fontSize: 11,
          fontWeight: 600,
          color: theme.text.secondary,
          letterSpacing: 0.5,
          whiteSpace: 'nowrap',
        }}
      >
        {title}
      </span>
    </button>
  );
};

export default CollapsiblePanelHeader;

/**
 * StickerNest v3 - ViewModeToggle Component
 *
 * Toggle button group for switching between Tree and Graph hierarchy views.
 *
 * @module ViewModeToggle/ViewModeToggle
 */

import React, { useState } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { useViewMode, type ViewMode } from './useViewMode';

// ============================================
// Types
// ============================================

export interface ViewModeToggleProps {
  /** External mode override */
  mode?: ViewMode;
  /** Callback when mode changes */
  onModeChange?: (mode: ViewMode) => void;
  /** Accent color for active state */
  accentColor?: string;
  /** Compact mode */
  compact?: boolean;
  /** Custom className */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
}

// ============================================
// Component
// ============================================

export const ViewModeToggle: React.FC<ViewModeToggleProps> = ({
  mode: externalMode,
  onModeChange,
  accentColor = '#8b5cf6',
  compact = false,
  className = '',
  style,
}) => {
  const { mode: internalMode, setMode: setInternalMode } = useViewMode();
  const mode = externalMode ?? internalMode;
  const [hoveredButton, setHoveredButton] = useState<ViewMode | null>(null);

  const handleModeChange = (newMode: ViewMode) => {
    if (onModeChange) {
      onModeChange(newMode);
    } else {
      setInternalMode(newMode);
    }
  };

  const buttonBaseStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: compact ? '4px 8px' : '6px 12px',
    border: 'none',
    borderRadius: 6,
    fontSize: compact ? 11 : 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    outline: 'none',
  };

  const activeStyle: React.CSSProperties = {
    ...buttonBaseStyle,
    background: `${accentColor}20`,
    color: accentColor,
  };

  const hoverStyle: React.CSSProperties = {
    ...buttonBaseStyle,
    background: 'rgba(148, 163, 184, 0.1)',
    color: '#94a3b8',
  };

  const inactiveStyle: React.CSSProperties = {
    ...buttonBaseStyle,
    background: 'transparent',
    color: '#94a3b8',
  };

  const getButtonStyle = (buttonMode: ViewMode): React.CSSProperties => {
    if (mode === buttonMode) return activeStyle;
    if (hoveredButton === buttonMode) return hoverStyle;
    return inactiveStyle;
  };

  return (
    <div
      className={`sn-view-mode-toggle ${className}`}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        padding: 2,
        background: 'rgba(30, 41, 59, 0.6)',
        borderRadius: 8,
        ...style,
      }}
    >
      <button
        type="button"
        onClick={() => handleModeChange('tree')}
        style={getButtonStyle('tree')}
        title="Tree View - Hierarchical list of canvas items (Ctrl+Shift+V to toggle)"
        aria-pressed={mode === 'tree'}
        onMouseEnter={() => setHoveredButton('tree')}
        onMouseLeave={() => setHoveredButton(null)}
        onFocus={() => setHoveredButton('tree')}
        onBlur={() => setHoveredButton(null)}
      >
        <SNIcon name="gitBranch" size="xs" />
        {!compact && <span>Tree</span>}
      </button>
      <button
        type="button"
        onClick={() => handleModeChange('graph')}
        style={getButtonStyle('graph')}
        title="Graph View - Node-based connection view (Ctrl+Shift+V to toggle)"
        aria-pressed={mode === 'graph'}
        onMouseEnter={() => setHoveredButton('graph')}
        onMouseLeave={() => setHoveredButton(null)}
        onFocus={() => setHoveredButton('graph')}
        onBlur={() => setHoveredButton(null)}
      >
        <SNIcon name="workflow" size="xs" />
        {!compact && <span>Graph</span>}
      </button>
    </div>
  );
};

export default ViewModeToggle;

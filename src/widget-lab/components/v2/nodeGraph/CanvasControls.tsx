/**
 * StickerNest Widget Lab - Canvas Controls
 *
 * Zoom, pan, and grid controls for the node graph view.
 */

import React, { useState } from 'react';
import { SNIcon } from '../../../../shared-ui/SNIcon';
import { theme } from '../../../theme';

// =============================================================================
// CONTROL BUTTON
// =============================================================================

export interface ControlButtonProps {
  icon: string;
  onClick: () => void;
  title?: string;
}

export const ControlButton: React.FC<ControlButtonProps> = ({ icon, onClick, title }) => (
  <button
    onClick={onClick}
    title={title}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 32,
      height: 32,
      padding: 0,
      background: theme.bg.secondary,
      border: `1px solid ${theme.border}`,
      borderRadius: 6,
      color: theme.text.secondary,
      cursor: 'pointer',
      transition: 'all 0.15s',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.background = theme.bg.tertiary;
      e.currentTarget.style.color = theme.text.primary;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.background = theme.bg.secondary;
      e.currentTarget.style.color = theme.text.secondary;
    }}
  >
    <SNIcon name={icon as any} size="sm" />
  </button>
);

// =============================================================================
// SNAP TO GRID TOGGLE
// =============================================================================

export interface SnapToGridToggleProps {
  enabled: boolean;
  showGrid: boolean;
  onToggleSnap: () => void;
  onToggleGrid: () => void;
}

export const SnapToGridToggle: React.FC<SnapToGridToggleProps> = ({
  enabled,
  showGrid,
  onToggleSnap,
  onToggleGrid,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
      }}
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      {/* Main toggle button */}
      <button
        onClick={onToggleSnap}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          height: 32,
          padding: '0 12px',
          background: enabled ? theme.accentPurpleMuted : theme.bg.secondary,
          border: `1px solid ${enabled ? theme.accentPurple : theme.border}`,
          borderRadius: isExpanded ? '6px 0 0 6px' : 6,
          color: enabled ? theme.accentPurple : theme.text.secondary,
          cursor: 'pointer',
          transition: 'all 0.15s',
          fontSize: 12,
          fontWeight: 500,
        }}
        onMouseEnter={(e) => {
          if (!enabled) {
            e.currentTarget.style.background = theme.bg.tertiary;
            e.currentTarget.style.color = theme.text.primary;
          }
        }}
        onMouseLeave={(e) => {
          if (!enabled) {
            e.currentTarget.style.background = theme.bg.secondary;
            e.currentTarget.style.color = theme.text.secondary;
          }
        }}
        title={enabled ? 'Disable snap to grid' : 'Enable snap to grid'}
      >
        <SNIcon name="grid" size="sm" />
        <span>Snap</span>
      </button>

      {/* Expanded options */}
      {isExpanded && (
        <button
          onClick={onToggleGrid}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            height: 32,
            padding: '0 12px',
            background: showGrid ? theme.accentPurpleMuted : theme.bg.secondary,
            border: `1px solid ${showGrid ? theme.accentPurple : theme.border}`,
            borderLeft: 'none',
            borderRadius: '0 6px 6px 0',
            color: showGrid ? theme.accentPurple : theme.text.secondary,
            cursor: 'pointer',
            transition: 'all 0.15s',
            fontSize: 12,
            fontWeight: 500,
          }}
          onMouseEnter={(e) => {
            if (!showGrid) {
              e.currentTarget.style.background = theme.bg.tertiary;
              e.currentTarget.style.color = theme.text.primary;
            }
          }}
          onMouseLeave={(e) => {
            if (!showGrid) {
              e.currentTarget.style.background = theme.bg.secondary;
              e.currentTarget.style.color = theme.text.secondary;
            }
          }}
          title={showGrid ? 'Hide grid overlay' : 'Show grid overlay'}
        >
          <SNIcon name="eye" size="sm" />
        </button>
      )}
    </div>
  );
};

// =============================================================================
// ZOOM CONTROLS
// =============================================================================

export interface ZoomControlsProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  snapToGridEnabled: boolean;
  showGridOverlay: boolean;
  onToggleSnap: () => void;
  onToggleGrid: () => void;
}

export const ZoomControls: React.FC<ZoomControlsProps> = ({
  zoom,
  onZoomIn,
  onZoomOut,
  onReset,
  snapToGridEnabled,
  showGridOverlay,
  onToggleSnap,
  onToggleGrid,
}) => (
  <div
    style={{
      position: 'absolute',
      top: 12,
      right: 12,
      display: 'flex',
      gap: 8,
    }}
  >
    <ControlButton icon="minus" onClick={onZoomOut} title="Zoom out" />
    <div style={{
      padding: '6px 12px',
      background: theme.bg.secondary,
      border: `1px solid ${theme.border}`,
      borderRadius: 6,
      fontSize: 12,
      color: theme.text.secondary,
    }}>
      {Math.round(zoom * 100)}%
    </div>
    <ControlButton icon="plus" onClick={onZoomIn} title="Zoom in" />
    <ControlButton icon="maximize2" onClick={onReset} title="Reset view" />
    <SnapToGridToggle
      enabled={snapToGridEnabled}
      showGrid={showGridOverlay}
      onToggleSnap={onToggleSnap}
      onToggleGrid={onToggleGrid}
    />
  </div>
);

// =============================================================================
// SELECTION COUNT BADGE
// =============================================================================

export interface SelectionBadgeProps {
  count: number;
}

export const SelectionBadge: React.FC<SelectionBadgeProps> = ({ count }) => {
  if (count <= 1) return null;

  return (
    <div
      style={{
        position: 'absolute',
        top: 12,
        left: 12,
        padding: '6px 12px',
        background: theme.accentPurple,
        borderRadius: 6,
        fontSize: 12,
        fontWeight: 500,
        color: '#fff',
      }}
    >
      {count} nodes selected
    </div>
  );
};

// =============================================================================
// MINI MAP (placeholder)
// =============================================================================

export interface MiniMapProps {
  visible: boolean;
}

export const MiniMap: React.FC<MiniMapProps> = ({ visible }) => {
  if (!visible) return null;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: 12,
        right: 12,
        width: 150,
        height: 100,
        background: theme.bg.secondary,
        border: `1px solid ${theme.border}`,
        borderRadius: 8,
        opacity: 0.9,
      }}
    >
      <div style={{
        padding: 8,
        fontSize: 10,
        color: theme.text.tertiary,
        textAlign: 'center',
      }}>
        Mini Map
      </div>
    </div>
  );
};

/**
 * StickerNest v2 - Remote Cursors Component
 *
 * Renders colored cursors for remote collaborators on the canvas.
 * Features:
 * - Smooth cursor animation with interpolation
 * - Username labels near cursors
 * - Selection highlights for selected items
 * - Activity status indicators
 */

import React, { useMemo, useCallback, CSSProperties, memo } from 'react';
import { type CursorState, type SelectionState, usePresenceStore, CURSOR_BROADCAST_INTERVAL } from '../../state/usePresenceStore';

// ============================================
// Types
// ============================================

export interface RemoteCursor {
  userId: string;
  username: string;
  color: string;
  position: { x: number; y: number };
  selection?: string[];
  tool?: string;
  isPressed?: boolean;
}

export interface RemoteCursorsProps {
  /** Cursor data from presence store */
  cursors: CursorState[];
  /** Selection data from presence store */
  selections?: SelectionState[];
  /** Current viewport zoom level */
  zoom?: number;
  /** Whether to show username labels */
  showLabels?: boolean;
  /** Whether to show selection highlights */
  showSelections?: boolean;
  /** Custom cursor size (default: 20) */
  cursorSize?: number;
  /** Animation duration in ms (default: 100) */
  animationDuration?: number;
  /** Optional class name */
  className?: string;
  /** Optional style overrides */
  style?: CSSProperties;
}

// ============================================
// Helper Components
// ============================================

interface CursorIconProps {
  color: string;
  size: number;
  isPressed?: boolean;
}

const CursorIcon = memo<CursorIconProps>(({ color, size, isPressed }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{
      filter: isPressed ? 'brightness(0.8)' : 'none',
      transition: 'filter 0.1s ease',
    }}
  >
    {/* Cursor arrow */}
    <path
      d="M5.5 3.21V20.8c0 .45.54.67.85.35l4.86-4.86a.5.5 0 0 1 .35-.15h6.87c.45 0 .67-.53.35-.85L6.35 2.86a.5.5 0 0 0-.85.35Z"
      fill={color}
      stroke="white"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
));

CursorIcon.displayName = 'CursorIcon';

interface CursorLabelProps {
  name: string;
  color: string;
}

const CursorLabel = memo<CursorLabelProps>(({ name, color }) => (
  <div
    style={{
      position: 'absolute',
      left: 16,
      top: 16,
      backgroundColor: color,
      color: 'white',
      fontSize: 11,
      fontWeight: 500,
      padding: '2px 8px',
      borderRadius: 4,
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
      maxWidth: 120,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
    }}
  >
    {name}
  </div>
));

CursorLabel.displayName = 'CursorLabel';

interface RemoteCursorItemProps {
  cursor: CursorState;
  zoom: number;
  showLabel: boolean;
  cursorSize: number;
  animationDuration: number;
}

const RemoteCursorItem = memo<RemoteCursorItemProps>(({
  cursor,
  zoom,
  showLabel,
  cursorSize,
  animationDuration,
}) => {
  const { getInterpolatedPosition } = usePresenceStore();

  // Get interpolated position for smooth rendering
  const currentTime = Date.now();
  const interpolatedPosition = getInterpolatedPosition(cursor.userId, currentTime);
  const position = interpolatedPosition || cursor.position;

  // Scale cursor size inversely with zoom for consistent visual size
  const scaledSize = cursorSize / zoom;

  return (
    <div
      data-remote-cursor={cursor.userId}
      style={{
        position: 'absolute',
        left: position.x,
        top: position.y,
        transform: `scale(${1 / zoom})`,
        transformOrigin: '0 0',
        pointerEvents: 'none',
        zIndex: 9999,
        transition: `left ${animationDuration}ms ease-out, top ${animationDuration}ms ease-out`,
        opacity: cursor.visible ? 1 : 0,
      }}
    >
      <CursorIcon
        color={cursor.color}
        size={cursorSize}
        isPressed={cursor.isPressed}
      />
      {showLabel && (
        <CursorLabel
          name={cursor.displayName}
          color={cursor.color}
        />
      )}
    </div>
  );
});

RemoteCursorItem.displayName = 'RemoteCursorItem';

interface SelectionHighlightProps {
  selection: SelectionState;
  zoom: number;
}

const SelectionHighlight = memo<SelectionHighlightProps>(({
  selection,
  zoom,
}) => {
  if (!selection.bounds) return null;

  const { x, y, width, height } = selection.bounds;
  const borderWidth = 2 / zoom;

  return (
    <div
      data-remote-selection={selection.userId}
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width,
        height,
        border: `${borderWidth}px solid ${selection.color}`,
        borderRadius: 4 / zoom,
        backgroundColor: `${selection.color}15`,
        pointerEvents: 'none',
        zIndex: 9998,
        boxSizing: 'border-box',
      }}
    >
      {/* Selection label */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: -20 / zoom,
          transform: `scale(${1 / zoom})`,
          transformOrigin: '0 100%',
          backgroundColor: selection.color,
          color: 'white',
          fontSize: 10,
          fontWeight: 500,
          padding: '2px 6px',
          borderRadius: 3,
          whiteSpace: 'nowrap',
          pointerEvents: 'none',
        }}
      >
        {selection.displayName}
      </div>
    </div>
  );
});

SelectionHighlight.displayName = 'SelectionHighlight';

// ============================================
// Main Component
// ============================================

export const RemoteCursors: React.FC<RemoteCursorsProps> = ({
  cursors,
  selections = [],
  zoom = 1,
  showLabels = true,
  showSelections = true,
  cursorSize = 20,
  animationDuration = CURSOR_BROADCAST_INTERVAL * 2,
  className,
  style,
}) => {
  // Filter to only visible cursors
  const visibleCursors = useMemo(() => {
    return cursors.filter(cursor => cursor.visible);
  }, [cursors]);

  // Memoize the render to avoid unnecessary re-renders
  const renderedCursors = useMemo(() => {
    return visibleCursors.map(cursor => (
      <RemoteCursorItem
        key={cursor.userId}
        cursor={cursor}
        zoom={zoom}
        showLabel={showLabels}
        cursorSize={cursorSize}
        animationDuration={animationDuration}
      />
    ));
  }, [visibleCursors, zoom, showLabels, cursorSize, animationDuration]);

  const renderedSelections = useMemo(() => {
    if (!showSelections) return null;

    return selections.map(selection => (
      <SelectionHighlight
        key={selection.userId}
        selection={selection}
        zoom={zoom}
      />
    ));
  }, [selections, showSelections, zoom]);

  if (visibleCursors.length === 0 && selections.length === 0) {
    return null;
  }

  return (
    <div
      className={className}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        overflow: 'visible',
        zIndex: 9997,
        ...style,
      }}
    >
      {renderedSelections}
      {renderedCursors}
    </div>
  );
};

// ============================================
// Connected Component with Presence Store
// ============================================

export interface ConnectedRemoteCursorsProps {
  /** Canvas ID to show cursors for */
  canvasId: string;
  /** Current viewport zoom level */
  zoom?: number;
  /** Whether to show username labels */
  showLabels?: boolean;
  /** Whether to show selection highlights */
  showSelections?: boolean;
  /** Custom cursor size */
  cursorSize?: number;
  /** Animation duration in ms */
  animationDuration?: number;
  /** Optional class name */
  className?: string;
  /** Optional style overrides */
  style?: CSSProperties;
}

export const ConnectedRemoteCursors: React.FC<ConnectedRemoteCursorsProps> = ({
  canvasId,
  ...props
}) => {
  const getCursorsOnCanvas = usePresenceStore((s) => s.getCursorsOnCanvas);
  const getSelectionsOnCanvas = usePresenceStore((s) => s.getSelectionsOnCanvas);

  const cursors = getCursorsOnCanvas(canvasId);
  const selections = getSelectionsOnCanvas(canvasId);

  return (
    <RemoteCursors
      cursors={cursors}
      selections={selections}
      {...props}
    />
  );
};

// ============================================
// Exports
// ============================================

export default RemoteCursors;

// Add CSS animation for cursor pulse
const styleSheet = document.createElement('style');
styleSheet.textContent = `
  @keyframes remote-cursor-pulse {
    0%, 100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.1);
    }
  }

  [data-remote-cursor] {
    will-change: transform, left, top;
  }

  [data-remote-selection] {
    will-change: transform;
  }
`;
if (typeof document !== 'undefined' && !document.querySelector('[data-remote-cursors-styles]')) {
  styleSheet.setAttribute('data-remote-cursors-styles', '');
  document.head.appendChild(styleSheet);
}

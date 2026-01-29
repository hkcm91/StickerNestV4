/**
 * StickerNest v3 - Connection Wire Component
 *
 * Renders an SVG bezier curve between connected slots.
 * Features:
 * - Color coding based on data type
 * - Animated pulse when active (data flowing)
 * - Selection highlight
 * - Click interaction for selection/deletion
 *
 * @module ConnectionWire
 * @version 1.0.0
 */

import React, { useMemo, useCallback } from 'react';
import type { WidgetDataType } from '../../widgets/registry/WidgetCategory';

// =============================================================================
// Types
// =============================================================================

export interface ConnectionWireProps {
  /** Starting X coordinate */
  fromX: number;
  /** Starting Y coordinate */
  fromY: number;
  /** Ending X coordinate */
  toX: number;
  /** Ending Y coordinate */
  toY: number;
  /** Data type for color coding */
  dataType: WidgetDataType | string;
  /** Whether data is actively flowing through this wire */
  isActive?: boolean;
  /** Whether this wire is currently selected */
  isSelected?: boolean;
  /** Whether this wire is being hovered */
  isHovered?: boolean;
  /** Click handler for selection */
  onClick?: () => void;
  /** Double-click handler (e.g., for deletion) */
  onDoubleClick?: () => void;
  /** Unique ID for the wire */
  id?: string;
  /** Custom stroke width */
  strokeWidth?: number;
  /** Whether to show animated flow */
  showFlow?: boolean;
}

// =============================================================================
// Data Type Color Mapping
// =============================================================================

/**
 * Maps data types to their display colors
 */
export const DATA_TYPE_COLORS: Record<string, string> = {
  // Media types - warm colors
  image: '#3b82f6',      // Blue
  audio: '#a855f7',      // Purple
  video: '#ec4899',      // Pink
  animation: '#f97316',  // Orange

  // Text types - cool colors
  text: '#22c55e',       // Green
  richtext: '#14b8a6',   // Teal
  markdown: '#06b6d4',   // Cyan
  pages: '#0ea5e9',      // Sky blue

  // Data types - neutral colors
  'structured-data': '#eab308', // Yellow
  number: '#f59e0b',     // Amber
  boolean: '#84cc16',    // Lime
  color: '#e11d48',      // Rose

  // Collection types - earth tones
  items: '#78716c',      // Stone
  entities: '#a16207',   // Amber dark
  tiles: '#65a30d',      // Lime dark

  // Reference/event types
  'widget-ref': '#8b5cf6', // Violet
  event: '#f43f5e',      // Red
  any: '#94a3b8',        // Slate
};

/**
 * Get color for a data type
 */
export function getDataTypeColor(dataType: string): string {
  return DATA_TYPE_COLORS[dataType] || DATA_TYPE_COLORS.any;
}

// =============================================================================
// Bezier Curve Calculation
// =============================================================================

/**
 * Calculate control points for a smooth bezier curve
 */
function calculateBezierPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number
): string {
  // Calculate horizontal distance for control point offset
  const dx = Math.abs(x2 - x1);
  const dy = Math.abs(y2 - y1);

  // Control point offset - increases with distance
  const offset = Math.min(Math.max(dx * 0.5, 50), 150);

  // Determine control point positions based on relative positions
  let cx1: number, cy1: number, cx2: number, cy2: number;

  if (x2 >= x1) {
    // Target is to the right
    cx1 = x1 + offset;
    cy1 = y1;
    cx2 = x2 - offset;
    cy2 = y2;
  } else {
    // Target is to the left - curve around
    const vertOffset = Math.max(dy * 0.3, 30);
    cx1 = x1 + offset;
    cy1 = y1 + (y2 > y1 ? vertOffset : -vertOffset);
    cx2 = x2 - offset;
    cy2 = y2 + (y2 > y1 ? -vertOffset : vertOffset);
  }

  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

// =============================================================================
// Connection Wire Component
// =============================================================================

export const ConnectionWire: React.FC<ConnectionWireProps> = ({
  fromX,
  fromY,
  toX,
  toY,
  dataType,
  isActive = false,
  isSelected = false,
  isHovered = false,
  onClick,
  onDoubleClick,
  id,
  strokeWidth = 3,
  showFlow = true,
}) => {
  // Calculate the bezier path
  const path = useMemo(() => {
    return calculateBezierPath(fromX, fromY, toX, toY);
  }, [fromX, fromY, toX, toY]);

  // Get color based on data type
  const wireColor = useMemo(() => {
    return getDataTypeColor(dataType);
  }, [dataType]);

  // Calculate gradient ID for unique identification
  const gradientId = useMemo(() => {
    return id ? `wire-gradient-${id}` : `wire-gradient-${Math.random().toString(36).substr(2, 9)}`;
  }, [id]);

  // Calculate path length for animation
  const pathLength = useMemo(() => {
    const dx = toX - fromX;
    const dy = toY - fromY;
    return Math.sqrt(dx * dx + dy * dy) * 1.5; // Approximate bezier length
  }, [fromX, fromY, toX, toY]);

  // Handle click with stop propagation
  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.();
  }, [onClick]);

  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onDoubleClick?.();
  }, [onDoubleClick]);

  // Determine visual state
  const effectiveStrokeWidth = isSelected ? strokeWidth + 2 : isHovered ? strokeWidth + 1 : strokeWidth;
  const opacity = isSelected ? 1 : isHovered ? 0.9 : 0.75;

  return (
    <g className="connection-wire" data-wire-id={id} data-data-type={dataType}>
      {/* Gradient definition for flow animation */}
      <defs>
        <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={wireColor} stopOpacity={0.3} />
          <stop offset="50%" stopColor={wireColor} stopOpacity={1} />
          <stop offset="100%" stopColor={wireColor} stopOpacity={0.3} />
        </linearGradient>

        {/* Glow filter for selected state */}
        {isSelected && (
          <filter id={`${gradientId}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        )}
      </defs>

      {/* Invisible hit area for easier clicking */}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={strokeWidth + 10}
        style={{ cursor: 'pointer' }}
        onClick={handleClick}
        onDoubleClick={handleDoubleClick}
      />

      {/* Selection glow background */}
      {isSelected && (
        <path
          d={path}
          fill="none"
          stroke={wireColor}
          strokeWidth={effectiveStrokeWidth + 4}
          strokeLinecap="round"
          opacity={0.3}
          filter={`url(#${gradientId}-glow)`}
        />
      )}

      {/* Main wire path */}
      <path
        d={path}
        fill="none"
        stroke={wireColor}
        strokeWidth={effectiveStrokeWidth}
        strokeLinecap="round"
        opacity={opacity}
        style={{
          transition: 'stroke-width 0.15s ease, opacity 0.15s ease',
        }}
      />

      {/* Animated flow indicator */}
      {isActive && showFlow && (
        <path
          d={path}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={effectiveStrokeWidth - 1}
          strokeLinecap="round"
          strokeDasharray={`${pathLength * 0.1} ${pathLength * 0.9}`}
          style={{
            animation: 'wire-flow 1.5s linear infinite',
          }}
        />
      )}

      {/* Start point indicator */}
      <circle
        cx={fromX}
        cy={fromY}
        r={isSelected ? 6 : 4}
        fill={wireColor}
        opacity={opacity}
        style={{ transition: 'r 0.15s ease' }}
      />

      {/* End point indicator */}
      <circle
        cx={toX}
        cy={toY}
        r={isSelected ? 6 : 4}
        fill={wireColor}
        opacity={opacity}
        style={{ transition: 'r 0.15s ease' }}
      />

      {/* CSS animation keyframes (injected once) */}
      <style>
        {`
          @keyframes wire-flow {
            0% { stroke-dashoffset: ${pathLength}; }
            100% { stroke-dashoffset: 0; }
          }
        `}
      </style>
    </g>
  );
};

// =============================================================================
// Wire Container Component
// =============================================================================

export interface WireContainerProps {
  /** Width of the SVG container */
  width: number;
  /** Height of the SVG container */
  height: number;
  /** Children (ConnectionWire components) */
  children: React.ReactNode;
  /** Click handler for background (deselect) */
  onBackgroundClick?: () => void;
  /** Additional class name */
  className?: string;
}

/**
 * Container component for rendering multiple wires
 */
export const WireContainer: React.FC<WireContainerProps> = ({
  width,
  height,
  children,
  onBackgroundClick,
  className = '',
}) => {
  return (
    <svg
      width={width}
      height={height}
      className={`wire-container ${className}`}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        pointerEvents: 'none',
        overflow: 'visible',
        zIndex: 100,
      }}
      onClick={onBackgroundClick}
    >
      <g style={{ pointerEvents: 'auto' }}>
        {children}
      </g>
    </svg>
  );
};

// =============================================================================
// Temporary Wire (for drag preview)
// =============================================================================

export interface TempWireProps {
  /** Starting X coordinate */
  fromX: number;
  /** Starting Y coordinate */
  fromY: number;
  /** Current mouse X coordinate */
  toX: number;
  /** Current mouse Y coordinate */
  toY: number;
  /** Data type for color coding */
  dataType: WidgetDataType | string;
  /** Whether target is valid */
  isValid?: boolean;
}

/**
 * Temporary wire shown during drag operations
 */
export const TempWire: React.FC<TempWireProps> = ({
  fromX,
  fromY,
  toX,
  toY,
  dataType,
  isValid = true,
}) => {
  const path = useMemo(() => {
    return calculateBezierPath(fromX, fromY, toX, toY);
  }, [fromX, fromY, toX, toY]);

  const wireColor = isValid ? getDataTypeColor(dataType) : '#ef4444';

  return (
    <g className="temp-wire">
      <path
        d={path}
        fill="none"
        stroke={wireColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray="8 4"
        opacity={0.6}
        style={{
          animation: 'temp-wire-dash 0.5s linear infinite',
        }}
      />
      <circle cx={fromX} cy={fromY} r={4} fill={wireColor} opacity={0.8} />
      <circle cx={toX} cy={toY} r={4} fill={wireColor} opacity={0.5} />
      <style>
        {`
          @keyframes temp-wire-dash {
            0% { stroke-dashoffset: 12; }
            100% { stroke-dashoffset: 0; }
          }
        `}
      </style>
    </g>
  );
};

export default ConnectionWire;

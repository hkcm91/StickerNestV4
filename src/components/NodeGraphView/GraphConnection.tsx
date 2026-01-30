/**
 * StickerNest - GraphConnection Component
 * Renders a connection line between two ports in the graph view
 */

import React, { useMemo } from 'react';

export interface ConnectionPoint {
  x: number;
  y: number;
}

export interface GraphConnectionProps {
  /** Starting point (output port position) */
  from: ConnectionPoint;
  /** Ending point (input port position) */
  to: ConnectionPoint;
  /** Connection color */
  color?: string;
  /** Whether the connection is selected */
  isSelected?: boolean;
  /** Whether the connection is highlighted */
  isHighlighted?: boolean;
  /** Whether this is a temporary/preview connection */
  isPreview?: boolean;
  /** Whether the connection has an error */
  hasError?: boolean;
  /** Connection ID for events */
  connectionId?: string;
  /** Called when connection is clicked */
  onClick?: (connectionId: string) => void;
}

/**
 * Calculate a smooth bezier curve between two points
 */
function calculateBezierPath(from: ConnectionPoint, to: ConnectionPoint): string {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;

  // Control point offset based on distance
  const controlOffset = Math.min(Math.abs(deltaX) * 0.5, 150);

  // For connections going backwards (right to left), use different curve
  const isBackwards = deltaX < 0;

  if (isBackwards) {
    // Loop around for backwards connections
    const loopHeight = Math.max(50, Math.abs(deltaY) * 0.3);
    return `M ${from.x} ${from.y}
            C ${from.x + 80} ${from.y},
              ${from.x + 80} ${from.y - loopHeight},
              ${from.x} ${from.y - loopHeight}
            L ${to.x} ${to.y - loopHeight}
            C ${to.x - 80} ${to.y - loopHeight},
              ${to.x - 80} ${to.y},
              ${to.x} ${to.y}`;
  }

  // Standard forward connection with smooth curve
  return `M ${from.x} ${from.y}
          C ${from.x + controlOffset} ${from.y},
            ${to.x - controlOffset} ${to.y},
            ${to.x} ${to.y}`;
}

export const GraphConnection: React.FC<GraphConnectionProps> = ({
  from,
  to,
  color = '#8b5cf6',
  isSelected = false,
  isHighlighted = false,
  isPreview = false,
  hasError = false,
  connectionId,
  onClick,
}) => {
  const path = useMemo(() => calculateBezierPath(from, to), [from, to]);

  const strokeColor = hasError ? '#ef4444' : color;
  const strokeWidth = isSelected || isHighlighted ? 3 : 2;
  const opacity = isPreview ? 0.5 : 1;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (connectionId) {
      onClick?.(connectionId);
    }
  };

  const glowFilter = isHighlighted || isSelected ? 'url(#connectionGlow)' : undefined;

  return (
    <g onClick={handleClick} style={{ cursor: connectionId ? 'pointer' : 'default' }}>
      {/* Glow filter definition */}
      <defs>
        <filter id="connectionGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Invisible wider path for easier clicking */}
      {connectionId && (
        <path
          d={path}
          fill="none"
          stroke="transparent"
          strokeWidth={20}
          style={{ cursor: 'pointer' }}
        />
      )}

      {/* Main connection path */}
      <path
        d={path}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        opacity={opacity}
        filter={glowFilter}
        style={{
          transition: 'stroke-width 0.15s ease, opacity 0.15s ease',
        }}
      />

      {/* Animated flow indicator for active connections */}
      {isHighlighted && !isPreview && (
        <circle r="4" fill={strokeColor}>
          <animateMotion
            dur="1.5s"
            repeatCount="indefinite"
            path={path}
          />
        </circle>
      )}

      {/* Error indicator */}
      {hasError && (
        <g transform={`translate(${(from.x + to.x) / 2}, ${(from.y + to.y) / 2})`}>
          <circle r="8" fill="#ef4444" />
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fill="white"
            fontSize="10"
            fontWeight="bold"
          >
            !
          </text>
        </g>
      )}
    </g>
  );
};

export default GraphConnection;

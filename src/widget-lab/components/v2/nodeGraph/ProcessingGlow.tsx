/**
 * StickerNest Widget Lab - Processing Glow
 *
 * Wrapper component that adds a pulsing glow effect to nodes
 * when they are actively processing data.
 */

import React from 'react';
import { theme } from '../../../theme';

// =============================================================================
// TYPES
// =============================================================================

export interface ProcessingGlowProps {
  /** Whether the node is currently processing */
  isProcessing: boolean;
  /** Children to wrap with the glow effect */
  children: React.ReactNode;
  /** Glow color. Defaults to green for processing */
  color?: string;
  /** Intensity of the glow (1-10). Defaults to 5 */
  intensity?: number;
  /** Additional styles for the wrapper */
  style?: React.CSSProperties;
  /** Additional class name */
  className?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const ProcessingGlow: React.FC<ProcessingGlowProps> = ({
  isProcessing,
  children,
  color = theme.success,
  intensity = 5,
  style,
  className,
}) => {
  const glowSize = intensity * 2; // 2-20px range
  const glowOpacity = intensity / 10; // 0.1-1.0 range

  const processingStyles: React.CSSProperties = isProcessing
    ? {
        animation: 'sn-node-heartbeat 1.5s ease-in-out infinite',
        boxShadow: `
          0 0 ${glowSize}px rgba(34, 197, 94, ${glowOpacity}),
          0 0 ${glowSize * 2}px rgba(34, 197, 94, ${glowOpacity * 0.5}),
          inset 0 0 ${glowSize / 2}px rgba(34, 197, 94, ${glowOpacity * 0.3})
        `,
      }
    : {};

  return (
    <div
      className={`sn-processing-glow ${isProcessing ? 'sn-processing-active' : ''} ${className || ''}`}
      style={{
        ...style,
        ...processingStyles,
        transition: isProcessing ? undefined : 'box-shadow 0.3s ease-out',
        borderRadius: 'inherit',
      }}
    >
      {children}
    </div>
  );
};

// =============================================================================
// SVG GLOW FILTER (For use within SVG context)
// =============================================================================

export interface SvgGlowFilterProps {
  /** Unique ID for the filter */
  filterId: string;
  /** Glow color */
  color?: string;
  /** Blur amount for the glow */
  blur?: number;
}

/**
 * SVG filter definition for glow effects.
 * Use this within an SVG <defs> element.
 */
export const SvgGlowFilter: React.FC<SvgGlowFilterProps> = ({
  filterId,
  color = theme.success,
  blur = 4,
}) => {
  return (
    <filter id={filterId} x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur in="SourceGraphic" stdDeviation={blur} result="blur" />
      <feFlood floodColor={color} floodOpacity="0.6" result="color" />
      <feComposite in="color" in2="blur" operator="in" result="glow" />
      <feMerge>
        <feMergeNode in="glow" />
        <feMergeNode in="glow" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  );
};

// =============================================================================
// PROCESSING INDICATOR DOT
// =============================================================================

export interface ProcessingDotProps {
  /** X position */
  x: number;
  /** Y position */
  y: number;
  /** Whether actively processing */
  isProcessing: boolean;
  /** Size of the dot */
  size?: number;
}

/**
 * Small animated dot indicator for processing state.
 * Can be positioned on a node to show activity.
 */
export const ProcessingDot: React.FC<ProcessingDotProps> = ({
  x,
  y,
  isProcessing,
  size = 8,
}) => {
  if (!isProcessing) return null;

  return (
    <g className="sn-processing-dot">
      {/* Outer pulsing ring */}
      <circle
        cx={x}
        cy={y}
        r={size}
        fill="none"
        stroke={theme.success}
        strokeWidth={1.5}
        style={{
          animation: 'sn-node-heartbeat 1.5s ease-in-out infinite',
          transformOrigin: `${x}px ${y}px`,
        }}
      />
      {/* Inner solid dot */}
      <circle
        cx={x}
        cy={y}
        r={size / 2}
        fill={theme.success}
        style={{
          animation: 'sn-node-heartbeat 1.5s ease-in-out infinite',
          animationDelay: '0.15s',
          transformOrigin: `${x}px ${y}px`,
        }}
      />
    </g>
  );
};

// =============================================================================
// NODE ACTIVITY BORDER
// =============================================================================

export interface ActivityBorderProps {
  /** Width of the node */
  width: number;
  /** Height of the node */
  height: number;
  /** Border radius */
  borderRadius?: number;
  /** Whether the node is active */
  isActive: boolean;
  /** Activity type affects color */
  activityType?: 'processing' | 'receiving' | 'sending' | 'error';
}

/**
 * Animated border overlay for nodes showing activity.
 * Renders as an SVG rect with animated stroke.
 */
export const ActivityBorder: React.FC<ActivityBorderProps> = ({
  width,
  height,
  borderRadius = 12,
  isActive,
  activityType = 'processing',
}) => {
  if (!isActive) return null;

  const colors = {
    processing: theme.success,
    receiving: '#3B82F6', // Blue
    sending: '#8B5CF6', // Purple
    error: theme.error,
  };

  const color = colors[activityType];

  return (
    <svg
      className="sn-activity-border"
      style={{
        position: 'absolute',
        top: -2,
        left: -2,
        width: width + 4,
        height: height + 4,
        pointerEvents: 'none',
        zIndex: 10,
      }}
    >
      <rect
        x={1}
        y={1}
        width={width + 2}
        height={height + 2}
        rx={borderRadius}
        ry={borderRadius}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeDasharray="8 4"
        style={{
          animation: 'sn-activity-dash 0.8s linear infinite',
        }}
      />
    </svg>
  );
};

export default ProcessingGlow;

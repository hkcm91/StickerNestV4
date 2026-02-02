/**
 * StickerNest Widget Lab - Ripple Effect
 *
 * SVG-based ripple animation component for port activity visualization.
 * Renders expanding concentric circles that fade out when data flows through a port.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { theme } from '../../../theme';

// =============================================================================
// TYPES
// =============================================================================

export interface RippleEffectProps {
  /** X position (center of ripple) */
  x: number;
  /** Y position (center of ripple) */
  y: number;
  /** Color of the ripple. Defaults to theme accent purple */
  color?: string;
  /** Whether the ripple is active (triggers animation) */
  active: boolean;
  /** Callback when ripple animation completes */
  onComplete?: () => void;
  /** Base radius for the ripple rings */
  baseRadius?: number;
  /** Animation duration in milliseconds */
  duration?: number;
  /** Number of concentric rings */
  ringCount?: number;
}

interface RippleRing {
  id: string;
  startTime: number;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const RippleEffect: React.FC<RippleEffectProps> = ({
  x,
  y,
  color = theme.accentPurple,
  active,
  onComplete,
  baseRadius = 12,
  duration = 400,
  ringCount = 3,
}) => {
  const [rings, setRings] = useState<RippleRing[]>([]);
  const [animationKey, setAnimationKey] = useState(0);

  // Trigger new ripple when active becomes true
  useEffect(() => {
    if (active) {
      const newRings: RippleRing[] = [];
      const now = Date.now();

      // Stagger the rings slightly
      for (let i = 0; i < ringCount; i++) {
        newRings.push({
          id: `${now}-${i}`,
          startTime: now + i * 50, // 50ms stagger between rings
        });
      }

      setRings(newRings);
      setAnimationKey((k) => k + 1);

      // Clear rings and call onComplete after animation
      const timer = setTimeout(() => {
        setRings([]);
        onComplete?.();
      }, duration + ringCount * 50);

      return () => clearTimeout(timer);
    }
  }, [active, duration, ringCount, onComplete]);

  if (rings.length === 0) return null;

  return (
    <g className="sn-ripple-effect">
      {rings.map((ring, index) => (
        <circle
          key={ring.id}
          cx={x}
          cy={y}
          r={baseRadius}
          fill="none"
          stroke={color}
          strokeWidth={2}
          style={{
            animationName: 'sn-port-ripple',
            animationDuration: `${duration}ms`,
            animationTimingFunction: 'cubic-bezier(0.4, 0, 0.2, 1)',
            animationDelay: `${index * 50}ms`,
            animationFillMode: 'forwards',
          }}
        />
      ))}
    </g>
  );
};

// =============================================================================
// MULTI-RIPPLE MANAGER
// =============================================================================

export interface RippleInstance {
  id: string;
  x: number;
  y: number;
  color: string;
  timestamp: number;
}

export interface MultiRippleRendererProps {
  /** Array of ripple instances to render */
  ripples: RippleInstance[];
  /** Callback when a ripple completes */
  onRippleComplete?: (id: string) => void;
  /** Animation duration in milliseconds */
  duration?: number;
}

/**
 * Renders multiple ripple effects, useful for rendering all active port ripples
 */
export const MultiRippleRenderer: React.FC<MultiRippleRendererProps> = ({
  ripples,
  onRippleComplete,
  duration = 400,
}) => {
  const handleComplete = useCallback(
    (id: string) => {
      onRippleComplete?.(id);
    },
    [onRippleComplete]
  );

  return (
    <g className="sn-multi-ripple-container">
      {ripples.map((ripple) => (
        <RippleEffect
          key={ripple.id}
          x={ripple.x}
          y={ripple.y}
          color={ripple.color}
          active={true}
          duration={duration}
          onComplete={() => handleComplete(ripple.id)}
        />
      ))}
    </g>
  );
};

// =============================================================================
// DATA TYPE COLORS
// =============================================================================

/** Get ripple color based on data type */
export const getDataTypeColor = (dataType?: string): string => {
  switch (dataType) {
    case 'string':
      return '#3B82F6'; // Blue
    case 'number':
      return '#10B981'; // Green
    case 'boolean':
      return '#F59E0B'; // Amber
    case 'object':
      return '#8B5CF6'; // Purple
    case 'array':
      return '#EC4899'; // Pink
    case 'event':
      return '#EF4444'; // Red
    case 'image':
      return '#06B6D4'; // Cyan
    default:
      return theme.accentPurple;
  }
};

export default RippleEffect;

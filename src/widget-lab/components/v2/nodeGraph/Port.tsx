/**
 * StickerNest Widget Lab - Port Component
 *
 * Renders input/output ports on graph nodes with shape differentiation
 * and data type color coding.
 *
 * - Input ports: rounded rectangle with LEFT notch (arrow pointing inward)
 * - Output ports: rounded rectangle with RIGHT tab (arrow pointing outward)
 */

import React, { useState } from 'react';
import { theme, dataTypeColors, type PortDataType } from '../../../theme';
import { usePortHighlightStore } from '../../../stores/usePortHighlightStore';

// =============================================================================
// TYPES
// =============================================================================

export interface PortProps {
  nodeId: string;
  portId: string;
  direction: 'input' | 'output';
  dataType: PortDataType;
  isConnected: boolean;
  onDragStart: (e: React.MouseEvent) => void;
  onHover: () => void;
  onLeave: () => void;
  style?: React.CSSProperties;
  /** Property name for cross-highlight coordination with Inspector */
  propertyName?: string;
}

// =============================================================================
// PORT SHAPE PATHS
// =============================================================================

/**
 * Input port shape: rounded rectangle with LEFT notch (arrow pointing in)
 * Roughly 24x20 pixels
 */
const InputPortPath: React.FC<{ fill: string; stroke: string }> = ({ fill, stroke }) => (
  <path
    d={`
      M 6 0
      H 22
      Q 24 0 24 2
      V 18
      Q 24 20 22 20
      H 6
      Q 4 20 4 18
      V 13
      L 0 10
      L 4 7
      V 2
      Q 4 0 6 0
      Z
    `}
    fill={fill}
    stroke={stroke}
    strokeWidth={2}
  />
);

/**
 * Output port shape: rounded rectangle with RIGHT tab (arrow pointing out)
 * Roughly 24x20 pixels
 */
const OutputPortPath: React.FC<{ fill: string; stroke: string }> = ({ fill, stroke }) => (
  <path
    d={`
      M 2 0
      H 18
      Q 20 0 20 2
      V 7
      L 24 10
      L 20 13
      V 18
      Q 20 20 18 20
      H 2
      Q 0 20 0 18
      V 2
      Q 0 0 2 0
      Z
    `}
    fill={fill}
    stroke={stroke}
    strokeWidth={2}
  />
);

// =============================================================================
// PORT COMPONENT
// =============================================================================

export const Port: React.FC<PortProps> = ({
  nodeId,
  portId,
  direction,
  dataType,
  isConnected,
  onDragStart,
  onHover,
  onLeave,
  style,
  propertyName,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const { setHighlight, clearHighlight, highlightedPort } = usePortHighlightStore();

  // Check if this port is highlighted from the inspector
  const isHighlightedFromInspector = propertyName !== undefined &&
    highlightedPort?.widgetId === nodeId &&
    highlightedPort?.propertyName === propertyName &&
    highlightedPort?.source === 'inspector';

  // Determine if port should show highlight (either from hover or inspector)
  const showHighlight = isHovered || isHighlightedFromInspector;

  const typeColor = dataTypeColors[dataType] || dataTypeColors.unknown;
  const borderColor = isConnected ? typeColor : theme.accentPurple;
  const fillColor = showHighlight ? borderColor : theme.bg.secondary;

  const handleMouseEnter = () => {
    setIsHovered(true);
    onHover();
    // Set highlight from graph source if we have a property name
    if (propertyName) {
      setHighlight({
        widgetId: nodeId,
        propertyName,
        direction,
        source: 'graph',
      });
    }
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    onLeave();
    // Clear highlight when leaving
    if (propertyName) {
      clearHighlight();
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDragStart(e);
  };

  // Positioning based on direction
  const positionStyle: React.CSSProperties = direction === 'input'
    ? { left: -14, top: 10 }
    : { right: -14, top: 10 };

  // Enhanced glow effect when highlighted from inspector
  const glowFilter = isHighlightedFromInspector
    ? `drop-shadow(0 0 8px ${theme.accentPurple}) drop-shadow(0 0 12px ${theme.accentPurple}80)`
    : isHovered
      ? `drop-shadow(0 0 6px ${borderColor}80)`
      : 'none';

  return (
    <div
      style={{
        position: 'absolute',
        width: 28,
        height: 24,
        cursor: 'crosshair',
        zIndex: 100,
        transition: 'transform 0.1s, filter 0.15s',
        transform: showHighlight ? 'scale(1.15)' : 'scale(1)',
        filter: glowFilter,
        ...positionStyle,
        ...style,
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseDown={handleMouseDown}
      title={`${direction === 'input' ? 'Input' : 'Output'} port (${dataType}) - drag to connect`}
      data-port-id={portId}
      data-port-direction={direction}
      data-node-id={nodeId}
    >
      <svg
        width="24"
        height="20"
        viewBox="0 0 24 20"
        style={{
          display: 'block',
          overflow: 'visible',
        }}
      >
        {direction === 'input' ? (
          <InputPortPath fill={fillColor} stroke={borderColor} />
        ) : (
          <OutputPortPath fill={fillColor} stroke={borderColor} />
        )}
      </svg>
    </div>
  );
};

export default Port;

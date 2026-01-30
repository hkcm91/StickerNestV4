/**
 * StickerNest - GraphPort Component
 * Represents an input or output port on a graph node
 */

import React, { useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';

export interface GraphPortProps {
  /** Port identifier */
  portId: string;
  /** Port name for display */
  name: string;
  /** Port direction */
  direction: 'input' | 'output';
  /** Port data type */
  dataType?: string;
  /** Whether the port is connected */
  isConnected?: boolean;
  /** Whether the port is highlighted */
  isHighlighted?: boolean;
  /** Whether the port is compatible with current drag */
  isCompatible?: boolean;
  /** Called when port is clicked */
  onClick?: (portId: string, direction: 'input' | 'output') => void;
  /** Called when drag starts from port */
  onDragStart?: (portId: string, direction: 'input' | 'output', e: React.MouseEvent) => void;
  /** Called when something is dropped on port */
  onDrop?: (portId: string, direction: 'input' | 'output') => void;
}

const PORT_COLORS: Record<string, string> = {
  string: '#22c55e',
  number: '#3b82f6',
  boolean: '#f59e0b',
  object: '#8b5cf6',
  array: '#ec4899',
  any: '#6b7280',
  trigger: '#ef4444',
  image: '#14b8a6',
  audio: '#f97316',
  video: '#06b6d4',
};

export const GraphPort: React.FC<GraphPortProps> = ({
  portId,
  name,
  direction,
  dataType = 'any',
  isConnected = false,
  isHighlighted = false,
  isCompatible,
  onClick,
  onDragStart,
  onDrop,
}) => {
  const portColor = PORT_COLORS[dataType] || PORT_COLORS.any;

  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(portId, direction);
  }, [portId, direction, onClick]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onDragStart?.(portId, direction, e);
  }, [portId, direction, onDragStart]);

  const handleDrop = useCallback(() => {
    onDrop?.(portId, direction);
  }, [portId, direction, onDrop]);

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 0',
    flexDirection: direction === 'input' ? 'row' : 'row-reverse',
  };

  const portDotStyle: React.CSSProperties = {
    width: 12,
    height: 12,
    borderRadius: '50%',
    background: isConnected ? portColor : 'transparent',
    border: `2px solid ${portColor}`,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    boxShadow: isHighlighted
      ? `0 0 8px ${portColor}, 0 0 16px ${portColor}40`
      : isConnected
        ? `0 0 4px ${portColor}60`
        : 'none',
    transform: isHighlighted ? 'scale(1.2)' : 'scale(1)',
    opacity: isCompatible === false ? 0.3 : 1,
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.7)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    maxWidth: 80,
  };

  const typeStyle: React.CSSProperties = {
    fontSize: 9,
    color: portColor,
    opacity: 0.8,
    fontFamily: 'monospace',
    marginLeft: direction === 'input' ? 0 : 'auto',
    marginRight: direction === 'output' ? 0 : 'auto',
  };

  return (
    <div style={containerStyle}>
      <div
        style={portDotStyle}
        onClick={handleClick}
        onMouseDown={handleMouseDown}
        onMouseUp={handleDrop}
        title={`${name} (${dataType})`}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <span style={labelStyle}>{name}</span>
        <span style={typeStyle}>{dataType}</span>
      </div>
    </div>
  );
};

export default GraphPort;

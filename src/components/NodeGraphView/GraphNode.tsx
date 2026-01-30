/**
 * StickerNest - GraphNode Component
 * Represents a single widget node in the graph view
 */

import React, { useCallback } from 'react';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';
import { GraphPort } from './GraphPort';
import type { WidgetCategory } from '../../types/widgetCategory';

export interface PortDefinition {
  id: string;
  name: string;
  dataType: string;
  isConnected?: boolean;
}

export interface GraphNodeProps {
  /** Node identifier */
  nodeId: string;
  /** Display name */
  name: string;
  /** Widget category */
  category?: WidgetCategory;
  /** Node position */
  x: number;
  y: number;
  /** Node dimensions */
  width?: number;
  height?: number;
  /** Input ports */
  inputs?: PortDefinition[];
  /** Output ports */
  outputs?: PortDefinition[];
  /** Whether the node is selected */
  isSelected?: boolean;
  /** Whether the node is hovered */
  isHovered?: boolean;
  /** Connection status */
  connectionStatus?: 'connected' | 'partial' | 'disconnected' | 'error';
  /** Called when node is clicked */
  onClick?: (nodeId: string) => void;
  /** Called when drag starts */
  onDragStart?: (nodeId: string, e: React.MouseEvent) => void;
  /** Called when port is clicked */
  onPortClick?: (nodeId: string, portId: string, direction: 'input' | 'output') => void;
  /** Called when port drag starts */
  onPortDragStart?: (nodeId: string, portId: string, direction: 'input' | 'output', e: React.MouseEvent) => void;
}

const CATEGORY_COLORS: Record<WidgetCategory, string> = {
  display: '#3b82f6',
  create: '#22c55e',
  data: '#f59e0b',
  logic: '#8b5cf6',
  layout: '#ec4899',
  connect: '#14b8a6',
  world: '#6366f1',
};

const CATEGORY_ICONS: Record<WidgetCategory, IconName> = {
  display: 'eye',
  create: 'paintBrush',
  data: 'database',
  logic: 'cpu',
  layout: 'layoutGrid',
  connect: 'link',
  world: 'globe',
};

const STATUS_COLORS: Record<string, string> = {
  connected: '#22c55e',
  partial: '#f59e0b',
  disconnected: '#6b7280',
  error: '#ef4444',
};

export const GraphNode: React.FC<GraphNodeProps> = ({
  nodeId,
  name,
  category = 'display',
  x,
  y,
  width = 200,
  height = 80,
  inputs = [],
  outputs = [],
  isSelected = false,
  isHovered = false,
  connectionStatus = 'disconnected',
  onClick,
  onDragStart,
  onPortClick,
  onPortDragStart,
}) => {
  const categoryColor = CATEGORY_COLORS[category];
  const categoryIcon = CATEGORY_ICONS[category];
  const statusColor = STATUS_COLORS[connectionStatus];

  // Calculate dynamic height based on ports
  const portCount = Math.max(inputs.length, outputs.length);
  const dynamicHeight = Math.max(height, 60 + portCount * 28);

  // Stop propagation to prevent container's onClick from clearing selection
  // when clicking on a node
  const handleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(nodeId);
  }, [nodeId, onClick]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0) {
      onDragStart?.(nodeId, e);
    }
  }, [nodeId, onDragStart]);

  const handlePortClick = useCallback((portId: string, direction: 'input' | 'output') => {
    onPortClick?.(nodeId, portId, direction);
  }, [nodeId, onPortClick]);

  const handlePortDragStart = useCallback((portId: string, direction: 'input' | 'output', e: React.MouseEvent) => {
    onPortDragStart?.(nodeId, portId, direction, e);
  }, [nodeId, onPortDragStart]);

  const containerStyle: React.CSSProperties = {
    position: 'absolute',
    left: x,
    top: y,
    width,
    minHeight: dynamicHeight,
    background: 'rgba(20, 20, 30, 0.95)',
    border: `2px solid ${isSelected ? categoryColor : 'rgba(255, 255, 255, 0.1)'}`,
    borderRadius: 12,
    overflow: 'hidden',
    cursor: 'move',
    boxShadow: isSelected
      ? `0 0 20px ${categoryColor}40, 0 8px 32px rgba(0, 0, 0, 0.4)`
      : isHovered
        ? '0 8px 32px rgba(0, 0, 0, 0.4)'
        : '0 4px 16px rgba(0, 0, 0, 0.3)',
    transition: 'box-shadow 0.2s ease, border-color 0.2s ease',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 12px',
    background: `linear-gradient(135deg, ${categoryColor}20, transparent)`,
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const iconContainerStyle: React.CSSProperties = {
    width: 28,
    height: 28,
    borderRadius: 6,
    background: `${categoryColor}30`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  const titleStyle: React.CSSProperties = {
    flex: 1,
    fontSize: 12,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.95)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  };

  const statusDotStyle: React.CSSProperties = {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: statusColor,
    boxShadow: `0 0 6px ${statusColor}`,
  };

  const bodyStyle: React.CSSProperties = {
    display: 'flex',
    padding: '8px 0',
  };

  const portsColumnStyle: React.CSSProperties = {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  };

  const inputsStyle: React.CSSProperties = {
    ...portsColumnStyle,
    paddingLeft: 8,
  };

  const outputsStyle: React.CSSProperties = {
    ...portsColumnStyle,
    paddingRight: 8,
    alignItems: 'flex-end',
  };

  return (
    <div
      style={containerStyle}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
    >
      {/* Header */}
      <div style={headerStyle}>
        <div style={iconContainerStyle}>
          <SNIcon name={categoryIcon} size={14} style={{ color: categoryColor }} />
        </div>
        <div style={titleStyle}>{name}</div>
        <div style={statusDotStyle} title={connectionStatus} />
      </div>

      {/* Body with ports */}
      <div style={bodyStyle}>
        {/* Input ports */}
        <div style={inputsStyle}>
          {inputs.map(port => (
            <GraphPort
              key={port.id}
              portId={port.id}
              name={port.name}
              direction="input"
              dataType={port.dataType}
              isConnected={port.isConnected}
              onClick={handlePortClick}
              onDragStart={handlePortDragStart}
            />
          ))}
        </div>

        {/* Output ports */}
        <div style={outputsStyle}>
          {outputs.map(port => (
            <GraphPort
              key={port.id}
              portId={port.id}
              name={port.name}
              direction="output"
              dataType={port.dataType}
              isConnected={port.isConnected}
              onClick={handlePortClick}
              onDragStart={handlePortDragStart}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default GraphNode;

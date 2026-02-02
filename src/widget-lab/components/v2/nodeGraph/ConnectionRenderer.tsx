/**
 * StickerNest Widget Lab - Connection Renderer
 *
 * Renders SVG connections between nodes in the graph view.
 */

import React from 'react';
import { theme } from '../../../theme';
import type { GraphNode, GraphConnection, ConnectionValidationResult, DragState, HoveredPort } from './types';

// =============================================================================
// TYPES
// =============================================================================

export interface ConnectionSuggestion {
  id: string;
  sourceNodeId: string;
  sourcePort: { name: string };
  targetNodeId: string;
  targetPort: { name: string };
  compatibility: number;
}

export interface ConnectionRendererProps {
  connections: GraphConnection[];
  nodes: GraphNode[];
  selectedConnectionId?: string | null;
  hoveredConnectionId: string | null;
  connectionValidation?: Map<string, ConnectionValidationResult>;
  animateConnections: boolean;
  onSelectConnection?: (connectionId: string | null) => void;
  onConnectionContextMenu?: (connectionId: string, position: { x: number; y: number }) => void;
  onHoverConnection: (connectionId: string | null) => void;
}

// =============================================================================
// MAIN CONNECTION RENDERER
// =============================================================================

export const ConnectionRenderer: React.FC<ConnectionRendererProps> = ({
  connections,
  nodes,
  selectedConnectionId,
  hoveredConnectionId,
  connectionValidation,
  animateConnections,
  onSelectConnection,
  onConnectionContextMenu,
  onHoverConnection,
}) => {
  return (
    <>
      {connections.map(conn => {
        const fromNode = nodes.find(n => n.id === conn.from.nodeId);
        const toNode = nodes.find(n => n.id === conn.to.nodeId);
        if (!fromNode || !toNode) return null;

        return (
          <ConnectionLine
            key={conn.id}
            connection={conn}
            fromNode={fromNode}
            toNode={toNode}
            isSelected={selectedConnectionId === conn.id}
            isHovered={hoveredConnectionId === conn.id}
            validation={connectionValidation?.get(conn.id)}
            animateConnections={animateConnections}
            onSelect={() => onSelectConnection?.(selectedConnectionId === conn.id ? null : conn.id)}
            onContextMenu={(position) => {
              onSelectConnection?.(conn.id);
              onConnectionContextMenu?.(conn.id, position);
            }}
            onMouseEnter={() => onHoverConnection(conn.id)}
            onMouseLeave={() => onHoverConnection(null)}
          />
        );
      })}
    </>
  );
};

// =============================================================================
// SINGLE CONNECTION LINE
// =============================================================================

interface ConnectionLineProps {
  connection: GraphConnection;
  fromNode: GraphNode;
  toNode: GraphNode;
  isSelected: boolean;
  isHovered: boolean;
  validation?: ConnectionValidationResult;
  animateConnections: boolean;
  onSelect: () => void;
  onContextMenu: (position: { x: number; y: number }) => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

const ConnectionLine: React.FC<ConnectionLineProps> = ({
  connection: conn,
  fromNode,
  toNode,
  isSelected,
  isHovered,
  validation,
  animateConnections,
  onSelect,
  onContextMenu,
  onMouseEnter,
  onMouseLeave,
}) => {
  const startX = fromNode.x + fromNode.width;
  const startY = fromNode.y + fromNode.height / 2;
  const endX = toNode.x;
  const endY = toNode.y + 30;

  const controlX1 = startX + 50;
  const controlX2 = endX - 50;

  const pathD = `M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`;

  const isPlannedConnection = conn.isPlanned || conn.type === 'planned';
  const isPipelineConnection = conn.type === 'pipeline';
  const hasError = validation && !validation.valid;

  // Determine stroke color based on state
  let strokeColor: string;
  if (hasError) {
    strokeColor = '#EF4444'; // Red for errors
  } else if (isSelected) {
    strokeColor = '#10B981'; // Green for selected
  } else if (isHovered) {
    strokeColor = theme.accentPurple; // Purple for hover
  } else if (isPlannedConnection) {
    strokeColor = 'rgba(251, 191, 36, 0.5)'; // Amber for planned
  } else if (isPipelineConnection) {
    strokeColor = 'rgba(59, 130, 246, 0.55)'; // Blue for pipeline
  } else {
    strokeColor = 'rgba(139, 92, 246, 0.4)'; // Purple for regular
  }

  const strokeWidth = isSelected || isHovered ? 3 : 2;

  return (
    <g>
      {/* Selection/hover glow effect */}
      {(isSelected || isHovered || hasError) && (
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={8}
          strokeOpacity={0.3}
          strokeLinecap="round"
          style={{ pointerEvents: 'none' }}
        />
      )}

      {/* Invisible wider path for easier clicking */}
      <path
        d={pathD}
        fill="none"
        stroke="transparent"
        strokeWidth={16}
        style={{ cursor: 'pointer', pointerEvents: 'stroke' }}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onContextMenu({ x: e.clientX, y: e.clientY });
        }}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
      />

      {/* Visible connection line */}
      <path
        d={pathD}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={isPlannedConnection ? '6 4' : (conn.active ? undefined : '4 4')}
        strokeLinecap="round"
        style={{
          pointerEvents: 'none',
          transition: 'stroke 0.15s, stroke-width 0.15s',
        }}
      />

      {/* Error indicator */}
      {hasError && (
        <g>
          <circle
            cx={(startX + endX) / 2}
            cy={(startY + endY) / 2}
            r={10}
            fill="#EF4444"
            style={{ cursor: 'help' }}
          >
            <title>{validation?.message || 'Validation error'}</title>
          </circle>
          <text
            x={(startX + endX) / 2}
            y={(startY + endY) / 2 + 4}
            textAnchor="middle"
            fontSize="12"
            fontWeight="bold"
            fill="white"
            style={{ pointerEvents: 'none' }}
          >
            !
          </text>
        </g>
      )}

      {/* Animated dot for active connections */}
      {animateConnections && conn.active && !isPlannedConnection && (
        <circle r={3} fill={theme.accentPurple}>
          <animateMotion
            dur="2s"
            repeatCount="indefinite"
            path={pathD}
          />
        </circle>
      )}

      {/* Pulsing dot for planned connections */}
      {isPlannedConnection && (
        <circle r={4} fill="rgba(251, 191, 36, 0.8)">
          <animateMotion
            dur="3s"
            repeatCount="indefinite"
            path={pathD}
          />
          <animate
            attributeName="opacity"
            values="0.4;1;0.4"
            dur="1.5s"
            repeatCount="indefinite"
          />
        </circle>
      )}
    </g>
  );
};

// =============================================================================
// CONNECTION SUGGESTIONS
// =============================================================================

export interface ConnectionSuggestionsRendererProps {
  suggestions: ConnectionSuggestion[];
  nodes: GraphNode[];
}

export const ConnectionSuggestionsRenderer: React.FC<ConnectionSuggestionsRendererProps> = ({
  suggestions,
  nodes,
}) => {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <>
      {suggestions.slice(0, 8).map(suggestion => {
        const fromNode = nodes.find(n => n.id === suggestion.sourceNodeId);
        const toNode = nodes.find(n => n.id === suggestion.targetNodeId);
        if (!fromNode || !toNode) return null;

        const startX = fromNode.x + fromNode.width;
        const startY = fromNode.y + fromNode.height / 2;
        const endX = toNode.x;
        const endY = toNode.y + 30;

        const controlX1 = startX + 50;
        const controlX2 = endX - 50;

        const pathD = `M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`;

        // Color based on compatibility score
        const compatColor = suggestion.compatibility > 0.7 ? '#10B981' :
                           suggestion.compatibility > 0.4 ? '#F59E0B' : '#6B7280';

        return (
          <g key={`suggestion-${suggestion.id}`} style={{ opacity: 0.6 }}>
            {/* Dotted preview line */}
            <path
              d={pathD}
              fill="none"
              stroke={compatColor}
              strokeWidth={2}
              strokeDasharray="4 6"
              strokeLinecap="round"
              style={{ pointerEvents: 'none' }}
            />
            {/* Small indicator at midpoint */}
            <circle
              cx={(startX + endX) / 2}
              cy={(startY + endY) / 2}
              r={6}
              fill={theme.bg.secondary}
              stroke={compatColor}
              strokeWidth={1.5}
              style={{ pointerEvents: 'none' }}
            />
            <text
              x={(startX + endX) / 2}
              y={(startY + endY) / 2 + 3}
              textAnchor="middle"
              fontSize="8"
              fontWeight="bold"
              fill={compatColor}
              style={{ pointerEvents: 'none' }}
            >
              +
            </text>
          </g>
        );
      })}
    </>
  );
};

// =============================================================================
// CONNECTION DRAG PREVIEW
// =============================================================================

export interface ConnectionDragPreviewProps {
  dragState: DragState | null;
  hoveredPort: HoveredPort | null;
  dragValidation: ConnectionValidationResult | null;
  pan: { x: number; y: number };
  zoom: number;
}

export const ConnectionDragPreview: React.FC<ConnectionDragPreviewProps> = ({
  dragState,
  hoveredPort,
  dragValidation,
  pan,
  zoom,
}) => {
  if (dragState?.type !== 'connection' || !dragState.fromPort || !dragState.currentPosition) {
    return null;
  }

  const startX = dragState.fromPort.x;
  const startY = dragState.fromPort.y;
  // Convert screen coordinates to graph coordinates
  const endX = (dragState.currentPosition.x - pan.x) / zoom;
  const endY = (dragState.currentPosition.y - pan.y) / zoom;
  const controlX1 = startX + 50;
  const controlX2 = endX - 50;

  // Determine color based on validation state
  let strokeColor = 'rgba(139, 92, 246, 0.8)'; // Default purple
  if (hoveredPort && dragValidation) {
    if (!dragValidation.valid) {
      strokeColor = '#EF4444'; // Red for invalid
    } else if (dragValidation.message) {
      strokeColor = '#F59E0B'; // Amber for warnings
    } else {
      strokeColor = '#10B981'; // Green for valid
    }
  }

  return (
    <g>
      <path
        d={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
        fill="none"
        stroke={strokeColor}
        strokeWidth={2}
        strokeDasharray="6 4"
      />
      {/* Validation indicator at endpoint */}
      {hoveredPort && dragValidation && (
        <>
          <circle
            cx={endX}
            cy={endY}
            r={8}
            fill={theme.bg.secondary}
            stroke={strokeColor}
            strokeWidth={2}
          />
          {dragValidation.valid ? (
            <path
              d={`M ${endX - 3} ${endY} L ${endX - 1} ${endY + 2} L ${endX + 3} ${endY - 2}`}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <path
              d={`M ${endX - 2} ${endY - 2} L ${endX + 2} ${endY + 2} M ${endX + 2} ${endY - 2} L ${endX - 2} ${endY + 2}`}
              fill="none"
              stroke={strokeColor}
              strokeWidth={2}
              strokeLinecap="round"
            />
          )}
        </>
      )}
    </g>
  );
};

export default ConnectionRenderer;

/**
 * StickerNest v2 - Workflow Connections
 *
 * SVG layer for rendering bezier curve connections between nodes.
 * Handles:
 * - Static connections between ports
 * - In-progress connection dragging
 * - Selection highlighting
 * - Animation for active connections
 */

import React, { useMemo } from 'react';
import { useWorkflowStore } from '../../state/useWorkflowStore';
import type {
  WorkflowNode,
  WorkflowConnection,
  WorkflowConnectionDrag,
  WorkflowPosition,
} from '../../types/workflow';

// ============================================================================
// Types
// ============================================================================

interface WorkflowConnectionsProps {
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  selectedConnectionIds: Set<string>;
  connectionDrag: WorkflowConnectionDrag | null;
}

interface PortPosition {
  nodeId: string;
  portId: string;
  x: number;
  y: number;
  direction: 'input' | 'output';
}

// ============================================================================
// Helper Functions
// ============================================================================

/** Calculate port positions for all nodes */
function calculatePortPositions(nodes: WorkflowNode[]): Map<string, PortPosition> {
  const positions = new Map<string, PortPosition>();
  const NODE_WIDTH = 200;
  const PORT_VERTICAL_OFFSET = 50; // Header height
  const PORT_SPACING = 24;

  nodes.forEach((node) => {
    // Input ports (left side)
    node.inputs.forEach((port, index) => {
      positions.set(`${node.id}:${port.id}`, {
        nodeId: node.id,
        portId: port.id,
        x: node.position.x,
        y: node.position.y + PORT_VERTICAL_OFFSET + index * PORT_SPACING + 10,
        direction: 'input',
      });
    });

    // Output ports (right side)
    node.outputs.forEach((port, index) => {
      positions.set(`${node.id}:${port.id}`, {
        nodeId: node.id,
        portId: port.id,
        x: node.position.x + NODE_WIDTH,
        y: node.position.y + PORT_VERTICAL_OFFSET + node.inputs.length * PORT_SPACING + index * PORT_SPACING + 10,
        direction: 'output',
      });
    });
  });

  return positions;
}

/** Generate bezier path between two points */
function generateBezierPath(
  from: WorkflowPosition,
  to: WorkflowPosition,
  fromDirection: 'input' | 'output'
): string {
  const dx = Math.abs(to.x - from.x);
  const controlPointOffset = Math.min(Math.max(dx * 0.5, 50), 150);

  let cp1x: number, cp1y: number, cp2x: number, cp2y: number;

  if (fromDirection === 'output') {
    cp1x = from.x + controlPointOffset;
    cp1y = from.y;
    cp2x = to.x - controlPointOffset;
    cp2y = to.y;
  } else {
    cp1x = from.x - controlPointOffset;
    cp1y = from.y;
    cp2x = to.x + controlPointOffset;
    cp2y = to.y;
  }

  return `M ${from.x} ${from.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${to.x} ${to.y}`;
}

// ============================================================================
// Connection Component
// ============================================================================

interface ConnectionPathProps {
  connection: WorkflowConnection;
  fromPos: PortPosition;
  toPos: PortPosition;
  isSelected: boolean;
  isEnabled: boolean;
}

const ConnectionPath: React.FC<ConnectionPathProps> = ({
  connection,
  fromPos,
  toPos,
  isSelected,
  isEnabled,
}) => {
  const removeConnection = useWorkflowStore((s) => s.removeConnection);
  const selectConnection = useWorkflowStore((s) => s.selectConnection);
  const toggleConnection = useWorkflowStore((s) => s.toggleConnection);

  const path = generateBezierPath(
    { x: fromPos.x, y: fromPos.y },
    { x: toPos.x, y: toPos.y },
    'output'
  );

  const baseColor = isEnabled ? '#8b5cf6' : '#6b7280';
  const highlightColor = isSelected ? '#a78bfa' : baseColor;

  return (
    <g className="workflow-connection">
      {/* Invisible wider path for easier clicking */}
      <path
        d={path}
        fill="none"
        stroke="transparent"
        strokeWidth={20}
        style={{ cursor: 'pointer' }}
        onClick={(e) => {
          e.stopPropagation();
          selectConnection(connection.id, e.shiftKey || e.ctrlKey || e.metaKey);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          toggleConnection(connection.id);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          removeConnection(connection.id);
        }}
      />

      {/* Glow effect for selected */}
      {isSelected && (
        <path
          d={path}
          fill="none"
          stroke={highlightColor}
          strokeWidth={6}
          strokeOpacity={0.3}
          strokeLinecap="round"
        />
      )}

      {/* Main path */}
      <path
        d={path}
        fill="none"
        stroke={highlightColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeDasharray={isEnabled ? 'none' : '5,5'}
        style={{
          transition: 'stroke 0.15s',
        }}
      />

      {/* Animated flow indicator */}
      {isEnabled && (
        <circle r={3} fill={highlightColor}>
          <animateMotion dur="2s" repeatCount="indefinite" path={path} />
        </circle>
      )}
    </g>
  );
};

// ============================================================================
// Main Component
// ============================================================================

export const WorkflowConnections: React.FC<WorkflowConnectionsProps> = ({
  nodes,
  connections,
  selectedConnectionIds,
  connectionDrag,
}) => {
  // Calculate all port positions
  const portPositions = useMemo(() => calculatePortPositions(nodes), [nodes]);

  // Get bounding box for SVG
  const bounds = useMemo(() => {
    let minX = 0, minY = 0, maxX = 2000, maxY = 2000;

    nodes.forEach((node) => {
      minX = Math.min(minX, node.position.x - 100);
      minY = Math.min(minY, node.position.y - 100);
      maxX = Math.max(maxX, node.position.x + 400);
      maxY = Math.max(maxY, node.position.y + 400);
    });

    return { minX, minY, maxX, maxY };
  }, [nodes]);

  // Render drag preview
  const renderDragPreview = () => {
    if (!connectionDrag) return null;

    const portKey = `${connectionDrag.fromNodeId}:${connectionDrag.fromPortId}`;
    const fromPos = portPositions.get(portKey);

    if (!fromPos) return null;

    const path = generateBezierPath(
      { x: fromPos.x, y: fromPos.y },
      connectionDrag.mousePosition,
      connectionDrag.fromDirection
    );

    return (
      <g className="workflow-connection-drag">
        <path
          d={path}
          fill="none"
          stroke="#8b5cf6"
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray="5,5"
          opacity={0.7}
        />
        <circle
          cx={connectionDrag.mousePosition.x}
          cy={connectionDrag.mousePosition.y}
          r={6}
          fill="#8b5cf6"
          opacity={0.5}
        />
      </g>
    );
  };

  return (
    <svg
      className="workflow-connections-layer"
      style={{
        position: 'absolute',
        top: bounds.minY,
        left: bounds.minX,
        width: bounds.maxX - bounds.minX,
        height: bounds.maxY - bounds.minY,
        pointerEvents: 'none',
        overflow: 'visible',
      }}
      viewBox={`${bounds.minX} ${bounds.minY} ${bounds.maxX - bounds.minX} ${bounds.maxY - bounds.minY}`}
    >
      {/* Arrow marker definition */}
      <defs>
        <marker
          id="arrowhead"
          markerWidth="10"
          markerHeight="7"
          refX="9"
          refY="3.5"
          orient="auto"
        >
          <polygon points="0 0, 10 3.5, 0 7" fill="#8b5cf6" />
        </marker>
      </defs>

      {/* Render connections */}
      <g style={{ pointerEvents: 'auto' }}>
        {connections.map((connection) => {
          const fromKey = `${connection.fromNodeId}:${connection.fromPortId}`;
          const toKey = `${connection.toNodeId}:${connection.toPortId}`;
          const fromPos = portPositions.get(fromKey);
          const toPos = portPositions.get(toKey);

          if (!fromPos || !toPos) return null;

          return (
            <ConnectionPath
              key={connection.id}
              connection={connection}
              fromPos={fromPos}
              toPos={toPos}
              isSelected={selectedConnectionIds.has(connection.id)}
              isEnabled={connection.enabled !== false}
            />
          );
        })}
      </g>

      {/* Render drag preview */}
      {renderDragPreview()}
    </svg>
  );
};

export default WorkflowConnections;

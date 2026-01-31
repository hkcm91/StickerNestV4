/**
 * StickerNest Widget Lab - Node Graph View
 *
 * Visual node-based representation of widget hierarchy showing:
 * - Canvas structure
 * - Widget internals (State, Bindings, Events, Outputs)
 * - Connection lines with data flow indicators
 * - Zoom and pan controls
 */

import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, LabGraphNode, LabGraphConnection, PlannedNode, PlannedNodeStatus } from '../../../types/widgetLabExtended';
import type { WidgetInstance, WidgetGroup } from '../../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface NodeGraphViewProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  groupsMap: Map<string, WidgetGroup> | null;
  transformStore: {
    getChildren: (id: string) => string[];
  };
  onSelectNode: (nodeId: string) => void;
  onToggleExpand: (nodeId: string) => void;
  onSelectPlannedNode?: (nodeId: string) => void;
  onAddPlannedChild?: (parentId: string | null) => void;
  onGeneratePlannedNode?: (nodeId: string) => void;
  onNodePositionChange?: (nodeId: string, position: { x: number; y: number }) => void;
  onCreateConnection?: (from: { nodeId: string; portId: string }, to: { nodeId: string; portId: string }) => void;
}

interface GraphNode {
  id: string;
  type: 'canvas' | 'widget' | 'section' | 'planned';
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  expanded: boolean;
  parentId?: string;
  data?: any;
  sections?: GraphSection[];
  // Planned node specific
  plannedStatus?: PlannedNodeStatus;
  plannedDescription?: string;
  plannedCategory?: string;
}

interface GraphSection {
  id: string;
  label: string;
  icon: string;
  items: GraphSectionItem[];
  expanded: boolean;
}

interface GraphSectionItem {
  id: string;
  label: string;
  value?: string;
  status?: 'valid' | 'warning' | 'error';
  connected?: boolean;
}

interface GraphConnection {
  id: string;
  from: { nodeId: string; portId: string };
  to: { nodeId: string; portId: string };
  type: 'binding' | 'event' | 'output' | 'planned';
  active?: boolean;
  isPlanned?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

// Dragging state
interface DragState {
  type: 'pan' | 'node' | 'connection';
  nodeId?: string;
  startPosition?: { x: number; y: number };
  currentPosition?: { x: number; y: number };
  fromPort?: { nodeId: string; portId: string; x: number; y: number };
}

export const NodeGraphView: React.FC<NodeGraphViewProps> = ({
  session,
  widgetsMap,
  groupsMap,
  transformStore,
  onSelectNode,
  onToggleExpand,
  onSelectPlannedNode,
  onAddPlannedChild,
  onGeneratePlannedNode,
  onNodePositionChange,
  onCreateConnection,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(session.nodeGraph.zoom);
  const [pan, setPan] = useState(session.nodeGraph.pan);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Node dragging state
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [nodePositions, setNodePositions] = useState<Map<string, { x: number; y: number }>>(
    session.nodeGraph.nodePositions || new Map()
  );

  // Hover state for connection creation
  const [hoveredPort, setHoveredPort] = useState<{ nodeId: string; portId: string; type: 'input' | 'output' } | null>(null);

  // Build graph nodes from widgets
  const { nodes, connections } = useMemo(() => {
    const nodes: GraphNode[] = [];
    const connections: GraphConnection[] = [];

    if (!widgetsMap) return { nodes, connections };

    // Helper to get custom position or default
    const getNodePosition = (id: string, defaultX: number, defaultY: number) => {
      const customPos = nodePositions.get(id);
      return customPos || { x: defaultX, y: defaultY };
    };

    // Add canvas node
    const canvasPos = getNodePosition('canvas-root', 100, 50);
    const canvasNode: GraphNode = {
      id: 'canvas-root',
      type: 'canvas',
      label: `Canvas: ${session.name}`,
      x: canvasPos.x,
      y: canvasPos.y,
      width: 220,
      height: 44,
      expanded: true,
    };
    nodes.push(canvasNode);

    // Add widget nodes
    let yOffset = 120;
    const widgets = Array.from(widgetsMap.values());

    widgets.filter(w => !w.parentId).forEach((widget, index) => {
      const isExpanded = session.expandedNodeIds.has(widget.id);
      const isSelected = session.selectedNodeIds.has(widget.id);

      // Create sections for the widget
      const sections: GraphSection[] = [
        {
          id: `${widget.id}-state`,
          label: 'State',
          icon: 'database',
          expanded: isExpanded,
          items: [
            {
              id: 'calendar-date',
              label: 'Calendar Date',
              value: 'April 24',
              status: 'warning',
            },
            {
              id: 'reminder-box',
              label: 'Reminder Box',
              value: 'Meeting with Vet',
            },
          ],
        },
        {
          id: `${widget.id}-bindings`,
          label: 'Bindings',
          icon: 'link',
          expanded: isExpanded,
          items: [
            {
              id: 'display-date',
              label: 'Display Date',
              value: 'Calendar Date',
              connected: true,
            },
          ],
        },
        {
          id: `${widget.id}-events`,
          label: 'Events',
          icon: 'zap',
          expanded: isExpanded,
          items: [
            {
              id: 'reminder-alert',
              label: 'Reminder Alert',
              value: 'On Alert',
              connected: true,
            },
          ],
        },
      ];

      const nodeHeight = isExpanded ? 280 : 60;
      const widgetPos = getNodePosition(widget.id, 400, yOffset);

      const widgetNode: GraphNode = {
        id: widget.id,
        type: 'widget',
        label: widget.name || widget.widgetDefId?.split('/').pop() || 'Widget',
        x: widgetPos.x,
        y: widgetPos.y,
        width: 280,
        height: nodeHeight,
        expanded: isExpanded,
        sections,
        data: widget,
      };

      nodes.push(widgetNode);
      yOffset += nodeHeight + 40;

      // Add connection from canvas to widget
      connections.push({
        id: `conn-canvas-${widget.id}`,
        from: { nodeId: 'canvas-root', portId: 'out' },
        to: { nodeId: widget.id, portId: 'in' },
        type: 'binding',
      });
    });

    // Add Outputs node
    const outputsPos = getNodePosition('outputs', 400, yOffset);
    const outputsNode: GraphNode = {
      id: 'outputs',
      type: 'section',
      label: 'Outputs',
      x: outputsPos.x,
      y: outputsPos.y,
      width: 280,
      height: 140,
      expanded: true,
      sections: [
        {
          id: 'outputs-section',
          label: 'Outputs',
          icon: 'share2',
          expanded: true,
          items: [
            { id: 'eventbus-out', label: 'EventBus', value: 'EventBus. Notify', connected: true },
            { id: 'datastore-out', label: 'DataStore', value: 'Shared Storage /app:data' },
            { id: 'runtime-out', label: 'Runtime', connected: false },
          ],
        },
      ],
    };
    nodes.push(outputsNode);
    yOffset += 180;

    // Add planned nodes from session
    const plannedNodes = Array.from(session.plannedNodes.nodes.values())
      .sort((a, b) => a.order - b.order);

    // Track positions for planned nodes by their parent
    const plannedByParent = new Map<string | null, PlannedNode[]>();
    plannedNodes.forEach(planned => {
      const parentKey = planned.parentId || 'root';
      if (!plannedByParent.has(parentKey)) {
        plannedByParent.set(parentKey, []);
      }
      plannedByParent.get(parentKey)!.push(planned);
    });

    // Add planned nodes that are children of real widgets
    let plannedXOffset = 720; // Position to the right of regular nodes

    plannedNodes.forEach((planned, index) => {
      const isSelectedPlanned = session.plannedNodes.selectedPlannedId === planned.id;
      const plannedPos = getNodePosition(planned.id, plannedXOffset, 120 + index * 120);

      const plannedGraphNode: GraphNode = {
        id: planned.id,
        type: 'planned',
        label: planned.name || 'Planned Widget',
        x: plannedPos.x,
        y: plannedPos.y,
        width: 260,
        height: 100,
        expanded: false,
        parentId: planned.parentId || undefined,
        data: planned,
        plannedStatus: planned.status,
        plannedDescription: planned.description,
        plannedCategory: planned.suggestedCategory,
      };

      nodes.push(plannedGraphNode);

      // Add connection from parent to this planned node
      if (planned.parentId) {
        // Check if parent is a real widget
        const parentWidget = widgetsMap?.get(planned.parentId);
        const parentPlanned = session.plannedNodes.nodes.get(planned.parentId);

        if (parentWidget || parentPlanned) {
          connections.push({
            id: `conn-planned-${planned.parentId}-${planned.id}`,
            from: { nodeId: planned.parentId, portId: 'out' },
            to: { nodeId: planned.id, portId: 'in' },
            type: 'planned',
            isPlanned: true,
          });
        }
      } else {
        // Root planned node - connect from canvas
        connections.push({
          id: `conn-canvas-planned-${planned.id}`,
          from: { nodeId: 'canvas-root', portId: 'out' },
          to: { nodeId: planned.id, portId: 'in' },
          type: 'planned',
          isPlanned: true,
        });
      }
    });

    return { nodes, connections };
  }, [widgetsMap, session.expandedNodeIds, session.selectedNodeIds, session.name, session.plannedNodes, nodePositions]);

  // Node drag handlers
  const handleNodeDragStart = useCallback((nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    setDragState({
      type: 'node',
      nodeId,
      startPosition: { x: e.clientX, y: e.clientY },
      currentPosition: { x: node.x, y: node.y },
    });
  }, [nodes]);

  const handleConnectionDragStart = useCallback((nodeId: string, portId: string, portType: 'input' | 'output', e: React.MouseEvent) => {
    e.stopPropagation();
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    const portX = portType === 'output' ? node.x + node.width : node.x;
    const portY = node.y + 18; // Approximate port position

    setDragState({
      type: 'connection',
      fromPort: { nodeId, portId, x: portX, y: portY },
      currentPosition: { x: e.clientX, y: e.clientY },
    });
  }, [nodes]);

  // Pan handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Only pan if not dragging a node or connection
    if (e.button === 0 && !dragState) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  }, [pan, dragState]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (dragState?.type === 'node' && dragState.nodeId && dragState.startPosition && dragState.currentPosition) {
      // Node dragging
      const dx = (e.clientX - dragState.startPosition.x) / zoom;
      const dy = (e.clientY - dragState.startPosition.y) / zoom;

      const node = nodes.find(n => n.id === dragState.nodeId);
      if (node) {
        const originalPos = nodePositions.get(dragState.nodeId) || { x: node.x, y: node.y };
        const newPos = {
          x: originalPos.x + dx,
          y: originalPos.y + dy,
        };

        // Update local position
        setNodePositions(prev => {
          const newMap = new Map(prev);
          newMap.set(dragState.nodeId!, {
            x: dragState.currentPosition!.x + dx,
            y: dragState.currentPosition!.y + dy,
          });
          return newMap;
        });
      }
    } else if (dragState?.type === 'connection') {
      // Connection dragging - update endpoint
      setDragState(prev => prev ? {
        ...prev,
        currentPosition: { x: e.clientX, y: e.clientY },
      } : null);
    } else if (isDragging) {
      // Canvas pan
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  }, [isDragging, dragStart, dragState, zoom, nodes, nodePositions]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (dragState?.type === 'node' && dragState.nodeId) {
      // Notify parent of final position
      const finalPos = nodePositions.get(dragState.nodeId);
      if (finalPos && onNodePositionChange) {
        onNodePositionChange(dragState.nodeId, finalPos);
      }
    } else if (dragState?.type === 'connection' && dragState.fromPort && hoveredPort) {
      // Create connection if hovering over compatible port
      if (onCreateConnection && hoveredPort.nodeId !== dragState.fromPort.nodeId) {
        onCreateConnection(
          { nodeId: dragState.fromPort.nodeId, portId: dragState.fromPort.portId },
          { nodeId: hoveredPort.nodeId, portId: hoveredPort.portId }
        );
      }
    }

    setDragState(null);
    setIsDragging(false);
  }, [dragState, nodePositions, onNodePositionChange, onCreateConnection, hoveredPort]);

  // Zoom handlers
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom(prev => Math.max(0.25, Math.min(2, prev + delta)));
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: theme.bg.primary,
        position: 'relative',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onWheel={handleWheel}
    >
      {/* Grid Background */}
      <svg
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <pattern
            id="grid-pattern"
            width={20 * zoom}
            height={20 * zoom}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x % (20 * zoom)} ${pan.y % (20 * zoom)})`}
          >
            <circle
              cx={1}
              cy={1}
              r={1}
              fill="rgba(148, 163, 184, 0.1)"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid-pattern)" />
      </svg>

      {/* Graph Content */}
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
          position: 'absolute',
          top: 0,
          left: 0,
        }}
      >
        {/* Connections */}
        <svg
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: 2000,
            height: 2000,
            pointerEvents: 'none',
            overflow: 'visible',
          }}
        >
          {connections.map(conn => {
            const fromNode = nodes.find(n => n.id === conn.from.nodeId);
            const toNode = nodes.find(n => n.id === conn.to.nodeId);
            if (!fromNode || !toNode) return null;

            const startX = fromNode.x + fromNode.width;
            const startY = fromNode.y + fromNode.height / 2;
            const endX = toNode.x;
            const endY = toNode.y + 30;

            const controlX1 = startX + 50;
            const controlX2 = endX - 50;

            const isPlannedConnection = conn.isPlanned || conn.type === 'planned';
            const strokeColor = isPlannedConnection
              ? 'rgba(251, 191, 36, 0.5)' // Amber for planned
              : 'rgba(139, 92, 246, 0.4)'; // Purple for regular

            return (
              <g key={conn.id}>
                <path
                  d={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={2}
                  strokeDasharray={isPlannedConnection ? '6 4' : (conn.active ? undefined : '4 4')}
                />
                {/* Animated dot for active connections */}
                {session.nodeGraph.animateConnections && conn.active && !isPlannedConnection && (
                  <circle r={3} fill={theme.accentPurple}>
                    <animateMotion
                      dur="2s"
                      repeatCount="indefinite"
                      path={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
                    />
                  </circle>
                )}
                {/* Pulsing dot for planned connections */}
                {isPlannedConnection && (
                  <circle r={4} fill="rgba(251, 191, 36, 0.8)">
                    <animateMotion
                      dur="3s"
                      repeatCount="indefinite"
                      path={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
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
          })}

          {/* Connection drag preview */}
          {dragState?.type === 'connection' && dragState.fromPort && dragState.currentPosition && (
            (() => {
              const startX = dragState.fromPort.x;
              const startY = dragState.fromPort.y;
              // Convert screen coordinates to graph coordinates
              const endX = (dragState.currentPosition.x - pan.x) / zoom;
              const endY = (dragState.currentPosition.y - pan.y) / zoom;
              const controlX1 = startX + 50;
              const controlX2 = endX - 50;

              return (
                <path
                  d={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
                  fill="none"
                  stroke="rgba(139, 92, 246, 0.8)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
              );
            })()
          )}
        </svg>

        {/* Nodes */}
        {nodes.map(node => (
          node.type === 'planned' ? (
            <PlannedGraphNodeComponent
              key={node.id}
              node={node}
              isSelected={session.plannedNodes.selectedPlannedId === node.id}
              onSelect={() => onSelectPlannedNode?.(node.id)}
              onGenerate={() => onGeneratePlannedNode?.(node.id)}
              onDragStart={(e) => handleNodeDragStart(node.id, e)}
              isDragging={dragState?.type === 'node' && dragState.nodeId === node.id}
              onPortDragStart={(portId, portType, e) => handleConnectionDragStart(node.id, portId, portType, e)}
              onPortHover={(portId, portType) => setHoveredPort({ nodeId: node.id, portId, type: portType })}
              onPortLeave={() => setHoveredPort(null)}
              isPortHovered={hoveredPort?.nodeId === node.id}
            />
          ) : (
            <GraphNodeComponent
              key={node.id}
              node={node}
              isSelected={session.selectedNodeIds.has(node.id)}
              onSelect={() => onSelectNode(node.id)}
              onToggleExpand={() => onToggleExpand(node.id)}
              onAddPlannedChild={onAddPlannedChild}
              onDragStart={(e) => handleNodeDragStart(node.id, e)}
              isDragging={dragState?.type === 'node' && dragState.nodeId === node.id}
              onPortDragStart={(portId, portType, e) => handleConnectionDragStart(node.id, portId, portType, e)}
              onPortHover={(portId, portType) => setHoveredPort({ nodeId: node.id, portId, type: portType })}
              onPortLeave={() => setHoveredPort(null)}
              isPortHovered={hoveredPort?.nodeId === node.id}
            />
          )
        ))}
      </div>

      {/* Controls */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          right: 12,
          display: 'flex',
          gap: 8,
        }}
      >
        <ControlButton icon="minus" onClick={() => setZoom(z => Math.max(0.25, z - 0.1))} />
        <div style={{
          padding: '6px 12px',
          background: theme.bg.secondary,
          border: `1px solid ${theme.border}`,
          borderRadius: 6,
          fontSize: 12,
          color: theme.text.secondary,
        }}>
          {Math.round(zoom * 100)}%
        </div>
        <ControlButton icon="plus" onClick={() => setZoom(z => Math.min(2, z + 0.1))} />
        <ControlButton icon="maximize2" onClick={resetView} />
      </div>

      {/* Mini Map (placeholder) */}
      {session.nodeGraph.showMiniMap && (
        <div
          style={{
            position: 'absolute',
            bottom: 12,
            right: 12,
            width: 150,
            height: 100,
            background: theme.bg.secondary,
            border: `1px solid ${theme.border}`,
            borderRadius: 8,
            opacity: 0.9,
          }}
        >
          <div style={{
            padding: 8,
            fontSize: 10,
            color: theme.text.tertiary,
            textAlign: 'center',
          }}>
            Mini Map
          </div>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface GraphNodeComponentProps {
  node: GraphNode;
  isSelected: boolean;
  onSelect: () => void;
  onToggleExpand: () => void;
  onAddPlannedChild?: (parentId: string | null) => void;
  onDragStart?: (e: React.MouseEvent) => void;
  isDragging?: boolean;
  onPortDragStart?: (portId: string, portType: 'input' | 'output', e: React.MouseEvent) => void;
  onPortHover?: (portId: string, portType: 'input' | 'output') => void;
  onPortLeave?: () => void;
  isPortHovered?: boolean;
}

const GraphNodeComponent: React.FC<GraphNodeComponentProps> = ({
  node,
  isSelected,
  onSelect,
  onToggleExpand,
  onAddPlannedChild,
  onDragStart,
  isDragging,
  onPortDragStart,
  onPortHover,
  onPortLeave,
  isPortHovered,
}) => {
  const getNodeStyle = (): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      position: 'absolute',
      left: node.x,
      top: node.y,
      width: node.width,
      background: theme.bg.secondary,
      border: `1px solid ${isSelected ? theme.accentPurple : theme.border}`,
      borderRadius: 12,
      boxShadow: isSelected
        ? `0 0 0 2px ${theme.accentPurple}40, 0 4px 16px rgba(0, 0, 0, 0.3)`
        : isDragging
          ? `0 0 0 2px ${theme.accentPurple}60, 0 8px 24px rgba(0, 0, 0, 0.4)`
          : '0 4px 16px rgba(0, 0, 0, 0.2)',
      overflow: 'hidden',
      cursor: isDragging ? 'grabbing' : 'grab',
      transition: isDragging ? 'none' : 'box-shadow 0.15s, border-color 0.15s',
      zIndex: isDragging ? 1000 : 1,
      userSelect: 'none',
    };

    if (node.type === 'canvas') {
      return {
        ...baseStyle,
        background: 'linear-gradient(135deg, #1e3a5f 0%, #2d4a6f 100%)',
      };
    }

    return baseStyle;
  };

  return (
    <div
      style={getNodeStyle()}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Header - Drag Handle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          background: node.type === 'canvas'
            ? 'rgba(255, 255, 255, 0.1)'
            : theme.bg.tertiary,
          borderBottom: node.sections ? `1px solid ${theme.border}` : undefined,
          cursor: isDragging ? 'grabbing' : 'grab',
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          onDragStart?.(e);
        }}
      >
        {/* Icon */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          borderRadius: 6,
          background: node.type === 'canvas'
            ? 'rgba(255, 255, 255, 0.15)'
            : theme.accentPurpleMuted,
        }}>
          <SNIcon
            name={node.type === 'canvas' ? 'layout' : 'widget'}
            size="sm"
          />
        </div>

        {/* Label */}
        <span style={{
          flex: 1,
          fontSize: 13,
          fontWeight: 500,
          color: theme.text.primary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {node.label}
        </span>

        {/* Expand Toggle */}
        {node.sections && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 20,
              height: 20,
              padding: 0,
              background: 'transparent',
              border: 'none',
              color: theme.text.tertiary,
              cursor: 'pointer',
              transform: node.expanded ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.15s',
            }}
          >
            <SNIcon name="chevronDown" size="xs" />
          </button>
        )}
      </div>

      {/* UI Layer indicator */}
      {node.type === 'widget' && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderBottom: `1px solid ${theme.border}`,
          fontSize: 11,
          color: theme.text.tertiary,
        }}>
          <SNIcon name="layout" size="xs" />
          UI Layer
        </div>
      )}

      {/* Sections */}
      {node.expanded && node.sections?.map(section => (
        <div key={section.id}>
          {/* Section Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 12px',
              background: 'rgba(139, 92, 246, 0.08)',
              borderBottom: `1px solid ${theme.border}`,
            }}
          >
            <SNIcon name={section.icon as any} size="sm" />
            <span style={{
              flex: 1,
              fontSize: 12,
              fontWeight: 500,
              color: theme.text.primary,
            }}>
              {section.label}
            </span>
          </div>

          {/* Section Items */}
          {section.items.map(item => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 12px 6px 24px',
                borderBottom: `1px solid ${theme.border}`,
              }}
            >
              <SNIcon
                name={item.connected ? 'arrowRight' : 'arrowRight'}
                size="xs"
                style={{ color: theme.text.tertiary }}
              />
              <span style={{
                fontSize: 11,
                color: theme.text.secondary,
              }}>
                {item.label}
              </span>
              {item.status === 'warning' && (
                <SNIcon name="alertTriangle" size="xs" style={{ color: theme.warning }} />
              )}
              {item.value && (
                <span style={{
                  marginLeft: 'auto',
                  fontSize: 11,
                  color: item.status === 'warning' ? theme.warning : theme.text.tertiary,
                }}>
                  {item.value}
                </span>
              )}
              {item.connected && (
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: theme.warning,
                    marginLeft: item.value ? 8 : 'auto',
                  }}
                />
              )}
            </div>
          ))}
        </div>
      ))}

      {/* Connection Ports */}
      {node.type !== 'canvas' && (
        <>
          {/* Input Port */}
          <div
            style={{
              position: 'absolute',
              left: -8,
              top: 16,
              width: 16,
              height: 16,
              borderRadius: '50%',
              background: theme.bg.secondary,
              border: `2px solid ${theme.accentPurple}`,
              cursor: 'crosshair',
              transition: 'transform 0.1s, background 0.1s',
            }}
            onMouseEnter={() => onPortHover?.('in', 'input')}
            onMouseLeave={() => onPortLeave?.()}
            onMouseDown={(e) => {
              e.stopPropagation();
              onPortDragStart?.('in', 'input', e);
            }}
            title="Input port - drag to connect"
          />
          {/* Output Port */}
          <div
            style={{
              position: 'absolute',
              right: -8,
              top: 16,
              width: 16,
              height: 16,
              borderRadius: '50%',
              background: theme.bg.secondary,
              border: `2px solid ${theme.accentPurple}`,
              cursor: 'crosshair',
              transition: 'transform 0.1s, background 0.1s',
            }}
            onMouseEnter={() => onPortHover?.('out', 'output')}
            onMouseLeave={() => onPortLeave?.()}
            onMouseDown={(e) => {
              e.stopPropagation();
              onPortDragStart?.('out', 'output', e);
            }}
            title="Output port - drag to connect"
          />
        </>
      )}

      {/* Canvas Output Port */}
      {node.type === 'canvas' && (
        <div
          style={{
            position: 'absolute',
            right: -8,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 16,
            height: 16,
            borderRadius: '50%',
            background: theme.bg.secondary,
            border: `2px solid ${theme.accentPurple}`,
            cursor: 'crosshair',
          }}
          onMouseEnter={() => onPortHover?.('out', 'output')}
          onMouseLeave={() => onPortLeave?.()}
          onMouseDown={(e) => {
            e.stopPropagation();
            onPortDragStart?.('out', 'output', e);
          }}
          title="Output port - drag to connect"
        />
      )}
    </div>
  );
};

// =============================================================================
// PLANNED NODE COMPONENT
// =============================================================================

interface PlannedGraphNodeComponentProps {
  node: GraphNode;
  isSelected: boolean;
  onSelect: () => void;
  onGenerate?: () => void;
  onDragStart?: (e: React.MouseEvent) => void;
  isDragging?: boolean;
  onPortDragStart?: (portId: string, portType: 'input' | 'output', e: React.MouseEvent) => void;
  onPortHover?: (portId: string, portType: 'input' | 'output') => void;
  onPortLeave?: () => void;
  isPortHovered?: boolean;
}

const PlannedGraphNodeComponent: React.FC<PlannedGraphNodeComponentProps> = ({
  node,
  isSelected,
  onSelect,
  onGenerate,
  onDragStart,
  isDragging,
  onPortDragStart,
  onPortHover,
  onPortLeave,
  isPortHovered,
}) => {
  const getStatusColor = (status?: PlannedNodeStatus) => {
    switch (status) {
      case 'empty': return theme.text.tertiary;
      case 'described': return theme.warning;
      case 'generating': return theme.accentPurple;
      case 'generated': return theme.success;
      case 'confirmed': return '#10B981';
      case 'error': return theme.error;
      default: return theme.text.tertiary;
    }
  };

  const getStatusLabel = (status?: PlannedNodeStatus) => {
    switch (status) {
      case 'empty': return 'Empty';
      case 'described': return 'Ready';
      case 'generating': return 'Generating...';
      case 'generated': return 'Generated';
      case 'confirmed': return 'Confirmed';
      case 'error': return 'Error';
      default: return 'Unknown';
    }
  };

  const statusColor = getStatusColor(node.plannedStatus);
  const canGenerate = node.plannedStatus === 'described';

  return (
    <div
      style={{
        position: 'absolute',
        left: node.x,
        top: node.y,
        width: node.width,
        minHeight: node.height,
        background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.08) 0%, rgba(251, 191, 36, 0.04) 100%)',
        border: `2px dashed ${isSelected ? theme.warning : 'rgba(251, 191, 36, 0.4)'}`,
        borderRadius: 12,
        boxShadow: isSelected
          ? `0 0 0 2px rgba(251, 191, 36, 0.3), 0 4px 16px rgba(0, 0, 0, 0.3)`
          : isDragging
            ? `0 0 0 2px rgba(251, 191, 36, 0.5), 0 8px 24px rgba(0, 0, 0, 0.4)`
            : '0 4px 16px rgba(0, 0, 0, 0.2)',
        overflow: 'hidden',
        cursor: isDragging ? 'grabbing' : 'grab',
        transition: isDragging ? 'none' : 'box-shadow 0.15s, border-color 0.15s',
        zIndex: isDragging ? 1000 : 1,
        userSelect: 'none',
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Header - Drag Handle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          background: 'rgba(251, 191, 36, 0.1)',
          borderBottom: '1px dashed rgba(251, 191, 36, 0.2)',
          cursor: isDragging ? 'grabbing' : 'grab',
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          onDragStart?.(e);
        }}
      >
        {/* Icon */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          borderRadius: 6,
          background: 'rgba(251, 191, 36, 0.2)',
        }}>
          <SNIcon
            name="plus"
            size="sm"
            style={{ color: theme.warning }}
          />
        </div>

        {/* Label */}
        <span style={{
          flex: 1,
          fontSize: 13,
          fontWeight: 500,
          color: theme.warning,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {node.label}
        </span>

        {/* Status Badge */}
        <span style={{
          padding: '2px 8px',
          borderRadius: 10,
          background: `${statusColor}20`,
          fontSize: 10,
          fontWeight: 500,
          color: statusColor,
          textTransform: 'uppercase',
        }}>
          {getStatusLabel(node.plannedStatus)}
        </span>
      </div>

      {/* Content */}
      <div style={{ padding: '8px 12px' }}>
        {/* Category */}
        {node.plannedCategory && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 6,
            fontSize: 11,
            color: theme.text.tertiary,
          }}>
            <SNIcon name="folder" size="xs" />
            {node.plannedCategory}
          </div>
        )}

        {/* Description preview */}
        {node.plannedDescription ? (
          <p style={{
            margin: 0,
            fontSize: 11,
            color: theme.text.secondary,
            lineHeight: 1.4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}>
            {node.plannedDescription}
          </p>
        ) : (
          <p style={{
            margin: 0,
            fontSize: 11,
            color: theme.text.tertiary,
            fontStyle: 'italic',
          }}>
            No description yet...
          </p>
        )}

        {/* Generate Button */}
        {canGenerate && onGenerate && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onGenerate();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              width: '100%',
              marginTop: 8,
              padding: '6px 12px',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              border: 'none',
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 500,
              color: '#fff',
              cursor: 'pointer',
              transition: 'opacity 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.9'; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = '1'; }}
          >
            <SNIcon name="sparkles" size="xs" />
            Generate Widget
          </button>
        )}

        {/* Generating indicator */}
        {node.plannedStatus === 'generating' && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginTop: 8,
            padding: '6px 12px',
            background: 'rgba(139, 92, 246, 0.15)',
            borderRadius: 6,
            fontSize: 11,
            color: theme.accentPurple,
          }}>
            <div style={{
              width: 12,
              height: 12,
              border: `2px solid ${theme.accentPurple}`,
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }} />
            Generating...
          </div>
        )}
      </div>

      {/* Input Port */}
      <div
        style={{
          position: 'absolute',
          left: -8,
          top: 16,
          width: 16,
          height: 16,
          borderRadius: '50%',
          background: theme.bg.secondary,
          border: `2px dashed ${theme.warning}`,
          cursor: 'crosshair',
        }}
        onMouseEnter={() => onPortHover?.('in', 'input')}
        onMouseLeave={() => onPortLeave?.()}
        onMouseDown={(e) => {
          e.stopPropagation();
          onPortDragStart?.('in', 'input', e);
        }}
        title="Input port - drag to connect"
      />

      {/* Output Port */}
      <div
        style={{
          position: 'absolute',
          right: -8,
          top: 16,
          width: 16,
          height: 16,
          borderRadius: '50%',
          background: theme.bg.secondary,
          border: `2px dashed ${theme.warning}`,
          cursor: 'crosshair',
        }}
        onMouseEnter={() => onPortHover?.('out', 'output')}
        onMouseLeave={() => onPortLeave?.()}
        onMouseDown={(e) => {
          e.stopPropagation();
          onPortDragStart?.('out', 'output', e);
        }}
        title="Output port - drag to connect"
      />
    </div>
  );
};

// =============================================================================
// CONTROL BUTTON
// =============================================================================

interface ControlButtonProps {
  icon: string;
  onClick: () => void;
}

const ControlButton: React.FC<ControlButtonProps> = ({ icon, onClick }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 32,
      height: 32,
      padding: 0,
      background: theme.bg.secondary,
      border: `1px solid ${theme.border}`,
      borderRadius: 6,
      color: theme.text.secondary,
      cursor: 'pointer',
      transition: 'all 0.15s',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.background = theme.bg.tertiary;
      e.currentTarget.style.color = theme.text.primary;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.background = theme.bg.secondary;
      e.currentTarget.style.color = theme.text.secondary;
    }}
  >
    <SNIcon name={icon as any} size="sm" />
  </button>
);

export default NodeGraphView;

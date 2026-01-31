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
import type { WidgetLabSession, LabGraphNode, LabGraphConnection } from '../../../types/widgetLabExtended';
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
}

interface GraphNode {
  id: string;
  type: 'canvas' | 'widget' | 'section';
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  expanded: boolean;
  parentId?: string;
  data?: any;
  sections?: GraphSection[];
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
  type: 'binding' | 'event' | 'output';
  active?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const NodeGraphView: React.FC<NodeGraphViewProps> = ({
  session,
  widgetsMap,
  groupsMap,
  transformStore,
  onSelectNode,
  onToggleExpand,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(session.nodeGraph.zoom);
  const [pan, setPan] = useState(session.nodeGraph.pan);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Build graph nodes from widgets
  const { nodes, connections } = useMemo(() => {
    const nodes: GraphNode[] = [];
    const connections: GraphConnection[] = [];

    if (!widgetsMap) return { nodes, connections };

    // Add canvas node
    const canvasNode: GraphNode = {
      id: 'canvas-root',
      type: 'canvas',
      label: `Canvas: ${session.name}`,
      x: 100,
      y: 50,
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

      const widgetNode: GraphNode = {
        id: widget.id,
        type: 'widget',
        label: widget.name || widget.widgetDefId?.split('/').pop() || 'Widget',
        x: 400,
        y: yOffset,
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
    const outputsNode: GraphNode = {
      id: 'outputs',
      type: 'section',
      label: 'Outputs',
      x: 400,
      y: yOffset,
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

    return { nodes, connections };
  }, [widgetsMap, session.expandedNodeIds, session.selectedNodeIds, session.name]);

  // Pan handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 0) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  }, [pan]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isDragging) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  }, [isDragging, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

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

            return (
              <g key={conn.id}>
                <path
                  d={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
                  fill="none"
                  stroke="rgba(139, 92, 246, 0.4)"
                  strokeWidth={2}
                  strokeDasharray={conn.active ? undefined : '4 4'}
                />
                {/* Animated dot for active connections */}
                {session.nodeGraph.animateConnections && conn.active && (
                  <circle r={3} fill={theme.accentPurple}>
                    <animateMotion
                      dur="2s"
                      repeatCount="indefinite"
                      path={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
                    />
                  </circle>
                )}
              </g>
            );
          })}
        </svg>

        {/* Nodes */}
        {nodes.map(node => (
          <GraphNodeComponent
            key={node.id}
            node={node}
            isSelected={session.selectedNodeIds.has(node.id)}
            onSelect={() => onSelectNode(node.id)}
            onToggleExpand={() => onToggleExpand(node.id)}
          />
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
}

const GraphNodeComponent: React.FC<GraphNodeComponentProps> = ({
  node,
  isSelected,
  onSelect,
  onToggleExpand,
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
        : '0 4px 16px rgba(0, 0, 0, 0.2)',
      overflow: 'hidden',
      cursor: 'pointer',
      transition: 'box-shadow 0.15s, border-color 0.15s',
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
      {/* Header */}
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
              left: -6,
              top: 18,
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: theme.bg.secondary,
              border: `2px solid ${theme.accentPurple}`,
            }}
          />
          {/* Output Port */}
          <div
            style={{
              position: 'absolute',
              right: -6,
              top: 18,
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: theme.bg.secondary,
              border: `2px solid ${theme.accentPurple}`,
            }}
          />
        </>
      )}

      {/* Canvas Output Port */}
      {node.type === 'canvas' && (
        <div
          style={{
            position: 'absolute',
            right: -6,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 12,
            height: 12,
            borderRadius: '50%',
            background: theme.bg.secondary,
            border: `2px solid ${theme.accentPurple}`,
          }}
        />
      )}
    </div>
  );
};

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

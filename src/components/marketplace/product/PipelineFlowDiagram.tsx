/**
 * StickerNest v4 - Pipeline Flow Diagram
 *
 * Interactive SVG visualization showing widget connections
 * and data flow in a pipeline.
 */

import React, { useState, useRef, useEffect } from 'react';
import type { PipelineDefinition, PipelineWidget, PipelineConnection } from '../../../services/api/store';

interface PipelineFlowDiagramProps {
  definition: PipelineDefinition;
  interactive?: boolean;
  showLabels?: boolean;
}

interface NodePosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: '100%',
    minHeight: 200,
    borderRadius: 12,
    overflow: 'hidden',
    background: 'rgba(0, 0, 0, 0.2)',
  },
  svg: {
    width: '100%',
    height: '100%',
    display: 'block',
  },
  tooltip: {
    position: 'absolute',
    padding: '8px 12px',
    background: '#1a1a24',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    fontSize: 12,
    color: '#fff',
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4)',
    pointerEvents: 'none',
    zIndex: 100,
    maxWidth: 200,
  },
  tooltipTitle: {
    fontWeight: 600,
    marginBottom: 4,
  },
  tooltipDescription: {
    color: '#94a3b8',
    margin: 0,
  },
  emptyState: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
    color: '#64748b',
    fontSize: 14,
  },
};

// ==================
// Component
// ==================

export const PipelineFlowDiagram: React.FC<PipelineFlowDiagramProps> = ({
  definition,
  interactive = true,
  showLabels = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredWidget, setHoveredWidget] = useState<string | null>(null);
  const [hoveredConnection, setHoveredConnection] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; content: React.ReactNode } | null>(null);
  const [dimensions, setDimensions] = useState({ width: 600, height: 300 });

  // Calculate layout
  useEffect(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      setDimensions({ width: rect.width, height: Math.max(300, rect.width * 0.4) });
    }
  }, []);

  const { widgets, connections } = definition;

  if (!widgets || widgets.length === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.emptyState}>
          No pipeline diagram available
        </div>
      </div>
    );
  }

  // Calculate node positions
  const nodePositions: Record<string, NodePosition> = {};
  const nodeWidth = 140;
  const nodeHeight = 70;
  const padding = 40;
  const availableWidth = dimensions.width - padding * 2;
  const availableHeight = dimensions.height - padding * 2;

  // Simple auto-layout: arrange widgets in a row or use their positions
  widgets.forEach((widget, index) => {
    if (definition.layout.mode === 'free' && widget.position) {
      // Use actual positions (scaled to fit)
      const maxX = Math.max(...widgets.map(w => (w.position?.x || 0) + (w.width || 100)));
      const maxY = Math.max(...widgets.map(w => (w.position?.y || 0) + (w.height || 60)));
      const scaleX = availableWidth / Math.max(maxX, 1);
      const scaleY = availableHeight / Math.max(maxY, 1);
      const scale = Math.min(scaleX, scaleY, 1);

      nodePositions[widget.templateId] = {
        x: padding + (widget.position.x || 0) * scale,
        y: padding + (widget.position.y || 0) * scale,
        width: (widget.width || nodeWidth) * scale,
        height: (widget.height || nodeHeight) * scale,
      };
    } else {
      // Auto-layout: distribute evenly
      const gap = (availableWidth - nodeWidth * widgets.length) / (widgets.length + 1);
      nodePositions[widget.templateId] = {
        x: padding + gap + index * (nodeWidth + gap),
        y: availableHeight / 2 - nodeHeight / 2 + padding,
        width: nodeWidth,
        height: nodeHeight,
      };
    }
  });

  // Generate connection paths
  const generatePath = (connection: PipelineConnection): string => {
    const fromPos = nodePositions[connection.from.widgetId];
    const toPos = nodePositions[connection.to.widgetId];

    if (!fromPos || !toPos) return '';

    const startX = fromPos.x + fromPos.width;
    const startY = fromPos.y + fromPos.height / 2;
    const endX = toPos.x;
    const endY = toPos.y + toPos.height / 2;

    // Bezier curve
    const midX = (startX + endX) / 2;
    return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
  };

  const handleWidgetHover = (widget: PipelineWidget, event: React.MouseEvent) => {
    if (!interactive) return;

    setHoveredWidget(widget.templateId);
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setTooltip({
        x: event.clientX - rect.left + 10,
        y: event.clientY - rect.top + 10,
        content: (
          <>
            <div style={styles.tooltipTitle}>{widget.name || widget.widgetDefId}</div>
            {widget.description && (
              <p style={styles.tooltipDescription}>{widget.description}</p>
            )}
          </>
        ),
      });
    }
  };

  const handleConnectionHover = (connection: PipelineConnection, event: React.MouseEvent) => {
    if (!interactive) return;

    setHoveredConnection(connection.id);
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect) {
      setTooltip({
        x: event.clientX - rect.left + 10,
        y: event.clientY - rect.top + 10,
        content: (
          <>
            <div style={styles.tooltipTitle}>Data Flow</div>
            <p style={styles.tooltipDescription}>
              Type: {connection.dataType || 'any'}
            </p>
          </>
        ),
      });
    }
  };

  const handleMouseLeave = () => {
    setHoveredWidget(null);
    setHoveredConnection(null);
    setTooltip(null);
  };

  // Get widget color based on type
  const getWidgetColor = (widget: PipelineWidget) => {
    if (widget.isHero) return '#8b5cf6';
    const defId = widget.widgetDefId.toLowerCase();
    if (defId.includes('input') || defId.includes('form')) return '#3b82f6';
    if (defId.includes('output') || defId.includes('display')) return '#22c55e';
    if (defId.includes('chart') || defId.includes('graph')) return '#f59e0b';
    return '#64748b';
  };

  // Check if widget/connection is highlighted
  const isWidgetHighlighted = (widgetId: string) => {
    if (!hoveredWidget && !hoveredConnection) return false;
    if (hoveredWidget === widgetId) return true;
    if (hoveredConnection) {
      const conn = connections?.find(c => c.id === hoveredConnection);
      return conn?.from.widgetId === widgetId || conn?.to.widgetId === widgetId;
    }
    return false;
  };

  const isConnectionHighlighted = (connectionId: string) => {
    if (!hoveredWidget && !hoveredConnection) return false;
    if (hoveredConnection === connectionId) return true;
    if (hoveredWidget) {
      const conn = connections?.find(c => c.id === connectionId);
      return conn?.from.widgetId === hoveredWidget || conn?.to.widgetId === hoveredWidget;
    }
    return false;
  };

  return (
    <div ref={containerRef} style={styles.container}>
      <svg
        viewBox={`0 0 ${dimensions.width} ${dimensions.height}`}
        style={styles.svg}
        onMouseLeave={handleMouseLeave}
      >
        {/* Definitions for gradients and markers */}
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon
              points="0 0, 10 3.5, 0 7"
              fill="#64748b"
            />
          </marker>
          <marker
            id="arrowhead-highlight"
            markerWidth="10"
            markerHeight="7"
            refX="9"
            refY="3.5"
            orient="auto"
          >
            <polygon
              points="0 0, 10 3.5, 0 7"
              fill="#8b5cf6"
            />
          </marker>
          <linearGradient id="flowGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.8" />
          </linearGradient>
        </defs>

        {/* Connections */}
        {connections?.map((connection) => {
          const path = generatePath(connection);
          const highlighted = isConnectionHighlighted(connection.id);
          const dimmed = (hoveredWidget || hoveredConnection) && !highlighted;

          return (
            <g key={connection.id}>
              {/* Background path for hover area */}
              <path
                d={path}
                fill="none"
                stroke="transparent"
                strokeWidth={20}
                style={{ cursor: interactive ? 'pointer' : 'default' }}
                onMouseEnter={(e) => handleConnectionHover(connection, e)}
              />
              {/* Visible path */}
              <path
                d={path}
                fill="none"
                stroke={highlighted ? '#8b5cf6' : '#3f3f46'}
                strokeWidth={highlighted ? 3 : 2}
                strokeDasharray={highlighted ? 'none' : '5,5'}
                markerEnd={highlighted ? 'url(#arrowhead-highlight)' : 'url(#arrowhead)'}
                style={{
                  opacity: dimmed ? 0.3 : 1,
                  transition: 'all 0.2s',
                }}
              />
              {/* Animated flow indicator */}
              {highlighted && (
                <circle r="4" fill="#8b5cf6">
                  <animateMotion
                    dur="1.5s"
                    repeatCount="indefinite"
                    path={path}
                  />
                </circle>
              )}
            </g>
          );
        })}

        {/* Widgets */}
        {widgets.map((widget) => {
          const pos = nodePositions[widget.templateId];
          if (!pos) return null;

          const highlighted = isWidgetHighlighted(widget.templateId);
          const dimmed = (hoveredWidget || hoveredConnection) && !highlighted;
          const color = getWidgetColor(widget);

          return (
            <g
              key={widget.templateId}
              transform={`translate(${pos.x}, ${pos.y})`}
              style={{
                cursor: interactive ? 'pointer' : 'default',
                opacity: dimmed ? 0.4 : 1,
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={(e) => handleWidgetHover(widget, e)}
            >
              {/* Widget box */}
              <rect
                width={pos.width}
                height={pos.height}
                rx={8}
                fill={highlighted ? 'rgba(139, 92, 246, 0.2)' : 'rgba(255, 255, 255, 0.05)'}
                stroke={highlighted ? '#8b5cf6' : color}
                strokeWidth={highlighted ? 2 : 1}
              />

              {/* Widget icon/indicator */}
              <circle
                cx={12}
                cy={12}
                r={6}
                fill={color}
              />

              {/* Widget name */}
              {showLabels && (
                <text
                  x={pos.width / 2}
                  y={pos.height / 2 + 4}
                  textAnchor="middle"
                  fill="#fff"
                  fontSize={12}
                  fontWeight={500}
                  style={{ pointerEvents: 'none' }}
                >
                  {(widget.name || widget.widgetDefId).slice(0, 15)}
                  {(widget.name || widget.widgetDefId).length > 15 ? '...' : ''}
                </text>
              )}

              {/* Input/Output ports */}
              {widget.ports?.inputs?.map((_, i) => (
                <circle
                  key={`in-${i}`}
                  cx={0}
                  cy={pos.height / 2 + (i - (widget.ports?.inputs?.length || 1) / 2 + 0.5) * 12}
                  r={4}
                  fill="#3b82f6"
                />
              ))}
              {widget.ports?.outputs?.map((_, i) => (
                <circle
                  key={`out-${i}`}
                  cx={pos.width}
                  cy={pos.height / 2 + (i - (widget.ports?.outputs?.length || 1) / 2 + 0.5) * 12}
                  r={4}
                  fill="#22c55e"
                />
              ))}
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          style={{
            ...styles.tooltip,
            left: tooltip.x,
            top: tooltip.y,
          }}
        >
          {tooltip.content}
        </div>
      )}
    </div>
  );
};

export default PipelineFlowDiagram;

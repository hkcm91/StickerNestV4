/**
 * StickerNest - NodeGraphView Component
 * Full node-graph visualization for the widget hierarchy
 */

import React, { useRef, useCallback, useEffect, useMemo } from 'react';
import { GraphNode, type PortDefinition } from './GraphNode';
import { GraphConnection } from './GraphConnection';
import { useGraphLayout } from './useGraphLayout';
import { useGraphInteraction } from './useGraphInteraction';
import { SNButton } from '../../shared-ui/SNButton';
import type { WidgetCategory } from '../../types/widgetCategory';

export interface GraphNodeData {
  id: string;
  name: string;
  category: WidgetCategory;
  parentId?: string | null;
  inputs?: PortDefinition[];
  outputs?: PortDefinition[];
  connectionStatus?: 'connected' | 'partial' | 'disconnected' | 'error';
}

export interface GraphConnectionData {
  id: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
  hasError?: boolean;
}

export interface NodeGraphViewProps {
  /** Nodes to display */
  nodes: GraphNodeData[];
  /** Connections between nodes */
  connections: GraphConnectionData[];
  /** Currently selected node ID */
  selectedNodeId?: string | null;
  /** Called when a node is selected */
  onNodeSelect?: (nodeId: string) => void;
  /** Called when a connection is clicked */
  onConnectionClick?: (connectionId: string) => void;
  /** Called when a new connection is created */
  onCreateConnection?: (fromNodeId: string, fromPortId: string, toNodeId: string, toPortId: string) => void;
  /** Toolbar position */
  toolbarPosition?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Whether to show the minimap */
  showMinimap?: boolean;
  /** Custom class name */
  className?: string;
}

export const NodeGraphView: React.FC<NodeGraphViewProps> = ({
  nodes,
  connections,
  selectedNodeId,
  onNodeSelect,
  onConnectionClick,
  onCreateConnection,
  toolbarPosition = 'top-right',
  showMinimap = true,
  className,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Layout management
  // Memoize to avoid recreating the array reference on each render,
  // which would cause useGraphLayout to recalculate positions unnecessarily
  const layoutNodes = useMemo(() =>
    nodes.map(n => ({ id: n.id, parentId: n.parentId })),
    [nodes]
  );

  const {
    positions,
    containerSize,
    updateNodePosition,
    autoLayout,
  } = useGraphLayout({ nodes: layoutNodes });

  // Interaction management
  const {
    viewport,
    selection,
    dragState,
    zoomIn,
    zoomOut,
    resetView,
    fitToContent,
    selectNode,
    clearSelection,
    // setHoveredNode - available for future hover state management
    startNodeDrag,
    handleWheel,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
  } = useGraphInteraction({
    onNodeSelect,
    onNodeDrag: updateNodePosition,
  });

  // TODO: Connection creation via drag-from-port will be implemented
  // when the port drag interaction is added to GraphNode.
  // The onCreateConnection prop is available for parent components to handle
  // new connections once port dragging emits the necessary events.
  void onCreateConnection; // Acknowledge prop to avoid unused variable warning

  // Fit to content on mount
  useEffect(() => {
    if (containerRef.current && containerSize.width > 0) {
      const rect = containerRef.current.getBoundingClientRect();
      fitToContent(containerSize.width, containerSize.height, rect.width, rect.height);
    }
  }, [containerSize, fitToContent]);

  // Handle node click
  const handleNodeClick = useCallback((nodeId: string) => {
    selectNode(nodeId);
    onNodeSelect?.(nodeId);
  }, [selectNode, onNodeSelect]);

  // Handle node drag start
  const handleNodeDragStart = useCallback((nodeId: string, e: React.MouseEvent) => {
    const pos = positions.get(nodeId);
    if (pos) {
      startNodeDrag(nodeId, e.clientX, e.clientY, pos.x, pos.y);
    }
  }, [positions, startNodeDrag]);

  // Calculate connection line coordinates
  const getConnectionCoords = useCallback((conn: GraphConnectionData) => {
    const fromPos = positions.get(conn.fromNodeId);
    const toPos = positions.get(conn.toNodeId);

    if (!fromPos || !toPos) return null;

    // Output port is on the right side
    const fromX = fromPos.x + fromPos.width;
    const fromY = fromPos.y + fromPos.height / 2;

    // Input port is on the left side
    const toX = toPos.x;
    const toY = toPos.y + toPos.height / 2;

    return {
      from: { x: fromX, y: fromY },
      to: { x: toX, y: toY },
    };
  }, [positions]);

  const containerStyle: React.CSSProperties = {
    position: 'relative',
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    background: 'radial-gradient(circle at center, rgba(30, 30, 45, 1) 0%, rgba(15, 15, 25, 1) 100%)',
    cursor: dragState.isDragging ? 'grabbing' : 'grab',
  };

  const canvasStyle: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    width: '100%',
    height: '100%',
    transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
    transformOrigin: '0 0',
  };

  const gridStyle: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    top: 0,
    width: containerSize.width * 2,
    height: containerSize.height * 2,
    backgroundImage: `
      linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px)
    `,
    backgroundSize: '40px 40px',
    pointerEvents: 'none',
  };

  const toolbarStyle: React.CSSProperties = {
    position: 'absolute',
    display: 'flex',
    gap: 4,
    padding: 8,
    background: 'rgba(20, 20, 30, 0.9)',
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    backdropFilter: 'blur(8px)',
    zIndex: 100,
    ...(toolbarPosition === 'top-left' && { top: 12, left: 12 }),
    ...(toolbarPosition === 'top-right' && { top: 12, right: 12 }),
    ...(toolbarPosition === 'bottom-left' && { bottom: 12, left: 12 }),
    ...(toolbarPosition === 'bottom-right' && { bottom: 12, right: 12 }),
  };

  const zoomLabelStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    padding: '0 8px',
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.6)',
    fontFamily: 'monospace',
  };

  const minimapStyle: React.CSSProperties = {
    position: 'absolute',
    bottom: 12,
    right: 12,
    width: 150,
    height: 100,
    background: 'rgba(20, 20, 30, 0.9)',
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
    zIndex: 100,
  };

  return (
    <div
      ref={containerRef}
      className={className}
      style={containerStyle}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={(e) => {
        // Only clear selection if clicking directly on the container, not on children
        if (e.target === e.currentTarget) {
          clearSelection();
        }
      }}
    >
      {/* Grid background */}
      <div style={gridStyle} />

      {/* Canvas with nodes and connections */}
      <div style={canvasStyle}>
        {/* SVG layer for connections */}
        <svg
          ref={svgRef}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: containerSize.width,
            height: containerSize.height,
            pointerEvents: 'none',
            overflow: 'visible',
          }}
        >
          {connections.map(conn => {
            const coords = getConnectionCoords(conn);
            if (!coords) return null;

            return (
              <GraphConnection
                key={conn.id}
                connectionId={conn.id}
                from={coords.from}
                to={coords.to}
                hasError={conn.hasError}
                isSelected={false}
                onClick={onConnectionClick}
              />
            );
          })}
        </svg>

        {/* Nodes layer */}
        {nodes.map(node => {
          const pos = positions.get(node.id);
          if (!pos) return null;

          return (
            <GraphNode
              key={node.id}
              nodeId={node.id}
              name={node.name}
              category={node.category}
              x={pos.x}
              y={pos.y}
              width={pos.width}
              height={pos.height}
              inputs={node.inputs}
              outputs={node.outputs}
              isSelected={selection.selectedNodes.has(node.id) || selectedNodeId === node.id}
              isHovered={selection.hoveredNode === node.id}
              connectionStatus={node.connectionStatus}
              onClick={handleNodeClick}
              onDragStart={handleNodeDragStart}
            />
          );
        })}
      </div>

      {/* Toolbar */}
      <div style={toolbarStyle}>
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon="zoomIn"
          onClick={zoomIn}
          title="Zoom In"
        />
        <span style={zoomLabelStyle}>{Math.round(viewport.zoom * 100)}%</span>
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon="zoomOut"
          onClick={zoomOut}
          title="Zoom Out"
        />
        <div style={{ width: 1, background: 'rgba(255, 255, 255, 0.1)', margin: '0 4px' }} />
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon="maximize"
          onClick={() => {
            if (containerRef.current) {
              const rect = containerRef.current.getBoundingClientRect();
              fitToContent(containerSize.width, containerSize.height, rect.width, rect.height);
            }
          }}
          title="Fit to Content"
        />
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon="refreshCw"
          onClick={autoLayout}
          title="Auto Layout"
        />
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon="home"
          onClick={resetView}
          title="Reset View"
        />
      </div>

      {/* Minimap */}
      {showMinimap && nodes.length > 0 && (
        <div style={minimapStyle}>
          <svg width="100%" height="100%" viewBox={`0 0 ${containerSize.width} ${containerSize.height}`}>
            {/* Nodes in minimap */}
            {nodes.map(node => {
              const pos = positions.get(node.id);
              if (!pos) return null;

              return (
                <rect
                  key={node.id}
                  x={pos.x}
                  y={pos.y}
                  width={pos.width}
                  height={pos.height}
                  fill={selection.selectedNodes.has(node.id) ? '#8b5cf6' : 'rgba(255, 255, 255, 0.3)'}
                  rx={4}
                />
              );
            })}

            {/* Viewport indicator */}
            {containerRef.current && (
              <rect
                x={-viewport.x / viewport.zoom}
                y={-viewport.y / viewport.zoom}
                width={containerRef.current.clientWidth / viewport.zoom}
                height={containerRef.current.clientHeight / viewport.zoom}
                fill="none"
                stroke="#8b5cf6"
                strokeWidth={2}
                rx={4}
              />
            )}
          </svg>
        </div>
      )}
    </div>
  );
};

export default NodeGraphView;

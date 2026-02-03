/**
 * StickerNest Widget Lab - Simplified Canvas View
 *
 * A simplified canvas preview that shows widgets in a visual layout
 * similar to the main canvas editor but with limited editing capabilities.
 * Perfect for reviewing widget appearance and basic positioning.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { Pipeline, PipelineNode, WidgetInstance } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';

export interface SimplifiedCanvasViewProps {
  /** The active pipeline containing nodes to render */
  pipeline: Pipeline | null;
  /** Map of widget definition IDs to manifests */
  manifests: Map<string, WidgetManifest>;
  /** Map of node IDs to widget definition IDs */
  nodeToWidgetDefId: Map<string, string>;
  /** Selected node IDs */
  selectedNodeIds: Set<string>;
  /** Callback when a node is selected */
  onSelectNode: (nodeId: string, additive?: boolean) => void;
  /** Callback when a node position is updated */
  onUpdateNodePosition?: (nodeId: string, position: { x: number; y: number }) => void;
  /** Debug mode - shows additional overlays */
  debugMode?: boolean;
  /** Fallback: widgets from canvas store to show when no pipeline is active */
  widgetsMap?: Map<string, WidgetInstance> | null;
}

interface CanvasWidget {
  id: string;
  nodeId: string;
  name: string;
  category?: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  manifest: WidgetManifest | null;
}

export const SimplifiedCanvasView: React.FC<SimplifiedCanvasViewProps> = ({
  pipeline,
  manifests,
  nodeToWidgetDefId,
  selectedNodeIds,
  onSelectNode,
  onUpdateNodePosition,
  debugMode = false,
  widgetsMap,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [draggedNode, setDraggedNode] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [showGrid, setShowGrid] = useState(true);
  const [showConnections, setShowConnections] = useState(true);

  // Convert pipeline nodes OR widgetsMap to canvas widgets
  const canvasWidgets: CanvasWidget[] = React.useMemo(() => {
    // If we have an active pipeline, use its nodes
    if (pipeline && pipeline.nodes.length > 0) {
      return pipeline.nodes.map((node, index) => {
        const defId = nodeToWidgetDefId.get(node.id);
        const manifest = defId ? (manifests.get(defId) || null) : null;

        // Use node position if available, otherwise auto-layout
        const position = node.position || {
          x: 100 + (index % 4) * 220,
          y: 100 + Math.floor(index / 4) * 180,
        };

        return {
          id: node.id,
          nodeId: node.id,
          name: node.label || manifest?.name || 'Widget',
          category: manifest?.category || 'unknown',
          position,
          size: { width: 180, height: 140 },
          manifest,
        };
      });
    }

    // Otherwise, fall back to widgetsMap from canvas store
    if (widgetsMap && widgetsMap.size > 0) {
      const widgets = Array.from(widgetsMap.values());
      return widgets.map((widget, index) => {
        const manifest = widget.widgetDefId ? (manifests.get(widget.widgetDefId) || null) : null;

        // Use widget position if available, otherwise auto-layout
        const position = widget.position || {
          x: 100 + (index % 4) * 220,
          y: 100 + Math.floor(index / 4) * 180,
        };

        return {
          id: widget.id,
          nodeId: widget.id,
          name: widget.name || manifest?.name || 'Widget',
          category: manifest?.category || 'unknown',
          position,
          size: {
            width: widget.width || 180,
            height: widget.height || 140
          },
          manifest,
        };
      });
    }

    return [];
  }, [pipeline, manifests, nodeToWidgetDefId, widgetsMap]);

  // Handle mouse wheel for zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom(prev => Math.max(0.25, Math.min(2, prev + delta)));
    } else {
      // Pan with scroll
      setPan(prev => ({
        x: prev.x - e.deltaX,
        y: prev.y - e.deltaY,
      }));
    }
  }, []);

  // Handle pan start
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && e.altKey)) {
      // Middle click or Alt+Left click to pan
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
      e.preventDefault();
    }
  }, [pan]);

  // Handle pan move
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    } else if (draggedNode) {
      const widget = canvasWidgets.find(w => w.nodeId === draggedNode);
      if (widget && onUpdateNodePosition) {
        const rect = containerRef.current?.getBoundingClientRect();
        if (rect) {
          const x = (e.clientX - rect.left - pan.x) / zoom - dragOffset.x;
          const y = (e.clientY - rect.top - pan.y) / zoom - dragOffset.y;
          onUpdateNodePosition(draggedNode, { x: Math.round(x), y: Math.round(y) });
        }
      }
    }
  }, [isPanning, panStart, draggedNode, canvasWidgets, onUpdateNodePosition, pan, zoom, dragOffset]);

  // Handle pan end
  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setDraggedNode(null);
  }, []);

  // Handle widget drag start
  const handleWidgetMouseDown = useCallback((e: React.MouseEvent, widget: CanvasWidget) => {
    e.stopPropagation();
    if (e.button === 0 && !e.altKey) {
      const rect = (e.target as HTMLElement).getBoundingClientRect();
      setDragOffset({
        x: (e.clientX - rect.left) / zoom,
        y: (e.clientY - rect.top) / zoom,
      });
      setDraggedNode(widget.nodeId);
      onSelectNode(widget.nodeId, e.shiftKey || e.ctrlKey || e.metaKey);
    }
  }, [onSelectNode, zoom]);

  // Handle click on canvas background
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('canvas-grid')) {
      onSelectNode('', false); // Deselect all
    }
  }, [onSelectNode]);

  // Reset view
  const handleResetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  // Zoom controls
  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(2, prev + 0.25));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(0.25, prev - 0.25));
  }, []);

  // Get category color
  const getCategoryColor = (category?: string) => {
    const colors: Record<string, string> = {
      display: '#3B82F6',
      input: '#10B981',
      data: '#F59E0B',
      behavior: '#8B5CF6',
      ai: '#EC4899',
      connector: '#14B8A6',
      container: '#6366F1',
      utility: '#6B7280',
    };
    return colors[category || 'utility'] || theme.accentPurple;
  };

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: theme.bg.primary,
        cursor: isPanning ? 'grabbing' : 'default',
      }}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onClick={handleCanvasClick}
    >
      {/* Grid Background */}
      {showGrid && (
        <div
          className="canvas-grid"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundImage: `
              linear-gradient(${theme.border}40 1px, transparent 1px),
              linear-gradient(90deg, ${theme.border}40 1px, transparent 1px)
            `,
            backgroundSize: `${32 * zoom}px ${32 * zoom}px`,
            backgroundPosition: `${pan.x}px ${pan.y}px`,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Canvas Content */}
      <div
        style={{
          position: 'absolute',
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: '0 0',
        }}
      >
        {/* Connection Lines */}
        {showConnections && pipeline && (
          <svg
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: 5000,
              height: 5000,
              pointerEvents: 'none',
              overflow: 'visible',
            }}
          >
            {pipeline.connections.map(conn => {
              const sourceWidget = canvasWidgets.find(w => w.nodeId === conn.from.nodeId);
              const targetWidget = canvasWidgets.find(w => w.nodeId === conn.to.nodeId);

              if (!sourceWidget || !targetWidget) return null;

              const startX = sourceWidget.position.x + sourceWidget.size.width;
              const startY = sourceWidget.position.y + sourceWidget.size.height / 2;
              const endX = targetWidget.position.x;
              const endY = targetWidget.position.y + targetWidget.size.height / 2;

              // Bezier curve control points
              const controlOffset = Math.abs(endX - startX) / 2;

              return (
                <path
                  key={conn.id}
                  d={`M ${startX} ${startY} C ${startX + controlOffset} ${startY}, ${endX - controlOffset} ${endY}, ${endX} ${endY}`}
                  stroke={conn.enabled === false ? theme.text.tertiary : theme.accentPurple}
                  strokeWidth={2}
                  fill="none"
                  opacity={conn.enabled === false ? 0.4 : 0.8}
                  strokeDasharray={conn.enabled === false ? '4 4' : undefined}
                />
              );
            })}
          </svg>
        )}

        {/* Widget Cards */}
        {canvasWidgets.map(widget => {
          const isSelected = selectedNodeIds.has(widget.nodeId);
          const categoryColor = getCategoryColor(widget.category);

          return (
            <div
              key={widget.id}
              onMouseDown={(e) => handleWidgetMouseDown(e, widget)}
              style={{
                position: 'absolute',
                left: widget.position.x,
                top: widget.position.y,
                width: widget.size.width,
                height: widget.size.height,
                background: theme.bg.secondary,
                border: `2px solid ${isSelected ? theme.accentPurple : theme.border}`,
                borderRadius: 12,
                cursor: 'move',
                boxShadow: isSelected
                  ? `0 0 0 2px ${theme.accentPurple}40, 0 4px 12px rgba(0,0,0,0.3)`
                  : '0 2px 8px rgba(0,0,0,0.2)',
                transition: draggedNode === widget.nodeId ? 'none' : 'box-shadow 0.15s',
                userSelect: 'none',
                overflow: 'hidden',
              }}
            >
              {/* Category Indicator */}
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: categoryColor,
                  borderRadius: '10px 10px 0 0',
                }}
              />

              {/* Widget Content */}
              <div style={{ padding: 12, paddingTop: 16 }}>
                {/* Header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 8,
                }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      background: `${categoryColor}20`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <SNIcon
                      name="box"
                      size="sm"
                      style={{ color: categoryColor }}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 600,
                        color: theme.text.primary,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {widget.name}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: theme.text.tertiary,
                        textTransform: 'capitalize',
                      }}
                    >
                      {widget.category}
                    </div>
                  </div>
                </div>

                {/* Ports Preview */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
                  {/* Inputs */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {widget.manifest?.inputs && Object.keys(widget.manifest.inputs).slice(0, 3).map(name => (
                      <div
                        key={name}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <div
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: theme.accent,
                          }}
                        />
                        <span style={{ fontSize: 9, color: theme.text.tertiary }}>
                          {name}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Outputs */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                    {widget.manifest?.outputs && Object.keys(widget.manifest.outputs).slice(0, 3).map(name => (
                      <div
                        key={name}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <span style={{ fontSize: 9, color: theme.text.tertiary }}>
                          {name}
                        </span>
                        <div
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            background: theme.accentPurple,
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Debug Info */}
                {debugMode && (
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 4,
                      left: 8,
                      right: 8,
                      fontSize: 8,
                      color: theme.text.tertiary,
                      fontFamily: 'monospace',
                    }}
                  >
                    {widget.position.x}, {widget.position.y}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Toolbar */}
      <div
        style={{
          position: 'absolute',
          bottom: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: 6,
          background: theme.bg.secondary,
          border: `1px solid ${theme.border}`,
          borderRadius: 8,
          boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        }}
      >
        <ToolbarButton
          icon="minus"
          onClick={handleZoomOut}
          title="Zoom Out"
        />
        <div
          style={{
            padding: '4px 8px',
            fontSize: 11,
            color: theme.text.secondary,
            minWidth: 50,
            textAlign: 'center',
          }}
        >
          {Math.round(zoom * 100)}%
        </div>
        <ToolbarButton
          icon="plus"
          onClick={handleZoomIn}
          title="Zoom In"
        />

        <div style={{ width: 1, height: 20, background: theme.border, margin: '0 4px' }} />

        <ToolbarButton
          icon="maximize"
          onClick={handleResetView}
          title="Reset View"
        />
        <ToolbarButton
          icon="grid"
          onClick={() => setShowGrid(!showGrid)}
          active={showGrid}
          title="Toggle Grid"
        />
        <ToolbarButton
          icon="link"
          onClick={() => setShowConnections(!showConnections)}
          active={showConnections}
          title="Toggle Connections"
        />
      </div>

      {/* Widget Count */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          padding: '8px 12px',
          background: theme.bg.secondary,
          border: `1px solid ${theme.border}`,
          borderRadius: 8,
          fontSize: 12,
          color: theme.text.secondary,
        }}
      >
        <span style={{ fontWeight: 600, color: theme.text.primary }}>{canvasWidgets.length}</span> widgets
        {selectedNodeIds.size > 0 && (
          <span style={{ marginLeft: 8, color: theme.accentPurple }}>
            {selectedNodeIds.size} selected
          </span>
        )}
      </div>

      {/* Help Hint */}
      <div
        style={{
          position: 'absolute',
          top: 16,
          right: 16,
          padding: '6px 10px',
          background: `${theme.bg.secondary}CC`,
          border: `1px solid ${theme.border}`,
          borderRadius: 6,
          fontSize: 10,
          color: theme.text.tertiary,
        }}
      >
        Scroll to pan | Alt+Drag or Middle-click to pan | Ctrl+Scroll to zoom
      </div>
    </div>
  );
};

interface ToolbarButtonProps {
  icon: string;
  onClick: () => void;
  title?: string;
  active?: boolean;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({
  icon,
  onClick,
  title,
  active = false,
}) => (
  <button
    onClick={onClick}
    title={title}
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: 28,
      height: 28,
      padding: 0,
      background: active ? theme.accentPurpleMuted : 'transparent',
      border: 'none',
      borderRadius: 4,
      color: active ? theme.accentPurple : theme.text.secondary,
      cursor: 'pointer',
    }}
  >
    <SNIcon name={icon as any} size="sm" />
  </button>
);

export default SimplifiedCanvasView;

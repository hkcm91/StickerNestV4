/**
 * StickerNest v2 - Workflow Editor
 *
 * Visual node-based automation editor (n8n/Zapier style).
 * Features:
 * - Dotted grid background with pan/zoom
 * - Draggable nodes with ports
 * - Bezier curve connections
 * - Node palette sidebar
 * - Configuration panel
 */

import React, { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { useWorkflowStore } from '../../state/useWorkflowStore';
import { WorkflowNode } from './WorkflowNode';
import { WorkflowConnections } from './WorkflowConnections';
import { WorkflowNodePalette } from './WorkflowNodePalette';
import { WorkflowNodeConfig } from './WorkflowNodeConfig';
import { WorkflowToolbar } from './WorkflowToolbar';
import { WorkflowMinimap } from './WorkflowMinimap';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import type { WorkflowPosition, WorkflowNodeCategory } from '../../types/workflow';

// ============================================================================
// Types
// ============================================================================

interface WorkflowEditorProps {
  /** Initial workflow ID to load */
  workflowId?: string;
  /** Canvas ID for widget integration */
  canvasId?: string;
  /** Callback when workflow is saved */
  onSave?: () => void;
  /** Callback when editor is closed */
  onClose?: () => void;
}

// ============================================================================
// Component
// ============================================================================

export const WorkflowEditor: React.FC<WorkflowEditorProps> = ({
  workflowId,
  canvasId,
  onSave,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Store state
  const workflow = useWorkflowStore((s) => s.workflow);
  const viewport = useWorkflowStore((s) => s.viewport);
  const selection = useWorkflowStore((s) => s.selection);
  const connectionDrag = useWorkflowStore((s) => s.connectionDrag);
  const grid = useWorkflowStore((s) => s.grid);
  const sidebarPanel = useWorkflowStore((s) => s.sidebarPanel);
  const isExecuting = useWorkflowStore((s) => s.isExecuting);

  // Store actions
  const createWorkflow = useWorkflowStore((s) => s.createWorkflow);
  const setViewport = useWorkflowStore((s) => s.setViewport);
  const zoomIn = useWorkflowStore((s) => s.zoomIn);
  const zoomOut = useWorkflowStore((s) => s.zoomOut);
  const zoomTo = useWorkflowStore((s) => s.zoomTo);
  const resetViewport = useWorkflowStore((s) => s.resetViewport);
  const deselectAll = useWorkflowStore((s) => s.deselectAll);
  const deleteSelected = useWorkflowStore((s) => s.deleteSelected);
  const updateConnectionDrag = useWorkflowStore((s) => s.updateConnectionDrag);
  const cancelConnectionDrag = useWorkflowStore((s) => s.cancelConnectionDrag);
  const setSidebarPanel = useWorkflowStore((s) => s.setSidebarPanel);
  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);

  // Local state
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<WorkflowPosition | null>(null);
  const [showMinimap, setShowMinimap] = useState(true);

  // Create new workflow if none loaded
  useEffect(() => {
    if (!workflow) {
      createWorkflow('Untitled Workflow', canvasId);
    }
  }, [workflow, canvasId, createWorkflow]);

  // Calculate grid background style
  const gridStyle = useMemo(() => {
    const dotSize = 1.5;
    const gridSize = grid.size * viewport.zoom;

    return {
      backgroundImage: grid.showGrid
        ? `radial-gradient(circle, var(--sn-border-primary) ${dotSize}px, transparent ${dotSize}px)`
        : 'none',
      backgroundSize: `${gridSize}px ${gridSize}px`,
      backgroundPosition: `${viewport.panX % gridSize}px ${viewport.panY % gridSize}px`,
    };
  }, [grid.showGrid, grid.size, viewport.zoom, viewport.panX, viewport.panY]);

  // Pan handlers
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      // Only pan with middle mouse or space+left click
      if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
        e.preventDefault();
        setIsPanning(true);
        setPanStart({ x: e.clientX - viewport.panX, y: e.clientY - viewport.panY });
      } else if (e.button === 0 && e.target === gridRef.current) {
        // Click on empty space - deselect
        deselectAll();
      }
    },
    [viewport.panX, viewport.panY, deselectAll]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (isPanning && panStart) {
        setViewport({
          panX: e.clientX - panStart.x,
          panY: e.clientY - panStart.y,
        });
      }

      // Update connection drag position
      if (connectionDrag && gridRef.current) {
        const rect = gridRef.current.getBoundingClientRect();
        updateConnectionDrag({
          x: (e.clientX - rect.left - viewport.panX) / viewport.zoom,
          y: (e.clientY - rect.top - viewport.panY) / viewport.zoom,
        });
      }
    },
    [isPanning, panStart, connectionDrag, viewport, setViewport, updateConnectionDrag]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
    setPanStart(null);

    if (connectionDrag) {
      cancelConnectionDrag();
    }
  }, [connectionDrag, cancelConnectionDrag]);

  // Zoom with wheel
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();

      if (e.ctrlKey || e.metaKey) {
        // Zoom
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = Math.max(0.25, Math.min(2, viewport.zoom * delta));
        zoomTo(newZoom);
      } else {
        // Pan
        setViewport({
          panX: viewport.panX - e.deltaX,
          panY: viewport.panY - e.deltaY,
        });
      }
    },
    [viewport, setViewport, zoomTo]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle if typing in input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        deleteSelected();
      } else if (e.key === 'Escape') {
        deselectAll();
        cancelConnectionDrag();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'a') {
        e.preventDefault();
        useWorkflowStore.getState().selectAll();
      } else if (e.key === '+' || e.key === '=') {
        zoomIn();
      } else if (e.key === '-') {
        zoomOut();
      } else if (e.key === '0') {
        resetViewport();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleteSelected, deselectAll, cancelConnectionDrag, undo, redo, zoomIn, zoomOut, resetViewport]);

  // Convert screen position to grid position
  const screenToGrid = useCallback(
    (screenX: number, screenY: number): WorkflowPosition => {
      if (!gridRef.current) return { x: 0, y: 0 };
      const rect = gridRef.current.getBoundingClientRect();
      return {
        x: (screenX - rect.left - viewport.panX) / viewport.zoom,
        y: (screenY - rect.top - viewport.panY) / viewport.zoom,
      };
    },
    [viewport]
  );

  // Selected node for config panel
  const selectedNode = useMemo(() => {
    if (!workflow || selection.nodeIds.size !== 1) return null;
    const nodeId = Array.from(selection.nodeIds)[0];
    return workflow.nodes.find((n) => n.id === nodeId) || null;
  }, [workflow, selection.nodeIds]);

  if (!workflow) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          background: 'var(--sn-bg-primary)',
          color: 'var(--sn-text-secondary)',
        }}
      >
        Loading workflow...
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="workflow-editor"
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: 'var(--sn-bg-secondary)',
        overflow: 'hidden',
      }}
    >
      {/* Toolbar */}
      <WorkflowToolbar
        workflowName={workflow.name}
        isExecuting={isExecuting}
        onSave={() => {
          useWorkflowStore.getState().saveWorkflow();
          onSave?.();
        }}
        onClose={onClose}
      />

      {/* Main content */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Node Palette Sidebar */}
        {sidebarPanel === 'nodes' && (
          <WorkflowNodePalette
            onAddNode={(nodeData) => {
              // Add node at center of viewport
              const centerX = -viewport.panX / viewport.zoom + 400;
              const centerY = -viewport.panY / viewport.zoom + 300;
              useWorkflowStore.getState().addNode({
                ...nodeData,
                position: { x: centerX, y: centerY },
              });
            }}
          />
        )}

        {/* Config Panel */}
        {sidebarPanel === 'config' && selectedNode && (
          <WorkflowNodeConfig
            node={selectedNode}
            onClose={() => setSidebarPanel('nodes')}
          />
        )}

        {/* Grid Canvas */}
        <div
          ref={gridRef}
          className="workflow-grid"
          style={{
            flex: 1,
            position: 'relative',
            overflow: 'hidden',
            cursor: isPanning ? 'grabbing' : connectionDrag ? 'crosshair' : 'default',
            ...gridStyle,
          }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          {/* Transform container */}
          <div
            style={{
              position: 'absolute',
              transformOrigin: '0 0',
              transform: `translate(${viewport.panX}px, ${viewport.panY}px) scale(${viewport.zoom})`,
            }}
          >
            {/* Connections layer (SVG) */}
            <WorkflowConnections
              nodes={workflow.nodes}
              connections={workflow.connections}
              selectedConnectionIds={selection.connectionIds}
              connectionDrag={connectionDrag}
            />

            {/* Nodes layer */}
            {workflow.nodes.map((node) => (
              <WorkflowNode
                key={node.id}
                node={node}
                isSelected={selection.nodeIds.has(node.id)}
                isExecuting={isExecuting && node.state?.status === 'running'}
                zoom={viewport.zoom}
                onSelect={(additive) => {
                  useWorkflowStore.getState().selectNode(node.id, additive);
                }}
                onMove={(position) => {
                  useWorkflowStore.getState().moveNode(node.id, position);
                }}
                onDoubleClick={() => {
                  setSidebarPanel('config');
                }}
              />
            ))}
          </div>

          {/* Zoom controls */}
          <div
            style={{
              position: 'absolute',
              bottom: 16,
              right: 16,
              display: 'flex',
              gap: 4,
              padding: 4,
              background: 'var(--sn-glass-bg)',
              borderRadius: 'var(--sn-radius-lg)',
              backdropFilter: 'blur(8px)',
              border: '1px solid var(--sn-glass-border)',
            }}
          >
            <SNIconButton
              icon="minus"
              variant="ghost"
              size="sm"
              tooltip="Zoom out"
              onClick={zoomOut}
            />
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '0 8px',
                fontSize: 11,
                color: 'var(--sn-text-secondary)',
                minWidth: 48,
                justifyContent: 'center',
              }}
            >
              {Math.round(viewport.zoom * 100)}%
            </div>
            <SNIconButton
              icon="plus"
              variant="ghost"
              size="sm"
              tooltip="Zoom in"
              onClick={zoomIn}
            />
            <SNIconButton
              icon="maximize"
              variant="ghost"
              size="sm"
              tooltip="Reset view"
              onClick={resetViewport}
            />
          </div>

          {/* Empty state */}
          {workflow.nodes.length === 0 && (
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
                color: 'var(--sn-text-tertiary)',
              }}
            >
              <SNIcon name="workflow" size="xl" />
              <div style={{ marginTop: 16, fontSize: 14 }}>
                Drag nodes from the left panel to start building
              </div>
              <div style={{ marginTop: 8, fontSize: 12, opacity: 0.7 }}>
                or double-click to add a node
              </div>
            </div>
          )}

          {/* Minimap */}
          {showMinimap && workflow.nodes.length > 0 && (
            <WorkflowMinimap
              nodes={workflow.nodes}
              viewport={viewport}
              onNavigate={(position) => {
                setViewport({
                  panX: -position.x * viewport.zoom,
                  panY: -position.y * viewport.zoom,
                });
              }}
            />
          )}
        </div>
      </div>

      {/* Status bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '4px 12px',
          background: 'var(--sn-bg-tertiary)',
          borderTop: '1px solid var(--sn-border-primary)',
          fontSize: 11,
          color: 'var(--sn-text-tertiary)',
        }}
      >
        <div style={{ display: 'flex', gap: 16 }}>
          <span>{workflow.nodes.length} nodes</span>
          <span>{workflow.connections.length} connections</span>
          {selection.nodeIds.size > 0 && (
            <span>{selection.nodeIds.size} selected</span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={grid.snapToGrid}
              onChange={() => useWorkflowStore.getState().toggleSnapToGrid()}
              style={{ margin: 0 }}
            />
            Snap to grid
          </label>
          <span>Grid: {grid.size}px</span>
        </div>
      </div>
    </div>
  );
};

export default WorkflowEditor;

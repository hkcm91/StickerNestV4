/**
 * StickerNest Widget Lab - Node Graph View
 *
 * Visual node-based representation of widget hierarchy showing:
 * - Canvas structure
 * - Widget internals (State, Bindings, Events, Outputs)
 * - Connection lines with data flow indicators
 * - Zoom and pan controls
 * - Multi-select with shift+click and box/marquee selection
 */

import React, { useState, useRef, useCallback, useMemo, useEffect } from 'react';
import { theme } from '../../theme';
import type { WidgetLabSession, PlannedNode } from '../../../types/widgetLabExtended';
import type { WidgetInstance, WidgetGroup, Pipeline, PipelineNode } from '../../../types/domain';

// Import extracted types and components
import {
  GRID_SIZE,
  type GraphNode,
  type GraphSection,
  type GraphConnection,
  type SelectionBox,
  type DragState,
  type HoveredPort,
  type ConnectionValidationResult,
  type MagneticSnapState,
} from './nodeGraph/types';
import {
  GraphNodeComponent,
  PlannedGraphNodeComponent,
} from './nodeGraph/GraphNode';
import {
  ControlButton,
  SnapToGridToggle,
  SelectionBadge,
  MiniMap,
} from './nodeGraph/CanvasControls';
import {
  ConnectionRenderer,
  ConnectionSuggestionsRenderer,
  ConnectionDragPreview,
  type ConnectionSuggestion,
} from './nodeGraph/ConnectionRenderer';
import {
  nodeIntersectsSelectionBox,
  getSelectionBoxScreenCoords,
  findNearestPort,
  getMagneticPhase,
  interpolateMagneticPosition,
  MAGNETIC_PULL_DISTANCE,
} from '../../utils/graphGeometry';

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
  /** @deprecated Use onSelectNodes instead for multi-selection support */
  onSelectNode?: (nodeId: string) => void;
  /** Called when selection changes - receives array of selected node IDs */
  onSelectNodes: (nodeIds: string[]) => void;
  /** Currently selected node IDs for controlled multi-selection */
  selectedNodeIds?: Set<string>;
  onToggleExpand: (nodeId: string) => void;
  onSelectPlannedNode?: (nodeId: string) => void;
  onAddPlannedChild?: (parentId: string | null) => void;
  onGeneratePlannedNode?: (nodeId: string) => void;
  onConfirmPlannedNode?: (nodeId: string) => void;
  onNodePositionChange?: (nodeId: string, position: { x: number; y: number }) => void;
  onCreateConnection?: (from: { nodeId: string; portId: string }, to: { nodeId: string; portId: string }) => void;
  pipelines?: Pipeline[];
  connectionActivity?: Map<string, number>;
  /** Currently selected connection ID */
  selectedConnectionId?: string | null;
  /** Called when a connection is selected */
  onSelectConnection?: (connectionId: string | null) => void;
  /** Called when a connection is deleted */
  onDeleteConnection?: (connectionId: string) => void;
  /** Called when a connection's enabled state is toggled */
  onToggleConnectionEnabled?: (connectionId: string, enabled: boolean) => void;
  /** Called when connection context menu is requested */
  onConnectionContextMenu?: (connectionId: string, position: { x: number; y: number }) => void;
  /** Validation errors for connections (connectionId -> error message) */
  connectionValidation?: Map<string, ConnectionValidationResult>;
  /** Validate a proposed new connection during drag */
  validateNewConnection?: (
    fromNodeId: string,
    fromPortName: string,
    toNodeId: string,
    toPortName: string
  ) => ConnectionValidationResult;
  /** Connection suggestions for selected nodes */
  connectionSuggestions?: ConnectionSuggestion[];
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
  onSelectNodes,
  selectedNodeIds: controlledSelectedNodeIds,
  onToggleExpand,
  onSelectPlannedNode,
  onAddPlannedChild,
  onGeneratePlannedNode,
  onConfirmPlannedNode,
  onNodePositionChange,
  onCreateConnection,
  pipelines = [],
  connectionActivity,
  selectedConnectionId,
  onSelectConnection,
  onDeleteConnection,
  onToggleConnectionEnabled,
  onConnectionContextMenu,
  connectionValidation,
  validateNewConnection,
  connectionSuggestions,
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
  const [hoveredPort, setHoveredPort] = useState<HoveredPort | null>(null);

  // Hover state for connections (for highlighting)
  const [hoveredConnectionId, setHoveredConnectionId] = useState<string | null>(null);

  // Drag validation state (for connection preview)
  const [dragValidation, setDragValidation] = useState<ConnectionValidationResult | null>(null);

  // Magnetic snap state for connection dragging
  const [magneticSnapState, setMagneticSnapState] = useState<MagneticSnapState>({
    targetPort: null,
    distance: Infinity,
    phase: 'none',
    portPosition: null,
  });

  // Connection success animation state
  const [connectionJustMade, setConnectionJustMade] = useState<{
    position: { x: number; y: number };
    timestamp: number;
  } | null>(null);

  // Multi-selection state - use controlled if provided, otherwise internal state
  const [internalSelectedNodeIds, setInternalSelectedNodeIds] = useState<Set<string>>(
    session.selectedNodeIds || new Set()
  );
  const selectedNodeIds = controlledSelectedNodeIds ?? internalSelectedNodeIds;

  // Selection box state for visual feedback during box selection
  const [selectionBox, setSelectionBox] = useState<SelectionBox | null>(null);

  // Snap to grid state
  const [snapToGridEnabled, setSnapToGridEnabled] = useState(false);
  const [showGridOverlay, setShowGridOverlay] = useState(false);

  // Helper function to snap position to grid
  const snapPositionToGrid = useCallback((position: { x: number; y: number }) => {
    if (!snapToGridEnabled) return position;
    return {
      x: Math.round(position.x / GRID_SIZE) * GRID_SIZE,
      y: Math.round(position.y / GRID_SIZE) * GRID_SIZE,
    };
  }, [snapToGridEnabled]);

  // Validate proposed connection when hovering over a port during drag
  useEffect(() => {
    if (!validateNewConnection || !dragState?.fromPort || !hoveredPort) {
      setDragValidation(null);
      return;
    }

    // Only validate if dragging to a different node
    if (hoveredPort.nodeId === dragState.fromPort.nodeId) {
      setDragValidation({ valid: false, message: 'Cannot connect to same node' });
      return;
    }

    // Validate the proposed connection
    const result = validateNewConnection(
      dragState.fromPort.nodeId,
      dragState.fromPort.portId,
      hoveredPort.nodeId,
      hoveredPort.portId
    );
    setDragValidation(result);
  }, [dragState?.fromPort, hoveredPort, validateNewConnection]);

  // Convert screen coordinates to graph coordinates
  const screenToGraphCoords = useCallback((screenX: number, screenY: number) => {
    const container = containerRef.current;
    if (!container) return { x: screenX, y: screenY };

    const rect = container.getBoundingClientRect();
    return {
      x: (screenX - rect.left - pan.x) / zoom,
      y: (screenY - rect.top - pan.y) / zoom,
    };
  }, [pan, zoom]);

  // Helper to update selection and notify parent
  const updateSelection = useCallback((newSelection: Set<string>) => {
    if (!controlledSelectedNodeIds) {
      setInternalSelectedNodeIds(newSelection);
    }
    onSelectNodes(Array.from(newSelection));
    // Also call deprecated onSelectNode for backward compatibility
    if (onSelectNode && newSelection.size === 1) {
      onSelectNode(Array.from(newSelection)[0]);
    }
  }, [controlledSelectedNodeIds, onSelectNodes, onSelectNode]);

  // Build graph nodes from widgets
  const { nodes, connections } = useMemo(() => {
    const nodes: GraphNode[] = [];
    const connections: GraphConnection[] = [];

    if (!widgetsMap) return { nodes, connections };

    const pipelineNodeToWidgetId = new Map<string, string>();
    const pipelineConnectionState = new Map<string, { inputs: Set<string>; outputs: Set<string> }>();
    const pipelineNodesById = new Map<string, PipelineNode>();

    if (pipelines.length > 0) {
      pipelines.forEach(pipeline => {
        pipeline.nodes.forEach(node => {
          pipelineNodesById.set(node.id, node);
          if (!pipelineConnectionState.has(node.id)) {
            pipelineConnectionState.set(node.id, { inputs: new Set(), outputs: new Set() });
          }
        });
        pipeline.connections.forEach(conn => {
          pipelineConnectionState.get(conn.from.nodeId)?.outputs.add(conn.from.portName);
          pipelineConnectionState.get(conn.to.nodeId)?.inputs.add(conn.to.portName);
        });
      });
    }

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

    console.log('[NodeGraph] Building graph. Widgets:', widgets.length, 'Pipelines:', pipelines.length);
    console.log('[NodeGraph] Pipeline nodes available:', Array.from(pipelineNodesById.entries()).map(([id, n]) => ({ id, widgetInstanceId: n.widgetInstanceId, label: n.label })));

    // Log pipeline connections for debugging
    if (pipelines.length > 0) {
      pipelines.forEach(pipeline => {
        console.log('[NodeGraph] Pipeline connections:', pipeline.id, pipeline.connections.map(c => ({
          id: c.id,
          from: c.from.nodeId + ':' + c.from.portName,
          to: c.to.nodeId + ':' + c.to.portName,
        })));
      });
    }

    widgets.filter(w => !w.parentId).forEach((widget, index) => {
      const isExpanded = session.expandedNodeIds.has(widget.id);

      const pipelineNode = pipelines.length > 0
        ? Array.from(pipelineNodesById.values()).find(node =>
          node.widgetInstanceId === widget.id ||
          node.widgetInstanceId === widget.widgetDefId ||
          node.label === widget.widgetDefId
        )
        : undefined;

      console.log('[NodeGraph] Widget mapping:', {
        widgetId: widget.id,
        widgetDefId: widget.widgetDefId,
        foundPipelineNode: pipelineNode ? { id: pipelineNode.id, widgetInstanceId: pipelineNode.widgetInstanceId } : null,
        matchReason: pipelineNode
          ? (pipelineNode.widgetInstanceId === widget.id ? 'widgetInstanceId===widget.id' :
             pipelineNode.widgetInstanceId === widget.widgetDefId ? 'widgetInstanceId===widgetDefId' :
             pipelineNode.label === widget.widgetDefId ? 'label===widgetDefId' : 'unknown')
          : 'no match'
      });

      if (pipelineNode) {
        pipelineNodeToWidgetId.set(pipelineNode.id, widget.id);
        console.log('[NodeGraph] Mapped:', pipelineNode.id, '->', widget.id);
      }

      const pipelineState = pipelineNode ? pipelineConnectionState.get(pipelineNode.id) : null;
      const pipelineInputs = pipelineNode?.inputs || [];
      const pipelineOutputs = pipelineNode?.outputs || [];

      // Create sections for the widget
      const sections: GraphSection[] = pipelineNode && (pipelineInputs.length > 0 || pipelineOutputs.length > 0)
        ? [
          {
            id: `${widget.id}-inputs`,
            label: 'Inputs',
            icon: 'link',
            expanded: isExpanded,
            items: pipelineInputs.map(input => ({
              id: `${widget.id}-input-${input.name}`,
              label: input.name,
              value: input.type,
              status: pipelineState?.inputs.has(input.name) ? 'valid' : 'warning',
              connected: pipelineState?.inputs.has(input.name),
            })),
          },
          {
            id: `${widget.id}-outputs`,
            label: 'Outputs',
            icon: 'share2',
            expanded: isExpanded,
            items: pipelineOutputs.map(output => ({
              id: `${widget.id}-output-${output.name}`,
              label: output.name,
              value: output.type,
              status: pipelineState?.outputs.has(output.name) ? 'valid' : 'warning',
              connected: pipelineState?.outputs.has(output.name),
            })),
          },
        ]
        : (() => {
          // Build sections from actual widget state
          const sections: GraphSection[] = [];

          // State section - read actual widget.state
          const widgetState = widget.state || {};
          const stateKeys = Object.keys(widgetState);

          if (stateKeys.length > 0) {
            sections.push({
              id: `${widget.id}-state`,
              label: 'State',
              icon: 'database',
              expanded: isExpanded,
              items: stateKeys.slice(0, 6).map(key => {
                const value = widgetState[key];
                // Format value for display
                let displayValue: string;
                if (value === null || value === undefined) {
                  displayValue = 'null';
                } else if (typeof value === 'object') {
                  displayValue = JSON.stringify(value).substring(0, 30);
                  if (JSON.stringify(value).length > 30) displayValue += '...';
                } else {
                  displayValue = String(value).substring(0, 20);
                  if (String(value).length > 20) displayValue += '...';
                }
                return {
                  id: `${widget.id}-state-${key}`,
                  label: key,
                  value: displayValue,
                  status: undefined,
                };
              }),
            });
          }

          // Bindings section - check for metadata.bindings or look for bound state
          const bindings = widget.metadata?.bindings as Record<string, string> | undefined;
          if (bindings && Object.keys(bindings).length > 0) {
            sections.push({
              id: `${widget.id}-bindings`,
              label: 'Bindings',
              icon: 'link',
              expanded: isExpanded,
              items: Object.entries(bindings).slice(0, 4).map(([key, target]) => ({
                id: `${widget.id}-binding-${key}`,
                label: key,
                value: String(target),
                connected: true,
              })),
            });
          }

          // Events section - check for metadata.events
          const events = widget.metadata?.events as Record<string, string> | undefined;
          if (events && Object.keys(events).length > 0) {
            sections.push({
              id: `${widget.id}-events`,
              label: 'Events',
              icon: 'zap',
              expanded: isExpanded,
              items: Object.entries(events).slice(0, 4).map(([key, handler]) => ({
                id: `${widget.id}-event-${key}`,
                label: key,
                value: String(handler),
                connected: true,
              })),
            });
          }

          // If no sections were built, show empty state placeholder
          if (sections.length === 0) {
            sections.push({
              id: `${widget.id}-state`,
              label: 'State',
              icon: 'database',
              expanded: isExpanded,
              items: [{
                id: `${widget.id}-empty`,
                label: 'No state data',
                value: '',
                status: undefined,
              }],
            });
          }

          return sections;
        })();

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

    // Log final pipelineNodeToWidgetId mapping
    console.log('[NodeGraph] Final pipelineNodeToWidgetId mapping:', Array.from(pipelineNodeToWidgetId.entries()));

    if (pipelines.length > 0) {
      const now = Date.now();
      const activeWindow = 1500;

      pipelines.forEach(pipeline => {
        console.log('[NodeGraph] Processing pipeline connections for:', pipeline.id, '- count:', pipeline.connections.length);
        pipeline.connections.forEach(conn => {
          const fromWidgetId = pipelineNodeToWidgetId.get(conn.from.nodeId);
          const toWidgetId = pipelineNodeToWidgetId.get(conn.to.nodeId);

          console.log('[NodeGraph] Connection lookup:', {
            connId: conn.id,
            fromNodeId: conn.from.nodeId,
            toNodeId: conn.to.nodeId,
            fromWidgetId,
            toWidgetId,
            willRender: !!(fromWidgetId && toWidgetId)
          });

          if (!fromWidgetId || !toWidgetId) return;

          const activityTime = connectionActivity?.get(conn.id) || 0;
          const isActive = activityTime > 0 && now - activityTime < activeWindow;

          connections.push({
            id: `pipeline-${pipeline.id}-${conn.id}`,
            from: { nodeId: fromWidgetId, portId: conn.from.portName },
            to: { nodeId: toWidgetId, portId: conn.to.portName },
            type: 'pipeline',
            active: isActive,
          });
          console.log('[NodeGraph] Added pipeline connection:', `${fromWidgetId}:${conn.from.portName} -> ${toWidgetId}:${conn.to.portName}`);
        });
      });
    }

    console.log('[NodeGraph] Final connections count:', connections.length, '- pipeline connections:', connections.filter(c => c.type === 'pipeline').length);

    return { nodes, connections };
  }, [widgetsMap, session.expandedNodeIds, session.name, session.plannedNodes, nodePositions, pipelines, connectionActivity]);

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

  // Handle node click with shift support for multi-select
  const handleNodeClick = useCallback((nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (e.shiftKey) {
      // Shift+click: toggle node in selection
      const newSelection = new Set(selectedNodeIds);
      if (newSelection.has(nodeId)) {
        newSelection.delete(nodeId);
      } else {
        newSelection.add(nodeId);
      }
      updateSelection(newSelection);
    } else {
      // Regular click: select only this node
      updateSelection(new Set([nodeId]));
    }
  }, [selectedNodeIds, updateSelection]);

  // Pan and selection handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Only start if primary button and not already dragging
    if (e.button !== 0 || dragState) return;

    // Get the target element to check if we're clicking on empty canvas
    const target = e.target as HTMLElement;
    const isClickOnCanvas = target === containerRef.current ||
                           target.tagName === 'svg' ||
                           target.tagName === 'rect' ||
                           target.tagName === 'pattern' ||
                           target.closest('[data-graph-content]') === null;

    if (isClickOnCanvas) {
      // Start box selection
      const graphCoords = screenToGraphCoords(e.clientX, e.clientY);
      setDragState({
        type: 'selection',
        selectionStart: { x: e.clientX, y: e.clientY },
        startPosition: graphCoords,
        currentPosition: graphCoords,
      });
      setSelectionBox({
        startX: graphCoords.x,
        startY: graphCoords.y,
        endX: graphCoords.x,
        endY: graphCoords.y,
      });

      // Clear selection unless shift is held
      if (!e.shiftKey) {
        updateSelection(new Set());
      }
    } else {
      // Start panning
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  }, [pan, dragState, screenToGraphCoords, updateSelection]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (dragState?.type === 'selection' && dragState.startPosition) {
      // Box selection dragging
      const graphCoords = screenToGraphCoords(e.clientX, e.clientY);

      setDragState(prev => prev ? {
        ...prev,
        currentPosition: graphCoords,
      } : null);

      setSelectionBox(prev => prev ? {
        ...prev,
        endX: graphCoords.x,
        endY: graphCoords.y,
      } : null);
    } else if (dragState?.type === 'node' && dragState.nodeId && dragState.startPosition && dragState.currentPosition) {
      // Node dragging
      const dx = (e.clientX - dragState.startPosition.x) / zoom;
      const dy = (e.clientY - dragState.startPosition.y) / zoom;

      const node = nodes.find(n => n.id === dragState.nodeId);
      if (node) {
        // Calculate raw position
        const rawPos = {
          x: dragState.currentPosition!.x + dx,
          y: dragState.currentPosition!.y + dy,
        };

        // Apply snap-to-grid if enabled
        const snappedPos = snapPositionToGrid(rawPos);

        // Update local position
        setNodePositions(prev => {
          const newMap = new Map(prev);
          newMap.set(dragState.nodeId!, snappedPos);
          return newMap;
        });
      }
    } else if (dragState?.type === 'connection' && dragState.fromPort) {
      // Connection dragging - update endpoint with magnetic snap
      const screenPos = { x: e.clientX, y: e.clientY };
      const graphPos = screenToGraphCoords(e.clientX, e.clientY);

      // Determine source port type from the fromPort
      const sourcePortType: 'input' | 'output' = dragState.fromPort.portId === 'out' ? 'output' : 'input';

      // Find nearest compatible port
      const nearestPort = findNearestPort(
        graphPos,
        nodes,
        dragState.fromPort.nodeId,
        sourcePortType,
        MAGNETIC_PULL_DISTANCE
      );

      if (nearestPort) {
        const phase = getMagneticPhase(nearestPort.distance);

        // Update magnetic snap state
        setMagneticSnapState({
          targetPort: nearestPort.port,
          distance: nearestPort.distance,
          phase,
          portPosition: nearestPort.position,
        });

        // Also update hoveredPort for validation
        if (phase !== 'none') {
          setHoveredPort(nearestPort.port);
        } else {
          setHoveredPort(null);
        }
      } else {
        // No port in range - reset magnetic state
        setMagneticSnapState({
          targetPort: null,
          distance: Infinity,
          phase: 'none',
          portPosition: null,
        });
        setHoveredPort(null);
      }

      // Update drag state with screen position
      setDragState(prev => prev ? {
        ...prev,
        currentPosition: screenPos,
      } : null);
    } else if (isDragging) {
      // Canvas pan
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  }, [isDragging, dragStart, dragState, zoom, nodes, nodePositions, snapPositionToGrid, screenToGraphCoords]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (dragState?.type === 'selection' && selectionBox) {
      // Finish box selection - find all nodes within the selection box
      const nodesInSelection = nodes.filter(node =>
        node.type !== 'planned' && nodeIntersectsSelectionBox(node, selectionBox)
      );

      if (nodesInSelection.length > 0) {
        const newSelection = new Set(e.shiftKey ? selectedNodeIds : new Set<string>());
        nodesInSelection.forEach(node => newSelection.add(node.id));
        updateSelection(newSelection);
      }

      setSelectionBox(null);
    } else if (dragState?.type === 'node' && dragState.nodeId) {
      // Notify parent of final position
      const finalPos = nodePositions.get(dragState.nodeId);
      if (finalPos && onNodePositionChange) {
        onNodePositionChange(dragState.nodeId, finalPos);
      }
    } else if (dragState?.type === 'connection' && dragState.fromPort) {
      // Use magneticSnapState for connection creation (more reliable than hoveredPort)
      const targetPort = magneticSnapState.phase === 'snap' ? magneticSnapState.targetPort : hoveredPort;

      if (targetPort && targetPort.nodeId !== dragState.fromPort.nodeId) {
        console.log('[NodeGraph] Connection drag end with magnetic snap:', {
          fromPort: dragState.fromPort,
          targetPort,
          phase: magneticSnapState.phase,
        });

        if (onCreateConnection) {
          console.log('[NodeGraph] Calling onCreateConnection');
          onCreateConnection(
            { nodeId: dragState.fromPort.nodeId, portId: dragState.fromPort.portId },
            { nodeId: targetPort.nodeId, portId: targetPort.portId }
          );

          // Trigger success animation at target port position
          if (magneticSnapState.portPosition) {
            setConnectionJustMade({
              position: magneticSnapState.portPosition,
              timestamp: Date.now(),
            });
            // Clear success animation after duration
            setTimeout(() => setConnectionJustMade(null), 600);
          }
        }
      } else {
        console.log('[NodeGraph] Connection drag ended but no valid target:', {
          fromPort: dragState.fromPort,
          targetPort,
          phase: magneticSnapState.phase,
        });
      }

      // Reset magnetic snap state
      setMagneticSnapState({
        targetPort: null,
        distance: Infinity,
        phase: 'none',
        portPosition: null,
      });
    }

    setDragState(null);
    setIsDragging(false);
    setHoveredPort(null);
  }, [dragState, selectionBox, nodes, nodeIntersectsSelectionBox, selectedNodeIds, updateSelection, nodePositions, onNodePositionChange, onCreateConnection, hoveredPort, magneticSnapState]);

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

  // Handle click on empty canvas to clear selection
  const handleCanvasClick = useCallback((e: React.MouseEvent) => {
    // Only clear if clicking directly on canvas (not on a node)
    if (e.target === e.currentTarget && !e.shiftKey) {
      updateSelection(new Set());
      // Also deselect any selected connection
      onSelectConnection?.(null);
    }
  }, [updateSelection, onSelectConnection]);

  // Calculate selection box in screen coordinates for rendering
  const selectionBoxScreenCoords = useMemo(
    () => getSelectionBoxScreenCoords(selectionBox, zoom, pan),
    [selectionBox, zoom, pan]
  );

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        background: theme.bg.primary,
        position: 'relative',
        cursor: dragState?.type === 'selection' ? 'crosshair' : undefined,
      }}
      onClick={handleCanvasClick}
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
            width={GRID_SIZE * zoom}
            height={GRID_SIZE * zoom}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x % (GRID_SIZE * zoom)} ${pan.y % (GRID_SIZE * zoom)})`}
          >
            <circle
              cx={1}
              cy={1}
              r={1}
              fill="rgba(148, 163, 184, 0.1)"
            />
          </pattern>
          {/* Enhanced grid pattern for snap-to-grid overlay */}
          <pattern
            id="snap-grid-pattern"
            width={GRID_SIZE * zoom}
            height={GRID_SIZE * zoom}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x % (GRID_SIZE * zoom)} ${pan.y % (GRID_SIZE * zoom)})`}
          >
            {/* Vertical line */}
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={GRID_SIZE * zoom}
              stroke="rgba(139, 92, 246, 0.15)"
              strokeWidth={1}
            />
            {/* Horizontal line */}
            <line
              x1={0}
              y1={0}
              x2={GRID_SIZE * zoom}
              y2={0}
              stroke="rgba(139, 92, 246, 0.15)"
              strokeWidth={1}
            />
            {/* Intersection dot */}
            <circle
              cx={0}
              cy={0}
              r={2}
              fill="rgba(139, 92, 246, 0.3)"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid-pattern)" />
        {/* Show enhanced grid overlay when snap-to-grid is enabled */}
        {showGridOverlay && (
          <rect width="100%" height="100%" fill="url(#snap-grid-pattern)" />
        )}
      </svg>

      {/* Selection Box Visual Feedback */}
      {selectionBoxScreenCoords && (
        <div
          style={{
            position: 'absolute',
            left: selectionBoxScreenCoords.left,
            top: selectionBoxScreenCoords.top,
            width: selectionBoxScreenCoords.width,
            height: selectionBoxScreenCoords.height,
            background: 'rgba(139, 92, 246, 0.1)',
            border: `1px solid ${theme.accentPurple}`,
            borderRadius: 2,
            pointerEvents: 'none',
            zIndex: 1000,
          }}
        />
      )}

      {/* Graph Content */}
      <div
        data-graph-content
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

            const pathD = `M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`;

            const isPlannedConnection = conn.isPlanned || conn.type === 'planned';
            const isPipelineConnection = conn.type === 'pipeline';
            const isSelected = selectedConnectionId === conn.id;
            const isHovered = hoveredConnectionId === conn.id;
            const validation = connectionValidation?.get(conn.id);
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
              <g key={conn.id}>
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
                    onSelectConnection?.(isSelected ? null : conn.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectConnection?.(conn.id);
                    onConnectionContextMenu?.(conn.id, { x: e.clientX, y: e.clientY });
                  }}
                  onMouseEnter={() => setHoveredConnectionId(conn.id)}
                  onMouseLeave={() => setHoveredConnectionId(null)}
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
                      <title>{validation.message || 'Validation error'}</title>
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
                {session.nodeGraph.animateConnections && conn.active && !isPlannedConnection && (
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
          })}

          {/* Connection suggestion preview lines */}
          {connectionSuggestions && connectionSuggestions.length > 0 && (
            connectionSuggestions.slice(0, 8).map(suggestion => {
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
            })
          )}

          {/* Connection drag preview with magnetic snap */}
          {dragState?.type === 'connection' && dragState.fromPort && dragState.currentPosition && (
            (() => {
              const startX = dragState.fromPort.x;
              const startY = dragState.fromPort.y;
              // Convert screen coordinates to graph coordinates
              const rawEndX = (dragState.currentPosition.x - pan.x) / zoom;
              const rawEndY = (dragState.currentPosition.y - pan.y) / zoom;

              // Apply magnetic interpolation if we have a target port
              let endX = rawEndX;
              let endY = rawEndY;
              if (magneticSnapState.phase !== 'none' && magneticSnapState.portPosition) {
                const interpolated = interpolateMagneticPosition(
                  { x: rawEndX, y: rawEndY },
                  magneticSnapState.portPosition,
                  magneticSnapState.distance
                );
                endX = interpolated.x;
                endY = interpolated.y;
              }

              const controlX1 = startX + 50;
              const controlX2 = endX - 50;

              // Determine color and style based on magnetic phase and validation state
              let strokeColor = 'rgba(139, 92, 246, 0.8)'; // Default purple
              let strokeWidth = 2;
              let glowFilter = '';

              if (magneticSnapState.phase === 'snap') {
                // Snap phase: green with glow
                strokeColor = '#10B981';
                strokeWidth = 3;
                glowFilter = 'url(#snap-glow)';
              } else if (magneticSnapState.phase === 'pull') {
                // Pull phase: transitioning color
                strokeColor = '#22C55E'; // Light green
                strokeWidth = 2.5;
              } else if (hoveredPort && dragValidation) {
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
                  {/* Glow filter definition */}
                  <defs>
                    <filter id="snap-glow" x="-50%" y="-50%" width="200%" height="200%">
                      <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                      <feMerge>
                        <feMergeNode in="coloredBlur"/>
                        <feMergeNode in="SourceGraphic"/>
                      </feMerge>
                    </filter>
                  </defs>

                  {/* Glow effect for snap phase */}
                  {magneticSnapState.phase === 'snap' && (
                    <path
                      d={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth={8}
                      strokeOpacity={0.3}
                      strokeLinecap="round"
                      style={{ pointerEvents: 'none' }}
                    />
                  )}

                  {/* Main connection line */}
                  <path
                    d={`M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={magneticSnapState.phase === 'snap' ? undefined : '6 4'}
                    strokeLinecap="round"
                    style={{
                      transition: magneticSnapState.phase === 'snap' ? 'stroke-width 0.15s' : undefined,
                    }}
                  />

                  {/* Snap indicator at endpoint */}
                  {magneticSnapState.phase === 'snap' && (
                    <>
                      {/* Outer glow ring */}
                      <circle
                        cx={endX}
                        cy={endY}
                        r={14}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth={2}
                        strokeOpacity={0.4}
                        className="sn-port-snap-ring"
                      />
                      {/* Inner solid circle */}
                      <circle
                        cx={endX}
                        cy={endY}
                        r={10}
                        fill={theme.bg.secondary}
                        stroke="#10B981"
                        strokeWidth={2}
                      />
                      {/* Checkmark icon */}
                      <path
                        d={`M ${endX - 4} ${endY} L ${endX - 1} ${endY + 3} L ${endX + 4} ${endY - 3}`}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  )}

                  {/* Pull phase indicator */}
                  {magneticSnapState.phase === 'pull' && magneticSnapState.portPosition && (
                    <>
                      {/* Faint guide line to target */}
                      <line
                        x1={endX}
                        y1={endY}
                        x2={magneticSnapState.portPosition.x}
                        y2={magneticSnapState.portPosition.y}
                        stroke="#22C55E"
                        strokeWidth={1}
                        strokeOpacity={0.5}
                        strokeDasharray="2 4"
                      />
                      {/* Target port highlight */}
                      <circle
                        cx={magneticSnapState.portPosition.x}
                        cy={magneticSnapState.portPosition.y}
                        r={12}
                        fill="none"
                        stroke="#22C55E"
                        strokeWidth={1.5}
                        strokeOpacity={0.6}
                        strokeDasharray="4 4"
                      />
                    </>
                  )}

                  {/* Validation indicator (for non-snap states) */}
                  {magneticSnapState.phase === 'none' && hoveredPort && dragValidation && (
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
            })()
          )}

          {/* Connection success checkmark animation */}
          {connectionJustMade && (
            <g className="sn-checkmark-appear">
              <circle
                cx={connectionJustMade.position.x}
                cy={connectionJustMade.position.y}
                r={16}
                fill="#10B981"
                fillOpacity={0.2}
              />
              <circle
                cx={connectionJustMade.position.x}
                cy={connectionJustMade.position.y}
                r={12}
                fill={theme.bg.secondary}
                stroke="#10B981"
                strokeWidth={2}
              />
              <path
                d={`M ${connectionJustMade.position.x - 5} ${connectionJustMade.position.y} L ${connectionJustMade.position.x - 1} ${connectionJustMade.position.y + 4} L ${connectionJustMade.position.x + 5} ${connectionJustMade.position.y - 4}`}
                fill="none"
                stroke="#10B981"
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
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
              onConfirm={() => onConfirmPlannedNode?.(node.id)}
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
              isSelected={selectedNodeIds.has(node.id)}
              onSelect={(e) => handleNodeClick(node.id, e)}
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

        {/* Drag validation tooltip */}
        {dragState?.type === 'connection' && hoveredPort && dragValidation?.message && dragState.currentPosition && (
          <div
            style={{
              position: 'fixed',
              left: dragState.currentPosition.x + 16,
              top: dragState.currentPosition.y + 16,
              padding: '6px 10px',
              background: dragValidation.valid ? theme.bg.secondary : '#1F1315',
              border: `1px solid ${dragValidation.valid ? '#F59E0B' : '#EF4444'}`,
              borderRadius: 6,
              fontSize: 11,
              color: dragValidation.valid ? '#F59E0B' : '#EF4444',
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
              zIndex: 10000,
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
            }}
          >
            {dragValidation.message}
          </div>
        )}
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

        {/* Snap to Grid Toggle */}
        <SnapToGridToggle
          enabled={snapToGridEnabled}
          showGrid={showGridOverlay}
          onToggleSnap={() => setSnapToGridEnabled(prev => !prev)}
          onToggleGrid={() => setShowGridOverlay(prev => !prev)}
        />
      </div>

      {/* Selection Count Badge */}
      {selectedNodeIds.size > 1 && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            padding: '6px 12px',
            background: theme.accentPurple,
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 500,
            color: '#fff',
          }}
        >
          {selectedNodeIds.size} nodes selected
        </div>
      )}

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

export default NodeGraphView;

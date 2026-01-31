/**
 * StickerNest - Widget Lab V2
 *
 * Enhanced Widget Lab with:
 * - Node Graph visualization for widget hierarchy
 * - Enhanced Outliner with Systems panel
 * - Planned/slot nodes for pipeline generation
 * - Unified Inspector panel
 * - 2D/3D Preview canvas with debug overlays
 * - Timeline/playback system
 * - AI assistant integration
 *
 * @version 2.0.0
 */

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { RuntimeContext } from '../runtime/RuntimeContext';
import { useCanvasStore } from '../state/useCanvasStore';
import { useTransformStore } from '../state/useTransformStore';
import { SNIcon } from '../shared-ui/SNIcon';
import { theme } from './theme';
import type {
  WidgetLabSession,
  LabViewMode,
  SystemStatus,
  TimelineEvent,
  LogEntry,
  PlannedNode,
} from '../types/widgetLabExtended';
import {
  createWidgetLabSession,
  generateTimelineEventId,
  createPlannedNode,
} from '../types/widgetLabExtended';

// Import sub-components
import { LabOutliner } from './components/v2/LabOutliner';
import { NodeGraphView } from './components/v2/NodeGraphView';
import { LabInspector } from './components/v2/LabInspector';
import { PreviewCanvas } from './components/v2/PreviewCanvas';
import { DebugConsole } from './components/v2/DebugConsole';
import { LabHeader } from './components/v2/LabHeader';
import { PlannedNodeEditor } from './components/v2/PlannedNodeEditor';

// =============================================================================
// TYPES
// =============================================================================

export interface WidgetLabV2Props {
  runtime: RuntimeContext;
  onSwitchToCanvas?: () => void;
  initialCanvasId?: string;
}

interface PanelSizes {
  outliner: number;
  inspector: number;
  console: number;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const WidgetLabV2: React.FC<WidgetLabV2Props> = ({
  runtime,
  onSwitchToCanvas,
  initialCanvasId,
}) => {
  // Session state
  const [session, setSession] = useState<WidgetLabSession>(() =>
    createWidgetLabSession('New Lab Session')
  );

  // Panel sizes (resizable)
  const [panelSizes, setPanelSizes] = useState<PanelSizes>({
    outliner: 260,
    inspector: 320,
    console: 200,
  });

  // Canvas store integration
  const widgetsMap = useCanvasStore(state => state.widgets);
  const groupsMap = useCanvasStore(state => state.groups);
  const selection = useCanvasStore(state => state.selection);
  const transformStore = useTransformStore();

  // Event log
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logsRef = useRef<LogEntry[]>([]);

  // Subscribe to EventBus for real-time monitoring
  useEffect(() => {
    const eventBus = runtime.eventBus;
    if (!eventBus) return;

    const handleEvent = (event: any) => {
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: event.type.includes('error') ? 'error' : 'info',
        category: 'event',
        message: `${event.type}`,
        sourceId: event.sourceWidgetId,
        sourceName: event.sourceWidgetId
          ? widgetsMap?.get(event.sourceWidgetId)?.name
          : undefined,
        details: event.payload,
      };

      logsRef.current = [...logsRef.current.slice(-499), logEntry];
      setLogs(logsRef.current);

      // Update timeline if recording
      if (session.timeline.recording) {
        setSession(prev => ({
          ...prev,
          timeline: {
            ...prev.timeline,
            events: [...prev.timeline.events, {
              id: logEntry.id,
              timestamp: logEntry.timestamp - prev.createdAt,
              category: 'event',
              type: event.type,
              sourceId: event.sourceWidgetId,
              payload: event.payload,
              severity: logEntry.severity,
            }],
            duration: Date.now() - prev.createdAt,
          },
        }));
      }
    };

    eventBus.on('*', handleEvent);
    return () => eventBus.off('*', handleEvent);
  }, [runtime.eventBus, session.timeline.recording, widgetsMap]);

  // Update systems status
  useEffect(() => {
    const updateSystemStatus = () => {
      setSession(prev => ({
        ...prev,
        systems: {
          eventBus: {
            status: runtime.eventBus ? 'active' : 'disconnected',
            stats: {
              totalEvents: logsRef.current.length,
            },
          },
          dataStore: {
            status: 'active',
            stats: {
              totalKeys: runtime.globalState?.size ?? 0,
            },
          },
          runtime: {
            status: 'active',
            stats: {
              activeWidgets: widgetsMap?.size ?? 0,
            },
          },
        },
      }));
    };

    updateSystemStatus();
    const interval = setInterval(updateSystemStatus, 2000);
    return () => clearInterval(interval);
  }, [runtime, widgetsMap]);

  // =========================================================================
  // SESSION ACTIONS
  // =========================================================================

  const setView = useCallback((view: LabViewMode) => {
    setSession(prev => ({ ...prev, view }));
  }, []);

  const toggleDebugMode = useCallback(() => {
    setSession(prev => ({ ...prev, debugMode: !prev.debugMode }));
  }, []);

  const setSelectedNodes = useCallback((nodeIds: string[]) => {
    setSession(prev => ({
      ...prev,
      selectedNodeIds: new Set(nodeIds),
      // Clear planned selection when selecting real nodes
      plannedNodes: {
        ...prev.plannedNodes,
        selectedPlannedId: null,
      },
    }));
  }, []);

  const toggleNodeExpanded = useCallback((nodeId: string) => {
    setSession(prev => {
      const expanded = new Set(prev.expandedNodeIds);
      if (expanded.has(nodeId)) {
        expanded.delete(nodeId);
      } else {
        expanded.add(nodeId);
      }
      return { ...prev, expandedNodeIds: expanded };
    });
  }, []);

  // =========================================================================
  // PLANNED NODE ACTIONS
  // =========================================================================

  const addPlannedChild = useCallback((parentId: string | null) => {
    const existingPlanned = Array.from(session.plannedNodes.nodes.values())
      .filter(p => p.parentId === parentId);
    const order = existingPlanned.length;

    const newNode = createPlannedNode(parentId, 'New Widget', order);

    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      nodes.set(newNode.id, newNode);
      return {
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes,
          selectedPlannedId: newNode.id,
        },
        // Clear widget selection when selecting planned
        selectedNodeIds: new Set(),
        // Auto-expand parent
        expandedNodeIds: parentId
          ? new Set([...prev.expandedNodeIds, parentId])
          : prev.expandedNodeIds,
      };
    });
  }, [session.plannedNodes.nodes]);

  const removePlannedNode = useCallback((nodeId: string) => {
    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      nodes.delete(nodeId);

      // Also remove any children
      for (const [id, node] of nodes) {
        if (node.parentId === nodeId) {
          nodes.delete(id);
        }
      }

      return {
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes,
          selectedPlannedId: prev.plannedNodes.selectedPlannedId === nodeId
            ? null
            : prev.plannedNodes.selectedPlannedId,
        },
      };
    });
  }, []);

  const updatePlannedNode = useCallback((nodeId: string, updates: Partial<PlannedNode>) => {
    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      const existing = nodes.get(nodeId);
      if (existing) {
        nodes.set(nodeId, { ...existing, ...updates });
      }
      return {
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes,
        },
      };
    });
  }, []);

  const selectPlannedNode = useCallback((nodeId: string) => {
    setSession(prev => ({
      ...prev,
      plannedNodes: {
        ...prev.plannedNodes,
        selectedPlannedId: nodeId,
      },
      // Clear widget selection when selecting planned
      selectedNodeIds: new Set(),
    }));
  }, []);

  const generatePlannedNode = useCallback(async (nodeId: string) => {
    const plannedNode = session.plannedNodes.nodes.get(nodeId);
    if (!plannedNode) return;

    // Update status to generating
    updatePlannedNode(nodeId, { status: 'generating' });

    // Simulate AI generation (in real implementation, call WidgetLabService)
    try {
      // TODO: Integrate with actual WidgetLabService.generateWidget()
      await new Promise(resolve => setTimeout(resolve, 2000));

      // For now, simulate success
      updatePlannedNode(nodeId, {
        status: 'generated',
        generatedDraftId: `draft-${Date.now()}`,
      });

      // Log the generation
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Generated widget: ${plannedNode.name}`,
        sourceId: nodeId,
        sourceName: plannedNode.name,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    } catch (error) {
      updatePlannedNode(nodeId, {
        status: 'error',
        errorMessage: error instanceof Error ? error.message : 'Generation failed',
      });
    }
  }, [session.plannedNodes.nodes, updatePlannedNode]);

  // =========================================================================
  // TIMELINE ACTIONS
  // =========================================================================

  const startRecording = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: {
        ...prev.timeline,
        recording: true,
        events: [],
        duration: 0,
      },
      createdAt: Date.now(),
    }));
  }, []);

  const stopRecording = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, recording: false },
    }));
  }, []);

  const playTimeline = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, playing: true, paused: false },
    }));
  }, []);

  const pauseTimeline = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, paused: true },
    }));
  }, []);

  const seekTimeline = useCallback((time: number) => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, currentTime: time },
    }));
  }, []);

  const clearLogs = useCallback(() => {
    logsRef.current = [];
    setLogs([]);
  }, []);

  const toggleConsole = useCallback(() => {
    setPanelSizes(prev => ({
      ...prev,
      console: prev.console === 0 ? 200 : 0,
    }));
  }, []);

  // =========================================================================
  // DERIVED STATE
  // =========================================================================

  // Get selected planned node
  const selectedPlannedNode = useMemo(() => {
    if (!session.plannedNodes.selectedPlannedId) return null;
    return session.plannedNodes.nodes.get(session.plannedNodes.selectedPlannedId) || null;
  }, [session.plannedNodes.selectedPlannedId, session.plannedNodes.nodes]);

  // Get parent context for selected planned node
  const parentContext = useMemo(() => {
    if (!selectedPlannedNode?.parentId) return undefined;

    const parentWidget = widgetsMap?.get(selectedPlannedNode.parentId);
    if (parentWidget) {
      return {
        id: parentWidget.id,
        name: parentWidget.name || parentWidget.widgetDefId?.split('/').pop() || 'Parent',
        type: parentWidget.widgetDefId || 'widget',
        outputs: ['state', 'events'], // TODO: Get actual outputs from widget manifest
      };
    }

    // Check if parent is another planned node
    const parentPlanned = session.plannedNodes.nodes.get(selectedPlannedNode.parentId);
    if (parentPlanned) {
      return {
        id: parentPlanned.id,
        name: parentPlanned.name,
        type: 'planned',
        outputs: parentPlanned.plannedOutputs.map(p => p.name),
      };
    }

    return undefined;
  }, [selectedPlannedNode, widgetsMap, session.plannedNodes.nodes]);

  // Count planned nodes
  const plannedCount = session.plannedNodes.nodes.size;

  // Check if any planned node is generating
  const isGenerating = useMemo(() => {
    for (const node of session.plannedNodes.nodes.values()) {
      if (node.status === 'generating') return true;
    }
    return false;
  }, [session.plannedNodes.nodes]);

  // =========================================================================
  // RENDER
  // =========================================================================

  return (
    <div
      className="widget-lab-v2"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: theme.bg.primary,
        color: theme.text.primary,
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Header */}
      <LabHeader
        session={session}
        onViewChange={setView}
        onToggleDebug={toggleDebugMode}
        onSwitchToCanvas={onSwitchToCanvas}
      />

      {/* Main Content Area */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          overflow: 'hidden',
        }}
      >
        {/* Left Panel - Outliner */}
        <div
          style={{
            width: panelSizes.outliner,
            minWidth: 200,
            maxWidth: 400,
            borderRight: `1px solid ${theme.border}`,
            display: 'flex',
            flexDirection: 'column',
            background: theme.bg.secondary,
          }}
        >
          <LabOutliner
            session={session}
            widgetsMap={widgetsMap}
            groupsMap={groupsMap}
            transformStore={transformStore}
            onSelectNode={(nodeId) => setSelectedNodes([nodeId])}
            onToggleExpand={toggleNodeExpanded}
            onAddPlannedChild={addPlannedChild}
            onRemovePlannedNode={removePlannedNode}
            onGeneratePlannedNode={generatePlannedNode}
            onSelectPlannedNode={selectPlannedNode}
          />
        </div>

        {/* Center Panel - Node Graph or Preview */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            background: theme.bg.primary,
          }}
        >
          {/* View Content */}
          <div style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
            {session.view === 'hierarchy' ? (
              <NodeGraphView
                session={session}
                widgetsMap={widgetsMap}
                groupsMap={groupsMap}
                transformStore={transformStore}
                onSelectNode={(nodeId) => setSelectedNodes([nodeId])}
                onToggleExpand={toggleNodeExpanded}
              />
            ) : (
              <PreviewCanvas
                session={session}
                runtime={runtime}
                widgetsMap={widgetsMap}
              />
            )}
          </div>

          {/* Debug Console */}
          {panelSizes.console > 0 && (
            <div
              style={{
                height: panelSizes.console,
                borderTop: `1px solid ${theme.border}`,
                background: theme.bg.secondary,
              }}
            >
              <DebugConsole
                session={session}
                logs={logs}
                onClear={clearLogs}
                onStartRecording={startRecording}
                onStopRecording={stopRecording}
                onPlay={playTimeline}
                onPause={pauseTimeline}
                onSeek={seekTimeline}
              />
            </div>
          )}
        </div>

        {/* Right Panel - Inspector or Planned Node Editor */}
        <div
          style={{
            width: panelSizes.inspector,
            minWidth: 280,
            maxWidth: 480,
            borderLeft: `1px solid ${theme.border}`,
            display: 'flex',
            flexDirection: 'column',
            background: theme.bg.secondary,
          }}
        >
          {selectedPlannedNode ? (
            <PlannedNodeEditor
              plannedNode={selectedPlannedNode}
              parentContext={parentContext}
              onUpdate={(updates) => updatePlannedNode(selectedPlannedNode.id, updates)}
              onGenerate={() => generatePlannedNode(selectedPlannedNode.id)}
              onRemove={() => removePlannedNode(selectedPlannedNode.id)}
              isGenerating={selectedPlannedNode.status === 'generating'}
            />
          ) : (
            <LabInspector
              session={session}
              widgetsMap={widgetsMap}
              selectedIds={session.selectedNodeIds}
            />
          )}
        </div>
      </div>

      {/* Bottom Status Bar */}
      <div
        style={{
          height: 28,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          borderTop: `1px solid ${theme.border}`,
          background: theme.bg.secondary,
          fontSize: 11,
          color: theme.text.tertiary,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <span>
            {widgetsMap?.size ?? 0} widgets
          </span>
          {plannedCount > 0 && (
            <span style={{ color: theme.accent }}>
              {plannedCount} planned
            </span>
          )}
          <span>
            {logs.length} events
          </span>
          {session.timeline.recording && (
            <span style={{ color: theme.error, display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: theme.error,
                animation: 'pulse 1s infinite',
              }} />
              Recording
            </span>
          )}
          {isGenerating && (
            <span style={{ color: theme.warning, display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: theme.warning,
                animation: 'pulse 1s infinite',
              }} />
              Generating
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <SystemStatusIndicator
            label="EventBus"
            status={session.systems.eventBus.status}
          />
          <SystemStatusIndicator
            label="DataStore"
            status={session.systems.dataStore.status}
          />
          <SystemStatusIndicator
            label="Runtime"
            status={session.systems.runtime.status}
          />
        </div>
      </div>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface SystemStatusIndicatorProps {
  label: string;
  status: SystemStatus;
}

const SystemStatusIndicator: React.FC<SystemStatusIndicatorProps> = ({ label, status }) => {
  const colors: Record<SystemStatus, string> = {
    active: theme.success,
    idle: theme.warning,
    error: theme.error,
    disconnected: theme.text.tertiary,
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          background: colors[status],
        }}
      />
      <span>{label}</span>
    </div>
  );
};

export default WidgetLabV2;

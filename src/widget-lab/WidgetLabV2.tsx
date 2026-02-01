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
import { AIAssistantPanel } from './components/v2/AIAssistantPanel';
import { WidgetTemplateLibrary } from './components/v2/WidgetTemplateLibrary';
import type { WidgetTemplate } from './components/v2/WidgetTemplateLibrary';
import { KeyboardShortcutsPanel } from './components/v2/KeyboardShortcutsPanel';

// Import service
import { getWidgetLabService } from '../services/WidgetLabService';

// Import hooks and utilities
import { useLabHistory, useHistoryKeyboardShortcuts } from './hooks/useLabHistory';
import { useClipboard, createClipboardKeyboardHandler } from './hooks/useClipboard';
import { downloadSession, readSessionFile, validateSession } from './utils/sessionIO';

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
  assistant: number;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const WidgetLabV2: React.FC<WidgetLabV2Props> = ({
  runtime,
  onSwitchToCanvas,
  initialCanvasId,
}) => {
  // Session state with history
  const initialSession = useMemo(() => createWidgetLabSession('New Lab Session'), []);
  const {
    current: session,
    pushState: pushSessionState,
    canUndo,
    canRedo,
    undo: undoSession,
    redo: redoSession,
    clearHistory,
  } = useLabHistory(initialSession);

  // Reference for file input
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clipboard hook for copy/paste of planned nodes
  const clipboardHook = useClipboard({
    onCut: (nodeIds) => {
      // Remove cut nodes after paste
      setSession(prev => {
        const nodes = new Map(prev.plannedNodes.nodes);
        nodeIds.forEach(id => {
          nodes.delete(id);
          // Also remove children
          for (const [childId, node] of nodes) {
            if (node.parentId === id) {
              nodes.delete(childId);
            }
          }
        });
        return {
          ...prev,
          plannedNodes: {
            ...prev.plannedNodes,
            nodes,
            selectedPlannedId: null,
          },
        };
      }, `Cut ${nodeIds.length} planned node${nodeIds.length > 1 ? 's' : ''}`);
    },
  });

  // Wrapper to update session and push to history
  const setSession = useCallback((updater: WidgetLabSession | ((prev: WidgetLabSession) => WidgetLabSession), description?: string) => {
    const newState = typeof updater === 'function' ? updater(session) : updater;
    pushSessionState(newState, description || 'Update session');
  }, [session, pushSessionState]);

  // Panel sizes (resizable)
  const [panelSizes, setPanelSizes] = useState<PanelSizes>({
    outliner: 260,
    inspector: 320,
    console: 200,
    assistant: 340,
  });

  // AI Assistant visibility
  const [showAssistant, setShowAssistant] = useState(true);

  // Widget Template Library visibility
  const [showTemplates, setShowTemplates] = useState(false);

  // Keyboard Shortcuts Panel visibility
  const [showShortcuts, setShowShortcuts] = useState(false);

  // System status - separate from session to avoid history pollution
  const [systemStatus, setSystemStatus] = useState<WidgetLabSession['systems']>({
    eventBus: { status: 'disconnected', stats: {} },
    dataStore: { status: 'disconnected', stats: {} },
    runtime: { status: 'disconnected', stats: {} },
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

  // Update systems status - uses separate state to avoid polluting history
  useEffect(() => {
    const updateSystemStatusLocal = () => {
      setSystemStatus({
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
      });
    };

    updateSystemStatusLocal();
    const interval = setInterval(updateSystemStatusLocal, 2000);
    return () => clearInterval(interval);
  }, [runtime, widgetsMap]);

  // =========================================================================
  // SESSION ACTIONS
  // =========================================================================

  const setView = useCallback((view: LabViewMode) => {
    setSession(prev => ({ ...prev, view }), `Switch view to ${view}`);
  }, [setSession]);

  const toggleDebugMode = useCallback(() => {
    setSession(prev => ({ ...prev, debugMode: !prev.debugMode }), `Toggle debug mode`);
  }, [setSession]);

  const setSelectedNodes = useCallback((nodeIds: string[]) => {
    setSession(prev => ({
      ...prev,
      selectedNodeIds: new Set(nodeIds),
      // Clear planned selection when selecting real nodes
      plannedNodes: {
        ...prev.plannedNodes,
        selectedPlannedId: null,
      },
    }), `Select node${nodeIds.length > 1 ? 's' : ''}`);
  }, [setSession]);

  const toggleNodeExpanded = useCallback((nodeId: string) => {
    setSession(prev => {
      const expanded = new Set(prev.expandedNodeIds);
      if (expanded.has(nodeId)) {
        expanded.delete(nodeId);
      } else {
        expanded.add(nodeId);
      }
      return { ...prev, expandedNodeIds: expanded };
    }, `Toggle node expand`);
  }, [setSession]);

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
    }, `Add planned widget`);
  }, [session.plannedNodes.nodes, setSession]);

  const removePlannedNode = useCallback((nodeId: string) => {
    const nodeName = session.plannedNodes.nodes.get(nodeId)?.name || 'planned node';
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
    }, `Remove ${nodeName}`);
  }, [session.plannedNodes.nodes, setSession]);

  const updatePlannedNode = useCallback((nodeId: string, updates: Partial<PlannedNode>) => {
    const nodeName = session.plannedNodes.nodes.get(nodeId)?.name || 'planned node';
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
    }, `Update ${nodeName}`);
  }, [session.plannedNodes.nodes, setSession]);

  const selectPlannedNode = useCallback((nodeId: string) => {
    setSession(prev => ({
      ...prev,
      plannedNodes: {
        ...prev.plannedNodes,
        selectedPlannedId: nodeId,
      },
      // Clear widget selection when selecting planned
      selectedNodeIds: new Set(),
    }), `Select planned node`);
  }, [setSession]);

  // Handle pasting nodes from clipboard
  const handlePasteNodes = useCallback((newNodes: PlannedNode[]) => {
    if (newNodes.length === 0) return;

    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      newNodes.forEach(node => {
        nodes.set(node.id, node);
      });

      // Select the first pasted node
      const firstNodeId = newNodes[0].id;

      return {
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes,
          selectedPlannedId: firstNodeId,
        },
        selectedNodeIds: new Set(),
      };
    }, `Paste ${newNodes.length} planned node${newNodes.length > 1 ? 's' : ''}`);

    // Log the paste action
    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Pasted ${newNodes.length} planned node${newNodes.length > 1 ? 's' : ''}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, [setSession]);

  // Handle copy operation for selected planned nodes
  const handleCopyPlannedNodes = useCallback(() => {
    const selectedId = session.plannedNodes.selectedPlannedId;
    if (!selectedId) return;

    const nodesToCopy: PlannedNode[] = [];
    const selectedNode = session.plannedNodes.nodes.get(selectedId);
    if (selectedNode) {
      nodesToCopy.push(selectedNode);
      // Also include children
      for (const [id, node] of session.plannedNodes.nodes) {
        if (node.parentId === selectedId) {
          nodesToCopy.push(node);
        }
      }
    }

    if (nodesToCopy.length > 0) {
      clipboardHook.copy(nodesToCopy);

      // Log the copy action
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Copied ${nodesToCopy.length} planned node${nodesToCopy.length > 1 ? 's' : ''} to clipboard`,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }
  }, [session.plannedNodes.selectedPlannedId, session.plannedNodes.nodes, clipboardHook]);

  // Handle cut operation for selected planned nodes
  const handleCutPlannedNodes = useCallback(() => {
    const selectedId = session.plannedNodes.selectedPlannedId;
    if (!selectedId) return;

    const nodesToCut: PlannedNode[] = [];
    const selectedNode = session.plannedNodes.nodes.get(selectedId);
    if (selectedNode) {
      nodesToCut.push(selectedNode);
      // Also include children
      for (const [id, node] of session.plannedNodes.nodes) {
        if (node.parentId === selectedId) {
          nodesToCut.push(node);
        }
      }
    }

    if (nodesToCut.length > 0) {
      clipboardHook.cut(nodesToCut);

      // Log the cut action
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Cut ${nodesToCut.length} planned node${nodesToCut.length > 1 ? 's' : ''} to clipboard`,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }
  }, [session.plannedNodes.selectedPlannedId, session.plannedNodes.nodes, clipboardHook]);

  // Handle paste from clipboard
  const handlePasteFromClipboard = useCallback(() => {
    if (!clipboardHook.hasClipboard) return;

    // Determine target parent: use selected planned node's parent, or null for root
    const selectedId = session.plannedNodes.selectedPlannedId;
    let targetParentId: string | null = null;
    if (selectedId) {
      const selectedNode = session.plannedNodes.nodes.get(selectedId);
      targetParentId = selectedNode?.parentId ?? null;
    }

    const newNodes = clipboardHook.paste(targetParentId, session.plannedNodes.nodes);
    if (newNodes.length > 0) {
      handlePasteNodes(newNodes);
    }
  }, [clipboardHook, session.plannedNodes.selectedPlannedId, session.plannedNodes.nodes, handlePasteNodes]);

  const generatePlannedNode = useCallback(async (nodeId: string) => {
    const plannedNode = session.plannedNodes.nodes.get(nodeId);
    if (!plannedNode) return;

    // Update status to generating
    updatePlannedNode(nodeId, { status: 'generating' });

    try {
      // Use real WidgetLabService
      const service = getWidgetLabService();

      // Build prompt with parent context
      let prompt = plannedNode.description;
      if (plannedNode.parentId) {
        const parentWidget = widgetsMap?.get(plannedNode.parentId);
        const parentPlanned = session.plannedNodes.nodes.get(plannedNode.parentId);
        const parentName = parentWidget?.name || parentPlanned?.name || 'parent';
        prompt = `Create a child widget for "${parentName}": ${plannedNode.description}`;
      }

      const draft = await service.generateWidget({
        prompt,
        categoryHint: plannedNode.suggestedCategory as any,
        outputType: 'inline',
      });

      if (draft.status === 'error') {
        throw new Error(draft.error || 'Generation failed');
      }

      // Update with generated draft
      updatePlannedNode(nodeId, {
        status: 'generated',
        generatedDraftId: draft.draftId,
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
        details: { draftId: draft.draftId, interpretation: draft.interpretation },
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    } catch (error) {
      updatePlannedNode(nodeId, {
        status: 'error',
        errorMessage: error instanceof Error ? error.message : 'Generation failed',
      });

      // Log the error
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'error',
        category: 'system',
        message: `Failed to generate: ${plannedNode.name}`,
        sourceId: nodeId,
        sourceName: plannedNode.name,
        details: { error: error instanceof Error ? error.message : 'Unknown error' },
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }
  }, [session.plannedNodes.nodes, updatePlannedNode, widgetsMap]);

  // Batch generate all ready planned nodes
  const generateAllPlanned = useCallback(async () => {
    const readyNodes = Array.from(session.plannedNodes.nodes.values())
      .filter(node => node.status === 'described')
      .sort((a, b) => a.order - b.order);

    if (readyNodes.length === 0) return;

    // Log batch start
    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Starting batch generation of ${readyNodes.length} widgets`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);

    // Generate each node sequentially to respect dependencies
    for (const node of readyNodes) {
      // Skip if parent hasn't been generated yet
      if (node.parentId) {
        const parentNode = session.plannedNodes.nodes.get(node.parentId);
        if (parentNode && parentNode.status !== 'generated' && parentNode.status !== 'confirmed') {
          continue; // Skip, will be generated after parent
        }
      }
      await generatePlannedNode(node.id);
    }
  }, [session.plannedNodes.nodes, generatePlannedNode]);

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
    }), `Start recording`);
  }, [setSession]);

  const stopRecording = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, recording: false },
    }), `Stop recording`);
  }, [setSession]);

  const playTimeline = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, playing: true, paused: false },
    }), `Play timeline`);
  }, [setSession]);

  const pauseTimeline = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, paused: true },
    }), `Pause timeline`);
  }, [setSession]);

  const seekTimeline = useCallback((time: number) => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, currentTime: time },
    }), `Seek timeline`);
  }, [setSession]);

  const skipTimeline = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: { ...prev.timeline, currentTime: prev.timeline.duration, playing: false },
    }), `Skip to end`);
  }, [setSession]);

  const stepTimeline = useCallback(() => {
    // Step forward by 1 second or to next event
    setSession(prev => {
      const stepAmount = 1000; // 1 second
      const newTime = Math.min(prev.timeline.currentTime + stepAmount, prev.timeline.duration);
      return {
        ...prev,
        timeline: { ...prev.timeline, currentTime: newTime },
      };
    }, `Step forward`);
  }, [setSession]);

  const clearTimeline = useCallback(() => {
    setSession(prev => ({
      ...prev,
      timeline: {
        ...prev.timeline,
        events: [],
        currentTime: 0,
        duration: 0,
        recording: false,
        playing: false,
        paused: false,
      },
    }), `Clear timeline`);
  }, [setSession]);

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

  const toggleAssistant = useCallback(() => {
    setShowAssistant(prev => !prev);
  }, []);

  // =========================================================================
  // HISTORY ACTIONS (UNDO/REDO)
  // =========================================================================

  const handleUndo = useCallback(() => {
    const result = undoSession();
    if (result) {
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: 'Session state restored (undo)',
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }
  }, [undoSession]);

  const handleRedo = useCallback(() => {
    const result = redoSession();
    if (result) {
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: 'Session state restored (redo)',
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }
  }, [redoSession]);

  // Keyboard shortcuts for undo/redo
  const historyKeyHandler = useHistoryKeyboardShortcuts(
    handleUndo,
    handleRedo,
    canUndo,
    canRedo
  );

  // Combined keyboard handler for history and clipboard
  const combinedKeyHandler = useCallback((e: KeyboardEvent) => {
    const isMeta = e.metaKey || e.ctrlKey;

    // Handle clipboard shortcuts first (only for planned nodes)
    if (isMeta && session.plannedNodes.selectedPlannedId) {
      // Cmd/Ctrl + C: Copy
      if (e.key === 'c' && !e.shiftKey) {
        e.preventDefault();
        handleCopyPlannedNodes();
        return;
      }

      // Cmd/Ctrl + X: Cut
      if (e.key === 'x' && !e.shiftKey) {
        e.preventDefault();
        handleCutPlannedNodes();
        return;
      }
    }

    // Cmd/Ctrl + V: Paste (can paste even without selection)
    if (isMeta && e.key === 'v' && !e.shiftKey && clipboardHook.hasClipboard) {
      e.preventDefault();
      handlePasteFromClipboard();
      return;
    }

    // Fall through to history handler for undo/redo
    historyKeyHandler(e);
  }, [
    session.plannedNodes.selectedPlannedId,
    handleCopyPlannedNodes,
    handleCutPlannedNodes,
    handlePasteFromClipboard,
    clipboardHook.hasClipboard,
    historyKeyHandler,
  ]);

  useEffect(() => {
    window.addEventListener('keydown', combinedKeyHandler);
    return () => window.removeEventListener('keydown', combinedKeyHandler);
  }, [combinedKeyHandler]);

  // =========================================================================
  // EXPORT/IMPORT ACTIONS
  // =========================================================================

  const handleExportSession = useCallback(() => {
    downloadSession(session);

    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Session exported: ${session.name}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, [session]);

  const handleImportSession = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileSelected = useCallback(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const result = await readSessionFile(file);

    if (result.success && result.session) {
      // Clear history for fresh import
      clearHistory();
      pushSessionState(result.session, `Import session: ${result.session.name}`);

      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Session imported: ${result.session.name}`,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    } else {
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'error',
        category: 'system',
        message: `Failed to import session: ${result.error}`,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }

    // Reset file input
    if (event.target) {
      event.target.value = '';
    }
  }, [clearHistory, pushSessionState]);

  // =========================================================================
  // TEMPLATE LIBRARY ACTIONS
  // =========================================================================

  const toggleTemplates = useCallback(() => {
    setShowTemplates(prev => !prev);
  }, []);

  const toggleShortcuts = useCallback(() => {
    setShowShortcuts(prev => !prev);
  }, []);

  const handleTemplateSelect = useCallback((template: WidgetTemplate) => {
    // Create a new planned node from the template
    const existingPlanned = Array.from(session.plannedNodes.nodes.values())
      .filter(p => !p.parentId);
    const order = existingPlanned.length;

    const newNode = createPlannedNode(null, template.name, order);
    newNode.description = template.description;
    newNode.status = 'described';
    newNode.suggestedCategory = template.category as any;

    // Add suggested inputs/outputs
    if (template.suggestedInputs) {
      newNode.plannedInputs = template.suggestedInputs.map(name => ({
        id: `input-${name}`,
        name: name.replace('[]', ''),
        type: name.includes('[]') ? 'array' : 'any',
        required: true,
      }));
    }
    if (template.suggestedOutputs) {
      newNode.plannedOutputs = template.suggestedOutputs.map(name => ({
        id: `output-${name}`,
        name,
        type: 'any',
      }));
    }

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
        selectedNodeIds: new Set(),
      };
    }, `Add template: ${template.name}`);

    // Close template library after selection
    setShowTemplates(false);

    // Log the action
    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Added template: ${template.name}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, [session.plannedNodes.nodes, setSession]);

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

  // Get selected widget ID
  const selectedWidgetId = useMemo(() => {
    const ids = Array.from(session.selectedNodeIds);
    return ids.length === 1 ? ids[0] : null;
  }, [session.selectedNodeIds]);

  // Count ready-to-generate nodes
  const readyToGenerateCount = useMemo(() => {
    return Array.from(session.plannedNodes.nodes.values())
      .filter(node => node.status === 'described').length;
  }, [session.plannedNodes.nodes]);

  // =========================================================================
  // RENDER
  // =========================================================================

  return (
    <div
      className="widget-lab-v2"
      style={{
        position: 'relative', // Required for absolute positioned modal/backdrop
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: theme.bg.primary,
        color: theme.text.primary,
        fontFamily: 'system-ui, -apple-system, sans-serif',
      }}
    >
      {/* Hidden file input for import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={handleFileSelected}
      />

      {/* Header */}
      <LabHeader
        session={session}
        onViewChange={setView}
        onToggleDebug={toggleDebugMode}
        onSwitchToCanvas={onSwitchToCanvas}
        onToggleAssistant={toggleAssistant}
        showAssistant={showAssistant}
        onGenerateAll={generateAllPlanned}
        readyToGenerateCount={readyToGenerateCount}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onExportSession={handleExportSession}
        onImportSession={handleImportSession}
        onToggleTemplates={toggleTemplates}
        showTemplates={showTemplates}
        onOpenSettings={toggleShortcuts}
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
            systemStatus={systemStatus}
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
                onSelectWidget={(nodeId) => setSelectedNodes([nodeId])}
                onSelectPlanned={selectPlannedNode}
                onToggleDebug={toggleDebugMode}
                onSeek={seekTimeline}
                onSkip={skipTimeline}
                onStep={stepTimeline}
                onClearTimeline={clearTimeline}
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

        {/* AI Assistant Panel */}
        {showAssistant && (
          <div
            style={{
              width: panelSizes.assistant,
              minWidth: 300,
              maxWidth: 400,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <AIAssistantPanel
              session={session}
              widgetsMap={widgetsMap}
              selectedWidgetId={selectedWidgetId}
              selectedPlannedNode={selectedPlannedNode}
              onAddPlannedChild={addPlannedChild}
              onGeneratePlannedNode={generatePlannedNode}
              onUpdatePlannedNode={updatePlannedNode}
              onGenerateAll={generateAllPlanned}
            />
          </div>
        )}
      </div>

      {/* Modal Backdrop - rendered first so modal appears on top */}
      {showTemplates && (
        <div
          onClick={() => setShowTemplates(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            zIndex: 99,
          }}
        />
      )}

      {/* Widget Template Library Modal */}
      {showTemplates && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: 600,
            maxWidth: '90vw',
            maxHeight: '80vh',
            background: theme.bg.secondary,
            borderRadius: 12,
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
            border: `1px solid ${theme.border}`,
            overflow: 'hidden',
            zIndex: 100,
          }}
        >
          <WidgetTemplateLibrary
            onSelectTemplate={handleTemplateSelect}
            onClose={() => setShowTemplates(false)}
          />
        </div>
      )}

      {/* Keyboard Shortcuts Panel */}
      <KeyboardShortcutsPanel
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />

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
            status={systemStatus.eventBus.status}
          />
          <SystemStatusIndicator
            label="DataStore"
            status={systemStatus.dataStore.status}
          />
          <SystemStatusIndicator
            label="Runtime"
            status={systemStatus.runtime.status}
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

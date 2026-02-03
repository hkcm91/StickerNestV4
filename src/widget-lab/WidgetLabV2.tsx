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
import type { Pipeline, PipelineNode, PipelinePort, PipelineConnection, WidgetInstance } from '../types/domain';
import type { WidgetManifest } from '../types/manifest';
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
import { WidgetSelector } from './components/v2/WidgetSelector';
import type { SelectableWidget } from '../types/widgetLabExtended';
import { KeyboardShortcutsPanel } from './components/v2/KeyboardShortcutsPanel';
import { WidgetTestingPanel } from './components/v2/testing';
import { ResizeHandle } from './components/v2/ResizeHandle';
import { SavePipelineDialog } from './components/v2/SavePipelineDialog';
import { PipelineTemplatesPanel } from './components/v2/PipelineTemplatesPanel';
import { PipelineLibraryPanel } from './components/v2/PipelineLibraryPanel';
import { ConnectionContextMenu } from './components/v2/ConnectionContextMenu';
import { ConnectionPropertiesPanel } from './components/v2/ConnectionPropertiesPanel';
import { SimplifiedCanvasView } from './components/v2/SimplifiedCanvasView';
import { PIPELINE_PRESETS, type PipelinePreset } from '../presets/PipelinePresets';

// AI Engagement System - Makes Widget Lab feel like a toy for non-technical users
import {
  AIEngagementLayer,
  type TryThisExperiment,
  type WizardResult,
} from './components/ai-engagement';

// Import services
import { getWidgetLabService } from '../services/WidgetLabService';
import { pipelineTemplateService } from '../services/pipelineTemplateService';
import { listAllPipelines, savePipeline, createConnection } from '../services/pipelinesClient';
import { PipelineRuntime } from '../runtime/PipelineRuntime';
import { detectCompatiblePorts, extractPorts } from '../runtime/PortCompatibility';
import { getWidgetPipelineAI } from '../ai/WidgetPipelineAI';
import type { PipelineSuggestion } from '../ai/PipelineExplainerService';

// Import hooks and utilities
import { useLabHistory, useHistoryKeyboardShortcuts } from './hooks/useLabHistory';
import { useClipboard, createClipboardKeyboardHandler } from './hooks/useClipboard';
import { useConnectionKeyboardShortcuts } from './hooks/useConnectionKeyboardShortcuts';
import { useConnectionValidation } from './hooks/useConnectionValidation';
import { useConnectionSuggestions, type ConnectionSuggestion as LabConnectionSuggestion } from './hooks/useConnectionSuggestions';
import { useToast } from '../shared-ui';
import { downloadSession, readSessionFile, validateSession } from './utils/sessionIO';

// Import extracted utilities and constants
import {
  DEMO_PIPELINE_NAME,
  DEMO_WIDGET_FOLDERS,
  DEMO_WIDGET_IDS,
  DEMO_LAYOUT,
  REGISTRY_WIDGET_IDS,
  DEFAULT_PANEL_SIZES,
  DEFAULT_PANEL_COLLAPSED,
  COLLAPSED_PANEL_WIDTH,
  PANEL_CONSTRAINTS,
  type DemoStatus,
  type PanelSizes,
  type PanelCollapsedState,
} from './utils/widgetLabConstants';
import { CollapsiblePanelHeader, CollapsedPanelTab } from './components/v2/CollapsiblePanelHeader';
import {
  generateId,
  isDefinitionId,
  normalizeDemoWidgetFolder,
  resolveDefinitionId,
  fetchBuiltinManifest,
  fetchWidgetManifest,
  buildPipelinePorts,
  buildSelectablePorts,
  computeBounds,
  getPipelineNodePosition,
  getPipelineBounds,
  getWidgetBounds,
  getPipelineOffset,
  getPipelineInsertionPosition,
  createFallbackDemoPipeline,
  type Bounds,
} from './utils/widgetLabUtils';

// =============================================================================
// TYPES
// =============================================================================

export interface WidgetLabV2Props {
  runtime: RuntimeContext;
  onSwitchToCanvas?: () => void;
  initialCanvasId?: string;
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
  const [panelSizes, setPanelSizes] = useState<PanelSizes>(DEFAULT_PANEL_SIZES);

  // Panel collapsed states
  const [panelCollapsed, setPanelCollapsed] = useState<PanelCollapsedState>(DEFAULT_PANEL_COLLAPSED);

  // AI Assistant visibility
  const [showAssistant, setShowAssistant] = useState(true);

  // Widget Template Library visibility
  const [showTemplates, setShowTemplates] = useState(false);

  // Widget Selector visibility (for adding existing widgets to pipeline)
  const [showWidgetSelector, setShowWidgetSelector] = useState(false);
  const [showPipelineWidgetSelector, setShowPipelineWidgetSelector] = useState(false);

  // Keyboard Shortcuts Panel visibility
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Widget Testing Panel visibility
  const [showTestingPanel, setShowTestingPanel] = useState(false);

  // Pipeline Template dialogs visibility
  const [showSavePipelineDialog, setShowSavePipelineDialog] = useState(false);
  const [showPipelineTemplates, setShowPipelineTemplates] = useState(false);

  // Demo pipeline state
  const [demoEnabled, setDemoEnabled] = useState(true);
  const [demoStatus, setDemoStatus] = useState<DemoStatus>('idle');
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoPipeline, setDemoPipeline] = useState<Pipeline | null>(null);
  const [demoTrigger, setDemoTrigger] = useState<{ widgetInstanceId: string; portName: string } | null>(null);
  const [pipelineActivity, setPipelineActivity] = useState<Map<string, number>>(new Map());
  const pipelineRuntimeRef = useRef<PipelineRuntime | null>(null);
  const demoWidgetIdsRef = useRef<Set<string>>(new Set());
  const demoCounterRef = useRef(0);

  // Pipeline library state
  const [showPipelineLibrary, setShowPipelineLibrary] = useState(false);
  const [availablePipelines, setAvailablePipelines] = useState<Pipeline[]>([]);
  const [loadedPipelines, setLoadedPipelines] = useState<Pipeline[]>([]);
  const [activePipelineId, setActivePipelineId] = useState<string | null>(null);
  const [pipelineLoadError, setPipelineLoadError] = useState<string | null>(null);
  const pipelineWidgetIdsRef = useRef<Map<string, Set<string>>>(new Map());
  const [registryWidgets, setRegistryWidgets] = useState<SelectableWidget[]>([]);
  const registryManifestsRef = useRef<Map<string, WidgetManifest>>(new Map());

  // Connection selection state
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [connectionContextMenu, setConnectionContextMenu] = useState<{ connectionId: string; position: { x: number; y: number } } | null>(null);

  // Toast notifications
  const toast = useToast();

  // Store last deleted connection for undo support
  const lastDeletedConnectionRef = useRef<{ connection: PipelineConnection; pipelineId: string } | null>(null);

  // AI Engagement System state
  const [isUserActive, setIsUserActive] = useState(false);
  const [hasSuccessfulPipeline, setHasSuccessfulPipeline] = useState(false);
  const [recentError, setRecentError] = useState<string | undefined>(undefined);
  const userActivityTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
  const addWidget = useCanvasStore(state => state.addWidget);
  const removeWidget = useCanvasStore(state => state.removeWidget);

  // Use a selector for stable action reference - avoids re-renders on every store state change
  const getChildren = useTransformStore(state => state.getChildren);
  const transformStore = useMemo(() => ({ getChildren }), [getChildren]);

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
  // AI ENGAGEMENT SYSTEM
  // =========================================================================

  // Track user activity for proactive AI suggestions
  const markUserActive = useCallback(() => {
    setIsUserActive(true);
    if (userActivityTimeoutRef.current) {
      clearTimeout(userActivityTimeoutRef.current);
    }
    userActivityTimeoutRef.current = setTimeout(() => {
      setIsUserActive(false);
    }, 3000); // Consider inactive after 3 seconds of no activity
  }, []);

  // Track when pipelines run successfully
  useEffect(() => {
    if (pipelineActivity.size > 0 && !hasSuccessfulPipeline) {
      setHasSuccessfulPipeline(true);
    }
  }, [pipelineActivity, hasSuccessfulPipeline]);

  // Handle "Try This" experiment selection
  const handleRunExperiment = useCallback(async (experiment: TryThisExperiment) => {
    markUserActive();

    // Map experiment IDs to widget generation prompts
    const experimentPrompts: Record<string, string> = {
      'click-counter': 'A button that shows a counter. Each click increases the count by 1.',
      'color-display': 'A color picker that outputs the selected color to a display widget showing the hex code.',
      'simple-timer': 'A countdown timer widget that counts down from 10 seconds with a visual display.',
      'hello-world': 'A button that when clicked shows "Hello World!" in a text display.',
      'button-timer-combo': 'A start/stop button connected to a countdown timer. Button toggles the timer on/off.',
      'color-mixer': 'Three RGB sliders (Red, Green, Blue) that combine to show a mixed color preview.',
      'progress-bar': 'A progress bar that animates from 0 to 100% over 5 seconds when triggered.',
      'toggle-theme': 'A toggle switch that outputs "light" or "dark" mode state.',
      'multi-step-form': 'A 3-step form wizard with Next and Back buttons, showing current step.',
      'data-dashboard': 'A mini dashboard with 3 stat cards showing mock numbers.',
      'notification-system': 'A button that triggers a toast notification message.',
    };

    const prompt = experimentPrompts[experiment.id] || experiment.description;

    // Create a planned node for this experiment
    const node = createPlannedNode(null);
    node.name = experiment.title;
    node.description = prompt;
    node.status = 'described';

    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      nodes.set(node.id, node);
      return {
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes,
          selectedPlannedId: node.id,
        },
      };
    }, `Try experiment: ${experiment.title}`);

    toast.success(`Added "${experiment.title}" to your plan! Click Generate to build it.`);
  }, [markUserActive, setSession, toast]);

  // Handle Pipeline Wizard completion
  const handleBuildFromWizard = useCallback(async (result: WizardResult) => {
    markUserActive();

    // Create planned nodes for each widget in the wizard result
    const widgetPrompts = result.preview.widgets;

    if (widgetPrompts.length === 0) {
      toast.error('No widgets to create from wizard');
      return;
    }

    // Create a parent planned node for the pipeline
    const parentNode = createPlannedNode(null);
    parentNode.name = 'Wizard Pipeline';
    parentNode.description = result.pipelineDescription;
    parentNode.status = 'described';

    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      nodes.set(parentNode.id, parentNode);

      // Add child nodes for each widget
      widgetPrompts.forEach((widgetPrompt, index) => {
        const childNode = createPlannedNode(parentNode.id);
        childNode.name = widgetPrompt;
        childNode.description = `Part ${index + 1} of wizard pipeline: ${widgetPrompt}`;
        childNode.status = 'described';
        nodes.set(childNode.id, childNode);
      });

      return {
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes,
          selectedPlannedId: parentNode.id,
        },
      };
    }, 'Build from wizard');

    toast.success(`Created wizard pipeline with ${widgetPrompts.length} widgets! Click "Generate All" to build.`);
  }, [markUserActive, setSession, toast]);

  // Handle adding a test widget from AI companion
  const handleAddTestWidget = useCallback((type: string) => {
    markUserActive();

    const testWidgets: Record<string, { name: string; prompt: string }> = {
      button: { name: 'Test Button', prompt: 'A simple clickable button that outputs "clicked" when pressed.' },
      timer: { name: 'Test Timer', prompt: 'A countdown timer from 10 seconds with start/pause controls.' },
      display: { name: 'Test Display', prompt: 'A text display widget that shows any text sent to it.' },
      counter: { name: 'Test Counter', prompt: 'A counter that increments when it receives an input signal.' },
    };

    const widget = testWidgets[type] || testWidgets.button;

    const node = createPlannedNode(null);
    node.name = widget.name;
    node.description = widget.prompt;
    node.status = 'described';

    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      nodes.set(node.id, node);
      return {
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes,
          selectedPlannedId: node.id,
        },
      };
    }, `Add test widget: ${widget.name}`);

    toast.success(`Added "${widget.name}" to plan!`);
  }, [markUserActive, setSession, toast]);

  // Clear recent error after a delay
  useEffect(() => {
    if (recentError) {
      const timer = setTimeout(() => setRecentError(undefined), 10000);
      return () => clearTimeout(timer);
    }
  }, [recentError]);

  // =========================================================================
  // DEMO PIPELINE SETUP
  // =========================================================================

  const cleanupDemoWidgets = useCallback(() => {
    demoWidgetIdsRef.current.forEach(id => removeWidget(id));
    demoWidgetIdsRef.current.clear();
  }, [removeWidget]);

  const ensurePipelineRuntime = useCallback(() => {
    if (!pipelineRuntimeRef.current) {
      pipelineRuntimeRef.current = new PipelineRuntime(runtime.canvasId, runtime.eventBus, true);
    }
    return pipelineRuntimeRef.current;
  }, [runtime]);

  interface PipelineBuildOptions {
    source: 'demo' | 'library';
    instancePrefix: string;
    positionOffset?: { x: number; y: number };
    includeTrigger?: boolean;
  }

  const buildPipelineFromSource = useCallback(async (pipeline: Pipeline, options: PipelineBuildOptions) => {
    const manifestMap = new Map<string, WidgetManifest>();
    const positionOffset = options.positionOffset ?? { x: 0, y: 0 };

    for (const node of pipeline.nodes) {
      if (!node.widgetInstanceId && !node.label) continue;
      let defId = node.widgetInstanceId || '';
      if (defId && !isDefinitionId(defId) && node.label && isDefinitionId(node.label)) {
        defId = node.label;
      }
      if (!defId || manifestMap.has(defId)) continue;
      const manifest = await fetchWidgetManifest(defId);
      if (manifest) {
        manifestMap.set(defId, manifest);
      }
    }

    const enrichedNodes = pipeline.nodes.map((node, index) => {
      const definitionId = resolveDefinitionId(node);
      const manifest = manifestMap.get(definitionId) || null;
      const inputs = buildPipelinePorts(manifest, 'input');
      const outputs = buildPipelinePorts(manifest, 'output');
      return {
        ...node,
        label: node.label || manifest?.name || definitionId,
        inputs: inputs.length > 0 ? inputs : node.inputs,
        outputs: outputs.length > 0 ? outputs : node.outputs,
      };
    });

    const enrichedPipeline: Pipeline = {
      ...pipeline,
      nodes: enrichedNodes,
    };

    const widgetInstances: WidgetInstance[] = enrichedNodes.map((node, index) => {
      const rawId = node.widgetInstanceId || '';
      const treatAsDefinition = !rawId || isDefinitionId(rawId);
      const definitionId = resolveDefinitionId(node);
      const instanceId = treatAsDefinition ? `${options.instancePrefix}-${node.id}` : rawId;
      const manifest = manifestMap.get(definitionId) || null;
      const size = manifest?.size || {};
      const basePosition = getPipelineNodePosition(node, index);
      const position = {
        x: basePosition.x + positionOffset.x,
        y: basePosition.y + positionOffset.y,
      };

      return {
        id: instanceId,
        canvasId: runtime.canvasId,
        widgetDefId: definitionId,
        version: manifest?.version,
        position,
        sizePreset: 'md',
        width: size.width || 260,
        height: size.height || 180,
        rotation: 0,
        zIndex: index + 1,
        state: {},
        name: manifest?.name || node.label || definitionId,
        metadata: {
          source: options.source,
          pipelineId: pipeline.id,
          pipelineName: pipeline.name,
          demoPipelineId: options.source === 'demo' ? pipeline.id : undefined,
        },
      };
    });

    let trigger: { widgetInstanceId: string; portName: string } | null = null;
    if (options.includeTrigger) {
      const connection = enrichedPipeline.connections[0];
      if (connection) {
        const sourceNode = enrichedNodes.find(n => n.id === connection.from.nodeId);
        if (sourceNode) {
          const sourceWidget = widgetInstances.find(w =>
            sourceNode.widgetInstanceId === w.id ||
            sourceNode.widgetInstanceId === w.widgetDefId ||
            sourceNode.label === w.widgetDefId
          ) || widgetInstances[0];
          if (sourceWidget) {
            trigger = {
              widgetInstanceId: sourceWidget.id,
              portName: connection.from.portName,
            };
          }
        }
      }
    }

    return { enrichedPipeline, widgetInstances, manifestMap, trigger };
  }, [runtime.canvasId]);

  const loadDemoPipeline = useCallback(async () => {
    setDemoStatus('loading');
    setDemoError(null);

    try {
      const pipelines = await listAllPipelines();
      let pipeline = pipelines.find(p => p.nodes.length > 0 && p.connections.length > 0) || null;

      if (!pipeline) {
        pipeline = createFallbackDemoPipeline();
        await savePipeline(pipeline);
      }

      const { enrichedPipeline, widgetInstances, manifestMap, trigger } = await buildPipelineFromSource(pipeline, {
        source: 'demo',
        instancePrefix: 'demo',
        includeTrigger: true,
      });

      cleanupDemoWidgets();
      widgetInstances.forEach(addWidget);
      demoWidgetIdsRef.current = new Set(widgetInstances.map(w => w.id));

      setDemoPipeline(enrichedPipeline);
      setDemoTrigger(trigger);
      setDemoStatus('ready');

      const runtimeInstance = ensurePipelineRuntime();
      widgetInstances.forEach(widget => runtimeInstance.registerWidget(widget.id, widget.widgetDefId));
      manifestMap.forEach((manifest, defId) => runtimeInstance.registerManifest(defId, manifest));
    } catch (error) {
      setDemoStatus('error');
      setDemoError(error instanceof Error ? error.message : 'Failed to load demo pipeline');
    }
  }, [addWidget, buildPipelineFromSource, cleanupDemoWidgets, ensurePipelineRuntime]);

  const handleToggleDemo = useCallback(() => {
    setDemoEnabled(prev => !prev);
  }, []);

  const triggerDemoEvent = useCallback(() => {
    if (!demoTrigger) return;

    demoCounterRef.current += 1;
    const tick = demoCounterRef.current;
    const port = demoTrigger.portName.toLowerCase();

    let value: any = { value: tick, timestamp: Date.now() };
    if (port.includes('click')) {
      value = { count: tick, timestamp: Date.now() };
    } else if (port.includes('tick') || port.includes('value') || port.includes('progress')) {
      value = tick % 100;
    }

    runtime.eventBus.emit({
      type: 'widget:output',
      scope: 'widget',
      payload: {
        widgetInstanceId: demoTrigger.widgetInstanceId,
        portName: demoTrigger.portName,
        value,
      },
    });
  }, [demoTrigger, runtime.eventBus]);

  useEffect(() => {
    if (!demoEnabled) {
      cleanupDemoWidgets();
      setDemoPipeline(null);
      setDemoTrigger(null);
      setDemoStatus('idle');
      setDemoError(null);
      if (loadedPipelines.length === 0) {
        setPipelineActivity(new Map());
        if (pipelineRuntimeRef.current) {
          pipelineRuntimeRef.current.destroy();
          pipelineRuntimeRef.current = null;
        }
      }
      return;
    }

    let cancelled = false;
    loadDemoPipeline().catch(() => {
      if (!cancelled) {
        setDemoStatus('error');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [demoEnabled, loadedPipelines.length, cleanupDemoWidgets, loadDemoPipeline]);

  useEffect(() => {
    if (!demoEnabled && loadedPipelines.length === 0) return;
    const unsub = runtime.eventBus.on('pipeline:activity', (event: any) => {
      const connectionId = event?.payload?.connectionId;
      if (!connectionId) return;
      setPipelineActivity(prev => {
        const next = new Map(prev);
        next.set(connectionId, Date.now());
        return next;
      });
    });
    return () => unsub();
  }, [demoEnabled, loadedPipelines.length, runtime.eventBus]);

  useEffect(() => {
    return () => {
      if (pipelineRuntimeRef.current) {
        pipelineRuntimeRef.current.destroy();
        pipelineRuntimeRef.current = null;
      }
    };
  }, []);

  // =========================================================================
  // PIPELINE LIBRARY
  // =========================================================================

  const activePipelines = useMemo(() => {
    const pipelines: Pipeline[] = [...loadedPipelines];
    if (demoEnabled && demoStatus === 'ready' && demoPipeline) {
      pipelines.unshift(demoPipeline);
    }
    return pipelines;
  }, [demoEnabled, demoStatus, demoPipeline, loadedPipelines]);

  const loadedPipelineIds = useMemo(() => {
    const ids = new Set(loadedPipelines.map(p => p.id));
    if (demoEnabled && demoPipeline) {
      ids.add(demoPipeline.id);
    }
    return ids;
  }, [demoEnabled, demoPipeline, loadedPipelines]);

  const activePipeline = useMemo(() => {
    if (!activePipelineId) return null;
    return loadedPipelines.find(p => p.id === activePipelineId) || null;
  }, [activePipelineId, loadedPipelines]);

  // Get selected connection object (must be after activePipeline)
  const selectedConnection = useMemo(() => {
    if (!selectedConnectionId || !activePipeline) return null;
    return activePipeline.connections.find(c => c.id === selectedConnectionId) || null;
  }, [selectedConnectionId, activePipeline]);

  useEffect(() => {
    if (loadedPipelines.length === 0) {
      if (activePipelineId) {
        setActivePipelineId(null);
      }
      return;
    }

    if (!activePipelineId || !loadedPipelines.some(p => p.id === activePipelineId)) {
      setActivePipelineId(loadedPipelines[0].id);
    }
  }, [activePipelineId, loadedPipelines]);

  const refreshPipelineLibrary = useCallback(async () => {
    setPipelineLoadError(null);
    try {
      const pipelines = await listAllPipelines();
      setAvailablePipelines(pipelines);
    } catch (error) {
      setPipelineLoadError(error instanceof Error ? error.message : 'Failed to load pipelines');
    }
  }, []);

  useEffect(() => {
    if (showPipelineLibrary) {
      refreshPipelineLibrary().catch(() => {
        setPipelineLoadError('Failed to load pipelines');
      });
    }
  }, [showPipelineLibrary, refreshPipelineLibrary]);

  useEffect(() => {
    let cancelled = false;

    const loadRegistryWidgets = async () => {
      const widgets: SelectableWidget[] = [];
      const manifests = new Map<string, WidgetManifest>();

      for (const widgetId of REGISTRY_WIDGET_IDS) {
        const manifest = await fetchWidgetManifest(widgetId);
        if (!manifest) continue;

        const definitionId = manifest.id || widgetId;
        manifests.set(definitionId, manifest);

        widgets.push({
          id: `registry-${definitionId}`,
          name: manifest.name || definitionId,
          source: 'registry',
          category: manifest.category || 'utility',
          description: manifest.description,
          inputs: buildSelectablePorts(manifest, 'input'),
          outputs: buildSelectablePorts(manifest, 'output'),
          definitionId,
          kind: (manifest as any).kind,
          thumbnail: (manifest as any).thumbnail,
        });
      }

      widgets.sort((a, b) => a.name.localeCompare(b.name));

      if (!cancelled) {
        registryManifestsRef.current = manifests;
        setRegistryWidgets(widgets);
      }
    };

    loadRegistryWidgets().catch(() => {
      if (!cancelled) {
        setRegistryWidgets([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddPipelineToLab = useCallback(async (pipeline: Pipeline) => {
    if (loadedPipelines.some(p => p.id === pipeline.id)) {
      setActivePipelineId(pipeline.id);
      return;
    }

    if (demoEnabled && demoPipeline?.id === pipeline.id) {
      setPipelineLoadError('Demo pipeline is already active. Disable demo to edit it.');
      return;
    }

    setPipelineLoadError(null);

    try {
      const existingWidgets = widgetsMap ? Array.from(widgetsMap.values()) : [];
      const offset = getPipelineOffset(pipeline, existingWidgets);
      const { enrichedPipeline, widgetInstances, manifestMap } = await buildPipelineFromSource(pipeline, {
        source: 'library',
        instancePrefix: `lab-${pipeline.id}`,
        positionOffset: offset,
      });

      const newWidgetIds = new Set<string>();
      widgetInstances.forEach(widget => {
        if (!widgetsMap?.has(widget.id)) {
          addWidget(widget);
          newWidgetIds.add(widget.id);
        }
      });
      pipelineWidgetIdsRef.current.set(enrichedPipeline.id, newWidgetIds);

      setLoadedPipelines(prev => [...prev, enrichedPipeline]);
      setActivePipelineId(enrichedPipeline.id);

      const runtimeInstance = ensurePipelineRuntime();
      widgetInstances.forEach(widget => runtimeInstance.registerWidget(widget.id, widget.widgetDefId));
      manifestMap.forEach((manifest, defId) => runtimeInstance.registerManifest(defId, manifest));

      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Loaded pipeline: ${pipeline.name}`,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    } catch (error) {
      setPipelineLoadError(error instanceof Error ? error.message : 'Failed to load pipeline');
    }
  }, [addWidget, buildPipelineFromSource, demoEnabled, demoPipeline, ensurePipelineRuntime, loadedPipelines, setActivePipelineId, setLoadedPipelines, setLogs, setPipelineLoadError, widgetsMap]);

  const handleRemovePipelineFromLab = useCallback((pipelineId: string) => {
    const widgetIds = pipelineWidgetIdsRef.current.get(pipelineId);
    if (widgetIds) {
      widgetIds.forEach(id => removeWidget(id));
    }
    pipelineWidgetIdsRef.current.delete(pipelineId);

    setLoadedPipelines(prev => prev.filter(p => p.id !== pipelineId));
    if (activePipelineId === pipelineId) {
      const remaining = loadedPipelines.filter(p => p.id !== pipelineId);
      setActivePipelineId(remaining[0]?.id ?? null);
    }

    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Removed pipeline: ${pipelineId}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, [activePipelineId, loadedPipelines, removeWidget, setActivePipelineId, setLoadedPipelines, setLogs]);

  const handleSetActivePipeline = useCallback((pipelineId: string) => {
    setActivePipelineId(pipelineId);
  }, []);

  const createPipelineFromPreset = useCallback(async (preset: PipelinePreset): Promise<Pipeline> => {
    const now = new Date().toISOString();

    // Create nodes first
    const nodes: PipelineNode[] = preset.widgetIds.map((widgetDefId, index) => ({
      id: generateId('node'),
      widgetInstanceId: widgetDefId,
      type: 'widget',
      position: { x: 120 + index * 280, y: 140 + (index % 2) * 200 },
      label: widgetDefId.split('.').pop() || widgetDefId,
    }));

    // Fetch manifests for all widgets to generate auto-connections
    const manifestMap = new Map<string, WidgetManifest>();
    for (const widgetDefId of preset.widgetIds) {
      const manifest = await fetchWidgetManifest(widgetDefId);
      if (manifest) {
        manifestMap.set(widgetDefId, manifest);
      }
    }

    // Auto-generate connections between adjacent widgets based on port compatibility
    const connections: PipelineConnection[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const sourceNode = nodes[i];
      const targetNode = nodes[i + 1];
      const sourceManifest = manifestMap.get(sourceNode.widgetInstanceId || '');
      const targetManifest = manifestMap.get(targetNode.widgetInstanceId || '');

      if (sourceManifest && targetManifest) {
        // Find best compatible connection between source outputs and target inputs
        const compatibilities = detectCompatiblePorts(sourceManifest, targetManifest);
        // Get the highest-scored compatible connection
        const bestConnection = compatibilities.find(c => c.score >= 0.3 && c.level !== 'incompatible');

        if (bestConnection) {
          connections.push({
            id: generateId('conn'),
            from: { nodeId: sourceNode.id, portName: bestConnection.output.name },
            to: { nodeId: targetNode.id, portName: bestConnection.input.name },
            enabled: true,
          });

          // Enrich nodes with port info
          const sourcePorts = extractPorts(sourceManifest);
          const targetPorts = extractPorts(targetManifest);
          sourceNode.outputs = sourcePorts.outputs.map(p => ({
            name: p.name,
            direction: 'output' as const,
            type: p.type,
            description: p.description,
          }));
          sourceNode.inputs = sourcePorts.inputs.map(p => ({
            name: p.name,
            direction: 'input' as const,
            type: p.type,
            description: p.description,
          }));
          targetNode.outputs = targetPorts.outputs.map(p => ({
            name: p.name,
            direction: 'output' as const,
            type: p.type,
            description: p.description,
          }));
          targetNode.inputs = targetPorts.inputs.map(p => ({
            name: p.name,
            direction: 'input' as const,
            type: p.type,
            description: p.description,
          }));
        }
      }
    }

    console.log('[WidgetLab] Created preset pipeline with', connections.length, 'auto-connections');

    return {
      id: `preset-${preset.id}-${Date.now().toString(36)}`,
      canvasId: runtime.canvasId,
      name: preset.name,
      description: preset.description,
      enabled: true,
      createdAt: now,
      updatedAt: now,
      nodes,
      connections,
    };
  }, [runtime.canvasId]);

  const handleAddPresetToLab = useCallback(async (preset: PipelinePreset) => {
    try {
      const pipeline = await createPipelineFromPreset(preset);
      const result = await savePipeline(pipeline);
      if (!result.success) {
        setPipelineLoadError('Failed to save pipeline preset.');
        return;
      }

      setAvailablePipelines(prev => [pipeline, ...prev]);
      await handleAddPipelineToLab(pipeline);
    } catch (error) {
      setPipelineLoadError(error instanceof Error ? error.message : 'Failed to add pipeline preset');
    }
  }, [createPipelineFromPreset, handleAddPipelineToLab, setAvailablePipelines, setPipelineLoadError]);

  const handleAddWidgetToPipeline = useCallback((widget: SelectableWidget) => {
    if (!activePipeline) {
      setPipelineLoadError('Select an active pipeline first.');
      return;
    }

    let widgetInstance: WidgetInstance | null = null;
    let createdInstance = false;
    let manifest: WidgetManifest | null = null;

    if (widget.source === 'canvas') {
      if (!widget.instanceId) {
        setPipelineLoadError('Selected widget is missing an instance ID.');
        return;
      }

      widgetInstance = widgetsMap?.get(widget.instanceId) || null;
      if (!widgetInstance) {
        setPipelineLoadError('Selected widget is no longer on the canvas.');
        return;
      }

      const alreadyInPipeline = activePipeline.nodes.some(node => node.widgetInstanceId === widget.instanceId);
      if (alreadyInPipeline) {
        setPipelineLoadError('That widget is already part of the active pipeline.');
        return;
      }
    } else if (widget.source === 'registry' || widget.source === 'template') {
      if (!widget.definitionId) {
        setPipelineLoadError('Widget definition is missing for this item.');
        return;
      }

      manifest = registryManifestsRef.current.get(widget.definitionId) || null;
      if (!manifest) {
        setPipelineLoadError('Widget definition not found for this template.');
        return;
      }

      const insertionIndex = activePipeline.nodes.length;
      const position = getPipelineInsertionPosition(activePipeline, insertionIndex);
      const size = manifest.size || {};
      const newId = `pipeline-${widget.definitionId}-${Date.now().toString(36)}`;

      widgetInstance = {
        id: newId,
        canvasId: runtime.canvasId,
        widgetDefId: widget.definitionId,
        version: manifest.version,
        position,
        sizePreset: 'md',
        width: size.width || 260,
        height: size.height || 180,
        rotation: 0,
        zIndex: (widgetsMap?.size || 0) + 1,
        state: {},
        name: manifest.name || widget.name,
        metadata: {
          source: 'pipeline-add',
          pipelineId: activePipeline.id,
          pipelineName: activePipeline.name,
        },
      };

      addWidget(widgetInstance);
      createdInstance = true;
    } else {
      setPipelineLoadError('Only canvas or library widgets can be added right now.');
      return;
    }

    const inputs = widget.inputs.map(input => ({
      name: input.name,
      direction: 'input' as const,
      type: input.type || 'any',
      description: input.description,
    }));
    const outputs = widget.outputs.map(output => ({
      name: output.name,
      direction: 'output' as const,
      type: output.type || 'any',
      description: output.description,
    }));

    if (!widgetInstance) {
      setPipelineLoadError('Unable to add widget instance to pipeline.');
      return;
    }

    const newNode: PipelineNode = {
      id: generateId('node'),
      widgetInstanceId: widgetInstance.id,
      type: 'widget',
      position: { x: widgetInstance.position.x, y: widgetInstance.position.y },
      label: widgetInstance.name || widget.name,
      inputs,
      outputs,
    };

    const updatedPipeline: Pipeline = {
      ...activePipeline,
      nodes: [...activePipeline.nodes, newNode],
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    setAvailablePipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline node.');
    });

    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Added widget to ${updatedPipeline.name}: ${widget.name}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);

    if (createdInstance) {
      const pipelineWidgets = pipelineWidgetIdsRef.current.get(activePipeline.id) ?? new Set<string>();
      pipelineWidgets.add(widgetInstance.id);
      pipelineWidgetIdsRef.current.set(activePipeline.id, pipelineWidgets);

      const runtimeInstance = ensurePipelineRuntime();
      runtimeInstance.registerWidget(widgetInstance.id, widgetInstance.widgetDefId);
      if (manifest && widgetInstance.widgetDefId) {
        runtimeInstance.registerManifest(widgetInstance.widgetDefId, manifest);
      }
    }

    setShowPipelineWidgetSelector(false);
  }, [activePipeline, addWidget, ensurePipelineRuntime, runtime.canvasId, setAvailablePipelines, setLoadedPipelines, setPipelineLoadError, setLogs, setShowPipelineWidgetSelector, widgetsMap]);

  useEffect(() => {
    if (activePipelines.length === 0) {
      if (demoEnabled && demoStatus === 'loading') {
        return;
      }
      if (pipelineRuntimeRef.current) {
        pipelineRuntimeRef.current.destroy();
        pipelineRuntimeRef.current = null;
      }
      return;
    }

    const runtimeInstance = ensurePipelineRuntime();
    const runtimePipelines = activePipelines.map(pipeline => {
      if (pipeline.canvasId === runtime.canvasId || pipeline.canvasId === 'default') {
        return pipeline;
      }
      return { ...pipeline, canvasId: runtime.canvasId };
    });
    runtimeInstance.loadPipelines(runtimePipelines);
  }, [activePipelines, demoEnabled, demoStatus, ensurePipelineRuntime, runtime.canvasId]);

  useEffect(() => {
    if (activePipelines.length === 0 || !widgetsMap) return;
    const runtimeInstance = ensurePipelineRuntime();
    runtimeInstance.updateLiveWidgets(
      Array.from(widgetsMap.values()).map(widget => ({
        id: widget.id,
        widgetDefId: widget.widgetDefId,
      }))
    );
  }, [activePipelines.length, ensurePipelineRuntime, widgetsMap]);

  useEffect(() => {
    if (activePipelines.length === 0) {
      setPipelineActivity(new Map());
      return;
    }

    const activeConnectionIds = new Set(
      activePipelines.flatMap(pipeline => pipeline.connections.map(conn => conn.id))
    );
    setPipelineActivity(prev => {
      if (prev.size === 0) return prev;
      const next = new Map<string, number>();
      prev.forEach((timestamp, connectionId) => {
        if (activeConnectionIds.has(connectionId)) {
          next.set(connectionId, timestamp);
        }
      });
      return next;
    });
  }, [activePipelines]);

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

  const findPipelineNodeForWidget = useCallback((pipeline: Pipeline, widgetId: string) => {
    const widget = widgetsMap?.get(widgetId);
    console.log('[Pipeline] findPipelineNodeForWidget:', { widgetId, widget: widget ? { id: widget.id, widgetDefId: widget.widgetDefId } : null });
    if (!widget) return null;
    const found = pipeline.nodes.find(node =>
      node.widgetInstanceId === widget.id ||
      node.widgetInstanceId === widget.widgetDefId ||
      node.label === widget.widgetDefId
    ) || null;
    console.log('[Pipeline] findPipelineNodeForWidget result:', found ? { id: found.id, widgetInstanceId: found.widgetInstanceId } : null);
    return found;
  }, [widgetsMap]);

  const parsePortRef = useCallback((portId: string) => {
    if (portId.includes('-input-')) {
      return { direction: 'input' as const, name: portId.split('-input-')[1] || '' };
    }
    if (portId.includes('-output-')) {
      return { direction: 'output' as const, name: portId.split('-output-')[1] || '' };
    }
    if (portId === 'in') {
      return { direction: 'input' as const, name: '' };
    }
    if (portId === 'out') {
      return { direction: 'output' as const, name: '' };
    }
    return { direction: 'output' as const, name: portId };
  }, []);

  const resolvePortName = useCallback((node: PipelineNode, direction: 'input' | 'output', preferredName?: string) => {
    if (preferredName) return preferredName;
    const ports = direction === 'input' ? node.inputs : node.outputs;
    if (ports && ports.length > 0) {
      return ports[0].name;
    }
    return direction === 'input' ? 'input' : 'output';
  }, []);

  const handleCreatePipelineConnection = useCallback((from: { nodeId: string; portId: string }, to: { nodeId: string; portId: string }) => {
    console.log('[Pipeline] handleCreatePipelineConnection called:', { from, to });

    if (!activePipeline) {
      console.log('[Pipeline] No active pipeline!');
      setPipelineLoadError('Select an active pipeline before creating connections.');
      return;
    }
    console.log('[Pipeline] Active pipeline:', activePipeline.id, activePipeline.name);
    console.log('[Pipeline] Pipeline nodes:', activePipeline.nodes.map(n => ({ id: n.id, widgetInstanceId: n.widgetInstanceId, label: n.label })));

    const fromPort = parsePortRef(from.portId);
    const toPort = parsePortRef(to.portId);
    console.log('[Pipeline] Parsed ports:', { fromPort, toPort });

    let source = { widgetId: from.nodeId, port: fromPort };
    let target = { widgetId: to.nodeId, port: toPort };

    if (source.port.direction === 'input' && target.port.direction === 'output') {
      [source, target] = [target, source];
    }

    if (source.port.direction === target.port.direction) {
      console.log('[Pipeline] Same direction ports - invalid');
      setPipelineLoadError('Connect an output port to an input port.');
      return;
    }

    console.log('[Pipeline] Looking for pipeline nodes for widgets:', { sourceWidgetId: source.widgetId, targetWidgetId: target.widgetId });
    const fromNode = findPipelineNodeForWidget(activePipeline, source.widgetId);
    const toNode = findPipelineNodeForWidget(activePipeline, target.widgetId);
    console.log('[Pipeline] Found pipeline nodes:', { fromNode: fromNode?.id, toNode: toNode?.id });

    if (!fromNode || !toNode) {
      console.log('[Pipeline] Widget(s) not found in pipeline!');
      setPipelineLoadError('Selected widgets are not part of the active pipeline.');
      return;
    }

    const fromPortName = resolvePortName(fromNode, 'output', source.port.name);
    const toPortName = resolvePortName(toNode, 'input', target.port.name);

    const exists = activePipeline.connections.some(conn =>
      conn.from.nodeId === fromNode.id &&
      conn.from.portName === fromPortName &&
      conn.to.nodeId === toNode.id &&
      conn.to.portName === toPortName
    );
    if (exists) return;

    const newConnection = createConnection(fromNode.id, fromPortName, toNode.id, toPortName);
    const updatedPipeline: Pipeline = {
      ...activePipeline,
      connections: [...activePipeline.connections, newConnection],
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    setAvailablePipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline connection.');
    });

    // Show success toast
    toast.success(`Connection created: ${fromPortName} → ${toPortName}`, {
      duration: 3000,
    });

    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Added connection in ${updatedPipeline.name}: ${fromPortName} → ${toPortName}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, [activePipeline, findPipelineNodeForWidget, parsePortRef, resolvePortName, setAvailablePipelines, setLoadedPipelines, setPipelineLoadError, setLogs, toast]);

  // Handle undoing the last deleted connection
  const handleUndoDeleteConnection = useCallback(() => {
    const lastDeleted = lastDeletedConnectionRef.current;
    if (!lastDeleted) return;

    // Find the pipeline
    const pipeline = loadedPipelines.find(p => p.id === lastDeleted.pipelineId);
    if (!pipeline) return;

    // Restore the connection
    const updatedPipeline: Pipeline = {
      ...pipeline,
      connections: [...pipeline.connections, lastDeleted.connection],
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines(prev => prev.map(p => p.id === updatedPipeline.id ? updatedPipeline : p));
    setAvailablePipelines(prev => prev.map(p => p.id === updatedPipeline.id ? updatedPipeline : p));
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline after restoring connection.');
    });

    // Clear the last deleted reference
    lastDeletedConnectionRef.current = null;

    toast.success('Connection restored');
  }, [loadedPipelines, setAvailablePipelines, setLoadedPipelines, setPipelineLoadError, toast]);

  // Handle deleting a pipeline connection
  const handleDeletePipelineConnection = useCallback((connectionId: string) => {
    if (!activePipeline) return;

    const connection = activePipeline.connections.find(c => c.id === connectionId);
    if (!connection) return;

    // Store for undo
    lastDeletedConnectionRef.current = {
      connection,
      pipelineId: activePipeline.id,
    };

    const updatedPipeline: Pipeline = {
      ...activePipeline,
      connections: activePipeline.connections.filter(c => c.id !== connectionId),
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines(prev => prev.map(p => p.id === updatedPipeline.id ? updatedPipeline : p));
    setAvailablePipelines(prev => prev.map(p => p.id === updatedPipeline.id ? updatedPipeline : p));
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline after deleting connection.');
    });

    // Clear selection
    setSelectedConnectionId(null);

    // Show toast with undo action
    toast.info(`Connection deleted: ${connection.from.portName} → ${connection.to.portName}`, {
      action: {
        label: 'Undo',
        onClick: handleUndoDeleteConnection,
      },
      duration: 6000,
    });

    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Deleted connection in ${updatedPipeline.name}: ${connection.from.portName} → ${connection.to.portName}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, [activePipeline, setAvailablePipelines, setLoadedPipelines, setPipelineLoadError, setLogs, toast, handleUndoDeleteConnection]);

  // Handle toggling a connection's enabled state
  const handleToggleConnectionEnabled = useCallback((connectionId: string, enabled?: boolean) => {
    if (!activePipeline) return;

    const connection = activePipeline.connections.find(c => c.id === connectionId);
    if (!connection) return;

    const newEnabled = enabled ?? !connection.enabled;

    const updatedPipeline: Pipeline = {
      ...activePipeline,
      connections: activePipeline.connections.map(c =>
        c.id === connectionId ? { ...c, enabled: newEnabled } : c
      ),
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines(prev => prev.map(p => p.id === updatedPipeline.id ? updatedPipeline : p));
    setAvailablePipelines(prev => prev.map(p => p.id === updatedPipeline.id ? updatedPipeline : p));
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline after toggling connection.');
    });

    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `${newEnabled ? 'Enabled' : 'Disabled'} connection: ${connection.from.portName} → ${connection.to.portName}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, [activePipeline, setAvailablePipelines, setLoadedPipelines, setPipelineLoadError, setLogs]);

  // Handle connection context menu
  const handleConnectionContextMenu = useCallback((connectionId: string, position: { x: number; y: number }) => {
    setConnectionContextMenu({ connectionId, position });
  }, []);

  // Close connection context menu
  const closeConnectionContextMenu = useCallback(() => {
    setConnectionContextMenu(null);
  }, []);

  const handlePipelineNodePositionChange = useCallback((widgetId: string, position: { x: number; y: number }) => {
    if (!activePipeline) return;
    const node = findPipelineNodeForWidget(activePipeline, widgetId);
    if (!node) return;

    const updatedPipeline: Pipeline = {
      ...activePipeline,
      nodes: activePipeline.nodes.map(n => (n.id === node.id ? { ...n, position } : n)),
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    setAvailablePipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline layout.');
    });
  }, [activePipeline, findPipelineNodeForWidget, setAvailablePipelines, setLoadedPipelines, setPipelineLoadError]);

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

      // Show success toast
      toast.success(`Widget generated: ${plannedNode.name}`, {
        duration: 3000,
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
      const errorMessage = error instanceof Error ? error.message : 'Generation failed';

      // Show visible error to user
      toast.error(`Widget generation failed: ${errorMessage}`, {
        duration: 6000,
      });

      updatePlannedNode(nodeId, {
        status: 'error',
        errorMessage,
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
        details: { error: errorMessage },
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }
  }, [session.plannedNodes.nodes, updatePlannedNode, widgetsMap, toast]);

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
  // AI ASSISTANT BLUEPRINT HANDLING
  // =========================================================================

  /**
   * Handle applying a blueprint suggestion from the AI Assistant
   * Supports: add-widget, add-connection, modify-widget
   */
  const handleApplyBlueprint = useCallback(async (suggestion: PipelineSuggestion) => {
    if (!suggestion.blueprint) {
      toast.error('No blueprint available for this suggestion');
      return;
    }

    const blueprint = suggestion.blueprint;

    switch (suggestion.type) {
      case 'add-widget': {
        // Create a planned node with the blueprint's widget prompt
        if (!blueprint.widgetPrompt) {
          toast.error('No widget prompt in blueprint');
          return;
        }

        const existingPlanned = Array.from(session.plannedNodes.nodes.values())
          .filter(p => p.parentId === null);
        const order = existingPlanned.length;

        const newNode = createPlannedNode(null, suggestion.title, order);
        // Set the description from the blueprint prompt so it's ready to generate
        newNode.description = blueprint.widgetPrompt;
        newNode.status = 'described';

        // Store suggested ports in the node for later use
        if (blueprint.suggestedPorts) {
          (newNode as any).suggestedPorts = blueprint.suggestedPorts;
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
        }, `Add planned widget: ${suggestion.title}`);

        toast.success(`Created planned widget: ${suggestion.title}`, { duration: 3000 });

        // Log the action
        const logEntry: LogEntry = {
          id: generateTimelineEventId(),
          timestamp: Date.now(),
          severity: 'info',
          category: 'system',
          message: `AI suggestion applied: Created planned widget "${suggestion.title}"`,
          details: { blueprint },
        };
        logsRef.current = [...logsRef.current, logEntry];
        setLogs([...logsRef.current]);
        break;
      }

      case 'add-connection': {
        // Create connection via the active pipeline
        if (!activePipeline) {
          toast.error('No active pipeline to add connection to');
          return;
        }

        if (!blueprint.connections || blueprint.connections.length === 0) {
          toast.error('No connection details in blueprint');
          return;
        }

        for (const connDef of blueprint.connections) {
          const fromNode = activePipeline.nodes.find(n => n.id === connDef.fromNodeId);
          if (!fromNode) {
            toast.error(`Source node not found: ${connDef.fromNodeId}`);
            continue;
          }

          // For "toPort" without toNodeId, we need to find a compatible target
          // This would require additional logic based on the pipeline structure
          // For now, we'll skip if no explicit target is provided
          toast.info(`Connection suggestion noted: ${connDef.fromPort} → ${connDef.toPort}`);
        }
        break;
      }

      case 'modify-widget': {
        // Call WidgetPipelineAI.modifyWidget()
        if (!blueprint.codeChanges) {
          toast.error('No modification instructions in blueprint');
          return;
        }

        // Find the widget to modify - check if there's a target in the suggestion
        // For now, use the currently selected widget
        const selectedWidgetId = Array.from(session.selectedNodeIds)[0];
        if (!selectedWidgetId) {
          toast.error('No widget selected to modify');
          return;
        }

        toast.info('Starting widget modification...', { duration: 2000 });

        try {
          const ai = getWidgetPipelineAI();
          const result = await ai.modifyWidget({
            widgetId: selectedWidgetId,
            instructions: blueprint.codeChanges,
            modificationType: 'add-feature',
          });

          if (result.success && result.widget) {
            toast.success(`Widget modified: ${result.widget.manifest.name}`, { duration: 3000 });

            // Log success
            const logEntry: LogEntry = {
              id: generateTimelineEventId(),
              timestamp: Date.now(),
              severity: 'info',
              category: 'system',
              message: `AI modification applied to widget`,
              details: { draftId: result.widget.id, explanation: result.explanation },
            };
            logsRef.current = [...logsRef.current, logEntry];
            setLogs([...logsRef.current]);
          } else {
            toast.error(result.errors?.join(', ') || 'Modification failed');
          }
        } catch (error) {
          toast.error(error instanceof Error ? error.message : 'Modification failed');
        }
        break;
      }

      case 'restructure': {
        toast.info('Restructure suggestions require manual implementation');
        break;
      }

      default:
        toast.error(`Unknown suggestion type: ${suggestion.type}`);
    }
  }, [activePipeline, session.plannedNodes.nodes, session.selectedNodeIds, setSession, toast, setLogs]);

  /**
   * Handle AI suggestion to add a new widget
   * Creates a planned node with the suggested prompt and ports
   */
  const handleSuggestWidget = useCallback((prompt: string, ports?: { inputs?: any[]; outputs?: any[] }) => {
    const existingPlanned = Array.from(session.plannedNodes.nodes.values())
      .filter(p => p.parentId === null);
    const order = existingPlanned.length;

    // Create a name from the prompt (first few words)
    const name = prompt.split(' ').slice(0, 4).join(' ').substring(0, 30);

    const newNode = createPlannedNode(null, name || 'AI Suggested Widget', order);
    newNode.description = prompt;
    newNode.status = 'described';

    // Store suggested ports for generation
    if (ports) {
      (newNode as any).suggestedPorts = ports;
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
    }, `AI suggested widget: ${name}`);

    toast.success(`Created planned widget from AI suggestion`, { duration: 3000 });
  }, [session.plannedNodes.nodes, setSession, toast]);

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

  // Panel resize handlers with improved constraints
  const handleResizeOutliner = useCallback((delta: number) => {
    setPanelSizes(prev => ({
      ...prev,
      outliner: Math.max(PANEL_CONSTRAINTS.outliner.min, Math.min(PANEL_CONSTRAINTS.outliner.max, prev.outliner + delta)),
    }));
  }, []);

  const handleResizeInspector = useCallback((delta: number) => {
    setPanelSizes(prev => ({
      ...prev,
      inspector: Math.max(PANEL_CONSTRAINTS.inspector.min, Math.min(PANEL_CONSTRAINTS.inspector.max, prev.inspector - delta)),
    }));
  }, []);

  const handleResizeConsole = useCallback((delta: number) => {
    setPanelSizes(prev => ({
      ...prev,
      console: Math.max(PANEL_CONSTRAINTS.console.min, Math.min(PANEL_CONSTRAINTS.console.max, prev.console - delta)),
    }));
  }, []);

  const handleResizeAssistant = useCallback((delta: number) => {
    setPanelSizes(prev => ({
      ...prev,
      assistant: Math.max(PANEL_CONSTRAINTS.assistant.min, Math.min(PANEL_CONSTRAINTS.assistant.max, prev.assistant - delta)),
    }));
  }, []);

  // Panel collapse toggle handlers
  const toggleOutlinerCollapsed = useCallback(() => {
    setPanelCollapsed(prev => ({ ...prev, outliner: !prev.outliner }));
  }, []);

  const toggleInspectorCollapsed = useCallback(() => {
    setPanelCollapsed(prev => ({ ...prev, inspector: !prev.inspector }));
  }, []);

  const toggleConsoleCollapsed = useCallback(() => {
    setPanelCollapsed(prev => ({ ...prev, console: !prev.console }));
  }, []);

  const toggleAssistantCollapsed = useCallback(() => {
    setPanelCollapsed(prev => ({ ...prev, assistant: !prev.assistant }));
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

  // Keyboard shortcuts for connection management
  useConnectionKeyboardShortcuts({
    selectedConnectionId,
    onDeleteConnection: handleDeletePipelineConnection,
    onToggleConnectionEnabled: (id) => handleToggleConnectionEnabled(id),
    onDeselectConnection: () => setSelectedConnectionId(null),
    enabled: session.view === 'hierarchy',
  });

  // Build widgetDefIdMap for validation (maps instance IDs to definition IDs)
  const widgetDefIdMap = useMemo(() => {
    const map = new Map<string, string>();
    if (widgetsMap) {
      widgetsMap.forEach((widget, instanceId) => {
        const defId = widget.widgetDefId || instanceId;
        map.set(instanceId, defId);
      });
    }
    // Also add pipeline node mappings
    if (activePipeline) {
      activePipeline.nodes.forEach(node => {
        if (node.widgetInstanceId) {
          const defId = resolveDefinitionId(node);
          map.set(node.widgetInstanceId, defId);
        }
      });
    }
    return map;
  }, [widgetsMap, activePipeline]);

  // Connection validation for the active pipeline
  const { connectionValidation, validateNewConnection, pipelineValidation } = useConnectionValidation(
    activePipeline,
    widgetDefIdMap,
    registryManifestsRef.current
  );

  // Build node-to-widgetDefId map and widget-to-pipelineNode map for suggestions
  const { nodeToWidgetDefId, widgetIdToPipelineNodeId } = useMemo(() => {
    const defIdMap = new Map<string, string>();
    const widgetToNodeMap = new Map<string, string>();

    if (activePipeline && widgetsMap) {
      const resolveDefId = (node: { widgetInstanceId?: string; widgetDefId?: string }) => {
        if (node.widgetDefId) return node.widgetDefId;
        if (node.widgetInstanceId) {
          const instance = widgetsMap.get(node.widgetInstanceId);
          return instance?.widgetDefId || '';
        }
        return '';
      };

      activePipeline.nodes.forEach(node => {
        const defId = resolveDefId(node);
        if (defId) {
          defIdMap.set(node.id, defId);
        }
        // Map widget instance ID to pipeline node ID
        if (node.widgetInstanceId) {
          widgetToNodeMap.set(node.widgetInstanceId, node.id);
        }
      });
    }
    return { nodeToWidgetDefId: defIdMap, widgetIdToPipelineNodeId: widgetToNodeMap };
  }, [widgetsMap, activePipeline]);

  // Connection suggestions for selected nodes
  const { suggestions: connectionSuggestions, hasSuggestions } = useConnectionSuggestions(
    activePipeline,
    session.selectedNodeIds,
    registryManifestsRef.current,
    nodeToWidgetDefId,
    widgetIdToPipelineNodeId
  );

  // Handle applying a connection suggestion
  const handleApplyConnectionSuggestion = useCallback((suggestion: LabConnectionSuggestion) => {
    handleCreatePipelineConnection(
      { nodeId: suggestion.sourceNodeId, portId: suggestion.sourcePort.name },
      { nodeId: suggestion.targetNodeId, portId: suggestion.targetPort.name }
    );
  }, [handleCreatePipelineConnection]);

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
  // PIPELINE TEMPLATE ACTIONS
  // =========================================================================

  const handleSavePipeline = useCallback(() => {
    setShowSavePipelineDialog(true);
  }, []);

  const handleLoadPipeline = useCallback(() => {
    setShowPipelineTemplates(true);
  }, []);

  const handlePipelineSaved = useCallback((templateId: string) => {
    setShowSavePipelineDialog(false);

    // Log the save action
    const template = pipelineTemplateService.getTemplateById(templateId);
    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Pipeline saved as template: ${template?.name || templateId}`,
    };
    logsRef.current = [...logsRef.current, logEntry];
    setLogs([...logsRef.current]);
  }, []);

  const handleLoadPipelineTemplate = useCallback((templateId: string) => {
    const result = pipelineTemplateService.loadTemplate(templateId);

    if (result.success && result.data) {
      const { nodes } = result.data;

      // Add loaded nodes to session
      setSession(prev => {
        const newNodes = new Map(prev.plannedNodes.nodes);
        nodes.forEach(node => {
          newNodes.set(node.id, node);
        });

        return {
          ...prev,
          plannedNodes: {
            ...prev.plannedNodes,
            nodes: newNodes,
            selectedPlannedId: nodes.length > 0 ? nodes[0].id : null,
          },
          selectedNodeIds: new Set(),
        };
      }, `Load pipeline template`);

      // Log the load action
      const template = pipelineTemplateService.getTemplateById(templateId);
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Loaded pipeline template: ${template?.name || templateId} (${nodes.length} nodes)`,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);

      // Close the panel
      setShowPipelineTemplates(false);
    } else {
      // Log the error
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'error',
        category: 'system',
        message: `Failed to load pipeline template: ${result.error}`,
      };
      logsRef.current = [...logsRef.current, logEntry];
      setLogs([...logsRef.current]);
    }
  }, [setSession]);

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
      newNode.plannedInputs = template.suggestedInputs.map((name, idx) => ({
        id: `input-${idx}-${name.replace('[]', '')}`,
        name: name.replace('[]', ''),
        description: `Input port for ${name.replace('[]', '')}`,
        expectedType: name.includes('[]') ? 'array' : 'any',
        required: true,
      }));
    }
    if (template.suggestedOutputs) {
      newNode.plannedOutputs = template.suggestedOutputs.map((name, idx) => ({
        id: `output-${idx}-${name}`,
        name,
        description: `Output port for ${name}`,
        expectedType: 'any',
        required: false,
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

  /**
   * Handle selection of existing widget from WidgetSelector
   * Creates a PlannedNode pre-filled with the widget's ports
   */
  const handleSelectExistingWidget = useCallback((widget: SelectableWidget) => {
    // Create a new planned node from the selected widget
    const existingPlanned = Array.from(session.plannedNodes.nodes.values())
      .filter(p => !p.parentId);
    const order = existingPlanned.length;

    const newNode = createPlannedNode(null, widget.name, order);
    newNode.description = widget.description || `Widget: ${widget.name}`;
    newNode.status = 'described';
    newNode.suggestedCategory = widget.category as any;

    // Add inputs from the widget
    newNode.plannedInputs = widget.inputs.map((input, idx) => ({
      id: `input-${idx}-${input.id}`,
      name: input.name,
      description: input.description || `Input: ${input.name}`,
      expectedType: input.type,
      required: true,
    }));

    // Add outputs from the widget
    newNode.plannedOutputs = widget.outputs.map((output, idx) => ({
      id: `output-${idx}-${output.id}`,
      name: output.name,
      description: output.description || `Output: ${output.name}`,
      expectedType: output.type,
      required: false,
    }));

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
    }, `Add widget: ${widget.name}`);

    // Close widget selector after selection
    setShowWidgetSelector(false);

    // Log the action
    const logEntry: LogEntry = {
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Added existing widget: ${widget.name} (${widget.source})`,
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

  // Get selected widget and manifest for testing panel
  const selectedWidget = useMemo(() => {
    if (!selectedWidgetId || !widgetsMap) return null;
    return widgetsMap.get(selectedWidgetId) || null;
  }, [selectedWidgetId, widgetsMap]);

  const selectedManifest = useMemo(() => {
    if (!selectedWidget) return null;
    // Check inline manifest first
    const inlineManifest = selectedWidget.metadata?.generatedContent?.manifest;
    if (inlineManifest && typeof inlineManifest === 'object') {
      return inlineManifest as WidgetManifest;
    }
    // Check registry manifests
    return registryManifestsRef.current.get(selectedWidget.widgetDefId) || null;
  }, [selectedWidget]);

  // Count ready-to-generate nodes
  const readyToGenerateCount = useMemo(() => {
    return Array.from(session.plannedNodes.nodes.values())
      .filter(node => node.status === 'described').length;
  }, [session.plannedNodes.nodes]);

  // =========================================================================
  // RENDER
  // =========================================================================

  // Calculate connection count for AI engagement
  const totalConnectionCount = useMemo(() => {
    return loadedPipelines.reduce((sum, p) => sum + p.connections.length, 0);
  }, [loadedPipelines]);

  return (
    <AIEngagementLayer
      widgetCount={widgetsMap?.size ?? 0}
      connectionCount={totalConnectionCount}
      hasSelection={Boolean(selectedWidgetId || selectedPlannedNode)}
      selectedWidgetName={selectedWidget?.name || selectedPlannedNode?.name}
      hasSuccessfulPipeline={hasSuccessfulPipeline}
      recentError={recentError}
      isUserActive={isUserActive}
      onAddTestWidget={handleAddTestWidget}
      onOpenGenerator={() => setShowTemplates(true)}
      onOpenTemplates={() => setShowPipelineTemplates(true)}
      onAutoConnect={() => {
        // Trigger AI auto-connect for selected widgets
        if (activePipeline && widgetsMap && widgetsMap.size >= 2) {
          toast.info('Select widgets to connect, then use the Pipeline Builder');
        }
      }}
      onExplainSelected={() => {
        // Toggle assistant panel if not visible
        if (!showAssistant) {
          setShowAssistant(true);
        }
        toast.info('Ask the AI Assistant to explain the selected widget!');
      }}
      onSuggestConnections={() => {
        if (!showAssistant) {
          setShowAssistant(true);
        }
        toast.info('The AI Assistant can suggest connections for your widgets!');
      }}
      onShowExamples={() => setShowTemplates(true)}
      onBuildFromWizard={handleBuildFromWizard}
      onRunExperiment={handleRunExperiment}
      engagementLevel={widgetsMap && widgetsMap.size > 5 ? 'comfortable' : widgetsMap && widgetsMap.size > 0 ? 'learning' : 'new'}
      disableCompanion={false}
      showTryThis={true}
      floatingPosition="bottom-right"
    >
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
        onMouseMove={markUserActive}
        onKeyDown={markUserActive}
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
        onToggleDemo={handleToggleDemo}
        demoEnabled={demoEnabled}
        demoStatus={demoStatus}
        demoLabel={demoPipeline?.name || DEMO_PIPELINE_NAME}
        demoError={demoError}
        onTogglePipelineLibrary={() => setShowPipelineLibrary(prev => !prev)}
        showPipelineLibrary={showPipelineLibrary}
        pipelineCount={loadedPipelines.length}
        activePipelineName={activePipeline?.name || null}
        onAddWidgetToPipeline={() => setShowPipelineWidgetSelector(true)}
        canAddWidgetToPipeline={Boolean(activePipeline)}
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
        onToggleWidgetSelector={() => setShowWidgetSelector(prev => !prev)}
        showWidgetSelector={showWidgetSelector}
        onOpenSettings={toggleShortcuts}
        onSavePipeline={handleSavePipeline}
        onLoadPipeline={handleLoadPipeline}
        plannedNodeCount={plannedCount}
        onToggleTesting={() => setShowTestingPanel(prev => !prev)}
        showTesting={showTestingPanel}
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
        {panelCollapsed.outliner ? (
          <CollapsedPanelTab
            title="Outliner"
            icon="list-tree"
            onExpand={toggleOutlinerCollapsed}
            position="left"
          />
        ) : (
          <div
            style={{
              width: panelSizes.outliner,
              minWidth: PANEL_CONSTRAINTS.outliner.min,
              maxWidth: PANEL_CONSTRAINTS.outliner.max,
              display: 'flex',
              flexDirection: 'column',
              background: theme.bg.secondary,
              transition: 'width 0.2s ease',
            }}
          >
            <CollapsiblePanelHeader
              title="Outliner"
              icon="list-tree"
              isCollapsed={panelCollapsed.outliner}
              onToggleCollapse={toggleOutlinerCollapsed}
              collapseDirection="left"
            />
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
        )}

        {/* Resize Handle - Outliner / Center */}
        {!panelCollapsed.outliner && (
          <ResizeHandle
            direction="horizontal"
            onResize={handleResizeOutliner}
          />
        )}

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
            {session.view === 'hierarchy' && (
              <NodeGraphView
                session={session}
                widgetsMap={widgetsMap}
                groupsMap={groupsMap}
                transformStore={transformStore}
                onSelectNode={(nodeId) => setSelectedNodes([nodeId])}
                onSelectNodes={(nodeIds) => setSelectedNodes(nodeIds)}
                selectedNodeIds={session.selectedNodeIds}
                onToggleExpand={toggleNodeExpanded}
                onNodePositionChange={handlePipelineNodePositionChange}
                onCreateConnection={handleCreatePipelineConnection}
                pipelines={activePipelines}
                connectionActivity={pipelineActivity}
                selectedConnectionId={selectedConnectionId}
                onSelectConnection={setSelectedConnectionId}
                onDeleteConnection={handleDeletePipelineConnection}
                onToggleConnectionEnabled={(id) => handleToggleConnectionEnabled(id)}
                onConnectionContextMenu={handleConnectionContextMenu}
                connectionValidation={connectionValidation}
                validateNewConnection={validateNewConnection}
                connectionSuggestions={connectionSuggestions}
              />
            )}
            {session.view === 'preview' && (
              <PreviewCanvas
                session={session}
                runtime={runtime}
                widgetsMap={widgetsMap}
                manifests={registryManifestsRef.current}
                pipelines={activePipelines}
                connectionActivity={pipelineActivity}
                demoActive={demoEnabled && demoStatus === 'ready'}
                demoStatus={demoStatus}
                demoLabel={demoPipeline?.name || DEMO_PIPELINE_NAME}
                onTriggerDemo={triggerDemoEvent}
                onSelectWidget={(nodeId) => setSelectedNodes([nodeId])}
                onSelectPlanned={selectPlannedNode}
                onToggleDebug={toggleDebugMode}
                onSeek={seekTimeline}
                onSkip={skipTimeline}
                onStep={stepTimeline}
                onClearTimeline={clearTimeline}
              />
            )}
            {session.view === 'canvas' && (
              <SimplifiedCanvasView
                pipeline={activePipeline}
                manifests={registryManifestsRef.current}
                nodeToWidgetDefId={nodeToWidgetDefId}
                selectedNodeIds={session.selectedNodeIds}
                onSelectNode={(nodeId, additive) => {
                  if (!nodeId) {
                    setSelectedNodes([]);
                  } else if (additive) {
                    setSelectedNodes([...Array.from(session.selectedNodeIds), nodeId]);
                  } else {
                    setSelectedNodes([nodeId]);
                  }
                }}
                onUpdateNodePosition={handlePipelineNodePositionChange}
                debugMode={session.debugMode}
                widgetsMap={widgetsMap}
              />
            )}
          </div>

          {/* Debug Console with Resize Handle */}
          {panelCollapsed.console ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: 28,
                background: theme.bg.secondary,
                borderTop: `1px solid ${theme.border}`,
                cursor: 'pointer',
              }}
              onClick={toggleConsoleCollapsed}
              title="Expand Debug Console"
            >
              <span style={{ fontSize: 10, color: theme.text.tertiary, marginRight: 6 }}>
                Debug Console
              </span>
              <SNIcon name="chevron-up" size={12} style={{ color: theme.text.tertiary }} />
            </div>
          ) : (
            <>
              {/* Resize Handle - Center / Console */}
              <ResizeHandle
                direction="vertical"
                onResize={handleResizeConsole}
              />
              <div
                style={{
                  height: panelSizes.console,
                  minHeight: PANEL_CONSTRAINTS.console.min,
                  maxHeight: PANEL_CONSTRAINTS.console.max,
                  background: theme.bg.secondary,
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'height 0.2s ease',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '4px 8px',
                    borderBottom: `1px solid ${theme.border}`,
                    background: theme.bg.tertiary,
                  }}
                >
                  <span style={{ fontSize: 11, fontWeight: 600, color: theme.text.secondary }}>
                    Debug Console
                  </span>
                  <button
                    onClick={toggleConsoleCollapsed}
                    title="Collapse Debug Console"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 18,
                      height: 18,
                      padding: 0,
                      background: 'transparent',
                      border: 'none',
                      borderRadius: 3,
                      cursor: 'pointer',
                      color: theme.text.tertiary,
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = theme.bg.secondary;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <SNIcon name="chevron-down" size={12} />
                  </button>
                </div>
                <div style={{ flex: 1, overflow: 'hidden' }}>
                  <DebugConsole
                    session={session}
                    logs={logs}
                    onClear={clearLogs}
                    onStartRecording={startRecording}
                    onStopRecording={stopRecording}
                    onPlay={playTimeline}
                    onPause={pauseTimeline}
                    onSeek={seekTimeline}
                    pipeline={activePipeline}
                    connectionValidation={connectionValidation}
                    selectedConnectionId={selectedConnectionId}
                    onSelectConnection={setSelectedConnectionId}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Resize Handle - Center / Inspector */}
        {!panelCollapsed.inspector && (
          <ResizeHandle
            direction="horizontal"
            onResize={handleResizeInspector}
          />
        )}

        {/* Right Panel - Inspector or Planned Node Editor */}
        {panelCollapsed.inspector ? (
          <CollapsedPanelTab
            title="Inspector"
            icon="settings"
            onExpand={toggleInspectorCollapsed}
            position="right"
          />
        ) : (
          <div
            style={{
              width: panelSizes.inspector,
              minWidth: PANEL_CONSTRAINTS.inspector.min,
              maxWidth: PANEL_CONSTRAINTS.inspector.max,
              display: 'flex',
              flexDirection: 'column',
              background: theme.bg.secondary,
              transition: 'width 0.2s ease',
            }}
          >
            <CollapsiblePanelHeader
              title="Inspector"
              icon="settings"
              isCollapsed={panelCollapsed.inspector}
              onToggleCollapse={toggleInspectorCollapsed}
              collapseDirection="right"
            />
            {selectedPlannedNode ? (
            <PlannedNodeEditor
              plannedNode={selectedPlannedNode}
              parentContext={parentContext}
              onUpdate={(updates) => updatePlannedNode(selectedPlannedNode.id, updates)}
              onGenerate={() => generatePlannedNode(selectedPlannedNode.id)}
              onRemove={() => removePlannedNode(selectedPlannedNode.id)}
              isGenerating={selectedPlannedNode.status === 'generating'}
            />
          ) : selectedConnection && activePipeline ? (
            <ConnectionPropertiesPanel
              connection={selectedConnection}
              pipeline={activePipeline}
              manifests={registryManifestsRef.current}
              nodeToWidgetDefId={nodeToWidgetDefId}
              validation={connectionValidation.get(selectedConnection.id)}
              onToggleEnabled={handleToggleConnectionEnabled}
              onDelete={(id) => {
                handleDeletePipelineConnection(id);
                setSelectedConnectionId(null);
              }}
              onClose={() => setSelectedConnectionId(null)}
            />
          ) : (
            <>
              {/* Connection Suggestions Panel */}
              {hasSuggestions && session.selectedNodeIds.size > 0 && (
                <div
                  style={{
                    background: theme.bg.secondary,
                    borderBottom: `1px solid ${theme.border}`,
                    maxHeight: 200,
                    overflow: 'auto',
                  }}
                >
                  <div
                    style={{
                      padding: '10px 12px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      borderBottom: `1px solid ${theme.border}`,
                      background: 'rgba(59, 130, 246, 0.1)',
                    }}
                  >
                    <span style={{ fontSize: 14 }}>🔗</span>
                    <span style={{ fontSize: 12, fontWeight: 600, color: theme.text.primary }}>
                      Connection Suggestions
                    </span>
                    <span
                      style={{
                        padding: '2px 8px',
                        background: theme.accent,
                        borderRadius: 10,
                        fontSize: 10,
                        fontWeight: 600,
                        color: 'white',
                      }}
                    >
                      {connectionSuggestions.length}
                    </span>
                  </div>
                  <div style={{ padding: 4 }}>
                    {connectionSuggestions.slice(0, 5).map(suggestion => (
                      <button
                        key={suggestion.id}
                        onClick={() => handleApplyConnectionSuggestion(suggestion)}
                        style={{
                          width: '100%',
                          padding: '8px 10px',
                          background: 'transparent',
                          border: 'none',
                          borderRadius: 6,
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          textAlign: 'left',
                          transition: 'background 0.1s',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.background = theme.bg.tertiary;
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.background = 'transparent';
                        }}
                      >
                        <span
                          style={{
                            fontSize: 11,
                            color: suggestion.direction === 'outgoing' ? '#10B981' : '#3B82F6',
                          }}
                        >
                          {suggestion.direction === 'outgoing' ? '→' : '←'}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 11, color: theme.text.primary, fontWeight: 500 }}>
                            {suggestion.sourcePort.name} → {suggestion.targetPort.name}
                          </div>
                          <div
                            style={{
                              fontSize: 10,
                              color: theme.text.tertiary,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {suggestion.direction === 'outgoing'
                              ? `→ ${suggestion.targetNodeName}`
                              : `← ${suggestion.sourceNodeName}`}
                          </div>
                        </div>
                        <span
                          style={{
                            padding: '2px 6px',
                            background: `${suggestion.compatibility > 0.7 ? '#10B981' : '#F59E0B'}20`,
                            borderRadius: 4,
                            fontSize: 9,
                            fontWeight: 600,
                            color: suggestion.compatibility > 0.7 ? '#10B981' : '#F59E0B',
                          }}
                        >
                          {Math.round(suggestion.compatibility * 100)}%
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <LabInspector
                session={session}
                widgetsMap={widgetsMap}
                selectedIds={session.selectedNodeIds}
                manifests={registryManifestsRef.current}
              />
            </>
          )}
          </div>
        )}

        {/* AI Assistant Panel */}
        {showAssistant && (
          <>
            {/* Resize Handle - Inspector / Assistant */}
            {!panelCollapsed.assistant && (
              <ResizeHandle
                direction="horizontal"
                onResize={handleResizeAssistant}
              />
            )}
            {panelCollapsed.assistant ? (
              <CollapsedPanelTab
                title="AI Assistant"
                icon="sparkles"
                onExpand={toggleAssistantCollapsed}
                position="right"
              />
            ) : (
              <div
                style={{
                  width: panelSizes.assistant,
                  minWidth: PANEL_CONSTRAINTS.assistant.min,
                  maxWidth: PANEL_CONSTRAINTS.assistant.max,
                  display: 'flex',
                  flexDirection: 'column',
                  transition: 'width 0.2s ease',
                }}
              >
                <CollapsiblePanelHeader
                  title="AI Assistant"
                  icon="sparkles"
                  isCollapsed={panelCollapsed.assistant}
                  onToggleCollapse={toggleAssistantCollapsed}
                  collapseDirection="right"
                />
                <AIAssistantPanel
                  session={session}
                  widgetsMap={widgetsMap}
                  selectedWidgetId={selectedWidgetId}
                  selectedPlannedNode={selectedPlannedNode}
                  onAddPlannedChild={addPlannedChild}
                  onGeneratePlannedNode={generatePlannedNode}
                  onUpdatePlannedNode={updatePlannedNode}
                  onGenerateAll={generateAllPlanned}
                  pipeline={activePipeline}
                  manifests={registryManifestsRef.current}
                  onApplyBlueprint={handleApplyBlueprint}
                  onSuggestWidget={handleSuggestWidget}
                />
              </div>
            )}
          </>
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

      {/* Widget Selector Modal */}
      {showWidgetSelector && (
        <WidgetSelector
          onSelectWidget={handleSelectExistingWidget}
          onClose={() => setShowWidgetSelector(false)}
          title="Add Widget to Plan"
          subtitle="Adds as a planned node"
        />
      )}

      {/* Pipeline Widget Selector Modal */}
      {showPipelineWidgetSelector && (
        <WidgetSelector
          onSelectWidget={handleAddWidgetToPipeline}
          onClose={() => setShowPipelineWidgetSelector(false)}
          title="Add Widget to Pipeline"
          subtitle={activePipeline ? `Active: ${activePipeline.name}` : 'Select an active pipeline first'}
          allowedSources={['canvas', 'registry', 'template']}
          registryWidgets={registryWidgets}
          requireTemplateDefinition
        />
      )}

      {/* Keyboard Shortcuts Panel */}
      <KeyboardShortcutsPanel
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />

      {/* Widget Testing Panel */}
      {showTestingPanel && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            right: 20,
            transform: 'translateY(-50%)',
            width: 420,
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
          <WidgetTestingPanel
            widget={selectedWidget}
            manifest={selectedManifest}
            onClose={() => setShowTestingPanel(false)}
          />
        </div>
      )}

      {/* Save Pipeline Dialog */}
      {showSavePipelineDialog && (
        <SavePipelineDialog
          session={session}
          onClose={() => setShowSavePipelineDialog(false)}
          onSaved={handlePipelineSaved}
        />
      )}

      {/* Pipeline Templates Panel */}
      {showPipelineTemplates && (
        <PipelineTemplatesPanel
          onClose={() => setShowPipelineTemplates(false)}
          onLoadTemplate={handleLoadPipelineTemplate}
        />
      )}

      {/* Pipeline Library Panel */}
      {showPipelineLibrary && (
        <PipelineLibraryPanel
          pipelines={availablePipelines}
          loadedPipelineIds={loadedPipelineIds}
          activePipelineId={activePipelineId}
          onAddPipeline={handleAddPipelineToLab}
          onRemovePipeline={handleRemovePipelineFromLab}
          onSetActivePipeline={handleSetActivePipeline}
          pipelinePresets={PIPELINE_PRESETS}
          onAddPreset={handleAddPresetToLab}
          onRefresh={refreshPipelineLibrary}
          onClose={() => setShowPipelineLibrary(false)}
          loadError={pipelineLoadError}
        />
      )}

      {/* Connection Context Menu */}
      {connectionContextMenu && activePipeline && (() => {
        const connection = activePipeline.connections.find(c => c.id === connectionContextMenu.connectionId);
        return connection ? (
          <ConnectionContextMenu
            connection={connection}
            pipeline={activePipeline}
            position={connectionContextMenu.position}
            onClose={closeConnectionContextMenu}
            onDelete={handleDeletePipelineConnection}
            onToggleEnabled={handleToggleConnectionEnabled}
          />
        ) : null;
      })()}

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
    </AIEngagementLayer>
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

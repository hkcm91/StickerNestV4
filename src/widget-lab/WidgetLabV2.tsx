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
 * This is the main orchestrator component that wires together
 * all the extracted hooks and components.
 *
 * @version 2.0.0
 */

import React, { useMemo, useCallback } from 'react';
import { RuntimeContext } from '../runtime/RuntimeContext';
import { useCanvasStore } from '../state/useCanvasStore';
import { useTransformStore } from '../state/useTransformStore';
import { theme } from './theme';
import type { WidgetInstance } from '../types/domain';
import type { WidgetManifest } from '../types/manifest';
import type { SelectableWidget } from '../types/widgetLabExtended';
import {
  generateTimelineEventId,
  createPlannedNode,
} from '../types/widgetLabExtended';

// Import extracted hooks
import { useWidgetLabState } from './hooks/useWidgetLabState';
import { usePipelineManagement } from './hooks/usePipelineManagement';
import { usePlannedNodes } from './hooks/usePlannedNodes';
import { useAIEngagement } from './hooks/useAIEngagement';
import { useWidgetLabTimeline } from './hooks/useWidgetLabTimeline';
import { useWidgetLabEffects } from './hooks/useWidgetLabEffects';
import { useConnectionValidation } from './hooks/useConnectionValidation';
import { useConnectionSuggestions, type ConnectionSuggestion as LabConnectionSuggestion } from './hooks/useConnectionSuggestions';
import { pipelineTemplateService } from '../services/pipelineTemplateService';
import type { WidgetTemplate } from './components/v2/WidgetTemplateLibrary';
import { resolveDefinitionId } from './utils/widgetLabUtils';
import { DEMO_PIPELINE_NAME } from './utils/widgetLabConstants';
import { PIPELINE_PRESETS } from '../presets/PipelinePresets';

// Import sub-components
import { LabHeader } from './components/v2/LabHeader';
import { WidgetLabLayout } from './components/v2/WidgetLabLayout';
import { WidgetLabModals } from './components/v2/WidgetLabModals';
import { WidgetLabStatusBar } from './components/v2/WidgetLabStatusBar';

// AI Engagement System
import { AIEngagementLayer } from './components/ai-engagement';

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
  initialCanvasId: _initialCanvasId,
}) => {
  // =========================================================================
  // CANVAS STORE INTEGRATION
  // =========================================================================

  const widgetsMap = useCanvasStore(state => state.widgets);
  const groupsMap = useCanvasStore(state => state.groups);
  const addWidget = useCanvasStore(state => state.addWidget);
  const removeWidget = useCanvasStore(state => state.removeWidget);

  const getChildren = useTransformStore(state => state.getChildren);
  const transformStore = useMemo(() => ({ getChildren }), [getChildren]);

  // =========================================================================
  // STATE HOOK
  // =========================================================================

  const stateHook = useWidgetLabState();
  const {
    session,
    setSession,
    canUndo,
    canRedo,
    undoSession,
    redoSession,
    clearHistory,
    pushSessionState,
    panelSizes,
    setPanelSizes,
    panelCollapsed,
    setPanelCollapsed,
    showAssistant,
    setShowAssistant,
    showTemplates,
    setShowTemplates,
    showWidgetSelector,
    setShowWidgetSelector,
    showPipelineWidgetSelector,
    setShowPipelineWidgetSelector,
    showShortcuts,
    setShowShortcuts,
    showTestingPanel,
    setShowTestingPanel,
    showSavePipelineDialog,
    setShowSavePipelineDialog,
    showPipelineTemplates,
    setShowPipelineTemplates,
    showPipelineLibrary,
    setShowPipelineLibrary,
    clipboardHook,
    fileInputRef,
    setView,
    toggleDebugMode,
    toggleAssistant,
    toggleTemplates,
    toggleShortcuts,
  } = stateHook;

  // =========================================================================
  // TIMELINE HOOK
  // =========================================================================

  const timelineHook = useWidgetLabTimeline({
    session,
    setSession,
  });
  const {
    logs,
    logsRef,
    setLogs,
    clearLogs,
    addLog,
    startRecording,
    stopRecording,
    playTimeline,
    pauseTimeline,
    seekTimeline,
    skipTimeline,
    stepTimeline,
    clearTimeline,
  } = timelineHook;

  // =========================================================================
  // PIPELINE MANAGEMENT HOOK
  // =========================================================================

  const pipelineHook = usePipelineManagement({
    runtime: {
      canvasId: runtime.canvasId,
      eventBus: runtime.eventBus,
    },
    widgetsMap,
    addWidget,
    removeWidget,
    addLog,
  });
  const {
    demoEnabled,
    demoStatus,
    demoError,
    demoPipeline,
    handleToggleDemo,
    triggerDemoEvent,
    availablePipelines,
    loadedPipelines,
    activePipelineId,
    activePipeline,
    activePipelines,
    loadedPipelineIds,
    pipelineLoadError,
    pipelineActivity,
    registryWidgets,
    registryManifestsRef,
    selectedConnectionId,
    setSelectedConnectionId,
    selectedConnection,
    connectionContextMenu,
    handleAddPipelineToLab,
    handleRemovePipelineFromLab,
    handleSetActivePipeline,
    handleAddPresetToLab,
    handleAddWidgetToPipeline,
    refreshPipelineLibrary,
    handleCreatePipelineConnection,
    handleDeletePipelineConnection,
    handleToggleConnectionEnabled,
    handleConnectionContextMenu,
    closeConnectionContextMenu,
    handlePipelineNodePositionChange,
    findPipelineNodeForWidget,
  } = pipelineHook;

  // =========================================================================
  // PLANNED NODES HOOK
  // =========================================================================

  const plannedNodesHook = usePlannedNodes({
    session,
    setSession,
    widgetsMap,
    addWidget,
    addLog,
    clipboardHook,
    runtime: { canvasId: runtime.canvasId },
    registryManifestsRef,
  });
  const {
    addPlannedChild,
    removePlannedNode,
    updatePlannedNode,
    selectPlannedNode,
    generatePlannedNode,
    generateAllPlanned,
    confirmPlannedNode,
    setSelectedNodes,
    toggleNodeExpanded,
    handleCopyPlannedNodes,
    handleCutPlannedNodes,
    handlePasteFromClipboard,
  } = plannedNodesHook;

  // =========================================================================
  // AI ENGAGEMENT HOOK
  // =========================================================================

  const aiEngagementHook = useAIEngagement({
    session,
    setSession,
    activePipeline,
    pipelineActivity,
    addLog,
  });
  const {
    isUserActive,
    hasSuccessfulPipeline,
    recentError,
    markUserActive,
    handleRunExperiment,
    handleBuildFromWizard,
    handleAddTestWidget,
    handleApplyBlueprint,
    handleSuggestWidget,
  } = aiEngagementHook;

  // =========================================================================
  // EFFECTS HOOK
  // =========================================================================

  const effectsHook = useWidgetLabEffects(
    {
      runtime: {
        canvasId: runtime.canvasId,
        eventBus: runtime.eventBus,
        globalState: runtime.globalState,
      },
      session,
      setSession,
      widgetsMap,
      logsRef,
      setLogs,
      addLog,
      handleUndo: () => {
        const result = undoSession();
        if (result) {
          addLog({
            id: generateTimelineEventId(),
            timestamp: Date.now(),
            severity: 'info',
            category: 'system',
            message: 'Session state restored (undo)',
          });
        }
      },
      handleRedo: () => {
        const result = redoSession();
        if (result) {
          addLog({
            id: generateTimelineEventId(),
            timestamp: Date.now(),
            severity: 'info',
            category: 'system',
            message: 'Session state restored (redo)',
          });
        }
      },
      canUndo,
      canRedo,
      clearHistory,
      pushSessionState,
      selectedConnectionId,
      handleDeletePipelineConnection,
      handleToggleConnectionEnabled,
      setSelectedConnectionId,
      hasClipboard: clipboardHook.hasClipboard,
      handleCopyPlannedNodes,
      handleCutPlannedNodes,
      handlePasteFromClipboard,
      fileInputRef,
    },
    { panelSizes, setPanelSizes, panelCollapsed, setPanelCollapsed }
  );
  const {
    systemStatus,
    handleResizeOutliner,
    handleResizeInspector,
    handleResizeConsole,
    handleResizeAssistant,
    toggleOutlinerCollapsed,
    toggleInspectorCollapsed,
    toggleConsoleCollapsed,
    toggleAssistantCollapsed,
    handleUndoWithLog,
    handleRedoWithLog,
    handleExportSession,
    handleImportSession,
    handleFileSelected,
  } = effectsHook;

  // =========================================================================
  // CONNECTION VALIDATION & SUGGESTIONS
  // =========================================================================

  const widgetDefIdMap = useMemo(() => {
    const map = new Map<string, string>();
    if (widgetsMap) {
      widgetsMap.forEach((widget, instanceId) => {
        map.set(instanceId, widget.widgetDefId || instanceId);
      });
    }
    if (activePipeline) {
      activePipeline.nodes.forEach(node => {
        if (node.widgetInstanceId) {
          map.set(node.widgetInstanceId, resolveDefinitionId(node));
        }
      });
    }
    return map;
  }, [widgetsMap, activePipeline]);

  const { connectionValidation, validateNewConnection } = useConnectionValidation(
    activePipeline,
    widgetDefIdMap,
    registryManifestsRef.current
  );

  const { nodeToWidgetDefId, widgetIdToPipelineNodeId } = useMemo(() => {
    const defIdMap = new Map<string, string>();
    const widgetToNodeMap = new Map<string, string>();

    if (activePipeline && widgetsMap) {
      activePipeline.nodes.forEach(node => {
        const defId = node.widgetDefId || (node.widgetInstanceId ? widgetsMap.get(node.widgetInstanceId)?.widgetDefId : '') || '';
        if (defId) defIdMap.set(node.id, defId);
        if (node.widgetInstanceId) widgetToNodeMap.set(node.widgetInstanceId, node.id);
      });
    }
    return { nodeToWidgetDefId: defIdMap, widgetIdToPipelineNodeId: widgetToNodeMap };
  }, [widgetsMap, activePipeline]);

  const { suggestions: connectionSuggestions, hasSuggestions } = useConnectionSuggestions(
    activePipeline,
    session.selectedNodeIds,
    registryManifestsRef.current,
    nodeToWidgetDefId,
    widgetIdToPipelineNodeId
  );

  const handleApplyConnectionSuggestion = useCallback((suggestion: LabConnectionSuggestion) => {
    handleCreatePipelineConnection(
      { nodeId: suggestion.sourceNodeId, portId: suggestion.sourcePort.name },
      { nodeId: suggestion.targetNodeId, portId: suggestion.targetPort.name }
    );
  }, [handleCreatePipelineConnection]);

  // =========================================================================
  // DERIVED STATE
  // =========================================================================

  const selectedPlannedNode = useMemo(() => {
    if (!session.plannedNodes.selectedPlannedId) return null;
    return session.plannedNodes.nodes.get(session.plannedNodes.selectedPlannedId) || null;
  }, [session.plannedNodes.selectedPlannedId, session.plannedNodes.nodes]);

  const parentContext = useMemo(() => {
    if (!selectedPlannedNode?.parentId) return undefined;
    const parentWidget = widgetsMap?.get(selectedPlannedNode.parentId);
    if (parentWidget) {
      return {
        id: parentWidget.id,
        name: parentWidget.name || parentWidget.widgetDefId?.split('/').pop() || 'Parent',
        type: parentWidget.widgetDefId || 'widget',
        outputs: ['state', 'events'],
      };
    }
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

  const plannedCount = session.plannedNodes.nodes.size;

  const isGenerating = useMemo(() => {
    for (const node of session.plannedNodes.nodes.values()) {
      if (node.status === 'generating') return true;
    }
    return false;
  }, [session.plannedNodes.nodes]);

  const selectedWidgetId = useMemo(() => {
    const ids = Array.from(session.selectedNodeIds);
    return ids.length === 1 ? ids[0] : null;
  }, [session.selectedNodeIds]);

  const selectedWidget = useMemo(() => {
    if (!selectedWidgetId || !widgetsMap) return null;
    return widgetsMap.get(selectedWidgetId) || null;
  }, [selectedWidgetId, widgetsMap]);

  const selectedManifest = useMemo(() => {
    if (!selectedWidget) return null;
    const inlineManifest = selectedWidget.metadata?.generatedContent?.manifest;
    if (inlineManifest && typeof inlineManifest === 'object') {
      return inlineManifest as WidgetManifest;
    }
    return registryManifestsRef.current.get(selectedWidget.widgetDefId) || null;
  }, [selectedWidget, registryManifestsRef]);

  const readyToGenerateCount = useMemo(() => {
    return Array.from(session.plannedNodes.nodes.values())
      .filter(node => node.status === 'described').length;
  }, [session.plannedNodes.nodes]);

  const canvasWidgetsMap = useMemo(() => {
    if (!widgetsMap) return null;
    const filtered = new Map<string, WidgetInstance>();
    widgetsMap.forEach((widget, id) => {
      if (widget.canvasId === runtime.canvasId) filtered.set(id, widget);
    });
    return filtered;
  }, [widgetsMap, runtime.canvasId]);

  const canvasSelectedWidgetIds = useMemo(() => {
    const selected = new Set<string>();
    if (!canvasWidgetsMap) return selected;

    session.selectedNodeIds.forEach((selectedId) => {
      if (canvasWidgetsMap.has(selectedId)) {
        selected.add(selectedId);
        return;
      }
      if (!activePipeline) return;
      const node = activePipeline.nodes.find((n) => n.id === selectedId);
      if (!node?.widgetInstanceId) return;
      if (canvasWidgetsMap.has(node.widgetInstanceId)) {
        selected.add(node.widgetInstanceId);
        return;
      }
      const matchedWidget = Array.from(canvasWidgetsMap.values()).find((widget) =>
        widget.id === node.widgetInstanceId ||
        widget.widgetDefId === node.widgetInstanceId ||
        (node.label ? widget.widgetDefId === node.label : false)
      );
      if (matchedWidget) selected.add(matchedWidget.id);
    });
    return selected;
  }, [session.selectedNodeIds, activePipeline, canvasWidgetsMap]);

  const totalConnectionCount = useMemo(() => {
    return loadedPipelines.reduce((sum, p) => sum + p.connections.length, 0);
  }, [loadedPipelines]);

  // =========================================================================
  // TEMPLATE & PIPELINE ACTIONS
  // =========================================================================

  const handleSavePipeline = useCallback(() => setShowSavePipelineDialog(true), [setShowSavePipelineDialog]);
  const handleLoadPipeline = useCallback(() => setShowPipelineTemplates(true), [setShowPipelineTemplates]);

  const handlePipelineSaved = useCallback((templateId: string) => {
    setShowSavePipelineDialog(false);
    const template = pipelineTemplateService.getTemplateById(templateId);
    addLog({
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Pipeline saved as template: ${template?.name || templateId}`,
    });
  }, [setShowSavePipelineDialog, addLog]);

  const handleLoadPipelineTemplate = useCallback((templateId: string) => {
    const result = pipelineTemplateService.loadTemplate(templateId);
    if (result.success && result.data) {
      const { nodes } = result.data;
      setSession(prev => ({
        ...prev,
        plannedNodes: {
          ...prev.plannedNodes,
          nodes: new Map([...prev.plannedNodes.nodes, ...nodes.map(n => [n.id, n] as const)]),
          selectedPlannedId: nodes.length > 0 ? nodes[0].id : null,
        },
        selectedNodeIds: new Set(),
      }), `Load pipeline template`);
      const template = pipelineTemplateService.getTemplateById(templateId);
      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Loaded pipeline template: ${template?.name || templateId} (${nodes.length} nodes)`,
      });
      setShowPipelineTemplates(false);
    } else {
      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'error',
        category: 'system',
        message: `Failed to load pipeline template: ${result.error}`,
      });
    }
  }, [setSession, addLog, setShowPipelineTemplates]);

  const handleTemplateSelect = useCallback((template: WidgetTemplate) => {
    const existingPlanned = Array.from(session.plannedNodes.nodes.values()).filter(p => !p.parentId);
    const newNode = createPlannedNode(null, template.name, existingPlanned.length);
    newNode.description = template.description;
    newNode.status = 'described';
    newNode.suggestedCategory = template.category as any;

    setSession(prev => {
      const nodes = new Map(prev.plannedNodes.nodes);
      nodes.set(newNode.id, newNode);
      return {
        ...prev,
        plannedNodes: { ...prev.plannedNodes, nodes, selectedPlannedId: newNode.id },
        selectedNodeIds: new Set(),
      };
    }, `Add template: ${template.name}`);
    setShowTemplates(false);
    addLog({
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Added template: ${template.name}`,
    });
  }, [session.plannedNodes.nodes, setSession, setShowTemplates, addLog]);

  const handleSelectExistingWidget = useCallback((widget: SelectableWidget) => {
    const existingPlanned = Array.from(session.plannedNodes.nodes.values()).filter(p => !p.parentId);
    const newNode = createPlannedNode(null, widget.name, existingPlanned.length);
    newNode.description = widget.description || `Widget: ${widget.name}`;
    newNode.status = 'described';
    newNode.suggestedCategory = widget.category as any;
    newNode.plannedInputs = widget.inputs.map((input, idx) => ({
      id: `input-${idx}-${input.id}`,
      name: input.name,
      description: input.description || `Input: ${input.name}`,
      expectedType: input.type,
      required: true,
    }));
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
        plannedNodes: { ...prev.plannedNodes, nodes, selectedPlannedId: newNode.id },
        selectedNodeIds: new Set(),
      };
    }, `Add widget: ${widget.name}`);
    setShowWidgetSelector(false);
    addLog({
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Added existing widget: ${widget.name} (${widget.source})`,
    });
  }, [session.plannedNodes.nodes, setSession, setShowWidgetSelector, addLog]);

  // =========================================================================
  // RENDER
  // =========================================================================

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
      onAutoConnect={() => {}}
      onExplainSelected={() => !showAssistant && setShowAssistant(true)}
      onSuggestConnections={() => !showAssistant && setShowAssistant(true)}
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
          position: 'relative',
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
        <input ref={fileInputRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleFileSelected} />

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
          onUndo={handleUndoWithLog}
          onRedo={handleRedoWithLog}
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

        <WidgetLabLayout
          session={session}
          runtime={runtime}
          widgetsMap={widgetsMap}
          canvasWidgetsMap={canvasWidgetsMap}
          groupsMap={groupsMap}
          transformStore={transformStore}
          manifests={registryManifestsRef.current}
          activePipelines={activePipelines}
          activePipeline={activePipeline}
          pipelineActivity={pipelineActivity}
          demoEnabled={demoEnabled}
          demoStatus={demoStatus}
          demoPipeline={demoPipeline}
          onTriggerDemo={triggerDemoEvent}
          panelSizes={panelSizes}
          panelCollapsed={panelCollapsed}
          showAssistant={showAssistant}
          onResizeOutliner={handleResizeOutliner}
          onResizeInspector={handleResizeInspector}
          onResizeConsole={handleResizeConsole}
          onResizeAssistant={handleResizeAssistant}
          toggleOutlinerCollapsed={toggleOutlinerCollapsed}
          toggleInspectorCollapsed={toggleInspectorCollapsed}
          toggleConsoleCollapsed={toggleConsoleCollapsed}
          toggleAssistantCollapsed={toggleAssistantCollapsed}
          systemStatus={systemStatus}
          selectedNodeIds={session.selectedNodeIds}
          canvasSelectedWidgetIds={canvasSelectedWidgetIds}
          selectedPlannedNode={selectedPlannedNode}
          parentContext={parentContext}
          selectedWidgetId={selectedWidgetId}
          selectedConnectionId={selectedConnectionId}
          selectedConnection={selectedConnection}
          connectionValidation={connectionValidation}
          validateNewConnection={validateNewConnection}
          connectionSuggestions={connectionSuggestions}
          hasSuggestions={hasSuggestions}
          nodeToWidgetDefId={nodeToWidgetDefId}
          logs={logs}
          onSelectNode={(nodeId) => setSelectedNodes([nodeId])}
          onSelectNodes={setSelectedNodes}
          onToggleExpand={toggleNodeExpanded}
          onAddPlannedChild={addPlannedChild}
          onRemovePlannedNode={removePlannedNode}
          onGeneratePlannedNode={generatePlannedNode}
          onConfirmPlannedNode={confirmPlannedNode}
          onSelectPlannedNode={selectPlannedNode}
          onUpdatePlannedNode={updatePlannedNode}
          onGenerateAllPlanned={generateAllPlanned}
          onNodePositionChange={handlePipelineNodePositionChange}
          onCreateConnection={handleCreatePipelineConnection}
          onSelectConnection={setSelectedConnectionId}
          onDeleteConnection={handleDeletePipelineConnection}
          onToggleConnectionEnabled={handleToggleConnectionEnabled}
          onConnectionContextMenu={handleConnectionContextMenu}
          onApplyConnectionSuggestion={handleApplyConnectionSuggestion}
          findPipelineNodeForWidget={findPipelineNodeForWidget}
          onClearLogs={clearLogs}
          onStartRecording={startRecording}
          onStopRecording={stopRecording}
          onPlay={playTimeline}
          onPause={pauseTimeline}
          onSeek={seekTimeline}
          onSkip={skipTimeline}
          onStep={stepTimeline}
          onClearTimeline={clearTimeline}
          onToggleDebug={toggleDebugMode}
          onApplyBlueprint={handleApplyBlueprint}
          onSuggestWidget={handleSuggestWidget}
        />

        <WidgetLabModals
          showTemplates={showTemplates}
          onCloseTemplates={() => setShowTemplates(false)}
          onSelectTemplate={handleTemplateSelect}
          showWidgetSelector={showWidgetSelector}
          onCloseWidgetSelector={() => setShowWidgetSelector(false)}
          onSelectExistingWidget={handleSelectExistingWidget}
          showPipelineWidgetSelector={showPipelineWidgetSelector}
          onClosePipelineWidgetSelector={() => setShowPipelineWidgetSelector(false)}
          onAddWidgetToPipeline={handleAddWidgetToPipeline}
          activePipeline={activePipeline}
          registryWidgets={registryWidgets}
          showShortcuts={showShortcuts}
          onCloseShortcuts={() => setShowShortcuts(false)}
          showTestingPanel={showTestingPanel}
          onCloseTestingPanel={() => setShowTestingPanel(false)}
          selectedWidget={selectedWidget}
          selectedManifest={selectedManifest}
          showSavePipelineDialog={showSavePipelineDialog}
          onCloseSavePipelineDialog={() => setShowSavePipelineDialog(false)}
          onPipelineSaved={handlePipelineSaved}
          session={session}
          showPipelineTemplates={showPipelineTemplates}
          onClosePipelineTemplates={() => setShowPipelineTemplates(false)}
          onLoadPipelineTemplate={handleLoadPipelineTemplate}
          showPipelineLibrary={showPipelineLibrary}
          onClosePipelineLibrary={() => setShowPipelineLibrary(false)}
          availablePipelines={availablePipelines}
          loadedPipelineIds={loadedPipelineIds}
          activePipelineId={activePipelineId}
          onAddPipeline={handleAddPipelineToLab}
          onRemovePipeline={handleRemovePipelineFromLab}
          onSetActivePipeline={handleSetActivePipeline}
          pipelinePresets={PIPELINE_PRESETS}
          onAddPreset={handleAddPresetToLab}
          onRefreshPipelineLibrary={refreshPipelineLibrary}
          pipelineLoadError={pipelineLoadError}
          connectionContextMenu={connectionContextMenu}
          onCloseConnectionContextMenu={closeConnectionContextMenu}
          onDeleteConnection={handleDeletePipelineConnection}
          onToggleConnectionEnabled={handleToggleConnectionEnabled}
        />

        <WidgetLabStatusBar
          widgetCount={widgetsMap?.size ?? 0}
          plannedCount={plannedCount}
          eventCount={logs.length}
          isRecording={session.timeline.recording}
          isGenerating={isGenerating}
          systemStatus={systemStatus}
        />
      </div>
    </AIEngagementLayer>
  );
};

export default WidgetLabV2;

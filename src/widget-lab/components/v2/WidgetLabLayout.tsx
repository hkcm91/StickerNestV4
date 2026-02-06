/**
 * WidgetLabLayout
 *
 * Main flex layout structure for Widget Lab with panel positioning.
 */

import React from 'react';
import { theme } from '../../theme';
import type {
  WidgetLabSession,
  PlannedNode,
  LogEntry,
} from '../../../types/widgetLabExtended';
import type { Pipeline, WidgetInstance } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';
import type { ConnectionSuggestion as LabConnectionSuggestion } from '../../hooks/useConnectionSuggestions';
import type { PipelineSuggestion } from '../../../ai/PipelineExplainerService';
import { DEMO_PIPELINE_NAME } from '../../utils/widgetLabConstants';
import type { DemoStatus } from '../../utils/widgetLabConstants';

// Import view components
import { NodeGraphView } from './NodeGraphView';
import { PreviewCanvas } from './PreviewCanvas';
import { LabPreviewCanvas } from './LabPreviewCanvas';

// Import panel components
import {
  OutlinerPanel,
  ConsolePanel,
  InspectorPanel,
  AssistantPanel,
} from './WidgetLabPanels';

export interface WidgetLabLayoutProps {
  // Session
  session: WidgetLabSession;
  runtime: {
    canvasId: string;
    eventBus: any;
  };

  // Widgets
  widgetsMap: Map<string, WidgetInstance> | null;
  canvasWidgetsMap: Map<string, WidgetInstance> | null;
  groupsMap: Map<string, any> | null;
  transformStore: { getChildren: (id: string) => string[] };
  manifests: Map<string, WidgetManifest>;

  // Pipelines
  activePipelines: Pipeline[];
  activePipeline: Pipeline | null;
  pipelineActivity: Map<string, number>;
  demoEnabled: boolean;
  demoStatus: DemoStatus;
  demoPipeline: Pipeline | null;
  onTriggerDemo: () => void;

  // Panel state
  panelSizes: {
    outliner: number;
    inspector: number;
    console: number;
    assistant: number;
  };
  panelCollapsed: {
    outliner: boolean;
    inspector: boolean;
    console: boolean;
    assistant: boolean;
  };
  showAssistant: boolean;

  // Panel handlers
  onResizeOutliner: (delta: number) => void;
  onResizeInspector: (delta: number) => void;
  onResizeConsole: (delta: number) => void;
  onResizeAssistant: (delta: number) => void;
  toggleOutlinerCollapsed: () => void;
  toggleInspectorCollapsed: () => void;
  toggleConsoleCollapsed: () => void;
  toggleAssistantCollapsed: () => void;

  // System status
  systemStatus: any;

  // Selection
  selectedNodeIds: Set<string>;
  canvasSelectedWidgetIds: Set<string>;
  selectedPlannedNode: PlannedNode | null;
  parentContext?: {
    id: string;
    name: string;
    type: string;
    outputs: string[];
  };
  selectedWidgetId: string | null;

  // Connections
  selectedConnectionId: string | null;
  selectedConnection: any | null;
  connectionValidation: Map<string, any>;
  validateNewConnection: (from: any, to: any) => any;
  connectionSuggestions: LabConnectionSuggestion[];
  hasSuggestions: boolean;
  nodeToWidgetDefId: Map<string, string>;

  // Logs
  logs: LogEntry[];

  // Node actions
  onSelectNode: (nodeId: string) => void;
  onSelectNodes: (nodeIds: string[]) => void;
  onToggleExpand: (nodeId: string) => void;
  onAddPlannedChild: (parentId: string | null) => void;
  onRemovePlannedNode: (nodeId: string) => void;
  onGeneratePlannedNode: (nodeId: string) => Promise<void>;
  onConfirmPlannedNode: (nodeId: string) => Promise<void>;
  onSelectPlannedNode: (nodeId: string) => void;
  onUpdatePlannedNode: (nodeId: string, updates: Partial<PlannedNode>) => void;
  onGenerateAllPlanned: () => Promise<void>;

  // Pipeline/connection actions
  onNodePositionChange: (widgetId: string, position: { x: number; y: number }) => void;
  onCreateConnection: (
    from: { nodeId: string; portId: string },
    to: { nodeId: string; portId: string }
  ) => void;
  onSelectConnection: (connectionId: string | null) => void;
  onDeleteConnection: (connectionId: string) => void;
  onToggleConnectionEnabled: (connectionId: string, enabled?: boolean) => void;
  onConnectionContextMenu: (
    connectionId: string,
    position: { x: number; y: number }
  ) => void;
  onApplyConnectionSuggestion: (suggestion: LabConnectionSuggestion) => void;
  findPipelineNodeForWidget: (pipeline: Pipeline, widgetId: string) => any;

  // Timeline actions
  onClearLogs: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (time: number) => void;
  onSkip: () => void;
  onStep: () => void;
  onClearTimeline: () => void;

  // Debug toggle
  onToggleDebug: () => void;

  // AI Assistant
  onApplyBlueprint: (suggestion: PipelineSuggestion) => Promise<void>;
  onSuggestWidget: (
    prompt: string,
    ports?: { inputs?: any[]; outputs?: any[] }
  ) => void;
}

export const WidgetLabLayout: React.FC<WidgetLabLayoutProps> = (props) => {
  const {
    session,
    runtime,
    widgetsMap,
    canvasWidgetsMap,
    groupsMap,
    transformStore,
    manifests,
    activePipelines,
    activePipeline,
    pipelineActivity,
    demoEnabled,
    demoStatus,
    demoPipeline,
    onTriggerDemo,
    panelSizes,
    panelCollapsed,
    showAssistant,
    onResizeOutliner,
    onResizeInspector,
    onResizeConsole,
    onResizeAssistant,
    toggleOutlinerCollapsed,
    toggleInspectorCollapsed,
    toggleConsoleCollapsed,
    toggleAssistantCollapsed,
    systemStatus,
    selectedNodeIds,
    canvasSelectedWidgetIds,
    selectedPlannedNode,
    parentContext,
    selectedWidgetId,
    selectedConnectionId,
    selectedConnection,
    connectionValidation,
    validateNewConnection,
    connectionSuggestions,
    hasSuggestions,
    nodeToWidgetDefId,
    logs,
    onSelectNode,
    onSelectNodes,
    onToggleExpand,
    onAddPlannedChild,
    onRemovePlannedNode,
    onGeneratePlannedNode,
    onConfirmPlannedNode,
    onSelectPlannedNode,
    onUpdatePlannedNode,
    onGenerateAllPlanned,
    onNodePositionChange,
    onCreateConnection,
    onSelectConnection,
    onDeleteConnection,
    onToggleConnectionEnabled,
    onConnectionContextMenu,
    onApplyConnectionSuggestion,
    findPipelineNodeForWidget,
    onClearLogs,
    onStartRecording,
    onStopRecording,
    onPlay,
    onPause,
    onSeek,
    onSkip,
    onStep,
    onClearTimeline,
    onToggleDebug,
    onApplyBlueprint,
    onSuggestWidget,
  } = props;

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        overflow: 'hidden',
      }}
    >
      {/* Left Panel - Outliner */}
      <OutlinerPanel
        session={session}
        widgetsMap={widgetsMap}
        groupsMap={groupsMap}
        transformStore={transformStore}
        systemStatus={systemStatus}
        panelSize={panelSizes.outliner}
        isCollapsed={panelCollapsed.outliner}
        onToggleCollapsed={toggleOutlinerCollapsed}
        onResize={onResizeOutliner}
        onSelectNode={onSelectNode}
        onToggleExpand={onToggleExpand}
        onAddPlannedChild={onAddPlannedChild}
        onRemovePlannedNode={onRemovePlannedNode}
        onGeneratePlannedNode={onGeneratePlannedNode}
        onSelectPlannedNode={onSelectPlannedNode}
      />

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
              onSelectNode={onSelectNode}
              onSelectNodes={onSelectNodes}
              selectedNodeIds={selectedNodeIds}
              onToggleExpand={onToggleExpand}
              onSelectPlannedNode={onSelectPlannedNode}
              onAddPlannedChild={onAddPlannedChild}
              onGeneratePlannedNode={onGeneratePlannedNode}
              onConfirmPlannedNode={onConfirmPlannedNode}
              onNodePositionChange={onNodePositionChange}
              onCreateConnection={onCreateConnection}
              pipelines={activePipelines}
              connectionActivity={pipelineActivity}
              selectedConnectionId={selectedConnectionId}
              onSelectConnection={onSelectConnection}
              onDeleteConnection={onDeleteConnection}
              onToggleConnectionEnabled={onToggleConnectionEnabled}
              onConnectionContextMenu={onConnectionContextMenu}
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
              manifests={manifests}
              pipelines={activePipelines}
              connectionActivity={pipelineActivity}
              demoActive={demoEnabled && demoStatus === 'ready'}
              demoStatus={demoStatus}
              demoLabel={demoPipeline?.name || DEMO_PIPELINE_NAME}
              onTriggerDemo={onTriggerDemo}
              onSelectWidget={onSelectNode}
              onSelectPlanned={onSelectPlannedNode}
              onToggleDebug={onToggleDebug}
              onSeek={onSeek}
              onSkip={onSkip}
              onStep={onStep}
              onClearTimeline={onClearTimeline}
            />
          )}
          {session.view === 'canvas' && (
            <LabPreviewCanvas
              session={session}
              manifests={manifests}
              widgetsMap={canvasWidgetsMap}
              activePipeline={activePipeline}
              selectedNodeIds={canvasSelectedWidgetIds}
              isRunning={true}
              debugMode={session.debugMode}
              runtime={runtime}
              eventBus={runtime.eventBus}
              canvasId={runtime.canvasId}
              onSelectWidget={(widgetId) => {
                if (!widgetId) {
                  onSelectNodes([]);
                  return;
                }
                const pipelineNode = activePipeline
                  ? findPipelineNodeForWidget(activePipeline, widgetId)
                  : null;
                onSelectNodes([pipelineNode?.id || widgetId]);
              }}
              onWidgetMove={(widgetId, position) => {
                onNodePositionChange(widgetId, position);
              }}
            />
          )}
        </div>

        {/* Debug Console */}
        <ConsolePanel
          session={session}
          logs={logs}
          panelSize={panelSizes.console}
          isCollapsed={panelCollapsed.console}
          onToggleCollapsed={toggleConsoleCollapsed}
          onResize={onResizeConsole}
          onClear={onClearLogs}
          onStartRecording={onStartRecording}
          onStopRecording={onStopRecording}
          onPlay={onPlay}
          onPause={onPause}
          onSeek={onSeek}
          activePipeline={activePipeline}
          connectionValidation={connectionValidation}
          selectedConnectionId={selectedConnectionId}
          onSelectConnection={onSelectConnection}
        />
      </div>

      {/* Right Panel - Inspector */}
      <InspectorPanel
        session={session}
        widgetsMap={widgetsMap}
        manifests={manifests}
        panelSize={panelSizes.inspector}
        isCollapsed={panelCollapsed.inspector}
        onToggleCollapsed={toggleInspectorCollapsed}
        onResize={onResizeInspector}
        selectedPlannedNode={selectedPlannedNode}
        parentContext={parentContext}
        onUpdatePlannedNode={(updates) => {
          if (selectedPlannedNode) {
            onUpdatePlannedNode(selectedPlannedNode.id, updates);
          }
        }}
        onGeneratePlannedNode={() => {
          if (selectedPlannedNode) {
            onGeneratePlannedNode(selectedPlannedNode.id);
          }
        }}
        onConfirmPlannedNode={() => {
          if (selectedPlannedNode) {
            onConfirmPlannedNode(selectedPlannedNode.id);
          }
        }}
        onRemovePlannedNode={() => {
          if (selectedPlannedNode) {
            onRemovePlannedNode(selectedPlannedNode.id);
          }
        }}
        selectedConnection={selectedConnection}
        activePipeline={activePipeline}
        nodeToWidgetDefId={nodeToWidgetDefId}
        connectionValidation={connectionValidation}
        onToggleConnectionEnabled={onToggleConnectionEnabled}
        onDeleteConnection={onDeleteConnection}
        onDeselectConnection={() => onSelectConnection(null)}
        hasSuggestions={hasSuggestions}
        connectionSuggestions={connectionSuggestions}
        onApplyConnectionSuggestion={onApplyConnectionSuggestion}
      />

      {/* AI Assistant Panel */}
      <AssistantPanel
        session={session}
        widgetsMap={widgetsMap}
        manifests={manifests}
        panelSize={panelSizes.assistant}
        isCollapsed={panelCollapsed.assistant}
        showAssistant={showAssistant}
        onToggleCollapsed={toggleAssistantCollapsed}
        onResize={onResizeAssistant}
        selectedWidgetId={selectedWidgetId}
        selectedPlannedNode={selectedPlannedNode}
        activePipeline={activePipeline}
        onAddPlannedChild={onAddPlannedChild}
        onGeneratePlannedNode={onGeneratePlannedNode}
        onUpdatePlannedNode={onUpdatePlannedNode}
        onGenerateAllPlanned={onGenerateAllPlanned}
        onApplyBlueprint={onApplyBlueprint}
        onSuggestWidget={onSuggestWidget}
      />
    </div>
  );
};

export default WidgetLabLayout;

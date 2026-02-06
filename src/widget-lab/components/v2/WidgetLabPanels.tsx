/**
 * WidgetLabPanels
 *
 * Panel components for Widget Lab including:
 * - OutlinerPanel
 * - InspectorPanel
 * - ConsolePanel
 * - AssistantPanel
 * - Connection suggestions panel
 */

import React from 'react';
import { theme } from '../../theme';
import { SNIcon } from '../../../shared-ui/SNIcon';
import type {
  WidgetLabSession,
  PlannedNode,
  LogEntry,
} from '../../../types/widgetLabExtended';
import type { Pipeline, WidgetInstance } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';
import type { ConnectionSuggestion as LabConnectionSuggestion } from '../../hooks/useConnectionSuggestions';
import type { PipelineSuggestion } from '../../../ai/PipelineExplainerService';
import { PANEL_CONSTRAINTS } from '../../utils/widgetLabConstants';

// Import panel components
import { LabOutliner } from './LabOutliner';
import { LabInspector } from './LabInspector';
import { DebugConsole } from './DebugConsole';
import { PlannedNodeEditor } from './PlannedNodeEditor';
import { AIAssistantPanel } from './AIAssistantPanel';
import { ConnectionPropertiesPanel } from './ConnectionPropertiesPanel';
import { ResizeHandle } from './ResizeHandle';
import {
  CollapsiblePanelHeader,
  CollapsedPanelTab,
} from './CollapsiblePanelHeader';

export interface SystemStatusState {
  eventBus: { status: any; stats: Record<string, any> };
  dataStore: { status: any; stats: Record<string, any> };
  runtime: { status: any; stats: Record<string, any> };
}

export interface PanelSizes {
  outliner: number;
  inspector: number;
  console: number;
  assistant: number;
}

export interface PanelCollapsedState {
  outliner: boolean;
  inspector: boolean;
  console: boolean;
  assistant: boolean;
}

export interface OutlinerPanelProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  groupsMap: Map<string, any> | null;
  transformStore: { getChildren: (id: string) => string[] };
  systemStatus: SystemStatusState;
  panelSize: number;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  onResize: (delta: number) => void;
  onSelectNode: (nodeId: string) => void;
  onToggleExpand: (nodeId: string) => void;
  onAddPlannedChild: (parentId: string | null) => void;
  onRemovePlannedNode: (nodeId: string) => void;
  onGeneratePlannedNode: (nodeId: string) => Promise<void>;
  onSelectPlannedNode: (nodeId: string) => void;
}

export const OutlinerPanel: React.FC<OutlinerPanelProps> = ({
  session,
  widgetsMap,
  groupsMap,
  transformStore,
  systemStatus,
  panelSize,
  isCollapsed,
  onToggleCollapsed,
  onResize,
  onSelectNode,
  onToggleExpand,
  onAddPlannedChild,
  onRemovePlannedNode,
  onGeneratePlannedNode,
  onSelectPlannedNode,
}) => {
  if (isCollapsed) {
    return (
      <CollapsedPanelTab
        title="Outliner"
        icon="list-tree"
        onExpand={onToggleCollapsed}
        position="left"
      />
    );
  }

  return (
    <>
      <div
        style={{
          width: panelSize,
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
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapsed}
          collapseDirection="left"
        />
        <LabOutliner
          session={session}
          widgetsMap={widgetsMap}
          groupsMap={groupsMap}
          transformStore={transformStore}
          onSelectNode={onSelectNode}
          onToggleExpand={onToggleExpand}
          onAddPlannedChild={onAddPlannedChild}
          onRemovePlannedNode={onRemovePlannedNode}
          onGeneratePlannedNode={onGeneratePlannedNode}
          onSelectPlannedNode={onSelectPlannedNode}
          systemStatus={systemStatus}
        />
      </div>
      <ResizeHandle direction="horizontal" onResize={onResize} />
    </>
  );
};

export interface ConsolePanelProps {
  session: WidgetLabSession;
  logs: LogEntry[];
  panelSize: number;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  onResize: (delta: number) => void;
  onClear: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onPlay: () => void;
  onPause: () => void;
  onSeek: (time: number) => void;
  activePipeline: Pipeline | null;
  connectionValidation: Map<string, any>;
  selectedConnectionId: string | null;
  onSelectConnection: (id: string | null) => void;
}

export const ConsolePanel: React.FC<ConsolePanelProps> = ({
  session,
  logs,
  panelSize,
  isCollapsed,
  onToggleCollapsed,
  onResize,
  onClear,
  onStartRecording,
  onStopRecording,
  onPlay,
  onPause,
  onSeek,
  activePipeline,
  connectionValidation,
  selectedConnectionId,
  onSelectConnection,
}) => {
  if (isCollapsed) {
    return (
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
        onClick={onToggleCollapsed}
        title="Expand Debug Console"
      >
        <span
          style={{ fontSize: 10, color: theme.text.tertiary, marginRight: 6 }}
        >
          Debug Console
        </span>
        <SNIcon name="chevron-up" size={12} style={{ color: theme.text.tertiary }} />
      </div>
    );
  }

  return (
    <>
      <ResizeHandle direction="vertical" onResize={onResize} />
      <div
        style={{
          height: panelSize,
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
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: theme.text.secondary,
            }}
          >
            Debug Console
          </span>
          <button
            onClick={onToggleCollapsed}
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
            onClear={onClear}
            onStartRecording={onStartRecording}
            onStopRecording={onStopRecording}
            onPlay={onPlay}
            onPause={onPause}
            onSeek={onSeek}
            pipeline={activePipeline}
            connectionValidation={connectionValidation}
            selectedConnectionId={selectedConnectionId}
            onSelectConnection={onSelectConnection}
          />
        </div>
      </div>
    </>
  );
};

export interface InspectorPanelProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  manifests: Map<string, WidgetManifest>;
  panelSize: number;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  onResize: (delta: number) => void;

  // Planned node editor
  selectedPlannedNode: PlannedNode | null;
  parentContext?: {
    id: string;
    name: string;
    type: string;
    outputs: string[];
  };
  onUpdatePlannedNode: (updates: Partial<PlannedNode>) => void;
  onGeneratePlannedNode: () => void;
  onConfirmPlannedNode: () => void;
  onRemovePlannedNode: () => void;

  // Connection properties
  selectedConnection: any | null;
  activePipeline: Pipeline | null;
  nodeToWidgetDefId: Map<string, string>;
  connectionValidation: Map<string, any>;
  onToggleConnectionEnabled: (id: string, enabled?: boolean) => void;
  onDeleteConnection: (id: string) => void;
  onDeselectConnection: () => void;

  // Connection suggestions
  hasSuggestions: boolean;
  connectionSuggestions: LabConnectionSuggestion[];
  onApplyConnectionSuggestion: (suggestion: LabConnectionSuggestion) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  session,
  widgetsMap,
  manifests,
  panelSize,
  isCollapsed,
  onToggleCollapsed,
  onResize,
  selectedPlannedNode,
  parentContext,
  onUpdatePlannedNode,
  onGeneratePlannedNode,
  onConfirmPlannedNode,
  onRemovePlannedNode,
  selectedConnection,
  activePipeline,
  nodeToWidgetDefId,
  connectionValidation,
  onToggleConnectionEnabled,
  onDeleteConnection,
  onDeselectConnection,
  hasSuggestions,
  connectionSuggestions,
  onApplyConnectionSuggestion,
}) => {
  if (isCollapsed) {
    return (
      <CollapsedPanelTab
        title="Inspector"
        icon="settings"
        onExpand={onToggleCollapsed}
        position="right"
      />
    );
  }

  return (
    <>
      <ResizeHandle direction="horizontal" onResize={onResize} />
      <div
        style={{
          width: panelSize,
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
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapsed}
          collapseDirection="right"
        />
        {selectedPlannedNode ? (
          <PlannedNodeEditor
            plannedNode={selectedPlannedNode}
            parentContext={parentContext}
            onUpdate={onUpdatePlannedNode}
            onGenerate={onGeneratePlannedNode}
            onConfirm={onConfirmPlannedNode}
            onRemove={onRemovePlannedNode}
            isGenerating={selectedPlannedNode.status === 'generating'}
          />
        ) : selectedConnection && activePipeline ? (
          <ConnectionPropertiesPanel
            connection={selectedConnection}
            pipeline={activePipeline}
            manifests={manifests}
            nodeToWidgetDefId={nodeToWidgetDefId}
            validation={connectionValidation.get(selectedConnection.id)}
            onToggleEnabled={onToggleConnectionEnabled}
            onDelete={(id) => {
              onDeleteConnection(id);
              onDeselectConnection();
            }}
            onClose={onDeselectConnection}
          />
        ) : (
          <>
            {/* Connection Suggestions Panel */}
            {hasSuggestions && session.selectedNodeIds.size > 0 && (
              <ConnectionSuggestionsPanel
                suggestions={connectionSuggestions}
                onApplySuggestion={onApplyConnectionSuggestion}
              />
            )}
            <LabInspector
              session={session}
              widgetsMap={widgetsMap}
              selectedIds={session.selectedNodeIds}
              manifests={manifests}
            />
          </>
        )}
      </div>
    </>
  );
};

interface ConnectionSuggestionsPanelProps {
  suggestions: LabConnectionSuggestion[];
  onApplySuggestion: (suggestion: LabConnectionSuggestion) => void;
}

const ConnectionSuggestionsPanel: React.FC<ConnectionSuggestionsPanelProps> = ({
  suggestions,
  onApplySuggestion,
}) => {
  return (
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
        <span
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: theme.text.primary,
          }}
        >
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
          {suggestions.length}
        </span>
      </div>
      <div style={{ padding: 4 }}>
        {suggestions.slice(0, 5).map((suggestion) => (
          <button
            key={suggestion.id}
            onClick={() => onApplySuggestion(suggestion)}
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
                color:
                  suggestion.direction === 'outgoing' ? '#10B981' : '#3B82F6',
              }}
            >
              {suggestion.direction === 'outgoing' ? '→' : '←'}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 11,
                  color: theme.text.primary,
                  fontWeight: 500,
                }}
              >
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
  );
};

export interface AssistantPanelProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  manifests: Map<string, WidgetManifest>;
  panelSize: number;
  isCollapsed: boolean;
  showAssistant: boolean;
  onToggleCollapsed: () => void;
  onResize: (delta: number) => void;
  selectedWidgetId: string | null;
  selectedPlannedNode: PlannedNode | null;
  activePipeline: Pipeline | null;
  onAddPlannedChild: (parentId: string | null) => void;
  onGeneratePlannedNode: (nodeId: string) => Promise<void>;
  onUpdatePlannedNode: (nodeId: string, updates: Partial<PlannedNode>) => void;
  onGenerateAllPlanned: () => Promise<void>;
  onApplyBlueprint: (suggestion: PipelineSuggestion) => Promise<void>;
  onSuggestWidget: (
    prompt: string,
    ports?: { inputs?: any[]; outputs?: any[] }
  ) => void;
}

export const AssistantPanel: React.FC<AssistantPanelProps> = ({
  session,
  widgetsMap,
  manifests,
  panelSize,
  isCollapsed,
  showAssistant,
  onToggleCollapsed,
  onResize,
  selectedWidgetId,
  selectedPlannedNode,
  activePipeline,
  onAddPlannedChild,
  onGeneratePlannedNode,
  onUpdatePlannedNode,
  onGenerateAllPlanned,
  onApplyBlueprint,
  onSuggestWidget,
}) => {
  if (!showAssistant) return null;

  if (isCollapsed) {
    return (
      <CollapsedPanelTab
        title="AI Assistant"
        icon="sparkles"
        onExpand={onToggleCollapsed}
        position="right"
      />
    );
  }

  return (
    <>
      <ResizeHandle direction="horizontal" onResize={onResize} />
      <div
        style={{
          width: panelSize,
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
          isCollapsed={isCollapsed}
          onToggleCollapse={onToggleCollapsed}
          collapseDirection="right"
        />
        <AIAssistantPanel
          session={session}
          widgetsMap={widgetsMap}
          selectedWidgetId={selectedWidgetId}
          selectedPlannedNode={selectedPlannedNode}
          onAddPlannedChild={onAddPlannedChild}
          onGeneratePlannedNode={onGeneratePlannedNode}
          onUpdatePlannedNode={onUpdatePlannedNode}
          onGenerateAll={onGenerateAllPlanned}
          pipeline={activePipeline}
          manifests={manifests}
          onApplyBlueprint={onApplyBlueprint}
          onSuggestWidget={onSuggestWidget}
        />
      </div>
    </>
  );
};

export default {
  OutlinerPanel,
  ConsolePanel,
  InspectorPanel,
  AssistantPanel,
};

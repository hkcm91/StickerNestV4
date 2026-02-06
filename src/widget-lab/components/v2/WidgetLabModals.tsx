/**
 * WidgetLabModals
 *
 * Modal dialogs for Widget Lab including:
 * - Template library modal
 * - Widget selector modals
 * - Keyboard shortcuts panel
 * - Testing panel wrapper
 * - Pipeline dialogs
 */

import React from 'react';
import { theme } from '../../theme';
import type { WidgetLabSession, SelectableWidget } from '../../../types/widgetLabExtended';
import type { Pipeline, WidgetInstance } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';
import type { WidgetTemplate } from './WidgetTemplateLibrary';
import type { PipelinePreset } from '../../../presets/PipelinePresets';

// Import modal components
import { WidgetTemplateLibrary } from './WidgetTemplateLibrary';
import { WidgetSelector } from './WidgetSelector';
import { KeyboardShortcutsPanel } from './KeyboardShortcutsPanel';
import { WidgetTestingPanel } from './testing';
import { SavePipelineDialog } from './SavePipelineDialog';
import { PipelineTemplatesPanel } from './PipelineTemplatesPanel';
import { PipelineLibraryPanel } from './PipelineLibraryPanel';
import { ConnectionContextMenu } from './ConnectionContextMenu';

export interface WidgetLabModalsProps {
  // Template library
  showTemplates: boolean;
  onCloseTemplates: () => void;
  onSelectTemplate: (template: WidgetTemplate) => void;

  // Widget selector (for planned nodes)
  showWidgetSelector: boolean;
  onCloseWidgetSelector: () => void;
  onSelectExistingWidget: (widget: SelectableWidget) => void;

  // Pipeline widget selector
  showPipelineWidgetSelector: boolean;
  onClosePipelineWidgetSelector: () => void;
  onAddWidgetToPipeline: (widget: SelectableWidget) => void;
  activePipeline: Pipeline | null;
  registryWidgets: SelectableWidget[];

  // Keyboard shortcuts
  showShortcuts: boolean;
  onCloseShortcuts: () => void;

  // Widget testing
  showTestingPanel: boolean;
  onCloseTestingPanel: () => void;
  selectedWidget: WidgetInstance | null;
  selectedManifest: WidgetManifest | null;

  // Save pipeline dialog
  showSavePipelineDialog: boolean;
  onCloseSavePipelineDialog: () => void;
  onPipelineSaved: (templateId: string) => void;
  session: WidgetLabSession;

  // Pipeline templates
  showPipelineTemplates: boolean;
  onClosePipelineTemplates: () => void;
  onLoadPipelineTemplate: (templateId: string) => void;

  // Pipeline library
  showPipelineLibrary: boolean;
  onClosePipelineLibrary: () => void;
  availablePipelines: Pipeline[];
  loadedPipelineIds: Set<string>;
  activePipelineId: string | null;
  onAddPipeline: (pipeline: Pipeline) => Promise<void>;
  onRemovePipeline: (pipelineId: string) => void;
  onSetActivePipeline: (pipelineId: string) => void;
  pipelinePresets: PipelinePreset[];
  onAddPreset: (preset: PipelinePreset) => Promise<void>;
  onRefreshPipelineLibrary: () => Promise<void>;
  pipelineLoadError: string | null;

  // Connection context menu
  connectionContextMenu: {
    connectionId: string;
    position: { x: number; y: number };
  } | null;
  onCloseConnectionContextMenu: () => void;
  onDeleteConnection: (connectionId: string) => void;
  onToggleConnectionEnabled: (connectionId: string, enabled?: boolean) => void;
}

export const WidgetLabModals: React.FC<WidgetLabModalsProps> = ({
  // Template library
  showTemplates,
  onCloseTemplates,
  onSelectTemplate,

  // Widget selector
  showWidgetSelector,
  onCloseWidgetSelector,
  onSelectExistingWidget,

  // Pipeline widget selector
  showPipelineWidgetSelector,
  onClosePipelineWidgetSelector,
  onAddWidgetToPipeline,
  activePipeline,
  registryWidgets,

  // Keyboard shortcuts
  showShortcuts,
  onCloseShortcuts,

  // Widget testing
  showTestingPanel,
  onCloseTestingPanel,
  selectedWidget,
  selectedManifest,

  // Save pipeline dialog
  showSavePipelineDialog,
  onCloseSavePipelineDialog,
  onPipelineSaved,
  session,

  // Pipeline templates
  showPipelineTemplates,
  onClosePipelineTemplates,
  onLoadPipelineTemplate,

  // Pipeline library
  showPipelineLibrary,
  onClosePipelineLibrary,
  availablePipelines,
  loadedPipelineIds,
  activePipelineId,
  onAddPipeline,
  onRemovePipeline,
  onSetActivePipeline,
  pipelinePresets,
  onAddPreset,
  onRefreshPipelineLibrary,
  pipelineLoadError,

  // Connection context menu
  connectionContextMenu,
  onCloseConnectionContextMenu,
  onDeleteConnection,
  onToggleConnectionEnabled,
}) => {
  return (
    <>
      {/* Modal Backdrop */}
      {showTemplates && (
        <div
          onClick={onCloseTemplates}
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
            onSelectTemplate={onSelectTemplate}
            onClose={onCloseTemplates}
          />
        </div>
      )}

      {/* Widget Selector Modal */}
      {showWidgetSelector && (
        <WidgetSelector
          onSelectWidget={onSelectExistingWidget}
          onClose={onCloseWidgetSelector}
          title="Add Widget to Plan"
          subtitle="Adds as a planned node"
        />
      )}

      {/* Pipeline Widget Selector Modal */}
      {showPipelineWidgetSelector && (
        <WidgetSelector
          onSelectWidget={onAddWidgetToPipeline}
          onClose={onClosePipelineWidgetSelector}
          title="Add Widget to Pipeline"
          subtitle={
            activePipeline
              ? `Active: ${activePipeline.name}`
              : 'Select an active pipeline first'
          }
          allowedSources={['canvas', 'registry', 'template']}
          registryWidgets={registryWidgets}
          requireTemplateDefinition
        />
      )}

      {/* Keyboard Shortcuts Panel */}
      <KeyboardShortcutsPanel isOpen={showShortcuts} onClose={onCloseShortcuts} />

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
            onClose={onCloseTestingPanel}
          />
        </div>
      )}

      {/* Save Pipeline Dialog */}
      {showSavePipelineDialog && (
        <SavePipelineDialog
          session={session}
          onClose={onCloseSavePipelineDialog}
          onSaved={onPipelineSaved}
        />
      )}

      {/* Pipeline Templates Panel */}
      {showPipelineTemplates && (
        <PipelineTemplatesPanel
          onClose={onClosePipelineTemplates}
          onLoadTemplate={onLoadPipelineTemplate}
        />
      )}

      {/* Pipeline Library Panel */}
      {showPipelineLibrary && (
        <PipelineLibraryPanel
          pipelines={availablePipelines}
          loadedPipelineIds={loadedPipelineIds}
          activePipelineId={activePipelineId}
          onAddPipeline={onAddPipeline}
          onRemovePipeline={onRemovePipeline}
          onSetActivePipeline={onSetActivePipeline}
          pipelinePresets={pipelinePresets}
          onAddPreset={onAddPreset}
          onRefresh={onRefreshPipelineLibrary}
          onClose={onClosePipelineLibrary}
          loadError={pipelineLoadError}
        />
      )}

      {/* Connection Context Menu */}
      {connectionContextMenu && activePipeline && (() => {
        const connection = activePipeline.connections.find(
          (c) => c.id === connectionContextMenu.connectionId
        );
        return connection ? (
          <ConnectionContextMenu
            connection={connection}
            pipeline={activePipeline}
            position={connectionContextMenu.position}
            onClose={onCloseConnectionContextMenu}
            onDelete={onDeleteConnection}
            onToggleEnabled={onToggleConnectionEnabled}
          />
        ) : null;
      })()}
    </>
  );
};

export default WidgetLabModals;

/**
 * StickerNest Widget Lab - Header Component
 *
 * Contains view mode toggle, debug mode toggle, and session controls.
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, LabViewMode } from '../../../types/widgetLabExtended';

export interface LabHeaderProps {
  session: WidgetLabSession;
  onViewChange: (view: LabViewMode) => void;
  onToggleDebug: () => void;
  onSwitchToCanvas?: () => void;
  onToggleAssistant?: () => void;
  showAssistant?: boolean;
  onGenerateAll?: () => void;
  readyToGenerateCount?: number;
  // History (undo/redo)
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  // Export/Import
  onExportSession?: () => void;
  onImportSession?: () => void;
  // Template Library
  onToggleTemplates?: () => void;
  showTemplates?: boolean;
  // Widget Selector
  onToggleWidgetSelector?: () => void;
  showWidgetSelector?: boolean;
  // Settings
  onOpenSettings?: () => void;
  // Pipeline Templates
  onSavePipeline?: () => void;
  onLoadPipeline?: () => void;
  plannedNodeCount?: number;
  // Pipeline Library
  onTogglePipelineLibrary?: () => void;
  showPipelineLibrary?: boolean;
  pipelineCount?: number;
  activePipelineName?: string | null;
  onAddWidgetToPipeline?: () => void;
  canAddWidgetToPipeline?: boolean;
  // Demo Pipeline
  onToggleDemo?: () => void;
  demoEnabled?: boolean;
  demoStatus?: 'idle' | 'loading' | 'ready' | 'error';
  demoLabel?: string;
  demoError?: string | null;
  // Testing Panel
  onToggleTesting?: () => void;
  showTesting?: boolean;
}

export const LabHeader: React.FC<LabHeaderProps> = ({
  session,
  onViewChange,
  onToggleDebug,
  onSwitchToCanvas,
  onToggleAssistant,
  showAssistant = true,
  onGenerateAll,
  readyToGenerateCount = 0,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onExportSession,
  onImportSession,
  onToggleTemplates,
  showTemplates = false,
  onToggleWidgetSelector,
  showWidgetSelector = false,
  onOpenSettings,
  onSavePipeline,
  onLoadPipeline,
  plannedNodeCount = 0,
  onTogglePipelineLibrary,
  showPipelineLibrary = false,
  pipelineCount = 0,
  activePipelineName,
  onAddWidgetToPipeline,
  canAddWidgetToPipeline = false,
  onToggleDemo,
  demoEnabled = false,
  demoStatus = 'idle',
  demoLabel,
  demoError,
  onToggleTesting,
  showTesting = false,
}) => {
  const demoIsActive = demoEnabled && demoStatus === 'ready';
  const demoIsLoading = demoStatus === 'loading';
  const demoHasError = demoStatus === 'error';

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
        background: theme.bg.secondary,
      }}
    >
      {/* Left - Title and Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <img
            src="/stickernest-logo.svg"
            alt="StickerNest"
            style={{ width: 28, height: 28 }}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
          <h1 style={{
            margin: 0,
            fontSize: 18,
            fontWeight: 600,
            color: theme.text.primary,
          }}>
            Widget Lab
          </h1>
        </div>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          color: theme.text.tertiary,
          fontSize: 13,
        }}>
          <span>Hierarchy:</span>
          <span style={{ color: theme.text.secondary }}>
            Canvas
          </span>
          <SNIcon name="chevronRight" size="xs" />
          <span style={{ color: theme.text.primary }}>
            {session.name}
          </span>
        </div>
      </div>

      {/* Center - View Mode Toggle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          padding: 3,
          background: theme.bg.tertiary,
          borderRadius: 8,
        }}
      >
        <ViewToggleButton
          icon="git-branch"
          label="Hierarchy"
          active={session.view === 'hierarchy'}
          onClick={() => onViewChange('hierarchy')}
        />
        <ViewToggleButton
          icon="play"
          label="Runtime"
          active={session.view === 'preview'}
          onClick={() => onViewChange('preview')}
        />
        <ViewToggleButton
          icon="layout"
          label="Canvas"
          active={session.view === 'canvas'}
          onClick={() => onViewChange('canvas')}
        />
      </div>

      {/* Right - Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* Undo/Redo Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button
            onClick={onUndo}
            disabled={!canUndo}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              background: 'transparent',
              border: `1px solid ${theme.border}`,
              borderRadius: '6px 0 0 6px',
              color: canUndo ? theme.text.secondary : theme.text.tertiary,
              cursor: canUndo ? 'pointer' : 'not-allowed',
              opacity: canUndo ? 1 : 0.5,
            }}
            title="Undo (Cmd+Z)"
          >
            <SNIcon name="undo" size="sm" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              background: 'transparent',
              border: `1px solid ${theme.border}`,
              borderLeft: 'none',
              borderRadius: '0 6px 6px 0',
              color: canRedo ? theme.text.secondary : theme.text.tertiary,
              cursor: canRedo ? 'pointer' : 'not-allowed',
              opacity: canRedo ? 1 : 0.5,
            }}
            title="Redo (Cmd+Shift+Z)"
          >
            <SNIcon name="redo" size="sm" />
          </button>
        </div>

        {/* Separator */}
        <div style={{ width: 1, height: 20, background: theme.border }} />

        {/* Export/Import Session Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <button
            onClick={onImportSession}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              background: 'transparent',
              border: `1px solid ${theme.border}`,
              borderRadius: '6px 0 0 6px',
              color: theme.text.secondary,
              cursor: 'pointer',
            }}
            title="Import Session"
          >
            <SNIcon name="upload" size="sm" />
          </button>
          <button
            onClick={onExportSession}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              background: 'transparent',
              border: `1px solid ${theme.border}`,
              borderLeft: 'none',
              borderRadius: '0 6px 6px 0',
              color: theme.text.secondary,
              cursor: 'pointer',
            }}
            title="Export Session"
          >
            <SNIcon name="download" size="sm" />
          </button>
        </div>

        {/* Pipeline Template Buttons */}
        {(onSavePipeline || onLoadPipeline) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {onSavePipeline && (
              <button
                onClick={onSavePipeline}
                disabled={plannedNodeCount === 0}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  background: plannedNodeCount > 0
                    ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.15) 100%)'
                    : 'transparent',
                  border: `1px solid ${plannedNodeCount > 0 ? '#10B981' : theme.border}`,
                  borderRadius: onLoadPipeline ? '6px 0 0 6px' : 6,
                  color: plannedNodeCount > 0 ? '#10B981' : theme.text.tertiary,
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: plannedNodeCount > 0 ? 'pointer' : 'not-allowed',
                  opacity: plannedNodeCount > 0 ? 1 : 0.6,
                  transition: 'all 0.15s',
                }}
                title={plannedNodeCount > 0 ? `Save ${plannedNodeCount} node(s) as pipeline template` : 'Add planned nodes to save'}
              >
                <SNIcon name="save" size="sm" />
                Save
              </button>
            )}
            {onLoadPipeline && (
              <button
                onClick={onLoadPipeline}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  background: 'transparent',
                  border: `1px solid ${theme.border}`,
                  borderLeft: onSavePipeline ? 'none' : undefined,
                  borderRadius: onSavePipeline ? '0 6px 6px 0' : 6,
                  color: theme.text.secondary,
                  fontSize: 12,
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                title="Load saved pipeline template"
              >
                <SNIcon name="layers" size="sm" />
                Load
              </button>
            )}
          </div>
        )}

        {/* Demo Pipeline Toggle */}
        {onToggleDemo && (
          <button
            onClick={onToggleDemo}
            disabled={demoIsLoading}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: demoHasError
                ? 'rgba(239, 68, 68, 0.12)'
                : demoIsActive
                  ? 'rgba(34, 197, 94, 0.12)'
                  : 'transparent',
              border: `1px solid ${demoHasError ? theme.error : demoIsActive ? theme.success : theme.border}`,
              borderRadius: 6,
              color: demoHasError ? theme.error : demoIsActive ? theme.success : theme.text.secondary,
              fontSize: 12,
              fontWeight: 500,
              cursor: demoIsLoading ? 'not-allowed' : 'pointer',
              opacity: demoIsLoading ? 0.7 : 1,
              transition: 'all 0.15s',
            }}
            title={
              demoHasError
                ? `Demo pipeline error${demoError ? `: ${demoError}` : ''}`
                : demoLabel
                  ? `Demo pipeline: ${demoLabel}`
                  : 'Demo pipeline'
            }
          >
            <SNIcon name="activity" size="sm" />
            {demoIsLoading ? 'Demo Loading' : demoIsActive ? 'Demo On' : 'Demo Off'}
          </button>
        )}

        {/* Template Library Button */}
        {onToggleTemplates && (
          <button
            onClick={onToggleTemplates}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: showTemplates
                ? 'linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(99, 102, 241, 0.15) 100%)'
                : 'transparent',
              border: `1px solid ${showTemplates ? '#3B82F6' : theme.border}`,
              borderRadius: 6,
              color: showTemplates ? '#3B82F6' : theme.text.secondary,
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name="grid" size="sm" />
            Templates
          </button>
        )}

        {/* Pipeline Library Button */}
        {onTogglePipelineLibrary && (
          <button
            onClick={onTogglePipelineLibrary}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: showPipelineLibrary
                ? 'linear-gradient(135deg, rgba(20, 184, 166, 0.2) 0%, rgba(13, 148, 136, 0.2) 100%)'
                : 'transparent',
              border: `1px solid ${showPipelineLibrary ? '#14B8A6' : theme.border}`,
              borderRadius: 6,
              color: showPipelineLibrary ? '#14B8A6' : theme.text.secondary,
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
            title={activePipelineName ? `Active pipeline: ${activePipelineName}` : 'Browse existing pipelines'}
          >
            <SNIcon name="link" size="sm" />
            Pipelines
            {pipelineCount > 0 && (
              <span style={{
                marginLeft: 4,
                fontSize: 10,
                padding: '1px 6px',
                background: theme.bg.tertiary,
                borderRadius: 999,
                color: theme.text.secondary,
              }}>
                {pipelineCount}
              </span>
            )}
          </button>
        )}

        {/* Add Widget to Pipeline */}
        {onAddWidgetToPipeline && canAddWidgetToPipeline && (
          <button
            onClick={onAddWidgetToPipeline}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: 'rgba(20, 184, 166, 0.12)',
              border: `1px solid #14B8A6`,
              borderRadius: 6,
              color: '#14B8A6',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
            title={activePipelineName ? `Add widget to ${activePipelineName}` : 'Add widget to active pipeline'}
          >
            <SNIcon name="plusCircle" size="sm" />
            Add to Pipeline
          </button>
        )}

        {/* Widget Selector Button */}
        {onToggleWidgetSelector && (
          <button
            onClick={onToggleWidgetSelector}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: showWidgetSelector
                ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.15) 0%, rgba(5, 150, 105, 0.15) 100%)'
                : 'transparent',
              border: `1px solid ${showWidgetSelector ? '#10B981' : theme.border}`,
              borderRadius: 6,
              color: showWidgetSelector ? '#10B981' : theme.text.secondary,
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name="plusCircle" size="sm" />
            Add Widget
          </button>
        )}

        {/* Separator */}
        <div style={{ width: 1, height: 20, background: theme.border }} />

        {/* Generate All Button */}
        {readyToGenerateCount > 0 && onGenerateAll && (
          <button
            onClick={onGenerateAll}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 14px',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              border: 'none',
              borderRadius: 6,
              color: '#fff',
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name="zap" size="sm" />
            Generate All ({readyToGenerateCount})
          </button>
        )}

        {/* Debug Mode Toggle */}
        <button
          onClick={onToggleDebug}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            background: session.debugMode ? theme.accentPurpleMuted : 'transparent',
            border: `1px solid ${session.debugMode ? theme.accentPurple : theme.border}`,
            borderRadius: 6,
            color: session.debugMode ? theme.accentPurple : theme.text.secondary,
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
        >
          <SNIcon name="bug" size="sm" />
          Debug
        </button>

        {/* AI Assistant Toggle */}
        {onToggleAssistant && (
          <button
            onClick={onToggleAssistant}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: showAssistant ? 'linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(99, 102, 241, 0.15) 100%)' : 'transparent',
              border: `1px solid ${showAssistant ? theme.accentPurple : theme.border}`,
              borderRadius: 6,
              color: showAssistant ? theme.accentPurple : theme.text.secondary,
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name="sparkles" size="sm" />
            AI
          </button>
        )}

        {/* Testing Panel Toggle */}
        {onToggleTesting && (
          <button
            onClick={onToggleTesting}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 12px',
              background: showTesting ? 'linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, rgba(16, 185, 129, 0.15) 100%)' : 'transparent',
              border: `1px solid ${showTesting ? theme.success : theme.border}`,
              borderRadius: 6,
              color: showTesting ? theme.success : theme.text.secondary,
              fontSize: 12,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
            title="Widget Testing Panel"
          >
            <SNIcon name="shield" size="sm" />
            Test
          </button>
        )}

        {/* Settings */}
        <button
          onClick={onOpenSettings}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 32,
            height: 32,
            padding: 0,
            background: 'transparent',
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            color: theme.text.secondary,
            cursor: 'pointer',
          }}
          title="Settings"
        >
          <SNIcon name="settings" size="sm" />
        </button>

        {/* Back to Canvas */}
        {onSwitchToCanvas && (
          <button
            onClick={onSwitchToCanvas}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              background: 'transparent',
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              color: theme.text.secondary,
              cursor: 'pointer',
            }}
            title="Back to Canvas"
          >
            <SNIcon name="grid" size="sm" />
          </button>
        )}
      </div>
    </div>
  );
};

interface ViewToggleButtonProps {
  icon: string;
  label: string;
  active: boolean;
  onClick: () => void;
}

const ViewToggleButton: React.FC<ViewToggleButtonProps> = ({
  icon,
  label,
  active,
  onClick,
}) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 14px',
      background: active ? theme.accentPurple : 'transparent',
      border: 'none',
      borderRadius: 6,
      color: active ? 'white' : theme.text.tertiary,
      fontSize: 12,
      fontWeight: 500,
      cursor: 'pointer',
      transition: 'all 0.15s',
    }}
  >
    <SNIcon name={icon as any} size="sm" />
    {label}
  </button>
);

export default LabHeader;

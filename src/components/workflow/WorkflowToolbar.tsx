/**
 * StickerNest v2 - Workflow Toolbar
 *
 * Top toolbar for workflow editor with:
 * - Workflow name editing
 * - Save/Run/Stop controls
 * - Undo/Redo
 * - Settings
 */

import React, { useState, useRef, useEffect } from 'react';
import { useWorkflowStore } from '../../state/useWorkflowStore';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';

// ============================================================================
// Types
// ============================================================================

interface WorkflowToolbarProps {
  workflowName: string;
  isExecuting: boolean;
  onSave?: () => void;
  onClose?: () => void;
}

// ============================================================================
// Component
// ============================================================================

export const WorkflowToolbar: React.FC<WorkflowToolbarProps> = ({
  workflowName,
  isExecuting,
  onSave,
  onClose,
}) => {
  const [isEditingName, setIsEditingName] = useState(false);
  const [editName, setEditName] = useState(workflowName);
  const inputRef = useRef<HTMLInputElement>(null);

  // Store actions
  const updateWorkflowMeta = useWorkflowStore((s) => s.updateWorkflowMeta);
  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);
  const startExecution = useWorkflowStore((s) => s.startExecution);
  const cancelExecution = useWorkflowStore((s) => s.cancelExecution);
  const sidebarPanel = useWorkflowStore((s) => s.sidebarPanel);
  const setSidebarPanel = useWorkflowStore((s) => s.setSidebarPanel);
  const historyIndex = useWorkflowStore((s) => s.historyIndex);
  const historyLength = useWorkflowStore((s) => s.history.length);

  // Focus input when editing starts
  useEffect(() => {
    if (isEditingName && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditingName]);

  // Handle name save
  const handleNameSave = () => {
    if (editName.trim()) {
      updateWorkflowMeta({ name: editName.trim() });
    } else {
      setEditName(workflowName);
    }
    setIsEditingName(false);
  };

  // Handle run/stop
  const handleRunStop = () => {
    if (isExecuting) {
      cancelExecution();
    } else {
      startExecution('manual');
    }
  };

  return (
    <div
      className="workflow-toolbar"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 16px',
        background: 'var(--sn-bg-primary)',
        borderBottom: '1px solid var(--sn-border-primary)',
      }}
    >
      {/* Back/Close button */}
      <SNIconButton
        icon="arrow-left"
        variant="ghost"
        size="md"
        tooltip="Close workflow editor"
        onClick={onClose}
      />

      {/* Divider */}
      <div
        style={{
          width: 1,
          height: 24,
          background: 'var(--sn-border-primary)',
        }}
      />

      {/* Workflow icon */}
      <div
        style={{
          width: 32,
          height: 32,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--sn-accent-primary-20)',
          borderRadius: 'var(--sn-radius-md)',
          color: 'var(--sn-accent-primary)',
        }}
      >
        <SNIcon name="workflow" size="sm" />
      </div>

      {/* Workflow name */}
      {isEditingName ? (
        <input
          ref={inputRef}
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          onBlur={handleNameSave}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleNameSave();
            if (e.key === 'Escape') {
              setEditName(workflowName);
              setIsEditingName(false);
            }
          }}
          style={{
            flex: 1,
            maxWidth: 300,
            padding: '4px 8px',
            fontSize: 14,
            fontWeight: 600,
            background: 'var(--sn-bg-secondary)',
            border: '1px solid var(--sn-accent-primary)',
            borderRadius: 'var(--sn-radius-sm)',
            color: 'var(--sn-text-primary)',
            outline: 'none',
          }}
        />
      ) : (
        <button
          onClick={() => {
            setEditName(workflowName);
            setIsEditingName(true);
          }}
          style={{
            flex: 1,
            maxWidth: 300,
            padding: '4px 8px',
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--sn-text-primary)',
            background: 'transparent',
            border: '1px solid transparent',
            borderRadius: 'var(--sn-radius-sm)',
            cursor: 'text',
            textAlign: 'left',
            transition: 'border-color 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = 'var(--sn-border-secondary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = 'transparent';
          }}
        >
          {workflowName}
        </button>
      )}

      {/* Spacer */}
      <div style={{ flex: 1 }} />

      {/* Sidebar toggles */}
      <div
        style={{
          display: 'flex',
          gap: 2,
          padding: 2,
          background: 'var(--sn-bg-secondary)',
          borderRadius: 'var(--sn-radius-md)',
        }}
      >
        <SNIconButton
          icon="grid-2x2"
          variant={sidebarPanel === 'nodes' ? 'primary' : 'ghost'}
          size="sm"
          tooltip="Node library"
          onClick={() => setSidebarPanel(sidebarPanel === 'nodes' ? null : 'nodes')}
        />
        <SNIconButton
          icon="settings"
          variant={sidebarPanel === 'config' ? 'primary' : 'ghost'}
          size="sm"
          tooltip="Node configuration"
          onClick={() => setSidebarPanel(sidebarPanel === 'config' ? null : 'config')}
        />
        <SNIconButton
          icon="variable"
          variant={sidebarPanel === 'variables' ? 'primary' : 'ghost'}
          size="sm"
          tooltip="Variables"
          onClick={() => setSidebarPanel(sidebarPanel === 'variables' ? null : 'variables')}
        />
      </div>

      {/* Divider */}
      <div
        style={{
          width: 1,
          height: 24,
          background: 'var(--sn-border-primary)',
        }}
      />

      {/* Undo/Redo */}
      <SNIconButton
        icon="undo"
        variant="ghost"
        size="sm"
        tooltip="Undo (Ctrl+Z)"
        disabled={historyIndex <= 0}
        onClick={undo}
      />
      <SNIconButton
        icon="redo"
        variant="ghost"
        size="sm"
        tooltip="Redo (Ctrl+Shift+Z)"
        disabled={historyIndex >= historyLength - 1}
        onClick={redo}
      />

      {/* Divider */}
      <div
        style={{
          width: 1,
          height: 24,
          background: 'var(--sn-border-primary)',
        }}
      />

      {/* Run/Stop button */}
      <button
        onClick={handleRunStop}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 14px',
          background: isExecuting ? 'var(--sn-error)' : 'var(--sn-success)',
          color: '#fff',
          border: 'none',
          borderRadius: 'var(--sn-radius-md)',
          fontSize: 12,
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'opacity 0.15s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.opacity = '0.9';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.opacity = '1';
        }}
      >
        <SNIcon name={isExecuting ? 'square' : 'play'} size="sm" />
        {isExecuting ? 'Stop' : 'Run'}
      </button>

      {/* Save button */}
      <SNIconButton
        icon="save"
        variant="secondary"
        size="md"
        tooltip="Save workflow (Ctrl+S)"
        onClick={onSave}
      />
    </div>
  );
};

export default WorkflowToolbar;

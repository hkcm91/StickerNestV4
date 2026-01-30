/**
 * Draft Editor with History
 * Example integration of undo/redo with draft editing
 *
 * This component demonstrates how to integrate the useDraftHistory hook
 * with the existing draft editing flow in Widget Lab.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { theme } from '../theme';
import { useDraftHistory } from '../hooks/useDraftHistory';
import { UndoRedoControls } from './UndoRedoControls';
import type { DraftWidget } from '../../ai/DraftManager';
import type { WidgetCategory } from '../../types/widgetCategory';

export interface DraftEditorWithHistoryProps {
  /** The draft being edited */
  draft: DraftWidget | null;
  /** Callback when draft is saved */
  onSave?: (draft: DraftWidget) => void;
  /** Callback when draft changes */
  onChange?: (draft: DraftWidget) => void;
  /** Whether save is in progress */
  isSaving?: boolean;
}

/**
 * Draft Editor component with full undo/redo support
 *
 * Features:
 * - HTML editor with syntax highlighting placeholder
 * - Manifest field editors
 * - Undo/redo controls in header
 * - Live preview
 * - Keyboard shortcuts (Ctrl+Z, Ctrl+Y)
 */
export const DraftEditorWithHistory: React.FC<DraftEditorWithHistoryProps> = ({
  draft,
  onSave,
  onChange,
  isSaving = false,
}) => {
  const [activeTab, setActiveTab] = useState<'html' | 'manifest' | 'preview'>('html');

  // Initialize draft history
  const {
    snapshot,
    updateHtml,
    updateManifestField,
    undo,
    redo,
    canUndo,
    canRedo,
    clearHistory,
    history,
    getCurrentDraft,
    hasChanges,
  } = useDraftHistory(draft, {
    debounceMs: 500,
    maxHistory: 50,
    enableKeyboardShortcuts: true,
  });

  // Notify parent of changes
  useEffect(() => {
    if (onChange && hasChanges) {
      const currentDraft = getCurrentDraft();
      if (currentDraft) {
        onChange(currentDraft);
      }
    }
  }, [snapshot, hasChanges, onChange, getCurrentDraft]);

  // Handle save
  const handleSave = useCallback(() => {
    if (onSave && hasChanges) {
      const currentDraft = getCurrentDraft();
      if (currentDraft) {
        onSave(currentDraft);
      }
    }
  }, [onSave, hasChanges, getCurrentDraft]);

  if (!draft || !snapshot) {
    return (
      <div
        style={{
          padding: '40px',
          textAlign: 'center',
          color: theme.text.tertiary,
          fontSize: '14px',
        }}
      >
        Select a draft to edit
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: theme.bg.secondary,
        borderRadius: '8px',
        border: `1px solid ${theme.border}`,
        overflow: 'hidden',
      }}
    >
      {/* Header with title and controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: `1px solid ${theme.border}`,
          background: theme.bg.tertiary,
        }}
      >
        {/* Title */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span
            style={{
              fontSize: '14px',
              fontWeight: 500,
              color: theme.text.primary,
            }}
          >
            {snapshot.manifest.name}
          </span>
          {hasChanges && (
            <span
              style={{
                fontSize: '10px',
                color: theme.warning,
                padding: '2px 6px',
                background: 'rgba(245, 158, 11, 0.1)',
                borderRadius: '4px',
              }}
            >
              Modified
            </span>
          )}
        </div>

        {/* Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <UndoRedoControls
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={undo}
            onRedo={redo}
            undoCount={history.past}
            redoCount={history.future}
            recentActions={history.recentActions}
            hasChanges={hasChanges}
            onClearHistory={clearHistory}
          />

          <button
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
            style={{
              padding: '6px 14px',
              background: hasChanges ? theme.success : theme.bg.secondary,
              border: 'none',
              borderRadius: '4px',
              color: hasChanges ? 'white' : theme.text.tertiary,
              fontSize: '12px',
              fontWeight: 500,
              cursor: hasChanges && !isSaving ? 'pointer' : 'not-allowed',
              opacity: hasChanges ? 1 : 0.5,
              transition: 'all 0.15s ease',
            }}
          >
            {isSaving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div
        style={{
          display: 'flex',
          gap: '2px',
          padding: '8px 16px',
          borderBottom: `1px solid ${theme.border}`,
        }}
      >
        {(['html', 'manifest', 'preview'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '6px 14px',
              background: activeTab === tab ? theme.accent : 'transparent',
              border: 'none',
              borderRadius: '4px',
              color: activeTab === tab ? 'white' : theme.text.secondary,
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              textTransform: 'capitalize',
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div style={{ flex: 1, overflow: 'auto', padding: '16px' }}>
        {/* HTML Editor */}
        {activeTab === 'html' && (
          <div style={{ height: '100%' }}>
            <textarea
              value={snapshot.html}
              onChange={e => updateHtml(e.target.value)}
              placeholder="Enter HTML content..."
              style={{
                width: '100%',
                height: '100%',
                minHeight: '300px',
                padding: '12px',
                background: theme.bg.primary,
                border: `1px solid ${theme.border}`,
                borderRadius: '6px',
                color: theme.text.primary,
                fontSize: '12px',
                fontFamily: 'Consolas, Monaco, "Courier New", monospace',
                lineHeight: 1.5,
                resize: 'vertical',
              }}
              spellCheck={false}
            />
          </div>
        )}

        {/* Manifest Editor */}
        {activeTab === 'manifest' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Name Field */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '11px',
                  color: theme.text.secondary,
                  marginBottom: '6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Widget Name
              </label>
              <input
                type="text"
                value={snapshot.manifest.name}
                onChange={e => updateManifestField('name', e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: theme.bg.primary,
                  border: `1px solid ${theme.border}`,
                  borderRadius: '6px',
                  color: theme.text.primary,
                  fontSize: '13px',
                }}
              />
            </div>

            {/* Description Field */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '11px',
                  color: theme.text.secondary,
                  marginBottom: '6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Description
              </label>
              <textarea
                value={snapshot.manifest.description || ''}
                onChange={e => updateManifestField('description', e.target.value)}
                rows={3}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: theme.bg.primary,
                  border: `1px solid ${theme.border}`,
                  borderRadius: '6px',
                  color: theme.text.primary,
                  fontSize: '13px',
                  resize: 'vertical',
                }}
              />
            </div>

            {/* Version Field */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '11px',
                  color: theme.text.secondary,
                  marginBottom: '6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Version
              </label>
              <input
                type="text"
                value={snapshot.manifest.version}
                onChange={e => updateManifestField('version', e.target.value)}
                style={{
                  width: '100%',
                  maxWidth: '150px',
                  padding: '10px 12px',
                  background: theme.bg.primary,
                  border: `1px solid ${theme.border}`,
                  borderRadius: '6px',
                  color: theme.text.primary,
                  fontSize: '13px',
                }}
              />
            </div>

            {/* Category Field */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '11px',
                  color: theme.text.secondary,
                  marginBottom: '6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Category
              </label>
              <select
                value={snapshot.manifest.category || ''}
                onChange={e => updateManifestField('category', (e.target.value || undefined) as WidgetCategory | undefined)}
                style={{
                  width: '100%',
                  maxWidth: '200px',
                  padding: '10px 12px',
                  background: theme.bg.primary,
                  border: `1px solid ${theme.border}`,
                  borderRadius: '6px',
                  color: theme.text.primary,
                  fontSize: '13px',
                }}
              >
                <option value="">Select category...</option>
                <option value="display">Display</option>
                <option value="create">Create</option>
                <option value="data">Data</option>
                <option value="logic">Logic</option>
                <option value="layout">Layout</option>
                <option value="connect">Connect</option>
                <option value="world">World</option>
              </select>
            </div>

            {/* Manifest JSON Preview */}
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '11px',
                  color: theme.text.secondary,
                  marginBottom: '6px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Full Manifest (Read Only)
              </label>
              <pre
                style={{
                  padding: '12px',
                  background: theme.bg.primary,
                  border: `1px solid ${theme.border}`,
                  borderRadius: '6px',
                  color: theme.text.secondary,
                  fontSize: '11px',
                  fontFamily: 'Consolas, Monaco, monospace',
                  overflow: 'auto',
                  maxHeight: '200px',
                }}
              >
                {JSON.stringify(snapshot.manifest, null, 2)}
              </pre>
            </div>
          </div>
        )}

        {/* Preview */}
        {activeTab === 'preview' && (
          <div
            style={{
              height: '100%',
              minHeight: '400px',
              border: `1px solid ${theme.border}`,
              borderRadius: '6px',
              overflow: 'hidden',
              background: '#fff',
            }}
          >
            <iframe
              srcDoc={snapshot.html}
              title="Widget Preview"
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
              }}
              sandbox="allow-scripts"
            />
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 16px',
          borderTop: `1px solid ${theme.border}`,
          background: theme.bg.tertiary,
          fontSize: '10px',
          color: theme.text.tertiary,
        }}
      >
        <span>
          History: {history.past} undo / {history.future} redo
        </span>
        <span>
          Last saved: {new Date(draft.lastModified).toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
};

export default DraftEditorWithHistory;

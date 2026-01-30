/**
 * StickerNest - Undo/Redo Controls for Widget Lab
 *
 * Provides undo/redo buttons with keyboard shortcuts for draft editing.
 * Includes optional revision history dropdown.
 *
 * @version 1.0.0
 */

import React, { useEffect, useState, useRef, useCallback } from 'react';
import type { DraftRevision } from '../../types/widgetLab';

export interface UndoRedoControlsProps {
  canUndo: boolean;
  canRedo: boolean;
  undoDescription: string | null;
  redoDescription: string | null;
  onUndo: () => void;
  onRedo: () => void;
  onSave?: () => void;
  hasUnsavedChanges?: boolean;
  revisions?: DraftRevision[];
  currentRevisionIndex?: number;
  onGoToRevision?: (index: number) => void;
  showHistoryDropdown?: boolean;
}

const buttonStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'transparent',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  borderRadius: 6,
  color: 'rgba(255, 255, 255, 0.7)',
  fontSize: 14,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
};

const disabledButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  color: 'rgba(255, 255, 255, 0.3)',
  cursor: 'not-allowed',
  borderColor: 'rgba(255, 255, 255, 0.1)',
};

export const UndoRedoControls: React.FC<UndoRedoControlsProps> = ({
  canUndo,
  canRedo,
  undoDescription,
  redoDescription,
  onUndo,
  onRedo,
  onSave,
  hasUnsavedChanges = false,
  revisions = [],
  currentRevisionIndex = -1,
  onGoToRevision,
  showHistoryDropdown = false,
}) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const modKey = isMac ? e.metaKey : e.ctrlKey;

      if (modKey && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (canUndo) onUndo();
      } else if (modKey && e.key === 'z' && e.shiftKey) {
        e.preventDefault();
        if (canRedo) onRedo();
      } else if (modKey && e.key === 's') {
        e.preventDefault();
        onSave?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, onUndo, onRedo, onSave]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };

    if (showDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDropdown]);

  const formatTime = useCallback((timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, []);

  const isMac = typeof navigator !== 'undefined' && navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const modKeySymbol = isMac ? 'Cmd' : 'Ctrl';

  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      padding: '4px 8px',
      background: 'rgba(0, 0, 0, 0.25)',
      borderRadius: 10,
      position: 'relative',
    }}>
      {/* Undo button */}
      <button
        onClick={canUndo ? onUndo : undefined}
        disabled={!canUndo}
        style={canUndo ? buttonStyle : disabledButtonStyle}
        title={undoDescription
          ? `Undo: ${undoDescription} (${modKeySymbol}+Z)`
          : `Undo (${modKeySymbol}+Z)`}
        aria-label="Undo"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M6.5 4L2 8l4.5 4V9.5h5c1.5 0 2.5 1 2.5 2.5v1.5h1.5V12c0-2.25-1.75-4-4-4h-5V4z" />
        </svg>
      </button>

      {/* Redo button */}
      <button
        onClick={canRedo ? onRedo : undefined}
        disabled={!canRedo}
        style={canRedo ? buttonStyle : disabledButtonStyle}
        title={redoDescription
          ? `Redo: ${redoDescription} (${modKeySymbol}+Shift+Z)`
          : `Redo (${modKeySymbol}+Shift+Z)`}
        aria-label="Redo"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
          <path d="M9.5 4l4.5 4-4.5 4V9.5h-5c-1.5 0-2.5 1-2.5 2.5v1.5H.5V12c0-2.25 1.75-4 4-4h5V4z" />
        </svg>
      </button>

      {/* Unsaved indicator */}
      {hasUnsavedChanges && (
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: '#f59e0b',
            marginLeft: 4,
          }}
          title="Unsaved changes"
        />
      )}

      {/* Save button */}
      {onSave && (
        <button
          onClick={onSave}
          style={{
            ...buttonStyle,
            marginLeft: 8,
            width: 'auto',
            padding: '0 8px',
            fontSize: 12,
          }}
          title={`Save checkpoint (${modKeySymbol}+S)`}
          aria-label="Save checkpoint"
        >
          Save
        </button>
      )}

      {/* History dropdown toggle */}
      {showHistoryDropdown && revisions.length > 0 && (
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          style={{
            ...buttonStyle,
            marginLeft: 4,
          }}
          title="Show revision history"
          aria-label="Show revision history"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor">
            <path d="M7 0a7 7 0 100 14A7 7 0 007 0zm0 12.25A5.25 5.25 0 1112.25 7 5.256 5.256 0 017 12.25zM9.625 7a.438.438 0 01-.438.438H7a.438.438 0 01-.437-.438V3.5a.438.438 0 01.875 0v3.063h1.75A.438.438 0 019.625 7z" />
          </svg>
        </button>
      )}

      {/* History dropdown */}
      {showDropdown && revisions.length > 0 && (
        <div
          ref={dropdownRef}
          style={{
            position: 'absolute',
            top: '100%',
            right: 0,
            marginTop: 4,
            background: 'rgba(30, 30, 30, 0.95)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 8,
            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
            maxHeight: 300,
            overflowY: 'auto',
            minWidth: 200,
            zIndex: 1000,
          }}
        >
          <div style={{
            padding: '8px 12px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            fontSize: 12,
            color: 'rgba(255, 255, 255, 0.5)',
          }}>
            Revision History
          </div>
          {revisions.map((rev, index) => (
            <button
              key={rev.timestamp}
              onClick={() => {
                onGoToRevision?.(index);
                setShowDropdown(false);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                width: '100%',
                padding: '8px 12px',
                background: index === currentRevisionIndex
                  ? 'rgba(59, 130, 246, 0.2)'
                  : 'transparent',
                border: 'none',
                borderBottom: index < revisions.length - 1
                  ? '1px solid rgba(255, 255, 255, 0.05)'
                  : 'none',
                color: 'rgba(255, 255, 255, 0.8)',
                fontSize: 13,
                textAlign: 'left',
                cursor: 'pointer',
                transition: 'background 0.15s ease',
              }}
            >
              <span style={{ flex: 1 }}>{rev.description}</span>
              <span style={{
                fontSize: 11,
                color: 'rgba(255, 255, 255, 0.4)'
              }}>
                {formatTime(rev.timestamp)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default UndoRedoControls;

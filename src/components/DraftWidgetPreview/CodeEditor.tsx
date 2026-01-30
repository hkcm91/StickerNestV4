/**
 * StickerNest - CodeEditor Component
 * Simple code editor for viewing/editing widget HTML
 */

import React, { useCallback, useRef } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';

export interface CodeEditorProps {
  /** Code content */
  value: string;
  /** Called when code changes */
  onChange?: (value: string) => void;
  /** Whether the editor is read-only */
  readOnly?: boolean;
  /** Language mode */
  language?: 'html' | 'css' | 'javascript' | 'json';
  /** Editor height */
  height?: number | string;
  /** Whether to show line numbers */
  showLineNumbers?: boolean;
  /** Called when save is requested (Ctrl+S) */
  onSave?: () => void;
  /** Called when copy is requested */
  onCopy?: () => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  readOnly = false,
  language = 'html',
  height = 300,
  showLineNumbers = true,
  onSave,
  onCopy,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onChange?.(e.target.value);
    },
    [onChange]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Handle Shift+Tab for outdent
      if (e.key === 'Tab' && e.shiftKey) {
        e.preventDefault();
        const textarea = e.currentTarget;
        const start = textarea.selectionStart;
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const linePrefix = value.substring(lineStart, start);

        // Remove up to 2 spaces from line start
        if (linePrefix.startsWith('  ')) {
          const newValue = value.substring(0, lineStart) + value.substring(lineStart + 2);
          onChange?.(newValue);
          setTimeout(() => {
            textarea.selectionStart = textarea.selectionEnd = Math.max(lineStart, start - 2);
          }, 0);
        }
        return;
      }

      // Handle Tab for indentation
      if (e.key === 'Tab') {
        e.preventDefault();
        const textarea = e.currentTarget;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;

        const newValue = value.substring(0, start) + '  ' + value.substring(end);
        onChange?.(newValue);

        // Set cursor position after the tab
        setTimeout(() => {
          textarea.selectionStart = textarea.selectionEnd = start + 2;
        }, 0);
      }

      // Handle Ctrl+S for save
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        onSave?.();
      }
    },
    [value, onChange, onSave]
  );

  const lines = value.split('\n');

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    background: 'rgba(15, 15, 25, 0.95)',
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    overflow: 'hidden',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    background: 'rgba(255, 255, 255, 0.03)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const titleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
  };

  const languageBadgeStyle: React.CSSProperties = {
    fontSize: 10,
    padding: '2px 6px',
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#8b5cf6',
    borderRadius: 4,
    textTransform: 'uppercase',
    fontWeight: 600,
  };

  const editorContainerStyle: React.CSSProperties = {
    display: 'flex',
    height: typeof height === 'number' ? height : height,
    overflow: 'auto',
  };

  const lineNumbersStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    padding: '12px 8px',
    background: 'rgba(0, 0, 0, 0.2)',
    borderRight: '1px solid rgba(255, 255, 255, 0.05)',
    userSelect: 'none',
  };

  const lineNumberStyle: React.CSSProperties = {
    fontSize: 12,
    fontFamily: 'monospace',
    color: 'rgba(255, 255, 255, 0.3)',
    textAlign: 'right',
    lineHeight: 1.6,
    minWidth: 30,
  };

  const textareaContainerStyle: React.CSSProperties = {
    flex: 1,
    position: 'relative',
    overflow: 'auto',
  };

  const textareaStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    padding: 12,
    background: 'transparent',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: '"Fira Code", "Monaco", "Consolas", monospace',
    fontSize: 12,
    lineHeight: 1.6,
    resize: 'none',
    outline: 'none',
    whiteSpace: 'pre',
    overflowX: 'auto',
  };

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <div style={titleStyle}>
          <SNIcon name="code" size={14} />
          <span>Code Editor</span>
          <span style={languageBadgeStyle}>{language}</span>
          {readOnly && (
            <span
              style={{
                fontSize: 10,
                color: 'rgba(255, 255, 255, 0.5)',
                padding: '2px 6px',
                background: 'rgba(255, 255, 255, 0.1)',
                borderRadius: 4,
              }}
            >
              Read Only
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {onCopy && (
            <SNButton size="sm" variant="ghost" leftIcon="copy" onClick={onCopy}>
              Copy
            </SNButton>
          )}
          {!readOnly && onSave && (
            <SNButton size="sm" variant="ghost" leftIcon="save" onClick={onSave}>
              Save
            </SNButton>
          )}
        </div>
      </div>

      {/* Editor */}
      <div style={editorContainerStyle}>
        {/* Line numbers */}
        {showLineNumbers && (
          <div style={lineNumbersStyle}>
            {lines.map((_, index) => (
              <div key={index} style={lineNumberStyle}>
                {index + 1}
              </div>
            ))}
          </div>
        )}

        {/* Textarea */}
        <div style={textareaContainerStyle}>
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            readOnly={readOnly}
            spellCheck={false}
            style={textareaStyle}
            placeholder={readOnly ? 'No code to display' : 'Start typing...'}
          />
        </div>
      </div>

      {/* Footer with stats */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '6px 12px',
          background: 'rgba(0, 0, 0, 0.2)',
          borderTop: '1px solid rgba(255, 255, 255, 0.05)',
          fontSize: 10,
          color: 'rgba(255, 255, 255, 0.4)',
        }}
      >
        <span>
          {lines.length} line{lines.length !== 1 ? 's' : ''} · {value.length} character{value.length !== 1 ? 's' : ''}
        </span>
        {!readOnly && (
          <span>Ctrl+S to save · Tab to indent · Shift+Tab to outdent</span>
        )}
      </div>
    </div>
  );
};

export default CodeEditor;

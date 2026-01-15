import React from 'react';
import { wikiThemeVars } from './wikiThemeTokens';

export type EditorCommand = 'bold' | 'italic' | 'heading' | 'list' | 'link';

interface EditorToolbarProps {
  onCommand: (command: EditorCommand) => void;
}

export const EditorToolbar: React.FC<EditorToolbarProps> = ({ onCommand }) => {
  const buttonStyle: React.CSSProperties = {
    background: wikiThemeVars.color.bgSecondary,
    border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
    borderRadius: wikiThemeVars.radius.sm,
    color: wikiThemeVars.color.textPrimary,
    padding: '6px 8px',
    cursor: 'pointer',
    fontSize: 12,
  };

  return (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <button type="button" style={buttonStyle} onClick={() => onCommand('heading')}>
        H2
      </button>
      <button type="button" style={buttonStyle} onClick={() => onCommand('bold')}>
        Bold
      </button>
      <button type="button" style={buttonStyle} onClick={() => onCommand('italic')}>
        Italic
      </button>
      <button type="button" style={buttonStyle} onClick={() => onCommand('list')}>
        List
      </button>
      <button type="button" style={buttonStyle} onClick={() => onCommand('link')}>
        [[Link]]
      </button>
    </div>
  );
};

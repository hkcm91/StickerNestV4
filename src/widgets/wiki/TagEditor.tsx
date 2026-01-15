import React, { useState, useCallback } from 'react';
import { wikiThemeVars } from './wikiThemeTokens';

interface TagEditorProps {
  tags: string[];
  onChange: (tags: string[]) => void;
}

export const TagEditor: React.FC<TagEditorProps> = ({ tags, onChange }) => {
  const [input, setInput] = useState('');

  const addTag = useCallback(() => {
    const next = input.trim();
    if (!next) return;
    if (tags.includes(next)) {
      setInput('');
      return;
    }
    onChange([...tags, next]);
    setInput('');
  }, [input, tags, onChange]);

  const removeTag = useCallback(
    (tag: string) => {
      onChange(tags.filter((t) => t !== tag));
    },
    [tags, onChange]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {tags.map((tag) => (
          <span
            key={tag}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: 'rgba(139, 92, 246, 0.2)',
              color: wikiThemeVars.color.textPrimary,
              borderRadius: 999,
              padding: '2px 8px',
              fontSize: 12,
            }}
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              style={{
                background: 'transparent',
                border: 'none',
                color: wikiThemeVars.color.textSecondary,
                cursor: 'pointer',
                fontSize: 12,
              }}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag();
            }
          }}
          placeholder="Add tag"
          style={{
            flex: 1,
            padding: '6px 8px',
            background: wikiThemeVars.color.bgSecondary,
            border: `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
            borderRadius: wikiThemeVars.radius.md,
            color: wikiThemeVars.color.textPrimary,
          }}
        />
        <button
          type="button"
          onClick={addTag}
          style={{
            background: wikiThemeVars.color.accent,
            border: 'none',
            borderRadius: wikiThemeVars.radius.md,
            color: '#fff',
            padding: '6px 10px',
            cursor: 'pointer',
          }}
        >
          Add
        </button>
      </div>
    </div>
  );
};

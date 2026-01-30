/**
 * StickerNest - PromptInput
 * Multi-line text input for widget generation prompts
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import type { WidgetCategory } from '../../types/widgetCategory';

export interface PromptInputProps {
  /** Called when generate is triggered */
  onGenerate?: (prompt: string, options: GenerateOptions) => void;
  /** Whether generation is in progress */
  isGenerating?: boolean;
  /** Placeholder text */
  placeholder?: string;
  /** Initial value */
  defaultValue?: string;
  /** Disabled state */
  disabled?: boolean;
}

export interface GenerateOptions {
  categoryHint?: WidgetCategory;
  outputType: 'inline' | 'component';
}

export const PromptInput: React.FC<PromptInputProps> = ({
  onGenerate,
  isGenerating = false,
  placeholder = 'Describe the widget you want to create...\n\nExample: "A countdown timer that displays days, hours, minutes, and seconds until a target date, with customizable colors and alarm sound"',
  defaultValue = '',
  disabled = false,
}) => {
  const [value, setValue] = useState(defaultValue);
  const [outputType, setOutputType] = useState<'inline' | 'component'>('inline');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [value]);

  const handleGenerate = useCallback(() => {
    if (!value.trim() || isGenerating || disabled) return;

    onGenerate?.(value.trim(), {
      categoryHint: undefined,
      outputType,
    });
  }, [value, outputType, isGenerating, disabled, onGenerate]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleGenerate();
      }
    },
    [handleGenerate]
  );

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--sn-space-3, 12px)',
    padding: 'var(--sn-space-3, 12px)',
    background: 'var(--sn-bg-secondary, rgba(255, 255, 255, 0.03))',
    borderRadius: 'var(--sn-radius-lg, 12px)',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
  };

  const textareaStyle: React.CSSProperties = {
    width: '100%',
    minHeight: 80,
    maxHeight: 200,
    padding: 'var(--sn-space-3, 12px)',
    background: 'var(--sn-bg-primary, #0a0a1a)',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderRadius: 'var(--sn-radius-md, 8px)',
    color: 'var(--sn-text-primary, #f0f4f8)',
    fontSize: 'var(--sn-text-sm, 14px)',
    fontFamily: 'inherit',
    lineHeight: 1.5,
    resize: 'none',
    outline: 'none',
    transition: 'border-color var(--sn-transition-fast, 150ms)',
  };

  const optionsRowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--sn-space-3, 12px)',
    flexWrap: 'wrap',
  };

  const optionGroupStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--sn-space-2, 8px)',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: 'var(--sn-text-xs, 12px)',
    color: 'var(--sn-text-tertiary, #64748b)',
    whiteSpace: 'nowrap',
  };

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--sn-space-2, 8px)',
  };

  const hintStyle: React.CSSProperties = {
    fontSize: 'var(--sn-text-xs, 12px)',
    color: 'var(--sn-text-tertiary, #64748b)',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--sn-space-1, 4px)',
  };

  const selectStyle: React.CSSProperties = {
    padding: '4px 8px',
    background: 'var(--sn-bg-primary, #0a0a1a)',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderRadius: 'var(--sn-radius-sm, 4px)',
    color: 'var(--sn-text-primary, #f0f4f8)',
    fontSize: 'var(--sn-text-xs, 12px)',
    outline: 'none',
  };

  return (
    <div style={containerStyle}>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled || isGenerating}
        style={{
          ...textareaStyle,
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? 'not-allowed' : 'text',
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = 'var(--sn-accent-primary, #8b5cf6)';
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = 'var(--sn-border-primary, rgba(255, 255, 255, 0.08))';
        }}
      />

      <div style={optionsRowStyle}>
        <div style={optionGroupStyle}>
          <span style={labelStyle}>Output:</span>
          <select
            value={outputType}
            onChange={(e) => setOutputType(e.target.value as 'inline' | 'component')}
            disabled={disabled || isGenerating}
            style={selectStyle}
          >
            <option value="inline">Inline (HTML)</option>
            <option value="component">Component (TSX)</option>
          </select>
        </div>
      </div>

      <div style={actionsStyle}>
        <div style={hintStyle}>
          <SNIcon name="info" size={12} />
          <span>Press Cmd/Ctrl + Enter to generate</span>
        </div>

        <SNButton
          variant="gradient"
          size="md"
          leftIcon={isGenerating ? 'loading' : 'wand'}
          onClick={handleGenerate}
          disabled={!value.trim() || disabled}
          loading={isGenerating}
        >
          {isGenerating ? 'Generating...' : 'Generate Widget'}
        </SNButton>
      </div>
    </div>
  );
};

export default PromptInput;

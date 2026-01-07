/**
 * StyleGallery - AddSnippetForm Component
 * Form for adding new style snippets to the gallery
 */

import { useState } from 'react';
import type { StyleSnippet, SnippetType, EffectMetadata } from '../../../services/enhancedAIGenerator';
import { CodePreview } from './CodePreview';
import { SNIPPET_TYPES, getPlaceholderForType } from './utils';

export interface AddSnippetFormProps {
  snippet: Partial<StyleSnippet> | null;
  onSnippetChange: (snippet: Partial<StyleSnippet> | null) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function AddSnippetForm({ snippet, onSnippetChange, onSave, onCancel }: AddSnippetFormProps) {
  const [showPreview, setShowPreview] = useState(false);

  const isEffectType = snippet?.type === 'effect' || snippet?.type === 'animation';

  return (
    <div className="add-snippet-form">
      <div className="form-header">
        <h5>Add New Snippet</h5>
        <button className="close-btn" onClick={onCancel}>×</button>
      </div>

      <div className="form-grid">
        <div className="form-group">
          <label>Name *</label>
          <input
            type="text"
            value={snippet?.name || ''}
            onChange={(e) => onSnippetChange({ ...snippet, name: e.target.value })}
            placeholder="e.g., Glassmorphic Card"
          />
        </div>

        <div className="form-group">
          <label>Type *</label>
          <select
            value={snippet?.type || 'css'}
            onChange={(e) => onSnippetChange({ ...snippet, type: e.target.value as SnippetType })}
          >
            {SNIPPET_TYPES.map(t => (
              <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
            ))}
          </select>
        </div>

        <div className="form-group full-width">
          <label>Description</label>
          <input
            type="text"
            value={snippet?.description || ''}
            onChange={(e) => onSnippetChange({ ...snippet, description: e.target.value })}
            placeholder="Brief description..."
          />
        </div>

        <div className="form-group full-width">
          <label>Source URL (optional)</label>
          <input
            type="url"
            value={snippet?.source || ''}
            onChange={(e) => onSnippetChange({ ...snippet, source: e.target.value })}
            placeholder="https://dribbble.com/..."
          />
        </div>

        {/* Effect-specific fields */}
        {isEffectType && (
          <div className="form-group full-width effect-fields">
            <label>Effect Settings</label>
            <div className="effect-grid">
              <select
                value={snippet?.effectMeta?.effectType || 'animation'}
                onChange={(e) => onSnippetChange({
                  ...snippet,
                  effectMeta: { ...snippet?.effectMeta, effectType: e.target.value as EffectMetadata['effectType'] }
                })}
              >
                <option value="animation">Animation</option>
                <option value="transition">Transition</option>
                <option value="transform">Transform</option>
                <option value="filter">Filter</option>
                <option value="shadow">Shadow</option>
                <option value="hover">Hover Effect</option>
                <option value="scroll">Scroll Effect</option>
              </select>
              <input
                type="text"
                placeholder="Duration (e.g., 0.3s)"
                value={snippet?.effectMeta?.duration || ''}
                onChange={(e) => onSnippetChange({
                  ...snippet,
                  effectMeta: {
                    effectType: snippet?.effectMeta?.effectType || 'animation',
                    ...snippet?.effectMeta,
                    duration: e.target.value
                  }
                })}
              />
              <input
                type="text"
                placeholder="Timing (e.g., ease-in-out)"
                value={snippet?.effectMeta?.timing || ''}
                onChange={(e) => onSnippetChange({
                  ...snippet,
                  effectMeta: {
                    effectType: snippet?.effectMeta?.effectType || 'animation',
                    ...snippet?.effectMeta,
                    timing: e.target.value
                  }
                })}
              />
            </div>
          </div>
        )}

        <div className="form-group full-width">
          <div className="code-header">
            <label>Code *</label>
            <button
              className="preview-toggle"
              onClick={() => setShowPreview(!showPreview)}
            >
              {showPreview ? 'Edit' : 'Preview'}
            </button>
          </div>
          {!showPreview ? (
            <textarea
              value={snippet?.code || ''}
              onChange={(e) => onSnippetChange({ ...snippet, code: e.target.value })}
              placeholder={getPlaceholderForType(snippet?.type || 'css')}
              rows={10}
            />
          ) : (
            <CodePreview code={snippet?.code || ''} type={snippet?.type || 'css'} />
          )}
        </div>

        {/* Preview Settings */}
        <div className="form-group full-width">
          <label>Preview Background</label>
          <div className="preview-settings-row">
            <input
              type="color"
              value={snippet?.previewSettings?.backgroundColor || '#1a1a1a'}
              onChange={(e) => onSnippetChange({
                ...snippet,
                previewSettings: { ...snippet?.previewSettings, backgroundColor: e.target.value }
              })}
            />
            <input
              type="text"
              value={snippet?.previewSettings?.backgroundColor || '#1a1a1a'}
              onChange={(e) => onSnippetChange({
                ...snippet,
                previewSettings: { ...snippet?.previewSettings, backgroundColor: e.target.value }
              })}
              placeholder="#1a1a1a"
            />
          </div>
        </div>

        <div className="form-group full-width">
          <label>Tags (comma separated)</label>
          <input
            type="text"
            value={(snippet?.tags || []).join(', ')}
            onChange={(e) => onSnippetChange({
              ...snippet,
              tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean)
            })}
            placeholder="button, gradient, hover effect"
          />
        </div>
      </div>

      <div className="form-actions">
        <button className="cancel-btn" onClick={onCancel}>
          Cancel
        </button>
        <button
          className="save-btn"
          onClick={onSave}
          disabled={!snippet?.name || !snippet?.code}
        >
          Save Snippet
        </button>
      </div>

      <style>{`
        .add-snippet-form {
          background: var(--bg-tertiary, #252525);
          border-radius: 8px;
          padding: 16px;
          margin-bottom: 16px;
        }

        .form-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .form-header h5 {
          margin: 0;
          font-size: 14px;
        }

        .close-btn {
          width: 28px;
          height: 28px;
          padding: 0;
          background: var(--bg-quaternary, #1a1a1a);
          border: none;
          border-radius: 50%;
          color: var(--text-secondary, #888);
          font-size: 18px;
          cursor: pointer;
        }

        .form-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
        }

        .form-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .form-group.full-width {
          grid-column: span 2;
        }

        .form-group label {
          font-size: 12px;
          color: var(--text-secondary, #888);
        }

        .form-group input,
        .form-group select,
        .form-group textarea {
          padding: 8px 12px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-size: 13px;
        }

        .form-group textarea {
          font-family: 'Fira Code', 'Monaco', monospace;
          resize: vertical;
          line-height: 1.5;
        }

        .code-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .preview-toggle {
          padding: 4px 10px;
          background: var(--bg-quaternary, #1a1a1a);
          border: 1px solid var(--border-color, #333);
          border-radius: 4px;
          color: var(--text-secondary, #888);
          font-size: 11px;
          cursor: pointer;
        }

        .preview-toggle:hover {
          background: var(--bg-hover, #333);
        }

        .effect-fields .effect-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
        }

        .effect-fields select,
        .effect-fields input {
          padding: 8px;
          font-size: 12px;
        }

        .preview-settings-row {
          display: flex;
          gap: 8px;
          align-items: center;
        }

        .preview-settings-row input[type="color"] {
          width: 40px;
          height: 36px;
          padding: 2px;
          cursor: pointer;
        }

        .preview-settings-row input[type="text"] {
          flex: 1;
        }

        .form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          margin-top: 16px;
        }

        .cancel-btn, .save-btn {
          padding: 8px 16px;
          border-radius: 6px;
          font-size: 13px;
          cursor: pointer;
        }

        .cancel-btn {
          background: transparent;
          border: 1px solid var(--border-color, #333);
          color: var(--text-secondary, #888);
        }

        .save-btn {
          background: var(--accent-color, #667eea);
          border: none;
          color: white;
        }

        .save-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
      `}</style>
    </div>
  );
}

export default AddSnippetForm;

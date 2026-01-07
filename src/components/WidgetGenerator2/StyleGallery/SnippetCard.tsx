/**
 * StyleGallery - SnippetCard Component
 * Displays a single style snippet with preview and actions
 */

import type { StyleSnippet } from '../../../services/enhancedAIGenerator';
import { SNIPPET_TYPES } from './utils';

export interface SnippetCardProps {
  snippet: StyleSnippet;
  isSelected: boolean;
  onToggleSelect: () => void;
  onDelete: () => void;
  onPreview: () => void;
}

export function SnippetCard({ snippet, isSelected, onToggleSelect, onDelete, onPreview }: SnippetCardProps) {
  const typeInfo = SNIPPET_TYPES.find(t => t.value === snippet.type);

  return (
    <div className={`snippet-card ${isSelected ? 'selected' : ''}`}>
      {/* Color Preview for palettes */}
      {snippet.colors && snippet.colors.length > 0 && (
        <div className="color-preview">
          {snippet.colors.slice(0, 6).map((color, i) => (
            <div
              key={i}
              className="color-bar"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      )}

      {/* Header */}
      <div className="snippet-header">
        <div className="snippet-info">
          <h5 className="snippet-name">{snippet.name}</h5>
          <span className="snippet-type">
            {typeInfo?.icon} {typeInfo?.label || snippet.type}
          </span>
        </div>

        <div className="snippet-actions">
          <button
            className="preview-btn"
            onClick={onPreview}
            title="Preview"
          >
            👁️
          </button>
          <button
            className={`select-btn ${isSelected ? 'selected' : ''}`}
            onClick={onToggleSelect}
            title={isSelected ? 'Deselect' : 'Select for generation'}
          >
            {isSelected ? '✓' : '+'}
          </button>
          <button
            className="delete-btn"
            onClick={onDelete}
            title="Delete snippet"
          >
            ×
          </button>
        </div>
      </div>

      {/* Mini Code Preview */}
      <div className="code-preview-mini">
        <pre>{snippet.code.slice(0, 150)}{snippet.code.length > 150 ? '...' : ''}</pre>
      </div>

      {/* Tags */}
      {snippet.tags.length > 0 && (
        <div className="snippet-tags">
          {snippet.tags.slice(0, 4).map(tag => (
            <span key={tag} className="tag">{tag}</span>
          ))}
        </div>
      )}

      <style>{`
        .snippet-card {
          background: var(--bg-tertiary, #252525);
          border-radius: 8px;
          overflow: hidden;
          border: 2px solid transparent;
          transition: border-color 0.2s;
        }

        .snippet-card.selected {
          border-color: var(--accent-color, #667eea);
        }

        .color-preview {
          display: flex;
          height: 6px;
        }

        .color-bar {
          flex: 1;
        }

        .snippet-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          padding: 12px;
        }

        .snippet-info {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .snippet-name {
          margin: 0;
          font-size: 13px;
          font-weight: 600;
        }

        .snippet-type {
          font-size: 10px;
          color: var(--text-muted, #666);
        }

        .snippet-actions {
          display: flex;
          gap: 4px;
        }

        .select-btn, .delete-btn, .preview-btn {
          width: 24px;
          height: 24px;
          padding: 0;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
        }

        .preview-btn {
          background: var(--bg-quaternary, #1a1a1a);
          color: var(--text-secondary, #888);
        }

        .preview-btn:hover {
          background: var(--accent-color, #667eea);
          color: white;
        }

        .select-btn {
          background: var(--bg-quaternary, #1a1a1a);
          color: var(--text-secondary, #888);
        }

        .select-btn.selected {
          background: var(--accent-color, #667eea);
          color: white;
        }

        .delete-btn {
          background: transparent;
          color: var(--text-muted, #666);
        }

        .delete-btn:hover {
          background: var(--error-color, #e74c3c);
          color: white;
        }

        .code-preview-mini {
          padding: 0 12px;
        }

        .code-preview-mini pre {
          margin: 0;
          padding: 10px;
          background: var(--bg-quaternary, #1a1a1a);
          border-radius: 6px;
          font-family: 'Fira Code', monospace;
          font-size: 10px;
          line-height: 1.4;
          color: var(--text-muted, #666);
          overflow: hidden;
          max-height: 70px;
          white-space: pre-wrap;
        }

        .snippet-tags {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
          padding: 10px 12px;
        }

        .tag {
          padding: 2px 8px;
          background: var(--bg-quaternary, #1a1a1a);
          border-radius: 4px;
          font-size: 10px;
          color: var(--text-secondary, #888);
        }
      `}</style>
    </div>
  );
}

export default SnippetCard;

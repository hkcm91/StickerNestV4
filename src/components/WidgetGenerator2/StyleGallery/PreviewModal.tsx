/**
 * StyleGallery - PreviewModal Component
 * Full-screen modal for previewing style snippets with code display
 */

import type { StyleSnippet } from '../../../services/enhancedAIGenerator';
import { CodePreview } from './CodePreview';

export interface PreviewModalProps {
  snippet: StyleSnippet;
  onClose: () => void;
}

export function PreviewModal({ snippet, onClose }: PreviewModalProps) {
  return (
    <div className="preview-modal-overlay" onClick={onClose}>
      <div className="preview-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h4>{snippet.name}</h4>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div className="modal-content">
          {/* Live Preview */}
          <div className="preview-section">
            <h5>Live Preview</h5>
            <div
              className="live-preview"
              style={{ backgroundColor: snippet.previewSettings?.backgroundColor || '#1a1a1a' }}
            >
              <CodePreview code={snippet.code} type={snippet.type} />
            </div>
          </div>

          {/* Color Palette Display */}
          {snippet.colorPalette && (
            <div className="palette-section">
              <h5>Color Palette</h5>
              <div className="palette-colors">
                {snippet.colorPalette.colors.map((color, i) => (
                  <div key={i} className="palette-color">
                    <div className="color-swatch" style={{ backgroundColor: color.hex }} />
                    <div className="color-info">
                      <span className="color-hex">{color.hex}</span>
                      {color.name && <span className="color-name">{color.name}</span>}
                      {color.cssVar && <code className="color-var">{color.cssVar}</code>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Code Display */}
          <div className="code-section">
            <div className="code-header">
              <h5>Code</h5>
              <button
                className="copy-btn"
                onClick={() => navigator.clipboard.writeText(snippet.code)}
              >
                Copy
              </button>
            </div>
            <pre className="code-display">{snippet.code}</pre>
          </div>

          {/* Metadata */}
          <div className="meta-section">
            <span className="type-badge">{snippet.type}</span>
            {snippet.tags.map(tag => (
              <span key={tag} className="tag">{tag}</span>
            ))}
            {snippet.source && (
              <a href={snippet.source} target="_blank" rel="noopener noreferrer" className="source-link">
                View Source
              </a>
            )}
          </div>
        </div>
      </div>

      <style>{`
        .preview-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.8);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 20px;
        }

        .preview-modal {
          width: 100%;
          max-width: 700px;
          max-height: 90vh;
          background: var(--bg-secondary, #1a1a1a);
          border-radius: 12px;
          overflow: hidden;
          display: flex;
          flex-direction: column;
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          border-bottom: 1px solid var(--border-color, #333);
        }

        .modal-header h4 {
          margin: 0;
          font-size: 16px;
        }

        .close-btn {
          width: 32px;
          height: 32px;
          padding: 0;
          background: var(--bg-tertiary, #252525);
          border: none;
          border-radius: 50%;
          color: var(--text-secondary, #888);
          font-size: 20px;
          cursor: pointer;
        }

        .modal-content {
          flex: 1;
          overflow-y: auto;
          padding: 20px;
        }

        .preview-section, .palette-section, .code-section {
          margin-bottom: 20px;
        }

        .preview-section h5, .palette-section h5, .code-section h5 {
          margin: 0 0 12px;
          font-size: 13px;
          color: var(--text-muted, #666);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .live-preview {
          border-radius: 8px;
          overflow: hidden;
          min-height: 200px;
        }

        .palette-colors {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .palette-color {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px;
          background: var(--bg-tertiary, #252525);
          border-radius: 6px;
        }

        .color-swatch {
          width: 40px;
          height: 40px;
          border-radius: 6px;
          border: 1px solid rgba(255,255,255,0.1);
        }

        .color-info {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .color-hex {
          font-family: monospace;
          font-size: 13px;
        }

        .color-name {
          font-size: 12px;
          color: var(--text-secondary, #888);
        }

        .color-var {
          font-size: 11px;
          color: var(--accent-color, #667eea);
          background: var(--bg-quaternary, #1a1a1a);
          padding: 2px 6px;
          border-radius: 4px;
        }

        .code-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }

        .code-header h5 {
          margin: 0;
        }

        .copy-btn {
          padding: 6px 12px;
          background: var(--bg-tertiary, #252525);
          border: 1px solid var(--border-color, #333);
          border-radius: 4px;
          color: var(--text-secondary, #888);
          cursor: pointer;
          font-size: 12px;
        }

        .copy-btn:hover {
          background: var(--accent-color, #667eea);
          border-color: var(--accent-color, #667eea);
          color: white;
        }

        .code-display {
          margin: 0;
          padding: 16px;
          background: var(--bg-tertiary, #252525);
          border-radius: 8px;
          font-family: 'Fira Code', monospace;
          font-size: 12px;
          line-height: 1.5;
          overflow-x: auto;
          white-space: pre-wrap;
          color: var(--text-secondary, #888);
        }

        .meta-section {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          align-items: center;
        }

        .type-badge {
          padding: 4px 10px;
          background: var(--accent-color, #667eea);
          border-radius: 4px;
          font-size: 11px;
          color: white;
          text-transform: uppercase;
        }

        .tag {
          padding: 4px 8px;
          background: var(--bg-tertiary, #252525);
          border-radius: 4px;
          font-size: 11px;
          color: var(--text-secondary, #888);
        }

        .source-link {
          margin-left: auto;
          font-size: 12px;
          color: var(--accent-color, #667eea);
          text-decoration: none;
        }

        .source-link:hover {
          text-decoration: underline;
        }
      `}</style>
    </div>
  );
}

export default PreviewModal;

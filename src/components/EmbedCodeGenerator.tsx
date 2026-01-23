/**
 * StickerNest v2 - Embed Code Generator
 * UI component for generating and customizing embed codes for canvases and widgets
 */

import React, { useState, useMemo, useCallback } from 'react';
import { SNIcon } from '../shared-ui/SNIcon';
import { SNIconButton } from '../shared-ui/SNIconButton';
import { SNButton } from '../shared-ui/SNButton';
import {
  generateShareUrl,
  generateCanvasEmbedCode,
  generateBuiltinWidgetEmbedCode,
  generateWidgetInstanceEmbedCode,
  type WidgetEmbedOptions,
} from '../router/AppRouter';

type EmbedType = 'canvas' | 'builtin-widget' | 'widget-instance';

interface EmbedCodeGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
  // For canvas embeds
  canvasSlug?: string;
  // For widget instance embeds
  canvasId?: string;
  widgetId?: string;
  // For builtin widget embeds
  widgetDefId?: string;
  // Pre-select embed type
  defaultType?: EmbedType;
}

export const EmbedCodeGenerator: React.FC<EmbedCodeGeneratorProps> = ({
  isOpen,
  onClose,
  canvasSlug,
  canvasId,
  widgetId,
  widgetDefId,
  defaultType = 'canvas',
}) => {
  const [embedType, setEmbedType] = useState<EmbedType>(defaultType);
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showBranding, setShowBranding] = useState(true);
  const [responsive, setResponsive] = useState(false);
  const [copied, setCopied] = useState<'url' | 'code' | null>(null);

  // Generate embed URL
  const embedUrl = useMemo(() => {
    if (embedType === 'canvas' && canvasSlug) {
      return generateShareUrl(canvasSlug, { embed: true });
    }
    if (embedType === 'builtin-widget' && widgetDefId) {
      const baseUrl = window.location.origin;
      const params = new URLSearchParams();
      params.set('width', String(width));
      params.set('height', String(height));
      params.set('theme', theme);
      if (!showBranding) params.set('branding', 'hide');
      return `${baseUrl}/embed/widget/builtin/${encodeURIComponent(widgetDefId)}?${params.toString()}`;
    }
    if (embedType === 'widget-instance' && canvasId && widgetId) {
      const baseUrl = window.location.origin;
      const params = new URLSearchParams();
      params.set('width', String(width));
      params.set('height', String(height));
      params.set('theme', theme);
      if (!showBranding) params.set('branding', 'hide');
      return `${baseUrl}/embed/widget/${encodeURIComponent(canvasId)}/${encodeURIComponent(widgetId)}?${params.toString()}`;
    }
    return '';
  }, [embedType, canvasSlug, widgetDefId, canvasId, widgetId, width, height, theme, showBranding]);

  // Generate embed code
  const embedCode = useMemo(() => {
    if (embedType === 'canvas' && canvasSlug) {
      return generateCanvasEmbedCode(canvasSlug, { width, height, responsive });
    }
    if (embedType === 'builtin-widget' && widgetDefId) {
      return generateBuiltinWidgetEmbedCode(widgetDefId, {
        width,
        height,
        theme,
        showBranding,
      });
    }
    if (embedType === 'widget-instance' && canvasId && widgetId) {
      return generateWidgetInstanceEmbedCode(canvasId, widgetId, {
        width,
        height,
        theme,
        showBranding,
      });
    }
    return '';
  }, [embedType, canvasSlug, widgetDefId, canvasId, widgetId, width, height, theme, showBranding, responsive]);

  const copyToClipboard = useCallback(async (text: string, type: 'url' | 'code') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      console.warn('Failed to copy to clipboard:', err);
    }
  }, []);

  if (!isOpen) return null;

  const canGenerateCanvas = !!canvasSlug;
  const canGenerateBuiltinWidget = !!widgetDefId;
  const canGenerateWidgetInstance = !!(canvasId && widgetId);

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SNIcon name="code" size="lg" />
            <h2 style={styles.title}>Embed Code Generator</h2>
          </div>
          <SNIconButton
            icon="close"
            variant="ghost"
            size="sm"
            tooltip="Close"
            onClick={onClose}
          />
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Embed Type Selector */}
          <div style={styles.section}>
            <label style={styles.label}>Embed Type</label>
            <div style={styles.typeOptions}>
              {canGenerateCanvas && (
                <button
                  style={{
                    ...styles.typeButton,
                    ...(embedType === 'canvas' ? styles.typeButtonActive : {}),
                  }}
                  onClick={() => setEmbedType('canvas')}
                >
                  <SNIcon name="layout" size="lg" />
                  <span>Canvas</span>
                </button>
              )}
              {canGenerateBuiltinWidget && (
                <button
                  style={{
                    ...styles.typeButton,
                    ...(embedType === 'builtin-widget' ? styles.typeButtonActive : {}),
                  }}
                  onClick={() => setEmbedType('builtin-widget')}
                >
                  <SNIcon name="widget" size="lg" />
                  <span>Widget</span>
                </button>
              )}
              {canGenerateWidgetInstance && (
                <button
                  style={{
                    ...styles.typeButton,
                    ...(embedType === 'widget-instance' ? styles.typeButtonActive : {}),
                  }}
                  onClick={() => setEmbedType('widget-instance')}
                >
                  <SNIcon name="component" size="lg" />
                  <span>Widget Instance</span>
                </button>
              )}
            </div>
          </div>

          {/* Size Options */}
          <div style={styles.section}>
            <label style={styles.label}>Size</label>
            <div style={styles.sizeInputs}>
              <div style={styles.sizeInput}>
                <span style={styles.sizeLabel}>Width</span>
                <input
                  type="number"
                  value={width}
                  onChange={(e) => setWidth(Math.max(100, parseInt(e.target.value) || 400))}
                  style={styles.input}
                  min={100}
                  max={4000}
                />
                <span style={styles.sizeUnit}>px</span>
              </div>
              <span style={styles.sizeSeparator}>×</span>
              <div style={styles.sizeInput}>
                <span style={styles.sizeLabel}>Height</span>
                <input
                  type="number"
                  value={height}
                  onChange={(e) => setHeight(Math.max(100, parseInt(e.target.value) || 300))}
                  style={styles.input}
                  min={100}
                  max={4000}
                />
                <span style={styles.sizeUnit}>px</span>
              </div>
            </div>

            {/* Preset sizes */}
            <div style={styles.presets}>
              <button style={styles.presetButton} onClick={() => { setWidth(400); setHeight(300); }}>
                Small
              </button>
              <button style={styles.presetButton} onClick={() => { setWidth(800); setHeight(600); }}>
                Medium
              </button>
              <button style={styles.presetButton} onClick={() => { setWidth(1200); setHeight(800); }}>
                Large
              </button>
              <button style={styles.presetButton} onClick={() => { setWidth(1920); setHeight(1080); }}>
                Full HD
              </button>
            </div>
          </div>

          {/* Theme (for widgets) */}
          {embedType !== 'canvas' && (
            <div style={styles.section}>
              <label style={styles.label}>Theme</label>
              <div style={styles.themeOptions}>
                <button
                  style={{
                    ...styles.themeButton,
                    ...(theme === 'dark' ? styles.themeButtonActive : {}),
                  }}
                  onClick={() => setTheme('dark')}
                >
                  <span style={styles.themeDot} data-theme="dark" />
                  Dark
                </button>
                <button
                  style={{
                    ...styles.themeButton,
                    ...(theme === 'light' ? styles.themeButtonActive : {}),
                  }}
                  onClick={() => setTheme('light')}
                >
                  <span style={{ ...styles.themeDot, background: '#f0f4f8' }} />
                  Light
                </button>
              </div>
            </div>
          )}

          {/* Options */}
          <div style={styles.section}>
            <label style={styles.label}>Options</label>
            <div style={styles.options}>
              <label style={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  checked={showBranding}
                  onChange={(e) => setShowBranding(e.target.checked)}
                  style={styles.checkbox}
                />
                Show StickerNest branding
              </label>
              {embedType === 'canvas' && (
                <label style={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={responsive}
                    onChange={(e) => setResponsive(e.target.checked)}
                    style={styles.checkbox}
                  />
                  Responsive container (auto-scales)
                </label>
              )}
            </div>
          </div>

          {/* Preview */}
          <div style={styles.section}>
            <label style={styles.label}>Preview</label>
            <div style={styles.preview}>
              <div
                style={{
                  ...styles.previewFrame,
                  aspectRatio: `${width} / ${height}`,
                }}
              >
                {embedUrl ? (
                  <iframe
                    src={embedUrl}
                    style={styles.previewIframe}
                    title="Embed preview"
                  />
                ) : (
                  <div style={styles.previewPlaceholder}>
                    <SNIcon name="image" size="xl" />
                    <span>Preview will appear here</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Generated Code */}
          <div style={styles.section}>
            <label style={styles.label}>Embed URL</label>
            <div style={styles.codeBox}>
              <input
                type="text"
                value={embedUrl}
                readOnly
                style={styles.codeInput}
              />
              <button
                onClick={() => copyToClipboard(embedUrl, 'url')}
                style={styles.copyButton}
              >
                {copied === 'url' ? '✓ Copied!' : 'Copy URL'}
              </button>
            </div>

            <label style={{ ...styles.label, marginTop: 16 }}>Embed Code</label>
            <div style={styles.codeBox}>
              <textarea
                value={embedCode}
                readOnly
                style={styles.codeTextarea}
              />
              <button
                onClick={() => copyToClipboard(embedCode, 'code')}
                style={styles.copyButton}
              >
                {copied === 'code' ? '✓ Copied!' : 'Copy Code'}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <SNButton variant="ghost" onClick={onClose}>
            Close
          </SNButton>
          <SNButton
            variant="gradient"
            leftIcon="copy"
            onClick={() => copyToClipboard(embedCode, 'code')}
          >
            Copy Embed Code
          </SNButton>
        </div>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'var(--sn-bg-overlay, rgba(0, 0, 0, 0.7))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10000,
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
  },
  dialog: {
    background: 'var(--sn-glass-bg, rgba(15, 15, 36, 0.95))',
    borderRadius: 'var(--sn-radius-xl, 16px)',
    width: '90%',
    maxWidth: 640,
    maxHeight: '90vh',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5), 0 0 100px rgba(139, 92, 246, 0.1)',
    border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 24px',
    borderBottom: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.1))',
    color: 'var(--sn-accent-primary, #8b5cf6)',
  },
  title: {
    margin: 0,
    color: 'var(--sn-text-primary, #f0f4f8)',
    fontSize: 'var(--sn-text-xl, 20px)',
    fontWeight: 600,
  },
  content: {
    padding: 24,
    flex: 1,
    overflow: 'auto',
  },
  section: {
    marginBottom: 24,
  },
  label: {
    display: 'block',
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 8,
  },
  typeOptions: {
    display: 'flex',
    gap: 10,
  },
  typeButton: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: '16px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    cursor: 'pointer',
    color: '#94a3b8',
    fontSize: 12,
    transition: 'all 0.2s ease',
  },
  typeButtonActive: {
    background: 'rgba(139, 92, 246, 0.2)',
    borderColor: 'rgba(139, 92, 246, 0.5)',
    color: '#e2e8f0',
  },
  sizeInputs: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  sizeInput: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  sizeLabel: {
    color: '#64748b',
    fontSize: 11,
    minWidth: 40,
  },
  input: {
    width: 80,
    padding: '8px 12px',
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 6,
    color: '#e2e8f0',
    fontSize: 13,
    textAlign: 'center' as const,
  },
  sizeUnit: {
    color: '#64748b',
    fontSize: 11,
  },
  sizeSeparator: {
    color: '#64748b',
    fontSize: 16,
  },
  presets: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap' as const,
  },
  presetButton: {
    padding: '6px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    color: '#94a3b8',
    fontSize: 11,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  themeOptions: {
    display: 'flex',
    gap: 10,
  },
  themeButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 16px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 6,
    cursor: 'pointer',
    color: '#94a3b8',
    fontSize: 12,
    transition: 'all 0.2s ease',
  },
  themeButtonActive: {
    background: 'rgba(139, 92, 246, 0.2)',
    borderColor: 'rgba(139, 92, 246, 0.5)',
    color: '#e2e8f0',
  },
  themeDot: {
    width: 14,
    height: 14,
    borderRadius: '50%',
    background: '#0f0f19',
    border: '1px solid rgba(255, 255, 255, 0.2)',
  },
  options: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    color: '#94a3b8',
    fontSize: 13,
    cursor: 'pointer',
  },
  checkbox: {
    width: 16,
    height: 16,
    accentColor: '#8b5cf6',
  },
  preview: {
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    padding: 12,
    overflow: 'hidden',
  },
  previewFrame: {
    width: '100%',
    maxHeight: 200,
    borderRadius: 6,
    overflow: 'hidden',
    background: '#0f0f19',
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  previewIframe: {
    width: '100%',
    height: '100%',
    border: 'none',
    transform: 'scale(0.5)',
    transformOrigin: 'top left',
    width: '200%',
    height: '200%',
  },
  previewPlaceholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 32,
    color: '#64748b',
    fontSize: 12,
  },
  codeBox: {
    display: 'flex',
    gap: 8,
  },
  codeInput: {
    flex: 1,
    padding: '10px 12px',
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 6,
    color: '#10b981',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  codeTextarea: {
    flex: 1,
    padding: '10px 12px',
    background: 'rgba(0, 0, 0, 0.3)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 6,
    color: '#10b981',
    fontSize: 10,
    fontFamily: 'monospace',
    resize: 'none',
    height: 80,
  },
  copyButton: {
    padding: '10px 16px',
    background: 'rgba(16, 185, 129, 0.2)',
    border: '1px solid rgba(16, 185, 129, 0.3)',
    borderRadius: 6,
    color: '#10b981',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'all 0.2s ease',
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 12,
    padding: '16px 24px',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  },
};

export default EmbedCodeGenerator;

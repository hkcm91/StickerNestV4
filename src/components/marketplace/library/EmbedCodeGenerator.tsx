/**
 * StickerNest v4 - Embed Code Generator
 *
 * Configure and copy embed code for purchased pipelines.
 */

import React, { useState, useCallback } from 'react';
import type { StoreEmbedToken } from '../../../services/api/store';

interface EmbedCodeGeneratorProps {
  productSlug: string;
  token: StoreEmbedToken;
  onUpdate?: (updates: Partial<StoreEmbedToken>) => void;
}

type Theme = 'light' | 'dark' | 'system';

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  settingsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 16,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.3px',
  },
  input: {
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    outline: 'none',
  },
  select: {
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    cursor: 'pointer',
  },
  toggle: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    cursor: 'pointer',
  },
  toggleSwitch: {
    width: 36,
    height: 20,
    borderRadius: 10,
    background: 'rgba(255, 255, 255, 0.1)',
    position: 'relative',
    transition: 'background 0.2s',
  },
  toggleSwitchActive: {
    background: '#8b5cf6',
  },
  toggleKnob: {
    width: 16,
    height: 16,
    borderRadius: '50%',
    background: '#fff',
    position: 'absolute',
    top: 2,
    left: 2,
    transition: 'transform 0.2s',
  },
  toggleKnobActive: {
    transform: 'translateX(16px)',
  },
  toggleLabel: {
    fontSize: 14,
    color: '#94a3b8',
  },
  codeContainer: {
    position: 'relative',
  },
  codeArea: {
    width: '100%',
    minHeight: 120,
    padding: 16,
    background: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 10,
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#94a3b8',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    resize: 'vertical',
    lineHeight: 1.6,
  },
  copyButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: '8px 16px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 6,
    color: '#fff',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    transition: 'background 0.2s',
  },
  copySuccess: {
    background: '#22c55e',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    marginBottom: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 8,
    padding: 4,
  },
  tab: {
    flex: 1,
    padding: '8px 12px',
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    color: '#64748b',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background 0.2s, color 0.2s',
  },
  tabActive: {
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#fff',
  },
  urlPreview: {
    padding: 12,
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    fontSize: 12,
    color: '#94a3b8',
    wordBreak: 'break-all',
    fontFamily: 'monospace',
  },
};

export const EmbedCodeGenerator: React.FC<EmbedCodeGeneratorProps> = ({
  productSlug,
  token,
  onUpdate,
}) => {
  const [width, setWidth] = useState<string>('100%');
  const [height, setHeight] = useState<number>(400);
  const [theme, setTheme] = useState<Theme>(token.theme);
  const [showBranding, setShowBranding] = useState(token.showBranding);
  const [activeTab, setActiveTab] = useState<'iframe' | 'url'>('iframe');
  const [copied, setCopied] = useState(false);

  const baseUrl = window.location.origin;

  const generateEmbedUrl = useCallback(() => {
    const params = new URLSearchParams();
    params.set('token', token.token);
    if (theme !== 'system') params.set('theme', theme);
    if (!showBranding) params.set('branding', 'hide');

    return `${baseUrl}/embed/pipeline/${productSlug}?${params}`;
  }, [baseUrl, productSlug, token.token, theme, showBranding]);

  const generateIframeCode = useCallback(() => {
    const url = generateEmbedUrl();
    return `<iframe
  src="${url}"
  width="${width}"
  height="${height}"
  frameborder="0"
  allow="clipboard-write"
  style="border-radius: 8px; border: none;"
></iframe>`;
  }, [generateEmbedUrl, width, height]);

  const handleCopy = async () => {
    const code = activeTab === 'iframe' ? generateIframeCode() : generateEmbedUrl();

    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleThemeChange = (newTheme: Theme) => {
    setTheme(newTheme);
    onUpdate?.({ theme: newTheme });
  };

  const handleBrandingToggle = () => {
    const newValue = !showBranding;
    setShowBranding(newValue);
    onUpdate?.({ showBranding: newValue });
  };

  return (
    <div style={styles.container}>
      {/* Settings */}
      <div style={styles.settingsGrid}>
        {/* Width */}
        <div style={styles.field}>
          <label style={styles.label}>Width</label>
          <input
            type="text"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
            placeholder="100% or 600"
            style={styles.input}
          />
        </div>

        {/* Height */}
        <div style={styles.field}>
          <label style={styles.label}>Height (px)</label>
          <input
            type="number"
            value={height}
            onChange={(e) => setHeight(parseInt(e.target.value) || 400)}
            min={200}
            max={2000}
            style={styles.input}
          />
        </div>

        {/* Theme */}
        <div style={styles.field}>
          <label style={styles.label}>Theme</label>
          <select
            value={theme}
            onChange={(e) => handleThemeChange(e.target.value as Theme)}
            style={styles.select}
          >
            <option value="system">System (Auto)</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>

        {/* Branding Toggle */}
        <div style={styles.field}>
          <label style={styles.label}>Branding</label>
          <div
            style={styles.toggle}
            onClick={handleBrandingToggle}
            role="button"
            tabIndex={0}
          >
            <div
              style={{
                ...styles.toggleSwitch,
                ...(showBranding ? styles.toggleSwitchActive : {}),
              }}
            >
              <div
                style={{
                  ...styles.toggleKnob,
                  ...(showBranding ? styles.toggleKnobActive : {}),
                }}
              />
            </div>
            <span style={styles.toggleLabel}>
              {showBranding ? 'Show' : 'Hide'}
            </span>
          </div>
        </div>
      </div>

      {/* Code Output */}
      <div>
        {/* Tabs */}
        <div style={styles.tabs}>
          <button
            style={{
              ...styles.tab,
              ...(activeTab === 'iframe' ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab('iframe')}
          >
            Embed Code
          </button>
          <button
            style={{
              ...styles.tab,
              ...(activeTab === 'url' ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab('url')}
          >
            URL Only
          </button>
        </div>

        {/* Code Area */}
        <div style={styles.codeContainer}>
          {activeTab === 'iframe' ? (
            <textarea
              readOnly
              value={generateIframeCode()}
              style={styles.codeArea}
            />
          ) : (
            <div style={styles.urlPreview}>
              {generateEmbedUrl()}
            </div>
          )}

          <button
            style={{
              ...styles.copyButton,
              ...(copied ? styles.copySuccess : {}),
            }}
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <span>✓</span>
                Copied!
              </>
            ) : (
              <>
                <span>📋</span>
                Copy
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default EmbedCodeGenerator;

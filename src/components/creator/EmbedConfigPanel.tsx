/**
 * StickerNest v2 - Embed Config Panel
 *
 * Allows users to configure embed tokens for their purchased widgets/pipelines.
 * Supports managing allowed origins, display mode, branding settings, etc.
 */

import React, { useState, useEffect } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIconButton } from '../../shared-ui/SNIconButton';

// ==================
// Types
// ==================

interface EmbedToken {
  id: string;
  token: string;
  widgetId: string;
  mode: 'view' | 'interact' | 'full';
  allowedOrigins: string[];
  showBranding: boolean;
  theme: string;
  viewCount?: number;
  interactionCount?: number;
  expiresAt?: string | null;
  createdAt: string;
  isActive: boolean;
}

interface EmbedConfigPanelProps {
  purchaseId: string;
  itemId: string;
  itemName: string;
  onClose?: () => void;
}

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    margin: 0,
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  card: {
    background: 'var(--sn-bg-secondary)',
    borderRadius: 'var(--sn-radius-lg)',
    border: '1px solid var(--sn-border-primary)',
    padding: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    margin: '0 0 12px',
  },
  tokenBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    background: 'var(--sn-bg-tertiary)',
    borderRadius: 'var(--sn-radius-md)',
    padding: '12px 16px',
    marginBottom: 16,
  },
  tokenValue: {
    flex: 1,
    fontFamily: 'monospace',
    fontSize: 13,
    color: 'var(--sn-text-secondary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    display: 'block',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--sn-text-muted)',
    marginBottom: 6,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
  input: {
    width: '100%',
    padding: '10px 14px',
    background: 'var(--sn-bg-tertiary)',
    border: '1px solid var(--sn-border-primary)',
    borderRadius: 'var(--sn-radius-md)',
    color: 'var(--sn-text-primary)',
    fontSize: 14,
    outline: 'none',
  },
  select: {
    width: '100%',
    padding: '10px 14px',
    background: 'var(--sn-bg-tertiary)',
    border: '1px solid var(--sn-border-primary)',
    borderRadius: 'var(--sn-radius-md)',
    color: 'var(--sn-text-primary)',
    fontSize: 14,
    outline: 'none',
    cursor: 'pointer',
  },
  checkbox: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    cursor: 'pointer',
    color: 'var(--sn-text-secondary)',
    fontSize: 14,
  },
  checkboxInput: {
    width: 18,
    height: 18,
    accentColor: 'var(--sn-accent-primary)',
  },
  originsList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  originTag: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '4px 10px',
    background: 'var(--sn-bg-tertiary)',
    borderRadius: 'var(--sn-radius-full)',
    fontSize: 12,
    color: 'var(--sn-text-secondary)',
  },
  removeButton: {
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    color: 'var(--sn-text-muted)',
    display: 'flex',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 12,
    marginBottom: 16,
  },
  statBox: {
    padding: 12,
    background: 'var(--sn-bg-tertiary)',
    borderRadius: 'var(--sn-radius-md)',
    textAlign: 'center' as const,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 700,
    color: 'var(--sn-text-primary)',
  },
  statLabel: {
    fontSize: 11,
    color: 'var(--sn-text-muted)',
    textTransform: 'uppercase' as const,
    marginTop: 4,
  },
  embedCode: {
    background: 'var(--sn-bg-tertiary)',
    borderRadius: 'var(--sn-radius-md)',
    padding: 16,
    marginTop: 12,
  },
  codeBlock: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: 'var(--sn-accent-primary)',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-all',
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 8,
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    color: 'var(--sn-text-muted)',
  },
  error: {
    padding: 16,
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 'var(--sn-radius-md)',
    color: '#ef4444',
    fontSize: 14,
    marginBottom: 16,
  },
};

// ==================
// Component
// ==================

export const EmbedConfigPanel: React.FC<EmbedConfigPanelProps> = ({
  purchaseId,
  itemId,
  itemName,
  onClose,
}) => {
  const [token, setToken] = useState<EmbedToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Form state
  const [mode, setMode] = useState<'view' | 'interact' | 'full'>('view');
  const [showBranding, setShowBranding] = useState(true);
  const [theme, setTheme] = useState('dark');
  const [allowedOrigins, setAllowedOrigins] = useState<string[]>([]);
  const [newOrigin, setNewOrigin] = useState('');

  // Load token data
  useEffect(() => {
    async function loadToken() {
      try {
        const response = await fetch(`/api/marketplace/purchases/${itemId}/embed-tokens`, {
          credentials: 'include',
        });
        const data = await response.json();

        if (data.success && data.tokens?.length > 0) {
          const tokenData = data.tokens[0];
          setToken(tokenData);
          setMode(tokenData.mode || 'view');
          setShowBranding(tokenData.showBranding ?? true);
          setTheme(tokenData.theme || 'dark');
          setAllowedOrigins(tokenData.allowedOrigins || []);
        }
      } catch (err) {
        setError('Failed to load embed token');
      } finally {
        setLoading(false);
      }
    }

    loadToken();
  }, [itemId]);

  // Save changes
  const handleSave = async () => {
    if (!token) return;

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/store/embed-tokens/${token.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          mode,
          showBranding,
          theme,
          allowedOrigins,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Failed to save changes');
      }

      // Update local state
      setToken((prev) =>
        prev
          ? {
              ...prev,
              mode,
              showBranding,
              theme,
              allowedOrigins,
            }
          : null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  // Add allowed origin
  const handleAddOrigin = () => {
    if (!newOrigin.trim()) return;

    // Basic URL validation
    let origin = newOrigin.trim();
    if (!origin.startsWith('http') && !origin.startsWith('*.')) {
      origin = `https://${origin}`;
    }

    if (!allowedOrigins.includes(origin)) {
      setAllowedOrigins([...allowedOrigins, origin]);
    }
    setNewOrigin('');
  };

  // Remove allowed origin
  const handleRemoveOrigin = (origin: string) => {
    setAllowedOrigins(allowedOrigins.filter((o) => o !== origin));
  };

  // Copy token to clipboard
  const handleCopyToken = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token.token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
    }
  };

  // Generate embed code
  const generateEmbedCode = () => {
    if (!token) return '';
    const baseUrl = window.location.origin;
    return `<iframe
  src="${baseUrl}/embed/${token.token}"
  width="100%"
  height="400"
  frameborder="0"
  allow="clipboard-write"
  style="border-radius: 12px; border: 1px solid #333;"
></iframe>`;
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loading}>Loading embed configuration...</div>
      </div>
    );
  }

  if (!token) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>
          No embed token found. This item may not support embedding.
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h2 style={styles.title}>
          <SNIcon name="code" size="md" />
          Embed Settings
        </h2>
        {onClose && (
          <SNIconButton
            icon="close"
            variant="ghost"
            size="sm"
            tooltip="Close"
            onClick={onClose}
          />
        )}
      </div>

      {error && <div style={styles.error}>{error}</div>}

      {/* Token Info */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>Embed Token</h3>
        <div style={styles.tokenBox}>
          <span style={styles.tokenValue}>{token.token}</span>
          <SNIconButton
            icon={copied ? 'check' : 'copy'}
            variant="ghost"
            size="sm"
            tooltip={copied ? 'Copied!' : 'Copy token'}
            onClick={handleCopyToken}
          />
        </div>

        {/* Usage Stats */}
        <div style={styles.statsGrid}>
          <div style={styles.statBox}>
            <div style={styles.statValue}>{token.viewCount || 0}</div>
            <div style={styles.statLabel}>Views</div>
          </div>
          <div style={styles.statBox}>
            <div style={styles.statValue}>{token.interactionCount || 0}</div>
            <div style={styles.statLabel}>Interactions</div>
          </div>
        </div>
      </div>

      {/* Settings */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>Display Settings</h3>

        {/* Mode */}
        <div style={styles.formGroup}>
          <label style={styles.label}>Interaction Mode</label>
          <select
            style={styles.select}
            value={mode}
            onChange={(e) => setMode(e.target.value as any)}
          >
            <option value="view">View Only - Users can see but not interact</option>
            <option value="interact">Interactive - Users can interact with the widget</option>
            <option value="full">Full Access - Complete widget functionality</option>
          </select>
        </div>

        {/* Theme */}
        <div style={styles.formGroup}>
          <label style={styles.label}>Theme</label>
          <select
            style={styles.select}
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="auto">Auto (follows user preference)</option>
          </select>
        </div>

        {/* Branding */}
        <div style={styles.formGroup}>
          <label style={styles.checkbox}>
            <input
              type="checkbox"
              style={styles.checkboxInput}
              checked={showBranding}
              onChange={(e) => setShowBranding(e.target.checked)}
            />
            Show StickerNest branding
          </label>
        </div>
      </div>

      {/* Allowed Origins */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>Allowed Origins</h3>
        <p style={{ margin: '0 0 12px', fontSize: 13, color: 'var(--sn-text-muted)' }}>
          Restrict which websites can embed this widget. Leave empty to allow all origins.
        </p>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <input
            type="text"
            style={{ ...styles.input, flex: 1 }}
            placeholder="e.g., example.com or *.example.com"
            value={newOrigin}
            onChange={(e) => setNewOrigin(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddOrigin()}
          />
          <SNButton variant="primary" size="sm" onClick={handleAddOrigin}>
            Add
          </SNButton>
        </div>

        {allowedOrigins.length > 0 && (
          <div style={styles.originsList}>
            {allowedOrigins.map((origin) => (
              <div key={origin} style={styles.originTag}>
                {origin}
                <button
                  style={styles.removeButton}
                  onClick={() => handleRemoveOrigin(origin)}
                >
                  <SNIcon name="close" size="xs" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Embed Code */}
      <div style={styles.card}>
        <h3 style={styles.sectionTitle}>Embed Code</h3>
        <p style={{ margin: '0 0 8px', fontSize: 13, color: 'var(--sn-text-muted)' }}>
          Copy this code and paste it into your website's HTML.
        </p>
        <div style={styles.embedCode}>
          <code style={styles.codeBlock}>{generateEmbedCode()}</code>
        </div>
        <div style={{ marginTop: 12 }}>
          <SNButton
            variant="ghost"
            size="sm"
            leftIcon="copy"
            onClick={async () => {
              await navigator.clipboard.writeText(generateEmbedCode());
            }}
          >
            Copy Embed Code
          </SNButton>
        </div>
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        {onClose && (
          <SNButton variant="ghost" onClick={onClose}>
            Cancel
          </SNButton>
        )}
        <SNButton
          variant="gradient"
          onClick={handleSave}
          disabled={saving}
          leftIcon={saving ? 'loading' : 'save'}
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </SNButton>
      </div>
    </div>
  );
};

export default EmbedConfigPanel;

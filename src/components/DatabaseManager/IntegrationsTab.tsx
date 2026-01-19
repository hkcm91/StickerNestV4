/**
 * StickerNest v2 - Integrations Tab
 *
 * Manage external service integrations:
 * - Notion (available now)
 * - Obsidian (future)
 * - Google Sheets (future)
 * - Airtable (future)
 *
 * Features:
 * - Connect/disconnect integrations
 * - View connection status
 * - Sync controls
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Plug, RefreshCw, AlertCircle, LogIn } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { IntegrationCard } from './IntegrationCard';
import { createNotionBridge, initiateNotionOAuth } from '../../services/bridges/NotionBridgeService';
import type { ConnectionStatus } from '../../services/bridges/types';

// ============================================
// Types
// ============================================

interface IntegrationConfig {
  id: string;
  name: string;
  description: string;
  icon: string;
  available: boolean;
  comingSoon?: boolean;
}

// ============================================
// Integration Configs
// ============================================

const INTEGRATIONS: IntegrationConfig[] = [
  {
    id: 'notion',
    name: 'Notion',
    description: 'Connect your Notion databases to use as widget data sources.',
    icon: 'notion',
    available: true,
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    description: 'Access your local Obsidian vault as a data source.',
    icon: 'obsidian',
    available: false,
    comingSoon: true,
  },
  {
    id: 'google-sheets',
    name: 'Google Sheets',
    description: 'Pull data from Google Spreadsheets.',
    icon: 'sheets',
    available: false,
    comingSoon: true,
  },
  {
    id: 'airtable',
    name: 'Airtable',
    description: 'Connect Airtable bases to power your widgets.',
    icon: 'airtable',
    available: false,
    comingSoon: true,
  },
];

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
    padding: 12,
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },

  title: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },

  refreshButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 10px',
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },

  list: {
    flex: 1,
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },

  sectionTitle: {
    fontSize: 10,
    fontWeight: 600,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginTop: 16,
    marginBottom: 8,
    paddingBottom: 6,
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  error: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    fontSize: 12,
    color: '#ef4444',
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    borderRadius: 8,
    marginBottom: 12,
  },

  errorIcon: {
    flexShrink: 0,
    marginTop: 1,
  },

  info: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    fontSize: 12,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.08))',
    borderRadius: 8,
    marginBottom: 12,
  },

  spinner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
};

// ============================================
// Component
// ============================================

export const IntegrationsTab: React.FC = () => {
  const { user } = useAuth();

  // State
  const [notionStatus, setNotionStatus] = useState<ConnectionStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch connection statuses
  const fetchStatuses = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    try {
      const notionBridge = createNotionBridge(user.id);
      const status = await notionBridge.getConnectionStatus();
      setNotionStatus(status);
    } catch (err) {
      console.error('[IntegrationsTab] Failed to fetch statuses:', err);
      setError(err instanceof Error ? err.message : 'Failed to load integration status');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [user?.id]);

  // Initial load
  useEffect(() => {
    fetchStatuses();
  }, [fetchStatuses]);

  // Handle refresh
  const handleRefresh = useCallback(() => {
    setIsRefreshing(true);
    setError(null);
    fetchStatuses();
  }, [fetchStatuses]);

  // Handle Notion connect
  const handleNotionConnect = useCallback(() => {
    if (!user?.id) return;
    initiateNotionOAuth(user.id);
  }, [user?.id]);

  // Handle Notion disconnect
  const handleNotionDisconnect = useCallback(async () => {
    if (!user?.id) return;

    const confirmed = window.confirm(
      'Are you sure you want to disconnect Notion? This will remove access to all connected databases.'
    );

    if (!confirmed) return;

    try {
      const notionBridge = createNotionBridge(user.id);
      await notionBridge.disconnect();
      setNotionStatus({ connected: false });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to disconnect Notion');
    }
  }, [user?.id]);

  // Separate available and coming soon integrations
  const availableIntegrations = INTEGRATIONS.filter((i) => i.available);
  const comingSoonIntegrations = INTEGRATIONS.filter((i) => i.comingSoon);

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>Integrations</span>
        <button
          style={styles.refreshButton}
          onClick={handleRefresh}
          disabled={isRefreshing}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
            e.currentTarget.style.color = 'var(--dm-text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--dm-bg-card)';
            e.currentTarget.style.color = 'var(--dm-text-secondary)';
          }}
        >
          <RefreshCw size={12} className={isRefreshing ? 'dm-spinning' : ''} />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div style={styles.error}>
          <AlertCircle size={14} style={styles.errorIcon} />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {isLoading ? (
        <div style={styles.spinner}>
          <span className="dm-spinner" />
        </div>
      ) : !user?.id ? (
        <div style={styles.info}>
          <LogIn size={14} style={styles.errorIcon} />
          <span>Sign in to connect external integrations like Notion, Google Sheets, and more.</span>
        </div>
      ) : (
        <div style={styles.list}>
          {/* Available Integrations */}
          {availableIntegrations.map((integration) => (
            <IntegrationCard
              key={integration.id}
              integration={integration}
              status={integration.id === 'notion' ? notionStatus : null}
              onConnect={integration.id === 'notion' ? handleNotionConnect : undefined}
              onDisconnect={integration.id === 'notion' ? handleNotionDisconnect : undefined}
            />
          ))}

          {/* Coming Soon */}
          {comingSoonIntegrations.length > 0 && (
            <>
              <h3 style={styles.sectionTitle}>Coming Soon</h3>
              {comingSoonIntegrations.map((integration) => (
                <IntegrationCard
                  key={integration.id}
                  integration={integration}
                  status={null}
                  disabled
                />
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default IntegrationsTab;

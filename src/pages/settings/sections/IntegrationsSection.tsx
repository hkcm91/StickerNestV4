/**
 * StickerNest v3 - Integrations Settings Section
 * Manage external service connections (Notion, future services)
 *
 * Scalable architecture:
 * - Each integration is a separate card component
 * - Easy to add new integrations (Obsidian, Airtable, Google Sheets, etc.)
 * - Consistent UI pattern across all integrations
 */

import React, { useState, useEffect, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { SNButton } from '../../../shared-ui/SNButton';
import { useToast } from '../../../shared-ui';
import { NotionBridgeService } from '../../../services/bridges/NotionBridgeService';
import type { ConnectionStatus, NotionDatabase } from '../../../services/bridges/types';
import { useDatabaseManagerStore } from '../../../state/useDatabaseManagerStore';
import { styles } from '../settingsStyles';

// ============================================
// Types
// ============================================

export interface IntegrationsSettingsProps {
  user: any;
  onUpdate?: () => void;
  isLocalDevMode: boolean;
}

interface IntegrationCardProps {
  name: string;
  description: string;
  icon: React.ReactNode;
  connected: boolean;
  status?: ConnectionStatus;
  onConnect: () => void;
  onDisconnect: () => void;
  loading?: boolean;
  children?: React.ReactNode;
}

// ============================================
// Integration Card Component
// ============================================

const IntegrationCard: React.FC<IntegrationCardProps> = ({
  name,
  description,
  icon,
  connected,
  status,
  onConnect,
  onDisconnect,
  loading = false,
  children,
}) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={integrationStyles.card}>
      <div style={integrationStyles.cardHeader}>
        <div style={integrationStyles.cardIcon}>{icon}</div>
        <div style={integrationStyles.cardInfo}>
          <h3 style={integrationStyles.cardTitle}>{name}</h3>
          <p style={integrationStyles.cardDescription}>{description}</p>
          {connected && status?.workspaceName && (
            <div style={integrationStyles.connectedInfo}>
              <SNIcon name="check" size="xs" />
              <span>Connected to {status.workspaceName}</span>
            </div>
          )}
        </div>
        <div style={integrationStyles.cardActions}>
          {connected ? (
            <>
              <SNButton
                variant="ghost"
                size="sm"
                onClick={() => setExpanded(!expanded)}
                disabled={loading}
              >
                {expanded ? 'Hide' : 'Details'}
              </SNButton>
              <SNButton
                variant="ghost"
                size="sm"
                onClick={onDisconnect}
                disabled={loading}
                style={{ color: '#f87171' }}
              >
                {loading ? 'Disconnecting...' : 'Disconnect'}
              </SNButton>
            </>
          ) : (
            <SNButton
              variant="primary"
              size="sm"
              onClick={onConnect}
              disabled={loading}
            >
              {loading ? 'Connecting...' : 'Connect'}
            </SNButton>
          )}
        </div>
      </div>
      {connected && expanded && children && (
        <div style={integrationStyles.cardExpanded}>{children}</div>
      )}
    </div>
  );
};

// ============================================
// Notion Icon Component
// ============================================

const NotionIcon: React.FC = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.98-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466l1.823 1.447zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.934zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952l1.449.327s0 .84-1.168.84l-3.222.187c-.093-.187 0-.653.327-.747l.84-.213V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.234 4.764 7.279v-6.44l-1.215-.14c-.093-.513.28-.886.747-.933l3.222-.187zM2.1 1.154l13.028-.933c1.587-.14 1.96-.047 2.94.653l4.01 2.8c.655.467.841.607.841 1.12v16.72c0 1.027-.373 1.634-1.681 1.727l-15.458.934c-.98.046-1.448-.093-1.962-.747L.747 20.755c-.56-.747-.793-1.307-.793-1.96V2.941c0-.84.374-1.54 2.146-1.787z" />
  </svg>
);

// ============================================
// Database List Component
// ============================================

const DatabaseList: React.FC<{
  databases: NotionDatabase[];
  loading: boolean;
}> = ({ databases, loading }) => {
  if (loading) {
    return (
      <div style={integrationStyles.loadingState}>
        <div style={integrationStyles.spinner} />
        <span>Loading databases...</span>
      </div>
    );
  }

  if (databases.length === 0) {
    return (
      <div style={integrationStyles.emptyState}>
        <SNIcon name="database" size="lg" />
        <p>No databases found. Share databases with the integration in Notion.</p>
      </div>
    );
  }

  return (
    <div style={integrationStyles.databaseList}>
      <h4 style={integrationStyles.sectionLabel}>Connected Databases</h4>
      {databases.map((db) => (
        <div key={db.id} style={integrationStyles.databaseItem}>
          <div style={integrationStyles.databaseIcon}>
            {db.icon?.emoji ? (
              <span>{db.icon.emoji}</span>
            ) : (
              <SNIcon name="database" size="sm" />
            )}
          </div>
          <div style={integrationStyles.databaseInfo}>
            <span style={integrationStyles.databaseTitle}>{db.title}</span>
            <span style={integrationStyles.databaseMeta}>
              {Object.keys(db.properties).length} properties
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================
// Main Component
// ============================================

export const IntegrationsSettings: React.FC<IntegrationsSettingsProps> = ({
  user,
  onUpdate,
  isLocalDevMode,
}) => {
  const toast = useToast();

  // Notion state
  const [notionStatus, setNotionStatus] = useState<ConnectionStatus | null>(null);
  const [notionDatabases, setNotionDatabases] = useState<NotionDatabase[]>([]);
  const [notionLoading, setNotionLoading] = useState(false);
  const [databasesLoading, setDatabasesLoading] = useState(false);

  // Initialize Notion service
  const notionService = React.useMemo(
    () => (user?.id ? new NotionBridgeService(user.id) : null),
    [user?.id]
  );

  // Check Notion connection status on mount
  useEffect(() => {
    if (!notionService) return;

    const checkStatus = async () => {
      setNotionLoading(true);
      try {
        const status = await notionService.getConnectionStatus();
        setNotionStatus(status);

        // Load databases if connected
        if (status.connected) {
          setDatabasesLoading(true);
          try {
            const databases = await notionService.listDatabases();
            setNotionDatabases(databases);
          } catch (err) {
            console.error('[Integrations] Failed to load databases:', err);
          } finally {
            setDatabasesLoading(false);
          }
        }
      } catch (err) {
        console.error('[Integrations] Failed to check Notion status:', err);
        setNotionStatus({ connected: false });
      } finally {
        setNotionLoading(false);
      }
    };

    checkStatus();
  }, [notionService]);

  // Handle Notion connect
  const handleNotionConnect = useCallback(async () => {
    if (!notionService) {
      toast.error('Please sign in to connect integrations');
      return;
    }

    if (isLocalDevMode) {
      toast.info('Notion OAuth requires production environment');
      return;
    }

    setNotionLoading(true);
    try {
      await notionService.connect();
      // connect() redirects to Notion OAuth - page will reload after callback
    } catch (err) {
      console.error('[Integrations] Notion connect failed:', err);
      toast.error('Failed to connect to Notion');
      setNotionLoading(false);
    }
  }, [notionService, isLocalDevMode, toast]);

  // Handle Notion disconnect
  const handleNotionDisconnect = useCallback(async () => {
    if (!notionService) return;

    setNotionLoading(true);
    try {
      await notionService.disconnect();
      setNotionStatus({ connected: false });
      setNotionDatabases([]);
      toast.success('Disconnected from Notion');
      onUpdate?.();
    } catch (err) {
      console.error('[Integrations] Notion disconnect failed:', err);
      toast.error('Failed to disconnect from Notion');
    } finally {
      setNotionLoading(false);
    }
  }, [notionService, toast, onUpdate]);

  // Open Database Manager
  const openDatabaseManager = useCallback(() => {
    useDatabaseManagerStore.getState().open();
  }, []);

  return (
    <div style={styles.settingsPanel}>
      <h1 style={styles.panelTitle}>Integrations</h1>
      <p style={styles.panelDescription}>
        Connect external services to bring your data into StickerNest widgets.
      </p>

      {isLocalDevMode && (
        <div style={styles.devNotice}>
          <SNIcon name="info" size="sm" />
          <span>OAuth integrations require a production environment.</span>
        </div>
      )}

      {/* Data Sources Manager Link */}
      <div style={integrationStyles.managerCard} onClick={openDatabaseManager}>
        <div style={integrationStyles.managerIcon}>
          <SNIcon name="database" size="md" />
        </div>
        <div style={integrationStyles.managerInfo}>
          <h3 style={integrationStyles.managerTitle}>Database Manager</h3>
          <p style={integrationStyles.managerDescription}>
            View all data sources, manage schemas, configure widget bindings, and browse data.
          </p>
        </div>
        <SNIcon name="chevronRight" size="sm" style={{ color: '#64748b' }} />
      </div>

      {/* Integration Cards */}
      <div style={integrationStyles.cardList}>
        {/* Notion Integration */}
        <IntegrationCard
          name="Notion"
          description="Connect your Notion databases to power widgets with your data."
          icon={<NotionIcon />}
          connected={notionStatus?.connected ?? false}
          status={notionStatus ?? undefined}
          onConnect={handleNotionConnect}
          onDisconnect={handleNotionDisconnect}
          loading={notionLoading}
        >
          <DatabaseList
            databases={notionDatabases}
            loading={databasesLoading}
          />
        </IntegrationCard>

        {/* Future integrations - placeholder cards */}
        <IntegrationCard
          name="Obsidian"
          description="Sync your Obsidian vault to reference notes and documents."
          icon={<SNIcon name="books" size="md" />}
          connected={false}
          onConnect={() => toast.info('Obsidian integration coming soon!')}
          onDisconnect={() => {}}
        />

        <IntegrationCard
          name="Airtable"
          description="Connect Airtable bases for structured data management."
          icon={<SNIcon name="grid" size="md" />}
          connected={false}
          onConnect={() => toast.info('Airtable integration coming soon!')}
          onDisconnect={() => {}}
        />

        <IntegrationCard
          name="Google Sheets"
          description="Pull data from Google Sheets into your widgets."
          icon={<SNIcon name="file" size="md" />}
          connected={false}
          onConnect={() => toast.info('Google Sheets integration coming soon!')}
          onDisconnect={() => {}}
        />
      </div>
    </div>
  );
};

// ============================================
// Component-specific Styles
// ============================================

const integrationStyles: Record<string, React.CSSProperties> = {
  managerCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    marginBottom: 24,
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.15) 0%, rgba(59, 130, 246, 0.1) 100%)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    cursor: 'pointer',
    transition: 'all 200ms ease',
  },
  managerIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    background: 'rgba(139, 92, 246, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#a78bfa',
    flexShrink: 0,
  },
  managerInfo: {
    flex: 1,
    minWidth: 0,
  },
  managerTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  managerDescription: {
    fontSize: 13,
    color: '#94a3b8',
    margin: '4px 0 0',
  },
  cardList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  card: {
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.1)',
    overflow: 'hidden',
  },
  cardHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: 20,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    background: 'rgba(139, 92, 246, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#a78bfa',
    flexShrink: 0,
  },
  cardInfo: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  cardDescription: {
    fontSize: 13,
    color: '#94a3b8',
    margin: '4px 0 0',
  },
  connectedInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    fontSize: 12,
    color: '#4ade80',
  },
  cardActions: {
    display: 'flex',
    gap: 8,
    flexShrink: 0,
  },
  cardExpanded: {
    padding: '0 20px 20px',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
    marginTop: -4,
    paddingTop: 16,
  },
  loadingState: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    color: '#94a3b8',
    fontSize: 14,
  },
  spinner: {
    width: 20,
    height: 20,
    border: '2px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: 24,
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
  },
  databaseList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    margin: '0 0 12px',
  },
  databaseItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '10px 12px',
    background: 'rgba(15, 15, 25, 0.6)',
    borderRadius: 8,
  },
  databaseIcon: {
    width: 32,
    height: 32,
    borderRadius: 6,
    background: 'rgba(139, 92, 246, 0.1)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 16,
  },
  databaseInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  databaseTitle: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f1f5f9',
  },
  databaseMeta: {
    fontSize: 12,
    color: '#64748b',
  },
};

export default IntegrationsSettings;

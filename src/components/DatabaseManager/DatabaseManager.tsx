/**
 * StickerNest v2 - Database Manager
 *
 * Main Database Manager panel composition.
 * Features:
 * - Tab-based navigation (Sources, Integrations, Widgets, Browser)
 * - Data source management
 * - Integration connections (Notion, future: Obsidian, Google Sheets)
 * - Widget data binding management
 * - Data browser with pagination
 *
 * Tab Structure:
 * 1. Sources - View all data sources (user schemas, bridges, core)
 * 2. Integrations - Connect/disconnect external services
 * 3. Widgets - Manage widget-to-source bindings
 * 4. Browser - Browse and preview data
 */

import React, { useCallback, useEffect } from 'react';
import { Database, Plug, Puzzle, Table2, Archive } from 'lucide-react';
import { useDatabaseManagerStore, type DatabaseManagerTab } from '../../state/useDatabaseManagerStore';
import { useSchemaRegistryStore } from '../../state/useSchemaRegistryStore';
import { useAuth } from '../../contexts/AuthContext';
import { DataSourcesTab } from './DataSourcesTab';
import { IntegrationsTab } from './IntegrationsTab';
import { WidgetAccessTab } from './WidgetAccessTab';
import { DataBrowserTab } from './DataBrowserTab';
import { VaultTab } from './VaultTab';
import { CreateSchemaDialog } from './CreateSchemaDialog';
import './DatabaseManager.css';

// ============================================
// Types
// ============================================

interface TabConfig {
  id: DatabaseManagerTab;
  label: string;
  icon: React.ReactNode;
}

// ============================================
// Constants
// ============================================

const TABS: TabConfig[] = [
  { id: 'sources', label: 'Sources', icon: <Database size={14} /> },
  { id: 'integrations', label: 'Integrations', icon: <Plug size={14} /> },
  { id: 'widgets', label: 'Widgets', icon: <Puzzle size={14} /> },
  { id: 'browser', label: 'Browser', icon: <Table2 size={14} /> },
  { id: 'vault', label: 'Vault', icon: <Archive size={14} /> },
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
  },

  tabBar: {
    display: 'flex',
    gap: 2,
    padding: '4px 8px',
    height: 36,
    background: 'var(--lib-tab-bg, rgba(0, 0, 0, 0.15))',
    borderBottom: '1px solid var(--lib-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  tab: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: '4px 6px',
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 120ms ease',
    position: 'relative',
    minWidth: 0,
  },

  tabActive: {
    background: 'var(--lib-tab-active-bg, rgba(139, 92, 246, 0.15))',
  },

  tabHover: {
    background: 'var(--lib-tab-hover-bg, rgba(255, 255, 255, 0.05))',
  },

  tabIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'inherit',
    flexShrink: 0,
  },

  tabLabel: {
    fontSize: 11,
    fontWeight: 500,
    color: 'inherit',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  activeIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 24,
    height: 2,
    borderRadius: '2px 2px 0 0',
    background: 'var(--lib-tab-indicator-bg, linear-gradient(90deg, #8b5cf6 0%, #a78bfa 100%))',
  },

  tabContent: {
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
};

// ============================================
// Component
// ============================================

export const DatabaseManager: React.FC = () => {
  const { user } = useAuth();
  const activeTab = useDatabaseManagerStore((s) => s.activeTab);
  const setActiveTab = useDatabaseManagerStore((s) => s.setActiveTab);
  const isCreateSchemaDialogOpen = useDatabaseManagerStore((s) => s.isCreateSchemaDialogOpen);
  const closeCreateSchemaDialog = useDatabaseManagerStore((s) => s.closeCreateSchemaDialog);

  const initializeSchemaRegistry = useSchemaRegistryStore((s) => s.initialize);
  const fetchSchemas = useSchemaRegistryStore((s) => s.fetchSchemas);

  const [hoveredTab, setHoveredTab] = React.useState<DatabaseManagerTab | null>(null);

  // Initialize schema registry when user is available
  useEffect(() => {
    if (user?.id) {
      initializeSchemaRegistry(user.id);
      fetchSchemas();
    }
  }, [user?.id, initializeSchemaRegistry, fetchSchemas]);

  const handleTabClick = useCallback(
    (tabId: DatabaseManagerTab) => {
      setActiveTab(tabId);
    },
    [setActiveTab]
  );

  // Render tab content based on active tab
  const renderTabContent = () => {
    switch (activeTab) {
      case 'sources':
        return <DataSourcesTab />;
      case 'integrations':
        return <IntegrationsTab />;
      case 'widgets':
        return <WidgetAccessTab />;
      case 'browser':
        return <DataBrowserTab />;
      case 'vault':
        return <VaultTab />;
      default:
        return null;
    }
  };

  return (
    <>
      <div style={styles.container} className="database-manager">
        {/* Tab Bar */}
        <div style={styles.tabBar}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            const isHovered = hoveredTab === tab.id && !isActive;

            return (
              <button
                key={tab.id}
                style={{
                  ...styles.tab,
                  ...(isActive ? styles.tabActive : {}),
                  ...(isHovered ? styles.tabHover : {}),
                  color: isActive
                    ? 'var(--lib-tab-active-color, #a78bfa)'
                    : 'var(--lib-tab-inactive-color, rgba(255, 255, 255, 0.5))',
                }}
                onClick={() => handleTabClick(tab.id)}
                onMouseEnter={() => setHoveredTab(tab.id)}
                onMouseLeave={() => setHoveredTab(null)}
                title={tab.label}
              >
                <span style={styles.tabIcon}>{tab.icon}</span>
                <span style={styles.tabLabel}>{tab.label}</span>
                {isActive && <div style={styles.activeIndicator} />}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div style={styles.tabContent}>{renderTabContent()}</div>
      </div>

      {/* Create Schema Dialog */}
      {isCreateSchemaDialogOpen && (
        <CreateSchemaDialog
          isOpen={isCreateSchemaDialogOpen}
          onClose={closeCreateSchemaDialog}
        />
      )}
    </>
  );
};

export default DatabaseManager;

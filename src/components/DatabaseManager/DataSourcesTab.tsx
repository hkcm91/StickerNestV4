/**
 * StickerNest v2 - Data Sources Tab
 *
 * Displays all data sources in a unified view:
 * - User-defined schemas
 * - Notion databases (via bridge)
 * - Core stickers/widgets (system sources)
 *
 * Features:
 * - Grid layout with source cards
 * - Filter by source type
 * - Create new schema action
 * - Source details panel
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Database, Filter, Search } from 'lucide-react';
import {
  useDatabaseManagerStore,
  type DataSourceSummary,
  type DataSourceType,
} from '../../state/useDatabaseManagerStore';
import { useSchemaRegistryStore } from '../../state/useSchemaRegistryStore';
import { useAuth } from '../../contexts/AuthContext';
import { DataSourceCard } from './DataSourceCard';
import { DataSourceDetails } from './DataSourceDetails';
import { SourceTypeIcon } from './shared/SourceTypeIcon';

// ============================================
// Types
// ============================================

type FilterType = 'all' | DataSourceType;

// ============================================
// Core Data Sources (built-in)
// ============================================

const CORE_SOURCES: DataSourceSummary[] = [
  {
    id: 'core:stickers',
    type: 'core',
    name: 'stickers',
    displayName: 'Stickers Library',
    description: 'Built-in sticker assets and user uploads',
    fieldCount: 5,
    recordCount: 0,
    lastUpdated: null,
    status: 'active',
    icon: 'image',
  },
  {
    id: 'core:widgets',
    type: 'core',
    name: 'widgets',
    displayName: 'Widget Registry',
    description: 'Installed widget manifests and metadata',
    fieldCount: 8,
    recordCount: 0,
    lastUpdated: null,
    status: 'active',
    icon: 'puzzle',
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
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },

  title: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },

  searchContainer: {
    position: 'relative',
    flex: 1,
    maxWidth: 200,
  },

  searchIcon: {
    position: 'absolute',
    left: 8,
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    pointerEvents: 'none',
  },

  searchInput: {
    width: '100%',
    padding: '6px 8px 6px 28px',
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
    outline: 'none',
  },

  filterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '8px 12px',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  filterButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    fontSize: 11,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    background: 'transparent',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },

  filterButtonActive: {
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    color: 'var(--dm-accent, #8b5cf6)',
  },

  content: {
    flex: 1,
    display: 'flex',
    overflow: 'hidden',
  },

  sourceList: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },

  createButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    fontSize: 12,
    fontWeight: 500,
    color: 'white',
    background: 'var(--dm-accent, #8b5cf6)',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },

  emptyState: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    textAlign: 'center',
  },

  emptyIcon: {
    marginBottom: 16,
    opacity: 0.5,
    color: 'var(--dm-accent, #8b5cf6)',
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    margin: '0 0 8px 0',
  },

  emptyText: {
    fontSize: 12,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    margin: '0 0 16px 0',
    maxWidth: 240,
    lineHeight: 1.5,
  },
};

// ============================================
// Component
// ============================================

export const DataSourcesTab: React.FC = () => {
  const { user } = useAuth();

  // Store state
  const dataSources = useDatabaseManagerStore((s) => s.dataSources);
  const setDataSources = useDatabaseManagerStore((s) => s.setDataSources);
  const selectedSourceId = useDatabaseManagerStore((s) => s.selectedSourceId);
  const selectSource = useDatabaseManagerStore((s) => s.selectSource);
  const openCreateSchemaDialog = useDatabaseManagerStore((s) => s.openCreateSchemaDialog);
  const isLoading = useDatabaseManagerStore((s) => s.isLoading);
  const setLoading = useDatabaseManagerStore((s) => s.setLoading);

  // Schema registry state
  const schemas = useSchemaRegistryStore((s) => s.schemas);
  const schemasLoading = useSchemaRegistryStore((s) => s.isLoading);

  // Local state
  const [filter, setFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Aggregate data sources from different stores
  useEffect(() => {
    const aggregateSources = async () => {
      setLoading(true);

      try {
        // Convert user schemas to DataSourceSummary
        const userSchemaSources: DataSourceSummary[] = schemas.map((schema) => ({
          id: schema.id ?? `schema:${schema.namespace}.${schema.name}`,
          type: 'schema' as const,
          name: schema.name,
          displayName: schema.displayName ?? schema.name,
          namespace: schema.namespace,
          description: schema.description,
          fieldCount: schema.fields.length,
          recordCount: 0, // TODO: Query actual record count
          lastUpdated: schema.updatedAt ?? null,
          status: 'active' as const,
          icon: schema.icon,
        }));

        // TODO: Fetch Notion databases from bridge
        // const notionSources = await fetchNotionDatabases();

        // Combine all sources
        const allSources = [...userSchemaSources, ...CORE_SOURCES];
        setDataSources(allSources);
      } catch (error) {
        console.error('[DataSourcesTab] Failed to aggregate sources:', error);
      } finally {
        setLoading(false);
      }
    };

    aggregateSources();
  }, [schemas, setDataSources, setLoading]);

  // Filter and search sources
  const filteredSources = useMemo(() => {
    let sources = dataSources;

    // Apply type filter
    if (filter !== 'all') {
      sources = sources.filter((s) => s.type === filter);
    }

    // Apply search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      sources = sources.filter(
        (s) =>
          s.displayName.toLowerCase().includes(query) ||
          s.name.toLowerCase().includes(query) ||
          s.namespace?.toLowerCase().includes(query)
      );
    }

    return sources;
  }, [dataSources, filter, searchQuery]);

  // Group sources by type for display
  const groupedSources = useMemo(() => {
    const groups: Record<DataSourceType, DataSourceSummary[]> = {
      schema: [],
      bridge: [],
      core: [],
    };

    for (const source of filteredSources) {
      groups[source.type].push(source);
    }

    return groups;
  }, [filteredSources]);

  const handleSourceClick = useCallback(
    (source: DataSourceSummary) => {
      if (selectedSourceId === source.id) {
        selectSource(null, null);
      } else {
        selectSource(source.id, source.type);
      }
    },
    [selectedSourceId, selectSource]
  );

  const selectedSource = useMemo(
    () => dataSources.find((s) => s.id === selectedSourceId) ?? null,
    [dataSources, selectedSourceId]
  );

  const loading = isLoading || schemasLoading;

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.title}>Data Sources</span>
        </div>
        <button
          style={styles.createButton}
          onClick={openCreateSchemaDialog}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--dm-accent-hover, #a78bfa)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--dm-accent, #8b5cf6)';
          }}
        >
          <Plus size={14} />
          New Schema
        </button>
      </div>

      {/* Filter Bar */}
      <div style={styles.filterBar}>
        <button
          style={{
            ...styles.filterButton,
            ...(filter === 'all' ? styles.filterButtonActive : {}),
          }}
          onClick={() => setFilter('all')}
        >
          All
        </button>
        <button
          style={{
            ...styles.filterButton,
            ...(filter === 'schema' ? styles.filterButtonActive : {}),
          }}
          onClick={() => setFilter('schema')}
        >
          <SourceTypeIcon type="schema" size={12} />
          Schemas
        </button>
        <button
          style={{
            ...styles.filterButton,
            ...(filter === 'bridge' ? styles.filterButtonActive : {}),
          }}
          onClick={() => setFilter('bridge')}
        >
          <SourceTypeIcon type="bridge" size={12} />
          Integrations
        </button>
        <button
          style={{
            ...styles.filterButton,
            ...(filter === 'core' ? styles.filterButtonActive : {}),
          }}
          onClick={() => setFilter('core')}
        >
          <SourceTypeIcon type="core" size={12} />
          Core
        </button>

        <div style={{ flex: 1 }} />

        <div style={styles.searchContainer}>
          <Search size={12} style={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search sources..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={styles.searchInput}
          />
        </div>
      </div>

      {/* Content */}
      <div style={styles.content}>
        {loading ? (
          <div style={styles.emptyState}>
            <div className="dm-spinner" />
            <p style={{ ...styles.emptyText, marginTop: 12 }}>Loading sources...</p>
          </div>
        ) : filteredSources.length === 0 ? (
          <div style={styles.emptyState}>
            <Database size={48} style={styles.emptyIcon} />
            <h3 style={styles.emptyTitle}>No Data Sources</h3>
            <p style={styles.emptyText}>
              {searchQuery
                ? 'No sources match your search.'
                : 'Create a schema or connect an integration to get started.'}
            </p>
            {!searchQuery && (
              <button style={styles.createButton} onClick={openCreateSchemaDialog}>
                <Plus size={14} />
                Create Schema
              </button>
            )}
          </div>
        ) : (
          <div style={styles.sourceList}>
            {filteredSources.map((source) => (
              <DataSourceCard
                key={source.id}
                source={source}
                isSelected={selectedSourceId === source.id}
                onClick={() => handleSourceClick(source)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Details Panel */}
      {selectedSource && (
        <DataSourceDetails
          source={selectedSource}
          onClose={() => selectSource(null, null)}
        />
      )}
    </div>
  );
};

export default DataSourcesTab;

/**
 * StickerNest v2 - Data Browser Tab
 *
 * Browse and preview data from any data source.
 * Features:
 * - Source selection
 * - Filterable data table
 * - Pagination
 * - Search
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Database, Search, Filter, RefreshCw } from 'lucide-react';
import {
  useDatabaseManagerStore,
  type DataSourceSummary,
  type QueryFilter,
} from '../../state/useDatabaseManagerStore';
import { useSchemaRegistryStore } from '../../state/useSchemaRegistryStore';
import { useAuth } from '../../contexts/AuthContext';
import { DataAPIService } from '../../services/DataAPIService';
import { DataTable } from './DataTable';
import { DataFilters } from './DataFilters';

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
    gap: 8,
    padding: '12px',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  sourceSelect: {
    flex: 1,
    padding: '8px 12px',
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
    outline: 'none',
    cursor: 'pointer',
  },

  refreshButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    padding: 0,
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
    cursor: 'pointer',
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    transition: 'all 150ms ease',
  },

  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.1))',
  },

  searchContainer: {
    position: 'relative',
    flex: 1,
  },

  searchIcon: {
    position: 'absolute',
    left: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    pointerEvents: 'none',
  },

  searchInput: {
    width: '100%',
    padding: '6px 10px 6px 32px',
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
    outline: 'none',
  },

  filterButton: {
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

  filterButtonActive: {
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    borderColor: 'var(--dm-accent, rgba(139, 92, 246, 0.3))',
    color: 'var(--dm-accent, #8b5cf6)',
  },

  content: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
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
    margin: 0,
    maxWidth: 260,
    lineHeight: 1.5,
  },

  loadingState: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
  },
};

// ============================================
// Component
// ============================================

export const DataBrowserTab: React.FC = () => {
  const dataSources = useDatabaseManagerStore((s) => s.dataSources);
  const selectedSourceId = useDatabaseManagerStore((s) => s.selectedSourceId);
  const selectSource = useDatabaseManagerStore((s) => s.selectSource);
  // Extract primitive values to avoid object reference issues
  const browserPage = useDatabaseManagerStore((s) => s.browserPage);
  const browserPageSize = useDatabaseManagerStore((s) => s.browserPageSize);
  const browserFilters = useDatabaseManagerStore((s) => s.browserFilters);
  const browserData = useDatabaseManagerStore((s) => s.browserData);
  const browserTotalCount = useDatabaseManagerStore((s) => s.browserTotalCount);
  const browserLoading = useDatabaseManagerStore((s) => s.browserLoading);
  const setBrowserData = useDatabaseManagerStore((s) => s.setBrowserData);
  const setBrowserPage = useDatabaseManagerStore((s) => s.setBrowserPage);
  const setBrowserLoading = useDatabaseManagerStore((s) => s.setBrowserLoading);
  const addBrowserFilter = useDatabaseManagerStore((s) => s.addBrowserFilter);
  const removeBrowserFilter = useDatabaseManagerStore((s) => s.removeBrowserFilter);
  const clearBrowserFilters = useDatabaseManagerStore((s) => s.clearBrowserFilters);

  const schemas = useSchemaRegistryStore((s) => s.schemas);

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  // Get selected source
  const selectedSource = useMemo(
    () => dataSources.find((s) => s.id === selectedSourceId) ?? null,
    [dataSources, selectedSourceId]
  );

  // Get schema fields for selected source
  const sourceFields = useMemo(() => {
    if (!selectedSource || selectedSource.type !== 'schema') return [];

    const schema = schemas.find(
      (s) =>
        s.id === selectedSource.id ||
        (s.namespace === selectedSource.namespace && s.name === selectedSource.name)
    );

    return schema?.fields ?? [];
  }, [selectedSource, schemas]);

  // Initialize API service
  const { user } = useAuth();
  const api = useMemo(() => new DataAPIService(user?.id || 'demo-user'), [user?.id]);

  // Create a stable filters string for dependency tracking
  const filtersKey = useMemo(() => JSON.stringify(browserFilters), [browserFilters]);

  // Fetch data when source changes
  useEffect(() => {
    if (!selectedSourceId || !selectedSource) {
      setBrowserData([], 0);
      return;
    }

    const fetchData = async () => {
      setBrowserLoading(true);

      try {
        // Construct source object for DataAPI
        let sourceSchema = '';
        if (selectedSource.type === 'schema') {
          sourceSchema = `${selectedSource.namespace}.${selectedSource.name}`;
        } else if (selectedSource.type === 'core') {
          sourceSchema = `core.${selectedSource.name}`;
        } else if (selectedSource.type === 'bridge') {
          // Assuming bridge provider is stored in bridgeProvider field or inferred
          // For now, construct simplified bridge source string
          sourceSchema = `bridge.${selectedSource.bridgeProvider || 'generic'}.${selectedSource.id}`;
        }

        if (!sourceSchema) {
          throw new Error('Invalid source configuration');
        }

        const result = await api.query(
          { schema: sourceSchema },
          {
            limit: browserPageSize,
            offset: browserPage * browserPageSize,
            where: browserFilters,
          }
        );

        setBrowserData(result.data as Record<string, unknown>[], result.count);
      } catch (error) {
        console.error('[DataBrowserTab] Failed to fetch data:', error);
        // Don't clear data on error to prevent flashing, but maybe show toast
        setBrowserData([], 0);
      } finally {
        setBrowserLoading(false);
      }
    };

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedSourceId,
    browserPage,
    browserPageSize,
    filtersKey, // Use stable string instead of array reference
    // Don't include: selectedSource, api, setBrowserData, setBrowserLoading (stable functions)
  ]);

  // Handle source change
  const handleSourceChange = useCallback(
    (sourceId: string) => {
      if (sourceId === '') {
        selectSource(null, null);
      } else {
        const source = dataSources.find((s) => s.id === sourceId);
        if (source) {
          selectSource(source.id, source.type);
        }
      }
      setSearchQuery('');
      clearBrowserFilters();
    },
    [dataSources, selectSource, clearBrowserFilters]
  );

  // Handle refresh
  const handleRefresh = useCallback(() => {
    if (!selectedSourceId) return;
    // Re-fetch data
    setBrowserLoading(true);
    setTimeout(() => {
      setBrowserLoading(false);
    }, 500);
  }, [selectedSourceId, setBrowserLoading]);

  // Filter data by search (client-side for now)
  const filteredData = useMemo(() => {
    if (!searchQuery.trim()) return browserData;

    const query = searchQuery.toLowerCase();
    return browserData.filter((record: Record<string, unknown>) =>
      Object.values(record).some(
        (value) =>
          value !== null &&
          value !== undefined &&
          String(value).toLowerCase().includes(query)
      )
    );
  }, [browserData, searchQuery]);

  return (
    <div style={styles.container}>
      {/* Header - Source Selection */}
      <div style={styles.header}>
        <Database size={14} style={{ color: 'var(--dm-text-muted)' }} />
        <select
          value={selectedSourceId ?? ''}
          onChange={(e) => handleSourceChange(e.target.value)}
          style={styles.sourceSelect}
        >
          <option value="">Select a data source...</option>
          {dataSources
            .filter((s) => s.type === 'schema')
            .map((source) => (
              <option key={source.id} value={source.id}>
                {source.displayName} ({source.fieldCount} fields)
              </option>
            ))}
        </select>
        <button
          style={styles.refreshButton}
          onClick={handleRefresh}
          disabled={!selectedSourceId || browserState.loading}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
            e.currentTarget.style.color = 'var(--dm-text-primary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--dm-bg-card)';
            e.currentTarget.style.color = 'var(--dm-text-secondary)';
          }}
          title="Refresh data"
        >
          <RefreshCw size={14} />
        </button>
      </div>

      {/* Toolbar - Search & Filters */}
      {selectedSourceId && (
        <div style={styles.toolbar}>
          <div style={styles.searchContainer}>
            <Search size={12} style={styles.searchIcon} />
            <input
              type="text"
              placeholder="Search records..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={styles.searchInput}
            />
          </div>
          <button
            style={{
              ...styles.filterButton,
              ...(showFilters || browserState.filters.length > 0
                ? styles.filterButtonActive
                : {}),
            }}
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter size={12} />
            Filters
            {browserFilters.length > 0 && (
              <span>({browserFilters.length})</span>
            )}
          </button>
        </div>
      )}

      {/* Filters Panel */}
      {showFilters && selectedSourceId && (
        <DataFilters
          fields={sourceFields}
          filters={browserFilters}
          onAddFilter={addBrowserFilter}
          onRemoveFilter={removeBrowserFilter}
          onClearFilters={clearBrowserFilters}
        />
      )}

      {/* Content */}
      <div style={styles.content}>
        {!selectedSourceId ? (
          <div style={styles.emptyState}>
            <Database size={48} style={styles.emptyIcon} />
            <h3 style={styles.emptyTitle}>Select a Data Source</h3>
            <p style={styles.emptyText}>
              Choose a data source from the dropdown above to browse its records.
            </p>
          </div>
        ) : browserLoading ? (
          <div style={styles.loadingState}>
            <span className="dm-spinner" />
          </div>
        ) : filteredData.length === 0 ? (
          <div style={styles.emptyState}>
            <Database size={48} style={styles.emptyIcon} />
            <h3 style={styles.emptyTitle}>No Records</h3>
            <p style={styles.emptyText}>
              {searchQuery
                ? 'No records match your search.'
                : 'This data source has no records yet.'}
            </p>
          </div>
        ) : (
          <DataTable
            data={filteredData}
            fields={sourceFields}
            page={browserPage}
            pageSize={browserPageSize}
            totalCount={browserTotalCount}
            onPageChange={setBrowserPage}
          />
        )}
      </div>
    </div>
  );
};

export default DataBrowserTab;

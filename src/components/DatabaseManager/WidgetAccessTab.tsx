/**
 * StickerNest v2 - Widget Access Tab
 *
 * Manage widget-to-data-source bindings.
 * Features:
 * - View all bound widgets
 * - Filter by source
 * - Edit field mappings
 * - Create new bindings
 */

import React, { useCallback, useMemo, useState } from 'react';
import { Puzzle, Search, Filter, Plus, Link2, AlertCircle } from 'lucide-react';
import {
  useDatabaseManagerStore,
  type WidgetBindingSummary,
  type DataSourceSummary,
} from '../../state/useDatabaseManagerStore';
import { WidgetBindingRow } from './WidgetBindingRow';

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

  title: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },

  filterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  select: {
    flex: 1,
    padding: '6px 10px',
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
    outline: 'none',
    cursor: 'pointer',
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

  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },

  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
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
    maxWidth: 260,
    lineHeight: 1.5,
  },

  infoCard: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.1))',
    border: '1px solid var(--dm-accent, rgba(139, 92, 246, 0.2))',
    borderRadius: 8,
    marginBottom: 16,
  },

  infoIcon: {
    color: 'var(--dm-accent, #8b5cf6)',
    flexShrink: 0,
    marginTop: 2,
  },

  infoContent: {
    flex: 1,
  },

  infoTitle: {
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    margin: '0 0 4px 0',
  },

  infoText: {
    fontSize: 11,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    margin: 0,
    lineHeight: 1.4,
  },
};

// ============================================
// Mock Data (until real bindings are implemented)
// ============================================

const MOCK_BINDINGS: WidgetBindingSummary[] = [
  // This will be populated from actual widget instances on canvases
];

// ============================================
// Component
// ============================================

export const WidgetAccessTab: React.FC = () => {
  const dataSources = useDatabaseManagerStore((s) => s.dataSources);
  const widgetBindings = useDatabaseManagerStore((s) => s.widgetBindings);

  // Local state
  const [selectedSourceId, setSelectedSourceId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter bindings
  const filteredBindings = useMemo(() => {
    let bindings = widgetBindings;

    // Filter by source
    if (selectedSourceId !== 'all') {
      bindings = bindings.filter((b) => b.sourceId === selectedSourceId);
    }

    // Filter by search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      bindings = bindings.filter(
        (b) =>
          b.widgetName.toLowerCase().includes(query) ||
          b.sourceName.toLowerCase().includes(query)
      );
    }

    return bindings;
  }, [widgetBindings, selectedSourceId, searchQuery]);

  // Get user schemas for dropdown
  const userSchemas = useMemo(
    () => dataSources.filter((s) => s.type === 'schema'),
    [dataSources]
  );

  const handleUpdateMapping = useCallback(
    (bindingId: string, fieldMappings: Record<string, string>) => {
      // TODO: Update binding via store/service
      console.log('[WidgetAccessTab] Update mapping:', bindingId, fieldMappings);
    },
    []
  );

  const handleRemoveBinding = useCallback((bindingId: string) => {
    // TODO: Remove binding via store/service
    console.log('[WidgetAccessTab] Remove binding:', bindingId);
  }, []);

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>Widget Bindings</span>
      </div>

      {/* Filter Bar */}
      <div style={styles.filterBar}>
        <Filter size={12} style={{ color: 'var(--dm-text-muted)' }} />
        <select
          value={selectedSourceId}
          onChange={(e) => setSelectedSourceId(e.target.value)}
          style={styles.select}
        >
          <option value="all">All Sources</option>
          {dataSources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.displayName}
            </option>
          ))}
        </select>

        <div style={styles.searchContainer}>
          <Search size={12} style={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search widgets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={styles.searchInput}
          />
        </div>
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* Info Card */}
        <div style={styles.infoCard}>
          <Link2 size={16} style={styles.infoIcon} />
          <div style={styles.infoContent}>
            <h4 style={styles.infoTitle}>Widget Data Bindings</h4>
            <p style={styles.infoText}>
              Widgets on your canvases can be bound to data sources. When you add a
              data-enabled widget, it will appear here. You can then configure which
              fields from your data sources map to widget inputs.
            </p>
          </div>
        </div>

        {filteredBindings.length === 0 ? (
          <div style={styles.emptyState}>
            <Puzzle size={48} style={styles.emptyIcon} />
            <h3 style={styles.emptyTitle}>No Widget Bindings</h3>
            <p style={styles.emptyText}>
              {searchQuery
                ? 'No bindings match your search.'
                : 'Add data-enabled widgets to your canvas and bind them to data sources to see them here.'}
            </p>
          </div>
        ) : (
          <div style={styles.list}>
            {filteredBindings.map((binding) => (
              <WidgetBindingRow
                key={binding.id}
                binding={binding}
                dataSources={dataSources}
                onUpdateMapping={(mappings) =>
                  handleUpdateMapping(binding.id, mappings)
                }
                onRemove={() => handleRemoveBinding(binding.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default WidgetAccessTab;

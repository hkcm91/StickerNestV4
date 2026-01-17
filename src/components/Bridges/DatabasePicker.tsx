/**
 * DatabasePicker Component
 *
 * Grid/list view of Notion databases with search functionality.
 * Allows users to browse, search, and select a database to connect.
 */

import React, { useState, useMemo, useCallback } from 'react';
import type { NotionDatabase, NotionPropertyType } from '../../services/bridges/types';
import { NotionFieldBadge } from './NotionFieldIcon';

// ============================================
// Styles
// ============================================

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--spacing-3, 12px)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--spacing-2, 8px)',
  },
  searchContainer: {
    position: 'relative' as const,
    flex: 1,
    maxWidth: '300px',
  },
  searchInput: {
    width: '100%',
    padding: 'var(--spacing-2, 8px) var(--spacing-3, 12px)',
    paddingLeft: '36px',
    borderRadius: 'var(--radius-md, 8px)',
    border: '1px solid var(--border-color, rgba(255, 255, 255, 0.2))',
    backgroundColor: 'var(--surface-secondary, rgba(255, 255, 255, 0.05))',
    color: 'var(--text-primary, #fff)',
    fontSize: 'var(--font-size-sm, 14px)',
    outline: 'none',
    transition: 'border-color 0.2s, box-shadow 0.2s',
  },
  searchIcon: {
    position: 'absolute' as const,
    left: '12px',
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--text-tertiary, rgba(255, 255, 255, 0.5))',
    pointerEvents: 'none' as const,
  },
  viewToggle: {
    display: 'flex',
    gap: '4px',
    padding: '2px',
    borderRadius: 'var(--radius-sm, 6px)',
    backgroundColor: 'var(--surface-secondary, rgba(255, 255, 255, 0.05))',
  },
  viewButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '32px',
    height: '32px',
    borderRadius: 'var(--radius-sm, 6px)',
    border: 'none',
    backgroundColor: 'transparent',
    color: 'var(--text-tertiary, rgba(255, 255, 255, 0.5))',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  viewButtonActive: {
    backgroundColor: 'var(--accent-primary, #6366f1)',
    color: '#fff',
  },
  gridView: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
    gap: 'var(--spacing-3, 12px)',
    maxHeight: '400px',
    overflowY: 'auto' as const,
    padding: '4px',
  },
  listView: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--spacing-2, 8px)',
    maxHeight: '400px',
    overflowY: 'auto' as const,
    padding: '4px',
  },
  databaseCard: {
    display: 'flex',
    flexDirection: 'column' as const,
    padding: 'var(--spacing-3, 12px)',
    borderRadius: 'var(--radius-md, 8px)',
    backgroundColor: 'var(--surface-secondary, rgba(255, 255, 255, 0.05))',
    border: '2px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  databaseCardSelected: {
    borderColor: 'var(--accent-primary, #6366f1)',
    backgroundColor: 'var(--accent-bg, rgba(99, 102, 241, 0.1))',
  },
  databaseCardHover: {
    backgroundColor: 'var(--surface-hover, rgba(255, 255, 255, 0.08))',
  },
  databaseRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3, 12px)',
    padding: 'var(--spacing-3, 12px)',
    borderRadius: 'var(--radius-md, 8px)',
    backgroundColor: 'var(--surface-secondary, rgba(255, 255, 255, 0.05))',
    border: '2px solid transparent',
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  databaseHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2, 8px)',
    marginBottom: 'var(--spacing-2, 8px)',
  },
  databaseIcon: {
    fontSize: '24px',
    lineHeight: 1,
  },
  databaseIconSmall: {
    fontSize: '20px',
    lineHeight: 1,
  },
  databaseTitle: {
    fontSize: 'var(--font-size-sm, 14px)',
    fontWeight: 600,
    color: 'var(--text-primary, #fff)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  databaseMeta: {
    fontSize: 'var(--font-size-xs, 12px)',
    color: 'var(--text-tertiary, rgba(255, 255, 255, 0.5))',
    marginBottom: 'var(--spacing-2, 8px)',
  },
  propertyList: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '4px',
  },
  propertyListRow: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    gap: '4px',
    marginLeft: 'auto',
    maxWidth: '200px',
    justifyContent: 'flex-end',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--spacing-6, 24px)',
    textAlign: 'center' as const,
    color: 'var(--text-secondary, rgba(255, 255, 255, 0.7))',
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--spacing-6, 24px)',
    color: 'var(--text-secondary, rgba(255, 255, 255, 0.7))',
  },
  infoRow: {
    flex: 1,
    minWidth: 0,
  },
};

// ============================================
// Icons
// ============================================

const SearchIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8" />
    <path d="M21 21l-4.35-4.35" />
  </svg>
);

const GridIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <rect x="14" y="14" width="7" height="7" rx="1" />
  </svg>
);

const ListIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <rect x="3" y="4" width="18" height="4" rx="1" />
    <rect x="3" y="10" width="18" height="4" rx="1" />
    <rect x="3" y="16" width="18" height="4" rx="1" />
  </svg>
);

const DatabaseIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
  </svg>
);

// ============================================
// Helper Functions
// ============================================

const getDatabaseIcon = (database: NotionDatabase): string => {
  if (database.icon?.type === 'emoji' && database.icon.emoji) {
    return database.icon.emoji;
  }
  return '';
};

const getPropertyTypes = (database: NotionDatabase): NotionPropertyType[] => {
  const types = new Set<NotionPropertyType>();
  Object.values(database.properties).forEach((prop) => {
    types.add(prop.type);
  });
  return Array.from(types).slice(0, 5); // Show max 5 types
};

const formatDate = (dateStr?: string): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

// ============================================
// Component Props
// ============================================

export type DatabasePickerView = 'grid' | 'list';

export interface DatabasePickerProps {
  /** List of databases to display */
  databases: NotionDatabase[];
  /** Currently selected database ID */
  selectedId: string | null;
  /** Callback when a database is selected */
  onSelect: (database: NotionDatabase) => void;
  /** Loading state */
  isLoading?: boolean;
  /** Initial view mode */
  defaultView?: DatabasePickerView;
  /** Show view toggle */
  showViewToggle?: boolean;
  /** Show search input */
  showSearch?: boolean;
  /** Additional CSS class */
  className?: string;
}

// ============================================
// Component
// ============================================

export const DatabasePicker: React.FC<DatabasePickerProps> = ({
  databases,
  selectedId,
  onSelect,
  isLoading = false,
  defaultView = 'grid',
  showViewToggle = true,
  showSearch = true,
  className,
}) => {
  const [view, setView] = useState<DatabasePickerView>(defaultView);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Filter databases by search query
  const filteredDatabases = useMemo(() => {
    if (!searchQuery.trim()) return databases;
    const query = searchQuery.toLowerCase();
    return databases.filter((db) =>
      db.title.toLowerCase().includes(query) ||
      Object.values(db.properties).some((prop) =>
        prop.name.toLowerCase().includes(query)
      )
    );
  }, [databases, searchQuery]);

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, []);

  // Loading state
  if (isLoading) {
    return (
      <div style={styles.loading}>
        Loading databases...
      </div>
    );
  }

  // Empty state
  if (databases.length === 0) {
    return (
      <div style={styles.emptyState}>
        <DatabaseIcon size={32} />
        <p style={{ marginTop: '8px' }}>No databases found</p>
        <p style={{ fontSize: '12px', opacity: 0.7 }}>
          Make sure you have shared databases with the Notion integration.
        </p>
      </div>
    );
  }

  // No search results
  if (filteredDatabases.length === 0) {
    return (
      <div style={styles.container} className={className}>
        {/* Header with search */}
        <div style={styles.header}>
          {showSearch && (
            <div style={styles.searchContainer}>
              <span style={styles.searchIcon}>
                <SearchIcon size={16} />
              </span>
              <input
                type="text"
                placeholder="Search databases..."
                value={searchQuery}
                onChange={handleSearchChange}
                style={styles.searchInput}
              />
            </div>
          )}
        </div>

        <div style={styles.emptyState}>
          <p>No databases match "{searchQuery}"</p>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container} className={className}>
      {/* Header with search and view toggle */}
      <div style={styles.header}>
        {showSearch && (
          <div style={styles.searchContainer}>
            <span style={styles.searchIcon}>
              <SearchIcon size={16} />
            </span>
            <input
              type="text"
              placeholder="Search databases..."
              value={searchQuery}
              onChange={handleSearchChange}
              style={styles.searchInput}
            />
          </div>
        )}

        {showViewToggle && (
          <div style={styles.viewToggle}>
            <button
              onClick={() => setView('grid')}
              style={{
                ...styles.viewButton,
                ...(view === 'grid' ? styles.viewButtonActive : {}),
              }}
              title="Grid view"
            >
              <GridIcon size={16} />
            </button>
            <button
              onClick={() => setView('list')}
              style={{
                ...styles.viewButton,
                ...(view === 'list' ? styles.viewButtonActive : {}),
              }}
              title="List view"
            >
              <ListIcon size={16} />
            </button>
          </div>
        )}
      </div>

      {/* Database list */}
      {view === 'grid' ? (
        <div style={styles.gridView}>
          {filteredDatabases.map((database) => {
            const isSelected = selectedId === database.id;
            const isHovered = hoveredId === database.id;
            const icon = getDatabaseIcon(database);
            const propertyTypes = getPropertyTypes(database);

            return (
              <div
                key={database.id}
                onClick={() => onSelect(database)}
                onMouseEnter={() => setHoveredId(database.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  ...styles.databaseCard,
                  ...(isSelected ? styles.databaseCardSelected : {}),
                  ...(isHovered && !isSelected ? styles.databaseCardHover : {}),
                }}
              >
                <div style={styles.databaseHeader}>
                  {icon ? (
                    <span style={styles.databaseIcon}>{icon}</span>
                  ) : (
                    <DatabaseIcon size={24} />
                  )}
                  <span style={styles.databaseTitle}>{database.title}</span>
                </div>

                {database.lastEditedTime && (
                  <div style={styles.databaseMeta}>
                    Edited {formatDate(database.lastEditedTime)}
                  </div>
                )}

                <div style={styles.propertyList}>
                  {propertyTypes.map((type) => (
                    <NotionFieldBadge
                      key={type}
                      type={type}
                      size={12}
                      showLabel={false}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div style={styles.listView}>
          {filteredDatabases.map((database) => {
            const isSelected = selectedId === database.id;
            const isHovered = hoveredId === database.id;
            const icon = getDatabaseIcon(database);
            const propertyTypes = getPropertyTypes(database);

            return (
              <div
                key={database.id}
                onClick={() => onSelect(database)}
                onMouseEnter={() => setHoveredId(database.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  ...styles.databaseRow,
                  ...(isSelected ? styles.databaseCardSelected : {}),
                  ...(isHovered && !isSelected ? styles.databaseCardHover : {}),
                }}
              >
                {icon ? (
                  <span style={styles.databaseIconSmall}>{icon}</span>
                ) : (
                  <DatabaseIcon size={20} />
                )}

                <div style={styles.infoRow}>
                  <span style={styles.databaseTitle}>{database.title}</span>
                  {database.lastEditedTime && (
                    <span style={{ ...styles.databaseMeta, marginLeft: '8px' }}>
                      Edited {formatDate(database.lastEditedTime)}
                    </span>
                  )}
                </div>

                <div style={styles.propertyListRow}>
                  {propertyTypes.map((type) => (
                    <NotionFieldBadge
                      key={type}
                      type={type}
                      size={12}
                      showLabel={false}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default DatabasePicker;

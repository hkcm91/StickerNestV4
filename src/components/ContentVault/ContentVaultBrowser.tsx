/**
 * Content Vault Browser Panel
 *
 * Main browser component for navigating and managing content vault items.
 * Supports filtering by type, tags, search, and hierarchical navigation.
 */

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { SNInput } from '../../shared-ui/SNInput';
import { SNTooltip } from '../../shared-ui/SNTooltip';
import { useContentVaultStore, selectItemsGroupedByType, selectIsLoading } from '../../state/useContentVaultStore';
import { useAuth } from '../../contexts/AuthContext';
import { ContentItemCard } from './ContentItemCard';
import { ContentTagChip } from './ContentTagChip';
import type { ContentItem, ContentType, ContentSearchParams } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface ContentVaultBrowserProps {
  /** Whether the panel is open */
  isOpen?: boolean;
  /** Callback when panel is closed */
  onClose?: () => void;
  /** Filter to specific content types */
  filterContentTypes?: string[];
  /** Callback when an item is selected */
  onSelectItem?: (item: ContentItem) => void;
  /** Whether to show in compact mode */
  compact?: boolean;
  /** Selection mode: single or multi */
  selectionMode?: 'single' | 'multi';
}

type ViewMode = 'list' | 'grid';
type SortMode = 'recent' | 'name' | 'type' | 'created';

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  panel: {
    display: 'flex',
    flexDirection: 'column',
    width: '100%',
    height: '100%',
    background: 'var(--sn-glass-bg, rgba(15, 15, 36, 0.8))',
    backdropFilter: 'blur(12px)',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderRadius: 'var(--sn-radius-xl, 16px)',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(0, 0, 0, 0.2)',
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--sn-text-primary, #f0f4f8)',
    margin: 0,
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  searchBar: {
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  filters: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    flexWrap: 'wrap',
  },
  filterChip: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 10px',
    background: 'rgba(139, 92, 246, 0.15)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 999,
    fontSize: 12,
    color: 'var(--sn-text-primary)',
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  filterChipActive: {
    background: 'rgba(139, 92, 246, 0.3)',
    border: '1px solid rgba(139, 92, 246, 0.5)',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },
  contentGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
    gap: 12,
  },
  contentList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  groupHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 4px',
    marginTop: 12,
    marginBottom: 4,
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
    cursor: 'pointer',
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--sn-text-secondary, #94a3b8)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  groupCount: {
    fontSize: 11,
    color: 'var(--sn-text-muted, #64748b)',
    background: 'rgba(255, 255, 255, 0.05)',
    padding: '2px 6px',
    borderRadius: 999,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
    color: 'var(--sn-text-secondary)',
  },
  emptyIcon: {
    opacity: 0.5,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: 500,
  },
  emptySubtitle: {
    fontSize: 12,
    color: 'var(--sn-text-muted)',
    textAlign: 'center',
  },
  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 16px',
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(0, 0, 0, 0.2)',
  },
  footerInfo: {
    fontSize: 12,
    color: 'var(--sn-text-muted)',
  },
};

// ============================================
// Content Type Icons
// ============================================

const contentTypeIcons: Record<string, string> = {
  doc: 'file-text',
  note: 'sticky-note',
  recipe: 'chef-hat',
  character: 'user',
  setting: 'map',
  book: 'book-open',
  music: 'music',
  sheet: 'table',
  todo: 'check-square',
  finding: 'flask-conical',
};

// ============================================
// Component
// ============================================

export const ContentVaultBrowser: React.FC<ContentVaultBrowserProps> = ({
  isOpen = true,
  onClose,
  filterContentTypes,
  onSelectItem,
  compact = false,
  selectionMode = 'single',
}) => {
  const { user } = useAuth();

  // Store state
  const items = useContentVaultStore((s) => s.items);
  const contentTypes = useContentVaultStore((s) => s.contentTypes);
  const tags = useContentVaultStore((s) => s.tags);
  const isLoading = useContentVaultStore(selectIsLoading);
  const error = useContentVaultStore((s) => s.error);
  const searchResults = useContentVaultStore((s) => s.searchResults);

  // Store actions
  const initialize = useContentVaultStore((s) => s.initialize);
  const fetchItems = useContentVaultStore((s) => s.fetchItems);
  const fetchContentTypes = useContentVaultStore((s) => s.fetchContentTypes);
  const search = useContentVaultStore((s) => s.search);
  const clearSearch = useContentVaultStore((s) => s.clearSearch);

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTypeFilters, setActiveTypeFilters] = useState<Set<string>>(
    new Set(filterContentTypes || [])
  );
  const [activeTagFilters, setActiveTagFilters] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [sortMode, setSortMode] = useState<SortMode>('recent');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());

  // Initialize on mount
  useEffect(() => {
    if (user?.id) {
      initialize(user.id);
      fetchContentTypes();
      fetchItems();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery.trim()) {
        search({
          query: searchQuery,
          contentType: activeTypeFilters.size === 1 ? Array.from(activeTypeFilters)[0] : undefined,
          tagSlugs: activeTagFilters.size > 0 ? Array.from(activeTagFilters) : undefined,
        });
      } else {
        clearSearch();
      }
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, activeTypeFilters, activeTagFilters]);

  // Process and filter items
  const processedItems = useMemo(() => {
    let result = searchQuery ? searchResults.map(r => items.find(i => i.id === r.id)).filter(Boolean) as ContentItem[] : items;

    // Apply type filters
    if (activeTypeFilters.size > 0) {
      result = result.filter(item => activeTypeFilters.has(item.contentTypeSlug));
    }

    // Sort
    switch (sortMode) {
      case 'name':
        result = [...result].sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'type':
        result = [...result].sort((a, b) => a.contentTypeSlug.localeCompare(b.contentTypeSlug));
        break;
      case 'created':
        result = [...result].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      case 'recent':
      default:
        result = [...result].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    return result;
  }, [items, searchResults, searchQuery, activeTypeFilters, sortMode]);

  // Group items by type
  const groupedItems = useMemo(() => {
    if (sortMode !== 'type') return null;

    const groups: Record<string, ContentItem[]> = {};
    for (const item of processedItems) {
      const type = item.contentTypeSlug;
      if (!groups[type]) groups[type] = [];
      groups[type].push(item);
    }
    return groups;
  }, [processedItems, sortMode]);

  // Handlers
  const handleTypeFilterToggle = useCallback((typeSlug: string) => {
    setActiveTypeFilters(prev => {
      const next = new Set(prev);
      if (next.has(typeSlug)) {
        next.delete(typeSlug);
      } else {
        next.add(typeSlug);
      }
      return next;
    });
  }, []);

  const handleGroupToggle = useCallback((group: string) => {
    setCollapsedGroups(prev => {
      const next = new Set(prev);
      if (next.has(group)) {
        next.delete(group);
      } else {
        next.add(group);
      }
      return next;
    });
  }, []);

  const handleItemSelect = useCallback((item: ContentItem) => {
    if (selectionMode === 'single') {
      setSelectedItems(new Set([item.id]));
      onSelectItem?.(item);
    } else {
      setSelectedItems(prev => {
        const next = new Set(prev);
        if (next.has(item.id)) {
          next.delete(item.id);
        } else {
          next.add(item.id);
        }
        return next;
      });
    }
  }, [selectionMode, onSelectItem]);

  // Get available content types for filter
  const availableTypes = useMemo(() => {
    if (filterContentTypes) {
      return contentTypes.filter(ct => filterContentTypes.includes(ct.slug));
    }
    return contentTypes;
  }, [contentTypes, filterContentTypes]);

  if (!isOpen) return null;

  // Render content list/grid
  const renderContent = () => {
    if (isLoading) {
      return (
        <div style={styles.loadingState}>
          <SNIcon name="loader" size="lg" spin />
          <span style={{ color: 'var(--sn-text-secondary)', fontSize: 13 }}>
            Loading content...
          </span>
        </div>
      );
    }

    if (processedItems.length === 0) {
      return (
        <div style={styles.emptyState}>
          <SNIcon name="folder-open" size="xl" style={styles.emptyIcon} />
          <div style={styles.emptyTitle}>
            {searchQuery ? 'No results found' : 'No content yet'}
          </div>
          <div style={styles.emptySubtitle}>
            {searchQuery
              ? 'Try adjusting your search or filters'
              : 'Create your first content item to get started'}
          </div>
          {!searchQuery && (
            <SNButton variant="primary" size="sm" leftIcon="plus">
              Create Content
            </SNButton>
          )}
        </div>
      );
    }

    const containerStyle = viewMode === 'grid' ? styles.contentGrid : styles.contentList;

    // Grouped view
    if (groupedItems) {
      return (
        <div>
          {Object.entries(groupedItems).map(([type, typeItems]) => {
            const typeInfo = contentTypes.find(ct => ct.slug === type);
            const isCollapsed = collapsedGroups.has(type);

            return (
              <div key={type}>
                <div
                  style={styles.groupHeader}
                  onClick={() => handleGroupToggle(type)}
                >
                  <SNIcon
                    name={isCollapsed ? 'chevron-right' : 'chevron-down'}
                    size="sm"
                  />
                  <SNIcon
                    name={contentTypeIcons[type] || 'file'}
                    size="sm"
                  />
                  <span style={styles.groupTitle}>
                    {typeInfo?.displayName || type}
                  </span>
                  <span style={styles.groupCount}>{typeItems.length}</span>
                </div>
                {!isCollapsed && (
                  <div style={containerStyle}>
                    {typeItems.map(item => (
                      <ContentItemCard
                        key={item.id}
                        item={item}
                        viewMode={viewMode}
                        isSelected={selectedItems.has(item.id)}
                        onClick={() => handleItemSelect(item)}
                        compact={compact}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    // Flat view
    return (
      <div style={containerStyle}>
        {processedItems.map(item => (
          <ContentItemCard
            key={item.id}
            item={item}
            viewMode={viewMode}
            isSelected={selectedItems.has(item.id)}
            onClick={() => handleItemSelect(item)}
            compact={compact}
          />
        ))}
      </div>
    );
  };

  return (
    <div style={styles.panel}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerTitle}>
          <SNIcon name="vault" size="md" />
          <h3 style={styles.title}>Content Vault</h3>
        </div>
        <div style={styles.headerActions}>
          <SNTooltip content="List view">
            <SNIconButton
              icon="list"
              size="sm"
              variant={viewMode === 'list' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('list')}
            />
          </SNTooltip>
          <SNTooltip content="Grid view">
            <SNIconButton
              icon="grid"
              size="sm"
              variant={viewMode === 'grid' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('grid')}
            />
          </SNTooltip>
          <SNTooltip content="Create new">
            <SNIconButton
              icon="plus"
              size="sm"
              variant="ghost"
            />
          </SNTooltip>
          {onClose && (
            <SNIconButton
              icon="x"
              size="sm"
              variant="ghost"
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {/* Search */}
      <div style={styles.searchBar}>
        <SNInput
          placeholder="Search content..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          leftElement={<SNIcon name="search" size="sm" />}
          rightElement={
            searchQuery ? (
              <SNIconButton
                icon="x"
                size="xs"
                variant="ghost"
                onClick={() => setSearchQuery('')}
              />
            ) : undefined
          }
        />
      </div>

      {/* Type Filters */}
      {availableTypes.length > 1 && (
        <div style={styles.filters}>
          {availableTypes.map(type => (
            <span
              key={type.slug}
              style={{
                ...styles.filterChip,
                ...(activeTypeFilters.has(type.slug) ? styles.filterChipActive : {}),
              }}
              onClick={() => handleTypeFilterToggle(type.slug)}
            >
              <SNIcon name={contentTypeIcons[type.slug] || 'file'} size="xs" />
              {type.displayName}
            </span>
          ))}
        </div>
      )}

      {/* Content */}
      <div style={styles.content}>
        {renderContent()}
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <span style={styles.footerInfo}>
          {processedItems.length} item{processedItems.length !== 1 ? 's' : ''}
          {selectedItems.size > 0 && ` • ${selectedItems.size} selected`}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <SNButton
            variant="ghost"
            size="sm"
            onClick={() => setSortMode(sortMode === 'recent' ? 'name' : sortMode === 'name' ? 'type' : 'recent')}
            leftIcon={sortMode === 'recent' ? 'clock' : sortMode === 'name' ? 'a-arrow-down' : 'folder'}
          >
            {sortMode === 'recent' ? 'Recent' : sortMode === 'name' ? 'Name' : 'Type'}
          </SNButton>
        </div>
      </div>
    </div>
  );
};

export default ContentVaultBrowser;

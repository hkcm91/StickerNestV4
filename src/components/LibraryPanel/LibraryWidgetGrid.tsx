/**
 * StickerNest v2 - Library Widget Grid
 *
 * Displays widgets in a compact, responsive grid layout.
 * Features:
 * - Compact 100px cards (WidgetCardV3)
 * - Horizontal scrolling filter chips
 * - 3-4 cards per row layout
 * - Search filtering
 * - Drag-to-canvas support
 * - Source filtering (builtin, installed, uploaded)
 */

import React, { useMemo, useState, useCallback } from 'react';
import { Search, Upload, ChevronDown, ChevronRight, Plus, Filter } from 'lucide-react';
import { WidgetCardV3 } from './WidgetCardV3';
import { useLibraryStore } from '../../state/useLibraryStore';
import { useIsMobile } from '../../hooks/useResponsive';
import type { WidgetManifest } from '../../types/manifest';
import type { WidgetType, WidgetCategory } from '../../types/library';
import './LibraryTheme.css';
import { WidgetEditModal } from './WidgetEditModal';

// ============================================
// Types
// ============================================

interface LibraryWidgetGridProps {
  /** Widget manifests to display */
  widgets: Map<string, WidgetManifest>;
  /** Handler when widget is added to canvas */
  onAddWidget?: (widgetId: string) => void;
  /** Handler when widget details are requested */
  onShowDetails?: (widgetId: string) => void;
  /** Handler for opening upload modal */
  onOpenUpload?: () => void;
}

interface CategoryGroup {
  category: WidgetCategory | 'uncategorized';
  label: string;
  widgets: Array<{ id: string; manifest: WidgetManifest }>;
}

// ============================================
// Constants
// ============================================

const CATEGORY_LABELS: Record<string, string> = {
  display: 'Display',
  controls: 'Controls',
  media: 'Media',
  'canvas-tools': 'Canvas Tools',
  'vector-tools': 'Vector Tools',
  timers: 'Timers',
  communication: 'Communication',
  containers: 'Containers',
  'ai-tools': 'AI Tools',
  data: 'Data',
  layout: 'Layout',
  social: 'Social',
  games: 'Games',
  spatial: 'Spatial & VR',
  utility: 'Utility',
  custom: 'Custom',
  uncategorized: 'Other',
};

/** Filter chips for horizontal scroll */
const FILTER_CHIPS = [
  { id: 'all', label: 'All' },
  { id: 'ai-tools', label: 'AI' },
  { id: 'media', label: 'Media' },
  { id: 'canvas-tools', label: 'Canvas' },
  { id: 'controls', label: 'Controls' },
  { id: 'display', label: 'Display' },
  { id: 'data', label: 'Data' },
  { id: 'social', label: 'Social' },
  { id: 'spatial', label: 'Spatial' },
  { id: 'utility', label: 'Utility' },
];

/** Source filter options */
const SOURCE_FILTERS = [
  { id: 'all', label: 'All Sources' },
  { id: 'builtin', label: 'Built-in' },
  { id: 'installed', label: 'Installed' },
  { id: 'uploaded', label: 'Uploaded' },
] as const;

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },

  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    borderBottom: '1px solid var(--lib-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  searchContainer: {
    flex: 1,
    position: 'relative',
  },

  searchInput: {
    width: '100%',
    height: 32,
    padding: '0 12px 0 32px',
    background: 'var(--lib-search-bg, rgba(255, 255, 255, 0.05))',
    border: '1px solid var(--lib-search-border, rgba(255, 255, 255, 0.1))',
    borderRadius: 'var(--lib-search-radius, 6px)',
    color: 'var(--lib-search-color, #f1f5f9)',
    fontSize: 12,
    outline: 'none',
    transition: 'all 120ms ease',
  },

  searchIcon: {
    position: 'absolute',
    left: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--lib-search-icon-color, rgba(255, 255, 255, 0.4))',
    pointerEvents: 'none',
  },

  uploadButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    padding: 0,
    background: 'var(--lib-chip-bg, rgba(255, 255, 255, 0.05))',
    border: '1px solid var(--lib-chip-border, rgba(255, 255, 255, 0.1))',
    borderRadius: 6,
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    transition: 'all 120ms ease',
  },

  chipScrollContainer: {
    padding: '0 12px 8px',
    borderBottom: '1px solid var(--lib-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  chipScroll: {
    display: 'flex',
    gap: 6,
    overflowX: 'auto',
    scrollbarWidth: 'none',
    msOverflowStyle: 'none',
  },

  chip: {
    display: 'flex',
    alignItems: 'center',
    height: 26,
    padding: '0 10px',
    background: 'var(--lib-chip-bg, rgba(255, 255, 255, 0.05))',
    border: '1px solid var(--lib-chip-border, rgba(255, 255, 255, 0.1))',
    borderRadius: 13,
    color: 'var(--lib-chip-color, rgba(255, 255, 255, 0.6))',
    fontSize: 11,
    fontWeight: 500,
    whiteSpace: 'nowrap',
    cursor: 'pointer',
    transition: 'all 120ms ease',
  },

  chipActive: {
    background: 'var(--lib-chip-active-bg, rgba(139, 92, 246, 0.2))',
    borderColor: 'var(--lib-chip-active-border, rgba(139, 92, 246, 0.5))',
    color: 'var(--lib-chip-active-color, #e2e8f0)',
  },

  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },

  categorySection: {
    marginBottom: 16,
  },

  categoryHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 0',
    cursor: 'pointer',
    userSelect: 'none',
  },

  categoryLabel: {
    fontSize: 10,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    color: 'var(--lib-category-header-color, rgba(255, 255, 255, 0.6))',
  },

  categoryCount: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.35)',
  },

  categoryChevron: {
    color: 'rgba(255, 255, 255, 0.35)',
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))',
    gap: 12,
    paddingTop: 8,
  },

  emptyState: {
    padding: 32,
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.4)',
  },

  emptyIcon: {
    marginBottom: 12,
    opacity: 0.5,
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: 500,
    marginBottom: 4,
    color: 'rgba(255, 255, 255, 0.6)',
  },

  emptyText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
  },
};

// ============================================
// Helper Functions
// ============================================

const categorizeWidget = (manifest: WidgetManifest): WidgetCategory | 'uncategorized' => {
  // Respect explicit category if it matches a known category
  if (manifest.category && typeof manifest.category === 'string') {
    // Check if it's a valid UI category (simple check against common ones or allow it through)
    // The grid can handle most string keys as long as they map to labels or fall back to the key itself
    return manifest.category as WidgetCategory;
  }

  const tags = manifest.tags || [];

  if (tags.includes('spatial') || tags.includes('vr') || tags.includes('ar') || manifest.kind === '3d') return 'spatial';
  if (tags.includes('canvas') || tags.includes('canvas-tool')) return 'canvas-tools';
  if (tags.includes('vector') || tags.includes('svg')) return 'vector-tools';
  if (tags.includes('media') || tags.includes('video') || tags.includes('audio')) return 'media';
  if (tags.includes('ai') || tags.includes('generation')) return 'ai-tools';
  if (tags.includes('game') || tags.includes('gaming')) return 'games';
  if (tags.includes('social')) return 'social';
  if (tags.includes('container') || manifest.kind === 'container') return 'containers';
  if (tags.includes('timer') || tags.includes('clock')) return 'timers';
  if (tags.includes('communication') || tags.includes('chat')) return 'communication';
  if (tags.includes('data') || tags.includes('chart')) return 'data';
  if (tags.includes('layout')) return 'layout';
  if (tags.includes('control') || tags.includes('button')) return 'controls';
  if (tags.includes('display') || tags.includes('text')) return 'display';
  if (tags.includes('utility') || tags.includes('tool')) return 'utility';

  return 'uncategorized';
};

const inferWidgetType = (manifest: WidgetManifest): WidgetType => {
  const tags = manifest.tags || [];
  const name = manifest.name.toLowerCase();

  if (tags.includes('ai') || tags.includes('generation') || name.includes('ai')) return 'generator';
  if (tags.includes('media') || tags.includes('video') || tags.includes('audio')) return 'media';
  if (tags.includes('canvas')) return 'canvas';
  if (tags.includes('social') || tags.includes('chat')) return 'social';
  if (tags.includes('data') || tags.includes('chart')) return 'data';
  if (tags.includes('control') || tags.includes('button')) return 'control';
  if (tags.includes('display') || tags.includes('text')) return 'display';

  return 'utility';
};

const getWidgetEmoji = (manifest: WidgetManifest): string => {
  const tags = manifest.tags || [];

  if (tags.includes('ai')) return '🤖';
  if (tags.includes('media')) return '🎬';
  if (tags.includes('game')) return '🎮';
  if (tags.includes('canvas')) return '🎨';
  if (tags.includes('social')) return '💬';
  if (tags.includes('data') || tags.includes('chart')) return '📊';
  if (tags.includes('timer') || tags.includes('clock')) return '⏰';
  if (tags.includes('spatial') || tags.includes('vr')) return '🥽';

  return '🧩';
};

// ============================================
// Component
// ============================================

export const LibraryWidgetGrid: React.FC<LibraryWidgetGridProps> = ({
  widgets,
  onAddWidget,
  onShowDetails,
  onOpenUpload,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());

  // Edit Modal State
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingWidgetId, setEditingWidgetId] = useState<string | null>(null);

  const isMobile = useIsMobile();
  const pinnedItems = useLibraryStore((s) => s.pinnedItems);
  const pinItem = useLibraryStore((s) => s.pinItem);
  const unpinItem = useLibraryStore((s) => s.unpinItem);
  const trackItemAccess = useLibraryStore((s) => s.trackItemAccess);
  const widgetSourceFilter = useLibraryStore((s) => s.widgetSourceFilter);
  const setWidgetSourceFilter = useLibraryStore((s) => s.setWidgetSourceFilter);
  const getWidgetNote = useLibraryStore((s) => s.getWidgetNote);

  // Filter widgets by search query and category
  const filteredWidgets = useMemo(() => {
    const widgetList = Array.from(widgets.entries()).map(([id, manifest]) => ({ id, manifest }));

    return widgetList.filter((w) => {
      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const name = w.manifest.name.toLowerCase();
        const description = (w.manifest.description || '').toLowerCase();
        const tags = (w.manifest.tags || []).join(' ').toLowerCase();

        if (!name.includes(query) && !description.includes(query) && !tags.includes(query)) {
          return false;
        }
      }

      // Category filter
      if (activeFilter !== 'all') {
        const category = categorizeWidget(w.manifest);
        if (category !== activeFilter) return false;
      }

      return true;
    });
  }, [widgets, searchQuery, activeFilter]);

  // Group widgets by category
  const categoryGroups = useMemo((): CategoryGroup[] => {
    const groups = new Map<string, Array<{ id: string; manifest: WidgetManifest }>>();

    filteredWidgets.forEach((widget) => {
      const category = categorizeWidget(widget.manifest);
      const existing = groups.get(category) || [];
      groups.set(category, [...existing, widget]);
    });

    const sortedCategories = Array.from(groups.entries())
      .sort(([a], [b]) => {
        if (a === 'uncategorized') return 1;
        if (b === 'uncategorized') return -1;
        return (CATEGORY_LABELS[a] || a).localeCompare(CATEGORY_LABELS[b] || b);
      })
      .map(([category, widgets]) => ({
        category: category as WidgetCategory | 'uncategorized',
        label: CATEGORY_LABELS[category] || category,
        widgets: widgets.sort((a, b) => a.manifest.name.localeCompare(b.manifest.name)),
      }));

    return sortedCategories;
  }, [filteredWidgets]);

  // Check if widget is favorited
  const isWidgetFavorite = useCallback(
    (widgetId: string) => pinnedItems.some((item) => item.id === widgetId && item.type === 'widget'),
    [pinnedItems]
  );

  // Toggle category collapse
  const toggleCategory = useCallback((category: string) => {
    setCollapsedCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  }, []);

  // Handle widget add
  const handleAddWidget = useCallback(
    (widgetId: string) => {
      trackItemAccess(widgetId, 'widget');
      onAddWidget?.(widgetId);
    },
    [trackItemAccess, onAddWidget]
  );

  // Handle favorite toggle
  const handleFavoriteToggle = useCallback(
    (widgetId: string) => {
      if (isWidgetFavorite(widgetId)) {
        unpinItem(widgetId);
      } else {
        pinItem(widgetId, 'widget');
      }
    },
    [isWidgetFavorite, pinItem, unpinItem]
  );

  // Handle edit click
  const handleEditWidget = useCallback((widgetId: string) => {
    setEditingWidgetId(widgetId);
    setEditModalOpen(true);
  }, []);

  const handleCloseEdit = useCallback(() => {
    setEditModalOpen(false);
    setEditingWidgetId(null);
  }, []);

  return (
    <div style={styles.container}>
      {/* Toolbar */}
      <div style={styles.toolbar}>
        {/* Search */}
        <div style={styles.searchContainer as React.CSSProperties}>
          <Search size={14} style={styles.searchIcon as React.CSSProperties} />
          <input
            type="text"
            placeholder="Search widgets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={styles.searchInput}
          />
        </div>

        {/* Upload Button */}
        {onOpenUpload && (
          <button
            style={styles.uploadButton}
            onClick={onOpenUpload}
            title="Upload Widget"
          >
            <Upload size={14} />
          </button>
        )}
      </div>

      {/* Horizontal Filter Chips */}
      <div style={styles.chipScrollContainer}>
        <div style={styles.chipScroll} className="lib-chip-scroll">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              style={{
                ...styles.chip,
                ...(activeFilter === chip.id ? styles.chipActive : {}),
              }}
              onClick={() => setActiveFilter(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={styles.content} className="lib-scrollable">
        {categoryGroups.length === 0 ? (
          <div style={styles.emptyState as React.CSSProperties}>
            <Search size={32} style={styles.emptyIcon} />
            <div style={styles.emptyTitle}>No widgets found</div>
            <div style={styles.emptyText}>
              {searchQuery ? 'Try a different search term' : 'No widgets available'}
            </div>
          </div>
        ) : (
          categoryGroups.map((group) => {
            const isCollapsed = collapsedCategories.has(group.category);

            return (
              <div key={group.category} style={styles.categorySection}>
                {/* Category Header */}
                <div style={styles.categoryHeader} onClick={() => toggleCategory(group.category)}>
                  <span style={styles.categoryChevron}>
                    {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                  </span>
                  <span style={styles.categoryLabel}>{group.label}</span>
                  <span style={styles.categoryCount}>({group.widgets.length})</span>
                </div>

                {/* Widget Grid - Compact 3-4 cards per row */}
                {!isCollapsed && (
                  <div style={styles.grid}>
                    {group.widgets.map((widget) => {
                      const noteData = getWidgetNote(widget.id);
                      return (
                        <WidgetCardV3
                          key={widget.id}
                          widgetId={widget.id}
                          manifest={widget.manifest}
                          widgetType={inferWidgetType(widget.manifest)}
                          source="builtin"
                          isFavorite={isWidgetFavorite(widget.id)}
                          iconEmoji={getWidgetEmoji(widget.manifest)}
                          onAdd={handleAddWidget}
                          onShowDetails={onShowDetails}
                          onFavoriteToggle={handleFavoriteToggle}
                          onEdit={handleEditWidget}
                          isDeprecated={noteData?.isDeprecated}
                          hasNotes={!!noteData?.note}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Edit Modal */}
      <WidgetEditModal
        isOpen={editModalOpen}
        onClose={handleCloseEdit}
        widgetId={editingWidgetId}
        widgetName={editingWidgetId ? widgets.get(editingWidgetId)?.name : undefined}
      />
    </div>
  );
};

export default LibraryWidgetGrid;

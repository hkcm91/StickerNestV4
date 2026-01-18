/**
 * StickerNest v2 - Library Saved Tab
 *
 * Displays user's favorites and recently accessed items.
 * Features:
 * - Favorites section (pinned items)
 * - Recents section (auto-tracked)
 * - Widget and sticker display
 * - Quick actions (add, remove from favorites)
 */

import React, { useMemo, useCallback } from 'react';
import { Star, Clock, Trash2, Plus, Puzzle, Image, Workflow, X } from 'lucide-react';
import { useLibraryStore } from '../../state/useLibraryStore';
import type { WidgetManifest } from '../../types/manifest';
import type { QuickAccessItem } from '../../types/library';
import './LibraryTheme.css';

// ============================================
// Types
// ============================================

interface LibrarySavedTabProps {
  /** Widget manifests map */
  widgetManifests: Map<string, WidgetManifest>;
  /** Handler when widget is added to canvas */
  onAddWidget?: (widgetId: string) => void;
  /** Handler when sticker is added to canvas */
  onAddSticker?: (stickerId: string) => void;
}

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

  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },

  section: {
    marginBottom: 24,
  },

  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 0',
    marginBottom: 8,
  },

  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.7)',
  },

  sectionIcon: {
    color: 'var(--lib-tab-active-color, #a78bfa)',
  },

  clearButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    background: 'transparent',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 10,
    cursor: 'pointer',
    transition: 'all 120ms ease',
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))',
    gap: 12,
  },

  item: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: 12,
    background: 'var(--lib-card-bg, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--lib-card-border, rgba(255, 255, 255, 0.06))',
    borderRadius: 10,
    cursor: 'pointer',
    transition: 'all 120ms ease',
    position: 'relative',
  },

  itemHover: {
    background: 'var(--lib-card-bg-hover, rgba(139, 92, 246, 0.12))',
    borderColor: 'var(--lib-card-border-hover, rgba(139, 92, 246, 0.4))',
  },

  itemIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    marginBottom: 8,
    background: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    fontSize: 24,
  },

  itemEmoji: {
    fontSize: 24,
    lineHeight: 1,
  },

  itemName: {
    fontSize: 11,
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    width: '100%',
  },

  itemType: {
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.4)',
    marginTop: 2,
  },

  removeButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    height: 18,
    padding: 0,
    background: 'rgba(0, 0, 0, 0.5)',
    border: 'none',
    borderRadius: '50%',
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    opacity: 0,
    transition: 'all 120ms ease',
  },

  addOverlay: {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(139, 92, 246, 0.85)',
    borderRadius: 10,
    opacity: 0,
    transition: 'opacity 120ms ease',
  },

  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.4)',
  },

  emptyIcon: {
    marginBottom: 12,
    opacity: 0.5,
  },

  emptyTitle: {
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 4,
    color: 'rgba(255, 255, 255, 0.5)',
  },

  emptyText: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.35)',
    maxWidth: 200,
    lineHeight: 1.4,
  },
};

// ============================================
// Helper Functions
// ============================================

const getItemIcon = (item: QuickAccessItem, widgetManifests: Map<string, WidgetManifest>): string => {
  if (item.type === 'widget') {
    const manifest = widgetManifests.get(item.id);
    if (manifest) {
      const tags = manifest.tags || [];
      if (tags.includes('ai')) return '🤖';
      if (tags.includes('media')) return '🎬';
      if (tags.includes('game')) return '🎮';
      if (tags.includes('canvas')) return '🎨';
      if (tags.includes('social')) return '💬';
      if (tags.includes('data')) return '📊';
      if (tags.includes('timer')) return '⏰';
      if (tags.includes('spatial')) return '🥽';
    }
    return '🧩';
  }
  if (item.type === 'sticker') return '🏷️';
  if (item.type === 'kit') return '📦';
  return '📄';
};

const getItemName = (item: QuickAccessItem, widgetManifests: Map<string, WidgetManifest>): string => {
  if (item.type === 'widget') {
    const manifest = widgetManifests.get(item.id);
    return manifest?.name || item.id;
  }
  // For stickers and kits, we'd need additional data stores
  return item.id;
};

const getTypeLabel = (type: 'widget' | 'sticker' | 'kit'): string => {
  switch (type) {
    case 'widget': return 'Widget';
    case 'sticker': return 'Sticker';
    case 'kit': return 'Kit';
    default: return '';
  }
};

// ============================================
// Component
// ============================================

export const LibrarySavedTab: React.FC<LibrarySavedTabProps> = ({
  widgetManifests,
  onAddWidget,
  onAddSticker,
}) => {
  const pinnedItems = useLibraryStore((s) => s.pinnedItems);
  const recentItems = useLibraryStore((s) => s.recentItems);
  const unpinItem = useLibraryStore((s) => s.unpinItem);
  const clearRecentItems = useLibraryStore((s) => s.clearRecentItems);
  const trackItemAccess = useLibraryStore((s) => s.trackItemAccess);

  const [hoveredId, setHoveredId] = React.useState<string | null>(null);

  // Handle item click
  const handleItemClick = useCallback((item: QuickAccessItem) => {
    trackItemAccess(item.id, item.type);
    if (item.type === 'widget') {
      onAddWidget?.(item.id);
    } else if (item.type === 'sticker') {
      onAddSticker?.(item.id);
    }
  }, [trackItemAccess, onAddWidget, onAddSticker]);

  // Handle remove from favorites
  const handleRemoveFavorite = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    unpinItem(id);
  }, [unpinItem]);

  // Render saved item
  const renderItem = (item: QuickAccessItem, showRemove: boolean = false) => {
    const isHovered = hoveredId === item.id;
    const icon = getItemIcon(item, widgetManifests);
    const name = getItemName(item, widgetManifests);
    const typeLabel = getTypeLabel(item.type);

    return (
      <div
        key={item.id}
        style={{
          ...styles.item,
          ...(isHovered ? styles.itemHover : {}),
        }}
        onClick={() => handleItemClick(item)}
        onMouseEnter={() => setHoveredId(item.id)}
        onMouseLeave={() => setHoveredId(null)}
        title={`${name}\nClick to add to canvas`}
      >
        <div style={styles.itemIcon}>
          <span style={styles.itemEmoji}>{icon}</span>
        </div>
        <span style={styles.itemName}>{name}</span>
        <span style={styles.itemType}>{typeLabel}</span>

        {/* Remove button for favorites */}
        {showRemove && (
          <button
            style={{
              ...styles.removeButton as React.CSSProperties,
              opacity: isHovered ? 1 : 0,
            }}
            onClick={(e) => handleRemoveFavorite(e, item.id)}
            title="Remove from favorites"
          >
            <X size={10} />
          </button>
        )}

        {/* Add overlay on hover */}
        <div style={{
          ...styles.addOverlay as React.CSSProperties,
          opacity: isHovered ? 1 : 0,
        }}>
          <Plus size={20} color="white" />
        </div>
      </div>
    );
  };

  return (
    <div style={styles.container}>
      <div style={styles.content} className="lib-scrollable">
        {/* Favorites Section */}
        <div style={styles.section}>
          <div style={styles.sectionHeader}>
            <div style={styles.sectionTitle}>
              <Star size={14} style={styles.sectionIcon} fill="currentColor" />
              Favorites
              {pinnedItems.length > 0 && (
                <span style={{ opacity: 0.5, fontWeight: 400 }}>({pinnedItems.length})</span>
              )}
            </div>
          </div>

          {pinnedItems.length === 0 ? (
            <div style={styles.emptyState as React.CSSProperties}>
              <Star size={28} style={styles.emptyIcon} />
              <div style={styles.emptyTitle}>No favorites yet</div>
              <div style={styles.emptyText}>
                Click the star on any widget or sticker to add it to your favorites for quick access.
              </div>
            </div>
          ) : (
            <div style={styles.grid}>
              {pinnedItems.map((item) => renderItem(item, true))}
            </div>
          )}
        </div>

        {/* Recents Section */}
        <div style={styles.section}>
          <div style={styles.sectionHeader}>
            <div style={styles.sectionTitle}>
              <Clock size={14} style={styles.sectionIcon} />
              Recently Used
              {recentItems.length > 0 && (
                <span style={{ opacity: 0.5, fontWeight: 400 }}>({recentItems.length})</span>
              )}
            </div>

            {recentItems.length > 0 && (
              <button
                style={styles.clearButton}
                onClick={clearRecentItems}
              >
                <Trash2 size={10} />
                Clear
              </button>
            )}
          </div>

          {recentItems.length === 0 ? (
            <div style={styles.emptyState as React.CSSProperties}>
              <Clock size={28} style={styles.emptyIcon} />
              <div style={styles.emptyTitle}>No recent items</div>
              <div style={styles.emptyText}>
                Items you add to the canvas will appear here for quick access.
              </div>
            </div>
          ) : (
            <div style={styles.grid}>
              {recentItems.slice(0, 20).map((item) => renderItem(item, false))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LibrarySavedTab;

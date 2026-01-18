/**
 * StickerNest v2 - Library Marketplace Tab
 *
 * Browse and install widgets from the marketplace.
 * Features:
 * - Search with debounce
 * - Category/type filter chips
 * - Featured/Official badges
 * - Install progress tracking
 * - Infinite scroll pagination
 */

import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Download,
  Star,
  Shield,
  TrendingUp,
  Clock,
  Sparkles,
  Filter,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { useMarketplaceStore } from '../../state/useMarketplaceStore';
import { useLibraryStore } from '../../state/useLibraryStore';
import {
  installFromMarketplace,
  isMarketplaceItemInstalled,
  type MarketplaceWidgetItem,
  type InstallProgress,
} from '../../services/widgetInstallService';
import { WidgetCardV3 } from './WidgetCardV3';
import type { WidgetManifest } from '../../types/manifest';
import './LibraryTheme.css';

// ============================================
// Types
// ============================================

interface LibraryMarketplaceTabProps {
  /** Handler when widget is added to canvas */
  onAddWidget?: (widgetId: string) => void;
}

interface MarketplaceResponse {
  success: boolean;
  items: MarketplaceWidgetItem[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// ============================================
// Constants
// ============================================

const FILTER_CHIPS = [
  { id: 'all', label: 'All', icon: null },
  { id: 'featured', label: 'Featured', icon: <Sparkles size={12} /> },
  { id: 'official', label: 'Official', icon: <Shield size={12} /> },
  { id: 'popular', label: 'Popular', icon: <TrendingUp size={12} /> },
  { id: 'recent', label: 'New', icon: <Clock size={12} /> },
];

const CATEGORY_CHIPS = [
  { id: '', label: 'All Categories' },
  { id: 'ai', label: 'AI & Generators' },
  { id: 'media', label: 'Media' },
  { id: 'data', label: 'Data & Charts' },
  { id: 'social', label: 'Social' },
  { id: 'canvas', label: 'Canvas Tools' },
  { id: 'utility', label: 'Utilities' },
];

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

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

  header: {
    padding: '12px 12px 8px',
    borderBottom: '1px solid var(--lib-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  searchContainer: {
    position: 'relative',
    marginBottom: 8,
  },

  searchIcon: {
    position: 'absolute',
    left: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'rgba(255, 255, 255, 0.4)',
    pointerEvents: 'none',
  },

  searchInput: {
    width: '100%',
    padding: '8px 12px 8px 34px',
    background: 'var(--lib-search-bg, rgba(255, 255, 255, 0.05))',
    border: '1px solid var(--lib-search-border, rgba(255, 255, 255, 0.08))',
    borderRadius: 8,
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    outline: 'none',
    transition: 'all 120ms ease',
  },

  filterRow: {
    display: 'flex',
    gap: 6,
    overflowX: 'auto',
    paddingBottom: 4,
    scrollbarWidth: 'none',
  },

  chip: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 10px',
    background: 'var(--lib-chip-bg, rgba(255, 255, 255, 0.05))',
    border: '1px solid var(--lib-chip-border, rgba(255, 255, 255, 0.08))',
    borderRadius: 12,
    color: 'var(--lib-chip-text, rgba(255, 255, 255, 0.6))',
    fontSize: 11,
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'all 120ms ease',
  },

  chipActive: {
    background: 'var(--lib-chip-active-bg, rgba(139, 92, 246, 0.2))',
    borderColor: 'var(--lib-chip-active-border, rgba(139, 92, 246, 0.5))',
    color: 'var(--lib-chip-active-text, #a78bfa)',
  },

  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(var(--lib-card-min-size, 88px), 1fr))',
    gap: 'var(--lib-grid-gap, 12px)',
  },

  loadingState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
    color: 'rgba(255, 255, 255, 0.5)',
  },

  spinner: {
    animation: 'spin 1s linear infinite',
    marginBottom: 12,
  },

  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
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
    maxWidth: 240,
    lineHeight: 1.4,
  },

  errorState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
    textAlign: 'center',
    color: 'rgba(239, 68, 68, 0.8)',
  },

  retryButton: {
    marginTop: 12,
    padding: '8px 16px',
    background: 'rgba(139, 92, 246, 0.2)',
    border: '1px solid rgba(139, 92, 246, 0.4)',
    borderRadius: 6,
    color: '#a78bfa',
    fontSize: 12,
    cursor: 'pointer',
    transition: 'all 120ms ease',
  },

  loadMore: {
    display: 'flex',
    justifyContent: 'center',
    padding: 16,
  },

  loadMoreButton: {
    padding: '8px 24px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 6,
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 12,
    cursor: 'pointer',
    transition: 'all 120ms ease',
  },

  installOverlay: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0, 0, 0, 0.7)',
    zIndex: 1000,
  },

  installModal: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    padding: 32,
    background: 'var(--lib-panel-bg, rgba(26, 26, 26, 0.95))',
    borderRadius: 16,
    maxWidth: 300,
    textAlign: 'center',
  },

  progressBar: {
    width: 200,
    height: 4,
    background: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 16,
  },

  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #8b5cf6 0%, #a78bfa 100%)',
    transition: 'width 200ms ease',
  },

  progressText: {
    marginTop: 8,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
};

// ============================================
// Component
// ============================================

export const LibraryMarketplaceTab: React.FC<LibraryMarketplaceTabProps> = ({
  onAddWidget,
}) => {
  // State
  const [items, setItems] = useState<MarketplaceWidgetItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [installedIds, setInstalledIds] = useState<Set<string>>(new Set());

  // Install progress
  const [installProgress, setInstallProgress] = useState<InstallProgress | null>(null);
  const [installingId, setInstallingId] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeCategory, setActiveCategory] = useState('');
  const searchTimeoutRef = useRef<NodeJS.Timeout>();

  // Store
  const filters = useMarketplaceStore((s) => s.filters);
  const setFilters = useMarketplaceStore((s) => s.setFilters);
  const addInstalledWidget = useLibraryStore((s) => s.addInstalledWidget);

  // Fetch marketplace items
  const fetchItems = useCallback(async (pageNum: number, reset: boolean = false) => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        page: pageNum.toString(),
        pageSize: PAGE_SIZE.toString(),
        search: searchQuery,
        category: activeCategory,
        sortBy: activeFilter === 'popular' ? 'popular' :
                activeFilter === 'recent' ? 'recent' :
                filters.sortBy,
      });

      if (activeFilter === 'featured') params.append('featured', 'true');
      if (activeFilter === 'official') params.append('official', 'true');
      if (filters.freeOnly) params.append('freeOnly', 'true');

      const response = await fetch(`/api/marketplace/items?${params}`);

      if (!response.ok) {
        throw new Error('Failed to fetch marketplace items');
      }

      const data: MarketplaceResponse = await response.json();

      // Check which items are installed
      const installed = new Set<string>();
      for (const item of data.items) {
        if (await isMarketplaceItemInstalled(item.id)) {
          installed.add(item.id);
        }
      }

      setInstalledIds((prev) => new Set([...prev, ...installed]));
      setItems((prev) => reset ? data.items : [...prev, ...data.items]);
      setHasMore(data.hasMore);
      setPage(pageNum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load marketplace');
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, activeFilter, activeCategory, filters.sortBy, filters.freeOnly]);

  // Initial load
  useEffect(() => {
    fetchItems(1, true);
  }, []);

  // Debounced search
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      fetchItems(1, true);
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery, activeFilter, activeCategory]);

  // Handle install
  const handleInstall = useCallback(async (itemId: string) => {
    setInstallingId(itemId);

    const result = await installFromMarketplace(itemId, (progress) => {
      setInstallProgress(progress);
    });

    if (result.success && result.widgetId) {
      addInstalledWidget(result.widgetId);
      setInstalledIds((prev) => new Set([...prev, itemId]));
    }

    // Keep modal visible briefly on success
    if (result.success) {
      setTimeout(() => {
        setInstallingId(null);
        setInstallProgress(null);
      }, 1000);
    } else {
      // Keep error visible longer
      setTimeout(() => {
        setInstallingId(null);
        setInstallProgress(null);
      }, 3000);
    }
  }, [addInstalledWidget]);

  // Convert marketplace item to manifest for card
  const itemToManifest = useCallback((item: MarketplaceWidgetItem): WidgetManifest => ({
    id: item.slug || item.id,
    name: item.name,
    version: item.version,
    description: item.description,
    author: item.author,
    tags: item.tags,
    defaultWidth: 320,
    defaultHeight: 240,
  }), []);

  // Handle add widget (after installed)
  const handleAddWidget = useCallback((widgetId: string) => {
    onAddWidget?.(widgetId);
  }, [onAddWidget]);

  return (
    <div style={styles.container}>
      {/* Header with search and filters */}
      <div style={styles.header}>
        {/* Search */}
        <div style={styles.searchContainer}>
          <Search size={16} style={styles.searchIcon} />
          <input
            type="text"
            placeholder="Search marketplace..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={styles.searchInput}
          />
        </div>

        {/* Filter chips */}
        <div style={styles.filterRow} className="lib-chip-scroll">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip.id}
              style={{
                ...styles.chip,
                ...(activeFilter === chip.id ? styles.chipActive : {}),
              }}
              onClick={() => setActiveFilter(chip.id)}
            >
              {chip.icon}
              {chip.label}
            </button>
          ))}
        </div>

        {/* Category chips */}
        <div style={{ ...styles.filterRow, marginTop: 6 }} className="lib-chip-scroll">
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.id}
              style={{
                ...styles.chip,
                ...(activeCategory === chip.id ? styles.chipActive : {}),
              }}
              onClick={() => setActiveCategory(chip.id)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div style={styles.content} className="lib-scrollable">
        {isLoading && items.length === 0 ? (
          <div style={styles.loadingState}>
            <RefreshCw size={24} style={styles.spinner} />
            <span>Loading marketplace...</span>
          </div>
        ) : error ? (
          <div style={styles.errorState}>
            <AlertCircle size={32} style={styles.emptyIcon} />
            <div style={styles.emptyTitle}>Failed to load</div>
            <div style={styles.emptyText}>{error}</div>
            <button
              style={styles.retryButton}
              onClick={() => fetchItems(1, true)}
            >
              <RefreshCw size={12} style={{ marginRight: 4 }} />
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div style={styles.emptyState}>
            <Search size={32} style={styles.emptyIcon} />
            <div style={styles.emptyTitle}>No widgets found</div>
            <div style={styles.emptyText}>
              {searchQuery
                ? `No results for "${searchQuery}". Try a different search term.`
                : 'No widgets available in this category yet.'}
            </div>
          </div>
        ) : (
          <>
            <div style={styles.grid}>
              {items.map((item) => (
                <WidgetCardV3
                  key={item.id}
                  widgetId={item.slug || item.id}
                  manifest={itemToManifest(item)}
                  source="marketplace"
                  isInstalled={installedIds.has(item.id)}
                  isOfficial={item.isOfficial}
                  isNew={Date.now() - new Date(item.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000}
                  thumbnailUrl={item.thumbnailUrl || undefined}
                  onAdd={handleAddWidget}
                  onInstall={() => handleInstall(item.id)}
                  installProgress={
                    installingId === item.id && installProgress
                      ? installProgress.progress
                      : undefined
                  }
                />
              ))}
            </div>

            {/* Load more */}
            {hasMore && !isLoading && (
              <div style={styles.loadMore}>
                <button
                  style={styles.loadMoreButton}
                  onClick={() => fetchItems(page + 1)}
                >
                  Load More
                </button>
              </div>
            )}

            {isLoading && items.length > 0 && (
              <div style={styles.loadMore}>
                <RefreshCw size={20} style={styles.spinner} />
              </div>
            )}
          </>
        )}
      </div>

      {/* Install progress overlay */}
      {installingId && installProgress && (
        <div style={styles.installOverlay}>
          <div style={styles.installModal}>
            {installProgress.stage === 'error' ? (
              <>
                <AlertCircle size={32} color="#ef4444" />
                <div style={{ marginTop: 12, color: '#ef4444', fontWeight: 500 }}>
                  Installation Failed
                </div>
                <div style={styles.progressText}>{installProgress.message}</div>
              </>
            ) : installProgress.stage === 'complete' ? (
              <>
                <Download size={32} color="#10b981" />
                <div style={{ marginTop: 12, color: '#10b981', fontWeight: 500 }}>
                  Installed!
                </div>
              </>
            ) : (
              <>
                <Download size={32} color="#a78bfa" />
                <div style={{ marginTop: 12, color: 'rgba(255, 255, 255, 0.9)', fontWeight: 500 }}>
                  Installing Widget
                </div>
                <div style={styles.progressBar}>
                  <div
                    style={{
                      ...styles.progressFill,
                      width: `${installProgress.progress}%`,
                    }}
                  />
                </div>
                <div style={styles.progressText}>{installProgress.message}</div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LibraryMarketplaceTab;

/**
 * StickerNest v2 - Search Results Component
 * ==========================================
 *
 * Display search results by type with empty states and load more.
 * Phase 3 of the Social Features Roadmap.
 *
 * ## Features
 *
 * - Results grouped by type (canvases, users, widgets)
 * - Empty state when no results
 * - "Load More" button or infinite scroll
 * - Result cards with previews
 * - Click handling for navigation
 */

import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { SNIcon } from '../../shared-ui/SNIcon';
import {
  useSearchStore,
  useSearchResults,
  useActiveFilter,
  useSearchLoading,
  useSearchQuery,
  useTotalResults,
  useHasMoreResults,
  type SearchFilter,
} from '../../state/useSearchStore';
import type {
  CanvasSearchResult,
  UserSearchResult,
  WidgetSearchResult,
} from '../../services/SearchService';

// ============================================
// Types
// ============================================

interface SearchResultsProps {
  /** Callback when a result is clicked */
  onResultClick?: (type: string, id: string) => void;
  /** Show result counts in headers */
  showCounts?: boolean;
  /** Maximum items to show per type in 'all' mode */
  maxPerType?: number;
  /** Additional class name */
  className?: string;
}

// ============================================
// Component
// ============================================

export const SearchResults: React.FC<SearchResultsProps> = ({
  onResultClick,
  showCounts = true,
  maxPerType = 5,
  className = '',
}) => {
  const navigate = useNavigate();

  // Store state
  const results = useSearchResults();
  const activeFilter = useActiveFilter();
  const isLoading = useSearchLoading();
  const query = useSearchQuery();
  const totalResults = useTotalResults();
  const hasMore = useHasMoreResults();

  // Store actions
  const { loadMore, setFilter } = useSearchStore();

  // Handle result click
  const handleResultClick = useCallback(
    (type: string, id: string, slug?: string) => {
      if (onResultClick) {
        onResultClick(type, id);
        return;
      }

      switch (type) {
        case 'canvas':
          navigate(slug ? `/c/${slug}` : `/canvas/${id}`);
          break;
        case 'user':
          navigate(`/profile/${id}`);
          break;
        case 'widget':
          navigate(slug ? `/marketplace/${slug}` : `/marketplace/item/${id}`);
          break;
      }
    },
    [navigate, onResultClick]
  );

  // Handle "View All" for a type
  const handleViewAll = useCallback(
    (type: SearchFilter) => {
      setFilter(type);
    },
    [setFilter]
  );

  // Check if there are any results
  const hasAnyResults =
    results.canvases.length > 0 ||
    results.users.length > 0 ||
    results.widgets.length > 0;

  // Don't show anything if no search has been made
  if (!query) {
    return null;
  }

  // Loading state (initial search)
  if (isLoading && !hasAnyResults) {
    return (
      <div className={className} style={styles.container}>
        <div style={styles.loadingContainer}>
          <div style={styles.spinner} />
          <span style={styles.loadingText}>Searching...</span>
        </div>
      </div>
    );
  }

  // Empty state
  if (!hasAnyResults && !isLoading) {
    return (
      <div className={className} style={styles.container}>
        <div style={styles.emptyState}>
          <SNIcon name="search" size={48} color="#4a5568" />
          <h3 style={styles.emptyTitle}>No results found</h3>
          <p style={styles.emptyDescription}>
            No results found for "{query}". Try different keywords or check your spelling.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={className} style={styles.container}>
      {/* Results Summary */}
      {showCounts && (
        <div style={styles.summary}>
          <span style={styles.summaryText}>
            Found {totalResults} result{totalResults !== 1 ? 's' : ''} for "{query}"
          </span>
        </div>
      )}

      {/* Canvas Results */}
      {(activeFilter === 'all' || activeFilter === 'canvases') &&
        results.canvases.length > 0 && (
          <ResultSection
            title="Canvases"
            count={results.canvases.length}
            showViewAll={activeFilter === 'all' && results.canvases.length >= maxPerType}
            onViewAll={() => handleViewAll('canvases')}
          >
            {(activeFilter === 'all'
              ? results.canvases.slice(0, maxPerType)
              : results.canvases
            ).map((canvas) => (
              <CanvasResultCard
                key={canvas.id}
                canvas={canvas}
                onClick={() => handleResultClick('canvas', canvas.id, canvas.slug)}
              />
            ))}
          </ResultSection>
        )}

      {/* User Results */}
      {(activeFilter === 'all' || activeFilter === 'users') &&
        results.users.length > 0 && (
          <ResultSection
            title="Users"
            count={results.users.length}
            showViewAll={activeFilter === 'all' && results.users.length >= maxPerType}
            onViewAll={() => handleViewAll('users')}
          >
            {(activeFilter === 'all'
              ? results.users.slice(0, maxPerType)
              : results.users
            ).map((user) => (
              <UserResultCard
                key={user.id}
                user={user}
                onClick={() => handleResultClick('user', user.id)}
              />
            ))}
          </ResultSection>
        )}

      {/* Widget Results */}
      {(activeFilter === 'all' || activeFilter === 'widgets') &&
        results.widgets.length > 0 && (
          <ResultSection
            title="Widgets"
            count={results.widgets.length}
            showViewAll={activeFilter === 'all' && results.widgets.length >= maxPerType}
            onViewAll={() => handleViewAll('widgets')}
          >
            {(activeFilter === 'all'
              ? results.widgets.slice(0, maxPerType)
              : results.widgets
            ).map((widget) => (
              <WidgetResultCard
                key={widget.id}
                widget={widget}
                onClick={() => handleResultClick('widget', widget.id, widget.slug)}
              />
            ))}
          </ResultSection>
        )}

      {/* Load More Button */}
      {activeFilter !== 'all' && hasMore && (
        <div style={styles.loadMoreContainer}>
          <button
            onClick={loadMore}
            disabled={isLoading}
            style={styles.loadMoreButton}
          >
            {isLoading ? (
              <>
                <div style={styles.buttonSpinner} />
                <span>Loading...</span>
              </>
            ) : (
              <>
                <SNIcon name="plus" size={14} color="currentColor" />
                <span>Load More</span>
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================
// Subcomponents
// ============================================

interface ResultSectionProps {
  title: string;
  count: number;
  showViewAll?: boolean;
  onViewAll?: () => void;
  children: React.ReactNode;
}

const ResultSection: React.FC<ResultSectionProps> = ({
  title,
  count,
  showViewAll,
  onViewAll,
  children,
}) => (
  <section style={styles.section}>
    <div style={styles.sectionHeader}>
      <h3 style={styles.sectionTitle}>
        {title}
        <span style={styles.sectionCount}>({count})</span>
      </h3>
      {showViewAll && (
        <button onClick={onViewAll} style={styles.viewAllButton}>
          View All
          <SNIcon name="arrow-right" size={12} color="currentColor" />
        </button>
      )}
    </div>
    <div style={styles.sectionContent}>{children}</div>
  </section>
);

// ============================================
// Result Cards
// ============================================

interface CanvasResultCardProps {
  canvas: CanvasSearchResult;
  onClick: () => void;
}

const CanvasResultCard: React.FC<CanvasResultCardProps> = ({ canvas, onClick }) => (
  <button onClick={onClick} style={styles.resultCard}>
    <div style={styles.cardThumbnail}>
      {canvas.thumbnailUrl ? (
        <img
          src={canvas.thumbnailUrl}
          alt={canvas.name}
          style={styles.thumbnailImage}
        />
      ) : (
        <div style={styles.thumbnailPlaceholder}>
          <SNIcon name="canvas" size={24} color="#64748b" />
        </div>
      )}
    </div>
    <div style={styles.cardContent}>
      <h4 style={styles.cardTitle}>{canvas.name}</h4>
      {canvas.description && (
        <p style={styles.cardDescription}>
          {truncate(canvas.description, 100)}
        </p>
      )}
      <div style={styles.cardMeta}>
        <div style={styles.cardOwner}>
          <img
            src={canvas.owner.avatarUrl || getAvatarPlaceholder(canvas.owner.username)}
            alt={canvas.owner.username}
            style={styles.ownerAvatar}
          />
          <span style={styles.ownerName}>
            {canvas.owner.displayName || canvas.owner.username}
          </span>
          {canvas.owner.isVerified && (
            <SNIcon name="badge-check" size={12} color="#8b5cf6" />
          )}
        </div>
        <div style={styles.cardStats}>
          <SNIcon name="eye" size={12} color="#64748b" />
          <span>{formatNumber(canvas.viewCount)}</span>
        </div>
      </div>
    </div>
  </button>
);

interface UserResultCardProps {
  user: UserSearchResult;
  onClick: () => void;
}

const UserResultCard: React.FC<UserResultCardProps> = ({ user, onClick }) => (
  <button onClick={onClick} style={styles.resultCard}>
    <div style={styles.userAvatar}>
      <img
        src={user.avatarUrl || getAvatarPlaceholder(user.username)}
        alt={user.username}
        style={styles.avatarImage}
      />
      {user.isVerified && (
        <div style={styles.verifiedBadge}>
          <SNIcon name="badge-check" size={10} color="#fff" />
        </div>
      )}
    </div>
    <div style={styles.cardContent}>
      <div style={styles.userHeader}>
        <h4 style={styles.cardTitle}>
          {user.displayName || user.username}
        </h4>
        {user.isCreator && (
          <span style={styles.creatorBadge}>Creator</span>
        )}
      </div>
      <span style={styles.username}>@{user.username}</span>
      {user.bio && (
        <p style={styles.cardDescription}>
          {truncate(user.bio, 100)}
        </p>
      )}
      <div style={styles.userStats}>
        <div style={styles.statItem}>
          <SNIcon name="users" size={12} color="#64748b" />
          <span>{formatNumber(user.followerCount)} followers</span>
        </div>
        <div style={styles.statItem}>
          <SNIcon name="canvas" size={12} color="#64748b" />
          <span>{formatNumber(user.canvasCount)} canvases</span>
        </div>
      </div>
    </div>
  </button>
);

interface WidgetResultCardProps {
  widget: WidgetSearchResult;
  onClick: () => void;
}

const WidgetResultCard: React.FC<WidgetResultCardProps> = ({ widget, onClick }) => (
  <button onClick={onClick} style={styles.resultCard}>
    <div style={styles.cardThumbnail}>
      {widget.thumbnailUrl ? (
        <img
          src={widget.thumbnailUrl}
          alt={widget.name}
          style={styles.thumbnailImage}
        />
      ) : (
        <div style={styles.thumbnailPlaceholder}>
          <SNIcon name="component" size={24} color="#64748b" />
        </div>
      )}
    </div>
    <div style={styles.cardContent}>
      <div style={styles.widgetHeader}>
        <h4 style={styles.cardTitle}>{widget.name}</h4>
        {widget.isFree ? (
          <span style={styles.freeBadge}>Free</span>
        ) : widget.oneTimePrice ? (
          <span style={styles.priceBadge}>
            ${(widget.oneTimePrice / 100).toFixed(2)}
          </span>
        ) : null}
      </div>
      {widget.shortDescription && (
        <p style={styles.cardDescription}>
          {truncate(widget.shortDescription, 100)}
        </p>
      )}
      <div style={styles.widgetMeta}>
        <div style={styles.widgetRating}>
          <SNIcon name="star" size={12} color="#fbbf24" />
          <span>{widget.rating.toFixed(1)}</span>
          <span style={styles.ratingCount}>({widget.ratingCount})</span>
        </div>
        <div style={styles.widgetDownloads}>
          <SNIcon name="download" size={12} color="#64748b" />
          <span>{formatNumber(widget.downloads)}</span>
        </div>
        {widget.category && (
          <span style={styles.categoryTag}>{widget.category}</span>
        )}
      </div>
    </div>
  </button>
);

// ============================================
// Helpers
// ============================================

function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

function formatNumber(num: number): string {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
  if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
  return num.toString();
}

function getAvatarPlaceholder(name: string): string {
  // Using DiceBear avatars as placeholder
  return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name)}&backgroundColor=8b5cf6`;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    width: '100%',
    padding: '16px 0',
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
  },
  spinner: {
    width: 32,
    height: 32,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 60,
    textAlign: 'center',
  },
  emptyTitle: {
    margin: '16px 0 8px',
    color: '#e2e8f0',
    fontSize: 18,
    fontWeight: 600,
  },
  emptyDescription: {
    margin: 0,
    maxWidth: 320,
    color: '#94a3b8',
    fontSize: 14,
    lineHeight: 1.5,
  },
  summary: {
    padding: '0 0 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
    marginBottom: 16,
  },
  summaryText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    margin: 0,
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: 600,
  },
  sectionCount: {
    color: '#64748b',
    fontSize: 14,
    fontWeight: 400,
  },
  viewAllButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    background: 'transparent',
    border: 'none',
    color: '#8b5cf6',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'opacity 0.15s',
  },
  sectionContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  resultCard: {
    display: 'flex',
    gap: 14,
    padding: 14,
    background: 'rgba(15, 15, 25, 0.4)',
    border: '1px solid rgba(139, 92, 246, 0.1)',
    borderRadius: 12,
    textAlign: 'left',
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s',
  },
  cardThumbnail: {
    width: 64,
    height: 64,
    flexShrink: 0,
    borderRadius: 8,
    overflow: 'hidden',
    background: 'rgba(30, 30, 46, 0.6)',
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  thumbnailPlaceholder: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: '100%',
    background: 'rgba(139, 92, 246, 0.1)',
  },
  cardContent: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  cardTitle: {
    margin: 0,
    color: '#f1f5f9',
    fontSize: 14,
    fontWeight: 600,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  cardDescription: {
    margin: 0,
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 1.4,
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  },
  cardMeta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  cardOwner: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  ownerAvatar: {
    width: 18,
    height: 18,
    borderRadius: '50%',
    objectFit: 'cover',
  },
  ownerName: {
    color: '#94a3b8',
    fontSize: 12,
  },
  cardStats: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    color: '#64748b',
    fontSize: 12,
  },
  userAvatar: {
    position: 'relative',
    width: 48,
    height: 48,
    flexShrink: 0,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 16,
    height: 16,
    background: '#8b5cf6',
    borderRadius: '50%',
    border: '2px solid rgba(15, 15, 25, 1)',
  },
  userHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  creatorBadge: {
    padding: '2px 6px',
    background: 'rgba(139, 92, 246, 0.2)',
    borderRadius: 4,
    color: '#8b5cf6',
    fontSize: 10,
    fontWeight: 600,
    textTransform: 'uppercase',
  },
  username: {
    color: '#64748b',
    fontSize: 12,
  },
  userStats: {
    display: 'flex',
    gap: 12,
    marginTop: 4,
  },
  statItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    color: '#64748b',
    fontSize: 12,
  },
  widgetHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  freeBadge: {
    padding: '2px 6px',
    background: 'rgba(34, 197, 94, 0.2)',
    borderRadius: 4,
    color: '#22c55e',
    fontSize: 10,
    fontWeight: 600,
    textTransform: 'uppercase',
  },
  priceBadge: {
    padding: '2px 6px',
    background: 'rgba(139, 92, 246, 0.2)',
    borderRadius: 4,
    color: '#a78bfa',
    fontSize: 11,
    fontWeight: 600,
  },
  widgetMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  widgetRating: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    color: '#f1f5f9',
    fontSize: 12,
    fontWeight: 500,
  },
  ratingCount: {
    color: '#64748b',
    fontWeight: 400,
  },
  widgetDownloads: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    color: '#64748b',
    fontSize: 12,
  },
  categoryTag: {
    padding: '2px 6px',
    background: 'rgba(100, 116, 139, 0.2)',
    borderRadius: 4,
    color: '#94a3b8',
    fontSize: 10,
    textTransform: 'capitalize',
  },
  loadMoreContainer: {
    display: 'flex',
    justifyContent: 'center',
    padding: '16px 0',
  },
  loadMoreButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '10px 20px',
    background: 'rgba(139, 92, 246, 0.15)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 8,
    color: '#a78bfa',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    fontFamily: 'inherit',
    transition: 'all 0.15s',
  },
  buttonSpinner: {
    width: 14,
    height: 14,
    border: '2px solid rgba(167, 139, 250, 0.3)',
    borderTopColor: '#a78bfa',
    borderRadius: '50%',
    animation: 'spin 0.8s linear infinite',
  },
};

export default SearchResults;

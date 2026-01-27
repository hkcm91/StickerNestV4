/**
 * StickerNest v4 - Marketplace Browse Page
 *
 * Full catalog with search, category filters, price filters, and sorting.
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { PipelineProductCard } from '../../components/marketplace/product/PipelineProductCard';
import { storeApi, type StorePipelineProduct, type StoreCatalogFilters } from '../../services/api/store';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useIsMobile } from '../../hooks/useResponsive';

// ==================
// Types
// ==================

type SortOption = 'popular' | 'newest' | 'price-low' | 'price-high' | 'rating';
type PriceFilter = 'all' | 'free' | 'paid';

interface CategoryInfo {
  slug: string;
  name: string;
  icon: string;
}

// ==================
// Categories
// ==================

const categories: CategoryInfo[] = [
  { slug: 'all', name: 'All Categories', icon: '🏷️' },
  { slug: 'productivity', name: 'Productivity', icon: '📋' },
  { slug: 'data-viz', name: 'Data Visualization', icon: '📊' },
  { slug: 'interactive', name: 'Interactive', icon: '🎮' },
  { slug: 'social', name: 'Social', icon: '💬' },
  { slug: 'commerce', name: 'Commerce', icon: '🛒' },
  { slug: 'media', name: 'Media', icon: '🎨' },
];

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    gap: 32,
    minHeight: '70vh',
  },
  sidebar: {
    width: 240,
    flexShrink: 0,
  },
  sidebarSection: {
    marginBottom: 32,
  },
  sidebarTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: 12,
  },
  categoryList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  categoryItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '10px 12px',
    borderRadius: 8,
    cursor: 'pointer',
    fontSize: 14,
    color: '#94a3b8',
    transition: 'background 0.2s, color 0.2s',
    border: 'none',
    background: 'transparent',
    width: '100%',
    textAlign: 'left',
  },
  categoryItemActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    color: '#fff',
  },
  priceFilters: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  priceButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    borderRadius: 8,
    cursor: 'pointer',
    fontSize: 14,
    color: '#94a3b8',
    transition: 'background 0.2s, color 0.2s',
    border: 'none',
    background: 'transparent',
    width: '100%',
    textAlign: 'left',
  },
  priceButtonActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    color: '#fff',
  },
  main: {
    flex: 1,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    flexWrap: 'wrap',
    gap: 16,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 600,
    margin: 0,
    color: '#fff',
  },
  resultCount: {
    fontSize: 14,
    color: '#64748b',
  },
  searchContainer: {
    flex: 1,
    maxWidth: 400,
    minWidth: 200,
  },
  searchInput: {
    width: '100%',
    padding: '10px 16px',
    paddingLeft: 40,
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    color: '#fff',
    fontSize: 14,
    outline: 'none',
    transition: 'border-color 0.2s',
  },
  searchWrapper: {
    position: 'relative',
  },
  searchIcon: {
    position: 'absolute',
    left: 14,
    top: '50%',
    transform: 'translateY(-50%)',
    color: '#64748b',
    fontSize: 14,
    pointerEvents: 'none',
  },
  sortSelect: {
    padding: '10px 16px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    color: '#fff',
    fontSize: 14,
    cursor: 'pointer',
  },
  productGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 24,
  },
  emptyState: {
    gridColumn: '1 / -1',
    textAlign: 'center',
    padding: 64,
    color: '#64748b',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 8,
  },
  emptyDescription: {
    margin: 0,
    marginBottom: 24,
  },
  clearButton: {
    padding: '10px 20px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  loading: {
    gridColumn: '1 / -1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 64,
    color: '#64748b',
  },
  pagination: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 48,
  },
  pageButton: {
    padding: '8px 16px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 14,
    cursor: 'pointer',
  },
  pageButtonActive: {
    background: '#8b5cf6',
    borderColor: '#8b5cf6',
    color: '#fff',
  },
  mobileFilters: {
    display: 'none',
    marginBottom: 16,
  },
};

// ==================
// Component
// ==================

export const MarketplaceBrowsePage: React.FC = () => {
  const { slug: categorySlug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  // State
  const [products, setProducts] = useState<StorePipelineProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);

  // Filters from URL
  const searchQuery = searchParams.get('q') || '';
  const sortBy = (searchParams.get('sort') as SortOption) || 'popular';
  const priceFilter = (searchParams.get('price') as PriceFilter) || 'all';
  const page = parseInt(searchParams.get('page') || '1', 10);

  const activeCategory = categorySlug || 'all';
  const itemsPerPage = 12;
  const isMobile = useIsMobile();

  // SEO - dynamic title based on category
  const categoryName = categories.find(c => c.slug === activeCategory)?.name || 'All Widgets';
  useDocumentTitle(activeCategory === 'all' ? 'Browse Widgets' : `${categoryName} Widgets`);

  // Load products
  const loadProducts = useCallback(async () => {
    try {
      setIsLoading(true);

      const filters: StoreCatalogFilters = {
        search: searchQuery || undefined,
        category: activeCategory !== 'all' ? activeCategory : undefined,
        sortBy,
        isFree: priceFilter === 'free' ? true : priceFilter === 'paid' ? false : undefined,
        page,
        limit: itemsPerPage,
      };

      const response = await storeApi.getCatalog(filters);

      if (response.success && response.data) {
        setProducts(response.data.items);
        setTotalCount(response.data.total);
        setCurrentPage(response.data.page);
      }
    } catch (error) {
      console.error('Failed to load products:', error);
      setProducts([]);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, activeCategory, sortBy, priceFilter, page]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Update URL params
  const updateFilters = (updates: Record<string, string | undefined>) => {
    const newParams = new URLSearchParams(searchParams);

    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === '') {
        newParams.delete(key);
      } else {
        newParams.set(key, value);
      }
    });

    // Reset to page 1 when filters change (except for page itself)
    if (!('page' in updates)) {
      newParams.delete('page');
    }

    setSearchParams(newParams);
  };

  const handleCategoryClick = (slug: string) => {
    if (slug === 'all') {
      navigate('/store/browse');
    } else {
      navigate(`/store/category/${slug}`);
    }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    updateFilters({ q: e.target.value || undefined });
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    updateFilters({ sort: e.target.value });
  };

  const handlePriceFilter = (filter: PriceFilter) => {
    updateFilters({ price: filter === 'all' ? undefined : filter });
  };

  const handleClearFilters = () => {
    navigate('/store/browse');
  };

  const totalPages = Math.ceil(totalCount / itemsPerPage);

  return (
    <MarketplaceLayout>
      <div style={styles.container}>
        {/* Sidebar */}
        <aside style={styles.sidebar}>
          {/* Categories */}
          <div style={styles.sidebarSection}>
            <h3 style={styles.sidebarTitle}>Categories</h3>
            <div style={styles.categoryList}>
              {categories.map((category) => (
                <button
                  key={category.slug}
                  style={{
                    ...styles.categoryItem,
                    ...(activeCategory === category.slug ? styles.categoryItemActive : {}),
                  }}
                  onClick={() => handleCategoryClick(category.slug)}
                >
                  <span>{category.icon}</span>
                  <span>{category.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Price Filter */}
          <div style={styles.sidebarSection}>
            <h3 style={styles.sidebarTitle}>Price</h3>
            <div style={styles.priceFilters}>
              {(['all', 'free', 'paid'] as PriceFilter[]).map((filter) => (
                <button
                  key={filter}
                  style={{
                    ...styles.priceButton,
                    ...(priceFilter === filter ? styles.priceButtonActive : {}),
                  }}
                  onClick={() => handlePriceFilter(filter)}
                >
                  <span style={{
                    width: 16,
                    height: 16,
                    borderRadius: '50%',
                    border: `2px solid ${priceFilter === filter ? '#8b5cf6' : '#64748b'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}>
                    {priceFilter === filter && (
                      <span style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: '#8b5cf6',
                      }} />
                    )}
                  </span>
                  <span style={{ textTransform: 'capitalize' }}>{filter}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Creator CTA */}
          <div style={styles.sidebarSection}>
            <h3 style={styles.sidebarTitle}>For Creators</h3>
            <button
              style={{
                ...styles.categoryItem,
                background: 'rgba(139, 92, 246, 0.1)',
                border: '1px solid rgba(139, 92, 246, 0.2)',
              }}
              onClick={() => navigate('/publish/pipeline')}
            >
              <span>+</span>
              <span>Publish a Pipeline</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main style={styles.main}>
          {/* Header */}
          <div style={styles.header}>
            <div style={styles.headerLeft}>
              <h1 style={styles.title}>{categoryName}</h1>
              {!isLoading && (
                <span style={styles.resultCount}>
                  {totalCount} widget{totalCount !== 1 ? 's' : ''}
                </span>
              )}
            </div>

            {/* Search */}
            <div style={styles.searchContainer}>
              <div style={styles.searchWrapper}>
                <span style={styles.searchIcon}>🔍</span>
                <input
                  type="text"
                  placeholder="Search widgets..."
                  value={searchQuery}
                  onChange={handleSearch}
                  style={styles.searchInput}
                />
              </div>
            </div>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={handleSortChange}
              style={styles.sortSelect}
            >
              <option value="popular">Most Popular</option>
              <option value="newest">Newest</option>
              <option value="rating">Highest Rated</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
            </select>
          </div>

          {/* Product Grid */}
          <div style={styles.productGrid}>
            {isLoading ? (
              <div style={styles.loading}>
                <span>Loading widgets...</span>
              </div>
            ) : products.length > 0 ? (
              products.map((product) => (
                <PipelineProductCard
                  key={product.id}
                  product={product}
                  onClick={() => navigate(`/store/pipeline/${product.slug}`)}
                />
              ))
            ) : (
              <div style={styles.emptyState}>
                <div style={styles.emptyIcon}>🔍</div>
                <h3 style={styles.emptyTitle}>No widgets found</h3>
                <p style={styles.emptyDescription}>
                  Try adjusting your filters or search term
                </p>
                <button style={styles.clearButton} onClick={handleClearFilters}>
                  Clear Filters
                </button>
              </div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={styles.pagination}>
              <button
                style={styles.pageButton}
                disabled={currentPage <= 1}
                onClick={() => updateFilters({ page: String(currentPage - 1) })}
              >
                Previous
              </button>

              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const pageNum = i + 1;
                return (
                  <button
                    key={pageNum}
                    style={{
                      ...styles.pageButton,
                      ...(currentPage === pageNum ? styles.pageButtonActive : {}),
                    }}
                    onClick={() => updateFilters({ page: String(pageNum) })}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                style={styles.pageButton}
                disabled={currentPage >= totalPages}
                onClick={() => updateFilters({ page: String(currentPage + 1) })}
              >
                Next
              </button>
            </div>
          )}
        </main>
      </div>
    </MarketplaceLayout>
  );
};

export default MarketplaceBrowsePage;

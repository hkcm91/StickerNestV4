/**
 * StickerNest v4 - Pipeline Detail Page
 *
 * Product detail page showing:
 * - Product header (name, tagline, price, creator)
 * - Pipeline flow diagram
 * - Preview gallery
 * - Widget breakdown
 * - Purchase card
 */

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { PipelineFlowDiagram } from '../../components/marketplace/product/PipelineFlowDiagram';
import { WidgetBreakdownList } from '../../components/marketplace/product/WidgetBreakdownList';
import { PurchaseCard } from '../../components/marketplace/product/PurchaseCard';
import { PreviewGallery } from '../../components/marketplace/product/PreviewGallery';
import { storeApi, type StorePipelineProduct } from '../../services/api/store';
import { useAuth } from '../../contexts/AuthContext';
import { useSEO } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'grid',
    gridTemplateColumns: '1fr 340px',
    gap: 32,
    minHeight: '60vh',
  },
  mainContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 32,
  },
  sidebar: {
    position: 'sticky',
    top: 100,
    alignSelf: 'flex-start',
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 24,
    fontSize: 14,
    color: '#64748b',
  },
  breadcrumbLink: {
    color: '#64748b',
    textDecoration: 'none',
  },
  breadcrumbCurrent: {
    color: '#94a3b8',
  },
  header: {
    marginBottom: 8,
  },
  badges: {
    display: 'flex',
    gap: 8,
    marginBottom: 12,
  },
  badge: {
    padding: '4px 10px',
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.3px',
  },
  badgeFeatured: {
    background: 'rgba(251, 191, 36, 0.2)',
    color: '#fbbf24',
  },
  badgeOfficial: {
    background: 'rgba(59, 130, 246, 0.2)',
    color: '#3b82f6',
  },
  badgeVerified: {
    background: 'rgba(34, 197, 94, 0.2)',
    color: '#22c55e',
  },
  title: {
    fontSize: 32,
    fontWeight: 700,
    margin: 0,
    marginBottom: 8,
    color: '#fff',
    lineHeight: 1.2,
  },
  tagline: {
    fontSize: 18,
    color: '#94a3b8',
    margin: 0,
    marginBottom: 16,
    lineHeight: 1.5,
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: 24,
    color: '#64748b',
    fontSize: 14,
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  section: {
    background: 'rgba(255, 255, 255, 0.02)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 600,
    margin: 0,
    marginBottom: 16,
    color: '#fff',
  },
  description: {
    color: '#94a3b8',
    lineHeight: 1.7,
    margin: 0,
    whiteSpace: 'pre-wrap',
  },
  tags: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
  },
  tag: {
    padding: '6px 12px',
    background: 'rgba(139, 92, 246, 0.1)',
    borderRadius: 6,
    fontSize: 12,
    color: '#8b5cf6',
  },
  creator: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    marginTop: 24,
  },
  creatorAvatar: {
    width: 48,
    height: 48,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
  },
  creatorInfo: {
    flex: 1,
  },
  creatorName: {
    fontSize: 15,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
  },
  creatorLabel: {
    fontSize: 12,
    color: '#64748b',
    margin: 0,
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '50vh',
    color: '#64748b',
    fontSize: 16,
  },
  error: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '50vh',
    textAlign: 'center',
    color: '#64748b',
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 8,
  },
  errorDescription: {
    margin: 0,
    marginBottom: 24,
  },
  backButton: {
    padding: '12px 24px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 14,
    fontWeight: 500,
    textDecoration: 'none',
    cursor: 'pointer',
  },
};

// ==================
// Component
// ==================

export const PipelineDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [product, setProduct] = useState<StorePipelineProduct | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // SEO - dynamic based on product
  useSEO({
    title: product?.name || 'Loading...',
    description: product?.shortDescription || product?.description?.slice(0, 160) || undefined,
    image: product?.thumbnailUrl,
  });

  // Load product
  useEffect(() => {
    async function loadProduct() {
      if (!slug) return;

      try {
        setIsLoading(true);
        setError(null);

        const response = await storeApi.getProduct(slug);

        if (response.success && response.data) {
          setProduct(response.data);
          // Track view
          storeApi.trackView(response.data.id);
        } else {
          setError('Product not found');
        }
      } catch (err) {
        console.error('Failed to load product:', err);
        setError('Failed to load product');
      } finally {
        setIsLoading(false);
      }
    }

    loadProduct();
  }, [slug]);

  const handleTryDemo = () => {
    navigate(`/store/demo/${slug}`);
  };

  const handlePurchase = async () => {
    if (!product) return;

    if (!isAuthenticated) {
      navigate(`/store/auth/login?redirect=/store/pipeline/${slug}`);
      return;
    }

    try {
      const response = await storeApi.createCheckout({
        productId: product.id,
        successUrl: `${window.location.origin}/store/checkout/success?product=${slug}`,
        cancelUrl: `${window.location.origin}/store/checkout/cancel?product=${slug}`,
      });

      if (response.success && response.data?.url) {
        window.location.href = response.data.url;
      }
    } catch (err) {
      console.error('Failed to create checkout:', err);
    }
  };

  // Loading state
  if (isLoading) {
    return (
      <MarketplaceLayout>
        <div style={styles.loading}>Loading product...</div>
      </MarketplaceLayout>
    );
  }

  // Error state
  if (error || !product) {
    return (
      <MarketplaceLayout>
        <div style={styles.error}>
          <div style={styles.errorIcon}>😕</div>
          <h1 style={styles.errorTitle}>Product Not Found</h1>
          <p style={styles.errorDescription}>
            The product you're looking for doesn't exist or has been removed.
          </p>
          <Link to="/store/browse" style={styles.backButton}>
            Browse Products
          </Link>
        </div>
      </MarketplaceLayout>
    );
  }

  const formatRating = (rating: number) => rating.toFixed(1);
  const getCreatorInitial = () => {
    const name = product.author?.displayName || product.author?.username || 'A';
    return name.charAt(0).toUpperCase();
  };

  return (
    <MarketplaceLayout>
      {/* Breadcrumb */}
      <nav style={styles.breadcrumb}>
        <Link to="/store" style={styles.breadcrumbLink}>Store</Link>
        <span>/</span>
        <Link to="/store/browse" style={styles.breadcrumbLink}>Browse</Link>
        <span>/</span>
        {product.category && (
          <>
            <Link to={`/store/category/${product.category}`} style={styles.breadcrumbLink}>
              {product.category.charAt(0).toUpperCase() + product.category.slice(1)}
            </Link>
            <span>/</span>
          </>
        )}
        <span style={styles.breadcrumbCurrent}>{product.name}</span>
      </nav>

      <div style={styles.container}>
        {/* Main Content */}
        <div style={styles.mainContent}>
          {/* Header */}
          <header style={styles.header}>
            {/* Badges */}
            <div style={styles.badges}>
              {product.isFeatured && (
                <span style={{ ...styles.badge, ...styles.badgeFeatured }}>Featured</span>
              )}
              {product.isOfficial && (
                <span style={{ ...styles.badge, ...styles.badgeOfficial }}>Official</span>
              )}
              {product.isVerified && (
                <span style={{ ...styles.badge, ...styles.badgeVerified }}>Verified</span>
              )}
            </div>

            <h1 style={styles.title}>{product.name}</h1>

            {product.shortDescription && (
              <p style={styles.tagline}>{product.shortDescription}</p>
            )}

            {/* Meta Info */}
            <div style={styles.meta}>
              {product.rating > 0 && (
                <span style={styles.metaItem}>
                  <span>⭐</span>
                  <span>{formatRating(product.rating)} ({product.ratingCount} reviews)</span>
                </span>
              )}
              {product.downloads > 0 && (
                <span style={styles.metaItem}>
                  <span>📥</span>
                  <span>{product.downloads.toLocaleString()} downloads</span>
                </span>
              )}
              {product.widgetCount && product.widgetCount > 0 && (
                <span style={styles.metaItem}>
                  <span>🧩</span>
                  <span>{product.widgetCount} widget{product.widgetCount !== 1 ? 's' : ''}</span>
                </span>
              )}
            </div>
          </header>

          {/* Preview Gallery */}
          {(product.previewUrls?.length > 0 || product.previewVideo) && (
            <PreviewGallery
              images={product.previewUrls || []}
              video={product.previewVideo}
              productName={product.name}
            />
          )}

          {/* Pipeline Flow Diagram */}
          {product.definition && (
            <section style={styles.section}>
              <h2 style={styles.sectionTitle}>Pipeline Flow</h2>
              <PipelineFlowDiagram definition={product.definition} />
            </section>
          )}

          {/* Widget Breakdown */}
          {product.definition?.widgets && product.definition.widgets.length > 0 && (
            <section style={styles.section}>
              <h2 style={styles.sectionTitle}>What's Included</h2>
              <WidgetBreakdownList widgets={product.definition.widgets} />
            </section>
          )}

          {/* Description */}
          {product.description && (
            <section style={styles.section}>
              <h2 style={styles.sectionTitle}>Description</h2>
              <p style={styles.description}>{product.description}</p>

              {/* Tags */}
              {product.tags?.length > 0 && (
                <div style={styles.tags}>
                  {product.tags.map((tag) => (
                    <span key={tag} style={styles.tag}>{tag}</span>
                  ))}
                </div>
              )}

              {/* Creator */}
              {product.author && (
                <div style={styles.creator}>
                  <div style={styles.creatorAvatar}>
                    {product.author.avatarUrl ? (
                      <img
                        src={product.author.avatarUrl}
                        alt=""
                        style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                      />
                    ) : (
                      getCreatorInitial()
                    )}
                  </div>
                  <div style={styles.creatorInfo}>
                    <p style={styles.creatorName}>
                      {product.author.displayName || product.author.username}
                    </p>
                    <p style={styles.creatorLabel}>Creator</p>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside style={styles.sidebar}>
          <PurchaseCard
            product={product}
            onPurchase={handlePurchase}
            onTryDemo={handleTryDemo}
          />
        </aside>
      </div>
    </MarketplaceLayout>
  );
};

export default PipelineDetailPage;

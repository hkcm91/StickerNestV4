/**
 * StickerNest v4 - Library Item Page
 *
 * Embed code generator for a purchased pipeline.
 */

import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { EmbedCodeGenerator } from '../../components/marketplace/library/EmbedCodeGenerator';
import { NotionInstructions } from '../../components/marketplace/library/NotionInstructions';
import { storeApi, type StorePurchase, type StoreEmbedToken } from '../../services/api/store';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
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
  container: {
    display: 'grid',
    gridTemplateColumns: '1fr 400px',
    gap: 32,
    minHeight: '50vh',
  },
  mainContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 20,
    marginBottom: 24,
  },
  thumbnail: {
    width: 80,
    height: 80,
    borderRadius: 12,
    background: 'rgba(139, 92, 246, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 32,
    flexShrink: 0,
  },
  headerInfo: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: 700,
    margin: 0,
    marginBottom: 4,
    color: '#fff',
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    color: '#22c55e',
    marginBottom: 8,
  },
  purchaseDate: {
    fontSize: 13,
    color: '#64748b',
  },
  section: {
    background: 'rgba(255, 255, 255, 0.02)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 600,
    margin: 0,
    marginBottom: 16,
    color: '#fff',
  },
  previewContainer: {
    aspectRatio: '16/9',
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  previewIframe: {
    width: '100%',
    height: '100%',
    border: 'none',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 16,
  },
  stat: {
    textAlign: 'center',
    padding: 16,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 700,
    color: '#8b5cf6',
    margin: 0,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    margin: 0,
    marginTop: 4,
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '50vh',
    color: '#64748b',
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
  backButton: {
    marginTop: 24,
    padding: '12px 24px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 14,
    fontWeight: 500,
    textDecoration: 'none',
  },
};

// ==================
// Component
// ==================

export const LibraryItemPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();

  const [purchase, setPurchase] = useState<StorePurchase | null>(null);
  const [embedToken, setEmbedToken] = useState<StoreEmbedToken | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // SEO - dynamic title
  useDocumentTitle(purchase?.product?.name ? `${purchase.product.name} - My Library` : 'My Library');

  // Load purchase data
  useEffect(() => {
    async function loadData() {
      if (!slug) return;

      try {
        setIsLoading(true);
        setError(null);

        const response = await storeApi.getLibraryItem(slug);

        if (response.success && response.data) {
          setPurchase(response.data);
          setEmbedToken(response.data.embedToken || null);
        } else {
          setError('Item not found in your library');
        }
      } catch (err) {
        console.error('Failed to load library item:', err);
        setError('Failed to load item');
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [slug]);

  const handleTokenUpdate = async (updates: Partial<StoreEmbedToken>) => {
    if (!embedToken) return;

    try {
      const response = await storeApi.updateEmbedToken(embedToken.id, updates);
      if (response.success && response.data) {
        setEmbedToken(response.data);
      }
    } catch (err) {
      console.error('Failed to update token:', err);
    }
  };

  if (isLoading) {
    return (
      <MarketplaceLayout>
        <div style={styles.loading}>Loading...</div>
      </MarketplaceLayout>
    );
  }

  if (error || !purchase) {
    return (
      <MarketplaceLayout>
        <div style={styles.error}>
          <div style={styles.errorIcon}>📚</div>
          <h1 style={styles.errorTitle}>Item Not Found</h1>
          <p>This item is not in your library or doesn't exist.</p>
          <Link to="/store/library" style={styles.backButton}>
            Back to Library
          </Link>
        </div>
      </MarketplaceLayout>
    );
  }

  const product = purchase.product;
  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <MarketplaceLayout>
      {/* Breadcrumb */}
      <nav style={styles.breadcrumb}>
        <Link to="/store/library" style={styles.breadcrumbLink}>Library</Link>
        <span>/</span>
        <span style={{ color: '#94a3b8' }}>{product.name}</span>
      </nav>

      {/* Header */}
      <header style={styles.header}>
        <div style={styles.thumbnail}>
          {product.thumbnailUrl ? (
            <img
              src={product.thumbnailUrl}
              alt=""
              style={{ width: '100%', height: '100%', borderRadius: 12, objectFit: 'cover' }}
            />
          ) : (
            '🧩'
          )}
        </div>
        <div style={styles.headerInfo}>
          <h1 style={styles.title}>{product.name}</h1>
          <div style={styles.status}>
            <span>✓</span>
            <span>Purchased</span>
          </div>
          <span style={styles.purchaseDate}>
            Purchased on {formatDate(purchase.purchasedAt)}
          </span>
        </div>
      </header>

      <div style={styles.container}>
        {/* Main Content */}
        <div style={styles.mainContent}>
          {/* Embed Code Generator */}
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>Embed Code</h2>
            {embedToken && (
              <EmbedCodeGenerator
                productSlug={product.slug}
                token={embedToken}
                onUpdate={handleTokenUpdate}
              />
            )}
          </section>

          {/* Live Preview */}
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>Live Preview</h2>
            <div style={styles.previewContainer}>
              {embedToken ? (
                <iframe
                  src={`/embed/pipeline/${product.slug}?token=${embedToken.token}&theme=${embedToken.theme}`}
                  style={styles.previewIframe}
                  title="Widget Preview"
                />
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#64748b' }}>
                  No preview available
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Sidebar */}
        <aside style={styles.sidebar}>
          {/* Notion Instructions */}
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>Embed in Notion</h2>
            <NotionInstructions />
          </section>

          {/* Usage Stats */}
          <section style={styles.section}>
            <h2 style={styles.sectionTitle}>Usage</h2>
            <div style={styles.statsGrid}>
              <div style={styles.stat}>
                <p style={styles.statValue}>
                  {embedToken?.viewCount || 0}
                </p>
                <p style={styles.statLabel}>Views</p>
              </div>
              <div style={styles.stat}>
                <p style={styles.statValue}>
                  {embedToken?.interactionCount || 0}
                </p>
                <p style={styles.statLabel}>Interactions</p>
              </div>
              <div style={styles.stat}>
                <p style={styles.statValue}>
                  {embedToken?.allowedOrigins?.length || 0}
                </p>
                <p style={styles.statLabel}>Domains</p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </MarketplaceLayout>
  );
};

export default LibraryItemPage;

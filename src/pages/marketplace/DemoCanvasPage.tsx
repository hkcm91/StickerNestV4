/**
 * StickerNest v4 - Demo Canvas Page
 *
 * Try-before-buy sandbox for pipeline products.
 * Full interactivity but no state persistence.
 */

import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MarketplaceHeader } from '../../components/marketplace/layout/MarketplaceHeader';
import { EmbeddablePipeline } from '../../components/PipelineEmbed/EmbeddablePipeline';
import { storeApi, type StorePipelineProduct, type DemoDataset } from '../../services/api/store';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    background: '#0a0a0f',
  },
  canvasContainer: {
    flex: 1,
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
  },
  canvas: {
    flex: 1,
    padding: 24,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pipelineWrapper: {
    width: '100%',
    maxWidth: 1000,
    minHeight: 400,
    background: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 16,
    border: '1px solid rgba(255, 255, 255, 0.08)',
    overflow: 'hidden',
    position: 'relative',
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    color: '#64748b',
    fontSize: 16,
  },
  error: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    textAlign: 'center',
    color: '#64748b',
    padding: 24,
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

export const DemoCanvasPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const [product, setProduct] = useState<StorePipelineProduct | null>(null);
  const [demoData, setDemoData] = useState<Record<string, DemoDataset> | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // SEO - dynamic title
  useDocumentTitle(product?.name ? `Demo: ${product.name}` : 'Demo');

  // Load product and demo data
  useEffect(() => {
    async function loadData() {
      if (!slug) return;

      try {
        setIsLoading(true);
        setError(null);

        // Load product details
        const productResponse = await storeApi.getProduct(slug);
        if (!productResponse.success || !productResponse.data) {
          setError('Product not found');
          return;
        }

        setProduct(productResponse.data);

        // Load demo data if product has data-connected widgets
        if (productResponse.data.demoData) {
          setDemoData(productResponse.data.demoData);
        } else {
          // Try to fetch demo data separately
          const demoDataResponse = await storeApi.getProductDemoData(slug);
          if (demoDataResponse.success && demoDataResponse.data) {
            setDemoData(demoDataResponse.data);
          }
        }
      } catch (err) {
        console.error('Failed to load demo:', err);
        setError('Failed to load demo');
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [slug]);

  const handlePurchase = async () => {
    if (!product) return;

    if (!isAuthenticated) {
      navigate(`/store/auth/login?redirect=/store/demo/${slug}`);
      return;
    }

    try {
      const response = await storeApi.createCheckout({
        productId: product.id,
        successUrl: `${window.location.origin}/store/checkout/success?product=${slug}`,
        cancelUrl: `${window.location.origin}/store/demo/${slug}`,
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
      <div style={styles.page}>
        <div style={styles.loading}>Loading demo...</div>
      </div>
    );
  }

  // Error state
  if (error || !product) {
    return (
      <div style={styles.page}>
        <div style={styles.error}>
          <div style={styles.errorIcon}>😕</div>
          <h1 style={styles.errorTitle}>Demo Not Available</h1>
          <p style={styles.errorDescription}>
            The demo you're looking for doesn't exist or is not available.
          </p>
          <button style={styles.backButton} onClick={() => navigate('/store/browse')}>
            Browse Products
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {/* Minimal header with product name */}
      <MarketplaceHeader
        minimal
        productName={product.name}
        showPurchaseCTA
        onPurchaseClick={handlePurchase}
      />

      {/* Demo canvas area */}
      <div style={styles.canvasContainer}>
        <div style={styles.canvas}>
          <div style={styles.pipelineWrapper}>
            <EmbeddablePipeline
              pipelineSlug={slug!}
              theme="dark"
              showBranding={false}
              // Demo mode props - all handled internally now
              demoMode
              showPurchaseCTA
              demoDataSources={demoData ?? undefined}
              demoProductInfo={{
                name: product.name,
                price: product.isFree ? 'Free' : product.oneTimePrice || 0,
                detailsUrl: `/store/pipeline/${slug}`,
              }}
              onPurchaseClick={handlePurchase}
              onPurchaseRequired={() => handlePurchase()}
              onError={(error) => console.error('Pipeline error:', error)}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default DemoCanvasPage;

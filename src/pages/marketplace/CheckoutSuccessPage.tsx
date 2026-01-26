/**
 * StickerNest v4 - Checkout Success Page
 *
 * Post-purchase confirmation with quick access to embed code.
 */

import React, { useEffect, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { storeApi, type StorePipelineProduct, type StoreEmbedToken } from '../../services/api/store';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 600,
    margin: '0 auto',
    padding: '48px 24px',
    textAlign: 'center',
  },
  icon: {
    width: 80,
    height: 80,
    borderRadius: '50%',
    background: 'rgba(34, 197, 94, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 24px',
    fontSize: 40,
  },
  title: {
    fontSize: 28,
    fontWeight: 700,
    margin: 0,
    marginBottom: 12,
    color: '#fff',
  },
  subtitle: {
    fontSize: 16,
    color: '#94a3b8',
    margin: 0,
    marginBottom: 32,
  },
  card: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 24,
    marginBottom: 24,
    textAlign: 'left',
  },
  productHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
    paddingBottom: 16,
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  productThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    background: 'rgba(139, 92, 246, 0.2)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 28,
    flexShrink: 0,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 4,
  },
  productStatus: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    color: '#22c55e',
  },
  embedPreview: {
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    padding: 16,
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#94a3b8',
    overflow: 'auto',
    maxHeight: 120,
    lineHeight: 1.6,
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    marginTop: 24,
  },
  primaryButton: {
    padding: '14px 28px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    textDecoration: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    transition: 'transform 0.2s',
  },
  secondaryButton: {
    padding: '14px 28px',
    background: 'transparent',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 10,
    color: '#fff',
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
    textDecoration: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    transition: 'background 0.2s',
  },
  help: {
    marginTop: 32,
    paddingTop: 24,
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
  },
  helpTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#64748b',
    margin: 0,
    marginBottom: 12,
  },
  helpSteps: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    textAlign: 'left',
  },
  helpStep: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 1.5,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: '50%',
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#8b5cf6',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 12,
    fontWeight: 600,
    flexShrink: 0,
  },
  loading: {
    padding: 64,
    textAlign: 'center',
    color: '#64748b',
  },
};

// ==================
// Component
// ==================

export const CheckoutSuccessPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  useDocumentTitle('Purchase Complete');

  const productSlug = searchParams.get('product');
  const sessionId = searchParams.get('session_id');

  const [product, setProduct] = useState<StorePipelineProduct | null>(null);
  const [embedToken, setEmbedToken] = useState<StoreEmbedToken | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Load product info
  useEffect(() => {
    async function loadData() {
      if (!productSlug) {
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);

        // Get product details
        const productRes = await storeApi.getProduct(productSlug);
        if (productRes.success && productRes.data) {
          setProduct(productRes.data);
        }

        // Get library item with embed token
        const libraryRes = await storeApi.getLibraryItem(productSlug);
        if (libraryRes.success && libraryRes.data?.embedToken) {
          setEmbedToken(libraryRes.data.embedToken);
        }
      } catch (error) {
        console.error('Failed to load purchase data:', error);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();
  }, [productSlug, sessionId]);

  const generateEmbedCode = () => {
    if (!productSlug || !embedToken) return '';
    const baseUrl = window.location.origin;
    return `<iframe
  src="${baseUrl}/embed/pipeline/${productSlug}?token=${embedToken.token}"
  width="100%"
  height="400"
  frameborder="0"
  style="border-radius: 8px;"
></iframe>`;
  };

  if (isLoading) {
    return (
      <MarketplaceLayout>
        <div style={styles.loading}>Loading...</div>
      </MarketplaceLayout>
    );
  }

  return (
    <MarketplaceLayout>
      <div style={styles.container}>
        {/* Success Icon */}
        <div style={styles.icon}>🎉</div>

        {/* Title */}
        <h1 style={styles.title}>Purchase Complete!</h1>
        <p style={styles.subtitle}>
          {product
            ? `${product.name} is now in your library`
            : 'Your purchase was successful'}
        </p>

        {/* Product Card */}
        {product && (
          <div style={styles.card}>
            <div style={styles.productHeader}>
              <div style={styles.productThumb}>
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
              <div style={styles.productInfo}>
                <h2 style={styles.productName}>{product.name}</h2>
                <div style={styles.productStatus}>
                  <span>✓</span>
                  <span>Ready to use</span>
                </div>
              </div>
            </div>

            {/* Embed code preview */}
            {embedToken && (
              <>
                <h3 style={{ fontSize: 14, fontWeight: 600, color: '#94a3b8', marginBottom: 8 }}>
                  Your Embed Code
                </h3>
                <pre style={styles.embedPreview}>
                  {generateEmbedCode()}
                </pre>
              </>
            )}
          </div>
        )}

        {/* Actions */}
        <div style={styles.actions}>
          <Link
            to={`/store/library/${productSlug}`}
            style={styles.primaryButton}
          >
            <span>📋</span>
            Get Embed Code
          </Link>
          <Link
            to="/store/library"
            style={styles.secondaryButton}
          >
            <span>📚</span>
            Go to Library
          </Link>
        </div>

        {/* Quick Help */}
        <div style={styles.help}>
          <h3 style={styles.helpTitle}>Quick Start</h3>
          <div style={styles.helpSteps}>
            <div style={styles.helpStep}>
              <span style={styles.stepNumber}>1</span>
              <span>Copy your embed code from the library</span>
            </div>
            <div style={styles.helpStep}>
              <span style={styles.stepNumber}>2</span>
              <span>In Notion, type /embed and press Enter</span>
            </div>
            <div style={styles.helpStep}>
              <span style={styles.stepNumber}>3</span>
              <span>Paste the embed URL and click "Embed link"</span>
            </div>
          </div>
        </div>
      </div>
    </MarketplaceLayout>
  );
};

export default CheckoutSuccessPage;

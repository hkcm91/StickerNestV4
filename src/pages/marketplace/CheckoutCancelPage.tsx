/**
 * StickerNest v4 - Checkout Cancel Page
 *
 * Shown when user cancels checkout.
 */

import React from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    maxWidth: 500,
    margin: '0 auto',
    padding: '64px 24px',
    textAlign: 'center',
  },
  icon: {
    fontSize: 48,
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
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
    lineHeight: 1.6,
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    alignItems: 'center',
  },
  primaryButton: {
    padding: '14px 28px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 15,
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
    transition: 'background 0.2s',
  },
  textLink: {
    color: '#8b5cf6',
    textDecoration: 'none',
    fontSize: 14,
    marginTop: 16,
  },
};

// ==================
// Component
// ==================

export const CheckoutCancelPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const productSlug = searchParams.get('product');
  useDocumentTitle('Checkout Cancelled');

  return (
    <MarketplaceLayout>
      <div style={styles.container}>
        <div style={styles.icon}>🛒</div>

        <h1 style={styles.title}>Checkout Cancelled</h1>
        <p style={styles.subtitle}>
          No worries! Your cart is still waiting for you.
          <br />
          Feel free to try the demo or continue browsing.
        </p>

        <div style={styles.actions}>
          {productSlug ? (
            <>
              <Link
                to={`/store/pipeline/${productSlug}`}
                style={styles.primaryButton}
              >
                <span>←</span>
                Return to Product
              </Link>
              <Link
                to={`/store/demo/${productSlug}`}
                style={styles.secondaryButton}
              >
                Try Demo Instead
              </Link>
            </>
          ) : (
            <Link
              to="/store/browse"
              style={styles.primaryButton}
            >
              Browse Products
            </Link>
          )}

          <Link to="/store" style={styles.textLink}>
            Back to Home
          </Link>
        </div>
      </div>
    </MarketplaceLayout>
  );
};

export default CheckoutCancelPage;

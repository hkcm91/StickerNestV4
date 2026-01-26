/**
 * StickerNest v4 - My Library Page
 *
 * Grid of user's purchased pipelines.
 */

import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { LibraryItemCard } from '../../components/marketplace/library/LibraryItemCard';
import { storeApi, type StorePurchase } from '../../services/api/store';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  header: {
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 700,
    margin: 0,
    marginBottom: 8,
    color: '#fff',
  },
  subtitle: {
    fontSize: 15,
    color: '#64748b',
    margin: 0,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: 24,
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 64,
    color: '#64748b',
  },
  emptyState: {
    textAlign: 'center',
    padding: 64,
    background: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 16,
    border: '1px solid rgba(255, 255, 255, 0.06)',
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 8,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#64748b',
    margin: 0,
    marginBottom: 24,
  },
  browseButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 24px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 15,
    fontWeight: 600,
    textDecoration: 'none',
    cursor: 'pointer',
  },
  error: {
    textAlign: 'center',
    padding: 48,
    color: '#ef4444',
  },
};

// ==================
// Component
// ==================

export const MyLibraryPage: React.FC = () => {
  const navigate = useNavigate();
  useDocumentTitle('My Library');

  const [purchases, setPurchases] = useState<StorePurchase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load user's purchases
  useEffect(() => {
    async function loadLibrary() {
      try {
        setIsLoading(true);
        setError(null);

        const response = await storeApi.getLibrary();

        if (response.success && response.data) {
          setPurchases(response.data);
        } else {
          setError('Failed to load your library');
        }
      } catch (err) {
        console.error('Failed to load library:', err);
        setError('Failed to load your library');
      } finally {
        setIsLoading(false);
      }
    }

    loadLibrary();
  }, []);

  const handleItemClick = (slug: string) => {
    navigate(`/store/library/${slug}`);
  };

  return (
    <MarketplaceLayout>
      {/* Header */}
      <header style={styles.header}>
        <h1 style={styles.title}>My Library</h1>
        <p style={styles.subtitle}>
          Your purchased widgets and pipelines
        </p>
      </header>

      {/* Content */}
      {isLoading ? (
        <div style={styles.loading}>Loading your library...</div>
      ) : error ? (
        <div style={styles.error}>{error}</div>
      ) : purchases.length === 0 ? (
        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>📚</div>
          <h2 style={styles.emptyTitle}>Your library is empty</h2>
          <p style={styles.emptyDescription}>
            Widgets you purchase will appear here.
            <br />
            Browse our collection to get started!
          </p>
          <Link to="/store/browse" style={styles.browseButton}>
            <span>🛒</span>
            Browse Widgets
          </Link>
        </div>
      ) : (
        <div style={styles.grid}>
          {purchases.map((purchase) => (
            <LibraryItemCard
              key={purchase.id}
              purchase={purchase}
              onClick={() => handleItemClick(purchase.product.slug)}
            />
          ))}
        </div>
      )}
    </MarketplaceLayout>
  );
};

export default MyLibraryPage;

/**
 * StickerNest v4 - My Library Page
 *
 * Tabbed view of user's purchased items:
 * - Store Purchases: Items from /api/store/library
 * - Purchased Pipelines: Pipelines from /api/pipelines/purchases
 */

import React, { useEffect, useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { LibraryItemCard } from '../../components/marketplace/library/LibraryItemCard';
import { PurchasedPipelinesTab } from '../../components/marketplace/library/PurchasedPipelinesTab';
import { storeApi, type StorePurchase } from '../../services/api/store';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Types
// ==================

type TabId = 'store' | 'pipelines';

interface Tab {
  id: TabId;
  label: string;
  icon: string;
}

// ==================
// Constants
// ==================

const TABS: Tab[] = [
  { id: 'store', label: 'Store Purchases', icon: '\u{1F6D2}' }, // Shopping cart
  { id: 'pipelines', label: 'Purchased Pipelines', icon: '\u{2699}' }, // Gear
];

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  header: {
    marginBottom: 24,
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
  tabBar: {
    display: 'flex',
    gap: 8,
    marginBottom: 32,
    padding: 6,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
    border: '1px solid rgba(255, 255, 255, 0.06)',
    width: 'fit-content',
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '12px 20px',
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    color: '#64748b',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  tabActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    color: '#fff',
  },
  tabHover: {
    background: 'rgba(255, 255, 255, 0.05)',
  },
  tabIcon: {
    fontSize: 16,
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
// Sub-Components
// ==================

interface TabButtonProps {
  tab: Tab;
  isActive: boolean;
  onClick: () => void;
}

const TabButton: React.FC<TabButtonProps> = ({ tab, isActive, onClick }) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      style={{
        ...styles.tab,
        ...(isActive ? styles.tabActive : {}),
        ...(!isActive && isHovered ? styles.tabHover : {}),
      }}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span style={styles.tabIcon}>{tab.icon}</span>
      {tab.label}
    </button>
  );
};

interface StorePurchasesTabProps {
  purchases: StorePurchase[];
  isLoading: boolean;
  error: string | null;
  onItemClick: (slug: string) => void;
}

const StorePurchasesTab: React.FC<StorePurchasesTabProps> = ({
  purchases,
  isLoading,
  error,
  onItemClick,
}) => {
  if (isLoading) {
    return <div style={styles.loading}>Loading your purchases...</div>;
  }

  if (error) {
    return <div style={styles.error}>{error}</div>;
  }

  if (purchases.length === 0) {
    return (
      <div style={styles.emptyState}>
        <div style={styles.emptyIcon}>{'\u{1F4DA}'}</div>
        <h2 style={styles.emptyTitle}>No store purchases yet</h2>
        <p style={styles.emptyDescription}>
          Items you purchase from the store will appear here.
          <br />
          Browse our collection to get started!
        </p>
        <Link to="/store/browse" style={styles.browseButton}>
          <span>{'\u{1F6D2}'}</span>
          Browse Store
        </Link>
      </div>
    );
  }

  return (
    <div style={styles.grid}>
      {purchases.map((purchase) => (
        <LibraryItemCard
          key={purchase.id}
          purchase={purchase}
          onClick={() => onItemClick(purchase.product.slug)}
        />
      ))}
    </div>
  );
};

// ==================
// Main Component
// ==================

export const MyLibraryPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  useDocumentTitle('My Library');

  // Get active tab from URL or default to 'store'
  const activeTabParam = searchParams.get('tab') as TabId | null;
  const activeTab: TabId = activeTabParam && TABS.some(t => t.id === activeTabParam)
    ? activeTabParam
    : 'store';

  // Store purchases state
  const [storePurchases, setStorePurchases] = useState<StorePurchase[]>([]);
  const [isLoadingStore, setIsLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);

  // Load store purchases
  useEffect(() => {
    async function loadStoreLibrary() {
      try {
        setIsLoadingStore(true);
        setStoreError(null);

        const response = await storeApi.getLibrary();

        if (response.success && response.data) {
          setStorePurchases(response.data);
        } else {
          setStoreError('Failed to load your store purchases');
        }
      } catch (err) {
        console.error('Failed to load store library:', err);
        setStoreError('Failed to load your store purchases');
      } finally {
        setIsLoadingStore(false);
      }
    }

    loadStoreLibrary();
  }, []);

  const handleTabChange = (tabId: TabId) => {
    setSearchParams({ tab: tabId });
  };

  const handleStoreItemClick = (slug: string) => {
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

      {/* Tab Bar */}
      <nav style={styles.tabBar}>
        {TABS.map((tab) => (
          <TabButton
            key={tab.id}
            tab={tab}
            isActive={activeTab === tab.id}
            onClick={() => handleTabChange(tab.id)}
          />
        ))}
      </nav>

      {/* Tab Content */}
      {activeTab === 'store' ? (
        <StorePurchasesTab
          purchases={storePurchases}
          isLoading={isLoadingStore}
          error={storeError}
          onItemClick={handleStoreItemClick}
        />
      ) : (
        <PurchasedPipelinesTab />
      )}
    </MarketplaceLayout>
  );
};

export default MyLibraryPage;

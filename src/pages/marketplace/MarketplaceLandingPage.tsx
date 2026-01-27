/**
 * StickerNest v4 - Marketplace Landing Page
 *
 * Hero section, featured pipelines, categories, and social proof
 * for the standalone marketplace.
 */

import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { PipelineProductCard } from '../../components/marketplace/product/PipelineProductCard';
import { storeApi, type StorePipelineProduct } from '../../services/api/store';
import { useSEO } from '../../hooks/useDocumentTitle';
import { useIsMobile } from '../../hooks/useResponsive';

// ==================
// Types
// ==================

interface Category {
  slug: string;
  name: string;
  description: string;
  icon: string;
  count: number;
}

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  hero: {
    padding: '80px 0 60px',
    textAlign: 'center',
    background: 'linear-gradient(180deg, rgba(139, 92, 246, 0.1) 0%, transparent 100%)',
    marginBottom: 48,
    borderRadius: '0 0 24px 24px',
  },
  heroTitle: {
    fontSize: 48,
    fontWeight: 700,
    margin: 0,
    marginBottom: 16,
    background: 'linear-gradient(135deg, #fff 0%, #94a3b8 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
    lineHeight: 1.2,
  },
  heroSubtitle: {
    fontSize: 20,
    color: '#94a3b8',
    margin: 0,
    marginBottom: 32,
    maxWidth: 600,
    marginLeft: 'auto',
    marginRight: 'auto',
  },
  heroCTA: {
    display: 'flex',
    gap: 16,
    justifyContent: 'center',
    flexWrap: 'wrap',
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
    transition: 'transform 0.2s, box-shadow 0.2s',
    boxShadow: '0 4px 20px rgba(139, 92, 246, 0.3)',
  },
  secondaryButton: {
    padding: '14px 28px',
    background: 'rgba(255, 255, 255, 0.1)',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 10,
    color: '#fff',
    fontSize: 16,
    fontWeight: 500,
    cursor: 'pointer',
    textDecoration: 'none',
    transition: 'background 0.2s',
  },
  section: {
    marginBottom: 64,
  },
  sectionHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 600,
    margin: 0,
    color: '#fff',
  },
  viewAll: {
    color: '#8b5cf6',
    textDecoration: 'none',
    fontSize: 14,
    fontWeight: 500,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  productGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 24,
  },
  categoryGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
    gap: 16,
  },
  categoryCard: {
    padding: 24,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    textDecoration: 'none',
    transition: 'border-color 0.2s, transform 0.2s',
    cursor: 'pointer',
  },
  categoryIcon: {
    fontSize: 32,
    marginBottom: 12,
  },
  categoryName: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 4,
  },
  categoryDescription: {
    fontSize: 14,
    color: '#64748b',
    margin: 0,
    marginBottom: 8,
  },
  categoryCount: {
    fontSize: 12,
    color: '#8b5cf6',
    fontWeight: 500,
  },
  howItWorks: {
    padding: '48px 0',
    marginBottom: 64,
  },
  howItWorksGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: 32,
    marginTop: 32,
  },
  step: {
    textAlign: 'center',
    padding: 24,
  },
  stepNumber: {
    width: 48,
    height: 48,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 20,
    fontWeight: 700,
    color: '#fff',
    margin: '0 auto 16px',
  },
  stepTitle: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 8,
  },
  stepDescription: {
    fontSize: 14,
    color: '#64748b',
    margin: 0,
    lineHeight: 1.6,
  },
  socialProof: {
    padding: '48px 0',
    textAlign: 'center',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
    gap: 32,
    marginBottom: 32,
  },
  stat: {
    padding: 16,
  },
  statValue: {
    fontSize: 36,
    fontWeight: 700,
    color: '#8b5cf6',
    margin: 0,
  },
  statLabel: {
    fontSize: 14,
    color: '#64748b',
    margin: 0,
  },
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 48,
    color: '#64748b',
  },
  emptyState: {
    textAlign: 'center',
    padding: 48,
    color: '#64748b',
  },
};

// ==================
// Categories Data
// ==================

const categories: Category[] = [
  {
    slug: 'productivity',
    name: 'Productivity',
    description: 'Task trackers, calendars, and workflow tools',
    icon: '📋',
    count: 24,
  },
  {
    slug: 'data-viz',
    name: 'Data Visualization',
    description: 'Charts, graphs, and analytics dashboards',
    icon: '📊',
    count: 18,
  },
  {
    slug: 'interactive',
    name: 'Interactive',
    description: 'Forms, surveys, and engagement tools',
    icon: '🎮',
    count: 15,
  },
  {
    slug: 'social',
    name: 'Social',
    description: 'Feeds, comments, and collaboration widgets',
    icon: '💬',
    count: 12,
  },
];

// ==================
// Component
// ==================

export const MarketplaceLandingPage: React.FC = () => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [featuredProducts, setFeaturedProducts] = useState<StorePipelineProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // SEO
  useSEO({
    title: 'Embeddable Widgets for Notion',
    description: 'Add interactive widgets to your Notion pages. Browse and embed powerful widget pipelines that connect and flow data seamlessly.',
    noTitleSuffix: true,
  });

  // Load featured products
  useEffect(() => {
    async function loadFeatured() {
      try {
        setIsLoading(true);
        const response = await storeApi.getFeatured();
        if (response.success && response.data) {
          setFeaturedProducts(response.data.slice(0, 4));
        }
      } catch (error) {
        console.error('Failed to load featured products:', error);
      } finally {
        setIsLoading(false);
      }
    }
    loadFeatured();
  }, []);

  return (
    <MarketplaceLayout>
      {/* Hero Section */}
      <section style={styles.hero}>
        <h1 style={styles.heroTitle}>
          Add Interactive Widgets<br />to Your Notion Pages
        </h1>
        <p style={styles.heroSubtitle}>
          Discover widget pipelines that connect and flow data.
          Try before you buy, then embed anywhere.
        </p>
        <div style={styles.heroCTA}>
          <Link to="/store/browse" style={styles.primaryButton}>
            Browse Widgets
          </Link>
          <Link to="/store/category/productivity" style={styles.secondaryButton}>
            See Examples
          </Link>
          <Link to="/publish/pipeline" style={styles.secondaryButton}>
            Become a Creator
          </Link>
        </div>
      </section>

      {/* Featured Pipelines */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Featured Pipelines</h2>
          <Link to="/store/browse?sort=featured" style={styles.viewAll}>
            View all →
          </Link>
        </div>

        {isLoading ? (
          <div style={styles.loading}>Loading featured products...</div>
        ) : featuredProducts.length > 0 ? (
          <div style={styles.productGrid}>
            {featuredProducts.map((product) => (
              <PipelineProductCard
                key={product.id}
                product={product}
                onClick={() => navigate(`/store/pipeline/${product.slug}`)}
              />
            ))}
          </div>
        ) : (
          <div style={styles.emptyState}>
            No featured products available yet.
          </div>
        )}
      </section>

      {/* Categories */}
      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Browse by Category</h2>
        </div>

        <div style={styles.categoryGrid}>
          {categories.map((category) => (
            <Link
              key={category.slug}
              to={`/store/category/${category.slug}`}
              style={styles.categoryCard}
            >
              <div style={styles.categoryIcon}>{category.icon}</div>
              <h3 style={styles.categoryName}>{category.name}</h3>
              <p style={styles.categoryDescription}>{category.description}</p>
              <span style={styles.categoryCount}>{category.count} widgets</span>
            </Link>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section style={styles.howItWorks}>
        <h2 style={{ ...styles.sectionTitle, textAlign: 'center', marginBottom: 8 }}>
          How It Works
        </h2>
        <p style={{ textAlign: 'center', color: '#64748b', marginBottom: 0 }}>
          From discovery to embedding in three simple steps
        </p>

        <div style={styles.howItWorksGrid}>
          <div style={styles.step}>
            <div style={styles.stepNumber}>1</div>
            <h3 style={styles.stepTitle}>Browse & Try</h3>
            <p style={styles.stepDescription}>
              Explore our catalog of widget pipelines. Try any widget in demo mode before purchasing.
            </p>
          </div>

          <div style={styles.step}>
            <div style={styles.stepNumber}>2</div>
            <h3 style={styles.stepTitle}>Purchase</h3>
            <p style={styles.stepDescription}>
              One-time purchases for lifetime access. No subscriptions required. Secure Stripe checkout.
            </p>
          </div>

          <div style={styles.step}>
            <div style={styles.stepNumber}>3</div>
            <h3 style={styles.stepTitle}>Embed</h3>
            <p style={styles.stepDescription}>
              Get your embed code and paste it into Notion. Your widget is now live and interactive.
            </p>
          </div>
        </div>
      </section>

      {/* For Creators */}
      <section style={styles.section}>
        <div style={{
          padding: 48,
          background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.1) 0%, rgba(99, 102, 241, 0.05) 100%)',
          borderRadius: 24,
          border: '1px solid rgba(139, 92, 246, 0.2)',
          textAlign: 'center',
        }}>
          <h2 style={{ ...styles.sectionTitle, marginBottom: 12, fontSize: 28 }}>
            Are You a Creator?
          </h2>
          <p style={{ color: '#94a3b8', fontSize: 16, marginBottom: 32, maxWidth: 500, marginLeft: 'auto', marginRight: 'auto' }}>
            Build and sell your own widget pipelines. Reach thousands of users and earn money from your creations.
          </p>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/publish/pipeline" style={styles.primaryButton}>
              Publish a Pipeline
            </Link>
            <Link to="/creator" style={styles.secondaryButton}>
              Creator Dashboard
            </Link>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section style={styles.socialProof}>
        <div style={styles.statsGrid}>
          <div style={styles.stat}>
            <p style={styles.statValue}>500+</p>
            <p style={styles.statLabel}>Widgets Available</p>
          </div>
          <div style={styles.stat}>
            <p style={styles.statValue}>10K+</p>
            <p style={styles.statLabel}>Happy Users</p>
          </div>
          <div style={styles.stat}>
            <p style={styles.statValue}>50K+</p>
            <p style={styles.statLabel}>Embeds Created</p>
          </div>
          <div style={styles.stat}>
            <p style={styles.statValue}>4.9</p>
            <p style={styles.statLabel}>Average Rating</p>
          </div>
        </div>
      </section>
    </MarketplaceLayout>
  );
};

export default MarketplaceLandingPage;

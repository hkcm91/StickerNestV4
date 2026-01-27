/**
 * StickerNest v4 - Creator Dashboard Page
 *
 * Dedicated page for creators to manage their published items,
 * track earnings, view analytics, and manage royalties.
 *
 * Features:
 * - Tab-based navigation synced to URL params
 * - Overview with summary stats
 * - My Items management
 * - Sales analytics
 * - Earnings and payout management
 * - Royalty tracking
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useCreatorStore } from '../state/useCreatorStore';
import { AppNavbar } from '../components/AppNavbar';
import { SNIcon, type IconName } from '../shared-ui/SNIcon';
import { EarningsPanel } from '../components/creator/EarningsPanel';
import { CreatorItemsList } from '../components/creator/CreatorItemsList';
import { RoyaltyDashboard } from '../components/creator/RoyaltyDashboard';
import { api } from '../services/api';

// ==================
// Types
// ==================

type DashboardTab = 'overview' | 'items' | 'analytics' | 'earnings' | 'royalties';

interface TabConfig {
  id: DashboardTab;
  label: string;
  icon: IconName;
}

const TABS: TabConfig[] = [
  { id: 'overview', label: 'Overview', icon: 'analytics' },
  { id: 'items', label: 'My Items', icon: 'grid' },
  { id: 'analytics', label: 'Analytics', icon: 'chart' },
  { id: 'earnings', label: 'Earnings', icon: 'creditCard' },
  { id: 'royalties', label: 'Royalties', icon: 'star' },
];

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 100%)',
    display: 'flex',
    flexDirection: 'column',
  },
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 100%)',
    gap: 16,
  },
  loadingSpinner: {
    width: 40,
    height: 40,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: 'var(--sn-accent-primary, #8b5cf6)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    color: 'var(--sn-text-secondary, #94a3b8)',
    fontSize: 14,
  },
  content: {
    display: 'flex',
    flex: 1,
  },
  sidebar: {
    width: 260,
    padding: 20,
    borderRight: '1px solid rgba(139, 92, 246, 0.1)',
    background: 'rgba(15, 15, 25, 0.4)',
    display: 'flex',
    flexDirection: 'column',
  },
  sidebarHeader: {
    marginBottom: 24,
    paddingBottom: 20,
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  },
  sidebarTitle: {
    fontSize: 20,
    fontWeight: 700,
    color: '#f1f5f9',
    margin: '0 0 4px',
  },
  sidebarSubtitle: {
    fontSize: 13,
    color: '#94a3b8',
    margin: 0,
  },
  tabList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  tabButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 14px',
    background: 'transparent',
    border: 'none',
    borderRadius: 10,
    color: '#94a3b8',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.2s ease',
  },
  tabButtonActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    color: '#a78bfa',
  },
  sidebarFooter: {
    marginTop: 'auto',
    paddingTop: 20,
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
  },
  backButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '12px 14px',
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 14,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.2s ease',
  },
  main: {
    flex: 1,
    padding: 32,
    overflowY: 'auto',
  },
  panelHeader: {
    marginBottom: 32,
  },
  panelTitle: {
    fontSize: 28,
    fontWeight: 700,
    color: '#f1f5f9',
    margin: '0 0 8px',
  },
  panelDescription: {
    fontSize: 14,
    color: '#94a3b8',
    margin: 0,
  },
  error: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '14px 18px',
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 10,
    marginBottom: 24,
    color: '#f87171',
    fontSize: 14,
  },
  errorDismiss: {
    marginLeft: 'auto',
    padding: '4px 8px',
    background: 'transparent',
    border: 'none',
    color: 'inherit',
    cursor: 'pointer',
    fontSize: 16,
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 20,
    marginBottom: 32,
  },
  statCard: {
    padding: 24,
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 16,
    border: '1px solid rgba(139, 92, 246, 0.1)',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 700,
    color: '#f1f5f9',
    margin: 0,
  },
  statLabel: {
    fontSize: 13,
    color: '#94a3b8',
    margin: 0,
  },
  statChange: {
    fontSize: 12,
    fontWeight: 600,
    marginTop: 4,
  },
  section: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: '0 0 16px',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  quickActions: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: 16,
  },
  actionCard: {
    padding: 20,
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.1)',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    display: 'flex',
    alignItems: 'center',
    gap: 14,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  actionContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  actionDescription: {
    fontSize: 12,
    color: '#64748b',
    margin: 0,
  },
  analyticsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  chartCard: {
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 16,
    border: '1px solid rgba(139, 92, 246, 0.1)',
    padding: 24,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: '0 0 20px',
  },
  chartPlaceholder: {
    height: 240,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#64748b',
    fontSize: 14,
    background: 'rgba(15, 15, 25, 0.4)',
    borderRadius: 12,
  },
  periodTabs: {
    display: 'flex',
    gap: 8,
    marginBottom: 20,
  },
  periodTab: {
    padding: '8px 16px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  periodTabActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    borderColor: 'rgba(139, 92, 246, 0.3)',
    color: '#a78bfa',
  },
  topItemsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: 20,
  },
  topItemCard: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 12,
    border: '1px solid rgba(139, 92, 246, 0.1)',
  },
  topItemRank: {
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'rgba(139, 92, 246, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 14,
    fontWeight: 700,
    color: '#a78bfa',
    flexShrink: 0,
  },
  topItemInfo: {
    flex: 1,
    minWidth: 0,
  },
  topItemName: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  topItemStats: {
    display: 'flex',
    gap: 16,
    marginTop: 4,
    fontSize: 12,
    color: '#64748b',
  },
  topItemRevenue: {
    fontSize: 14,
    fontWeight: 600,
    color: '#4ade80',
    flexShrink: 0,
  },
};

// ==================
// Helper Functions
// ==================

function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(cents / 100);
}

function formatNumber(num: number): string {
  if (num >= 1000000) {
    return `${(num / 1000000).toFixed(1)}M`;
  }
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}K`;
  }
  return num.toLocaleString();
}

// ==================
// Component
// ==================

export const CreatorDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  useDocumentTitle('Creator Dashboard');

  // Tab state synced with URL
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    (searchParams.get('tab') as DashboardTab) || 'overview'
  );

  // Analytics period selection
  const [analyticsPeriod, setAnalyticsPeriod] = useState<7 | 30 | 90>(30);

  // Creator store
  const {
    account,
    earnings,
    analytics,
    items,
    isLoading,
    isLoadingEarnings,
    isLoadingAnalytics,
    isLoadingItems,
    error,
    fetchAccount,
    fetchEarnings,
    fetchAnalytics,
    fetchItems,
    setError,
  } = useCreatorStore();

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/login?returnTo=/creator', { replace: true });
    }
  }, [isAuthenticated, authLoading, navigate]);

  // Update URL when tab changes
  useEffect(() => {
    setSearchParams({ tab: activeTab }, { replace: true });
  }, [activeTab, setSearchParams]);

  // Fetch data on mount
  useEffect(() => {
    fetchAccount();
    fetchEarnings();
    fetchAnalytics(analyticsPeriod);
    fetchItems();
  }, [fetchAccount, fetchEarnings, fetchAnalytics, fetchItems, analyticsPeriod]);

  // Handle tab change
  const handleTabChange = (tab: DashboardTab) => {
    setActiveTab(tab);
  };

  // Handle period change for analytics
  const handlePeriodChange = (period: 7 | 30 | 90) => {
    setAnalyticsPeriod(period);
    fetchAnalytics(period);
  };

  // Royalty API callbacks for RoyaltyDashboard
  const fetchReceivedRoyalties = async (options: { limit: number; offset: number }) => {
    try {
      const response = await api.get<{
        distributions: any[];
        total: number;
        totalReceivedCents: number;
      }>(`/api/creator/royalties/received?limit=${options.limit}&offset=${options.offset}`);
      return response.data || { distributions: [], total: 0, totalReceivedCents: 0 };
    } catch {
      return { distributions: [], total: 0, totalReceivedCents: 0 };
    }
  };

  const fetchPaidRoyalties = async (options: { limit: number; offset: number }) => {
    try {
      const response = await api.get<{
        distributions: any[];
        total: number;
        totalPaidCents: number;
      }>(`/api/creator/royalties/paid?limit=${options.limit}&offset=${options.offset}`);
      return response.data || { distributions: [], total: 0, totalPaidCents: 0 };
    } catch {
      return { distributions: [], total: 0, totalPaidCents: 0 };
    }
  };

  // Loading state
  if (authLoading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loadingSpinner} />
        <p style={styles.loadingText}>Loading...</p>
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  // Calculate summary stats
  const totalEarnings = earnings?.totalEarnings || 0;
  const publishedItems = items.filter((i) => i.status === 'published').length;
  const totalSales = earnings?.totalSalesCount || 0;
  const thisMonthEarnings = earnings?.thisMonthEarnings || 0;

  return (
    <div style={styles.container}>
      {/* Navigation */}
      <AppNavbar pageTitle="Creator Dashboard" showCreateButton={false} />

      {/* Main content */}
      <div style={styles.content}>
        {/* Sidebar */}
        <nav style={styles.sidebar}>
          <div style={styles.sidebarHeader}>
            <h1 style={styles.sidebarTitle}>Creator Dashboard</h1>
            <p style={styles.sidebarSubtitle}>Manage your creations</p>
          </div>

          <div style={styles.tabList}>
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                style={{
                  ...styles.tabButton,
                  ...(activeTab === tab.id ? styles.tabButtonActive : {}),
                }}
              >
                <SNIcon name={tab.icon} size="sm" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          <div style={styles.sidebarFooter}>
            <button
              style={styles.backButton}
              onClick={() => navigate('/settings?tab=creator')}
            >
              <SNIcon name="settings" size="sm" />
              <span>Creator Settings</span>
            </button>
          </div>
        </nav>

        {/* Main panel */}
        <main style={styles.main}>
          {/* Error display */}
          {error && (
            <div style={styles.error}>
              <SNIcon name="alertCircle" size="sm" />
              <span>{error}</span>
              <button style={styles.errorDismiss} onClick={() => setError(null)}>
                x
              </button>
            </div>
          )}

          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <>
              <header style={styles.panelHeader}>
                <h2 style={styles.panelTitle}>Overview</h2>
                <p style={styles.panelDescription}>
                  Your creator dashboard at a glance
                </p>
              </header>

              {/* Stats Grid */}
              <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                  <div
                    style={{
                      ...styles.statIcon,
                      background: 'rgba(74, 222, 128, 0.15)',
                    }}
                  >
                    <SNIcon name="creditCard" size="sm" color="#4ade80" />
                  </div>
                  <p style={styles.statValue}>{formatCurrency(totalEarnings)}</p>
                  <p style={styles.statLabel}>Total Earnings</p>
                  {thisMonthEarnings > 0 && (
                    <p style={{ ...styles.statChange, color: '#4ade80' }}>
                      +{formatCurrency(thisMonthEarnings)} this month
                    </p>
                  )}
                </div>

                <div style={styles.statCard}>
                  <div
                    style={{
                      ...styles.statIcon,
                      background: 'rgba(139, 92, 246, 0.15)',
                    }}
                  >
                    <SNIcon name="grid" size="sm" color="#a78bfa" />
                  </div>
                  <p style={styles.statValue}>{publishedItems}</p>
                  <p style={styles.statLabel}>Published Items</p>
                </div>

                <div style={styles.statCard}>
                  <div
                    style={{
                      ...styles.statIcon,
                      background: 'rgba(59, 130, 246, 0.15)',
                    }}
                  >
                    <SNIcon name="cart" size="sm" color="#3b82f6" />
                  </div>
                  <p style={styles.statValue}>{formatNumber(totalSales)}</p>
                  <p style={styles.statLabel}>Total Sales</p>
                </div>

                <div style={styles.statCard}>
                  <div
                    style={{
                      ...styles.statIcon,
                      background: 'rgba(251, 191, 36, 0.15)',
                    }}
                  >
                    <SNIcon name="eye" size="sm" color="#fbbf24" />
                  </div>
                  <p style={styles.statValue}>
                    {formatNumber(
                      items.reduce((sum, i) => sum + (i.downloads || 0), 0)
                    )}
                  </p>
                  <p style={styles.statLabel}>Total Downloads</p>
                </div>
              </div>

              {/* Quick Actions */}
              <div style={styles.section}>
                <h3 style={styles.sectionTitle}>Quick Actions</h3>
                <div style={styles.quickActions}>
                  <div
                    style={styles.actionCard}
                    onClick={() => navigate('/publish/pipeline')}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.4)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.1)';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    <div
                      style={{
                        ...styles.actionIcon,
                        background: 'rgba(139, 92, 246, 0.15)',
                      }}
                    >
                      <SNIcon name="add" size="sm" color="#a78bfa" />
                    </div>
                    <div style={styles.actionContent}>
                      <p style={styles.actionTitle}>Publish Pipeline</p>
                      <p style={styles.actionDescription}>
                        Share your creation with the world
                      </p>
                    </div>
                  </div>

                  <div
                    style={styles.actionCard}
                    onClick={() => handleTabChange('earnings')}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(74, 222, 128, 0.4)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.1)';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    <div
                      style={{
                        ...styles.actionIcon,
                        background: 'rgba(74, 222, 128, 0.15)',
                      }}
                    >
                      <SNIcon name="download" size="sm" color="#4ade80" />
                    </div>
                    <div style={styles.actionContent}>
                      <p style={styles.actionTitle}>Request Payout</p>
                      <p style={styles.actionDescription}>
                        Withdraw your earnings
                      </p>
                    </div>
                  </div>

                  <div
                    style={styles.actionCard}
                    onClick={() => handleTabChange('analytics')}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.4)';
                      e.currentTarget.style.transform = 'translateY(-2px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = 'rgba(139, 92, 246, 0.1)';
                      e.currentTarget.style.transform = 'translateY(0)';
                    }}
                  >
                    <div
                      style={{
                        ...styles.actionIcon,
                        background: 'rgba(59, 130, 246, 0.15)',
                      }}
                    >
                      <SNIcon name="chart" size="sm" color="#3b82f6" />
                    </div>
                    <div style={styles.actionContent}>
                      <p style={styles.actionTitle}>View Analytics</p>
                      <p style={styles.actionDescription}>
                        Track your performance
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Top Performing Items */}
              {analytics?.topItems && analytics.topItems.length > 0 && (
                <div style={styles.section}>
                  <h3 style={styles.sectionTitle}>
                    <SNIcon name="star" size="sm" color="#fbbf24" />
                    Top Performing Items
                  </h3>
                  <div style={styles.topItemsGrid}>
                    {analytics.topItems.slice(0, 4).map((item, index) => (
                      <div key={item.id} style={styles.topItemCard}>
                        <div style={styles.topItemRank}>{index + 1}</div>
                        <div style={styles.topItemInfo}>
                          <p style={styles.topItemName}>{item.name}</p>
                          <div style={styles.topItemStats}>
                            <span>{item.sales} sales</span>
                            <span>{item.downloads} downloads</span>
                          </div>
                        </div>
                        <span style={styles.topItemRevenue}>
                          {formatCurrency(item.revenue)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* My Items Tab */}
          {activeTab === 'items' && (
            <>
              <header style={styles.panelHeader}>
                <h2 style={styles.panelTitle}>My Items</h2>
                <p style={styles.panelDescription}>
                  Manage your published marketplace items
                </p>
              </header>
              <CreatorItemsList />
            </>
          )}

          {/* Analytics Tab */}
          {activeTab === 'analytics' && (
            <>
              <header style={styles.panelHeader}>
                <h2 style={styles.panelTitle}>Analytics</h2>
                <p style={styles.panelDescription}>
                  Track your sales performance and trends
                </p>
              </header>

              <div style={styles.analyticsContainer}>
                {/* Period Selection */}
                <div style={styles.periodTabs}>
                  {([7, 30, 90] as const).map((period) => (
                    <button
                      key={period}
                      style={{
                        ...styles.periodTab,
                        ...(analyticsPeriod === period ? styles.periodTabActive : {}),
                      }}
                      onClick={() => handlePeriodChange(period)}
                    >
                      {period === 7 ? '7 Days' : period === 30 ? '30 Days' : '90 Days'}
                    </button>
                  ))}
                </div>

                {/* Revenue Stats */}
                <div style={styles.statsGrid}>
                  <div style={styles.statCard}>
                    <p style={styles.statLabel}>Revenue (Period)</p>
                    <p style={styles.statValue}>
                      {formatCurrency(
                        analyticsPeriod === 7
                          ? analytics?.revenueByPeriod?.week || 0
                          : analyticsPeriod === 30
                          ? analytics?.revenueByPeriod?.month || 0
                          : analytics?.revenueByPeriod?.year || 0
                      )}
                    </p>
                  </div>
                  <div style={styles.statCard}>
                    <p style={styles.statLabel}>Sales (Period)</p>
                    <p style={styles.statValue}>
                      {formatNumber(analytics?.totalSales || 0)}
                    </p>
                  </div>
                  <div style={styles.statCard}>
                    <p style={styles.statLabel}>Avg. Order Value</p>
                    <p style={styles.statValue}>
                      {analytics?.totalSales
                        ? formatCurrency(
                            (analytics?.totalRevenue || 0) / analytics.totalSales
                          )
                        : '$0.00'}
                    </p>
                  </div>
                </div>

                {/* Sales Chart */}
                <div style={styles.chartCard}>
                  <h4 style={styles.chartTitle}>Sales Over Time</h4>
                  {isLoadingAnalytics ? (
                    <div style={styles.chartPlaceholder}>Loading chart...</div>
                  ) : analytics?.dailySales && analytics.dailySales.length > 0 ? (
                    <SalesChart data={analytics.dailySales} />
                  ) : (
                    <div style={styles.chartPlaceholder}>
                      No sales data available for this period
                    </div>
                  )}
                </div>

                {/* Top Items */}
                {analytics?.topItems && analytics.topItems.length > 0 && (
                  <div style={styles.chartCard}>
                    <h4 style={styles.chartTitle}>Top Performing Items</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      {analytics.topItems.map((item, index) => (
                        <div
                          key={item.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 16px',
                            background: 'rgba(15, 15, 25, 0.4)',
                            borderRadius: 10,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <span
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: 6,
                                background: 'rgba(139, 92, 246, 0.15)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 12,
                                fontWeight: 700,
                                color: '#a78bfa',
                              }}
                            >
                              {index + 1}
                            </span>
                            <span style={{ fontWeight: 500, color: '#f1f5f9' }}>
                              {item.name}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: 24, alignItems: 'center' }}>
                            <span style={{ fontSize: 13, color: '#64748b' }}>
                              {item.sales} sales
                            </span>
                            <span style={{ fontSize: 13, color: '#64748b' }}>
                              {item.downloads} downloads
                            </span>
                            <span
                              style={{ fontSize: 14, fontWeight: 600, color: '#4ade80' }}
                            >
                              {formatCurrency(item.revenue)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {/* Earnings Tab */}
          {activeTab === 'earnings' && (
            <>
              <header style={styles.panelHeader}>
                <h2 style={styles.panelTitle}>Earnings</h2>
                <p style={styles.panelDescription}>
                  Manage your earnings and request payouts
                </p>
              </header>
              <EarningsPanel />
            </>
          )}

          {/* Royalties Tab */}
          {activeTab === 'royalties' && (
            <>
              <header style={styles.panelHeader}>
                <h2 style={styles.panelTitle}>Royalties</h2>
                <p style={styles.panelDescription}>
                  Track royalties from derivative works
                </p>
              </header>
              <RoyaltyDashboard
                userId={user?.id || ''}
                fetchReceivedRoyalties={fetchReceivedRoyalties}
                fetchPaidRoyalties={fetchPaidRoyalties}
                stripeConnected={account?.chargesEnabled}
                onConnectStripe={() => navigate('/settings?tab=creator')}
              />
            </>
          )}
        </main>
      </div>

      {/* Global styles */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

// ==================
// Sales Chart Component
// ==================

interface SalesChartProps {
  data: Array<{ date: string; sales: number; revenue: number }>;
}

const SalesChart: React.FC<SalesChartProps> = ({ data }) => {
  const chartWidth = 700;
  const chartHeight = 200;
  const padding = { top: 20, right: 30, bottom: 40, left: 60 };
  const innerWidth = chartWidth - padding.left - padding.right;
  const innerHeight = chartHeight - padding.top - padding.bottom;

  // Get max values for scaling
  const maxRevenue = Math.max(...data.map((d) => d.revenue), 1);
  const maxSales = Math.max(...data.map((d) => d.sales), 1);

  // Scale functions
  const xScale = (index: number) =>
    (index / (data.length - 1 || 1)) * innerWidth;
  const yScaleRevenue = (value: number) =>
    innerHeight - (value / maxRevenue) * innerHeight;

  // Generate path
  const revenuePath = data
    .map(
      (d, i) =>
        `${i === 0 ? 'M' : 'L'} ${xScale(i)} ${yScaleRevenue(d.revenue)}`
    )
    .join(' ');

  // Format date for display
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  };

  // Show every nth label to avoid crowding
  const labelInterval = Math.ceil(data.length / 7);

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        style={{ width: '100%', maxWidth: chartWidth, height: 'auto' }}
      >
        <g transform={`translate(${padding.left}, ${padding.top})`}>
          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
            <g key={tick}>
              <line
                x1={0}
                y1={tick * innerHeight}
                x2={innerWidth}
                y2={tick * innerHeight}
                stroke="rgba(139, 92, 246, 0.1)"
              />
              <text
                x={-12}
                y={tick * innerHeight + 4}
                textAnchor="end"
                fontSize={11}
                fill="#64748b"
              >
                ${((1 - tick) * maxRevenue / 100).toFixed(0)}
              </text>
            </g>
          ))}

          {/* Revenue area fill */}
          <path
            d={`${revenuePath} L ${xScale(data.length - 1)} ${innerHeight} L ${xScale(
              0
            )} ${innerHeight} Z`}
            fill="url(#revenueGradient)"
            opacity={0.4}
          />

          {/* Revenue line */}
          <path
            d={revenuePath}
            fill="none"
            stroke="#8b5cf6"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* X-axis labels */}
          {data.map(
            (d, i) =>
              i % labelInterval === 0 && (
                <text
                  key={d.date}
                  x={xScale(i)}
                  y={innerHeight + 24}
                  textAnchor="middle"
                  fontSize={11}
                  fill="#64748b"
                >
                  {formatDate(d.date)}
                </text>
              )
          )}

          {/* Data points */}
          {data.map((d, i) => (
            <circle
              key={`rev-${d.date}`}
              cx={xScale(i)}
              cy={yScaleRevenue(d.revenue)}
              r={4}
              fill="#8b5cf6"
            />
          ))}

          {/* Gradient definition */}
          <defs>
            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>
        </g>
      </svg>

      {/* Legend */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 24,
          marginTop: 16,
          fontSize: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 20,
              height: 3,
              background: '#8b5cf6',
              borderRadius: 2,
            }}
          />
          <span style={{ color: '#94a3b8' }}>Revenue</span>
        </div>
      </div>
    </div>
  );
};

export default CreatorDashboardPage;

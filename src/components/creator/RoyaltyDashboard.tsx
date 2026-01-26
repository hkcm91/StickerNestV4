/**
 * StickerNest v2 - Royalty Dashboard
 *
 * Dashboard for creators to view their royalty earnings and payments.
 *
 * Features:
 * - Incoming royalties (earned from others using your assets)
 * - Outgoing royalties (paid to creators of parent assets)
 * - Payment history with status tracking
 * - Pending royalties overview
 *
 * @version 1.0.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';

// =============================================================================
// Types
// =============================================================================

export interface RoyaltyDistribution {
  id: string;
  purchaseId: string;
  sourceItemName: string;
  amountCents: number;
  status: 'pending' | 'completed' | 'failed';
  transferredAt: Date | null;
  createdAt: Date;
  recipientName?: string;
}

export interface RoyaltySummary {
  totalReceivedCents: number;
  totalPendingCents: number;
  totalPaidCents: number;
  receivedThisMonth: number;
  paidThisMonth: number;
}

export interface RoyaltyDashboardProps {
  /** Current user ID */
  userId: string;
  /** Fetch incoming royalties (you receive) */
  fetchReceivedRoyalties: (options: {
    limit: number;
    offset: number;
  }) => Promise<{
    distributions: RoyaltyDistribution[];
    total: number;
    totalReceivedCents: number;
  }>;
  /** Fetch outgoing royalties (you paid) */
  fetchPaidRoyalties: (options: {
    limit: number;
    offset: number;
  }) => Promise<{
    distributions: RoyaltyDistribution[];
    total: number;
    totalPaidCents: number;
  }>;
  /** Fetch pending royalties awaiting payout */
  fetchPendingRoyalties?: () => Promise<{
    totalPendingCents: number;
    purchases: Array<{
      purchaseId: string;
      itemName: string;
      amountCents: number;
      heldAt: Date;
      heldReason: string;
    }>;
  } | null>;
  /** Link to Stripe dashboard */
  stripeDashboardUrl?: string;
  /** Whether Stripe is connected */
  stripeConnected?: boolean;
  /** Connect Stripe account callback */
  onConnectStripe?: () => void;
}

type TabType = 'received' | 'paid';

// =============================================================================
// Helper Functions
// =============================================================================

const formatCurrency = (cents: number): string => {
  return `$${(cents / 100).toFixed(2)}`;
};

const formatDate = (date: Date | string): string => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getStatusColor = (status: string): string => {
  switch (status) {
    case 'completed':
      return '#4fd1c5';
    case 'pending':
      return '#fbbf24';
    case 'failed':
      return '#ef4444';
    default:
      return '#94a3b8';
  }
};

// =============================================================================
// Sub-components
// =============================================================================

const StatCard: React.FC<{
  label: string;
  value: string;
  subValue?: string;
  color?: string;
}> = ({ label, value, subValue, color = '#4fd1c5' }) => (
  <div className="stat-card">
    <div className="stat-label">{label}</div>
    <div className="stat-value" style={{ color }}>
      {value}
    </div>
    {subValue && <div className="stat-sub">{subValue}</div>}
  </div>
);

const EmptyState: React.FC<{ message: string }> = ({ message }) => (
  <div className="empty-state">
    <div className="empty-icon">$</div>
    <div className="empty-message">{message}</div>
  </div>
);

const DistributionRow: React.FC<{
  distribution: RoyaltyDistribution;
  type: 'received' | 'paid';
}> = ({ distribution, type }) => (
  <div className="distribution-row">
    <div className="distribution-info">
      <div className="distribution-item">{distribution.sourceItemName}</div>
      <div className="distribution-meta">
        {type === 'paid' && distribution.recipientName && (
          <span>to {distribution.recipientName} - </span>
        )}
        {formatDate(distribution.createdAt)}
      </div>
    </div>
    <div className="distribution-amount">
      <span className="amount-value">
        {type === 'received' ? '+' : '-'}
        {formatCurrency(distribution.amountCents)}
      </span>
      <span
        className="amount-status"
        style={{ color: getStatusColor(distribution.status) }}
      >
        {distribution.status}
      </span>
    </div>
  </div>
);

// =============================================================================
// Main Component
// =============================================================================

export const RoyaltyDashboard: React.FC<RoyaltyDashboardProps> = ({
  userId,
  fetchReceivedRoyalties,
  fetchPaidRoyalties,
  fetchPendingRoyalties,
  stripeDashboardUrl,
  stripeConnected = false,
  onConnectStripe,
}) => {
  // State
  const [activeTab, setActiveTab] = useState<TabType>('received');
  const [receivedData, setReceivedData] = useState<{
    distributions: RoyaltyDistribution[];
    total: number;
    totalReceivedCents: number;
  } | null>(null);
  const [paidData, setPaidData] = useState<{
    distributions: RoyaltyDistribution[];
    total: number;
    totalPaidCents: number;
  } | null>(null);
  const [pendingData, setPendingData] = useState<{
    totalPendingCents: number;
    purchases: Array<{
      purchaseId: string;
      itemName: string;
      amountCents: number;
      heldAt: Date;
      heldReason: string;
    }>;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(0);
  const pageSize = 10;

  // Store fetch functions in refs to avoid infinite loops from callback identity changes
  const fetchFunctionsRef = useRef({
    fetchReceivedRoyalties,
    fetchPaidRoyalties,
    fetchPendingRoyalties,
  });

  // Keep refs updated with latest callbacks
  useEffect(() => {
    fetchFunctionsRef.current = {
      fetchReceivedRoyalties,
      fetchPaidRoyalties,
      fetchPendingRoyalties,
    };
  });

  // Load data - only re-run when page changes
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const { fetchReceivedRoyalties, fetchPaidRoyalties, fetchPendingRoyalties } = fetchFunctionsRef.current;
        const [received, paid, pending] = await Promise.all([
          fetchReceivedRoyalties({ limit: pageSize, offset: page * pageSize }),
          fetchPaidRoyalties({ limit: pageSize, offset: page * pageSize }),
          fetchPendingRoyalties?.() || Promise.resolve(null),
        ]);

        setReceivedData(received);
        setPaidData(paid);
        setPendingData(pending);
      } catch (error) {
        console.error('Failed to load royalty data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [page]);

  // Current data based on tab
  const currentData = activeTab === 'received' ? receivedData : paidData;
  const currentDistributions = currentData?.distributions || [];
  const currentTotal = currentData?.total || 0;

  // Summary stats
  const summary: RoyaltySummary = useMemo(() => {
    return {
      totalReceivedCents: receivedData?.totalReceivedCents || 0,
      totalPendingCents: pendingData?.totalPendingCents || 0,
      totalPaidCents: paidData?.totalPaidCents || 0,
      receivedThisMonth: 0, // Would need date filtering
      paidThisMonth: 0,
    };
  }, [receivedData, paidData, pendingData]);

  // Render
  return (
    <div className="royalty-dashboard">
      <style>{`
        .royalty-dashboard {
          color: #e2e8f0;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          max-width: 900px;
          margin: 0 auto;
        }

        .dashboard-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
        }

        .dashboard-title {
          font-size: 24px;
          font-weight: 600;
          color: #fff;
          margin: 0;
        }

        .stripe-connect-banner {
          background: linear-gradient(135deg, rgba(79, 209, 197, 0.15), rgba(59, 130, 246, 0.15));
          border: 1px solid rgba(79, 209, 197, 0.3);
          border-radius: 12px;
          padding: 16px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
        }

        .banner-content {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .banner-title {
          font-size: 14px;
          font-weight: 600;
        }

        .banner-description {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.6);
        }

        .connect-btn {
          padding: 10px 20px;
          background: #4fd1c5;
          color: #1e1e2e;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.2s;
        }

        .connect-btn:hover {
          background: #38b2ac;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 16px;
          margin-bottom: 24px;
        }

        .stat-card {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          padding: 20px;
          text-align: center;
        }

        .stat-label {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.5);
          margin-bottom: 8px;
        }

        .stat-value {
          font-size: 28px;
          font-weight: 700;
        }

        .stat-sub {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.4);
          margin-top: 4px;
        }

        .pending-banner {
          background: rgba(251, 191, 36, 0.1);
          border: 1px solid rgba(251, 191, 36, 0.2);
          border-radius: 12px;
          padding: 16px;
          margin-bottom: 24px;
        }

        .pending-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 12px;
        }

        .pending-title {
          font-size: 14px;
          font-weight: 600;
          color: #fbbf24;
        }

        .pending-amount {
          font-size: 16px;
          font-weight: 700;
          color: #fbbf24;
        }

        .pending-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .pending-item {
          display: flex;
          justify-content: space-between;
          font-size: 13px;
          color: rgba(255, 255, 255, 0.7);
        }

        .tabs {
          display: flex;
          gap: 8px;
          margin-bottom: 16px;
        }

        .tab {
          padding: 10px 20px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 8px;
          color: rgba(255, 255, 255, 0.6);
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s;
        }

        .tab:hover {
          background: rgba(255, 255, 255, 0.08);
        }

        .tab.active {
          background: rgba(79, 209, 197, 0.15);
          border-color: rgba(79, 209, 197, 0.3);
          color: #4fd1c5;
        }

        .distributions-container {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 12px;
          overflow: hidden;
        }

        .distributions-header {
          display: flex;
          justify-content: space-between;
          padding: 12px 16px;
          background: rgba(0, 0, 0, 0.2);
          border-bottom: 1px solid rgba(255, 255, 255, 0.05);
          font-size: 12px;
          color: rgba(255, 255, 255, 0.4);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .distribution-row {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.05);
          transition: background 0.2s;
        }

        .distribution-row:last-child {
          border-bottom: none;
        }

        .distribution-row:hover {
          background: rgba(255, 255, 255, 0.02);
        }

        .distribution-info {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .distribution-item {
          font-size: 14px;
          font-weight: 500;
        }

        .distribution-meta {
          font-size: 12px;
          color: rgba(255, 255, 255, 0.4);
        }

        .distribution-amount {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
        }

        .amount-value {
          font-size: 14px;
          font-weight: 600;
        }

        .amount-status {
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .pagination {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 16px;
          background: rgba(0, 0, 0, 0.2);
          border-top: 1px solid rgba(255, 255, 255, 0.05);
        }

        .pagination-info {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.5);
        }

        .pagination-buttons {
          display: flex;
          gap: 8px;
        }

        .page-btn {
          padding: 6px 12px;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 6px;
          color: #fff;
          font-size: 13px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .page-btn:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.1);
        }

        .page-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        .loading-state {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 60px;
          color: rgba(255, 255, 255, 0.5);
        }

        .spinner {
          width: 24px;
          height: 24px;
          border: 2px solid rgba(79, 209, 197, 0.2);
          border-top-color: #4fd1c5;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin-right: 12px;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }

        .empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 60px 20px;
          color: rgba(255, 255, 255, 0.5);
        }

        .empty-icon {
          width: 60px;
          height: 60px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.05);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          margin-bottom: 16px;
        }

        .empty-message {
          font-size: 14px;
          text-align: center;
        }

        .stripe-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          background: rgba(99, 91, 255, 0.15);
          border: 1px solid rgba(99, 91, 255, 0.3);
          border-radius: 8px;
          color: #635bff;
          font-size: 13px;
          font-weight: 500;
          text-decoration: none;
          cursor: pointer;
          transition: all 0.2s;
        }

        .stripe-link:hover {
          background: rgba(99, 91, 255, 0.25);
        }

        @media (max-width: 640px) {
          .stats-grid {
            grid-template-columns: 1fr;
          }

          .stripe-connect-banner {
            flex-direction: column;
            gap: 12px;
            text-align: center;
          }

          .dashboard-header {
            flex-direction: column;
            gap: 12px;
            align-items: flex-start;
          }
        }
      `}</style>

      {/* Header */}
      <div className="dashboard-header">
        <h2 className="dashboard-title">Royalty Dashboard</h2>
        {stripeDashboardUrl && stripeConnected && (
          <a
            href={stripeDashboardUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="stripe-link"
          >
            Open Stripe Dashboard
          </a>
        )}
      </div>

      {/* Stripe Connect Banner */}
      {!stripeConnected && onConnectStripe && (
        <div className="stripe-connect-banner">
          <div className="banner-content">
            <div className="banner-title">Connect Stripe to receive payouts</div>
            <div className="banner-description">
              Your royalty earnings are being held. Connect a Stripe account to receive payments.
            </div>
          </div>
          <button className="connect-btn" onClick={onConnectStripe}>
            Connect Stripe
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="stats-grid">
        <StatCard
          label="Total Earned"
          value={formatCurrency(summary.totalReceivedCents)}
          color="#4fd1c5"
        />
        <StatCard
          label="Pending Payout"
          value={formatCurrency(summary.totalPendingCents)}
          color="#fbbf24"
        />
        <StatCard
          label="Total Paid Out"
          value={formatCurrency(summary.totalPaidCents)}
          subValue="To parent asset creators"
          color="#94a3b8"
        />
      </div>

      {/* Pending Royalties Banner */}
      {pendingData && pendingData.totalPendingCents > 0 && (
        <div className="pending-banner">
          <div className="pending-header">
            <span className="pending-title">Pending Royalties</span>
            <span className="pending-amount">
              {formatCurrency(pendingData.totalPendingCents)}
            </span>
          </div>
          <div className="pending-list">
            {pendingData.purchases.slice(0, 3).map((purchase) => (
              <div key={purchase.purchaseId} className="pending-item">
                <span>{purchase.itemName}</span>
                <span>{formatCurrency(purchase.amountCents)}</span>
              </div>
            ))}
            {pendingData.purchases.length > 3 && (
              <div className="pending-item" style={{ color: 'rgba(255,255,255,0.4)' }}>
                <span>+{pendingData.purchases.length - 3} more</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${activeTab === 'received' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('received');
            setPage(0);
          }}
        >
          Received ({receivedData?.total || 0})
        </button>
        <button
          className={`tab ${activeTab === 'paid' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('paid');
            setPage(0);
          }}
        >
          Paid ({paidData?.total || 0})
        </button>
      </div>

      {/* Distributions List */}
      <div className="distributions-container">
        <div className="distributions-header">
          <span>{activeTab === 'received' ? 'From' : 'To'}</span>
          <span>Amount</span>
        </div>

        {isLoading ? (
          <div className="loading-state">
            <div className="spinner" />
            <span>Loading...</span>
          </div>
        ) : currentDistributions.length === 0 ? (
          <EmptyState
            message={
              activeTab === 'received'
                ? 'No royalties received yet. When others use your assets with royalty requirements, earnings will appear here.'
                : 'No royalties paid yet. Royalties are paid automatically when you sell items that incorporate other creators\' work.'
            }
          />
        ) : (
          <>
            {currentDistributions.map((dist) => (
              <DistributionRow key={dist.id} distribution={dist} type={activeTab} />
            ))}

            <div className="pagination">
              <span className="pagination-info">
                Showing {page * pageSize + 1}-
                {Math.min((page + 1) * pageSize, currentTotal)} of {currentTotal}
              </span>
              <div className="pagination-buttons">
                <button
                  className="page-btn"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                >
                  Previous
                </button>
                <button
                  className="page-btn"
                  onClick={() => setPage((p) => p + 1)}
                  disabled={(page + 1) * pageSize >= currentTotal}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default RoyaltyDashboard;

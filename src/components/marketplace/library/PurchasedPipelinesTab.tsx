/**
 * StickerNest v4 - Purchased Pipelines Tab
 *
 * Displays user's purchased pipelines from /api/pipelines/purchases.
 * Shows pipeline cards with name, thumbnail, purchase date, and action buttons.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { pipelinesApi, type PipelinePurchase, type EmbedToken } from '../../../services/api/pipelines';

// ==================
// Types
// ==================

interface EmbedModalState {
  isOpen: boolean;
  purchase: PipelinePurchase | null;
  token: EmbedToken | null;
  isLoading: boolean;
}

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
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
  // Card styles
  card: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    overflow: 'hidden',
    transition: 'transform 0.2s, border-color 0.2s, box-shadow 0.2s',
  },
  cardHover: {
    transform: 'translateY(-4px)',
    borderColor: 'rgba(139, 92, 246, 0.4)',
    boxShadow: '0 8px 32px rgba(139, 92, 246, 0.15)',
  },
  thumbnail: {
    width: '100%',
    height: 140,
    objectFit: 'cover',
    background: 'linear-gradient(135deg, #1a1a24 0%, #0f0f19 100%)',
  },
  thumbnailPlaceholder: {
    width: '100%',
    height: 140,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #1a1a24 0%, #0f0f19 100%)',
    fontSize: 40,
  },
  content: {
    padding: 16,
  },
  name: {
    fontSize: 16,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 8,
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    fontWeight: 500,
  },
  statusActive: {
    color: '#22c55e',
  },
  statusExpired: {
    color: '#f59e0b',
  },
  statusCanceled: {
    color: '#ef4444',
  },
  date: {
    fontSize: 12,
    color: '#64748b',
  },
  actions: {
    display: 'flex',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '10px 12px',
    borderRadius: 8,
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    textDecoration: 'none',
    transition: 'background 0.2s, opacity 0.2s',
    border: 'none',
  },
  primaryButton: {
    background: '#8b5cf6',
    color: '#fff',
  },
  secondaryButton: {
    background: 'rgba(255, 255, 255, 0.1)',
    color: '#fff',
  },
  // Modal styles
  modalOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.8)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    padding: 24,
  },
  modal: {
    background: '#1a1a24',
    borderRadius: 16,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    maxWidth: 600,
    width: '100%',
    maxHeight: '90vh',
    overflow: 'auto',
  },
  modalHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
  },
  closeButton: {
    background: 'rgba(255, 255, 255, 0.1)',
    border: 'none',
    borderRadius: 8,
    padding: '8px 12px',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: 16,
  },
  modalBody: {
    padding: 20,
  },
  embedContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  settingsGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 16,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.3px',
  },
  input: {
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    outline: 'none',
  },
  select: {
    padding: '10px 12px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    cursor: 'pointer',
  },
  codeContainer: {
    position: 'relative',
  },
  codeArea: {
    width: '100%',
    minHeight: 120,
    padding: 16,
    background: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 10,
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#94a3b8',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    resize: 'vertical',
    lineHeight: 1.6,
  },
  copyButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: '8px 16px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 6,
    color: '#fff',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    transition: 'background 0.2s',
  },
  copySuccess: {
    background: '#22c55e',
  },
  tabs: {
    display: 'flex',
    gap: 4,
    marginBottom: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 8,
    padding: 4,
  },
  tab: {
    flex: 1,
    padding: '8px 12px',
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    color: '#64748b',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background 0.2s, color 0.2s',
  },
  tabActive: {
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#fff',
  },
};

// ==================
// Helper Functions
// ==================

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const getStatusStyle = (status: string) => {
  switch (status) {
    case 'active':
      return styles.statusActive;
    case 'expired':
      return styles.statusExpired;
    case 'canceled':
    case 'refunded':
      return styles.statusCanceled;
    default:
      return { color: '#64748b' };
  }
};

const getStatusLabel = (status: string) => {
  switch (status) {
    case 'active':
      return 'Active';
    case 'expired':
      return 'Expired';
    case 'canceled':
      return 'Canceled';
    case 'refunded':
      return 'Refunded';
    default:
      return status;
  }
};

// ==================
// Sub-Components
// ==================

interface PipelineCardProps {
  purchase: PipelinePurchase;
  onGetEmbedCode: () => void;
}

const PipelineCard: React.FC<PipelineCardProps> = ({ purchase, onGetEmbedCode }) => {
  const [isHovered, setIsHovered] = useState(false);
  const product = purchase.product;

  return (
    <article
      style={{
        ...styles.card,
        ...(isHovered ? styles.cardHover : {}),
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Thumbnail */}
      {product.thumbnailUrl ? (
        <img
          src={product.thumbnailUrl}
          alt={product.name}
          style={styles.thumbnail}
          loading="lazy"
        />
      ) : (
        <div style={styles.thumbnailPlaceholder}>
          <span role="img" aria-label="Pipeline">&#9881;</span>
        </div>
      )}

      {/* Content */}
      <div style={styles.content}>
        <h3 style={styles.name}>{product.name}</h3>

        <div style={styles.meta}>
          <span style={{ ...styles.status, ...getStatusStyle(purchase.status) }}>
            <span>&#9679;</span>
            {getStatusLabel(purchase.status)}
          </span>
          <span style={styles.date}>
            {formatDate(purchase.purchasedAt)}
          </span>
        </div>

        <div style={styles.actions}>
          <Link
            to={`/embed/pipeline/${product.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              ...styles.actionButton,
              ...styles.primaryButton,
            }}
          >
            <span>&#9658;</span>
            Use Pipeline
          </Link>
          <button
            onClick={onGetEmbedCode}
            style={{
              ...styles.actionButton,
              ...styles.secondaryButton,
            }}
          >
            <span>&lt;/&gt;</span>
            Embed
          </button>
        </div>
      </div>
    </article>
  );
};

interface EmbedModalProps {
  state: EmbedModalState;
  onClose: () => void;
}

const EmbedModal: React.FC<EmbedModalProps> = ({ state, onClose }) => {
  const [width, setWidth] = useState<string>('100%');
  const [height, setHeight] = useState<number>(400);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [activeTab, setActiveTab] = useState<'iframe' | 'url'>('iframe');
  const [copied, setCopied] = useState(false);

  if (!state.isOpen || !state.purchase) return null;

  const product = state.purchase.product;
  const baseUrl = window.location.origin;

  const generateEmbedUrl = () => {
    const params = new URLSearchParams();
    if (state.token?.token) {
      params.set('token', state.token.token);
    }
    if (theme !== 'system') params.set('theme', theme);

    const queryString = params.toString();
    return `${baseUrl}/embed/pipeline/${product.slug}${queryString ? `?${queryString}` : ''}`;
  };

  const generateIframeCode = () => {
    const url = generateEmbedUrl();
    return `<iframe
  src="${url}"
  width="${width}"
  height="${height}"
  frameborder="0"
  allow="clipboard-write"
  style="border-radius: 8px; border: none;"
></iframe>`;
  };

  const handleCopy = async () => {
    const code = activeTab === 'iframe' ? generateIframeCode() : generateEmbedUrl();

    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div style={styles.modalOverlay} onClick={handleOverlayClick}>
      <div style={styles.modal}>
        <div style={styles.modalHeader}>
          <h2 style={styles.modalTitle}>Embed {product.name}</h2>
          <button style={styles.closeButton} onClick={onClose}>
            &#10005;
          </button>
        </div>

        <div style={styles.modalBody}>
          {state.isLoading ? (
            <div style={styles.loading}>Loading embed settings...</div>
          ) : (
            <div style={styles.embedContainer}>
              {/* Settings */}
              <div style={styles.settingsGrid}>
                <div style={styles.field}>
                  <label style={styles.label}>Width</label>
                  <input
                    type="text"
                    value={width}
                    onChange={(e) => setWidth(e.target.value)}
                    placeholder="100% or 600"
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Height (px)</label>
                  <input
                    type="number"
                    value={height}
                    onChange={(e) => setHeight(parseInt(e.target.value) || 400)}
                    min={200}
                    max={2000}
                    style={styles.input}
                  />
                </div>

                <div style={styles.field}>
                  <label style={styles.label}>Theme</label>
                  <select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value as 'light' | 'dark' | 'system')}
                    style={styles.select}
                  >
                    <option value="system">System (Auto)</option>
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
              </div>

              {/* Code Output */}
              <div>
                <div style={styles.tabs}>
                  <button
                    style={{
                      ...styles.tab,
                      ...(activeTab === 'iframe' ? styles.tabActive : {}),
                    }}
                    onClick={() => setActiveTab('iframe')}
                  >
                    Embed Code
                  </button>
                  <button
                    style={{
                      ...styles.tab,
                      ...(activeTab === 'url' ? styles.tabActive : {}),
                    }}
                    onClick={() => setActiveTab('url')}
                  >
                    URL Only
                  </button>
                </div>

                <div style={styles.codeContainer}>
                  <textarea
                    readOnly
                    value={activeTab === 'iframe' ? generateIframeCode() : generateEmbedUrl()}
                    style={styles.codeArea}
                  />
                  <button
                    style={{
                      ...styles.copyButton,
                      ...(copied ? styles.copySuccess : {}),
                    }}
                    onClick={handleCopy}
                  >
                    {copied ? (
                      <>
                        <span>&#10003;</span>
                        Copied!
                      </>
                    ) : (
                      <>
                        <span>&#128203;</span>
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================
// Main Component
// ==================

export const PurchasedPipelinesTab: React.FC = () => {
  const [purchases, setPurchases] = useState<PipelinePurchase[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [embedModal, setEmbedModal] = useState<EmbedModalState>({
    isOpen: false,
    purchase: null,
    token: null,
    isLoading: false,
  });

  // Load purchased pipelines
  useEffect(() => {
    async function loadPurchases() {
      try {
        setIsLoading(true);
        setError(null);

        const response = await pipelinesApi.getPurchases();

        if (response.success && response.data) {
          setPurchases(response.data);
        } else {
          setError(response.error?.message || 'Failed to load your purchased pipelines');
        }
      } catch (err) {
        console.error('Failed to load pipeline purchases:', err);
        setError('Failed to load your purchased pipelines');
      } finally {
        setIsLoading(false);
      }
    }

    loadPurchases();
  }, []);

  const handleGetEmbedCode = useCallback(async (purchase: PipelinePurchase) => {
    setEmbedModal({
      isOpen: true,
      purchase,
      token: null,
      isLoading: true,
    });

    try {
      // Try to get existing embed tokens
      const response = await pipelinesApi.getEmbedTokens(purchase.product.id);

      if (response.success && response.data && response.data.length > 0) {
        // Use the first active token
        const activeToken = response.data.find(t => t.isActive) || response.data[0];
        setEmbedModal(prev => ({
          ...prev,
          token: activeToken,
          isLoading: false,
        }));
      } else {
        // Create a new embed token
        const createResponse = await pipelinesApi.createEmbedToken(purchase.product.id, {
          theme: 'system',
          showBranding: true,
        });

        if (createResponse.success && createResponse.data) {
          setEmbedModal(prev => ({
            ...prev,
            token: createResponse.data!,
            isLoading: false,
          }));
        } else {
          // If we can't create a token, still allow embedding without token
          setEmbedModal(prev => ({
            ...prev,
            isLoading: false,
          }));
        }
      }
    } catch (err) {
      console.error('Failed to get/create embed token:', err);
      // Still allow embedding without token
      setEmbedModal(prev => ({
        ...prev,
        isLoading: false,
      }));
    }
  }, []);

  const handleCloseModal = useCallback(() => {
    setEmbedModal({
      isOpen: false,
      purchase: null,
      token: null,
      isLoading: false,
    });
  }, []);

  // Loading state
  if (isLoading) {
    return <div style={styles.loading}>Loading your pipelines...</div>;
  }

  // Error state
  if (error) {
    return <div style={styles.error}>{error}</div>;
  }

  // Empty state
  if (purchases.length === 0) {
    return (
      <div style={styles.emptyState}>
        <div style={styles.emptyIcon}>
          <span role="img" aria-label="Pipelines">&#9881;</span>
        </div>
        <h2 style={styles.emptyTitle}>No purchased pipelines</h2>
        <p style={styles.emptyDescription}>
          Pipelines you purchase will appear here.
          <br />
          Browse our collection to get started!
        </p>
        <Link to="/store/browse" style={styles.browseButton}>
          <span>&#128722;</span>
          Browse Pipelines
        </Link>
      </div>
    );
  }

  // Purchases grid
  return (
    <div style={styles.container}>
      <div style={styles.grid}>
        {purchases.map((purchase) => (
          <PipelineCard
            key={purchase.id}
            purchase={purchase}
            onGetEmbedCode={() => handleGetEmbedCode(purchase)}
          />
        ))}
      </div>

      <EmbedModal
        state={embedModal}
        onClose={handleCloseModal}
      />
    </div>
  );
};

export default PurchasedPipelinesTab;

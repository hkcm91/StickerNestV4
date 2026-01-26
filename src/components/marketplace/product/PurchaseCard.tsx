/**
 * StickerNest v4 - Purchase Card
 *
 * Sidebar card with pricing and purchase/demo actions.
 */

import React from 'react';
import type { StorePipelineProduct } from '../../../services/api/store';

interface PurchaseCardProps {
  product: StorePipelineProduct;
  onPurchase: () => void;
  onTryDemo: () => void;
  isPurchased?: boolean;
  isLoading?: boolean;
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 24,
  },
  priceSection: {
    marginBottom: 24,
    textAlign: 'center',
  },
  price: {
    fontSize: 36,
    fontWeight: 700,
    color: '#fff',
    margin: 0,
  },
  priceFree: {
    color: '#22c55e',
  },
  priceLabel: {
    fontSize: 14,
    color: '#64748b',
    margin: 0,
    marginTop: 4,
  },
  actions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  primaryButton: {
    width: '100%',
    padding: '14px 24px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 16,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.2s, background 0.2s',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonDisabled: {
    background: '#4b5563',
    cursor: 'not-allowed',
  },
  secondaryButton: {
    width: '100%',
    padding: '14px 24px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.15)',
    borderRadius: 10,
    color: '#fff',
    fontSize: 15,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background 0.2s, border-color 0.2s',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  divider: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    margin: '20px 0',
    color: '#475569',
    fontSize: 13,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    background: 'rgba(255, 255, 255, 0.1)',
  },
  features: {
    marginTop: 24,
    paddingTop: 24,
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
  },
  featuresTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: 12,
  },
  featureList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  featureItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    fontSize: 14,
    color: '#94a3b8',
  },
  featureIcon: {
    color: '#22c55e',
    fontSize: 14,
  },
  guarantee: {
    marginTop: 20,
    padding: 12,
    background: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 8,
    textAlign: 'center',
  },
  guaranteeText: {
    fontSize: 12,
    color: '#22c55e',
    margin: 0,
    fontWeight: 500,
  },
  purchased: {
    textAlign: 'center',
    padding: 16,
    background: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 10,
    marginBottom: 16,
  },
  purchasedText: {
    fontSize: 14,
    color: '#22c55e',
    margin: 0,
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  subscriptionOptions: {
    marginBottom: 20,
  },
  subscriptionTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: 12,
  },
  pricingOptions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  pricingOption: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    cursor: 'pointer',
    transition: 'border-color 0.2s, background 0.2s',
  },
  pricingOptionSelected: {
    borderColor: '#8b5cf6',
    background: 'rgba(139, 92, 246, 0.1)',
  },
  pricingLabel: {
    fontSize: 14,
    color: '#fff',
  },
  pricingValue: {
    fontSize: 14,
    fontWeight: 600,
    color: '#8b5cf6',
  },
  savings: {
    fontSize: 11,
    color: '#22c55e',
    marginLeft: 8,
  },
};

export const PurchaseCard: React.FC<PurchaseCardProps> = ({
  product,
  onPurchase,
  onTryDemo,
  isPurchased = false,
  isLoading = false,
}) => {
  const formatPrice = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  const hasSubscription = product.monthlyPrice || product.yearlyPrice;

  return (
    <div style={styles.card}>
      {/* Purchased state */}
      {isPurchased && (
        <div style={styles.purchased}>
          <p style={styles.purchasedText}>
            <span>✓</span>
            Purchased
          </p>
        </div>
      )}

      {/* Price */}
      <div style={styles.priceSection}>
        <p style={{
          ...styles.price,
          ...(product.isFree ? styles.priceFree : {}),
        }}>
          {product.isFree ? 'Free' : formatPrice(product.oneTimePrice || 0)}
        </p>
        <p style={styles.priceLabel}>
          {product.isFree ? 'No payment required' : 'One-time purchase'}
        </p>
      </div>

      {/* Subscription options (if available) */}
      {hasSubscription && !isPurchased && (
        <div style={styles.subscriptionOptions}>
          <h4 style={styles.subscriptionTitle}>Or subscribe</h4>
          <div style={styles.pricingOptions}>
            {product.monthlyPrice && (
              <div style={styles.pricingOption}>
                <span style={styles.pricingLabel}>Monthly</span>
                <span style={styles.pricingValue}>
                  {formatPrice(product.monthlyPrice)}/mo
                </span>
              </div>
            )}
            {product.yearlyPrice && (
              <div style={styles.pricingOption}>
                <span style={styles.pricingLabel}>Yearly</span>
                <span style={styles.pricingValue}>
                  {formatPrice(product.yearlyPrice)}/yr
                  {product.monthlyPrice && (
                    <span style={styles.savings}>
                      Save {Math.round((1 - product.yearlyPrice / (product.monthlyPrice * 12)) * 100)}%
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Actions */}
      <div style={styles.actions}>
        {!isPurchased ? (
          <>
            <button
              style={{
                ...styles.primaryButton,
                ...(isLoading ? styles.primaryButtonDisabled : {}),
              }}
              onClick={onPurchase}
              disabled={isLoading}
            >
              {isLoading ? (
                'Processing...'
              ) : product.isFree ? (
                <>
                  <span>✓</span>
                  Get for Free
                </>
              ) : (
                <>
                  <span>🛒</span>
                  Purchase Now
                </>
              )}
            </button>

            <div style={styles.divider}>
              <div style={styles.dividerLine} />
              <span>or</span>
              <div style={styles.dividerLine} />
            </div>

            <button
              style={styles.secondaryButton}
              onClick={onTryDemo}
            >
              <span>🎮</span>
              Try Demo First
            </button>
          </>
        ) : (
          <>
            <button
              style={styles.primaryButton}
              onClick={onPurchase}
            >
              <span>📋</span>
              Get Embed Code
            </button>

            <button
              style={styles.secondaryButton}
              onClick={onTryDemo}
            >
              <span>👁️</span>
              Preview Widget
            </button>
          </>
        )}
      </div>

      {/* Features */}
      <div style={styles.features}>
        <h4 style={styles.featuresTitle}>Includes</h4>
        <div style={styles.featureList}>
          <div style={styles.featureItem}>
            <span style={styles.featureIcon}>✓</span>
            <span>Unlimited embeds</span>
          </div>
          <div style={styles.featureItem}>
            <span style={styles.featureIcon}>✓</span>
            <span>All future updates</span>
          </div>
          <div style={styles.featureItem}>
            <span style={styles.featureIcon}>✓</span>
            <span>Works in Notion, anywhere</span>
          </div>
          <div style={styles.featureItem}>
            <span style={styles.featureIcon}>✓</span>
            <span>No coding required</span>
          </div>
          {product.notionTemplateUrl && (
            <div style={styles.featureItem}>
              <span style={styles.featureIcon}>✓</span>
              <span>Notion template included</span>
            </div>
          )}
        </div>
      </div>

      {/* Guarantee */}
      {!product.isFree && (
        <div style={styles.guarantee}>
          <p style={styles.guaranteeText}>
            💰 30-day money-back guarantee
          </p>
        </div>
      )}
    </div>
  );
};

export default PurchaseCard;

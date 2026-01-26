/**
 * StickerNest v2 - Paywall Card Component
 *
 * Purchase prompt card displayed over gated content.
 *
 * @version 1.0.0
 */

import React from 'react';
import type { ContentGate, GateProduct, PaywallConfig } from './hooks/useContentGate';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';

export interface PaywallCardProps {
  /** The content gate configuration */
  gate: ContentGate;
  /** The product to purchase (if applicable) */
  product: GateProduct | null;
  /** The reason access was denied */
  reason: 'requires_auth' | 'requires_subscription' | 'requires_purchase' | 'expired' | 'no_token' | null;
  /** Called when user clicks the purchase/unlock button */
  onPurchaseClick?: () => void;
  /** Called when user clicks login (for requires_auth) */
  onLoginClick?: () => void;
  /** Called when preview is available and user wants to start */
  onStartPreview?: () => void;
  /** Whether preview is available */
  hasPreview?: boolean;
  /** Whether preview has expired */
  previewExpired?: boolean;
  /** Optional className */
  className?: string;
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    maxWidth: 360,
    background: 'rgba(30, 30, 46, 0.95)',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 16,
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    padding: 24,
  },
  header: {
    textAlign: 'center',
    marginBottom: 20,
  },
  iconWrapper: {
    width: 56,
    height: 56,
    borderRadius: '50%',
    background: 'rgba(139, 92, 246, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 16px',
    color: '#a78bfa',
  },
  title: {
    fontSize: 20,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: '0 0 8px',
  },
  description: {
    fontSize: 14,
    color: '#94a3b8',
    lineHeight: 1.5,
    margin: 0,
  },
  productInfo: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: '16px 0',
    borderTop: '1px solid rgba(139, 92, 246, 0.1)',
    borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
    marginBottom: 16,
  },
  productImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    objectFit: 'cover',
  },
  productDetails: {
    textAlign: 'center',
  },
  productName: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f1f5f9',
    margin: 0,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: 700,
    color: '#a78bfa',
    margin: '4px 0 0',
  },
  featuresList: {
    listStyle: 'none',
    padding: 0,
    margin: '0 0 20px',
  },
  featureItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    padding: '6px 0',
    fontSize: 13,
    color: '#94a3b8',
  },
  checkIcon: {
    color: '#22c55e',
    flexShrink: 0,
    marginTop: 2,
  },
  footer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  signupText: {
    fontSize: 12,
    textAlign: 'center',
    color: '#64748b',
    margin: 0,
  },
  signupLink: {
    color: '#a78bfa',
    background: 'none',
    border: 'none',
    padding: 0,
    cursor: 'pointer',
    textDecoration: 'underline',
  },
};

export const PaywallCard: React.FC<PaywallCardProps> = ({
  gate,
  product,
  reason,
  onPurchaseClick,
  onLoginClick,
  onStartPreview,
  hasPreview = false,
  previewExpired = false,
  className = '',
}) => {
  const config = gate.paywallConfig || {};

  // Format price
  const formatPrice = (amount: number | null, type: GateProduct['priceType']) => {
    if (type === 'free') return 'Free';
    if (!amount) return '';
    const dollars = amount / 100;
    const formatted = dollars.toLocaleString('en-US', {
      style: 'currency',
      currency: 'USD',
    });
    return type === 'subscription' ? `${formatted}/mo` : formatted;
  };

  // Get title based on reason
  const getTitle = () => {
    if (config.title) return config.title;
    switch (reason) {
      case 'requires_auth':
        return 'Sign in to continue';
      case 'requires_subscription':
        return 'Subscribe to unlock';
      case 'requires_purchase':
        return 'Unlock this content';
      case 'expired':
        return 'Preview ended';
      default:
        return gate.ctaText || 'Unlock Full Access';
    }
  };

  // Get description based on reason
  const getDescription = () => {
    if (config.description) return config.description;
    if (gate.ctaDescription) return gate.ctaDescription;
    switch (reason) {
      case 'requires_auth':
        return 'Create a free account or sign in to access this content.';
      case 'requires_subscription':
        return product
          ? `Subscribe to ${product.name} to get full access.`
          : 'A subscription is required to access this content.';
      case 'requires_purchase':
        return product
          ? `Purchase ${product.name} to unlock this content.`
          : 'This content requires a one-time purchase.';
      case 'expired':
        return 'Your free preview has ended. Purchase to continue.';
      default:
        return null;
    }
  };

  // Get button text
  const getButtonText = () => {
    if (config.buttonText) return config.buttonText;
    switch (reason) {
      case 'requires_auth':
        return 'Sign In';
      case 'requires_subscription':
        return product ? `Subscribe ${formatPrice(product.priceAmount, 'subscription')}` : 'Subscribe';
      case 'requires_purchase':
        return product ? `Buy Now ${formatPrice(product.priceAmount, product.priceType)}` : 'Purchase';
      case 'expired':
        return 'Unlock Now';
      default:
        return 'Unlock';
    }
  };

  const description = getDescription();

  return (
    <div style={styles.card} className={className}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.iconWrapper}>
          <SNIcon name="lock" size="lg" />
        </div>
        <h3 style={styles.title}>{getTitle()}</h3>
        {description && <p style={styles.description}>{description}</p>}
      </div>

      {/* Product info */}
      {product && (config.showPrice !== false) && (
        <div style={styles.productInfo}>
          {product.thumbnailUrl && (
            <img
              src={product.thumbnailUrl}
              alt={product.name}
              style={styles.productImage as React.CSSProperties}
            />
          )}
          <div style={styles.productDetails}>
            <p style={styles.productName}>{product.name}</p>
            <p style={styles.productPrice}>
              {formatPrice(product.priceAmount, product.priceType)}
            </p>
          </div>
        </div>
      )}

      {/* Features list */}
      {config.showFeatures && config.features && config.features.length > 0 && (
        <ul style={styles.featuresList}>
          {config.features.map((feature, i) => (
            <li key={i} style={styles.featureItem}>
              <SNIcon name="check" size="sm" style={styles.checkIcon} />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      )}

      {/* Footer with buttons */}
      <div style={styles.footer}>
        {reason === 'requires_auth' ? (
          <SNButton variant="primary" size="lg" onClick={onLoginClick} style={{ width: '100%' }}>
            {getButtonText()}
          </SNButton>
        ) : (
          <SNButton variant="primary" size="lg" onClick={onPurchaseClick} style={{ width: '100%' }}>
            {getButtonText()}
          </SNButton>
        )}

        {/* Preview button */}
        {hasPreview && !previewExpired && gate.previewDuration > 0 && (
          <SNButton variant="secondary" onClick={onStartPreview} style={{ width: '100%' }}>
            Start {gate.previewDuration}s Preview
          </SNButton>
        )}

        {/* Sign up link */}
        {reason === 'requires_auth' && (
          <p style={styles.signupText}>
            Don't have an account?{' '}
            <button onClick={onLoginClick} style={styles.signupLink}>
              Sign up free
            </button>
          </p>
        )}
      </div>
    </div>
  );
};

export default PaywallCard;

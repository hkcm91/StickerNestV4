/**
 * StickerNest v4 - Pipeline Product Card
 *
 * Card component for displaying pipeline products in grids.
 */

import React, { useState } from 'react';
import type { StorePipelineProduct } from '../../../services/api/store';

interface PipelineProductCardProps {
  product: StorePipelineProduct;
  onClick?: () => void;
  showCreator?: boolean;
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    overflow: 'hidden',
    cursor: 'pointer',
    transition: 'transform 0.2s, border-color 0.2s, box-shadow 0.2s',
  },
  cardHover: {
    transform: 'translateY(-4px)',
    borderColor: 'rgba(139, 92, 246, 0.4)',
    boxShadow: '0 8px 32px rgba(139, 92, 246, 0.15)',
  },
  thumbnail: {
    width: '100%',
    height: 160,
    objectFit: 'cover',
    background: 'linear-gradient(135deg, #1a1a24 0%, #0f0f19 100%)',
  },
  thumbnailPlaceholder: {
    width: '100%',
    height: 160,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #1a1a24 0%, #0f0f19 100%)',
    fontSize: 48,
  },
  content: {
    padding: 16,
  },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    lineHeight: 1.3,
    flex: 1,
  },
  badges: {
    display: 'flex',
    gap: 4,
    flexShrink: 0,
  },
  badge: {
    padding: '2px 6px',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.3px',
  },
  badgeFeatured: {
    background: 'rgba(251, 191, 36, 0.2)',
    color: '#fbbf24',
  },
  badgeOfficial: {
    background: 'rgba(59, 130, 246, 0.2)',
    color: '#3b82f6',
  },
  tagline: {
    fontSize: 13,
    color: '#64748b',
    margin: 0,
    marginBottom: 12,
    lineHeight: 1.4,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
  },
  stats: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  stat: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
    color: '#64748b',
  },
  statIcon: {
    fontSize: 12,
  },
  price: {
    fontSize: 16,
    fontWeight: 600,
    color: '#8b5cf6',
  },
  priceFree: {
    color: '#22c55e',
  },
  creator: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 12,
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
  },
  creatorAvatar: {
    width: 24,
    height: 24,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 11,
    color: '#fff',
    fontWeight: 600,
  },
  creatorName: {
    fontSize: 12,
    color: '#64748b',
  },
  widgetCount: {
    fontSize: 11,
    color: '#8b5cf6',
    background: 'rgba(139, 92, 246, 0.15)',
    padding: '2px 6px',
    borderRadius: 4,
    fontWeight: 500,
  },
};

export const PipelineProductCard: React.FC<PipelineProductCardProps> = ({
  product,
  onClick,
  showCreator = false,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const formatPrice = (cents: number) => {
    return `$${(cents / 100).toFixed(2)}`;
  };

  const formatRating = (rating: number) => {
    return rating.toFixed(1);
  };

  const getCreatorInitial = () => {
    const name = product.author?.displayName || product.author?.username || 'A';
    return name.charAt(0).toUpperCase();
  };

  return (
    <article
      style={{
        ...styles.card,
        ...(isHovered ? styles.cardHover : {}),
      }}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick?.()}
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
          {product.category === 'productivity' ? '📋' :
           product.category === 'data-viz' ? '📊' :
           product.category === 'interactive' ? '🎮' :
           product.category === 'social' ? '💬' : '🧩'}
        </div>
      )}

      {/* Content */}
      <div style={styles.content}>
        {/* Header */}
        <div style={styles.header}>
          <h3 style={styles.name}>{product.name}</h3>
          <div style={styles.badges}>
            {product.isFeatured && (
              <span style={{ ...styles.badge, ...styles.badgeFeatured }}>Featured</span>
            )}
            {product.isOfficial && (
              <span style={{ ...styles.badge, ...styles.badgeOfficial }}>Official</span>
            )}
          </div>
        </div>

        {/* Tagline */}
        {product.shortDescription && (
          <p style={styles.tagline}>{product.shortDescription}</p>
        )}

        {/* Widget count if available */}
        {product.widgetCount && product.widgetCount > 0 && (
          <span style={styles.widgetCount}>
            {product.widgetCount} widget{product.widgetCount !== 1 ? 's' : ''}
          </span>
        )}

        {/* Footer */}
        <div style={styles.footer}>
          <div style={styles.stats}>
            {product.rating > 0 && (
              <span style={styles.stat}>
                <span style={styles.statIcon}>⭐</span>
                {formatRating(product.rating)}
              </span>
            )}
            {product.downloads > 0 && (
              <span style={styles.stat}>
                <span style={styles.statIcon}>📥</span>
                {product.downloads.toLocaleString()}
              </span>
            )}
          </div>

          <span style={{
            ...styles.price,
            ...(product.isFree ? styles.priceFree : {}),
          }}>
            {product.isFree ? 'Free' : formatPrice(product.oneTimePrice || 0)}
          </span>
        </div>

        {/* Creator (optional) */}
        {showCreator && product.author && (
          <div style={styles.creator}>
            <div style={styles.creatorAvatar}>
              {product.author.avatarUrl ? (
                <img
                  src={product.author.avatarUrl}
                  alt=""
                  style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                getCreatorInitial()
              )}
            </div>
            <span style={styles.creatorName}>
              {product.author.displayName || product.author.username}
            </span>
          </div>
        )}
      </div>
    </article>
  );
};

export default PipelineProductCard;

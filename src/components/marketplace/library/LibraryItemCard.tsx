/**
 * StickerNest v4 - Library Item Card
 *
 * Card showing a purchased pipeline in the library grid.
 */

import React, { useState } from 'react';
import type { StorePurchase } from '../../../services/api/store';

interface LibraryItemCardProps {
  purchase: StorePurchase;
  onClick?: () => void;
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
    marginBottom: 12,
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 12,
    color: '#22c55e',
    fontWeight: 500,
  },
  date: {
    fontSize: 12,
    color: '#64748b',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTop: '1px solid rgba(255, 255, 255, 0.06)',
  },
  stats: {
    display: 'flex',
    gap: 16,
  },
  stat: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
    color: '#64748b',
  },
  cta: {
    fontSize: 13,
    color: '#8b5cf6',
    fontWeight: 500,
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
};

export const LibraryItemCard: React.FC<LibraryItemCardProps> = ({
  purchase,
  onClick,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const product = purchase.product;

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const getStatusLabel = () => {
    switch (purchase.status) {
      case 'active':
        return { text: 'Active', color: '#22c55e' };
      case 'expired':
        return { text: 'Expired', color: '#f59e0b' };
      case 'canceled':
        return { text: 'Canceled', color: '#ef4444' };
      default:
        return { text: purchase.status, color: '#64748b' };
    }
  };

  const status = getStatusLabel();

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
        <div style={styles.thumbnailPlaceholder}>🧩</div>
      )}

      {/* Content */}
      <div style={styles.content}>
        <h3 style={styles.name}>{product.name}</h3>

        <div style={styles.meta}>
          <span style={{ ...styles.status, color: status.color }}>
            <span>●</span>
            {status.text}
          </span>
          <span style={styles.date}>
            {formatDate(purchase.purchasedAt)}
          </span>
        </div>

        <div style={styles.footer}>
          <div style={styles.stats}>
            {purchase.embedToken && (
              <>
                <span style={styles.stat}>
                  <span>👁️</span>
                  {purchase.embedToken.viewCount || 0} views
                </span>
              </>
            )}
          </div>

          <span style={styles.cta}>
            Get Embed Code →
          </span>
        </div>
      </div>
    </article>
  );
};

export default LibraryItemCard;

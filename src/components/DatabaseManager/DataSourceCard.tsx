/**
 * StickerNest v2 - Data Source Card
 *
 * Individual card component for displaying a data source in the grid.
 * Shows source icon, name, type, field count, and status.
 */

import React from 'react';
import { FileText, Layers } from 'lucide-react';
import type { DataSourceSummary } from '../../state/useDatabaseManagerStore';
import { SourceTypeIcon } from './shared/SourceTypeIcon';
import { SyncStatusBadge } from './shared/SyncStatusBadge';

// ============================================
// Types
// ============================================

interface DataSourceCardProps {
  /** The data source to display */
  source: DataSourceSummary;
  /** Whether this card is selected */
  isSelected?: boolean;
  /** Click handler */
  onClick?: () => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  card: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 8,
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },

  cardHover: {
    background: 'var(--dm-bg-card-hover, rgba(255, 255, 255, 0.06))',
    borderColor: 'var(--dm-border-primary, rgba(139, 92, 246, 0.2))',
  },

  cardSelected: {
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    borderColor: 'var(--dm-accent, #8b5cf6)',
  },

  iconContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 8,
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    color: 'var(--dm-accent, #8b5cf6)',
    flexShrink: 0,
  },

  content: {
    flex: 1,
    minWidth: 0,
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },

  title: {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  typeBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '1px 6px',
    fontSize: 9,
    fontWeight: 500,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    background: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 4,
    textTransform: 'uppercase',
    letterSpacing: '0.3px',
  },

  subtitle: {
    fontSize: 11,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },

  stat: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
  },

  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
};

// ============================================
// Helpers
// ============================================

function formatLastUpdated(date: Date | null): string {
  if (!date) return 'Never';

  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return date.toLocaleDateString();
}

function getTypeLabel(type: DataSourceSummary['type']): string {
  switch (type) {
    case 'schema':
      return 'Schema';
    case 'bridge':
      return 'External';
    case 'core':
      return 'Core';
    default:
      return type;
  }
}

// ============================================
// Component
// ============================================

export const DataSourceCard: React.FC<DataSourceCardProps> = ({
  source,
  isSelected = false,
  onClick,
}) => {
  const [isHovered, setIsHovered] = React.useState(false);

  const cardStyle = {
    ...styles.card,
    ...(isHovered && !isSelected ? styles.cardHover : {}),
    ...(isSelected ? styles.cardSelected : {}),
  };

  return (
    <div
      style={cardStyle}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
    >
      {/* Icon */}
      <div style={styles.iconContainer}>
        <SourceTypeIcon
          type={source.type}
          provider={source.bridgeProvider}
          size={18}
        />
      </div>

      {/* Content */}
      <div style={styles.content}>
        <div style={styles.header}>
          <h4 style={styles.title}>{source.displayName}</h4>
          <span style={styles.typeBadge}>
            {getTypeLabel(source.type)}
          </span>
        </div>

        {source.namespace && (
          <p style={styles.subtitle}>
            {source.namespace}.{source.name}
          </p>
        )}

        {source.description && !source.namespace && (
          <p style={styles.subtitle}>{source.description}</p>
        )}

        <div style={styles.meta}>
          <span style={styles.stat}>
            <FileText size={10} />
            {source.fieldCount} fields
          </span>
          <span style={styles.stat}>
            <Layers size={10} />
            {source.recordCount > 0 ? `${source.recordCount} records` : 'No records'}
          </span>
        </div>
      </div>

      {/* Status */}
      <div style={styles.actions}>
        <SyncStatusBadge status={source.status} />
      </div>
    </div>
  );
};

export default DataSourceCard;

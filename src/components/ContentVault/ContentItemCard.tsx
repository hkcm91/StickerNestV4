/**
 * Content Item Card
 *
 * Displays a single content vault item in list or grid view.
 */

import React from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNTooltip } from '../../shared-ui/SNTooltip';
import type { ContentItem } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface ContentItemCardProps {
  item: ContentItem;
  viewMode: 'list' | 'grid';
  isSelected?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  onDelete?: () => void;
  onShare?: () => void;
  onVersionHistory?: () => void;
  compact?: boolean;
}

// ============================================
// Content Type Icons
// ============================================

const contentTypeIcons: Record<string, string> = {
  doc: 'file-text',
  note: 'sticky-note',
  recipe: 'chef-hat',
  character: 'user',
  setting: 'map',
  book: 'book-open',
  music: 'music',
  sheet: 'table',
  todo: 'check-square',
  finding: 'flask-conical',
};

const contentTypeColors: Record<string, string> = {
  doc: '#3b82f6',      // Blue
  note: '#f59e0b',     // Amber
  recipe: '#ef4444',   // Red
  character: '#8b5cf6', // Purple
  setting: '#10b981',  // Green
  book: '#6366f1',     // Indigo
  music: '#ec4899',    // Pink
  sheet: '#14b8a6',    // Teal
  todo: '#22c55e',     // Green
  finding: '#f97316',  // Orange
};

// ============================================
// Styles
// ============================================

const baseStyles: Record<string, React.CSSProperties> = {
  card: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: 'var(--sn-radius-md, 8px)',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    position: 'relative',
  },
  cardSelected: {
    background: 'rgba(139, 92, 246, 0.15)',
    border: '1px solid rgba(139, 92, 246, 0.4)',
  },
  cardHover: {
    background: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  iconContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 'var(--sn-radius-md, 8px)',
    flexShrink: 0,
  },
  content: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
  },
  title: {
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--sn-text-primary, #f0f4f8)',
    margin: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  preview: {
    fontSize: 12,
    color: 'var(--sn-text-secondary, #94a3b8)',
    margin: '4px 0 0 0',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  metaItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11,
    color: 'var(--sn-text-muted, #64748b)',
  },
  badges: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
  },
  badge: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    borderRadius: 4,
    background: 'rgba(255, 255, 255, 0.1)',
  },
  // Action buttons
  actionButtons: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    marginLeft: 8,
    opacity: 0,
    transition: 'opacity 0.15s ease',
  },
  actionButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    padding: 0,
    background: 'rgba(255, 255, 255, 0.05)',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    color: 'rgba(255, 255, 255, 0.5)',
    transition: 'all 0.15s ease',
  },
  // Grid-specific
  gridCard: {
    flexDirection: 'column',
    alignItems: 'stretch',
    padding: 12,
    gap: 8,
  },
  gridIcon: {
    width: '100%',
    height: 80,
    borderRadius: 'var(--sn-radius-sm, 6px)',
    marginBottom: 4,
  },
  gridContent: {
    textAlign: 'center',
  },
  gridTitle: {
    fontSize: 13,
    textAlign: 'center',
  },
};

// ============================================
// Component
// ============================================

export const ContentItemCard: React.FC<ContentItemCardProps> = ({
  item,
  viewMode,
  isSelected = false,
  onClick,
  onDoubleClick,
  onDelete,
  onShare,
  onVersionHistory,
  compact = false,
}) => {
  const [isHovered, setIsHovered] = React.useState(false);

  const iconName = contentTypeIcons[item.contentTypeSlug] || 'file';
  const iconColor = contentTypeColors[item.contentTypeSlug] || '#8b5cf6';

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  const getEncryptionIcon = () => {
    switch (item.encryptionMode) {
      case 'e2e':
        return 'lock';
      case 'server':
        return 'shield';
      default:
        return null;
    }
  };

  const encryptionIcon = getEncryptionIcon();

  // Grid view
  if (viewMode === 'grid') {
    return (
      <div
        style={{
          ...baseStyles.card,
          ...baseStyles.gridCard,
          ...(isSelected ? baseStyles.cardSelected : {}),
          ...(isHovered && !isSelected ? baseStyles.cardHover : {}),
        }}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Icon */}
        <div
          style={{
            ...baseStyles.gridIcon,
            background: `linear-gradient(135deg, ${iconColor}15, ${iconColor}30)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <SNIcon name={iconName} size="xl" style={{ color: iconColor }} />
        </div>

        {/* Content */}
        <div style={baseStyles.gridContent}>
          <h4 style={{ ...baseStyles.title, ...baseStyles.gridTitle }}>
            {item.title}
          </h4>
          <span style={{ ...baseStyles.metaItem, justifyContent: 'center', marginTop: 4 }}>
            {formatDate(item.updatedAt)}
          </span>
        </div>

        {/* Badges */}
        {(encryptionIcon || item.visibility !== 'private') && (
          <div style={{ ...baseStyles.badges, justifyContent: 'center', marginTop: 4 }}>
            {encryptionIcon && (
              <SNTooltip content={item.encryptionMode === 'e2e' ? 'End-to-end encrypted' : 'Server encrypted'}>
                <span style={baseStyles.badge}>
                  <SNIcon name={encryptionIcon} size="xs" />
                </span>
              </SNTooltip>
            )}
            {item.visibility === 'shared' && (
              <SNTooltip content="Shared">
                <span style={baseStyles.badge}>
                  <SNIcon name="users" size="xs" />
                </span>
              </SNTooltip>
            )}
            {item.visibility === 'public' && (
              <SNTooltip content="Public">
                <span style={baseStyles.badge}>
                  <SNIcon name="globe" size="xs" />
                </span>
              </SNTooltip>
            )}
          </div>
        )}
      </div>
    );
  }

  // List view
  return (
    <div
      style={{
        ...baseStyles.card,
        ...(isSelected ? baseStyles.cardSelected : {}),
        ...(isHovered && !isSelected ? baseStyles.cardHover : {}),
        ...(compact ? { padding: 8 } : {}),
      }}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Type Icon */}
      <div
        style={{
          ...baseStyles.iconContainer,
          background: `linear-gradient(135deg, ${iconColor}20, ${iconColor}40)`,
          ...(compact ? { width: 32, height: 32 } : {}),
        }}
      >
        <SNIcon
          name={iconName}
          size={compact ? 'sm' : 'md'}
          style={{ color: iconColor }}
        />
      </div>

      {/* Content */}
      <div style={baseStyles.content}>
        <h4 style={baseStyles.title}>{item.title}</h4>

        {!compact && item.contentPreview && (
          <p style={baseStyles.preview}>{item.contentPreview}</p>
        )}

        <div style={baseStyles.meta}>
          <span style={baseStyles.metaItem}>
            <SNIcon name="clock" size="xs" />
            {formatDate(item.updatedAt)}
          </span>

          {item.blobSizeBytes && (
            <span style={baseStyles.metaItem}>
              <SNIcon name="hard-drive" size="xs" />
              {formatFileSize(item.blobSizeBytes)}
            </span>
          )}
        </div>
      </div>

      {/* Badges */}
      <div style={baseStyles.badges}>
        {encryptionIcon && (
          <SNTooltip content={item.encryptionMode === 'e2e' ? 'End-to-end encrypted' : 'Server encrypted'}>
            <span style={baseStyles.badge}>
              <SNIcon name={encryptionIcon} size="xs" />
            </span>
          </SNTooltip>
        )}
        {item.visibility === 'shared' && (
          <SNTooltip content="Shared">
            <span style={baseStyles.badge}>
              <SNIcon name="users" size="xs" />
            </span>
          </SNTooltip>
        )}
        {item.visibility === 'public' && (
          <SNTooltip content="Public">
            <span style={baseStyles.badge}>
              <SNIcon name="globe" size="xs" />
            </span>
          </SNTooltip>
        )}
      </div>

      {/* Action buttons (shown on hover) */}
      {(onShare || onVersionHistory || onDelete) && (
        <div style={{ ...baseStyles.actionButtons, opacity: isHovered ? 1 : 0 }}>
          {onVersionHistory && (
            <SNTooltip content="Version history">
              <button
                style={baseStyles.actionButton}
                onClick={(e) => { e.stopPropagation(); onVersionHistory(); }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(139, 92, 246, 0.2)'; e.currentTarget.style.color = '#a78bfa'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'; e.currentTarget.style.color = 'rgba(255, 255, 255, 0.5)'; }}
              >
                <SNIcon name="history" size="xs" />
              </button>
            </SNTooltip>
          )}
          {onShare && (
            <SNTooltip content="Share">
              <button
                style={baseStyles.actionButton}
                onClick={(e) => { e.stopPropagation(); onShare(); }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(59, 130, 246, 0.2)'; e.currentTarget.style.color = '#60a5fa'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'; e.currentTarget.style.color = 'rgba(255, 255, 255, 0.5)'; }}
              >
                <SNIcon name="share-2" size="xs" />
              </button>
            </SNTooltip>
          )}
          {onDelete && (
            <SNTooltip content="Delete">
              <button
                style={baseStyles.actionButton}
                onClick={(e) => { e.stopPropagation(); onDelete(); }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)'; e.currentTarget.style.color = '#f87171'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'; e.currentTarget.style.color = 'rgba(255, 255, 255, 0.5)'; }}
              >
                <SNIcon name="trash-2" size="xs" />
              </button>
            </SNTooltip>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================
// Helpers
// ============================================

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export default ContentItemCard;

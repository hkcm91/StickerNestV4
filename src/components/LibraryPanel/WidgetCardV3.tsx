/**
 * WidgetCardV3 - Compact 100px widget cards for Library Panel
 * Optimized for 3-4 cards per row with minimal visual footprint
 *
 * Features:
 * - Compact ~100px square design
 * - Icon/emoji display with thumbnail fallback
 * - Widget type badge with color coding
 * - Favorite, installed, and official indicators
 * - Hover actions: Add, Details, Favorite
 * - Drag-to-canvas support
 */

import React, { memo, useCallback, useState } from 'react';
import { Plus, Star, Info, Check, Shield, Puzzle, AlertTriangle, Edit } from 'lucide-react';
import type { WidgetManifest } from '../../types/manifest';
import type { WidgetType } from '../../types/library';
import styles from './WidgetCardV3.module.css';

// ============================================
// Types
// ============================================

export interface WidgetCardV3Props {
  /** Widget manifest */
  manifest: WidgetManifest;
  /** Widget ID */
  widgetId: string;
  /** Widget type for badge coloring */
  widgetType?: WidgetType;
  /** Source: builtin, installed, marketplace */
  source?: 'builtin' | 'installed' | 'marketplace';
  /** Whether widget is favorited */
  isFavorite?: boolean;
  /** Whether widget is installed (for marketplace) */
  isInstalled?: boolean;
  /** Whether this is an official widget */
  isOfficial?: boolean;
  /** Whether widget is new (< 7 days) */
  isNew?: boolean;
  /** Emoji icon override */
  iconEmoji?: string;
  /** Thumbnail URL */
  thumbnailUrl?: string;

  /** Handler when widget is added to canvas */
  onAdd?: (widgetId: string) => void;
  /** Handler when widget details are requested */
  onShowDetails?: (widgetId: string) => void;
  /** Handler when favorite is toggled */
  onFavoriteToggle?: (widgetId: string) => void;
  /** Handler when install is requested (marketplace) */
  onInstall?: (widgetId: string) => void;
  /** Install progress (0-100) */
  installProgress?: number;

  /** Handler when edit is requested */
  onEdit?: (widgetId: string) => void;
  /** Whether widget is marked as deprecated */
  isDeprecated?: boolean;
  /** Whether widget has notes */
  hasNotes?: boolean;
}

// ============================================
// Constants
// ============================================

/** Widget type to badge class mapping */
const TYPE_CLASS_MAP: Record<WidgetType, string> = {
  display: styles.typeDisplay,
  control: styles.typeControl,
  generator: styles.typeGenerator,
  media: styles.typeMedia,
  canvas: styles.typeCanvas,
  data: styles.typeData,
  social: styles.typeSocial,
  utility: styles.typeUtility,
};

/** Widget type short labels */
const TYPE_LABELS: Record<WidgetType, string> = {
  display: 'DSP',
  control: 'CTL',
  generator: 'GEN',
  media: 'MED',
  canvas: 'CVS',
  data: 'DAT',
  social: 'SOC',
  utility: 'UTL',
};

/** Default emoji icons by inferred type */
const DEFAULT_EMOJI_BY_TYPE: Record<WidgetType, string> = {
  display: '📊',
  control: '🎛️',
  generator: '🤖',
  media: '🎬',
  canvas: '🎨',
  data: '📈',
  social: '💬',
  utility: '🔧',
};

// ============================================
// Helper: Infer widget type from manifest
// ============================================

function inferWidgetType(manifest: WidgetManifest): WidgetType {
  const tags = manifest.tags || [];
  const name = manifest.name.toLowerCase();
  const desc = (manifest.description || '').toLowerCase();

  // Check tags first
  if (tags.includes('ai') || tags.includes('generation') || tags.includes('generator')) return 'generator';
  if (tags.includes('media') || tags.includes('video') || tags.includes('audio') || tags.includes('image')) return 'media';
  if (tags.includes('canvas') || tags.includes('canvas-tool')) return 'canvas';
  if (tags.includes('social') || tags.includes('chat')) return 'social';
  if (tags.includes('data') || tags.includes('chart') || tags.includes('analytics')) return 'data';
  if (tags.includes('control') || tags.includes('button') || tags.includes('input')) return 'control';
  if (tags.includes('utility') || tags.includes('tool')) return 'utility';
  if (tags.includes('display') || tags.includes('text')) return 'display';

  // Check name/description
  if (name.includes('ai') || name.includes('generat') || desc.includes('ai')) return 'generator';
  if (name.includes('player') || name.includes('video') || name.includes('audio')) return 'media';
  if (name.includes('canvas') || name.includes('background')) return 'canvas';
  if (name.includes('chat') || name.includes('social')) return 'social';
  if (name.includes('chart') || name.includes('data')) return 'data';
  if (name.includes('button') || name.includes('slider') || name.includes('control')) return 'control';

  return 'utility';
}

// ============================================
// Component
// ============================================

export const WidgetCardV3: React.FC<WidgetCardV3Props> = memo(({
  manifest,
  widgetId,
  widgetType,
  source = 'builtin',
  isFavorite = false,
  isInstalled = false,
  isOfficial = false,
  isNew = false,
  isDeprecated = false,
  hasNotes = false,
  iconEmoji,
  thumbnailUrl,
  onAdd,
  onShowDetails,
  onFavoriteToggle,
  onInstall,
  onEdit,
  installProgress,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  // Infer type if not provided
  const resolvedType = widgetType || inferWidgetType(manifest);

  // Resolve icon
  const resolvedEmoji = iconEmoji || DEFAULT_EMOJI_BY_TYPE[resolvedType];

  // Handle click to add
  const handleClick = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation(); // Prevent double-fire when clicking overlay button
    if (source === 'marketplace' && !isInstalled) {
      onInstall?.(widgetId);
    } else {
      onAdd?.(widgetId);
    }
  }, [source, isInstalled, widgetId, onAdd, onInstall]);

  // Handle details
  const handleDetails = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onShowDetails?.(widgetId);
  }, [widgetId, onShowDetails]);

  // Handle edit
  const handleEdit = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onEdit?.(widgetId);
  }, [widgetId, onEdit]);

  // Handle favorite toggle
  const handleFavorite = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onFavoriteToggle?.(widgetId);
  }, [widgetId, onFavoriteToggle]);

  // Handle drag start
  const handleDragStart = useCallback((e: React.DragEvent) => {
    setIsDragging(true);
    e.dataTransfer.setData('text/widget-id', widgetId);
    e.dataTransfer.setData('text/widget-name', manifest.name);
    e.dataTransfer.effectAllowed = 'copy';

    // Create drag image with emoji
    const dragEl = document.createElement('div');
    dragEl.textContent = resolvedEmoji;
    dragEl.style.cssText = 'position: absolute; top: -1000px; font-size: 48px;';
    document.body.appendChild(dragEl);
    e.dataTransfer.setDragImage(dragEl, 24, 24);
    setTimeout(() => document.body.removeChild(dragEl), 0);
  }, [widgetId, manifest.name, resolvedEmoji]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Build class names
  const cardClasses = [
    styles.card,
    isDragging && styles.cardDragging,
    isInstalled && styles.cardInstalled,
  ].filter(Boolean).join(' ');

  // Deprecated style overlay
  const deprecatedStyle: React.CSSProperties = isDeprecated ? {
    opacity: 0.6,
    filter: 'grayscale(1)',
  } : {};

  return (
    <div
      className={cardClasses}
      style={deprecatedStyle}
      onClick={handleClick}
      draggable={source !== 'marketplace' || isInstalled}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      role="button"
      tabIndex={0}
      title={`${manifest.name}\n${manifest.description || ''}\n${isDeprecated ? '[DEPRECATED] ' : ''}${hasNotes ? '[HAS NOTES] ' : ''}Click to add or drag to canvas`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
    >
      {/* Icon/Thumbnail */}
      <div className={styles.iconContainer}>
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={manifest.name}
            className={styles.iconImage}
            loading="lazy"
          />
        ) : resolvedEmoji ? (
          <span className={styles.iconEmoji}>{resolvedEmoji}</span>
        ) : (
          <span className={styles.iconPlaceholder}>
            <Puzzle size={20} />
          </span>
        )}
      </div>

      {/* Text Content */}
      < div className={styles.content} >
        <span className={styles.title} style={isDeprecated ? { textDecoration: 'line-through', color: '#ef4444' } : {}}>
          {manifest.name}
        </span>
        {
          manifest.version && (
            <span className={styles.subtitle}>v{manifest.version}</span>
          )
        }
      </div >

      {/* Type Badge */}
      {
        resolvedType && (
          <span className={`${styles.typeBadge} ${TYPE_CLASS_MAP[resolvedType]}`}>
            {TYPE_LABELS[resolvedType]}
          </span>
        )
      }

      {/* Status Indicators */}
      {
        isFavorite && (
          <Star size={10} fill="#fbbf24" className={styles.favoriteIcon} />
        )
      }

      {
        isNew && !isFavorite && (
          <span className={styles.newBadge}>NEW</span>
        )
      }

      {
        isOfficial && (
          <span className={styles.officialBadge} title="Official Widget">
            <Shield size={8} />
          </span>
        )
      }

      {/* Notes/Deprecated Indicators - Top Right */}
      {
        (hasNotes || isDeprecated) && (
          <div style={{ position: 'absolute', top: 4, right: 4, display: 'flex', gap: 2 }}>
            {isDeprecated && <AlertTriangle size={10} color="#ef4444" fill="#ef4444" style={{ opacity: 0.8 }} />}
            {hasNotes && !isDeprecated && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#3b82f6' }} />}
          </div>
        )
      }

      {
        isInstalled && source === 'marketplace' && (
          <span className={styles.installedBadge} title="Installed">
            <Check size={8} />
          </span>
        )
      }

      {/* Install Progress */}
      {
        installProgress !== undefined && installProgress > 0 && installProgress < 100 && (
          <div className={styles.installProgress}>
            <div
              className={styles.installProgressBar}
              style={{ width: `${installProgress}%` }}
            />
          </div>
        )
      }

      {/* Hover Action Overlay */}
      <div className={styles.actionOverlay}>
        <button
          className={`${styles.actionButton} ${styles.actionButtonPrimary}`}
          onClick={handleClick}
          title={source === 'marketplace' && !isInstalled ? 'Install' : 'Add to Canvas'}
        >
          <Plus size={16} strokeWidth={2.5} />
        </button>

        {onShowDetails && (
          <button
            className={styles.actionButton}
            onClick={handleDetails}
            title="View Details"
          >
            <Info size={12} />
          </button>
        )}

        {onEdit && (
          <button
            className={styles.actionButton}
            onClick={handleEdit}
            title="Edit Settings"
          >
            <Edit size={12} />
          </button>
        )}

        {onFavoriteToggle && source !== 'marketplace' && (
          <button
            className={styles.actionButton}
            onClick={handleFavorite}
            title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
          >
            <Star size={12} fill={isFavorite ? '#fbbf24' : 'none'} />
          </button>
        )}
      </div>
    </div >
  );
});

WidgetCardV3.displayName = 'WidgetCardV3';

export default WidgetCardV3;

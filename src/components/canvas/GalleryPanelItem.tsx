/**
 * StickerNest v2 - Gallery Panel Item
 *
 * Compact canvas card for the gallery side panel.
 * Shows thumbnail, name, and quick info.
 */

import React from 'react';
import { Lock, Globe, Eye, EyeOff, Layers } from 'lucide-react';
import type { CanvasListItem } from '../../services/canvasManager';
import type { CanvasPreview } from '../../types/profile';
import styles from './GalleryPanel.module.css';

// =============================================================================
// Types
// =============================================================================

interface GalleryPanelItemProps {
  /** Canvas data (can be CanvasListItem or CanvasPreview) */
  canvas: CanvasListItem | CanvasPreview;
  /** Is this the currently active canvas */
  isActive: boolean;
  /** Click handler */
  onClick: () => void;
  /** Show owner info (for shared/explore tabs) */
  showOwner?: boolean;
}

// =============================================================================
// Helpers
// =============================================================================

function isCanvasPreview(canvas: CanvasListItem | CanvasPreview): canvas is CanvasPreview {
  return 'owner' in canvas;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatCount(count: number): string {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
  return count.toString();
}

// =============================================================================
// Component
// =============================================================================

export const GalleryPanelItem: React.FC<GalleryPanelItemProps> = ({
  canvas,
  isActive,
  onClick,
  showOwner = false,
}) => {
  const isPreview = isCanvasPreview(canvas);
  const thumbnailUrl = isPreview ? canvas.thumbnailUrl : canvas.thumbnailUrl;
  const widgetCount = isPreview ? undefined : canvas.widgetCount;
  const viewCount = isPreview ? canvas.viewCount : undefined;
  const updatedAt = canvas.updatedAt;
  const visibility = canvas.visibility;
  const hasPassword = isPreview ? false : canvas.hasPassword;
  const owner = isPreview ? canvas.owner : undefined;

  return (
    <button
      className={`${styles.canvasItem} ${isActive ? styles.activeCanvas : ''}`}
      onClick={onClick}
      title={canvas.name}
    >
      {/* Thumbnail */}
      <div className={styles.thumbnail}>
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt={canvas.name} />
        ) : (
          <div className={styles.placeholderThumbnail}>
            <Layers size={20} strokeWidth={1.5} />
          </div>
        )}
        {isActive && <div className={styles.activeIndicator} />}
      </div>

      {/* Info */}
      <div className={styles.canvasInfo}>
        <div className={styles.canvasName}>
          {canvas.name}
          {hasPassword && <Lock size={12} className={styles.lockIcon} />}
        </div>

        <div className={styles.canvasMeta}>
          {/* Visibility icon */}
          {visibility === 'public' && <Globe size={11} />}
          {visibility === 'private' && <EyeOff size={11} />}
          {visibility === 'unlisted' && <Eye size={11} />}

          {/* Owner (for shared/explore) */}
          {showOwner && owner && (
            <span className={styles.ownerName}>
              @{owner.username || owner.displayName}
            </span>
          )}

          {/* Widget count (for my canvases) */}
          {widgetCount !== undefined && (
            <span className={styles.widgetCount}>
              {widgetCount} widgets
            </span>
          )}

          {/* View count (for explore) */}
          {viewCount !== undefined && (
            <span className={styles.viewCount}>
              {formatCount(viewCount)} views
            </span>
          )}

          {/* Updated time */}
          {updatedAt && (
            <span className={styles.updatedAt}>
              {formatDate(updatedAt)}
            </span>
          )}
        </div>
      </div>
    </button>
  );
};

export default GalleryPanelItem;

/**
 * StickerNest v2 - Enhanced Widget Card V2
 *
 * A premium glassmorphic widget card with:
 * - Beautiful custom SVG icons (no emojis!)
 * - I/O capability indicators
 * - Compatible widget connection badges
 * - Smooth animations and hover effects
 * - Rich visual hierarchy
 */

import React, { useCallback, useState, useMemo, memo } from 'react';
import { WidgetPreviewModal } from './WidgetPreviewModal';
import {
  Plus,
  Star,
  Eye as EyeIcon,
  ArrowRight,
  ArrowLeft,
  Zap,
  Link2,
  ChevronRight,
} from 'lucide-react';
import type { LibraryViewMode, WidgetSource, WidgetCategory } from '../../types/library';
import type { WidgetManifest } from '../../types/manifest';
import { useLibraryStore } from '../../state/useLibraryStore';
import {
  CATEGORY_GRADIENTS,
  SOURCE_CONFIG,
  getWidgetIcon,
  getCategoryFromManifest,
  getIOSummary,
} from '../../shared-ui/WidgetIconRegistry';
import styles from './WidgetCardV2.module.css';

// ============================================
// Types
// ============================================

interface WidgetCardV2Props {
  widget: {
    id: string;
    manifest: WidgetManifest;
    source?: WidgetSource;
    category?: WidgetCategory;
    thumbnailUrl?: string;
    useCount?: number;
    isNew?: boolean;
    isFeatured?: boolean;
    qualityScore?: number;
  };
  viewMode?: LibraryViewMode;
  isFavorite?: boolean;
  onAdd?: (widgetId: string) => void;
  onShowDetails?: (widgetId: string) => void;
  onFavoriteToggle?: (widgetId: string) => void;
}

// ============================================
// Component
// ============================================

export const WidgetCardV2: React.FC<WidgetCardV2Props> = memo(({
  widget,
  viewMode = 'grid',
  isFavorite = false,
  onAdd,
  onShowDetails,
  onFavoriteToggle,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const trackItemAccess = useLibraryStore((s) => s.trackItemAccess);

  // Derived values
  const category = widget.category || getCategoryFromManifest(widget.manifest);
  const gradient = CATEGORY_GRADIENTS[category] || CATEGORY_GRADIENTS.utility;
  const source = widget.source || 'builtin';
  const sourceConfig = SOURCE_CONFIG[source];
  const IconComponent = getWidgetIcon(widget.manifest);
  const ioSummary = useMemo(() => getIOSummary(widget.manifest), [widget.manifest]);

  // Handlers
  const handleClick = useCallback(() => {
    // Open preview modal instead of calling onShowDetails
    setIsPreviewOpen(true);
  }, []);

  const handleClosePreview = useCallback(() => {
    setIsPreviewOpen(false);
  }, []);

  const handleAdd = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      trackItemAccess(widget.id, 'widget');
      onAdd?.(widget.id);
    },
    [widget.id, onAdd, trackItemAccess]
  );

  const handleAddFromPreview = useCallback(
    (widgetId: string) => {
      trackItemAccess(widgetId, 'widget');
      onAdd?.(widgetId);
    },
    [onAdd, trackItemAccess]
  );

  const handleFavoriteToggle = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      onFavoriteToggle?.(widget.id);
    },
    [widget.id, onFavoriteToggle]
  );

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      e.dataTransfer.setData('text/widget-def-id', widget.id);
      e.dataTransfer.setData('text/widget-source', source);
      e.dataTransfer.effectAllowed = 'copy';
    },
    [widget.id, source]
  );

  const cssVars = {
    '--accent-from': gradient.from,
    '--accent-to': gradient.to,
    '--glow-color': gradient.glow,
  } as React.CSSProperties;

  // Compact View
  if (viewMode === 'compact') {
    return (
      <>
        <div
          className={`${styles.widgetCard} ${styles.compactView}`}
          style={cssVars}
          onClick={handleClick}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          draggable
          onDragStart={handleDragStart}
          title={widget.manifest.name}
        >
          <div className={styles.iconContainer}>
            <div className={styles.iconBg} />
            <div className={styles.iconOrb}>
              <IconComponent size={30} />
            </div>
          </div>
          <span className={styles.compactName}>{widget.manifest.name}</span>
          {/* Quick Add button for mobile touch */}
          <button
            className={styles.compactAddBtn}
            onClick={handleAdd}
            style={{
              opacity: isHovered ? 1 : 0.7,
            }}
          >
            <Plus size={16} />
          </button>
        </div>
        <WidgetPreviewModal
          widget={widget}
          isOpen={isPreviewOpen}
          onClose={handleClosePreview}
          onAdd={handleAddFromPreview}
          isFavorite={isFavorite}
          onFavoriteToggle={onFavoriteToggle ? () => onFavoriteToggle(widget.id) : undefined}
        />
      </>
    );
  }

  // List View
  if (viewMode === 'list') {
    return (
      <>
        <div
          className={`${styles.widgetCard} ${styles.listView}`}
          style={cssVars}
          onClick={handleClick}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          draggable
          onDragStart={handleDragStart}
        >
          <div className={styles.iconContainer}>
            <div className={styles.iconBg} />
            <div className={styles.iconOrb}>
              <IconComponent size={22} />
            </div>
          </div>

          <div className={styles.body}>
            <div className={styles.header}>
              <div className={styles.titleArea}>
                <div className={styles.name}>{widget.manifest.name}</div>
                <div className={styles.description}>
                  {widget.manifest.description || 'No description available'}
                </div>
              </div>
            </div>
          </div>

          <div className={styles.actions}>
            <button
              className={styles.favorite}
              style={{ color: isFavorite ? '#fbbf24' : 'rgba(255, 255, 255, 0.3)' }}
              onClick={handleFavoriteToggle}
            >
              <Star size={16} fill={isFavorite ? '#fbbf24' : 'none'} />
            </button>
            <button className={`${styles.actionBtn} ${styles.actionBtnSecondary}`} onClick={handleClick}>
              <EyeIcon size={14} />
            </button>
            <button className={`${styles.actionBtn} ${styles.actionBtnPrimary}`} onClick={handleAdd}>
              <Plus size={16} />
            </button>
          </div>
        </div>
        <WidgetPreviewModal
          widget={widget}
          isOpen={isPreviewOpen}
          onClose={handleClosePreview}
          onAdd={handleAddFromPreview}
          isFavorite={isFavorite}
          onFavoriteToggle={onFavoriteToggle ? () => onFavoriteToggle(widget.id) : undefined}
        />
      </>
    );
  }

  // Grid View (Default)
  return (
    <>
      <div
        className={styles.widgetCard}
        style={cssVars}
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        draggable
        onDragStart={handleDragStart}
      >
        {/* Icon Area */}
        <div className={styles.iconContainer}>
          <div className={styles.iconBg} />
          <div className={styles.iconOrb}>
            <IconComponent size={32} />
          </div>

          {/* Source Badge */}
          <div
            className={styles.sourceBadge}
            style={{ background: sourceConfig.bg, color: sourceConfig.color }}
          >
            {sourceConfig.label}
          </div>

          {/* Badges */}
          <div className={styles.badges}>
            {widget.isNew && <span className={`${styles.badge} ${styles.badgeNew}`}>New</span>}
          </div>
        </div>

        {/* Body */}
        <div className={styles.body}>
          {/* Header */}
          <div className={styles.header}>
            <div className={styles.titleArea}>
              <div className={styles.name}>{widget.manifest.name}</div>
              <div className={styles.description}>
                {widget.manifest.description || 'No description available'}
              </div>
            </div>
            <button
              className={styles.favorite}
              style={{ color: isFavorite ? '#fbbf24' : 'rgba(255, 255, 255, 0.3)' }}
              onClick={handleFavoriteToggle}
            >
              <Star size={16} fill={isFavorite ? '#fbbf24' : 'none'} />
            </button>
          </div>

          {/* I/O Section */}
          <div className={styles.ioSection}>
            <div className={styles.ioItem}>
              <div className={`${styles.ioIcon} ${styles.ioIconInputs}`}>
                <ArrowLeft size={12} />
              </div>
              <span className={styles.ioLabel}>Inputs</span>
              <span className={styles.ioCount}>{ioSummary.inputs}</span>
            </div>
            <div className={styles.ioItem}>
              <div className={`${styles.ioIcon} ${styles.ioIconOutputs}`}>
                <ArrowRight size={12} />
              </div>
              <span className={styles.ioLabel}>Outputs</span>
              <span className={styles.ioCount}>{ioSummary.outputs}</span>
            </div>
          </div>

          {/* Capability Pills */}
          {ioSummary.ioTypes.length > 0 && (
            <div className={styles.capabilities}>
              {ioSummary.ioTypes.slice(0, 4).map((type) => (
                <span key={type} className={styles.capPill}>
                  <Zap />
                  {type}
                </span>
              ))}
            </div>
          )}

          {/* Connectable indicator */}
          {(ioSummary.inputs > 0 || ioSummary.outputs > 0) && (
            <div className={styles.connectable}>
              <Link2 size={14} />
              <span className={styles.connectableText}>
                {ioSummary.inputs > 0 && ioSummary.outputs > 0
                  ? 'Receives & sends data'
                  : ioSummary.inputs > 0
                  ? 'Receives data from widgets'
                  : 'Sends data to widgets'}
              </span>
              <ChevronRight size={12} />
            </div>
          )}

          {/* Actions */}
          <div className={styles.actions}>
            <button className={`${styles.actionBtn} ${styles.actionBtnSecondary}`} onClick={handleClick} title="Preview">
              <EyeIcon size={14} />
            </button>
            <button className={`${styles.actionBtn} ${styles.actionBtnPrimary}`} onClick={handleAdd} title="Add">
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>
      <WidgetPreviewModal
        widget={widget}
        isOpen={isPreviewOpen}
        onClose={handleClosePreview}
        onAdd={handleAddFromPreview}
        isFavorite={isFavorite}
        onFavoriteToggle={onFavoriteToggle ? () => onFavoriteToggle(widget.id) : undefined}
      />
    </>
  );
});

export default WidgetCardV2;

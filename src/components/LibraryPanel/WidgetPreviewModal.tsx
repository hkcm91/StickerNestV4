/**
 * StickerNest v2 - Widget Preview Modal
 *
 * A glass neumorphic modal for previewing widgets before adding to canvas.
 * Shows widget icon, name, description, inputs/outputs, and properties.
 */

import React, { useCallback, useEffect, useMemo, memo } from 'react';
import {
  X,
  Plus,
  ArrowRight,
  ArrowLeft,
  Zap,
  Tag,
  User,
  Link2,
  Star,
  Layers,
  Maximize2,
} from 'lucide-react';
import type { WidgetManifest } from '../../types/manifest';
import type { WidgetSource, WidgetCategory } from '../../types/library';
import {
  CATEGORY_GRADIENTS_BRIGHT,
  SOURCE_CONFIG,
  getWidgetIcon,
  getCategoryFromManifest,
} from '../../shared-ui/WidgetIconRegistry';
import styles from './WidgetPreviewModal.module.css';

interface WidgetPreviewModalProps {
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
  isOpen: boolean;
  onClose: () => void;
  onAdd: (widgetId: string) => void;
  isFavorite?: boolean;
  onFavoriteToggle?: (widgetId: string) => void;
}

// Use CATEGORY_GRADIENTS_BRIGHT for modal (brighter glow)
const CATEGORY_GRADIENTS = CATEGORY_GRADIENTS_BRIGHT;

export const WidgetPreviewModal: React.FC<WidgetPreviewModalProps> = memo(({
  widget,
  isOpen,
  onClose,
  onAdd,
  isFavorite = false,
  onFavoriteToggle,
}) => {
  const { manifest } = widget;
  const category = widget.category || getCategoryFromManifest(manifest);
  const gradient = CATEGORY_GRADIENTS[category] || CATEGORY_GRADIENTS.utility;
  const source = widget.source || 'builtin';
  const sourceConfig = SOURCE_CONFIG[source];
  const IconComponent = getWidgetIcon(manifest);

  const inputs = useMemo(() => Object.entries(manifest.inputs || {}), [manifest.inputs]);
  const outputs = useMemo(() => Object.entries(manifest.outputs || {}), [manifest.outputs]);
  const tags = manifest.tags || [];
  const capabilities = manifest.capabilities || {};

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      return () => document.removeEventListener('keydown', handleEscape);
    }
  }, [isOpen, onClose]);

  const handleAdd = useCallback(() => {
    onAdd(widget.id);
    onClose();
  }, [widget.id, onAdd, onClose]);

  const handleOverlayClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  }, [onClose]);

  const handleFavorite = useCallback(() => {
    onFavoriteToggle?.(widget.id);
  }, [widget.id, onFavoriteToggle]);

  if (!isOpen) return null;

  const cssVars = {
    '--accent-from': gradient.from,
    '--accent-to': gradient.to,
    '--glow-color': gradient.glow,
  } as React.CSSProperties;

  return (
    <div className={styles.overlay} onClick={handleOverlayClick}>
      <div className={styles.modal} style={cssVars}>
        {/* Close Button */}
        <button className={styles.closeBtn} onClick={onClose}>
          <X size={18} />
        </button>

        {/* Header */}
        <div className={styles.header}>
          <div className={styles.iconContainer}>
            <IconComponent size={40} />
          </div>
          <div className={styles.headerInfo}>
            <h2 className={styles.title}>{manifest.name}</h2>
            <p className={styles.description}>
              {manifest.description || 'No description available'}
            </p>
            <div className={styles.meta}>
              <span
                className={styles.sourceBadge}
                style={{ background: sourceConfig.bg, color: sourceConfig.color }}
              >
                {sourceConfig.label}
              </span>
              <span className={styles.metaBadge}>
                <Layers size={12} />
                {manifest.kind}
              </span>
              <span className={styles.metaBadge}>
                <Tag size={12} />
                v{manifest.version}
              </span>
              {manifest.author && (
                <span className={styles.metaBadge}>
                  <User size={12} />
                  {manifest.author}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className={styles.content}>
          {/* Inputs & Outputs */}
          <div className={styles.section}>
            <div className={styles.sectionTitle}>
              <Link2 size={14} />
              Inputs & Outputs
            </div>
            <div className={styles.ioGrid}>
              {/* Inputs Panel */}
              <div className={styles.ioPanel}>
                <div className={styles.ioHeader}>
                  <div className={`${styles.ioIcon} ${styles.ioIconInputs}`}>
                    <ArrowLeft size={14} />
                  </div>
                  <span className={styles.ioTitle}>Inputs</span>
                  <span className={styles.ioCount}>{inputs.length}</span>
                </div>
                <div className={styles.ioList}>
                  {inputs.length > 0 ? (
                    inputs.map(([name, schema]) => (
                      <div key={name} className={styles.ioItem}>
                        <span className={styles.ioItemName}>{name}</span>
                        <span className={styles.ioItemType}>{schema.type}</span>
                      </div>
                    ))
                  ) : (
                    <div className={styles.ioEmpty}>No inputs</div>
                  )}
                </div>
              </div>

              {/* Outputs Panel */}
              <div className={styles.ioPanel}>
                <div className={styles.ioHeader}>
                  <div className={`${styles.ioIcon} ${styles.ioIconOutputs}`}>
                    <ArrowRight size={14} />
                  </div>
                  <span className={styles.ioTitle}>Outputs</span>
                  <span className={styles.ioCount}>{outputs.length}</span>
                </div>
                <div className={styles.ioList}>
                  {outputs.length > 0 ? (
                    outputs.map(([name, schema]) => (
                      <div key={name} className={styles.ioItem}>
                        <span className={styles.ioItemName}>{name}</span>
                        <span className={styles.ioItemType}>{schema.type}</span>
                      </div>
                    ))
                  ) : (
                    <div className={styles.ioEmpty}>No outputs</div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Default Size */}
          {manifest.size && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>
                <Maximize2 size={14} />
                Default Size
              </div>
              <div className={styles.sizeGrid}>
                {manifest.size.width && (
                  <div className={styles.sizeItem}>
                    <div className={styles.sizeLabel}>Width</div>
                    <div className={styles.sizeValue}>{manifest.size.width}px</div>
                  </div>
                )}
                {manifest.size.height && (
                  <div className={styles.sizeItem}>
                    <div className={styles.sizeLabel}>Height</div>
                    <div className={styles.sizeValue}>{manifest.size.height}px</div>
                  </div>
                )}
                {manifest.size.aspectRatio && (
                  <div className={styles.sizeItem}>
                    <div className={styles.sizeLabel}>Aspect</div>
                    <div className={styles.sizeValue}>{manifest.size.aspectRatio}</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Capabilities */}
          {Object.keys(capabilities).length > 0 && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>
                <Zap size={14} />
                Capabilities
              </div>
              <div className={styles.capabilities}>
                {Object.entries(capabilities).map(([key, value]) => (
                  value && (
                    <span key={key} className={styles.capability}>
                      <Zap size={14} />
                      {key}
                    </span>
                  )
                ))}
              </div>
            </div>
          )}

          {/* Tags */}
          {tags.length > 0 && (
            <div className={styles.section}>
              <div className={styles.sectionTitle}>
                <Tag size={14} />
                Tags
              </div>
              <div className={styles.tags}>
                {tags.map((tag) => (
                  <span key={tag} className={styles.tag}>
                    <Tag size={12} />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className={styles.footer}>
          {onFavoriteToggle && (
            <button
              className={`${styles.favoriteBtn} ${isFavorite ? styles.favoriteBtnActive : ''}`}
              onClick={handleFavorite}
            >
              <Star
                size={20}
                fill={isFavorite ? '#fbbf24' : 'none'}
                color={isFavorite ? '#fbbf24' : 'rgba(255, 255, 255, 0.5)'}
              />
            </button>
          )}
          <button className={`${styles.btn} ${styles.btnSecondary}`} onClick={onClose}>
            Cancel
          </button>
          <button className={`${styles.btn} ${styles.btnPrimary}`} onClick={handleAdd}>
            <Plus size={18} />
            Add to Canvas
          </button>
        </div>
      </div>
    </div>
  );
});

export default WidgetPreviewModal;

/**
 * StickerNest Widget Lab - Marketplace Preview Panel
 *
 * Shows how the widget will appear in Widgitte marketplace:
 * - Widget card preview
 * - Detail page preview
 * - Metadata editor
 */

import React, { useState, useMemo } from 'react';
import { SNIcon } from '../../../../shared-ui/SNIcon';
import { theme } from '../../../theme';
import type { WidgetInstance } from '../../../../types/domain';
import type { WidgetManifest } from '../../../../types/manifest';

// =============================================================================
// TYPES
// =============================================================================

export interface MarketplacePreviewPanelProps {
  widget: WidgetInstance | null;
  manifest: WidgetManifest | null;
  onClose?: () => void;
  onUpdateMetadata?: (metadata: MarketplaceMetadata) => void;
}

export interface MarketplaceMetadata {
  shortDescription: string;
  longDescription: string;
  category: string;
  tags: string[];
  screenshots: string[];
  demoCanvasId?: string;
  pricing: 'free' | 'paid';
  price?: number;
}

type PreviewMode = 'card' | 'detail' | 'edit';

// =============================================================================
// COMPONENT
// =============================================================================

export const MarketplacePreviewPanel: React.FC<MarketplacePreviewPanelProps> = ({
  widget,
  manifest,
  onClose,
  onUpdateMetadata,
}) => {
  const [mode, setMode] = useState<PreviewMode>('card');
  const [metadata, setMetadata] = useState<MarketplaceMetadata>({
    shortDescription: manifest?.description || '',
    longDescription: '',
    category: 'general',
    tags: manifest?.tags || [],
    screenshots: [],
    pricing: 'free',
  });
  const [newTag, setNewTag] = useState('');

  // Get widget info from manifest
  const widgetInfo = useMemo(() => ({
    name: manifest?.name || widget?.name || 'Unnamed Widget',
    version: manifest?.version || '1.0.0',
    author: manifest?.author || 'Unknown Author',
    icon: manifest?.icon || null,
    id: manifest?.id || widget?.id || 'unknown',
  }), [manifest, widget]);

  // Handle metadata changes
  const updateMetadata = (updates: Partial<MarketplaceMetadata>) => {
    const updated = { ...metadata, ...updates };
    setMetadata(updated);
    onUpdateMetadata?.(updated);
  };

  // Add tag
  const addTag = () => {
    if (newTag.trim() && !metadata.tags.includes(newTag.trim())) {
      updateMetadata({ tags: [...metadata.tags, newTag.trim()] });
      setNewTag('');
    }
  };

  // Remove tag
  const removeTag = (tag: string) => {
    updateMetadata({ tags: metadata.tags.filter(t => t !== tag) });
  };

  if (!widget) {
    return (
      <div style={styles.emptyState}>
        <SNIcon name="store" size="lg" style={{ opacity: 0.5 }} />
        <p>Select a widget to preview marketplace listing</p>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerTitle}>
          <SNIcon name="store" size="sm" />
          <span>Marketplace Preview</span>
        </div>
        {onClose && (
          <button onClick={onClose} style={styles.closeButton}>
            <SNIcon name="x" size="sm" />
          </button>
        )}
      </div>

      {/* Mode Tabs */}
      <div style={styles.tabs}>
        <button
          onClick={() => setMode('card')}
          style={{ ...styles.tab, ...(mode === 'card' ? styles.tabActive : {}) }}
        >
          <SNIcon name="grid" size="xs" />
          Card View
        </button>
        <button
          onClick={() => setMode('detail')}
          style={{ ...styles.tab, ...(mode === 'detail' ? styles.tabActive : {}) }}
        >
          <SNIcon name="fileText" size="xs" />
          Detail View
        </button>
        <button
          onClick={() => setMode('edit')}
          style={{ ...styles.tab, ...(mode === 'edit' ? styles.tabActive : {}) }}
        >
          <SNIcon name="edit" size="xs" />
          Edit Metadata
        </button>
      </div>

      {/* Content */}
      <div style={styles.content}>
        {mode === 'card' && (
          <CardPreview
            widgetInfo={widgetInfo}
            metadata={metadata}
          />
        )}
        {mode === 'detail' && (
          <DetailPreview
            widgetInfo={widgetInfo}
            metadata={metadata}
          />
        )}
        {mode === 'edit' && (
          <MetadataEditor
            metadata={metadata}
            onUpdate={updateMetadata}
            newTag={newTag}
            setNewTag={setNewTag}
            onAddTag={addTag}
            onRemoveTag={removeTag}
          />
        )}
      </div>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface CardPreviewProps {
  widgetInfo: {
    name: string;
    version: string;
    author: string;
    icon: string | null;
  };
  metadata: MarketplaceMetadata;
}

const CardPreview: React.FC<CardPreviewProps> = ({ widgetInfo, metadata }) => (
  <div style={styles.cardPreviewContainer}>
    <p style={styles.previewLabel}>Widget Card (as shown in browse view)</p>
    <div style={styles.widgetCard}>
      {/* Card Thumbnail */}
      <div style={styles.cardThumbnail}>
        {metadata.screenshots[0] ? (
          <img src={metadata.screenshots[0]} alt="Preview" style={styles.thumbnailImage} />
        ) : (
          <div style={styles.thumbnailPlaceholder}>
            <SNIcon name="widget" size="lg" />
          </div>
        )}
        {metadata.pricing === 'paid' && (
          <div style={styles.priceBadge}>
            ${metadata.price?.toFixed(2) || '0.00'}
          </div>
        )}
      </div>

      {/* Card Content */}
      <div style={styles.cardContent}>
        <h3 style={styles.cardTitle}>{widgetInfo.name}</h3>
        <p style={styles.cardAuthor}>by {widgetInfo.author}</p>
        <p style={styles.cardDescription}>
          {metadata.shortDescription || 'No description provided'}
        </p>
        <div style={styles.cardFooter}>
          <span style={styles.cardVersion}>v{widgetInfo.version}</span>
          <div style={styles.cardStats}>
            <span style={styles.cardStat}>
              <SNIcon name="download" size="xs" />
              0
            </span>
            <span style={styles.cardStat}>
              <SNIcon name="star" size="xs" />
              0
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
);

interface DetailPreviewProps {
  widgetInfo: {
    name: string;
    version: string;
    author: string;
    icon: string | null;
    id: string;
  };
  metadata: MarketplaceMetadata;
}

const DetailPreview: React.FC<DetailPreviewProps> = ({ widgetInfo, metadata }) => (
  <div style={styles.detailPreviewContainer}>
    <p style={styles.previewLabel}>Detail Page (when widget is clicked)</p>

    <div style={styles.detailPage}>
      {/* Header */}
      <div style={styles.detailHeader}>
        <div style={styles.detailIcon}>
          <SNIcon name="widget" size="lg" />
        </div>
        <div style={styles.detailHeaderContent}>
          <h2 style={styles.detailTitle}>{widgetInfo.name}</h2>
          <p style={styles.detailAuthor}>by {widgetInfo.author}</p>
          <div style={styles.detailMeta}>
            <span style={styles.detailVersion}>v{widgetInfo.version}</span>
            <span style={styles.detailCategory}>{metadata.category}</span>
            {metadata.pricing === 'free' ? (
              <span style={styles.freeBadge}>Free</span>
            ) : (
              <span style={styles.paidBadge}>${metadata.price?.toFixed(2)}</span>
            )}
          </div>
        </div>
        <button style={styles.installButton}>
          <SNIcon name="download" size="sm" />
          Install
        </button>
      </div>

      {/* Screenshots */}
      <div style={styles.screenshotSection}>
        <h3 style={styles.sectionTitle}>Screenshots</h3>
        {metadata.screenshots.length > 0 ? (
          <div style={styles.screenshotGallery}>
            {metadata.screenshots.map((url, i) => (
              <div key={i} style={styles.screenshotItem}>
                <img src={url} alt={`Screenshot ${i + 1}`} style={styles.screenshotImage} />
              </div>
            ))}
          </div>
        ) : (
          <div style={styles.noScreenshots}>
            <SNIcon name="image" size="md" />
            <span>No screenshots added</span>
          </div>
        )}
      </div>

      {/* Description */}
      <div style={styles.descriptionSection}>
        <h3 style={styles.sectionTitle}>About</h3>
        <p style={styles.descriptionText}>
          {metadata.longDescription || metadata.shortDescription || 'No description provided'}
        </p>
      </div>

      {/* Tags */}
      {metadata.tags.length > 0 && (
        <div style={styles.tagsSection}>
          <h3 style={styles.sectionTitle}>Tags</h3>
          <div style={styles.tagsList}>
            {metadata.tags.map(tag => (
              <span key={tag} style={styles.tag}>{tag}</span>
            ))}
          </div>
        </div>
      )}

      {/* Info */}
      <div style={styles.infoSection}>
        <h3 style={styles.sectionTitle}>Information</h3>
        <div style={styles.infoGrid}>
          <div style={styles.infoItem}>
            <span style={styles.infoLabel}>Widget ID</span>
            <span style={styles.infoValue}>{widgetInfo.id}</span>
          </div>
          <div style={styles.infoItem}>
            <span style={styles.infoLabel}>Version</span>
            <span style={styles.infoValue}>{widgetInfo.version}</span>
          </div>
          <div style={styles.infoItem}>
            <span style={styles.infoLabel}>Category</span>
            <span style={styles.infoValue}>{metadata.category}</span>
          </div>
          <div style={styles.infoItem}>
            <span style={styles.infoLabel}>License</span>
            <span style={styles.infoValue}>MIT</span>
          </div>
        </div>
      </div>
    </div>
  </div>
);

interface MetadataEditorProps {
  metadata: MarketplaceMetadata;
  onUpdate: (updates: Partial<MarketplaceMetadata>) => void;
  newTag: string;
  setNewTag: (tag: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
}

const MetadataEditor: React.FC<MetadataEditorProps> = ({
  metadata,
  onUpdate,
  newTag,
  setNewTag,
  onAddTag,
  onRemoveTag,
}) => (
  <div style={styles.editorContainer}>
    {/* Short Description */}
    <div style={styles.field}>
      <label style={styles.label}>
        Short Description
        <span style={styles.labelHint}>(shown in card view)</span>
      </label>
      <input
        type="text"
        value={metadata.shortDescription}
        onChange={(e) => onUpdate({ shortDescription: e.target.value })}
        placeholder="Brief description of your widget"
        maxLength={120}
        style={styles.input}
      />
      <span style={styles.charCount}>{metadata.shortDescription.length}/120</span>
    </div>

    {/* Long Description */}
    <div style={styles.field}>
      <label style={styles.label}>
        Full Description
        <span style={styles.labelHint}>(shown in detail view)</span>
      </label>
      <textarea
        value={metadata.longDescription}
        onChange={(e) => onUpdate({ longDescription: e.target.value })}
        placeholder="Detailed description of features, usage, and capabilities"
        rows={5}
        style={styles.textarea}
      />
    </div>

    {/* Category */}
    <div style={styles.field}>
      <label style={styles.label}>Category</label>
      <select
        value={metadata.category}
        onChange={(e) => onUpdate({ category: e.target.value })}
        style={styles.select}
      >
        <option value="general">General</option>
        <option value="productivity">Productivity</option>
        <option value="media">Media & Images</option>
        <option value="data">Data & Charts</option>
        <option value="social">Social</option>
        <option value="games">Games & Fun</option>
        <option value="utility">Utilities</option>
        <option value="creative">Creative Tools</option>
      </select>
    </div>

    {/* Tags */}
    <div style={styles.field}>
      <label style={styles.label}>Tags</label>
      <div style={styles.tagsInput}>
        <input
          type="text"
          value={newTag}
          onChange={(e) => setNewTag(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onAddTag()}
          placeholder="Add a tag"
          style={styles.tagInput}
        />
        <button onClick={onAddTag} style={styles.addTagButton}>
          <SNIcon name="plus" size="xs" />
        </button>
      </div>
      {metadata.tags.length > 0 && (
        <div style={styles.tagsList}>
          {metadata.tags.map(tag => (
            <span key={tag} style={styles.editableTag}>
              {tag}
              <button onClick={() => onRemoveTag(tag)} style={styles.removeTagButton}>
                <SNIcon name="x" size="xs" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>

    {/* Pricing */}
    <div style={styles.field}>
      <label style={styles.label}>Pricing</label>
      <div style={styles.pricingOptions}>
        <label style={styles.radioLabel}>
          <input
            type="radio"
            name="pricing"
            checked={metadata.pricing === 'free'}
            onChange={() => onUpdate({ pricing: 'free', price: undefined })}
          />
          Free
        </label>
        <label style={styles.radioLabel}>
          <input
            type="radio"
            name="pricing"
            checked={metadata.pricing === 'paid'}
            onChange={() => onUpdate({ pricing: 'paid', price: 0.99 })}
          />
          Paid
        </label>
      </div>
      {metadata.pricing === 'paid' && (
        <div style={styles.priceInput}>
          <span style={styles.currencySymbol}>$</span>
          <input
            type="number"
            value={metadata.price || 0}
            onChange={(e) => onUpdate({ price: parseFloat(e.target.value) || 0 })}
            min="0.99"
            step="0.01"
            style={styles.priceField}
          />
        </div>
      )}
    </div>

    {/* Screenshots placeholder */}
    <div style={styles.field}>
      <label style={styles.label}>Screenshots</label>
      <div style={styles.screenshotUpload}>
        <SNIcon name="image" size="md" />
        <span>Drag & drop images or click to upload</span>
        <span style={styles.uploadHint}>Recommended: 1280x720px, PNG or JPG</span>
      </div>
    </div>
  </div>
);

// =============================================================================
// STYLES
// =============================================================================

const styles: Record<string, React.CSSProperties | ((...args: any[]) => React.CSSProperties)> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: theme.bg.primary,
    color: theme.text.primary,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    borderBottom: `1px solid ${theme.border}`,
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 600,
  },
  closeButton: {
    padding: 4,
    background: 'transparent',
    border: 'none',
    borderRadius: 4,
    color: theme.text.tertiary,
    cursor: 'pointer',
  },
  tabs: {
    display: 'flex',
    padding: '0 8px',
    borderBottom: `1px solid ${theme.border}`,
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 16px',
    background: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: theme.text.tertiary,
    fontSize: 12,
    cursor: 'pointer',
  },
  tabActive: {
    color: theme.text.primary,
    borderBottomColor: theme.accentPurple,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 16,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 12,
    color: theme.text.tertiary,
  },
  previewLabel: {
    margin: '0 0 12px',
    fontSize: 11,
    color: theme.text.tertiary,
    textTransform: 'uppercase',
  },

  // Card Preview
  cardPreviewContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  widgetCard: {
    width: 280,
    background: theme.bg.secondary,
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
  },
  cardThumbnail: {
    position: 'relative',
    height: 160,
    background: theme.bgDeep,
  },
  thumbnailImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  thumbnailPlaceholder: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: theme.text.tertiary,
  },
  priceBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: '4px 8px',
    background: theme.accentPurple,
    borderRadius: 4,
    color: 'white',
    fontSize: 12,
    fontWeight: 600,
  },
  cardContent: {
    padding: 16,
  },
  cardTitle: {
    margin: 0,
    fontSize: 16,
    fontWeight: 600,
  },
  cardAuthor: {
    margin: '4px 0 0',
    fontSize: 12,
    color: theme.text.tertiary,
  },
  cardDescription: {
    margin: '8px 0 0',
    fontSize: 13,
    color: theme.text.secondary,
    lineHeight: 1.4,
  },
  cardFooter: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTop: `1px solid ${theme.border}`,
  },
  cardVersion: {
    fontSize: 11,
    color: theme.text.tertiary,
  },
  cardStats: {
    display: 'flex',
    gap: 12,
  },
  cardStat: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11,
    color: theme.text.tertiary,
  },

  // Detail Preview
  detailPreviewContainer: {
    maxWidth: 600,
    margin: '0 auto',
  },
  detailPage: {
    background: theme.bg.secondary,
    borderRadius: 12,
    overflow: 'hidden',
  },
  detailHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 16,
    padding: 20,
    borderBottom: `1px solid ${theme.border}`,
  },
  detailIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 64,
    height: 64,
    background: theme.bgDeep,
    borderRadius: 12,
    color: theme.text.tertiary,
  },
  detailHeaderContent: {
    flex: 1,
  },
  detailTitle: {
    margin: 0,
    fontSize: 20,
    fontWeight: 600,
  },
  detailAuthor: {
    margin: '4px 0 0',
    fontSize: 13,
    color: theme.text.tertiary,
  },
  detailMeta: {
    display: 'flex',
    gap: 8,
    marginTop: 8,
  },
  detailVersion: {
    padding: '2px 8px',
    background: theme.bgDeep,
    borderRadius: 4,
    fontSize: 11,
  },
  detailCategory: {
    padding: '2px 8px',
    background: theme.bgDeep,
    borderRadius: 4,
    fontSize: 11,
  },
  freeBadge: {
    padding: '2px 8px',
    background: 'rgba(34, 197, 94, 0.2)',
    borderRadius: 4,
    fontSize: 11,
    color: theme.success,
  },
  paidBadge: {
    padding: '2px 8px',
    background: 'rgba(147, 51, 234, 0.2)',
    borderRadius: 4,
    fontSize: 11,
    color: theme.accentPurple,
  },
  installButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 20px',
    background: theme.accentPurple,
    border: 'none',
    borderRadius: 8,
    color: 'white',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  screenshotSection: {
    padding: 20,
    borderBottom: `1px solid ${theme.border}`,
  },
  sectionTitle: {
    margin: '0 0 12px',
    fontSize: 14,
    fontWeight: 600,
  },
  screenshotGallery: {
    display: 'flex',
    gap: 8,
    overflowX: 'auto',
  },
  screenshotItem: {
    flexShrink: 0,
    width: 200,
    height: 120,
    borderRadius: 8,
    overflow: 'hidden',
  },
  screenshotImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
  },
  noScreenshots: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: 32,
    background: theme.bgDeep,
    borderRadius: 8,
    color: theme.text.tertiary,
  },
  descriptionSection: {
    padding: 20,
    borderBottom: `1px solid ${theme.border}`,
  },
  descriptionText: {
    margin: 0,
    fontSize: 14,
    lineHeight: 1.6,
    color: theme.text.secondary,
  },
  tagsSection: {
    padding: 20,
    borderBottom: `1px solid ${theme.border}`,
  },
  tagsList: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  tag: {
    padding: '4px 10px',
    background: theme.bgDeep,
    borderRadius: 4,
    fontSize: 12,
  },
  infoSection: {
    padding: 20,
  },
  infoGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 12,
  },
  infoItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  infoLabel: {
    fontSize: 11,
    color: theme.text.tertiary,
  },
  infoValue: {
    fontSize: 13,
    fontFamily: 'monospace',
  },

  // Editor
  editorContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
    maxWidth: 500,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: 500,
    color: theme.text.primary,
  },
  labelHint: {
    marginLeft: 6,
    fontWeight: 400,
    color: theme.text.tertiary,
  },
  input: {
    padding: '10px 12px',
    background: theme.bgDeep,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 14,
    outline: 'none',
  },
  textarea: {
    padding: '10px 12px',
    background: theme.bgDeep,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 14,
    resize: 'vertical',
    outline: 'none',
    fontFamily: 'inherit',
  },
  select: {
    padding: '10px 12px',
    background: theme.bgDeep,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 14,
    outline: 'none',
  },
  charCount: {
    fontSize: 11,
    color: theme.text.tertiary,
    textAlign: 'right',
  },
  tagsInput: {
    display: 'flex',
    gap: 8,
  },
  tagInput: {
    flex: 1,
    padding: '8px 12px',
    background: theme.bgDeep,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 14,
    outline: 'none',
  },
  addTagButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    background: theme.accentPurple,
    border: 'none',
    borderRadius: 6,
    color: 'white',
    cursor: 'pointer',
  },
  editableTag: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    background: theme.bgDeep,
    borderRadius: 4,
    fontSize: 12,
  },
  removeTagButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
    background: 'transparent',
    border: 'none',
    color: theme.text.tertiary,
    cursor: 'pointer',
  },
  pricingOptions: {
    display: 'flex',
    gap: 16,
  },
  radioLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 14,
    cursor: 'pointer',
  },
  priceInput: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  currencySymbol: {
    fontSize: 14,
    color: theme.text.tertiary,
  },
  priceField: {
    width: 80,
    padding: '8px 12px',
    background: theme.bgDeep,
    border: `1px solid ${theme.border}`,
    borderRadius: 6,
    color: theme.text.primary,
    fontSize: 14,
    outline: 'none',
  },
  screenshotUpload: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: 32,
    background: theme.bgDeep,
    border: `2px dashed ${theme.border}`,
    borderRadius: 8,
    color: theme.text.tertiary,
    cursor: 'pointer',
  },
  uploadHint: {
    fontSize: 11,
  },
};

export default MarketplacePreviewPanel;

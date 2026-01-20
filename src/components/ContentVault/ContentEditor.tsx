/**
 * Content Editor
 *
 * Generic content editor/viewer shell for Content Vault items.
 * Adapts its UI based on content type.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { SNInput } from '../../shared-ui/SNInput';
import { SNTooltip } from '../../shared-ui/SNTooltip';
import { ContentTagInput } from './ContentTagChip';
import { useContentVaultStore } from '../../state/useContentVaultStore';
import { getContentTagService } from '../../services/ContentTagService';
import { useAuthContext } from '../../contexts/AuthContext';
import type { ContentItem, ContentTag, UpdateContentInput, EncryptionMode } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface ContentEditorProps {
  /** Content item to edit/view */
  item: ContentItem;
  /** Whether in view-only mode */
  readOnly?: boolean;
  /** Callback when content is saved */
  onSave?: (item: ContentItem) => void;
  /** Callback when editor is closed */
  onClose?: () => void;
  /** Available tags for tagging */
  availableTags?: ContentTag[];
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'var(--sn-glass-bg, rgba(15, 15, 36, 0.8))',
    backdropFilter: 'blur(12px)',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderRadius: 'var(--sn-radius-xl, 16px)',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(0, 0, 0, 0.2)',
  },
  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 8,
    flexShrink: 0,
  },
  headerContent: {
    flex: 1,
    minWidth: 0,
  },
  titleInput: {
    background: 'transparent',
    border: 'none',
    outline: 'none',
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    width: '100%',
    padding: 0,
  },
  typeBadge: {
    fontSize: 11,
    color: 'var(--sn-text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  toolbarGroup: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  toolbarDivider: {
    width: 1,
    height: 20,
    background: 'rgba(255, 255, 255, 0.1)',
    margin: '0 8px',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 16,
  },
  textArea: {
    width: '100%',
    minHeight: 300,
    background: 'rgba(0, 0, 0, 0.2)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 8,
    padding: 16,
    color: 'var(--sn-text-primary)',
    fontSize: 14,
    lineHeight: 1.6,
    fontFamily: 'inherit',
    resize: 'vertical',
    outline: 'none',
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    padding: 16,
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(0, 0, 0, 0.15)',
  },
  sidebarSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  sidebarLabel: {
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--sn-text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  metaRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    fontSize: 13,
  },
  metaLabel: {
    color: 'var(--sn-text-muted)',
  },
  metaValue: {
    color: 'var(--sn-text-primary)',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(0, 0, 0, 0.2)',
  },
  footerInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    fontSize: 12,
    color: 'var(--sn-text-muted)',
  },
  footerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
};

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
  doc: '#3b82f6',
  note: '#f59e0b',
  recipe: '#ef4444',
  character: '#8b5cf6',
  setting: '#10b981',
  book: '#6366f1',
  music: '#ec4899',
  sheet: '#14b8a6',
  todo: '#22c55e',
  finding: '#f97316',
};

// ============================================
// Component
// ============================================

export const ContentEditor: React.FC<ContentEditorProps> = ({
  item,
  readOnly = false,
  onSave,
  onClose,
  availableTags = [],
}) => {
  const { user } = useAuthContext();

  // Store actions
  const updateItem = useContentVaultStore((s) => s.updateItem);
  const isUpdating = useContentVaultStore((s) => s.isUpdating);

  // Local state
  const [title, setTitle] = useState(item.title);
  const [content, setContent] = useState<Record<string, unknown>>(item.contentData || {});
  const [tags, setTags] = useState<(ContentTag | string)[]>([]);
  const [hasChanges, setHasChanges] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);

  // Track changes
  useEffect(() => {
    const titleChanged = title !== item.title;
    const contentChanged = JSON.stringify(content) !== JSON.stringify(item.contentData || {});
    setHasChanges(titleChanged || contentChanged);
  }, [title, content, item]);

  // Get body content (common field across types)
  const bodyContent = (content.body || content.text || content.description || '') as string;

  // Handle save
  const handleSave = useCallback(async () => {
    if (readOnly || !hasChanges) return;

    const updates: UpdateContentInput = {
      title,
      contentData: content,
    };

    try {
      const updated = await updateItem(item.id, updates);
      onSave?.(updated);
      setHasChanges(false);
    } catch (err) {
      console.error('Failed to save:', err);
    }
  }, [readOnly, hasChanges, title, content, updateItem, item.id, onSave]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSave]);

  const iconName = contentTypeIcons[item.contentTypeSlug] || 'file';
  const iconColor = contentTypeColors[item.contentTypeSlug] || '#8b5cf6';

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div
          style={{
            ...styles.headerIcon,
            background: `linear-gradient(135deg, ${iconColor}20, ${iconColor}40)`,
          }}
        >
          <SNIcon name={iconName} size="md" style={{ color: iconColor }} />
        </div>

        <div style={styles.headerContent}>
          {readOnly ? (
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--sn-text-primary)' }}>
              {title}
            </h3>
          ) : (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={styles.titleInput}
              placeholder="Untitled"
            />
          )}
          <span style={styles.typeBadge}>{item.contentTypeSlug}</span>
        </div>

        <div style={styles.headerActions}>
          {item.encryptionMode === 'e2e' && (
            <SNTooltip content="End-to-end encrypted">
              <SNIcon name="lock" size="sm" style={{ color: '#22c55e' }} />
            </SNTooltip>
          )}
          {item.encryptionMode === 'server' && (
            <SNTooltip content="Server encrypted">
              <SNIcon name="shield" size="sm" style={{ color: '#3b82f6' }} />
            </SNTooltip>
          )}

          <SNIconButton
            icon={showSidebar ? 'panel-right-close' : 'panel-right-open'}
            size="sm"
            variant="ghost"
            onClick={() => setShowSidebar(!showSidebar)}
            tooltip={showSidebar ? 'Hide sidebar' : 'Show sidebar'}
          />

          {onClose && (
            <SNIconButton
              icon="x"
              size="sm"
              variant="ghost"
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {/* Toolbar */}
      {!readOnly && (
        <div style={styles.toolbar}>
          <div style={styles.toolbarGroup}>
            <SNTooltip content="Bold">
              <SNIconButton icon="bold" size="sm" variant="ghost" />
            </SNTooltip>
            <SNTooltip content="Italic">
              <SNIconButton icon="italic" size="sm" variant="ghost" />
            </SNTooltip>
            <SNTooltip content="Underline">
              <SNIconButton icon="underline" size="sm" variant="ghost" />
            </SNTooltip>
          </div>

          <div style={styles.toolbarDivider} />

          <div style={styles.toolbarGroup}>
            <SNTooltip content="Heading">
              <SNIconButton icon="heading" size="sm" variant="ghost" />
            </SNTooltip>
            <SNTooltip content="List">
              <SNIconButton icon="list" size="sm" variant="ghost" />
            </SNTooltip>
            <SNTooltip content="Checkbox">
              <SNIconButton icon="check-square" size="sm" variant="ghost" />
            </SNTooltip>
          </div>

          <div style={styles.toolbarDivider} />

          <div style={styles.toolbarGroup}>
            <SNTooltip content="Link">
              <SNIconButton icon="link" size="sm" variant="ghost" />
            </SNTooltip>
            <SNTooltip content="Image">
              <SNIconButton icon="image" size="sm" variant="ghost" />
            </SNTooltip>
          </div>

          <div style={{ flex: 1 }} />

          <SNTooltip content="More options">
            <SNIconButton icon="more-horizontal" size="sm" variant="ghost" />
          </SNTooltip>
        </div>
      )}

      {/* Main content area */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Editor */}
        <div style={styles.content}>
          <textarea
            style={styles.textArea}
            value={bodyContent}
            onChange={(e) => setContent({ ...content, body: e.target.value })}
            placeholder="Start writing..."
            readOnly={readOnly}
          />
        </div>

        {/* Sidebar */}
        {showSidebar && (
          <div style={{ ...styles.sidebar, width: 240, borderTop: 'none', borderLeft: '1px solid rgba(255, 255, 255, 0.08)' }}>
            {/* Tags */}
            <div style={styles.sidebarSection}>
              <span style={styles.sidebarLabel}>Tags</span>
              {readOnly ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {tags.length === 0 ? (
                    <span style={{ fontSize: 13, color: 'var(--sn-text-muted)' }}>No tags</span>
                  ) : (
                    tags.map((tag, i) => (
                      <span
                        key={i}
                        style={{
                          padding: '2px 8px',
                          background: 'rgba(139, 92, 246, 0.2)',
                          borderRadius: 999,
                          fontSize: 12,
                        }}
                      >
                        {typeof tag === 'string' ? tag : tag.name}
                      </span>
                    ))
                  )}
                </div>
              ) : (
                <ContentTagInput
                  tags={tags}
                  onChange={setTags}
                  suggestions={availableTags}
                  placeholder="Add tags..."
                />
              )}
            </div>

            {/* Metadata */}
            <div style={styles.sidebarSection}>
              <span style={styles.sidebarLabel}>Details</span>

              <div style={styles.metaRow}>
                <span style={styles.metaLabel}>Created</span>
                <span style={styles.metaValue}>{formatDate(item.createdAt)}</span>
              </div>

              <div style={styles.metaRow}>
                <span style={styles.metaLabel}>Modified</span>
                <span style={styles.metaValue}>{formatDate(item.updatedAt)}</span>
              </div>

              <div style={styles.metaRow}>
                <span style={styles.metaLabel}>Visibility</span>
                <span style={styles.metaValue}>
                  {item.visibility.charAt(0).toUpperCase() + item.visibility.slice(1)}
                </span>
              </div>

              <div style={styles.metaRow}>
                <span style={styles.metaLabel}>Encryption</span>
                <span style={styles.metaValue}>
                  {item.encryptionMode === 'e2e' ? 'End-to-end' :
                   item.encryptionMode === 'server' ? 'Server' : 'None'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <div style={styles.footerInfo}>
          {hasChanges && (
            <span style={{ color: 'var(--sn-warning)' }}>
              <SNIcon name="circle" size="xs" style={{ marginRight: 4 }} />
              Unsaved changes
            </span>
          )}
          {!hasChanges && (
            <span>
              <SNIcon name="check" size="xs" style={{ marginRight: 4 }} />
              Saved
            </span>
          )}
        </div>

        <div style={styles.footerActions}>
          {!readOnly && (
            <>
              <SNButton
                variant="ghost"
                size="sm"
                onClick={() => {
                  setTitle(item.title);
                  setContent(item.contentData || {});
                }}
                disabled={!hasChanges}
              >
                Discard
              </SNButton>
              <SNButton
                variant="primary"
                size="sm"
                leftIcon="save"
                onClick={handleSave}
                loading={isUpdating}
                disabled={!hasChanges}
              >
                Save
              </SNButton>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ContentEditor;

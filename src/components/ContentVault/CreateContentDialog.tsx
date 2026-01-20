/**
 * Create Content Dialog
 *
 * Modal for creating new content items in the vault.
 * Allows selecting content type, setting title, choosing encryption mode, and adding initial tags.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { SNInput } from '../../shared-ui/SNInput';
import { ContentTagInput } from './ContentTagChip';
import { useContentVaultStore } from '../../state/useContentVaultStore';
import { useAuth } from '../../contexts/AuthContext';
import type { ContentType, ContentTag, EncryptionMode, CreateContentInput } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface CreateContentDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Callback when dialog is closed */
  onClose: () => void;
  /** Callback when content is created */
  onCreate?: (contentId: string) => void;
  /** Pre-select a content type */
  defaultContentType?: string;
  /** Available tags for tagging */
  availableTags?: ContentTag[];
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0, 0, 0, 0.8)',
    backdropFilter: 'blur(8px)',
    zIndex: 10000,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modal: {
    width: '100%',
    maxWidth: 520,
    background: 'rgba(20, 20, 30, 0.95)',
    backdropFilter: 'blur(20px)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 20,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '20px 24px 0',
  },
  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 48,
    height: 48,
    borderRadius: 12,
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(139, 92, 246, 0.4))',
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    margin: 0,
  },
  subtitle: {
    fontSize: 13,
    color: 'var(--sn-text-secondary)',
    margin: '4px 0 0',
  },
  content: {
    padding: 24,
  },
  section: {
    marginBottom: 20,
  },
  sectionLabel: {
    display: 'block',
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--sn-text-secondary)',
    marginBottom: 10,
  },
  typeGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))',
    gap: 10,
  },
  typeCard: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '2px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  typeCardSelected: {
    background: 'rgba(139, 92, 246, 0.15)',
    border: '2px solid rgba(139, 92, 246, 0.5)',
  },
  typeIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  typeName: {
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--sn-text-primary)',
    textAlign: 'center',
  },
  encryptionOptions: {
    display: 'flex',
    gap: 10,
  },
  encryptionOption: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: 16,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '2px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  encryptionOptionSelected: {
    background: 'rgba(139, 92, 246, 0.15)',
    border: '2px solid rgba(139, 92, 246, 0.5)',
  },
  encryptionName: {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--sn-text-primary)',
  },
  encryptionDesc: {
    fontSize: 11,
    color: 'var(--sn-text-muted)',
    textAlign: 'center',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    padding: '16px 24px 24px',
  },
  error: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    background: 'rgba(239, 68, 68, 0.15)',
    border: '1px solid rgba(239, 68, 68, 0.3)',
    borderRadius: 8,
    marginBottom: 16,
    fontSize: 13,
    color: 'var(--sn-text-primary)',
  },
};

// ============================================
// Content Type Icons & Colors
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

export const CreateContentDialog: React.FC<CreateContentDialogProps> = ({
  isOpen,
  onClose,
  onCreate,
  defaultContentType,
  availableTags = [],
}) => {
  const { user } = useAuth();

  // Store
  const contentTypes = useContentVaultStore((s) => s.contentTypes);
  const createItem = useContentVaultStore((s) => s.createItem);
  const isCreating = useContentVaultStore((s) => s.isCreating);
  const fetchContentTypes = useContentVaultStore((s) => s.fetchContentTypes);

  // Local state
  const [selectedType, setSelectedType] = useState<string>(defaultContentType || 'note');
  const [title, setTitle] = useState('');
  const [encryptionMode, setEncryptionMode] = useState<EncryptionMode>('server');
  const [tags, setTags] = useState<(ContentTag | string)[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Fetch content types on mount
  useEffect(() => {
    if (isOpen && contentTypes.length === 0) {
      fetchContentTypes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, contentTypes.length]);

  // Reset form when dialog opens
  useEffect(() => {
    if (isOpen) {
      setSelectedType(defaultContentType || 'note');
      setTitle('');
      setEncryptionMode('server');
      setTags([]);
      setError(null);
    }
  }, [isOpen, defaultContentType]);

  // Handle create
  const handleCreate = useCallback(async () => {
    if (!title.trim()) {
      setError('Please enter a title');
      return;
    }

    if (!selectedType) {
      setError('Please select a content type');
      return;
    }

    setError(null);

    const input: CreateContentInput = {
      title: title.trim(),
      contentTypeSlug: selectedType,
      encryptionMode,
      contentData: { body: '' },
      tags: tags.map(t => typeof t === 'string' ? t : t.slug),
    };

    try {
      const item = await createItem(input);
      onCreate?.(item.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create content');
    }
  }, [title, selectedType, encryptionMode, tags, createItem, onCreate, onClose]);

  // Handle overlay click
  const handleOverlayClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }, [onClose]);

  // Handle keyboard
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleCreate();
    }
  }, [onClose, handleCreate]);

  if (!isOpen) return null;

  const selectedTypeInfo = contentTypes.find(ct => ct.slug === selectedType);

  return (
    <div
      style={styles.overlay}
      onClick={handleOverlayClick}
      onKeyDown={handleKeyDown}
      tabIndex={-1}
    >
      <div style={styles.modal}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerIcon}>
            <SNIcon name="plus" size="lg" />
          </div>
          <div style={styles.headerContent}>
            <h2 style={styles.title}>Create New Content</h2>
            <p style={styles.subtitle}>Add a new item to your vault</p>
          </div>
          <SNIconButton icon="x" size="sm" variant="ghost" onClick={onClose} />
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Error */}
          {error && (
            <div style={styles.error}>
              <SNIcon name="alert-circle" size="sm" style={{ color: '#ef4444' }} />
              {error}
            </div>
          )}

          {/* Content Type Selection */}
          <div style={styles.section}>
            <label style={styles.sectionLabel}>Content Type</label>
            <div style={styles.typeGrid}>
              {contentTypes.slice(0, 10).map(type => {
                const icon = contentTypeIcons[type.slug] || 'file';
                const color = contentTypeColors[type.slug] || '#8b5cf6';
                const isSelected = selectedType === type.slug;

                return (
                  <div
                    key={type.slug}
                    style={{
                      ...styles.typeCard,
                      ...(isSelected ? styles.typeCardSelected : {}),
                    }}
                    onClick={() => setSelectedType(type.slug)}
                  >
                    <div
                      style={{
                        ...styles.typeIcon,
                        background: `linear-gradient(135deg, ${color}20, ${color}40)`,
                      }}
                    >
                      <SNIcon name={icon} size="md" style={{ color }} />
                    </div>
                    <span style={styles.typeName}>{type.displayName}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div style={styles.section}>
            <label style={styles.sectionLabel}>Title</label>
            <SNInput
              placeholder={`Untitled ${selectedTypeInfo?.displayName || 'Content'}`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
            />
          </div>

          {/* Encryption Mode */}
          <div style={styles.section}>
            <label style={styles.sectionLabel}>Security</label>
            <div style={styles.encryptionOptions}>
              <div
                style={{
                  ...styles.encryptionOption,
                  ...(encryptionMode === 'none' ? styles.encryptionOptionSelected : {}),
                }}
                onClick={() => setEncryptionMode('none')}
              >
                <SNIcon name="unlock" size="md" />
                <span style={styles.encryptionName}>None</span>
                <span style={styles.encryptionDesc}>Searchable, fastest</span>
              </div>

              <div
                style={{
                  ...styles.encryptionOption,
                  ...(encryptionMode === 'server' ? styles.encryptionOptionSelected : {}),
                }}
                onClick={() => setEncryptionMode('server')}
              >
                <SNIcon name="shield" size="md" style={{ color: '#3b82f6' }} />
                <span style={styles.encryptionName}>Server</span>
                <span style={styles.encryptionDesc}>Protected at rest</span>
              </div>

              <div
                style={{
                  ...styles.encryptionOption,
                  ...(encryptionMode === 'e2e' ? styles.encryptionOptionSelected : {}),
                }}
                onClick={() => setEncryptionMode('e2e')}
              >
                <SNIcon name="lock" size="md" style={{ color: '#22c55e' }} />
                <span style={styles.encryptionName}>E2E</span>
                <span style={styles.encryptionDesc}>Only you can read</span>
              </div>
            </div>
          </div>

          {/* Tags */}
          <div style={styles.section}>
            <label style={styles.sectionLabel}>Tags (optional)</label>
            <ContentTagInput
              tags={tags}
              onChange={setTags}
              suggestions={availableTags}
              placeholder="Add tags to organize..."
            />
          </div>
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <SNButton variant="ghost" size="md" onClick={onClose}>
            Cancel
          </SNButton>
          <SNButton
            variant="primary"
            size="md"
            leftIcon="plus"
            onClick={handleCreate}
            loading={isCreating}
            disabled={!title.trim() || !selectedType}
          >
            Create
          </SNButton>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Hook for easy usage
// ============================================

export interface UseCreateContentOptions {
  defaultContentType?: string;
  onCreated?: (contentId: string) => void;
}

export function useCreateContent(options: UseCreateContentOptions = {}) {
  const [isOpen, setIsOpen] = useState(false);

  const openDialog = useCallback(() => setIsOpen(true), []);
  const closeDialog = useCallback(() => setIsOpen(false), []);

  const Dialog: React.FC = () => (
    <CreateContentDialog
      isOpen={isOpen}
      onClose={closeDialog}
      onCreate={options.onCreated}
      defaultContentType={options.defaultContentType}
    />
  );

  return {
    isOpen,
    openDialog,
    closeDialog,
    Dialog,
  };
}

export default CreateContentDialog;

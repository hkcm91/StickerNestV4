/**
 * Content Picker Modal
 *
 * Modal dialog for selecting content from the vault.
 * Used by widgets to pick content items to display/edit.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { ContentVaultBrowser } from './ContentVaultBrowser';
import type { ContentItem } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface ContentPickerModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Callback when modal is closed */
  onClose: () => void;
  /** Callback when content is selected */
  onSelect: (items: ContentItem[]) => void;
  /** Filter to specific content types */
  allowedContentTypes?: string[];
  /** Allow multiple selection */
  multiple?: boolean;
  /** Title override */
  title?: string;
  /** Description text */
  description?: string;
  /** Pre-selected item IDs */
  selectedIds?: string[];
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
    maxWidth: 600,
    maxHeight: '80vh',
    background: 'rgba(20, 20, 30, 0.95)',
    backdropFilter: 'blur(20px)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 20,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '16px 20px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 40,
    borderRadius: 10,
    background: 'linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(139, 92, 246, 0.4))',
  },
  headerContent: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--sn-text-primary, #f0f4f8)',
    margin: 0,
  },
  description: {
    fontSize: 13,
    color: 'var(--sn-text-secondary, #94a3b8)',
    margin: '4px 0 0 0',
  },
  content: {
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  browserContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: '12px 20px',
    borderTop: '1px solid rgba(255, 255, 255, 0.08)',
    background: 'rgba(0, 0, 0, 0.2)',
  },
  footerInfo: {
    fontSize: 13,
    color: 'var(--sn-text-secondary)',
  },
  footerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
};

// ============================================
// Component
// ============================================

export const ContentPickerModal: React.FC<ContentPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  allowedContentTypes,
  multiple = false,
  title = 'Select Content',
  description,
  selectedIds = [],
}) => {
  const [selectedItems, setSelectedItems] = useState<ContentItem[]>([]);

  // Reset selection when modal opens
  useEffect(() => {
    if (isOpen) {
      setSelectedItems([]);
    }
  }, [isOpen]);

  // Handle item selection
  const handleSelectItem = useCallback((item: ContentItem) => {
    if (multiple) {
      setSelectedItems(prev => {
        const exists = prev.some(i => i.id === item.id);
        if (exists) {
          return prev.filter(i => i.id !== item.id);
        }
        return [...prev, item];
      });
    } else {
      setSelectedItems([item]);
    }
  }, [multiple]);

  // Handle confirm
  const handleConfirm = useCallback(() => {
    onSelect(selectedItems);
    onClose();
  }, [selectedItems, onSelect, onClose]);

  // Handle keyboard
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'Enter' && selectedItems.length > 0) {
      handleConfirm();
    }
  }, [onClose, handleConfirm, selectedItems]);

  // Handle overlay click
  const handleOverlayClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }, [onClose]);

  if (!isOpen) return null;

  // Build description text
  const descriptionText = description || (
    allowedContentTypes?.length === 1
      ? `Select a ${allowedContentTypes[0]} from your vault`
      : multiple
        ? 'Select one or more items from your content vault'
        : 'Select an item from your content vault'
  );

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
            <SNIcon name="vault" size="md" />
          </div>
          <div style={styles.headerContent}>
            <h2 style={styles.title}>{title}</h2>
            <p style={styles.description}>{descriptionText}</p>
          </div>
          <SNIconButton
            icon="x"
            size="sm"
            variant="ghost"
            onClick={onClose}
            tooltip="Close"
          />
        </div>

        {/* Content Browser */}
        <div style={styles.content}>
          <div style={styles.browserContainer}>
            <ContentVaultBrowser
              isOpen
              filterContentTypes={allowedContentTypes}
              onSelectItem={handleSelectItem}
              selectionMode={multiple ? 'multi' : 'single'}
              compact
            />
          </div>
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <span style={styles.footerInfo}>
            {selectedItems.length === 0
              ? 'No items selected'
              : `${selectedItems.length} item${selectedItems.length !== 1 ? 's' : ''} selected`}
          </span>
          <div style={styles.footerActions}>
            <SNButton variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </SNButton>
            <SNButton
              variant="primary"
              size="sm"
              onClick={handleConfirm}
              disabled={selectedItems.length === 0}
              leftIcon="check"
            >
              {multiple ? 'Add Selected' : 'Select'}
            </SNButton>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================
// Quick Picker Hook
// ============================================

export interface UseContentPickerOptions {
  allowedContentTypes?: string[];
  multiple?: boolean;
  title?: string;
}

export interface UseContentPickerReturn {
  /** Open the picker modal */
  openPicker: () => void;
  /** Close the picker modal */
  closePicker: () => void;
  /** Whether the picker is currently open */
  isOpen: boolean;
  /** The picker modal component */
  PickerModal: React.FC<{ onSelect: (items: ContentItem[]) => void }>;
}

export function useContentPicker(options: UseContentPickerOptions = {}): UseContentPickerReturn {
  const [isOpen, setIsOpen] = useState(false);

  const openPicker = useCallback(() => setIsOpen(true), []);
  const closePicker = useCallback(() => setIsOpen(false), []);

  const PickerModal: React.FC<{ onSelect: (items: ContentItem[]) => void }> = ({ onSelect }) => (
    <ContentPickerModal
      isOpen={isOpen}
      onClose={closePicker}
      onSelect={(items) => {
        onSelect(items);
        closePicker();
      }}
      allowedContentTypes={options.allowedContentTypes}
      multiple={options.multiple}
      title={options.title}
    />
  );

  return {
    openPicker,
    closePicker,
    isOpen,
    PickerModal,
  };
}

export default ContentPickerModal;

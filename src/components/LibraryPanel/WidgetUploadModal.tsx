/**
 * StickerNest v2 - Widget Upload Modal
 *
 * Modal wrapper for the WidgetUploader component.
 * Accessible from the Library Panel's "My Widgets" tab.
 */

import React, { useCallback } from 'react';
import { X } from 'lucide-react';
import { WidgetUploader } from '../../widget-lab/WidgetUploader';
import { installFromBundle } from '../../services/widgetInstallService';
import { useLibraryStore } from '../../state/useLibraryStore';
import type { WidgetManifest } from '../../types/manifest';

// ============================================
// Types
// ============================================

interface WidgetUploadModalProps {
  /** Whether the modal is open */
  isOpen: boolean;
  /** Handler to close the modal */
  onClose: () => void;
  /** Handler when widget is successfully uploaded/installed */
  onWidgetInstalled?: (widgetId: string) => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0, 0, 0, 0.75)',
    backdropFilter: 'blur(4px)',
    zIndex: 1000,
  },

  modal: {
    position: 'relative',
    width: '90%',
    maxWidth: 600,
    maxHeight: '85vh',
    background: 'var(--lib-panel-bg, rgba(26, 26, 26, 0.98))',
    borderRadius: 16,
    border: '1px solid rgba(255, 255, 255, 0.1)',
    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.5)',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },

  title: {
    fontSize: 16,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.9)',
    margin: 0,
  },

  closeButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    padding: 0,
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    color: 'rgba(255, 255, 255, 0.6)',
    cursor: 'pointer',
    transition: 'all 120ms ease',
  },

  content: {
    flex: 1,
    overflow: 'auto',
    padding: 0,
  },
};

// ============================================
// Component
// ============================================

export const WidgetUploadModal: React.FC<WidgetUploadModalProps> = ({
  isOpen,
  onClose,
  onWidgetInstalled,
}) => {
  const addInstalledWidget = useLibraryStore((s) => s.addInstalledWidget);

  const [error, setError] = React.useState<string | null>(null);

  // Handle upload from WidgetUploader
  const handleUpload = useCallback(
    async (manifest: WidgetManifest, files: File[]) => {
      setError(null);
      try {
        // Read the entry file as bundle code
        const entryFile = files.find(
          (f) =>
            f.name === manifest.entry ||
            (f as any).webkitRelativePath?.endsWith(manifest.entry)
        );

        if (!entryFile) {
          setError('Entry file not found in upload');
          console.error('[WidgetUploadModal] Entry file not found');
          return;
        }

        const bundleCode = await entryFile.text();

        // Install the widget locally
        const result = await installFromBundle(bundleCode, manifest);

        if (result.success && result.widgetId) {
          addInstalledWidget(result.widgetId);
          onWidgetInstalled?.(result.widgetId);
          onClose();
        } else {
          setError(result.error || 'Unknown installation error');
        }
      } catch (error) {
        console.error('[WidgetUploadModal] Upload failed:', error);
        setError(error instanceof Error ? error.message : 'Upload failed');
      }
    },
    [addInstalledWidget, onWidgetInstalled, onClose]
  );

  // Handle click outside modal
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose]
  );

  // Handle escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div style={styles.overlay} onClick={handleOverlayClick}>
      <div style={styles.modal} role="dialog" aria-modal="true">
        {/* Header */}
        <div style={styles.header}>
          <h2 style={styles.title}>Upload Widget</h2>
          <button
            style={styles.closeButton}
            onClick={onClose}
            title="Close"
            aria-label="Close upload modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div style={{ padding: '12px 20px', background: 'rgba(239, 68, 68, 0.1)', borderLeft: '3px solid #ef4444', color: '#fca5a5', fontSize: 13 }}>
            {error}
          </div>
        )}

        {/* Content - WidgetUploader */}
        <div style={styles.content}>
          <WidgetUploader onUpload={handleUpload} />
        </div>
      </div>
    </div>
  );
};

export default WidgetUploadModal;

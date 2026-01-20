/**
 * Version History Panel
 *
 * Displays version history for a content item with ability to preview and restore.
 */

import React, { useEffect, useCallback, useState } from 'react';
import { SNButton } from '../../shared-ui/SNButton';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { useContentVaultStore } from '../../state/useContentVaultStore';
import type { ContentVersion, ContentItem } from '../../types/content-vault';

// ============================================
// Types
// ============================================

export interface VersionHistoryPanelProps {
  /** Content item to show history for */
  item: ContentItem;
  /** Whether the panel is open */
  isOpen: boolean;
  /** Callback when panel is closed */
  onClose: () => void;
  /** Callback when a version is restored */
  onRestore?: (version: ContentVersion) => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  panel: {
    display: 'flex',
    flexDirection: 'column',
    width: 320,
    height: '100%',
    background: 'var(--sn-glass-bg, rgba(15, 15, 36, 0.9))',
    backdropFilter: 'blur(12px)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 'var(--sn-radius-lg, 12px)',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'rgba(139, 92, 246, 0.2)',
  },
  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    margin: 0,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },
  versionList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  versionItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  versionItemHover: {
    background: 'rgba(255, 255, 255, 0.06)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  versionItemSelected: {
    background: 'rgba(139, 92, 246, 0.15)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
  },
  versionIndicator: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  versionDot: {
    width: 12,
    height: 12,
    borderRadius: '50%',
    background: 'var(--sn-accent-primary, #8b5cf6)',
    border: '2px solid rgba(139, 92, 246, 0.3)',
  },
  versionLine: {
    width: 2,
    flex: 1,
    background: 'rgba(255, 255, 255, 0.1)',
    marginTop: 4,
  },
  versionContent: {
    flex: 1,
    minWidth: 0,
  },
  versionNumber: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    marginBottom: 4,
  },
  versionMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 12,
    color: 'var(--sn-text-muted)',
  },
  versionSummary: {
    fontSize: 12,
    color: 'var(--sn-text-secondary)',
    marginTop: 6,
    lineHeight: 1.4,
  },
  versionActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    opacity: 0,
    transition: 'opacity 0.15s',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
    color: 'var(--sn-text-secondary)',
    textAlign: 'center',
  },
  currentBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: '2px 6px',
    background: 'rgba(34, 197, 94, 0.2)',
    border: '1px solid rgba(34, 197, 94, 0.3)',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 500,
    color: '#22c55e',
    marginLeft: 8,
  },
  confirmDialog: {
    padding: 16,
    background: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 8,
    marginTop: 12,
  },
  confirmText: {
    fontSize: 13,
    color: 'var(--sn-text-primary)',
    marginBottom: 12,
    lineHeight: 1.5,
  },
  confirmActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 8,
  },
};

// ============================================
// Component
// ============================================

export const VersionHistoryPanel: React.FC<VersionHistoryPanelProps> = ({
  item,
  isOpen,
  onClose,
  onRestore,
}) => {
  // Store
  const versions = useContentVaultStore((s) => s.activeItemVersions);
  const loadVersions = useContentVaultStore((s) => s.loadVersions);
  const restoreVersion = useContentVaultStore((s) => s.restoreVersion);
  const isUpdating = useContentVaultStore((s) => s.isUpdating);

  // Local state
  const [selectedVersion, setSelectedVersion] = useState<number | null>(null);
  const [hoveredVersion, setHoveredVersion] = useState<number | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<number | null>(null);

  // Load versions when panel opens
  useEffect(() => {
    if (isOpen && item?.id) {
      loadVersions(item.id);
      setSelectedVersion(null);
      setConfirmRestore(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, item?.id]);

  // Handle restore
  const handleRestore = useCallback(async (versionNumber: number) => {
    await restoreVersion(item.id, versionNumber);
    setConfirmRestore(null);
    const version = versions.find(v => v.versionNumber === versionNumber);
    if (version) {
      onRestore?.(version);
    }
  }, [item.id, restoreVersion, versions, onRestore]);

  // Format date
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  if (!isOpen) return null;

  return (
    <div style={styles.panel}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerIcon}>
          <SNIcon name="history" size="sm" />
        </div>
        <h3 style={styles.title}>Version History</h3>
        <SNIconButton icon="x" size="sm" variant="ghost" onClick={onClose} />
      </div>

      {/* Content */}
      <div style={styles.content}>
        {versions.length === 0 ? (
          <div style={styles.emptyState}>
            <SNIcon name="clock" size="xl" style={{ opacity: 0.3 }} />
            <div style={{ fontSize: 14, fontWeight: 500 }}>No version history</div>
            <div style={{ fontSize: 12 }}>
              Changes will be tracked automatically when you edit this content
            </div>
          </div>
        ) : (
          <div style={styles.versionList}>
            {/* Current version indicator */}
            <div
              style={{
                ...styles.versionItem,
                background: 'rgba(34, 197, 94, 0.1)',
                border: '1px solid rgba(34, 197, 94, 0.2)',
              }}
            >
              <div style={styles.versionIndicator}>
                <div style={{ ...styles.versionDot, background: '#22c55e' }} />
              </div>
              <div style={styles.versionContent}>
                <div style={styles.versionNumber}>
                  Current Version
                  <span style={styles.currentBadge}>LIVE</span>
                </div>
                <div style={styles.versionMeta}>
                  <SNIcon name="clock" size="xs" />
                  {formatDate(item.updatedAt)}
                </div>
              </div>
            </div>

            {/* Version history */}
            {versions.map((version, index) => {
              const isSelected = selectedVersion === version.versionNumber;
              const isHovered = hoveredVersion === version.versionNumber;
              const isConfirming = confirmRestore === version.versionNumber;

              return (
                <div key={version.id}>
                  <div
                    style={{
                      ...styles.versionItem,
                      ...(isHovered && !isSelected ? styles.versionItemHover : {}),
                      ...(isSelected ? styles.versionItemSelected : {}),
                    }}
                    onClick={() => setSelectedVersion(
                      isSelected ? null : version.versionNumber
                    )}
                    onMouseEnter={() => setHoveredVersion(version.versionNumber)}
                    onMouseLeave={() => setHoveredVersion(null)}
                  >
                    <div style={styles.versionIndicator}>
                      <div style={styles.versionDot} />
                      {index < versions.length - 1 && <div style={styles.versionLine} />}
                    </div>

                    <div style={styles.versionContent}>
                      <div style={styles.versionNumber}>
                        Version {version.versionNumber}
                      </div>
                      <div style={styles.versionMeta}>
                        <SNIcon name="clock" size="xs" />
                        {formatDate(version.createdAt)}
                      </div>
                      {version.changeSummary && (
                        <div style={styles.versionSummary}>
                          {version.changeSummary}
                        </div>
                      )}
                    </div>

                    <div
                      style={{
                        ...styles.versionActions,
                        opacity: isHovered || isSelected ? 1 : 0,
                      }}
                    >
                      <SNIconButton
                        icon="rotate-ccw"
                        size="xs"
                        variant="ghost"
                        tooltip="Restore this version"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmRestore(version.versionNumber);
                        }}
                      />
                    </div>
                  </div>

                  {/* Restore confirmation */}
                  {isConfirming && (
                    <div style={styles.confirmDialog}>
                      <div style={styles.confirmText}>
                        Restore to Version {version.versionNumber}? Your current changes will be saved as a new version.
                      </div>
                      <div style={styles.confirmActions}>
                        <SNButton
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmRestore(null)}
                        >
                          Cancel
                        </SNButton>
                        <SNButton
                          variant="primary"
                          size="sm"
                          leftIcon="rotate-ccw"
                          onClick={() => handleRestore(version.versionNumber)}
                          loading={isUpdating}
                        >
                          Restore
                        </SNButton>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default VersionHistoryPanel;

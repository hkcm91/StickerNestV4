/**
 * StickerNest v2 - History Panel Component
 *
 * Displays the undo/redo history timeline with:
 * - Visual list of all history entries
 * - Current position indicator
 * - Click-to-jump navigation
 * - Clear history option
 */

import React, { useMemo, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import {
  useUnifiedHistoryStore,
  useHistoryEntries,
  useHistoryIndex,
  useCanUndo,
  useCanRedo,
} from '../../history/useUnifiedHistoryStore';
import type { CommandCategory } from '../../history/types';

// ==================
// Types
// ==================

interface HistoryPanelProps {
  maxHeight?: number;
  showHeader?: boolean;
  onClose?: () => void;
}

// ==================
// Constants
// ==================

const CATEGORY_ICONS: Record<CommandCategory, string> = {
  'canvas:move': 'move',
  'canvas:resize': 'resize',
  'canvas:rotate': 'rotate',
  'canvas:create': 'add',
  'canvas:delete': 'trash',
  'canvas:property': 'settings',
  'canvas:layer': 'layers',
  'canvas:group': 'group',
  'widget:state': 'widget',
  'widget:content': 'edit',
  'widget:text': 'text',
  'entity:transform': 'move',
  'entity:create': 'add',
  'entity:delete': 'trash',
  'entity:property': 'settings',
  'sticker:create': 'sticker',
  'sticker:delete': 'trash',
  'sticker:transform': 'move',
  'appearance:change': 'palette',
  'batch': 'stack',
};

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    background: 'rgba(26, 26, 46, 0.95)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 12,
    overflow: 'hidden',
    minWidth: 280,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    background: 'rgba(0, 0, 0, 0.3)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 14,
    fontWeight: 600,
    color: '#e2e8f0',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  headerButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    border: 'none',
    borderRadius: 6,
    background: 'transparent',
    color: '#a0aec0',
    cursor: 'pointer',
    transition: 'all 100ms ease-out',
  },
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    background: 'rgba(0, 0, 0, 0.2)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  toolbarButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '6px 12px',
    border: 'none',
    borderRadius: 6,
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 100ms ease-out',
  },
  toolbarButtonDisabled: {
    opacity: 0.4,
    cursor: 'not-allowed',
  },
  list: {
    flex: 1,
    overflowY: 'auto',
    padding: '8px 0',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: '40px 20px',
    color: '#718096',
    textAlign: 'center',
  },
  emptyIcon: {
    opacity: 0.5,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: 500,
  },
  emptySubtext: {
    fontSize: 12,
    opacity: 0.7,
  },
  entryContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '8px 16px',
    cursor: 'pointer',
    transition: 'background 100ms ease-out',
  },
  entryContainerCurrent: {
    background: 'rgba(139, 92, 246, 0.2)',
    borderLeft: '3px solid #8b5cf6',
  },
  entryContainerFuture: {
    opacity: 0.5,
  },
  entryIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'rgba(255, 255, 255, 0.05)',
    color: '#a0aec0',
    flexShrink: 0,
  },
  entryContent: {
    flex: 1,
    minWidth: 0,
  },
  entryDescription: {
    fontSize: 13,
    fontWeight: 500,
    color: '#e2e8f0',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  entryTime: {
    fontSize: 11,
    color: '#718096',
  },
  entryIndicator: {
    width: 8,
    height: 8,
    borderRadius: '50%',
    background: '#8b5cf6',
    flexShrink: 0,
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    background: 'rgba(0, 0, 0, 0.2)',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    fontSize: 11,
    color: '#718096',
  },
};

// ==================
// Helper Functions
// ==================

function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - timestamp;
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getCategoryIcon(category: CommandCategory): string {
  return CATEGORY_ICONS[category] || 'edit';
}

// ==================
// Component
// ==================

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  maxHeight = 400,
  showHeader = true,
  onClose,
}) => {
  const historyEntries = useHistoryEntries();
  const currentIndex = useHistoryIndex();
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  const { undo, redo, clear, jumpToIndex, getRedoCount } = useUnifiedHistoryStore.getState();
  const redoStack = useUnifiedHistoryStore((s) => s.redoStack);

  // Combine undo and redo stacks for display
  const allEntries = useMemo(() => {
    return [
      ...historyEntries.map((entry, idx) => ({
        ...entry,
        isCurrent: idx === historyEntries.length - 1,
        isFuture: false,
        displayIndex: idx,
      })),
      ...redoStack.slice().reverse().map((entry, idx) => ({
        ...entry,
        isCurrent: false,
        isFuture: true,
        displayIndex: historyEntries.length + idx,
      })),
    ];
  }, [historyEntries, redoStack]);

  const handleUndo = useCallback(() => {
    if (canUndo) undo();
  }, [canUndo, undo]);

  const handleRedo = useCallback(() => {
    if (canRedo) redo();
  }, [canRedo, redo]);

  const handleClear = useCallback(() => {
    if (window.confirm('Clear all history? This cannot be undone.')) {
      clear();
    }
  }, [clear]);

  const handleJumpTo = useCallback((index: number) => {
    jumpToIndex(index);
  }, [jumpToIndex]);

  return (
    <div style={{ ...styles.container, maxHeight }}>
      {showHeader && (
        <div style={styles.header}>
          <div style={styles.headerTitle}>
            <SNIcon name="history" size="sm" />
            History
          </div>
          <div style={styles.headerActions}>
            <button
              style={styles.headerButton}
              onClick={handleClear}
              title="Clear history"
              disabled={allEntries.length === 0}
            >
              <SNIcon name="trash" size="sm" />
            </button>
            {onClose && (
              <button
                style={styles.headerButton}
                onClick={onClose}
                title="Close panel"
              >
                <SNIcon name="close" size="sm" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div style={styles.toolbar}>
        <button
          style={{
            ...styles.toolbarButton,
            ...(canUndo ? {} : styles.toolbarButtonDisabled),
          }}
          onClick={handleUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
        >
          <SNIcon name="undo" size="sm" />
          Undo
        </button>
        <button
          style={{
            ...styles.toolbarButton,
            ...(canRedo ? {} : styles.toolbarButtonDisabled),
          }}
          onClick={handleRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
        >
          <SNIcon name="redo" size="sm" />
          Redo
        </button>
      </div>

      {/* Entry List */}
      <div style={{ ...styles.list, maxHeight: maxHeight - 140 }}>
        {allEntries.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              <SNIcon name="history" size="xl" />
            </div>
            <div style={styles.emptyText}>No history yet</div>
            <div style={styles.emptySubtext}>
              Actions will appear here as you make changes
            </div>
          </div>
        ) : (
          allEntries.map((entry, idx) => (
            <div
              key={entry.id}
              style={{
                ...styles.entryContainer,
                ...(entry.isCurrent ? styles.entryContainerCurrent : {}),
                ...(entry.isFuture ? styles.entryContainerFuture : {}),
              }}
              onClick={() => handleJumpTo(entry.displayIndex)}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = 'rgba(255, 255, 255, 0.05)';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = entry.isCurrent
                  ? 'rgba(139, 92, 246, 0.2)'
                  : 'transparent';
              }}
              title={`Click to jump to this point`}
            >
              <div style={styles.entryIcon}>
                <SNIcon name={getCategoryIcon(entry.category) as any} size="sm" />
              </div>
              <div style={styles.entryContent}>
                <div style={styles.entryDescription}>{entry.description}</div>
                <div style={styles.entryTime}>{formatTime(entry.timestamp)}</div>
              </div>
              {entry.isCurrent && <div style={styles.entryIndicator} />}
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <span>
          {historyEntries.length} action{historyEntries.length !== 1 ? 's' : ''}
        </span>
        <span>
          {redoStack.length > 0 && `${redoStack.length} to redo`}
        </span>
      </div>
    </div>
  );
};

export default HistoryPanel;

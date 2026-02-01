/**
 * StickerNest Widget Lab - Keyboard Shortcuts Panel
 *
 * A modal/panel that displays all available keyboard shortcuts
 * organized by category for the Widget Lab interface.
 */

import React from 'react';
import { SNIcon, IconName } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';

// =============================================================================
// TYPES
// =============================================================================

export interface KeyboardShortcutsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  description: string;
}

interface ShortcutCategory {
  id: string;
  label: string;
  icon: IconName;
  color: string;
  shortcuts: ShortcutItem[];
}

// =============================================================================
// SHORTCUT DATA
// =============================================================================

const SHORTCUT_CATEGORIES: ShortcutCategory[] = [
  {
    id: 'general',
    label: 'General',
    icon: 'settings',
    color: '#3B82F6',
    shortcuts: [
      { keys: ['Cmd', 'Z'], description: 'Undo' },
      { keys: ['Cmd', 'Shift', 'Z'], description: 'Redo' },
    ],
  },
  {
    id: 'selection',
    label: 'Selection',
    icon: 'target',
    color: '#8B5CF6',
    shortcuts: [
      { keys: ['Cmd', 'A'], description: 'Select All' },
      { keys: ['Escape'], description: 'Deselect' },
    ],
  },
  {
    id: 'clipboard',
    label: 'Clipboard',
    icon: 'copy',
    color: '#10B981',
    shortcuts: [
      { keys: ['Cmd', 'C'], description: 'Copy' },
      { keys: ['Cmd', 'V'], description: 'Paste' },
      { keys: ['Cmd', 'X'], description: 'Cut' },
    ],
  },
  {
    id: 'view',
    label: 'View',
    icon: 'eye',
    color: '#F59E0B',
    shortcuts: [
      { keys: ['D'], description: 'Toggle Debug' },
      { keys: ['3'], description: 'Toggle 3D Preview' },
    ],
  },
  {
    id: 'nodes',
    label: 'Nodes',
    icon: 'workflow',
    color: '#EC4899',
    shortcuts: [
      { keys: ['Backspace'], description: 'Delete Selected' },
      { keys: ['Delete'], description: 'Delete Selected' },
      { keys: ['N'], description: 'Add Planned Node' },
    ],
  },
];

// =============================================================================
// STYLES
// =============================================================================

const styles = {
  overlay: {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.6)',
    backdropFilter: 'blur(4px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
  },
  panel: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '80vh',
    background: theme.bg.secondary,
    borderRadius: 12,
    border: `1px solid ${theme.border}`,
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.4)',
    display: 'flex',
    flexDirection: 'column' as const,
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px',
    borderBottom: `1px solid ${theme.border}`,
    background: theme.bg.primary,
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 36,
    borderRadius: 8,
    background: 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
  },
  closeButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    padding: 0,
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    color: theme.text.tertiary,
    cursor: 'pointer',
    transition: 'all 0.15s',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '16px 20px',
  },
  category: {
    marginBottom: 20,
  },
  categoryHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottom: `1px solid ${theme.border}`,
  },
  categoryIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  shortcutRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 0',
  },
  shortcutDescription: {
    fontSize: 13,
    color: theme.text.primary,
  },
  keysContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  keyBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 24,
    height: 24,
    padding: '0 8px',
    background: theme.bg.tertiary,
    border: `1px solid ${theme.border}`,
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 600,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    color: theme.text.secondary,
    boxShadow: '0 1px 2px rgba(0, 0, 0, 0.2)',
  },
  keyPlus: {
    fontSize: 10,
    color: theme.text.tertiary,
    margin: '0 2px',
  },
  footer: {
    padding: '12px 20px',
    borderTop: `1px solid ${theme.border}`,
    background: theme.bg.primary,
    fontSize: 11,
    color: theme.text.tertiary,
    textAlign: 'center' as const,
  },
};

// =============================================================================
// COMPONENT
// =============================================================================

export const KeyboardShortcutsPanel: React.FC<KeyboardShortcutsPanelProps> = ({
  isOpen,
  onClose,
}) => {
  if (!isOpen) {
    return null;
  }

  const handleOverlayClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      style={styles.overlay}
      onClick={handleOverlayClick}
      onKeyDown={handleKeyDown}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-shortcuts-title"
    >
      <div style={styles.panel}>
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerTitle}>
            <div style={styles.headerIcon}>
              <SNIcon name="settings" size="sm" style={{ color: '#fff' }} />
            </div>
            <div>
              <div
                id="keyboard-shortcuts-title"
                style={{
                  fontSize: 16,
                  fontWeight: 600,
                  color: theme.text.primary,
                }}
              >
                Keyboard Shortcuts
              </div>
              <div style={{ fontSize: 12, color: theme.text.tertiary }}>
                Quick reference for Widget Lab
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            style={styles.closeButton}
            aria-label="Close keyboard shortcuts panel"
            onMouseEnter={(e) => {
              e.currentTarget.style.background = theme.bg.tertiary;
              e.currentTarget.style.color = theme.text.primary;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = theme.text.tertiary;
            }}
          >
            <SNIcon name="x" size="sm" />
          </button>
        </div>

        {/* Content */}
        <div style={styles.content}>
          {SHORTCUT_CATEGORIES.map((category) => (
            <div key={category.id} style={styles.category}>
              {/* Category Header */}
              <div style={styles.categoryHeader}>
                <div
                  style={{
                    ...styles.categoryIcon,
                    background: `${category.color}20`,
                    color: category.color,
                  }}
                >
                  <SNIcon name={category.icon} size="xs" />
                </div>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: category.color,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                  }}
                >
                  {category.label}
                </span>
              </div>

              {/* Shortcuts */}
              {category.shortcuts.map((shortcut, index) => (
                <div key={index} style={styles.shortcutRow}>
                  <span style={styles.shortcutDescription}>
                    {shortcut.description}
                  </span>
                  <div style={styles.keysContainer}>
                    {shortcut.keys.map((key, keyIndex) => (
                      <React.Fragment key={keyIndex}>
                        {keyIndex > 0 && <span style={styles.keyPlus}>+</span>}
                        <span style={styles.keyBadge}>{formatKey(key)}</span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          Press <span style={styles.keyBadge}>?</span> to toggle this panel
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Format key for display - converts Cmd to platform-appropriate symbol
 */
function formatKey(key: string): string {
  const isMac = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform);

  const keyMap: Record<string, string> = {
    'Cmd': isMac ? '\u2318' : 'Ctrl',
    'Ctrl': isMac ? '\u2303' : 'Ctrl',
    'Alt': isMac ? '\u2325' : 'Alt',
    'Shift': isMac ? '\u21E7' : 'Shift',
    'Escape': 'Esc',
    'Backspace': '\u232B',
    'Delete': 'Del',
  };

  return keyMap[key] || key;
}

export default KeyboardShortcutsPanel;

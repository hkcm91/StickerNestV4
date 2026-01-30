/**
 * Undo/Redo Controls Component
 * Toolbar with undo/redo buttons and history dropdown
 *
 * Features:
 * - Undo button (Ctrl+Z)
 * - Redo button (Ctrl+Y / Ctrl+Shift+Z)
 * - History dropdown showing recent actions
 * - Visual indication of history depth
 * - Keyboard shortcut hints
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { theme } from '../theme';

export interface UndoRedoControlsProps {
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Undo callback */
  onUndo: () => void;
  /** Redo callback */
  onRedo: () => void;
  /** Number of undo steps available */
  undoCount: number;
  /** Number of redo steps available */
  redoCount: number;
  /** Recent action descriptions for dropdown */
  recentActions?: string[];
  /** Last action description */
  lastAction?: string | null;
  /** Whether there are unsaved changes */
  hasChanges?: boolean;
  /** Clear history callback */
  onClearHistory?: () => void;
  /** Compact mode (smaller buttons) */
  compact?: boolean;
  /** Custom className */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
}

/** Button styles */
const buttonBase: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: 'none',
  borderRadius: '4px',
  cursor: 'pointer',
  transition: 'all 0.15s ease',
  fontFamily: 'inherit',
};

const iconButtonStyle = (enabled: boolean, compact: boolean): React.CSSProperties => ({
  ...buttonBase,
  width: compact ? '28px' : '32px',
  height: compact ? '28px' : '32px',
  background: enabled ? theme.bg.tertiary : theme.bg.secondary,
  color: enabled ? theme.text.primary : theme.text.tertiary,
  cursor: enabled ? 'pointer' : 'not-allowed',
  opacity: enabled ? 1 : 0.5,
});

/** Undo Icon */
const UndoIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 7v6h6" />
    <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
  </svg>
);

/** Redo Icon */
const RedoIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 7v6h-6" />
    <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
  </svg>
);

/** History Icon */
const HistoryIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
);

/** Chevron Icon */
const ChevronIcon: React.FC<{ size?: number; direction?: 'up' | 'down' }> = ({
  size = 12,
  direction = 'down',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    style={{
      transform: direction === 'up' ? 'rotate(180deg)' : undefined,
      transition: 'transform 0.15s ease',
    }}
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

/**
 * Undo/Redo Controls component
 *
 * @example
 * ```tsx
 * <UndoRedoControls
 *   canUndo={canUndo}
 *   canRedo={canRedo}
 *   onUndo={undo}
 *   onRedo={redo}
 *   undoCount={history.past}
 *   redoCount={history.future}
 *   recentActions={history.recentActions}
 *   hasChanges={hasChanges}
 * />
 * ```
 */
export const UndoRedoControls: React.FC<UndoRedoControlsProps> = ({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  undoCount,
  redoCount,
  recentActions = [],
  lastAction = null,
  hasChanges = false,
  onClearHistory,
  compact = false,
  className,
  style,
}) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleUndo = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (canUndo) onUndo();
    },
    [canUndo, onUndo]
  );

  const handleRedo = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (canRedo) onRedo();
    },
    [canRedo, onRedo]
  );

  const toggleDropdown = useCallback(() => {
    setShowDropdown(prev => !prev);
  }, []);

  const totalHistory = undoCount + redoCount;
  const hasHistory = totalHistory > 0;

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: compact ? '4px' : '6px',
        ...style,
      }}
    >
      {/* Undo Button */}
      <button
        onClick={handleUndo}
        disabled={!canUndo}
        title={`Undo${canUndo ? ` (${undoCount})` : ''} - Ctrl+Z`}
        style={iconButtonStyle(canUndo, compact)}
        onMouseEnter={e => {
          if (canUndo) {
            (e.target as HTMLButtonElement).style.background = theme.accentMuted;
          }
        }}
        onMouseLeave={e => {
          (e.target as HTMLButtonElement).style.background = canUndo
            ? theme.bg.tertiary
            : theme.bg.secondary;
        }}
      >
        <UndoIcon size={compact ? 14 : 16} />
      </button>

      {/* Redo Button */}
      <button
        onClick={handleRedo}
        disabled={!canRedo}
        title={`Redo${canRedo ? ` (${redoCount})` : ''} - Ctrl+Y`}
        style={iconButtonStyle(canRedo, compact)}
        onMouseEnter={e => {
          if (canRedo) {
            (e.target as HTMLButtonElement).style.background = theme.accentMuted;
          }
        }}
        onMouseLeave={e => {
          (e.target as HTMLButtonElement).style.background = canRedo
            ? theme.bg.tertiary
            : theme.bg.secondary;
        }}
      >
        <RedoIcon size={compact ? 14 : 16} />
      </button>

      {/* History Dropdown Toggle */}
      <div style={{ position: 'relative' }}>
        <button
          onClick={toggleDropdown}
          disabled={!hasHistory && recentActions.length === 0}
          title="History"
          style={{
            ...iconButtonStyle(hasHistory || recentActions.length > 0, compact),
            width: 'auto',
            padding: compact ? '4px 8px' : '6px 10px',
            gap: '4px',
          }}
          onMouseEnter={e => {
            if (hasHistory || recentActions.length > 0) {
              (e.target as HTMLButtonElement).style.background = theme.accentMuted;
            }
          }}
          onMouseLeave={e => {
            (e.target as HTMLButtonElement).style.background =
              hasHistory || recentActions.length > 0
                ? theme.bg.tertiary
                : theme.bg.secondary;
          }}
        >
          <HistoryIcon size={compact ? 12 : 14} />
          {!compact && (
            <span style={{ fontSize: '11px', marginLeft: '2px' }}>
              {totalHistory > 0 ? totalHistory : '-'}
            </span>
          )}
          <ChevronIcon size={10} direction={showDropdown ? 'up' : 'down'} />
        </button>

        {/* Dropdown */}
        {showDropdown && (
          <div
            ref={dropdownRef}
            style={{
              position: 'absolute',
              top: '100%',
              right: 0,
              marginTop: '4px',
              minWidth: '200px',
              maxWidth: '280px',
              background: theme.bg.secondary,
              border: `1px solid ${theme.border}`,
              borderRadius: '6px',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
              zIndex: 1000,
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '10px 12px',
                borderBottom: `1px solid ${theme.border}`,
                background: theme.bg.tertiary,
              }}
            >
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  color: theme.text.secondary,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                Edit History
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: '12px',
                  marginTop: '6px',
                  fontSize: '10px',
                  color: theme.text.tertiary,
                }}
              >
                <span>
                  Undo: <strong style={{ color: theme.text.secondary }}>{undoCount}</strong>
                </span>
                <span>
                  Redo: <strong style={{ color: theme.text.secondary }}>{redoCount}</strong>
                </span>
              </div>
            </div>

            {/* History Progress Bar */}
            {totalHistory > 0 && (
              <div
                style={{
                  padding: '8px 12px',
                  borderBottom: `1px solid ${theme.border}`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      height: '4px',
                      background: theme.bg.tertiary,
                      borderRadius: '2px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${(undoCount / totalHistory) * 100}%`,
                        height: '100%',
                        background: theme.accent,
                        borderRadius: '2px',
                        transition: 'width 0.2s ease',
                      }}
                    />
                  </div>
                  <span
                    style={{
                      fontSize: '10px',
                      color: theme.text.tertiary,
                      minWidth: '24px',
                    }}
                  >
                    {undoCount}/{totalHistory}
                  </span>
                </div>
              </div>
            )}

            {/* Recent Actions */}
            {recentActions.length > 0 && (
              <div style={{ maxHeight: '160px', overflowY: 'auto' }}>
                <div
                  style={{
                    padding: '6px 12px',
                    fontSize: '10px',
                    color: theme.text.tertiary,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                  }}
                >
                  Recent Actions
                </div>
                {recentActions.map((action, index) => (
                  <div
                    key={index}
                    style={{
                      padding: '8px 12px',
                      fontSize: '12px',
                      color: index === 0 ? theme.text.primary : theme.text.secondary,
                      background: index === 0 ? theme.accentMuted : 'transparent',
                      borderBottom:
                        index < recentActions.length - 1
                          ? `1px solid ${theme.border}`
                          : 'none',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    {index === 0 && (
                      <span
                        style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          background: theme.accent,
                        }}
                      />
                    )}
                    <span style={{ opacity: index === 0 ? 1 : 0.8 - index * 0.15 }}>
                      {action}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* No History State */}
            {recentActions.length === 0 && totalHistory === 0 && (
              <div
                style={{
                  padding: '20px 12px',
                  textAlign: 'center',
                  color: theme.text.tertiary,
                  fontSize: '12px',
                }}
              >
                No edit history yet
              </div>
            )}

            {/* Footer with Clear Button */}
            {onClearHistory && (undoCount > 0 || redoCount > 0) && (
              <div
                style={{
                  padding: '8px 12px',
                  borderTop: `1px solid ${theme.border}`,
                  background: theme.bg.tertiary,
                }}
              >
                <button
                  onClick={() => {
                    onClearHistory();
                    setShowDropdown(false);
                  }}
                  style={{
                    width: '100%',
                    padding: '6px 10px',
                    background: 'transparent',
                    border: `1px solid ${theme.border}`,
                    borderRadius: '4px',
                    color: theme.text.secondary,
                    fontSize: '11px',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={e => {
                    (e.target as HTMLButtonElement).style.background =
                      theme.bg.secondary;
                    (e.target as HTMLButtonElement).style.color = theme.text.primary;
                  }}
                  onMouseLeave={e => {
                    (e.target as HTMLButtonElement).style.background = 'transparent';
                    (e.target as HTMLButtonElement).style.color = theme.text.secondary;
                  }}
                >
                  Clear History
                </button>
              </div>
            )}

            {/* Keyboard Shortcuts Help */}
            <div
              style={{
                padding: '8px 12px',
                borderTop: `1px solid ${theme.border}`,
                fontSize: '10px',
                color: theme.text.tertiary,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>
                <kbd
                  style={{
                    padding: '2px 4px',
                    background: theme.bg.tertiary,
                    borderRadius: '2px',
                    fontSize: '9px',
                  }}
                >
                  Ctrl+Z
                </kbd>{' '}
                Undo
              </span>
              <span>
                <kbd
                  style={{
                    padding: '2px 4px',
                    background: theme.bg.tertiary,
                    borderRadius: '2px',
                    fontSize: '9px',
                  }}
                >
                  Ctrl+Y
                </kbd>{' '}
                Redo
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Unsaved Changes Indicator */}
      {hasChanges && (
        <div
          title="Unsaved changes"
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: theme.warning,
            marginLeft: '4px',
          }}
        />
      )}
    </div>
  );
};

export default UndoRedoControls;

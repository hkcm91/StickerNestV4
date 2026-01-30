/**
 * StickerNest - DebugDropdownMenu
 * Context menu showing connection issues for a widget
 */

import React, { useCallback, useEffect, useRef } from 'react';
import { DebugIssueItem } from './DebugIssueItem';
import { useDebugMenu } from './useDebugMenu';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';

export interface DebugDropdownMenuProps {
  /** Widget ID to show debug info for */
  widgetId: string;
  /** Whether the menu is open (controlled) */
  isOpen?: boolean;
  /** Menu position */
  position?: { x: number; y: number };
  /** Called when menu should close */
  onClose?: () => void;
  /** Called when a port should be highlighted */
  onHighlightPort?: (portId: string) => void;
}

export const DebugDropdownMenu: React.FC<DebugDropdownMenuProps> = ({
  widgetId,
  isOpen: controlledIsOpen,
  position: controlledPosition,
  onClose,
  onHighlightPort,
}) => {
  const {
    isOpen: internalIsOpen,
    position: internalPosition,
    issues,
    closeMenu,
    clearAllIssues,
    copyDebugInfo,
    highlightPort,
    issueCounts,
  } = useDebugMenu(widgetId);

  // Use controlled or internal state
  const isOpen = controlledIsOpen ?? internalIsOpen;
  const position = controlledPosition ?? internalPosition;

  // Ref for the menu container (for click outside detection and focus management)
  const menuRef = useRef<HTMLDivElement>(null);

  const handleClose = useCallback(() => {
    closeMenu();
    onClose?.();
  }, [closeMenu, onClose]);

  const handleHighlightPort = (portId: string) => {
    highlightPort(portId);
    onHighlightPort?.(portId);
  };

  // ESC key handling
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleClose]);

  // Click outside handling
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        handleClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, handleClose]);

  // Focus management - focus the menu when it opens
  useEffect(() => {
    if (isOpen && menuRef.current) {
      menuRef.current.focus();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const menuStyle: React.CSSProperties = {
    position: 'fixed',
    left: position.x,
    top: position.y,
    width: 320,
    maxHeight: 400,
    background: 'rgba(20, 20, 30, 0.95)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    backdropFilter: 'blur(12px)',
    overflow: 'hidden',
    zIndex: 10000,
    display: 'flex',
    flexDirection: 'column',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const titleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.9)',
  };

  const badgeGroupStyle: React.CSSProperties = {
    display: 'flex',
    gap: 6,
  };

  const badgeStyle = (color: string): React.CSSProperties => ({
    padding: '2px 6px',
    borderRadius: 4,
    fontSize: 10,
    fontWeight: 600,
    background: `${color}20`,
    color,
  });

  const contentStyle: React.CSSProperties = {
    flex: 1,
    overflowY: 'auto',
    maxHeight: 280,
  };

  const emptyStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    color: 'rgba(255, 255, 255, 0.5)',
    textAlign: 'center',
  };

  const footerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 12px',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    background: 'rgba(0, 0, 0, 0.2)',
  };

  return (
    <div
      ref={menuRef}
      style={menuStyle}
      role="menu"
      aria-label="Debug information menu"
      tabIndex={-1}
    >
      {/* Header */}
      <div style={headerStyle}>
        <div style={titleStyle}>
          <SNIcon name="bug" size={14} />
          <span>Debug Info</span>
        </div>
        <div style={badgeGroupStyle}>
          {issueCounts.error > 0 && (
            <span style={badgeStyle('#ef4444')}>{issueCounts.error} errors</span>
          )}
          {issueCounts.warning > 0 && (
            <span style={badgeStyle('#f59e0b')}>{issueCounts.warning} warnings</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close debug menu"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'rgba(255, 255, 255, 0.5)',
            cursor: 'pointer',
            padding: 4,
          }}
        >
          <SNIcon name="x" size={14} />
        </button>
      </div>

      {/* Content */}
      <div style={contentStyle}>
        {issues.length === 0 ? (
          <div style={emptyStyle}>
            <SNIcon name="checkCircle" size={24} style={{ color: '#22c55e', marginBottom: 8 }} />
            <div style={{ fontSize: 13, fontWeight: 500 }}>No issues detected</div>
            <div style={{ fontSize: 11, marginTop: 4 }}>
              This widget has no connection problems
            </div>
          </div>
        ) : (
          issues.map((issue, index) => (
            <DebugIssueItem
              key={`${issue.code}-${issue.portId || index}`}
              issue={issue}
              onHighlightPort={handleHighlightPort}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <div style={footerStyle}>
        <SNButton
          size="sm"
          variant="ghost"
          leftIcon="copy"
          onClick={copyDebugInfo}
        >
          Copy Debug Info
        </SNButton>
        {issues.length > 0 && (
          <SNButton
            size="sm"
            variant="ghost"
            leftIcon="trash"
            onClick={clearAllIssues}
          >
            Clear All
          </SNButton>
        )}
      </div>
    </div>
  );
};

export default DebugDropdownMenu;

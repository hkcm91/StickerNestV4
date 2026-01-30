/**
 * StickerNest - useDebugMenu Hook
 * Manages debug dropdown menu state and handlers
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { useWidgetConnectionStatus, useDebugService } from '../../hooks/useWidgetDebug';
import type { ConnectionIssue } from '../../types/connectionStatus';

export interface DebugMenuPosition {
  x: number;
  y: number;
}

export interface UseDebugMenuReturn {
  /** Whether the menu is open */
  isOpen: boolean;
  /** Menu position */
  position: DebugMenuPosition;
  /** Connection issues for the widget */
  issues: ConnectionIssue[];
  /** Open the menu at a position */
  openMenu: (position: DebugMenuPosition) => void;
  /** Close the menu */
  closeMenu: () => void;
  /** Toggle menu state */
  toggleMenu: (position?: DebugMenuPosition) => void;
  /** Clear all issues for the widget */
  clearAllIssues: () => void;
  /** Copy debug info to clipboard */
  copyDebugInfo: () => Promise<void>;
  /** Highlight a specific port */
  highlightPort: (portId: string) => void;
  /** Whether there are any issues */
  hasIssues: boolean;
  /** Count of issues by severity */
  issueCounts: {
    error: number;
    warning: number;
    info: number;
  };
}

export function useDebugMenu(widgetId: string): UseDebugMenuReturn {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<DebugMenuPosition>({ x: 0, y: 0 });
  const menuRef = useRef<HTMLDivElement>(null);

  // Get connection status and issues
  const { issues } = useWidgetConnectionStatus(widgetId);
  const debugService = useDebugService();

  // Calculate issue counts
  const issueCounts = {
    error: issues.filter(i => i.severity === 'error').length,
    warning: issues.filter(i => i.severity === 'warning').length,
    info: issues.filter(i => i.severity === 'info').length,
  };

  const hasIssues = issues.length > 0;

  // Open menu at position
  const openMenu = useCallback((pos: DebugMenuPosition) => {
    // Ensure menu stays in viewport
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const menuWidth = 320;
    const menuHeight = 400;

    const adjustedX = Math.min(pos.x, viewportWidth - menuWidth - 16);
    const adjustedY = Math.min(pos.y, viewportHeight - menuHeight - 16);

    setPosition({
      x: Math.max(16, adjustedX),
      y: Math.max(16, adjustedY),
    });
    setIsOpen(true);
  }, []);

  // Close menu
  const closeMenu = useCallback(() => {
    setIsOpen(false);
  }, []);

  // Toggle menu
  const toggleMenu = useCallback((pos?: DebugMenuPosition) => {
    if (isOpen) {
      closeMenu();
    } else if (pos) {
      openMenu(pos);
    }
  }, [isOpen, openMenu, closeMenu]);

  // Clear all issues
  const clearAllIssues = useCallback(() => {
    if (debugService) {
      debugService.clearIssues(widgetId);
    }
  }, [debugService, widgetId]);

  // Copy debug info to clipboard
  const copyDebugInfo = useCallback(async () => {
    const debugInfo = {
      widgetId,
      timestamp: new Date().toISOString(),
      issues: issues.map(issue => ({
        code: issue.code,
        message: issue.message,
        severity: issue.severity,
        portId: issue.portId,
        suggestion: issue.suggestion,
      })),
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(debugInfo, null, 2));
    } catch (err) {
      console.error('Failed to copy debug info:', err);
    }
  }, [widgetId, issues]);

  // Highlight a specific port
  const highlightPort = useCallback((portId: string) => {
    // Emit event to highlight the port in the canvas
    const event = new CustomEvent('sn:highlight-port', {
      detail: { widgetId, portId },
    });
    window.dispatchEvent(event);
  }, [widgetId]);

  // Close menu when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeMenu();
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMenu();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, closeMenu]);

  return {
    isOpen,
    position,
    issues,
    openMenu,
    closeMenu,
    toggleMenu,
    clearAllIssues,
    copyDebugInfo,
    highlightPort,
    hasIssues,
    issueCounts,
  };
}

export default useDebugMenu;

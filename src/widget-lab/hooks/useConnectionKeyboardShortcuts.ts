/**
 * StickerNest - Connection Keyboard Shortcuts Hook
 *
 * Provides keyboard shortcuts for connection management:
 * - Delete/Backspace: Delete selected connection
 * - E: Toggle enabled/disabled
 * - Escape: Deselect connection
 */

import { useEffect, useCallback } from 'react';

export interface UseConnectionKeyboardShortcutsOptions {
  /** Currently selected connection ID */
  selectedConnectionId: string | null;
  /** Callback to delete a connection */
  onDeleteConnection?: (connectionId: string) => void;
  /** Callback to toggle connection enabled state */
  onToggleConnectionEnabled?: (connectionId: string) => void;
  /** Callback to deselect connection */
  onDeselectConnection?: () => void;
  /** Whether shortcuts are enabled */
  enabled?: boolean;
}

export function useConnectionKeyboardShortcuts({
  selectedConnectionId,
  onDeleteConnection,
  onToggleConnectionEnabled,
  onDeselectConnection,
  enabled = true,
}: UseConnectionKeyboardShortcutsOptions) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't handle if disabled or no connection selected
    if (!enabled || !selectedConnectionId) return;

    // Ignore if user is typing in an input
    const target = e.target as HTMLElement;
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable
    ) {
      return;
    }

    switch (e.key) {
      case 'Delete':
      case 'Backspace':
        e.preventDefault();
        onDeleteConnection?.(selectedConnectionId);
        break;

      case 'e':
      case 'E':
        // Only if not meta/ctrl key pressed (avoid conflicts with other shortcuts)
        if (!e.metaKey && !e.ctrlKey) {
          e.preventDefault();
          onToggleConnectionEnabled?.(selectedConnectionId);
        }
        break;

      case 'Escape':
        e.preventDefault();
        onDeselectConnection?.();
        break;
    }
  }, [enabled, selectedConnectionId, onDeleteConnection, onToggleConnectionEnabled, onDeselectConnection]);

  useEffect(() => {
    if (!enabled) return;

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [enabled, handleKeyDown]);

  return {
    /** Description of active shortcuts for UI display */
    shortcuts: [
      { key: 'Delete/Backspace', description: 'Delete selected connection' },
      { key: 'E', description: 'Toggle connection enabled/disabled' },
      { key: 'Escape', description: 'Deselect connection' },
    ],
  };
}

export default useConnectionKeyboardShortcuts;

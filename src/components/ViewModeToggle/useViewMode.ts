/**
 * StickerNest v3 - useViewMode Hook
 *
 * Manages the hierarchy view mode preference (tree vs graph view).
 * Syncs with localStorage for persistence across sessions.
 *
 * @module ViewModeToggle/useViewMode
 */

import { useState, useCallback, useEffect } from 'react';

// ============================================
// Types
// ============================================

export type ViewMode = 'tree' | 'graph';

export interface UseViewModeReturn {
  /** Current view mode */
  mode: ViewMode;
  /** Set the view mode directly */
  setMode: (mode: ViewMode) => void;
  /** Toggle between tree and graph modes */
  toggle: () => void;
  /** Check if current mode is tree */
  isTree: boolean;
  /** Check if current mode is graph */
  isGraph: boolean;
}

// ============================================
// Constants
// ============================================

const STORAGE_KEY = 'sn:hierarchy-view-mode';
const DEFAULT_MODE: ViewMode = 'tree';

// ============================================
// Helpers
// ============================================

function getStoredMode(): ViewMode {
  if (typeof window === 'undefined') return DEFAULT_MODE;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'tree' || stored === 'graph') {
      return stored;
    }
  } catch (e) {
    console.warn('[useViewMode] Failed to read from localStorage:', e);
  }
  return DEFAULT_MODE;
}

function setStoredMode(mode: ViewMode): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch (e) {
    console.warn('[useViewMode] Failed to write to localStorage:', e);
  }
}

// ============================================
// Hook
// ============================================

export function useViewMode(): UseViewModeReturn {
  const [mode, setModeState] = useState<ViewMode>(getStoredMode);

  useEffect(() => {
    const stored = getStoredMode();
    if (stored !== mode) {
      setModeState(stored);
    }
  }, []);

  const setMode = useCallback((newMode: ViewMode) => {
    setModeState(newMode);
    setStoredMode(newMode);
  }, []);

  const toggle = useCallback(() => {
    setModeState((current) => {
      const next = current === 'tree' ? 'graph' : 'tree';
      setStoredMode(next);
      return next;
    });
  }, []);

  return {
    mode,
    setMode,
    toggle,
    isTree: mode === 'tree',
    isGraph: mode === 'graph',
  };
}

export default useViewMode;

/**
 * StickerNest v2 - useAutosave Hook
 *
 * Provides debounced autosave functionality for canvas changes.
 * Tracks save status for UI display.
 */

import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useCanvasStore } from '../state/useCanvasStore';

// =============================================================================
// Types
// =============================================================================

export type AutosaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export interface AutosaveResult {
  success: boolean;
  error?: string;
}

export interface AutosaveOptions {
  /** Debounce delay in milliseconds (default: 2000) */
  debounceMs?: number;
  /** Enable/disable autosave (default: true) */
  enabled?: boolean;
  /** Time to show "saved" status before returning to idle (default: 3000) */
  savedDisplayMs?: number;
}

export interface UseAutosaveReturn {
  /** Current autosave status */
  status: AutosaveStatus;
  /** Error message if status is 'error' */
  error: string | null;
  /** Timestamp of last successful save */
  lastSaved: number;
  /** Force an immediate save */
  saveNow: () => Promise<void>;
  /** Reset the status to idle */
  resetStatus: () => void;
}

// =============================================================================
// Hook Implementation
// =============================================================================

export function useAutosave(
  saveFunction: () => Promise<AutosaveResult>,
  options: AutosaveOptions = {}
): UseAutosaveReturn {
  const {
    debounceMs = 2000,
    enabled = true,
    savedDisplayMs = 3000,
  } = options;

  // State
  const [status, setStatus] = useState<AutosaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<number>(0);

  // Refs
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const savedTimeoutRef = useRef<ReturnType<typeof setTimeout>>();
  const saveFunctionRef = useRef(saveFunction);
  const isMountedRef = useRef(true);

  // Keep saveFunction ref updated
  saveFunctionRef.current = saveFunction;

  // Subscribe to widget changes - get the hash/version of widgets
  const widgets = useCanvasStore((s) => s.widgets);

  // Create a simple change fingerprint to detect modifications
  const changeFingerprint = useMemo(() => {
    const widgetIds = widgets ? Array.from(widgets.keys()).sort().join(',') : '';
    const widgetStates = widgets
      ? Array.from(widgets.values()).map(w => `${w.id}:${w.position?.x}:${w.position?.y}:${w.width}:${w.height}`).join('|')
      : '';
    return `${widgetIds}::${widgetStates}`;
  }, [widgets]);

  // Track previous fingerprint
  const prevFingerprintRef = useRef<string>(changeFingerprint);
  const isInitialMount = useRef(true);

  // Execute save
  const executeSave = useCallback(async () => {
    if (!isMountedRef.current) return;

    setStatus('saving');
    setError(null);

    try {
      const result = await saveFunctionRef.current();

      if (!isMountedRef.current) return;

      if (result.success) {
        setStatus('saved');
        setLastSaved(Date.now());
        setError(null);

        // Reset to idle after display time
        savedTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            setStatus('idle');
          }
        }, savedDisplayMs);
      } else {
        setStatus('error');
        setError(result.error || 'Save failed');
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  }, [savedDisplayMs]);

  // Force immediate save
  const saveNow = useCallback(async () => {
    // Clear pending debounce
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    await executeSave();
  }, [executeSave]);

  // Reset status
  const resetStatus = useCallback(() => {
    setStatus('idle');
    setError(null);
  }, []);

  // Watch for changes and debounce save
  useEffect(() => {
    // Skip initial mount
    if (isInitialMount.current) {
      isInitialMount.current = false;
      prevFingerprintRef.current = changeFingerprint;
      return;
    }

    // Skip if disabled
    if (!enabled) return;

    // Skip if no change
    if (changeFingerprint === prevFingerprintRef.current) return;

    // Update previous fingerprint
    prevFingerprintRef.current = changeFingerprint;

    // Set pending status
    setStatus('pending');

    // Clear existing timeout
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    // Schedule debounced save
    timeoutRef.current = setTimeout(() => {
      executeSave();
    }, debounceMs);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [changeFingerprint, enabled, debounceMs, executeSave]);

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (savedTimeoutRef.current) {
        clearTimeout(savedTimeoutRef.current);
      }
    };
  }, []);

  return {
    status,
    error,
    lastSaved,
    saveNow,
    resetStatus,
  };
}

export default useAutosave;

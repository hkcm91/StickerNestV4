/**
 * StickerNest v2 - History Tracking Hook
 *
 * Initializes the unified history tracking system.
 * Should be called once at the app/canvas level to enable
 * automatic tracking of all state changes for undo/redo.
 */

import { useEffect, useRef } from 'react';
import { startChangeTracking, stopChangeTracking } from '../history/middleware/trackChanges';

export interface UseHistoryTrackingOptions {
  /** Whether tracking is enabled */
  enabled?: boolean;
}

/**
 * Hook to initialize history tracking for undo/redo.
 *
 * Usage:
 * ```tsx
 * function CanvasApp() {
 *   useHistoryTracking({ enabled: true });
 *   return <Canvas />;
 * }
 * ```
 */
export function useHistoryTracking(options: UseHistoryTrackingOptions = {}) {
  const { enabled = true } = options;
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (enabled) {
      // Start tracking and store cleanup function
      cleanupRef.current = startChangeTracking();

      return () => {
        cleanupRef.current?.();
        cleanupRef.current = null;
      };
    } else {
      // Stop tracking if it was running
      stopChangeTracking();
      cleanupRef.current = null;
    }
  }, [enabled]);
}

export default useHistoryTracking;

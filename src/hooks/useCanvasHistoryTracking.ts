/**
 * Hook to start canvas history tracking while a canvas is mounted.
 */

import { useEffect } from 'react';
import { startCanvasHistoryTracking } from '../state/useCanvasHistoryStore';

export const useCanvasHistoryTracking = (enabled: boolean = true) => {
  useEffect(() => {
    if (!enabled) return;
    return startCanvasHistoryTracking();
  }, [enabled]);
};

export default useCanvasHistoryTracking;

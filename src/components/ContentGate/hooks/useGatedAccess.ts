/**
 * StickerNest v2 - Gated Access Hook
 *
 * Manages gated content access state including preview timers and unlock flow.
 *
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { ContentGate, GateProduct } from './useContentGate';

// =============================================================================
// Types
// =============================================================================

export interface GatedAccessState {
  /** Whether the user has unlocked access */
  isUnlocked: boolean;
  /** Whether a timed preview is active */
  isPreviewActive: boolean;
  /** Seconds remaining in preview */
  previewTimeRemaining: number;
  /** Whether preview has expired */
  previewExpired: boolean;
  /** Whether unlock modal is open */
  isUnlockModalOpen: boolean;
  /** Current access status */
  accessStatus: 'loading' | 'unlocked' | 'locked' | 'previewing' | 'expired';
}

export interface GatedAccessActions {
  /** Start the preview timer */
  startPreview: () => void;
  /** Stop the preview timer */
  stopPreview: () => void;
  /** Open the unlock modal */
  openUnlockModal: () => void;
  /** Close the unlock modal */
  closeUnlockModal: () => void;
  /** Handle successful unlock (e.g., after purchase) */
  handleUnlock: () => void;
  /** Reset state */
  reset: () => void;
}

// =============================================================================
// Hook
// =============================================================================

export function useGatedAccess(
  gate: ContentGate | null,
  hasAccess: boolean,
  onPurchaseClick?: (product: GateProduct) => void,
  product?: GateProduct | null
): [GatedAccessState, GatedAccessActions] {
  const [isUnlocked, setIsUnlocked] = useState(hasAccess);
  const [isPreviewActive, setIsPreviewActive] = useState(false);
  const [previewTimeRemaining, setPreviewTimeRemaining] = useState(0);
  const [previewExpired, setPreviewExpired] = useState(false);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const previewDuration = gate?.previewDuration || 0;

  // Sync with hasAccess prop
  useEffect(() => {
    setIsUnlocked(hasAccess);
    if (hasAccess) {
      setPreviewExpired(false);
      setIsPreviewActive(false);
    }
  }, [hasAccess]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const startPreview = useCallback(() => {
    if (previewDuration <= 0 || isUnlocked || previewExpired) {
      return;
    }

    setIsPreviewActive(true);
    setPreviewTimeRemaining(previewDuration);

    // Clear any existing timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    // Start countdown
    timerRef.current = setInterval(() => {
      setPreviewTimeRemaining((prev) => {
        if (prev <= 1) {
          // Preview expired
          if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setIsPreviewActive(false);
          setPreviewExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [previewDuration, isUnlocked, previewExpired]);

  const stopPreview = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsPreviewActive(false);
  }, []);

  const openUnlockModal = useCallback(() => {
    setIsUnlockModalOpen(true);
    stopPreview();
  }, [stopPreview]);

  const closeUnlockModal = useCallback(() => {
    setIsUnlockModalOpen(false);
  }, []);

  const handleUnlock = useCallback(() => {
    setIsUnlocked(true);
    setIsUnlockModalOpen(false);
    setPreviewExpired(false);
    stopPreview();
  }, [stopPreview]);

  const reset = useCallback(() => {
    stopPreview();
    setIsUnlocked(hasAccess);
    setIsPreviewActive(false);
    setPreviewTimeRemaining(0);
    setPreviewExpired(false);
    setIsUnlockModalOpen(false);
  }, [hasAccess, stopPreview]);

  // Determine access status
  let accessStatus: GatedAccessState['accessStatus'];
  if (isUnlocked) {
    accessStatus = 'unlocked';
  } else if (previewExpired) {
    accessStatus = 'expired';
  } else if (isPreviewActive) {
    accessStatus = 'previewing';
  } else {
    accessStatus = 'locked';
  }

  const state: GatedAccessState = {
    isUnlocked,
    isPreviewActive,
    previewTimeRemaining,
    previewExpired,
    isUnlockModalOpen,
    accessStatus,
  };

  const actions: GatedAccessActions = {
    startPreview,
    stopPreview,
    openUnlockModal,
    closeUnlockModal,
    handleUnlock,
    reset,
  };

  return [state, actions];
}

// =============================================================================
// Utility: Format Time
// =============================================================================

export function formatPreviewTime(seconds: number): string {
  if (seconds <= 0) return '0:00';

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;

  if (mins > 0) {
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }
  return `0:${secs.toString().padStart(2, '0')}`;
}

export default useGatedAccess;

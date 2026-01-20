/**
 * StickerNest v2 - Fullscreen Preview Store
 *
 * Manages fullscreen preview settings like background style.
 * Persisted to localStorage so preferences are remembered.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

// ============================================================================
// TYPES
// ============================================================================

export type PreviewBackground = 'black' | 'canvas';

/** Scroll behavior for preview/shared canvas views */
export type PreviewScrollBehavior = 'fixed' | 'scroll';

export interface FullscreenPreviewState {
  /** Background style for fullscreen preview */
  background: PreviewBackground;
  /** Whether canvas can scroll in preview mode or stays fixed */
  scrollBehavior: PreviewScrollBehavior;
}

export interface FullscreenPreviewActions {
  /** Set the background style */
  setBackground: (bg: PreviewBackground) => void;
  /** Toggle between black and theme background */
  toggleBackground: () => void;
  /** Set scroll behavior for preview mode */
  setScrollBehavior: (behavior: PreviewScrollBehavior) => void;
  /** Toggle between fixed and scrollable canvas */
  toggleScrollBehavior: () => void;
}

// ============================================================================
// DEFAULT STATE
// ============================================================================

const DEFAULT_STATE: FullscreenPreviewState = {
  background: 'canvas',
  scrollBehavior: 'fixed',
};

// ============================================================================
// STORE
// ============================================================================

type FullscreenPreviewStore = FullscreenPreviewState & FullscreenPreviewActions;

export const useFullscreenPreviewStore = create<FullscreenPreviewStore>()(
  persist(
    (set) => ({
      // State
      ...DEFAULT_STATE,

      // Actions
      setBackground: (background: PreviewBackground) => set({ background }),

      toggleBackground: () =>
        set((state) => ({
          background: state.background === 'black' ? 'theme' : 'black',
        })),

      setScrollBehavior: (scrollBehavior: PreviewScrollBehavior) =>
        set({ scrollBehavior }),

      toggleScrollBehavior: () =>
        set((state) => ({
          scrollBehavior: state.scrollBehavior === 'fixed' ? 'scroll' : 'fixed',
        })),
    }),
    {
      name: 'stickernest-fullscreen-preview',
      storage: createJSONStorage(() => localStorage),
    }
  )
);

// ============================================================================
// SELECTORS
// ============================================================================

/**
 * Get the current background preference
 */
export function usePreviewBackground(): PreviewBackground {
  return useFullscreenPreviewStore((state) => state.background);
}

/**
 * Check if using canvas background
 */
export function useIsCanvasBackground(): boolean {
  return useFullscreenPreviewStore((state) => state.background === 'canvas');
}

/**
 * Get the current scroll behavior preference
 */
export function usePreviewScrollBehavior(): PreviewScrollBehavior {
  return useFullscreenPreviewStore((state) => state.scrollBehavior);
}

/**
 * Check if preview is in fixed (non-scrollable) mode
 */
export function useIsPreviewFixed(): boolean {
  return useFullscreenPreviewStore((state) => state.scrollBehavior === 'fixed');
}

export default useFullscreenPreviewStore;

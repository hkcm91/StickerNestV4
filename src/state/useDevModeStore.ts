/**
 * StickerNest - Dev Mode Store
 * Manages developer mode state and authentication toggle
 * Persists to localStorage for session continuity
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { DEV_USER_EMAIL, DEV_USER_PROFILE, isDevModeAvailable } from '../modules/auth/AuthProviders';

interface DevModeState {
  // Whether dev mode is currently active
  isDevMode: boolean;

  // Whether to show dev mode toggle in UI
  showDevToggle: boolean;

  // The email used for dev sign-in
  devEmail: string;

  // Timestamp of last dev sign-in
  lastDevSignIn: number | null;

  // Actions
  enableDevMode: () => void;
  disableDevMode: () => void;
  toggleDevMode: () => void;
  setShowDevToggle: (show: boolean) => void;
  signInAsDevUser: () => { success: boolean; profile: typeof DEV_USER_PROFILE | null };
  signOutDevUser: () => void;
}

export const useDevModeStore = create<DevModeState>()(
  persist(
    (set, get) => ({
      isDevMode: false,
      showDevToggle: isDevModeAvailable(),
      devEmail: DEV_USER_EMAIL,
      lastDevSignIn: null,

      enableDevMode: () => {
        if (!isDevModeAvailable()) {
          console.warn('[DevMode] Dev mode is not available in this environment');
          return;
        }
        console.log('[DevMode] Enabling dev mode');
        set({ isDevMode: true });
      },

      disableDevMode: () => {
        console.log('[DevMode] Disabling dev mode');
        set({ isDevMode: false, lastDevSignIn: null });
      },

      toggleDevMode: () => {
        const { isDevMode } = get();
        if (isDevMode) {
          get().disableDevMode();
        } else {
          get().enableDevMode();
        }
      },

      setShowDevToggle: (show: boolean) => {
        set({ showDevToggle: show && isDevModeAvailable() });
      },

      signInAsDevUser: () => {
        if (!isDevModeAvailable()) {
          console.warn('[DevMode] Dev sign-in not available');
          return { success: false, profile: null };
        }

        console.log('[DevMode] Signing in as dev user:', DEV_USER_EMAIL);
        set({
          isDevMode: true,
          lastDevSignIn: Date.now()
        });

        return {
          success: true,
          profile: {
            ...DEV_USER_PROFILE,
            createdAt: new Date().toISOString(),
          }
        };
      },

      signOutDevUser: () => {
        console.log('[DevMode] Signing out dev user');
        set({
          isDevMode: false,
          lastDevSignIn: null
        });
      },
    }),
    {
      name: 'stickernest-dev-mode',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        isDevMode: state.isDevMode,
        showDevToggle: state.showDevToggle,
        lastDevSignIn: state.lastDevSignIn,
      }),
    }
  )
);

// Selector hooks for common patterns
export const useIsDevMode = () => useDevModeStore((s) => s.isDevMode);
export const useShowDevToggle = () => useDevModeStore((s) => s.showDevToggle);
export const useDevModeActions = () => useDevModeStore((s) => ({
  enableDevMode: s.enableDevMode,
  disableDevMode: s.disableDevMode,
  toggleDevMode: s.toggleDevMode,
  signInAsDevUser: s.signInAsDevUser,
  signOutDevUser: s.signOutDevUser,
}));

export default useDevModeStore;

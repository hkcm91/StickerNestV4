/**
 * StickerNest v2 - Spatial Mode Store
 *
 * Manages spatial rendering mode state (desktop/VR/AR).
 * VR and AR are rendering + input modes, not separate applications.
 * All modes share the same core systems - widgets, canvas, scene graph.
 * Mode-specific logic lives in adapters, not forks.
 *
 * Persisted to localStorage so mode preference is remembered.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

// Debug counter for tracking sequence of events
let debugCounter = 0;
const debugLog = (action: string, data: Record<string, unknown>) => {
  debugCounter++;
  const timestamp = Date.now();
  console.log(`[SpatialModeStore #${debugCounter} @${timestamp}] ${action}`, data);
};

// ============================================================================
// TYPES
// ============================================================================

/**
 * Spatial rendering modes:
 * - desktop: Traditional 2D view with optional depth cues
 * - vr: Immersive VR with environment enabled (WebXR immersive-vr)
 * - ar: Immersive AR with real-world passthrough (WebXR immersive-ar)
 */
export type SpatialMode = 'desktop' | 'vr' | 'ar';

/**
 * WebXR session state
 */
export type XRSessionState = 'none' | 'requesting' | 'active' | 'ending' | 'error';

/**
 * XR device capabilities detected
 */
export interface XRCapabilities {
  /** Whether immersive-vr is supported */
  vrSupported: boolean;
  /** Whether immersive-ar is supported */
  arSupported: boolean;
  /** Whether WebXR API is available */
  webXRAvailable: boolean;
  /** Last capability check timestamp */
  lastChecked: number;
}

/**
 * XR reference space types for different experiences
 */
export type XRReferenceSpaceType =
  | 'viewer'        // Head-locked UI, no movement tracking
  | 'local'         // Seated experiences, limited tracking
  | 'local-floor'   // Standing experiences, floor at y=0
  | 'bounded-floor' // Room-scale with guardian boundaries (Meta Quest)
  | 'unbounded';    // Large area tracking without boundaries

/**
 * Room-scale settings for VR/AR
 */
export interface RoomScaleSettings {
  /** Active reference space type */
  referenceSpace: XRReferenceSpaceType;
  /** Whether room boundaries are visible */
  showBoundaries: boolean;
  /** Room scale factor (1.0 = real-world scale) */
  scale: number;
  /** Whether to use Meta Quest room setup data */
  useQuestRoomSetup: boolean;
  /** Whether mesh detection is enabled (for room mapping) */
  meshDetectionEnabled: boolean;
  /** Whether plane detection is enabled (for AR surfaces) */
  planeDetectionEnabled: boolean;
}

/**
 * Interaction mode for VR/AR (similar to 2D canvas edit/view mode)
 * - edit: Full editing capabilities - drag, resize, rotate, select, delete
 * - view: Read-only interaction mode - click behaviors work, but no editing
 */
export type SpatialInteractionMode = 'edit' | 'view';

export interface SpatialModeState {
  /** Active spatial rendering mode */
  activeMode: SpatialMode;
  /** Target mode when requesting XR session */
  targetMode: SpatialMode | null;
  /** Current XR session state */
  sessionState: XRSessionState;
  /** Device XR capabilities */
  capabilities: XRCapabilities;
  /** Error message if session failed */
  errorMessage: string | null;
  /** Whether user prefers reduced motion (accessibility) */
  reducedMotion: boolean;
  /** Whether to show depth cues in desktop mode */
  depthCuesEnabled: boolean;
  /** Room-scale settings */
  roomScale: RoomScaleSettings;
  /** Interaction mode for VR/AR (edit vs view) */
  interactionMode: SpatialInteractionMode;
  /**
   * Passthrough mode (AR simulation in desktop/VR mode)
   * When enabled:
   * - Background becomes transparent (0% opacity)
   * - VR environment (space, floor) is hidden
   * - Useful for testing AR behavior without AR headset
   */
  passthroughEnabled: boolean;
}

export interface SpatialModeActions {
  /** Request to enter a spatial mode (may trigger XR session) */
  requestMode: (mode: SpatialMode) => void;
  /** Set the active mode directly (used by adapters) */
  setActiveMode: (mode: SpatialMode) => void;
  /** Enter preview mode (VR/AR view without active XR session) */
  enterPreviewMode: (mode: 'vr' | 'ar') => void;
  /** Update XR session state */
  setSessionState: (state: XRSessionState) => void;
  /** Set error message */
  setError: (message: string | null) => void;
  /** Update detected XR capabilities */
  setCapabilities: (capabilities: Partial<XRCapabilities>) => void;
  /** Toggle VR mode (desktop <-> vr) */
  toggleVR: () => void;
  /** Toggle AR mode (desktop <-> ar) */
  toggleAR: () => void;
  /** Exit immersive mode and return to desktop */
  exitImmersive: () => void;
  /** Set reduced motion preference */
  setReducedMotion: (enabled: boolean) => void;
  /** Toggle depth cues in desktop mode */
  toggleDepthCues: () => void;
  /** Update room-scale settings */
  setRoomScaleSettings: (settings: Partial<RoomScaleSettings>) => void;
  /** Set reference space type */
  setReferenceSpace: (type: XRReferenceSpaceType) => void;
  /** Set interaction mode (edit/view) for VR/AR */
  setInteractionMode: (mode: SpatialInteractionMode) => void;
  /** Toggle between edit and view mode in VR/AR */
  toggleInteractionMode: () => void;
  /** Toggle passthrough mode (transparent background for AR testing) */
  togglePassthrough: () => void;
  /** Set passthrough mode explicitly */
  setPassthrough: (enabled: boolean) => void;
  /** Atomically activate a VR/AR session (prevents race conditions) */
  activateSession: (mode: 'vr' | 'ar') => void;
  /** Reset to default state */
  reset: () => void;
}

// ============================================================================
// DEFAULT STATE
// ============================================================================

const DEFAULT_CAPABILITIES: XRCapabilities = {
  vrSupported: false,
  arSupported: false,
  webXRAvailable: typeof navigator !== 'undefined' && 'xr' in navigator,
  lastChecked: 0,
};

const DEFAULT_ROOM_SCALE: RoomScaleSettings = {
  referenceSpace: 'local-floor',
  showBoundaries: true,
  scale: 1.0,
  useQuestRoomSetup: true,
  meshDetectionEnabled: true,
  planeDetectionEnabled: true,
};

const DEFAULT_STATE: SpatialModeState = {
  activeMode: 'desktop',
  targetMode: null,
  sessionState: 'none',
  capabilities: DEFAULT_CAPABILITIES,
  errorMessage: null,
  reducedMotion: false,
  depthCuesEnabled: true,
  roomScale: DEFAULT_ROOM_SCALE,
  interactionMode: 'edit', // Default to edit mode for full functionality
  passthroughEnabled: false, // Default to VR-style opaque environment
};

// ============================================================================
// STORE
// ============================================================================

type SpatialModeStore = SpatialModeState & SpatialModeActions;

export const useSpatialModeStore = create<SpatialModeStore>()(
  persist(
    (set, get) => ({
      // State
      ...DEFAULT_STATE,

      // Actions
      requestMode: (mode: SpatialMode) => {
        const { activeMode, capabilities } = get();

        // Already in requested mode
        if (activeMode === mode) return;

        // Desktop mode - need to check for active XR session first
        if (mode === 'desktop') {
          // SAFETY GUARD: Check xrStore before switching to desktop
          try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { xrStore } = require('../components/spatial/xrStore');
            const hasXRSession = !!xrStore.getState().session;
            if (hasXRSession) {
              console.warn('[SpatialModeStore] BLOCKED requestMode(desktop) - XR session still active!');
              return;
            }
          } catch {
            // Continue if we can't check xrStore
          }

          set({
            targetMode: 'desktop',
            activeMode: 'desktop',
            sessionState: 'none',
            errorMessage: null,
          });
          return;
        }

        // Check VR support
        if (mode === 'vr' && !capabilities.vrSupported && capabilities.lastChecked > 0) {
          set({ errorMessage: 'VR not supported on this device' });
          return;
        }

        // Check AR support
        if (mode === 'ar' && !capabilities.arSupported && capabilities.lastChecked > 0) {
          set({ errorMessage: 'AR not supported on this device' });
          return;
        }

        // Request the mode - actual session start is handled by adapter
        set({
          targetMode: mode,
          sessionState: 'requesting',
          errorMessage: null,
        });
      },

      setActiveMode: (mode: SpatialMode) => {
        const prevMode = get().activeMode;
        const currentSessionState = get().sessionState;
        const stack = new Error().stack?.split('\n').slice(1, 5).join('\n  ');
        debugLog('setActiveMode', {
          from: prevMode,
          to: mode,
          currentSessionState,
        });
        console.log('[SpatialModeStore] setActiveMode STACK:\n ', stack);

        // SAFETY GUARD: If trying to switch to desktop mode, ALWAYS verify there's no
        // active XR session. Check xrStore directly - don't trust sessionState since
        // it may have been changed just before this call (race condition).
        if (mode === 'desktop') {
          try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { xrStore } = require('../components/spatial/xrStore');
            const hasXRSession = !!xrStore.getState().session;
            if (hasXRSession) {
              console.warn('[SpatialModeStore] BLOCKED setActiveMode(desktop) - XR session still active!', {
                xrStoreHasSession: hasXRSession,
                prevMode,
                currentSessionState,
              });
              return; // Don't switch to desktop if XR session is still active
            }
          } catch (e) {
            // If we can't check xrStore, proceed with caution
            console.warn('[SpatialModeStore] Could not verify xrStore session state:', e);
          }
        }

        set({
          activeMode: mode,
          targetMode: null,
          sessionState: mode === 'desktop' ? 'none' : 'active',
          errorMessage: null,
        });
      },

      enterPreviewMode: (mode: 'vr' | 'ar') => {
        // Enter VR/AR preview mode without an active XR session
        // This allows users to see the 3D scene in their browser without VR hardware
        // Used when XR session fails or device doesn't support XR
        //
        // For AR preview mode, automatically enable passthrough to simulate
        // the transparent background of real AR mode
        const enablePassthrough = mode === 'ar';
        const prevState = get();
        console.log(`[SpatialModeStore] enterPreviewMode(${mode}) called`, {
          prevActiveMode: prevState.activeMode,
          prevSessionState: prevState.sessionState,
        });
        set({
          activeMode: mode,
          targetMode: null,
          sessionState: 'none', // No active XR session, just preview
          errorMessage: null,
          passthroughEnabled: enablePassthrough,
        });
        const newState = get();
        console.log(`[SpatialModeStore] enterPreviewMode(${mode}) complete`, {
          newActiveMode: newState.activeMode,
          newSessionState: newState.sessionState,
        });
      },

      setSessionState: (sessionState: XRSessionState) => {
        const { sessionState: currentSessionState, activeMode } = get();
        const updates: Partial<SpatialModeState> = { sessionState };
        const stack = new Error().stack?.split('\n').slice(1, 5).join('\n  ');

        debugLog('setSessionState', {
          from: currentSessionState,
          to: sessionState,
          currentActiveMode: activeMode,
        });
        console.log('[SpatialModeStore] setSessionState STACK:\n ', stack);

        // SAFETY GUARD: If trying to set sessionState to 'none' or 'error',
        // ALWAYS check xrStore first. This is the single source of truth.
        if (sessionState === 'none' || sessionState === 'error') {
          let xrStoreHasSession = false;
          try {
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const { xrStore } = require('../components/spatial/xrStore');
            xrStoreHasSession = !!xrStore.getState().session;
          } catch {
            // Ignore errors accessing xrStore
          }

          // If XR session is still active, DON'T change state - this is a false trigger
          if (xrStoreHasSession) {
            console.warn('[SpatialModeStore] BLOCKED setSessionState(' + sessionState + ') - XR session still active!', {
              currentSessionState,
              activeMode,
            });
            return;
          }

          // XR session is truly ended - now we can safely update state
          // Only switch to desktop if we were actually in a session (not preview mode)
          const wasInSession = currentSessionState === 'active' || currentSessionState === 'requesting';
          if (wasInSession) {
            console.log('[SpatialModeStore] setSessionState: Session ended, switching to desktop');
            updates.activeMode = 'desktop';
            updates.targetMode = null;
          }
          // If currentSessionState was already 'none', don't change activeMode
          // This allows setActiveMode('vr') followed by setSessionState('none') for preview mode
        }

        set(updates);
      },

      setError: (message: string | null) => {
        set({
          errorMessage: message,
          sessionState: message ? 'error' : get().sessionState,
        });
      },

      setCapabilities: (capabilities: Partial<XRCapabilities>) => {
        set({
          capabilities: {
            ...get().capabilities,
            ...capabilities,
            lastChecked: Date.now(),
          },
        });
      },

      toggleVR: () => {
        const { activeMode } = get();
        get().requestMode(activeMode === 'vr' ? 'desktop' : 'vr');
      },

      toggleAR: () => {
        const { activeMode } = get();
        get().requestMode(activeMode === 'ar' ? 'desktop' : 'ar');
      },

      exitImmersive: () => {
        set({
          targetMode: 'desktop',
          sessionState: 'ending',
        });
      },

      setReducedMotion: (enabled: boolean) => {
        set({ reducedMotion: enabled });
      },

      toggleDepthCues: () => {
        set((state) => ({ depthCuesEnabled: !state.depthCuesEnabled }));
      },

      setRoomScaleSettings: (settings: Partial<RoomScaleSettings>) => {
        set((state) => ({
          roomScale: { ...state.roomScale, ...settings },
        }));
      },

      setReferenceSpace: (type: XRReferenceSpaceType) => {
        set((state) => ({
          roomScale: { ...state.roomScale, referenceSpace: type },
        }));
      },

      setInteractionMode: (mode: SpatialInteractionMode) => {
        console.log(`[SpatialModeStore] setInteractionMode: ${mode}`);
        set({ interactionMode: mode });
      },

      toggleInteractionMode: () => {
        const currentMode = get().interactionMode;
        const newMode = currentMode === 'edit' ? 'view' : 'edit';
        console.log(`[SpatialModeStore] toggleInteractionMode: ${currentMode} -> ${newMode}`);
        set({ interactionMode: newMode });
      },

      togglePassthrough: () => {
        const currentPassthrough = get().passthroughEnabled;
        console.log(`[SpatialModeStore] togglePassthrough: ${currentPassthrough} -> ${!currentPassthrough}`);
        set({ passthroughEnabled: !currentPassthrough });
      },

      setPassthrough: (enabled: boolean) => {
        console.log(`[SpatialModeStore] setPassthrough: ${enabled}`);
        set({ passthroughEnabled: enabled });
      },

      activateSession: (mode: 'vr' | 'ar') => {
        // Atomically set both activeMode and sessionState together
        // This prevents race conditions where the environment doesn't render
        // because sessionState is 'active' but activeMode is still 'desktop'
        console.log(`[SpatialModeStore] activateSession: ${mode}`);
        set({
          activeMode: mode,
          targetMode: null,
          sessionState: 'active',
          errorMessage: null,
        });
      },

      reset: () => set(DEFAULT_STATE),
    }),
    {
      name: 'stickernest-spatial-mode',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Only persist preferences, not session state
        reducedMotion: state.reducedMotion,
        depthCuesEnabled: state.depthCuesEnabled,
        interactionMode: state.interactionMode,
      }),
    }
  )
);

// ============================================================================
// SELECTORS
// ============================================================================

/**
 * Get the active spatial mode
 */
export function useActiveSpatialMode(): SpatialMode {
  return useSpatialModeStore((state) => state.activeMode);
}

/**
 * Check if currently in desktop mode
 */
export function useIsDesktopMode(): boolean {
  return useSpatialModeStore((state) => state.activeMode === 'desktop');
}

/**
 * Check if currently in VR mode
 */
export function useIsVRMode(): boolean {
  return useSpatialModeStore((state) => state.activeMode === 'vr');
}

/**
 * Check if currently in AR mode
 */
export function useIsARMode(): boolean {
  return useSpatialModeStore((state) => state.activeMode === 'ar');
}

/**
 * Check if in any immersive mode (VR or AR)
 */
export function useIsImmersiveMode(): boolean {
  return useSpatialModeStore((state) => state.activeMode !== 'desktop');
}

/**
 * Get XR session state
 */
export function useXRSessionState(): XRSessionState {
  return useSpatialModeStore((state) => state.sessionState);
}

/**
 * Get XR capabilities
 */
export function useXRCapabilities(): XRCapabilities {
  return useSpatialModeStore((state) => state.capabilities);
}

/**
 * Check if VR is supported
 */
export function useIsVRSupported(): boolean {
  return useSpatialModeStore((state) => state.capabilities.vrSupported);
}

/**
 * Check if AR is supported
 */
export function useIsARSupported(): boolean {
  return useSpatialModeStore((state) => state.capabilities.arSupported);
}

/**
 * Get error message if any
 */
export function useSpatialError(): string | null {
  return useSpatialModeStore((state) => state.errorMessage);
}

/**
 * Check if XR session is in progress (requesting or active)
 */
export function useIsXRSessionActive(): boolean {
  return useSpatialModeStore((state) =>
    state.sessionState === 'requesting' || state.sessionState === 'active'
  );
}

/**
 * Get room-scale settings
 */
export function useRoomScaleSettings(): RoomScaleSettings {
  return useSpatialModeStore((state) => state.roomScale);
}

/**
 * Get current reference space type
 */
export function useReferenceSpace(): XRReferenceSpaceType {
  return useSpatialModeStore((state) => state.roomScale.referenceSpace);
}

/**
 * Check if room boundaries should be shown
 */
export function useShowRoomBoundaries(): boolean {
  return useSpatialModeStore((state) => state.roomScale.showBoundaries);
}

/**
 * Get current interaction mode (edit/view) for VR/AR
 */
export function useSpatialInteractionMode(): SpatialInteractionMode {
  return useSpatialModeStore((state) => state.interactionMode);
}

/**
 * Check if currently in edit mode in VR/AR
 */
export function useIsSpatialEditMode(): boolean {
  return useSpatialModeStore((state) => state.interactionMode === 'edit');
}

/**
 * Check if currently in view mode in VR/AR
 */
export function useIsSpatialViewMode(): boolean {
  return useSpatialModeStore((state) => state.interactionMode === 'view');
}

/**
 * Check if passthrough mode is enabled
 * When enabled, background is transparent and VR environment is hidden
 */
export function usePassthroughEnabled(): boolean {
  return useSpatialModeStore((state) => state.passthroughEnabled);
}

export default useSpatialModeStore;

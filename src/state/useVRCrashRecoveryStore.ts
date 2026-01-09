/**
 * StickerNest - VR Crash Recovery Store
 *
 * Tracks widgets that cause crashes during VR/AR loading.
 * Provides safe mode functionality to prevent infinite crash loops.
 *
 * Key Features:
 * - Tracks widgets that fail to load in VR mode
 * - Persists quarantine list to prevent repeated crashes
 * - Supports safe mode via URL parameter (?vr-safe-mode=true)
 * - Provides recovery UI hooks
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';

// ==================
// Types
// ==================

/** Record of a widget crash */
export interface WidgetCrashRecord {
  /** Widget instance ID */
  widgetId: string;
  /** Widget definition ID (type) */
  widgetDefId: string;
  /** Widget name for display */
  widgetName?: string;
  /** Error message that caused the crash */
  errorMessage: string;
  /** Stack trace if available */
  stackTrace?: string;
  /** Timestamp of the crash */
  crashedAt: number;
  /** Number of times this widget has crashed */
  crashCount: number;
  /** Whether this widget is currently quarantined */
  quarantined: boolean;
}

/** Safe mode trigger source */
export type SafeModeTrigger = 'url-param' | 'repeated-crash' | 'manual' | 'none';

// ==================
// Store State
// ==================

export interface VRCrashRecoveryState {
  /** Widgets that have crashed during VR loading */
  crashedWidgets: Record<string, WidgetCrashRecord>;
  /** Whether safe mode is currently active */
  safeModeActive: boolean;
  /** How safe mode was triggered */
  safeModeTrigger: SafeModeTrigger;
  /** Last VR session crash timestamp (to detect crash loops) */
  lastCrashTimestamp: number | null;
  /** Number of crashes in quick succession */
  recentCrashCount: number;
  /** Widgets currently being loaded (to identify crashing widget) */
  loadingWidgets: Set<string>;
}

// ==================
// Store Actions
// ==================

export interface VRCrashRecoveryActions {
  /** Record a widget starting to load */
  startLoadingWidget: (widgetId: string, widgetDefId: string, widgetName?: string) => void;

  /** Record a widget finished loading successfully */
  finishLoadingWidget: (widgetId: string) => void;

  /** Record a widget crash */
  recordCrash: (
    widgetId: string,
    widgetDefId: string,
    error: Error,
    widgetName?: string
  ) => void;

  /** Quarantine a widget (prevent it from loading in VR) */
  quarantineWidget: (widgetId: string) => void;

  /** Remove a widget from quarantine */
  unquarantineWidget: (widgetId: string) => void;

  /** Check if a widget is quarantined */
  isQuarantined: (widgetId: string) => boolean;

  /** Get all quarantined widget IDs */
  getQuarantinedWidgetIds: () => string[];

  /** Enable safe mode (skips all non-essential widgets) */
  enableSafeMode: (trigger: SafeModeTrigger) => void;

  /** Disable safe mode */
  disableSafeMode: () => void;

  /** Check URL for safe mode parameter */
  checkUrlSafeMode: () => boolean;

  /** Clear all crash records */
  clearCrashRecords: () => void;

  /** Clear a specific crash record */
  clearCrashRecord: (widgetId: string) => void;

  /** Get crash record for a widget */
  getCrashRecord: (widgetId: string) => WidgetCrashRecord | undefined;

  /** Record a VR session crash (for detecting crash loops) */
  recordSessionCrash: () => void;

  /** Reset session crash counter */
  resetSessionCrashCounter: () => void;

  /** Check if we're in a crash loop (3+ crashes within 30 seconds) */
  isInCrashLoop: () => boolean;
}

// ==================
// Constants
// ==================

const CRASH_LOOP_WINDOW_MS = 30000; // 30 seconds
const CRASH_LOOP_THRESHOLD = 3; // 3 crashes = crash loop
const AUTO_QUARANTINE_THRESHOLD = 2; // 2 crashes = auto quarantine

// ==================
// Initial State
// ==================

const initialState: VRCrashRecoveryState = {
  crashedWidgets: {},
  safeModeActive: false,
  safeModeTrigger: 'none',
  lastCrashTimestamp: null,
  recentCrashCount: 0,
  loadingWidgets: new Set(),
};

// ==================
// Store Creation
// ==================

export const useVRCrashRecoveryStore = create<VRCrashRecoveryState & VRCrashRecoveryActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      startLoadingWidget: (widgetId, widgetDefId, widgetName) => {
        set((state) => {
          const newLoadingWidgets = new Set(state.loadingWidgets);
          newLoadingWidgets.add(widgetId);
          return { loadingWidgets: newLoadingWidgets };
        });

        // Store widget info for potential crash recording
        console.log(`[VRCrashRecovery] Widget loading: ${widgetId} (${widgetDefId})`);
      },

      finishLoadingWidget: (widgetId) => {
        set((state) => {
          const newLoadingWidgets = new Set(state.loadingWidgets);
          newLoadingWidgets.delete(widgetId);
          return { loadingWidgets: newLoadingWidgets };
        });
        console.log(`[VRCrashRecovery] Widget loaded successfully: ${widgetId}`);
      },

      recordCrash: (widgetId, widgetDefId, error, widgetName) => {
        const now = Date.now();
        console.error(`[VRCrashRecovery] Widget crash recorded: ${widgetId}`, error);

        set((state) => {
          const existing = state.crashedWidgets[widgetId];
          const crashCount = (existing?.crashCount || 0) + 1;

          const crashRecord: WidgetCrashRecord = {
            widgetId,
            widgetDefId,
            widgetName: widgetName || existing?.widgetName,
            errorMessage: error.message,
            stackTrace: error.stack,
            crashedAt: now,
            crashCount,
            // Auto-quarantine after threshold
            quarantined: crashCount >= AUTO_QUARANTINE_THRESHOLD || existing?.quarantined || false,
          };

          // Remove from loading set
          const newLoadingWidgets = new Set(state.loadingWidgets);
          newLoadingWidgets.delete(widgetId);

          return {
            crashedWidgets: {
              ...state.crashedWidgets,
              [widgetId]: crashRecord,
            },
            loadingWidgets: newLoadingWidgets,
          };
        });

        // If auto-quarantined, log it
        const record = get().crashedWidgets[widgetId];
        if (record?.quarantined) {
          console.warn(
            `[VRCrashRecovery] Widget auto-quarantined after ${record.crashCount} crashes: ${widgetId}`
          );
        }
      },

      quarantineWidget: (widgetId) => {
        set((state) => {
          const existing = state.crashedWidgets[widgetId];
          if (!existing) return state;

          return {
            crashedWidgets: {
              ...state.crashedWidgets,
              [widgetId]: { ...existing, quarantined: true },
            },
          };
        });
        console.log(`[VRCrashRecovery] Widget quarantined: ${widgetId}`);
      },

      unquarantineWidget: (widgetId) => {
        set((state) => {
          const existing = state.crashedWidgets[widgetId];
          if (!existing) return state;

          return {
            crashedWidgets: {
              ...state.crashedWidgets,
              [widgetId]: { ...existing, quarantined: false, crashCount: 0 },
            },
          };
        });
        console.log(`[VRCrashRecovery] Widget unquarantined: ${widgetId}`);
      },

      isQuarantined: (widgetId) => {
        const record = get().crashedWidgets[widgetId];
        return record?.quarantined ?? false;
      },

      getQuarantinedWidgetIds: () => {
        const records = get().crashedWidgets;
        return Object.entries(records)
          .filter(([_, record]) => record.quarantined)
          .map(([id]) => id);
      },

      enableSafeMode: (trigger) => {
        set({ safeModeActive: true, safeModeTrigger: trigger });
        console.log(`[VRCrashRecovery] Safe mode enabled (trigger: ${trigger})`);
      },

      disableSafeMode: () => {
        set({ safeModeActive: false, safeModeTrigger: 'none' });
        console.log('[VRCrashRecovery] Safe mode disabled');
      },

      checkUrlSafeMode: () => {
        if (typeof window === 'undefined') return false;

        const params = new URLSearchParams(window.location.search);
        const safeMode = params.get('vr-safe-mode');

        if (safeMode === 'true' || safeMode === '1') {
          get().enableSafeMode('url-param');
          return true;
        }

        return false;
      },

      clearCrashRecords: () => {
        set({
          crashedWidgets: {},
          recentCrashCount: 0,
          lastCrashTimestamp: null,
        });
        console.log('[VRCrashRecovery] All crash records cleared');
      },

      clearCrashRecord: (widgetId) => {
        set((state) => {
          const { [widgetId]: _, ...rest } = state.crashedWidgets;
          return { crashedWidgets: rest };
        });
        console.log(`[VRCrashRecovery] Crash record cleared: ${widgetId}`);
      },

      getCrashRecord: (widgetId) => {
        return get().crashedWidgets[widgetId];
      },

      recordSessionCrash: () => {
        const now = Date.now();
        const { lastCrashTimestamp, recentCrashCount } = get();

        // Check if within crash loop window
        const withinWindow = lastCrashTimestamp && now - lastCrashTimestamp < CRASH_LOOP_WINDOW_MS;
        const newCount = withinWindow ? recentCrashCount + 1 : 1;

        set({
          lastCrashTimestamp: now,
          recentCrashCount: newCount,
        });

        // Auto-enable safe mode if in crash loop
        if (newCount >= CRASH_LOOP_THRESHOLD) {
          console.error('[VRCrashRecovery] Crash loop detected! Enabling safe mode.');
          get().enableSafeMode('repeated-crash');
        }
      },

      resetSessionCrashCounter: () => {
        set({ recentCrashCount: 0 });
      },

      isInCrashLoop: () => {
        const { lastCrashTimestamp, recentCrashCount } = get();
        if (!lastCrashTimestamp) return false;

        const withinWindow = Date.now() - lastCrashTimestamp < CRASH_LOOP_WINDOW_MS;
        return withinWindow && recentCrashCount >= CRASH_LOOP_THRESHOLD;
      },
    }),
    {
      name: 'sn-vr-crash-recovery',
      storage: createJSONStorage(() => localStorage),
      version: 1,
      partialize: (state) => ({
        crashedWidgets: state.crashedWidgets,
        safeModeActive: state.safeModeActive,
        safeModeTrigger: state.safeModeTrigger,
        lastCrashTimestamp: state.lastCrashTimestamp,
        recentCrashCount: state.recentCrashCount,
        // Don't persist loadingWidgets - it's transient
      }),
      // Custom serialization for Set (loadingWidgets won't be persisted anyway)
      // but we need to handle rehydration
      onRehydrateStorage: () => (state) => {
        if (state) {
          // Ensure loadingWidgets is a Set after rehydration
          state.loadingWidgets = new Set();
        }
      },
    }
  )
);

// ==================
// Selector Hooks
// ==================

/** Check if safe mode is active */
export const useVRSafeMode = () =>
  useVRCrashRecoveryStore((state) => state.safeModeActive);

/** Get all crashed widget records */
export const useCrashedWidgets = () =>
  useVRCrashRecoveryStore(
    useShallow((state) => Object.values(state.crashedWidgets))
  );

/** Get quarantined widget IDs */
export const useQuarantinedWidgetIds = () =>
  useVRCrashRecoveryStore(
    useShallow((state) =>
      Object.entries(state.crashedWidgets)
        .filter(([_, record]) => record.quarantined)
        .map(([id]) => id)
    )
  );

/** Check if in crash loop */
export const useIsInCrashLoop = () => {
  const lastCrashTimestamp = useVRCrashRecoveryStore((state) => state.lastCrashTimestamp);
  const recentCrashCount = useVRCrashRecoveryStore((state) => state.recentCrashCount);

  if (!lastCrashTimestamp) return false;
  const withinWindow = Date.now() - lastCrashTimestamp < CRASH_LOOP_WINDOW_MS;
  return withinWindow && recentCrashCount >= CRASH_LOOP_THRESHOLD;
};

// ==================
// Non-React Accessors
// ==================

/** Check if widget is quarantined (for use outside React) */
export const isWidgetQuarantined = (widgetId: string): boolean => {
  return useVRCrashRecoveryStore.getState().isQuarantined(widgetId);
};

/** Record a widget crash (for use outside React) */
export const recordWidgetCrash = (
  widgetId: string,
  widgetDefId: string,
  error: Error,
  widgetName?: string
): void => {
  useVRCrashRecoveryStore.getState().recordCrash(widgetId, widgetDefId, error, widgetName);
};

/** Check if safe mode is active (for use outside React) */
export const isSafeModeActive = (): boolean => {
  return useVRCrashRecoveryStore.getState().safeModeActive;
};

/** Initialize safe mode check from URL */
export const initializeSafeModeFromUrl = (): void => {
  useVRCrashRecoveryStore.getState().checkUrlSafeMode();
};

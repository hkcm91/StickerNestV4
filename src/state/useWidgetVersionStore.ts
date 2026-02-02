/**
 * StickerNest v2 - Widget Version Store (Zustand)
 *
 * Tracks widget version history for rollback and audit purposes.
 * Each widget can have multiple versions stored, with the newest first.
 * Persists to localStorage with a limit of 20 versions per widget.
 */

import { create } from 'zustand';
import { persist, createJSONStorage, devtools } from 'zustand/middleware';

// ==================
// Types
// ==================

/** A single widget version entry */
export interface WidgetVersionEntry {
  /** Version number (1, 2, 3, ...) */
  version: number;
  /** Unix timestamp when this version was created */
  timestamp: number;
  /** Human-readable action description (e.g., "Created", "AI: fixed input bug") */
  action: string;
  /** Snapshot of the widget at this version */
  snapshot: {
    /** The widget HTML content */
    html: string;
    /** The widget manifest (WidgetManifest type) */
    manifest: any;
  };
  /** Who created this version */
  author: 'user' | 'ai';
}

// ==================
// Store State
// ==================

export interface WidgetVersionState {
  /** Map of widgetId -> version entries (newest first) */
  versions: Record<string, WidgetVersionEntry[]>;
}

// ==================
// Store Actions
// ==================

export interface WidgetVersionActions {
  /**
   * Add a new version entry for a widget.
   * Version number and timestamp are auto-generated.
   * @returns The new version number
   */
  addVersion: (
    widgetId: string,
    entry: Omit<WidgetVersionEntry, 'version' | 'timestamp'>
  ) => number;

  /**
   * Get all versions for a widget (newest first).
   */
  getVersions: (widgetId: string) => WidgetVersionEntry[];

  /**
   * Get a specific version for a widget.
   * @returns The version entry or null if not found
   */
  getVersion: (widgetId: string, version: number) => WidgetVersionEntry | null;

  /**
   * Get the latest (highest) version number for a widget.
   * @returns 0 if no versions exist
   */
  getLatestVersion: (widgetId: string) => number;

  /**
   * Rollback to a specific version.
   * @returns The snapshot of that version, or null if not found
   */
  rollbackToVersion: (
    widgetId: string,
    version: number
  ) => WidgetVersionEntry['snapshot'] | null;

  /**
   * Clear all versions for a specific widget.
   */
  clearVersions: (widgetId: string) => void;

  /**
   * Clear all versions for all widgets.
   */
  clearAllVersions: () => void;

  /**
   * Get statistics about stored versions.
   */
  getStats: () => {
    totalWidgets: number;
    totalVersions: number;
    oldestTimestamp: number | null;
    newestTimestamp: number | null;
  };
}

// ==================
// Constants
// ==================

/** Maximum versions to keep per widget */
const MAX_VERSIONS_PER_WIDGET = 20;

/** Store version for migrations */
const STORE_VERSION = 1;

// ==================
// Initial State
// ==================

const initialState: WidgetVersionState = {
  versions: {},
};

// ==================
// Store Creation
// ==================

export const useWidgetVersionStore = create<WidgetVersionState & WidgetVersionActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        addVersion: (widgetId, entry) => {
          const state = get();
          const existingVersions = state.versions[widgetId] || [];

          // Calculate the next version number
          const latestVersion =
            existingVersions.length > 0
              ? Math.max(...existingVersions.map((v) => v.version))
              : 0;
          const newVersionNumber = latestVersion + 1;

          // Create the new version entry
          const newEntry: WidgetVersionEntry = {
            ...entry,
            version: newVersionNumber,
            timestamp: Date.now(),
          };

          // Prepend new version (newest first) and limit to MAX_VERSIONS_PER_WIDGET
          const updatedVersions = [newEntry, ...existingVersions].slice(
            0,
            MAX_VERSIONS_PER_WIDGET
          );

          set(
            (currentState) => ({
              versions: {
                ...currentState.versions,
                [widgetId]: updatedVersions,
              },
            }),
            false,
            'addVersion'
          );

          return newVersionNumber;
        },

        getVersions: (widgetId) => {
          return get().versions[widgetId] || [];
        },

        getVersion: (widgetId, version) => {
          const versions = get().versions[widgetId];
          if (!versions) return null;
          return versions.find((v) => v.version === version) || null;
        },

        getLatestVersion: (widgetId) => {
          const versions = get().versions[widgetId];
          if (!versions || versions.length === 0) return 0;
          return Math.max(...versions.map((v) => v.version));
        },

        rollbackToVersion: (widgetId, version) => {
          const versionEntry = get().getVersion(widgetId, version);
          if (!versionEntry) return null;

          // Return the snapshot - the caller is responsible for applying it
          // This is a read-only operation; the actual rollback should be
          // handled by the calling code which may want to create a new version
          return versionEntry.snapshot;
        },

        clearVersions: (widgetId) => {
          set(
            (state) => {
              const { [widgetId]: _, ...rest } = state.versions;
              return { versions: rest };
            },
            false,
            'clearVersions'
          );
        },

        clearAllVersions: () => {
          set({ versions: {} }, false, 'clearAllVersions');
        },

        getStats: () => {
          const versions = get().versions;
          const allEntries = Object.values(versions).flat();

          let oldestTimestamp: number | null = null;
          let newestTimestamp: number | null = null;

          if (allEntries.length > 0) {
            const timestamps = allEntries.map((e) => e.timestamp);
            oldestTimestamp = Math.min(...timestamps);
            newestTimestamp = Math.max(...timestamps);
          }

          return {
            totalWidgets: Object.keys(versions).length,
            totalVersions: allEntries.length,
            oldestTimestamp,
            newestTimestamp,
          };
        },
      }),
      {
        name: 'widget-version-history',
        storage: createJSONStorage(() => localStorage),
        version: STORE_VERSION,

        // Only persist the versions map
        partialize: (state) => ({
          versions: state.versions,
        }),

        // Migration handler for future version updates
        migrate: (persistedState: unknown, version: number) => {
          const state = persistedState as WidgetVersionState;

          if (version === 0) {
            // Future migration logic from v0 to v1
            return state;
          }

          return state;
        },

        // Enforce version limits on rehydration
        onRehydrateStorage: () => (state) => {
          if (state) {
            // Trim any versions that exceed the limit (in case limit was lowered)
            const trimmedVersions: Record<string, WidgetVersionEntry[]> = {};
            for (const [widgetId, versions] of Object.entries(state.versions)) {
              trimmedVersions[widgetId] = versions.slice(0, MAX_VERSIONS_PER_WIDGET);
            }
            state.versions = trimmedVersions;
          }
        },
      }
    ),
    {
      name: 'WidgetVersionStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ==================
// Selector Hooks
// ==================

/**
 * Get all versions for a specific widget.
 * Returns an array of version entries (newest first).
 */
export const useWidgetVersions = (widgetId: string): WidgetVersionEntry[] =>
  useWidgetVersionStore((state) => state.versions[widgetId] || []);

/**
 * Get the addVersion function for adding new versions.
 * Useful for avoiding full store subscription.
 */
export const useAddWidgetVersion = () =>
  useWidgetVersionStore((state) => state.addVersion);

/**
 * Get the latest version number for a widget.
 */
export const useLatestWidgetVersion = (widgetId: string): number =>
  useWidgetVersionStore((state) => {
    const versions = state.versions[widgetId];
    if (!versions || versions.length === 0) return 0;
    return Math.max(...versions.map((v) => v.version));
  });

/**
 * Get a specific version for a widget.
 */
export const useWidgetVersion = (
  widgetId: string,
  version: number
): WidgetVersionEntry | null =>
  useWidgetVersionStore((state) => {
    const versions = state.versions[widgetId];
    if (!versions) return null;
    return versions.find((v) => v.version === version) || null;
  });

/**
 * Check if a widget has any versions stored.
 */
export const useHasWidgetVersions = (widgetId: string): boolean =>
  useWidgetVersionStore((state) => {
    const versions = state.versions[widgetId];
    return versions !== undefined && versions.length > 0;
  });

/**
 * Get version store statistics.
 */
export const useWidgetVersionStats = () =>
  useWidgetVersionStore((state) => state.getStats());

// ==================
// Non-React Accessors
// ==================

/**
 * Get widget versions outside of React components.
 */
export const getWidgetVersions = (widgetId: string): WidgetVersionEntry[] => {
  return useWidgetVersionStore.getState().getVersions(widgetId);
};

/**
 * Add a widget version outside of React components.
 */
export const addWidgetVersion = (
  widgetId: string,
  entry: Omit<WidgetVersionEntry, 'version' | 'timestamp'>
): number => {
  return useWidgetVersionStore.getState().addVersion(widgetId, entry);
};

/**
 * Get a specific widget version outside of React components.
 */
export const getWidgetVersion = (
  widgetId: string,
  version: number
): WidgetVersionEntry | null => {
  return useWidgetVersionStore.getState().getVersion(widgetId, version);
};

/**
 * Rollback to a specific version outside of React components.
 */
export const rollbackWidgetToVersion = (
  widgetId: string,
  version: number
): WidgetVersionEntry['snapshot'] | null => {
  return useWidgetVersionStore.getState().rollbackToVersion(widgetId, version);
};

// ==================
// Debug Utilities
// ==================

/**
 * Log widget version store stats to console (for debugging).
 */
export const logWidgetVersionStats = (): void => {
  const stats = useWidgetVersionStore.getState().getStats();
  console.log('[WidgetVersionStore] Stats:', stats);
};

/**
 * Subscribe to widget version changes (for debugging or external sync).
 */
export const subscribeToWidgetVersionChanges = (
  callback: (state: WidgetVersionState) => void
): (() => void) => {
  return useWidgetVersionStore.subscribe(callback);
};

export default useWidgetVersionStore;

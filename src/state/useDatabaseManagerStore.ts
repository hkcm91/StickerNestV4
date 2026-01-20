/**
 * StickerNest v2 - Database Manager Store (Zustand)
 *
 * Manages the Database Manager panel UI state including:
 * - Panel open/close state
 * - Active tab navigation
 * - Selected data source
 * - Data browser state (pagination, filters)
 * - Aggregated data source summaries
 *
 * ARCHITECTURE NOTES:
 * - Integrates with SchemaRegistryStore for user schemas
 * - Integrates with NotionBridgeService for external databases
 * - Aggregates multiple data source types into unified view
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

// ==================
// Types
// ==================

export type DatabaseManagerTab = 'sources' | 'integrations' | 'widgets' | 'browser' | 'vault';
export type DataSourceType = 'schema' | 'core' | 'bridge';
export type SourceStatus = 'active' | 'syncing' | 'error' | 'disconnected';

export interface DataSourceSummary {
  /** Unique identifier */
  id: string;
  /** Source type */
  type: DataSourceType;
  /** Internal name (snake_case) */
  name: string;
  /** Display name */
  displayName: string;
  /** Namespace for schemas */
  namespace?: string;
  /** Bridge provider (notion, obsidian, etc.) */
  bridgeProvider?: string;
  /** Number of fields in schema */
  fieldCount: number;
  /** Approximate record count */
  recordCount: number;
  /** Last update timestamp */
  lastUpdated: Date | null;
  /** Current status */
  status: SourceStatus;
  /** Icon identifier */
  icon?: string;
  /** Description */
  description?: string;
}

export interface WidgetBindingSummary {
  /** Binding ID */
  id: string;
  /** Widget instance ID */
  widgetId: string;
  /** Widget type/manifest ID */
  widgetType: string;
  /** Widget display name */
  widgetName: string;
  /** Bound source ID */
  sourceId: string;
  /** Bound source name */
  sourceName: string;
  /** Field mappings */
  fieldMappings: Record<string, string>;
  /** Last accessed */
  lastAccessed: Date | null;
}

export interface QueryFilter {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains' | 'ilike';
  value: unknown;
}

export interface DatabaseManagerState {
  // UI State
  /** Whether the panel is open */
  isOpen: boolean;
  /** Current active tab */
  activeTab: DatabaseManagerTab;
  /** Currently selected source ID */
  selectedSourceId: string | null;
  /** Currently selected source type */
  selectedSourceType: DataSourceType | null;

  // Data (aggregated from existing stores/services)
  /** All data sources (user schemas + bridges + core) */
  dataSources: DataSourceSummary[];
  /** Widget binding summaries */
  widgetBindings: WidgetBindingSummary[];
  /** Loading state */
  isLoading: boolean;
  /** Error message */
  error: string | null;

  // Browser state
  /** Currently browsed data records */
  browserData: Record<string, unknown>[];
  /** Current page number (0-indexed) */
  browserPage: number;
  /** Page size */
  browserPageSize: number;
  /** Total record count */
  browserTotalCount: number;
  /** Active filters */
  browserFilters: QueryFilter[];
  /** Browser loading state */
  browserLoading: boolean;

  // Schema creation state
  /** Whether create schema dialog is open */
  isCreateSchemaDialogOpen: boolean;
}

// ==================
// Store Actions
// ==================

export interface DatabaseManagerActions {
  // Panel control
  /** Open the Database Manager panel */
  open: () => void;
  /** Close the panel */
  close: () => void;
  /** Toggle panel open/close */
  toggle: () => void;

  // Tab navigation
  /** Set the active tab */
  setActiveTab: (tab: DatabaseManagerTab) => void;

  // Source selection
  /** Select a data source */
  selectSource: (id: string | null, type: DataSourceType | null) => void;

  // Data management
  /** Set data sources */
  setDataSources: (sources: DataSourceSummary[]) => void;
  /** Add a new data source */
  addDataSource: (source: DataSourceSummary) => void;
  /** Update a data source */
  updateDataSource: (id: string, updates: Partial<DataSourceSummary>) => void;
  /** Remove a data source */
  removeDataSource: (id: string) => void;

  // Widget bindings
  /** Set widget bindings */
  setWidgetBindings: (bindings: WidgetBindingSummary[]) => void;

  // Loading/Error state
  /** Set loading state */
  setLoading: (loading: boolean) => void;
  /** Set error */
  setError: (error: string | null) => void;

  // Browser state
  /** Set browser data */
  setBrowserData: (data: Record<string, unknown>[], totalCount: number) => void;
  /** Set browser page */
  setBrowserPage: (page: number) => void;
  /** Set browser page size */
  setBrowserPageSize: (size: number) => void;
  /** Add browser filter */
  addBrowserFilter: (filter: QueryFilter) => void;
  /** Remove browser filter */
  removeBrowserFilter: (index: number) => void;
  /** Clear browser filters */
  clearBrowserFilters: () => void;
  /** Set browser loading */
  setBrowserLoading: (loading: boolean) => void;

  // Schema creation dialog
  /** Open create schema dialog */
  openCreateSchemaDialog: () => void;
  /** Close create schema dialog */
  closeCreateSchemaDialog: () => void;

  // Reset
  /** Reset store to initial state */
  reset: () => void;
}

// ==================
// Initial State
// ==================

const initialState: DatabaseManagerState = {
  isOpen: false,
  activeTab: 'sources',
  selectedSourceId: null,
  selectedSourceType: null,
  dataSources: [],
  widgetBindings: [],
  isLoading: false,
  error: null,
  browserData: [],
  browserPage: 0,
  browserPageSize: 25,
  browserTotalCount: 0,
  browserFilters: [],
  browserLoading: false,
  isCreateSchemaDialogOpen: false,
};

// ==================
// Store Implementation
// ==================

export const useDatabaseManagerStore = create<
  DatabaseManagerState & DatabaseManagerActions
>()(
  persist(
    (set) => ({
      ...initialState,

      // Panel control
      open: () => {
        console.log('[DatabaseManagerStore] open() called');
        set({ isOpen: true });
      },
      close: () => {
        console.log('[DatabaseManagerStore] close() called');
        set({ isOpen: false });
      },
      toggle: () => set((state) => ({ isOpen: !state.isOpen })),

      // Tab navigation
      setActiveTab: (tab) => set({ activeTab: tab }),

      // Source selection
      selectSource: (id, type) =>
        set({
          selectedSourceId: id,
          selectedSourceType: type,
          // Reset browser when source changes
          browserData: [],
          browserPage: 0,
          browserFilters: [],
          browserTotalCount: 0,
        }),

      // Data management
      setDataSources: (sources) => set({ dataSources: sources }),

      addDataSource: (source) =>
        set((state) => ({
          dataSources: [source, ...state.dataSources],
        })),

      updateDataSource: (id, updates) =>
        set((state) => ({
          dataSources: state.dataSources.map((s) =>
            s.id === id ? { ...s, ...updates } : s
          ),
        })),

      removeDataSource: (id) =>
        set((state) => ({
          dataSources: state.dataSources.filter((s) => s.id !== id),
          selectedSourceId:
            state.selectedSourceId === id ? null : state.selectedSourceId,
          selectedSourceType:
            state.selectedSourceId === id ? null : state.selectedSourceType,
        })),

      // Widget bindings
      setWidgetBindings: (bindings) => set({ widgetBindings: bindings }),

      // Loading/Error state
      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),

      // Browser state
      setBrowserData: (data, totalCount) =>
        set({ browserData: data, browserTotalCount: totalCount }),

      setBrowserPage: (page) => set({ browserPage: page }),

      setBrowserPageSize: (size) =>
        set({ browserPageSize: size, browserPage: 0 }),

      addBrowserFilter: (filter) =>
        set((state) => ({
          browserFilters: [...state.browserFilters, filter],
          browserPage: 0,
        })),

      removeBrowserFilter: (index) =>
        set((state) => ({
          browserFilters: state.browserFilters.filter((_, i) => i !== index),
          browserPage: 0,
        })),

      clearBrowserFilters: () =>
        set({ browserFilters: [], browserPage: 0 }),

      setBrowserLoading: (loading) => set({ browserLoading: loading }),

      // Schema creation dialog
      openCreateSchemaDialog: () => set({ isCreateSchemaDialogOpen: true }),
      closeCreateSchemaDialog: () => set({ isCreateSchemaDialogOpen: false }),

      // Reset
      reset: () => set(initialState),
    }),
    {
      name: 'database-manager-store',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        // Only persist UI preferences, not actual data
        activeTab: state.activeTab,
        browserPageSize: state.browserPageSize,
      }),
    }
  )
);

// ==================
// Selectors
// ==================

export const selectIsOpen = (state: DatabaseManagerState) => state.isOpen;

export const selectActiveTab = (state: DatabaseManagerState) => state.activeTab;

export const selectSelectedSource = (state: DatabaseManagerState) => {
  if (!state.selectedSourceId) return null;
  return state.dataSources.find((s) => s.id === state.selectedSourceId) ?? null;
};

export const selectDataSourcesByType =
  (type: DataSourceType) => (state: DatabaseManagerState) =>
    state.dataSources.filter((s) => s.type === type);

export const selectUserSchemas = (state: DatabaseManagerState) =>
  state.dataSources.filter((s) => s.type === 'schema');

export const selectBridgeSources = (state: DatabaseManagerState) =>
  state.dataSources.filter((s) => s.type === 'bridge');

export const selectCoreSources = (state: DatabaseManagerState) =>
  state.dataSources.filter((s) => s.type === 'core');

export const selectBindingsForSource =
  (sourceId: string) => (state: DatabaseManagerState) =>
    state.widgetBindings.filter((b) => b.sourceId === sourceId);

export const selectIsLoading = (state: DatabaseManagerState) =>
  state.isLoading || state.browserLoading;

export const selectError = (state: DatabaseManagerState) => state.error;

export const selectBrowserState = (state: DatabaseManagerState) => ({
  data: state.browserData,
  page: state.browserPage,
  pageSize: state.browserPageSize,
  totalCount: state.browserTotalCount,
  filters: state.browserFilters,
  loading: state.browserLoading,
});

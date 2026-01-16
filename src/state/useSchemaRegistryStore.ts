/**
 * StickerNest v2 - Schema Registry Store (Zustand)
 *
 * Manages user-defined data schemas state including:
 * - Schema CRUD operations
 * - Schema caching and loading states
 * - Active schema for editing
 *
 * ARCHITECTURE NOTES:
 * - Integrates with SchemaRegistryService
 * - Caches schemas for performance
 * - Supports the data/view separation architecture
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type {
  SchemaDefinition,
  CreateSchemaInput,
  UpdateSchemaInput,
  SchemaListFilters,
  ValidationResult,
} from '../types/schema';
import {
  SchemaRegistryService,
  getSchemaRegistryService,
} from '../services/SchemaRegistryService';

// ==================
// Types
// ==================

export interface SchemaRegistryState {
  /** All loaded schemas */
  schemas: SchemaDefinition[];

  /** Currently selected/active schema for editing */
  activeSchema: SchemaDefinition | null;

  /** Schema being created/edited in the builder */
  draftSchema: Partial<CreateSchemaInput> | null;

  /** Loading states */
  isLoading: boolean;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;

  /** Error state */
  error: string | null;

  /** Last fetch timestamp */
  lastFetchedAt: number | null;

  /** Current filters */
  filters: SchemaListFilters;
}

// ==================
// Store Actions
// ==================

export interface SchemaRegistryActions {
  /** Initialize service with user ID */
  initialize: (userId: string) => void;

  /** Fetch all schemas for user */
  fetchSchemas: (filters?: SchemaListFilters) => Promise<void>;

  /** Get a single schema by namespace.name */
  getSchema: (namespace: string, name: string) => Promise<SchemaDefinition | null>;

  /** Create a new schema */
  createSchema: (input: CreateSchemaInput) => Promise<SchemaDefinition>;

  /** Update an existing schema */
  updateSchema: (id: string, updates: UpdateSchemaInput) => Promise<SchemaDefinition>;

  /** Delete a schema */
  deleteSchema: (id: string) => Promise<void>;

  /** Set the active schema for editing */
  setActiveSchema: (schema: SchemaDefinition | null) => void;

  /** Set draft schema in builder */
  setDraftSchema: (draft: Partial<CreateSchemaInput> | null) => void;

  /** Update draft schema field */
  updateDraft: (updates: Partial<CreateSchemaInput>) => void;

  /** Validate data against a schema */
  validateData: (
    schema: SchemaDefinition,
    data: Record<string, unknown>
  ) => ValidationResult;

  /** Set filters */
  setFilters: (filters: Partial<SchemaListFilters>) => void;

  /** Clear error */
  clearError: () => void;

  /** Reset store */
  reset: () => void;
}

// ==================
// Initial State
// ==================

const initialState: SchemaRegistryState = {
  schemas: [],
  activeSchema: null,
  draftSchema: null,
  isLoading: false,
  isCreating: false,
  isUpdating: false,
  isDeleting: false,
  error: null,
  lastFetchedAt: null,
  filters: {},
};

// ==================
// Store Implementation
// ==================

let service: SchemaRegistryService | null = null;

export const useSchemaRegistryStore = create<
  SchemaRegistryState & SchemaRegistryActions
>()(
  persist(
    (set, get) => ({
      ...initialState,

      initialize: (userId: string) => {
        service = getSchemaRegistryService(userId);
      },

      fetchSchemas: async (filters?: SchemaListFilters) => {
        if (!service) {
          set({ error: 'Service not initialized. Call initialize() first.' });
          return;
        }

        set({ isLoading: true, error: null });

        try {
          const mergedFilters = { ...get().filters, ...filters };
          const schemas = await service.listSchemas(mergedFilters);

          set({
            schemas,
            filters: mergedFilters,
            isLoading: false,
            lastFetchedAt: Date.now(),
          });
        } catch (error) {
          set({
            isLoading: false,
            error: error instanceof Error ? error.message : 'Failed to fetch schemas',
          });
        }
      },

      getSchema: async (namespace: string, name: string) => {
        if (!service) {
          set({ error: 'Service not initialized' });
          return null;
        }

        // Check cache first
        const cached = get().schemas.find(
          (s) => s.namespace === namespace && s.name === name
        );
        if (cached) {
          return cached;
        }

        try {
          const schema = await service.getSchema(namespace, name);
          if (schema) {
            // Add to cache
            set((state) => ({
              schemas: [...state.schemas.filter((s) => s.id !== schema.id), schema],
            }));
          }
          return schema;
        } catch (error) {
          set({
            error: error instanceof Error ? error.message : 'Failed to get schema',
          });
          return null;
        }
      },

      createSchema: async (input: CreateSchemaInput) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        set({ isCreating: true, error: null });

        try {
          const schema = await service.createSchema(input);

          set((state) => ({
            schemas: [schema, ...state.schemas],
            isCreating: false,
            draftSchema: null,
          }));

          return schema;
        } catch (error) {
          set({
            isCreating: false,
            error: error instanceof Error ? error.message : 'Failed to create schema',
          });
          throw error;
        }
      },

      updateSchema: async (id: string, updates: UpdateSchemaInput) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        set({ isUpdating: true, error: null });

        try {
          const schema = await service.updateSchema(id, updates);

          set((state) => ({
            schemas: state.schemas.map((s) => (s.id === id ? schema : s)),
            activeSchema: state.activeSchema?.id === id ? schema : state.activeSchema,
            isUpdating: false,
          }));

          return schema;
        } catch (error) {
          set({
            isUpdating: false,
            error: error instanceof Error ? error.message : 'Failed to update schema',
          });
          throw error;
        }
      },

      deleteSchema: async (id: string) => {
        if (!service) {
          throw new Error('Service not initialized');
        }

        set({ isDeleting: true, error: null });

        try {
          await service.deleteSchema(id);

          set((state) => ({
            schemas: state.schemas.filter((s) => s.id !== id),
            activeSchema: state.activeSchema?.id === id ? null : state.activeSchema,
            isDeleting: false,
          }));
        } catch (error) {
          set({
            isDeleting: false,
            error: error instanceof Error ? error.message : 'Failed to delete schema',
          });
          throw error;
        }
      },

      setActiveSchema: (schema: SchemaDefinition | null) => {
        set({ activeSchema: schema });
      },

      setDraftSchema: (draft: Partial<CreateSchemaInput> | null) => {
        set({ draftSchema: draft });
      },

      updateDraft: (updates: Partial<CreateSchemaInput>) => {
        set((state) => ({
          draftSchema: state.draftSchema
            ? { ...state.draftSchema, ...updates }
            : updates,
        }));
      },

      validateData: (schema: SchemaDefinition, data: Record<string, unknown>) => {
        if (!service) {
          return { valid: false, errors: [{ field: '_service', message: 'Service not initialized', code: 'REQUIRED' as const }] };
        }
        return service.validateData(schema, data);
      },

      setFilters: (filters: Partial<SchemaListFilters>) => {
        set((state) => ({
          filters: { ...state.filters, ...filters },
        }));
      },

      clearError: () => {
        set({ error: null });
      },

      reset: () => {
        set(initialState);
        service = null;
      },
    }),
    {
      name: 'schema-registry-store',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        // Only persist filters, not actual data
        filters: state.filters,
      }),
    }
  )
);

// ==================
// Selectors
// ==================

export const selectSchemas = (state: SchemaRegistryState) => state.schemas;

export const selectSchemasByNamespace = (namespace: string) => (state: SchemaRegistryState) =>
  state.schemas.filter((s) => s.namespace === namespace);

export const selectSchemaById = (id: string) => (state: SchemaRegistryState) =>
  state.schemas.find((s) => s.id === id);

export const selectActiveSchema = (state: SchemaRegistryState) => state.activeSchema;

export const selectDraftSchema = (state: SchemaRegistryState) => state.draftSchema;

export const selectIsLoading = (state: SchemaRegistryState) =>
  state.isLoading || state.isCreating || state.isUpdating || state.isDeleting;

export const selectError = (state: SchemaRegistryState) => state.error;

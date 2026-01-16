/**
 * useSchemaRegistry Hook
 *
 * Provides easy access to schema registry functionality in React components.
 * Handles initialization, data fetching, and common operations.
 */

import { useEffect, useCallback, useMemo } from 'react';
import { useAuthStore } from '../state/useAuthStore';
import {
  useSchemaRegistryStore,
  selectSchemas,
  selectSchemasByNamespace,
  selectActiveSchema,
  selectDraftSchema,
  selectIsLoading,
  selectError,
} from '../state/useSchemaRegistryStore';
import type {
  SchemaDefinition,
  CreateSchemaInput,
  UpdateSchemaInput,
  FieldDefinition,
  SchemaListFilters,
  ValidationResult,
  CompatibilityResult,
} from '../types/schema';
import {
  SchemaRegistryService,
  DataBindingDeclaration,
} from '../services/SchemaRegistryService';

export interface UseSchemaRegistryReturn {
  // Data
  schemas: SchemaDefinition[];
  activeSchema: SchemaDefinition | null;
  draftSchema: Partial<CreateSchemaInput> | null;

  // Loading states
  isLoading: boolean;
  error: string | null;

  // Actions
  fetchSchemas: (filters?: SchemaListFilters) => Promise<void>;
  getSchema: (namespace: string, name: string) => Promise<SchemaDefinition | null>;
  createSchema: (input: CreateSchemaInput) => Promise<SchemaDefinition>;
  updateSchema: (id: string, updates: UpdateSchemaInput) => Promise<SchemaDefinition>;
  deleteSchema: (id: string) => Promise<void>;

  // Draft management
  setActiveSchema: (schema: SchemaDefinition | null) => void;
  setDraftSchema: (draft: Partial<CreateSchemaInput> | null) => void;
  updateDraft: (updates: Partial<CreateSchemaInput>) => void;
  saveDraft: () => Promise<SchemaDefinition | null>;

  // Validation
  validateData: (schema: SchemaDefinition, data: Record<string, unknown>) => ValidationResult;
  checkCompatibility: (
    schema: SchemaDefinition,
    widgetBinding: DataBindingDeclaration
  ) => CompatibilityResult;

  // Utilities
  getSchemasByNamespace: (namespace: string) => SchemaDefinition[];
  clearError: () => void;
}

/**
 * Hook for working with the schema registry
 *
 * @param options.autoFetch - Automatically fetch schemas on mount (default: true)
 * @param options.namespace - Filter schemas by namespace
 */
export function useSchemaRegistry(options?: {
  autoFetch?: boolean;
  namespace?: string;
}): UseSchemaRegistryReturn {
  const { autoFetch = true, namespace } = options ?? {};

  // Get auth state
  const user = useAuthStore((state) => state.user);
  const userId = user?.id;

  // Get store state and actions
  const store = useSchemaRegistryStore();
  const schemas = useSchemaRegistryStore(selectSchemas);
  const activeSchema = useSchemaRegistryStore(selectActiveSchema);
  const draftSchema = useSchemaRegistryStore(selectDraftSchema);
  const isLoading = useSchemaRegistryStore(selectIsLoading);
  const error = useSchemaRegistryStore(selectError);

  // Initialize service on mount or when user changes
  useEffect(() => {
    if (userId) {
      store.initialize(userId);
    }
  }, [userId, store]);

  // Auto-fetch schemas on mount if enabled
  useEffect(() => {
    if (autoFetch && userId) {
      const filters = namespace ? { namespace } : undefined;
      store.fetchSchemas(filters);
    }
  }, [autoFetch, userId, namespace, store]);

  // Get schemas filtered by namespace
  const getSchemasByNamespace = useCallback(
    (ns: string) => {
      return schemas.filter((s) => s.namespace === ns);
    },
    [schemas]
  );

  // Filter schemas by namespace if provided
  const filteredSchemas = useMemo(() => {
    if (namespace) {
      return schemas.filter((s) => s.namespace === namespace);
    }
    return schemas;
  }, [schemas, namespace]);

  // Save draft as new schema
  const saveDraft = useCallback(async () => {
    const draft = store.draftSchema;
    if (!draft || !draft.namespace || !draft.name || !draft.fields) {
      return null;
    }

    const input: CreateSchemaInput = {
      namespace: draft.namespace,
      name: draft.name,
      displayName: draft.displayName,
      description: draft.description,
      icon: draft.icon,
      fields: draft.fields,
      relationships: draft.relationships,
      visibility: draft.visibility,
    };

    return store.createSchema(input);
  }, [store]);

  // Check field compatibility with widget binding
  const checkCompatibility = useCallback(
    (schema: SchemaDefinition, widgetBinding: DataBindingDeclaration): CompatibilityResult => {
      if (!userId) {
        return {
          compatible: false,
          mappings: [],
          missingRequired: [],
          suggestedMappings: {},
        };
      }

      const service = new SchemaRegistryService(userId);
      return service.checkFieldCompatibility(schema.fields, widgetBinding);
    },
    [userId]
  );

  return {
    // Data
    schemas: filteredSchemas,
    activeSchema,
    draftSchema,

    // Loading states
    isLoading,
    error,

    // Actions
    fetchSchemas: store.fetchSchemas,
    getSchema: store.getSchema,
    createSchema: store.createSchema,
    updateSchema: store.updateSchema,
    deleteSchema: store.deleteSchema,

    // Draft management
    setActiveSchema: store.setActiveSchema,
    setDraftSchema: store.setDraftSchema,
    updateDraft: store.updateDraft,
    saveDraft,

    // Validation
    validateData: store.validateData,
    checkCompatibility,

    // Utilities
    getSchemasByNamespace,
    clearError: store.clearError,
  };
}

/**
 * Hook for working with a specific schema
 */
export function useSchema(namespace: string, name: string) {
  const { getSchema, validateData, isLoading, error } = useSchemaRegistry({
    autoFetch: false,
  });

  const schema = useSchemaRegistryStore((state) =>
    state.schemas.find((s) => s.namespace === namespace && s.name === name)
  );

  useEffect(() => {
    if (!schema) {
      getSchema(namespace, name);
    }
  }, [namespace, name, schema, getSchema]);

  const validate = useCallback(
    (data: Record<string, unknown>) => {
      if (!schema) {
        return { valid: false, errors: [{ field: '_schema', message: 'Schema not loaded', code: 'REQUIRED' as const }] };
      }
      return validateData(schema, data);
    },
    [schema, validateData]
  );

  return {
    schema,
    isLoading,
    error,
    validate,
  };
}

/**
 * Hook for schema builder form state
 */
export function useSchemaBuilder() {
  const store = useSchemaRegistryStore();
  const draftSchema = useSchemaRegistryStore(selectDraftSchema);
  const isCreating = useSchemaRegistryStore((state) => state.isCreating);
  const error = useSchemaRegistryStore(selectError);

  // Initialize empty draft
  const startNewSchema = useCallback(
    (namespace?: string) => {
      store.setDraftSchema({
        namespace: namespace ?? '',
        name: '',
        displayName: '',
        description: '',
        fields: [],
        relationships: [],
        visibility: 'private',
      });
    },
    [store]
  );

  // Edit existing schema
  const editSchema = useCallback(
    (schema: SchemaDefinition) => {
      store.setActiveSchema(schema);
      store.setDraftSchema({
        namespace: schema.namespace,
        name: schema.name,
        displayName: schema.displayName,
        description: schema.description,
        icon: schema.icon,
        fields: schema.fields,
        relationships: schema.relationships,
        visibility: schema.visibility,
      });
    },
    [store]
  );

  // Add a field to draft
  const addField = useCallback(
    (field: FieldDefinition) => {
      const currentFields = draftSchema?.fields ?? [];
      store.updateDraft({
        fields: [...currentFields, field],
      });
    },
    [draftSchema, store]
  );

  // Update a field in draft
  const updateField = useCallback(
    (index: number, updates: Partial<FieldDefinition>) => {
      const currentFields = draftSchema?.fields ?? [];
      const newFields = [...currentFields];
      newFields[index] = { ...newFields[index], ...updates };
      store.updateDraft({ fields: newFields });
    },
    [draftSchema, store]
  );

  // Remove a field from draft
  const removeField = useCallback(
    (index: number) => {
      const currentFields = draftSchema?.fields ?? [];
      store.updateDraft({
        fields: currentFields.filter((_, i) => i !== index),
      });
    },
    [draftSchema, store]
  );

  // Reorder fields
  const reorderFields = useCallback(
    (fromIndex: number, toIndex: number) => {
      const currentFields = draftSchema?.fields ?? [];
      const newFields = [...currentFields];
      const [removed] = newFields.splice(fromIndex, 1);
      newFields.splice(toIndex, 0, removed);
      store.updateDraft({ fields: newFields });
    },
    [draftSchema, store]
  );

  // Cancel editing
  const cancel = useCallback(() => {
    store.setDraftSchema(null);
    store.setActiveSchema(null);
  }, [store]);

  // Save draft
  const save = useCallback(async () => {
    const activeSchema = store.activeSchema;

    if (activeSchema?.id) {
      // Update existing
      return store.updateSchema(activeSchema.id, {
        displayName: draftSchema?.displayName,
        description: draftSchema?.description,
        icon: draftSchema?.icon,
        fields: draftSchema?.fields,
        relationships: draftSchema?.relationships,
        visibility: draftSchema?.visibility,
      });
    } else {
      // Create new
      if (!draftSchema?.namespace || !draftSchema?.name || !draftSchema?.fields) {
        throw new Error('Schema requires namespace, name, and fields');
      }
      return store.createSchema(draftSchema as CreateSchemaInput);
    }
  }, [store, draftSchema]);

  return {
    draft: draftSchema,
    isCreating,
    error,

    // Actions
    startNewSchema,
    editSchema,
    updateDraft: store.updateDraft,
    addField,
    updateField,
    removeField,
    reorderFields,
    cancel,
    save,
  };
}

export default useSchemaRegistry;

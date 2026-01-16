/**
 * Widget Data Binding Hook
 *
 * React hook for managing widget data bindings with support for:
 * - Loading binding configuration
 * - Subscribing to data via DataAPI
 * - Resolving field mappings with graceful degradation
 * - Opening the binding configuration dialog
 */

import { useEffect, useCallback, useState, useMemo, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  getDataAPIService,
  dataSource,
} from '../services/DataAPIService';
import { getSchemaRegistryService } from '../services/SchemaRegistryService';
import { autoMapFields, getCompatibleFields } from '../services/FieldAutoMapper';
import {
  useDataAPIStore,
  useWidgetBinding,
} from '../state/useDataAPIStore';
import type {
  DataSource,
  DataBindingConfig,
  QueryOptions,
  Subscription,
  DataChangeEvent,
  BindingWarning,
  ResolvedData,
} from '../types/data-api';
import type { SchemaDefinition, FieldDefinition } from '../types/schema';
import type { DataBindingDeclaration, ViewWidgetManifest } from '../types/view-widget';

// ============================================
// Types
// ============================================

interface UseWidgetDataBindingOptions {
  /** Widget manifest with dataBinding requirements */
  manifest?: ViewWidgetManifest;
  /** Auto-subscribe to data when binding exists */
  autoSubscribe?: boolean;
  /** Callback when data changes */
  onDataChange?: (data: Record<string, unknown>[], event: DataChangeEvent) => void;
  /** Callback when binding changes */
  onBindingChange?: (binding: DataBindingConfig | null) => void;
}

interface UseWidgetDataBindingResult {
  /** Current binding configuration */
  binding: DataBindingConfig | null;
  /** Resolved data with mapped field values */
  data: ResolvedData | null;
  /** Raw data records */
  rawData: Record<string, unknown>[];
  /** Loading state */
  loading: boolean;
  /** Error message if any */
  error: string | null;
  /** Warnings for missing/incompatible fields */
  warnings: BindingWarning[];
  /** Whether the widget has a binding configured */
  hasBinding: boolean;
  /** Whether data is currently connected (subscribed) */
  isConnected: boolean;
  /** Schema definition for the bound schema */
  schema: SchemaDefinition | null;
  /** Open binding configuration dialog */
  configure: () => void;
  /** Remove current binding */
  removeBinding: () => Promise<void>;
  /** Manually refresh data */
  refresh: () => Promise<void>;
  /** Get the value for a specific widget role */
  getField: <T = unknown>(record: Record<string, unknown>, role: string) => T | null;
  /** Check if a required field is missing */
  isMissingRequired: boolean;
}

// ============================================
// Dialog State (Module-level for global access)
// ============================================

type DialogOpenCallback = (
  widgetInstanceId: string,
  binding: DataBindingConfig | null,
  manifest?: ViewWidgetManifest
) => void;

let dialogOpenCallback: DialogOpenCallback | null = null;

export function registerDataBindingDialog(callback: DialogOpenCallback) {
  dialogOpenCallback = callback;
}

export function unregisterDataBindingDialog() {
  dialogOpenCallback = null;
}

// ============================================
// Main Hook
// ============================================

export function useWidgetDataBinding(
  widgetInstanceId: string,
  options: UseWidgetDataBindingOptions = {}
): UseWidgetDataBindingResult {
  const { manifest, autoSubscribe = true, onDataChange, onBindingChange } = options;
  const { user } = useAuth();
  const store = useDataAPIStore();

  // State
  const [binding, setBinding] = useState<DataBindingConfig | null>(null);
  const [rawData, setRawData] = useState<Record<string, unknown>[]>([]);
  const [schema, setSchema] = useState<SchemaDefinition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<BindingWarning[]>([]);
  const [isConnected, setIsConnected] = useState(false);

  // Refs for cleanup
  const subscriptionRef = useRef<Subscription | null>(null);

  // Store binding from Zustand (fallback)
  const storeBinding = useWidgetBinding(widgetInstanceId);

  // ============================================
  // Load Binding Configuration
  // ============================================

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    const loadBinding = async () => {
      setLoading(true);
      setError(null);

      try {
        const service = getDataAPIService(user.id);
        const loadedBinding = await service.getBinding(widgetInstanceId);

        setBinding(loadedBinding);
        onBindingChange?.(loadedBinding);

        // Update store
        if (loadedBinding) {
          store.setBinding(widgetInstanceId, loadedBinding);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load binding');
      } finally {
        setLoading(false);
      }
    };

    loadBinding();
  }, [user?.id, widgetInstanceId]);

  // ============================================
  // Load Schema When Binding Changes
  // ============================================

  useEffect(() => {
    if (!user?.id || !binding) {
      setSchema(null);
      return;
    }

    const loadSchema = async () => {
      try {
        const schemaService = getSchemaRegistryService(user.id);
        const [namespace, ...nameParts] = binding.source.schema.split('.');
        const schemaName = nameParts.join('.');

        const loadedSchema = await schemaService.getSchema(namespace, schemaName);
        setSchema(loadedSchema);
      } catch (err) {
        console.error('Failed to load schema:', err);
        setSchema(null);
      }
    };

    loadSchema();
  }, [user?.id, binding?.source.schema]);

  // ============================================
  // Subscribe to Data
  // ============================================

  useEffect(() => {
    if (!user?.id || !binding || !autoSubscribe) {
      return;
    }

    // Unsubscribe from previous
    if (subscriptionRef.current) {
      subscriptionRef.current.unsubscribe();
      subscriptionRef.current = null;
    }

    const service = getDataAPIService(user.id);
    const subscription = service.subscribe<Record<string, unknown>>(
      binding.source,
      (records, event) => {
        setRawData(records);
        setIsConnected(true);
        onDataChange?.(records, event);
      },
      binding.defaultQuery
    );

    subscriptionRef.current = subscription;
    store.addSubscription(`widget:${widgetInstanceId}`, subscription);

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
        subscriptionRef.current = null;
      }
      store.removeSubscription(`widget:${widgetInstanceId}`);
      setIsConnected(false);
    };
  }, [user?.id, binding, autoSubscribe, widgetInstanceId]);

  // ============================================
  // Resolve Field Mappings
  // ============================================

  const resolvedData = useMemo((): ResolvedData | null => {
    if (!binding || !schema || rawData.length === 0) {
      return null;
    }

    const service = getDataAPIService(user?.id ?? '');
    const allWarnings: BindingWarning[] = [];
    const allValues: Record<string, unknown>[] = [];

    for (const record of rawData) {
      const resolved = service.resolveBindings(
        record,
        binding.mappings,
        schema.fields
      );
      allValues.push(resolved.values);
      allWarnings.push(...resolved.warnings);
    }

    // Deduplicate warnings
    const uniqueWarnings = allWarnings.filter(
      (w, i, arr) =>
        arr.findIndex(
          (x) => x.role === w.role && x.field === w.field && x.code === w.code
        ) === i
    );

    setWarnings(uniqueWarnings);

    // Return first record's values for single record use case
    // For list cardinality, consumers should iterate over rawData and use getField
    return {
      values: allValues[0] ?? {},
      warnings: uniqueWarnings,
    };
  }, [binding, schema, rawData, user?.id]);

  // ============================================
  // Check for Missing Required Fields
  // ============================================

  const isMissingRequired = useMemo(() => {
    if (!manifest?.dataBinding || !binding) {
      return false;
    }

    const requiredRoles = manifest.dataBinding.requiredFields.map((f) => f.role);
    const mappedRoles = Object.keys(binding.mappings);

    return requiredRoles.some((role) => !mappedRoles.includes(role));
  }, [manifest, binding]);

  // ============================================
  // Actions
  // ============================================

  const configure = useCallback(() => {
    if (dialogOpenCallback) {
      dialogOpenCallback(widgetInstanceId, binding, manifest);
    } else {
      console.warn('Data binding dialog not registered');
    }
  }, [widgetInstanceId, binding, manifest]);

  const removeBinding = useCallback(async () => {
    if (!user?.id) return;

    try {
      // Note: Would need a delete method on DataAPIService
      // For now, just clear local state
      setBinding(null);
      store.removeBinding(widgetInstanceId);
      setRawData([]);
      setSchema(null);
      setWarnings([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove binding');
    }
  }, [user?.id, widgetInstanceId]);

  const refresh = useCallback(async () => {
    if (!user?.id || !binding) return;

    setLoading(true);
    try {
      const service = getDataAPIService(user.id);
      const result = await service.query<Record<string, unknown>>(
        binding.source,
        binding.defaultQuery
      );
      setRawData(result.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh data');
    } finally {
      setLoading(false);
    }
  }, [user?.id, binding]);

  const getField = useCallback(
    <T = unknown>(record: Record<string, unknown>, role: string): T | null => {
      if (!binding) return null;
      const fieldName = binding.mappings[role];
      if (!fieldName) return null;
      return (record[fieldName] as T) ?? null;
    },
    [binding]
  );

  // ============================================
  // Return
  // ============================================

  return {
    binding: binding ?? storeBinding,
    data: resolvedData,
    rawData,
    loading,
    error,
    warnings,
    hasBinding: binding !== null || storeBinding !== null,
    isConnected,
    schema,
    configure,
    removeBinding,
    refresh,
    getField,
    isMissingRequired,
  };
}

// ============================================
// Helper Hook: useBindingStatus
// ============================================

export function useBindingStatus(widgetInstanceId: string): {
  hasBinding: boolean;
  isConfigured: boolean;
  warningCount: number;
} {
  const binding = useWidgetBinding(widgetInstanceId);

  return {
    hasBinding: binding !== null,
    isConfigured: binding !== null && Object.keys(binding.mappings).length > 0,
    warningCount: 0, // Would need to track warnings separately
  };
}

// ============================================
// Helper Hook: useAutoMapping
// ============================================

export function useAutoMapping(
  manifest: ViewWidgetManifest | undefined,
  schema: SchemaDefinition | null
): {
  suggestedMappings: Record<string, string>;
  confidence: number;
  unmappedRequired: string[];
  unmappedOptional: string[];
} {
  return useMemo(() => {
    if (!manifest?.dataBinding || !schema) {
      return {
        suggestedMappings: {},
        confidence: 0,
        unmappedRequired: [],
        unmappedOptional: [],
      };
    }

    const result = autoMapFields(manifest.dataBinding, schema.fields);

    return {
      suggestedMappings: result.mappings,
      confidence: result.confidence,
      unmappedRequired: result.unmappedRequired,
      unmappedOptional: result.unmappedOptional,
    };
  }, [manifest, schema]);
}

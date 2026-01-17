/**
 * BaseViewWidget Component
 *
 * A higher-order component that provides data binding context to view widgets.
 * Uses the useDataBinding hook internally and exposes a clean context to children
 * via render props pattern.
 *
 * Features:
 * - Automatic data binding via useDataBinding hook
 * - Lifecycle callbacks (onDataChange, onError, onReady, onBound)
 * - Feature flags based on manifest
 * - Field value helpers and formatting
 * - Selection state management
 */

import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { useDataBinding } from '../../hooks/useDataBinding';
import type { FieldType } from '../../types/schema';
import type { ViewWidgetManifest, DataFeature } from '../../types/view-widget';
import type {
  BaseViewWidgetProps,
  ViewWidgetContext,
} from './types';

// ============================================
// Field Formatting Utilities
// ============================================

/**
 * Format a field value based on its type
 */
function formatFieldValue(
  value: unknown,
  type: FieldType,
  locale = 'en-US'
): string {
  if (value === null || value === undefined) {
    return '';
  }

  switch (type) {
    case 'text':
    case 'richtext':
      return String(value);

    case 'number':
      if (typeof value === 'number') {
        return new Intl.NumberFormat(locale).format(value);
      }
      return String(value);

    case 'boolean':
      return value ? 'Yes' : 'No';

    case 'date':
      if (value instanceof Date) {
        return new Intl.DateTimeFormat(locale, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(value);
      }
      if (typeof value === 'string') {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return new Intl.DateTimeFormat(locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
          }).format(date);
        }
      }
      return String(value);

    case 'datetime':
      if (value instanceof Date) {
        return new Intl.DateTimeFormat(locale, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }).format(value);
      }
      if (typeof value === 'string') {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          return new Intl.DateTimeFormat(locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }).format(date);
        }
      }
      return String(value);

    case 'url':
      return String(value);

    case 'email':
      return String(value);

    case 'asset_ref':
      // Return the asset ID/path
      return String(value);

    case 'enum':
      return String(value);

    case 'enum_multi':
      if (Array.isArray(value)) {
        return value.join(', ');
      }
      return String(value);

    case 'relation':
      // For relations, try to get display field or ID
      if (typeof value === 'object' && value !== null) {
        const obj = value as Record<string, unknown>;
        return String(obj.name || obj.title || obj.id || '');
      }
      return String(value);

    case 'json':
      return JSON.stringify(value, null, 2);

    default:
      return String(value);
  }
}

// ============================================
// BaseViewWidget Component
// ============================================

export function BaseViewWidget<T extends Record<string, unknown> = Record<string, unknown>>({
  instanceId,
  binding,
  manifest,
  children,
  onDataChange,
  onError,
  onReady,
  onBound,
}: BaseViewWidgetProps<T>): React.ReactElement {
  // Track ready and bound states
  const [isReady, setIsReady] = useState(false);
  const [isBound, setIsBound] = useState(false);

  // Previous data ref for change detection
  const prevDataRef = useRef<T[]>([]);
  const prevErrorRef = useRef<string | null>(null);

  // Use the data binding hook
  const dataBinding = useDataBinding<T>(binding);

  // Extract features from manifest
  const features = manifest.dataBinding.features;

  // Feature checks
  const canSearch = features.includes('search');
  const canFilter = features.includes('filter');
  const canSort = features.includes('sort');
  const canCreate = features.includes('create');
  const canEdit = features.includes('edit_inline');
  const canDelete = features.includes('delete');
  const canPaginate = features.includes('paginate');

  // Cardinality checks
  const isSingleRecord = manifest.dataBinding.cardinality === 'single';
  const isListRecord = manifest.dataBinding.cardinality === 'list';

  // Build field type lookup from manifest
  const fieldTypeLookup = useMemo(() => {
    const lookup: Record<string, FieldType> = {};
    const allFields = [
      ...manifest.dataBinding.requiredFields,
      ...manifest.dataBinding.optionalFields,
    ];
    for (const field of allFields) {
      // Use first compatible type as the primary type
      if (field.types.length > 0) {
        lookup[field.role] = field.types[0];
      }
    }
    return lookup;
  }, [manifest]);

  // Build field label lookup
  const fieldLabelLookup = useMemo(() => {
    const lookup: Record<string, string> = {};
    const allFields = [
      ...manifest.dataBinding.requiredFields,
      ...manifest.dataBinding.optionalFields,
    ];
    for (const field of allFields) {
      lookup[field.role] = field.description || field.role;
    }
    return lookup;
  }, [manifest]);

  // Build required field set
  const requiredFieldSet = useMemo(() => {
    return new Set(manifest.dataBinding.requiredFields.map((f) => f.role));
  }, [manifest]);

  // Get field value helper
  const getFieldValue = useCallback(
    (record: T, role: string): unknown => {
      return dataBinding.getMappedField(role, record);
    },
    [dataBinding]
  );

  // Format field helper
  const formatField = useCallback(
    (value: unknown, type: FieldType): string => {
      return formatFieldValue(value, type);
    },
    []
  );

  // Get field type helper
  const getFieldType = useCallback(
    (role: string): FieldType | null => {
      return fieldTypeLookup[role] ?? null;
    },
    [fieldTypeLookup]
  );

  // Get field label helper
  const getFieldLabel = useCallback(
    (role: string): string => {
      return fieldLabelLookup[role] ?? role;
    },
    [fieldLabelLookup]
  );

  // Is field required helper
  const isFieldRequired = useCallback(
    (role: string): boolean => {
      return requiredFieldSet.has(role);
    },
    [requiredFieldSet]
  );

  // Handle data changes
  useEffect(() => {
    if (dataBinding.data !== prevDataRef.current) {
      prevDataRef.current = dataBinding.data;
      onDataChange?.(dataBinding.data);
    }
  }, [dataBinding.data, onDataChange]);

  // Handle errors
  useEffect(() => {
    if (dataBinding.error !== prevErrorRef.current) {
      prevErrorRef.current = dataBinding.error;
      if (dataBinding.error) {
        onError?.(new Error(dataBinding.error));
      }
    }
  }, [dataBinding.error, onError]);

  // Update ready state
  useEffect(() => {
    const ready = !dataBinding.isLoading && !dataBinding.error;
    if (ready !== isReady) {
      setIsReady(ready);
      onReady?.(ready);
    }
  }, [dataBinding.isLoading, dataBinding.error, isReady, onReady]);

  // Update bound state
  useEffect(() => {
    const bound = dataBinding.data.length > 0 || !dataBinding.isLoading;
    if (bound !== isBound) {
      setIsBound(bound);
      onBound?.(bound);
    }
  }, [dataBinding.data.length, dataBinding.isLoading, isBound, onBound]);

  // Build the context object
  const context: ViewWidgetContext<T> = useMemo(
    () => ({
      // From useDataBinding
      ...dataBinding,

      // Manifest info
      manifest,
      instanceId,

      // Lifecycle state
      isReady,
      isBound,

      // Feature checks
      canSearch,
      canFilter,
      canSort,
      canCreate,
      canEdit,
      canDelete,
      canPaginate,

      // Cardinality
      isSingleRecord,
      isListRecord,

      // UI Helpers
      getFieldValue,
      formatField,

      // Field metadata
      getFieldType,
      getFieldLabel,
      isFieldRequired,
    }),
    [
      dataBinding,
      manifest,
      instanceId,
      isReady,
      isBound,
      canSearch,
      canFilter,
      canSort,
      canCreate,
      canEdit,
      canDelete,
      canPaginate,
      isSingleRecord,
      isListRecord,
      getFieldValue,
      formatField,
      getFieldType,
      getFieldLabel,
      isFieldRequired,
    ]
  );

  // Render children with context
  return <>{children(context)}</>;
}

// ============================================
// Higher-Order Component Version
// ============================================

export interface WithViewWidgetProps<T = Record<string, unknown>> {
  context: ViewWidgetContext<T>;
}

/**
 * Higher-order component that injects view widget context
 */
export function withViewWidget<
  T extends Record<string, unknown> = Record<string, unknown>,
  P extends WithViewWidgetProps<T> = WithViewWidgetProps<T>,
>(
  WrappedComponent: React.ComponentType<P>,
  manifest: ViewWidgetManifest
): React.FC<Omit<P, 'context'> & { instanceId: string; binding: BaseViewWidgetProps<T>['binding'] }> {
  const displayName = WrappedComponent.displayName || WrappedComponent.name || 'Component';

  const WithViewWidgetComponent: React.FC<
    Omit<P, 'context'> & { instanceId: string; binding: BaseViewWidgetProps<T>['binding'] }
  > = (props) => {
    const { instanceId, binding, ...rest } = props;

    return (
      <BaseViewWidget<T>
        instanceId={instanceId}
        binding={binding}
        manifest={manifest}
      >
        {(context) => <WrappedComponent {...(rest as unknown as P)} context={context} />}
      </BaseViewWidget>
    );
  };

  WithViewWidgetComponent.displayName = `withViewWidget(${displayName})`;

  return WithViewWidgetComponent;
}

// ============================================
// Exports
// ============================================

export default BaseViewWidget;

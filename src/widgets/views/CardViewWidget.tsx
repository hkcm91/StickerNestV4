/**
 * CardViewWidget
 *
 * A view widget that displays a single record as a styled card.
 * Supports inline editing, actions, and multiple visual variants.
 *
 * Uses BaseViewWidget and useDataBinding (placeholder imports until available).
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import type { FieldType } from '../../types/schema';
import type { ViewWidgetManifest, CARD_VIEW_MANIFEST } from '../../types/view-widget';
import { FieldRenderer } from './components/FieldRenderer';
import { ViewWidgetShell } from './components/ViewWidgetShell';
import {
  viewThemeVars,
  cardStyles,
  buttonStyles,
  skeletonStyles,
  injectViewWidgetStyles,
} from './styles';

import { useDataBinding as useDataBindingHook, type QueryFilter } from '../../hooks/useDataBinding';

// ============================================
// Types
// ============================================

export interface CardViewWidgetProps {
  /** Unique instance ID */
  instanceId: string;
  /** Data source identifier (schema namespace.name) */
  source: string;
  /** Field mappings: widget role -> schema field */
  mappings?: Record<string, string>;
  /** Specific record ID to display */
  recordId?: string;

  // Styling
  /** Visual variant */
  variant?: 'default' | 'compact' | 'detailed';
  /** Show header image */
  showImage?: boolean;
  /** Show action buttons */
  showActions?: boolean;

  // Events
  /** Callback when card is selected/clicked */
  onSelect?: (record: Record<string, unknown>) => void;
  /** Callback when an action is triggered */
  onAction?: (action: string, record: Record<string, unknown>) => void;

  /** Custom className */
  className?: string;
  /** Custom style */
  style?: React.CSSProperties;
}

// ============================================
// Loading Skeleton
// ============================================

const CardSkeleton: React.FC<{ variant: string }> = ({ variant }) => (
  <div style={{ padding: viewThemeVars.spacing.lg }}>
    {variant !== 'compact' && (
      <div
        className="view-widget-skeleton"
        style={{
          ...skeletonStyles.base,
          ...skeletonStyles.image,
          marginBottom: viewThemeVars.spacing.md,
        }}
      />
    )}
    <div
      className="view-widget-skeleton"
      style={{
        ...skeletonStyles.base,
        ...skeletonStyles.title,
        marginBottom: viewThemeVars.spacing.sm,
      }}
    />
    <div
      className="view-widget-skeleton"
      style={{
        ...skeletonStyles.base,
        ...skeletonStyles.text,
        width: '100%',
        marginBottom: viewThemeVars.spacing.xs,
      }}
    />
    <div
      className="view-widget-skeleton"
      style={{
        ...skeletonStyles.base,
        ...skeletonStyles.text,
        width: '80%',
      }}
    />
  </div>
);

// ============================================
// Editable Field Component
// ============================================

interface EditableFieldProps {
  value: unknown;
  type: FieldType;
  editing: boolean;
  onSave: (value: unknown) => void;
  style?: React.CSSProperties;
}

const EditableField: React.FC<EditableFieldProps> = ({
  value,
  type,
  editing,
  onSave,
  style,
}) => {
  const [editValue, setEditValue] = useState(value);

  useEffect(() => {
    setEditValue(value);
  }, [value]);

  if (!editing) {
    return <FieldRenderer value={value} type={type} style={style} />;
  }

  // Simple text input for editing
  if (type === 'text' || type === 'richtext') {
    return (
      <input
        type="text"
        value={String(editValue || '')}
        onChange={(e) => setEditValue(e.target.value)}
        onBlur={() => onSave(editValue)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') onSave(editValue);
          if (e.key === 'Escape') setEditValue(value);
        }}
        autoFocus
        style={{
          width: '100%',
          padding: `${viewThemeVars.spacing.xs} ${viewThemeVars.spacing.sm}`,
          background: viewThemeVars.color.bgTertiary,
          color: viewThemeVars.color.textPrimary,
          border: `1px solid ${viewThemeVars.color.accent}`,
          borderRadius: viewThemeVars.radius.sm,
          fontSize: 'inherit',
          outline: 'none',
          ...style,
        }}
      />
    );
  }

  // For other types, just render normally
  return <FieldRenderer value={value} type={type} style={style} />;
};

// ============================================
// Action Buttons
// ============================================

interface ActionButtonsProps {
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  editing?: boolean;
}

const ActionButtons: React.FC<ActionButtonsProps> = ({
  onEdit,
  onDuplicate,
  onDelete,
  editing,
}) => (
  <div style={cardStyles.actions}>
    {onEdit && (
      <button
        onClick={onEdit}
        style={{
          ...buttonStyles.ghost,
          color: editing ? viewThemeVars.color.accent : viewThemeVars.color.textSecondary,
        }}
        className="view-widget-btn"
        title={editing ? 'Done editing' : 'Edit'}
      >
        {editing ? '\u2713 Done' : '\u270E Edit'}
      </button>
    )}
    {onDuplicate && (
      <button
        onClick={onDuplicate}
        style={buttonStyles.ghost}
        className="view-widget-btn"
        title="Duplicate"
      >
        \u2398 Duplicate
      </button>
    )}
    {onDelete && (
      <button
        onClick={onDelete}
        style={{
          ...buttonStyles.ghost,
          color: viewThemeVars.color.error,
        }}
        className="view-widget-btn"
        title="Delete"
      >
        \u2715 Delete
      </button>
    )}
  </div>
);

// ============================================
// Main Component
// ============================================

export const CardViewWidget: React.FC<CardViewWidgetProps> = ({
  instanceId,
  source,
  mappings = {},
  recordId,

  // Styling
  variant = 'default',
  showImage = true,
  showActions = true,

  // Events
  onSelect,
  onAction,

  className = '',
  style,
}) => {
  // Inject styles
  useEffect(() => {
    injectViewWidgetStyles();
  }, []);

  // Build initial query with record ID filter if provided
  const initialQuery = useMemo(() => {
    if (recordId) {
      return {
        filters: [{ field: 'id', operator: 'eq' as const, value: recordId }],
        limit: 1,
      };
    }
    return { limit: 1 };
  }, [recordId]);

  // Data binding - uses real hook
  const binding = useDataBindingHook<Record<string, unknown>>({
    source,
    mappings,
    features: ['edit_inline'],
    initialQuery,
    autoFetch: true,
    subscribe: false,
  });

  // Extract first record for card view (single cardinality)
  const data = binding.data[0] || null;
  const loading = binding.isLoading;
  const error = binding.error;
  const update = binding.update;
  const refresh = binding.refetch;

  // Editing state
  const [editing, setEditing] = useState(false);
  const [editingField, setEditingField] = useState<string | null>(null);

  // Get mapped values
  const getMappedValue = useCallback(
    (role: string): unknown => {
      if (!data) return null;
      const fieldName = mappings[role] || role;
      return data[fieldName];
    },
    [data, mappings]
  );

  // Get field type (placeholder - will come from schema)
  const getFieldType = useCallback((role: string): FieldType => {
    // Map common roles to types
    const roleTypes: Record<string, FieldType> = {
      title: 'text',
      description: 'richtext',
      image: 'asset_ref',
      created_at: 'datetime',
      updated_at: 'datetime',
      tags: 'enum_multi',
      status: 'enum',
    };
    return roleTypes[role] || 'text';
  }, []);

  // Handle field save
  const handleFieldSave = useCallback(
    async (role: string, value: unknown) => {
      if (!data?.id) return;
      const fieldName = mappings[role] || role;
      await update(String(data.id), { [fieldName]: value });
      setEditingField(null);
    },
    [data?.id, mappings, update]
  );

  // Action handlers
  const handleEdit = useCallback(() => {
    setEditing(!editing);
    if (editing) {
      setEditingField(null);
    }
  }, [editing]);

  const handleDuplicate = useCallback(() => {
    if (data) {
      onAction?.('duplicate', data);
    }
  }, [data, onAction]);

  const handleDelete = useCallback(() => {
    if (data && confirm('Are you sure you want to delete this record?')) {
      onAction?.('delete', data);
    }
  }, [data, onAction]);

  const handleSelect = useCallback(() => {
    if (data && !editing) {
      onSelect?.(data);
    }
  }, [data, editing, onSelect]);

  // Extract display values
  const title = getMappedValue('title');
  const description = getMappedValue('description');
  const image = getMappedValue('image');

  // Variant-specific styles
  const getContentStyle = useMemo((): React.CSSProperties => {
    switch (variant) {
      case 'compact':
        return {
          display: 'flex',
          alignItems: 'center',
          gap: viewThemeVars.spacing.md,
          padding: viewThemeVars.spacing.md,
        };
      case 'detailed':
        return {
          padding: viewThemeVars.spacing.xl,
        };
      default:
        return {
          padding: viewThemeVars.spacing.lg,
        };
    }
  }, [variant]);

  return (
    <ViewWidgetShell
      variant="glass"
      loading={loading}
      error={error}
      isEmpty={!data}
      emptyMessage="No record found"
      className={className}
      style={style}
    >
      <div
        onClick={handleSelect}
        style={{
          ...getContentStyle,
          cursor: editing ? 'default' : 'pointer',
        }}
      >
        {/* Image (not shown in compact mode) */}
        {showImage && image && variant !== 'compact' && (
          <img
            src={String(image)}
            alt={String(title) || 'Card image'}
            style={{
              ...cardStyles.image,
              height: variant === 'detailed' ? '180px' : '140px',
              marginBottom: viewThemeVars.spacing.md,
            }}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        )}

        {/* Compact mode thumbnail */}
        {showImage && image && variant === 'compact' && (
          <img
            src={String(image)}
            alt={String(title) || 'Card image'}
            style={{
              width: '48px',
              height: '48px',
              objectFit: 'cover',
              borderRadius: viewThemeVars.radius.md,
              flexShrink: 0,
            }}
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        )}

        {/* Content */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Title */}
          {title !== null && title !== undefined && (
            <h3
              onClick={(e) => {
                if (editing) {
                  e.stopPropagation();
                  setEditingField('title');
                }
              }}
              style={{
                ...cardStyles.title,
                marginBottom: variant === 'compact' ? 0 : viewThemeVars.spacing.sm,
                fontSize: variant === 'detailed' ? '20px' : '16px',
                cursor: editing ? 'text' : 'inherit',
              }}
            >
              <EditableField
                value={title}
                type={getFieldType('title')}
                editing={editingField === 'title'}
                onSave={(value) => handleFieldSave('title', value)}
              />
            </h3>
          )}

          {/* Description (not in compact mode) */}
          {description && variant !== 'compact' && (
            <p
              onClick={(e) => {
                if (editing) {
                  e.stopPropagation();
                  setEditingField('description');
                }
              }}
              style={{
                ...cardStyles.description,
                WebkitLineClamp: variant === 'detailed' ? 5 : 3,
                cursor: editing ? 'text' : 'inherit',
              }}
            >
              <EditableField
                value={description}
                type={getFieldType('description')}
                editing={editingField === 'description'}
                onSave={(value) => handleFieldSave('description', value)}
              />
            </p>
          )}

          {/* Metadata (detailed mode only) */}
          {variant === 'detailed' && data && (
            <div
              style={{
                ...cardStyles.metadata,
                marginTop: viewThemeVars.spacing.md,
              }}
            >
              {data.created_at && (
                <span>
                  Created: <FieldRenderer value={data.created_at} type="datetime" />
                </span>
              )}
              {data.updated_at && (
                <span>
                  Updated: <FieldRenderer value={data.updated_at} type="datetime" />
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      {showActions && data && (
        <div style={{ padding: `0 ${viewThemeVars.spacing.lg} ${viewThemeVars.spacing.md}` }}>
          <ActionButtons
            onEdit={handleEdit}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            editing={editing}
          />
        </div>
      )}
    </ViewWidgetShell>
  );
};

CardViewWidget.displayName = 'CardViewWidget';

export default CardViewWidget;

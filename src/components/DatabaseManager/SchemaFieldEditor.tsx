/**
 * StickerNest v2 - Schema Field Editor
 *
 * Editable list of fields for schema creation/editing.
 * Features:
 * - Add/remove fields
 * - Field name, type, required toggle
 * - Drag to reorder (future)
 */

import React, { useCallback } from 'react';
import { Trash2, GripVertical } from 'lucide-react';
import type { FieldDefinition, FieldType } from '../../types/schema';
import { FIELD_TYPE_METADATA } from '../../types/schema';
import { FieldTypeIcon } from './shared/FieldTypeIcon';

// ============================================
// Types
// ============================================

interface SchemaFieldEditorProps {
  /** List of field definitions */
  fields: FieldDefinition[];
  /** Update a field at index */
  onUpdateField: (index: number, updates: Partial<FieldDefinition>) => void;
  /** Remove a field at index */
  onRemoveField: (index: number) => void;
}

// ============================================
// Constants
// ============================================

const FIELD_TYPES: FieldType[] = [
  'text',
  'richtext',
  'number',
  'boolean',
  'date',
  'datetime',
  'url',
  'email',
  'enum',
  'enum_multi',
  'asset_ref',
  'relation',
  'json',
];

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginBottom: 12,
  },

  fieldRow: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    padding: 10,
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
  },

  dragHandle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 32,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.3))',
    cursor: 'grab',
    flexShrink: 0,
    marginTop: 2,
  },

  fieldContent: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    minWidth: 0,
  },

  fieldRowTop: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
  },

  input: {
    flex: 1,
    padding: '6px 10px',
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 4,
    outline: 'none',
    minWidth: 0,
  },

  select: {
    padding: '6px 10px',
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 4,
    outline: 'none',
    cursor: 'pointer',
    minWidth: 100,
  },

  fieldRowBottom: {
    display: 'flex',
    gap: 12,
    alignItems: 'center',
    paddingLeft: 2,
  },

  checkbox: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    cursor: 'pointer',
  },

  checkboxInput: {
    width: 14,
    height: 14,
    cursor: 'pointer',
    accentColor: 'var(--dm-accent, #8b5cf6)',
  },

  displayNameInput: {
    flex: 1,
    padding: '4px 8px',
    fontSize: 11,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    background: 'transparent',
    border: '1px solid transparent',
    borderRadius: 4,
    outline: 'none',
    minWidth: 0,
  },

  removeButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    background: 'transparent',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    transition: 'all 150ms ease',
    flexShrink: 0,
    marginTop: 2,
  },

  optionsInput: {
    flex: 1,
    padding: '4px 8px',
    fontSize: 11,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 4,
    outline: 'none',
  },

  optionsLabel: {
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    marginRight: 8,
    flexShrink: 0,
  },

  emptyState: {
    padding: '20px',
    textAlign: 'center',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    fontSize: 12,
  },
};

// ============================================
// Component
// ============================================

export const SchemaFieldEditor: React.FC<SchemaFieldEditorProps> = ({
  fields,
  onUpdateField,
  onRemoveField,
}) => {
  // Convert name to snake_case
  const handleNameChange = useCallback(
    (index: number, value: string) => {
      const snakeCase = value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      onUpdateField(index, { name: snakeCase });
    },
    [onUpdateField]
  );

  // Handle type change
  const handleTypeChange = useCallback(
    (index: number, type: FieldType) => {
      const updates: Partial<FieldDefinition> = { type };

      // Clear type-specific options when type changes
      if (type !== 'enum' && type !== 'enum_multi') {
        updates.options = undefined;
      }

      onUpdateField(index, updates);
    },
    [onUpdateField]
  );

  // Handle options change for enum fields
  const handleOptionsChange = useCallback(
    (index: number, value: string) => {
      const options = value
        .split(',')
        .map((o) => o.trim())
        .filter((o) => o.length > 0);
      onUpdateField(index, { options });
    },
    [onUpdateField]
  );

  if (fields.length === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.emptyState}>
          No fields defined. Add at least one field.
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {fields.map((field, index) => {
        const showOptions =
          field.type === 'enum' || field.type === 'enum_multi';

        return (
          <div key={index} style={styles.fieldRow}>
            {/* Drag Handle (visual only for now) */}
            <div style={styles.dragHandle}>
              <GripVertical size={14} />
            </div>

            {/* Field Content */}
            <div style={styles.fieldContent}>
              {/* Top Row: Name, Type */}
              <div style={styles.fieldRowTop}>
                <input
                  type="text"
                  value={field.name}
                  onChange={(e) => handleNameChange(index, e.target.value)}
                  placeholder="field_name"
                  style={styles.input}
                />

                <select
                  value={field.type}
                  onChange={(e) =>
                    handleTypeChange(index, e.target.value as FieldType)
                  }
                  style={styles.select}
                >
                  {FIELD_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {FIELD_TYPE_METADATA[type]?.label ?? type}
                    </option>
                  ))}
                </select>
              </div>

              {/* Bottom Row: Required, Display Name */}
              <div style={styles.fieldRowBottom}>
                <label style={styles.checkbox}>
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(e) =>
                      onUpdateField(index, { required: e.target.checked })
                    }
                    style={styles.checkboxInput}
                  />
                  Required
                </label>

                <input
                  type="text"
                  value={field.displayName ?? ''}
                  onChange={(e) =>
                    onUpdateField(index, { displayName: e.target.value || undefined })
                  }
                  placeholder="Display Name"
                  style={styles.displayNameInput}
                />
              </div>

              {/* Options Row (for enum types) */}
              {showOptions && (
                <div style={styles.fieldRowBottom}>
                  <span style={styles.optionsLabel}>Options:</span>
                  <input
                    type="text"
                    value={field.options?.join(', ') ?? ''}
                    onChange={(e) => handleOptionsChange(index, e.target.value)}
                    placeholder="option1, option2, option3"
                    style={styles.optionsInput}
                  />
                </div>
              )}
            </div>

            {/* Remove Button */}
            <button
              style={styles.removeButton}
              onClick={() => onRemoveField(index)}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                e.currentTarget.style.color = '#ef4444';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--dm-text-muted)';
              }}
              aria-label="Remove field"
              title="Remove field"
            >
              <Trash2 size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export default SchemaFieldEditor;

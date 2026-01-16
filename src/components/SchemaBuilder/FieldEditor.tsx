/**
 * FieldEditor Component
 *
 * Detailed editor for configuring individual field properties.
 */

import React from 'react';
import type { FieldDefinition, FieldType } from '../../types/schema';
import { FIELD_TYPE_METADATA } from '../../types/schema';
import styles from './SchemaBuilder.module.css';

export interface FieldEditorProps {
  field: FieldDefinition;
  onChange: (updates: Partial<FieldDefinition>) => void;
  onClose: () => void;
}

export function FieldEditor({ field, onChange, onClose }: FieldEditorProps) {
  const metadata = FIELD_TYPE_METADATA[field.type];

  const handleOptionsChange = (value: string) => {
    const options = value.split('\n').map((o) => o.trim()).filter(Boolean);
    onChange({ options });
  };

  return (
    <div className={styles.fieldEditor}>
      <header className={styles.editorHeader}>
        <h3>Edit Field</h3>
        <button className={styles.closeButton} onClick={onClose}>
          ×
        </button>
      </header>

      <div className={styles.editorContent}>
        {/* Field Name */}
        <div className={styles.editorField}>
          <label htmlFor="fieldName">Field Name (key)</label>
          <input
            id="fieldName"
            type="text"
            value={field.name}
            onChange={(e) =>
              onChange({ name: e.target.value.toLowerCase().replace(/\s+/g, '_') })
            }
            placeholder="field_name"
          />
          <small>Use snake_case (lowercase with underscores)</small>
        </div>

        {/* Display Name */}
        <div className={styles.editorField}>
          <label htmlFor="displayName">Display Name</label>
          <input
            id="displayName"
            type="text"
            value={field.displayName ?? ''}
            onChange={(e) => onChange({ displayName: e.target.value })}
            placeholder="Human-readable label"
          />
        </div>

        {/* Description */}
        <div className={styles.editorField}>
          <label htmlFor="description">Description / Help Text</label>
          <input
            id="description"
            type="text"
            value={field.description ?? ''}
            onChange={(e) => onChange({ description: e.target.value })}
            placeholder="Help text for users"
          />
        </div>

        {/* Required */}
        <div className={styles.editorFieldCheckbox}>
          <input
            id="required"
            type="checkbox"
            checked={field.required}
            onChange={(e) => onChange({ required: e.target.checked })}
          />
          <label htmlFor="required">Required field</label>
        </div>

        {/* Type-specific options */}
        {metadata?.hasOptions && (
          <div className={styles.editorField}>
            <label htmlFor="options">Options (one per line)</label>
            <textarea
              id="options"
              value={field.options?.join('\n') ?? ''}
              onChange={(e) => handleOptionsChange(e.target.value)}
              rows={4}
              placeholder="Option 1&#10;Option 2&#10;Option 3"
            />
          </div>
        )}

        {metadata?.hasMinMax && (
          <div className={styles.editorFieldRow}>
            <div className={styles.editorField}>
              <label htmlFor="min">Minimum</label>
              <input
                id="min"
                type="number"
                value={field.min ?? ''}
                onChange={(e) =>
                  onChange({ min: e.target.value ? Number(e.target.value) : undefined })
                }
              />
            </div>
            <div className={styles.editorField}>
              <label htmlFor="max">Maximum</label>
              <input
                id="max"
                type="number"
                value={field.max ?? ''}
                onChange={(e) =>
                  onChange({ max: e.target.value ? Number(e.target.value) : undefined })
                }
              />
            </div>
          </div>
        )}

        {metadata?.hasPattern && (
          <div className={styles.editorField}>
            <label htmlFor="pattern">Validation Pattern (regex)</label>
            <input
              id="pattern"
              type="text"
              value={field.pattern ?? ''}
              onChange={(e) => onChange({ pattern: e.target.value || undefined })}
              placeholder="^[A-Za-z]+$"
            />
          </div>
        )}

        {field.type === 'text' && (
          <div className={styles.editorField}>
            <label htmlFor="maxLength">Max Length</label>
            <input
              id="maxLength"
              type="number"
              value={field.maxLength ?? ''}
              onChange={(e) =>
                onChange({ maxLength: e.target.value ? Number(e.target.value) : undefined })
              }
              placeholder="255"
            />
          </div>
        )}

        {metadata?.hasRelation && (
          <div className={styles.editorField}>
            <label htmlFor="relationSchema">Related Schema</label>
            <input
              id="relationSchema"
              type="text"
              value={field.relationSchema ?? ''}
              onChange={(e) => onChange({ relationSchema: e.target.value })}
              placeholder="namespace.schema_name"
            />
            <small>The schema this field links to</small>
          </div>
        )}

        {/* Placeholder */}
        <div className={styles.editorField}>
          <label htmlFor="placeholder">Placeholder Text</label>
          <input
            id="placeholder"
            type="text"
            value={field.placeholder ?? ''}
            onChange={(e) => onChange({ placeholder: e.target.value })}
            placeholder="Enter placeholder..."
          />
        </div>

        {/* Indexed */}
        <div className={styles.editorFieldCheckbox}>
          <input
            id="indexed"
            type="checkbox"
            checked={field.indexed ?? false}
            onChange={(e) => onChange({ indexed: e.target.checked })}
          />
          <label htmlFor="indexed">Index for faster queries</label>
        </div>

        {/* Unique */}
        <div className={styles.editorFieldCheckbox}>
          <input
            id="unique"
            type="checkbox"
            checked={field.unique ?? false}
            onChange={(e) => onChange({ unique: e.target.checked })}
          />
          <label htmlFor="unique">Enforce unique values</label>
        </div>
      </div>
    </div>
  );
}

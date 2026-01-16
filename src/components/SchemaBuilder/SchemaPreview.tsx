/**
 * SchemaPreview Component
 *
 * Live preview of the data entry form based on schema fields.
 */

import React from 'react';
import type { FieldDefinition } from '../../types/schema';
import styles from './SchemaBuilder.module.css';

export interface SchemaPreviewProps {
  fields: FieldDefinition[];
}

export function SchemaPreview({ fields }: SchemaPreviewProps) {
  if (fields.length === 0) {
    return (
      <div className={styles.previewEmpty}>
        <p>Add fields to see the preview</p>
      </div>
    );
  }

  return (
    <div className={styles.preview}>
      <form className={styles.previewForm} onSubmit={(e) => e.preventDefault()}>
        {fields.map((field, index) => (
          <div key={`${field.name}-${index}`} className={styles.previewField}>
            <label>
              {field.displayName || field.name}
              {field.required && <span className={styles.required}>*</span>}
            </label>
            {field.description && (
              <small className={styles.helpText}>{field.description}</small>
            )}
            {renderFieldInput(field)}
          </div>
        ))}

        <div className={styles.previewActions}>
          <button type="button" disabled>
            Save (Preview)
          </button>
        </div>
      </form>
    </div>
  );
}

function renderFieldInput(field: FieldDefinition): React.ReactNode {
  switch (field.type) {
    case 'text':
      return (
        <input
          type="text"
          placeholder={field.placeholder}
          maxLength={field.maxLength}
          disabled
        />
      );

    case 'richtext':
      return (
        <textarea
          placeholder={field.placeholder}
          rows={4}
          disabled
        />
      );

    case 'number':
      return (
        <input
          type="number"
          placeholder={field.placeholder}
          min={field.min}
          max={field.max}
          disabled
        />
      );

    case 'boolean':
      return (
        <div className={styles.checkboxWrapper}>
          <input type="checkbox" disabled />
          <span>Yes / No</span>
        </div>
      );

    case 'date':
      return <input type="date" disabled />;

    case 'datetime':
      return <input type="datetime-local" disabled />;

    case 'url':
      return (
        <input
          type="url"
          placeholder={field.placeholder ?? 'https://...'}
          disabled
        />
      );

    case 'email':
      return (
        <input
          type="email"
          placeholder={field.placeholder ?? 'email@example.com'}
          disabled
        />
      );

    case 'asset_ref':
      return (
        <div className={styles.assetPicker}>
          <button type="button" disabled>
            Choose Asset
          </button>
          <span className={styles.assetPlaceholder}>No asset selected</span>
        </div>
      );

    case 'enum':
      return (
        <select disabled>
          <option value="">Select...</option>
          {field.options?.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      );

    case 'enum_multi':
      return (
        <div className={styles.multiSelect}>
          {field.options?.map((opt) => (
            <label key={opt} className={styles.multiOption}>
              <input type="checkbox" disabled />
              <span>{opt}</span>
            </label>
          ))}
        </div>
      );

    case 'relation':
      return (
        <div className={styles.relationPicker}>
          <input
            type="text"
            placeholder={`Search ${field.relationSchema ?? 'related records'}...`}
            disabled
          />
        </div>
      );

    case 'json':
      return (
        <textarea
          placeholder='{ "key": "value" }'
          rows={4}
          className={styles.jsonInput}
          disabled
        />
      );

    default:
      return <input type="text" disabled />;
  }
}

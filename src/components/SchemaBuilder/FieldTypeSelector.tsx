/**
 * FieldTypeSelector Component
 *
 * Grid of field types to choose from when adding a new field.
 */

import React from 'react';
import type { FieldType } from '../../types/schema';
import { FIELD_TYPE_METADATA, FIELD_TYPES } from '../../types/schema';
import styles from './SchemaBuilder.module.css';

export interface FieldTypeSelectorProps {
  onSelect: (type: FieldType) => void;
  onCancel: () => void;
}

export function FieldTypeSelector({ onSelect, onCancel }: FieldTypeSelectorProps) {
  return (
    <div className={styles.typeSelector}>
      <header className={styles.selectorHeader}>
        <h3>Select Field Type</h3>
        <button className={styles.closeButton} onClick={onCancel}>
          ×
        </button>
      </header>

      <div className={styles.typeGrid}>
        {FIELD_TYPES.map((type) => {
          const metadata = FIELD_TYPE_METADATA[type];
          return (
            <button
              key={type}
              className={styles.typeCard}
              onClick={() => onSelect(type)}
            >
              <span className={styles.typeIcon}>{getTypeIcon(type)}</span>
              <span className={styles.typeLabel}>{metadata.label}</span>
              <span className={styles.typeDescription}>{metadata.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function getTypeIcon(type: FieldType): string {
  const icons: Record<FieldType, string> = {
    text: 'Aa',
    richtext: '¶',
    number: '#',
    boolean: '✓',
    date: '📅',
    datetime: '🕐',
    url: '🔗',
    email: '📧',
    asset_ref: '🖼',
    enum: '☰',
    enum_multi: '☑',
    relation: '↗',
    json: '{ }',
  };
  return icons[type] ?? '?';
}

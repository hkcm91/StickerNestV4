/**
 * FieldList Component
 *
 * Displays a draggable list of schema fields.
 */

import React from 'react';
import type { FieldDefinition } from '../../types/schema';
import { FIELD_TYPE_METADATA } from '../../types/schema';
import styles from './SchemaBuilder.module.css';

export interface FieldListProps {
  fields: FieldDefinition[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
  onRemove: (index: number) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function FieldList({
  fields,
  selectedIndex,
  onSelect,
  onRemove,
  onReorder,
}: FieldListProps) {
  const handleDragStart = (e: React.DragEvent, index: number) => {
    e.dataTransfer.setData('text/plain', index.toString());
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, toIndex: number) => {
    e.preventDefault();
    const fromIndex = parseInt(e.dataTransfer.getData('text/plain'), 10);
    if (fromIndex !== toIndex) {
      onReorder(fromIndex, toIndex);
    }
  };

  if (fields.length === 0) {
    return (
      <div className={styles.emptyFields}>
        <p>No fields yet. Click "Add Field" to get started.</p>
      </div>
    );
  }

  return (
    <ul className={styles.fieldList}>
      {fields.map((field, index) => {
        const metadata = FIELD_TYPE_METADATA[field.type];
        const isSelected = selectedIndex === index;

        return (
          <li
            key={`${field.name}-${index}`}
            className={`${styles.fieldItem} ${isSelected ? styles.selected : ''}`}
            draggable
            onDragStart={(e) => handleDragStart(e, index)}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, index)}
            onClick={() => onSelect(index)}
          >
            <div className={styles.fieldDragHandle}>⋮⋮</div>
            <div className={styles.fieldInfo}>
              <span className={styles.fieldName}>
                {field.displayName || field.name}
                {field.required && <span className={styles.required}>*</span>}
              </span>
              <span className={styles.fieldType}>
                {metadata?.label ?? field.type}
              </span>
            </div>
            <button
              className={styles.removeFieldButton}
              onClick={(e) => {
                e.stopPropagation();
                onRemove(index);
              }}
              title="Remove field"
            >
              ×
            </button>
          </li>
        );
      })}
    </ul>
  );
}

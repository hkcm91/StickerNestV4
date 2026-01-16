/**
 * SchemaBuilder Component
 *
 * Main container for the visual schema builder.
 * Allows users to create and edit data schemas with drag-and-drop field editing.
 */

import React, { useCallback, useState } from 'react';
import { useSchemaBuilder } from '../../hooks/useSchemaRegistry';
import { FieldList } from './FieldList';
import { FieldEditor } from './FieldEditor';
import { FieldTypeSelector } from './FieldTypeSelector';
import { SchemaPreview } from './SchemaPreview';
import type { FieldDefinition, FieldType } from '../../types/schema';
import styles from './SchemaBuilder.module.css';

export interface SchemaBuilderProps {
  /** Initial namespace for new schemas */
  defaultNamespace?: string;
  /** Callback when schema is saved */
  onSave?: (schemaId: string) => void;
  /** Callback when builder is closed */
  onClose?: () => void;
}

export function SchemaBuilder({
  defaultNamespace,
  onSave,
  onClose,
}: SchemaBuilderProps) {
  const {
    draft,
    isCreating,
    error,
    startNewSchema,
    updateDraft,
    addField,
    updateField,
    removeField,
    reorderFields,
    cancel,
    save,
  } = useSchemaBuilder();

  // Local state for field editing
  const [editingFieldIndex, setEditingFieldIndex] = useState<number | null>(null);
  const [showFieldTypeSelector, setShowFieldTypeSelector] = useState(false);

  // Initialize draft if not present
  React.useEffect(() => {
    if (!draft) {
      startNewSchema(defaultNamespace);
    }
  }, [draft, defaultNamespace, startNewSchema]);

  // Handle adding a new field
  const handleAddField = useCallback(
    (type: FieldType) => {
      const newField: FieldDefinition = {
        name: `field_${(draft?.fields?.length ?? 0) + 1}`,
        type,
        required: false,
        displayName: '',
        options: type === 'enum' || type === 'enum_multi' ? ['Option 1', 'Option 2'] : undefined,
      };
      addField(newField);
      setShowFieldTypeSelector(false);
      setEditingFieldIndex((draft?.fields?.length ?? 0)); // Edit the newly added field
    },
    [draft, addField]
  );

  // Handle field update
  const handleFieldUpdate = useCallback(
    (index: number, updates: Partial<FieldDefinition>) => {
      updateField(index, updates);
    },
    [updateField]
  );

  // Handle field removal
  const handleRemoveField = useCallback(
    (index: number) => {
      removeField(index);
      if (editingFieldIndex === index) {
        setEditingFieldIndex(null);
      } else if (editingFieldIndex !== null && editingFieldIndex > index) {
        setEditingFieldIndex(editingFieldIndex - 1);
      }
    },
    [removeField, editingFieldIndex]
  );

  // Handle save
  const handleSave = useCallback(async () => {
    try {
      const schema = await save();
      if (schema?.id) {
        onSave?.(schema.id);
      }
    } catch (err) {
      // Error is handled by the store
    }
  }, [save, onSave]);

  // Handle cancel
  const handleCancel = useCallback(() => {
    cancel();
    onClose?.();
  }, [cancel, onClose]);

  if (!draft) {
    return <div className={styles.loading}>Loading...</div>;
  }

  const editingField = editingFieldIndex !== null ? draft.fields?.[editingFieldIndex] : null;

  return (
    <div className={styles.builder}>
      {/* Header */}
      <header className={styles.header}>
        <h2>Schema Builder</h2>
        <div className={styles.headerActions}>
          <button
            className={styles.cancelButton}
            onClick={handleCancel}
            disabled={isCreating}
          >
            Cancel
          </button>
          <button
            className={styles.saveButton}
            onClick={handleSave}
            disabled={isCreating || !draft.namespace || !draft.name || !draft.fields?.length}
          >
            {isCreating ? 'Saving...' : 'Save Schema'}
          </button>
        </div>
      </header>

      {/* Error display */}
      {error && (
        <div className={styles.error}>
          <span>{error}</span>
        </div>
      )}

      {/* Main content */}
      <div className={styles.content}>
        {/* Left panel: Schema metadata and field list */}
        <div className={styles.leftPanel}>
          {/* Schema metadata */}
          <section className={styles.metadata}>
            <div className={styles.field}>
              <label htmlFor="namespace">Namespace</label>
              <input
                id="namespace"
                type="text"
                value={draft.namespace ?? ''}
                onChange={(e) => updateDraft({ namespace: e.target.value })}
                placeholder="e.g., author, game"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="name">Schema Name</label>
              <input
                id="name"
                type="text"
                value={draft.name ?? ''}
                onChange={(e) => updateDraft({ name: e.target.value.toLowerCase().replace(/\s+/g, '_') })}
                placeholder="e.g., story_characters"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="displayName">Display Name</label>
              <input
                id="displayName"
                type="text"
                value={draft.displayName ?? ''}
                onChange={(e) => updateDraft({ displayName: e.target.value })}
                placeholder="e.g., Story Characters"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                value={draft.description ?? ''}
                onChange={(e) => updateDraft({ description: e.target.value })}
                placeholder="Describe what this schema is for..."
                rows={2}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="visibility">Visibility</label>
              <select
                id="visibility"
                value={draft.visibility ?? 'private'}
                onChange={(e) => updateDraft({ visibility: e.target.value as any })}
              >
                <option value="private">Private (only you)</option>
                <option value="canvas">Canvas (collaborators)</option>
                <option value="public">Public (everyone)</option>
              </select>
            </div>
          </section>

          {/* Field list */}
          <section className={styles.fieldsSection}>
            <div className={styles.sectionHeader}>
              <h3>Fields</h3>
              <button
                className={styles.addFieldButton}
                onClick={() => setShowFieldTypeSelector(true)}
              >
                + Add Field
              </button>
            </div>

            <FieldList
              fields={draft.fields ?? []}
              selectedIndex={editingFieldIndex}
              onSelect={setEditingFieldIndex}
              onRemove={handleRemoveField}
              onReorder={reorderFields}
            />
          </section>
        </div>

        {/* Right panel: Field editor or type selector */}
        <div className={styles.rightPanel}>
          {showFieldTypeSelector ? (
            <FieldTypeSelector
              onSelect={handleAddField}
              onCancel={() => setShowFieldTypeSelector(false)}
            />
          ) : editingField ? (
            <FieldEditor
              field={editingField}
              onChange={(updates) => handleFieldUpdate(editingFieldIndex!, updates)}
              onClose={() => setEditingFieldIndex(null)}
            />
          ) : (
            <div className={styles.placeholder}>
              <p>Select a field to edit or add a new field</p>
            </div>
          )}
        </div>
      </div>

      {/* Preview panel (collapsible) */}
      <details className={styles.previewSection}>
        <summary>Preview Data Entry Form</summary>
        <SchemaPreview fields={draft.fields ?? []} />
      </details>
    </div>
  );
}

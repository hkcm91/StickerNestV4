/**
 * StickerNest v2 - Create Schema Dialog
 *
 * Modal dialog for creating new user-defined schemas.
 * Features:
 * - Schema name and namespace input
 * - Field definition with SchemaFieldEditor
 * - Validation and error handling
 */

import React, { useCallback, useState } from 'react';
import { X, Plus, Database, AlertCircle } from 'lucide-react';
import { useDatabaseManagerStore } from '../../state/useDatabaseManagerStore';
import { useSchemaRegistryStore } from '../../state/useSchemaRegistryStore';
import { useAuth } from '../../contexts/AuthContext';
import { SchemaFieldEditor } from './SchemaFieldEditor';
import type { FieldDefinition, CreateSchemaInput } from '../../types/schema';

// ============================================
// Types
// ============================================

interface CreateSchemaDialogProps {
  /** Whether the dialog is open */
  isOpen: boolean;
  /** Close handler */
  onClose: () => void;
}

// ============================================
// Default Field
// ============================================

const createDefaultField = (): FieldDefinition => ({
  name: '',
  type: 'text',
  required: false,
  displayName: '',
});

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 300,
  },

  dialog: {
    width: '90%',
    maxWidth: 540,
    maxHeight: '85vh',
    background: 'var(--dm-bg-primary, rgba(15, 15, 25, 0.98))',
    border: '1px solid var(--dm-border-primary, rgba(139, 92, 246, 0.2))',
    borderRadius: 12,
    boxShadow: '0 20px 40px rgba(0, 0, 0, 0.4)',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },

  headerIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    color: 'var(--dm-accent, #8b5cf6)',
  },

  title: {
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    margin: 0,
  },

  closeButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    transition: 'all 150ms ease',
  },

  content: {
    flex: 1,
    padding: 16,
    overflowY: 'auto',
  },

  formGroup: {
    marginBottom: 16,
  },

  label: {
    display: 'block',
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    marginBottom: 6,
  },

  input: {
    width: '100%',
    padding: '10px 12px',
    fontSize: 13,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
    outline: 'none',
    transition: 'all 150ms ease',
    boxSizing: 'border-box',
  },

  inputError: {
    borderColor: '#ef4444',
  },

  formRow: {
    display: 'flex',
    gap: 12,
  },

  formCol: {
    flex: 1,
  },

  helpText: {
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    marginTop: 4,
  },

  sectionTitle: {
    fontSize: 12,
    fontWeight: 600,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  addFieldButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    width: '100%',
    padding: '10px',
    fontSize: 12,
    fontWeight: 500,
    color: 'var(--dm-accent, #8b5cf6)',
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    border: '1px dashed var(--dm-accent, #8b5cf6)',
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },

  error: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 12px',
    fontSize: 12,
    color: '#ef4444',
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    borderRadius: 6,
    marginBottom: 16,
  },

  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
    padding: '12px 16px',
    borderTop: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
  },

  button: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '10px 16px',
    fontSize: 12,
    fontWeight: 500,
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 150ms ease',
    border: 'none',
  },

  cancelButton: {
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  createButton: {
    background: 'var(--dm-accent, #8b5cf6)',
    color: 'white',
  },

  createButtonDisabled: {
    opacity: 0.5,
    cursor: 'not-allowed',
  },
};

// ============================================
// Component
// ============================================

export const CreateSchemaDialog: React.FC<CreateSchemaDialogProps> = ({
  isOpen,
  onClose,
}) => {
  const { user } = useAuth();
  const createSchema = useSchemaRegistryStore((s) => s.createSchema);
  const isCreating = useSchemaRegistryStore((s) => s.isCreating);
  const addDataSource = useDatabaseManagerStore((s) => s.addDataSource);

  // Form state
  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [namespace, setNamespace] = useState('user');
  const [description, setDescription] = useState('');
  const [fields, setFields] = useState<FieldDefinition[]>([createDefaultField()]);
  const [error, setError] = useState<string | null>(null);

  // Validation
  const isValid = React.useMemo(() => {
    if (!name.trim()) return false;
    if (!namespace.trim()) return false;
    if (fields.length === 0) return false;
    return fields.every((f) => f.name.trim().length > 0);
  }, [name, namespace, fields]);

  // Convert name to snake_case
  const handleNameChange = useCallback((value: string) => {
    const snakeCase = value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
    setName(snakeCase);
  }, []);

  // Add a new field
  const handleAddField = useCallback(() => {
    setFields((prev) => [...prev, createDefaultField()]);
  }, []);

  // Update a field
  const handleUpdateField = useCallback(
    (index: number, updates: Partial<FieldDefinition>) => {
      setFields((prev) =>
        prev.map((f, i) => (i === index ? { ...f, ...updates } : f))
      );
    },
    []
  );

  // Remove a field
  const handleRemoveField = useCallback((index: number) => {
    setFields((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Create schema
  const handleCreate = useCallback(async () => {
    if (!isValid || !user?.id) return;

    setError(null);

    try {
      const input: CreateSchemaInput = {
        namespace: namespace.trim(),
        name: name.trim(),
        displayName: displayName.trim() || undefined,
        description: description.trim() || undefined,
        fields: fields.filter((f) => f.name.trim()),
        visibility: 'private',
      };

      const schema = await createSchema(input);

      // Add to database manager store
      addDataSource({
        id: schema.id ?? `schema:${schema.namespace}.${schema.name}`,
        type: 'schema',
        name: schema.name,
        displayName: schema.displayName ?? schema.name,
        namespace: schema.namespace,
        description: schema.description,
        fieldCount: schema.fields.length,
        recordCount: 0,
        lastUpdated: schema.updatedAt ?? null,
        status: 'active',
        icon: schema.icon,
      });

      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to create schema'
      );
    }
  }, [
    isValid,
    user?.id,
    namespace,
    name,
    displayName,
    description,
    fields,
    createSchema,
    addDataSource,
    onClose,
  ]);

  // Handle escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div style={styles.overlay} onClick={onClose}>
      <div
        style={styles.dialog}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-schema-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <div style={styles.headerTitle}>
            <div style={styles.headerIcon}>
              <Database size={16} />
            </div>
            <h2 id="create-schema-title" style={styles.title}>
              Create Data Schema
            </h2>
          </div>
          <button
            style={styles.closeButton}
            onClick={onClose}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
              e.currentTarget.style.color = 'var(--dm-text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--dm-text-muted)';
            }}
            aria-label="Close dialog"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Error */}
          {error && (
            <div style={styles.error}>
              <AlertCircle size={14} />
              {error}
            </div>
          )}

          {/* Basic Info */}
          <div style={styles.formGroup}>
            <div style={styles.formRow}>
              <div style={styles.formCol}>
                <label style={styles.label}>Namespace</label>
                <input
                  type="text"
                  value={namespace}
                  onChange={(e) => setNamespace(e.target.value)}
                  placeholder="user"
                  style={styles.input}
                />
                <p style={styles.helpText}>
                  Group related schemas (e.g., author, game)
                </p>
              </div>
              <div style={styles.formCol}>
                <label style={styles.label}>Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="my_data"
                  style={styles.input}
                />
                <p style={styles.helpText}>
                  snake_case identifier
                </p>
              </div>
            </div>
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="My Data"
              style={styles.input}
            />
          </div>

          <div style={styles.formGroup}>
            <label style={styles.label}>Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What this schema is for..."
              style={styles.input}
            />
          </div>

          {/* Fields */}
          <div style={styles.formGroup}>
            <h3 style={styles.sectionTitle}>Fields</h3>

            <SchemaFieldEditor
              fields={fields}
              onUpdateField={handleUpdateField}
              onRemoveField={handleRemoveField}
            />

            <button
              style={styles.addFieldButton}
              onClick={handleAddField}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(139, 92, 246, 0.25)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'var(--dm-accent-bg)';
              }}
            >
              <Plus size={14} />
              Add Field
            </button>
          </div>
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <button
            style={{ ...styles.button, ...styles.cancelButton }}
            onClick={onClose}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--dm-bg-card)';
            }}
          >
            Cancel
          </button>
          <button
            style={{
              ...styles.button,
              ...styles.createButton,
              ...((!isValid || isCreating) ? styles.createButtonDisabled : {}),
            }}
            onClick={handleCreate}
            disabled={!isValid || isCreating}
            onMouseEnter={(e) => {
              if (isValid && !isCreating) {
                e.currentTarget.style.background = 'var(--dm-accent-hover, #a78bfa)';
              }
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'var(--dm-accent, #8b5cf6)';
            }}
          >
            {isCreating ? (
              <>
                <span className="dm-spinner" />
                Creating...
              </>
            ) : (
              <>
                <Plus size={14} />
                Create Schema
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateSchemaDialog;

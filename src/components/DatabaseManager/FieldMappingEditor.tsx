/**
 * StickerNest v2 - Field Mapping Editor
 *
 * Editor for mapping widget field roles to data source fields.
 * Used in WidgetBindingRow for configuring data bindings.
 */

import React, { useCallback, useMemo } from 'react';
import { ArrowRight, AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { DataSourceSummary } from '../../state/useDatabaseManagerStore';
import { useSchemaRegistryStore } from '../../state/useSchemaRegistryStore';
import { FieldTypeIcon } from './shared/FieldTypeIcon';

// ============================================
// Types
// ============================================

interface FieldMappingEditorProps {
  /** Current field mappings (widget role -> source field) */
  fieldMappings: Record<string, string>;
  /** Bound source ID */
  sourceId: string;
  /** Available data sources */
  dataSources: DataSourceSummary[];
  /** Update mappings callback */
  onUpdate: (mappings: Record<string, string>) => void;
}

interface MappingRow {
  role: string;
  roleLabel: string;
  required: boolean;
  mappedField: string | null;
  availableFields: string[];
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },

  title: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },

  infoText: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
  },

  mappingRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 10px',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    borderRadius: 6,
  },

  roleContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minWidth: 120,
  },

  roleName: {
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
  },

  requiredBadge: {
    fontSize: 8,
    padding: '1px 4px',
    background: 'rgba(239, 68, 68, 0.2)',
    color: '#ef4444',
    borderRadius: 2,
  },

  arrow: {
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    flexShrink: 0,
  },

  select: {
    flex: 1,
    padding: '6px 10px',
    fontSize: 12,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 4,
    outline: 'none',
    cursor: 'pointer',
    minWidth: 0,
  },

  selectUnmapped: {
    borderColor: 'rgba(245, 158, 11, 0.3)',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
  },

  selectMapped: {
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },

  statusIcon: {
    flexShrink: 0,
    marginLeft: 4,
  },

  emptyState: {
    padding: 16,
    textAlign: 'center',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    fontSize: 12,
  },

  autoMapButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 10px',
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--dm-accent, #8b5cf6)',
    background: 'transparent',
    border: '1px solid var(--dm-accent, rgba(139, 92, 246, 0.3))',
    borderRadius: 4,
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
};

// ============================================
// Component
// ============================================

export const FieldMappingEditor: React.FC<FieldMappingEditorProps> = ({
  fieldMappings,
  sourceId,
  dataSources,
  onUpdate,
}) => {
  const schemas = useSchemaRegistryStore((s) => s.schemas);

  // Get source schema fields
  const sourceFields = useMemo(() => {
    const source = dataSources.find((s) => s.id === sourceId);
    if (!source) return [];

    // Find the schema for this source
    const schema = schemas.find(
      (s) =>
        s.id === sourceId ||
        (s.namespace === source.namespace && s.name === source.name)
    );

    return schema?.fields ?? [];
  }, [dataSources, schemas, sourceId]);

  // Convert mappings to rows
  const mappingRows = useMemo((): MappingRow[] => {
    // Get all roles from current mappings
    const roles = Object.keys(fieldMappings);

    return roles.map((role) => ({
      role,
      roleLabel: role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      required: false, // Would come from widget manifest
      mappedField: fieldMappings[role] || null,
      availableFields: sourceFields.map((f) => f.name),
    }));
  }, [fieldMappings, sourceFields]);

  // Handle mapping change
  const handleMappingChange = useCallback(
    (role: string, field: string) => {
      const newMappings = { ...fieldMappings };
      if (field === '') {
        delete newMappings[role];
      } else {
        newMappings[role] = field;
      }
      onUpdate(newMappings);
    },
    [fieldMappings, onUpdate]
  );

  // Auto-map fields (simple name matching)
  const handleAutoMap = useCallback(() => {
    const newMappings: Record<string, string> = {};

    for (const role of Object.keys(fieldMappings)) {
      // Try exact match first
      const exactMatch = sourceFields.find(
        (f) => f.name.toLowerCase() === role.toLowerCase()
      );
      if (exactMatch) {
        newMappings[role] = exactMatch.name;
        continue;
      }

      // Try partial match
      const partialMatch = sourceFields.find(
        (f) =>
          f.name.toLowerCase().includes(role.toLowerCase()) ||
          role.toLowerCase().includes(f.name.toLowerCase())
      );
      if (partialMatch) {
        newMappings[role] = partialMatch.name;
      }
    }

    onUpdate({ ...fieldMappings, ...newMappings });
  }, [fieldMappings, sourceFields, onUpdate]);

  if (mappingRows.length === 0) {
    return (
      <div style={styles.container}>
        <div style={styles.emptyState}>
          No field mappings defined for this widget.
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>Field Mappings</span>
        <button
          style={styles.autoMapButton}
          onClick={handleAutoMap}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--dm-accent-bg)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'transparent';
          }}
        >
          Auto-map
        </button>
      </div>

      {/* Info */}
      <div style={styles.infoText}>
        <Info size={10} />
        <span>Map widget inputs to data source fields</span>
      </div>

      {/* Mapping Rows */}
      {mappingRows.map((row) => {
        const isMapped = !!row.mappedField;
        const field = sourceFields.find((f) => f.name === row.mappedField);

        return (
          <div key={row.role} style={styles.mappingRow}>
            {/* Role */}
            <div style={styles.roleContainer}>
              <span style={styles.roleName}>{row.roleLabel}</span>
              {row.required && (
                <span style={styles.requiredBadge}>Required</span>
              )}
            </div>

            {/* Arrow */}
            <ArrowRight size={14} style={styles.arrow} />

            {/* Field Select */}
            <select
              value={row.mappedField ?? ''}
              onChange={(e) => handleMappingChange(row.role, e.target.value)}
              style={{
                ...styles.select,
                ...(isMapped ? styles.selectMapped : styles.selectUnmapped),
              }}
            >
              <option value="">-- Select field --</option>
              {sourceFields.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.displayName ?? f.name} ({f.type})
                </option>
              ))}
            </select>

            {/* Status Icon */}
            {isMapped ? (
              <CheckCircle2
                size={14}
                style={{ ...styles.statusIcon, color: '#10b981' }}
              />
            ) : row.required ? (
              <AlertCircle
                size={14}
                style={{ ...styles.statusIcon, color: '#ef4444' }}
              />
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

export default FieldMappingEditor;

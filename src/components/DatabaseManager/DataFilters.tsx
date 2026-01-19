/**
 * StickerNest v2 - Data Filters
 *
 * Filter panel for the Data Browser.
 * Features:
 * - Add/remove filters
 * - Field selection
 * - Operator selection
 * - Value input
 */

import React, { useCallback, useState } from 'react';
import { Plus, X, Trash2 } from 'lucide-react';
import type { FieldDefinition } from '../../types/schema';
import type { QueryFilter } from '../../state/useDatabaseManagerStore';

// ============================================
// Types
// ============================================

interface DataFiltersProps {
  /** Available fields to filter on */
  fields: FieldDefinition[];
  /** Current active filters */
  filters: QueryFilter[];
  /** Add filter callback */
  onAddFilter: (filter: QueryFilter) => void;
  /** Remove filter callback */
  onRemoveFilter: (index: number) => void;
  /** Clear all filters callback */
  onClearFilters: () => void;
}

type FilterOperator = QueryFilter['operator'];

// ============================================
// Constants
// ============================================

const OPERATORS: { value: FilterOperator; label: string; types: string[] }[] = [
  { value: 'eq', label: 'equals', types: ['all'] },
  { value: 'neq', label: 'not equals', types: ['all'] },
  { value: 'contains', label: 'contains', types: ['text', 'richtext'] },
  { value: 'ilike', label: 'contains (case insensitive)', types: ['text', 'richtext'] },
  { value: 'gt', label: 'greater than', types: ['number', 'date', 'datetime'] },
  { value: 'gte', label: 'greater or equal', types: ['number', 'date', 'datetime'] },
  { value: 'lt', label: 'less than', types: ['number', 'date', 'datetime'] },
  { value: 'lte', label: 'less or equal', types: ['number', 'date', 'datetime'] },
];

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: 12,
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.1))',
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },

  title: {
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },

  clearButton: {
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    padding: '2px 6px',
    borderRadius: 4,
    transition: 'all 150ms ease',
  },

  filterList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    marginBottom: 8,
  },

  filterRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },

  select: {
    flex: 1,
    padding: '6px 8px',
    fontSize: 11,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 4,
    outline: 'none',
    cursor: 'pointer',
    minWidth: 0,
  },

  input: {
    flex: 2,
    padding: '6px 8px',
    fontSize: 11,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 4,
    outline: 'none',
    minWidth: 0,
  },

  removeButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    padding: 0,
    background: 'transparent',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    transition: 'all 150ms ease',
    flexShrink: 0,
  },

  addButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 10px',
    fontSize: 11,
    fontWeight: 500,
    color: 'var(--dm-accent, #8b5cf6)',
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.1))',
    border: '1px dashed var(--dm-accent, rgba(139, 92, 246, 0.3))',
    borderRadius: 4,
    cursor: 'pointer',
    transition: 'all 150ms ease',
    width: '100%',
    justifyContent: 'center',
  },

  activeFilter: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 10px',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 6,
  },

  filterText: {
    flex: 1,
    fontSize: 11,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
  },

  filterField: {
    fontWeight: 500,
    color: 'var(--dm-accent, #8b5cf6)',
  },

  filterOperator: {
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
  },

  filterValue: {
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
  },

  emptyState: {
    textAlign: 'center',
    padding: '8px',
    fontSize: 11,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
  },
};

// ============================================
// Component
// ============================================

export const DataFilters: React.FC<DataFiltersProps> = ({
  fields,
  filters,
  onAddFilter,
  onRemoveFilter,
  onClearFilters,
}) => {
  // New filter state
  const [newField, setNewField] = useState('');
  const [newOperator, setNewOperator] = useState<FilterOperator>('eq');
  const [newValue, setNewValue] = useState('');

  // Get available operators for selected field
  const availableOperators = React.useMemo(() => {
    if (!newField) return OPERATORS;

    const field = fields.find((f) => f.name === newField);
    if (!field) return OPERATORS;

    return OPERATORS.filter(
      (op) => op.types.includes('all') || op.types.includes(field.type)
    );
  }, [newField, fields]);

  // Handle add filter
  const handleAddFilter = useCallback(() => {
    if (!newField || !newValue.trim()) return;

    const field = fields.find((f) => f.name === newField);
    let value: unknown = newValue.trim();

    // Type conversion based on field type
    if (field) {
      switch (field.type) {
        case 'number':
          value = parseFloat(newValue) || 0;
          break;
        case 'boolean':
          value = newValue.toLowerCase() === 'true';
          break;
      }
    }

    onAddFilter({
      field: newField,
      operator: newOperator,
      value,
    });

    // Reset form
    setNewField('');
    setNewOperator('eq');
    setNewValue('');
  }, [newField, newOperator, newValue, fields, onAddFilter]);

  // Get operator label
  const getOperatorLabel = (op: FilterOperator) => {
    return OPERATORS.find((o) => o.value === op)?.label ?? op;
  };

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>Filters</span>
        {filters.length > 0 && (
          <button
            style={styles.clearButton}
            onClick={onClearFilters}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = 'var(--dm-text-primary)';
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = 'var(--dm-text-muted)';
              e.currentTarget.style.background = 'transparent';
            }}
          >
            Clear all
          </button>
        )}
      </div>

      {/* Active Filters */}
      {filters.length > 0 && (
        <div style={styles.filterList}>
          {filters.map((filter, index) => (
            <div key={index} style={styles.activeFilter}>
              <span style={styles.filterText}>
                <span style={styles.filterField}>{filter.field}</span>
                {' '}
                <span style={styles.filterOperator}>{getOperatorLabel(filter.operator)}</span>
                {' '}
                <span style={styles.filterValue}>"{String(filter.value)}"</span>
              </span>
              <button
                style={styles.removeButton}
                onClick={() => onRemoveFilter(index)}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
                  e.currentTarget.style.color = '#ef4444';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--dm-text-muted)';
                }}
                title="Remove filter"
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Filter Form */}
      {fields.length > 0 ? (
        <div style={styles.filterList}>
          <div style={styles.filterRow}>
            <select
              value={newField}
              onChange={(e) => setNewField(e.target.value)}
              style={styles.select}
            >
              <option value="">Select field...</option>
              {fields.map((field) => (
                <option key={field.name} value={field.name}>
                  {field.displayName ?? field.name}
                </option>
              ))}
            </select>

            <select
              value={newOperator}
              onChange={(e) => setNewOperator(e.target.value as FilterOperator)}
              style={styles.select}
              disabled={!newField}
            >
              {availableOperators.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              placeholder="Value"
              style={styles.input}
              disabled={!newField}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleAddFilter();
                }
              }}
            />

            <button
              style={styles.removeButton}
              onClick={handleAddFilter}
              disabled={!newField || !newValue.trim()}
              onMouseEnter={(e) => {
                if (newField && newValue.trim()) {
                  e.currentTarget.style.background = 'var(--dm-accent-bg)';
                  e.currentTarget.style.color = 'var(--dm-accent)';
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--dm-text-muted)';
              }}
              title="Add filter"
            >
              <Plus size={12} />
            </button>
          </div>
        </div>
      ) : (
        <div style={styles.emptyState}>
          No fields available for filtering.
        </div>
      )}
    </div>
  );
};

export default DataFilters;

/**
 * StickerNest v2 - Data Table
 *
 * Table component for displaying data records with pagination.
 * Features:
 * - Column headers from schema fields
 * - Scrollable content
 * - Pagination controls
 * - Value formatting
 */

import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import type { FieldDefinition } from '../../types/schema';
import { FieldTypeIcon } from './shared/FieldTypeIcon';

// ============================================
// Types
// ============================================

interface DataTableProps {
  /** Data records to display */
  data: Record<string, unknown>[];
  /** Schema fields for column headers */
  fields: FieldDefinition[];
  /** Current page (0-indexed) */
  page: number;
  /** Page size */
  pageSize: number;
  /** Total record count */
  totalCount: number;
  /** Page change handler */
  onPageChange: (page: number) => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },

  tableContainer: {
    flex: 1,
    overflow: 'auto',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 8,
    margin: 12,
    marginBottom: 0,
  },

  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: 12,
  },

  th: {
    position: 'sticky',
    top: 0,
    padding: '10px 12px',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.2))',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    textAlign: 'left',
    fontWeight: 500,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    whiteSpace: 'nowrap',
  },

  thContent: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },

  td: {
    padding: '10px 12px',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    maxWidth: 200,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  trHover: {
    background: 'var(--dm-bg-card-hover, rgba(255, 255, 255, 0.04))',
  },

  cellNull: {
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.3))',
    fontStyle: 'italic',
  },

  cellBoolean: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
  },

  cellArray: {
    display: 'flex',
    gap: 4,
    flexWrap: 'wrap',
  },

  cellTag: {
    padding: '2px 6px',
    fontSize: 10,
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    color: 'var(--dm-accent, #8b5cf6)',
    borderRadius: 4,
  },

  pagination: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px',
    borderTop: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  paginationInfo: {
    fontSize: 11,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
  },

  paginationControls: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },

  paginationButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 4,
    cursor: 'pointer',
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    transition: 'all 150ms ease',
  },

  paginationButtonDisabled: {
    opacity: 0.4,
    cursor: 'not-allowed',
  },

  pageNumber: {
    padding: '0 12px',
    fontSize: 12,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
  },
};

// ============================================
// Helpers
// ============================================

function formatValue(value: unknown, field?: FieldDefinition): React.ReactNode {
  if (value === null || value === undefined) {
    return <span style={styles.cellNull}>null</span>;
  }

  if (typeof value === 'boolean') {
    return (
      <span style={styles.cellBoolean}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: value ? '#10b981' : '#6b7280',
          }}
        />
        {value ? 'Yes' : 'No'}
      </span>
    );
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span style={styles.cellNull}>[]</span>;
    }
    return (
      <span style={styles.cellArray}>
        {value.slice(0, 3).map((v, i) => (
          <span key={i} style={styles.cellTag}>
            {String(v)}
          </span>
        ))}
        {value.length > 3 && (
          <span style={{ ...styles.cellTag, background: 'rgba(255, 255, 255, 0.05)' }}>
            +{value.length - 3}
          </span>
        )}
      </span>
    );
  }

  if (typeof value === 'object') {
    return <span style={styles.cellNull}>{JSON.stringify(value)}</span>;
  }

  // Format dates
  if (field?.type === 'date' || field?.type === 'datetime') {
    try {
      const date = new Date(value as string);
      return date.toLocaleDateString();
    } catch {
      return String(value);
    }
  }

  // Format URLs as links
  if (field?.type === 'url' && typeof value === 'string') {
    return (
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        style={{ color: 'var(--dm-accent, #8b5cf6)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {value}
      </a>
    );
  }

  return String(value);
}

// ============================================
// Component
// ============================================

export const DataTable: React.FC<DataTableProps> = ({
  data,
  fields,
  page,
  pageSize,
  totalCount,
  onPageChange,
}) => {
  // Calculate pagination
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIndex = page * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalCount);

  // Get visible columns (use fields or infer from data)
  const columns = useMemo(() => {
    if (fields.length > 0) {
      return fields;
    }

    // Infer columns from first data row
    if (data.length > 0) {
      return Object.keys(data[0]).map((key) => ({
        name: key,
        type: 'text' as const,
        required: false,
        displayName: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      }));
    }

    return [];
  }, [fields, data]);

  const handleFirstPage = () => onPageChange(0);
  const handlePrevPage = () => onPageChange(Math.max(0, page - 1));
  const handleNextPage = () => onPageChange(Math.min(totalPages - 1, page + 1));
  const handleLastPage = () => onPageChange(totalPages - 1);

  return (
    <div style={styles.container}>
      {/* Table */}
      <div style={styles.tableContainer}>
        <table style={styles.table}>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.name} style={styles.th}>
                  <div style={styles.thContent}>
                    <FieldTypeIcon type={col.type} size={12} />
                    <span>{col.displayName ?? col.name}</span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, rowIndex) => (
              <tr
                key={rowIndex}
                style={{ cursor: 'pointer' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--dm-bg-card-hover)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                {columns.map((col) => (
                  <td key={col.name} style={styles.td} title={String(row[col.name] ?? '')}>
                    {formatValue(row[col.name], col)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div style={styles.pagination}>
        <span style={styles.paginationInfo}>
          {totalCount === 0
            ? 'No records'
            : `Showing ${startIndex + 1}-${endIndex} of ${totalCount} records`}
        </span>

        <div style={styles.paginationControls}>
          <button
            style={{
              ...styles.paginationButton,
              ...(page === 0 ? styles.paginationButtonDisabled : {}),
            }}
            onClick={handleFirstPage}
            disabled={page === 0}
            title="First page"
          >
            <ChevronsLeft size={14} />
          </button>
          <button
            style={{
              ...styles.paginationButton,
              ...(page === 0 ? styles.paginationButtonDisabled : {}),
            }}
            onClick={handlePrevPage}
            disabled={page === 0}
            title="Previous page"
          >
            <ChevronLeft size={14} />
          </button>

          <span style={styles.pageNumber}>
            {page + 1} / {totalPages}
          </span>

          <button
            style={{
              ...styles.paginationButton,
              ...(page >= totalPages - 1 ? styles.paginationButtonDisabled : {}),
            }}
            onClick={handleNextPage}
            disabled={page >= totalPages - 1}
            title="Next page"
          >
            <ChevronRight size={14} />
          </button>
          <button
            style={{
              ...styles.paginationButton,
              ...(page >= totalPages - 1 ? styles.paginationButtonDisabled : {}),
            }}
            onClick={handleLastPage}
            disabled={page >= totalPages - 1}
            title="Last page"
          >
            <ChevronsRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default DataTable;

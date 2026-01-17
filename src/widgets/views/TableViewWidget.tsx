/**
 * TableViewWidget
 *
 * A view widget that displays records as a sortable, filterable table.
 * Supports pagination, search, column sorting, and row selection.
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import type { FieldType } from '../../types/schema';
import { FieldRenderer } from './components/FieldRenderer';
import { ViewWidgetShell } from './components/ViewWidgetShell';
import {
  viewThemeVars,
  tableStyles,
  buttonStyles,
  skeletonStyles,
  paginationStyles,
  injectViewWidgetStyles,
} from './styles';
import { useDataBinding, type QueryFilter, type OrderBy } from '../../hooks/useDataBinding';

// ============================================
// Types
// ============================================

export interface TableColumn {
  /** Field role or name */
  key: string;
  /** Display label */
  label: string;
  /** Field type for rendering */
  type?: FieldType;
  /** Column width */
  width?: string | number;
  /** Is this column sortable */
  sortable?: boolean;
  /** Custom cell renderer */
  render?: (value: unknown, record: Record<string, unknown>) => React.ReactNode;
}

export interface TableViewWidgetProps {
  /** Unique instance ID */
  instanceId: string;
  /** Data source identifier */
  source: string;
  /** Field mappings */
  mappings?: Record<string, string>;

  // Table config
  /** Columns to display */
  columns?: TableColumn[];
  /** Number of rows per page */
  pageSize?: number;

  // Features
  /** Enable search */
  searchable?: boolean;
  /** Enable column sorting */
  sortable?: boolean;
  /** Enable filtering (via filter chips) */
  filterable?: boolean;
  /** Enable row selection */
  selectable?: boolean;
  /** Selection mode */
  selectionMode?: 'single' | 'multi';

  // Events
  /** Callback when row is selected */
  onRowSelect?: (record: Record<string, unknown>, selected: boolean) => void;
  /** Callback for row actions */
  onRowAction?: (action: string, record: Record<string, unknown>) => void;

  /** Custom className */
  className?: string;
  /** Custom style */
  style?: React.CSSProperties;
}

// ============================================
// Loading Skeleton
// ============================================

const TableSkeleton: React.FC<{ columns: number; rows: number }> = ({
  columns,
  rows,
}) => (
  <div style={{ padding: viewThemeVars.spacing.md }}>
    {/* Header skeleton */}
    <div
      style={{
        display: 'flex',
        gap: viewThemeVars.spacing.md,
        marginBottom: viewThemeVars.spacing.md,
        paddingBottom: viewThemeVars.spacing.md,
        borderBottom: `1px solid ${viewThemeVars.color.borderPrimary}`,
      }}
    >
      {Array.from({ length: columns }).map((_, i) => (
        <div
          key={i}
          className="view-widget-skeleton"
          style={{
            ...skeletonStyles.base,
            height: '20px',
            flex: 1,
          }}
        />
      ))}
    </div>
    {/* Row skeletons */}
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <div
        key={rowIndex}
        style={{
          display: 'flex',
          gap: viewThemeVars.spacing.md,
          paddingBlock: viewThemeVars.spacing.sm,
        }}
      >
        {Array.from({ length: columns }).map((_, colIndex) => (
          <div
            key={colIndex}
            className="view-widget-skeleton"
            style={{
              ...skeletonStyles.base,
              ...skeletonStyles.text,
              flex: 1,
            }}
          />
        ))}
      </div>
    ))}
  </div>
);

// ============================================
// Search Input
// ============================================

const SearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}> = ({ value, onChange, placeholder = 'Search...' }) => (
  <div style={{ position: 'relative', marginBottom: viewThemeVars.spacing.md }}>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        width: '100%',
        padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.md}`,
        paddingLeft: viewThemeVars.spacing.xl,
        background: viewThemeVars.color.bgTertiary,
        border: `1px solid ${viewThemeVars.color.borderPrimary}`,
        borderRadius: viewThemeVars.radius.md,
        color: viewThemeVars.color.textPrimary,
        fontSize: '14px',
        outline: 'none',
        transition: `border-color ${viewThemeVars.transition.fast}`,
      }}
      onFocus={(e) => {
        e.target.style.borderColor = viewThemeVars.color.accent;
      }}
      onBlur={(e) => {
        e.target.style.borderColor = viewThemeVars.color.borderPrimary;
      }}
    />
    <span
      style={{
        position: 'absolute',
        left: viewThemeVars.spacing.sm,
        top: '50%',
        transform: 'translateY(-50%)',
        color: viewThemeVars.color.textTertiary,
        fontSize: '14px',
      }}
    >
      🔍
    </span>
  </div>
);

// ============================================
// Sort Indicator
// ============================================

const SortIndicator: React.FC<{ direction: 'asc' | 'desc' | null }> = ({
  direction,
}) => {
  if (!direction) {
    return (
      <span style={{ opacity: 0.3, marginLeft: '4px' }}>↕</span>
    );
  }
  return (
    <span style={{ marginLeft: '4px', color: viewThemeVars.color.accent }}>
      {direction === 'asc' ? '↑' : '↓'}
    </span>
  );
};

// ============================================
// Pagination Controls
// ============================================

const Pagination: React.FC<{
  currentPage: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}> = ({ currentPage, totalPages, totalCount, pageSize, onPageChange }) => {
  const startItem = currentPage * pageSize + 1;
  const endItem = Math.min((currentPage + 1) * pageSize, totalCount);

  return (
    <div style={paginationStyles.container}>
      <span style={paginationStyles.info}>
        {startItem}-{endItem} of {totalCount}
      </span>
      <div style={paginationStyles.buttons}>
        <button
          onClick={() => onPageChange(0)}
          disabled={currentPage === 0}
          style={{
            ...paginationStyles.button,
            opacity: currentPage === 0 ? 0.4 : 1,
          }}
          title="First page"
        >
          ⟪
        </button>
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 0}
          style={{
            ...paginationStyles.button,
            opacity: currentPage === 0 ? 0.4 : 1,
          }}
          title="Previous page"
        >
          ←
        </button>
        <span style={paginationStyles.pageNumber}>
          {currentPage + 1} / {totalPages}
        </span>
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages - 1}
          style={{
            ...paginationStyles.button,
            opacity: currentPage >= totalPages - 1 ? 0.4 : 1,
          }}
          title="Next page"
        >
          →
        </button>
        <button
          onClick={() => onPageChange(totalPages - 1)}
          disabled={currentPage >= totalPages - 1}
          style={{
            ...paginationStyles.button,
            opacity: currentPage >= totalPages - 1 ? 0.4 : 1,
          }}
          title="Last page"
        >
          ⟫
        </button>
      </div>
    </div>
  );
};

// ============================================
// Main Component
// ============================================

export const TableViewWidget: React.FC<TableViewWidgetProps> = ({
  instanceId,
  source,
  mappings = {},

  // Table config
  columns: propColumns,
  pageSize = 25,

  // Features
  searchable = true,
  sortable = true,
  filterable = false,
  selectable = false,
  selectionMode = 'single',

  // Events
  onRowSelect,
  onRowAction,

  className = '',
  style,
}) => {
  // Inject styles
  useEffect(() => {
    injectViewWidgetStyles();
  }, []);

  // Build features array
  const features = useMemo(() => {
    const f: ('search' | 'filter' | 'sort' | 'paginate')[] = ['paginate'];
    if (searchable) f.push('search');
    if (filterable) f.push('filter');
    if (sortable) f.push('sort');
    return f;
  }, [searchable, filterable, sortable]);

  // Data binding
  const binding = useDataBinding<Record<string, unknown>>({
    source,
    mappings,
    features,
    initialQuery: { limit: pageSize },
    autoFetch: true,
    subscribe: false,
  });

  const {
    data,
    isLoading,
    error,
    totalCount,
    hasMore,
    search,
    sort: setSort,
    goToPage,
  } = binding;

  // Local state
  const [searchValue, setSearchValue] = useState('');
  const [currentSort, setCurrentSort] = useState<OrderBy | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(0);

  // Generate columns from data if not provided
  const columns = useMemo<TableColumn[]>(() => {
    if (propColumns && propColumns.length > 0) {
      return propColumns;
    }

    // Auto-generate columns from first record
    if (data.length > 0) {
      const firstRecord = data[0];
      return Object.keys(firstRecord)
        .filter((key) => key !== 'id' && !key.startsWith('_'))
        .slice(0, 6) // Limit to 6 columns
        .map((key) => ({
          key,
          label: key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          sortable: true,
        }));
    }

    return [];
  }, [propColumns, data]);

  // Get field type (from mappings or infer)
  const getFieldType = useCallback((key: string): FieldType => {
    // Common field type inference
    if (key.includes('date') || key.includes('time') || key.endsWith('_at')) {
      return 'datetime';
    }
    if (key.includes('email')) return 'email';
    if (key.includes('url') || key.includes('link')) return 'url';
    if (key.includes('image') || key.includes('avatar') || key.includes('photo')) {
      return 'asset_ref';
    }
    if (key === 'tags' || key.includes('categories')) return 'enum_multi';
    if (key === 'status' || key === 'state') return 'enum';
    return 'text';
  }, []);

  // Handle search
  const handleSearch = useCallback(
    (value: string) => {
      setSearchValue(value);
      search(value);
      setCurrentPage(0);
    },
    [search]
  );

  // Handle sort
  const handleSort = useCallback(
    (column: TableColumn) => {
      if (!column.sortable) return;

      let newSort: OrderBy | null;
      if (currentSort?.field === column.key) {
        if (currentSort.direction === 'asc') {
          newSort = { field: column.key, direction: 'desc' };
        } else {
          newSort = null; // Clear sort
        }
      } else {
        newSort = { field: column.key, direction: 'asc' };
      }

      setCurrentSort(newSort);
      setSort(newSort ? [newSort] : []);
      setCurrentPage(0);
    },
    [currentSort, setSort]
  );

  // Handle row selection
  const handleRowSelect = useCallback(
    (record: Record<string, unknown>) => {
      const id = String(record.id);

      if (selectionMode === 'single') {
        const isSelected = selectedIds.has(id);
        if (isSelected) {
          setSelectedIds(new Set());
          onRowSelect?.(record, false);
        } else {
          setSelectedIds(new Set([id]));
          onRowSelect?.(record, true);
        }
      } else {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
          newSet.delete(id);
          onRowSelect?.(record, false);
        } else {
          newSet.add(id);
          onRowSelect?.(record, true);
        }
        setSelectedIds(newSet);
      }
    },
    [selectionMode, selectedIds, onRowSelect]
  );

  // Handle page change
  const handlePageChange = useCallback(
    async (page: number) => {
      setCurrentPage(page);
      await goToPage(page);
    },
    [goToPage]
  );

  // Calculate total pages
  const totalPages = Math.ceil(totalCount / pageSize);

  // Get sort direction for column
  const getSortDirection = (key: string): 'asc' | 'desc' | null => {
    if (currentSort?.field === key) {
      return currentSort.direction;
    }
    return null;
  };

  return (
    <ViewWidgetShell
      variant="glass"
      loading={isLoading && data.length === 0}
      error={error}
      isEmpty={!isLoading && data.length === 0}
      emptyMessage="No records found"
      className={className}
      style={style}
    >
      {/* Search */}
      {searchable && (
        <div style={{ padding: `${viewThemeVars.spacing.md} ${viewThemeVars.spacing.md} 0` }}>
          <SearchInput
            value={searchValue}
            onChange={handleSearch}
            placeholder="Search records..."
          />
        </div>
      )}

      {/* Table */}
      <div style={tableStyles.container}>
        <table style={tableStyles.table}>
          <thead>
            <tr style={tableStyles.headerRow}>
              {selectable && (
                <th style={{ ...tableStyles.headerCell, width: '40px' }}>
                  {/* Select all checkbox could go here */}
                </th>
              )}
              {columns.map((column) => (
                <th
                  key={column.key}
                  style={{
                    ...tableStyles.headerCell,
                    width: column.width,
                    cursor: column.sortable ? 'pointer' : 'default',
                    userSelect: 'none',
                  }}
                  onClick={() => handleSort(column)}
                >
                  <span style={{ display: 'flex', alignItems: 'center' }}>
                    {column.label}
                    {sortable && column.sortable && (
                      <SortIndicator direction={getSortDirection(column.key)} />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {isLoading && data.length === 0 ? (
              // Loading skeleton rows
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} style={tableStyles.bodyRow}>
                  {selectable && <td style={tableStyles.bodyCell} />}
                  {columns.map((col) => (
                    <td key={col.key} style={tableStyles.bodyCell}>
                      <div
                        className="view-widget-skeleton"
                        style={{ ...skeletonStyles.base, ...skeletonStyles.text }}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              data.map((record) => {
                const id = String(record.id);
                const isSelected = selectedIds.has(id);

                return (
                  <tr
                    key={id}
                    style={{
                      ...tableStyles.bodyRow,
                      ...(isSelected ? tableStyles.selectedRow : {}),
                    }}
                    onClick={() => selectable && handleRowSelect(record)}
                  >
                    {selectable && (
                      <td style={tableStyles.bodyCell}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleRowSelect(record)}
                          style={{ cursor: 'pointer' }}
                        />
                      </td>
                    )}
                    {columns.map((column) => {
                      const value = record[column.key];
                      const type = column.type || getFieldType(column.key);

                      return (
                        <td key={column.key} style={tableStyles.bodyCell}>
                          {column.render ? (
                            column.render(value, record)
                          ) : (
                            <FieldRenderer value={value} type={type} maxLength={50} />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalCount > pageSize && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalCount={totalCount}
          pageSize={pageSize}
          onPageChange={handlePageChange}
        />
      )}

      {/* Loading overlay for subsequent loads */}
      {isLoading && data.length > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.3)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: viewThemeVars.radius.xl,
          }}
        >
          <span style={{ color: viewThemeVars.color.textPrimary }}>Loading...</span>
        </div>
      )}
    </ViewWidgetShell>
  );
};

TableViewWidget.displayName = 'TableViewWidget';

export default TableViewWidget;

/**
 * ViewWidgetShell Component
 *
 * Shared wrapper for view widgets providing:
 * - Header with title, search, and filters
 * - Content area
 * - Footer with pagination and actions
 * - Error boundary
 * - Loading state
 */

import React, { Component, useState, useEffect, useCallback } from 'react';
import {
  viewThemeVars,
  containerStyles,
  headerStyles,
  contentStyles,
  footerStyles,
  buttonStyles,
  inputStyles,
  emptyStateStyles,
  errorStateStyles,
  injectViewWidgetStyles,
} from '../styles';

// ============================================
// Types
// ============================================

export interface ViewWidgetShellProps {
  /** Widget title */
  title?: string;
  /** Widget subtitle/description */
  subtitle?: string;
  /** Container variant */
  variant?: 'glass' | 'elevated' | 'flat' | 'ghost';
  /** Loading state */
  loading?: boolean;
  /** Error message */
  error?: string | null;
  /** Empty state message */
  emptyMessage?: string;
  /** Whether to show empty state */
  isEmpty?: boolean;

  // Search
  /** Enable search input */
  searchable?: boolean;
  /** Search placeholder */
  searchPlaceholder?: string;
  /** Search value (controlled) */
  searchValue?: string;
  /** Search change handler */
  onSearchChange?: (value: string) => void;

  // Filters
  /** Filter options */
  filters?: FilterOption[];
  /** Active filter values */
  activeFilters?: Record<string, string>;
  /** Filter change handler */
  onFilterChange?: (key: string, value: string) => void;

  // Pagination
  /** Enable pagination */
  paginated?: boolean;
  /** Current page (1-indexed) */
  currentPage?: number;
  /** Total pages */
  totalPages?: number;
  /** Total records count */
  totalRecords?: number;
  /** Page change handler */
  onPageChange?: (page: number) => void;

  // Actions
  /** Header action buttons */
  headerActions?: React.ReactNode;
  /** Footer action buttons */
  footerActions?: React.ReactNode;

  /** Content */
  children?: React.ReactNode;
  /** Custom className */
  className?: string;
  /** Custom style */
  style?: React.CSSProperties;
}

export interface FilterOption {
  key: string;
  label: string;
  options: { value: string; label: string }[];
}

// ============================================
// Error Boundary
// ============================================

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ViewWidgetErrorBoundary extends Component<
  { children: React.ReactNode; onReset?: () => void },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; onReset?: () => void }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('ViewWidget Error:', error, errorInfo);
  }

  handleReset = (): void => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div style={errorStateStyles.container}>
          <div style={errorStateStyles.icon}>!</div>
          <h3 style={errorStateStyles.title}>Something went wrong</h3>
          <p style={errorStateStyles.message}>
            {this.state.error?.message || 'An unexpected error occurred'}
          </p>
          <button
            onClick={this.handleReset}
            style={{
              ...buttonStyles.secondary,
              marginTop: viewThemeVars.spacing.md,
            }}
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// ============================================
// Sub-Components
// ============================================

const SearchInput: React.FC<{
  value?: string;
  placeholder?: string;
  onChange?: (value: string) => void;
}> = ({ value = '', placeholder = 'Search...', onChange }) => {
  const [internalValue, setInternalValue] = useState(value);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (onChange && internalValue !== value) {
        onChange(internalValue);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [internalValue, onChange, value]);

  // Sync with external value
  useEffect(() => {
    setInternalValue(value);
  }, [value]);

  return (
    <div style={{ position: 'relative', flex: 1, maxWidth: '240px' }}>
      <span
        style={{
          position: 'absolute',
          left: '12px',
          top: '50%',
          transform: 'translateY(-50%)',
          color: viewThemeVars.color.textTertiary,
          fontSize: '14px',
          pointerEvents: 'none',
        }}
      >
        🔍
      </span>
      <input
        type="text"
        value={internalValue}
        onChange={(e) => setInternalValue(e.target.value)}
        placeholder={placeholder}
        className="view-widget-input"
        style={inputStyles.search}
      />
    </div>
  );
};

const FilterDropdown: React.FC<{
  filter: FilterOption;
  value?: string;
  onChange?: (key: string, value: string) => void;
}> = ({ filter, value = '', onChange }) => (
  <select
    value={value}
    onChange={(e) => onChange?.(filter.key, e.target.value)}
    style={inputStyles.select}
  >
    <option value="">{filter.label}</option>
    {filter.options.map((opt) => (
      <option key={opt.value} value={opt.value}>
        {opt.label}
      </option>
    ))}
  </select>
);

const Pagination: React.FC<{
  currentPage: number;
  totalPages: number;
  totalRecords?: number;
  onPageChange?: (page: number) => void;
}> = ({ currentPage, totalPages, totalRecords, onPageChange }) => {
  const handlePrev = useCallback(() => {
    if (currentPage > 1) {
      onPageChange?.(currentPage - 1);
    }
  }, [currentPage, onPageChange]);

  const handleNext = useCallback(() => {
    if (currentPage < totalPages) {
      onPageChange?.(currentPage + 1);
    }
  }, [currentPage, totalPages, onPageChange]);

  return (
    <div style={footerStyles.pagination}>
      <button
        onClick={handlePrev}
        disabled={currentPage <= 1}
        style={{
          ...buttonStyles.icon,
          opacity: currentPage <= 1 ? 0.5 : 1,
          cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
        }}
        aria-label="Previous page"
      >
        <span style={{ fontSize: '14px' }}>&lt;</span>
      </button>

      <span>
        Page {currentPage} of {totalPages}
        {totalRecords !== undefined && (
          <span style={{ marginLeft: '8px', color: viewThemeVars.color.textTertiary }}>
            ({totalRecords} records)
          </span>
        )}
      </span>

      <button
        onClick={handleNext}
        disabled={currentPage >= totalPages}
        style={{
          ...buttonStyles.icon,
          opacity: currentPage >= totalPages ? 0.5 : 1,
          cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
        }}
        aria-label="Next page"
      >
        <span style={{ fontSize: '14px' }}>&gt;</span>
      </button>
    </div>
  );
};

const LoadingSkeleton: React.FC = () => (
  <div style={{ padding: viewThemeVars.spacing.lg }}>
    {[1, 2, 3].map((i) => (
      <div
        key={i}
        className="view-widget-skeleton"
        style={{
          height: '60px',
          marginBottom: viewThemeVars.spacing.md,
          borderRadius: viewThemeVars.radius.md,
        }}
      />
    ))}
  </div>
);

const EmptyState: React.FC<{ message?: string }> = ({
  message = 'No data to display',
}) => (
  <div style={emptyStateStyles.container}>
    <div style={emptyStateStyles.icon}>📭</div>
    <h3 style={emptyStateStyles.title}>No Results</h3>
    <p style={emptyStateStyles.message}>{message}</p>
  </div>
);

const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => (
  <div style={errorStateStyles.container}>
    <div style={errorStateStyles.icon}>⚠️</div>
    <h3 style={errorStateStyles.title}>Error</h3>
    <p style={errorStateStyles.message}>{message}</p>
    {onRetry && (
      <button
        onClick={onRetry}
        style={{
          ...buttonStyles.secondary,
          marginTop: viewThemeVars.spacing.md,
        }}
      >
        Retry
      </button>
    )}
  </div>
);

// ============================================
// Main Component
// ============================================

export const ViewWidgetShell: React.FC<ViewWidgetShellProps> = ({
  title,
  subtitle,
  variant = 'glass',
  loading = false,
  error = null,
  emptyMessage = 'No data to display',
  isEmpty = false,

  // Search
  searchable = false,
  searchPlaceholder,
  searchValue,
  onSearchChange,

  // Filters
  filters = [],
  activeFilters = {},
  onFilterChange,

  // Pagination
  paginated = false,
  currentPage = 1,
  totalPages = 1,
  totalRecords,
  onPageChange,

  // Actions
  headerActions,
  footerActions,

  children,
  className = '',
  style,
}) => {
  // Inject styles on mount
  useEffect(() => {
    injectViewWidgetStyles();
  }, []);

  // Get container style based on variant
  const getContainerStyle = (): React.CSSProperties => {
    switch (variant) {
      case 'glass':
        return containerStyles.glassCard;
      case 'elevated':
        return containerStyles.elevatedCard;
      case 'flat':
        return containerStyles.flatCard;
      case 'ghost':
        return containerStyles.ghost;
      default:
        return containerStyles.glassCard;
    }
  };

  // Check if header should be shown
  const showHeader =
    title || subtitle || searchable || filters.length > 0 || headerActions;

  // Check if footer should be shown
  const showFooter = paginated || footerActions;

  return (
    <ViewWidgetErrorBoundary>
      <div
        className={`view-widget-shell ${className}`}
        style={{
          ...getContainerStyle(),
          display: 'flex',
          flexDirection: 'column',
          minHeight: '200px',
          ...style,
        }}
      >
        {/* Header */}
        {showHeader && (
          <div style={headerStyles.base}>
            {/* Title section */}
            {(title || subtitle) && (
              <div style={{ flex: 1, minWidth: 0 }}>
                {title && <h3 style={headerStyles.title}>{title}</h3>}
                {subtitle && <p style={headerStyles.subtitle}>{subtitle}</p>}
              </div>
            )}

            {/* Search and filters */}
            {(searchable || filters.length > 0) && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: viewThemeVars.spacing.sm,
                  flexWrap: 'wrap',
                }}
              >
                {searchable && (
                  <SearchInput
                    value={searchValue}
                    placeholder={searchPlaceholder}
                    onChange={onSearchChange}
                  />
                )}

                {filters.map((filter) => (
                  <FilterDropdown
                    key={filter.key}
                    filter={filter}
                    value={activeFilters[filter.key]}
                    onChange={onFilterChange}
                  />
                ))}
              </div>
            )}

            {/* Header actions */}
            {headerActions && (
              <div style={headerStyles.actions}>{headerActions}</div>
            )}
          </div>
        )}

        {/* Content */}
        <div
          style={{
            ...contentStyles.scrollable,
            flex: 1,
            minHeight: 0,
          }}
        >
          {loading && <LoadingSkeleton />}
          {!loading && error && <ErrorState message={error} />}
          {!loading && !error && isEmpty && <EmptyState message={emptyMessage} />}
          {!loading && !error && !isEmpty && children}
        </div>

        {/* Footer */}
        {showFooter && !loading && !error && !isEmpty && (
          <div style={footerStyles.base}>
            {/* Pagination */}
            {paginated && (
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalRecords={totalRecords}
                onPageChange={onPageChange}
              />
            )}

            {/* Footer actions */}
            {footerActions && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: viewThemeVars.spacing.sm,
                  marginLeft: 'auto',
                }}
              >
                {footerActions}
              </div>
            )}
          </div>
        )}
      </div>
    </ViewWidgetErrorBoundary>
  );
};

ViewWidgetShell.displayName = 'ViewWidgetShell';

export default ViewWidgetShell;

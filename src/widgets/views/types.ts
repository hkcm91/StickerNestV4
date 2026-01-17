/**
 * ViewWidget Types
 *
 * Type definitions for data-bound view widgets that display schema data.
 * Extends the base widget types with view-specific functionality.
 */

import type { ReactNode } from 'react';
import type { ViewWidgetManifest, DataFeature } from '../../types/view-widget';
import type { FieldType } from '../../types/schema';
import type {
  UseDataBindingOptions,
  UseDataBindingReturn,
  QueryFilter,
  OrderBy,
} from '../../hooks/useDataBinding';

// ============================================
// Re-exports from core types
// ============================================

export type { ViewWidgetManifest, DataFeature, FieldType };
export type { UseDataBindingOptions, UseDataBindingReturn, QueryFilter, OrderBy };

// ============================================
// BaseViewWidget Props
// ============================================

export interface BaseViewWidgetProps<T = Record<string, unknown>> {
  /** Widget instance ID */
  instanceId: string;
  /** Data binding configuration */
  binding: UseDataBindingOptions;
  /** Manifest for this widget */
  manifest: ViewWidgetManifest;
  /** Children receive the binding context */
  children: (context: ViewWidgetContext<T>) => ReactNode;
  /** Called when data changes */
  onDataChange?: (data: T[]) => void;
  /** Called on error */
  onError?: (error: Error) => void;
  /** Called when ready state changes */
  onReady?: (ready: boolean) => void;
  /** Called when binding state changes */
  onBound?: (bound: boolean) => void;
}

// ============================================
// ViewWidget Context
// ============================================

export interface ViewWidgetContext<T = Record<string, unknown>>
  extends UseDataBindingReturn<T> {
  // Manifest info
  manifest: ViewWidgetManifest;
  instanceId: string;

  // Lifecycle state
  isReady: boolean;
  isBound: boolean;

  // Feature checks
  canSearch: boolean;
  canFilter: boolean;
  canSort: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPaginate: boolean;

  // Cardinality
  isSingleRecord: boolean;
  isListRecord: boolean;

  // UI Helpers
  getFieldValue: (record: T, role: string) => unknown;
  formatField: (value: unknown, type: FieldType) => string;

  // Field metadata
  getFieldType: (role: string) => FieldType | null;
  getFieldLabel: (role: string) => string;
  isFieldRequired: (role: string) => boolean;
}

// ============================================
// Field Formatting Options
// ============================================

export interface FieldFormatOptions {
  /** Date format string (for date/datetime) */
  dateFormat?: string;
  /** Locale for number/date formatting */
  locale?: string;
  /** Maximum length for text truncation */
  maxLength?: number;
  /** Placeholder for null/undefined values */
  emptyPlaceholder?: string;
  /** Whether to show units (for numbers) */
  showUnits?: boolean;
  /** Unit label */
  unit?: string;
}

// ============================================
// View State Types
// ============================================

export interface ViewState {
  /** Current search query */
  searchQuery: string;
  /** Active filters */
  filters: QueryFilter[];
  /** Sort configuration */
  sortBy: OrderBy[];
  /** Selected item ID */
  selectedId: string | null;
  /** Expanded items (for tree/accordion views) */
  expandedIds: string[];
  /** View mode (grid, list, etc.) */
  viewMode?: string;
  /** Page/scroll position for pagination */
  page: number;
}

export interface ViewStateActions {
  setSearchQuery: (query: string) => void;
  setFilters: (filters: QueryFilter[]) => void;
  setSortBy: (sortBy: OrderBy[]) => void;
  setSelectedId: (id: string | null) => void;
  toggleExpanded: (id: string) => void;
  setViewMode: (mode: string) => void;
  setPage: (page: number) => void;
  resetState: () => void;
}

// ============================================
// View Widget Events
// ============================================

export interface ViewWidgetEvents<T = Record<string, unknown>> {
  /** Item was selected */
  'item:selected': { item: T | null; previousItem: T | null };
  /** Item was activated (double-click, enter) */
  'item:activated': { item: T };
  /** Item action triggered */
  'item:action': { item: T; action: string; payload?: unknown };
  /** Data was refreshed */
  'data:refreshed': { count: number };
  /** Search was performed */
  'search:performed': { query: string; resultCount: number };
  /** Filter was applied */
  'filter:applied': { filters: QueryFilter[] };
  /** Sort was changed */
  'sort:changed': { sortBy: OrderBy[] };
  /** Create requested */
  'create:requested': Record<string, unknown>;
  /** Edit requested */
  'edit:requested': { item: T };
  /** Delete requested */
  'delete:requested': { item: T };
}

// ============================================
// Render Props Types
// ============================================

export interface ViewItemRenderProps<T = Record<string, unknown>> {
  /** The data item */
  item: T;
  /** Item index in the list */
  index: number;
  /** Whether item is selected */
  isSelected: boolean;
  /** Whether item is focused */
  isFocused: boolean;
  /** Get a field value by role */
  getField: (role: string) => unknown;
  /** Format a field value */
  formatField: (role: string) => string;
  /** Select this item */
  select: () => void;
  /** Activate this item */
  activate: () => void;
}

export interface ViewEmptyStateProps {
  /** Whether data is loading */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Current search query */
  searchQuery: string;
  /** Whether any filters are active */
  hasFilters: boolean;
  /** Refresh data */
  refresh: () => void;
  /** Clear filters */
  clearFilters: () => void;
}

export interface ViewHeaderProps<T = Record<string, unknown>> {
  /** Total count of items */
  totalCount: number;
  /** Number of visible items */
  visibleCount: number;
  /** Whether search is available */
  canSearch: boolean;
  /** Whether filter is available */
  canFilter: boolean;
  /** Whether sort is available */
  canSort: boolean;
  /** Current search query */
  searchQuery: string;
  /** Active filters */
  filters: QueryFilter[];
  /** Current sort */
  sortBy: OrderBy[];
  /** Search handler */
  onSearch: (query: string) => void;
  /** Filter handler */
  onFilter: (filters: QueryFilter[]) => void;
  /** Sort handler */
  onSort: (sortBy: OrderBy[]) => void;
}

// ============================================
// Common View Widget Configurations
// ============================================

export interface ListViewConfig {
  /** Show item numbers */
  showNumbers?: boolean;
  /** Item height (for virtualization) */
  itemHeight?: number;
  /** Enable drag and drop */
  enableDragDrop?: boolean;
  /** Show dividers between items */
  showDividers?: boolean;
}

export interface GridViewConfig {
  /** Number of columns */
  columns?: number;
  /** Gap between items */
  gap?: number;
  /** Minimum item width */
  minItemWidth?: number;
  /** Aspect ratio for items */
  aspectRatio?: number;
}

export interface TableViewConfig {
  /** Visible columns */
  visibleColumns?: string[];
  /** Column widths */
  columnWidths?: Record<string, number>;
  /** Sticky header */
  stickyHeader?: boolean;
  /** Row height */
  rowHeight?: number;
  /** Enable column resize */
  enableColumnResize?: boolean;
  /** Enable column reorder */
  enableColumnReorder?: boolean;
}

export interface KanbanViewConfig {
  /** Field to group by */
  groupByField: string;
  /** Column order */
  columnOrder?: string[];
  /** Enable drag between columns */
  enableDragBetweenColumns?: boolean;
}

// ============================================
// Type Guards
// ============================================

export function isViewWidgetContext<T>(
  value: unknown
): value is ViewWidgetContext<T> {
  if (typeof value !== 'object' || value === null) return false;
  const ctx = value as Record<string, unknown>;
  return (
    typeof ctx.instanceId === 'string' &&
    typeof ctx.isReady === 'boolean' &&
    typeof ctx.isBound === 'boolean' &&
    typeof ctx.getFieldValue === 'function'
  );
}

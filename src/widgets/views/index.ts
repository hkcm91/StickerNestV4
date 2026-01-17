/**
 * View Widgets Module
 *
 * Data-bound widgets that display schema data.
 * Provides the base infrastructure for building view widgets.
 */

// ============================================
// Core Components
// ============================================

export {
  BaseViewWidget,
  withViewWidget,
  type WithViewWidgetProps,
} from './BaseViewWidget';

// ============================================
// View Widget Components
// ============================================

export { CardViewWidget, type CardViewWidgetProps } from './CardViewWidget';
export { TableViewWidget, type TableViewWidgetProps, type TableColumn } from './TableViewWidget';

// ============================================
// Shared Components
// ============================================

export { FieldRenderer, type FieldRendererProps } from './components/FieldRenderer';
export { ViewWidgetShell, type ViewWidgetShellProps } from './components/ViewWidgetShell';

// ============================================
// Types
// ============================================

export type {
  // Core view widget types
  BaseViewWidgetProps,
  ViewWidgetContext,

  // Re-exported from core
  ViewWidgetManifest,
  DataFeature,
  FieldType,

  // Data binding types
  UseDataBindingOptions,
  UseDataBindingReturn,
  QueryFilter,
  OrderBy,

  // Formatting
  FieldFormatOptions,

  // State management
  ViewState,
  ViewStateActions,

  // Events
  ViewWidgetEvents,

  // Render props
  ViewItemRenderProps,
  ViewEmptyStateProps,
  ViewHeaderProps,

  // View configurations
  ListViewConfig,
  GridViewConfig,
  TableViewConfig,
  KanbanViewConfig,
} from './types';

// Type guard
export { isViewWidgetContext } from './types';

/**
 * StickerNest v2 - Widget Registry Module
 * Central module for widget categorization and registry management.
 * VERSION: 2.0.0
 */

// Three-Axis Categorization Types
export type {
  WidgetFunction,
  WidgetDataType,
  WidgetDomainTag,
  WidgetClassification,
} from './WidgetCategory';

// Three-Axis Categorization Functions & Constants
export {
  WIDGET_CLASSIFICATIONS,
  getWidgetClassification,
  areWidgetsDataCompatible,
  findWidgetsByFunction,
  findWidgetsByDataType,
  findWidgetsByDomain,
} from './WidgetCategory';

// New 7-Category System (from types/widgetCategory.ts)
export type { WidgetCategory, CategoryMetadata, WidgetCapabilities, CapabilityFilter } from '../../types/widgetCategory';
export {
  CATEGORY_METADATA,
  ALL_CATEGORIES,
  DEFAULT_CAPABILITIES,
  CAPABILITY_FILTERS,
  MAX_TAGS,
  SUGGESTED_TAGS,
  getCategoryMetadata,
  isValidCategory,
  validateTags,
  getCommonConnections,
  matchesCapabilities,
} from '../../types/widgetCategory';

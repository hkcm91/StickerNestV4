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

// Legacy Category Types
export type { WidgetCategoryId, WidgetCategory, WidgetCategoryAssignment, CategoryValidationResult } from './WidgetCategory';

// Legacy Category Constants
export { DEFAULT_CATEGORIES, FORBIDDEN_CATEGORY_PATTERNS, DOMAIN_TO_CATEGORY, BADGE_CATEGORY_HINTS, TECHNOLOGY_CATEGORY_HINTS } from './WidgetCategory';

// Registry
export { WidgetCategoryRegistry, widgetCategoryRegistry } from './WidgetCategoryRegistry';

/**
 * StickerNest v2 - Widget Registry Module
 * Central module for widget categorization and registry management.
 * VERSION: 1.0.0
 */

// Types
export type { WidgetCategoryId, WidgetCategory, WidgetCategoryAssignment, CategoryValidationResult } from './WidgetCategory';

// Constants
export { DEFAULT_CATEGORIES, FORBIDDEN_CATEGORY_PATTERNS, DOMAIN_TO_CATEGORY, BADGE_CATEGORY_HINTS, TECHNOLOGY_CATEGORY_HINTS } from './WidgetCategory';

// Registry
export { WidgetCategoryRegistry, widgetCategoryRegistry } from './WidgetCategoryRegistry';

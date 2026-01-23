/**
 * StickerNest v2 - Storybook Widget Module
 *
 * Exports the Storybook widget and related types.
 * Includes companion widgets for templates and automation.
 * Also exports shared constants and utilities for consistent theming.
 */

// Main widgets
export { StorybookWidget, StorybookWidgetManifest, StorybookWidgetHTML } from './StorybookWidget';
export { GraphicNovelTemplatesWidget, GraphicNovelTemplatesManifest, GraphicNovelTemplatesHTML } from './GraphicNovelTemplatesWidget';
export { AutoPageTurnerWidget, AutoPageTurnerManifest, AutoPageTurnerHTML } from './AutoPageTurnerWidget';

// Types
export * from './types';

// Shared constants (colors, sizes, timing values)
export * from './constants';

// Utility functions and types (helpers, CSS generators)
export * from './utils';

/**
 * StickerNest v2 - Storybook Widget Module
 *
 * Exports the Storybook widget and related types.
 * Includes companion widgets for templates and automation.
 * Also exports shared constants and utilities for consistent theming.
 *
 * Storybook Pipeline Widgets:
 * - StoryTextListWidget: Collects/organizes text with vocabulary highlighting
 * - StoryPlayerWidget: Text reader with karaoke-style word highlighting
 * - StoryAudioRecorderWidget: Records/generates audio with word timing
 */

// Main widgets
export { StorybookWidget, StorybookWidgetManifest, StorybookWidgetHTML } from './StorybookWidget';
export { GraphicNovelTemplatesWidget, GraphicNovelTemplatesManifest, GraphicNovelTemplatesHTML } from './GraphicNovelTemplatesWidget';
export { AutoPageTurnerWidget, AutoPageTurnerManifest, AutoPageTurnerHTML } from './AutoPageTurnerWidget';

// Storybook Pipeline Widgets (Text → Player → Audio)
export { StoryTextListWidget, StoryTextListWidgetManifest, StoryTextListWidgetHTML } from './StoryTextListWidget';
export type { StoryTextItem, StoryTextListState } from './StoryTextListWidget';

export { StoryPlayerWidget, StoryPlayerWidgetManifest, StoryPlayerWidgetHTML } from './StoryPlayerWidget';
export type { WordTiming, PlayerTextItem, PlaybackMode, StoryPlayerState } from './StoryPlayerWidget';

export { StoryAudioRecorderWidget, StoryAudioRecorderWidgetManifest, StoryAudioRecorderWidgetHTML } from './StoryAudioRecorderWidget';
export type { AudioItem, RecordingMode } from './StoryAudioRecorderWidget';

// Types
export * from './types';

// Shared constants (colors, sizes, timing values)
export * from './constants';

// Utility functions and types (helpers, CSS generators)
export * from './utils';

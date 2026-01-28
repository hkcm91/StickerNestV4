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

import type { BuiltinWidget } from '../types';

// Main widgets
import { StorybookWidget } from './StorybookWidget';
import { GraphicNovelTemplatesWidget } from './GraphicNovelTemplatesWidget';
import { AutoPageTurnerWidget } from './AutoPageTurnerWidget';
import { StoryTextListWidget } from './StoryTextListWidget';
import { StoryPlayerWidget } from './StoryPlayerWidget';
import { StoryAudioRecorderWidget } from './StoryAudioRecorderWidget';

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

/**
 * All Storybook widgets as a record for easy registration
 */
export const STORYBOOK_WIDGETS: Record<string, BuiltinWidget> = {
  'stickernest.storybook': StorybookWidget,
  'stickernest.graphic-novel-templates': GraphicNovelTemplatesWidget,
  'stickernest.auto-page-turner': AutoPageTurnerWidget,
  'stickernest.story-text-list': StoryTextListWidget,
  'stickernest.story-player': StoryPlayerWidget,
  'stickernest.story-audio-recorder': StoryAudioRecorderWidget,
};

/**
 * Widget IDs for this pipeline
 */
export const STORYBOOK_WIDGET_IDS = [
  'stickernest.storybook',
  'stickernest.graphic-novel-templates',
  'stickernest.auto-page-turner',
  'stickernest.story-text-list',
  'stickernest.story-player',
  'stickernest.story-audio-recorder',
] as const;

/**
 * Storybook Pipeline Preset
 *
 * A pre-configured pipeline for creating interactive storybooks with
 * text collection, karaoke-style reading, and audio recording/generation.
 *
 * Flow: Text List → Player ← Audio Recorder
 */
export const STORYBOOK_PIPELINE_PRESET = {
  id: 'storybook-reading-pipeline',
  name: 'Storybook Reading Pipeline',
  description: 'Interactive storybook with text collection, karaoke reading, and audio recording/TTS',
  version: '1.0.0',
  widgets: STORYBOOK_WIDGET_IDS,
  connections: [
    // Text List outputs to Player (text items flow)
    {
      from: { widgetId: 'stickernest.story-text-list', port: 'list.changed' },
      to: { widgetId: 'stickernest.story-player', port: 'list.load' },
    },
    // Text List outputs to Audio Recorder (text for recording)
    {
      from: { widgetId: 'stickernest.story-text-list', port: 'list.changed' },
      to: { widgetId: 'stickernest.story-audio-recorder', port: 'text.load' },
    },
    // Text List item selection to Player
    {
      from: { widgetId: 'stickernest.story-text-list', port: 'list.itemSelected' },
      to: { widgetId: 'stickernest.story-player', port: 'item.select' },
    },
    // Audio Recorder outputs to Player (audio with word timings)
    {
      from: { widgetId: 'stickernest.story-audio-recorder', port: 'audio.ready' },
      to: { widgetId: 'stickernest.story-player', port: 'audio.load' },
    },
    // Auto Page Turner receives page info from Storybook
    {
      from: { widgetId: 'stickernest.storybook', port: 'page.changed' },
      to: { widgetId: 'stickernest.auto-page-turner', port: 'page.current' },
    },
    // Auto Page Turner controls Storybook pages
    {
      from: { widgetId: 'stickernest.auto-page-turner', port: 'page.next' },
      to: { widgetId: 'stickernest.storybook', port: 'page.next' },
    },
    // Graphic Novel Templates apply to Storybook
    {
      from: { widgetId: 'stickernest.graphic-novel-templates', port: 'template.applied' },
      to: { widgetId: 'stickernest.storybook', port: 'story.load' },
    },
  ],
  layout: {
    positions: [
      { widgetId: 'stickernest.storybook', x: 400, y: 50 },
      { widgetId: 'stickernest.graphic-novel-templates', x: 50, y: 50 },
      { widgetId: 'stickernest.auto-page-turner', x: 750, y: 50 },
      { widgetId: 'stickernest.story-text-list', x: 50, y: 350 },
      { widgetId: 'stickernest.story-player', x: 400, y: 350 },
      { widgetId: 'stickernest.story-audio-recorder', x: 750, y: 350 },
    ],
  },
};

// Types
export * from './types';

// Shared constants (colors, sizes, timing values)
export * from './constants';

// Utility functions and types (helpers, CSS generators)
export * from './utils';

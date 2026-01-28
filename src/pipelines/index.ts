/**
 * StickerNest v2 - Pipelines Module
 *
 * Central module for pipeline building and preset management.
 *
 * ## Pipeline Builder
 * Fluent API for creating pipelines programmatically:
 * ```typescript
 * const pipeline = PipelineBuilder.create('my-pipeline', canvasId)
 *   .connect(timerWidget, 'tick').to(displayWidget, 'setValue')
 *   .build();
 * ```
 *
 * ## Pipeline Presets
 * Pre-configured widget pipelines for common use cases:
 * - Halo: Personal document management
 * - Grocery: Kitchen management and meal planning
 * - MySpace: Nostalgic social profile
 * - Win98: Retro desktop experience
 * - Storybook: Interactive reading experience
 * - Wiki: Knowledge management
 * - Automation: AI design generation
 * - Social: Canvas social features
 * - Sign-In: Customer authentication
 * - Commerce: E-commerce storefront
 * - Spatial: VR/AR experiences
 */

// Builder API
export {
  PipelineBuilder,
  createSimplePipeline,
  createFanOutPipeline,
  createFanInPipeline,
  mergePipelines,
} from './PipelineBuilder';

// Presets
export {
  // All preset objects
  PIPELINE_PRESETS,
  ALL_PIPELINE_PRESETS,
  PRESET_CATEGORIES,
  // Individual presets
  HALO_PIPELINE_PRESET,
  GROCERY_PIPELINE_PRESET,
  MYSPACE_PIPELINE_PRESET,
  WIN98_PIPELINE_PRESET,
  STORYBOOK_PIPELINE_PRESET,
  WIKI_PIPELINE_PRESET,
  AUTOMATION_PIPELINE_PRESET,
  SOCIAL_PIPELINE_PRESET,
  SIGNIN_PIPELINE_PRESET,
  COMMERCE_PIPELINE_PRESET,
  SPATIAL_PIPELINE_PRESET,
  SPATIAL_GAME_ROOM_PRESET,
  SPATIAL_PETS_PRESET,
  // Helper functions
  getPipelinePreset,
  getPresetsByCategory,
  getPresetMetadata,
  getAllPresetMetadata,
  searchPresets,
} from './presets';

// Types
export type { PipelinePreset } from './presets';

// Templates (for automation widgets)
export * from './templates';

/**
 * StickerNest v2 - Pipeline Presets Registry
 *
 * Central registry for all pre-configured widget pipeline presets.
 * Each preset defines a set of widgets and their connections.
 *
 * ## Pipeline Preset Format
 *
 * ```typescript
 * {
 *   id: string,          // Unique identifier
 *   name: string,        // Display name
 *   description: string, // Human-readable description
 *   version: string,     // Semantic version
 *   widgets: string[],   // Widget IDs to include
 *   connections: [{      // Pipeline connections
 *     from: { widgetId: string, port: string },
 *     to: { widgetId: string, port: string }
 *   }],
 *   layout: {            // Visual layout hints
 *     positions: [{ widgetId: string, x: number, y: number }]
 *   }
 * }
 * ```
 */

// Import all pipeline presets from widget modules
import { HALO_PIPELINE_PRESET } from '../widgets/builtin/halo';
import { GROCERY_PIPELINE_PRESET } from '../widgets/builtin/grocery';
import { MYSPACE_PIPELINE_PRESET } from '../widgets/builtin/myspace';
import { WIN98_PIPELINE_PRESET } from '../widgets/builtin/win98';
import { STORYBOOK_PIPELINE_PRESET } from '../widgets/builtin/storybook';
import { WIKI_PIPELINE_PRESET } from '../widgets/builtin/wiki';
import { AUTOMATION_PIPELINE_PRESET } from '../widgets/builtin/automation';
import { SOCIAL_PIPELINE_PRESET } from '../widgets/builtin/social';
import { SIGNIN_PIPELINE_PRESET } from '../widgets/builtin/signin';
import { COMMERCE_PIPELINE_PRESET } from '../widgets/builtin/commerce';
import {
  SPATIAL_PIPELINE_PRESET,
  SPATIAL_GAME_ROOM_PRESET,
  SPATIAL_PETS_PRESET,
} from '../widgets/builtin/spatial';

// Re-export all presets
export {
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
};

/**
 * Pipeline Preset Type
 */
export interface PipelinePreset {
  id: string;
  name: string;
  description: string;
  version: string;
  widgets: readonly string[];
  connections: readonly {
    from: { widgetId: string; port: string };
    to: { widgetId: string; port: string };
  }[];
  layout: {
    positions: readonly { widgetId: string; x: number; y: number }[];
  };
}

/**
 * All available pipeline presets indexed by ID
 */
export const PIPELINE_PRESETS: Record<string, PipelinePreset> = {
  // Personal/Productivity
  [HALO_PIPELINE_PRESET.id]: HALO_PIPELINE_PRESET as PipelinePreset,
  [GROCERY_PIPELINE_PRESET.id]: GROCERY_PIPELINE_PRESET as PipelinePreset,
  [WIKI_PIPELINE_PRESET.id]: WIKI_PIPELINE_PRESET as PipelinePreset,

  // Themed Experiences
  [MYSPACE_PIPELINE_PRESET.id]: MYSPACE_PIPELINE_PRESET as PipelinePreset,
  [WIN98_PIPELINE_PRESET.id]: WIN98_PIPELINE_PRESET as PipelinePreset,

  // Content Creation
  [STORYBOOK_PIPELINE_PRESET.id]: STORYBOOK_PIPELINE_PRESET as PipelinePreset,
  [AUTOMATION_PIPELINE_PRESET.id]: AUTOMATION_PIPELINE_PRESET as PipelinePreset,

  // Social & Community
  [SOCIAL_PIPELINE_PRESET.id]: SOCIAL_PIPELINE_PRESET as PipelinePreset,

  // Commerce & Auth
  [SIGNIN_PIPELINE_PRESET.id]: SIGNIN_PIPELINE_PRESET as PipelinePreset,
  [COMMERCE_PIPELINE_PRESET.id]: COMMERCE_PIPELINE_PRESET as PipelinePreset,

  // Spatial/VR/AR
  [SPATIAL_PIPELINE_PRESET.id]: SPATIAL_PIPELINE_PRESET as PipelinePreset,
  [SPATIAL_GAME_ROOM_PRESET.id]: SPATIAL_GAME_ROOM_PRESET as PipelinePreset,
  [SPATIAL_PETS_PRESET.id]: SPATIAL_PETS_PRESET as PipelinePreset,
};

/**
 * All pipeline presets as an array
 */
export const ALL_PIPELINE_PRESETS: PipelinePreset[] = Object.values(PIPELINE_PRESETS);

/**
 * Pipeline preset categories for UI organization
 */
export const PRESET_CATEGORIES = {
  productivity: [
    HALO_PIPELINE_PRESET.id,
    GROCERY_PIPELINE_PRESET.id,
    WIKI_PIPELINE_PRESET.id,
  ],
  themed: [
    MYSPACE_PIPELINE_PRESET.id,
    WIN98_PIPELINE_PRESET.id,
  ],
  content: [
    STORYBOOK_PIPELINE_PRESET.id,
    AUTOMATION_PIPELINE_PRESET.id,
  ],
  social: [
    SOCIAL_PIPELINE_PRESET.id,
  ],
  commerce: [
    SIGNIN_PIPELINE_PRESET.id,
    COMMERCE_PIPELINE_PRESET.id,
  ],
  spatial: [
    SPATIAL_PIPELINE_PRESET.id,
    SPATIAL_GAME_ROOM_PRESET.id,
    SPATIAL_PETS_PRESET.id,
  ],
} as const;

/**
 * Get a pipeline preset by ID
 */
export function getPipelinePreset(id: string): PipelinePreset | undefined {
  return PIPELINE_PRESETS[id];
}

/**
 * Get all presets in a category
 */
export function getPresetsByCategory(
  category: keyof typeof PRESET_CATEGORIES
): PipelinePreset[] {
  return PRESET_CATEGORIES[category]
    .map(id => PIPELINE_PRESETS[id])
    .filter(Boolean);
}

/**
 * Get preset metadata for UI display
 */
export function getPresetMetadata(id: string): {
  id: string;
  name: string;
  description: string;
  widgetCount: number;
  connectionCount: number;
} | undefined {
  const preset = PIPELINE_PRESETS[id];
  if (!preset) return undefined;

  return {
    id: preset.id,
    name: preset.name,
    description: preset.description,
    widgetCount: preset.widgets.length,
    connectionCount: preset.connections.length,
  };
}

/**
 * Get all preset metadata for listing
 */
export function getAllPresetMetadata() {
  return ALL_PIPELINE_PRESETS.map(preset => ({
    id: preset.id,
    name: preset.name,
    description: preset.description,
    widgetCount: preset.widgets.length,
    connectionCount: preset.connections.length,
  }));
}

/**
 * Search presets by name or description
 */
export function searchPresets(query: string): PipelinePreset[] {
  const lowerQuery = query.toLowerCase();
  return ALL_PIPELINE_PRESETS.filter(
    preset =>
      preset.name.toLowerCase().includes(lowerQuery) ||
      preset.description.toLowerCase().includes(lowerQuery)
  );
}

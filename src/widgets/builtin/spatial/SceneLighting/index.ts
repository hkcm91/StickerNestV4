/**
 * SceneLighting Widget - Main Exports
 *
 * A spatial VR/AR widget for controlling scene lighting ambiance.
 *
 * Features:
 * - Ambient and directional light controls
 * - Quick lighting presets (default, warm, cool, neon, dramatic, dark)
 * - Add/remove colored point lights
 * - Color swatches for easy selection
 * - Live visual feedback in 3D space
 */

// Main widget component
export { SceneLighting3D, default } from './SceneLightingWidget';

// Manifest
export { SceneLightingManifest } from './manifest';

// Types
export type { SceneLighting3DProps, LightPreset } from './types';
export { LIGHT_PRESETS, POINT_LIGHT_COLORS } from './types';

// Re-export as BuiltinWidget for registry compatibility
import { SceneLighting3D } from './SceneLightingWidget';
import { SceneLightingManifest } from './manifest';
import type { BuiltinWidget } from '../../types';

export const SceneLightingWidget: BuiltinWidget = {
  manifest: SceneLightingManifest,
  component: SceneLighting3D,
};

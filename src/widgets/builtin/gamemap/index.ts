/**
 * StickerNest v2 - Game Map Widget Exports
 * Responsive game map builder that syncs with canvas toolbar grid settings
 */

import type { BuiltinWidget } from '../types';
import { GameMapWidget } from './GameMapWidget';
import { IsometricMapEditorWidget } from './IsometricMapEditorWidget';
import { GameMapWidgetManifest, IsometricMapEditorManifest } from './manifest';

// Re-export types
export * from './types';

// Re-export manifests
export { GameMapWidgetManifest, IsometricMapEditorManifest } from './manifest';

// Re-export components
export { GameMapWidget } from './GameMapWidget';
export { IsometricMapEditorWidget } from './IsometricMapEditorWidget';

// Default widget export for registration (basic)
export const GameMapBuiltinWidget: BuiltinWidget = {
  manifest: GameMapWidgetManifest,
  component: GameMapWidget,
};

// Isometric map editor widget export
export const IsometricMapEditorBuiltinWidget: BuiltinWidget = {
  manifest: IsometricMapEditorManifest,
  component: IsometricMapEditorWidget,
};

export default GameMapBuiltinWidget;

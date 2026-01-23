/**
 * StickerNest v2 - Game Map Widget Exports
 * Responsive game map builder that syncs with canvas toolbar grid settings
 */

import type { BuiltinWidget } from '../types';
import { GameMapWidget } from './GameMapWidget';
import { GameMapWidgetManifest } from './manifest';

// Re-export types
export * from './types';

// Re-export manifest
export { GameMapWidgetManifest } from './manifest';

// Re-export component
export { GameMapWidget } from './GameMapWidget';

// Default widget export for registration
export const GameMapBuiltinWidget: BuiltinWidget = {
  manifest: GameMapWidgetManifest,
  component: GameMapWidget,
};

export default GameMapBuiltinWidget;

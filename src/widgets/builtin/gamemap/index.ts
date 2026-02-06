/**
 * StickerNest v2 - Game Map Widget Exports
 * Responsive game map builder that syncs with canvas toolbar grid settings
 */

import type { BuiltinWidget } from '../types';
import { GameMapWidget } from './GameMapWidget';
import { IsometricMapEditorWidget } from './IsometricMapEditorWidget';
import { SpriteTileStudioWidget } from './SpriteTileStudioWidget';
import { CollisionEditorWidget } from './CollisionEditorWidget';
import { CharacterControllerWidget } from './CharacterControllerWidget';
import { GameRunnerWidget } from './GameRunnerWidget';
import { VoxelEditorWidget } from './voxel/VoxelEditorWidget';
import {
  GameMapWidgetManifest,
  IsometricMapEditorManifest,
  SpriteTileStudioManifest,
  CollisionEditorManifest,
  CharacterControllerManifest,
  GameRunnerManifest,
  VoxelEditorManifest,
} from './manifest';

// Re-export types
export * from './types';

// Re-export manifests
export {
  GameMapWidgetManifest,
  IsometricMapEditorManifest,
  SpriteTileStudioManifest,
  CollisionEditorManifest,
  CharacterControllerManifest,
  GameRunnerManifest,
  VoxelEditorManifest,
} from './manifest';

// Re-export components
export { GameMapWidget } from './GameMapWidget';
export { IsometricMapEditorWidget } from './IsometricMapEditorWidget';
export { SpriteTileStudioWidget } from './SpriteTileStudioWidget';
export { CollisionEditorWidget } from './CollisionEditorWidget';
export { CharacterControllerWidget } from './CharacterControllerWidget';
export { GameRunnerWidget } from './GameRunnerWidget';
export { VoxelEditorWidget } from './voxel/VoxelEditorWidget';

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

// Sprite Tile Studio widget export
export const SpriteTileStudioBuiltinWidget: BuiltinWidget = {
  manifest: SpriteTileStudioManifest,
  component: SpriteTileStudioWidget,
};

// Collision Editor widget export
export const CollisionEditorBuiltinWidget: BuiltinWidget = {
  manifest: CollisionEditorManifest,
  component: CollisionEditorWidget,
};

// Character Controller widget export
export const CharacterControllerBuiltinWidget: BuiltinWidget = {
  manifest: CharacterControllerManifest,
  component: CharacterControllerWidget,
};

// Game Runner widget export
export const GameRunnerBuiltinWidget: BuiltinWidget = {
  manifest: GameRunnerManifest,
  component: GameRunnerWidget,
};

// Voxel Editor widget export
export const VoxelEditorBuiltinWidget: BuiltinWidget = {
  manifest: VoxelEditorManifest,
  component: VoxelEditorWidget,
};

export default GameMapBuiltinWidget;

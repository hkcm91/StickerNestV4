/**
 * HomeBuilder Widget - Main Exports
 *
 * A spatial widget for building homes/structures in 3D VR/AR.
 * Features:
 * - Wall placement with two-click definition
 * - Floor placement with polygon definition
 * - Physics collision (Rapier) - walls block movement
 * - Grid snapping for precise placement
 * - Material customization
 * - Export/import building data
 * - VR controller support
 */

// Main widget component
export { HomeBuilderWidget, default } from './HomeBuilderWidget';

// Native 3D component (for use in spatial scene without separate Canvas)
export { HomeBuilder3D } from './HomeBuilder3D';

// Manifest
export { HomeBuilderManifest } from './manifest';

// Store
export {
  useBuildingStore,
  useWalls,
  useFloors,
  useBuildingMode,
  usePlacementState,
  useSelectionState,
  useGridConfig,
} from './store/useBuildingStore';

// Types
export type {
  WallSegment,
  FloorSection,
  WallOpening,
  BuildingMode,
  PlacementState,
  SelectionState,
  GridConfig,
  MaterialConfig,
  BuildingMaterial,
} from './types';

// Components for external use
export { BuildingRenderer, BuildingScene } from './components/BuildingRenderer';
export { BuildingGrid, BuildingGridLines } from './components/BuildingGrid';
export { BuildingControls } from './components/BuildingControls';
export { WallSegment3D, WallPreview } from './components/WallSegment3D';
export { FloorSection3D, FloorPreview } from './components/FloorSection3D';

// Hooks
export { usePlacement, useVRPlacement } from './hooks/usePlacement';

// Utilities
export {
  generateId,
  snapToGrid,
  calculateWallLength,
  calculateWallRotation,
  calculateWallCenter,
  WALL_HEIGHT,
  WALL_THICKNESS,
  FLOOR_THICKNESS,
  DEFAULT_WALL_MATERIAL,
  DEFAULT_FLOOR_MATERIAL,
  DEFAULT_GRID_CONFIG,
} from './types';

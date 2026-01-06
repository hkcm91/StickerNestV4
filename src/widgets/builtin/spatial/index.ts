/**
 * StickerNest - Spatial Widgets
 *
 * Widgets designed specifically for VR/AR spatial experiences.
 * These work with the collision system for surface-aware placement.
 */

export {
  SpatialMediaControllerWidget,
  SpatialMediaControllerWidgetManifest,
  SpatialMediaControllerWidgetHTML,
} from './SpatialMediaControllerWidget';

export {
  EnvironmentControlWidget,
  EnvironmentControlWidgetManifest,
  EnvironmentControlWidgetHTML,
} from './EnvironmentControlWidget';

export {
  ARPortalWidget,
  ARPortalWidgetManifest,
  ARPortal3D,
} from './ARPortalWidget';

export {
  TeleportSpotsWidget,
  TeleportSpotsWidgetManifest,
  TeleportSpots3D,
} from './TeleportSpotsWidget';

export {
  BubbleWandWidget,
  BubbleWandManifest,
  BubbleWandManifest as BubbleWandWidgetManifest, // Backwards compatibility
  BubbleWand3D,
  BubbleSounds,
  useXRGrab,
} from './BubbleWand';

export {
  TargetPracticeGameWidget,
  targetPracticeGameManifest,
  TargetPracticeGameWidgetExport,
} from './TargetPracticeGameWidget';

export {
  FrisbeeGolfGameWidget,
  frisbeeGolfGameManifest,
  FrisbeeGolfGameWidgetExport,
} from './FrisbeeGolfGameWidget';

export {
  RealWorldPortalWidget,
  RealWorldPortalWidgetManifest,
  RealWorldPortal3D,
} from './RealWorldPortalWidget';

export {
  HomeBuilderWidget,
  HomeBuilderManifest,
  HomeBuilder3D,
  useBuildingStore,
  BuildingRenderer,
  BuildingScene,
  BuildingControls,
} from './HomeBuilder';

export {
  ModelBrowser3D,
  ModelBrowser3DManifest,
  usePlacedModelsStore,
  usePlacedModels,
  useSelectedModel,
  useIsPlacing,
  MODEL_CATEGORIES,
} from './ModelBrowser3D';
export type { Model3DEntry, PlacedModel, ModelCategory, ModelBrowser3DProps } from './ModelBrowser3D';

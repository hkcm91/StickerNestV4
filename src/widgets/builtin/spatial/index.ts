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
  EnvironmentThemeSelectorWidget,
  EnvironmentThemeSelectorWidgetManifest,
  EnvironmentThemeSelectorWidgetHTML,
} from './EnvironmentThemeSelectorWidget';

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
  DartBoardGameWidget,
  dartBoardGameManifest,
  DartBoardGameWidgetExport,
} from './DartBoardGameWidget';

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

export {
  AquariumWidget,
  AquariumWidgetManifest,
  Aquarium3D,
} from './Aquarium';
export type { AquariumProps } from './Aquarium';

export {
  SnareDrumWidget,
  SnareDrumManifest,
  SnareDrum3D,
  DrumSounds,
  useDrumstickGrab,
  DrumModel,
  DrumstickModel,
  HitZoneVisualizer,
  DRUM_DIMENSIONS,
  DRUMSTICK_DIMENSIONS,
  HIT_ZONE_THRESHOLDS,
  DRUM_HAPTIC_PATTERNS,
} from './SnareDrum';
export type {
  SnareDrumProps,
  DrumHit,
  DrumHitZone,
  DrumArticulation,
  StickHand,
  DrumstickState,
} from './SnareDrum';

export {
  SceneLightingWidget,
  SceneLightingManifest,
  SceneLighting3D,
  LIGHT_PRESETS,
  POINT_LIGHT_COLORS,
} from './SceneLighting';
export type { SceneLighting3DProps, LightPreset } from './SceneLighting';

export {
  CompanionWidget,
  CompanionWidgetManifest,
  Companion3D,
} from './Companion/CompanionWidget';
export type { CompanionProps } from './Companion/CompanionWidget';

export {
  RetroTV3DWidget,
  RetroTV3DManifest,
  RetroTV3D,
  TVBodyModel,
  TVScreenModel,
  TVControlsModel,
  useVideoTexture,
  TV_DIMENSIONS,
  TV_COLORS,
  CRT_EFFECT_DEFAULTS,
  TV_EVENT_TYPES,
} from './RetroTV3D';
export type {
  RetroTV3DProps,
  TVState,
  CRTEffects,
  YouTubeVideoChangedPayload,
  YouTubePlaybackStatePayload,
} from './RetroTV3D';

export {
  YouTubePlaylistWidget,
  YouTubePlaylistWidgetManifest,
  YouTubePlaylistWidgetHTML,
} from './YouTubePlaylistWidget';

export {
  ParrotWidget,
  ParrotWidgetManifest,
  Parrot3D,
} from './Parrot/ParrotWidget';
export type { ParrotProps } from './Parrot/ParrotWidget';

export {
  MediaScreen3DWidget,
  MediaScreen3DManifest,
  MediaScreen3D,
  MediaControllerWidget,
  MediaControllerManifest,
  MediaControllerWidgetHTML,
  ScreenFrameModel,
  ScreenDisplayModel,
  ScreenControlsModel,
  useMediaTexture,
  usePlaylist,
  SCREEN_DIMENSIONS,
  SCREEN_COLORS,
  MEDIA_EVENT_TYPES,
} from './MediaScreen3D';
export type {
  MediaScreen3DProps,
  PlaylistItem,
  Playlist,
  MediaScreenState,
  MediaPlaybackStatePayload,
} from './MediaScreen3D';


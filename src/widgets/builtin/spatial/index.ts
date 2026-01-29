/**
 * StickerNest - Spatial Widgets
 *
 * Widgets designed specifically for VR/AR spatial experiences.
 * These work with the collision system for surface-aware placement.
 *
 * ## Widget Categories
 *
 * | Category      | Widgets                                            |
 * |---------------|----------------------------------------------------|
 * | Media         | MediaScreen3D, RetroTV3D, YouTubePlaylist, Controllers |
 * | Environment   | EnvironmentControl, ThemeSelector, SceneLighting   |
 * | Interactive   | BubbleWand, Aquarium, SnareDrum, Companion, Parrot |
 * | Games         | TargetPractice, FrisbeeGolf, DartBoard            |
 * | Building      | HomeBuilder, ModelBrowser3D                        |
 * | Navigation    | ARPortal, RealWorldPortal, TeleportSpots          |
 *
 * ## Event-Based Connections
 *
 * Spatial widgets communicate via broadcast events:
 * - YouTubePlaylist <-> RetroTV3D (youtube:*, retrotv:* events)
 * - MediaController <-> MediaScreen3D (mediacontroller:*, mediascreen:* events)
 */

import type { BuiltinWidget } from '../types';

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

// Library Widgets (data-driven 3D assets)
export { Book3D, useBook3D, Book3DWidget, Book3DWidgetManifest } from './Library';
export type { BookData, Book3DRef, Book3DProps } from './Library';

// ============================================================================
// Widget Registry & Pipeline Preset
// ============================================================================

// Import widgets for registry (re-import for record building)
import { SpatialMediaControllerWidget } from './SpatialMediaControllerWidget';
import { EnvironmentControlWidget } from './EnvironmentControlWidget';
import { EnvironmentThemeSelectorWidget } from './EnvironmentThemeSelectorWidget';
import { ARPortalWidget } from './ARPortalWidget';
import { TeleportSpotsWidget } from './TeleportSpotsWidget';
import { BubbleWandWidget } from './BubbleWand';
import { TargetPracticeGameWidget } from './TargetPracticeGameWidget';
import { FrisbeeGolfGameWidget } from './FrisbeeGolfGameWidget';
import { RealWorldPortalWidget } from './RealWorldPortalWidget';
import { DartBoardGameWidget } from './DartBoardGameWidget';
import { HomeBuilderWidget } from './HomeBuilder';
import { AquariumWidget } from './Aquarium';
import { SnareDrumWidget } from './SnareDrum';
import { SceneLightingWidget } from './SceneLighting';
import { CompanionWidget } from './Companion/CompanionWidget';
import { RetroTV3DWidget } from './RetroTV3D';
import { YouTubePlaylistWidget } from './YouTubePlaylistWidget';
import { ParrotWidget } from './Parrot/ParrotWidget';
import { MediaScreen3DWidget, MediaControllerWidget } from './MediaScreen3D';
import { Book3DWidget } from './Library';

/**
 * All spatial widgets for registration
 */
export const SPATIAL_WIDGETS: Record<string, BuiltinWidget> = {
  // Media Widgets
  'stickernest.media-screen-3d': MediaScreen3DWidget,
  'stickernest.media-controller': MediaControllerWidget,
  'stickernest.retro-tv-3d': RetroTV3DWidget,
  'stickernest.youtube-playlist': YouTubePlaylistWidget,
  'stickernest.spatial-media-controller': SpatialMediaControllerWidget,
  // Environment Widgets
  'stickernest.environment-control': EnvironmentControlWidget,
  'stickernest.environment-theme-selector': EnvironmentThemeSelectorWidget,
  'stickernest.scene-lighting': SceneLightingWidget,
  // Interactive Widgets
  'stickernest.bubble-wand': BubbleWandWidget,
  'stickernest.aquarium': AquariumWidget,
  'stickernest.snare-drum': SnareDrumWidget,
  'stickernest.companion': CompanionWidget,
  'stickernest.parrot': ParrotWidget,
  // Game Widgets
  'stickernest.target-practice-game': TargetPracticeGameWidget,
  'stickernest.frisbee-golf-game': FrisbeeGolfGameWidget,
  'stickernest.dart-board-game': DartBoardGameWidget,
  // Building Widgets
  'stickernest.home-builder': HomeBuilderWidget,
  // Library Widgets (Data-driven 3D Assets)
  'stickernest.book3d': Book3DWidget,
  // Navigation Widgets
  'stickernest.ar-portal': ARPortalWidget,
  'stickernest.real-world-portal': RealWorldPortalWidget,
  'stickernest.teleport-spots': TeleportSpotsWidget,
};

/**
 * Widget IDs for the spatial pipeline
 */
export const SPATIAL_WIDGET_IDS = [
  // Media
  'stickernest.media-screen-3d',
  'stickernest.media-controller',
  'stickernest.retro-tv-3d',
  'stickernest.youtube-playlist',
  'stickernest.spatial-media-controller',
  // Environment
  'stickernest.environment-control',
  'stickernest.environment-theme-selector',
  'stickernest.scene-lighting',
  // Interactive
  'stickernest.bubble-wand',
  'stickernest.aquarium',
  'stickernest.snare-drum',
  'stickernest.companion',
  'stickernest.parrot',
  // Games
  'stickernest.target-practice-game',
  'stickernest.frisbee-golf-game',
  'stickernest.dart-board-game',
  // Building
  'stickernest.home-builder',
  // Navigation
  'stickernest.ar-portal',
  'stickernest.real-world-portal',
  'stickernest.teleport-spots',
] as const;

/**
 * Core spatial widget IDs (media, environment, navigation)
 */
export const SPATIAL_CORE_WIDGET_IDS = [
  'stickernest.media-screen-3d',
  'stickernest.media-controller',
  'stickernest.retro-tv-3d',
  'stickernest.youtube-playlist',
  'stickernest.environment-control',
  'stickernest.scene-lighting',
  'stickernest.teleport-spots',
] as const;

/**
 * Spatial VR Room Pipeline Preset
 *
 * A pre-configured VR environment with media playback, environment controls,
 * and navigation. Widgets communicate primarily via broadcast events.
 *
 * Event Flows:
 * - YouTubePlaylist <-> RetroTV3D (youtube:*, retrotv:* events)
 * - MediaController <-> MediaScreen3D (mediacontroller:*, mediascreen:* events)
 * - EnvironmentControl → SceneLighting (theme affects lighting)
 */
export const SPATIAL_PIPELINE_PRESET = {
  id: 'spatial-vr-room-pipeline',
  name: 'VR Room',
  description: 'Spatial VR environment with media screens, environment control, and navigation',
  version: '1.0.0',
  widgets: SPATIAL_CORE_WIDGET_IDS,
  connections: [
    // MediaController → MediaScreen3D (controller commands control the screen)
    {
      from: { widgetId: 'stickernest.media-controller', port: 'video.selected' },
      to: { widgetId: 'stickernest.media-screen-3d', port: 'video.play' },
    },
    {
      from: { widgetId: 'stickernest.media-controller', port: 'playback.command' },
      to: { widgetId: 'stickernest.media-screen-3d', port: 'playback.control' },
    },
    // YouTubePlaylist → RetroTV3D (playlist selection plays on TV)
    {
      from: { widgetId: 'stickernest.youtube-playlist', port: 'video.selected' },
      to: { widgetId: 'stickernest.retro-tv-3d', port: 'video.play' },
    },
    // RetroTV3D → YouTubePlaylist (channel change requests next video)
    {
      from: { widgetId: 'stickernest.retro-tv-3d', port: 'channel.changed' },
      to: { widgetId: 'stickernest.youtube-playlist', port: 'playlist.next' },
    },
    // EnvironmentControl → SceneLighting (environment theme affects lighting)
    {
      from: { widgetId: 'stickernest.environment-control', port: 'theme.changed' },
      to: { widgetId: 'stickernest.scene-lighting', port: 'preset.apply' },
    },
  ],
  layout: {
    positions: [
      // Media row (top)
      { widgetId: 'stickernest.media-screen-3d', x: 50, y: 50 },
      { widgetId: 'stickernest.media-controller', x: 400, y: 50 },
      { widgetId: 'stickernest.retro-tv-3d', x: 750, y: 50 },
      { widgetId: 'stickernest.youtube-playlist', x: 1100, y: 50 },
      // Environment row (bottom)
      { widgetId: 'stickernest.environment-control', x: 50, y: 400 },
      { widgetId: 'stickernest.scene-lighting', x: 400, y: 400 },
      { widgetId: 'stickernest.teleport-spots', x: 750, y: 400 },
    ],
  },
};

/**
 * Spatial Game Room Pipeline Preset
 *
 * A fun VR game room with target games and interactive toys.
 */
export const SPATIAL_GAME_ROOM_PRESET = {
  id: 'spatial-game-room-pipeline',
  name: 'VR Game Room',
  description: 'Interactive VR game room with darts, frisbee golf, and target practice',
  version: '1.0.0',
  widgets: [
    'stickernest.dart-board-game',
    'stickernest.frisbee-golf-game',
    'stickernest.target-practice-game',
    'stickernest.bubble-wand',
    'stickernest.scene-lighting',
  ] as const,
  connections: [],
  layout: {
    positions: [
      { widgetId: 'stickernest.dart-board-game', x: 50, y: 50 },
      { widgetId: 'stickernest.frisbee-golf-game', x: 400, y: 50 },
      { widgetId: 'stickernest.target-practice-game', x: 750, y: 50 },
      { widgetId: 'stickernest.bubble-wand', x: 50, y: 350 },
      { widgetId: 'stickernest.scene-lighting', x: 400, y: 350 },
    ],
  },
};

/**
 * Spatial Pets Pipeline Preset
 *
 * A relaxing VR space with virtual pets and ambient elements.
 */
export const SPATIAL_PETS_PRESET = {
  id: 'spatial-pets-pipeline',
  name: 'VR Pets',
  description: 'Relaxing VR space with virtual pets, aquarium, and ambient elements',
  version: '1.0.0',
  widgets: [
    'stickernest.companion',
    'stickernest.parrot',
    'stickernest.aquarium',
    'stickernest.bubble-wand',
    'stickernest.environment-control',
  ] as const,
  connections: [],
  layout: {
    positions: [
      { widgetId: 'stickernest.companion', x: 50, y: 50 },
      { widgetId: 'stickernest.parrot', x: 350, y: 50 },
      { widgetId: 'stickernest.aquarium', x: 650, y: 50 },
      { widgetId: 'stickernest.bubble-wand', x: 50, y: 350 },
      { widgetId: 'stickernest.environment-control', x: 350, y: 350 },
    ],
  },
};

/**
 * Get all spatial widget manifests
 */
export function getSpatialManifests() {
  return Object.values(SPATIAL_WIDGETS).map(w => w.manifest);
}

/**
 * Check if a widget ID is a spatial widget
 */
export function isSpatialWidget(id: string): boolean {
  return id in SPATIAL_WIDGETS;
}


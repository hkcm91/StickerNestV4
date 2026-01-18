/**
 * Room Composer
 * =============
 * Modular VR room system with themes, lighting, and decorations
 */

export {
  RoomComposer,
  getRoomComposer,
  disposeRoomComposer,
  LightingPresets,
  DefaultThemes,
} from './RoomComposer';

export type {
  Vector3,
  Color,
  RoomBounds,
  LightConfig,
  LightingPreset,
  MaterialOverride,
  RoomTheme,
  DecorationSlot,
  Decoration,
  RoomTemplate,
  RoomInstance,
  LoadProgress,
  RoomTransition,
  RoomEvent,
} from './RoomComposer';

export {
  useRoomComposer,
  useRoomLighting,
  useRoomTheme,
  useRoomDecorations,
  useRoomLoadProgress,
} from './useRoomComposer';

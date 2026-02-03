/**
 * StickerNest v2 - Hooks Exports
 * Central export point for all React hooks
 */

export { useCanvasRouter, useCrossCanvasEvents } from './useCanvasRouter';
export { useTrayState, useMultiTrayState } from './useTrayState';
export type { TrayState, UseTrayStateOptions, UseTrayStateReturn } from './useTrayState';

// Canvas Widget Bridge hook - makes canvas behave like a widget
export {
  useCanvasWidgetBridge,
  CanvasWidgetManifest,
  CANVAS_WIDGET_ID,
  CANVAS_WIDGET_DEF_ID,
  isCanvasWidgetId
} from './useCanvasWidgetBridge';
export type { UseCanvasWidgetBridgeOptions, UseCanvasWidgetBridgeResult } from './useCanvasWidgetBridge';

// Social realtime hooks
export {
  useFollowRealtime,
  useNewFollowers,
  useMyFollowActivity,
} from './useFollowRealtime';
export type { FollowEvent, UseFollowRealtimeOptions } from './useFollowRealtime';

export {
  useInviteRealtime,
  usePendingInvitationCount,
} from './useInviteRealtime';
export type { InviteEvent, UseInviteRealtimeOptions } from './useInviteRealtime';

// Friends hook
export {
  useFriends,
  checkAreFriends,
} from './useFriends';
export type { Friend, UseFriendsOptions, UseFriendsReturn } from './useFriends';

// Friendship notifications hook
export {
  useFriendshipNotifications,
} from './useFriendshipNotifications';
export type { FriendshipEvent, UseFriendshipNotificationsOptions } from './useFriendshipNotifications';

// Direct Message realtime hooks
export {
  useDirectMessageRealtime,
  useMyDMUpdates,
  useTypingIndicator,
} from './useDirectMessageRealtime';
export type {
  UseDirectMessageRealtimeOptions,
  UseTypingIndicatorOptions,
} from './useDirectMessageRealtime';

// Event Bus hooks
export {
  useEventBus,
  useEventSubscription,
  useEventEmitter,
} from './useEventBus';

// Transform hooks
export {
  useWidgetTransform,
  useTransformChanges,
  useWorldPosition,
  useWidgetGroup,
  useTransformCSS,
} from './useWidgetTransform';
export type { UseWidgetTransformReturn } from './useWidgetTransform';

// AI Tool Practice hooks
export {
  useToolPractice,
  usePracticeStats,
  usePracticeSession,
  useStrategies,
} from './useToolPractice';

// AI Learning hooks (unified orchestrator)
export {
  useAILearning,
  useLearningStatus,
  useFeedbackQuick,
  usePracticeRecommendations,
  useToolStrategies,
  useImprovementInsights,
} from './useAILearning';
export type { UseAILearningOptions, UseAILearningReturn } from './useAILearning';

// Data binding hook for view widgets
export { useDataBinding, default as useDataBindingDefault } from './useDataBinding';
export type {
  UseDataBindingOptions,
  UseDataBindingReturn,
  QueryFilter,
  OrderBy,
} from './useDataBinding';

// TileMap hook for spatial grid systems
export { useTileMap, default as useTileMapDefault } from './useTileMap';
export type { UseTileMapOptions, UseTileMapReturn } from './useTileMap';

// Gamepad input hook
export {
  useGamepadInput,
  GAMEPAD_BUTTONS,
  GAMEPAD_AXES,
} from './useGamepadInput';
export type {
  GamepadState,
  GamepadActions,
  UseGamepadInputOptions,
  UseGamepadInputReturn,
} from './useGamepadInput';

// Widget debug hooks
export {
  useWidgetConnectionStatus,
  useWidgetDebugEvents,
  useGlobalDebugEvents,
  useDebugService,
  useConnectionIndicator,
} from './useWidgetDebug';

// MapLayer hooks for spatial/tile-based widgets
export {
  useMapLayer,
  useMapEvent,
  useMapScopeEvents,
  useMapCamera,
  useMapEntities,
  useHoveredTile,
  useSelectedTiles,
  useSelectedEntities,
  useTilePainter,
  useElevationEditor,
  useEntityManager,
  useCameraControl,
  useFogOfWar,
  useHighlights,
} from './useMapLayer';
export type { UseMapLayerOptions, UseMapLayerReturn } from '../types/mapLayer';

/**
 * StickerNest - Spatial Widgets
 *
 * Components for rendering 2D widgets in 3D VR/AR space.
 */

// New minimal 3D widget system (2D behavior in 3D)
export { Widget3D } from './Widget3D';
export type { Widget3DData, Widget3DProps } from './Widget3D';

export { Widget3DContainer } from './Widget3DContainer';
export type { Widget3DContainerProps } from './Widget3DContainer';

export { Widget3DResizeHandles } from './Widget3DResizeHandles';
export type { HandlePosition } from './Widget3DResizeHandles';

// Legacy spatial widget system (kept for reference)
export { SpatialWidgetContainer } from './SpatialWidgetContainer';
export type { SpatialWidgetContainerProps } from './SpatialWidgetContainer';

export { SpatialWidget } from './SpatialWidget';
export type { SpatialWidgetProps } from './SpatialWidget';

export { WidgetPlaceholder, WidgetHtmlContent } from './SpatialWidgetContent';

// Native Three.js VR widgets
export { VRNativeCounter } from './VRNativeCounter';
export type { VRNativeCounterProps } from './VRNativeCounter';

export { VRShooterGame, VRTarget, VRScoreBoard, VRGun } from './VRShooterGame';
export type {
  VRShooterGameProps,
  VRTargetProps,
  VRScoreBoardProps,
  VRGunProps,
  TargetType,
  Difficulty,
} from './VRShooterGame';

export * from './spatialWidgetUtils';
export * from './vrWidgetHtmlCache';

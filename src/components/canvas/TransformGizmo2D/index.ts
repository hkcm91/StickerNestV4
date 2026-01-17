/**
 * TransformGizmo2D
 *
 * 2D transform manipulation gizmo for StickerNest canvas widgets.
 * Provides resize, rotate, and transform controls with snap support.
 */

export { TransformGizmo2D, default } from './TransformGizmo2D';
export type {
  TransformGizmo2DProps,
  HandleType,
  DragState,
  ManipulationState,
  CornerConfig,
  EdgeConfig,
  CornerHandleProps,
  EdgeHandleProps,
  RotationHandleProps,
} from './types';
export { GIZMO_CONSTANTS, HANDLE_CURSORS } from './types';
export * from './handles';
export * from './utils/snapUtils';

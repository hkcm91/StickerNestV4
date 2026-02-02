/**
 * StickerNest - Widget Sandbox Modules
 *
 * Extracted modules for the WidgetSandboxHost to improve maintainability
 * while preserving all security patterns.
 */

export {
  handleCanvasHierarchyRequest,
  emitCanvasNavigationEvent,
  emitCanvasStateChange,
  emitCanvasAppearanceEvent,
  isCanvasHierarchyAction,
  type CanvasHierarchyHandlerContext,
  type CanvasNavigationPayload,
  type CanvasStateChangePayload,
} from './CanvasHierarchyHandler';

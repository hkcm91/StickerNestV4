/**
 * StickerNest Widget Lab - Node Graph Components
 *
 * Barrel exports for node graph visualization components.
 */

// Types
export * from './types';

// Components
export { GraphNodeComponent, PlannedGraphNodeComponent } from './GraphNode';
export type { GraphNodeComponentProps, PlannedGraphNodeComponentProps } from './GraphNode';

export {
  ControlButton,
  SnapToGridToggle,
  ZoomControls,
  SelectionBadge,
  MiniMap,
} from './CanvasControls';
export type {
  ControlButtonProps,
  SnapToGridToggleProps,
  ZoomControlsProps,
  SelectionBadgeProps,
  MiniMapProps,
} from './CanvasControls';

export {
  ConnectionRenderer,
  ConnectionSuggestionsRenderer,
  ConnectionDragPreview,
} from './ConnectionRenderer';
export type {
  ConnectionRendererProps,
  ConnectionSuggestion,
  ConnectionSuggestionsRendererProps,
  ConnectionDragPreviewProps,
} from './ConnectionRenderer';

// Aliveness Indicators
export { RippleEffect, MultiRippleRenderer, getDataTypeColor } from './RippleEffect';
export type { RippleEffectProps, RippleInstance, MultiRippleRendererProps } from './RippleEffect';

export {
  ProcessingGlow,
  SvgGlowFilter,
  ProcessingDot,
  ActivityBorder,
} from './ProcessingGlow';
export type {
  ProcessingGlowProps,
  SvgGlowFilterProps,
  ProcessingDotProps,
  ActivityBorderProps,
} from './ProcessingGlow';

export { DataPacketRenderer, PacketTrail } from './DataPacketRenderer';
export type { DataPacketRendererProps, PacketTrailProps } from './DataPacketRenderer';

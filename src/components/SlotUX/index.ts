/**
 * StickerNest v3 - Slot UX System
 *
 * Components and utilities for the widget slot system.
 *
 * @module SlotUX
 */

// Core Slot Components
export { Slot, type SlotProps, type SlotState, type DragData } from './Slot';
export {
  SlotProvider,
  useSlotContext,
  useSlotContextSafe,
  type SlotProviderProps,
  type SlotContextValue,
  type SlotRegistration,
} from './SlotProvider';

// Connection Wire Components
export {
  ConnectionWire,
  WireContainer,
  TempWire,
  getDataTypeColor,
  DATA_TYPE_COLORS,
  type ConnectionWireProps,
  type WireContainerProps,
  type TempWireProps,
} from './ConnectionWire';

// Slot Drag System
export {
  useSlotDrag,
  useSlotDragContext,
  SlotDragProvider,
  getCompatibilityStyle,
  type SlotInfo,
  type DragSource,
  type CompatibleTarget,
  type SlotConnection,
  type UseSlotDragReturn,
  type SlotDragProviderProps,
} from './useSlotDrag';

// Slot Overlay Components
export {
  SlotOverlay,
  CompatibilityBadge,
  SlotHighlight,
  IncompatibleSlotOverlay,
  SlotCompatibilityWrapper,
  type SlotOverlayProps,
  type CompatibilityBadgeProps,
  type SlotHighlightProps,
  type SlotCompatibilityWrapperProps,
} from './SlotOverlay';

// Re-export slot types for convenience
export type {
  SlotType,
  SlotConstraints,
  SlotDefinition,
  SlotPosition,
  SlotInstance,
  SlotEvent,
  SlotContext,
  WidgetSlotManifest,
} from '../../types/slot';

export {
  canWidgetFitSlot,
  calculateSlotDimensions,
  parsePositionValue,
  getSlotPositionStyle,
} from '../../types/slot';

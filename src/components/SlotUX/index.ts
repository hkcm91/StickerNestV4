/**
 * StickerNest v3 - Slot UX System
 *
 * Components and utilities for the widget slot system.
 *
 * @module SlotUX
 */

export { Slot, type SlotProps, type SlotState, type DragData } from './Slot';
export {
  SlotProvider,
  useSlotContext,
  useSlotContextSafe,
  type SlotProviderProps,
  type SlotContextValue,
  type SlotRegistration,
} from './SlotProvider';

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

/**
 * StickerNest v3 - Slot Provider
 *
 * Context provider for managing slot state across the application.
 * Handles drag-and-drop coordination, slot registration, and item placement.
 */

import React, { createContext, useContext, useCallback, useState, useMemo } from 'react';
import type { SlotDefinition, SlotInstance } from '../../types/slot';
import type { DragData } from './Slot';

// ============================================
// Types
// ============================================

export interface SlotRegistration {
  id: string;
  definition: SlotDefinition;
  parentWidgetId: string;
  instances: SlotInstance[];
}

export interface SlotContextValue {
  /** Registered slots */
  slots: Map<string, SlotRegistration>;
  /** Currently dragging item data */
  dragData: DragData | null;
  /** ID of slot being hovered */
  hoveredSlotId: string | null;

  // Actions
  registerSlot: (parentWidgetId: string, definition: SlotDefinition) => void;
  unregisterSlot: (slotId: string) => void;
  setDragData: (data: DragData | null) => void;
  setHoveredSlot: (slotId: string | null) => void;
  placeItem: (itemId: string, slotId: string, widgetDefId: string) => void;
  removeItem: (itemId: string, slotId: string) => void;
  getSlot: (slotId: string) => SlotRegistration | undefined;
  getSlotsByParent: (parentWidgetId: string) => SlotRegistration[];
  getItemsInSlot: (slotId: string) => SlotInstance[];
  isSlotOccupied: (slotId: string) => boolean;
  canPlaceInSlot: (slotId: string, dragData: DragData) => boolean;
}

// ============================================
// Context
// ============================================

const SlotContext = createContext<SlotContextValue | null>(null);

// ============================================
// Hook
// ============================================

export function useSlotContext(): SlotContextValue {
  const context = useContext(SlotContext);
  if (!context) {
    throw new Error('useSlotContext must be used within a SlotProvider');
  }
  return context;
}

/**
 * Optional hook that returns null if not in a SlotProvider
 */
export function useSlotContextSafe(): SlotContextValue | null {
  return useContext(SlotContext);
}

// ============================================
// Provider Component
// ============================================

export interface SlotProviderProps {
  children: React.ReactNode;
  /** Initial slot registrations */
  initialSlots?: SlotRegistration[];
  /** Callback when item is placed in slot */
  onItemPlaced?: (itemId: string, slotId: string, parentWidgetId: string) => void;
  /** Callback when item is removed from slot */
  onItemRemoved?: (itemId: string, slotId: string, parentWidgetId: string) => void;
}

export const SlotProvider: React.FC<SlotProviderProps> = ({
  children,
  initialSlots = [],
  onItemPlaced,
  onItemRemoved,
}) => {
  // State
  const [slots, setSlots] = useState<Map<string, SlotRegistration>>(() => {
    const map = new Map<string, SlotRegistration>();
    initialSlots.forEach(slot => map.set(slot.id, slot));
    return map;
  });
  const [dragData, setDragData] = useState<DragData | null>(null);
  const [hoveredSlotId, setHoveredSlotId] = useState<string | null>(null);

  // Register a slot
  const registerSlot = useCallback((parentWidgetId: string, definition: SlotDefinition) => {
    setSlots(prev => {
      const next = new Map(prev);
      const existing = next.get(definition.id);
      next.set(definition.id, {
        id: definition.id,
        definition,
        parentWidgetId,
        instances: existing?.instances || [],
      });
      return next;
    });
  }, []);

  // Unregister a slot
  const unregisterSlot = useCallback((slotId: string) => {
    setSlots(prev => {
      const next = new Map(prev);
      next.delete(slotId);
      return next;
    });
  }, []);

  // Set hovered slot
  const setHoveredSlot = useCallback((slotId: string | null) => {
    setHoveredSlotId(slotId);
  }, []);

  // Place item in slot
  const placeItem = useCallback((itemId: string, slotId: string, widgetDefId: string) => {
    setSlots(prev => {
      const next = new Map(prev);
      const slot = next.get(slotId);
      if (!slot) return prev;

      // Check if already in slot
      const existingIndex = slot.instances.findIndex(inst => inst.widgetId === itemId);
      if (existingIndex >= 0) return prev;

      const newInstance: SlotInstance = {
        slotId,
        widgetId: itemId,
        widgetDefId,
        order: slot.instances.length,
      };

      // If not multiple, replace existing
      const instances = slot.definition.multiple
        ? [...slot.instances, newInstance]
        : [newInstance];

      next.set(slotId, { ...slot, instances });
      return next;
    });

    // Get parent for callback
    const slot = slots.get(slotId);
    if (slot && onItemPlaced) {
      onItemPlaced(itemId, slotId, slot.parentWidgetId);
    }
  }, [slots, onItemPlaced]);

  // Remove item from slot
  const removeItem = useCallback((itemId: string, slotId: string) => {
    const slot = slots.get(slotId);

    setSlots(prev => {
      const next = new Map(prev);
      const current = next.get(slotId);
      if (!current) return prev;

      const instances = current.instances.filter(inst => inst.widgetId !== itemId);
      next.set(slotId, { ...current, instances });
      return next;
    });

    if (slot && onItemRemoved) {
      onItemRemoved(itemId, slotId, slot.parentWidgetId);
    }
  }, [slots, onItemRemoved]);

  // Get slot by ID
  const getSlot = useCallback((slotId: string) => {
    return slots.get(slotId);
  }, [slots]);

  // Get slots by parent widget
  const getSlotsByParent = useCallback((parentWidgetId: string) => {
    return Array.from(slots.values()).filter(
      slot => slot.parentWidgetId === parentWidgetId
    );
  }, [slots]);

  // Get items in slot
  const getItemsInSlot = useCallback((slotId: string) => {
    return slots.get(slotId)?.instances || [];
  }, [slots]);

  // Check if slot is occupied
  const isSlotOccupied = useCallback((slotId: string) => {
    const slot = slots.get(slotId);
    return slot ? slot.instances.length > 0 : false;
  }, [slots]);

  // Check if item can be placed in slot
  const canPlaceInSlot = useCallback((slotId: string, data: DragData) => {
    const slot = slots.get(slotId);
    if (!slot) return false;

    // Check if already occupied and not multiple
    if (slot.instances.length > 0 && !slot.definition.multiple) {
      return false;
    }

    // Check type compatibility
    const def = slot.definition;
    if (def.type === 'any') return true;

    if (data.fitsSlotTypes && !data.fitsSlotTypes.includes(def.type)) {
      return false;
    }

    // Check tag compatibility
    if (def.tags && def.tags.length > 0 && data.fitsSlotTags) {
      const hasMatchingTag = def.tags.some(tag => data.fitsSlotTags!.includes(tag));
      if (!hasMatchingTag) return false;
    }

    return true;
  }, [slots]);

  // Memoized context value
  const contextValue = useMemo((): SlotContextValue => ({
    slots,
    dragData,
    hoveredSlotId,
    registerSlot,
    unregisterSlot,
    setDragData,
    setHoveredSlot,
    placeItem,
    removeItem,
    getSlot,
    getSlotsByParent,
    getItemsInSlot,
    isSlotOccupied,
    canPlaceInSlot,
  }), [
    slots, dragData, hoveredSlotId,
    registerSlot, unregisterSlot, setDragData, setHoveredSlot,
    placeItem, removeItem, getSlot, getSlotsByParent,
    getItemsInSlot, isSlotOccupied, canPlaceInSlot,
  ]);

  return (
    <SlotContext.Provider value={contextValue}>
      {children}
    </SlotContext.Provider>
  );
};

export default SlotProvider;

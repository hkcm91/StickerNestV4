/**
 * StickerNest v3 - Slot Drag Hook
 *
 * Manages drag-and-drop interactions between slots with type compatibility checking.
 * Features:
 * - Tracks drag source and state
 * - Queries compatible targets based on port types
 * - Manages connection creation
 * - Provides visual feedback state for slots
 *
 * @module useSlotDrag
 * @version 1.0.0
 */

import { useState, useCallback, useMemo, useRef, createContext, useContext, type ReactNode } from 'react';
import { checkPortCompatibility, PortCompatibility, type CompatibilityResult } from '../../types/portTypes';
import type { WidgetDataType } from '../../widgets/registry/WidgetCategory';

// =============================================================================
// Types
// =============================================================================

/**
 * Information about a slot that can be a drag source or target
 */
export interface SlotInfo {
  /** Unique node/widget ID */
  nodeId: string;
  /** Slot ID within the node */
  slotId: string;
  /** Slot type (input/output) */
  slotType: 'input' | 'output';
  /** Data type(s) this slot accepts/provides */
  dataTypes: WidgetDataType[];
  /** Port type string for compatibility checking */
  portType: string;
  /** Display name for the slot */
  name?: string;
  /** Position for wire rendering */
  position?: { x: number; y: number };
}

/**
 * Active drag source information
 */
export interface DragSource {
  nodeId: string;
  slotId: string;
  slotType: 'input' | 'output';
  portType: string;
  dataTypes: WidgetDataType[];
  position: { x: number; y: number };
}

/**
 * Target slot with compatibility information
 */
export interface CompatibleTarget {
  nodeId: string;
  slotId: string;
  slotType: 'input' | 'output';
  portType: string;
  compatibility: CompatibilityResult;
  position?: { x: number; y: number };
}

/**
 * Connection between two slots
 */
export interface SlotConnection {
  id: string;
  sourceNodeId: string;
  sourceSlotId: string;
  targetNodeId: string;
  targetSlotId: string;
  dataType: WidgetDataType;
  portType: string;
}

/**
 * Return type for useSlotDrag hook
 */
export interface UseSlotDragReturn {
  /** Whether a drag operation is in progress */
  isDragging: boolean;
  /** Current drag source information */
  dragSource: DragSource | null;
  /** Current mouse position during drag */
  dragPosition: { x: number; y: number } | null;
  /** List of compatible target slots */
  compatibleTargets: CompatibleTarget[];
  /** Active connections */
  connections: SlotConnection[];

  /** Start a drag operation from a slot */
  startDrag: (source: SlotInfo, position: { x: number; y: number }) => void;
  /** Update drag position (for wire preview) */
  updateDragPosition: (position: { x: number; y: number }) => void;
  /** End the drag operation */
  endDrag: () => void;
  /** Cancel the drag operation */
  cancelDrag: () => void;

  /** Check if a slot is a compatible target */
  isCompatibleTarget: (nodeId: string, slotId: string) => boolean;
  /** Get compatibility level for a target */
  getTargetCompatibility: (nodeId: string, slotId: string) => CompatibilityResult | null;
  /** Connect to a target slot (called on drop) */
  connect: (targetNodeId: string, targetSlotId: string) => SlotConnection | null;
  /** Disconnect an existing connection */
  disconnect: (connectionId: string) => void;

  /** Register a slot for compatibility checking */
  registerSlot: (slot: SlotInfo) => void;
  /** Unregister a slot */
  unregisterSlot: (nodeId: string, slotId: string) => void;
  /** Update slot position */
  updateSlotPosition: (nodeId: string, slotId: string, position: { x: number; y: number }) => void;
}

// =============================================================================
// Hook Implementation
// =============================================================================

/**
 * Hook for managing slot drag-and-drop with compatibility checking
 */
export function useSlotDrag(): UseSlotDragReturn {
  // Registered slots
  const [registeredSlots, setRegisteredSlots] = useState<Map<string, SlotInfo>>(new Map());

  // Drag state
  const [isDragging, setIsDragging] = useState(false);
  const [dragSource, setDragSource] = useState<DragSource | null>(null);
  const [dragPosition, setDragPosition] = useState<{ x: number; y: number } | null>(null);
  const [compatibleTargets, setCompatibleTargets] = useState<CompatibleTarget[]>([]);

  // Connections
  const [connections, setConnections] = useState<SlotConnection[]>([]);

  // Ref for generating unique connection IDs
  const connectionIdRef = useRef(0);

  /**
   * Generate a unique key for a slot
   */
  const getSlotKey = useCallback((nodeId: string, slotId: string): string => {
    return `${nodeId}:${slotId}`;
  }, []);

  /**
   * Register a slot for compatibility checking
   */
  const registerSlot = useCallback((slot: SlotInfo) => {
    setRegisteredSlots(prev => {
      const next = new Map(prev);
      next.set(getSlotKey(slot.nodeId, slot.slotId), slot);
      return next;
    });
  }, [getSlotKey]);

  /**
   * Unregister a slot
   */
  const unregisterSlot = useCallback((nodeId: string, slotId: string) => {
    setRegisteredSlots(prev => {
      const next = new Map(prev);
      next.delete(getSlotKey(nodeId, slotId));
      return next;
    });
  }, [getSlotKey]);

  /**
   * Update a slot's position
   */
  const updateSlotPosition = useCallback((nodeId: string, slotId: string, position: { x: number; y: number }) => {
    setRegisteredSlots(prev => {
      const key = getSlotKey(nodeId, slotId);
      const slot = prev.get(key);
      if (!slot) return prev;

      const next = new Map(prev);
      next.set(key, { ...slot, position });
      return next;
    });
  }, [getSlotKey]);

  /**
   * Find compatible targets for a drag source
   */
  const findCompatibleTargets = useCallback((source: DragSource): CompatibleTarget[] => {
    const targets: CompatibleTarget[] = [];

    registeredSlots.forEach((slot) => {
      // Skip the source slot itself
      if (slot.nodeId === source.nodeId && slot.slotId === source.slotId) {
        return;
      }

      // Skip slots of the same type (can't connect output to output or input to input)
      if (slot.slotType === source.slotType) {
        return;
      }

      // Check port type compatibility
      let compatibility: CompatibilityResult;
      if (source.slotType === 'output') {
        // Source is output, target is input
        compatibility = checkPortCompatibility(source.portType, slot.portType);
      } else {
        // Source is input, target is output
        compatibility = checkPortCompatibility(slot.portType, source.portType);
      }

      // Only include if connection is possible
      if (compatibility.canConnect) {
        targets.push({
          nodeId: slot.nodeId,
          slotId: slot.slotId,
          slotType: slot.slotType,
          portType: slot.portType,
          compatibility,
          position: slot.position,
        });
      }
    });

    return targets;
  }, [registeredSlots]);

  /**
   * Start a drag operation
   */
  const startDrag = useCallback((source: SlotInfo, position: { x: number; y: number }) => {
    const dragSrc: DragSource = {
      nodeId: source.nodeId,
      slotId: source.slotId,
      slotType: source.slotType,
      portType: source.portType,
      dataTypes: source.dataTypes,
      position: source.position || position,
    };

    setDragSource(dragSrc);
    setDragPosition(position);
    setIsDragging(true);

    // Find compatible targets
    const targets = findCompatibleTargets(dragSrc);
    setCompatibleTargets(targets);
  }, [findCompatibleTargets]);

  /**
   * Update drag position
   */
  const updateDragPosition = useCallback((position: { x: number; y: number }) => {
    setDragPosition(position);
  }, []);

  /**
   * End the drag operation
   */
  const endDrag = useCallback(() => {
    setIsDragging(false);
    setDragSource(null);
    setDragPosition(null);
    setCompatibleTargets([]);
  }, []);

  /**
   * Cancel the drag operation
   */
  const cancelDrag = useCallback(() => {
    endDrag();
  }, [endDrag]);

  /**
   * Check if a slot is a compatible target
   */
  const isCompatibleTarget = useCallback((nodeId: string, slotId: string): boolean => {
    return compatibleTargets.some(t => t.nodeId === nodeId && t.slotId === slotId);
  }, [compatibleTargets]);

  /**
   * Get compatibility result for a target
   */
  const getTargetCompatibility = useCallback((nodeId: string, slotId: string): CompatibilityResult | null => {
    const target = compatibleTargets.find(t => t.nodeId === nodeId && t.slotId === slotId);
    return target?.compatibility ?? null;
  }, [compatibleTargets]);

  /**
   * Create a connection between source and target
   */
  const connect = useCallback((targetNodeId: string, targetSlotId: string): SlotConnection | null => {
    if (!dragSource) return null;

    const target = compatibleTargets.find(t => t.nodeId === targetNodeId && t.slotId === targetSlotId);
    if (!target) return null;

    // Determine source and target based on slot types
    const isSourceOutput = dragSource.slotType === 'output';
    const sourceNodeId = isSourceOutput ? dragSource.nodeId : targetNodeId;
    const sourceSlotId = isSourceOutput ? dragSource.slotId : targetSlotId;
    const destNodeId = isSourceOutput ? targetNodeId : dragSource.nodeId;
    const destSlotId = isSourceOutput ? targetSlotId : dragSource.slotId;

    // Check if connection already exists
    const existingConnection = connections.find(
      c => c.sourceNodeId === sourceNodeId &&
           c.sourceSlotId === sourceSlotId &&
           c.targetNodeId === destNodeId &&
           c.targetSlotId === destSlotId
    );
    if (existingConnection) return existingConnection;

    // Create new connection
    const connection: SlotConnection = {
      id: `connection-${++connectionIdRef.current}`,
      sourceNodeId,
      sourceSlotId,
      targetNodeId: destNodeId,
      targetSlotId: destSlotId,
      dataType: dragSource.dataTypes[0] || 'any',
      portType: dragSource.portType,
    };

    setConnections(prev => [...prev, connection]);
    endDrag();

    return connection;
  }, [dragSource, compatibleTargets, connections, endDrag]);

  /**
   * Remove a connection
   */
  const disconnect = useCallback((connectionId: string) => {
    setConnections(prev => prev.filter(c => c.id !== connectionId));
  }, []);

  return {
    isDragging,
    dragSource,
    dragPosition,
    compatibleTargets,
    connections,
    startDrag,
    updateDragPosition,
    endDrag,
    cancelDrag,
    isCompatibleTarget,
    getTargetCompatibility,
    connect,
    disconnect,
    registerSlot,
    unregisterSlot,
    updateSlotPosition,
  };
}

// =============================================================================
// Context Provider
// =============================================================================

const SlotDragContext = createContext<UseSlotDragReturn | null>(null);

export interface SlotDragProviderProps {
  children: ReactNode;
}

/**
 * Provider component for slot drag context
 */
export function SlotDragProvider({ children }: SlotDragProviderProps) {
  const slotDrag = useSlotDrag();

  return (
    <SlotDragContext.Provider value={slotDrag}>
      {children}
    </SlotDragContext.Provider>
  );
}

/**
 * Hook to access the slot drag context
 */
export function useSlotDragContext(): UseSlotDragReturn {
  const context = useContext(SlotDragContext);
  if (!context) {
    throw new Error('useSlotDragContext must be used within a SlotDragProvider');
  }
  return context;
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Get visual style based on compatibility level
 */
export function getCompatibilityStyle(compatibility: PortCompatibility): {
  color: string;
  borderColor: string;
  backgroundColor: string;
  icon: string;
} {
  switch (compatibility) {
    case PortCompatibility.EXACT:
      return {
        color: '#22c55e',
        borderColor: '#22c55e',
        backgroundColor: 'rgba(34, 197, 94, 0.15)',
        icon: 'check-circle',
      };
    case PortCompatibility.SUBTYPE:
      return {
        color: '#3b82f6',
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.15)',
        icon: 'check',
      };
    case PortCompatibility.COERCIBLE:
      return {
        color: '#eab308',
        borderColor: '#eab308',
        backgroundColor: 'rgba(234, 179, 8, 0.15)',
        icon: 'refresh-cw',
      };
    case PortCompatibility.LOSSY:
      return {
        color: '#f97316',
        borderColor: '#f97316',
        backgroundColor: 'rgba(249, 115, 22, 0.15)',
        icon: 'alert-triangle',
      };
    case PortCompatibility.INCOMPATIBLE:
    default:
      return {
        color: '#ef4444',
        borderColor: '#ef4444',
        backgroundColor: 'rgba(239, 68, 68, 0.15)',
        icon: 'x-circle',
      };
  }
}

export default useSlotDrag;

/**
 * StickerNest - Spatial Event Bus
 *
 * Specialized event bus for map/spatial events.
 * Extends the base EventBus pattern with spatial-specific features:
 * - Grid-aware event routing
 * - Event filtering by scope (tile, entity, camera, layer, map)
 * - Spatial query support (events within region)
 * - Prevention of event storms during batch operations
 *
 * This is used by the MapLayer system for tile clicks, entity interactions,
 * camera movements, and other spatial events.
 */

import type {
  SpatialEvent,
  SpatialEventScope,
  SpatialEventHandler,
  AnySpatialEvent,
  TileClickEvent,
  TileHoverEvent,
  EntityClickEvent,
  EntityMoveEvent,
} from '../types/mapLayer';
import type { GridCoord } from '../types/spatial';

// ============================================================================
// Types
// ============================================================================

type EventType = AnySpatialEvent['type'];
type UnsubscribeFn = () => void;

interface EventSubscription {
  type: EventType | '*';
  scope?: SpatialEventScope;
  handler: SpatialEventHandler<AnySpatialEvent>;
  /** Only receive events within this grid region */
  regionFilter?: {
    minCol: number;
    maxCol: number;
    minRow: number;
    maxRow: number;
  };
}

interface BatchContext {
  name: string;
  events: AnySpatialEvent[];
  startTime: number;
}

// ============================================================================
// Spatial Event Bus
// ============================================================================

export class SpatialEventBus {
  private subscriptions: Map<string, Set<EventSubscription>> = new Map();
  private scopeSubscriptions: Map<SpatialEventScope, Set<EventSubscription>> = new Map();
  private wildcardSubscriptions: Set<EventSubscription> = new Set();

  private eventLog: AnySpatialEvent[] = [];
  private maxLogSize = 200;

  private batchStack: BatchContext[] = [];
  private isPaused = false;
  private pausedEvents: AnySpatialEvent[] = [];

  // Throttling for high-frequency events (hover)
  private lastHoverEvent: TileHoverEvent | null = null;
  private hoverThrottleMs = 16; // ~60fps
  private lastHoverTime = 0;

  public readonly id: string;

  constructor() {
    this.id = `spatial_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 7)}`;
  }

  // ============================================================================
  // Subscription Methods
  // ============================================================================

  /**
   * Subscribe to a specific event type
   */
  on<T extends AnySpatialEvent>(
    eventType: T['type'],
    handler: SpatialEventHandler<T>,
    options?: {
      regionFilter?: EventSubscription['regionFilter'];
    }
  ): UnsubscribeFn {
    const subscription: EventSubscription = {
      type: eventType,
      handler: handler as SpatialEventHandler<AnySpatialEvent>,
      regionFilter: options?.regionFilter,
    };

    if (!this.subscriptions.has(eventType)) {
      this.subscriptions.set(eventType, new Set());
    }
    this.subscriptions.get(eventType)!.add(subscription);

    return () => {
      this.subscriptions.get(eventType)?.delete(subscription);
    };
  }

  /**
   * Subscribe to all events in a scope
   */
  onScope(
    scope: SpatialEventScope,
    handler: SpatialEventHandler<AnySpatialEvent>,
    options?: {
      regionFilter?: EventSubscription['regionFilter'];
    }
  ): UnsubscribeFn {
    const subscription: EventSubscription = {
      type: '*',
      scope,
      handler,
      regionFilter: options?.regionFilter,
    };

    if (!this.scopeSubscriptions.has(scope)) {
      this.scopeSubscriptions.set(scope, new Set());
    }
    this.scopeSubscriptions.get(scope)!.add(subscription);

    return () => {
      this.scopeSubscriptions.get(scope)?.delete(subscription);
    };
  }

  /**
   * Subscribe to all spatial events
   */
  onAll(handler: SpatialEventHandler<AnySpatialEvent>): UnsubscribeFn {
    const subscription: EventSubscription = {
      type: '*',
      handler,
    };

    this.wildcardSubscriptions.add(subscription);

    return () => {
      this.wildcardSubscriptions.delete(subscription);
    };
  }

  /**
   * Subscribe to events within a grid region
   */
  onRegion(
    minCol: number,
    minRow: number,
    maxCol: number,
    maxRow: number,
    handler: SpatialEventHandler<AnySpatialEvent>
  ): UnsubscribeFn {
    const subscription: EventSubscription = {
      type: '*',
      handler,
      regionFilter: { minCol, maxCol, minRow, maxRow },
    };

    this.wildcardSubscriptions.add(subscription);

    return () => {
      this.wildcardSubscriptions.delete(subscription);
    };
  }

  // ============================================================================
  // Emission Methods
  // ============================================================================

  /**
   * Emit a spatial event
   */
  emit<T extends AnySpatialEvent>(event: T): void {
    // Add timestamp if not present
    const eventWithTimestamp = {
      ...event,
      timestamp: event.timestamp || Date.now(),
    };

    // Handle paused state
    if (this.isPaused) {
      this.pausedEvents.push(eventWithTimestamp);
      return;
    }

    // Handle batching
    if (this.batchStack.length > 0) {
      this.batchStack[this.batchStack.length - 1].events.push(eventWithTimestamp);
      return;
    }

    // Throttle hover events
    if (event.type === 'tile:hover') {
      const now = Date.now();
      if (now - this.lastHoverTime < this.hoverThrottleMs) {
        this.lastHoverEvent = eventWithTimestamp as TileHoverEvent;
        return;
      }
      this.lastHoverTime = now;
      this.lastHoverEvent = null;
    }

    this.dispatchEvent(eventWithTimestamp);
  }

  /**
   * Internal dispatch method
   */
  private dispatchEvent(event: AnySpatialEvent): void {
    // Log the event
    this.logEvent(event);

    // Track if event was handled
    let handled = false;
    let propagationStopped = false;

    // Add control methods to event
    const eventWithControls = {
      ...event,
      preventDefault: () => { handled = true; },
      stopPropagation: () => { propagationStopped = true; },
    };

    // Dispatch to specific type handlers
    const typeHandlers = this.subscriptions.get(event.type);
    if (typeHandlers && !propagationStopped) {
      for (const subscription of typeHandlers) {
        if (this.matchesFilter(eventWithControls, subscription)) {
          try {
            subscription.handler(eventWithControls);
          } catch (error) {
            console.error(`[SpatialEventBus] Error in handler for ${event.type}:`, error);
          }
          if (propagationStopped) break;
        }
      }
    }

    // Dispatch to scope handlers
    const scopeHandlers = this.scopeSubscriptions.get(event.scope);
    if (scopeHandlers && !propagationStopped) {
      for (const subscription of scopeHandlers) {
        if (this.matchesFilter(eventWithControls, subscription)) {
          try {
            subscription.handler(eventWithControls);
          } catch (error) {
            console.error(`[SpatialEventBus] Error in scope handler for ${event.scope}:`, error);
          }
          if (propagationStopped) break;
        }
      }
    }

    // Dispatch to wildcard handlers
    if (!propagationStopped) {
      for (const subscription of this.wildcardSubscriptions) {
        if (this.matchesFilter(eventWithControls, subscription)) {
          try {
            subscription.handler(eventWithControls);
          } catch (error) {
            console.error(`[SpatialEventBus] Error in wildcard handler:`, error);
          }
          if (propagationStopped) break;
        }
      }
    }
  }

  /**
   * Check if event matches subscription filter
   */
  private matchesFilter(event: AnySpatialEvent, subscription: EventSubscription): boolean {
    // Check region filter
    if (subscription.regionFilter && event.gridPosition) {
      const { minCol, maxCol, minRow, maxRow } = subscription.regionFilter;
      const { col, row } = event.gridPosition;
      if (col < minCol || col > maxCol || row < minRow || row > maxRow) {
        return false;
      }
    }

    return true;
  }

  // ============================================================================
  // Batch Operations
  // ============================================================================

  /**
   * Start a batch operation.
   * Events emitted during a batch are collected and can be committed or discarded.
   */
  beginBatch(name: string): void {
    this.batchStack.push({
      name,
      events: [],
      startTime: Date.now(),
    });
  }

  /**
   * Commit the current batch, dispatching all collected events
   */
  commitBatch(): void {
    const batch = this.batchStack.pop();
    if (!batch) {
      console.warn('[SpatialEventBus] No batch to commit');
      return;
    }

    // Dispatch all collected events
    for (const event of batch.events) {
      this.dispatchEvent(event);
    }
  }

  /**
   * Discard the current batch without dispatching events
   */
  discardBatch(): void {
    const batch = this.batchStack.pop();
    if (!batch) {
      console.warn('[SpatialEventBus] No batch to discard');
      return;
    }
    // Events are simply discarded
  }

  /**
   * Check if currently in a batch
   */
  isInBatch(): boolean {
    return this.batchStack.length > 0;
  }

  // ============================================================================
  // Pause/Resume
  // ============================================================================

  /**
   * Pause event emission (events are queued)
   */
  pause(): void {
    this.isPaused = true;
  }

  /**
   * Resume event emission (queued events are dispatched)
   */
  resume(): void {
    this.isPaused = false;

    // Dispatch any pending events
    const events = this.pausedEvents;
    this.pausedEvents = [];

    for (const event of events) {
      this.dispatchEvent(event);
    }

    // Also dispatch any pending hover event
    if (this.lastHoverEvent) {
      this.dispatchEvent(this.lastHoverEvent);
      this.lastHoverEvent = null;
    }
  }

  // ============================================================================
  // Event Log
  // ============================================================================

  /**
   * Log an event
   */
  private logEvent(event: AnySpatialEvent): void {
    this.eventLog.push(event);
    if (this.eventLog.length > this.maxLogSize) {
      this.eventLog.shift();
    }
  }

  /**
   * Get recent events
   */
  getEventLog(): AnySpatialEvent[] {
    return [...this.eventLog];
  }

  /**
   * Get events by type
   */
  getEventsByType(type: EventType): AnySpatialEvent[] {
    return this.eventLog.filter(e => e.type === type);
  }

  /**
   * Get events by scope
   */
  getEventsByScope(scope: SpatialEventScope): AnySpatialEvent[] {
    return this.eventLog.filter(e => e.scope === scope);
  }

  /**
   * Get events at grid position
   */
  getEventsAtPosition(col: number, row: number): AnySpatialEvent[] {
    return this.eventLog.filter(
      e => e.gridPosition?.col === col && e.gridPosition?.row === row
    );
  }

  /**
   * Clear event log
   */
  clearEventLog(): void {
    this.eventLog = [];
  }

  // ============================================================================
  // Helper Emission Methods
  // ============================================================================

  /**
   * Emit a tile click event
   */
  emitTileClick(
    col: number,
    row: number,
    elevation: number,
    button: 0 | 1 | 2,
    modifiers: { shift: boolean; ctrl: boolean; alt: boolean },
    tile: any,
    layerId: string | null,
    screenPosition?: { x: number; y: number }
  ): void {
    this.emit<TileClickEvent>({
      type: 'tile:click',
      scope: 'tile',
      payload: { button, modifiers, tile, layerId },
      gridPosition: { col, row, elevation },
      screenPosition,
      timestamp: Date.now(),
    });
  }

  /**
   * Emit a tile hover event
   */
  emitTileHover(
    col: number,
    row: number,
    elevation: number,
    entering: boolean,
    tile: any,
    layerId: string | null
  ): void {
    this.emit<TileHoverEvent>({
      type: 'tile:hover',
      scope: 'tile',
      payload: { tile, layerId, entering },
      gridPosition: { col, row, elevation },
      timestamp: Date.now(),
    });
  }

  /**
   * Emit an entity click event
   */
  emitEntityClick(
    entityId: string,
    position: GridCoord & { elevation: number },
    button: 0 | 1 | 2,
    modifiers: { shift: boolean; ctrl: boolean; alt: boolean },
    screenPosition?: { x: number; y: number }
  ): void {
    this.emit<EntityClickEvent>({
      type: 'entity:click',
      scope: 'entity',
      payload: { entityId, button, modifiers },
      gridPosition: position,
      screenPosition,
      timestamp: Date.now(),
    });
  }

  /**
   * Emit an entity move event
   */
  emitEntityMove(
    entityId: string,
    from: GridCoord & { elevation: number },
    to: GridCoord & { elevation: number },
    path?: Array<GridCoord & { elevation: number }>
  ): void {
    this.emit<EntityMoveEvent>({
      type: 'entity:move',
      scope: 'entity',
      payload: { entityId, from, to, path },
      gridPosition: to,
      timestamp: Date.now(),
    });
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Remove all subscriptions
   */
  clear(): void {
    this.subscriptions.clear();
    this.scopeSubscriptions.clear();
    this.wildcardSubscriptions.clear();
    this.eventLog = [];
    this.batchStack = [];
    this.pausedEvents = [];
    this.lastHoverEvent = null;
  }

  /**
   * Get subscription count for debugging
   */
  getSubscriptionCount(): number {
    let count = 0;
    this.subscriptions.forEach(set => count += set.size);
    this.scopeSubscriptions.forEach(set => count += set.size);
    count += this.wildcardSubscriptions.size;
    return count;
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let spatialEventBusInstance: SpatialEventBus | null = null;

/**
 * Get or create the global SpatialEventBus instance
 */
export function getSpatialEventBus(): SpatialEventBus {
  if (!spatialEventBusInstance) {
    spatialEventBusInstance = new SpatialEventBus();
  }
  return spatialEventBusInstance;
}

/**
 * Create a new isolated SpatialEventBus (for testing or multiple map instances)
 */
export function createSpatialEventBus(): SpatialEventBus {
  return new SpatialEventBus();
}

export default SpatialEventBus;

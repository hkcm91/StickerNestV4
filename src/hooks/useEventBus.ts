/**
 * StickerNest v2 - useEventBus Hook
 *
 * Provides access to a shared EventBus instance for components
 * that need to emit/receive events but don't have direct access
 * to the RuntimeContext (e.g., native 3D widgets in Three.js scenes).
 *
 * This creates a singleton EventBus that can be used alongside the
 * runtime's EventBus for spatial widget communication.
 */

import { useMemo, useEffect, useCallback } from 'react';
import { EventBus } from '../runtime/EventBus';
import type { Event, EventHandler, UnsubscribeFn } from '../types/runtime';

// Singleton EventBus for spatial widgets
let spatialEventBus: EventBus | null = null;

function getSpatialEventBus(): EventBus {
  if (!spatialEventBus) {
    spatialEventBus = new EventBus();
    console.log('[useEventBus] Created spatial EventBus singleton');
  }
  return spatialEventBus;
}

/**
 * Hook to access the shared spatial EventBus.
 * Use this in native 3D widgets that need event communication.
 *
 * @example
 * ```tsx
 * function MyWidget() {
 *   const eventBus = useEventBus();
 *
 *   const handleClick = () => {
 *     eventBus.emit({
 *       type: 'widget:clicked',
 *       scope: 'spatial-widget',
 *       sourceWidgetId: 'my-widget',
 *       payload: { x: 0, y: 0, z: 0 },
 *     });
 *   };
 *
 *   // Subscribe to events
 *   useEffect(() => {
 *     return eventBus.on('other-widget:event', (event) => {
 *       console.log('Received event:', event);
 *     });
 *   }, [eventBus]);
 *
 *   return <mesh onClick={handleClick} />;
 * }
 * ```
 */
export function useEventBus(): EventBus {
  return useMemo(() => getSpatialEventBus(), []);
}

/**
 * Hook to subscribe to specific event types.
 * Automatically unsubscribes on unmount.
 *
 * @example
 * ```tsx
 * function MyWidget() {
 *   useEventSubscription('building-changed', (event) => {
 *     console.log('Building changed:', event.payload);
 *   });
 *
 *   return <mesh />;
 * }
 * ```
 */
export function useEventSubscription(
  eventType: string,
  handler: EventHandler,
  deps: React.DependencyList = []
): void {
  const eventBus = useEventBus();

  useEffect(() => {
    const unsubscribe = eventBus.on(eventType, handler);
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventBus, eventType, ...deps]);
}

/**
 * Hook to emit events with a stable callback.
 *
 * @example
 * ```tsx
 * function MyWidget() {
 *   const emitEvent = useEventEmitter('my-widget');
 *
 *   const handleClick = () => {
 *     emitEvent('clicked', { position: [0, 0, 0] });
 *   };
 *
 *   return <mesh onClick={handleClick} />;
 * }
 * ```
 */
export function useEventEmitter(sourceWidgetId: string) {
  const eventBus = useEventBus();

  return useCallback(
    (type: string, payload: unknown, scope: string = 'spatial-widget') => {
      eventBus.emit({
        type,
        scope,
        sourceWidgetId,
        payload,
        timestamp: Date.now(),
      });
    },
    [eventBus, sourceWidgetId]
  );
}

/**
 * Reset the singleton EventBus (for testing).
 */
export function resetSpatialEventBus(): void {
  spatialEventBus = null;
}

export default useEventBus;

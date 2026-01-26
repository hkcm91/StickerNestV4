/**
 * StickerNest Wiki System - Event Bus Helpers
 */

import { useEffect, useMemo, useRef } from 'react';
import type React from 'react';
import { EventBus } from '../../runtime/EventBus';
import type { Event, EventHandler, UnsubscribeFn, EventScope } from '../../types/runtime';
import { useActiveSpatialMode } from '../../state/useSpatialModeStore';
import { useViewport, useTouchDevice } from '../../hooks/useResponsive';

export const WIKI_EVENTS = {
  pageCreate: 'wiki.page.create',
  pageOpen: 'wiki.page.open',
  pageUpdated: 'wiki.page.updated',
  pageSearch: 'wiki.page.search',
  pageFilter: 'wiki.page.filter',
  pageCreated: 'wiki.page.created',
  pageDeleted: 'wiki.page.deleted',
  registryChanged: 'wiki.registry.changed',
  stickerAdded: 'wiki.sticker.added',
  stickerUpdated: 'wiki.sticker.updated',
  navigatorOpen: 'wiki.navigator.open',
  navigatorClose: 'wiki.navigator.close',
  themeChanged: 'wiki.theme.changed',
} as const;

export type WikiEventType = (typeof WIKI_EVENTS)[keyof typeof WIKI_EVENTS];

export type WikiEventPayload =
  | Record<string, never>
  | { id: string }
  | { id: string; query?: string }
  | { id: string; page?: unknown }
  | { query: string }
  | { tag: string }
  | { pageId: string; placement?: unknown }
  | { open?: boolean };

const WIKI_EVENT_SCOPE: EventScope = 'canvas';

let wikiEventBus: EventBus | null = null;

export function getWikiEventBus(): EventBus {
  if (!wikiEventBus) {
    wikiEventBus = new EventBus();
  }
  return wikiEventBus;
}

export function emitWikiEvent(
  type: WikiEventType,
  payload: WikiEventPayload,
  options?: { sourceWidgetId?: string; targetWidgetId?: string }
): void {
  const event: Event = {
    type,
    scope: WIKI_EVENT_SCOPE,
    payload,
    sourceWidgetId: options?.sourceWidgetId,
    targetWidgetId: options?.targetWidgetId,
    timestamp: Date.now(),
  };
  getWikiEventBus().emit(event);
}

export function useWikiEventSubscription(
  eventType: WikiEventType | '*',
  handler: EventHandler,
  deps: React.DependencyList = []
): void {
  const eventBus = useMemo(() => getWikiEventBus(), []);

  useEffect(() => {
    const unsub: UnsubscribeFn = eventBus.on(eventType, handler);
    return () => {
      unsub();
    };
  }, [eventBus, eventType, ...deps]);
}

export function useCanvasMode() {
  const spatialMode = useActiveSpatialMode();
  const viewport = useViewport();
  const touch = useTouchDevice();

  return useMemo(() => {
    const isXR = spatialMode === 'vr' || spatialMode === 'ar';
    const isMobile = viewport.isMobile || touch.hasCoarsePointer;
    const is3DMode = isXR && !isMobile;

    return {
      spatialMode,
      is3DMode,
      isMobile,
      isXR,
      hasVRController: touch.hasVRController,
    };
  }, [spatialMode, viewport.isMobile, touch.hasCoarsePointer, touch.hasVRController]);
}

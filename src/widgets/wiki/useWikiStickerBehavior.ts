import { useCallback, useEffect, useRef } from 'react';
import type React from 'react';
import { emitWikiEvent, WIKI_EVENTS } from './wikiEvents';
import { useWikiRegistry } from './wikiRegistry';
import type { WikiPlacement } from './wikiSchema';

interface WikiStickerBehaviorOptions {
  pageId: string;
  placement?: WikiPlacement;
  enabled?: boolean;
}

export function useWikiStickerBehavior({ pageId, placement, enabled = true }: WikiStickerBehaviorOptions) {
  const updatePage = useWikiRegistry((state) => state.updatePage);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

  const applyPlacement = useCallback(
    (next: WikiPlacement) => {
      updatePage(pageId, { placement: next });
      emitWikiEvent(WIKI_EVENTS.stickerUpdated, { pageId, placement: next });
    },
    [pageId, updatePage]
  );

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (!enabled) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      dragRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        originX: placement?.x ?? 0,
        originY: placement?.y ?? 0,
      };
    },
    [enabled, placement?.x, placement?.y]
  );

  useEffect(() => {
    function handlePointerMove(event: PointerEvent) {
      if (!dragRef.current) return;
      const dx = event.clientX - dragRef.current.startX;
      const dy = event.clientY - dragRef.current.startY;
      applyPlacement({
        ...(placement ?? {}),
        x: dragRef.current.originX + dx,
        y: dragRef.current.originY + dy,
      });
    }

    function handlePointerUp() {
      dragRef.current = null;
    }

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [placement, applyPlacement]);

  const onWheel = useCallback(
    (event: React.WheelEvent) => {
      if (!enabled) return;
      if (!placement) return;
      event.preventDefault();

      const scale = typeof placement.scale === 'number' ? placement.scale : 1;
      const rotation = typeof placement.rotation === 'number' ? placement.rotation : 0;

      if (event.shiftKey) {
        applyPlacement({ ...placement, rotation: rotation + event.deltaY * 0.1 });
      } else {
        const nextScale = Math.max(0.5, Math.min(3, scale - event.deltaY * 0.001));
        applyPlacement({ ...placement, scale: nextScale });
      }
    },
    [enabled, placement, applyPlacement]
  );

  return {
    onPointerDown,
    onWheel,
  };
}

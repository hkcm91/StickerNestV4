import React, { useCallback } from 'react';
import type { WikiPage } from './wikiSchema';
import { emitWikiEvent, WIKI_EVENTS } from './wikiEvents';
import { wikiThemeVars } from './wikiThemeTokens';

interface NavigatorListItemProps {
  page: WikiPage;
  active?: boolean;
  onOpen?: (id: string) => void;
}

export const NavigatorListItem: React.FC<NavigatorListItemProps> = ({
  page,
  active = false,
  onOpen,
}) => {
  const handleOpen = useCallback(() => {
    emitWikiEvent(WIKI_EVENTS.pageOpen, { id: page.id });
    onOpen?.(page.id);
  }, [page.id, onOpen]);

  const handleDragStart = useCallback(
    (e: React.DragEvent) => {
      e.dataTransfer.setData('text/wiki-page-id', page.id);
      e.dataTransfer.setData('text/wiki-page-title', page.title);
      e.dataTransfer.setData('text/sticker-library-id', 'wiki-page');
      e.dataTransfer.setData('text/sticker-name', page.title);
      e.dataTransfer.setData('text/sticker-media-type', 'emoji');
      e.dataTransfer.setData('text/sticker-media-src', '📄');
      e.dataTransfer.setData('text/sticker-width', '200');
      e.dataTransfer.setData('text/sticker-height', '140');
      e.dataTransfer.dropEffect = 'copy';
      emitWikiEvent(WIKI_EVENTS.stickerAdded, { pageId: page.id });
    },
    [page.id, page.title]
  );

  return (
    <button
      type="button"
      onClick={handleOpen}
      draggable
      onDragStart={handleDragStart}
      style={{
        width: '100%',
        textAlign: 'left',
        background: active ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
        border: 'none',
        borderRadius: wikiThemeVars.radius.md,
        padding: wikiThemeVars.spacing.sm,
        color: active ? wikiThemeVars.color.textPrimary : wikiThemeVars.color.textSecondary,
        cursor: 'pointer',
        display: 'flex',
        gap: wikiThemeVars.spacing.sm,
        alignItems: 'center',
        transition: 'background 0.15s ease',
      }}
    >
      <span style={{ fontSize: 18 }}>📄</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, color: wikiThemeVars.color.textPrimary }}>
          {page.title}
        </div>
        <div
          style={{
            fontSize: 12,
            color: wikiThemeVars.color.textSecondary,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {page.tags.join(', ') || 'Untitled category'}
        </div>
      </div>
    </button>
  );
};

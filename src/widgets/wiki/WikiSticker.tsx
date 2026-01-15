import React, { useMemo } from 'react';
import type { WikiPage } from './wikiSchema';
import { emitWikiEvent, useCanvasMode, WIKI_EVENTS } from './wikiEvents';
import { useWikiStickerBehavior } from './useWikiStickerBehavior';
import { wikiThemeVars } from './wikiThemeTokens';

interface WikiStickerProps {
  page: WikiPage;
  highlighted?: boolean;
}

export const WikiSticker: React.FC<WikiStickerProps> = ({ page, highlighted = false }) => {
  const { is3DMode } = useCanvasMode();
  const behavior = useWikiStickerBehavior({ pageId: page.id, placement: page.placement });

  const snippet = useMemo(() => {
    const text = page.body.replace(/\[\[([^[\]]+)\]\]/g, '$1');
    return text.slice(0, 140);
  }, [page.body]);

  const handleOpen = () => {
    emitWikiEvent(WIKI_EVENTS.pageOpen, { id: page.id });
  };

  return (
    <div
      onClick={handleOpen}
      onPointerDown={behavior.onPointerDown}
      onWheel={behavior.onWheel}
      style={{
        width: 220,
        padding: wikiThemeVars.spacing.md,
        background: wikiThemeVars.color.bgSecondary,
        borderRadius: wikiThemeVars.radius.lg,
        border: highlighted
          ? `2px solid ${wikiThemeVars.color.accent}`
          : `1px solid var(--sn-border-primary, rgba(255,255,255,0.08))`,
        boxShadow: is3DMode ? 'none' : wikiThemeVars.shadow.sm,
        cursor: 'pointer',
        userSelect: 'none',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontWeight: 600, color: wikiThemeVars.color.textPrimary }}>{page.title}</span>
        <span style={{ color: wikiThemeVars.color.textSecondary, fontSize: 12 }}>Wiki</span>
      </div>
      {page.coverImage && (
        <img
          src={page.coverImage}
          alt={page.title}
          style={{
            width: '100%',
            height: 80,
            objectFit: 'cover',
            borderRadius: wikiThemeVars.radius.md,
            marginBottom: 8,
          }}
        />
      )}
      <div style={{ color: wikiThemeVars.color.textSecondary, fontSize: 12, marginBottom: 8 }}>
        {snippet || 'Drop this sticker to open the page.'}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {page.tags.slice(0, 3).map((tag) => (
          <span
            key={tag}
            style={{
              padding: '2px 8px',
              borderRadius: 999,
              background: 'rgba(139, 92, 246, 0.2)',
              color: wikiThemeVars.color.textPrimary,
              fontSize: 11,
            }}
          >
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
};

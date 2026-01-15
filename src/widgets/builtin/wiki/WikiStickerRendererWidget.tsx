import React, { useEffect, useMemo } from 'react';
import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { WikiSticker } from '../../wiki/WikiSticker';
import { useWikiRegistry } from '../../wiki/wikiRegistry';

export const WikiStickerRendererManifest: WidgetManifest = {
  id: 'stickernest.wiki-sticker',
  name: 'Wiki Sticker Renderer',
  version: '1.0.0',
  kind: 'display',
  entry: 'index.tsx',
  description: 'Render a wiki page sticker card for the canvas.',
  author: 'StickerNest',
  tags: ['wiki', 'sticker', 'preview', 'knowledge'],
  inputs: {
    'wiki.page.open': {
      type: 'string',
      description: 'Set sticker to a specific page ID',
    },
  },
  outputs: {
    'wiki.page.open': {
      type: 'string',
      description: 'Emitted when sticker is clicked',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
  },
  size: {
    width: 240,
    height: 200,
    minWidth: 200,
    minHeight: 160,
    scaleMode: 'scale',
  },
  events: {
    emits: ['wiki.page.open'],
    listens: ['wiki.page.open', 'wiki.registry.changed'],
  },
};

const WikiStickerRendererView: React.FC<{ api?: any }> = ({ api }) => {
  const selectedPageId = useWikiRegistry((state) => state.selectedPageId);
  const pages = useWikiRegistry((state) => state.pages);

  const page = useMemo(() => {
    if (api?.getState) {
      const widgetState = api.getState();
      const pageId = widgetState?.pageId as string | undefined;
      if (pageId && pages[pageId]) return pages[pageId];
    }
    if (selectedPageId && pages[selectedPageId]) return pages[selectedPageId];
    return Object.values(pages)[0];
  }, [api, pages, selectedPageId]);

  useEffect(() => {
    api?.setState?.({ title: page?.title ?? 'Wiki Sticker' });
  }, [api, page?.title]);

  if (!page) {
    return <div style={{ padding: 12, color: '#94a3b8' }}>No wiki pages yet.</div>;
  }

  return <WikiSticker page={page} highlighted={true} />;
};

export const WikiStickerRendererWidget: BuiltinWidget = {
  manifest: WikiStickerRendererManifest,
  component: WikiStickerRendererView,
};

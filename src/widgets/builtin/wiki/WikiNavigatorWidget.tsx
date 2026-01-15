import React, { useEffect } from 'react';
import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { WikiNavigator } from '../../wiki/WikiNavigator';

export const WikiNavigatorManifest: WidgetManifest = {
  id: 'stickernest.wiki-navigator',
  name: 'Wiki Navigator',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'index.tsx',
  description: 'Browse, search, and organize wiki pages in StickerNest.',
  author: 'StickerNest',
  tags: ['wiki', 'navigation', 'knowledge', 'productivity'],
  inputs: {
    'wiki.page.open': {
      type: 'string',
      description: 'Open a wiki page by ID',
    },
  },
  outputs: {
    'wiki.page.open': {
      type: 'string',
      description: 'Emitted when a page is opened',
    },
    'wiki.page.create': {
      type: 'object',
      description: 'Emitted when a new page is created',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
  },
  size: {
    width: 300,
    height: 560,
    minWidth: 240,
    minHeight: 360,
    scaleMode: 'scale',
  },
  events: {
    emits: ['wiki.page.open', 'wiki.page.create', 'wiki.page.search', 'wiki.page.filter'],
    listens: ['wiki.registry.changed', 'wiki.page.updated'],
  },
};

const WikiNavigatorWidgetView: React.FC<{ api?: any }> = ({ api }) => {
  useEffect(() => {
    api?.setState?.({ title: 'Wiki Navigator' });
  }, [api]);

  return <WikiNavigator />;
};

export const WikiNavigatorWidget: BuiltinWidget = {
  manifest: WikiNavigatorManifest,
  component: WikiNavigatorWidgetView,
};

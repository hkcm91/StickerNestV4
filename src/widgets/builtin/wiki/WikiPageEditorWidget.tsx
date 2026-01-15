import React, { useEffect } from 'react';
import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { WikiPageEditor } from '../../wiki/WikiPageEditor';

export const WikiPageEditorManifest: WidgetManifest = {
  id: 'stickernest.wiki-page-editor',
  name: 'Wiki Page Editor',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'index.tsx',
  description: 'Edit wiki pages with rich markdown, tags, and backlinks.',
  author: 'StickerNest',
  tags: ['wiki', 'editor', 'notes', 'knowledge', 'productivity'],
  inputs: {
    'wiki.page.open': {
      type: 'string',
      description: 'Open a wiki page by ID',
    },
    'wiki.page.updated': {
      type: 'string',
      description: 'Notify editor of page updates',
    },
  },
  outputs: {
    'wiki.page.updated': {
      type: 'object',
      description: 'Emitted when a page is updated',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
  },
  size: {
    width: 560,
    height: 640,
    minWidth: 420,
    minHeight: 420,
    scaleMode: 'scale',
  },
  events: {
    emits: ['wiki.page.updated', 'wiki.page.open'],
    listens: ['wiki.page.open', 'wiki.page.updated', 'wiki.registry.changed'],
  },
};

const WikiPageEditorWidgetView: React.FC<{ api?: any }> = ({ api }) => {
  useEffect(() => {
    api?.setState?.({ title: 'Wiki Page Editor' });
  }, [api]);

  return <WikiPageEditor />;
};

export const WikiPageEditorWidget: BuiltinWidget = {
  manifest: WikiPageEditorManifest,
  component: WikiPageEditorWidgetView,
};

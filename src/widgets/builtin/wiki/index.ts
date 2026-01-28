/**
 * StickerNest v2 - Wiki Widget Module
 *
 * Personal knowledge base widgets for creating, editing, and browsing wiki pages.
 * Features navigation, rich editing, sticker previews, and theme customization.
 */

import type { BuiltinWidget } from '../types';
import { WikiNavigatorWidget } from './WikiNavigatorWidget';
import { WikiPageEditorWidget } from './WikiPageEditorWidget';
import { WikiStickerRendererWidget } from './WikiStickerRendererWidget';
import { WikiThemeControllerWidget } from './WikiThemeControllerWidget';

export const WIKI_WIDGETS: Record<string, BuiltinWidget> = {
  'stickernest.wiki-navigator': WikiNavigatorWidget,
  'stickernest.wiki-page-editor': WikiPageEditorWidget,
  'stickernest.wiki-sticker': WikiStickerRendererWidget,
  'stickernest.wiki-theme-controller': WikiThemeControllerWidget,
};

export const WIKI_WIDGET_IDS = [
  'stickernest.wiki-navigator',
  'stickernest.wiki-page-editor',
  'stickernest.wiki-sticker',
  'stickernest.wiki-theme-controller',
] as const;

/**
 * Wiki Pipeline Preset
 *
 * A pre-configured pipeline for personal knowledge management.
 * Connects Navigator, Editor, Stickers, and Theme Controller.
 */
export const WIKI_PIPELINE_PRESET = {
  id: 'wiki-knowledge-pipeline',
  name: 'Wiki Knowledge Base',
  description: 'Personal knowledge base with navigation, rich editing, and themed sticker previews',
  version: '1.0.0',
  widgets: WIKI_WIDGET_IDS,
  connections: [
    // Navigator opens pages in Editor
    {
      from: { widgetId: 'stickernest.wiki-navigator', port: 'wiki.page.open' },
      to: { widgetId: 'stickernest.wiki-page-editor', port: 'wiki.page.open' },
    },
    // Navigator also sets sticker to display page
    {
      from: { widgetId: 'stickernest.wiki-navigator', port: 'wiki.page.open' },
      to: { widgetId: 'stickernest.wiki-sticker', port: 'wiki.page.open' },
    },
    // Editor updates notify Navigator of changes
    {
      from: { widgetId: 'stickernest.wiki-page-editor', port: 'wiki.page.updated' },
      to: { widgetId: 'stickernest.wiki-navigator', port: 'wiki.page.open' },
    },
    // Sticker click opens page in Editor
    {
      from: { widgetId: 'stickernest.wiki-sticker', port: 'wiki.page.open' },
      to: { widgetId: 'stickernest.wiki-page-editor', port: 'wiki.page.open' },
    },
  ],
  layout: {
    positions: [
      { widgetId: 'stickernest.wiki-navigator', x: 50, y: 50 },
      { widgetId: 'stickernest.wiki-page-editor', x: 350, y: 50 },
      { widgetId: 'stickernest.wiki-sticker', x: 700, y: 50 },
      { widgetId: 'stickernest.wiki-theme-controller', x: 700, y: 300 },
    ],
  },
};

export { WikiNavigatorWidget } from './WikiNavigatorWidget';
export { WikiPageEditorWidget } from './WikiPageEditorWidget';
export { WikiStickerRendererWidget } from './WikiStickerRendererWidget';
export { WikiThemeControllerWidget } from './WikiThemeControllerWidget';

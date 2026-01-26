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

export { WikiNavigatorWidget } from './WikiNavigatorWidget';
export { WikiPageEditorWidget } from './WikiPageEditorWidget';
export { WikiStickerRendererWidget } from './WikiStickerRendererWidget';
export { WikiThemeControllerWidget } from './WikiThemeControllerWidget';

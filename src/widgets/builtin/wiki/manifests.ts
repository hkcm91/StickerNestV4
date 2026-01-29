/**
 * Wiki Widget Manifests
 *
 * Manifests for the wiki widget family using the 7-category system.
 * These widgets work together to provide wiki/documentation functionality.
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { WidgetCategory } from '../../../types/widgetCategory';

// =============================================================================
// Wiki Navigator
// =============================================================================

export const wikiNavigatorManifest: WidgetManifest = {
  id: 'sn:wiki-navigator',
  name: 'Wiki Navigator',
  version: '1.0.0',
  description: 'Browse and search wiki pages with tree navigation and full-text search',

  category: 'data' as WidgetCategory,
  secondaryCategory: 'display' as WidgetCategory,
  tags: ['wiki', 'navigation', 'search', 'documentation', 'knowledge-base', 'tree-view', 'browse'],

  kind: '2d',
  entry: './WikiNavigatorWidget.tsx',

  inputs: {
    database: {
      type: 'object',
      portType: 'wiki-database',
      description: 'Wiki database connection',
      required: true,
    },
    filter: {
      type: 'string',
      description: 'Filter query for pages',
      required: false,
    },
  },
  outputs: {
    selectedPage: {
      type: 'object',
      portType: 'wiki-page',
      description: 'Currently selected wiki page',
    },
    searchResults: {
      type: 'array',
      portType: 'wiki-page[]',
      description: 'Search results as array of pages',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    persistent: true,
    queryable: true,
    supportsMobile: true,
  },

  size: {
    width: 300,
    height: 400,
    minWidth: 200,
    minHeight: 300,
  },
};

// =============================================================================
// Wiki Page Editor
// =============================================================================

export const wikiPageEditorManifest: WidgetManifest = {
  id: 'sn:wiki-page-editor',
  name: 'Wiki Page Editor',
  version: '1.0.0',
  description: 'Edit wiki pages with rich text and markdown support',

  category: 'create' as WidgetCategory,
  secondaryCategory: 'data' as WidgetCategory,
  tags: ['wiki', 'editor', 'markdown', 'text', 'documentation', 'writing', 'rich-text'],

  kind: '2d',
  entry: './WikiPageEditorWidget.tsx',

  inputs: {
    page: {
      type: 'object',
      portType: 'wiki-page',
      description: 'Wiki page to edit',
      required: true,
    },
    readOnly: {
      type: 'boolean',
      description: 'Whether editor is read-only',
      default: false,
    },
  },
  outputs: {
    content: {
      type: 'string',
      portType: 'markdown',
      description: 'Current page content',
    },
    onSave: {
      type: 'void',
      portType: 'trigger',
      description: 'Fired when page is saved',
    },
    onContentChange: {
      type: 'void',
      portType: 'trigger',
      description: 'Fired when content changes',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    createsContent: true,
    editsContent: true,
    persistent: true,
    supportsMobile: true,
  },

  size: {
    width: 600,
    height: 500,
    minWidth: 400,
    minHeight: 300,
  },
};

// =============================================================================
// Wiki Sticker Renderer
// =============================================================================

export const wikiStickerRendererManifest: WidgetManifest = {
  id: 'sn:wiki-sticker-renderer',
  name: 'Wiki Sticker',
  version: '1.0.0',
  description: 'Display wiki page content as a sticker/card on canvas',

  category: 'display' as WidgetCategory,
  tags: ['wiki', 'sticker', 'card', 'display', 'content', 'preview'],

  kind: '2d',
  entry: './WikiStickerRendererWidget.tsx',

  inputs: {
    page: {
      type: 'object',
      portType: 'wiki-page',
      description: 'Wiki page to display',
      required: true,
    },
    compact: {
      type: 'boolean',
      description: 'Show compact view',
      default: false,
    },
  },
  outputs: {
    onClick: {
      type: 'void',
      portType: 'trigger',
      description: 'Fired when sticker is clicked',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    supportsMobile: true,
  },

  size: {
    width: 300,
    height: 200,
    minWidth: 150,
    minHeight: 100,
  },
};

// =============================================================================
// Wiki Theme Controller
// =============================================================================

export const wikiThemeControllerManifest: WidgetManifest = {
  id: 'sn:wiki-theme-controller',
  name: 'Wiki Theme Controller',
  version: '1.0.0',
  description: 'Configure colors and styling for wiki widgets',

  category: 'logic' as WidgetCategory,
  secondaryCategory: 'display' as WidgetCategory,
  tags: ['wiki', 'theme', 'settings', 'colors', 'styling', 'configuration'],

  kind: '2d',
  entry: './WikiThemeControllerWidget.ts',

  inputs: {
    preset: {
      type: 'string',
      description: 'Theme preset name',
      required: false,
    },
  },
  outputs: {
    theme: {
      type: 'object',
      portType: 'wiki-theme',
      description: 'Current theme configuration',
    },
    primaryColor: {
      type: 'string',
      portType: 'color',
      description: 'Primary theme color',
    },
    backgroundColor: {
      type: 'string',
      portType: 'color',
      description: 'Background color',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    persistent: true,
    emitsEvents: true,
  },

  size: {
    width: 250,
    height: 300,
    minWidth: 200,
    minHeight: 250,
  },
};

// =============================================================================
// Export all manifests
// =============================================================================

export const wikiManifests = {
  'sn:wiki-navigator': wikiNavigatorManifest,
  'sn:wiki-page-editor': wikiPageEditorManifest,
  'sn:wiki-sticker-renderer': wikiStickerRendererManifest,
  'sn:wiki-theme-controller': wikiThemeControllerManifest,
};

export default wikiManifests;

/**
 * StickerNest v2 - Widget Category Types
 * Defines categories and metadata for widget organization.
 * VERSION: 2.0.0
 *
 * Three-Axis Categorization Model:
 * - Function: What the widget DOES (creator, editor, display, etc.)
 * - DataType: What type of DATA it works with (image, audio, text, etc.)
 * - Domain: What USE CASE it belongs to (game, creative, productivity, etc.)
 */

// =============================================================================
// THREE-AXIS CATEGORIZATION MODEL
// =============================================================================

/**
 * WidgetFunction - What the widget DOES
 * Describes the primary action/behavior of the widget
 */
export type WidgetFunction =
  | 'creator'     // Makes new data (drawing canvas, text composer)
  | 'editor'      // Modifies existing data (image editor, text editor)
  | 'display'     // Shows data read-only (image viewer, stat display)
  | 'player'      // Plays media with controls (video player, audio player)
  | 'browser'     // Navigates/searches data (wiki navigator, file browser)
  | 'connector'   // Bridges external data (Notion sync, API fetcher)
  | 'container'   // Holds other widgets (tab panel, accordion)
  | 'automation'  // Runs logic/timing (auto-page-turner, scheduler)
  | 'input'       // Collects user input (color picker, form field)
  | 'settings';   // Configures behavior (preferences panel, theme picker)

/**
 * WidgetDataType - What DATA the widget works with
 * Maps to port types for compatibility checking
 */
export type WidgetDataType =
  | 'image'           // Raster/vector images
  | 'audio'           // Sound files, music
  | 'video'           // Video content
  | 'animation'       // Lottie, sprite animations
  | 'text'            // Plain text
  | 'richtext'        // Formatted text with styling
  | 'markdown'        // Markdown content
  | 'pages'           // Wiki pages, documents
  | 'items'           // Collection items, inventory
  | 'entities'        // Database entities, records
  | 'tiles'           // Tilemap tiles, grid cells
  | 'structured-data' // JSON, objects
  | 'number'          // Numeric values
  | 'boolean'         // True/false flags
  | 'color'           // Color values
  | 'widget-ref'      // Reference to another widget
  | 'event'           // Event/trigger signals
  | 'any';            // Accepts any data type

/**
 * WidgetDomainTag - What USE CASE the widget belongs to
 * Used for filtering and discovery in the widget library
 */
export type WidgetDomainTag =
  | 'game'         // Game development, interactive entertainment
  | 'creative'     // Art, design, content creation
  | 'productivity' // Task management, organization
  | 'commerce'     // Shop, inventory, trading
  | 'social'       // Communication, collaboration
  | 'narrative'    // Storytelling, dialogue, scripts
  | 'wiki'         // Documentation, knowledge base
  | 'spatial'      // 3D, VR, AR, maps
  | 'data'         // Data visualization, analytics
  | 'utility';     // General-purpose tools

/**
 * Complete widget classification using all three axes
 */
export interface WidgetClassification {
  /** Primary function of the widget */
  function: WidgetFunction;
  /** Data types the widget works with (primary first) */
  dataTypes: WidgetDataType[];
  /** Domain tags for categorization and discovery */
  domains: WidgetDomainTag[];
}

/**
 * Pre-defined widget classifications
 * Maps widget definition IDs to their three-axis classification
 */
export const WIDGET_CLASSIFICATIONS: Record<string, WidgetClassification> = {
  // Wiki/Narrative widgets
  'wiki-navigator': { function: 'browser', dataTypes: ['pages'], domains: ['wiki', 'narrative'] },
  'wiki-editor': { function: 'editor', dataTypes: ['pages', 'markdown'], domains: ['wiki'] },
  'wiki-infobox': { function: 'display', dataTypes: ['structured-data', 'image'], domains: ['wiki', 'narrative'] },
  'story-player': { function: 'player', dataTypes: ['text', 'audio'], domains: ['narrative'] },
  'dialogue-tree': { function: 'editor', dataTypes: ['structured-data', 'text'], domains: ['narrative', 'game'] },
  'auto-page-turner': { function: 'automation', dataTypes: ['event'], domains: ['narrative'] },

  // Creative widgets
  'drawing-canvas': { function: 'creator', dataTypes: ['image'], domains: ['creative'] },
  'sprite-display': { function: 'display', dataTypes: ['image'], domains: ['game', 'creative'] },
  'sprite-editor': { function: 'editor', dataTypes: ['image', 'animation'], domains: ['game', 'creative'] },
  'color-picker': { function: 'input', dataTypes: ['color'], domains: ['creative', 'utility'] },
  'palette-manager': { function: 'editor', dataTypes: ['color'], domains: ['creative'] },
  'asset-browser': { function: 'browser', dataTypes: ['image', 'audio', 'video'], domains: ['creative', 'utility'] },

  // Game widgets
  'gamemap-widget': { function: 'editor', dataTypes: ['tiles'], domains: ['game', 'spatial'] },
  'tilemap-editor': { function: 'editor', dataTypes: ['tiles', 'image'], domains: ['game'] },
  'sprite-tile-studio': { function: 'editor', dataTypes: ['tiles', 'image'], domains: ['game', 'creative'] },
  'collision-editor': { function: 'editor', dataTypes: ['tiles', 'structured-data'], domains: ['game', 'spatial'] },
  'character-controller': { function: 'editor', dataTypes: ['entities', 'structured-data'], domains: ['game', 'spatial'] },
  'game-runner': { function: 'automation', dataTypes: ['structured-data', 'event'], domains: ['game', 'spatial'] },
  'voxel-editor': { function: 'editor', dataTypes: ['tiles', '3d-model'], domains: ['game', 'creative', 'spatial'] },
  'inventory-grid': { function: 'display', dataTypes: ['items'], domains: ['game', 'commerce'] },
  'stat-display': { function: 'display', dataTypes: ['number', 'text'], domains: ['game'] },
  'dice-roller': { function: 'input', dataTypes: ['number', 'event'], domains: ['game'] },
  'character-sheet': { function: 'editor', dataTypes: ['entities', 'structured-data'], domains: ['game', 'narrative'] },

  // Media widgets
  'audio-player': { function: 'player', dataTypes: ['audio'], domains: ['creative', 'narrative'] },
  'video-player': { function: 'player', dataTypes: ['video'], domains: ['creative'] },
  'image-viewer': { function: 'display', dataTypes: ['image'], domains: ['creative', 'utility'] },
  'animation-player': { function: 'player', dataTypes: ['animation'], domains: ['creative', 'game'] },
  'music-sequencer': { function: 'creator', dataTypes: ['audio'], domains: ['creative', 'game'] },

  // Data widgets
  'data-table': { function: 'display', dataTypes: ['structured-data', 'entities'], domains: ['data', 'productivity'] },
  'chart-widget': { function: 'display', dataTypes: ['number', 'structured-data'], domains: ['data'] },
  'json-viewer': { function: 'display', dataTypes: ['structured-data'], domains: ['data', 'utility'] },
  'form-builder': { function: 'creator', dataTypes: ['structured-data'], domains: ['data', 'productivity'] },

  // Connector widgets
  'notion-sync': { function: 'connector', dataTypes: ['pages', 'structured-data'], domains: ['productivity', 'wiki'] },
  'api-fetcher': { function: 'connector', dataTypes: ['structured-data', 'any'], domains: ['data', 'utility'] },
  'obsidian-bridge': { function: 'connector', dataTypes: ['markdown', 'pages'], domains: ['wiki', 'productivity'] },

  // Container widgets
  'tab-panel': { function: 'container', dataTypes: ['widget-ref'], domains: ['utility'] },
  'accordion': { function: 'container', dataTypes: ['widget-ref'], domains: ['utility'] },
  'split-view': { function: 'container', dataTypes: ['widget-ref'], domains: ['utility', 'productivity'] },
  'dock-panel': { function: 'container', dataTypes: ['widget-ref'], domains: ['utility'] },

  // Utility widgets
  'timer-widget': { function: 'automation', dataTypes: ['number', 'event'], domains: ['productivity', 'game'] },
  'clock-display': { function: 'display', dataTypes: ['number'], domains: ['utility', 'productivity'] },
  'notes-widget': { function: 'editor', dataTypes: ['text', 'richtext'], domains: ['productivity'] },
  'search-bar': { function: 'input', dataTypes: ['text'], domains: ['utility'] },
  'settings-panel': { function: 'settings', dataTypes: ['structured-data', 'boolean'], domains: ['utility'] },
};

/**
 * Get classification for a widget by ID
 */
export function getWidgetClassification(widgetId: string): WidgetClassification | null {
  return WIDGET_CLASSIFICATIONS[widgetId] ?? null;
}

/**
 * Check if two widgets are compatible based on data types
 */
export function areWidgetsDataCompatible(
  sourceWidgetId: string,
  targetWidgetId: string
): boolean {
  const source = WIDGET_CLASSIFICATIONS[sourceWidgetId];
  const target = WIDGET_CLASSIFICATIONS[targetWidgetId];

  if (!source || !target) return false;

  // Check if any data types overlap or if either accepts 'any'
  if (source.dataTypes.includes('any') || target.dataTypes.includes('any')) {
    return true;
  }

  return source.dataTypes.some(dt => target.dataTypes.includes(dt));
}

/**
 * Find widgets by function type
 */
export function findWidgetsByFunction(fn: WidgetFunction): string[] {
  return Object.entries(WIDGET_CLASSIFICATIONS)
    .filter(([_, classification]) => classification.function === fn)
    .map(([id]) => id);
}

/**
 * Find widgets by data type
 */
export function findWidgetsByDataType(dataType: WidgetDataType): string[] {
  return Object.entries(WIDGET_CLASSIFICATIONS)
    .filter(([_, classification]) => classification.dataTypes.includes(dataType))
    .map(([id]) => id);
}

/**
 * Find widgets by domain
 */
export function findWidgetsByDomain(domain: WidgetDomainTag): string[] {
  return Object.entries(WIDGET_CLASSIFICATIONS)
    .filter(([_, classification]) => classification.domains.includes(domain))
    .map(([id]) => id);
}


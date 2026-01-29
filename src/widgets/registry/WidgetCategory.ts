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

import type { WidgetDomain, WidgetBadge, WidgetTechnology } from '../../types/library';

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

// =============================================================================
// ORIGINAL CATEGORY SYSTEM (Legacy, for backwards compatibility)
// =============================================================================

/** Widget category identifier */
export type WidgetCategoryId =
  | 'creative' | 'data-visualization' | 'interactive' | 'media'
  | 'productivity' | 'social' | 'spatial' | 'ai-powered' | 'games' | 'system';

/** Widget category metadata interface */
export interface WidgetCategory {
  id: WidgetCategoryId;
  name: string;
  icon: string;
  description: string;
  sortOrder: number;
  color: string;
  bgColor: string;
  shortLabel: string;
  domains: WidgetDomain[];
  visible: boolean;
  keywords: string[];
}

/** Widget-to-category assignment */
export interface WidgetCategoryAssignment {
  widgetId: string;
  categoryId: WidgetCategoryId;
  secondaryCategories?: WidgetCategoryId[];
  tags: string[];
  qualityScore: number;
  featured: boolean;
  assignedAt: number;
}

/** Category validation result */
export interface CategoryValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/** Forbidden category patterns - prevents organizational debt */
export const FORBIDDEN_CATEGORY_PATTERNS: readonly string[] = [
  'misc', 'miscellaneous', 'other', 'general', 'default',
  'uncategorized', 'unsorted', 'various', 'assorted', 'mixed', 'stuff', 'things', 'etc'
] as const;

/** Default widget categories */
export const DEFAULT_CATEGORIES: readonly WidgetCategory[] = [
  { id: 'creative', name: 'Creative', icon: 'palette', description: 'Design tools, text editing, formatting, and artistic widgets.',
    sortOrder: 0, color: '#a78bfa', bgColor: 'rgba(167,139,250,0.15)', shortLabel: 'CRE', domains: ['text', 'canvas'], visible: true, keywords: ['design', 'art', 'text', 'format', 'style'] },
  { id: 'data-visualization', name: 'Data & Visualization', icon: 'bar-chart-2', description: 'Charts, tables, dashboards, and data display widgets.',
    sortOrder: 1, color: '#22d3ee', bgColor: 'rgba(34,211,238,0.15)', shortLabel: 'DAT', domains: ['data'], visible: true, keywords: ['chart', 'graph', 'table', 'dashboard', 'analytics'] },
  { id: 'interactive', name: 'Interactive', icon: 'mouse-pointer-click', description: 'Controls, forms, inputs, and user interaction widgets.',
    sortOrder: 2, color: '#34d399', bgColor: 'rgba(52,211,153,0.15)', shortLabel: 'INT', domains: ['layout'], visible: true, keywords: ['button', 'form', 'input', 'slider', 'control'] },
  { id: 'media', name: 'Media', icon: 'play-circle', description: 'Audio, video, image players, and streaming widgets.',
    sortOrder: 3, color: '#fbbf24', bgColor: 'rgba(251,191,36,0.15)', shortLabel: 'MED', domains: ['media'], visible: true, keywords: ['video', 'audio', 'image', 'player', 'stream'] },
  { id: 'productivity', name: 'Productivity', icon: 'clock', description: 'Time management, task lists, notes, and organizational widgets.',
    sortOrder: 4, color: '#f97316', bgColor: 'rgba(249,115,22,0.15)', shortLabel: 'PRD', domains: ['time', 'layout'], visible: true, keywords: ['timer', 'clock', 'todo', 'task', 'note'] },
  { id: 'social', name: 'Social', icon: 'users', description: 'Communication, collaboration, and social interaction widgets.',
    sortOrder: 5, color: '#fb7185', bgColor: 'rgba(251,113,133,0.15)', shortLabel: 'SOC', domains: ['social'], visible: true, keywords: ['chat', 'comment', 'share', 'collaborate', 'feed'] },
  { id: 'spatial', name: 'Spatial', icon: 'box', description: 'VR, AR, 3D environments, and spatial computing widgets.',
    sortOrder: 6, color: '#10b981', bgColor: 'rgba(16,185,129,0.15)', shortLabel: 'SPA', domains: ['spatial'], visible: true, keywords: ['vr', 'ar', '3d', 'spatial', 'immersive'] },
  { id: 'ai-powered', name: 'AI Powered', icon: 'sparkles', description: 'AI generation, machine learning pipelines, and automation widgets.',
    sortOrder: 7, color: '#f472b6', bgColor: 'rgba(244,114,182,0.15)', shortLabel: 'AI', domains: ['ai'], visible: true, keywords: ['ai', 'generate', 'automate', 'pipeline', 'assistant'] },
  { id: 'games', name: 'Games', icon: 'gamepad-2', description: 'Gaming widgets, interactive entertainment, and playful experiences.',
    sortOrder: 8, color: '#8b5cf6', bgColor: 'rgba(139,92,246,0.15)', shortLabel: 'GAM', domains: ['games'], visible: true, keywords: ['game', 'play', 'fun', 'interactive', 'entertainment'] },
  { id: 'system', name: 'System', icon: 'settings', description: 'Infrastructure, debugging, internal tools, and system-level widgets.',
    sortOrder: 9, color: '#6b7280', bgColor: 'rgba(107,114,128,0.15)', shortLabel: 'SYS', domains: ['data', 'layout'], visible: true, keywords: ['debug', 'system', 'internal', 'tool', 'utility'] },
] as const;

/** Domain to category mapping */
export const DOMAIN_TO_CATEGORY: Record<WidgetDomain, WidgetCategoryId> = {
  text: 'creative', media: 'media', time: 'productivity', data: 'data-visualization',
  layout: 'interactive', ai: 'ai-powered', canvas: 'creative', social: 'social', spatial: 'spatial', games: 'games',
};

/** Badge category hints */
export const BADGE_CATEGORY_HINTS: Record<WidgetBadge, WidgetCategoryId[]> = {
  input: ['interactive', 'data-visualization'], output: ['data-visualization', 'media'],
  control: ['interactive', 'productivity'], display: ['data-visualization', 'media', 'creative'],
  generator: ['ai-powered', 'creative'], system: ['system'],
};

/** Technology category hints */
export const TECHNOLOGY_CATEGORY_HINTS: Record<WidgetTechnology, WidgetCategoryId[]> = {
  '2d': [], '3d': ['spatial', 'games'], audio: ['media'], video: ['media'], hybrid: ['spatial', 'games'],
};

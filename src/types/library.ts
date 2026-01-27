/**
 * StickerNest v2 - Library Types
 * Types for the enhanced widget library panel system
 */

import type { WidgetManifest } from './manifest';
import type { WidgetInstance } from './domain';

// ============================================
// Widget Type (8 types for categorization)
// ============================================

/**
 * Widget type for categorization and visual badges
 * Used in WidgetCardV3 for color-coded type indicators
 * @deprecated Use WidgetBadge instead for widget behavior classification.
 * Migration: Use typeToBadge() to convert existing WidgetType values.
 */
export type WidgetType =
  | 'display'      // Text, data display, visualizations
  | 'control'      // Buttons, sliders, inputs, toggles
  | 'generator'    // AI generation, procedural content
  | 'media'        // Audio, video, image players
  | 'canvas'       // Canvas tools, backgrounds, filters
  | 'data'         // Data transforms, charts, storage
  | 'social'       // Social, chat, feeds, collaboration
  | 'utility';     // Misc utilities, helpers

/**
 * Widget type metadata for UI display
 */
export const WIDGET_TYPE_META: Record<WidgetType, { label: string; shortLabel: string; color: string; bgColor: string }> = {
  display: { label: 'Display', shortLabel: 'DSP', color: '#60a5fa', bgColor: 'rgba(96, 165, 250, 0.15)' },
  control: { label: 'Control', shortLabel: 'CTL', color: '#34d399', bgColor: 'rgba(52, 211, 153, 0.15)' },
  generator: { label: 'Generator', shortLabel: 'GEN', color: '#f472b6', bgColor: 'rgba(244, 114, 182, 0.15)' },
  media: { label: 'Media', shortLabel: 'MED', color: '#fbbf24', bgColor: 'rgba(251, 191, 36, 0.15)' },
  canvas: { label: 'Canvas', shortLabel: 'CVS', color: '#a78bfa', bgColor: 'rgba(167, 139, 250, 0.15)' },
  data: { label: 'Data', shortLabel: 'DAT', color: '#22d3ee', bgColor: 'rgba(34, 211, 238, 0.15)' },
  social: { label: 'Social', shortLabel: 'SOC', color: '#fb7185', bgColor: 'rgba(251, 113, 133, 0.15)' },
  utility: { label: 'Utility', shortLabel: 'UTL', color: '#94a3b8', bgColor: 'rgba(148, 163, 184, 0.15)' },
};

// ============================================
// Widget Categories
// ============================================

/**
 * Standard widget categories for organization
 * @deprecated Use WidgetDomain instead for widget domain classification.
 * Migration: Use categoryToDomain() to convert existing WidgetCategory values.
 */
export type WidgetCategory =
  | 'display'        // Text, data display, visualizations
  | 'controls'       // Buttons, sliders, inputs
  | 'media'          // Images, video, audio players
  | 'canvas-tools'   // Background, grid, filters
  | 'vector-tools'   // Vector editing, shapes
  | 'timers'         // Clocks, timers, countdowns
  | 'communication'  // Event bridges, sync widgets
  | 'containers'     // Docks, folders, groups
  | 'ai-tools'       // AI generation, pipelines
  | 'data'           // Data transforms, storage
  | 'layout'         // Layout helpers, spacers
  | 'social'         // Social embeds, feeds
  | 'games'          // Game widgets, interactive
  | 'spatial'        // VR, AR, 3D spatial widgets
  | 'utility'        // Misc utilities
  | 'custom';        // User-defined

/**
 * Widget source/origin
 */
export type WidgetSource =
  | 'builtin'        // Core StickerNest widgets
  | 'official'       // Official StickerNest plugins
  | 'community'      // Community marketplace
  | 'user'           // User-created
  | 'ai-generated'   // AI-generated widgets
  | 'local';         // Local test widgets from /test-widgets/

// ============================================
// Orthogonal Widget Classification Taxonomy
// ============================================
// This new taxonomy provides three independent classification axes:
// - Domain: What the widget is FOR (purpose/subject area)
// - Badge: How the widget BEHAVES (interaction pattern)
// - Technology: How the widget RENDERS (technical mode)

// ============================================
// Widget Domain (10 types - what the widget is FOR)
// ============================================

/**
 * Widget domain classification - describes the primary purpose/subject area.
 * Each widget belongs to exactly one domain based on its core function.
 */
export type WidgetDomain =
  | 'text'      // Text display, editing, formatting
  | 'media'     // Images, video, audio players
  | 'time'      // Timers, clocks, countdowns, scheduling
  | 'data'      // Data transforms, charts, tables, storage
  | 'layout'    // Containers, grids, spacers, organization
  | 'ai'        // AI generation, pipelines, assistants
  | 'canvas'    // Canvas tools, backgrounds, filters, overlays
  | 'social'    // Social embeds, feeds, collaboration, sharing
  | 'spatial'   // VR, AR, 3D positioning, spatial anchors
  | 'games';    // Game widgets, interactive entertainment

/**
 * Domain metadata for UI display and documentation
 */
export interface WidgetDomainMeta {
  /** Human-readable display name */
  displayName: string;
  /** Short description of domain scope */
  description: string;
  /** Icon identifier (for icon system) */
  icon: string;
  /** Accent color for domain */
  color: string;
  /** Background color (with opacity) */
  bgColor: string;
}

/**
 * Metadata for each widget domain
 */
export const WIDGET_DOMAIN_META: Record<WidgetDomain, WidgetDomainMeta> = {
  text: {
    displayName: 'Text',
    description: 'Text display, editing, and formatting widgets',
    icon: 'type',
    color: '#60a5fa',
    bgColor: 'rgba(96, 165, 250, 0.15)',
  },
  media: {
    displayName: 'Media',
    description: 'Image, video, and audio player widgets',
    icon: 'image',
    color: '#fbbf24',
    bgColor: 'rgba(251, 191, 36, 0.15)',
  },
  time: {
    displayName: 'Time',
    description: 'Timers, clocks, countdowns, and scheduling widgets',
    icon: 'clock',
    color: '#f97316',
    bgColor: 'rgba(249, 115, 22, 0.15)',
  },
  data: {
    displayName: 'Data',
    description: 'Data transforms, charts, tables, and storage widgets',
    icon: 'database',
    color: '#22d3ee',
    bgColor: 'rgba(34, 211, 238, 0.15)',
  },
  layout: {
    displayName: 'Layout',
    description: 'Containers, grids, spacers, and organization widgets',
    icon: 'layout',
    color: '#94a3b8',
    bgColor: 'rgba(148, 163, 184, 0.15)',
  },
  ai: {
    displayName: 'AI',
    description: 'AI generation, pipelines, and assistant widgets',
    icon: 'sparkles',
    color: '#f472b6',
    bgColor: 'rgba(244, 114, 182, 0.15)',
  },
  canvas: {
    displayName: 'Canvas',
    description: 'Canvas tools, backgrounds, filters, and overlays',
    icon: 'palette',
    color: '#a78bfa',
    bgColor: 'rgba(167, 139, 250, 0.15)',
  },
  social: {
    displayName: 'Social',
    description: 'Social embeds, feeds, collaboration, and sharing widgets',
    icon: 'users',
    color: '#fb7185',
    bgColor: 'rgba(251, 113, 133, 0.15)',
  },
  spatial: {
    displayName: 'Spatial',
    description: 'VR, AR, 3D positioning, and spatial anchor widgets',
    icon: 'box',
    color: '#10b981',
    bgColor: 'rgba(16, 185, 129, 0.15)',
  },
  games: {
    displayName: 'Games',
    description: 'Game widgets and interactive entertainment',
    icon: 'gamepad',
    color: '#8b5cf6',
    bgColor: 'rgba(139, 92, 246, 0.15)',
  },
};

// ============================================
// Widget Badge (6 types - UI indicator of behavior)
// ============================================

/**
 * Widget badge classification - describes the interaction pattern/behavior.
 * Shown as visual indicators on widget cards to set user expectations.
 */
export type WidgetBadge =
  | 'input'     // Accepts data/signals from pipeline
  | 'output'    // Emits data/signals to pipeline
  | 'control'   // User interaction (buttons, sliders, forms)
  | 'display'   // Passive visualization (no interaction)
  | 'generator' // Creates/generates content
  | 'system';   // Infrastructure/internal widget

/**
 * Badge metadata for UI display
 */
export interface WidgetBadgeMeta {
  /** Human-readable label */
  label: string;
  /** Short 3-letter abbreviation */
  shortLabel: string;
  /** Icon identifier */
  icon: string;
  /** Badge color */
  color: string;
  /** Background color (with opacity) */
  bgColor: string;
  /** Brief description of badge meaning */
  description: string;
}

/**
 * Metadata for each widget badge type
 */
export const WIDGET_BADGE_META: Record<WidgetBadge, WidgetBadgeMeta> = {
  input: {
    label: 'Input',
    shortLabel: 'INP',
    icon: 'arrow-down',
    color: '#3b82f6',
    bgColor: 'rgba(59, 130, 246, 0.15)',
    description: 'Accepts data or signals from the pipeline',
  },
  output: {
    label: 'Output',
    shortLabel: 'OUT',
    icon: 'arrow-up',
    color: '#22c55e',
    bgColor: 'rgba(34, 197, 94, 0.15)',
    description: 'Emits data or signals to the pipeline',
  },
  control: {
    label: 'Control',
    shortLabel: 'CTL',
    icon: 'sliders',
    color: '#34d399',
    bgColor: 'rgba(52, 211, 153, 0.15)',
    description: 'Provides user interaction controls',
  },
  display: {
    label: 'Display',
    shortLabel: 'DSP',
    icon: 'eye',
    color: '#60a5fa',
    bgColor: 'rgba(96, 165, 250, 0.15)',
    description: 'Passive visualization without interaction',
  },
  generator: {
    label: 'Generator',
    shortLabel: 'GEN',
    icon: 'sparkles',
    color: '#f472b6',
    bgColor: 'rgba(244, 114, 182, 0.15)',
    description: 'Creates or generates content',
  },
  system: {
    label: 'System',
    shortLabel: 'SYS',
    icon: 'cog',
    color: '#6b7280',
    bgColor: 'rgba(107, 114, 128, 0.15)',
    description: 'Infrastructure or internal widget',
  },
};

// ============================================
// Widget Technology (5 types - technical rendering mode)
// ============================================

/**
 * Widget technology classification - describes how the widget renders content.
 * Used for performance optimization and compatibility checks.
 */
export type WidgetTechnology =
  | '2d'        // Standard 2D rendering (DOM/Canvas2D)
  | '3d'        // WebGL/Three.js 3D content
  | 'audio'     // Audio-focused widget
  | 'video'     // Video-focused widget
  | 'hybrid';   // Mixed rendering modes

/**
 * Technology metadata for UI display and documentation
 */
export interface WidgetTechnologyMeta {
  /** Human-readable display name */
  displayName: string;
  /** Brief description */
  description: string;
  /** Icon identifier */
  icon: string;
  /** Whether this technology may have performance implications */
  performanceWarning: boolean;
}

/**
 * Metadata for each widget technology type
 */
export const WIDGET_TECHNOLOGY_META: Record<WidgetTechnology, WidgetTechnologyMeta> = {
  '2d': {
    displayName: '2D',
    description: 'Standard 2D rendering using DOM or Canvas2D',
    icon: 'square',
    performanceWarning: false,
  },
  '3d': {
    displayName: '3D',
    description: 'WebGL/Three.js 3D rendered content',
    icon: 'cube',
    performanceWarning: true,
  },
  audio: {
    displayName: 'Audio',
    description: 'Audio playback and processing',
    icon: 'volume-2',
    performanceWarning: false,
  },
  video: {
    displayName: 'Video',
    description: 'Video playback and streaming',
    icon: 'video',
    performanceWarning: true,
  },
  hybrid: {
    displayName: 'Hybrid',
    description: 'Mixed rendering modes (2D/3D/media)',
    icon: 'layers',
    performanceWarning: true,
  },
};

// ============================================
// Widget Kind (Legacy - for migration)
// ============================================

/**
 * Legacy widget kind type - used in older widget definitions.
 * @deprecated Use WidgetTechnology instead.
 * Migration: Use kindToTechnology() to convert existing values.
 */
export type WidgetKind = '2d' | '3d' | 'audio' | 'video' | 'mixed';

// ============================================
// Taxonomy Migration Helpers
// ============================================

/**
 * Maps legacy WidgetCategory to new WidgetDomain.
 * Use this when migrating existing widget definitions.
 * @param category - The legacy category value
 * @returns The corresponding WidgetDomain
 */
export function categoryToDomain(category: WidgetCategory): WidgetDomain {
  const mapping: Record<WidgetCategory, WidgetDomain> = {
    'display': 'text',
    'controls': 'layout',
    'media': 'media',
    'canvas-tools': 'canvas',
    'vector-tools': 'canvas',
    'timers': 'time',
    'communication': 'data',
    'containers': 'layout',
    'ai-tools': 'ai',
    'data': 'data',
    'layout': 'layout',
    'social': 'social',
    'games': 'games',
    'spatial': 'spatial',
    'utility': 'data',
    'custom': 'data',
  };
  return mapping[category] ?? 'data';
}

/**
 * Maps legacy WidgetType to new WidgetBadge.
 * Use this when migrating existing widget definitions.
 * @param type - The legacy widget type value
 * @returns The corresponding WidgetBadge
 */
export function typeToBadge(type: WidgetType): WidgetBadge {
  const mapping: Record<WidgetType, WidgetBadge> = {
    'display': 'display',
    'control': 'control',
    'generator': 'generator',
    'media': 'display',
    'canvas': 'control',
    'data': 'output',
    'social': 'display',
    'utility': 'system',
  };
  return mapping[type] ?? 'display';
}

/**
 * Maps legacy WidgetKind to new WidgetTechnology.
 * Use this when migrating existing widget definitions.
 * @param kind - The legacy widget kind value
 * @returns The corresponding WidgetTechnology
 */
export function kindToTechnology(kind: WidgetKind): WidgetTechnology {
  const mapping: Record<WidgetKind, WidgetTechnology> = {
    '2d': '2d',
    '3d': '3d',
    'audio': 'audio',
    'video': 'video',
    'mixed': 'hybrid',
  };
  return mapping[kind] ?? '2d';
}

/**
 * Comprehensive widget classification using the new orthogonal taxonomy.
 * Widgets should specify all three axes for complete classification.
 */
export interface WidgetClassification {
  /** What the widget is for (subject/purpose) */
  domain: WidgetDomain;
  /** How the widget behaves (interaction pattern) */
  badge: WidgetBadge;
  /** How the widget renders (technical mode) */
  technology: WidgetTechnology;
}

/**
 * Helper to create a full widget classification with defaults.
 * @param partial - Partial classification (at minimum, domain is required)
 * @returns Complete WidgetClassification with defaults applied
 */
export function createWidgetClassification(
  partial: Partial<WidgetClassification> & { domain: WidgetDomain }
): WidgetClassification {
  return {
    domain: partial.domain,
    badge: partial.badge ?? 'display',
    technology: partial.technology ?? '2d',
  };
}

// ============================================
// Library Widget Item
// ============================================

/**
 * Enhanced widget metadata for library display
 * Extends beyond the manifest with usage and discovery data
 */
export interface LibraryWidgetItem {
  /** Unique widget definition ID */
  id: string;

  /** Full widget manifest */
  manifest: WidgetManifest;

  /** Source/origin of the widget */
  source: WidgetSource;

  // --- Categorization ---

  /** Primary category */
  category: WidgetCategory;

  /** Optional subcategory for finer organization */
  subcategory?: string;

  /** Searchable tags */
  tags: string[];

  // --- Grouping ---

  /** ID of the widget kit this belongs to */
  kitId?: string;

  /** Name of the kit (denormalized for display) */
  kitName?: string;

  /** IDs of complementary/related widgets */
  relatedWidgetIds?: string[];

  // --- Usage & Analytics ---

  /** Number of times this widget has been placed */
  useCount: number;

  /** Timestamp of last use */
  lastUsedAt?: number;

  /** Timestamp when added to library */
  createdAt: number;

  /** Timestamp of last update */
  updatedAt?: number;

  // --- Quality & Discovery ---

  /** Quality score (0-100) for ranking */
  qualityScore: number;

  /** Community popularity score */
  popularityScore?: number;

  /** Whether this is a featured widget */
  isFeatured: boolean;

  /** Whether this is newly added (last 7 days) */
  isNew: boolean;

  /** Whether this widget is deprecated */
  isDeprecated: boolean;

  // --- Visual ---

  /** Thumbnail image URL */
  thumbnailUrl?: string;

  /** Animated preview URL (gif/video) */
  previewUrl?: string;

  /** Emoji icon for quick identification */
  iconEmoji?: string;

  /** Icon image URL */
  iconUrl?: string;

  /** Accent color for the card */
  accentColor?: string;

  // --- AI Metadata ---

  /** AI-enhanced description */
  aiDescription?: string;

  /** List of capabilities this widget provides */
  capabilities: string[];

  /** Suggested use cases */
  useCases: string[];
}

// ============================================
// Widget Kit (Bundle)
// ============================================

/**
 * A collection of related widgets that work well together
 * Note: Named "Kit" to avoid conflict with existing WidgetBundle type
 */
export interface WidgetKit {
  /** Unique kit ID */
  id: string;

  /** Display name */
  name: string;

  /** Description of the kit */
  description: string;

  /** Widget IDs included in this kit */
  widgetIds: string[];

  /** Primary category */
  category: WidgetCategory;

  /** Thumbnail showing stacked previews */
  thumbnailUrl?: string;

  /** Kit author */
  author?: string;

  /** Whether this is an official kit */
  isOfficial: boolean;

  /** Suggested use cases for the kit */
  useCases: string[];

  /** When the kit was created */
  createdAt: number;

  /** When the kit was last updated */
  updatedAt?: number;
}

// ============================================
// Quick Access
// ============================================

/**
 * Item in the quick access section (favorites or recents)
 */
export interface QuickAccessItem {
  /** Widget/sticker/kit ID */
  id: string;

  /** Type of item */
  type: 'widget' | 'sticker' | 'kit';

  /** Whether this is pinned (favorite) */
  isPinned: boolean;

  /** Last access timestamp */
  lastAccessedAt: number;

  /** Total access count */
  accessCount: number;
}

// ============================================
// Sticker Types (Enhanced)
// ============================================

/**
 * Enhanced sticker item for the library
 */
export interface LibraryStickerItem {
  /** Unique sticker ID */
  id: string;

  /** Display name */
  name: string;

  /** Sticker file type */
  type: 'png' | 'gif' | 'svg' | 'lottie' | 'webp';

  /** Full-size URL */
  url: string;

  /** Thumbnail URL (smaller) */
  thumbnailUrl?: string;

  /** Category for organization */
  category?: string;

  /** Pack this sticker belongs to */
  packId?: string;

  /** Pack name (denormalized) */
  packName?: string;

  /** Searchable tags */
  tags: string[];

  /** Whether this sticker is animated */
  isAnimated: boolean;

  /** Whether this is a user favorite */
  isFavorite: boolean;

  /** Upload timestamp */
  createdAt: number;

  /** Source: user upload, pack, or AI generated */
  source: 'user' | 'pack' | 'ai-generated';
}

/**
 * Sticker pack definition
 */
export interface StickerPack {
  /** Unique pack ID */
  id: string;

  /** Pack name */
  name: string;

  /** Pack description */
  description?: string;

  /** Sticker IDs in this pack */
  stickerIds: string[];

  /** Pack thumbnail */
  thumbnailUrl?: string;

  /** Pack author */
  author?: string;

  /** Whether this is a premium pack */
  isPremium: boolean;

  /** When the pack was added */
  createdAt: number;
}

// ============================================
// Library Tabs
// ============================================

/**
 * Configuration for a library tab
 */
export interface LibraryTab {
  /** Unique tab ID */
  id: string;

  /** Display label */
  label: string;

  /** Icon name (from icon system) */
  icon: string;

  /** Tab order (lower = earlier) */
  order: number;

  /** Whether this tab can be closed */
  closeable: boolean;

  /** Whether this tab is visible */
  visible: boolean;

  /** Badge count to display (e.g., new items) */
  badgeCount?: number;

  /** Tab content type for rendering */
  contentType: 'widgets' | 'stickers' | 'upload' | 'templates' | 'marketplace' | 'custom';
}

/**
 * Default tabs configuration
 */
export const DEFAULT_LIBRARY_TABS: LibraryTab[] = [
  {
    id: 'widgets',
    label: 'Widgets',
    icon: 'puzzle',
    order: 0,
    closeable: false,
    visible: true,
    contentType: 'widgets',
  },
  {
    id: 'stickers',
    label: 'Stickers',
    icon: 'image',
    order: 1,
    closeable: false,
    visible: true,
    contentType: 'stickers',
  },
  {
    id: 'upload',
    label: 'Upload',
    icon: 'upload',
    order: 2,
    closeable: false,
    visible: true,
    contentType: 'upload',
  },
];

// ============================================
// Filters & Sorting
// ============================================

/**
 * Filter configuration for the library
 */
export interface LibraryFilter {
  /** Filter type */
  type: 'category' | 'source' | 'capability' | 'tag' | 'kit';

  /** Filter value(s) */
  values: string[];

  /** Whether this filter is active */
  active: boolean;
}

/**
 * Saved filter preset
 */
export interface FilterPreset {
  /** Preset ID */
  id: string;

  /** Preset name */
  name: string;

  /** Filters in this preset */
  filters: LibraryFilter[];

  /** When created */
  createdAt: number;
}

/**
 * Sort options for the library
 */
export type LibrarySortMode =
  | 'newest'
  | 'oldest'
  | 'alpha-asc'
  | 'alpha-desc'
  | 'most-used'
  | 'recently-used'
  | 'popularity'
  | 'quality';

// ============================================
// View Modes
// ============================================

/**
 * Library panel view modes
 */
export type LibraryViewMode = 'grid' | 'list' | 'compact';

/**
 * Grid size options
 */
export type LibraryGridSize = 'sm' | 'md' | 'lg';

// ============================================
// AI Brain Context
// ============================================

/**
 * User preferences learned over time
 */
export interface UserPreferences {
  /** Categories the user frequently uses */
  preferredCategories: WidgetCategory[];

  /** Categories the user rarely uses */
  avoidedCategories: WidgetCategory[];

  /** User's skill level (affects suggestions) */
  skillLevel: 'beginner' | 'intermediate' | 'advanced';

  /** Preferred view mode */
  preferredViewMode: LibraryViewMode;

  /** Whether user prefers AI suggestions */
  showAISuggestions: boolean;
}

/**
 * Current canvas context for AI suggestions
 */
export interface CanvasAIContext {
  /** Current canvas ID */
  canvasId: string;

  /** Widget IDs currently on canvas */
  currentWidgetIds: string[];

  /** Widget types on canvas */
  currentWidgetTypes: string[];

  /** Capabilities present on canvas */
  presentCapabilities: string[];

  /** Capabilities that could enhance the canvas */
  missingCapabilities: string[];

  /** AI-suggested next widgets */
  suggestedWidgetIds: string[];
}

/**
 * Full AI brain context for the library
 */
export interface LibraryAIContext {
  /** User profile data */
  user: {
    id: string;
    totalSessions: number;
    totalWidgetsPlaced: number;
    memberSince: number;
  };

  /** Usage patterns */
  patterns: {
    /** Widget usage frequency by category */
    categoryUsage: Record<WidgetCategory, number>;

    /** Hour-of-day usage patterns (0-23) */
    hourlyUsage: Record<number, string[]>;

    /** Common widget combinations */
    widgetCombinations: Array<[string, string]>;

    /** Average session duration in ms */
    avgSessionDuration: number;
  };

  /** Current session data */
  session: CanvasAIContext;

  /** Learned user preferences */
  preferences: UserPreferences;

  /** Generated suggestions */
  suggestions: {
    /** Top suggested widgets */
    widgets: string[];

    /** Suggested kits */
    kits: string[];

    /** Explanation for top suggestion */
    topSuggestionReason?: string;
  };
}

// ============================================
// Panel State Types
// ============================================

/**
 * Panel position options
 */
export type PanelPosition = 'left' | 'right';

/**
 * Panel dock state
 */
export type PanelDockState = 'floating' | 'docked-left' | 'docked-right';

/**
 * Library panel configuration
 */
export interface LibraryPanelConfig {
  /** Default width */
  defaultWidth: number;

  /** Minimum width */
  minWidth: number;

  /** Maximum width */
  maxWidth: number;

  /** Default position */
  defaultPosition: PanelPosition;

  /** Animation duration in ms */
  animationDuration: number;

  /** Whether to show quick access by default */
  showQuickAccessByDefault: boolean;

  /** Number of recent items to track */
  recentItemsLimit: number;

  /** Number of pinned items allowed */
  pinnedItemsLimit: number;
}

/**
 * Default panel configuration
 */
export const DEFAULT_PANEL_CONFIG: LibraryPanelConfig = {
  defaultWidth: 340,
  minWidth: 280,
  maxWidth: 480,
  defaultPosition: 'left',
  animationDuration: 300,
  showQuickAccessByDefault: true,
  recentItemsLimit: 20,
  pinnedItemsLimit: 20,
};

// ============================================
// Utility Types
// ============================================

/**
 * Search result with match info
 */
export interface LibrarySearchResult<T> {
  /** The matched item */
  item: T;

  /** Search relevance score (0-1) */
  score: number;

  /** Which fields matched */
  matchedFields: string[];
}

/**
 * Grouped items for display
 */
export interface GroupedLibraryItems<T> {
  /** Group key (category, kit, etc.) */
  groupKey: string;

  /** Group display label */
  groupLabel: string;

  /** Items in this group */
  items: T[];

  /** Whether this group is collapsed */
  isCollapsed: boolean;
}

/**
 * Library loading state
 */
export interface LibraryLoadingState {
  /** Initial load in progress */
  isLoading: boolean;

  /** Loading more items (pagination) */
  isLoadingMore: boolean;

  /** Whether there are more items to load */
  hasMore: boolean;

  /** Error message if any */
  error?: string;
}

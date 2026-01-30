/**
 * StickerNest - Widget Category System
 *
 * A simplified 7-category taxonomy based on what widgets DO (verb-based),
 * not what domain they belong to. Capabilities in the manifest pick up
 * the nuance, while categories handle high-level discovery.
 *
 * Design principles:
 * - Categories are for humans browsing the store
 * - Port types handle machine compatibility (connections)
 * - Tags are freeform keywords for search
 * - AI can auto-generate from widget description
 *
 * @version 2.0.0
 */

// =============================================================================
// CATEGORIES (7 total - fits on one row of filter buttons)
// =============================================================================

/**
 * Primary widget categories based on core function.
 * Each widget has exactly one primary category and optionally one secondary.
 */
export type WidgetCategory =
  | 'display'   // Shows or plays content (Sprite, Video Player, Stats Bar, Card)
  | 'create'    // Makes or edits content (Drawing Canvas, Image Editor, Wiki Editor)
  | 'data'      // Stores, browses, or queries (Inventory, Wiki Navigator, Database)
  | 'logic'     // Controls or automates (Timer, AI Brain, Button, Trigger Zone)
  | 'layout'    // Organizes other widgets (Container, Tab Panel, Grid, Storybook)
  | 'connect'   // Bridges external sources (Notion Sync, API Connector, OAuth)
  | 'world';    // Affects scene/environment (Lighting, Weather, Physics Zone)

/**
 * Metadata for each category including display info and common connections.
 */
export interface CategoryMetadata {
  id: WidgetCategory;
  name: string;
  description: string;
  icon: string;
  color: string;
  /** Categories that commonly connect to this one */
  commonConnections: WidgetCategory[];
  /** Example widgets in this category */
  examples: string[];
}

/**
 * Complete metadata for all 7 categories.
 */
export const CATEGORY_METADATA: Record<WidgetCategory, CategoryMetadata> = {
  display: {
    id: 'display',
    name: 'Display',
    description: 'Shows or plays content - images, video, stats, cards',
    icon: 'eye',
    color: '#3B82F6', // Blue
    commonConnections: ['data', 'create', 'logic'],
    examples: ['Sprite', 'Video Player', 'Stats Bar', 'Image Viewer', 'Card Display'],
  },
  create: {
    id: 'create',
    name: 'Create',
    description: 'Makes or edits content - drawing, recording, editing',
    icon: 'pencil',
    color: '#8B5CF6', // Purple
    commonConnections: ['display', 'data', 'connect'],
    examples: ['Drawing Canvas', 'Image Editor', 'Wiki Page Editor', 'Audio Recorder'],
  },
  data: {
    id: 'data',
    name: 'Data',
    description: 'Stores, browses, or queries data - inventories, databases, browsers',
    icon: 'database',
    color: '#10B981', // Green
    commonConnections: ['display', 'create', 'logic'],
    examples: ['Inventory', 'Wiki Navigator', 'Asset Browser', 'Save State', 'Database'],
  },
  logic: {
    id: 'logic',
    name: 'Logic',
    description: 'Controls or automates behavior - timers, AI, triggers, input handlers',
    icon: 'cpu',
    color: '#F59E0B', // Amber
    commonConnections: ['display', 'data', 'world'],
    examples: ['Timer', 'AI Brain', 'Button', 'Auto Page Turner', 'Trigger Zone'],
  },
  layout: {
    id: 'layout',
    name: 'Layout',
    description: 'Organizes other widgets - containers, panels, grids',
    icon: 'layout',
    color: '#EC4899', // Pink
    commonConnections: ['display', 'data', 'logic'],
    examples: ['Container', 'Tab Panel', 'Grid Layout', 'Accordion', 'Storybook'],
  },
  connect: {
    id: 'connect',
    name: 'Connect',
    description: 'Bridges external sources - APIs, databases, third-party services',
    icon: 'link',
    color: '#06B6D4', // Cyan
    commonConnections: ['data', 'display', 'logic'],
    examples: ['Notion Sync', 'API Connector', 'OAuth Bridge', 'Spotify Widget', 'Google Sheets'],
  },
  world: {
    id: 'world',
    name: 'World',
    description: 'Affects scene/environment - lighting, weather, physics, audio ambience',
    icon: 'globe',
    color: '#EF4444', // Red
    commonConnections: ['logic', 'display', 'layout'],
    examples: ['Lighting', 'Weather', 'Physics Zone', 'Audio Ambience', 'Camera'],
  },
};

/**
 * All category IDs as an array for iteration.
 */
export const ALL_CATEGORIES: WidgetCategory[] = [
  'display',
  'create',
  'data',
  'logic',
  'layout',
  'connect',
  'world',
];

// =============================================================================
// CAPABILITIES (Pick up the slack - provide nuance)
// =============================================================================

/**
 * Widget capabilities that provide additional filtering and discovery.
 * These supplement categories with specific behavioral traits.
 */
export interface WidgetCapabilities {
  // === INTERACTION ===
  /** Can be dragged on canvas */
  draggable: boolean;
  /** Can be resized */
  resizable: boolean;
  /** Can be rotated */
  rotatable?: boolean;
  /** Can hold child widgets */
  container?: boolean;

  // === CONTENT ===
  /** Can create new data (drawing, recording) */
  createsContent?: boolean;
  /** Can modify existing data */
  editsContent?: boolean;
  /** Plays audio/video with transport controls */
  playsMedia?: boolean;

  // === DATA ===
  /** Stores data across sessions */
  persistent?: boolean;
  /** Can be queried by other widgets */
  queryable?: boolean;
  /** Emits events other widgets can listen to */
  emitsEvents?: boolean;

  // === RUNTIME ===
  /** Needs frequent updates (game loop, animations) */
  realtime?: boolean;
  /** Uses AI/ML capabilities */
  aiPowered?: boolean;
  /** Requires user authentication */
  requiresAuth?: boolean;
  /** Runs in sandboxed iframe */
  sandboxed?: boolean;

  // === PLATFORM ===
  /** Works on 2D canvas (default: true) */
  supports2d?: boolean;
  /** Works in 3D/spatial mode */
  supports3d?: boolean;
  /** Has audio output */
  supportsAudio?: boolean;
  /** Touch-friendly for mobile */
  supportsMobile?: boolean;
  /** Works in VR/AR */
  supportsXR?: boolean;

  // === SPAWN CAPABILITY ===
  /**
   * Template IDs or manifest IDs this widget is allowed to spawn.
   * Widgets run in iframes and can't directly modify the scene graph,
   * so they must declare spawn permissions upfront.
   *
   * Use patterns:
   * - 'enemy' - specific template called 'enemy'
   * - 'enemy.*' - any template starting with 'enemy.'
   * - '*' - any template (requires elevated trust)
   *
   * Examples:
   * - ['enemy', 'projectile'] - AI Brain can spawn enemies and projectiles
   * - ['page'] - Storybook can create pages
   * - ['spawner.*'] - Spawner manager can spawn other spawners
   */
  canSpawn?: string[];

  /**
   * Maximum number of nodes this widget can have spawned at once.
   * Prevents runaway spawning (default: 100).
   */
  maxSpawnedNodes?: number;

  /**
   * Cooldown in milliseconds between spawn commands.
   * Prevents spam spawning (default: 0 - no cooldown).
   */
  spawnCooldownMs?: number;

  // === PHYSICS ===
  /**
   * Whether this widget uses the physics engine.
   * When true and scene has autoEnable=true, adding this widget
   * will automatically enable physics for the scene.
   */
  physics?: boolean;
  /**
   * Physics body type this widget creates.
   * - 'dynamic': Affected by forces and gravity
   * - 'kinematic': Moves but not affected by forces
   * - 'static': Never moves
   * @default 'dynamic'
   */
  physicsBodyType?: 'dynamic' | 'kinematic' | 'static';
  /**
   * Whether this widget acts as a trigger volume (no collision response).
   * @default false
   */
  physicsTrigger?: boolean;
}

/**
 * Default capabilities for new widgets.
 */
export const DEFAULT_CAPABILITIES: WidgetCapabilities = {
  draggable: true,
  resizable: true,
  rotatable: false,
  container: false,
  supports2d: true,
  supports3d: false,
  supportsMobile: true,
};

// =============================================================================
// CAPABILITY FILTERS (For store/library filtering)
// =============================================================================

/**
 * Capability filter options for the widget store.
 */
export interface CapabilityFilter {
  id: keyof WidgetCapabilities;
  name: string;
  description: string;
  icon: string;
}

/**
 * Filters that users can apply in the widget store.
 */
export const CAPABILITY_FILTERS: CapabilityFilter[] = [
  { id: 'supports3d', name: '3D Support', description: 'Works in spatial/3D mode', icon: 'box' },
  { id: 'supportsMobile', name: 'Mobile Friendly', description: 'Touch-optimized', icon: 'smartphone' },
  { id: 'aiPowered', name: 'AI Powered', description: 'Uses AI/ML', icon: 'sparkles' },
  { id: 'persistent', name: 'Saves Data', description: 'Stores data across sessions', icon: 'save' },
  { id: 'createsContent', name: 'Creates Content', description: 'Can create new content', icon: 'plus' },
  { id: 'playsMedia', name: 'Media Player', description: 'Plays audio/video', icon: 'play' },
  { id: 'container', name: 'Container', description: 'Can hold other widgets', icon: 'layers' },
  { id: 'supportsXR', name: 'VR/AR Ready', description: 'Works in XR', icon: 'glasses' },
  { id: 'physics', name: 'Physics', description: 'Uses physics simulation', icon: 'activity' },
];

// =============================================================================
// TAGS (Freeform keywords for search)
// =============================================================================

/**
 * Maximum number of tags allowed per widget.
 * Limited to prevent spam and encourage meaningful tagging.
 */
export const MAX_TAGS = 10;

/**
 * Suggested tags organized by domain.
 * AI and users can use these or create their own.
 */
export const SUGGESTED_TAGS = {
  // Domain hints
  domains: ['game', 'creative', 'productivity', 'social', 'education', 'commerce', 'narrative', 'wiki', 'spatial'],

  // Content types
  content: ['image', 'audio', 'video', 'text', 'markdown', '3d-model', 'animation', 'vector'],

  // Actions
  actions: ['edit', 'view', 'browse', 'search', 'record', 'play', 'draw', 'paint', 'compose'],

  // Features
  features: ['real-time', 'collaborative', 'offline', 'ai', 'automation', 'timer', 'scheduler'],

  // Platforms
  platforms: ['mobile', 'desktop', 'vr', 'ar', 'touch'],
} as const;

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Get category metadata by ID.
 */
export function getCategoryMetadata(category: WidgetCategory): CategoryMetadata {
  return CATEGORY_METADATA[category];
}

/**
 * Check if a category ID is valid.
 */
export function isValidCategory(category: string): category is WidgetCategory {
  return ALL_CATEGORIES.includes(category as WidgetCategory);
}

/**
 * Validate tags array (max 10, lowercase, hyphenated).
 */
export function validateTags(tags: string[]): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (tags.length > MAX_TAGS) {
    errors.push(`Too many tags: ${tags.length}. Maximum is ${MAX_TAGS}.`);
  }

  for (const tag of tags) {
    if (tag !== tag.toLowerCase()) {
      errors.push(`Tag "${tag}" should be lowercase.`);
    }
    if (tag.includes(' ')) {
      errors.push(`Tag "${tag}" should use hyphens instead of spaces.`);
    }
    if (tag.length < 2) {
      errors.push(`Tag "${tag}" is too short. Minimum 2 characters.`);
    }
    if (tag.length > 30) {
      errors.push(`Tag "${tag}" is too long. Maximum 30 characters.`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Get categories that commonly connect to a given category.
 * Useful for suggesting compatible widgets.
 */
export function getCommonConnections(category: WidgetCategory): WidgetCategory[] {
  return CATEGORY_METADATA[category].commonConnections;
}

/**
 * Filter widgets by capabilities.
 */
export function matchesCapabilities(
  widgetCapabilities: WidgetCapabilities,
  filters: Partial<WidgetCapabilities>
): boolean {
  for (const [key, value] of Object.entries(filters)) {
    if (value === true && !widgetCapabilities[key as keyof WidgetCapabilities]) {
      return false;
    }
  }
  return true;
}

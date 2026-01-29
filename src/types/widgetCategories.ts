/**
 * StickerNest v4 - Comprehensive Widget Category System
 *
 * This module defines the complete taxonomy for widget categorization.
 * Categories are organized hierarchically:
 *
 * DOMAIN → CATEGORY → SUBCATEGORY (optional)
 *
 * Example: game → character → player
 *
 * The system supports:
 * - 10 top-level domains
 * - 80+ specific categories
 * - Color coding for visual distinction
 * - Icon mapping for UI
 * - Common connections for suggestions
 *
 * @module widgetCategories
 * @version 4.0.0
 */

// =============================================================================
// DOMAIN DEFINITIONS (Top-Level Groupings)
// =============================================================================

/**
 * Top-level domains that group related categories
 */
export type WidgetDomain =
  | 'game'         // Game development & interactive experiences
  | 'creative'     // Design, art, and creative tools
  | 'productivity' // Tasks, notes, organization
  | 'commerce'     // E-commerce, business, sales
  | 'social'       // Communication, collaboration
  | 'media'        // Video, audio, streaming
  | 'data'         // Databases, visualization, forms
  | 'narrative'    // Storytelling, dialogue, worldbuilding
  | 'spatial'      // 3D, VR, AR, immersive
  | 'system';      // Utilities, debugging, platform

/**
 * Domain metadata for UI display
 */
export interface DomainInfo {
  id: WidgetDomain;
  name: string;
  description: string;
  icon: string;
  color: string;
}

export const WIDGET_DOMAINS: Record<WidgetDomain, DomainInfo> = {
  game: {
    id: 'game',
    name: 'Game Development',
    description: 'Build games, interactive experiences, and simulations',
    icon: 'gamepad-2',
    color: '#8B5CF6', // Purple
  },
  creative: {
    id: 'creative',
    name: 'Creative Tools',
    description: 'Design, draw, edit, and create visual content',
    icon: 'palette',
    color: '#EC4899', // Pink
  },
  productivity: {
    id: 'productivity',
    name: 'Productivity',
    description: 'Tasks, notes, calendars, and organization',
    icon: 'check-square',
    color: '#22C55E', // Green
  },
  commerce: {
    id: 'commerce',
    name: 'Commerce & Business',
    description: 'E-commerce, storefronts, and business tools',
    icon: 'shopping-cart',
    color: '#F59E0B', // Amber
  },
  social: {
    id: 'social',
    name: 'Social & Communication',
    description: 'Chat, comments, profiles, and collaboration',
    icon: 'users',
    color: '#3B82F6', // Blue
  },
  media: {
    id: 'media',
    name: 'Media & Streaming',
    description: 'Video, audio, webcams, and live streaming',
    icon: 'play-circle',
    color: '#EF4444', // Red
  },
  data: {
    id: 'data',
    name: 'Data & Visualization',
    description: 'Databases, charts, forms, and analytics',
    icon: 'bar-chart-2',
    color: '#06B6D4', // Cyan
  },
  narrative: {
    id: 'narrative',
    name: 'Narrative & Worldbuilding',
    description: 'Stories, dialogue, wikis, and world creation',
    icon: 'book-open',
    color: '#A855F7', // Violet
  },
  spatial: {
    id: 'spatial',
    name: '3D & Immersive',
    description: '3D environments, VR, AR, and spatial experiences',
    icon: 'box',
    color: '#14B8A6', // Teal
  },
  system: {
    id: 'system',
    name: 'System & Utilities',
    description: 'Platform tools, utilities, and debugging',
    icon: 'settings',
    color: '#6B7280', // Gray
  },
};

// =============================================================================
// COMPREHENSIVE CATEGORY DEFINITIONS
// =============================================================================

/**
 * All widget categories across all domains.
 * Format: domain-specific naming for clarity.
 */
export type WidgetCategory =
  // ============================================
  // GAME DEVELOPMENT DOMAIN
  // ============================================

  // Entities (Things in the game world)
  | 'character'           // Players, NPCs, enemies
  | 'creature'            // Animals, monsters, beings
  | 'vehicle'             // Cars, ships, mounts
  | 'prop'                // Interactive objects (chests, doors)
  | 'item'                // Pickups, consumables, equipment
  | 'projectile'          // Bullets, arrows, spells
  | 'collectible'         // Coins, gems, power-ups

  // Behaviors (Game logic)
  | 'ai-brain'            // AI decision making
  | 'ai-personality'      // Character traits, dialogue style
  | 'state-machine'       // Finite state machines
  | 'behavior-tree'       // Complex AI behaviors
  | 'pathfinding'         // Navigation and movement
  | 'player-controller'   // Player input handling
  | 'npc-controller'      // NPC scripted behaviors

  // Combat & Action
  | 'combat-system'       // Combat mechanics
  | 'weapon'              // Weapons and attacks
  | 'skill'               // Abilities and skills
  | 'damage'              // Damage calculation
  | 'health-system'       // Health, shields, regeneration

  // RPG Systems
  | 'inventory'           // Item containers
  | 'stats'               // Attributes (HP, STR, etc.)
  | 'progression'         // Leveling, XP, skill trees
  | 'quest'               // Quest/mission tracking
  | 'dialogue'            // Conversation systems
  | 'loot-table'          // Drop rates, rewards
  | 'crafting'            // Item crafting systems
  | 'shop'                // In-game shops

  // World Systems
  | 'spawner'             // Entity spawning
  | 'trigger-zone'        // Collision/proximity triggers
  | 'checkpoint'          // Save points, respawn
  | 'teleporter'          // Teleportation
  | 'timer-game'          // Game timers, countdowns
  | 'score'               // Score tracking

  // Environment
  | 'terrain'             // Ground, heightmaps, tilemaps
  | 'weather-game'        // Rain, snow, day/night
  | 'lighting-game'       // Dynamic lights
  | 'particle'            // Particle effects
  | 'physics'             // Physics simulation
  | 'camera-game'         // Game cameras

  // ============================================
  // CREATIVE TOOLS DOMAIN
  // ============================================

  // Drawing & Vector
  | 'drawing'             // Freehand drawing
  | 'shape-tool'          // Shape creation
  | 'vector-editor'       // SVG/vector editing
  | 'pen-tool'            // Bezier curves
  | 'brush'               // Brush types
  | 'eraser'              // Erasing tools

  // Image Editing
  | 'image-editor'        // Photo editing
  | 'filter'              // Image filters
  | 'crop-tool'           // Cropping
  | 'transform-tool'      // Rotate, scale, flip
  | 'layer-manager'       // Layer management
  | 'mask'                // Masks and selections

  // Color & Style
  | 'color-picker'        // Color selection
  | 'gradient'            // Gradient creation
  | 'palette'             // Color palettes
  | 'theme'               // Theme/style management
  | 'effects'             // Visual effects

  // Typography
  | 'text-editor'         // Text editing
  | 'rich-text'           // Rich text formatting
  | 'typography'          // Font controls
  | 'text-effects'        // Text styling

  // Design Systems
  | 'design-toolbar'      // Design tool controls
  | 'canvas-control'      // Canvas zoom/pan
  | 'grid-snap'           // Grid and snapping
  | 'ruler'               // Rulers and guides
  | 'layout-tool'         // Layout arrangement

  // Animation
  | 'animation-timeline'  // Keyframe animation
  | 'lottie-player'       // Lottie animations
  | 'sprite-animator'     // Sprite sheet animation
  | 'motion-path'         // Motion paths
  | 'transition'          // Transitions

  // ============================================
  // PRODUCTIVITY DOMAIN
  // ============================================

  // Task Management
  | 'todo'                // Todo lists
  | 'kanban'              // Kanban boards
  | 'checklist'           // Checklists
  | 'project-tracker'     // Project tracking
  | 'milestone'           // Milestones

  // Notes & Documents
  | 'notes'               // Note taking
  | 'document'            // Documents
  | 'markdown'            // Markdown editing
  | 'wiki'                // Wiki/knowledge base
  | 'outline'             // Outlines

  // Time & Calendar
  | 'calendar'            // Calendars
  | 'timer'               // Timers
  | 'clock'               // Clocks
  | 'pomodoro'            // Pomodoro technique
  | 'scheduler'           // Scheduling
  | 'reminder'            // Reminders

  // Organization
  | 'folder'              // Folder/file organization
  | 'bookmark'            // Bookmarks
  | 'tag-manager'         // Tag management
  | 'search'              // Search functionality
  | 'archive'             // Archiving

  // ============================================
  // COMMERCE DOMAIN
  // ============================================

  // Product Display
  | 'product-card'        // Product cards
  | 'product-gallery'     // Product galleries
  | 'product-detail'      // Product details
  | 'product-compare'     // Product comparison
  | 'price-display'       // Price display

  // Shopping
  | 'shopping-cart'       // Shopping cart
  | 'checkout'            // Checkout flow
  | 'payment'             // Payment forms
  | 'order-summary'       // Order summaries
  | 'shipping'            // Shipping options

  // Customer
  | 'customer-login'      // Customer authentication
  | 'customer-profile'    // Customer profiles
  | 'customer-dashboard'  // Account dashboard
  | 'subscription'        // Subscriptions
  | 'loyalty'             // Loyalty programs

  // Business
  | 'lead-capture'        // Lead generation
  | 'crm'                 // Customer relations
  | 'invoice'             // Invoicing
  | 'analytics-commerce'  // Sales analytics
  | 'inventory-commerce'  // Stock management

  // ============================================
  // SOCIAL DOMAIN
  // ============================================

  // Communication
  | 'chat'                // Real-time chat
  | 'comments'            // Comment threads
  | 'messaging'           // Direct messaging
  | 'voice-chat'          // Voice communication
  | 'video-call'          // Video calls

  // Profiles & Identity
  | 'user-profile'        // User profiles
  | 'user-card'           // User cards
  | 'avatar'              // Avatars
  | 'badge'               // Badges/achievements
  | 'presence'            // Online status

  // Social Features
  | 'friend-list'         // Friend lists
  | 'follow'              // Follow/unfollow
  | 'feed'                // Activity feeds
  | 'notification'        // Notifications
  | 'reaction'            // Likes, reactions

  // Collaboration
  | 'collaborator-list'   // Active collaborators
  | 'cursor-sharing'      // Shared cursors
  | 'whiteboard'          // Collaborative whiteboard
  | 'co-editing'          // Real-time editing
  | 'permission'          // Permission management

  // ============================================
  // MEDIA DOMAIN
  // ============================================

  // Video
  | 'video-player'        // Video playback
  | 'video-recorder'      // Video recording
  | 'webcam'              // Webcam feed
  | 'screen-share'        // Screen sharing
  | 'video-conference'    // Video conferencing

  // Audio
  | 'audio-player'        // Audio playback
  | 'music-player'        // Music players
  | 'audio-recorder'      // Audio recording
  | 'voice-recorder'      // Voice recording
  | 'mixer'               // Audio mixing

  // Streaming
  | 'stream-player'       // Stream playback
  | 'stream-overlay'      // Stream overlays
  | 'stream-alert'        // Stream alerts
  | 'viewer-count'        // Viewer counts
  | 'obs-control'         // OBS integration

  // Media Display
  | 'image-display'       // Image display
  | 'gallery'             // Image galleries
  | 'slideshow'           // Slideshows
  | 'carousel'            // Carousels
  | 'lightbox'            // Lightbox viewers

  // ============================================
  // DATA DOMAIN
  // ============================================

  // Tables & Grids
  | 'data-table'          // Data tables
  | 'spreadsheet'         // Spreadsheets
  | 'grid-view'           // Grid views
  | 'list-view'           // List views
  | 'card-view'           // Card views

  // Visualization
  | 'chart-bar'           // Bar charts
  | 'chart-line'          // Line charts
  | 'chart-pie'           // Pie charts
  | 'chart-area'          // Area charts
  | 'chart-scatter'       // Scatter plots
  | 'dashboard'           // Dashboards

  // Forms & Input
  | 'form'                // Form containers
  | 'form-input'          // Input fields
  | 'form-select'         // Dropdowns/selects
  | 'form-checkbox'       // Checkboxes
  | 'form-file'           // File uploads
  | 'form-wizard'         // Multi-step forms

  // Database
  | 'database-browser'    // Database browsers
  | 'database-bridge'     // Database connections
  | 'api-connector'       // API integrations
  | 'data-sync'           // Data synchronization
  | 'data-export'         // Export functionality

  // ============================================
  // NARRATIVE DOMAIN
  // ============================================

  // Storytelling
  | 'storybook'           // Storybook containers
  | 'story-page'          // Story pages
  | 'story-player'        // Story playback
  | 'comic-panel'         // Comic panels
  | 'graphic-novel'       // Graphic novel layouts

  // Dialogue
  | 'dialogue-box'        // Dialogue displays
  | 'dialogue-tree'       // Branching dialogue
  | 'speech-bubble'       // Speech bubbles
  | 'narrator'            // Narrator boxes
  | 'choice'              // Player choices

  // Worldbuilding
  | 'wiki-article'        // Wiki articles
  | 'wiki-link'           // Wiki linking
  | 'character-sheet'     // Character sheets
  | 'location'            // Location descriptions
  | 'timeline'            // Timelines

  // Writing
  | 'text-block'          // Text blocks
  | 'chapter'             // Chapter divisions
  | 'quote'               // Quote displays
  | 'footnote'            // Footnotes
  | 'bibliography'        // References

  // ============================================
  // SPATIAL (3D/VR/AR) DOMAIN
  // ============================================

  // 3D Objects
  | 'model-3d'            // 3D models
  | 'primitive-3d'        // 3D primitives
  | 'mesh'                // Custom meshes
  | 'material'            // Materials
  | 'texture'             // Textures

  // Environment
  | 'scene-3d'            // 3D scenes
  | 'skybox'              // Skyboxes
  | 'environment-3d'      // Environment settings
  | 'lighting-3d'         // 3D lighting
  | 'fog'                 // Atmospheric fog

  // XR (VR/AR)
  | 'xr-controller'       // XR input
  | 'teleport'            // VR teleportation
  | 'grabbable'           // Grabbable objects
  | 'hand-tracking'       // Hand tracking
  | 'ar-anchor'           // AR anchors

  // Spatial UI
  | 'panel-3d'            // 3D UI panels
  | 'button-3d'           // 3D buttons
  | 'media-screen-3d'     // Media screens
  | 'portal'              // Scene portals
  | 'companion'           // 3D companions

  // ============================================
  // SYSTEM DOMAIN
  // ============================================

  // Display
  | 'container'           // Layout containers
  | 'frame'               // Frames/windows
  | 'modal'               // Modal dialogs
  | 'tooltip'             // Tooltips
  | 'popover'             // Popovers

  // Navigation
  | 'menu'                // Menus
  | 'navbar'              // Navigation bars
  | 'sidebar'             // Sidebars
  | 'tabs'                // Tab interfaces
  | 'breadcrumb'          // Breadcrumbs

  // Utility
  | 'counter'             // Counters
  | 'progress'            // Progress bars
  | 'loader'              // Loading indicators
  | 'status'              // Status indicators
  | 'badge-system'        // System badges

  // Integration
  | 'embed'               // External embeds
  | 'iframe'              // iFrame containers
  | 'cross-canvas'        // Cross-canvas communication
  | 'webhook'             // Webhook handlers
  | 'event-relay'         // Event forwarding

  // Debug
  | 'debug-panel'         // Debug information
  | 'signal-tester'       // Signal testing
  | 'performance'         // Performance monitoring
  | 'logger'              // Log viewers

  // ============================================
  // THEMED SETS (Special Categories)
  // ============================================

  // Retro Computing
  | 'retro-win98'         // Windows 98 themed
  | 'retro-macos'         // Classic Mac themed
  | 'retro-dos'           // DOS/Terminal themed
  | 'retro-winxp'         // Windows XP themed

  // Retro Social
  | 'retro-myspace'       // MySpace 2006 themed
  | 'retro-aim'           // AIM themed
  | 'retro-icq'           // ICQ themed
  | 'retro-geocities'     // GeoCities themed

  // Retro Media
  | 'retro-winamp'        // Winamp themed
  | 'retro-tv'            // Retro TV themed
  | 'retro-arcade'        // Arcade themed
  | 'retro-vhs';          // VHS themed

// =============================================================================
// CATEGORY TO DOMAIN MAPPING
// =============================================================================

/**
 * Maps each category to its parent domain
 */
export const CATEGORY_DOMAIN_MAP: Record<WidgetCategory, WidgetDomain> = {
  // Game Domain
  character: 'game',
  creature: 'game',
  vehicle: 'game',
  prop: 'game',
  item: 'game',
  projectile: 'game',
  collectible: 'game',
  'ai-brain': 'game',
  'ai-personality': 'game',
  'state-machine': 'game',
  'behavior-tree': 'game',
  pathfinding: 'game',
  'player-controller': 'game',
  'npc-controller': 'game',
  'combat-system': 'game',
  weapon: 'game',
  skill: 'game',
  damage: 'game',
  'health-system': 'game',
  inventory: 'game',
  stats: 'game',
  progression: 'game',
  quest: 'game',
  dialogue: 'game',
  'loot-table': 'game',
  crafting: 'game',
  shop: 'game',
  spawner: 'game',
  'trigger-zone': 'game',
  checkpoint: 'game',
  teleporter: 'game',
  'timer-game': 'game',
  score: 'game',
  terrain: 'game',
  'weather-game': 'game',
  'lighting-game': 'game',
  particle: 'game',
  physics: 'game',
  'camera-game': 'game',

  // Creative Domain
  drawing: 'creative',
  'shape-tool': 'creative',
  'vector-editor': 'creative',
  'pen-tool': 'creative',
  brush: 'creative',
  eraser: 'creative',
  'image-editor': 'creative',
  filter: 'creative',
  'crop-tool': 'creative',
  'transform-tool': 'creative',
  'layer-manager': 'creative',
  mask: 'creative',
  'color-picker': 'creative',
  gradient: 'creative',
  palette: 'creative',
  theme: 'creative',
  effects: 'creative',
  'text-editor': 'creative',
  'rich-text': 'creative',
  typography: 'creative',
  'text-effects': 'creative',
  'design-toolbar': 'creative',
  'canvas-control': 'creative',
  'grid-snap': 'creative',
  ruler: 'creative',
  'layout-tool': 'creative',
  'animation-timeline': 'creative',
  'lottie-player': 'creative',
  'sprite-animator': 'creative',
  'motion-path': 'creative',
  transition: 'creative',

  // Productivity Domain
  todo: 'productivity',
  kanban: 'productivity',
  checklist: 'productivity',
  'project-tracker': 'productivity',
  milestone: 'productivity',
  notes: 'productivity',
  document: 'productivity',
  markdown: 'productivity',
  wiki: 'productivity',
  outline: 'productivity',
  calendar: 'productivity',
  timer: 'productivity',
  clock: 'productivity',
  pomodoro: 'productivity',
  scheduler: 'productivity',
  reminder: 'productivity',
  folder: 'productivity',
  bookmark: 'productivity',
  'tag-manager': 'productivity',
  search: 'productivity',
  archive: 'productivity',

  // Commerce Domain
  'product-card': 'commerce',
  'product-gallery': 'commerce',
  'product-detail': 'commerce',
  'product-compare': 'commerce',
  'price-display': 'commerce',
  'shopping-cart': 'commerce',
  checkout: 'commerce',
  payment: 'commerce',
  'order-summary': 'commerce',
  shipping: 'commerce',
  'customer-login': 'commerce',
  'customer-profile': 'commerce',
  'customer-dashboard': 'commerce',
  subscription: 'commerce',
  loyalty: 'commerce',
  'lead-capture': 'commerce',
  crm: 'commerce',
  invoice: 'commerce',
  'analytics-commerce': 'commerce',
  'inventory-commerce': 'commerce',

  // Social Domain
  chat: 'social',
  comments: 'social',
  messaging: 'social',
  'voice-chat': 'social',
  'video-call': 'social',
  'user-profile': 'social',
  'user-card': 'social',
  avatar: 'social',
  badge: 'social',
  presence: 'social',
  'friend-list': 'social',
  follow: 'social',
  feed: 'social',
  notification: 'social',
  reaction: 'social',
  'collaborator-list': 'social',
  'cursor-sharing': 'social',
  whiteboard: 'social',
  'co-editing': 'social',
  permission: 'social',

  // Media Domain
  'video-player': 'media',
  'video-recorder': 'media',
  webcam: 'media',
  'screen-share': 'media',
  'video-conference': 'media',
  'audio-player': 'media',
  'music-player': 'media',
  'audio-recorder': 'media',
  'voice-recorder': 'media',
  mixer: 'media',
  'stream-player': 'media',
  'stream-overlay': 'media',
  'stream-alert': 'media',
  'viewer-count': 'media',
  'obs-control': 'media',
  'image-display': 'media',
  gallery: 'media',
  slideshow: 'media',
  carousel: 'media',
  lightbox: 'media',

  // Data Domain
  'data-table': 'data',
  spreadsheet: 'data',
  'grid-view': 'data',
  'list-view': 'data',
  'card-view': 'data',
  'chart-bar': 'data',
  'chart-line': 'data',
  'chart-pie': 'data',
  'chart-area': 'data',
  'chart-scatter': 'data',
  dashboard: 'data',
  form: 'data',
  'form-input': 'data',
  'form-select': 'data',
  'form-checkbox': 'data',
  'form-file': 'data',
  'form-wizard': 'data',
  'database-browser': 'data',
  'database-bridge': 'data',
  'api-connector': 'data',
  'data-sync': 'data',
  'data-export': 'data',

  // Narrative Domain
  storybook: 'narrative',
  'story-page': 'narrative',
  'story-player': 'narrative',
  'comic-panel': 'narrative',
  'graphic-novel': 'narrative',
  'dialogue-box': 'narrative',
  'dialogue-tree': 'narrative',
  'speech-bubble': 'narrative',
  narrator: 'narrative',
  choice: 'narrative',
  'wiki-article': 'narrative',
  'wiki-link': 'narrative',
  'character-sheet': 'narrative',
  location: 'narrative',
  timeline: 'narrative',
  'text-block': 'narrative',
  chapter: 'narrative',
  quote: 'narrative',
  footnote: 'narrative',
  bibliography: 'narrative',

  // Spatial Domain
  'model-3d': 'spatial',
  'primitive-3d': 'spatial',
  mesh: 'spatial',
  material: 'spatial',
  texture: 'spatial',
  'scene-3d': 'spatial',
  skybox: 'spatial',
  'environment-3d': 'spatial',
  'lighting-3d': 'spatial',
  fog: 'spatial',
  'xr-controller': 'spatial',
  teleport: 'spatial',
  grabbable: 'spatial',
  'hand-tracking': 'spatial',
  'ar-anchor': 'spatial',
  'panel-3d': 'spatial',
  'button-3d': 'spatial',
  'media-screen-3d': 'spatial',
  portal: 'spatial',
  companion: 'spatial',

  // System Domain
  container: 'system',
  frame: 'system',
  modal: 'system',
  tooltip: 'system',
  popover: 'system',
  menu: 'system',
  navbar: 'system',
  sidebar: 'system',
  tabs: 'system',
  breadcrumb: 'system',
  counter: 'system',
  progress: 'system',
  loader: 'system',
  status: 'system',
  'badge-system': 'system',
  embed: 'system',
  iframe: 'system',
  'cross-canvas': 'system',
  webhook: 'system',
  'event-relay': 'system',
  'debug-panel': 'system',
  'signal-tester': 'system',
  performance: 'system',
  logger: 'system',

  // Retro Themes
  'retro-win98': 'system',
  'retro-macos': 'system',
  'retro-dos': 'system',
  'retro-winxp': 'system',
  'retro-myspace': 'social',
  'retro-aim': 'social',
  'retro-icq': 'social',
  'retro-geocities': 'creative',
  'retro-winamp': 'media',
  'retro-tv': 'media',
  'retro-arcade': 'game',
  'retro-vhs': 'media',
};

// =============================================================================
// CATEGORY METADATA
// =============================================================================

/**
 * Full category information for UI display
 */
export interface CategoryInfo {
  id: WidgetCategory;
  name: string;
  description: string;
  icon: string;
  color: string;
  domain: WidgetDomain;
  /** Common categories this connects to */
  commonConnections: WidgetCategory[];
  /** Keywords for search */
  keywords: string[];
}

/**
 * Get domain color for a category
 */
export function getCategoryColor(category: WidgetCategory): string {
  const domain = CATEGORY_DOMAIN_MAP[category];
  return WIDGET_DOMAINS[domain].color;
}

/**
 * Get all categories in a domain
 */
export function getCategoriesInDomain(domain: WidgetDomain): WidgetCategory[] {
  return (Object.entries(CATEGORY_DOMAIN_MAP) as [WidgetCategory, WidgetDomain][])
    .filter(([_, d]) => d === domain)
    .map(([c, _]) => c);
}

/**
 * Search categories by keyword
 */
export function searchCategories(query: string): WidgetCategory[] {
  const q = query.toLowerCase();
  return (Object.keys(CATEGORY_DOMAIN_MAP) as WidgetCategory[]).filter(
    (cat) => cat.toLowerCase().includes(q) || CATEGORY_DOMAIN_MAP[cat].includes(q)
  );
}

// =============================================================================
// COMMON CONNECTION PATTERNS
// =============================================================================

/**
 * Defines common slot connection patterns between categories.
 * Used for suggestions and UI organization.
 */
export const COMMON_CONNECTIONS: Partial<Record<WidgetCategory, WidgetCategory[]>> = {
  // Game connections
  character: ['stats', 'inventory', 'ai-brain', 'player-controller', 'model-3d', 'drawing'],
  creature: ['ai-brain', 'stats', 'pathfinding', 'model-3d'],
  'ai-brain': ['stats', 'pathfinding', 'character', 'creature'],
  inventory: ['item', 'stats', 'character', 'shop'],
  stats: ['character', 'creature', 'health-system', 'progression'],
  quest: ['dialogue', 'character', 'stats', 'progression'],
  shop: ['inventory', 'item', 'stats'],
  'combat-system': ['weapon', 'stats', 'damage', 'skill'],

  // Creative connections
  'image-editor': ['filter', 'layer-manager', 'color-picker', 'mask'],
  drawing: ['brush', 'color-picker', 'layer-manager'],
  'color-picker': ['palette', 'gradient', 'theme'],
  'text-editor': ['typography', 'rich-text', 'text-effects'],

  // Productivity connections
  todo: ['calendar', 'reminder', 'tag-manager'],
  kanban: ['todo', 'project-tracker', 'tag-manager'],
  notes: ['folder', 'tag-manager', 'wiki'],
  calendar: ['reminder', 'scheduler', 'todo'],

  // Commerce connections
  'product-card': ['product-gallery', 'shopping-cart', 'price-display'],
  'shopping-cart': ['checkout', 'product-card', 'customer-profile'],
  checkout: ['payment', 'shipping', 'order-summary'],

  // Social connections
  chat: ['presence', 'user-card', 'notification'],
  'user-profile': ['avatar', 'badge', 'feed'],
  feed: ['notification', 'reaction', 'comments'],

  // Media connections
  'video-player': ['stream-overlay', 'audio-player'],
  'music-player': ['audio-player', 'gallery'],
  webcam: ['video-conference', 'stream-overlay'],

  // Data connections
  'data-table': ['chart-bar', 'chart-line', 'data-export'],
  form: ['form-input', 'form-select', 'form-wizard'],
  dashboard: ['chart-bar', 'chart-line', 'chart-pie', 'data-table'],

  // Narrative connections
  storybook: ['story-page', 'dialogue-box', 'choice'],
  'dialogue-tree': ['dialogue-box', 'choice', 'character'],
  'character-sheet': ['stats', 'wiki-article', 'location'],

  // Spatial connections
  'model-3d': ['material', 'texture', 'lighting-3d'],
  'scene-3d': ['skybox', 'lighting-3d', 'environment-3d'],
  teleport: ['xr-controller', 'scene-3d'],
};

// =============================================================================
// CATEGORY ICONS (Lucide icon names)
// =============================================================================

export const CATEGORY_ICONS: Partial<Record<WidgetCategory, string>> = {
  // Game
  character: 'user',
  creature: 'bug',
  vehicle: 'car',
  prop: 'box',
  item: 'gem',
  'ai-brain': 'brain',
  inventory: 'backpack',
  stats: 'bar-chart',
  quest: 'map',
  'combat-system': 'swords',
  spawner: 'plus-circle',
  terrain: 'mountain',
  'weather-game': 'cloud',
  particle: 'sparkles',

  // Creative
  drawing: 'pencil',
  'shape-tool': 'shapes',
  'vector-editor': 'pen-tool',
  'image-editor': 'image',
  'color-picker': 'palette',
  gradient: 'blend',
  'text-editor': 'type',
  'animation-timeline': 'film',
  'lottie-player': 'play',

  // Productivity
  todo: 'check-square',
  kanban: 'columns',
  notes: 'file-text',
  calendar: 'calendar',
  timer: 'timer',
  clock: 'clock',
  bookmark: 'bookmark',
  folder: 'folder',

  // Commerce
  'product-card': 'shopping-bag',
  'shopping-cart': 'shopping-cart',
  checkout: 'credit-card',
  'customer-profile': 'user',

  // Social
  chat: 'message-circle',
  comments: 'message-square',
  'user-profile': 'user',
  presence: 'radio',
  notification: 'bell',
  feed: 'activity',

  // Media
  'video-player': 'play-circle',
  'audio-player': 'music',
  webcam: 'video',
  gallery: 'grid',
  slideshow: 'presentation',

  // Data
  'data-table': 'table',
  'chart-bar': 'bar-chart-2',
  'chart-line': 'trending-up',
  'chart-pie': 'pie-chart',
  form: 'clipboard',
  dashboard: 'layout-dashboard',
  'database-bridge': 'database',

  // Narrative
  storybook: 'book-open',
  'dialogue-box': 'message-circle',
  'dialogue-tree': 'git-branch',
  'character-sheet': 'scroll',
  wiki: 'library',
  timeline: 'git-commit',

  // Spatial
  'model-3d': 'box',
  'scene-3d': 'layers',
  teleport: 'navigation',
  'xr-controller': 'hand',
  companion: 'smile',

  // System
  container: 'square',
  menu: 'menu',
  modal: 'maximize-2',
  loader: 'loader',
  'event-relay': 'git-branch',
  'debug-panel': 'bug',
};

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Get display name for a category (converts kebab-case to Title Case)
 */
export function getCategoryDisplayName(category: WidgetCategory): string {
  return category
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Get icon for a category
 */
export function getCategoryIcon(category: WidgetCategory): string {
  return CATEGORY_ICONS[category] || 'puzzle';
}

/**
 * Get suggested categories for a slot based on type
 */
export function getSuggestedCategoriesForType(slotType: string): WidgetCategory[] {
  // Map slot types to relevant categories
  const typeMap: Record<string, WidgetCategory[]> = {
    image: ['image-display', 'gallery', 'image-editor', 'drawing'],
    video: ['video-player', 'webcam', 'stream-player'],
    audio: ['audio-player', 'music-player', 'voice-recorder'],
    text: ['text-editor', 'rich-text', 'notes'],
    number: ['counter', 'stats', 'progress', 'timer'],
    boolean: ['form-checkbox', 'status'],
    point2d: ['character', 'prop', 'particle'],
    point3d: ['model-3d', 'scene-3d'],
    color: ['color-picker', 'palette', 'gradient'],
    widget_ref: [], // Any widget
    event: ['event-relay', 'notification', 'trigger-zone'],
    trigger: ['event-relay', 'timer', 'trigger-zone'],
  };

  return typeMap[slotType] || [];
}

/**
 * Group categories by domain for UI display
 */
export function getCategoriesGroupedByDomain(): Record<WidgetDomain, WidgetCategory[]> {
  const grouped: Record<WidgetDomain, WidgetCategory[]> = {
    game: [],
    creative: [],
    productivity: [],
    commerce: [],
    social: [],
    media: [],
    data: [],
    narrative: [],
    spatial: [],
    system: [],
  };

  (Object.entries(CATEGORY_DOMAIN_MAP) as [WidgetCategory, WidgetDomain][]).forEach(
    ([category, domain]) => {
      grouped[domain].push(category);
    }
  );

  return grouped;
}

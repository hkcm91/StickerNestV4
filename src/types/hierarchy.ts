/**
 * StickerNest v4 - Unified Hierarchy System
 *
 * This module defines the "Lego snap" architecture where:
 * - Hierarchy = Pipeline View (same data, different visualization)
 * - Widgets declare SLOTS (typed connection points)
 * - Widgets belong to CATEGORIES (for discoverability)
 * - Everything in a scene is a NODE in the hierarchy
 *
 * Core Principle: The hierarchy IS the data flow graph.
 * Parent-child relationships define both spatial and data relationships.
 *
 * Slot System Key Principles:
 * - Slot IDs are STABLE identifiers that never change between versions
 * - Slot names are display strings that can change freely
 * - Migrations define how to transform connections between widget versions
 *
 * @module hierarchy
 * @version 4.1.0
 */

import type { VersionMigrationMap } from './slotMigration';

// =============================================================================
// PART 1: CORE ENGINE vs WIDGET BOUNDARY
// =============================================================================

/**
 * CORE ENGINE RESPONSIBILITIES
 * These are built-in, not swappable. Widgets depend on these existing.
 *
 * The Core provides:
 * 1. Scene Graph - Hierarchical node management
 * 2. Transform System - Position, rotation, scale inheritance
 * 3. Slot System - Typed connection points between nodes
 * 4. Event Bus - Message passing infrastructure
 * 5. Persistence - Save/load scene state
 * 6. Input System - Mouse, touch, keyboard, gamepad abstraction
 * 7. Rendering Pipeline - 2D canvas, 3D WebGL, hybrid
 * 8. Asset System - Loading, caching, CDN
 * 9. Time System - Delta time, pause, timescale
 * 10. Debug System - Logging, inspector, profiling
 */
export interface CoreEngine {
  /** Scene graph management */
  sceneGraph: SceneGraph;
  /** Transform hierarchy calculations */
  transformSystem: TransformSystem;
  /** Slot-based connections between nodes */
  slotSystem: SlotSystem;
  /** Event messaging */
  eventBus: EventBus;
  /** State persistence */
  persistence: PersistenceSystem;
  /** Unified input handling */
  input: InputSystem;
  /** Time management */
  time: TimeSystem;
}

// =============================================================================
// PART 2: WIDGET CATEGORIES (The "Lego Bins")
// =============================================================================

/**
 * Widget categories for discoverability and filtering.
 * When a user selects a slot, we show compatible widgets from relevant categories.
 *
 * Categories answer: "What KIND of thing is this widget?"
 * (Different from WidgetRole which answers "What does it DO in this specific context?")
 */
export type WidgetCategory =
  // Entity Categories (Things that exist in the world)
  | 'character'        // Players, NPCs, enemies, pets
  | 'creature'         // Animals, monsters, beings
  | 'vehicle'          // Cars, ships, mounts
  | 'prop'             // Interactive objects (chests, doors, switches)
  | 'item'             // Pickups, consumables, equipment
  | 'environment'      // Trees, rocks, buildings (usually static)

  // Behavior Categories (Things that add logic)
  | 'ai'               // AI brains, behavior trees, state machines
  | 'controller'       // Input handlers, player controllers
  | 'trigger'          // Collision zones, proximity sensors
  | 'spawner'          // Entity spawners, wave managers
  | 'timer'            // Countdown, stopwatch, scheduler

  // Data Categories (Things that store/provide data)
  | 'inventory'        // Item containers, equipment slots
  | 'stats'            // Health, mana, attributes
  | 'progression'      // Levels, XP, skill trees
  | 'save-data'        // Save game state
  | 'database'         // External data source bridges
  | 'config'           // Game settings, difficulty

  // Visual Categories (Things that render)
  | 'sprite'           // 2D images, sprite sheets
  | 'model'            // 3D models, skeletal meshes
  | 'particle'         // Particle systems, VFX
  | 'ui-element'       // HUD, menus, buttons
  | 'text-display'     // Labels, dialogue boxes
  | 'camera'           // Viewpoints, cinematic cameras

  // Audio Categories
  | 'music'            // Background music, playlists
  | 'sound'            // Sound effects, spatial audio
  | 'voice'            // Dialogue, announcer

  // World Categories (Scene-level systems)
  | 'lighting'         // Light sources, global illumination
  | 'weather'          // Rain, snow, fog, day/night
  | 'terrain'          // Ground, heightmaps, tile maps
  | 'physics'          // Gravity, colliders, rigid bodies
  | 'navigation'       // Pathfinding, nav meshes

  // Meta Categories (System-level)
  | 'scene-manager'    // Scene transitions, loading
  | 'event-relay'      // Event forwarding, broadcasting
  | 'debug'            // Debug displays, inspectors
  | 'tool';            // Editor tools (not runtime)

/**
 * Category metadata for UI display
 */
export interface CategoryInfo {
  id: WidgetCategory;
  name: string;
  description: string;
  icon: string;
  color: string;
  /** Categories this typically connects TO */
  commonConnections: WidgetCategory[];
}

/**
 * Built-in category definitions
 */
export const WIDGET_CATEGORIES: Record<WidgetCategory, CategoryInfo> = {
  // Entity Categories
  character: {
    id: 'character',
    name: 'Character',
    description: 'Players, NPCs, enemies, and other characters',
    icon: 'user',
    color: '#3B82F6',
    commonConnections: ['ai', 'stats', 'inventory', 'sprite', 'model', 'controller'],
  },
  creature: {
    id: 'creature',
    name: 'Creature',
    description: 'Animals, monsters, and other beings',
    icon: 'bug',
    color: '#10B981',
    commonConnections: ['ai', 'stats', 'sprite', 'model', 'sound'],
  },
  vehicle: {
    id: 'vehicle',
    name: 'Vehicle',
    description: 'Cars, ships, mounts, and transportation',
    icon: 'car',
    color: '#F59E0B',
    commonConnections: ['controller', 'physics', 'model', 'sound'],
  },
  prop: {
    id: 'prop',
    name: 'Prop',
    description: 'Interactive objects like chests, doors, switches',
    icon: 'box',
    color: '#8B5CF6',
    commonConnections: ['trigger', 'inventory', 'sprite', 'model', 'sound'],
  },
  item: {
    id: 'item',
    name: 'Item',
    description: 'Pickups, consumables, equipment',
    icon: 'gem',
    color: '#EC4899',
    commonConnections: ['stats', 'sprite', 'sound'],
  },
  environment: {
    id: 'environment',
    name: 'Environment',
    description: 'Trees, rocks, buildings, and scenery',
    icon: 'tree',
    color: '#22C55E',
    commonConnections: ['sprite', 'model', 'physics'],
  },

  // Behavior Categories
  ai: {
    id: 'ai',
    name: 'AI / Behavior',
    description: 'AI brains, behavior trees, state machines',
    icon: 'brain',
    color: '#A855F7',
    commonConnections: ['character', 'creature', 'stats', 'navigation'],
  },
  controller: {
    id: 'controller',
    name: 'Controller',
    description: 'Input handlers, player control logic',
    icon: 'gamepad',
    color: '#6366F1',
    commonConnections: ['character', 'vehicle', 'camera'],
  },
  trigger: {
    id: 'trigger',
    name: 'Trigger',
    description: 'Collision zones, proximity sensors, events',
    icon: 'zap',
    color: '#EF4444',
    commonConnections: ['character', 'prop', 'spawner', 'event-relay'],
  },
  spawner: {
    id: 'spawner',
    name: 'Spawner',
    description: 'Entity spawners, wave managers',
    icon: 'plus-circle',
    color: '#F97316',
    commonConnections: ['character', 'creature', 'item', 'timer'],
  },
  timer: {
    id: 'timer',
    name: 'Timer',
    description: 'Countdown, stopwatch, scheduler',
    icon: 'clock',
    color: '#06B6D4',
    commonConnections: ['spawner', 'trigger', 'event-relay'],
  },

  // Data Categories
  inventory: {
    id: 'inventory',
    name: 'Inventory',
    description: 'Item containers, equipment slots',
    icon: 'backpack',
    color: '#84CC16',
    commonConnections: ['character', 'item', 'ui-element', 'save-data'],
  },
  stats: {
    id: 'stats',
    name: 'Stats',
    description: 'Health, mana, attributes, and numbers',
    icon: 'bar-chart',
    color: '#14B8A6',
    commonConnections: ['character', 'creature', 'item', 'ui-element', 'progression'],
  },
  progression: {
    id: 'progression',
    name: 'Progression',
    description: 'Levels, XP, skill trees, unlocks',
    icon: 'trending-up',
    color: '#F59E0B',
    commonConnections: ['stats', 'save-data', 'ui-element'],
  },
  'save-data': {
    id: 'save-data',
    name: 'Save Data',
    description: 'Save game state, persistence',
    icon: 'save',
    color: '#64748B',
    commonConnections: ['inventory', 'stats', 'progression', 'database'],
  },
  database: {
    id: 'database',
    name: 'Database',
    description: 'External data source bridges (Supabase, APIs)',
    icon: 'database',
    color: '#0EA5E9',
    commonConnections: ['save-data', 'config', 'inventory'],
  },
  config: {
    id: 'config',
    name: 'Config',
    description: 'Game settings, difficulty, options',
    icon: 'settings',
    color: '#78716C',
    commonConnections: ['save-data', 'ui-element'],
  },

  // Visual Categories
  sprite: {
    id: 'sprite',
    name: 'Sprite',
    description: '2D images, sprite sheets, animations',
    icon: 'image',
    color: '#3B82F6',
    commonConnections: ['character', 'creature', 'item', 'prop', 'environment'],
  },
  model: {
    id: 'model',
    name: '3D Model',
    description: '3D models, skeletal meshes',
    icon: 'box',
    color: '#8B5CF6',
    commonConnections: ['character', 'creature', 'vehicle', 'prop', 'environment'],
  },
  particle: {
    id: 'particle',
    name: 'Particle',
    description: 'Particle systems, VFX, effects',
    icon: 'sparkles',
    color: '#F472B6',
    commonConnections: ['character', 'item', 'weather', 'trigger'],
  },
  'ui-element': {
    id: 'ui-element',
    name: 'UI Element',
    description: 'HUD, menus, buttons, panels',
    icon: 'layout',
    color: '#6366F1',
    commonConnections: ['stats', 'inventory', 'progression', 'config'],
  },
  'text-display': {
    id: 'text-display',
    name: 'Text Display',
    description: 'Labels, dialogue boxes, subtitles',
    icon: 'type',
    color: '#A1A1AA',
    commonConnections: ['character', 'ui-element', 'trigger'],
  },
  camera: {
    id: 'camera',
    name: 'Camera',
    description: 'Viewpoints, cinematic cameras',
    icon: 'video',
    color: '#1E293B',
    commonConnections: ['character', 'controller', 'trigger'],
  },

  // Audio Categories
  music: {
    id: 'music',
    name: 'Music',
    description: 'Background music, playlists, ambience',
    icon: 'music',
    color: '#7C3AED',
    commonConnections: ['scene-manager', 'trigger', 'weather'],
  },
  sound: {
    id: 'sound',
    name: 'Sound',
    description: 'Sound effects, spatial audio',
    icon: 'volume-2',
    color: '#2DD4BF',
    commonConnections: ['character', 'prop', 'trigger', 'item'],
  },
  voice: {
    id: 'voice',
    name: 'Voice',
    description: 'Dialogue, announcer, speech',
    icon: 'mic',
    color: '#FB923C',
    commonConnections: ['character', 'text-display', 'trigger'],
  },

  // World Categories
  lighting: {
    id: 'lighting',
    name: 'Lighting',
    description: 'Light sources, shadows, global illumination',
    icon: 'sun',
    color: '#FBBF24',
    commonConnections: ['weather', 'environment', 'timer'],
  },
  weather: {
    id: 'weather',
    name: 'Weather',
    description: 'Rain, snow, fog, day/night cycle',
    icon: 'cloud',
    color: '#94A3B8',
    commonConnections: ['lighting', 'particle', 'timer', 'music'],
  },
  terrain: {
    id: 'terrain',
    name: 'Terrain',
    description: 'Ground, heightmaps, tile maps',
    icon: 'map',
    color: '#65A30D',
    commonConnections: ['environment', 'navigation', 'physics'],
  },
  physics: {
    id: 'physics',
    name: 'Physics',
    description: 'Gravity, colliders, rigid bodies',
    icon: 'activity',
    color: '#DC2626',
    commonConnections: ['character', 'vehicle', 'prop', 'terrain'],
  },
  navigation: {
    id: 'navigation',
    name: 'Navigation',
    description: 'Pathfinding, nav meshes, waypoints',
    icon: 'navigation',
    color: '#0D9488',
    commonConnections: ['ai', 'terrain', 'character'],
  },

  // Meta Categories
  'scene-manager': {
    id: 'scene-manager',
    name: 'Scene Manager',
    description: 'Scene transitions, loading screens',
    icon: 'layers',
    color: '#475569',
    commonConnections: ['trigger', 'save-data', 'music'],
  },
  'event-relay': {
    id: 'event-relay',
    name: 'Event Relay',
    description: 'Event forwarding, broadcasting, logic gates',
    icon: 'git-branch',
    color: '#0EA5E9',
    commonConnections: ['trigger', 'timer', 'spawner'],
  },
  debug: {
    id: 'debug',
    name: 'Debug',
    description: 'Debug displays, inspectors, tools',
    icon: 'bug',
    color: '#EF4444',
    commonConnections: ['stats', 'character', 'config'],
  },
  tool: {
    id: 'tool',
    name: 'Tool',
    description: 'Editor-only tools (not used at runtime)',
    icon: 'wrench',
    color: '#71717A',
    commonConnections: [],
  },
};

// =============================================================================
// PART 3: SLOT SYSTEM (The "Lego Connectors")
// =============================================================================

/**
 * Slot direction - whether this is an input or output
 */
export type SlotDirection = 'input' | 'output';

/**
 * Slot cardinality - how many connections allowed
 */
export type SlotCardinality =
  | 'single'    // Exactly one connection (like "parent")
  | 'optional'  // Zero or one connection
  | 'multiple'; // Zero to many connections

/**
 * A Slot is a typed connection point on a widget.
 * Slots are the "Lego pegs" that allow widgets to snap together.
 *
 * IMPORTANT: Slot IDs vs Names
 * - `id` is a STABLE identifier that NEVER changes between versions
 * - `name` is a display string that CAN change freely
 * - Connections reference slots by ID, so IDs must remain stable
 * - Use migrations to handle ID changes when absolutely necessary
 *
 * Example slots on a Character widget:
 * - input "visual" (sprite | model) - what this character looks like
 * - input "ai" (ai) - how this character behaves
 * - input "stats" (stats) - this character's attributes
 * - output "position" (point2d) - where this character is
 * - output "events" (event) - what this character does (attacked, died, etc.)
 */
export interface SlotDefinition {
  /**
   * Stable unique identifier within this widget.
   * NEVER change this value after initial release - it would break existing connections.
   * Use `slotRenames` in migrations if you absolutely must change an ID.
   * @example 'visual', 'dataInput', 'triggerOut'
   */
  id: string;

  /**
   * Human-readable display name.
   * This CAN change between versions without breaking connections.
   * @example 'Visual Appearance', 'Data Input', 'Trigger Output'
   */
  name: string;

  /** Description for tooltips */
  description?: string;

  /** Input or output */
  direction: SlotDirection;

  /** Data type this slot accepts/produces */
  type: string; // References portTypes.ts types

  /** How many connections allowed */
  cardinality: SlotCardinality;

  /** Widget categories that commonly fill this slot */
  suggestedCategories?: WidgetCategory[];

  /** Default value if no connection (for optional inputs) */
  defaultValue?: unknown;

  /** Whether this slot is required for the widget to function */
  required?: boolean;

  /** Group for UI organization (e.g., "Visual", "Data", "Events") */
  group?: string;

  /** Order within group for UI display */
  order?: number;
}

/**
 * A slot connection between two nodes
 */
export interface SlotConnection {
  id: string;

  /** Source node and slot */
  from: {
    nodeId: string;
    slotId: string;
  };

  /** Target node and slot */
  to: {
    nodeId: string;
    slotId: string;
  };

  /** Whether this connection is currently active */
  enabled: boolean;

  /** Optional label for the connection */
  label?: string;

  /** Visual routing hints for the connection line */
  routing?: {
    waypoints?: Array<{ x: number; y: number }>;
    color?: string;
    style?: 'solid' | 'dashed' | 'dotted';
  };

  // === V5 Cross-Canvas Extensions ===

  /**
   * Cross-canvas routing information.
   * When a connection spans multiple canvases, this describes the path.
   */
  crossCanvas?: CrossCanvasRoute;
}

/**
 * V5 Cross-Canvas Route
 *
 * Describes how a connection traverses canvas boundaries.
 * Used when widgets in different nested canvases need to communicate.
 *
 * Example: A widget in "bedroom-canvas" connects to a widget in "kitchen-canvas",
 * both nested inside "dollhouse-canvas". The route would be:
 * - fromCanvasPath: ['root', 'dollhouse', 'bedroom']
 * - toCanvasPath: ['root', 'dollhouse', 'kitchen']
 * - commonAncestor: 'dollhouse'
 */
export interface CrossCanvasRoute {
  /** Full canvas path from root to source widget's canvas */
  fromCanvasPath: string[];
  /** Full canvas path from root to target widget's canvas */
  toCanvasPath: string[];
  /** Common ancestor canvas ID (where the paths diverge) */
  commonAncestorId: string;
  /** Whether this is a same-canvas connection (no boundary crossing) */
  isSameCanvas: boolean;
  /** Number of canvas boundaries crossed */
  boundariesCrossed: number;
}

/**
 * V5 DataSource - Platform-mediated cross-user data
 *
 * A DataSource represents data that can be shared across users and canvases.
 * Unlike direct connections, DataSources are published and subscribed to
 * through the platform, enabling cross-user collaboration.
 */
export interface DataSource {
  id: string;
  /** Human-readable name */
  name: string;
  /** Data type */
  type: string;
  /** Owner canvas ID */
  sourceCanvasId: string;
  /** Owner user ID */
  sourceUserId: string;
  /** Whether this is publicly accessible */
  isPublic: boolean;
  /** Current value */
  value: unknown;
  /** Last updated timestamp */
  updatedAt: string;
  /** Schema for validation */
  schema?: {
    type: string;
    properties?: Record<string, unknown>;
  };
}

/**
 * V5 Published Canvas Output
 *
 * When a canvas publishes an output, it becomes available for other
 * canvases and users to subscribe to via DataSource.
 */
export interface PublishedOutput {
  /** Unique identifier */
  id: string;
  /** Canvas that owns this output */
  canvasId: string;
  /** Slot ID being published */
  slotId: string;
  /** Published name (can differ from slot name) */
  name: string;
  /** Data type */
  type: string;
  /** Visibility */
  visibility: 'private' | 'canvas' | 'user' | 'public';
  /** Current value */
  currentValue: unknown;
  /** Subscribers (canvas IDs) */
  subscribers: string[];
}

// =============================================================================
// PART 3.5: CANVAS IMPLICIT PORTS (V5 - Canvas as Node)
// =============================================================================

/**
 * Canvas implicit input ports.
 * Widgets can connect their outputs to these to modify canvas state.
 *
 * Example: A "BackgroundController" widget's color output connects to
 * the canvas's background input to change the canvas background.
 */
export interface CanvasImplicitInputs {
  /** Background color/image - widgets can change the canvas background */
  background: {
    slotId: 'canvas:background';
    type: 'color | image | gradient';
    currentValue: string;
    /** Connection from widget output, if any */
    connectedFrom?: SlotRef;
  };
  /** Theme - widgets can switch canvas theme */
  theme: {
    slotId: 'canvas:theme';
    type: 'theme';
    currentValue: 'light' | 'dark' | 'system' | 'custom';
    connectedFrom?: SlotRef;
  };
  /** Zoom level - widgets can control zoom */
  zoom: {
    slotId: 'canvas:zoom';
    type: 'number';
    currentValue: number;
    connectedFrom?: SlotRef;
  };
  /** Pan position - widgets can control viewport position */
  pan: {
    slotId: 'canvas:pan';
    type: 'point2d';
    currentValue: { x: number; y: number };
    connectedFrom?: SlotRef;
  };
}

/**
 * Canvas implicit output ports.
 * Widgets can connect these to their inputs to read canvas state.
 *
 * Example: A "ViewportIndicator" widget reads the canvas viewport output
 * to display where the user is looking.
 */
export interface CanvasImplicitOutputs {
  /** Current viewport bounds in world coordinates */
  viewport: {
    slotId: 'canvas:viewport';
    type: 'rect';
    currentValue: { x: number; y: number; width: number; height: number };
  };
  /** Current pointer position in canvas coordinates */
  pointer: {
    slotId: 'canvas:pointer';
    type: 'point2d';
    currentValue: { x: number; y: number };
  };
  /** Time since canvas was entered */
  time: {
    slotId: 'canvas:time';
    type: 'number';
    currentValue: number;
  };
  /** Canvas dimensions */
  size: {
    slotId: 'canvas:size';
    type: 'size2d';
    currentValue: { width: number; height: number };
  };
}

/**
 * Reference to a specific slot on a node (used in canvas implicit ports)
 */
export interface SlotRef {
  nodeId: string;
  slotId: string;
}

// =============================================================================
// PART 4: HIERARCHY NODE (Unified Scene Object)
// =============================================================================

/**
 * Node type enumeration
 */
export type HierarchyNodeType =
  | 'root'        // Scene root (one per scene)
  | 'group'       // Organizational folder
  | 'widget'      // Widget instance
  | 'entity'      // Canvas entity (shape, text, image)
  | 'prefab'      // Prefab instance (reference to template)
  | 'comment'     // Comment/annotation node
  | 'canvas';     // Nestable canvas (V5 - canvas is a node)

/**
 * A HierarchyNode is anything that can exist in the scene tree.
 * This unifies GameObjects, Widgets, Canvas Entities, and Groups
 * into a single type.
 *
 * Key insight: The hierarchy IS the pipeline graph.
 * - Parent-child = spatial containment + default data flow
 * - Slot connections = explicit data flow overrides
 */
export interface HierarchyNode {
  // === Identity ===
  id: string;
  type: HierarchyNodeType;
  name: string;

  // === Hierarchy ===
  parentId: string | null;
  childIds: string[];
  /** Order among siblings (for display) */
  siblingIndex: number;

  // === Transform (for spatial nodes) ===
  transform?: {
    position: { x: number; y: number; z?: number };
    rotation: { x?: number; y?: number; z: number }; // z is 2D rotation
    scale: { x: number; y: number; z?: number };
  };
  /** Whether transform inherits from parent */
  inheritTransform: boolean;

  // === Widget-specific (when type === 'widget') ===
  widget?: {
    /** Widget definition ID (from manifest) */
    definitionId: string;
    /** Widget categories (from manifest) */
    categories: WidgetCategory[];
    /** Slot definitions (from manifest) */
    slots: SlotDefinition[];
    /** Current slot connections */
    connections: SlotConnection[];
    /** Widget internal state */
    state: Record<string, unknown>;
    /** Widget size */
    size: { width: number; height: number };
  };

  // === Entity-specific (when type === 'entity') ===
  entity?: {
    entityType: 'vector' | 'text' | 'image' | 'object3d';
    // Entity-specific data stored here
    data: Record<string, unknown>;
  };

  // === Prefab-specific (when type === 'prefab') ===
  prefab?: {
    /** ID of the prefab template */
    templateId: string;
    /** Overrides from the template */
    overrides: Record<string, unknown>;
  };

  // === Canvas-specific (when type === 'canvas') ===
  /**
   * Canvas node properties (V5 - Canvas as Node)
   *
   * A canvas is a nestable container that can hold widgets and other canvases.
   * Unlike the root node, canvas nodes can be nested inside other canvases,
   * enabling compositions like "room in a dollhouse" or "page in a book".
   *
   * Canvas nodes have implicit ports that widgets can connect to:
   * - Inputs: background, theme, zoom (widgets can modify canvas state)
   * - Outputs: viewport, pointer, time (widgets can read canvas state)
   */
  canvas?: {
    /** Canvas display name */
    name: string;
    /** Canvas dimensions */
    size: { width: number; height: number };
    /** Current viewport state */
    viewport: {
      /** Pan offset */
      pan: { x: number; y: number };
      /** Zoom level (1 = 100%) */
      zoom: number;
      /** Viewport bounds in world coordinates */
      bounds?: { x: number; y: number; width: number; height: number };
    };
    /** Background configuration */
    background: {
      type: 'color' | 'gradient' | 'image' | 'video' | 'transparent';
      value: string;
      /** Optional blur for image/video backgrounds */
      blur?: number;
    };
    /** Theme configuration */
    theme: {
      /** Color scheme */
      colorScheme: 'light' | 'dark' | 'system' | 'custom';
      /** Primary accent color */
      accentColor?: string;
      /** Custom theme overrides */
      custom?: Record<string, string>;
    };
    /** Grid configuration */
    grid?: {
      enabled: boolean;
      type: 'lines' | 'dots' | 'none';
      size: number;
      snap: boolean;
    };
    /** Canvas-level settings */
    settings: {
      /** Whether widgets can escape canvas bounds */
      constrainChildren: boolean;
      /** Whether this canvas is publicly viewable */
      isPublic: boolean;
      /** Navigation behavior when entering this canvas */
      enterBehavior: 'zoom' | 'replace' | 'overlay';
      /** Whether to show minimap */
      showMinimap: boolean;
    };
    /** Implicit input slots (widgets can modify these) */
    implicitInputs: CanvasImplicitInputs;
    /** Implicit output slots (widgets can read these) */
    implicitOutputs: CanvasImplicitOutputs;
  };

  // === Display State ===
  visible: boolean;
  locked: boolean;
  /** Collapsed in hierarchy view */
  collapsed?: boolean;
  /** Color tag for organization */
  colorTag?: string;

  // === Layer/Rendering ===
  layer: number;
  zIndex: number;
  opacity: number;
  blendMode?: string;

  // === Metadata ===
  tags: string[];
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Scene physics configuration.
 * Full configuration for per-scene physics with opt-in behavior.
 */
export interface ScenePhysicsSettings {
  /**
   * Whether physics simulation is enabled for this scene.
   * When false, physics step() is skipped entirely (no CPU cost).
   * @default false
   */
  enabled: boolean;

  /**
   * Whether to auto-enable physics when a physics widget is added.
   * If true, adding a widget with capabilities.physics = true will
   * automatically set enabled = true.
   * @default true
   */
  autoEnable: boolean;

  /**
   * Gravity vector applied to all dynamic bodies.
   * @default { x: 0, y: 980 } (downward gravity)
   */
  gravity: { x: number; y: number };

  /**
   * World bounds for physics simulation.
   * Bodies exiting these bounds can be optionally destroyed or wrapped.
   * If undefined, world is unbounded.
   */
  worldBounds?: {
    width: number;
    height: number;
  };

  /**
   * What happens when a body exits world bounds.
   * - 'none': Nothing, body continues outside bounds
   * - 'destroy': Remove the body from simulation
   * - 'wrap': Wrap to opposite side
   * - 'bounce': Bounce off world bounds
   * @default 'none'
   */
  boundsAction?: 'none' | 'destroy' | 'wrap' | 'bounce';
}

/**
 * Default scene physics settings.
 * Physics is OFF by default but will auto-enable when needed.
 */
export const DEFAULT_SCENE_PHYSICS_SETTINGS: ScenePhysicsSettings = {
  enabled: false,
  autoEnable: true,
  gravity: { x: 0, y: 980 },
  boundsAction: 'none',
};

/**
 * Scene root node - the top of the hierarchy
 */
export interface SceneRootNode extends HierarchyNode {
  type: 'root';
  scene: {
    /** Scene display name */
    name: string;
    /** Scene dimensions */
    size: { width: number; height: number };
    /** Background configuration */
    background?: {
      type: 'color' | 'gradient' | 'image' | 'video';
      value: string;
    };
    /** Global scene settings */
    settings: {
      /**
       * Physics configuration for this scene.
       * Supports full ScenePhysicsSettings or legacy { gravity: { x, y } } format.
       * @see ScenePhysicsSettings for full options
       */
      physics?: ScenePhysicsSettings | { gravity: { x: number; y: number } };
      audio?: { masterVolume: number };
      rendering?: { pixelRatio: number; antialias: boolean };
    };
  };
}

// =============================================================================
// PART 5: SCENE GRAPH (Core System Interface)
// =============================================================================

/**
 * The SceneGraph manages the hierarchy of nodes.
 * This is CORE ENGINE functionality, not a widget.
 */
export interface SceneGraph {
  // === Node Management ===
  getNode(id: string): HierarchyNode | undefined;
  getRoot(): SceneRootNode;
  getAllNodes(): HierarchyNode[];
  getNodesByType(type: HierarchyNodeType): HierarchyNode[];
  getNodesByCategory(category: WidgetCategory): HierarchyNode[];
  getNodesByTag(tag: string): HierarchyNode[];

  // === Hierarchy Operations ===
  addNode(node: HierarchyNode, parentId?: string): void;
  removeNode(id: string, options?: { cascade?: boolean }): void;
  moveNode(id: string, newParentId: string | null, siblingIndex?: number): void;
  duplicateNode(id: string, deep?: boolean): HierarchyNode;

  // === Hierarchy Queries ===
  getParent(id: string): HierarchyNode | null;
  getChildren(id: string): HierarchyNode[];
  getAncestors(id: string): HierarchyNode[];
  getDescendants(id: string): HierarchyNode[];
  getSiblings(id: string): HierarchyNode[];
  getDepth(id: string): number;

  // === Connection Management ===
  connect(fromNodeId: string, fromSlotId: string, toNodeId: string, toSlotId: string): SlotConnection;
  disconnect(connectionId: string): void;
  getConnectionsFrom(nodeId: string, slotId?: string): SlotConnection[];
  getConnectionsTo(nodeId: string, slotId?: string): SlotConnection[];
  getCompatibleSlots(nodeId: string, slotId: string): Array<{ nodeId: string; slotId: string }>;

  // === Transform Operations ===
  getWorldTransform(id: string): HierarchyNode['transform'];
  getLocalTransform(id: string): HierarchyNode['transform'];
  setLocalTransform(id: string, transform: Partial<HierarchyNode['transform']>): void;
  setWorldTransform(id: string, transform: Partial<HierarchyNode['transform']>): void;

  // === Events ===
  onNodeAdded(callback: (node: HierarchyNode) => void): () => void;
  onNodeRemoved(callback: (node: HierarchyNode) => void): () => void;
  onNodeUpdated(callback: (node: HierarchyNode, changes: Partial<HierarchyNode>) => void): () => void;
  onConnectionAdded(callback: (connection: SlotConnection) => void): () => void;
  onConnectionRemoved(callback: (connection: SlotConnection) => void): () => void;
}

// =============================================================================
// PART 6: WIDGET MANIFEST V4 (Enhanced with Slots & Categories)
// =============================================================================

/**
 * Enhanced widget manifest with slot and category declarations
 */
export interface WidgetManifestV4 {
  // === Identity ===
  id: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  license?: string;

  // === Classification ===
  /** Primary category for this widget */
  category: WidgetCategory;
  /** Additional categories (for multi-purpose widgets) */
  additionalCategories?: WidgetCategory[];
  /** Tags for search */
  tags?: string[];

  // === Capabilities ===
  kind: '2d' | '3d' | 'audio' | 'video' | 'hybrid' | 'logic';
  capabilities: {
    draggable: boolean;
    resizable: boolean;
    rotatable?: boolean;
    /** Can contain child nodes */
    container?: boolean;
    /** Supports 3D rendering */
    supports3d?: boolean;
    /** Supports audio */
    supportsAudio?: boolean;
    /** Runs in iframe sandbox */
    sandboxed?: boolean;
  };

  // === Slots (The Lego Connectors) ===
  slots: SlotDefinition[];

  // === Entry Point ===
  entry: string;
  assets?: string[];

  // === Default Configuration ===
  defaultState?: Record<string, unknown>;
  defaultSize?: { width: number; height: number };

  // === Documentation ===
  documentation?: {
    summary?: string;
    usage?: string;
    examples?: Array<{
      name: string;
      description: string;
      configuration: Record<string, unknown>;
    }>;
  };

  // === Versioning & Migration ===
  /**
   * Slot migration rules between versions.
   * Defines how to migrate existing slot connections when upgrading.
   * Key format: "fromVersion -> toVersion" (e.g., "1.0.0 -> 2.0.0")
   *
   * @example
   * {
   *   '1.0.0 -> 2.0.0': {
   *     slotRenames: { 'img': 'image' },
   *     removedSlots: ['legacyField'],
   *     slotTypeChanges: {
   *       'count': { from: 'string', to: 'number', coerce: true }
   *     }
   *   }
   * }
   * @see VersionMigrationMap for full migration schema
   */
  migrations?: VersionMigrationMap;
}

// =============================================================================
// PART 7: FARMING SIM EXAMPLE (How this all connects)
// =============================================================================

/**
 * Example: A Farming Sim scene might have this hierarchy:
 *
 * Scene (root)
 * ├── World
 * │   ├── Terrain [terrain] ──slot:weather──→ Weather
 * │   ├── Weather [weather] ──slot:time──→ DayNightCycle
 * │   ├── DayNightCycle [timer] ──slot:lighting──→ SunLight
 * │   └── SunLight [lighting]
 * │
 * ├── Player
 * │   ├── PlayerCharacter [character]
 * │   │   ├── slot:visual ←── PlayerSprite [sprite]
 * │   │   ├── slot:controller ←── PlayerController [controller]
 * │   │   ├── slot:stats ←── PlayerStats [stats]
 * │   │   └── slot:inventory ←── PlayerInventory [inventory]
 * │   │
 * │   └── Tools (group)
 * │       ├── Hoe [item]
 * │       ├── WateringCan [item]
 * │       └── Seeds [item] ──slot:database──→ SeedDatabase
 * │
 * ├── Farm
 * │   ├── FarmPlot [prop]
 * │   │   ├── slot:plants ←── CropManager [spawner]
 * │   │   └── slot:water ←── IrrigationSystem [trigger]
 * │   │
 * │   └── Barn [environment]
 * │       └── Animals (group)
 * │           ├── Cow [creature]
 * │           └── Chicken [creature]
 * │
 * └── UI
 *     ├── HUD [ui-element]
 *     │   ├── slot:health ←── PlayerStats.output:health
 *     │   ├── slot:money ←── PlayerStats.output:money
 *     │   └── slot:time ←── DayNightCycle.output:time
 *     │
 *     ├── InventoryScreen [ui-element]
 *     │   └── slot:inventory ←── PlayerInventory.output:items
 *     │
 *     └── ShopMenu [ui-element]
 *         └── slot:database ←── ShopDatabase [database]
 *
 * The HIERARCHY view shows this as a tree.
 * The PIPELINE view shows the slot connections as a node graph.
 * Same data, different visualizations!
 */

// =============================================================================
// PART 8: HELPER FUNCTIONS
// =============================================================================

/**
 * Creates a new hierarchy node with defaults
 */
export function createHierarchyNode(
  type: HierarchyNodeType,
  name: string,
  parentId: string | null = null
): HierarchyNode {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    type,
    name,
    parentId,
    childIds: [],
    siblingIndex: 0,
    inheritTransform: true,
    visible: true,
    locked: false,
    layer: 0,
    zIndex: 0,
    opacity: 1,
    tags: [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Creates a widget node from a manifest
 */
export function createWidgetNode(
  manifest: WidgetManifestV4,
  name?: string,
  parentId?: string | null
): HierarchyNode {
  const node = createHierarchyNode('widget', name ?? manifest.name, parentId ?? null);
  node.widget = {
    definitionId: manifest.id,
    categories: [manifest.category, ...(manifest.additionalCategories ?? [])],
    slots: manifest.slots,
    connections: [],
    state: manifest.defaultState ?? {},
    size: manifest.defaultSize ?? { width: 200, height: 200 },
  };
  node.transform = {
    position: { x: 0, y: 0 },
    rotation: { z: 0 },
    scale: { x: 1, y: 1 },
  };
  return node;
}

/**
 * Options for creating a canvas node
 */
export interface CreateCanvasOptions {
  name?: string;
  size?: { width: number; height: number };
  background?: {
    type: 'color' | 'gradient' | 'image' | 'video' | 'transparent';
    value: string;
  };
  theme?: 'light' | 'dark' | 'system';
  isPublic?: boolean;
}

/**
 * Creates a canvas node (V5 - Canvas as Node)
 *
 * Canvas nodes are nestable containers that can hold widgets and other canvases.
 * They have implicit input/output ports that widgets can connect to.
 *
 * @example
 * // Create a simple canvas
 * const canvas = createCanvasNode({ name: 'My Canvas' });
 *
 * // Create a canvas inside another canvas
 * const nested = createCanvasNode({ name: 'Room' }, parentCanvasId);
 */
export function createCanvasNode(
  options: CreateCanvasOptions = {},
  parentId?: string | null
): HierarchyNode {
  const {
    name = 'New Canvas',
    size = { width: 1920, height: 1080 },
    background = { type: 'color', value: '#ffffff' },
    theme = 'system',
    isPublic = false,
  } = options;

  const node = createHierarchyNode('canvas', name, parentId ?? null);

  // Initialize canvas-specific properties
  node.canvas = {
    name,
    size,
    viewport: {
      pan: { x: 0, y: 0 },
      zoom: 1,
      bounds: { x: 0, y: 0, width: size.width, height: size.height },
    },
    background: {
      type: background.type,
      value: background.value,
    },
    theme: {
      colorScheme: theme,
    },
    grid: {
      enabled: true,
      type: 'dots',
      size: 20,
      snap: true,
    },
    settings: {
      constrainChildren: false,
      isPublic,
      enterBehavior: 'zoom',
      showMinimap: false,
    },
    implicitInputs: {
      background: {
        slotId: 'canvas:background',
        type: 'color | image | gradient',
        currentValue: background.value,
      },
      theme: {
        slotId: 'canvas:theme',
        type: 'theme',
        currentValue: theme,
      },
      zoom: {
        slotId: 'canvas:zoom',
        type: 'number',
        currentValue: 1,
      },
      pan: {
        slotId: 'canvas:pan',
        type: 'point2d',
        currentValue: { x: 0, y: 0 },
      },
    },
    implicitOutputs: {
      viewport: {
        slotId: 'canvas:viewport',
        type: 'rect',
        currentValue: { x: 0, y: 0, width: size.width, height: size.height },
      },
      pointer: {
        slotId: 'canvas:pointer',
        type: 'point2d',
        currentValue: { x: 0, y: 0 },
      },
      time: {
        slotId: 'canvas:time',
        type: 'number',
        currentValue: 0,
      },
      size: {
        slotId: 'canvas:size',
        type: 'size2d',
        currentValue: size,
      },
    },
  };

  // Canvas nodes have transform for positioning within parent
  node.transform = {
    position: { x: 0, y: 0 },
    rotation: { z: 0 },
    scale: { x: 1, y: 1 },
  };

  return node;
}

/**
 * Checks if two slots are compatible for connection
 */
export function areSlotsCompatible(
  fromSlot: SlotDefinition,
  toSlot: SlotDefinition
): boolean {
  // Must be output -> input
  if (fromSlot.direction !== 'output' || toSlot.direction !== 'input') {
    return false;
  }

  // Type compatibility (uses portTypes.ts logic)
  // This is a simplified check - full implementation would use checkPortCompatibility
  if (fromSlot.type === toSlot.type) {
    return true;
  }
  if (toSlot.type === 'any') {
    return true;
  }

  // TODO: Integrate with portTypes.ts checkPortCompatibility
  return false;
}

/**
 * Gets all nodes of a specific category from the scene graph
 */
export function getNodesByCategory(
  nodes: HierarchyNode[],
  category: WidgetCategory
): HierarchyNode[] {
  return nodes.filter(
    (node) =>
      node.type === 'widget' &&
      node.widget?.categories.includes(category)
  );
}

/**
 * Finds compatible widgets for a given slot
 */
export function findCompatibleWidgetsForSlot(
  slot: SlotDefinition,
  availableManifests: WidgetManifestV4[]
): WidgetManifestV4[] {
  if (slot.direction !== 'input') {
    return [];
  }

  return availableManifests.filter((manifest) => {
    // Check if manifest has an output slot with compatible type
    const outputSlots = manifest.slots.filter((s) => s.direction === 'output');
    return outputSlots.some((outputSlot) => areSlotsCompatible(outputSlot, slot));
  });
}

// =============================================================================
// PART 8.5: CROSS-CANVAS ROUTING HELPERS (V5)
// =============================================================================

/**
 * Calculates the cross-canvas route between two nodes.
 * Used to determine how a connection traverses canvas boundaries.
 *
 * @param nodes - Map of all nodes in the scene
 * @param fromNodeId - Source node ID
 * @param toNodeId - Target node ID
 * @returns CrossCanvasRoute describing the path between nodes
 */
export function calculateCrossCanvasRoute(
  nodes: Map<string, HierarchyNode>,
  fromNodeId: string,
  toNodeId: string
): CrossCanvasRoute {
  const fromPath = getCanvasPath(nodes, fromNodeId);
  const toPath = getCanvasPath(nodes, toNodeId);

  // Find common ancestor
  let commonIndex = 0;
  while (
    commonIndex < fromPath.length &&
    commonIndex < toPath.length &&
    fromPath[commonIndex] === toPath[commonIndex]
  ) {
    commonIndex++;
  }

  const commonAncestorId = commonIndex > 0 ? fromPath[commonIndex - 1] : fromPath[0] || toPath[0];
  const isSameCanvas = fromPath.length === toPath.length &&
    fromPath[fromPath.length - 1] === toPath[toPath.length - 1];

  // Calculate boundaries crossed (going up from source + going down to target)
  const boundariesCrossed = isSameCanvas ? 0 :
    (fromPath.length - commonIndex) + (toPath.length - commonIndex);

  return {
    fromCanvasPath: fromPath,
    toCanvasPath: toPath,
    commonAncestorId,
    isSameCanvas,
    boundariesCrossed,
  };
}

/**
 * Validates whether a cross-canvas connection is allowed.
 *
 * Rules:
 * 1. Same-canvas connections are always allowed
 * 2. Cross-canvas connections require a common ancestor
 * 3. Maximum boundary crossing limit can be enforced
 *
 * @param route - The calculated cross-canvas route
 * @param maxBoundaries - Maximum allowed boundary crossings (default: unlimited)
 * @returns Validation result with reason if invalid
 */
export function validateCrossCanvasConnection(
  route: CrossCanvasRoute,
  maxBoundaries: number = Infinity
): { valid: boolean; reason?: string } {
  // Same-canvas is always valid
  if (route.isSameCanvas) {
    return { valid: true };
  }

  // Check boundary limit
  if (route.boundariesCrossed > maxBoundaries) {
    return {
      valid: false,
      reason: `Connection crosses ${route.boundariesCrossed} canvas boundaries, maximum is ${maxBoundaries}`,
    };
  }

  // Must have a common ancestor
  if (!route.commonAncestorId) {
    return {
      valid: false,
      reason: 'No common ancestor canvas found',
    };
  }

  return { valid: true };
}

/**
 * Creates a cross-canvas connection with routing information.
 *
 * @param nodes - Map of all nodes
 * @param from - Source slot reference
 * @param to - Target slot reference
 * @returns SlotConnection with cross-canvas routing populated
 */
export function createCrossCanvasConnection(
  nodes: Map<string, HierarchyNode>,
  from: SlotRef,
  to: SlotRef
): SlotConnection {
  const route = calculateCrossCanvasRoute(nodes, from.nodeId, to.nodeId);

  return {
    id: crypto.randomUUID(),
    from,
    to,
    enabled: true,
    crossCanvas: route,
  };
}

/**
 * Gets all connections that cross into or out of a specific canvas.
 * Useful for visualizing cross-canvas connections at canvas boundaries.
 *
 * @param connections - All connections
 * @param canvasId - Canvas ID to check
 * @returns Connections that cross this canvas boundary
 */
export function getConnectionsCrossingCanvas(
  connections: SlotConnection[],
  canvasId: string
): SlotConnection[] {
  return connections.filter((conn) => {
    if (!conn.crossCanvas || conn.crossCanvas.isSameCanvas) {
      return false;
    }

    const { fromCanvasPath, toCanvasPath, commonAncestorId } = conn.crossCanvas;

    // Check if this canvas is on the path between source and target
    const isOnFromPath = fromCanvasPath.includes(canvasId);
    const isOnToPath = toCanvasPath.includes(canvasId);

    // Connection crosses this canvas if it's on one path but not both (excluding common ancestor)
    return (isOnFromPath || isOnToPath) && canvasId !== commonAncestorId;
  });
}

/**
 * Gets the visual "exit point" where a connection leaves a canvas.
 * Used for rendering cross-canvas connection wires.
 *
 * @param connection - The connection
 * @param canvasId - Canvas to find exit point for
 * @param nodes - All nodes
 * @returns The node ID where the connection exits this canvas, or null
 */
export function getConnectionExitPoint(
  connection: SlotConnection,
  canvasId: string,
  nodes: Map<string, HierarchyNode>
): string | null {
  if (!connection.crossCanvas) return null;

  const { fromCanvasPath, toCanvasPath } = connection.crossCanvas;

  // Check if source is in this canvas
  const fromCanvasIndex = fromCanvasPath.indexOf(canvasId);
  if (fromCanvasIndex >= 0 && fromCanvasIndex < fromCanvasPath.length - 1) {
    // Exit point is the next canvas in the path
    return fromCanvasPath[fromCanvasIndex + 1];
  }

  // Check if target is in this canvas
  const toCanvasIndex = toCanvasPath.indexOf(canvasId);
  if (toCanvasIndex >= 0 && toCanvasIndex < toCanvasPath.length - 1) {
    // Entry point from the next canvas in the path
    return toCanvasPath[toCanvasIndex + 1];
  }

  return null;
}

// =============================================================================
// PART 9: STUB INTERFACES (To be implemented in services)
// =============================================================================

/** Transform system interface - to be implemented */
export interface TransformSystem {
  getWorldMatrix(nodeId: string): number[];
  getLocalMatrix(nodeId: string): number[];
  setDirty(nodeId: string): void;
  update(): void;
}

/** Slot system interface - to be implemented */
export interface SlotSystem {
  connect(from: { nodeId: string; slotId: string }, to: { nodeId: string; slotId: string }): SlotConnection;
  disconnect(connectionId: string): void;
  propagate(nodeId: string, slotId: string, value: unknown): void;
  getValue(nodeId: string, slotId: string): unknown;
}

/** Event bus interface (already exists, reference only) */
export interface EventBus {
  emit(event: { type: string; payload: unknown }): void;
  on(type: string, handler: (event: unknown) => void): () => void;
}

/** Persistence system interface - to be implemented */
export interface PersistenceSystem {
  save(sceneGraph: SceneGraph): Promise<void>;
  load(sceneId: string): Promise<SceneRootNode>;
  export(format: 'json' | 'binary'): Promise<Blob>;
  import(data: Blob): Promise<SceneRootNode>;
}

/** Input system interface - to be implemented */
export interface InputSystem {
  isKeyDown(key: string): boolean;
  isMouseButtonDown(button: number): boolean;
  getMousePosition(): { x: number; y: number };
  getGamepadState(index: number): GamepadState | null;
  onInput(callback: (event: InputEvent) => void): () => void;
}

/** Time system interface - to be implemented */
export interface TimeSystem {
  deltaTime: number;
  totalTime: number;
  timeScale: number;
  isPaused: boolean;
  pause(): void;
  resume(): void;
  setTimeScale(scale: number): void;
}

// Placeholder types
interface GamepadState {
  buttons: boolean[];
  axes: number[];
}

interface InputEvent {
  type: 'key' | 'mouse' | 'touch' | 'gamepad';
  action: 'down' | 'up' | 'move';
  data: unknown;
}

// =============================================================================
// PART 10: WIDGET SPAWN COMMAND API
// =============================================================================

/**
 * Command for widgets to spawn other widgets through the command system.
 * Widgets run in iframes and can't directly modify the scene graph,
 * so they emit spawn commands that core processes.
 *
 * Use cases:
 * - AI Brain spawning enemies
 * - Storybook creating pages
 * - Spawner widgets creating entities
 */
export interface SpawnNodeCommand {
  /** Command type identifier */
  type: 'node:spawn';

  /** Use existing widget template from library */
  templateId?: string;

  /** Or specify manifest ID directly */
  manifestId?: string;

  /** Position for the spawned node */
  position?: { x: number; y: number };

  /** Parent node ID (default: scene root) */
  parentId?: string;

  /** Initial state to apply to the spawned widget */
  initialState?: Record<string, unknown>;

  /** Optional name override for the spawned node */
  name?: string;

  /** Optional tags to apply to the spawned node */
  tags?: string[];
}

/**
 * Response from a spawn command
 */
export interface SpawnResponse {
  /** Whether the spawn succeeded */
  success: boolean;

  /** ID of the created node (if successful) */
  nodeId?: string;

  /** Error message (if failed) */
  error?: string;

  /** Additional spawn metadata */
  metadata?: {
    /** The manifest ID that was used */
    manifestId?: string;
    /** The template ID that was used (if template-based) */
    templateId?: string;
    /** Final position of the spawned node */
    position?: { x: number; y: number };
  };
}

/**
 * All widget command types (extensible union)
 */
export type WidgetCommand =
  | SpawnNodeCommand
  | { type: 'node:destroy'; nodeId: string }
  | { type: 'node:update'; nodeId: string; updates: Partial<HierarchyNode> }
  | { type: 'slot:connect'; from: { nodeId: string; slotId: string }; to: { nodeId: string; slotId: string } }
  | { type: 'slot:disconnect'; connectionId: string };

/**
 * Spawn permission declaration for widget capabilities.
 * Widgets must declare which templates/manifests they're allowed to spawn.
 */
export interface SpawnCapability {
  /**
   * Template IDs or manifest IDs this widget is allowed to spawn.
   * Use wildcards for patterns:
   * - 'enemy' - specific template called 'enemy'
   * - 'enemy.*' - any template starting with 'enemy.'
   * - '*' - any template (requires elevated trust)
   */
  canSpawn?: string[];

  /**
   * Maximum number of nodes this widget can have spawned at once.
   * Prevents runaway spawning.
   */
  maxSpawnedNodes?: number;

  /**
   * Cooldown in milliseconds between spawn commands.
   * Prevents spam spawning.
   */
  spawnCooldownMs?: number;
}

// =============================================================================
// PART 11: CANVAS NAVIGATION API (V5 - Canvas as Node)
// =============================================================================

/**
 * Canvas navigation state for tracking where the user is in the canvas hierarchy.
 *
 * Example path: ['root', 'dollhouse-canvas', 'bedroom-canvas']
 * This means the user is viewing the bedroom canvas, which is nested inside
 * the dollhouse canvas, which is in the root scene.
 */
export interface CanvasNavigationState {
  /** Stack of canvas IDs from root to current */
  path: string[];
  /** Currently active canvas ID */
  currentCanvasId: string;
  /** Previous canvas ID (for back navigation) */
  previousCanvasId: string | null;
  /** Transition state during navigation */
  transition: {
    active: boolean;
    from: string | null;
    to: string | null;
    progress: number; // 0-1
    type: 'zoom' | 'replace' | 'overlay';
  };
}

/**
 * Canvas navigation commands for widgets.
 * Widgets can request navigation to other canvases through these commands.
 */
export type CanvasNavigationCommand =
  | { type: 'canvas:enter'; canvasId: string; transition?: 'zoom' | 'replace' | 'overlay' }
  | { type: 'canvas:exit'; levels?: number } // levels = how many levels to go back (default 1)
  | { type: 'canvas:goto'; path: string[] } // Navigate to specific path
  | { type: 'canvas:home' }; // Go to root canvas

/**
 * Canvas navigation helpers (pure functions for working with navigation state).
 * These are used by the SceneGraphService to manage canvas navigation.
 */

/**
 * Gets the path from root to a specific canvas node.
 * Returns array of canvas IDs from root to target.
 */
export function getCanvasPath(
  nodes: Map<string, HierarchyNode>,
  canvasId: string
): string[] {
  const path: string[] = [];
  let current = nodes.get(canvasId);

  while (current) {
    if (current.type === 'canvas' || current.type === 'root') {
      path.unshift(current.id);
    }
    current = current.parentId ? nodes.get(current.parentId) : undefined;
  }

  return path;
}

/**
 * Checks if a canvas is an ancestor of another canvas.
 */
export function isCanvasAncestor(
  nodes: Map<string, HierarchyNode>,
  ancestorId: string,
  descendantId: string
): boolean {
  const path = getCanvasPath(nodes, descendantId);
  return path.includes(ancestorId);
}

/**
 * Gets all canvas nodes that are direct children of a given canvas.
 */
export function getChildCanvases(
  nodes: Map<string, HierarchyNode>,
  parentCanvasId: string
): HierarchyNode[] {
  const parent = nodes.get(parentCanvasId);
  if (!parent) return [];

  return parent.childIds
    .map(id => nodes.get(id))
    .filter((node): node is HierarchyNode => node?.type === 'canvas');
}

/**
 * Gets the common ancestor canvas of two nodes.
 * Useful for determining navigation paths between canvases.
 */
export function getCommonCanvasAncestor(
  nodes: Map<string, HierarchyNode>,
  nodeA: string,
  nodeB: string
): string | null {
  const pathA = getCanvasPath(nodes, nodeA);
  const pathB = getCanvasPath(nodes, nodeB);

  let common: string | null = null;
  for (let i = 0; i < Math.min(pathA.length, pathB.length); i++) {
    if (pathA[i] === pathB[i]) {
      common = pathA[i];
    } else {
      break;
    }
  }

  return common;
}

/**
 * Creates an initial navigation state for a scene.
 */
export function createCanvasNavigationState(rootId: string): CanvasNavigationState {
  return {
    path: [rootId],
    currentCanvasId: rootId,
    previousCanvasId: null,
    transition: {
      active: false,
      from: null,
      to: null,
      progress: 0,
      type: 'zoom',
    },
  };
}

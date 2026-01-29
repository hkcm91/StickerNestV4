/**
 * StickerNest v4 - Example Widget Manifests
 *
 * These manifests demonstrate the new slot-based architecture.
 * Each widget declares:
 * - Category (for Lego-bin discoverability)
 * - Input slots (what data it needs)
 * - Output slots (what data it provides)
 *
 * @module exampleManifestsV4
 */

import type { WidgetManifestV4, SlotDefinition, WidgetCategory } from '../../types/hierarchy';

// =============================================================================
// HELPER: Create common slot definitions
// =============================================================================

const createSlot = (
  id: string,
  name: string,
  direction: 'input' | 'output',
  type: string,
  options: Partial<SlotDefinition> = {}
): SlotDefinition => ({
  id,
  name,
  direction,
  type,
  cardinality: options.cardinality ?? 'optional',
  ...options,
});

// =============================================================================
// CHARACTER WIDGET
// The main "entity" that brings together visual, behavior, and data
// =============================================================================

export const characterWidgetManifest: WidgetManifestV4 = {
  id: 'sn:character',
  name: 'Character',
  version: '4.0.0',
  description: 'A character entity that combines visuals, behavior, and data. Use as player, NPC, or enemy.',

  // Classification
  category: 'character',
  tags: ['entity', 'player', 'npc', 'enemy', 'actor'],

  // Capabilities
  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
    container: true, // Can contain child widgets
    supports3d: true,
  },

  // SLOTS - The Lego connectors
  slots: [
    // === INPUT SLOTS (What this character needs) ===
    createSlot('visual', 'Visual Appearance', 'input', 'widget_ref', {
      description: 'The sprite or 3D model that represents this character',
      suggestedCategories: ['sprite', 'model'],
      cardinality: 'single',
      required: false, // Can be invisible
      group: 'Visual',
    }),

    createSlot('animator', 'Animator', 'input', 'widget_ref', {
      description: 'Animation controller for this character',
      suggestedCategories: ['sprite'], // Sprite sheets can animate
      cardinality: 'optional',
      group: 'Visual',
    }),

    createSlot('ai', 'AI Brain', 'input', 'widget_ref', {
      description: 'AI behavior controller (for NPCs/enemies)',
      suggestedCategories: ['ai'],
      cardinality: 'optional',
      group: 'Behavior',
    }),

    createSlot('controller', 'Input Controller', 'input', 'widget_ref', {
      description: 'Player input handler (for player characters)',
      suggestedCategories: ['controller'],
      cardinality: 'optional',
      group: 'Behavior',
    }),

    createSlot('stats', 'Stats', 'input', 'widget_ref', {
      description: 'Character statistics (health, mana, attributes)',
      suggestedCategories: ['stats'],
      cardinality: 'optional',
      group: 'Data',
    }),

    createSlot('inventory', 'Inventory', 'input', 'widget_ref', {
      description: 'Item container for this character',
      suggestedCategories: ['inventory'],
      cardinality: 'optional',
      group: 'Data',
    }),

    createSlot('collider', 'Collider', 'input', 'widget_ref', {
      description: 'Physics collider shape',
      suggestedCategories: ['physics'],
      cardinality: 'optional',
      group: 'Physics',
    }),

    // === OUTPUT SLOTS (What this character provides) ===
    createSlot('position', 'Position', 'output', 'point2d', {
      description: 'Current world position of this character',
      group: 'Transform',
    }),

    createSlot('velocity', 'Velocity', 'output', 'vector2', {
      description: 'Current movement velocity',
      group: 'Transform',
    }),

    createSlot('facing', 'Facing Direction', 'output', 'number', {
      description: 'Direction the character is facing (degrees)',
      group: 'Transform',
    }),

    createSlot('health', 'Health', 'output', 'number', {
      description: 'Current health value (from stats)',
      group: 'Stats',
    }),

    createSlot('events', 'Character Events', 'output', 'event', {
      description: 'Events like "damaged", "died", "levelUp"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  // Entry point
  entry: 'widgets/builtin/character/CharacterWidget.tsx',

  // Defaults
  defaultState: {
    name: 'Character',
    speed: 100,
    canMove: true,
  },
  defaultSize: { width: 64, height: 64 },

  // Documentation
  documentation: {
    summary: 'Character is the core entity widget for any actor in your game.',
    usage: `
1. Drag a Character onto your scene
2. Connect a Sprite to the "visual" slot
3. For players: Connect a PlayerController to "controller"
4. For NPCs: Connect an AI widget to "ai"
5. Connect Stats and Inventory as needed
    `,
    examples: [
      {
        name: 'Player Character',
        description: 'A player-controlled character',
        configuration: {
          slots: {
            visual: 'player-sprite',
            controller: 'player-controller',
            stats: 'player-stats',
            inventory: 'player-inventory',
          },
        },
      },
      {
        name: 'Enemy NPC',
        description: 'An AI-controlled enemy',
        configuration: {
          slots: {
            visual: 'goblin-sprite',
            ai: 'aggressive-ai',
            stats: 'enemy-stats',
          },
        },
      },
    ],
  },
};

// =============================================================================
// STATS WIDGET
// Manages numerical attributes for characters
// =============================================================================

export const statsWidgetManifest: WidgetManifestV4 = {
  id: 'sn:stats',
  name: 'Stats',
  version: '4.0.0',
  description: 'Manages numerical attributes like health, mana, strength, etc.',

  category: 'stats',
  tags: ['data', 'attributes', 'health', 'mana', 'rpg'],

  kind: 'logic',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // === INPUT SLOTS ===
    createSlot('config', 'Stat Configuration', 'input', 'object', {
      description: 'Configuration object defining available stats',
      cardinality: 'single',
      group: 'Config',
      defaultValue: {
        stats: [
          { id: 'health', name: 'Health', max: 100, current: 100 },
          { id: 'mana', name: 'Mana', max: 50, current: 50 },
        ],
      },
    }),

    createSlot('modifiers', 'Stat Modifiers', 'input', 'object[]', {
      description: 'Active modifiers (buffs/debuffs) affecting stats',
      suggestedCategories: ['item', 'progression'],
      cardinality: 'multiple',
      group: 'Modifiers',
    }),

    createSlot('database', 'Stat Database', 'input', 'widget_ref', {
      description: 'External database for stat definitions',
      suggestedCategories: ['database'],
      cardinality: 'optional',
      group: 'Data',
    }),

    // === OUTPUT SLOTS ===
    createSlot('health', 'Health', 'output', 'number', {
      description: 'Current health value',
      group: 'Values',
    }),

    createSlot('healthMax', 'Max Health', 'output', 'number', {
      description: 'Maximum health value',
      group: 'Values',
    }),

    createSlot('healthPercent', 'Health %', 'output', 'percentage', {
      description: 'Health as percentage (0-1)',
      group: 'Values',
    }),

    createSlot('mana', 'Mana', 'output', 'number', {
      description: 'Current mana value',
      group: 'Values',
    }),

    createSlot('manaMax', 'Max Mana', 'output', 'number', {
      description: 'Maximum mana value',
      group: 'Values',
    }),

    createSlot('allStats', 'All Stats', 'output', 'object', {
      description: 'Object containing all stat values',
      group: 'Values',
    }),

    createSlot('events', 'Stat Events', 'output', 'event', {
      description: 'Events like "healthChanged", "died", "statDepleted"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/data/StatsWidget.tsx',

  defaultState: {
    stats: {
      health: { current: 100, max: 100 },
      mana: { current: 50, max: 50 },
    },
  },
  defaultSize: { width: 150, height: 100 },
};

// =============================================================================
// INVENTORY WIDGET
// Item container with slots
// =============================================================================

export const inventoryWidgetManifest: WidgetManifestV4 = {
  id: 'sn:inventory',
  name: 'Inventory',
  version: '4.0.0',
  description: 'A container for items with configurable slots and capacity.',

  category: 'inventory',
  tags: ['data', 'items', 'container', 'equipment', 'storage'],

  kind: 'hybrid', // Has both logic and UI
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
    container: true,
  },

  slots: [
    // === INPUT SLOTS ===
    createSlot('config', 'Inventory Config', 'input', 'object', {
      description: 'Configuration (slot count, capacity, allowed types)',
      cardinality: 'single',
      group: 'Config',
      defaultValue: {
        slots: 20,
        maxWeight: 100,
        allowedTypes: ['all'],
      },
    }),

    createSlot('itemDatabase', 'Item Database', 'input', 'widget_ref', {
      description: 'Database of item definitions',
      suggestedCategories: ['database'],
      cardinality: 'optional',
      group: 'Data',
    }),

    createSlot('addItem', 'Add Item (trigger)', 'input', 'event', {
      description: 'Trigger to add an item',
      cardinality: 'multiple',
      group: 'Actions',
    }),

    createSlot('removeItem', 'Remove Item (trigger)', 'input', 'event', {
      description: 'Trigger to remove an item',
      cardinality: 'multiple',
      group: 'Actions',
    }),

    // === OUTPUT SLOTS ===
    createSlot('items', 'Items', 'output', 'object[]', {
      description: 'Array of all items in inventory',
      group: 'Data',
    }),

    createSlot('itemCount', 'Item Count', 'output', 'integer', {
      description: 'Total number of items',
      group: 'Data',
    }),

    createSlot('weight', 'Current Weight', 'output', 'number', {
      description: 'Total weight of items',
      group: 'Data',
    }),

    createSlot('isFull', 'Is Full', 'output', 'boolean', {
      description: 'Whether inventory is at capacity',
      group: 'State',
    }),

    createSlot('events', 'Inventory Events', 'output', 'event', {
      description: 'Events like "itemAdded", "itemRemoved", "full"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/data/InventoryWidget.tsx',

  defaultState: {
    items: [],
    capacity: 20,
  },
  defaultSize: { width: 200, height: 250 },
};

// =============================================================================
// AI BEHAVIOR WIDGET
// Simple state-based AI brain
// =============================================================================

export const aiWidgetManifest: WidgetManifestV4 = {
  id: 'sn:ai-basic',
  name: 'Basic AI',
  version: '4.0.0',
  description: 'A simple state-machine AI brain for NPCs and enemies.',

  category: 'ai',
  tags: ['behavior', 'npc', 'enemy', 'state-machine'],

  kind: 'logic',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // === INPUT SLOTS ===
    createSlot('target', 'Target', 'input', 'widget_ref', {
      description: 'The target to track/chase (usually player)',
      suggestedCategories: ['character'],
      cardinality: 'optional',
      group: 'Targeting',
    }),

    createSlot('targetPosition', 'Target Position', 'input', 'point2d', {
      description: 'Position to move toward (alternative to target widget)',
      cardinality: 'optional',
      group: 'Targeting',
    }),

    createSlot('stats', 'Stats Reference', 'input', 'widget_ref', {
      description: 'Stats widget to read health from',
      suggestedCategories: ['stats'],
      cardinality: 'optional',
      group: 'Data',
    }),

    createSlot('navMesh', 'Navigation', 'input', 'widget_ref', {
      description: 'Navigation mesh for pathfinding',
      suggestedCategories: ['navigation'],
      cardinality: 'optional',
      group: 'Navigation',
    }),

    createSlot('config', 'AI Config', 'input', 'object', {
      description: 'AI parameters (aggro range, flee threshold, etc.)',
      cardinality: 'single',
      group: 'Config',
      defaultValue: {
        aggroRange: 200,
        attackRange: 50,
        fleeHealthPercent: 0.2,
        patrolRadius: 100,
      },
    }),

    // === OUTPUT SLOTS ===
    createSlot('state', 'Current State', 'output', 'string', {
      description: 'Current AI state (idle, patrol, chase, attack, flee)',
      group: 'State',
    }),

    createSlot('moveDirection', 'Move Direction', 'output', 'vector2', {
      description: 'Desired movement direction',
      group: 'Movement',
    }),

    createSlot('moveSpeed', 'Move Speed', 'output', 'number', {
      description: 'Desired movement speed',
      group: 'Movement',
    }),

    createSlot('shouldAttack', 'Should Attack', 'output', 'boolean', {
      description: 'Whether AI wants to attack right now',
      group: 'Combat',
    }),

    createSlot('events', 'AI Events', 'output', 'event', {
      description: 'Events like "stateChanged", "targetAcquired", "targetLost"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/behavior/BasicAIWidget.tsx',

  defaultState: {
    currentState: 'idle',
    hasTarget: false,
  },
  defaultSize: { width: 150, height: 80 },
};

// =============================================================================
// SPRITE WIDGET
// 2D visual representation
// =============================================================================

export const spriteWidgetManifest: WidgetManifestV4 = {
  id: 'sn:sprite',
  name: 'Sprite',
  version: '4.0.0',
  description: 'A 2D sprite image, optionally with animations.',

  category: 'sprite',
  tags: ['visual', '2d', 'image', 'animation', 'spritesheet'],

  kind: '2d',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
  },

  slots: [
    // === INPUT SLOTS ===
    createSlot('image', 'Sprite Image', 'input', 'image', {
      description: 'The sprite image or spritesheet URL',
      cardinality: 'single',
      required: true,
      group: 'Visual',
    }),

    createSlot('animation', 'Animation', 'input', 'string', {
      description: 'Current animation name to play',
      cardinality: 'optional',
      group: 'Animation',
      defaultValue: 'idle',
    }),

    createSlot('flipX', 'Flip X', 'input', 'boolean', {
      description: 'Mirror sprite horizontally',
      cardinality: 'optional',
      group: 'Transform',
      defaultValue: false,
    }),

    createSlot('flipY', 'Flip Y', 'input', 'boolean', {
      description: 'Mirror sprite vertically',
      cardinality: 'optional',
      group: 'Transform',
      defaultValue: false,
    }),

    createSlot('tint', 'Tint Color', 'input', 'color', {
      description: 'Color tint to apply to sprite',
      cardinality: 'optional',
      group: 'Visual',
      defaultValue: '#ffffff',
    }),

    createSlot('opacity', 'Opacity', 'input', 'percentage', {
      description: 'Sprite opacity (0-1)',
      cardinality: 'optional',
      group: 'Visual',
      defaultValue: 1,
    }),

    // === OUTPUT SLOTS ===
    createSlot('size', 'Sprite Size', 'output', 'point2d', {
      description: 'Current sprite dimensions',
      group: 'Info',
    }),

    createSlot('currentFrame', 'Current Frame', 'output', 'integer', {
      description: 'Current animation frame number',
      group: 'Animation',
    }),

    createSlot('events', 'Sprite Events', 'output', 'event', {
      description: 'Events like "animationComplete", "frameChanged"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/visual/SpriteWidget.tsx',

  defaultState: {
    currentAnimation: 'idle',
    frame: 0,
    playing: true,
  },
  defaultSize: { width: 64, height: 64 },
};

// =============================================================================
// PLAYER CONTROLLER WIDGET
// Handles player input for character control
// =============================================================================

export const playerControllerManifest: WidgetManifestV4 = {
  id: 'sn:player-controller',
  name: 'Player Controller',
  version: '4.0.0',
  description: 'Translates player input into character movement and actions.',

  category: 'controller',
  tags: ['input', 'player', 'movement', 'keyboard', 'gamepad'],

  kind: 'logic',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // === INPUT SLOTS ===
    createSlot('config', 'Controller Config', 'input', 'object', {
      description: 'Input configuration (key bindings, sensitivity)',
      cardinality: 'single',
      group: 'Config',
      defaultValue: {
        moveSpeed: 200,
        useWASD: true,
        useArrows: true,
        useGamepad: true,
      },
    }),

    createSlot('enabled', 'Enabled', 'input', 'boolean', {
      description: 'Whether controller is active',
      cardinality: 'optional',
      group: 'State',
      defaultValue: true,
    }),

    // === OUTPUT SLOTS ===
    createSlot('moveDirection', 'Move Direction', 'output', 'vector2', {
      description: 'Normalized movement direction from input',
      group: 'Movement',
    }),

    createSlot('moveSpeed', 'Move Speed', 'output', 'number', {
      description: 'Desired movement speed',
      group: 'Movement',
    }),

    createSlot('isMoving', 'Is Moving', 'output', 'boolean', {
      description: 'Whether player is providing movement input',
      group: 'State',
    }),

    createSlot('facing', 'Facing Direction', 'output', 'number', {
      description: 'Direction player is facing (degrees)',
      group: 'Movement',
    }),

    createSlot('action1', 'Action 1', 'output', 'trigger', {
      description: 'Primary action button pressed (Space/A)',
      group: 'Actions',
    }),

    createSlot('action2', 'Action 2', 'output', 'trigger', {
      description: 'Secondary action button pressed (E/B)',
      group: 'Actions',
    }),

    createSlot('events', 'Controller Events', 'output', 'event', {
      description: 'Events like "actionPressed", "movementStarted"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/behavior/PlayerControllerWidget.tsx',

  defaultState: {
    enabled: true,
    moveSpeed: 200,
  },
  defaultSize: { width: 120, height: 80 },
};

// =============================================================================
// WEATHER WIDGET
// Environment weather system
// =============================================================================

export const weatherWidgetManifest: WidgetManifestV4 = {
  id: 'sn:weather',
  name: 'Weather System',
  version: '4.0.0',
  description: 'Controls weather effects like rain, snow, fog, and day/night.',

  category: 'weather',
  tags: ['environment', 'rain', 'snow', 'fog', 'day-night', 'atmosphere'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // === INPUT SLOTS ===
    createSlot('time', 'Time Source', 'input', 'widget_ref', {
      description: 'Time/day-night controller',
      suggestedCategories: ['timer'],
      cardinality: 'optional',
      group: 'Time',
    }),

    createSlot('config', 'Weather Config', 'input', 'object', {
      description: 'Weather configuration',
      cardinality: 'single',
      group: 'Config',
      defaultValue: {
        weatherType: 'clear',
        intensity: 0.5,
        windSpeed: 10,
        windDirection: 0,
      },
    }),

    createSlot('setWeather', 'Set Weather (trigger)', 'input', 'event', {
      description: 'Trigger to change weather',
      cardinality: 'multiple',
      group: 'Control',
    }),

    // === OUTPUT SLOTS ===
    createSlot('currentWeather', 'Current Weather', 'output', 'string', {
      description: 'Current weather type (clear, rain, snow, fog, storm)',
      group: 'State',
    }),

    createSlot('intensity', 'Intensity', 'output', 'percentage', {
      description: 'Current weather intensity (0-1)',
      group: 'State',
    }),

    createSlot('lightLevel', 'Light Level', 'output', 'percentage', {
      description: 'Ambient light level (0-1)',
      group: 'Lighting',
    }),

    createSlot('temperature', 'Temperature', 'output', 'number', {
      description: 'Current temperature value',
      group: 'Data',
    }),

    createSlot('events', 'Weather Events', 'output', 'event', {
      description: 'Events like "weatherChanged", "stormStarted"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/world/WeatherWidget.tsx',

  defaultState: {
    weatherType: 'clear',
    intensity: 0,
    dayNightEnabled: true,
  },
  defaultSize: { width: 180, height: 120 },
};

// =============================================================================
// HUD WIDGET
// User interface display
// =============================================================================

export const hudWidgetManifest: WidgetManifestV4 = {
  id: 'sn:hud',
  name: 'HUD',
  version: '4.0.0',
  description: 'Heads-up display showing health, mana, and other vital stats.',

  category: 'ui-element',
  tags: ['ui', 'hud', 'health-bar', 'interface', 'display'],

  kind: '2d',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // === INPUT SLOTS (data to display) ===
    createSlot('health', 'Health', 'input', 'number', {
      description: 'Current health value to display',
      suggestedCategories: ['stats', 'character'],
      cardinality: 'optional',
      group: 'Stats',
    }),

    createSlot('healthMax', 'Max Health', 'input', 'number', {
      description: 'Maximum health for bar calculation',
      suggestedCategories: ['stats'],
      cardinality: 'optional',
      group: 'Stats',
    }),

    createSlot('mana', 'Mana', 'input', 'number', {
      description: 'Current mana value to display',
      suggestedCategories: ['stats'],
      cardinality: 'optional',
      group: 'Stats',
    }),

    createSlot('manaMax', 'Max Mana', 'input', 'number', {
      description: 'Maximum mana for bar calculation',
      suggestedCategories: ['stats'],
      cardinality: 'optional',
      group: 'Stats',
    }),

    createSlot('money', 'Money', 'input', 'number', {
      description: 'Currency amount to display',
      cardinality: 'optional',
      group: 'Resources',
    }),

    createSlot('time', 'Time', 'input', 'string', {
      description: 'Current game time to display',
      suggestedCategories: ['timer', 'weather'],
      cardinality: 'optional',
      group: 'Info',
    }),

    createSlot('minimap', 'Minimap Data', 'input', 'object', {
      description: 'Data for minimap display',
      suggestedCategories: ['terrain', 'navigation'],
      cardinality: 'optional',
      group: 'Map',
    }),

    createSlot('config', 'HUD Config', 'input', 'object', {
      description: 'HUD appearance configuration',
      cardinality: 'single',
      group: 'Config',
      defaultValue: {
        showHealth: true,
        showMana: true,
        showMoney: true,
        showTime: true,
        showMinimap: false,
        position: 'top-left',
      },
    }),

    // === OUTPUT SLOTS ===
    createSlot('events', 'HUD Events', 'output', 'event', {
      description: 'Events like "clicked", "minimapClicked"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ui/HUDWidget.tsx',

  defaultState: {
    visible: true,
  },
  defaultSize: { width: 300, height: 80 },
};

// =============================================================================
// DATABASE BRIDGE WIDGET
// Connects to external data sources
// =============================================================================

export const databaseBridgeManifest: WidgetManifestV4 = {
  id: 'sn:database-bridge',
  name: 'Database Bridge',
  version: '4.0.0',
  description: 'Connects to Supabase, Firebase, or REST APIs for external data.',

  category: 'database',
  tags: ['data', 'supabase', 'firebase', 'api', 'external', 'bridge'],

  kind: 'logic',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // === INPUT SLOTS ===
    createSlot('config', 'Database Config', 'input', 'object', {
      description: 'Connection configuration',
      cardinality: 'single',
      required: true,
      group: 'Config',
      defaultValue: {
        type: 'supabase',
        table: '',
        query: '*',
        realtime: false,
      },
    }),

    createSlot('query', 'Query (trigger)', 'input', 'event', {
      description: 'Trigger a query refresh',
      cardinality: 'multiple',
      group: 'Actions',
    }),

    createSlot('insert', 'Insert (trigger)', 'input', 'event', {
      description: 'Insert data into the database',
      cardinality: 'multiple',
      group: 'Actions',
    }),

    createSlot('update', 'Update (trigger)', 'input', 'event', {
      description: 'Update data in the database',
      cardinality: 'multiple',
      group: 'Actions',
    }),

    createSlot('delete', 'Delete (trigger)', 'input', 'event', {
      description: 'Delete data from the database',
      cardinality: 'multiple',
      group: 'Actions',
    }),

    // === OUTPUT SLOTS ===
    createSlot('data', 'Data', 'output', 'object[]', {
      description: 'Query results',
      group: 'Data',
    }),

    createSlot('count', 'Row Count', 'output', 'integer', {
      description: 'Number of rows returned',
      group: 'Data',
    }),

    createSlot('loading', 'Loading', 'output', 'boolean', {
      description: 'Whether a query is in progress',
      group: 'State',
    }),

    createSlot('error', 'Error', 'output', 'string', {
      description: 'Last error message (empty if none)',
      group: 'State',
    }),

    createSlot('events', 'Database Events', 'output', 'event', {
      description: 'Events like "dataLoaded", "error", "rowInserted"',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/data/DatabaseBridgeWidget.tsx',

  defaultState: {
    connected: false,
    data: [],
  },
  defaultSize: { width: 200, height: 100 },
};

// =============================================================================
// EXPORT ALL MANIFESTS
// =============================================================================

export const exampleManifestsV4: WidgetManifestV4[] = [
  characterWidgetManifest,
  statsWidgetManifest,
  inventoryWidgetManifest,
  aiWidgetManifest,
  spriteWidgetManifest,
  playerControllerManifest,
  weatherWidgetManifest,
  hudWidgetManifest,
  databaseBridgeManifest,
];

/**
 * Get manifests by category
 */
export function getManifestsByCategory(category: WidgetCategory): WidgetManifestV4[] {
  return exampleManifestsV4.filter(
    (m) => m.category === category || m.additionalCategories?.includes(category)
  );
}

/**
 * Find manifests with output slots compatible with a given input slot
 */
export function findCompatibleManifests(inputSlotType: string): WidgetManifestV4[] {
  return exampleManifestsV4.filter((manifest) =>
    manifest.slots.some(
      (slot) => slot.direction === 'output' && isTypeCompatible(slot.type, inputSlotType)
    )
  );
}

/**
 * Simple type compatibility check (full implementation in portTypes.ts)
 */
function isTypeCompatible(outputType: string, inputType: string): boolean {
  if (outputType === inputType) return true;
  if (inputType === 'any') return true;
  if (inputType === 'widget_ref') return true; // widget_ref accepts any widget
  // More complex compatibility would use checkPortCompatibility from portTypes.ts
  return false;
}

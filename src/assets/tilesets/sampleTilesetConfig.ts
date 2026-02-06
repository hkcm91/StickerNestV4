/**
 * StickerNest - Sample Isometric Tileset Configuration
 *
 * This file defines a complete tileset configuration for creating
 * beautiful isometric game maps with elevation, cliffs, and auto-tiling.
 *
 * Based on the visual style:
 * - Grass terrain with height variance
 * - Cliff faces with shading
 * - Decorations (trees, bushes, flowers, rocks)
 * - Water tiles
 *
 * Tileset Layout (example 16x16 tileset with 32x32 tiles):
 * ┌────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┬────┐
 * │ 0  │ 1  │ 2  │ 3  │ 4  │ 5  │ 6  │ 7  │ 8  │ 9  │ 10 │ 11 │ 12 │ 13 │ 14 │ 15 │
 * │Grss│Grss│Grss│Grss│Dirt│Dirt│Dirt│Dirt│Watr│Watr│Watr│Watr│Sand│Sand│Sand│Sand│
 * │Full│TL  │TR  │T   │Full│TL  │TR  │T   │Full│TL  │TR  │T   │Full│TL  │TR  │T   │
 * ├────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┤
 * │ 16 │ 17 │ 18 │ 19 │ 20 │ 21 │ 22 │ 23 │ 24 │ 25 │ 26 │ 27 │ 28 │ 29 │ 30 │ 31 │
 * │Grss│Grss│Grss│Grss│Dirt│Dirt│Dirt│Dirt│Watr│Watr│Watr│Watr│Sand│Sand│Sand│Sand│
 * │L   │BL  │BR  │B   │L   │BL  │BR  │B   │L   │BL  │BR  │B   │L   │BL  │BR  │B   │
 * ├────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┤
 * │ 32 │ 33 │ 34 │ 35 │ 36 │ 37 │ 38 │ 39 │ 40 │ 41 │ 42 │ 43 │ 44 │ 45 │ 46 │ 47 │
 * │Grss│Grss│Grss│Grss│Cliff│Cliff│Cliff│Cliff│Cliff│Cliff│Cliff│Cliff│Path│Path│Path│Path│
 * │R   │iTL │iTR │Ctr │Frnt│Left│Rght│FrLf│FrRt│Top │BtLf│BtRt│Vert│Horz│Crss│End │
 * ├────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┼────┤
 * │ 48 │ 49 │ 50 │ 51 │ 52 │ 53 │ 54 │ 55 │ 56 │ 57 │ 58 │ 59 │ 60 │ 61 │ 62 │ 63 │
 * │Tree│Tree│Tree│Tree│Bush│Bush│Flwr│Flwr│Rock│Rock│Grss│Grss│Grss│Grss│Grss│Grss│
 * │Oak │Pine│Dead│Palm│Grn │Red │Ylw │Wht │Big │Sml │Tuft│Tuft│Tuft│Tuft│Shrm│Shrm│
 * └────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┴────┘
 */

import type { TilesetDefinition, TileMap, TileMapLayer, Tile, TileProperties } from '../../types/tileMap';
import type { AutoTileRuleset } from '../../services/AutoTileService';
import type { CliffRenderConfig } from '../../services/CliffService';

// ============================================================================
// Tileset Definitions
// ============================================================================

/**
 * Main terrain tileset definition
 */
export const TERRAIN_TILESET: TilesetDefinition = {
  id: 'terrain-iso-v1',
  name: 'Isometric Terrain Pack',
  imageSrc: '/assets/tilesets/terrain-iso-v1.png',
  tileWidth: 64,
  tileHeight: 32,
  columns: 16,
  rows: 8,
  tileCount: 128,
  margin: 0,
  spacing: 0,
  properties: {
    style: 'isometric',
    theme: 'fantasy-grassland',
    author: 'StickerNest',
    version: '1.0.0',
  },
};

/**
 * Decoration tileset (trees, objects)
 */
export const DECORATION_TILESET: TilesetDefinition = {
  id: 'decorations-iso-v1',
  name: 'Isometric Decorations',
  imageSrc: '/assets/tilesets/decorations-iso-v1.png',
  tileWidth: 64,
  tileHeight: 96, // Taller for trees
  columns: 8,
  rows: 8,
  tileCount: 64,
  margin: 0,
  spacing: 0,
  properties: {
    style: 'isometric',
    theme: 'fantasy-grassland',
  },
};

/**
 * Character/entity spritesheet
 */
export const CHARACTER_TILESET: TilesetDefinition = {
  id: 'characters-iso-v1',
  name: 'Isometric Characters',
  imageSrc: '/assets/tilesets/characters-iso-v1.png',
  tileWidth: 32,
  tileHeight: 48,
  columns: 12,
  rows: 8,
  tileCount: 96,
  margin: 0,
  spacing: 0,
  properties: {
    style: 'isometric',
    animationRows: {
      idleSouth: 0,
      idleNorth: 1,
      walkSouth: 2,
      walkNorth: 3,
      walkEast: 4,
      walkWest: 5,
    },
  },
};

// ============================================================================
// Tile Index Constants
// ============================================================================

/**
 * Terrain tile indices in the tileset
 */
export const TERRAIN_TILES = {
  // Grass tiles (row 0-1, auto-tile blob set)
  GRASS: {
    FULL: 0,
    TOP_LEFT: 1,
    TOP_RIGHT: 2,
    TOP: 3,
    LEFT: 16,
    BOTTOM_LEFT: 17,
    BOTTOM_RIGHT: 18,
    BOTTOM: 19,
    RIGHT: 32,
    INNER_TOP_LEFT: 33,
    INNER_TOP_RIGHT: 34,
    CENTER: 35,
  },

  // Dirt tiles
  DIRT: {
    FULL: 4,
    TOP_LEFT: 5,
    TOP_RIGHT: 6,
    TOP: 7,
    LEFT: 20,
    BOTTOM_LEFT: 21,
    BOTTOM_RIGHT: 22,
    BOTTOM: 23,
  },

  // Water tiles
  WATER: {
    FULL: 8,
    TOP_LEFT: 9,
    TOP_RIGHT: 10,
    TOP: 11,
    LEFT: 24,
    BOTTOM_LEFT: 25,
    BOTTOM_RIGHT: 26,
    BOTTOM: 27,
    // Animated frames
    FRAME_1: 8,
    FRAME_2: 40,
    FRAME_3: 41,
    FRAME_4: 42,
  },

  // Sand tiles
  SAND: {
    FULL: 12,
    TOP_LEFT: 13,
    TOP_RIGHT: 14,
    TOP: 15,
    LEFT: 28,
    BOTTOM_LEFT: 29,
    BOTTOM_RIGHT: 30,
    BOTTOM: 31,
  },

  // Cliff tiles (for elevation faces)
  CLIFF: {
    FRONT: 36,         // Main cliff face (south-facing)
    LEFT: 37,          // Left cliff face (west-facing, darker)
    RIGHT: 38,         // Right cliff face (east-facing, lighter)
    FRONT_LEFT: 39,    // Corner
    FRONT_RIGHT: 43,   // Corner
    TOP: 44,           // Cliff top edge
    BOTTOM_LEFT: 45,   // Bottom corner
    BOTTOM_RIGHT: 46,  // Bottom corner
  },

  // Path/road tiles
  PATH: {
    VERTICAL: 47,
    HORIZONTAL: 48,
    CROSS: 49,
    END_NORTH: 50,
    END_SOUTH: 51,
    END_EAST: 52,
    END_WEST: 53,
    CORNER_NE: 54,
    CORNER_NW: 55,
    CORNER_SE: 56,
    CORNER_SW: 57,
  },
};

/**
 * Decoration tile indices
 */
export const DECORATION_TILES = {
  // Trees (tall sprites)
  TREES: {
    OAK: 0,
    OAK_SHADOW: 1,
    PINE: 2,
    PINE_SHADOW: 3,
    DEAD: 4,
    PALM: 5,
    WILLOW: 6,
    FRUIT: 7,
  },

  // Bushes
  BUSHES: {
    GREEN_LARGE: 8,
    GREEN_SMALL: 9,
    RED_BERRY: 10,
    BLUE_BERRY: 11,
    FLOWER_BUSH: 12,
  },

  // Flowers
  FLOWERS: {
    RED: 16,
    YELLOW: 17,
    WHITE: 18,
    BLUE: 19,
    PURPLE: 20,
    MIXED: 21,
  },

  // Rocks
  ROCKS: {
    LARGE: 24,
    MEDIUM: 25,
    SMALL: 26,
    CLUSTER: 27,
    MOSSY: 28,
  },

  // Grass tufts (small decorations)
  GRASS_TUFTS: {
    TUFT_1: 32,
    TUFT_2: 33,
    TUFT_3: 34,
    TUFT_4: 35,
    TALL: 36,
    CATTAIL: 37,
  },

  // Mushrooms
  MUSHROOMS: {
    RED: 40,
    BROWN: 41,
    CLUSTER: 42,
    GLOWING: 43, // Could be animated
  },

  // Other objects
  OBJECTS: {
    CAMPFIRE: 48,      // Animated
    CAMPFIRE_UNLIT: 49,
    CHEST: 50,
    CHEST_OPEN: 51,
    SIGN_POST: 52,
    WELL: 53,
    FENCE_V: 54,
    FENCE_H: 55,
    BRIDGE: 56,
  },
};

// ============================================================================
// Auto-Tile Rulesets
// ============================================================================

/**
 * 4-bit bitmask auto-tile rules for grass terrain
 * Checks 4 cardinal neighbors (N, E, S, W)
 */
export const GRASS_AUTOTILE_RULES: AutoTileRuleset = {
  id: 'grass-4bit',
  name: 'Grass Auto-Tile (4-bit)',
  mode: '4bit',
  tilesetId: 'terrain-iso-v1',
  terrainType: 'grass',
  bitmaskToTile: {
    0b0000: TERRAIN_TILES.GRASS.FULL,      // No neighbors (isolated)
    0b0001: TERRAIN_TILES.GRASS.TOP,       // North only
    0b0010: TERRAIN_TILES.GRASS.RIGHT,     // East only
    0b0011: TERRAIN_TILES.GRASS.TOP_RIGHT, // North + East
    0b0100: TERRAIN_TILES.GRASS.BOTTOM,    // South only
    0b0101: TERRAIN_TILES.GRASS.CENTER,    // North + South (vertical)
    0b0110: TERRAIN_TILES.GRASS.BOTTOM_RIGHT, // South + East
    0b0111: TERRAIN_TILES.GRASS.INNER_TOP_RIGHT, // N + E + S
    0b1000: TERRAIN_TILES.GRASS.LEFT,      // West only
    0b1001: TERRAIN_TILES.GRASS.TOP_LEFT,  // North + West
    0b1010: TERRAIN_TILES.GRASS.CENTER,    // East + West (horizontal)
    0b1011: TERRAIN_TILES.GRASS.INNER_TOP_LEFT, // N + E + W
    0b1100: TERRAIN_TILES.GRASS.BOTTOM_LEFT, // South + West
    0b1101: TERRAIN_TILES.GRASS.CENTER,    // N + S + W
    0b1110: TERRAIN_TILES.GRASS.CENTER,    // E + S + W
    0b1111: TERRAIN_TILES.GRASS.CENTER,    // All neighbors (center)
  },
  connectsTo: ['grass', 'path'], // What terrain types this connects to
};

/**
 * Auto-tile rules for dirt terrain
 */
export const DIRT_AUTOTILE_RULES: AutoTileRuleset = {
  id: 'dirt-4bit',
  name: 'Dirt Auto-Tile (4-bit)',
  mode: '4bit',
  tilesetId: 'terrain-iso-v1',
  terrainType: 'dirt',
  bitmaskToTile: {
    0b0000: TERRAIN_TILES.DIRT.FULL,
    0b0001: TERRAIN_TILES.DIRT.TOP,
    0b0010: TERRAIN_TILES.DIRT.FULL,
    0b0011: TERRAIN_TILES.DIRT.TOP_RIGHT,
    0b0100: TERRAIN_TILES.DIRT.BOTTOM,
    0b0101: TERRAIN_TILES.DIRT.FULL,
    0b0110: TERRAIN_TILES.DIRT.BOTTOM_RIGHT,
    0b0111: TERRAIN_TILES.DIRT.FULL,
    0b1000: TERRAIN_TILES.DIRT.LEFT,
    0b1001: TERRAIN_TILES.DIRT.TOP_LEFT,
    0b1010: TERRAIN_TILES.DIRT.FULL,
    0b1011: TERRAIN_TILES.DIRT.FULL,
    0b1100: TERRAIN_TILES.DIRT.BOTTOM_LEFT,
    0b1101: TERRAIN_TILES.DIRT.FULL,
    0b1110: TERRAIN_TILES.DIRT.FULL,
    0b1111: TERRAIN_TILES.DIRT.FULL,
  },
  connectsTo: ['dirt', 'path'],
};

/**
 * Auto-tile rules for water (animated)
 */
export const WATER_AUTOTILE_RULES: AutoTileRuleset = {
  id: 'water-4bit',
  name: 'Water Auto-Tile (4-bit)',
  mode: '4bit',
  tilesetId: 'terrain-iso-v1',
  terrainType: 'water',
  bitmaskToTile: {
    0b0000: TERRAIN_TILES.WATER.FULL,
    0b0001: TERRAIN_TILES.WATER.TOP,
    0b0010: TERRAIN_TILES.WATER.FULL,
    0b0011: TERRAIN_TILES.WATER.TOP_RIGHT,
    0b0100: TERRAIN_TILES.WATER.BOTTOM,
    0b0101: TERRAIN_TILES.WATER.FULL,
    0b0110: TERRAIN_TILES.WATER.BOTTOM_RIGHT,
    0b0111: TERRAIN_TILES.WATER.FULL,
    0b1000: TERRAIN_TILES.WATER.LEFT,
    0b1001: TERRAIN_TILES.WATER.TOP_LEFT,
    0b1010: TERRAIN_TILES.WATER.FULL,
    0b1011: TERRAIN_TILES.WATER.FULL,
    0b1100: TERRAIN_TILES.WATER.BOTTOM_LEFT,
    0b1101: TERRAIN_TILES.WATER.FULL,
    0b1110: TERRAIN_TILES.WATER.FULL,
    0b1111: TERRAIN_TILES.WATER.FULL,
  },
  connectsTo: ['water'],
  // Animation configuration
  animated: true,
  animationFrames: [
    TERRAIN_TILES.WATER.FRAME_1,
    TERRAIN_TILES.WATER.FRAME_2,
    TERRAIN_TILES.WATER.FRAME_3,
    TERRAIN_TILES.WATER.FRAME_4,
  ],
  animationDuration: 500, // ms per frame
};

// ============================================================================
// Cliff Configuration
// ============================================================================

/**
 * Cliff rendering configuration for the terrain tileset
 * faceSprites maps height difference to tile index
 */
export const TERRAIN_CLIFF_CONFIG: CliffRenderConfig = {
  elevationHeight: 16, // Pixels per elevation level
  cliffTilesetId: 'terrain-iso-v1',
  faceSprites: {
    // Height difference -> tile index mapping
    front: { 1: TERRAIN_TILES.CLIFF.FRONT, 2: TERRAIN_TILES.CLIFF.FRONT, 3: TERRAIN_TILES.CLIFF.FRONT },
    left: { 1: TERRAIN_TILES.CLIFF.LEFT, 2: TERRAIN_TILES.CLIFF.LEFT, 3: TERRAIN_TILES.CLIFF.LEFT },
    right: { 1: TERRAIN_TILES.CLIFF.RIGHT, 2: TERRAIN_TILES.CLIFF.RIGHT, 3: TERRAIN_TILES.CLIFF.RIGHT },
    frontLeft: { 1: TERRAIN_TILES.CLIFF.FRONT_LEFT, 2: TERRAIN_TILES.CLIFF.FRONT_LEFT, 3: TERRAIN_TILES.CLIFF.FRONT_LEFT },
    frontRight: { 1: TERRAIN_TILES.CLIFF.FRONT_RIGHT, 2: TERRAIN_TILES.CLIFF.FRONT_RIGHT, 3: TERRAIN_TILES.CLIFF.FRONT_RIGHT },
    backLeft: { 1: TERRAIN_TILES.CLIFF.BOTTOM_LEFT, 2: TERRAIN_TILES.CLIFF.BOTTOM_LEFT, 3: TERRAIN_TILES.CLIFF.BOTTOM_LEFT },
    backRight: { 1: TERRAIN_TILES.CLIFF.BOTTOM_RIGHT, 2: TERRAIN_TILES.CLIFF.BOTTOM_RIGHT, 3: TERRAIN_TILES.CLIFF.BOTTOM_RIGHT },
  },
  faceShading: {
    front: 0.85,       // Slightly shaded
    left: 0.65,        // Darker (away from sun)
    right: 1.0,        // Full brightness (toward sun)
    frontLeft: 0.75,   // In between
    frontRight: 0.92,  // Slightly lit
    backLeft: 0.7,     // Back corner, darker
    backRight: 0.95,   // Back corner, slightly lit
  },
};

// ============================================================================
// Tile Properties
// ============================================================================

/**
 * Properties for different terrain types
 */
export const TILE_PROPERTIES: Record<string, TileProperties> = {
  grass: {
    name: 'Grass',
    terrainType: 'grass',
    walkable: true,
    movementCost: 1.0,
  },
  dirt: {
    name: 'Dirt',
    terrainType: 'dirt',
    walkable: true,
    movementCost: 1.0,
  },
  water: {
    name: 'Water',
    terrainType: 'water',
    walkable: false,
    movementCost: Infinity,
    animationFrames: [
      TERRAIN_TILES.WATER.FRAME_1,
      TERRAIN_TILES.WATER.FRAME_2,
      TERRAIN_TILES.WATER.FRAME_3,
      TERRAIN_TILES.WATER.FRAME_4,
    ],
    animationDuration: 500,
  },
  sand: {
    name: 'Sand',
    terrainType: 'sand',
    walkable: true,
    movementCost: 1.5, // Slower on sand
  },
  path: {
    name: 'Path',
    terrainType: 'path',
    walkable: true,
    movementCost: 0.8, // Faster on paths
  },
  cliff: {
    name: 'Cliff Face',
    terrainType: 'cliff',
    walkable: false,
    movementCost: Infinity,
  },
};

// ============================================================================
// Sample Map Creation
// ============================================================================

/**
 * Create a sample tilemap demonstrating the tileset
 */
export function createSampleMap(): TileMap {
  const width = 20;
  const height = 15;

  // Create ground layer with grass
  const groundLayer: TileMapLayer = {
    id: 'ground',
    name: 'Ground',
    type: 'tile',
    zIndex: 0,
    visible: true,
    opacity: 1,
    tiles: {},
  };

  // Create decoration layer
  const decorationLayer: TileMapLayer = {
    id: 'decorations',
    name: 'Decorations',
    type: 'object',
    zIndex: 1,
    visible: true,
    opacity: 1,
    tiles: {},
  };

  // Fill ground with grass
  for (let col = 0; col < width; col++) {
    for (let row = 0; row < height; row++) {
      const key = `${col},${row}`;

      // Default grass with some elevation variation
      let elevation = 0;

      // Create a hill in the center
      const distFromCenter = Math.sqrt(
        Math.pow(col - width / 2, 2) + Math.pow(row - height / 2, 2)
      );
      if (distFromCenter < 4) {
        elevation = Math.round(3 - distFromCenter);
      }

      // Create a water pond
      if (col >= 2 && col <= 5 && row >= 2 && row <= 4) {
        groundLayer.tiles[key] = {
          tilesetId: 'terrain-iso-v1',
          tileIndex: TERRAIN_TILES.WATER.FULL,
          elevation: 0,
        };
        continue;
      }

      // Add some dirt patches
      if ((col + row) % 7 === 0) {
        groundLayer.tiles[key] = {
          tilesetId: 'terrain-iso-v1',
          tileIndex: TERRAIN_TILES.DIRT.FULL,
          elevation,
        };
        continue;
      }

      // Default grass
      groundLayer.tiles[key] = {
        tilesetId: 'terrain-iso-v1',
        tileIndex: TERRAIN_TILES.GRASS.FULL,
        elevation,
      };
    }
  }

  // Add some decorations
  const decorationPositions = [
    { col: 1, row: 1, tile: DECORATION_TILES.TREES.OAK },
    { col: 15, row: 2, tile: DECORATION_TILES.TREES.PINE },
    { col: 8, row: 12, tile: DECORATION_TILES.TREES.OAK },
    { col: 17, row: 10, tile: DECORATION_TILES.BUSHES.GREEN_LARGE },
    { col: 3, row: 8, tile: DECORATION_TILES.BUSHES.RED_BERRY },
    { col: 12, row: 5, tile: DECORATION_TILES.FLOWERS.MIXED },
    { col: 14, row: 14, tile: DECORATION_TILES.ROCKS.LARGE },
    { col: 6, row: 10, tile: DECORATION_TILES.GRASS_TUFTS.TUFT_1 },
    { col: 7, row: 11, tile: DECORATION_TILES.GRASS_TUFTS.TUFT_2 },
    { col: 18, row: 5, tile: DECORATION_TILES.MUSHROOMS.RED },
  ];

  for (const deco of decorationPositions) {
    const key = `${deco.col},${deco.row}`;
    decorationLayer.tiles[key] = {
      tilesetId: 'decorations-iso-v1',
      tileIndex: deco.tile,
    };
  }

  const now = Date.now();
  return {
    id: 'sample-map',
    name: 'Sample Isometric Map',
    width,
    height,
    tileWidth: 64,
    tileHeight: 32,
    layers: [groundLayer, decorationLayer],
    tilesets: [TERRAIN_TILESET, DECORATION_TILESET],
    backgroundColor: '#87CEEB', // Sky blue
    properties: {
      theme: 'grassland',
      time: 'day',
    },
    cliffTileConfig: {
      tilesetId: 'terrain-iso-v1',
      frontFaceIndex: TERRAIN_TILES.CLIFF.FRONT,
      leftFaceIndex: TERRAIN_TILES.CLIFF.LEFT,
      rightFaceIndex: TERRAIN_TILES.CLIFF.RIGHT,
    },
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// Entity Templates
// ============================================================================

/**
 * Character entity templates using the character tileset
 */
export const CHARACTER_TEMPLATES = {
  player: {
    type: 'character' as const,
    name: 'Player',
    sprite: {
      tilesetId: 'characters-iso-v1',
      frameIndex: 0,
      width: 32,
      height: 48,
      anchor: { x: 0.5, y: 1 }, // Bottom center
      opacity: 1,
      animations: {
        idleSouth: {
          name: 'idleSouth',
          frames: [0, 1, 2, 3],
          frameDuration: 200,
          loop: true,
        },
        idleNorth: {
          name: 'idleNorth',
          frames: [12, 13, 14, 15],
          frameDuration: 200,
          loop: true,
        },
        walkSouth: {
          name: 'walkSouth',
          frames: [24, 25, 26, 27, 28, 29],
          frameDuration: 100,
          loop: true,
        },
        walkNorth: {
          name: 'walkNorth',
          frames: [36, 37, 38, 39, 40, 41],
          frameDuration: 100,
          loop: true,
        },
        walkEast: {
          name: 'walkEast',
          frames: [48, 49, 50, 51, 52, 53],
          frameDuration: 100,
          loop: true,
        },
        walkWest: {
          name: 'walkWest',
          frames: [60, 61, 62, 63, 64, 65],
          frameDuration: 100,
          loop: true,
        },
      },
    },
    collision: {
      type: 'solid' as const,
      bounds: { x: -8, y: -8, width: 16, height: 16 },
    },
    tags: ['player', 'controllable'],
  },

  npc: {
    type: 'character' as const,
    name: 'Villager',
    sprite: {
      tilesetId: 'characters-iso-v1',
      frameIndex: 4, // Different character sprite
      width: 32,
      height: 48,
      anchor: { x: 0.5, y: 1 },
      opacity: 1,
      animations: {
        idle: {
          name: 'idle',
          frames: [4, 5, 6, 7],
          frameDuration: 300,
          loop: true,
        },
      },
    },
    collision: {
      type: 'solid' as const,
      bounds: { x: -8, y: -8, width: 16, height: 16 },
    },
    tags: ['npc', 'interactable'],
  },

  chest: {
    type: 'object' as const,
    name: 'Treasure Chest',
    sprite: {
      tilesetId: 'decorations-iso-v1',
      frameIndex: DECORATION_TILES.OBJECTS.CHEST,
      width: 32,
      height: 32,
      anchor: { x: 0.5, y: 1 },
      opacity: 1,
      animations: {
        open: {
          name: 'open',
          frames: [DECORATION_TILES.OBJECTS.CHEST, DECORATION_TILES.OBJECTS.CHEST_OPEN],
          frameDuration: 200,
          loop: false,
        },
      },
    },
    collision: {
      type: 'solid' as const,
      bounds: { x: -12, y: -8, width: 24, height: 16 },
    },
    defaultData: {
      isOpen: false,
      contents: [],
    },
    tags: ['object', 'interactable', 'container'],
  },
};

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Get tile properties by terrain type
 */
export function getTileProperties(terrainType: string): TileProperties | undefined {
  return TILE_PROPERTIES[terrainType];
}

/**
 * Check if a tile type is walkable
 */
export function isTerrainWalkable(terrainType: string): boolean {
  return TILE_PROPERTIES[terrainType]?.walkable ?? false;
}

/**
 * Get movement cost for a terrain type
 */
export function getMovementCost(terrainType: string): number {
  return TILE_PROPERTIES[terrainType]?.movementCost ?? 1.0;
}

/**
 * Get auto-tile ruleset for a terrain type
 */
export function getAutoTileRuleset(terrainType: string): AutoTileRuleset | undefined {
  switch (terrainType) {
    case 'grass':
      return GRASS_AUTOTILE_RULES;
    case 'dirt':
      return DIRT_AUTOTILE_RULES;
    case 'water':
      return WATER_AUTOTILE_RULES;
    default:
      return undefined;
  }
}

export default {
  TERRAIN_TILESET,
  DECORATION_TILESET,
  CHARACTER_TILESET,
  TERRAIN_TILES,
  DECORATION_TILES,
  GRASS_AUTOTILE_RULES,
  DIRT_AUTOTILE_RULES,
  WATER_AUTOTILE_RULES,
  TERRAIN_CLIFF_CONFIG,
  TILE_PROPERTIES,
  CHARACTER_TEMPLATES,
  createSampleMap,
  getTileProperties,
  isTerrainWalkable,
  getMovementCost,
  getAutoTileRuleset,
};

/**
 * Meadow Quest - Test Game Scenario
 *
 * A simple top-down exploration game for testing the gamemap widget suite:
 *   - Sprite Tile Studio  (tiles/layers)
 *   - Collision Editor     (walkability)
 *   - Character Controller (entities/movement)
 *   - Game Runner          (scenarios/triggers/fog/events)
 *
 * Map: 20x15 tiles
 * Goal: Navigate from the village to find the hilltop treasure
 */

import type { TileMap, TileMapLayer, Tile, TilesetDefinition } from '../../../../types/tileMap';
import type { MapEntity, MapEntityTemplate } from '../../../../types/mapLayer';
import {
  TERRAIN_TILESET,
  DECORATION_TILESET,
  CHARACTER_TILESET,
  TERRAIN_TILES,
  DECORATION_TILES,
  CHARACTER_TEMPLATES,
} from '../../../../assets/tilesets/sampleTilesetConfig';

// ============================================================================
// Scenario Types
// ============================================================================

export interface TriggerZone {
  id: string;
  name: string;
  region: { col: number; row: number }[];
  message: string;
  oneShot: boolean; // fire only once?
  eventType: string;
  data?: Record<string, unknown>;
}

export interface GameScenario {
  id: string;
  name: string;
  description: string;
  version: string;
  tileMap: TileMap;
  collisionMap: Record<string, 'passable' | 'solid' | 'water' | 'trigger'>;
  entities: MapEntity[];
  triggerZones: TriggerZone[];
  playerSpawn: { col: number; row: number };
  fogOfWar: {
    enabled: boolean;
    revealRadius: number;
  };
  objectives: {
    id: string;
    description: string;
    completed: boolean;
  }[];
}

// ============================================================================
// Helper: tile shorthand
// ============================================================================

const T = TERRAIN_TILES;
const D = DECORATION_TILES;
const tId = 'terrain-iso-v1';
const dId = 'decorations-iso-v1';

function tile(tilesetId: string, tileIndex: number, elevation = 0): Tile {
  return { tilesetId, tileIndex, elevation };
}

// ============================================================================
// Build the Map
// ============================================================================

function buildGroundLayer(): TileMapLayer {
  const W = 20;
  const H = 15;
  const tiles: Record<string, Tile> = {};

  // Fill everything with grass
  for (let c = 0; c < W; c++) {
    for (let r = 0; r < H; r++) {
      tiles[`${c},${r}`] = tile(tId, T.GRASS.FULL);
    }
  }

  // ---- Water pond (3,2)-(5,4) ----
  for (let c = 3; c <= 5; c++) {
    for (let r = 2; r <= 4; r++) {
      tiles[`${c},${r}`] = tile(tId, T.WATER.FULL);
    }
  }

  // ---- Sand beach around pond ----
  const sandPositions = [
    [2, 2], [2, 3], [2, 4], [2, 5],
    [3, 1], [4, 1], [5, 1],
    [6, 2], [6, 3], [6, 4],
    [3, 5], [4, 5], [5, 5],
  ];
  for (const [c, r] of sandPositions) {
    if (tiles[`${c},${r}`]?.tileIndex !== T.WATER.FULL) {
      tiles[`${c},${r}`] = tile(tId, T.SAND.FULL);
    }
  }

  // ---- Dirt path winding from (1,13) northeast to (17,2) ----
  const pathTiles = [
    // Start: village area
    [1, 13], [2, 13], [1, 12], [2, 12],
    // North through meadow
    [2, 11], [2, 10], [3, 10], [3, 9], [4, 9], [4, 8], [5, 8],
    [5, 7], [6, 7], [6, 6], [7, 6], [7, 5], [8, 5], [8, 4],
    // East toward hill
    [9, 4], [9, 3], [10, 3], [10, 2], [11, 2], [12, 2],
    [13, 2], [14, 2], [15, 2], [16, 2], [17, 2],
    // Branch to guard area
    [8, 6], [9, 6], [10, 6],
  ];
  for (const [c, r] of pathTiles) {
    tiles[`${c},${r}`] = tile(tId, T.DIRT.FULL);
  }

  // ---- Elevated hilltop at northeast corner ----
  const hillTiles = [
    { c: 15, r: 0, e: 2 }, { c: 16, r: 0, e: 2 }, { c: 17, r: 0, e: 2 }, { c: 18, r: 0, e: 2 },
    { c: 15, r: 1, e: 2 }, { c: 16, r: 1, e: 2 }, { c: 17, r: 1, e: 2 }, { c: 18, r: 1, e: 2 },
    { c: 16, r: 2, e: 1 }, { c: 17, r: 2, e: 1 }, { c: 18, r: 2, e: 1 },
    { c: 15, r: 2, e: 1 },
    { c: 14, r: 1, e: 1 }, { c: 14, r: 0, e: 1 },
    { c: 19, r: 0, e: 1 }, { c: 19, r: 1, e: 1 }, { c: 19, r: 2, e: 1 },
  ];
  for (const h of hillTiles) {
    tiles[`${h.c},${h.r}`] = tile(tId, T.GRASS.FULL, h.e);
  }
  // Treasure clearing on hill - dirt
  tiles['17,2'] = tile(tId, T.DIRT.FULL, 1);
  tiles['16,2'] = tile(tId, T.DIRT.FULL, 1);

  return {
    id: 'ground',
    name: 'Ground',
    type: 'tile',
    zIndex: 0,
    visible: true,
    opacity: 1,
    tiles,
  };
}

function buildDecorationLayer(): TileMapLayer {
  const tiles: Record<string, Tile> = {};

  // Trees
  const trees = [
    { c: 0, r: 0, t: D.TREES.OAK },
    { c: 2, r: 7, t: D.TREES.PINE },
    { c: 8, r: 12, t: D.TREES.OAK },
    { c: 12, r: 9, t: D.TREES.PINE },
    { c: 19, r: 5, t: D.TREES.OAK },
    { c: 13, r: 13, t: D.TREES.PINE },
    { c: 0, r: 6, t: D.TREES.PALM },
    { c: 18, r: 8, t: D.TREES.OAK },
    { c: 7, r: 0, t: D.TREES.PINE },
    { c: 11, r: 11, t: D.TREES.OAK },
  ];
  for (const tr of trees) {
    tiles[`${tr.c},${tr.r}`] = tile(dId, tr.t);
  }

  // Bushes & flowers
  tiles['4,7'] = tile(dId, D.BUSHES.GREEN_LARGE);
  tiles['14,4'] = tile(dId, D.BUSHES.RED_BERRY);
  tiles['9,11'] = tile(dId, D.FLOWERS.MIXED);
  tiles['6,1'] = tile(dId, D.FLOWERS.YELLOW);
  tiles['16,5'] = tile(dId, D.FLOWERS.RED);

  // Rocks
  tiles['11,0'] = tile(dId, D.ROCKS.LARGE);
  tiles['0,10'] = tile(dId, D.ROCKS.MEDIUM);
  tiles['17,11'] = tile(dId, D.ROCKS.SMALL);

  // Mushrooms
  tiles['1, 5'] = tile(dId, D.MUSHROOMS.RED);

  // Sign post at village entrance
  tiles['0,12'] = tile(dId, D.OBJECTS.SIGN_POST);

  // Bridge (over water approach)
  tiles['6,3'] = tile(dId, D.OBJECTS.BRIDGE);

  return {
    id: 'decorations',
    name: 'Decorations',
    type: 'object',
    zIndex: 1,
    visible: true,
    opacity: 1,
    tiles,
  };
}

// ============================================================================
// Collision Map
// ============================================================================

function buildCollisionMap(): Record<string, 'passable' | 'solid' | 'water' | 'trigger'> {
  const collision: Record<string, 'passable' | 'solid' | 'water' | 'trigger'> = {};
  const W = 20;
  const H = 15;

  // Default: everything passable
  for (let c = 0; c < W; c++) {
    for (let r = 0; r < H; r++) {
      collision[`${c},${r}`] = 'passable';
    }
  }

  // Water: impassable
  for (let c = 3; c <= 5; c++) {
    for (let r = 2; r <= 4; r++) {
      collision[`${c},${r}`] = 'water';
    }
  }

  // Trees: solid (from decoration layer)
  const treeCols = [
    [0, 0], [2, 7], [8, 12], [12, 9], [19, 5],
    [13, 13], [0, 6], [18, 8], [7, 0], [11, 11],
  ];
  for (const [c, r] of treeCols) {
    collision[`${c},${r}`] = 'solid';
  }

  // Rocks: solid
  collision['11,0'] = 'solid';
  collision['0,10'] = 'solid';
  collision['17,11'] = 'solid';

  // Sign post: solid
  collision['0,12'] = 'solid';

  // Trigger zones
  // Pond approach
  for (const pos of [[3, 5], [4, 5], [5, 5], [6, 4], [6, 3], [6, 2]]) {
    collision[`${pos[0]},${pos[1]}`] = 'trigger';
  }
  // Hilltop entrance
  for (const pos of [[14, 2], [15, 2], [14, 1]]) {
    collision[`${pos[0]},${pos[1]}`] = 'trigger';
  }
  // Treasure zone
  collision['17,2'] = 'trigger';
  // Village entrance
  collision['1,12'] = 'trigger';
  collision['2,12'] = 'trigger';

  return collision;
}

// ============================================================================
// Entities
// ============================================================================

function buildEntities(): MapEntity[] {
  const now = Date.now();

  const player: MapEntity = {
    id: `player-${now.toString(36)}`,
    type: 'character',
    name: 'Hero',
    position: { col: 1, row: 13, elevation: 0 },
    offset: { x: 0, y: 0 },
    facing: 'north',
    sprite: {
      ...CHARACTER_TEMPLATES.player.sprite,
      currentAnimation: undefined,
    },
    collision: CHARACTER_TEMPLATES.player.collision,
    zIndex: null,
    visible: true,
    interactive: true,
    data: { isPlayer: true, hp: 100, maxHp: 100 },
    tags: ['player', 'controllable'],
  };

  const sage: MapEntity = {
    id: `sage-${now.toString(36)}`,
    type: 'character',
    name: 'Old Sage',
    position: { col: 5, row: 6, elevation: 0 },
    offset: { x: 0, y: 0 },
    facing: 'south',
    sprite: {
      ...CHARACTER_TEMPLATES.npc.sprite,
      currentAnimation: undefined,
    },
    collision: CHARACTER_TEMPLATES.npc.collision,
    zIndex: null,
    visible: true,
    interactive: true,
    data: {
      dialogue: [
        'Greetings, traveler!',
        'The ancient treasure lies atop the hill to the northeast.',
        'Follow the path... but beware the waters.',
      ],
    },
    tags: ['npc', 'interactable', 'sage'],
  };

  const guard: MapEntity = {
    id: `guard-${now.toString(36)}`,
    type: 'character',
    name: 'Bridge Guard',
    position: { col: 10, row: 5, elevation: 0 },
    offset: { x: 0, y: 0 },
    facing: 'west',
    sprite: {
      ...CHARACTER_TEMPLATES.npc.sprite,
      currentAnimation: undefined,
    },
    collision: CHARACTER_TEMPLATES.npc.collision,
    zIndex: null,
    visible: true,
    interactive: true,
    data: {
      dialogue: [
        'Halt! The path ahead is treacherous.',
        'Only the brave continue to the hilltop.',
      ],
    },
    tags: ['npc', 'interactable', 'guard'],
  };

  const chest: MapEntity = {
    id: `chest-${now.toString(36)}`,
    type: 'object',
    name: 'Ancient Treasure',
    position: { col: 17, row: 2, elevation: 1 },
    offset: { x: 0, y: 0 },
    facing: 'south',
    sprite: {
      ...CHARACTER_TEMPLATES.chest.sprite,
      currentAnimation: undefined,
    },
    collision: CHARACTER_TEMPLATES.chest.collision,
    zIndex: null,
    visible: true,
    interactive: true,
    data: { isOpen: false, contents: ['Golden Crown', 'Map Fragment'] },
    tags: ['object', 'interactable', 'container', 'objective'],
  };

  const signPost: MapEntity = {
    id: `sign-${now.toString(36)}`,
    type: 'object',
    name: 'Village Sign',
    position: { col: 0, row: 12, elevation: 0 },
    offset: { x: 0, y: 0 },
    facing: 'east',
    sprite: {
      tilesetId: dId,
      frameIndex: D.OBJECTS.SIGN_POST,
      width: 32,
      height: 32,
      anchor: { x: 0.5, y: 1 },
      opacity: 1,
      animations: {},
    },
    collision: { type: 'solid', bounds: { x: -8, y: -8, width: 16, height: 16 } },
    zIndex: null,
    visible: true,
    interactive: true,
    data: { text: 'Welcome to Meadow Village\nFollow the path north to adventure!' },
    tags: ['object', 'interactable', 'sign'],
  };

  return [player, sage, guard, chest, signPost];
}

// ============================================================================
// Trigger Zones
// ============================================================================

function buildTriggerZones(): TriggerZone[] {
  return [
    {
      id: 'trigger-village-entrance',
      name: 'Village Entrance',
      region: [{ col: 1, row: 12 }, { col: 2, row: 12 }],
      message: 'You stand at the entrance of Meadow Village. A winding path leads north.',
      oneShot: true,
      eventType: 'trigger:zone',
      data: { zone: 'village', sound: 'chime' },
    },
    {
      id: 'trigger-pond-approach',
      name: 'Pond Approach',
      region: [
        { col: 3, row: 5 }, { col: 4, row: 5 }, { col: 5, row: 5 },
        { col: 6, row: 4 }, { col: 6, row: 3 }, { col: 6, row: 2 },
      ],
      message: 'A serene pond glistens in the sunlight. An old sage tends the shore nearby.',
      oneShot: true,
      eventType: 'trigger:zone',
      data: { zone: 'pond', hint: 'Talk to the sage' },
    },
    {
      id: 'trigger-hilltop-entrance',
      name: 'Hilltop Entrance',
      region: [{ col: 14, row: 2 }, { col: 15, row: 2 }, { col: 14, row: 1 }],
      message: 'The terrain rises beneath your feet. You are climbing toward the hilltop...',
      oneShot: false,
      eventType: 'trigger:zone',
      data: { zone: 'hilltop', elevation: 'ascending' },
    },
    {
      id: 'trigger-treasure-zone',
      name: 'Treasure Discovery',
      region: [{ col: 17, row: 2 }],
      message: 'You found the Ancient Treasure! The golden crown gleams in the light!',
      oneShot: true,
      eventType: 'trigger:objective',
      data: { objective: 'find-treasure', reward: 'Golden Crown' },
    },
  ];
}

// ============================================================================
// Assemble Full Scenario
// ============================================================================

export function createMeadowQuestScenario(): GameScenario {
  const groundLayer = buildGroundLayer();
  const decorationLayer = buildDecorationLayer();
  const now = Date.now();

  const tileMap: TileMap = {
    id: 'meadow-quest',
    name: 'Meadow Quest',
    width: 20,
    height: 15,
    tileWidth: 64,
    tileHeight: 32,
    layers: [groundLayer, decorationLayer],
    tilesets: [TERRAIN_TILESET, DECORATION_TILESET, CHARACTER_TILESET],
    backgroundColor: '#87CEEB',
    properties: {
      theme: 'grassland',
      time: 'day',
      scenario: 'meadow-quest',
    },
    cliffTileConfig: {
      tilesetId: tId,
      frontFaceIndex: T.CLIFF.FRONT,
      leftFaceIndex: T.CLIFF.LEFT,
      rightFaceIndex: T.CLIFF.RIGHT,
    },
    elevationHeight: 16,
    createdAt: now,
    updatedAt: now,
  };

  return {
    id: 'meadow-quest',
    name: 'Meadow Quest',
    description: 'Navigate from Meadow Village to find the ancient treasure on the hilltop. Talk to the Sage, avoid the waters, and follow the winding path northeast.',
    version: '1.0.0',
    tileMap,
    collisionMap: buildCollisionMap(),
    entities: buildEntities(),
    triggerZones: buildTriggerZones(),
    playerSpawn: { col: 1, row: 13 },
    fogOfWar: {
      enabled: true,
      revealRadius: 3,
    },
    objectives: [
      { id: 'talk-sage', description: 'Talk to the Old Sage', completed: false },
      { id: 'reach-hilltop', description: 'Reach the hilltop', completed: false },
      { id: 'find-treasure', description: 'Find the Ancient Treasure', completed: false },
    ],
  };
}

export default createMeadowQuestScenario;

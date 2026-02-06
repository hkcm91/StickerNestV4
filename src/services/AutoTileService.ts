/**
 * StickerNest - Auto-Tile Service
 *
 * Automatic tile selection based on neighboring tiles using bitmask matching.
 * Supports:
 * - 4-bit (16 tile) minimal sets
 * - 8-bit (47 tile) blob/corner sets
 * - Terrain transitions between different tile types
 * - Height-aware auto-tiling for cliff edges
 *
 * Bitmask Systems:
 *
 * 4-bit (Cardinal directions only):
 * ```
 *       N(1)
 *        |
 * W(8)--[ ]--E(2)
 *        |
 *       S(4)
 * ```
 * Range: 0-15 (16 possible tiles)
 *
 * 8-bit (All 8 directions):
 * ```
 * NW(128)  N(1)  NE(2)
 *       \  |  /
 *  W(64)--[ ]--E(4)
 *       /  |  \
 * SW(32)  S(16) SE(8)
 * ```
 * However, for the standard 47-tile "blob" tileset, corners only count
 * when BOTH adjacent cardinals are filled. This reduces 256 possibilities
 * to just 47 unique tile configurations.
 */

import { TileMapLayer, Tile, tileKey, getTileAt } from '../types/tileMap';

// ============================================================================
// Types
// ============================================================================

/** Neighbor positions for bitmask calculation */
export type NeighborPosition = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw';

/**
 * 4-direction bitmask (simpler, 16 tiles)
 * Used for basic terrain auto-tiling where corners don't matter
 */
export interface Bitmask4 {
  /** North neighbor matches */
  north: boolean;
  /** East neighbor matches */
  east: boolean;
  /** South neighbor matches */
  south: boolean;
  /** West neighbor matches */
  west: boolean;
}

/**
 * 8-direction bitmask (full blob, 47 tiles)
 * Used for detailed terrain auto-tiling with corner awareness
 */
export interface Bitmask8 extends Bitmask4 {
  /** North-east neighbor matches */
  northEast: boolean;
  /** South-east neighbor matches */
  southEast: boolean;
  /** South-west neighbor matches */
  southWest: boolean;
  /** North-west neighbor matches */
  northWest: boolean;
}

/**
 * Auto-tile ruleset definition
 * Defines how a terrain type should auto-tile based on neighbors
 */
export interface AutoTileRuleset {
  /** Unique ruleset identifier */
  id: string;
  /** Display name for the ruleset */
  name: string;
  /** Which tileset this ruleset uses */
  tilesetId: string;
  /** Terrain type identifier (e.g., 'grass', 'dirt', 'water') */
  terrainType: string;
  /** Which terrain types this connects to (for transitions) */
  connectsTo: string[];
  /** Use 4-bit or 8-bit bitmask */
  mode: '4bit' | '8bit';
  /**
   * Mapping from bitmask value to tile index in tileset
   * For 4-bit: keys 0-15
   * For 8-bit: keys based on reduced 47-tile blob mapping
   */
  bitmaskToTile: Record<number, number>;
  /** Optional: tiles for height transitions (cliff tops) */
  heightTransitions?: {
    /** Bitmask -> tile for tiles at edge of elevation change */
    cliffEdge: Record<number, number>;
  };
  /** Whether this terrain type is animated (e.g., water) */
  animated?: boolean;
  /** Animation frame tile indices */
  animationFrames?: number[];
  /** Duration of each animation frame in ms */
  animationDuration?: number;
}

/**
 * Auto-tile configuration for a map
 * Defines all terrain rules for a specific tilemap
 */
export interface AutoTileConfig {
  /** Available rulesets */
  rulesets: AutoTileRuleset[];
  /** Default terrain type */
  defaultTerrain: string;
  /** Enable height-aware transitions */
  heightAware: boolean;
}

// ============================================================================
// Bitmask Bit Values
// ============================================================================

/**
 * 4-bit bitmask values for cardinal directions
 * Binary: WSEN (West=8, South=4, East=2, North=1)
 */
export const BITMASK_4 = {
  NORTH: 1,     // 0001
  EAST: 2,      // 0010
  SOUTH: 4,     // 0100
  WEST: 8,      // 1000
} as const;

/**
 * 8-bit bitmask values for all directions
 * Binary: NW-W-SW-S-SE-E-NE-N
 */
export const BITMASK_8 = {
  NORTH: 1,       // 00000001
  NORTH_EAST: 2,  // 00000010
  EAST: 4,        // 00000100
  SOUTH_EAST: 8,  // 00001000
  SOUTH: 16,      // 00010000
  SOUTH_WEST: 32, // 00100000
  WEST: 64,       // 01000000
  NORTH_WEST: 128,// 10000000
} as const;

/**
 * Direction offsets for neighbor lookup
 * Maps direction name to (dx, dy) offset
 */
export const NEIGHBOR_OFFSETS: Record<NeighborPosition, { dx: number; dy: number }> = {
  n: { dx: 0, dy: -1 },
  ne: { dx: 1, dy: -1 },
  e: { dx: 1, dy: 0 },
  se: { dx: 1, dy: 1 },
  s: { dx: 0, dy: 1 },
  sw: { dx: -1, dy: 1 },
  w: { dx: -1, dy: 0 },
  nw: { dx: -1, dy: -1 },
};

// ============================================================================
// AutoTileService Class
// ============================================================================

/**
 * Service for automatic tile selection based on neighboring tiles.
 *
 * The auto-tile system uses bitmask matching to determine which tile
 * variant to display based on the surrounding tiles. This is commonly
 * used for terrain transitions (grass edges, water shores, etc.).
 *
 * @example
 * ```typescript
 * // Register a grass terrain ruleset
 * autoTileService.registerRuleset({
 *   id: 'grass-autotile',
 *   name: 'Grass',
 *   tilesetId: 'terrain-tileset',
 *   terrainType: 'grass',
 *   connectsTo: ['grass'],
 *   mode: '4bit',
 *   bitmaskToTile: AutoTileService.generate4BitMapping(0, 4),
 * });
 *
 * // Get the appropriate tile for a position
 * const tileIndex = autoTileService.getTileForPosition(
 *   'grass-autotile', x, y, layer, terrainMap
 * );
 * ```
 */
class AutoTileService {
  /** Registered auto-tile rulesets */
  private rulesets: Map<string, AutoTileRuleset> = new Map();

  // ==========================================================================
  // Ruleset Management
  // ==========================================================================

  /**
   * Register an auto-tile ruleset
   *
   * @param ruleset - The ruleset to register
   * @throws Error if a ruleset with the same ID already exists
   *
   * @example
   * ```typescript
   * autoTileService.registerRuleset({
   *   id: 'water',
   *   name: 'Water Tiles',
   *   tilesetId: 'terrain',
   *   terrainType: 'water',
   *   connectsTo: ['water'],
   *   mode: '8bit',
   *   bitmaskToTile: AutoTileService.generateBlobMapping(64, 8),
   * });
   * ```
   */
  registerRuleset(ruleset: AutoTileRuleset): void {
    if (this.rulesets.has(ruleset.id)) {
      console.warn(`AutoTileService: Overwriting existing ruleset '${ruleset.id}'`);
    }
    this.rulesets.set(ruleset.id, ruleset);
  }

  /**
   * Unregister an auto-tile ruleset
   *
   * @param rulesetId - The ID of the ruleset to remove
   * @returns true if the ruleset was removed, false if it didn't exist
   */
  unregisterRuleset(rulesetId: string): boolean {
    return this.rulesets.delete(rulesetId);
  }

  /**
   * Get a registered ruleset by ID
   *
   * @param rulesetId - The ID of the ruleset to retrieve
   * @returns The ruleset or null if not found
   */
  getRuleset(rulesetId: string): AutoTileRuleset | null {
    return this.rulesets.get(rulesetId) ?? null;
  }

  /**
   * Get all registered rulesets
   *
   * @returns Array of all registered rulesets
   */
  getAllRulesets(): AutoTileRuleset[] {
    return Array.from(this.rulesets.values());
  }

  /**
   * Clear all registered rulesets
   */
  clearRulesets(): void {
    this.rulesets.clear();
  }

  // ==========================================================================
  // Bitmask Calculation
  // ==========================================================================

  /**
   * Calculate 4-bit bitmask from neighbors
   *
   * The bitmask represents which cardinal neighbors match the terrain.
   * Bit order: N=1, E=2, S=4, W=8
   *
   * @param neighbors - Boolean flags for each cardinal direction
   * @returns Bitmask value (0-15)
   *
   * @example
   * ```typescript
   * // Tile with matching neighbors to north and east
   * const mask = autoTileService.calculateBitmask4({
   *   north: true,
   *   east: true,
   *   south: false,
   *   west: false
   * });
   * // Returns 3 (binary: 0011)
   * ```
   *
   * Visual representation of bitmask values:
   * ```
   *  0: Isolated    1: N only      2: E only      3: N+E
   *  4: S only      5: N+S         6: E+S         7: N+E+S
   *  8: W only      9: N+W        10: E+W        11: N+E+W
   * 12: S+W        13: N+S+W      14: E+S+W      15: All
   * ```
   */
  calculateBitmask4(neighbors: Bitmask4): number {
    let mask = 0;
    if (neighbors.north) mask |= BITMASK_4.NORTH;  // +1
    if (neighbors.east) mask |= BITMASK_4.EAST;    // +2
    if (neighbors.south) mask |= BITMASK_4.SOUTH;  // +4
    if (neighbors.west) mask |= BITMASK_4.WEST;    // +8
    return mask;
  }

  /**
   * Calculate 8-bit bitmask from neighbors
   *
   * For 47-tile blob sets, corners only count if adjacent cardinals match.
   * This implements the standard "blob" tileset logic where corner tiles
   * are only considered when both adjacent cardinal neighbors exist.
   *
   * Bit order: N=1, NE=2, E=4, SE=8, S=16, SW=32, W=64, NW=128
   *
   * @param neighbors - Boolean flags for all 8 directions
   * @returns Bitmask value (one of 47 valid combinations)
   *
   * @example
   * ```typescript
   * // Full 3x3 block of matching terrain
   * const mask = autoTileService.calculateBitmask8({
   *   north: true, northEast: true, east: true,
   *   southEast: true, south: true, southWest: true,
   *   west: true, northWest: true
   * });
   * // Returns 255 (all bits set)
   *
   * // Corner tiles only count when cardinals are present
   * const mask2 = autoTileService.calculateBitmask8({
   *   north: true, northEast: true, east: false,
   *   southEast: false, south: false, southWest: false,
   *   west: false, northWest: false
   * });
   * // Returns 1 (only N counts, NE ignored because E is false)
   * ```
   */
  calculateBitmask8(neighbors: Bitmask8): number {
    let mask = 0;

    // Cardinal directions always count
    if (neighbors.north) mask |= BITMASK_8.NORTH;
    if (neighbors.east) mask |= BITMASK_8.EAST;
    if (neighbors.south) mask |= BITMASK_8.SOUTH;
    if (neighbors.west) mask |= BITMASK_8.WEST;

    // Corners only count if BOTH adjacent cardinals are filled
    // This is the key to reducing 256 possibilities to 47 tiles
    if (neighbors.northEast && neighbors.north && neighbors.east) {
      mask |= BITMASK_8.NORTH_EAST;
    }
    if (neighbors.southEast && neighbors.south && neighbors.east) {
      mask |= BITMASK_8.SOUTH_EAST;
    }
    if (neighbors.southWest && neighbors.south && neighbors.west) {
      mask |= BITMASK_8.SOUTH_WEST;
    }
    if (neighbors.northWest && neighbors.north && neighbors.west) {
      mask |= BITMASK_8.NORTH_WEST;
    }

    return mask;
  }

  // ==========================================================================
  // Neighbor Detection
  // ==========================================================================

  /**
   * Get neighbor terrain types at a position
   *
   * @param layer - The tilemap layer to check
   * @param x - X coordinate of the center tile
   * @param y - Y coordinate of the center tile
   * @param terrainMap - Map of tile keys to terrain types
   * @returns Record of terrain types for each neighbor position (null if empty)
   *
   * @example
   * ```typescript
   * const terrainMap = new Map([
   *   ['5,5', 'grass'],
   *   ['5,4', 'grass'], // north
   *   ['6,5', 'dirt'],  // east
   * ]);
   * const neighbors = autoTileService.getNeighborTerrains(layer, 5, 5, terrainMap);
   * // Returns: { n: 'grass', ne: null, e: 'dirt', ... }
   * ```
   */
  getNeighborTerrains(
    layer: TileMapLayer,
    x: number,
    y: number,
    terrainMap: Map<string, string>
  ): Record<NeighborPosition, string | null> {
    const result: Record<NeighborPosition, string | null> = {
      n: null,
      ne: null,
      e: null,
      se: null,
      s: null,
      sw: null,
      w: null,
      nw: null,
    };

    for (const [dir, offset] of Object.entries(NEIGHBOR_OFFSETS)) {
      const nx = x + offset.dx;
      const ny = y + offset.dy;
      const key = tileKey(nx, ny);
      result[dir as NeighborPosition] = terrainMap.get(key) ?? null;
    }

    return result;
  }

  /**
   * Get neighbor elevations at a position
   *
   * Looks up the 'elevation' metadata on neighboring tiles.
   * Used for height-aware auto-tiling (cliff edges).
   *
   * @param layer - The tilemap layer to check
   * @param x - X coordinate of the center tile
   * @param y - Y coordinate of the center tile
   * @returns Record of elevation values for each neighbor (0 if no tile or no elevation)
   *
   * @example
   * ```typescript
   * const elevations = autoTileService.getNeighborElevations(layer, 5, 5);
   * // Returns: { n: 0, ne: 1, e: 1, se: 1, s: 0, sw: 0, w: 0, nw: 0 }
   * ```
   */
  getNeighborElevations(
    layer: TileMapLayer,
    x: number,
    y: number
  ): Record<NeighborPosition, number> {
    const result: Record<NeighborPosition, number> = {
      n: 0,
      ne: 0,
      e: 0,
      se: 0,
      s: 0,
      sw: 0,
      w: 0,
      nw: 0,
    };

    for (const [dir, offset] of Object.entries(NEIGHBOR_OFFSETS)) {
      const nx = x + offset.dx;
      const ny = y + offset.dy;
      const tile = getTileAt(layer, nx, ny);
      if (tile?.metadata?.elevation !== undefined) {
        result[dir as NeighborPosition] = tile.metadata.elevation as number;
      }
    }

    return result;
  }

  /**
   * Check if a neighbor terrain matches for auto-tiling purposes
   *
   * A terrain matches if:
   * 1. It's the same terrain type, OR
   * 2. It's in the ruleset's connectsTo list
   *
   * @param neighborTerrain - The terrain type of the neighbor (or null)
   * @param ruleset - The ruleset to check against
   * @returns true if the neighbor should be considered "connected"
   */
  private terrainMatches(
    neighborTerrain: string | null,
    ruleset: AutoTileRuleset
  ): boolean {
    if (neighborTerrain === null) return false;
    if (neighborTerrain === ruleset.terrainType) return true;
    return ruleset.connectsTo.includes(neighborTerrain);
  }

  // ==========================================================================
  // Tile Selection
  // ==========================================================================

  /**
   * Determine which tile index to use based on neighbors
   *
   * This is the main auto-tile lookup function. It:
   * 1. Gets neighbor terrain types
   * 2. Calculates the appropriate bitmask
   * 3. Looks up the tile index in the ruleset mapping
   *
   * @param rulesetId - ID of the ruleset to use
   * @param x - X coordinate of the tile
   * @param y - Y coordinate of the tile
   * @param layer - The tilemap layer
   * @param terrainMap - Map of tile keys to terrain types
   * @returns Tile index from the ruleset's tileset, or null if ruleset not found
   *
   * @example
   * ```typescript
   * const tileIndex = autoTileService.getTileForPosition(
   *   'grass-autotile',
   *   5, 5,
   *   groundLayer,
   *   terrainMap
   * );
   * if (tileIndex !== null) {
   *   // Place tile with this index
   * }
   * ```
   */
  getTileForPosition(
    rulesetId: string,
    x: number,
    y: number,
    layer: TileMapLayer,
    terrainMap: Map<string, string>
  ): number | null {
    const ruleset = this.rulesets.get(rulesetId);
    if (!ruleset) {
      console.warn(`AutoTileService: Ruleset '${rulesetId}' not found`);
      return null;
    }

    const neighbors = this.getNeighborTerrains(layer, x, y, terrainMap);
    let bitmask: number;

    if (ruleset.mode === '4bit') {
      const mask4: Bitmask4 = {
        north: this.terrainMatches(neighbors.n, ruleset),
        east: this.terrainMatches(neighbors.e, ruleset),
        south: this.terrainMatches(neighbors.s, ruleset),
        west: this.terrainMatches(neighbors.w, ruleset),
      };
      bitmask = this.calculateBitmask4(mask4);
    } else {
      // 8-bit mode
      const mask8: Bitmask8 = {
        north: this.terrainMatches(neighbors.n, ruleset),
        northEast: this.terrainMatches(neighbors.ne, ruleset),
        east: this.terrainMatches(neighbors.e, ruleset),
        southEast: this.terrainMatches(neighbors.se, ruleset),
        south: this.terrainMatches(neighbors.s, ruleset),
        southWest: this.terrainMatches(neighbors.sw, ruleset),
        west: this.terrainMatches(neighbors.w, ruleset),
        northWest: this.terrainMatches(neighbors.nw, ruleset),
      };
      bitmask = this.calculateBitmask8(mask8);
    }

    // Look up tile index from bitmask
    const tileIndex = ruleset.bitmaskToTile[bitmask];
    if (tileIndex === undefined) {
      // Fallback: try bitmask 0 (isolated tile) or first available
      const fallback = ruleset.bitmaskToTile[0] ?? Object.values(ruleset.bitmaskToTile)[0];
      console.warn(
        `AutoTileService: No tile for bitmask ${bitmask} in '${rulesetId}', using fallback ${fallback}`
      );
      return fallback ?? null;
    }

    return tileIndex;
  }

  /**
   * Get tile for a position with height awareness
   *
   * If the ruleset has heightTransitions defined and there's an elevation
   * change at this position, uses the cliff edge tiles instead.
   *
   * @param rulesetId - ID of the ruleset to use
   * @param x - X coordinate
   * @param y - Y coordinate
   * @param layer - The tilemap layer
   * @param terrainMap - Map of tile keys to terrain types
   * @param currentElevation - Elevation of the current tile
   * @returns Tile index or null
   */
  getTileForPositionWithHeight(
    rulesetId: string,
    x: number,
    y: number,
    layer: TileMapLayer,
    terrainMap: Map<string, string>,
    currentElevation: number
  ): number | null {
    const ruleset = this.rulesets.get(rulesetId);
    if (!ruleset?.heightTransitions) {
      return this.getTileForPosition(rulesetId, x, y, layer, terrainMap);
    }

    const neighborElevations = this.getNeighborElevations(layer, x, y);

    // Check if any neighbor has a different elevation
    const hasElevationChange = Object.values(neighborElevations).some(
      (elev) => elev !== currentElevation
    );

    if (!hasElevationChange) {
      return this.getTileForPosition(rulesetId, x, y, layer, terrainMap);
    }

    // Calculate bitmask based on elevation differences
    // A neighbor "matches" if it has the same or higher elevation
    const cliffMask: Bitmask4 = {
      north: neighborElevations.n >= currentElevation,
      east: neighborElevations.e >= currentElevation,
      south: neighborElevations.s >= currentElevation,
      west: neighborElevations.w >= currentElevation,
    };
    const bitmask = this.calculateBitmask4(cliffMask);

    const cliffTile = ruleset.heightTransitions.cliffEdge[bitmask];
    if (cliffTile !== undefined) {
      return cliffTile;
    }

    // Fallback to normal auto-tile
    return this.getTileForPosition(rulesetId, x, y, layer, terrainMap);
  }

  // ==========================================================================
  // Region Operations
  // ==========================================================================

  /**
   * Auto-tile an entire region, updating tile indices based on neighbors
   *
   * This function processes every tile in the specified region and
   * calculates the appropriate tile index based on neighbors.
   *
   * @param layer - The tilemap layer to process
   * @param startX - Starting X coordinate
   * @param startY - Starting Y coordinate
   * @param endX - Ending X coordinate (inclusive)
   * @param endY - Ending Y coordinate (inclusive)
   * @param terrainMap - Map of tile keys to terrain types
   * @param rulesetId - The ruleset to use for auto-tiling
   * @returns Map of tile keys to new tile indices
   *
   * @example
   * ```typescript
   * // Auto-tile a 10x10 region
   * const updates = autoTileService.autoTileRegion(
   *   groundLayer,
   *   0, 0, 9, 9,
   *   terrainMap,
   *   'grass-autotile'
   * );
   *
   * // Apply the updates to the layer
   * for (const [key, tileIndex] of updates) {
   *   // Update tile at key with new tileIndex
   * }
   * ```
   */
  autoTileRegion(
    layer: TileMapLayer,
    startX: number,
    startY: number,
    endX: number,
    endY: number,
    terrainMap: Map<string, string>,
    rulesetId: string
  ): Map<string, number> {
    const result = new Map<string, number>();
    const ruleset = this.rulesets.get(rulesetId);

    if (!ruleset) {
      console.warn(`AutoTileService: Ruleset '${rulesetId}' not found`);
      return result;
    }

    // Ensure proper ordering
    const minX = Math.min(startX, endX);
    const maxX = Math.max(startX, endX);
    const minY = Math.min(startY, endY);
    const maxY = Math.max(startY, endY);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const key = tileKey(x, y);
        const terrain = terrainMap.get(key);

        // Only process tiles that have the matching terrain type
        if (terrain === ruleset.terrainType) {
          const tileIndex = this.getTileForPosition(rulesetId, x, y, layer, terrainMap);
          if (tileIndex !== null) {
            result.set(key, tileIndex);
          }
        }
      }
    }

    return result;
  }

  /**
   * Update auto-tiles around a changed position
   *
   * When a tile is placed or removed, this function recalculates
   * the auto-tile for the changed position AND all 8 neighbors.
   * This is more efficient than re-processing the entire map.
   *
   * @param layer - The tilemap layer
   * @param x - X coordinate of the changed tile
   * @param y - Y coordinate of the changed tile
   * @param terrainMap - Map of tile keys to terrain types
   * @param rulesetId - The ruleset to use
   * @returns Map of tile keys that need visual updates with their new indices
   *
   * @example
   * ```typescript
   * // After placing a grass tile at (5, 5)
   * terrainMap.set('5,5', 'grass');
   * const updates = autoTileService.updateAroundPosition(
   *   layer, 5, 5, terrainMap, 'grass-autotile'
   * );
   *
   * // Apply all updates
   * for (const [key, tileIndex] of updates) {
   *   const pos = parseTileKey(key);
   *   // Update tile visual at pos with new tileIndex
   * }
   * ```
   */
  updateAroundPosition(
    layer: TileMapLayer,
    x: number,
    y: number,
    terrainMap: Map<string, string>,
    rulesetId: string
  ): Map<string, number> {
    const result = new Map<string, number>();
    const ruleset = this.rulesets.get(rulesetId);

    if (!ruleset) {
      return result;
    }

    // Positions to update: center + all 8 neighbors
    const positions = [
      { x, y }, // center
      ...Object.values(NEIGHBOR_OFFSETS).map((offset) => ({
        x: x + offset.dx,
        y: y + offset.dy,
      })),
    ];

    for (const pos of positions) {
      const key = tileKey(pos.x, pos.y);
      const terrain = terrainMap.get(key);

      // Only update tiles with matching terrain
      if (terrain === ruleset.terrainType) {
        const tileIndex = this.getTileForPosition(rulesetId, pos.x, pos.y, layer, terrainMap);
        if (tileIndex !== null) {
          result.set(key, tileIndex);
        }
      }
    }

    return result;
  }

  /**
   * Update auto-tiles for multiple rulesets around a position
   *
   * Useful when a position might affect multiple terrain types
   * (e.g., a grass-dirt boundary)
   *
   * @param layer - The tilemap layer
   * @param x - X coordinate
   * @param y - Y coordinate
   * @param terrainMap - Map of tile keys to terrain types
   * @param rulesetIds - Array of ruleset IDs to update
   * @returns Combined map of all tile key updates
   */
  updateAroundPositionMultiple(
    layer: TileMapLayer,
    x: number,
    y: number,
    terrainMap: Map<string, string>,
    rulesetIds: string[]
  ): Map<string, number> {
    const result = new Map<string, number>();

    for (const rulesetId of rulesetIds) {
      const updates = this.updateAroundPosition(layer, x, y, terrainMap, rulesetId);
      updates.forEach((value, key) => {
        result.set(key, value);
      });
    }

    return result;
  }

  // ==========================================================================
  // Static Mapping Generators
  // ==========================================================================

  /**
   * Generate a standard 47-tile bitmask mapping for blob tilesets
   *
   * This handles the "reduced" 47-tile set where corners only matter
   * when adjacent cardinals are filled. The tileset is expected to
   * be laid out in a specific standard order.
   *
   * Standard blob tileset layout (8 columns x 6 rows):
   * The tiles are arranged so that reading left-to-right, top-to-bottom
   * corresponds to ascending bitmask values.
   *
   * @param baseTileIndex - The starting tile index in the tileset
   * @param columns - Number of columns in the tileset (usually 8)
   * @returns Mapping from bitmask value to tile index
   *
   * @example
   * ```typescript
   * // Blob tileset starts at tile 64 in an 8-column tileset
   * const mapping = AutoTileService.generateBlobMapping(64, 8);
   *
   * // Use in ruleset
   * const ruleset: AutoTileRuleset = {
   *   id: 'water',
   *   bitmaskToTile: mapping,
   *   // ...
   * };
   * ```
   */
  static generateBlobMapping(baseTileIndex: number, columns: number): Record<number, number> {
    // The 47 unique tile configurations for blob tilesets
    // These are the valid 8-bit bitmask values after the corner reduction
    // (corners only count when adjacent cardinals are filled)
    //
    // Standard blob tileset order (reading left-to-right, top-to-bottom):
    const blobBitmasks = [
      // Row 0: Isolated and edge pieces
      0,    // 0000 0000 - Isolated
      1,    // 0000 0001 - N
      4,    // 0000 0100 - E
      5,    // 0000 0101 - N+E
      7,    // 0000 0111 - N+NE+E
      16,   // 0001 0000 - S
      17,   // 0001 0001 - N+S
      20,   // 0001 0100 - E+S

      // Row 1: More combinations
      21,   // 0001 0101 - N+E+S
      23,   // 0001 0111 - N+NE+E+S
      28,   // 0001 1100 - E+SE+S
      29,   // 0001 1101 - N+E+SE+S
      31,   // 0001 1111 - N+NE+E+SE+S
      64,   // 0100 0000 - W
      65,   // 0100 0001 - N+W
      68,   // 0100 0100 - E+W

      // Row 2: More combinations
      69,   // 0100 0101 - N+E+W
      71,   // 0100 0111 - N+NE+E+W
      80,   // 0101 0000 - S+W
      81,   // 0101 0001 - N+S+W
      84,   // 0101 0100 - E+S+W
      85,   // 0101 0101 - N+E+S+W
      87,   // 0101 0111 - N+NE+E+S+W
      92,   // 0101 1100 - E+SE+S+W

      // Row 3: More combinations
      93,   // 0101 1101 - N+E+SE+S+W
      95,   // 0101 1111 - N+NE+E+SE+S+W
      112,  // 0111 0000 - S+SW+W
      113,  // 0111 0001 - N+S+SW+W
      116,  // 0111 0100 - E+S+SW+W
      117,  // 0111 0101 - N+E+S+SW+W
      119,  // 0111 0111 - N+NE+E+S+SW+W
      124,  // 0111 1100 - E+SE+S+SW+W

      // Row 4: More combinations
      125,  // 0111 1101 - N+E+SE+S+SW+W
      127,  // 0111 1111 - N+NE+E+SE+S+SW+W
      193,  // 1100 0001 - N+W+NW
      197,  // 1100 0101 - N+E+W+NW
      199,  // 1100 0111 - N+NE+E+W+NW
      209,  // 1101 0001 - N+S+W+NW
      213,  // 1101 0101 - N+E+S+W+NW
      215,  // 1101 0111 - N+NE+E+S+W+NW

      // Row 5: Full connectivity
      221,  // 1101 1101 - N+E+SE+S+W+NW
      223,  // 1101 1111 - N+NE+E+SE+S+W+NW
      241,  // 1111 0001 - N+S+SW+W+NW
      245,  // 1111 0101 - N+E+S+SW+W+NW
      247,  // 1111 0111 - N+NE+E+S+SW+W+NW
      253,  // 1111 1101 - N+E+SE+S+SW+W+NW
      255,  // 1111 1111 - All directions (center tile)
    ];

    const mapping: Record<number, number> = {};
    for (let i = 0; i < blobBitmasks.length; i++) {
      const row = Math.floor(i / columns);
      const col = i % columns;
      mapping[blobBitmasks[i]] = baseTileIndex + row * columns + col;
    }

    return mapping;
  }

  /**
   * Generate a standard 16-tile bitmask mapping for simple 4-bit tilesets
   *
   * The tiles are assumed to be in standard RPG Maker style order:
   * arranged in a 4x4 grid where the bitmask value directly
   * corresponds to the tile position.
   *
   * Standard 4-bit tileset layout:
   * ```
   * [0]  [1]  [2]  [3]     (bitmask 0-3)
   * [4]  [5]  [6]  [7]     (bitmask 4-7)
   * [8]  [9]  [10] [11]    (bitmask 8-11)
   * [12] [13] [14] [15]    (bitmask 12-15)
   * ```
   *
   * @param baseTileIndex - The starting tile index in the tileset
   * @param columns - Number of columns in the tileset (usually 4)
   * @returns Mapping from bitmask value to tile index
   *
   * @example
   * ```typescript
   * // Simple terrain tileset starts at tile 0 in a 4-column tileset
   * const mapping = AutoTileService.generate4BitMapping(0, 4);
   *
   * // The mapping will be:
   * // 0 -> 0, 1 -> 1, 2 -> 2, 3 -> 3,
   * // 4 -> 4, 5 -> 5, 6 -> 6, 7 -> 7,
   * // etc.
   * ```
   */
  static generate4BitMapping(baseTileIndex: number, columns: number): Record<number, number> {
    const mapping: Record<number, number> = {};

    for (let bitmask = 0; bitmask < 16; bitmask++) {
      const row = Math.floor(bitmask / columns);
      const col = bitmask % columns;
      mapping[bitmask] = baseTileIndex + row * columns + col;
    }

    return mapping;
  }

  /**
   * Generate a custom mapping from an array of tile indices
   *
   * Allows specifying exact tile indices for each bitmask value.
   * Useful for non-standard tileset layouts.
   *
   * @param tiles - Array of 16 tile indices (for 4-bit) or 47 tile indices (for 8-bit)
   * @param mode - '4bit' or '8bit'
   * @returns Mapping from bitmask value to tile index
   *
   * @example
   * ```typescript
   * // Custom 4-bit mapping where tiles are scattered
   * const mapping = AutoTileService.generateCustomMapping(
   *   [10, 11, 12, 13, 20, 21, 22, 23, 30, 31, 32, 33, 40, 41, 42, 43],
   *   '4bit'
   * );
   * ```
   */
  static generateCustomMapping(
    tiles: number[],
    mode: '4bit' | '8bit'
  ): Record<number, number> {
    const expectedLength = mode === '4bit' ? 16 : 47;
    if (tiles.length !== expectedLength) {
      console.warn(
        `AutoTileService: Expected ${expectedLength} tiles for ${mode}, got ${tiles.length}`
      );
    }

    const mapping: Record<number, number> = {};

    if (mode === '4bit') {
      for (let i = 0; i < Math.min(tiles.length, 16); i++) {
        mapping[i] = tiles[i];
      }
    } else {
      // Use the same bitmask order as generateBlobMapping
      const blobBitmasks = [
        0, 1, 4, 5, 7, 16, 17, 20, 21, 23, 28, 29, 31, 64, 65, 68,
        69, 71, 80, 81, 84, 85, 87, 92, 93, 95, 112, 113, 116, 117, 119, 124,
        125, 127, 193, 197, 199, 209, 213, 215, 221, 223, 241, 245, 247, 253, 255,
      ];
      for (let i = 0; i < Math.min(tiles.length, blobBitmasks.length); i++) {
        mapping[blobBitmasks[i]] = tiles[i];
      }
    }

    return mapping;
  }

  /**
   * Create a simple transition ruleset for two terrain types
   *
   * Helper for creating a basic grass-to-dirt style transition.
   *
   * @param config - Configuration for the transition ruleset
   * @returns A complete AutoTileRuleset
   */
  static createTransitionRuleset(config: {
    id: string;
    name: string;
    tilesetId: string;
    terrainType: string;
    connectsTo: string[];
    baseTileIndex: number;
    columns: number;
    mode?: '4bit' | '8bit';
  }): AutoTileRuleset {
    const mode = config.mode ?? '4bit';
    const bitmaskToTile =
      mode === '4bit'
        ? AutoTileService.generate4BitMapping(config.baseTileIndex, config.columns)
        : AutoTileService.generateBlobMapping(config.baseTileIndex, config.columns);

    return {
      id: config.id,
      name: config.name,
      tilesetId: config.tilesetId,
      terrainType: config.terrainType,
      connectsTo: config.connectsTo,
      mode,
      bitmaskToTile,
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

/** Singleton instance of the AutoTileService */
export const autoTileService = new AutoTileService();

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new AutoTileService instance
 */
export function createAutoTileService(): AutoTileService {
  return new AutoTileService();
}

/**
 * Get the singleton AutoTileService instance
 */
export function getAutoTileService(): AutoTileService {
  return autoTileService;
}

// ============================================================================
// Exports
// ============================================================================

export {
  AutoTileService,
};

export default autoTileService;

/**
 * StickerNest - Tile Depth Sorter
 *
 * Handles depth sorting for isometric tilemaps with elevation.
 * Implements painter's algorithm with height awareness for proper
 * occlusion of tiles and entities.
 *
 * ## Algorithm Overview
 *
 * In isometric view, the camera looks at the scene from a diagonal angle.
 * Tiles that are "further back" (higher row and column values combined)
 * should be rendered first so that tiles "in front" can be drawn on top.
 *
 * The depth calculation considers three factors:
 * 1. **Row position** - Higher rows are further from camera
 * 2. **Column position** - Higher columns are further from camera
 * 3. **Elevation** - Higher elevations render on top of lower ones
 *
 * For a standard isometric view (looking from bottom-right toward top-left):
 * - Tiles at (row=0, col=0) are at the top of the screen (furthest back)
 * - Tiles at higher row+col are at the bottom of the screen (closest)
 * - Elevated tiles render after their base tiles at the same position
 *
 * ## Sorting Formula
 *
 * ```
 * depth = (row + col) * baseWeight + elevation * elevationWeight + tieBreakers
 * ```
 *
 * The weights ensure that:
 * - Moving one tile forward (row+1 or col+1) increases depth significantly
 * - Elevation stacks correctly on top of the base layer
 * - Tie-breakers handle items at exactly the same position
 *
 * ## Rendering Order
 *
 * Items are sorted by depth in ascending order:
 * - Lower depth = rendered first (background)
 * - Higher depth = rendered last (foreground)
 *
 * @module TileDepthSorter
 */

import {
  TileMapLayer,
  Tile,
  tileKey,
  parseTileKey,
} from '../types/tileMap';

// ============================================================================
// Types
// ============================================================================

/**
 * Represents a renderable item with depth information.
 *
 * This interface abstracts the concept of something that can be
 * depth-sorted in an isometric scene, whether it's a tile, an entity,
 * a cliff face, or a decoration.
 */
export interface DepthSortable {
  /** Unique identifier for this item */
  id: string;

  /** Column position in grid coordinates */
  col: number;

  /** Row position in grid coordinates */
  row: number;

  /**
   * Elevation level (0 = ground level).
   * Each elevation unit typically represents one tile height.
   */
  elevation: number;

  /**
   * Additional Y offset for fine-tuning vertical position.
   * Useful for entities that stand on top of tiles.
   * Does not affect depth calculation, only visual position.
   */
  yOffset?: number;

  /**
   * Layer index for items that share the same depth.
   * Higher layer indices render on top of lower ones.
   */
  layerIndex?: number;

  /**
   * Item type used for tie-breaking when all other factors are equal.
   * Render order for same position: tile -> cliff -> decoration -> entity
   */
  type: 'tile' | 'cliff' | 'entity' | 'decoration';
}

/**
 * Extended depth sortable item with calculated depth value.
 * This is the output format after sorting.
 */
export interface SortedRenderItem extends DepthSortable {
  /**
   * Calculated depth value for sorting.
   * Higher values = rendered later (on top of lower values).
   */
  depth: number;

  /**
   * Screen Y position for rendering.
   * Calculated from row, col, and elevation for isometric projection.
   */
  screenY: number;
}

/**
 * Configuration options for the depth sorter.
 */
export interface DepthSorterConfig {
  /**
   * Weight multiplier for elevation in depth calculation.
   * Higher values make elevation differences more significant.
   * Default: 1000
   */
  elevationWeight?: number;

  /**
   * Weight multiplier for row position in depth calculation.
   * Typically should be larger than colWeight for proper isometric sorting.
   * Default: 100
   */
  rowWeight?: number;

  /**
   * Weight multiplier for column position in depth calculation.
   * Default: 1
   */
  colWeight?: number;

  /**
   * Base tile height in pixels for screen Y calculation.
   * Default: 32
   */
  tileHeight?: number;

  /**
   * Pixels of vertical offset per elevation level.
   * Default: 16 (half tile height)
   */
  elevationPixelOffset?: number;
}

// ============================================================================
// Type Priority Map
// ============================================================================

/**
 * Priority values for different item types.
 * Used for tie-breaking when position and elevation are equal.
 * Lower values = rendered first.
 */
const TYPE_PRIORITY: Record<DepthSortable['type'], number> = {
  tile: 0,
  cliff: 1,
  decoration: 2,
  entity: 3,
};

// ============================================================================
// TileDepthSorter Class
// ============================================================================

/**
 * Service for depth-sorting isometric tiles and entities.
 *
 * This class implements the painter's algorithm for isometric rendering,
 * ensuring that tiles and entities are drawn in the correct order to
 * achieve proper occlusion.
 *
 * @example
 * ```typescript
 * const sorter = new TileDepthSorter({ elevationWeight: 1000 });
 *
 * // Sort a list of items
 * const items: DepthSortable[] = [
 *   { id: 'tile-1', col: 0, row: 0, elevation: 0, type: 'tile' },
 *   { id: 'tile-2', col: 1, row: 0, elevation: 0, type: 'tile' },
 *   { id: 'entity-1', col: 0, row: 0, elevation: 1, type: 'entity' },
 * ];
 *
 * const sorted = sorter.sort(items);
 * // Render items in order from sorted[0] to sorted[n-1]
 * ```
 */
export class TileDepthSorter {
  /**
   * Weight for elevation in depth calculation.
   * Higher values make elevation more significant in sorting.
   */
  private elevationWeight: number;

  /**
   * Weight for row position in depth calculation.
   */
  private rowWeight: number;

  /**
   * Weight for column position in depth calculation.
   */
  private colWeight: number;

  /**
   * Base tile height in pixels.
   */
  private tileHeight: number;

  /**
   * Vertical pixel offset per elevation level.
   */
  private elevationPixelOffset: number;

  /**
   * Create a new TileDepthSorter instance.
   *
   * @param config - Optional configuration for weight values
   */
  constructor(config?: DepthSorterConfig) {
    this.elevationWeight = config?.elevationWeight ?? 1000;
    this.rowWeight = config?.rowWeight ?? 100;
    this.colWeight = config?.colWeight ?? 1;
    this.tileHeight = config?.tileHeight ?? 32;
    this.elevationPixelOffset = config?.elevationPixelOffset ?? 16;
  }

  // ==========================================================================
  // Core Depth Calculation
  // ==========================================================================

  /**
   * Calculate the depth value for a single item.
   *
   * The depth value determines rendering order in the painter's algorithm:
   * - Lower depth = rendered first (appears behind)
   * - Higher depth = rendered last (appears in front)
   *
   * ## Calculation Formula
   *
   * ```
   * depth = (row + col) * combinedWeight + elevation * elevationWeight + typePriority + layerOffset
   * ```
   *
   * Where:
   * - `combinedWeight` considers both row and column contribution to depth
   * - `elevationWeight` ensures elevated tiles render on top
   * - `typePriority` provides consistent ordering for same-position items
   * - `layerOffset` handles multi-layer tilemaps
   *
   * ## Isometric Depth Insight
   *
   * In isometric projection, the sum (row + col) determines how "close"
   * something is to the camera. Items with higher (row + col) values
   * are closer and should render later.
   *
   * @param item - The item to calculate depth for
   * @returns The calculated depth value
   */
  calculateDepth(item: DepthSortable): number {
    // Base depth from grid position
    // In isometric view, (row + col) determines the diagonal depth
    const positionalDepth = item.row * this.rowWeight + item.col * this.colWeight;

    // Elevation contribution - higher elevation = higher depth (renders on top)
    const elevationDepth = item.elevation * this.elevationWeight;

    // Type-based tie-breaking (0-3 range, minimal impact)
    const typePriority = TYPE_PRIORITY[item.type] * 0.1;

    // Layer index tie-breaking (if provided)
    const layerOffset = (item.layerIndex ?? 0) * 0.01;

    return positionalDepth + elevationDepth + typePriority + layerOffset;
  }

  /**
   * Calculate the screen Y position for an item.
   *
   * In isometric projection, screen Y is derived from the combination
   * of row, column, and elevation. This method calculates where an
   * item should be drawn vertically on screen.
   *
   * @param item - The item to calculate screen Y for
   * @returns The screen Y coordinate (relative to map origin)
   */
  calculateScreenY(item: DepthSortable): number {
    // Standard isometric Y: (row + col) * halfTileHeight
    const baseY = (item.row + item.col) * (this.tileHeight / 2);

    // Subtract elevation offset (elevation moves things UP on screen)
    const elevationOffset = item.elevation * this.elevationPixelOffset;

    // Add any additional Y offset
    const additionalOffset = item.yOffset ?? 0;

    return baseY - elevationOffset + additionalOffset;
  }

  // ==========================================================================
  // Sorting Methods
  // ==========================================================================

  /**
   * Sort items for correct isometric rendering order.
   *
   * This method takes an array of depth-sortable items and returns a new
   * array sorted by depth. The original array is not modified.
   *
   * Items are sorted in ascending depth order, meaning:
   * - First items in the result should be rendered first (background)
   * - Last items should be rendered last (foreground)
   *
   * @param items - Array of items to sort
   * @returns New sorted array with calculated depth and screenY values
   *
   * @example
   * ```typescript
   * const items = [
   *   { id: 'a', col: 1, row: 1, elevation: 0, type: 'tile' },
   *   { id: 'b', col: 0, row: 0, elevation: 0, type: 'tile' },
   * ];
   * const sorted = sorter.sort(items);
   * // sorted[0] is 'b' (col:0, row:0 has lower depth)
   * // sorted[1] is 'a' (col:1, row:1 has higher depth)
   * ```
   */
  sort(items: DepthSortable[]): SortedRenderItem[] {
    // Map items to include calculated depth and screenY
    const sortableItems: SortedRenderItem[] = items.map((item) => ({
      ...item,
      depth: this.calculateDepth(item),
      screenY: this.calculateScreenY(item),
    }));

    // Sort by depth ascending (lower depth = render first)
    sortableItems.sort((a, b) => a.depth - b.depth);

    return sortableItems;
  }

  /**
   * Sort tiles from a TileMapLayer, extracting position and elevation.
   *
   * This method converts the sparse tile storage format used by TileMapLayer
   * into a sorted array of render items. Elevation is extracted from tile
   * metadata if present.
   *
   * @param layer - The tile map layer to sort
   * @param layerIndex - The layer's index for tie-breaking
   * @returns Sorted array of render items from the layer
   *
   * @example
   * ```typescript
   * const layer: TileMapLayer = {
   *   id: 'ground',
   *   tiles: {
   *     '0,0': { tilesetId: 'terrain', tileIndex: 1 },
   *     '1,0': { tilesetId: 'terrain', tileIndex: 2 },
   *   },
   *   // ... other properties
   * };
   * const sorted = sorter.sortTileLayer(layer, 0);
   * ```
   */
  sortTileLayer(layer: TileMapLayer, layerIndex: number): SortedRenderItem[] {
    const items: DepthSortable[] = [];

    // Iterate through all tiles in the layer's sparse map
    for (const [key, tile] of Object.entries(layer.tiles)) {
      const pos = parseTileKey(key);

      // Extract elevation from tile metadata, default to 0
      const elevation = this.extractElevation(tile);

      items.push({
        id: `${layer.id}:${key}`,
        col: pos.x,
        row: pos.y,
        elevation,
        layerIndex,
        type: 'tile',
      });
    }

    return this.sort(items);
  }

  /**
   * Merge and sort multiple layers together.
   *
   * This method combines tiles from multiple layers into a single sorted
   * render list. Each layer's index is preserved for proper ordering
   * when tiles overlap at the same position.
   *
   * @param layers - Array of tile map layers to merge and sort
   * @returns Combined sorted array of all tiles from all layers
   *
   * @example
   * ```typescript
   * const layers = [groundLayer, objectsLayer, decorationLayer];
   * const allTiles = sorter.sortMultipleLayers(layers);
   * // Renders all tiles in correct depth order across all layers
   * ```
   */
  sortMultipleLayers(layers: TileMapLayer[]): SortedRenderItem[] {
    const allItems: DepthSortable[] = [];

    // Collect items from all layers
    layers.forEach((layer, layerIndex) => {
      for (const [key, tile] of Object.entries(layer.tiles)) {
        const pos = parseTileKey(key);
        const elevation = this.extractElevation(tile);

        allItems.push({
          id: `${layer.id}:${key}`,
          col: pos.x,
          row: pos.y,
          elevation,
          layerIndex,
          type: 'tile',
        });
      }
    });

    return this.sort(allItems);
  }

  /**
   * Insert entities into a sorted tile list at correct depth positions.
   *
   * This method efficiently inserts entities into an already-sorted list
   * of tiles, maintaining the correct rendering order. This is useful when
   * entities are dynamic and need to be merged with static tile data.
   *
   * ## Algorithm
   *
   * 1. Calculate depth for all entities
   * 2. Merge the two sorted lists using merge sort logic
   * 3. Return combined list in depth order
   *
   * @param sortedTiles - Pre-sorted array of tile render items
   * @param entities - Array of entities to insert
   * @returns Combined sorted array with tiles and entities
   *
   * @example
   * ```typescript
   * const sortedTiles = sorter.sortTileLayer(groundLayer, 0);
   * const entities = [
   *   { id: 'player', col: 5, row: 3, elevation: 0, type: 'entity' },
   *   { id: 'npc-1', col: 2, row: 4, elevation: 0, type: 'entity' },
   * ];
   * const renderList = sorter.insertEntities(sortedTiles, entities);
   * ```
   */
  insertEntities(
    sortedTiles: SortedRenderItem[],
    entities: DepthSortable[]
  ): SortedRenderItem[] {
    // If no entities, return tiles as-is
    if (entities.length === 0) {
      return sortedTiles;
    }

    // If no tiles, just sort entities
    if (sortedTiles.length === 0) {
      return this.sort(entities);
    }

    // Sort entities first
    const sortedEntities = this.sort(entities);

    // Merge the two sorted arrays
    const result: SortedRenderItem[] = [];
    let tileIdx = 0;
    let entityIdx = 0;

    while (tileIdx < sortedTiles.length && entityIdx < sortedEntities.length) {
      if (sortedTiles[tileIdx].depth <= sortedEntities[entityIdx].depth) {
        result.push(sortedTiles[tileIdx]);
        tileIdx++;
      } else {
        result.push(sortedEntities[entityIdx]);
        entityIdx++;
      }
    }

    // Append remaining items
    while (tileIdx < sortedTiles.length) {
      result.push(sortedTiles[tileIdx]);
      tileIdx++;
    }

    while (entityIdx < sortedEntities.length) {
      result.push(sortedEntities[entityIdx]);
      entityIdx++;
    }

    return result;
  }

  // ==========================================================================
  // Occlusion Detection
  // ==========================================================================

  /**
   * Check if item A occludes (renders in front of) item B.
   *
   * Item A occludes item B if:
   * 1. A has a higher depth value than B (renders later)
   * 2. A's visual bounds would overlap B when rendered
   *
   * This is a simplified check that considers grid position and elevation.
   * For pixel-perfect occlusion, actual sprite bounds would need to be considered.
   *
   * ## Occlusion Rules
   *
   * - Same position: higher elevation occludes lower
   * - Same elevation: higher (row + col) occludes lower
   * - Different position and elevation: check if visual overlap possible
   *
   * @param a - Potential occluding item (in front)
   * @param b - Potentially occluded item (behind)
   * @returns True if A would render on top of B
   *
   * @example
   * ```typescript
   * const tileA = { id: 'a', col: 2, row: 2, elevation: 1, type: 'tile' };
   * const tileB = { id: 'b', col: 2, row: 2, elevation: 0, type: 'tile' };
   * sorter.occludes(tileA, tileB); // true - A is elevated above B
   * ```
   */
  occludes(a: DepthSortable, b: DepthSortable): boolean {
    const depthA = this.calculateDepth(a);
    const depthB = this.calculateDepth(b);

    // A must have higher depth to occlude B
    if (depthA <= depthB) {
      return false;
    }

    // Check if positions could cause visual overlap
    // In isometric view, tiles at same or adjacent positions can overlap
    const colDiff = a.col - b.col;
    const rowDiff = a.row - b.row;
    const elevationDiff = a.elevation - b.elevation;

    // Same position - definitely occludes if higher depth
    if (colDiff === 0 && rowDiff === 0) {
      return true;
    }

    // Check if A is in front of B (closer to camera)
    // In isometric, "in front" means higher row+col sum
    const sumDiff = (a.row + a.col) - (b.row + b.col);

    // A is in front if it has a higher row+col sum
    // OR if it's elevated enough to overlap visually
    if (sumDiff > 0) {
      return true;
    }

    // Check elevation-based occlusion for adjacent tiles
    // A tile at higher elevation can occlude tiles behind it
    if (elevationDiff > 0 && sumDiff >= -1) {
      return true;
    }

    return false;
  }

  /**
   * Get all items that would be occluded by the given item.
   *
   * This method finds all items in a list that would be hidden behind
   * the specified item when rendered. Useful for:
   * - Visibility optimization (skip rendering occluded items)
   * - Selection highlighting (show what's being covered)
   * - Debug visualization
   *
   * @param item - The item to check for occlusion
   * @param allItems - Array of all items to check against
   * @returns Array of items that would be occluded by the given item
   *
   * @example
   * ```typescript
   * const building = { id: 'tower', col: 5, row: 5, elevation: 3, type: 'tile' };
   * const occluded = sorter.getOccludedItems(building, allMapItems);
   * console.log(`Building occludes ${occluded.length} items`);
   * ```
   */
  getOccludedItems(
    item: DepthSortable,
    allItems: DepthSortable[]
  ): DepthSortable[] {
    return allItems.filter((other) => {
      // Can't occlude itself
      if (other.id === item.id) {
        return false;
      }
      return this.occludes(item, other);
    });
  }

  // ==========================================================================
  // Configuration Methods
  // ==========================================================================

  /**
   * Update the depth sorter configuration.
   *
   * @param config - New configuration values to apply
   */
  setConfig(config: Partial<DepthSorterConfig>): void {
    if (config.elevationWeight !== undefined) {
      this.elevationWeight = config.elevationWeight;
    }
    if (config.rowWeight !== undefined) {
      this.rowWeight = config.rowWeight;
    }
    if (config.colWeight !== undefined) {
      this.colWeight = config.colWeight;
    }
    if (config.tileHeight !== undefined) {
      this.tileHeight = config.tileHeight;
    }
    if (config.elevationPixelOffset !== undefined) {
      this.elevationPixelOffset = config.elevationPixelOffset;
    }
  }

  /**
   * Get the current configuration.
   *
   * @returns Current configuration values
   */
  getConfig(): Required<DepthSorterConfig> {
    return {
      elevationWeight: this.elevationWeight,
      rowWeight: this.rowWeight,
      colWeight: this.colWeight,
      tileHeight: this.tileHeight,
      elevationPixelOffset: this.elevationPixelOffset,
    };
  }

  // ==========================================================================
  // Private Helper Methods
  // ==========================================================================

  /**
   * Extract elevation value from tile metadata.
   *
   * @param tile - The tile to extract elevation from
   * @returns Elevation value (defaults to 0 if not present)
   */
  private extractElevation(tile: Tile): number {
    if (!tile.metadata) {
      return 0;
    }

    const elevation = tile.metadata['elevation'];
    if (typeof elevation === 'number') {
      return elevation;
    }

    return 0;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new TileDepthSorter instance with custom configuration.
 *
 * @param config - Optional configuration
 * @returns New TileDepthSorter instance
 */
export function createTileDepthSorter(config?: DepthSorterConfig): TileDepthSorter {
  return new TileDepthSorter(config);
}

/**
 * Create a depth sorter optimized for standard 64x32 isometric tiles.
 *
 * @returns TileDepthSorter configured for standard isometric
 */
export function createStandardIsoSorter(): TileDepthSorter {
  return new TileDepthSorter({
    elevationWeight: 1000,
    rowWeight: 100,
    colWeight: 1,
    tileHeight: 32,
    elevationPixelOffset: 16,
  });
}

/**
 * Create a depth sorter for large-scale maps with higher resolution.
 *
 * This configuration uses larger weights to prevent floating-point
 * precision issues with very large maps.
 *
 * @returns TileDepthSorter configured for large maps
 */
export function createLargeMapSorter(): TileDepthSorter {
  return new TileDepthSorter({
    elevationWeight: 100000,
    rowWeight: 1000,
    colWeight: 10,
    tileHeight: 32,
    elevationPixelOffset: 16,
  });
}

// ============================================================================
// Singleton Instance
// ============================================================================

/**
 * Default singleton instance of TileDepthSorter.
 *
 * Use this for simple cases where you don't need custom configuration.
 *
 * @example
 * ```typescript
 * import { tileDepthSorter } from './TileDepthSorter';
 *
 * const sorted = tileDepthSorter.sort(items);
 * ```
 */
export const tileDepthSorter = new TileDepthSorter();

// ============================================================================
// Default Export
// ============================================================================

export default TileDepthSorter;

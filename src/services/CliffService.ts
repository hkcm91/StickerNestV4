/**
 * StickerNest - Cliff Service
 *
 * Detects and manages cliff faces for isometric tiles with elevation.
 * When a tile is higher than its neighbors, cliff faces (vertical walls)
 * need to be rendered on the appropriate sides.
 *
 * ISOMETRIC COORDINATE SYSTEM & CLIFF VISIBILITY
 * ==============================================
 *
 * In isometric projection, the camera views the scene from a 45-degree angle
 * above the scene, typically from the "southeast" direction. This means:
 *
 *       North (-row)
 *           ^
 *           |
 *    West <-+-> East (+col)
 *           |
 *           v
 *       South (+row)
 *
 * Visual representation of a tile (diamond shape in isometric view):
 *
 *              Top (N corner)
 *               /\
 *              /  \
 *             /    \
 *      Left  /      \  Right
 *      (W)  <        > (E)
 *            \      /
 *             \    /
 *              \  /
 *               \/
 *             Bottom (S corner)
 *
 * CLIFF FACE VISIBILITY RULES:
 * ----------------------------
 * - FRONT (South edge): Always visible - faces the camera directly
 * - LEFT (West edge): Usually visible - faces camera-left
 * - RIGHT (East edge): Usually visible - faces camera-right
 * - BACK (North edge): Hidden - occluded by the tile's surface
 *
 * Corner faces fill gaps between adjacent cliff faces at tile corners:
 * - FRONT-LEFT: Corner between south and west edges
 * - FRONT-RIGHT: Corner between south and east edges
 * - BACK-LEFT: Corner at northwest (rarely visible)
 * - BACK-RIGHT: Corner at northeast (rarely visible)
 *
 * ELEVATION SYSTEM:
 * -----------------
 * - Elevation is measured in integer units (0, 1, 2, etc.)
 * - Each elevation unit corresponds to a configurable pixel height
 * - A cliff face is generated when a tile is HIGHER than its neighbor
 * - The cliff face height = (tile elevation - neighbor elevation)
 *
 * RENDERING ORDER:
 * ----------------
 * Cliffs must be rendered in back-to-front order for proper occlusion:
 * 1. Back corners (back-left, back-right) - if visible
 * 2. Side faces (left, right)
 * 3. Front corners (front-left, front-right)
 * 4. Front face
 */

import type { IGridService } from './GridService';
import type { GridCoord, WorldCoord, Viewport } from '../types/spatial';
import { DEFAULT_ELEVATION_HEIGHT } from '../types/tileMap';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Direction of a cliff face relative to isometric camera view.
 *
 * Directions map to grid edges/corners:
 * - front: South edge (row + 1 direction)
 * - left: West edge (col - 1 direction)
 * - right: East edge (col + 1 direction)
 * - front-left: Southwest corner
 * - front-right: Southeast corner
 * - back-left: Northwest corner
 * - back-right: Northeast corner
 */
export type CliffFaceDirection =
  | 'front'       // Facing camera (south edge of tile)
  | 'left'        // Left side (west edge)
  | 'right'       // Right side (east edge)
  | 'front-left'  // Corner facing camera-left (southwest)
  | 'front-right' // Corner facing camera-right (southeast)
  | 'back-left'   // Back corner left (northwest, rarely visible)
  | 'back-right'; // Back corner right (northeast, rarely visible)

/**
 * Detected cliff face with full metadata.
 *
 * A cliff face represents a vertical wall that appears when a tile
 * is at a higher elevation than an adjacent tile.
 */
export interface CliffFace {
  /** Direction of this cliff face in isometric view */
  direction: CliffFaceDirection;

  /** Height difference in elevation units (always positive) */
  heightDiff: number;

  /** Grid column of the elevated (higher) tile */
  tileCol: number;

  /** Grid row of the elevated (higher) tile */
  tileRow: number;

  /** Elevation of the elevated tile */
  tileElevation: number;

  /** Grid column of the lower neighbor tile */
  neighborCol: number;

  /** Grid row of the lower neighbor tile */
  neighborRow: number;

  /** Elevation of the lower neighbor (may be 0 for empty/void tiles) */
  neighborElevation: number;
}

/**
 * Configuration for rendering cliff faces.
 *
 * This configuration connects cliff detection to the rendering system,
 * specifying which sprites to use and how to shade different faces.
 */
export interface CliffRenderConfig {
  /** Pixel height per elevation unit for rendering */
  elevationHeight: number;

  /** ID of the tileset containing cliff sprites */
  cliffTilesetId: string;

  /**
   * Sprite indices for each face direction and height.
   *
   * Each record maps height difference to sprite index:
   * - Key 1 = sprite for height difference of 1
   * - Key 2 = sprite for height difference of 2
   * - etc.
   *
   * If height exceeds available keys, use the highest available sprite.
   */
  faceSprites: {
    front: Record<number, number>;
    left: Record<number, number>;
    right: Record<number, number>;
    frontLeft: Record<number, number>;
    frontRight: Record<number, number>;
    backLeft: Record<number, number>;
    backRight: Record<number, number>;
  };

  /**
   * Shading multipliers for each face direction.
   *
   * These simulate lighting from a consistent direction:
   * - 1.0 = no shading (fully lit)
   * - < 1.0 = darker (in shadow)
   * - > 1.0 = lighter (facing light, highlight)
   *
   * Typical values assume light from upper-right:
   * - right: 1.15 (facing light, highlight)
   * - front: 1.0 (neutral)
   * - left: 0.7 (away from light, shadow)
   */
  faceShading: {
    front: number;
    left: number;
    right: number;
    frontLeft: number;
    frontRight: number;
    backLeft: number;
    backRight: number;
  };
}

/**
 * Complete cliff data for a single tile position.
 *
 * Contains all cliff faces that need to be rendered for a tile
 * based on its elevation relative to neighbors.
 */
export interface TileCliffData {
  /** Grid column of the tile */
  col: number;

  /** Grid row of the tile */
  row: number;

  /** Elevation of the tile */
  elevation: number;

  /** All cliff faces for this tile (may be empty if no cliffs) */
  faces: CliffFace[];

  /** Maximum cliff height across all faces (for culling/LOD) */
  maxCliffHeight: number;
}

/**
 * Screen position and dimensions for rendering a cliff face.
 */
export interface CliffScreenPosition {
  /** X coordinate on screen */
  x: number;

  /** Y coordinate on screen */
  y: number;

  /** Width of the cliff face sprite */
  width: number;

  /** Height of the cliff face sprite */
  height: number;

  /** Rendering depth for sorting (lower = drawn first/behind) */
  depth: number;
}

/**
 * Bounds for limiting cliff detection area.
 */
export interface CliffDetectionBounds {
  minCol: number;
  maxCol: number;
  minRow: number;
  maxRow: number;
}

/**
 * Sprite information for a cliff face.
 */
export interface CliffSpriteInfo {
  /** Tileset ID containing the sprite */
  tilesetId: string;
  /** Sprite index within the tileset */
  spriteIndex: number;
  /** Whether a sprite was found for this face */
  found: boolean;
}

// ============================================================================
// Direction Constants and Helpers
// ============================================================================

/**
 * Neighbor offsets for each cliff face direction.
 * Maps direction to the grid offset where the lower neighbor would be.
 */
const DIRECTION_OFFSETS: Record<CliffFaceDirection, { col: number; row: number }> = {
  'front': { col: 0, row: 1 },        // South neighbor
  'left': { col: -1, row: 0 },        // West neighbor
  'right': { col: 1, row: 0 },        // East neighbor
  'front-left': { col: -1, row: 1 },  // Southwest neighbor
  'front-right': { col: 1, row: 1 },  // Southeast neighbor
  'back-left': { col: -1, row: -1 },  // Northwest neighbor
  'back-right': { col: 1, row: -1 },  // Northeast neighbor
};

/**
 * Cardinal directions that are typically visible from isometric view.
 * Back-facing directions are hidden by the tile surface.
 */
const VISIBLE_DIRECTIONS: CliffFaceDirection[] = [
  'front',
  'left',
  'right',
  'front-left',
  'front-right',
];

/**
 * Cardinal (edge) directions for basic cliff detection.
 */
const CARDINAL_DIRECTIONS: CliffFaceDirection[] = ['front', 'left', 'right'];

/**
 * Diagonal (corner) directions for filling gaps.
 */
const DIAGONAL_DIRECTIONS: CliffFaceDirection[] = [
  'front-left',
  'front-right',
  'back-left',
  'back-right',
];

/**
 * Rendering order for cliff faces (back to front).
 * Faces earlier in this array should be rendered first.
 */
const RENDER_ORDER: CliffFaceDirection[] = [
  'back-left',
  'back-right',
  'left',
  'right',
  'front-left',
  'front-right',
  'front',
];

// ============================================================================
// Default Configuration
// ============================================================================

/** Default shading multipliers for cliff faces */
export const DEFAULT_CLIFF_SHADING: CliffRenderConfig['faceShading'] = {
  front: 1.0,        // Front faces are fully lit
  left: 0.7,         // Left faces are darker (west-facing shadow)
  right: 1.15,       // Right faces are lighter (east-facing highlight)
  frontLeft: 0.8,    // Front-left corner blend
  frontRight: 1.1,   // Front-right corner blend
  backLeft: 0.6,     // Back-left is darkest (least visible)
  backRight: 1.0,    // Back-right matches front
};

/**
 * Default cliff rendering configuration.
 * Uses placeholder sprite indices - override with actual tileset data.
 */
export const DEFAULT_CLIFF_CONFIG: CliffRenderConfig = {
  elevationHeight: DEFAULT_ELEVATION_HEIGHT,
  cliffTilesetId: 'default-cliffs',
  faceSprites: {
    front: { 1: 0, 2: 1, 3: 2 },
    left: { 1: 3, 2: 4, 3: 5 },
    right: { 1: 6, 2: 7, 3: 8 },
    frontLeft: { 1: 9, 2: 10, 3: 11 },
    frontRight: { 1: 12, 2: 13, 3: 14 },
    backLeft: { 1: 15, 2: 16, 3: 17 },
    backRight: { 1: 18, 2: 19, 3: 20 },
  },
  faceShading: DEFAULT_CLIFF_SHADING,
};

// ============================================================================
// Cliff Service Implementation
// ============================================================================

/**
 * Service for detecting and managing cliff faces in isometric tile maps.
 *
 * This service analyzes elevation differences between tiles and generates
 * cliff face data for rendering vertical walls between elevation levels.
 *
 * Usage:
 * ```typescript
 * // Initialize with configuration
 * cliffService.setConfig({
 *   elevationHeight: 16,
 *   cliffTilesetId: 'terrain-cliffs',
 *   faceSprites: { ... },
 *   faceShading: { ... }
 * });
 *
 * // Detect cliffs for a single tile
 * const faces = cliffService.detectCliffFaces(5, 3, 2, (col, row) => {
 *   return elevationMap.get(`${col},${row}`) ?? 0;
 * });
 *
 * // Or detect all cliffs in a region
 * const allCliffs = cliffService.detectAllCliffs(elevationMap, bounds);
 * ```
 */
class CliffService {
  private config: CliffRenderConfig;

  /**
   * Create a new CliffService instance.
   *
   * @param config - Optional partial configuration (merged with defaults)
   */
  constructor(config: Partial<CliffRenderConfig> = {}) {
    this.config = { ...DEFAULT_CLIFF_CONFIG, ...config };
  }

  /**
   * Set the cliff rendering configuration.
   *
   * This should be called before using sprite-related methods.
   * Configuration includes sprite indices and shading values.
   *
   * @param config - The cliff rendering configuration (partial, merged with existing)
   */
  setConfig(config: Partial<CliffRenderConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get the current cliff rendering configuration.
   *
   * @returns Current configuration
   */
  getConfig(): CliffRenderConfig {
    return { ...this.config };
  }

  /**
   * Detect cliff faces for a single tile based on neighbor elevations.
   *
   * Compares the tile's elevation to each neighbor. If the tile is higher
   * than a neighbor, a cliff face is generated facing that direction.
   *
   * @param col - Grid column of the tile
   * @param row - Grid row of the tile
   * @param elevation - Elevation of the tile
   * @param getNeighborElevation - Function to retrieve neighbor elevation
   * @returns Array of detected cliff faces (empty if no cliffs)
   *
   * @example
   * ```typescript
   * const faces = cliffService.detectCliffFaces(5, 3, 2, (col, row) => {
   *   // Return 0 for out-of-bounds or empty tiles
   *   return worldMap.getElevation(col, row) ?? 0;
   * });
   * ```
   */
  detectCliffFaces(
    col: number,
    row: number,
    elevation: number,
    getNeighborElevation: (col: number, row: number) => number
  ): CliffFace[] {
    const faces: CliffFace[] = [];

    // Skip tiles at ground level (elevation 0)
    if (elevation <= 0) {
      return faces;
    }

    // Track which cardinal directions have cliffs (for corner detection)
    const hasCliff: Record<CliffFaceDirection, boolean> = {
      'front': false,
      'left': false,
      'right': false,
      'front-left': false,
      'front-right': false,
      'back-left': false,
      'back-right': false,
    };

    // Check cardinal directions (edges) first
    for (const direction of CARDINAL_DIRECTIONS) {
      const offset = DIRECTION_OFFSETS[direction];
      const neighborCol = col + offset.col;
      const neighborRow = row + offset.row;
      const neighborElevation = getNeighborElevation(neighborCol, neighborRow);
      const heightDiff = elevation - neighborElevation;

      if (heightDiff > 0) {
        faces.push({
          direction,
          heightDiff,
          tileCol: col,
          tileRow: row,
          tileElevation: elevation,
          neighborCol,
          neighborRow,
          neighborElevation,
        });
        hasCliff[direction] = true;
      }
    }

    // Check diagonal directions (corners) for filling gaps
    // A corner cliff is needed when both adjacent edges have cliffs
    // OR when the corner neighbor itself is lower
    for (const direction of DIAGONAL_DIRECTIONS) {
      const offset = DIRECTION_OFFSETS[direction];
      const neighborCol = col + offset.col;
      const neighborRow = row + offset.row;
      const neighborElevation = getNeighborElevation(neighborCol, neighborRow);
      const heightDiff = elevation - neighborElevation;

      if (heightDiff > 0) {
        // Determine if this corner should be rendered based on adjacent edges
        const shouldRenderCorner = this.shouldRenderCorner(direction, hasCliff, heightDiff);

        if (shouldRenderCorner) {
          faces.push({
            direction,
            heightDiff,
            tileCol: col,
            tileRow: row,
            tileElevation: elevation,
            neighborCol,
            neighborRow,
            neighborElevation,
          });
        }
      }
    }

    return faces;
  }

  /**
   * Detect cliff faces using an elevation map.
   *
   * Convenience method that wraps detectCliffFaces with a Map-based lookup.
   *
   * @param col - Grid column of the tile
   * @param row - Grid row of the tile
   * @param elevationMap - Map of "col,row" keys to elevation values
   * @returns Array of detected cliff faces
   *
   * @example
   * ```typescript
   * const elevationMap = new Map<string, number>();
   * elevationMap.set("5,3", 2);
   * elevationMap.set("5,4", 0);
   *
   * const faces = cliffService.detectCliffFacesFromMap(5, 3, elevationMap);
   * ```
   */
  detectCliffFacesFromMap(
    col: number,
    row: number,
    elevationMap: Map<string, number>
  ): CliffFace[] {
    const elevation = elevationMap.get(`${col},${row}`) ?? 0;
    return this.detectCliffFaces(col, row, elevation, (c, r) => {
      return elevationMap.get(`${c},${r}`) ?? 0;
    });
  }

  /**
   * Process an entire map region and return all cliff data.
   *
   * Efficiently scans the elevation map and generates cliff data
   * for all tiles that have elevation differences with neighbors.
   *
   * @param elevationMap - Map of "col,row" keys to elevation values
   * @param bounds - Optional bounds to limit the scan region
   * @returns Array of TileCliffData for all tiles with cliffs
   *
   * @example
   * ```typescript
   * const allCliffs = cliffService.detectAllCliffs(elevationMap, {
   *   minCol: 0, maxCol: 100,
   *   minRow: 0, maxRow: 100
   * });
   *
   * for (const tileCliff of allCliffs) {
   *   for (const face of tileCliff.faces) {
   *     renderCliffFace(face);
   *   }
   * }
   * ```
   */
  detectAllCliffs(
    elevationMap: Map<string, number>,
    bounds?: { minCol: number; maxCol: number; minRow: number; maxRow: number }
  ): TileCliffData[] {
    const results: TileCliffData[] = [];

    // If bounds provided, iterate over the bounded region
    if (bounds) {
      for (let row = bounds.minRow; row <= bounds.maxRow; row++) {
        for (let col = bounds.minCol; col <= bounds.maxCol; col++) {
          const elevation = elevationMap.get(`${col},${row}`);
          if (elevation !== undefined && elevation > 0) {
            const cliffData = this.getTileCliffData(col, row, elevationMap);
            if (cliffData.faces.length > 0) {
              results.push(cliffData);
            }
          }
        }
      }
    } else {
      // Iterate over all entries in the elevation map
      elevationMap.forEach((elevation, key) => {
        if (elevation > 0) {
          const [colStr, rowStr] = key.split(',');
          const col = parseInt(colStr, 10);
          const row = parseInt(rowStr, 10);

          if (!isNaN(col) && !isNaN(row)) {
            const cliffData = this.getTileCliffData(col, row, elevationMap);
            if (cliffData.faces.length > 0) {
              results.push(cliffData);
            }
          }
        }
      });
    }

    return results;
  }

  /**
   * Get complete cliff data for a single tile position.
   *
   * @param col - Grid column
   * @param row - Grid row
   * @param elevationMap - Elevation map for lookups
   * @returns TileCliffData with all faces and metadata
   */
  private getTileCliffData(
    col: number,
    row: number,
    elevationMap: Map<string, number>
  ): TileCliffData {
    const elevation = elevationMap.get(`${col},${row}`) ?? 0;
    const faces = this.detectCliffFacesFromMap(col, row, elevationMap);
    const maxCliffHeight = faces.reduce(
      (max, face) => Math.max(max, face.heightDiff),
      0
    );

    return {
      col,
      row,
      elevation,
      faces,
      maxCliffHeight,
    };
  }

  /**
   * Get the sprite information for a cliff face based on direction and height.
   *
   * Returns sprite info with tilesetId, spriteIndex, and whether a sprite was found.
   *
   * @param face - The cliff face to get a sprite for
   * @returns CliffSpriteInfo with sprite details
   */
  getCliffSprite(face: CliffFace): CliffSpriteInfo {
    const spriteMap = this.getSpriteMapForDirection(face.direction);
    const maxHeight = this.getMaxConfiguredHeight(spriteMap);
    const height = Math.min(face.heightDiff, maxHeight);
    const spriteIndex = spriteMap[height];

    return {
      tilesetId: this.config.cliffTilesetId,
      spriteIndex: spriteIndex ?? 0,
      found: spriteIndex !== undefined,
    };
  }

  /**
   * Get the sprite map for a given direction from config.
   *
   * @param direction - Cliff face direction
   * @returns Record mapping height to sprite index
   */
  private getSpriteMapForDirection(direction: CliffFaceDirection): Record<number, number> {
    switch (direction) {
      case 'front':
        return this.config.faceSprites.front;
      case 'left':
        return this.config.faceSprites.left;
      case 'right':
        return this.config.faceSprites.right;
      case 'front-left':
        return this.config.faceSprites.frontLeft;
      case 'front-right':
        return this.config.faceSprites.frontRight;
      case 'back-left':
        return this.config.faceSprites.backLeft;
      case 'back-right':
        return this.config.faceSprites.backRight;
      default:
        return this.config.faceSprites.front;
    }
  }

  /**
   * Get the maximum configured height for a sprite map.
   *
   * @param spriteMap - Sprite map to check
   * @returns Maximum height key, or 1 if empty
   */
  private getMaxConfiguredHeight(spriteMap: Record<number, number>): number {
    const heights = Object.keys(spriteMap).map(Number);
    return heights.length > 0 ? Math.max(...heights) : 1;
  }

  /**
   * Get the shading multiplier for a cliff face direction.
   *
   * Shading simulates directional lighting. The returned value
   * should be multiplied with the sprite color/alpha.
   * Values < 1 darken the face, values > 1 lighten it.
   *
   * @param direction - Cliff face direction
   * @returns Shading multiplier (typically 0.0-2.0), defaults to 1.0
   */
  getCliffShading(direction: CliffFaceDirection): number {
    switch (direction) {
      case 'front':
        return this.config.faceShading.front;
      case 'left':
        return this.config.faceShading.left;
      case 'right':
        return this.config.faceShading.right;
      case 'front-left':
        return this.config.faceShading.frontLeft;
      case 'front-right':
        return this.config.faceShading.frontRight;
      case 'back-left':
        return this.config.faceShading.backLeft;
      case 'back-right':
        return this.config.faceShading.backRight;
      default:
        return 1.0;
    }
  }

  /**
   * Calculate RGB color multipliers from a shading value.
   * Useful for applying shading to sprite rendering.
   *
   * @param shading - The shading multiplier
   * @returns RGB multipliers clamped to [0, 1]
   */
  shadingToRGB(shading: number): { r: number; g: number; b: number } {
    const clamped = Math.max(0, Math.min(2, shading));
    // For values > 1, we would ideally blend toward white, but
    // for simplicity we cap at 1 for the multiplier
    const value = Math.min(1, clamped);
    return { r: value, g: value, b: value };
  }

  /**
   * Calculate screen position for rendering a cliff face.
   *
   * Cliff faces render below their tile, offset based on the height
   * difference and the direction of the face.
   *
   * In isometric view:
   * - Front faces extend straight down from the front edge
   * - Left faces extend down and to the left
   * - Right faces extend down and to the right
   *
   * @param face - The cliff face to position
   * @param gridService - Grid service for coordinate transforms
   * @param elevationHeight - Pixel height per elevation unit (optional, uses config default)
   * @returns Screen position, dimensions, and depth for the cliff sprite
   */
  getCliffScreenPosition(
    face: CliffFace,
    gridService: IGridService,
    elevationHeight: number = this.config.elevationHeight
  ): CliffScreenPosition {
    const config = gridService.getConfig();
    const cellWidth = config.cellWidth;
    const cellHeight = config.cellHeight;

    // Get the world position of the elevated tile
    const tileWorld = gridService.gridToWorld({
      col: face.tileCol,
      row: face.tileRow,
    });

    // Get cell center for positioning
    const tileCenter = gridService.getCellCenter({
      col: face.tileCol,
      row: face.tileRow,
    });

    // Calculate the base offset for the cliff face based on direction
    const directionOffset = this.getDirectionOffset(
      face.direction,
      cellWidth,
      cellHeight
    );

    // Calculate vertical offset based on elevation
    // The cliff extends downward from the elevated tile
    const elevationOffset = face.tileElevation * elevationHeight;

    // Calculate cliff face dimensions
    const cliffHeight = face.heightDiff * elevationHeight;
    const cliffWidth = this.getCliffWidth(face.direction, cellWidth, cellHeight);

    // Calculate rendering depth
    const depth = this.calculateCliffDepth(face);

    return {
      x: tileCenter.x + directionOffset.x - cliffWidth / 2,
      y: tileCenter.y + directionOffset.y - elevationOffset + cellHeight / 2,
      width: cliffWidth,
      height: cliffHeight,
      depth,
    };
  }

  /**
   * Calculate rendering depth for a cliff face.
   * Depth determines draw order: lower depth = drawn first (behind).
   *
   * @param face - The cliff face
   * @returns Depth value for sorting
   */
  private calculateCliffDepth(face: CliffFace): number {
    // Base depth from grid position (isometric depth)
    const baseDepth = (face.tileCol + face.tileRow) * 0.5;

    // Adjust based on direction (back faces drawn first)
    const directionOffset = this.getDirectionDepthOffset(face.direction);

    // Lower elevations drawn first
    const elevationOffset = face.neighborElevation * 0.01;

    return baseDepth + directionOffset + elevationOffset;
  }

  /**
   * Get depth offset for a cliff face direction.
   * Back-facing cliffs are drawn first, front-facing last.
   */
  private getDirectionDepthOffset(direction: CliffFaceDirection): number {
    switch (direction) {
      case 'back-left':
        return -0.3;
      case 'back-right':
        return -0.2;
      case 'left':
        return -0.1;
      case 'right':
        return 0.0;
      case 'front-left':
        return 0.1;
      case 'front-right':
        return 0.2;
      case 'front':
        return 0.3;
      default:
        return 0;
    }
  }

  /**
   * Get the pixel offset for a cliff face direction.
   *
   * @param direction - Cliff face direction
   * @param cellWidth - Tile cell width
   * @param cellHeight - Tile cell height
   * @returns X and Y offset from tile center
   */
  private getDirectionOffset(
    direction: CliffFaceDirection,
    cellWidth: number,
    cellHeight: number
  ): { x: number; y: number } {
    const halfW = cellWidth / 2;
    const halfH = cellHeight / 2;

    switch (direction) {
      case 'front':
        // Bottom point of diamond
        return { x: 0, y: halfH };
      case 'left':
        // Left point of diamond
        return { x: -halfW, y: 0 };
      case 'right':
        // Right point of diamond
        return { x: halfW, y: 0 };
      case 'front-left':
        // Between bottom and left
        return { x: -halfW / 2, y: halfH / 2 };
      case 'front-right':
        // Between bottom and right
        return { x: halfW / 2, y: halfH / 2 };
      case 'back-left':
        // Between top and left
        return { x: -halfW / 2, y: -halfH / 2 };
      case 'back-right':
        // Between top and right
        return { x: halfW / 2, y: -halfH / 2 };
      default:
        return { x: 0, y: 0 };
    }
  }

  /**
   * Get the width of a cliff face based on direction.
   *
   * @param direction - Cliff face direction
   * @param cellWidth - Tile cell width
   * @param cellHeight - Tile cell height
   * @returns Width in pixels
   */
  private getCliffWidth(
    direction: CliffFaceDirection,
    cellWidth: number,
    cellHeight: number
  ): number {
    const halfW = cellWidth / 2;

    switch (direction) {
      case 'front':
        // Front face spans the full bottom edge
        return cellWidth;
      case 'left':
      case 'right':
        // Side faces span half the width (one edge of diamond)
        return halfW;
      case 'front-left':
      case 'front-right':
      case 'back-left':
      case 'back-right':
        // Corner pieces are small connectors
        return halfW / 2;
      default:
        return halfW;
    }
  }

  /**
   * Sort cliff faces for proper back-to-front rendering.
   *
   * In isometric view, faces must be drawn in a specific order
   * to prevent incorrect overlaps. Back faces are drawn first,
   * then sides, then front.
   *
   * @param faces - Array of cliff faces to sort
   * @returns New sorted array (does not modify input)
   */
  sortCliffFacesForRendering(faces: CliffFace[]): CliffFace[] {
    return [...faces].sort((a, b) => {
      const orderA = RENDER_ORDER.indexOf(a.direction);
      const orderB = RENDER_ORDER.indexOf(b.direction);
      return orderA - orderB;
    });
  }

  /**
   * Check if a cliff face is visible from current isometric view.
   *
   * In standard isometric projection (camera from southeast):
   * - South, West, and East faces are visible
   * - North faces are occluded by the tile surface
   * - Diagonal back faces may be partially occluded
   *
   * @param face - The cliff face to check
   * @param hideBackFaces - Whether to hide back-facing cliffs (default: false)
   * @returns True if the face should be rendered
   */
  isCliffFaceVisible(face: CliffFace, hideBackFaces: boolean = false): boolean {
    // A cliff face is only visible if there's a height difference
    if (face.heightDiff <= 0) {
      return false;
    }

    // Optionally hide back faces (they're usually occluded anyway)
    if (hideBackFaces) {
      if (face.direction === 'back-left' || face.direction === 'back-right') {
        return false;
      }
    }

    return VISIBLE_DIRECTIONS.includes(face.direction);
  }

  /**
   * Filter cliff faces to only include visible ones.
   *
   * @param faces - Array of cliff faces
   * @param hideBackFaces - Whether to hide back-facing cliffs
   * @returns Array of visible cliff faces
   */
  filterVisibleFaces(faces: CliffFace[], hideBackFaces: boolean = false): CliffFace[] {
    return faces.filter((face) => this.isCliffFaceVisible(face, hideBackFaces));
  }

  /**
   * Sort multiple tiles' cliff data for rendering.
   * Tiles further back (lower row + col) are sorted first.
   *
   * @param tileCliffs - Array of tile cliff data
   * @returns New sorted array (does not modify input)
   */
  sortTileCliffDataForRendering(tileCliffs: TileCliffData[]): TileCliffData[] {
    return [...tileCliffs].sort((a, b) => {
      // Sort by position (isometric depth)
      const depthA = (a.col + a.row) * 0.5 + a.elevation * 0.01;
      const depthB = (b.col + b.row) * 0.5 + b.elevation * 0.01;
      return depthA - depthB;
    });
  }

  /**
   * Get only primary (non-corner) cliff faces.
   * Useful when corners are rendered separately or not at all.
   *
   * @param faces - Array of cliff faces
   * @returns Array of primary direction faces only
   */
  getPrimaryFaces(faces: CliffFace[]): CliffFace[] {
    return faces.filter((f) => CARDINAL_DIRECTIONS.includes(f.direction));
  }

  /**
   * Get only corner cliff faces.
   *
   * @param faces - Array of cliff faces
   * @returns Array of corner direction faces only
   */
  getCornerFaces(faces: CliffFace[]): CliffFace[] {
    return faces.filter((f) => DIAGONAL_DIRECTIONS.includes(f.direction));
  }

  /**
   * Check if a tile position has any cliff faces.
   *
   * @param col - Column
   * @param row - Row
   * @param elevationMap - Elevation map
   * @returns True if the tile has any cliff faces
   */
  hasCliffFaces(col: number, row: number, elevationMap: Map<string, number>): boolean {
    const faces = this.detectCliffFacesFromMap(col, row, elevationMap);
    return faces.length > 0;
  }

  /**
   * Get the total cliff height for a tile (sum of all face heights).
   * Useful for determining rendering complexity.
   *
   * @param faces - Array of cliff faces
   * @returns Total height of all cliff faces
   */
  getTotalCliffHeight(faces: CliffFace[]): number {
    return faces.reduce((sum, face) => sum + face.heightDiff, 0);
  }

  /**
   * Create a tile key string from column and row.
   *
   * @param col - Column
   * @param row - Row
   * @returns Key string "col,row"
   */
  tileKey(col: number, row: number): string {
    return `${col},${row}`;
  }

  /**
   * Parse a tile key string to column and row.
   *
   * @param key - Key string "col,row"
   * @returns Object with col and row
   */
  parseTileKey(key: string): { col: number; row: number } {
    const [colStr, rowStr] = key.split(',');
    return {
      col: parseInt(colStr, 10),
      row: parseInt(rowStr, 10),
    };
  }

  /**
   * Update cliff data when a tile's elevation changes.
   *
   * When elevation changes, both the changed tile and its neighbors
   * may need their cliff data recalculated.
   *
   * @param col - Grid column of changed tile
   * @param row - Grid row of changed tile
   * @param oldElevation - Previous elevation value
   * @param newElevation - New elevation value
   * @param elevationMap - Current elevation map (should already have new value)
   * @returns Array of grid positions that need re-rendering
   *
   * @example
   * ```typescript
   * // When player raises terrain
   * elevationMap.set("5,3", 3); // Update the map first
   * const affected = cliffService.onElevationChanged(5, 3, 2, 3, elevationMap);
   *
   * for (const pos of affected) {
   *   invalidateTileRender(pos.col, pos.row);
   * }
   * ```
   */
  onElevationChanged(
    col: number,
    row: number,
    oldElevation: number,
    newElevation: number,
    elevationMap: Map<string, number>
  ): { col: number; row: number }[] {
    const affected: { col: number; row: number }[] = [];

    // The changed tile always needs updating
    affected.push({ col, row });

    // All adjacent tiles (including diagonals) may be affected
    // because their cliff faces depend on this tile's elevation
    for (const direction of Object.keys(DIRECTION_OFFSETS) as CliffFaceDirection[]) {
      const offset = DIRECTION_OFFSETS[direction];
      const neighborCol = col + offset.col;
      const neighborRow = row + offset.row;

      // Check if this neighbor exists in the map
      const neighborKey = `${neighborCol},${neighborRow}`;
      if (elevationMap.has(neighborKey)) {
        affected.push({ col: neighborCol, row: neighborRow });
      }
    }

    return affected;
  }

  /**
   * Determine if a corner cliff face should be rendered.
   *
   * Corner faces are used to fill visual gaps between edge faces.
   * They should be rendered when:
   * 1. Both adjacent edge faces exist, OR
   * 2. The diagonal neighbor is significantly lower
   *
   * @param direction - The corner direction being evaluated
   * @param hasCliff - Map of which edge directions have cliffs
   * @param heightDiff - Height difference to the corner neighbor
   * @returns True if the corner should be rendered
   */
  private shouldRenderCorner(
    direction: CliffFaceDirection,
    hasCliff: Record<CliffFaceDirection, boolean>,
    heightDiff: number
  ): boolean {
    switch (direction) {
      case 'front-left':
        // Render if front OR left has a cliff, AND there's a height difference
        return (hasCliff.front || hasCliff.left) && heightDiff > 0;
      case 'front-right':
        // Render if front OR right has a cliff, AND there's a height difference
        return (hasCliff.front || hasCliff.right) && heightDiff > 0;
      case 'back-left':
        // Back corners are rarely visible, only render for large differences
        return hasCliff.left && heightDiff >= 2;
      case 'back-right':
        // Back corners are rarely visible, only render for large differences
        return hasCliff.right && heightDiff >= 2;
      default:
        return false;
    }
  }

  /**
   * Get all tiles that would be affected by cliff rendering for a position.
   *
   * This is useful for determining dirty regions when optimizing rendering.
   *
   * @param col - Grid column
   * @param row - Grid row
   * @param elevation - Tile elevation
   * @param elevationHeight - Pixels per elevation unit
   * @param cellHeight - Cell height in pixels
   * @returns Bounds of affected screen area
   */
  getCliffRenderBounds(
    col: number,
    row: number,
    elevation: number,
    elevationHeight: number,
    cellHeight: number
  ): { minRow: number; maxRow: number } {
    // Cliffs extend downward, potentially covering tiles at lower screen positions
    const cliffExtent = Math.ceil((elevation * elevationHeight) / cellHeight);

    return {
      minRow: row,
      maxRow: row + cliffExtent + 1,
    };
  }

  /**
   * Check if a point is within a cliff face's screen bounds.
   *
   * Useful for hit testing and selection.
   *
   * @param screenX - Screen X coordinate
   * @param screenY - Screen Y coordinate
   * @param position - Cliff screen position
   * @returns True if point is within bounds
   */
  isPointInCliffFace(
    screenX: number,
    screenY: number,
    position: CliffScreenPosition
  ): boolean {
    return (
      screenX >= position.x &&
      screenX < position.x + position.width &&
      screenY >= position.y &&
      screenY < position.y + position.height
    );
  }

  /**
   * Generate a unique key for a cliff face (for caching/deduplication).
   *
   * @param face - The cliff face
   * @returns String key uniquely identifying this face
   */
  getCliffFaceKey(face: CliffFace): string {
    return `${face.tileCol},${face.tileRow}:${face.direction}:${face.heightDiff}`;
  }

  /**
   * Filter cliff faces to only those within a viewport.
   *
   * @param faces - Array of cliff faces
   * @param gridService - Grid service for transforms
   * @param viewport - Current viewport
   * @param elevationHeight - Pixels per elevation unit
   * @returns Filtered array of visible faces
   */
  getCliffFacesInViewport(
    faces: CliffFace[],
    gridService: IGridService,
    viewport: Viewport,
    elevationHeight: number
  ): CliffFace[] {
    return faces.filter((face) => {
      const pos = this.getCliffScreenPosition(face, gridService, elevationHeight);
      const screenPos = gridService.worldToScreen(
        { x: pos.x, y: pos.y },
        viewport
      );

      // Check if any part of the cliff is within viewport
      const scaledWidth = pos.width * viewport.zoom;
      const scaledHeight = pos.height * viewport.zoom;

      return (
        screenPos.x + scaledWidth >= 0 &&
        screenPos.x < viewport.width &&
        screenPos.y + scaledHeight >= 0 &&
        screenPos.y < viewport.height
      );
    });
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new CliffService instance.
 *
 * @param config - Optional partial configuration (merged with defaults)
 * @returns New CliffService instance
 */
export function createCliffService(config: Partial<CliffRenderConfig> = {}): CliffService {
  return new CliffService(config);
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultInstance: CliffService | null = null;

/**
 * Get or create the default cliff service instance.
 *
 * @returns The default CliffService instance
 */
export function getCliffService(): CliffService {
  if (!defaultInstance) {
    defaultInstance = createCliffService();
  }
  return defaultInstance;
}

/**
 * Set the default cliff service configuration.
 *
 * @param config - Partial configuration to apply
 */
export function setDefaultCliffConfig(config: Partial<CliffRenderConfig>): void {
  if (!defaultInstance) {
    defaultInstance = createCliffService(config);
  } else {
    defaultInstance.setConfig(config);
  }
}

/**
 * Default singleton instance of CliffService.
 * @deprecated Use getCliffService() instead for lazy initialization
 */
export const cliffService = getCliffService();

// ============================================================================
// Exports
// ============================================================================

export { CliffService };
export default createCliffService;

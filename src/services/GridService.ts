/**
 * StickerNest - Grid Service
 *
 * Coordinate transformation service for multiple grid types.
 * Handles orthogonal, isometric, and hexagonal (pointy/flat) grids.
 *
 * Coordinate Systems:
 * - Grid (col, row): Integer cell coordinates
 * - World (x, y): Floating point world space (pixels/units)
 * - Screen (x, y): Pixel coordinates relative to viewport
 *
 * Usage:
 *   const grid = createGridService({ type: 'isometric', cellWidth: 64, cellHeight: 32 });
 *   const world = grid.gridToWorld({ col: 5, row: 3 });
 *   const gridPos = grid.screenToGrid({ x: 400, y: 300 }, viewport);
 */

import {
  GridType,
  GridConfig,
  GridCoord,
  WorldCoord,
  ScreenCoord,
  Viewport,
  WorldBounds,
  CellPolygon,
  HexCubeCoord,
  DEFAULT_GRID_CONFIG,
  gridCoord,
  worldCoord,
  offsetToCube,
  cubeToOffset,
} from '../types/spatial';

// ============================================================================
// Grid Service Interface
// ============================================================================

/** Result of world-to-grid conversion with elevation */
export interface GridCoordWithElevation {
  coord: GridCoord;
  elevation: number;
}

/** Cell with elevation for visibility queries */
export interface CellWithElevation {
  coord: GridCoord;
  elevation: number;
}

export interface IGridService {
  // Configuration
  setConfig(config: GridConfig): void;
  getConfig(): GridConfig;

  // Core transforms: Grid <-> World
  gridToWorld(coord: GridCoord): WorldCoord;
  worldToGrid(world: WorldCoord): GridCoord;

  // Viewport transforms: World <-> Screen
  worldToScreen(world: WorldCoord, viewport: Viewport): ScreenCoord;
  screenToWorld(screen: ScreenCoord, viewport: Viewport): WorldCoord;

  // Combined: Screen -> Grid
  screenToGrid(screen: ScreenCoord, viewport: Viewport): GridCoord;
  gridToScreen(coord: GridCoord, viewport: Viewport): ScreenCoord;

  // Snapping
  snapToGrid(world: WorldCoord): WorldCoord;
  snapToGridCenter(world: WorldCoord): WorldCoord;

  // Cell geometry
  getCellBounds(coord: GridCoord): WorldBounds;
  getCellPolygon(coord: GridCoord): CellPolygon;
  getCellCenter(coord: GridCoord): WorldCoord;

  // Region queries
  getGridCoordsInRect(rect: WorldBounds): GridCoord[];
  getVisibleCells(viewport: Viewport): GridCoord[];

  // Neighbors and distance
  getNeighbors(coord: GridCoord): GridCoord[];
  getNeighborsWithDiagonals(coord: GridCoord): GridCoord[];
  distance(a: GridCoord, b: GridCoord): number;

  // Line drawing
  getLine(start: GridCoord, end: GridCoord): GridCoord[];

  // Elevation-aware transforms (Phase 2: Isometric Height)
  /**
   * Convert grid coordinates to world coordinates with elevation offset.
   * For isometric grids, elevated tiles are rendered higher on screen (negative Y offset).
   * @param coord - Grid coordinates (col, row)
   * @param elevation - Elevation level (0 = ground level)
   * @param elevationHeight - Pixels per elevation unit (default: 16)
   * @returns World coordinates with vertical offset applied
   */
  gridToWorldWithElevation(coord: GridCoord, elevation: number, elevationHeight?: number): WorldCoord;

  /**
   * Convert world coordinates to grid coordinates considering elevation.
   * Performs reverse lookup that accounts for tile occlusion - higher tiles
   * can visually overlap and occlude lower tiles at the same screen position.
   * @param world - World coordinates to convert
   * @param elevationMap - Map of "col,row" keys to elevation values
   * @returns Grid coordinate and elevation of the topmost tile at that position
   */
  worldToGridWithElevation(world: WorldCoord, elevationMap: Map<string, number>): GridCoordWithElevation;

  /**
   * Get the elevation at a world coordinate by checking the elevation map.
   * @param world - World coordinates to query
   * @param elevationMap - Map of "col,row" keys to elevation values
   * @returns Elevation value, or 0 if no elevation data exists
   */
  getElevationAtWorld(world: WorldCoord, elevationMap: Map<string, number>): number;

  /**
   * Calculate rendering depth for proper painter's algorithm sorting.
   * Higher depth values should be drawn later (on top of lower values).
   * For isometric grids: depth = (row + col) * 0.5 + elevation * elevationWeight
   * @param coord - Grid coordinates
   * @param elevation - Elevation level
   * @returns Depth value for sorting
   */
  calculateTileDepth(coord: GridCoord, elevation: number): number;

  /**
   * Get visible cells within viewport, accounting for elevated tiles.
   * Elevated tiles can be visible even if their base grid position is outside
   * the viewport, since they render at a higher screen position.
   * @param viewport - Current viewport state
   * @param maxElevation - Maximum elevation to consider
   * @returns Array of cells with elevation, sorted by depth for proper rendering
   */
  getVisibleCellsWithElevation(viewport: Viewport, maxElevation: number): CellWithElevation[];

  /**
   * Get the screen-space bounding box for a tile at given elevation.
   * Useful for click detection, culling, and rendering calculations.
   * @param coord - Grid coordinates
   * @param elevation - Elevation level
   * @param elevationHeight - Pixels per elevation unit
   * @returns Bounding box in world space
   */
  getTileScreenBounds(coord: GridCoord, elevation: number, elevationHeight: number): WorldBounds;
}

// ============================================================================
// Grid Service Implementation
// ============================================================================

class GridService implements IGridService {
  private config: GridConfig;

  constructor(config: Partial<GridConfig> = {}) {
    this.config = { ...DEFAULT_GRID_CONFIG, ...config };
  }

  // === Configuration ===

  setConfig(config: GridConfig): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): GridConfig {
    return { ...this.config };
  }

  // === Core Transforms ===

  gridToWorld(coord: GridCoord): WorldCoord {
    const { type, cellWidth, cellHeight, originX = 0, originY = 0 } = this.config;

    switch (type) {
      case 'orthogonal':
        return this.orthoGridToWorld(coord, cellWidth, cellHeight, originX, originY);
      case 'isometric':
        return this.isoGridToWorld(coord, cellWidth, cellHeight, originX, originY);
      case 'hex-pointy':
        return this.hexPointyGridToWorld(coord, cellWidth, cellHeight, originX, originY);
      case 'hex-flat':
        return this.hexFlatGridToWorld(coord, cellWidth, cellHeight, originX, originY);
      default:
        return this.orthoGridToWorld(coord, cellWidth, cellHeight, originX, originY);
    }
  }

  worldToGrid(world: WorldCoord): GridCoord {
    const { type, cellWidth, cellHeight, originX = 0, originY = 0 } = this.config;

    switch (type) {
      case 'orthogonal':
        return this.orthoWorldToGrid(world, cellWidth, cellHeight, originX, originY);
      case 'isometric':
        return this.isoWorldToGrid(world, cellWidth, cellHeight, originX, originY);
      case 'hex-pointy':
        return this.hexPointyWorldToGrid(world, cellWidth, cellHeight, originX, originY);
      case 'hex-flat':
        return this.hexFlatWorldToGrid(world, cellWidth, cellHeight, originX, originY);
      default:
        return this.orthoWorldToGrid(world, cellWidth, cellHeight, originX, originY);
    }
  }

  // === Viewport Transforms ===

  worldToScreen(world: WorldCoord, viewport: Viewport): ScreenCoord {
    return {
      x: (world.x - viewport.x) * viewport.zoom,
      y: (world.y - viewport.y) * viewport.zoom,
    };
  }

  screenToWorld(screen: ScreenCoord, viewport: Viewport): WorldCoord {
    return {
      x: screen.x / viewport.zoom + viewport.x,
      y: screen.y / viewport.zoom + viewport.y,
    };
  }

  screenToGrid(screen: ScreenCoord, viewport: Viewport): GridCoord {
    const world = this.screenToWorld(screen, viewport);
    return this.worldToGrid(world);
  }

  gridToScreen(coord: GridCoord, viewport: Viewport): ScreenCoord {
    const world = this.gridToWorld(coord);
    return this.worldToScreen(world, viewport);
  }

  // === Snapping ===

  snapToGrid(world: WorldCoord): WorldCoord {
    const grid = this.worldToGrid(world);
    return this.gridToWorld(grid);
  }

  snapToGridCenter(world: WorldCoord): WorldCoord {
    const grid = this.worldToGrid(world);
    return this.getCellCenter(grid);
  }

  // === Cell Geometry ===

  getCellBounds(coord: GridCoord): WorldBounds {
    const topLeft = this.gridToWorld(coord);
    const { cellWidth, cellHeight, type } = this.config;

    // For hex grids, bounds are approximations
    if (type === 'hex-pointy' || type === 'hex-flat') {
      const center = this.getCellCenter(coord);
      return {
        x: center.x - cellWidth / 2,
        y: center.y - cellHeight / 2,
        width: cellWidth,
        height: cellHeight,
      };
    }

    // For isometric, the bounds are the diamond's bounding box
    if (type === 'isometric') {
      return {
        x: topLeft.x,
        y: topLeft.y,
        width: cellWidth,
        height: cellHeight,
      };
    }

    // Orthogonal
    return {
      x: topLeft.x,
      y: topLeft.y,
      width: cellWidth,
      height: cellHeight,
    };
  }

  getCellPolygon(coord: GridCoord): CellPolygon {
    const { type, cellWidth, cellHeight } = this.config;
    const center = this.getCellCenter(coord);

    switch (type) {
      case 'orthogonal': {
        const topLeft = this.gridToWorld(coord);
        return {
          center,
          vertices: [
            { x: topLeft.x, y: topLeft.y },
            { x: topLeft.x + cellWidth, y: topLeft.y },
            { x: topLeft.x + cellWidth, y: topLeft.y + cellHeight },
            { x: topLeft.x, y: topLeft.y + cellHeight },
          ],
        };
      }
      case 'isometric': {
        const halfW = cellWidth / 2;
        const halfH = cellHeight / 2;
        return {
          center,
          vertices: [
            { x: center.x, y: center.y - halfH },      // top
            { x: center.x + halfW, y: center.y },     // right
            { x: center.x, y: center.y + halfH },     // bottom
            { x: center.x - halfW, y: center.y },     // left
          ],
        };
      }
      case 'hex-pointy': {
        const size = cellWidth / 2;
        const vertices: WorldCoord[] = [];
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i - Math.PI / 6;
          vertices.push({
            x: center.x + size * Math.cos(angle),
            y: center.y + size * Math.sin(angle),
          });
        }
        return { center, vertices };
      }
      case 'hex-flat': {
        const size = cellHeight / 2;
        const vertices: WorldCoord[] = [];
        for (let i = 0; i < 6; i++) {
          const angle = (Math.PI / 3) * i;
          vertices.push({
            x: center.x + size * Math.cos(angle),
            y: center.y + size * Math.sin(angle),
          });
        }
        return { center, vertices };
      }
      default:
        return { center, vertices: [] };
    }
  }

  getCellCenter(coord: GridCoord): WorldCoord {
    const { type, cellWidth, cellHeight } = this.config;
    const topLeft = this.gridToWorld(coord);

    switch (type) {
      case 'orthogonal':
        return {
          x: topLeft.x + cellWidth / 2,
          y: topLeft.y + cellHeight / 2,
        };
      case 'isometric':
        // For isometric, gridToWorld returns top-left of diamond
        return {
          x: topLeft.x + cellWidth / 2,
          y: topLeft.y + cellHeight / 2,
        };
      case 'hex-pointy':
      case 'hex-flat':
        // For hex grids, gridToWorld already returns center
        return topLeft;
      default:
        return topLeft;
    }
  }

  // === Region Queries ===

  getGridCoordsInRect(rect: WorldBounds): GridCoord[] {
    const coords: GridCoord[] = [];
    const { type } = this.config;

    // Get approximate grid bounds
    const topLeft = this.worldToGrid({ x: rect.x, y: rect.y });
    const bottomRight = this.worldToGrid({
      x: rect.x + rect.width,
      y: rect.y + rect.height,
    });

    // Add padding for non-orthogonal grids
    const padding = type === 'orthogonal' ? 0 : 2;

    const minCol = topLeft.col - padding;
    const maxCol = bottomRight.col + padding;
    const minRow = Math.min(topLeft.row, bottomRight.row) - padding;
    const maxRow = Math.max(topLeft.row, bottomRight.row) + padding;

    for (let row = minRow; row <= maxRow; row++) {
      for (let col = minCol; col <= maxCol; col++) {
        const center = this.getCellCenter({ col, row });
        // Check if cell center is within rect (with some margin)
        if (
          center.x >= rect.x - this.config.cellWidth &&
          center.x <= rect.x + rect.width + this.config.cellWidth &&
          center.y >= rect.y - this.config.cellHeight &&
          center.y <= rect.y + rect.height + this.config.cellHeight
        ) {
          coords.push({ col, row });
        }
      }
    }

    return coords;
  }

  getVisibleCells(viewport: Viewport): GridCoord[] {
    const worldRect: WorldBounds = {
      x: viewport.x,
      y: viewport.y,
      width: viewport.width / viewport.zoom,
      height: viewport.height / viewport.zoom,
    };
    return this.getGridCoordsInRect(worldRect);
  }

  // === Neighbors ===

  getNeighbors(coord: GridCoord): GridCoord[] {
    const { type } = this.config;

    switch (type) {
      case 'orthogonal':
      case 'isometric':
        // 4 neighbors for ortho/iso
        return [
          { col: coord.col, row: coord.row - 1 },     // north
          { col: coord.col + 1, row: coord.row },     // east
          { col: coord.col, row: coord.row + 1 },     // south
          { col: coord.col - 1, row: coord.row },     // west
        ];
      case 'hex-pointy':
        return this.getHexPointyNeighbors(coord);
      case 'hex-flat':
        return this.getHexFlatNeighbors(coord);
      default:
        return [];
    }
  }

  getNeighborsWithDiagonals(coord: GridCoord): GridCoord[] {
    const { type } = this.config;

    if (type === 'hex-pointy' || type === 'hex-flat') {
      // Hex grids don't have diagonals - return same as neighbors
      return this.getNeighbors(coord);
    }

    // 8 neighbors for ortho/iso
    return [
      { col: coord.col, row: coord.row - 1 },         // north
      { col: coord.col + 1, row: coord.row - 1 },     // northeast
      { col: coord.col + 1, row: coord.row },         // east
      { col: coord.col + 1, row: coord.row + 1 },     // southeast
      { col: coord.col, row: coord.row + 1 },         // south
      { col: coord.col - 1, row: coord.row + 1 },     // southwest
      { col: coord.col - 1, row: coord.row },         // west
      { col: coord.col - 1, row: coord.row - 1 },     // northwest
    ];
  }

  // === Distance ===

  distance(a: GridCoord, b: GridCoord): number {
    const { type } = this.config;

    switch (type) {
      case 'orthogonal':
        // Manhattan distance
        return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
      case 'isometric':
        // Chebyshev distance (diagonal moves allowed)
        return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
      case 'hex-pointy':
      case 'hex-flat':
        return this.hexDistance(a, b);
      default:
        return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
    }
  }

  // === Line Drawing ===

  getLine(start: GridCoord, end: GridCoord): GridCoord[] {
    const { type } = this.config;

    if (type === 'hex-pointy' || type === 'hex-flat') {
      return this.hexLine(start, end);
    }

    // Bresenham for orthogonal/isometric
    return this.bresenhamLine(start, end);
  }

  // === Elevation-aware Transforms (Phase 2: Isometric Height) ===

  /** Default pixels per elevation unit */
  private static readonly DEFAULT_ELEVATION_HEIGHT = 16;

  /** Elevation weight for depth calculation */
  private static readonly ELEVATION_DEPTH_WEIGHT = 0.1;

  gridToWorldWithElevation(
    coord: GridCoord,
    elevation: number,
    elevationHeight: number = GridService.DEFAULT_ELEVATION_HEIGHT
  ): WorldCoord {
    // Get base world position
    const baseWorld = this.gridToWorld(coord);
    const { type } = this.config;

    // For isometric grids, apply vertical offset based on elevation
    // Higher elevation = lower Y value (rendered higher on screen)
    if (type === 'isometric') {
      return {
        x: baseWorld.x,
        y: baseWorld.y - elevation * elevationHeight,
      };
    }

    // For other grid types, apply same principle but may be less visually meaningful
    // Still useful for layered rendering
    return {
      x: baseWorld.x,
      y: baseWorld.y - elevation * elevationHeight,
    };
  }

  worldToGridWithElevation(
    world: WorldCoord,
    elevationMap: Map<string, number>
  ): GridCoordWithElevation {
    const { type } = this.config;

    // For non-isometric grids, elevation doesn't affect grid position lookup
    if (type !== 'isometric') {
      const coord = this.worldToGrid(world);
      const key = `${coord.col},${coord.row}`;
      const elevation = elevationMap.get(key) ?? 0;
      return { coord, elevation };
    }

    // For isometric grids, we need to check multiple potential tiles
    // Higher tiles can occlude lower tiles at the same screen position
    // We check from highest elevation down to find the topmost tile

    // First, get the base grid position (as if elevation = 0)
    const baseCoord = this.worldToGrid(world);

    // Determine the range of elevations to check
    let maxElevation = 0;
    elevationMap.forEach((elev) => {
      if (elev > maxElevation) maxElevation = elev;
    });

    // Search from highest elevation down
    // A tile at elevation E would be rendered at Y - E * elevationHeight
    // So to find what tile is at world position (x, y), we need to check
    // if there's a tile at grid position that, when elevated, would render at y
    for (let elev = maxElevation; elev >= 0; elev--) {
      // Calculate what grid position would render at this world position if at this elevation
      const adjustedWorld: WorldCoord = {
        x: world.x,
        y: world.y + elev * GridService.DEFAULT_ELEVATION_HEIGHT,
      };
      const testCoord = this.worldToGrid(adjustedWorld);
      const key = `${testCoord.col},${testCoord.row}`;
      const tileElevation = elevationMap.get(key);

      // Check if there's a tile at this position with the expected elevation
      if (tileElevation !== undefined && tileElevation === elev) {
        // Verify the point is actually within the tile bounds (for click detection)
        const tileBounds = this.getTileScreenBounds(
          testCoord,
          elev,
          GridService.DEFAULT_ELEVATION_HEIGHT
        );
        if (this.isPointInBounds(world, tileBounds)) {
          return { coord: testCoord, elevation: elev };
        }
      }
    }

    // Fall back to base position with its elevation (or 0)
    const key = `${baseCoord.col},${baseCoord.row}`;
    const elevation = elevationMap.get(key) ?? 0;
    return { coord: baseCoord, elevation };
  }

  getElevationAtWorld(world: WorldCoord, elevationMap: Map<string, number>): number {
    const result = this.worldToGridWithElevation(world, elevationMap);
    return result.elevation;
  }

  calculateTileDepth(coord: GridCoord, elevation: number): number {
    const { type } = this.config;

    switch (type) {
      case 'isometric':
        // For isometric: tiles further back (higher row + col sum) are drawn first
        // Elevation adds to depth so elevated tiles are drawn on top
        return (coord.row + coord.col) * 0.5 + elevation * GridService.ELEVATION_DEPTH_WEIGHT;

      case 'orthogonal':
        // For orthogonal top-down: row determines depth, elevation adds on top
        return coord.row + elevation * GridService.ELEVATION_DEPTH_WEIGHT;

      case 'hex-pointy':
      case 'hex-flat':
        // For hex grids: similar to isometric, use row as primary depth
        return coord.row + elevation * GridService.ELEVATION_DEPTH_WEIGHT;

      default:
        return coord.row + elevation * GridService.ELEVATION_DEPTH_WEIGHT;
    }
  }

  getVisibleCellsWithElevation(
    viewport: Viewport,
    maxElevation: number
  ): CellWithElevation[] {
    const { type, cellHeight } = this.config;
    const cells: CellWithElevation[] = [];

    // Calculate expanded viewport to account for elevated tiles
    // Elevated tiles can be visible from below the viewport
    const elevationOffset = maxElevation * GridService.DEFAULT_ELEVATION_HEIGHT;

    // Create expanded world rect that includes area where elevated tiles' bases might be
    const worldRect: WorldBounds = {
      x: viewport.x,
      // Expand downward (higher Y) to catch elevated tiles whose bases are below viewport
      y: viewport.y,
      width: viewport.width / viewport.zoom,
      // Expand height to account for elevation
      height: viewport.height / viewport.zoom + elevationOffset,
    };

    // Get base grid cells in the expanded region
    const baseCells = this.getGridCoordsInRect(worldRect);

    // For each base cell, create entries for all elevation levels
    for (const coord of baseCells) {
      for (let elevation = 0; elevation <= maxElevation; elevation++) {
        // Check if this elevated tile would actually be visible in viewport
        const tileWorld = this.gridToWorldWithElevation(
          coord,
          elevation,
          GridService.DEFAULT_ELEVATION_HEIGHT
        );
        const tileBounds = this.getTileScreenBounds(
          coord,
          elevation,
          GridService.DEFAULT_ELEVATION_HEIGHT
        );

        // Check if tile bounds intersect with actual viewport (not expanded)
        const viewportBounds: WorldBounds = {
          x: viewport.x,
          y: viewport.y,
          width: viewport.width / viewport.zoom,
          height: viewport.height / viewport.zoom,
        };

        if (this.boundsIntersect(tileBounds, viewportBounds)) {
          cells.push({ coord, elevation });
        }
      }
    }

    // Sort by depth for proper rendering order (back to front)
    cells.sort((a, b) => {
      const depthA = this.calculateTileDepth(a.coord, a.elevation);
      const depthB = this.calculateTileDepth(b.coord, b.elevation);
      return depthA - depthB;
    });

    return cells;
  }

  getTileScreenBounds(
    coord: GridCoord,
    elevation: number,
    elevationHeight: number
  ): WorldBounds {
    const { type, cellWidth, cellHeight } = this.config;

    // Get base world position with elevation applied
    const worldPos = this.gridToWorldWithElevation(coord, elevation, elevationHeight);

    switch (type) {
      case 'isometric': {
        // For isometric diamond tiles, the bounding box encompasses the diamond
        return {
          x: worldPos.x,
          y: worldPos.y,
          width: cellWidth,
          height: cellHeight,
        };
      }

      case 'orthogonal':
      default: {
        // For orthogonal tiles, straightforward rectangle
        return {
          x: worldPos.x,
          y: worldPos.y,
          width: cellWidth,
          height: cellHeight,
        };
      }

      case 'hex-pointy':
      case 'hex-flat': {
        // For hex tiles, approximate bounding box
        return {
          x: worldPos.x - cellWidth / 2,
          y: worldPos.y - cellHeight / 2,
          width: cellWidth,
          height: cellHeight,
        };
      }
    }
  }

  // === Private: Elevation Helpers ===

  /**
   * Check if a point is within bounds
   */
  private isPointInBounds(point: WorldCoord, bounds: WorldBounds): boolean {
    return (
      point.x >= bounds.x &&
      point.x < bounds.x + bounds.width &&
      point.y >= bounds.y &&
      point.y < bounds.y + bounds.height
    );
  }

  /**
   * Check if two bounding boxes intersect
   */
  private boundsIntersect(a: WorldBounds, b: WorldBounds): boolean {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  // ============================================================================
  // Private: Orthogonal Grid
  // ============================================================================

  private orthoGridToWorld(
    coord: GridCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): WorldCoord {
    return {
      x: coord.col * cellWidth + originX,
      y: coord.row * cellHeight + originY,
    };
  }

  private orthoWorldToGrid(
    world: WorldCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): GridCoord {
    return {
      col: Math.floor((world.x - originX) / cellWidth),
      row: Math.floor((world.y - originY) / cellHeight),
    };
  }

  // ============================================================================
  // Private: Isometric Grid
  // ============================================================================

  private isoGridToWorld(
    coord: GridCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): WorldCoord {
    // Diamond/staggered isometric projection
    const halfW = cellWidth / 2;
    const halfH = cellHeight / 2;
    return {
      x: (coord.col - coord.row) * halfW + originX,
      y: (coord.col + coord.row) * halfH + originY,
    };
  }

  private isoWorldToGrid(
    world: WorldCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): GridCoord {
    const halfW = cellWidth / 2;
    const halfH = cellHeight / 2;
    const wx = world.x - originX;
    const wy = world.y - originY;

    // Inverse of isometric transform
    const col = (wx / halfW + wy / halfH) / 2;
    const row = (wy / halfH - wx / halfW) / 2;

    return {
      col: Math.floor(col),
      row: Math.floor(row),
    };
  }

  // ============================================================================
  // Private: Hex Grid (Pointy-top)
  // ============================================================================

  private hexPointyGridToWorld(
    coord: GridCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): WorldCoord {
    // Pointy-top hex with odd-r offset
    const size = cellWidth / Math.sqrt(3);
    const horizSpacing = cellWidth;
    const vertSpacing = cellHeight * 0.75;
    const offset = coord.row & 1 ? horizSpacing / 2 : 0;

    return {
      x: coord.col * horizSpacing + offset + originX,
      y: coord.row * vertSpacing + originY,
    };
  }

  private hexPointyWorldToGrid(
    world: WorldCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): GridCoord {
    const wx = world.x - originX;
    const wy = world.y - originY;

    const horizSpacing = cellWidth;
    const vertSpacing = cellHeight * 0.75;
    const size = cellWidth / Math.sqrt(3);

    // Approximate row
    const row = Math.round(wy / vertSpacing);
    const offset = row & 1 ? horizSpacing / 2 : 0;
    const col = Math.round((wx - offset) / horizSpacing);

    // Refine by checking neighboring cells
    const candidates = [
      { col, row },
      { col: col - 1, row },
      { col: col + 1, row },
      { col, row: row - 1 },
      { col, row: row + 1 },
    ];

    let closest = candidates[0];
    let minDist = Infinity;

    for (const candidate of candidates) {
      const center = this.hexPointyGridToWorld(candidate, cellWidth, cellHeight, originX, originY);
      const dx = world.x - center.x;
      const dy = world.y - center.y;
      const dist = dx * dx + dy * dy;
      if (dist < minDist) {
        minDist = dist;
        closest = candidate;
      }
    }

    return closest;
  }

  private getHexPointyNeighbors(coord: GridCoord): GridCoord[] {
    const isOddRow = coord.row & 1;
    if (isOddRow) {
      return [
        { col: coord.col + 1, row: coord.row - 1 },   // NE
        { col: coord.col + 1, row: coord.row },       // E
        { col: coord.col + 1, row: coord.row + 1 },   // SE
        { col: coord.col, row: coord.row + 1 },       // SW
        { col: coord.col - 1, row: coord.row },       // W
        { col: coord.col, row: coord.row - 1 },       // NW
      ];
    } else {
      return [
        { col: coord.col, row: coord.row - 1 },       // NE
        { col: coord.col + 1, row: coord.row },       // E
        { col: coord.col, row: coord.row + 1 },       // SE
        { col: coord.col - 1, row: coord.row + 1 },   // SW
        { col: coord.col - 1, row: coord.row },       // W
        { col: coord.col - 1, row: coord.row - 1 },   // NW
      ];
    }
  }

  // ============================================================================
  // Private: Hex Grid (Flat-top)
  // ============================================================================

  private hexFlatGridToWorld(
    coord: GridCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): WorldCoord {
    // Flat-top hex with odd-q offset
    const horizSpacing = cellWidth * 0.75;
    const vertSpacing = cellHeight;
    const offset = coord.col & 1 ? vertSpacing / 2 : 0;

    return {
      x: coord.col * horizSpacing + originX,
      y: coord.row * vertSpacing + offset + originY,
    };
  }

  private hexFlatWorldToGrid(
    world: WorldCoord,
    cellWidth: number,
    cellHeight: number,
    originX: number,
    originY: number
  ): GridCoord {
    const wx = world.x - originX;
    const wy = world.y - originY;

    const horizSpacing = cellWidth * 0.75;
    const vertSpacing = cellHeight;

    // Approximate col
    const col = Math.round(wx / horizSpacing);
    const offset = col & 1 ? vertSpacing / 2 : 0;
    const row = Math.round((wy - offset) / vertSpacing);

    // Refine by checking neighboring cells
    const candidates = [
      { col, row },
      { col: col - 1, row },
      { col: col + 1, row },
      { col, row: row - 1 },
      { col, row: row + 1 },
    ];

    let closest = candidates[0];
    let minDist = Infinity;

    for (const candidate of candidates) {
      const center = this.hexFlatGridToWorld(candidate, cellWidth, cellHeight, originX, originY);
      const dx = world.x - center.x;
      const dy = world.y - center.y;
      const dist = dx * dx + dy * dy;
      if (dist < minDist) {
        minDist = dist;
        closest = candidate;
      }
    }

    return closest;
  }

  private getHexFlatNeighbors(coord: GridCoord): GridCoord[] {
    const isOddCol = coord.col & 1;
    if (isOddCol) {
      return [
        { col: coord.col, row: coord.row - 1 },       // N
        { col: coord.col + 1, row: coord.row },       // NE
        { col: coord.col + 1, row: coord.row + 1 },   // SE
        { col: coord.col, row: coord.row + 1 },       // S
        { col: coord.col - 1, row: coord.row + 1 },   // SW
        { col: coord.col - 1, row: coord.row },       // NW
      ];
    } else {
      return [
        { col: coord.col, row: coord.row - 1 },       // N
        { col: coord.col + 1, row: coord.row - 1 },   // NE
        { col: coord.col + 1, row: coord.row },       // SE
        { col: coord.col, row: coord.row + 1 },       // S
        { col: coord.col - 1, row: coord.row },       // SW
        { col: coord.col - 1, row: coord.row - 1 },   // NW
      ];
    }
  }

  // ============================================================================
  // Private: Hex Distance & Line
  // ============================================================================

  private hexDistance(a: GridCoord, b: GridCoord): number {
    const staggerIndex = this.config.staggerIndex ?? 'odd';
    const cubeA = offsetToCube(a, staggerIndex);
    const cubeB = offsetToCube(b, staggerIndex);

    return Math.max(
      Math.abs(cubeA.q - cubeB.q),
      Math.abs(cubeA.r - cubeB.r),
      Math.abs(cubeA.s - cubeB.s)
    );
  }

  private hexLine(start: GridCoord, end: GridCoord): GridCoord[] {
    const staggerIndex = this.config.staggerIndex ?? 'odd';
    const n = this.hexDistance(start, end);
    if (n === 0) return [start];

    const results: GridCoord[] = [];
    const cubeA = offsetToCube(start, staggerIndex);
    const cubeB = offsetToCube(end, staggerIndex);

    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const q = this.lerp(cubeA.q, cubeB.q, t);
      const r = this.lerp(cubeA.r, cubeB.r, t);
      const s = this.lerp(cubeA.s, cubeB.s, t);
      const rounded = this.cubeRound({ q, r, s });
      results.push(cubeToOffset(rounded, staggerIndex));
    }

    return results;
  }

  private lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  private cubeRound(cube: HexCubeCoord): HexCubeCoord {
    let q = Math.round(cube.q);
    let r = Math.round(cube.r);
    let s = Math.round(cube.s);

    const qDiff = Math.abs(q - cube.q);
    const rDiff = Math.abs(r - cube.r);
    const sDiff = Math.abs(s - cube.s);

    if (qDiff > rDiff && qDiff > sDiff) {
      q = -r - s;
    } else if (rDiff > sDiff) {
      r = -q - s;
    } else {
      s = -q - r;
    }

    return { q, r, s };
  }

  // ============================================================================
  // Private: Bresenham Line
  // ============================================================================

  private bresenhamLine(start: GridCoord, end: GridCoord): GridCoord[] {
    const coords: GridCoord[] = [];
    let { col: x0, row: y0 } = start;
    const { col: x1, row: y1 } = end;

    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      coords.push({ col: x0, row: y0 });

      if (x0 === x1 && y0 === y1) break;

      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }

    return coords;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create a new grid service instance
 */
export function createGridService(config: Partial<GridConfig> = {}): IGridService {
  return new GridService(config);
}

/**
 * Create an orthogonal grid service
 */
export function createOrthoGrid(cellWidth: number, cellHeight: number): IGridService {
  return createGridService({ type: 'orthogonal', cellWidth, cellHeight });
}

/**
 * Create an isometric grid service
 */
export function createIsoGrid(cellWidth: number, cellHeight: number): IGridService {
  return createGridService({ type: 'isometric', cellWidth, cellHeight });
}

/**
 * Create a pointy-top hex grid service
 */
export function createHexPointyGrid(cellWidth: number, cellHeight: number): IGridService {
  return createGridService({ type: 'hex-pointy', cellWidth, cellHeight });
}

/**
 * Create a flat-top hex grid service
 */
export function createHexFlatGrid(cellWidth: number, cellHeight: number): IGridService {
  return createGridService({ type: 'hex-flat', cellWidth, cellHeight });
}

// ============================================================================
// Singleton Instance (optional)
// ============================================================================

let defaultInstance: IGridService | null = null;

/**
 * Get or create the default grid service instance
 */
export function getGridService(): IGridService {
  if (!defaultInstance) {
    defaultInstance = createGridService();
  }
  return defaultInstance;
}

/**
 * Set the default grid service configuration
 */
export function setDefaultGridConfig(config: GridConfig): void {
  if (!defaultInstance) {
    defaultInstance = createGridService(config);
  } else {
    defaultInstance.setConfig(config);
  }
}

export default createGridService;

/**
 * StickerNest - Unified Spatial Types
 *
 * Core types for grid coordinate systems and spatial transforms.
 * Supports orthogonal, isometric, and hexagonal grids.
 *
 * Coordinate Systems:
 * - Grid: Integer cell coordinates (col, row)
 * - World: Floating point world space (x, y in pixels or units)
 * - Screen: Pixel coordinates relative to viewport
 */

// ============================================================================
// Grid Types
// ============================================================================

/** Supported grid topologies */
export type GridType = 'orthogonal' | 'isometric' | 'hex-pointy' | 'hex-flat';

/** Configuration for a grid system */
export interface GridConfig {
  /** Grid topology type */
  type: GridType;
  /** Width of a single cell in world units */
  cellWidth: number;
  /** Height of a single cell in world units */
  cellHeight: number;
  /** X offset for grid origin in world space */
  originX?: number;
  /** Y offset for grid origin in world space */
  originY?: number;
  /** Whether to offset odd rows/columns (for hex grids) */
  staggerAxis?: 'x' | 'y';
  /** Which rows/columns are offset (for hex grids) */
  staggerIndex?: 'odd' | 'even';
}

/** Integer grid coordinates (column, row) */
export interface GridCoord {
  col: number;
  row: number;
}

/** Floating point world coordinates */
export interface WorldCoord {
  x: number;
  y: number;
}

/** Screen pixel coordinates relative to canvas/viewport */
export interface ScreenCoord {
  x: number;
  y: number;
}

/** Viewport state for screen transformations */
export interface Viewport {
  /** Viewport offset X (pan) */
  x: number;
  /** Viewport offset Y (pan) */
  y: number;
  /** Zoom level (1 = 100%) */
  zoom: number;
  /** Viewport width in pixels */
  width: number;
  /** Viewport height in pixels */
  height: number;
}

// ============================================================================
// Bounds and Regions
// ============================================================================

/** Axis-aligned bounding box in world space */
export interface WorldBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Grid region defined by corner coordinates */
export interface GridRegion {
  startCol: number;
  startRow: number;
  endCol: number;
  endRow: number;
}

/** Polygon vertices for cell shapes */
export interface CellPolygon {
  /** Vertices in world coordinates */
  vertices: WorldCoord[];
  /** Center point of the cell */
  center: WorldCoord;
}

// ============================================================================
// Hex-specific Types
// ============================================================================

/** Cube coordinates for hex grids (useful for algorithms) */
export interface HexCubeCoord {
  q: number;
  r: number;
  s: number;
}

/** Axial coordinates for hex grids */
export interface HexAxialCoord {
  q: number;
  r: number;
}

// ============================================================================
// Direction Types
// ============================================================================

/** Cardinal directions for orthogonal grids */
export type OrthoDirection = 'north' | 'east' | 'south' | 'west';

/** Directions for orthogonal grids including diagonals */
export type OrthoDirection8 = OrthoDirection | 'northeast' | 'southeast' | 'southwest' | 'northwest';

/** Directions for pointy-top hex grids */
export type HexPointyDirection = 'ne' | 'e' | 'se' | 'sw' | 'w' | 'nw';

/** Directions for flat-top hex grids */
export type HexFlatDirection = 'n' | 'ne' | 'se' | 's' | 'sw' | 'nw';

// ============================================================================
// Default Values
// ============================================================================

export const DEFAULT_GRID_CONFIG: GridConfig = {
  type: 'orthogonal',
  cellWidth: 32,
  cellHeight: 32,
  originX: 0,
  originY: 0,
};

export const DEFAULT_VIEWPORT: Viewport = {
  x: 0,
  y: 0,
  zoom: 1,
  width: 800,
  height: 600,
};

// ============================================================================
// Factory Functions
// ============================================================================

/** Create a grid coordinate */
export function gridCoord(col: number, row: number): GridCoord {
  return { col, row };
}

/** Create a world coordinate */
export function worldCoord(x: number, y: number): WorldCoord {
  return { x, y };
}

/** Create a screen coordinate */
export function screenCoord(x: number, y: number): ScreenCoord {
  return { x, y };
}

/** Create a viewport configuration */
export function createViewport(
  overrides: Partial<Viewport> = {}
): Viewport {
  return { ...DEFAULT_VIEWPORT, ...overrides };
}

/** Create a grid configuration */
export function createGridConfig(
  overrides: Partial<GridConfig> = {}
): GridConfig {
  return { ...DEFAULT_GRID_CONFIG, ...overrides };
}

// ============================================================================
// Hex Coordinate Conversion
// ============================================================================

/** Convert offset coordinates to cube coordinates (pointy-top, odd-r) */
export function offsetToCube(coord: GridCoord, staggerIndex: 'odd' | 'even' = 'odd'): HexCubeCoord {
  const offset = staggerIndex === 'odd' ? coord.row & 1 : (coord.row + 1) & 1;
  const q = coord.col - Math.floor((coord.row - offset) / 2);
  const r = coord.row;
  const s = -q - r;
  return { q, r, s };
}

/** Convert cube coordinates to offset coordinates (pointy-top, odd-r) */
export function cubeToOffset(cube: HexCubeCoord, staggerIndex: 'odd' | 'even' = 'odd'): GridCoord {
  const offset = staggerIndex === 'odd' ? cube.r & 1 : (cube.r + 1) & 1;
  const col = cube.q + Math.floor((cube.r - offset) / 2);
  const row = cube.r;
  return { col, row };
}

/** Convert axial to cube coordinates */
export function axialToCube(axial: HexAxialCoord): HexCubeCoord {
  return {
    q: axial.q,
    r: axial.r,
    s: -axial.q - axial.r,
  };
}

/** Convert cube to axial coordinates */
export function cubeToAxial(cube: HexCubeCoord): HexAxialCoord {
  return {
    q: cube.q,
    r: cube.r,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/** Check if two grid coordinates are equal */
export function gridCoordsEqual(a: GridCoord, b: GridCoord): boolean {
  return a.col === b.col && a.row === b.row;
}

/** Check if two world coordinates are approximately equal */
export function worldCoordsEqual(a: WorldCoord, b: WorldCoord, epsilon: number = 0.001): boolean {
  return Math.abs(a.x - b.x) < epsilon && Math.abs(a.y - b.y) < epsilon;
}

/** Check if a grid coordinate is within a region */
export function isInRegion(coord: GridCoord, region: GridRegion): boolean {
  return (
    coord.col >= region.startCol &&
    coord.col <= region.endCol &&
    coord.row >= region.startRow &&
    coord.row <= region.endRow
  );
}

/** Check if a world coordinate is within bounds */
export function isInBounds(coord: WorldCoord, bounds: WorldBounds): boolean {
  return (
    coord.x >= bounds.x &&
    coord.x < bounds.x + bounds.width &&
    coord.y >= bounds.y &&
    coord.y < bounds.y + bounds.height
  );
}

/** Clamp a grid coordinate to a region */
export function clampToRegion(coord: GridCoord, region: GridRegion): GridCoord {
  return {
    col: Math.max(region.startCol, Math.min(region.endCol, coord.col)),
    row: Math.max(region.startRow, Math.min(region.endRow, coord.row)),
  };
}

/** Lerp between two world coordinates */
export function lerpWorld(a: WorldCoord, b: WorldCoord, t: number): WorldCoord {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

// ============================================================================
// Type Guards
// ============================================================================

export function isGridCoord(obj: unknown): obj is GridCoord {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'col' in obj &&
    'row' in obj &&
    typeof (obj as GridCoord).col === 'number' &&
    typeof (obj as GridCoord).row === 'number'
  );
}

export function isWorldCoord(obj: unknown): obj is WorldCoord {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'x' in obj &&
    'y' in obj &&
    typeof (obj as WorldCoord).x === 'number' &&
    typeof (obj as WorldCoord).y === 'number'
  );
}

export function isHexCubeCoord(obj: unknown): obj is HexCubeCoord {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'q' in obj &&
    'r' in obj &&
    's' in obj
  );
}

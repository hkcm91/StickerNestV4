/**
 * StickerNest - TileMap Types
 *
 * Core types for the 2D tile-based spatial system.
 * Supports tile placement, layers, tilesets, and grid-based operations.
 *
 * Features:
 * - Multi-layer tilemap support
 * - Tileset definitions with metadata
 * - Efficient tile storage using sparse maps
 * - Integration with canvas and widget systems
 * - Height/elevation system with cliff rendering support
 */

import type { GridCoord } from './spatial';

// ============================================================================
// Core Tile Types
// ============================================================================

/** Position within a tilemap grid (integer coordinates) */
export interface TilePosition {
  x: number;
  y: number;
}

/** A single tile instance in the map */
export interface Tile {
  /** Reference to tileset ID */
  tilesetId: string;
  /** Index within the tileset (0-based) */
  tileIndex: number;
  /** Optional rotation (0, 90, 180, 270 degrees) */
  rotation?: 0 | 90 | 180 | 270;
  /** Optional flip flags */
  flipX?: boolean;
  flipY?: boolean;
  /** Elevation level of this tile (default: 0) */
  elevation?: number;
  /** Custom metadata for this tile instance */
  metadata?: Record<string, unknown>;
}

/** Tile with position context */
export interface TileWithPosition extends Tile {
  position: TilePosition;
  layerId: string;
}

// ============================================================================
// Voxel Types (3D extension of tile system)
// ============================================================================

/** A voxel block type definition (extends the tile concept into 3D) */
export interface VoxelBlockType {
  /** Unique block type ID */
  id: string;
  /** Display name */
  name: string;
  /** Block color (hex string like '#4ade80') */
  color: string;
  /** Whether the block is transparent/see-through */
  transparent?: boolean;
  /** Whether entities can pass through this block */
  passable?: boolean;
  /** Optional opacity (0-1, for glass-like blocks) */
  opacity?: number;
  /** Optional texture from a tileset (for textured voxels) */
  tilesetRef?: { tilesetId: string; tileIndex: number };
  /** Custom properties */
  metadata?: Record<string, unknown>;
}

/** A voxel palette — the set of block types available for a voxel map */
export interface VoxelPalette {
  /** Palette ID */
  id: string;
  /** Palette name */
  name: string;
  /** Block types indexed by ID */
  blocks: VoxelBlockType[];
  /** Currently selected block type ID */
  activeBlockId?: string;
}

/** Default voxel block types for quick-start */
export const DEFAULT_VOXEL_BLOCKS: VoxelBlockType[] = [
  { id: 'stone', name: 'Stone', color: '#6b7280' },
  { id: 'dirt', name: 'Dirt', color: '#92400e' },
  { id: 'grass', name: 'Grass', color: '#4ade80' },
  { id: 'wood', name: 'Wood', color: '#a16207' },
  { id: 'sand', name: 'Sand', color: '#fcd34d' },
  { id: 'water', name: 'Water', color: '#3b82f6', transparent: true, opacity: 0.7 },
  { id: 'brick', name: 'Brick', color: '#dc2626' },
  { id: 'snow', name: 'Snow', color: '#f1f5f9' },
  { id: 'leaf', name: 'Leaf', color: '#22c55e', transparent: true, opacity: 0.9 },
  { id: 'glass', name: 'Glass', color: '#e0f2fe', transparent: true, opacity: 0.3 },
  { id: 'iron', name: 'Iron', color: '#9ca3af' },
  { id: 'gold', name: 'Gold', color: '#eab308' },
  { id: 'lava', name: 'Lava', color: '#f97316' },
  { id: 'ice', name: 'Ice', color: '#bae6fd', transparent: true, opacity: 0.5 },
  { id: 'obsidian', name: 'Obsidian', color: '#1e1b4b' },
  { id: 'purple', name: 'Purple Crystal', color: '#a855f7', transparent: true, opacity: 0.8 },
];

// ============================================================================
// Tileset Types
// ============================================================================

/** Definition of a tileset (sprite sheet or collection of tiles) */
export interface TilesetDefinition {
  /** Unique tileset ID */
  id: string;
  /** Display name */
  name: string;
  /** Image source URL */
  imageSrc: string;
  /** Width of each tile in pixels */
  tileWidth: number;
  /** Height of each tile in pixels */
  tileHeight: number;
  /** Number of columns in the tileset */
  columns: number;
  /** Number of rows in the tileset */
  rows: number;
  /** Total number of tiles (computed: columns * rows) */
  tileCount?: number;
  /** Optional spacing between tiles in source image */
  spacing?: number;
  /** Optional margin around tileset in source image */
  margin?: number;
  /** Individual tile metadata (e.g., collision, animation) */
  tileProperties?: Record<number, TileProperties>;
  /** Cliff rendering configuration for elevation system */
  cliffConfig?: CliffTileConfig;
  /** Custom properties for the tileset */
  properties?: Record<string, unknown>;
  /** Creation timestamp */
  createdAt?: number;
  /** Last update timestamp */
  updatedAt?: number;
}

/** Properties that can be associated with a specific tile in a tileset */
export interface TileProperties {
  /** Display name for the tile/terrain */
  name?: string;
  /** Terrain type identifier (e.g., 'grass', 'water', 'cliff') */
  terrainType?: string;
  /** Whether entities can walk on this tile */
  walkable?: boolean;
  /** Movement cost multiplier (1.0 = normal, 2.0 = half speed, Infinity = blocked) */
  movementCost?: number;
  /** Is this tile solid/collidable? */
  solid?: boolean;
  /** Collision shape (for non-rectangular collision) */
  collisionShape?: 'full' | 'half-top' | 'half-bottom' | 'half-left' | 'half-right' | 'slope-up' | 'slope-down';
  /** Animation frames (tile indices) */
  animationFrames?: number[];
  /** Animation frame duration in ms */
  animationDuration?: number;
  /** Custom tags for tile identification */
  tags?: string[];
  /** Custom properties */
  custom?: Record<string, unknown>;
}

// ============================================================================
// Elevation & Cliff Types
// ============================================================================

/** 3D grid coordinate with elevation */
export interface GridCoord3D {
  col: number;
  row: number;
  elevation: number;
}

/** Cliff face direction for elevated tile edges */
export type CliffFace = 'front' | 'left' | 'right' | 'front-left' | 'front-right';

/**
 * Cliff tile configuration for a tileset.
 * Defines how cliff faces are rendered when tiles have elevation differences.
 */
export interface CliffTileConfig {
  /** Tileset containing cliff face sprites */
  tilesetId: string;
  /** Tile index for front-facing cliff (south face in isometric view) */
  frontFaceIndex: number;
  /** Tile index for left-facing cliff (west face in isometric view) */
  leftFaceIndex: number;
  /** Tile index for right-facing cliff (east face in isometric view) */
  rightFaceIndex: number;
  /** Optional: Tile index for front-left corner cliff */
  frontLeftFaceIndex?: number;
  /** Optional: Tile index for front-right corner cliff */
  frontRightFaceIndex?: number;
  /** Whether to shade cliff faces (darker on left, lighter on right) */
  enableShading?: boolean;
  /** Shading intensity 0-1 (default: 0.3) */
  shadingIntensity?: number;
}

/**
 * Elevation data for a tile position.
 * Contains computed elevation information including cliff face detection.
 */
export interface TileElevationData {
  /** Base elevation level */
  elevation: number;
  /** Height offset in pixels from base elevation */
  heightOffset: number;
  /** Cliff faces to render (detected from neighbors) */
  cliffFaces: CliffFace[];
  /** Height differences for each cliff face */
  cliffHeights: Record<CliffFace, number>;
}

// ============================================================================
// Layer Types
// ============================================================================

/** Layer blend modes for compositing */
export type LayerBlendMode = 'normal' | 'multiply' | 'screen' | 'overlay' | 'add';

/** A single layer within a tilemap */
export interface TileMapLayer {
  /** Unique layer ID */
  id: string;
  /** Display name */
  name: string;
  /** Layer type */
  type: 'tile' | 'object' | 'collision';
  /** Visibility flag */
  visible: boolean;
  /** Opacity (0-1) */
  opacity: number;
  /** Blend mode for rendering */
  blendMode?: LayerBlendMode;
  /** Z-index for layer ordering */
  zIndex: number;
  /** Tiles stored as sparse map: "x,y" -> Tile */
  tiles: Record<string, Tile>;
  /** Parallax scrolling factors */
  parallax?: { x: number; y: number };
  /** Layer offset in tiles */
  offset?: { x: number; y: number };
  /** Is layer locked from editing? */
  locked?: boolean;
  /** Layer tint color */
  tintColor?: string;
  /** Pixel height per elevation unit for isometric rendering (default: 16) */
  elevationHeight?: number;
  /** Elevation level this layer represents (for 3D voxel maps where each layer = one Z-level) */
  elevationLevel?: number;
}

// ============================================================================
// TileMap Types
// ============================================================================

/** Complete tilemap definition */
export interface TileMap {
  /** Unique tilemap ID */
  id: string;
  /** Display name */
  name: string;
  /** Width in tiles */
  width: number;
  /** Height in tiles */
  height: number;
  /** Tile width in pixels */
  tileWidth: number;
  /** Tile height in pixels */
  tileHeight: number;
  /** Available tilesets */
  tilesets: TilesetDefinition[];
  /** Map layers (ordered by zIndex) */
  layers: TileMapLayer[];
  /** Background color */
  backgroundColor?: string;
  /** Custom properties for the map */
  properties?: Record<string, unknown>;
  /** Associated canvas ID (if linked to a canvas) */
  canvasId?: string;
  /** World position offset (for multi-map worlds) */
  worldOffset?: { x: number; y: number };
  /** Cliff tile configuration for elevation rendering */
  cliffTileConfig?: CliffTileConfig;
  /** Pixel height per elevation unit for isometric rendering (default: 16) */
  elevationHeight?: number;
  /** Depth in tiles (Z-axis extent for 3D maps, default: 1 for 2D) */
  depth?: number;
  /** Tile depth in pixels (Z-axis tile size, for cubic voxels: tileWidth === tileHeight === tileDepth) */
  tileDepth?: number;
  /** Rendering mode for the map */
  renderMode?: 'orthogonal' | 'isometric' | '3d-voxel' | '3d-dollhouse';
  /** Creation timestamp */
  createdAt: number;
  /** Last update timestamp */
  updatedAt: number;
}

// ============================================================================
// Query & Operation Types
// ============================================================================

/** Region selection for batch operations */
export interface TileRegion {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

/** 3D region selection for volumetric batch operations */
export interface TileRegion3D extends TileRegion {
  startZ: number;
  endZ: number;
}

/** Options for tile placement */
export interface TilePlacementOptions {
  /** Overwrite existing tiles? (default: true) */
  overwrite?: boolean;
  /** Merge with existing tile metadata? */
  mergeMeta?: boolean;
}

/** Result of a tile query */
export interface TileQueryResult {
  tiles: TileWithPosition[];
  bounds: TileRegion;
}

/** Brush for painting tiles */
export interface TileBrush {
  /** Brush type */
  type: 'single' | 'rectangle' | 'fill' | 'line' | 'random';
  /** Tiles to paint with (can be multiple for random brush) */
  tiles: Tile[];
  /** Size for rectangle brush */
  size?: { width: number; height: number };
}

// ============================================================================
// Default Values
// ============================================================================

export const DEFAULT_TILE_WIDTH = 32;
export const DEFAULT_TILE_HEIGHT = 32;
export const DEFAULT_MAP_WIDTH = 32;
export const DEFAULT_MAP_HEIGHT = 32;
/** Default pixel height per elevation unit for isometric rendering */
export const DEFAULT_ELEVATION_HEIGHT = 16;
export const DEFAULT_VOXEL_DEPTH = 32;
export const DEFAULT_VOXEL_TILE_SIZE = 1;  // 1 unit per voxel in 3D space

export const DEFAULT_LAYER: Omit<TileMapLayer, 'id' | 'name' | 'zIndex'> = {
  type: 'tile',
  visible: true,
  opacity: 1,
  blendMode: 'normal',
  tiles: {},
  locked: false,
};

export const DEFAULT_TILEMAP: Omit<TileMap, 'id' | 'name' | 'createdAt' | 'updatedAt'> = {
  width: DEFAULT_MAP_WIDTH,
  height: DEFAULT_MAP_HEIGHT,
  tileWidth: DEFAULT_TILE_WIDTH,
  tileHeight: DEFAULT_TILE_HEIGHT,
  tilesets: [],
  layers: [],
};

// ============================================================================
// Factory Functions
// ============================================================================

/** Generate unique tilemap ID */
export function generateTileMapId(): string {
  return `tilemap-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
}

/** Generate unique layer ID */
export function generateLayerId(): string {
  return `layer-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
}

/** Generate unique tileset ID */
export function generateTilesetId(): string {
  return `tileset-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
}

/** Create a tile position key for sparse map storage */
export function tileKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** Create a 3D tile position key for sparse map storage (includes elevation) */
export function tileKey3D(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

/** Parse a tile key back to coordinates */
export function parseTileKey(key: string): TilePosition {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}

/** Parse a 3D tile key back to coordinates with elevation */
export function parseTileKey3D(key: string): TilePosition & { elevation: number } {
  const parts = key.split(',').map(Number);
  return { x: parts[0], y: parts[1], elevation: parts[2] ?? 0 };
}

/** Create a new tilemap with defaults */
export function createTileMap(
  overrides: Partial<TileMap> & { name: string }
): TileMap {
  const now = Date.now();
  const id = generateTileMapId();
  const { name, layers, createdAt, updatedAt, ...rest } = overrides;

  return {
    ...DEFAULT_TILEMAP,
    ...rest,
    id,
    name,
    layers: layers ?? [
      createTileMapLayer({ name: 'Ground', zIndex: 0, type: 'tile' }),
      createTileMapLayer({ name: 'Objects', zIndex: 1, type: 'object' }),
    ],
    createdAt: createdAt ?? now,
    updatedAt: updatedAt ?? now,
  };
}

/** Create a new tilemap layer with defaults */
export function createTileMapLayer(
  overrides: Partial<TileMapLayer> & { name: string; zIndex: number; type?: TileMapLayer['type'] }
): TileMapLayer {
  const { name, zIndex, type, ...rest } = overrides;

  return {
    ...DEFAULT_LAYER,
    ...rest,
    id: rest.id ?? generateLayerId(),
    name,
    zIndex,
    type: type ?? 'tile',
  };
}

/** Create a new tileset definition */
export function createTilesetDefinition(
  overrides: Partial<TilesetDefinition> & {
    name: string;
    imageSrc: string;
    tileWidth: number;
    tileHeight: number;
    columns: number;
    rows: number;
  }
): TilesetDefinition {
  const now = Date.now();

  return {
    id: generateTilesetId(),
    spacing: 0,
    margin: 0,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/** Create a tile reference */
export function createTile(
  tilesetId: string,
  tileIndex: number,
  options?: Partial<Omit<Tile, 'tilesetId' | 'tileIndex'>>
): Tile {
  return {
    tilesetId,
    tileIndex,
    ...options,
  };
}

// ============================================================================
// 3D Coordinate Functions
// ============================================================================

/** Create a 3D grid coordinate with elevation */
export function gridCoord3D(col: number, row: number, elevation: number = 0): GridCoord3D {
  return { col, row, elevation };
}

/** Convert 2D grid coordinate to 3D with default elevation */
export function toGridCoord3D(coord: GridCoord, elevation: number = 0): GridCoord3D {
  return { col: coord.col, row: coord.row, elevation };
}

/**
 * Calculate screen Y offset for elevation in isometric view.
 * Higher elevation values result in negative Y offset (tile appears higher on screen).
 *
 * @param elevation - The elevation level
 * @param elevationHeight - Pixel height per elevation unit (default: 16)
 * @returns The Y offset in pixels (negative for higher elevations)
 */
export function elevationToScreenOffset(elevation: number, elevationHeight: number = 16): number {
  return -elevation * elevationHeight;
}

// ============================================================================
// Utility Functions
// ============================================================================

/** Check if a position is within tilemap bounds */
export function isWithinBounds(pos: TilePosition, map: TileMap): boolean {
  return pos.x >= 0 && pos.x < map.width && pos.y >= 0 && pos.y < map.height;
}

/** Get tile at position from a layer */
export function getTileAt(layer: TileMapLayer, x: number, y: number): Tile | null {
  return layer.tiles[tileKey(x, y)] ?? null;
}

/** Set tile at position in a layer (returns new tiles object) */
export function setTileAt(
  tiles: Record<string, Tile>,
  x: number,
  y: number,
  tile: Tile | null
): Record<string, Tile> {
  const key = tileKey(x, y);
  if (tile === null) {
    const { [key]: _, ...rest } = tiles;
    return rest;
  }
  return { ...tiles, [key]: tile };
}

/** Convert tile position to pixel position */
export function tileToPixel(
  tilePos: TilePosition,
  tileWidth: number,
  tileHeight: number
): { x: number; y: number } {
  return {
    x: tilePos.x * tileWidth,
    y: tilePos.y * tileHeight,
  };
}

/** Convert pixel position to tile position */
export function pixelToTile(
  pixelX: number,
  pixelY: number,
  tileWidth: number,
  tileHeight: number
): TilePosition {
  return {
    x: Math.floor(pixelX / tileWidth),
    y: Math.floor(pixelY / tileHeight),
  };
}

/** Get all tiles in a region from a layer */
export function getTilesInRegion(
  layer: TileMapLayer,
  region: TileRegion
): TileWithPosition[] {
  const tiles: TileWithPosition[] = [];
  for (let y = region.startY; y <= region.endY; y++) {
    for (let x = region.startX; x <= region.endX; x++) {
      const tile = getTileAt(layer, x, y);
      if (tile) {
        tiles.push({ ...tile, position: { x, y }, layerId: layer.id });
      }
    }
  }
  return tiles;
}

/** Count total tiles in a layer */
export function countTiles(layer: TileMapLayer): number {
  return Object.keys(layer.tiles).length;
}

/** Get layer by ID from tilemap */
export function getLayerById(map: TileMap, layerId: string): TileMapLayer | null {
  return map.layers.find((l) => l.id === layerId) ?? null;
}

/** Get layers sorted by zIndex */
export function getSortedLayers(map: TileMap): TileMapLayer[] {
  return [...map.layers].sort((a, b) => a.zIndex - b.zIndex);
}

/** Calculate tilemap pixel dimensions */
export function getTileMapPixelSize(map: TileMap): { width: number; height: number } {
  return {
    width: map.width * map.tileWidth,
    height: map.height * map.tileHeight,
  };
}

// ============================================================================
// Type Guards
// ============================================================================

export function isTileMapLayer(obj: unknown): obj is TileMapLayer {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'tiles' in obj &&
    'type' in obj
  );
}

export function isTileMap(obj: unknown): obj is TileMap {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'layers' in obj &&
    'width' in obj &&
    'height' in obj
  );
}

export function isGridCoord3D(obj: unknown): obj is GridCoord3D {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'col' in obj &&
    'row' in obj &&
    'elevation' in obj &&
    typeof (obj as GridCoord3D).col === 'number' &&
    typeof (obj as GridCoord3D).row === 'number' &&
    typeof (obj as GridCoord3D).elevation === 'number'
  );
}

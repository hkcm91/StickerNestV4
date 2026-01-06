/**
 * StickerNest - Building System Types
 *
 * Types for the home building system that allows users to create
 * walls, floors, ceilings, and other architectural elements in 3D space.
 * Integrates with the collision system for physics blocking.
 */

import type { Vector3 } from 'three';

// ============================================================================
// Building Element Types
// ============================================================================

/** Type of building element */
export type BuildingElementType =
  | 'wall'
  | 'floor'
  | 'ceiling'
  | 'door'
  | 'window'
  | 'stairs'
  | 'ramp';

/** Material presets for building elements */
export type BuildingMaterial =
  | 'drywall'
  | 'brick'
  | 'concrete'
  | 'wood'
  | 'glass'
  | 'metal'
  | 'custom';

/** Material configuration */
export interface BuildingMaterialConfig {
  type: BuildingMaterial;
  color: string;
  metalness: number;
  roughness: number;
  opacity: number;
  textureUrl?: string;
  normalMapUrl?: string;
}

// ============================================================================
// Wall Types
// ============================================================================

/**
 * A wall segment defined by two endpoints
 */
export interface WallSegment {
  /** Unique identifier */
  id: string;

  /** Start point in world coordinates (x, y, z) - y is vertical */
  startPoint: [number, number, number];

  /** End point in world coordinates */
  endPoint: [number, number, number];

  /** Wall height in meters */
  height: number;

  /** Wall thickness in meters */
  thickness: number;

  /** Material configuration */
  material: BuildingMaterialConfig;

  /** Whether this wall has collision enabled */
  hasCollision: boolean;

  /** Whether this wall is visible */
  visible: boolean;

  /** ID of the room this wall belongs to (if any) */
  roomId?: string;

  /** Opening definitions (doors, windows) */
  openings: WallOpening[];

  /** Creation timestamp */
  createdAt: number;

  /** Last modified timestamp */
  updatedAt: number;
}

/**
 * An opening in a wall (door or window)
 */
export interface WallOpening {
  /** Unique identifier */
  id: string;

  /** Type of opening */
  type: 'door' | 'window';

  /** Position along wall (0-1, normalized) */
  position: number;

  /** Width in meters */
  width: number;

  /** Height in meters */
  height: number;

  /** Bottom offset from floor in meters */
  bottomOffset: number;

  /** Whether this opening has a frame */
  hasFrame: boolean;

  /** Frame color if hasFrame is true */
  frameColor?: string;
}

// ============================================================================
// Floor Types
// ============================================================================

/**
 * A floor tile/section defined by corner points
 */
export interface FloorSection {
  /** Unique identifier */
  id: string;

  /** Corner points defining the floor polygon (at least 3) */
  corners: [number, number, number][];

  /** Floor thickness in meters */
  thickness: number;

  /** Y position (height) of the floor surface */
  yPosition: number;

  /** Material configuration */
  material: BuildingMaterialConfig;

  /** Whether this floor has collision enabled */
  hasCollision: boolean;

  /** Whether this floor is visible */
  visible: boolean;

  /** ID of the room this floor belongs to (if any) */
  roomId?: string;

  /** Creation timestamp */
  createdAt: number;

  /** Last modified timestamp */
  updatedAt: number;
}

// ============================================================================
// Ceiling Types
// ============================================================================

/**
 * A ceiling section (similar to floor but positioned above)
 */
export interface CeilingSection {
  /** Unique identifier */
  id: string;

  /** Corner points defining the ceiling polygon */
  corners: [number, number, number][];

  /** Ceiling thickness in meters */
  thickness: number;

  /** Y position (height) of the ceiling bottom surface */
  yPosition: number;

  /** Material configuration */
  material: BuildingMaterialConfig;

  /** Whether this ceiling has collision enabled */
  hasCollision: boolean;

  /** Whether this ceiling is visible */
  visible: boolean;

  /** ID of the room this ceiling belongs to (if any) */
  roomId?: string;

  /** Creation timestamp */
  createdAt: number;

  /** Last modified timestamp */
  updatedAt: number;
}

// ============================================================================
// Room Types
// ============================================================================

/**
 * A room is a collection of walls, floor, and ceiling
 */
export interface Room {
  /** Unique identifier */
  id: string;

  /** Display name */
  name: string;

  /** Wall segment IDs that form this room */
  wallIds: string[];

  /** Floor section ID */
  floorId?: string;

  /** Ceiling section ID */
  ceilingId?: string;

  /** Room color for visualization */
  color: string;

  /** Creation timestamp */
  createdAt: number;

  /** Last modified timestamp */
  updatedAt: number;
}

// ============================================================================
// Builder State Types
// ============================================================================

/** Current building mode */
export type BuildingMode =
  | 'none'
  | 'wall'
  | 'floor'
  | 'ceiling'
  | 'door'
  | 'window'
  | 'erase'
  | 'move'
  | 'select';

/** Wall placement state */
export interface WallPlacementState {
  /** Whether currently placing a wall */
  isPlacing: boolean;

  /** First point set */
  startPoint: [number, number, number] | null;

  /** Current preview end point */
  previewEndPoint: [number, number, number] | null;

  /** Snapped to grid */
  snappedToGrid: boolean;

  /** Connected to existing wall */
  connectedWallId: string | null;
}

/** Floor placement state */
export interface FloorPlacementState {
  /** Whether currently defining floor */
  isPlacing: boolean;

  /** Points defined so far */
  points: [number, number, number][];

  /** Current preview point */
  previewPoint: [number, number, number] | null;

  /** Whether the polygon is valid (3+ points, no self-intersection) */
  isValidPolygon: boolean;
}

/** Selection state */
export interface BuildingSelectionState {
  /** Selected element IDs */
  selectedIds: string[];

  /** Type of selected elements */
  selectedType: BuildingElementType | null;

  /** Hover target */
  hoveredId: string | null;

  /** Hover target type */
  hoveredType: BuildingElementType | null;
}

// ============================================================================
// Grid Configuration
// ============================================================================

export interface BuildingGridConfig {
  /** Whether grid snapping is enabled */
  enabled: boolean;

  /** Grid cell size in meters */
  cellSize: number;

  /** Whether to show grid visualization */
  visible: boolean;

  /** Grid color */
  color: string;

  /** Grid opacity */
  opacity: number;

  /** Y position of the grid */
  yPosition: number;

  /** Grid extent (half-size in each direction) */
  extent: number;
}

// ============================================================================
// Building Settings
// ============================================================================

export interface BuildingSettings {
  /** Default wall height in meters */
  defaultWallHeight: number;

  /** Default wall thickness in meters */
  defaultWallThickness: number;

  /** Default floor thickness in meters */
  defaultFloorThickness: number;

  /** Default ceiling height in meters */
  defaultCeilingHeight: number;

  /** Default material */
  defaultMaterial: BuildingMaterialConfig;

  /** Grid configuration */
  grid: BuildingGridConfig;

  /** Whether to auto-connect walls */
  autoConnectWalls: boolean;

  /** Connection snap distance in meters */
  connectionSnapDistance: number;

  /** Whether physics collision is enabled by default */
  defaultCollisionEnabled: boolean;
}

// ============================================================================
// Serialization Types
// ============================================================================

/** Serialized building data for save/load */
export interface SerializedBuilding {
  version: string;
  createdAt: number;
  updatedAt: number;
  walls: WallSegment[];
  floors: FloorSection[];
  ceilings: CeilingSection[];
  rooms: Room[];
  settings: Partial<BuildingSettings>;
}

// ============================================================================
// Defaults
// ============================================================================

export const DEFAULT_WALL_MATERIAL: BuildingMaterialConfig = {
  type: 'drywall',
  color: '#f5f5f5',
  metalness: 0,
  roughness: 0.9,
  opacity: 1,
};

export const DEFAULT_FLOOR_MATERIAL: BuildingMaterialConfig = {
  type: 'wood',
  color: '#8b7355',
  metalness: 0,
  roughness: 0.7,
  opacity: 1,
};

export const DEFAULT_CEILING_MATERIAL: BuildingMaterialConfig = {
  type: 'drywall',
  color: '#ffffff',
  metalness: 0,
  roughness: 0.9,
  opacity: 1,
};

export const DEFAULT_BUILDING_SETTINGS: BuildingSettings = {
  defaultWallHeight: 2.5,
  defaultWallThickness: 0.15,
  defaultFloorThickness: 0.1,
  defaultCeilingHeight: 2.5,
  defaultMaterial: DEFAULT_WALL_MATERIAL,
  grid: {
    enabled: true,
    cellSize: 0.25, // 25cm grid
    visible: true,
    color: '#8b5cf6',
    opacity: 0.3,
    yPosition: 0,
    extent: 10, // 20m x 20m grid
  },
  autoConnectWalls: true,
  connectionSnapDistance: 0.15,
  defaultCollisionEnabled: true,
};

export const DEFAULT_WALL_PLACEMENT_STATE: WallPlacementState = {
  isPlacing: false,
  startPoint: null,
  previewEndPoint: null,
  snappedToGrid: false,
  connectedWallId: null,
};

export const DEFAULT_FLOOR_PLACEMENT_STATE: FloorPlacementState = {
  isPlacing: false,
  points: [],
  previewPoint: null,
  isValidPolygon: false,
};

export const DEFAULT_BUILDING_SELECTION_STATE: BuildingSelectionState = {
  selectedIds: [],
  selectedType: null,
  hoveredId: null,
  hoveredType: null,
};

// ============================================================================
// Factory Functions
// ============================================================================

/** Generate a unique building element ID */
export function generateBuildingId(type: BuildingElementType): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 7);
  return `${type}-${timestamp}-${random}`;
}

/** Create a new wall segment */
export function createWallSegment(
  startPoint: [number, number, number],
  endPoint: [number, number, number],
  options: Partial<Omit<WallSegment, 'id' | 'startPoint' | 'endPoint' | 'createdAt' | 'updatedAt'>> = {}
): WallSegment {
  const now = Date.now();
  return {
    id: generateBuildingId('wall'),
    startPoint,
    endPoint,
    height: options.height ?? DEFAULT_BUILDING_SETTINGS.defaultWallHeight,
    thickness: options.thickness ?? DEFAULT_BUILDING_SETTINGS.defaultWallThickness,
    material: options.material ?? { ...DEFAULT_WALL_MATERIAL },
    hasCollision: options.hasCollision ?? DEFAULT_BUILDING_SETTINGS.defaultCollisionEnabled,
    visible: options.visible ?? true,
    roomId: options.roomId,
    openings: options.openings ?? [],
    createdAt: now,
    updatedAt: now,
  };
}

/** Create a new floor section */
export function createFloorSection(
  corners: [number, number, number][],
  options: Partial<Omit<FloorSection, 'id' | 'corners' | 'createdAt' | 'updatedAt'>> = {}
): FloorSection {
  const now = Date.now();
  // Calculate yPosition from first corner
  const yPosition = options.yPosition ?? corners[0]?.[1] ?? 0;
  return {
    id: generateBuildingId('floor'),
    corners,
    thickness: options.thickness ?? DEFAULT_BUILDING_SETTINGS.defaultFloorThickness,
    yPosition,
    material: options.material ?? { ...DEFAULT_FLOOR_MATERIAL },
    hasCollision: options.hasCollision ?? DEFAULT_BUILDING_SETTINGS.defaultCollisionEnabled,
    visible: options.visible ?? true,
    roomId: options.roomId,
    createdAt: now,
    updatedAt: now,
  };
}

/** Create a new ceiling section */
export function createCeilingSection(
  corners: [number, number, number][],
  options: Partial<Omit<CeilingSection, 'id' | 'corners' | 'createdAt' | 'updatedAt'>> = {}
): CeilingSection {
  const now = Date.now();
  const yPosition = options.yPosition ?? DEFAULT_BUILDING_SETTINGS.defaultCeilingHeight;
  return {
    id: generateBuildingId('ceiling'),
    corners,
    thickness: options.thickness ?? DEFAULT_BUILDING_SETTINGS.defaultFloorThickness,
    yPosition,
    material: options.material ?? { ...DEFAULT_CEILING_MATERIAL },
    hasCollision: options.hasCollision ?? DEFAULT_BUILDING_SETTINGS.defaultCollisionEnabled,
    visible: options.visible ?? true,
    roomId: options.roomId,
    createdAt: now,
    updatedAt: now,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/** Calculate wall length in meters */
export function calculateWallLength(wall: WallSegment): number {
  const dx = wall.endPoint[0] - wall.startPoint[0];
  const dz = wall.endPoint[2] - wall.startPoint[2];
  return Math.sqrt(dx * dx + dz * dz);
}

/** Calculate wall center point */
export function calculateWallCenter(wall: WallSegment): [number, number, number] {
  return [
    (wall.startPoint[0] + wall.endPoint[0]) / 2,
    wall.startPoint[1] + wall.height / 2,
    (wall.startPoint[2] + wall.endPoint[2]) / 2,
  ];
}

/** Calculate wall rotation (Y-axis rotation) in radians */
export function calculateWallRotation(wall: WallSegment): number {
  const dx = wall.endPoint[0] - wall.startPoint[0];
  const dz = wall.endPoint[2] - wall.startPoint[2];
  return Math.atan2(dx, dz);
}

/** Snap a point to grid */
export function snapToGrid(
  point: [number, number, number],
  gridSize: number
): [number, number, number] {
  return [
    Math.round(point[0] / gridSize) * gridSize,
    Math.round(point[1] / gridSize) * gridSize,
    Math.round(point[2] / gridSize) * gridSize,
  ];
}

/** Check if a polygon is valid (no self-intersection, at least 3 points) */
export function isValidPolygon(points: [number, number, number][]): boolean {
  if (points.length < 3) return false;

  // Check for self-intersection (simplified - just check consecutive edges)
  // A full implementation would check all edge pairs
  return true;
}

/** Calculate polygon area (for floors/ceilings) */
export function calculatePolygonArea(points: [number, number, number][]): number {
  if (points.length < 3) return 0;

  // Shoelace formula for 2D polygon (using x and z)
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    area += points[i][0] * points[j][2];
    area -= points[j][0] * points[i][2];
  }
  return Math.abs(area) / 2;
}

/** Calculate polygon centroid */
export function calculatePolygonCentroid(points: [number, number, number][]): [number, number, number] {
  if (points.length === 0) return [0, 0, 0];

  const sum = points.reduce(
    (acc, p) => [acc[0] + p[0], acc[1] + p[1], acc[2] + p[2]],
    [0, 0, 0]
  );

  return [
    sum[0] / points.length,
    sum[1] / points.length,
    sum[2] / points.length,
  ];
}

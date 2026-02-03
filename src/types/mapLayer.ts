/**
 * StickerNest - MapLayer API Types
 *
 * Core type definitions for the map system that sits beneath the widget layer.
 * This API allows widgets to control map rendering without directly drawing.
 *
 * Architecture:
 * ┌─────────────────────────────────────────────────────────────┐
 * │  Canvas (React)                                             │
 * │  ├── MapLayer (WebGL/Canvas - efficient tile rendering)     │
 * │  │   ├── TileLayer (ground, terrain)                        │
 * │  │   ├── CliffLayer (elevation walls)                       │
 * │  │   ├── EntityLayer (characters, objects)                  │
 * │  │   └── OverlayLayer (fog, highlights)                     │
 * │  ├── WidgetLayer (DOM - React components)                   │
 * │  └── UILayer (tools, selection)                             │
 * └─────────────────────────────────────────────────────────────┘
 *
 * Widgets interact with the map through:
 * 1. MapLayerAPI - Configure tiles, entities, camera
 * 2. SpatialEvents - React to tile clicks, entity interactions
 * 3. MapCamera - Read/write viewport state
 */

import type { GridCoord, WorldCoord, GridConfig, GridType } from './spatial';
import type { TileMap, Tile, TilesetDefinition, TileMapLayer } from './tileMap';

// ============================================================================
// Core Map Configuration
// ============================================================================

/**
 * Configuration for the MapLayer system
 */
export interface MapLayerConfig {
  /** Unique identifier for this map layer instance */
  id: string;

  /** Grid configuration (orthogonal, isometric, hex) */
  grid: GridConfig;

  /** Renderer type */
  renderer: 'canvas2d' | 'webgl' | 'pixi';

  /** Default elevation height in pixels per unit */
  elevationHeight: number;

  /** Enable cliff face rendering */
  enableCliffs: boolean;

  /** Enable tile shading */
  enableShading: boolean;

  /** Light direction for shading (normalized vector) */
  lightDirection: { x: number; y: number; z: number };

  /** Enable animated tiles */
  enableAnimations: boolean;

  /** Debug options */
  debug: {
    showGrid: boolean;
    showElevation: boolean;
    showEntityBounds: boolean;
    showDepthOrder: boolean;
  };
}

export const DEFAULT_MAP_LAYER_CONFIG: MapLayerConfig = {
  id: 'default',
  grid: {
    type: 'isometric',
    cellWidth: 64,
    cellHeight: 32,
    originX: 0,
    originY: 0,
  },
  renderer: 'canvas2d',
  elevationHeight: 16,
  enableCliffs: true,
  enableShading: true,
  lightDirection: { x: 0.5, y: -0.5, z: 1 },
  enableAnimations: true,
  debug: {
    showGrid: false,
    showElevation: false,
    showEntityBounds: false,
    showDepthOrder: false,
  },
};

// ============================================================================
// Spatial Events
// ============================================================================

/**
 * Scope for spatial events
 */
export type SpatialEventScope = 'tile' | 'entity' | 'camera' | 'layer' | 'map';

/**
 * Base spatial event
 */
export interface SpatialEvent<T = unknown> {
  /** Event type */
  type: string;

  /** Event scope */
  scope: SpatialEventScope;

  /** Event payload */
  payload: T;

  /** Grid position (if applicable) */
  gridPosition?: GridCoord & { elevation?: number };

  /** World position (if applicable) */
  worldPosition?: WorldCoord;

  /** Screen position (if applicable) */
  screenPosition?: { x: number; y: number };

  /** Source widget ID (if event came from a widget) */
  sourceWidgetId?: string;

  /** Timestamp */
  timestamp: number;

  /** Prevent default behavior */
  preventDefault?: () => void;

  /** Stop propagation to other handlers */
  stopPropagation?: () => void;
}

/**
 * Tile interaction events
 */
export interface TileClickEvent extends SpatialEvent<{
  button: 0 | 1 | 2;
  modifiers: { shift: boolean; ctrl: boolean; alt: boolean };
  tile: Tile | null;
  layerId: string | null;
}> {
  type: 'tile:click';
  scope: 'tile';
}

export interface TileHoverEvent extends SpatialEvent<{
  tile: Tile | null;
  layerId: string | null;
  entering: boolean;
}> {
  type: 'tile:hover';
  scope: 'tile';
}

export interface TilePaintEvent extends SpatialEvent<{
  tiles: Array<{ col: number; row: number; layerId: string }>;
  brush: 'paint' | 'erase' | 'fill' | 'eyedrop';
  tileIndex?: number;
  tilesetId?: string;
}> {
  type: 'tile:paint';
  scope: 'tile';
}

export interface TileElevationChangeEvent extends SpatialEvent<{
  col: number;
  row: number;
  oldElevation: number;
  newElevation: number;
}> {
  type: 'tile:elevation-change';
  scope: 'tile';
}

/**
 * Entity events
 */
export interface EntityClickEvent extends SpatialEvent<{
  entityId: string;
  button: 0 | 1 | 2;
  modifiers: { shift: boolean; ctrl: boolean; alt: boolean };
}> {
  type: 'entity:click';
  scope: 'entity';
}

export interface EntityMoveEvent extends SpatialEvent<{
  entityId: string;
  from: GridCoord & { elevation: number };
  to: GridCoord & { elevation: number };
  path?: Array<GridCoord & { elevation: number }>;
}> {
  type: 'entity:move';
  scope: 'entity';
}

export interface EntitySpawnEvent extends SpatialEvent<{
  entity: MapEntity;
}> {
  type: 'entity:spawn';
  scope: 'entity';
}

export interface EntityDespawnEvent extends SpatialEvent<{
  entityId: string;
  reason: 'removed' | 'destroyed' | 'teleported';
}> {
  type: 'entity:despawn';
  scope: 'entity';
}

/**
 * Camera events
 */
export interface CameraMoveEvent extends SpatialEvent<{
  from: { x: number; y: number; zoom: number };
  to: { x: number; y: number; zoom: number };
  animated: boolean;
}> {
  type: 'camera:move';
  scope: 'camera';
}

export interface CameraZoomEvent extends SpatialEvent<{
  oldZoom: number;
  newZoom: number;
  center: WorldCoord;
}> {
  type: 'camera:zoom';
  scope: 'camera';
}

/**
 * Layer events
 */
export interface LayerVisibilityEvent extends SpatialEvent<{
  layerId: string;
  visible: boolean;
}> {
  type: 'layer:visibility';
  scope: 'layer';
}

/**
 * Map lifecycle events
 */
export interface MapLoadedEvent extends SpatialEvent<{
  mapId: string;
  map: TileMap;
}> {
  type: 'map:loaded';
  scope: 'map';
}

export interface MapUnloadedEvent extends SpatialEvent<{
  mapId: string;
}> {
  type: 'map:unloaded';
  scope: 'map';
}

/**
 * Union of all spatial event types
 */
export type AnySpatialEvent =
  | TileClickEvent
  | TileHoverEvent
  | TilePaintEvent
  | TileElevationChangeEvent
  | EntityClickEvent
  | EntityMoveEvent
  | EntitySpawnEvent
  | EntityDespawnEvent
  | CameraMoveEvent
  | CameraZoomEvent
  | LayerVisibilityEvent
  | MapLoadedEvent
  | MapUnloadedEvent;

/**
 * Handler for spatial events
 */
export type SpatialEventHandler<T extends SpatialEvent = SpatialEvent> = (event: T) => void;

// ============================================================================
// Map Entities
// ============================================================================

/**
 * Entity type classification
 */
export type MapEntityType =
  | 'character'    // Animated characters (players, NPCs)
  | 'object'       // Static objects (chests, signs)
  | 'decoration'   // Visual decorations (flowers, rocks)
  | 'trigger'      // Invisible trigger zones
  | 'marker'       // Visual markers (waypoints, highlights)
  | 'particle'     // Particle effects
  | 'custom';      // Widget-defined custom type

/**
 * Entity collision type
 */
export type CollisionType =
  | 'none'         // No collision
  | 'solid'        // Blocks movement
  | 'trigger'      // Triggers events on overlap
  | 'platform';    // Can stand on top

/**
 * Entity facing direction
 */
export type FacingDirection =
  | 'north' | 'south' | 'east' | 'west'
  | 'northeast' | 'northwest' | 'southeast' | 'southwest';

/**
 * Animation state for entity sprites
 */
export interface EntityAnimation {
  /** Animation name (e.g., 'idle', 'walk', 'attack') */
  name: string;

  /** Frame indices in the spritesheet */
  frames: number[];

  /** Milliseconds per frame */
  frameDuration: number;

  /** Loop the animation */
  loop: boolean;

  /** Callback when animation completes */
  onComplete?: () => void;
}

/**
 * Sprite configuration for an entity
 */
export interface EntitySprite {
  /** Tileset/spritesheet ID */
  tilesetId: string;

  /** Current frame index */
  frameIndex: number;

  /** Sprite width in pixels */
  width: number;

  /** Sprite height in pixels */
  height: number;

  /** Anchor point (0-1, default 0.5, 1 for bottom-center) */
  anchor: { x: number; y: number };

  /** Tint color (hex) */
  tint?: string;

  /** Opacity (0-1) */
  opacity: number;

  /** Currently playing animation */
  currentAnimation?: EntityAnimation;

  /** Available animations */
  animations: Record<string, EntityAnimation>;
}

/**
 * Map entity (character, object, decoration on the map)
 */
export interface MapEntity {
  /** Unique entity ID */
  id: string;

  /** Entity type */
  type: MapEntityType;

  /** Human-readable name */
  name: string;

  /** Grid position */
  position: GridCoord & { elevation: number };

  /** Pixel offset from grid position (for smooth movement) */
  offset: { x: number; y: number };

  /** Facing direction */
  facing: FacingDirection;

  /** Sprite rendering configuration */
  sprite: EntitySprite;

  /** Collision configuration */
  collision: {
    type: CollisionType;
    /** Collision bounds relative to position */
    bounds: { x: number; y: number; width: number; height: number };
  };

  /** Z-index override (null = auto-calculate from position) */
  zIndex: number | null;

  /** Whether entity is visible */
  visible: boolean;

  /** Whether entity is interactive (receives click events) */
  interactive: boolean;

  /** Widget that owns this entity (for widget-created entities) */
  ownerWidgetId?: string;

  /** Custom data (widget-specific) */
  data: Record<string, unknown>;

  /** Tags for filtering/querying */
  tags: string[];
}

/**
 * Template for creating entities
 */
export interface MapEntityTemplate {
  type: MapEntityType;
  name: string;
  sprite: Omit<EntitySprite, 'currentAnimation'>;
  collision: MapEntity['collision'];
  defaultData?: Record<string, unknown>;
  tags?: string[];
}

// ============================================================================
// Map Camera
// ============================================================================

/**
 * Camera state
 */
export interface MapCameraState {
  /** World position of camera center */
  position: WorldCoord;

  /** Zoom level (1 = 100%) */
  zoom: number;

  /** Rotation in degrees (0 = default isometric view) */
  rotation: number;

  /** Viewport size in pixels */
  viewport: { width: number; height: number };

  /** Camera bounds (null = unbounded) */
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  } | null;

  /** Zoom constraints */
  zoomBounds: { min: number; max: number };

  /** Whether camera is currently animating */
  isAnimating: boolean;

  /** Follow target entity ID (null = free camera) */
  followTarget: string | null;

  /** Follow settings */
  followSettings: {
    /** Smooth follow (lerp factor, 0-1) */
    smoothing: number;
    /** Dead zone (camera won't move if target within this range) */
    deadZone: { x: number; y: number };
    /** Offset from target */
    offset: { x: number; y: number };
  };
}

/**
 * Camera animation options
 */
export interface CameraAnimationOptions {
  /** Duration in milliseconds */
  duration: number;

  /** Easing function */
  easing: 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'bounce';

  /** Callback on complete */
  onComplete?: () => void;
}

// ============================================================================
// MapLayer API (What widgets interact with)
// ============================================================================

/**
 * Read-only map state that widgets can query
 */
export interface MapLayerState {
  /** Current map configuration */
  config: MapLayerConfig;

  /** Currently loaded tilemap */
  tileMap: TileMap | null;

  /** All entities on the map */
  entities: Map<string, MapEntity>;

  /** Camera state */
  camera: MapCameraState;

  /** Whether map is ready (loaded and rendered) */
  isReady: boolean;

  /** Current hovered tile */
  hoveredTile: (GridCoord & { elevation: number }) | null;

  /** Currently selected tiles */
  selectedTiles: Array<GridCoord & { elevation: number }>;

  /** Currently selected entities */
  selectedEntities: string[];
}

/**
 * Commands widgets can send to the MapLayer
 */
export interface MapLayerCommands {
  // === Map Loading ===

  /** Load a tilemap */
  loadMap(map: TileMap): void;

  /** Unload the current map */
  unloadMap(): void;

  /** Update map configuration */
  setConfig(config: Partial<MapLayerConfig>): void;

  // === Tile Operations ===

  /** Set a tile at position */
  setTile(
    layerId: string,
    col: number,
    row: number,
    tile: Tile | null
  ): void;

  /** Set multiple tiles */
  setTiles(
    layerId: string,
    tiles: Array<{ col: number; row: number; tile: Tile | null }>
  ): void;

  /** Set elevation at position */
  setElevation(col: number, row: number, elevation: number): void;

  /** Batch set elevations */
  setElevations(positions: Array<{ col: number; row: number; elevation: number }>): void;

  /** Fill region with tile */
  fillRegion(
    layerId: string,
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number,
    tile: Tile
  ): void;

  /** Flood fill from position */
  floodFill(
    layerId: string,
    col: number,
    row: number,
    tile: Tile
  ): void;

  // === Layer Operations ===

  /** Add a new layer */
  addLayer(layer: TileMapLayer): void;

  /** Remove a layer */
  removeLayer(layerId: string): void;

  /** Set layer visibility */
  setLayerVisibility(layerId: string, visible: boolean): void;

  /** Set layer opacity */
  setLayerOpacity(layerId: string, opacity: number): void;

  /** Reorder layers */
  reorderLayers(layerIds: string[]): void;

  // === Tileset Operations ===

  /** Add a tileset */
  addTileset(tileset: TilesetDefinition): void;

  /** Remove a tileset */
  removeTileset(tilesetId: string): void;

  // === Entity Operations ===

  /** Spawn an entity */
  spawnEntity(entity: MapEntity): string;

  /** Spawn entity from template */
  spawnEntityFromTemplate(
    template: MapEntityTemplate,
    position: GridCoord & { elevation: number },
    overrides?: Partial<MapEntity>
  ): string;

  /** Despawn an entity */
  despawnEntity(entityId: string): void;

  /** Update entity properties */
  updateEntity(entityId: string, updates: Partial<MapEntity>): void;

  /** Move entity to position (instant) */
  moveEntity(entityId: string, to: GridCoord & { elevation: number }): void;

  /** Move entity along path (animated) */
  moveEntityAlongPath(
    entityId: string,
    path: Array<GridCoord & { elevation: number }>,
    speed: number
  ): Promise<void>;

  /** Play entity animation */
  playEntityAnimation(entityId: string, animationName: string): void;

  /** Stop entity animation */
  stopEntityAnimation(entityId: string): void;

  /** Set entity facing direction */
  setEntityFacing(entityId: string, facing: FacingDirection): void;

  // === Camera Operations ===

  /** Set camera position (instant) */
  setCameraPosition(position: WorldCoord): void;

  /** Pan camera to position (animated) */
  panCameraTo(position: WorldCoord, options?: CameraAnimationOptions): Promise<void>;

  /** Set camera zoom (instant) */
  setCameraZoom(zoom: number): void;

  /** Zoom camera to level (animated) */
  zoomCameraTo(zoom: number, options?: CameraAnimationOptions): Promise<void>;

  /** Center camera on grid position */
  centerOnTile(col: number, row: number, elevation?: number): void;

  /** Center camera on entity */
  centerOnEntity(entityId: string): void;

  /** Make camera follow entity */
  followEntity(entityId: string, settings?: Partial<MapCameraState['followSettings']>): void;

  /** Stop following entity */
  stopFollowing(): void;

  /** Fit camera to show entire map */
  fitToMap(): void;

  /** Fit camera to show specific region */
  fitToRegion(
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number
  ): void;

  // === Selection Operations ===

  /** Select tiles */
  selectTiles(tiles: Array<GridCoord & { elevation?: number }>): void;

  /** Clear tile selection */
  clearTileSelection(): void;

  /** Select entities */
  selectEntities(entityIds: string[]): void;

  /** Clear entity selection */
  clearEntitySelection(): void;

  // === Query Operations ===

  /** Get tile at position */
  getTileAt(layerId: string, col: number, row: number): Tile | null;

  /** Get elevation at position */
  getElevationAt(col: number, row: number): number;

  /** Get entities at position */
  getEntitiesAt(col: number, row: number, elevation?: number): MapEntity[];

  /** Get entities in region */
  getEntitiesInRegion(
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number
  ): MapEntity[];

  /** Get entities by type */
  getEntitiesByType(type: MapEntityType): MapEntity[];

  /** Get entities by tag */
  getEntitiesByTag(tag: string): MapEntity[];

  /** Get entity by ID */
  getEntity(entityId: string): MapEntity | null;

  /** Check if position is walkable */
  isWalkable(col: number, row: number, elevation: number): boolean;

  /** Find path between two positions */
  findPath(
    from: GridCoord & { elevation: number },
    to: GridCoord & { elevation: number },
    options?: {
      allowDiagonal?: boolean;
      maxCost?: number;
      avoidEntities?: boolean;
    }
  ): Array<GridCoord & { elevation: number }> | null;

  /** Convert screen position to grid position */
  screenToGrid(screenX: number, screenY: number): GridCoord & { elevation: number } | null;

  /** Convert grid position to screen position */
  gridToScreen(col: number, row: number, elevation?: number): { x: number; y: number };

  /** Get visible tiles in current viewport */
  getVisibleTiles(): Array<GridCoord & { elevation: number }>;

  // === Overlay Operations ===

  /** Show highlight on tiles */
  highlightTiles(
    tiles: Array<GridCoord>,
    color: string,
    id?: string
  ): string;

  /** Remove highlight */
  removeHighlight(highlightId: string): void;

  /** Clear all highlights */
  clearHighlights(): void;

  /** Show fog of war */
  setFogOfWar(
    visibleTiles: Array<GridCoord>,
    exploredTiles?: Array<GridCoord>
  ): void;

  /** Clear fog of war */
  clearFogOfWar(): void;
}

/**
 * Complete MapLayer API exposed to widgets
 */
export interface MapLayerAPI extends MapLayerCommands {
  /** Current map state (read-only) */
  readonly state: MapLayerState;

  /** Subscribe to spatial events */
  on<T extends AnySpatialEvent>(
    eventType: T['type'],
    handler: SpatialEventHandler<T>
  ): () => void;

  /** Subscribe to all events of a scope */
  onScope(
    scope: SpatialEventScope,
    handler: SpatialEventHandler
  ): () => void;

  /** Emit a spatial event */
  emit(event: AnySpatialEvent): void;

  /** Subscribe to state changes */
  subscribe(
    selector: (state: MapLayerState) => unknown,
    callback: (value: unknown) => void
  ): () => void;
}

// ============================================================================
// React Hook Types
// ============================================================================

/**
 * Options for useMapLayer hook
 */
export interface UseMapLayerOptions {
  /** Subscribe to specific event types */
  events?: Array<AnySpatialEvent['type']>;

  /** Subscribe to all events in scope */
  scopes?: SpatialEventScope[];

  /** State selectors to subscribe to */
  selectors?: Array<(state: MapLayerState) => unknown>;
}

/**
 * Return type for useMapLayer hook
 */
export interface UseMapLayerReturn {
  /** MapLayer API */
  api: MapLayerAPI;

  /** Current state (will trigger re-render on change) */
  state: MapLayerState;

  /** Whether map layer is available */
  isAvailable: boolean;
}

// ============================================================================
// Widget Manifest Extensions
// ============================================================================

/**
 * Map-related capabilities a widget can request
 */
export interface MapCapabilities {
  /** Can read map state */
  readMap?: boolean;

  /** Can modify tiles */
  modifyTiles?: boolean;

  /** Can modify elevation */
  modifyElevation?: boolean;

  /** Can spawn/control entities */
  manageEntities?: boolean;

  /** Can control camera */
  controlCamera?: boolean;

  /** Can manage fog of war */
  manageFog?: boolean;

  /** Can receive tile events */
  tileEvents?: boolean;

  /** Can receive entity events */
  entityEvents?: boolean;

  /** Can receive camera events */
  cameraEvents?: boolean;
}

// ============================================================================
// Renderer Interface
// ============================================================================

/**
 * Interface that any map renderer must implement
 */
export interface IMapRenderer {
  /** Initialize the renderer */
  initialize(container: HTMLElement, config: MapLayerConfig): void;

  /** Destroy the renderer */
  destroy(): void;

  /** Load a tilemap */
  loadMap(map: TileMap): Promise<void>;

  /** Render a frame */
  render(state: MapLayerState): void;

  /** Resize the renderer */
  resize(width: number, height: number): void;

  /** Get screen position from world position */
  worldToScreen(world: WorldCoord, elevation?: number): { x: number; y: number };

  /** Get world position from screen position */
  screenToWorld(screen: { x: number; y: number }): WorldCoord & { elevation: number } | null;

  /** Force redraw */
  invalidate(): void;
}

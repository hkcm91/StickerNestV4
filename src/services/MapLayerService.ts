/**
 * StickerNest - Map Layer Service
 *
 * Main orchestrator for the map layer system.
 * Coordinates between:
 * - Tilemap data
 * - Entity system
 * - Camera service
 * - Spatial events
 * - Rendering
 *
 * This is the primary API that widgets interact with.
 */

import type {
  MapLayerConfig,
  MapLayerState,
  MapLayerAPI,
  MapLayerCommands,
  MapEntity,
  MapEntityType,
  MapEntityTemplate,
  FacingDirection,
  AnySpatialEvent,
  SpatialEventScope,
  SpatialEventHandler,
  CameraAnimationOptions,
  MapLoadedEvent,
  MapUnloadedEvent,
  DEFAULT_MAP_LAYER_CONFIG,
} from '../types/mapLayer';
import type { TileMap, Tile, TilesetDefinition, TileMapLayer } from '../types/tileMap';
import type { GridCoord, WorldCoord } from '../types/spatial';

import { createGridService, type IGridService } from './GridService';
import { SpatialEventBus, createSpatialEventBus } from './SpatialEventBus';
import { MapCameraService, createMapCameraService } from './MapCameraService';
import { MapEntitySystem, createMapEntitySystem } from './MapEntitySystem';
import { AutoTileService, createAutoTileService } from './AutoTileService';
import { CliffService, createCliffService } from './CliffService';
import { TileDepthSorter, createTileDepthSorter } from './TileDepthSorter';

// ============================================================================
// Types
// ============================================================================

type StateChangeCallback = (state: MapLayerState) => void;

interface HighlightData {
  id: string;
  tiles: GridCoord[];
  color: string;
}

// ============================================================================
// Map Layer Service
// ============================================================================

export class MapLayerService implements MapLayerAPI {
  // Configuration
  private config: MapLayerConfig;

  // Core services
  private gridService: IGridService;
  private eventBus: SpatialEventBus;
  private cameraService: MapCameraService;
  private entitySystem: MapEntitySystem;
  private autoTileService: AutoTileService;
  private cliffService: CliffService;
  private depthSorter: TileDepthSorter;

  // State
  private tileMap: TileMap | null = null;
  private elevationMap: Map<string, number> = new Map();
  private isReady: boolean = false;

  // Selection state
  private selectedTiles: Array<GridCoord & { elevation: number }> = [];
  private selectedEntities: string[] = [];
  private hoveredTile: (GridCoord & { elevation: number }) | null = null;

  // Highlights
  private highlights: Map<string, HighlightData> = new Map();

  // Fog of war
  private fogVisible: Set<string> | null = null;
  private fogExplored: Set<string> | null = null;

  // Subscribers
  private stateSubscribers: Set<StateChangeCallback> = new Set();

  // Render callback (set by renderer component)
  private renderCallback: (() => void) | null = null;

  constructor(config?: Partial<MapLayerConfig>) {
    this.config = {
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
      ...config,
    };

    // Initialize services
    this.gridService = createGridService(this.config.grid);
    this.eventBus = createSpatialEventBus();
    this.cameraService = createMapCameraService(this.config.grid, this.eventBus);
    this.entitySystem = createMapEntitySystem(
      this.gridService,
      this.eventBus,
      this.cameraService,
      this.config.elevationHeight
    );
    this.autoTileService = createAutoTileService();
    this.cliffService = createCliffService();
    this.depthSorter = createTileDepthSorter({
      elevationWeight: this.config.elevationHeight * 10,
    });

    // Set up walkability checker for pathfinding
    this.entitySystem.setWalkableChecker((col, row, elevation) => {
      return this.isWalkable(col, row, elevation);
    });
  }

  // ============================================================================
  // State (Read-only from MapLayerAPI)
  // ============================================================================

  get state(): MapLayerState {
    return {
      config: { ...this.config },
      tileMap: this.tileMap,
      entities: this.entitySystem.getEntities(),
      camera: this.cameraService.getState(),
      isReady: this.isReady,
      hoveredTile: this.hoveredTile,
      selectedTiles: [...this.selectedTiles],
      selectedEntities: [...this.selectedEntities],
    };
  }

  // ============================================================================
  // Event Subscriptions
  // ============================================================================

  on<T extends AnySpatialEvent>(
    eventType: T['type'],
    handler: SpatialEventHandler<T>
  ): () => void {
    return this.eventBus.on(eventType, handler);
  }

  onScope(
    scope: SpatialEventScope,
    handler: SpatialEventHandler
  ): () => void {
    return this.eventBus.onScope(scope, handler);
  }

  emit(event: AnySpatialEvent): void {
    this.eventBus.emit(event);
  }

  subscribe(
    selector: (state: MapLayerState) => unknown,
    callback: (value: unknown) => void
  ): () => void {
    // Simple implementation - in production would use proper selector memoization
    const wrappedCallback: StateChangeCallback = (state) => {
      callback(selector(state));
    };
    this.stateSubscribers.add(wrappedCallback);
    return () => this.stateSubscribers.delete(wrappedCallback);
  }

  // ============================================================================
  // Map Loading (MapLayerCommands)
  // ============================================================================

  loadMap(map: TileMap): void {
    this.tileMap = map;

    // Build elevation map from tiles
    this.buildElevationMap();

    // Configure services
    this.gridService = createGridService({
      type: this.config.grid.type,
      cellWidth: map.tileWidth,
      cellHeight: map.tileHeight,
    });

    // Set camera bounds based on map size
    const mapWidthPx = map.width * map.tileWidth;
    const mapHeightPx = map.height * map.tileHeight;
    this.cameraService.setBounds({
      minX: 0,
      maxX: mapWidthPx,
      minY: 0,
      maxY: mapHeightPx,
    });

    // Update cliff service config if cliff tileset is defined
    if (map.cliffTileConfig) {
      const cliffConfig = map.cliffTileConfig;
      const frontIdx = cliffConfig.frontFaceIndex;
      const leftIdx = cliffConfig.leftFaceIndex;
      const rightIdx = cliffConfig.rightFaceIndex;
      const frontLeftIdx = cliffConfig.frontLeftFaceIndex ?? frontIdx;
      const frontRightIdx = cliffConfig.frontRightFaceIndex ?? frontIdx;

      // Build height-to-sprite mappings (default: same sprite for all heights 1-5)
      const buildFaceMap = (idx: number): Record<number, number> => ({
        1: idx, 2: idx, 3: idx, 4: idx, 5: idx,
      });

      const shadingIntensity = cliffConfig.shadingIntensity ?? 0.3;
      const enableShading = cliffConfig.enableShading !== false;

      this.cliffService.setConfig({
        elevationHeight: map.elevationHeight ?? this.config.elevationHeight,
        cliffTilesetId: cliffConfig.tilesetId,
        faceSprites: {
          front: buildFaceMap(frontIdx),
          left: buildFaceMap(leftIdx),
          right: buildFaceMap(rightIdx),
          frontLeft: buildFaceMap(frontLeftIdx),
          frontRight: buildFaceMap(frontRightIdx),
          backLeft: buildFaceMap(leftIdx),
          backRight: buildFaceMap(rightIdx),
        },
        faceShading: enableShading ? {
          front: 1.0,
          left: 1.0 - shadingIntensity,
          right: 1.0 + (shadingIntensity * 0.5),
          frontLeft: 1.0 - (shadingIntensity * 0.5),
          frontRight: 1.0 + (shadingIntensity * 0.25),
          backLeft: 1.0 - shadingIntensity,
          backRight: 1.0 + (shadingIntensity * 0.5),
        } : {
          front: 1.0, left: 1.0, right: 1.0,
          frontLeft: 1.0, frontRight: 1.0, backLeft: 1.0, backRight: 1.0,
        },
      });
    }

    this.isReady = true;

    // Emit loaded event
    this.eventBus.emit<MapLoadedEvent>({
      type: 'map:loaded',
      scope: 'map',
      payload: { mapId: map.id, map },
      timestamp: Date.now(),
    });

    this.notifyStateChange();
    this.requestRender();
  }

  unloadMap(): void {
    const mapId = this.tileMap?.id || 'unknown';

    this.tileMap = null;
    this.elevationMap.clear();
    this.entitySystem.clear();
    this.clearHighlights();
    this.clearFogOfWar();
    this.isReady = false;

    // Emit unloaded event
    this.eventBus.emit<MapUnloadedEvent>({
      type: 'map:unloaded',
      scope: 'map',
      payload: { mapId },
      timestamp: Date.now(),
    });

    this.notifyStateChange();
    this.requestRender();
  }

  setConfig(config: Partial<MapLayerConfig>): void {
    this.config = { ...this.config, ...config };

    if (config.grid) {
      this.gridService = createGridService(this.config.grid);
    }

    if (config.elevationHeight !== undefined) {
      this.depthSorter = createTileDepthSorter({
        elevationWeight: config.elevationHeight * 10,
      });
      this.entitySystem.setElevationHeight(config.elevationHeight);
    }

    this.notifyStateChange();
    this.requestRender();
  }

  // ============================================================================
  // Tile Operations (MapLayerCommands)
  // ============================================================================

  setTile(layerId: string, col: number, row: number, tile: Tile | null): void {
    if (!this.tileMap) return;

    const layer = this.tileMap.layers.find(l => l.id === layerId);
    if (!layer) return;

    const key = `${col},${row}`;

    if (tile) {
      layer.tiles[key] = tile;

      // Update elevation map if tile has elevation
      if (tile.elevation !== undefined) {
        this.elevationMap.set(key, tile.elevation);
      }
    } else {
      delete layer.tiles[key];
    }

    this.requestRender();
  }

  setTiles(
    layerId: string,
    tiles: Array<{ col: number; row: number; tile: Tile | null }>
  ): void {
    if (!this.tileMap) return;

    const layer = this.tileMap.layers.find(l => l.id === layerId);
    if (!layer) return;

    this.eventBus.beginBatch('setTiles');

    for (const { col, row, tile } of tiles) {
      const key = `${col},${row}`;
      if (tile) {
        layer.tiles[key] = tile;
        if (tile.elevation !== undefined) {
          this.elevationMap.set(key, tile.elevation);
        }
      } else {
        delete layer.tiles[key];
      }
    }

    this.eventBus.commitBatch();
    this.requestRender();
  }

  setElevation(col: number, row: number, elevation: number): void {
    const key = `${col},${row}`;
    const oldElevation = this.elevationMap.get(key) || 0;

    this.elevationMap.set(key, elevation);

    // Update tile in ground layer if exists
    if (this.tileMap && this.tileMap.layers.length > 0) {
      const groundLayer = this.tileMap.layers[0];
      const tile = groundLayer.tiles[key];
      if (tile) {
        groundLayer.tiles[key] = { ...tile, elevation };
      }
    }

    this.eventBus.emit({
      type: 'tile:elevation-change',
      scope: 'tile',
      payload: { col, row, oldElevation, newElevation: elevation },
      gridPosition: { col, row, elevation },
      timestamp: Date.now(),
    });

    this.requestRender();
  }

  setElevations(positions: Array<{ col: number; row: number; elevation: number }>): void {
    this.eventBus.beginBatch('setElevations');

    for (const { col, row, elevation } of positions) {
      this.setElevation(col, row, elevation);
    }

    this.eventBus.commitBatch();
  }

  fillRegion(
    layerId: string,
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number,
    tile: Tile
  ): void {
    const tiles: Array<{ col: number; row: number; tile: Tile }> = [];

    for (let col = startCol; col <= endCol; col++) {
      for (let row = startRow; row <= endRow; row++) {
        tiles.push({ col, row, tile: { ...tile } });
      }
    }

    this.setTiles(layerId, tiles);
  }

  floodFill(layerId: string, col: number, row: number, tile: Tile): void {
    if (!this.tileMap) return;

    const layer = this.tileMap.layers.find(l => l.id === layerId);
    if (!layer) return;

    const startKey = `${col},${row}`;
    const startTile = layer.tiles[startKey];
    const targetTilesetId = startTile?.tilesetId;
    const targetTileIndex = startTile?.tileIndex;

    // Don't fill if clicking on the same tile type
    if (
      tile.tilesetId === targetTilesetId &&
      tile.tileIndex === targetTileIndex
    ) {
      return;
    }

    const visited = new Set<string>();
    const queue: Array<{ col: number; row: number }> = [{ col, row }];
    const toFill: Array<{ col: number; row: number; tile: Tile }> = [];

    while (queue.length > 0) {
      const current = queue.shift()!;
      const key = `${current.col},${current.row}`;

      if (visited.has(key)) continue;
      visited.add(key);

      // Check bounds
      if (
        current.col < 0 ||
        current.col >= this.tileMap.width ||
        current.row < 0 ||
        current.row >= this.tileMap.height
      ) {
        continue;
      }

      // Check if matches target
      const currentTile = layer.tiles[key];
      const matchesTarget =
        (currentTile?.tilesetId === targetTilesetId &&
          currentTile?.tileIndex === targetTileIndex) ||
        (!currentTile && !startTile);

      if (!matchesTarget) continue;

      // Add to fill list
      toFill.push({ col: current.col, row: current.row, tile: { ...tile } });

      // Add neighbors
      queue.push(
        { col: current.col + 1, row: current.row },
        { col: current.col - 1, row: current.row },
        { col: current.col, row: current.row + 1 },
        { col: current.col, row: current.row - 1 }
      );
    }

    this.setTiles(layerId, toFill);
  }

  // ============================================================================
  // Layer Operations (MapLayerCommands)
  // ============================================================================

  addLayer(layer: TileMapLayer): void {
    if (!this.tileMap) return;
    this.tileMap.layers.push(layer);
    this.notifyStateChange();
    this.requestRender();
  }

  removeLayer(layerId: string): void {
    if (!this.tileMap) return;
    this.tileMap.layers = this.tileMap.layers.filter(l => l.id !== layerId);
    this.notifyStateChange();
    this.requestRender();
  }

  setLayerVisibility(layerId: string, visible: boolean): void {
    if (!this.tileMap) return;
    const layer = this.tileMap.layers.find(l => l.id === layerId);
    if (layer) {
      layer.visible = visible;
      this.eventBus.emit({
        type: 'layer:visibility',
        scope: 'layer',
        payload: { layerId, visible },
        timestamp: Date.now(),
      });
      this.requestRender();
    }
  }

  setLayerOpacity(layerId: string, opacity: number): void {
    if (!this.tileMap) return;
    const layer = this.tileMap.layers.find(l => l.id === layerId);
    if (layer) {
      layer.opacity = Math.max(0, Math.min(1, opacity));
      this.requestRender();
    }
  }

  reorderLayers(layerIds: string[]): void {
    if (!this.tileMap) return;
    const layerMap = new Map(this.tileMap.layers.map(l => [l.id, l]));
    this.tileMap.layers = layerIds
      .map(id => layerMap.get(id))
      .filter((l): l is TileMapLayer => l !== undefined);
    this.notifyStateChange();
    this.requestRender();
  }

  // ============================================================================
  // Tileset Operations (MapLayerCommands)
  // ============================================================================

  addTileset(tileset: TilesetDefinition): void {
    if (!this.tileMap) return;
    this.tileMap.tilesets.push(tileset);
    this.notifyStateChange();
  }

  removeTileset(tilesetId: string): void {
    if (!this.tileMap) return;
    this.tileMap.tilesets = this.tileMap.tilesets.filter(t => t.id !== tilesetId);
    this.notifyStateChange();
  }

  // ============================================================================
  // Entity Operations (MapLayerCommands)
  // ============================================================================

  spawnEntity(entity: MapEntity): string {
    return this.entitySystem.spawn(entity);
  }

  spawnEntityFromTemplate(
    template: MapEntityTemplate,
    position: GridCoord & { elevation: number },
    overrides?: Partial<MapEntity>
  ): string {
    // Register template if not already registered
    const templateId = `temp_${Date.now()}`;
    this.entitySystem.registerTemplate(templateId, template);
    return this.entitySystem.spawnFromTemplate(templateId, position, overrides) || '';
  }

  despawnEntity(entityId: string): void {
    this.entitySystem.despawn(entityId);
  }

  updateEntity(entityId: string, updates: Partial<MapEntity>): void {
    this.entitySystem.update(entityId, updates);
  }

  moveEntity(entityId: string, to: GridCoord & { elevation: number }): void {
    this.entitySystem.moveTo(entityId, to);
  }

  moveEntityAlongPath(
    entityId: string,
    path: Array<GridCoord & { elevation: number }>,
    speed: number
  ): Promise<void> {
    return this.entitySystem.moveAlongPath(entityId, path, speed);
  }

  playEntityAnimation(entityId: string, animationName: string): void {
    this.entitySystem.playAnimation(entityId, animationName);
  }

  stopEntityAnimation(entityId: string): void {
    this.entitySystem.stopAnimation(entityId);
  }

  setEntityFacing(entityId: string, facing: FacingDirection): void {
    this.entitySystem.setFacing(entityId, facing);
  }

  // ============================================================================
  // Camera Operations (MapLayerCommands)
  // ============================================================================

  setCameraPosition(position: WorldCoord): void {
    this.cameraService.setPosition(position);
  }

  panCameraTo(position: WorldCoord, options?: CameraAnimationOptions): Promise<void> {
    return this.cameraService.panTo(position, options);
  }

  setCameraZoom(zoom: number): void {
    this.cameraService.setZoom(zoom);
  }

  zoomCameraTo(zoom: number, options?: CameraAnimationOptions): Promise<void> {
    return this.cameraService.zoomTo(zoom, options);
  }

  centerOnTile(col: number, row: number, elevation?: number): void {
    this.cameraService.centerOnTile(col, row, elevation || 0);
  }

  centerOnEntity(entityId: string): void {
    this.cameraService.centerOnEntity(entityId);
  }

  followEntity(
    entityId: string,
    settings?: Partial<MapCameraService['getState']>
  ): void {
    this.cameraService.followEntity(entityId, settings as any);
  }

  stopFollowing(): void {
    this.cameraService.stopFollowing();
  }

  fitToMap(): void {
    if (!this.tileMap) return;
    const mapWidthPx = this.tileMap.width * this.tileMap.tileWidth;
    const mapHeightPx = this.tileMap.height * this.tileMap.tileHeight;
    this.cameraService.fitToMap(mapWidthPx, mapHeightPx);
  }

  fitToRegion(
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number
  ): void {
    this.cameraService.fitToRegion(startCol, startRow, endCol, endRow);
  }

  // ============================================================================
  // Selection Operations (MapLayerCommands)
  // ============================================================================

  selectTiles(tiles: Array<GridCoord & { elevation?: number }>): void {
    this.selectedTiles = tiles.map(t => ({
      ...t,
      elevation: t.elevation ?? this.getElevationAt(t.col, t.row),
    }));
    this.notifyStateChange();
    this.requestRender();
  }

  clearTileSelection(): void {
    this.selectedTiles = [];
    this.notifyStateChange();
    this.requestRender();
  }

  selectEntities(entityIds: string[]): void {
    this.selectedEntities = [...entityIds];
    this.notifyStateChange();
    this.requestRender();
  }

  clearEntitySelection(): void {
    this.selectedEntities = [];
    this.notifyStateChange();
    this.requestRender();
  }

  // ============================================================================
  // Query Operations (MapLayerCommands)
  // ============================================================================

  getTileAt(layerId: string, col: number, row: number): Tile | null {
    if (!this.tileMap) return null;
    const layer = this.tileMap.layers.find(l => l.id === layerId);
    if (!layer) return null;
    return layer.tiles[`${col},${row}`] || null;
  }

  getElevationAt(col: number, row: number): number {
    return this.elevationMap.get(`${col},${row}`) || 0;
  }

  getEntitiesAt(col: number, row: number, elevation?: number): MapEntity[] {
    return this.entitySystem.getEntitiesAt(col, row, elevation);
  }

  getEntitiesInRegion(
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number
  ): MapEntity[] {
    return this.entitySystem.getEntitiesInRegion(startCol, startRow, endCol, endRow);
  }

  getEntitiesByType(type: MapEntityType): MapEntity[] {
    return this.entitySystem.getEntitiesByType(type);
  }

  getEntitiesByTag(tag: string): MapEntity[] {
    return this.entitySystem.getEntitiesByTag(tag);
  }

  getEntity(entityId: string): MapEntity | null {
    return this.entitySystem.getEntity(entityId);
  }

  isWalkable(col: number, row: number, elevation: number): boolean {
    // Check map bounds
    if (!this.tileMap) return false;
    if (col < 0 || col >= this.tileMap.width || row < 0 || row >= this.tileMap.height) {
      return false;
    }

    // Check tile walkability (could be enhanced with tileset properties)
    const tileElevation = this.getElevationAt(col, row);
    if (Math.abs(tileElevation - elevation) > 1) {
      return false; // Can't walk up/down more than 1 elevation
    }

    return true;
  }

  findPath(
    from: GridCoord & { elevation: number },
    to: GridCoord & { elevation: number },
    options?: {
      allowDiagonal?: boolean;
      maxCost?: number;
      avoidEntities?: boolean;
    }
  ): Array<GridCoord & { elevation: number }> | null {
    return this.entitySystem.findPath(from, to, options);
  }

  screenToGrid(screenX: number, screenY: number): GridCoord & { elevation: number } | null {
    const gridCoord = this.cameraService.screenToGrid(screenX, screenY);
    const elevation = this.getElevationAt(gridCoord.col, gridCoord.row);
    return { ...gridCoord, elevation };
  }

  gridToScreen(col: number, row: number, elevation?: number): { x: number; y: number } {
    return this.cameraService.gridToScreen(col, row, elevation || 0);
  }

  getVisibleTiles(): Array<GridCoord & { elevation: number }> {
    const bounds = this.cameraService.getVisibleBounds();
    const result: Array<GridCoord & { elevation: number }> = [];

    if (!this.tileMap) return result;

    // Convert world bounds to grid bounds
    const topLeft = this.gridService.worldToGrid({ x: bounds.minX, y: bounds.minY });
    const bottomRight = this.gridService.worldToGrid({ x: bounds.maxX, y: bounds.maxY });

    // Add margin for elevation
    const margin = Math.ceil(this.config.elevationHeight * 10 / this.config.grid.cellHeight);

    const startCol = Math.max(0, topLeft.col - margin);
    const endCol = Math.min(this.tileMap.width - 1, bottomRight.col + margin);
    const startRow = Math.max(0, topLeft.row - margin);
    const endRow = Math.min(this.tileMap.height - 1, bottomRight.row + margin);

    for (let col = startCol; col <= endCol; col++) {
      for (let row = startRow; row <= endRow; row++) {
        const elevation = this.getElevationAt(col, row);
        result.push({ col, row, elevation });
      }
    }

    return result;
  }

  // ============================================================================
  // Overlay Operations (MapLayerCommands)
  // ============================================================================

  highlightTiles(tiles: Array<GridCoord>, color: string, id?: string): string {
    const highlightId = id || `highlight_${Date.now()}`;
    this.highlights.set(highlightId, { id: highlightId, tiles, color });
    this.requestRender();
    return highlightId;
  }

  removeHighlight(highlightId: string): void {
    this.highlights.delete(highlightId);
    this.requestRender();
  }

  clearHighlights(): void {
    this.highlights.clear();
    this.requestRender();
  }

  setFogOfWar(
    visibleTiles: Array<GridCoord>,
    exploredTiles?: Array<GridCoord>
  ): void {
    this.fogVisible = new Set(visibleTiles.map(t => `${t.col},${t.row}`));
    this.fogExplored = exploredTiles
      ? new Set(exploredTiles.map(t => `${t.col},${t.row}`))
      : null;
    this.requestRender();
  }

  clearFogOfWar(): void {
    this.fogVisible = null;
    this.fogExplored = null;
    this.requestRender();
  }

  // ============================================================================
  // Internal Methods
  // ============================================================================

  /**
   * Build elevation map from tile data
   */
  private buildElevationMap(): void {
    this.elevationMap.clear();

    if (!this.tileMap) return;

    for (const layer of this.tileMap.layers) {
      for (const [key, tile] of Object.entries(layer.tiles)) {
        if (tile.elevation !== undefined) {
          this.elevationMap.set(key, tile.elevation);
        }
      }
    }
  }

  /**
   * Notify state subscribers
   */
  private notifyStateChange(): void {
    const state = this.state;
    this.stateSubscribers.forEach(cb => {
      try {
        cb(state);
      } catch (error) {
        console.error('[MapLayerService] Subscriber error:', error);
      }
    });
  }

  /**
   * Request a render (called by renderer component)
   */
  private requestRender(): void {
    this.renderCallback?.();
  }

  /**
   * Set the render callback (called by renderer component)
   */
  setRenderCallback(callback: () => void): void {
    this.renderCallback = callback;
  }

  /**
   * Update hovered tile (called by renderer on mouse move)
   */
  setHoveredTile(tile: (GridCoord & { elevation: number }) | null): void {
    this.hoveredTile = tile;
  }

  /**
   * Get highlights for rendering
   */
  getHighlights(): Map<string, HighlightData> {
    return this.highlights;
  }

  /**
   * Get fog data for rendering
   */
  getFogData(): { visible: Set<string> | null; explored: Set<string> | null } {
    return { visible: this.fogVisible, explored: this.fogExplored };
  }

  /**
   * Get services for renderer
   */
  getServices(): {
    gridService: IGridService;
    cameraService: MapCameraService;
    entitySystem: MapEntitySystem;
    cliffService: CliffService;
    depthSorter: TileDepthSorter;
  } {
    return {
      gridService: this.gridService,
      cameraService: this.cameraService,
      entitySystem: this.entitySystem,
      cliffService: this.cliffService,
      depthSorter: this.depthSorter,
    };
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  destroy(): void {
    this.unloadMap();
    this.entitySystem.destroy();
    this.cameraService.destroy();
    this.eventBus.clear();
    this.stateSubscribers.clear();
  }
}

// ============================================================================
// Factory
// ============================================================================

let mapLayerServiceInstance: MapLayerService | null = null;

/**
 * Get or create the global MapLayerService instance
 */
export function getMapLayerService(): MapLayerService {
  if (!mapLayerServiceInstance) {
    mapLayerServiceInstance = new MapLayerService();
  }
  return mapLayerServiceInstance;
}

/**
 * Create a new isolated MapLayerService
 */
export function createMapLayerService(config?: Partial<MapLayerConfig>): MapLayerService {
  return new MapLayerService(config);
}

export default MapLayerService;

/**
 * StickerNest - Map Camera Service
 *
 * Manages the viewport/camera for the map layer.
 * Provides smooth animations, entity following, and coordinate conversions.
 *
 * Features:
 * - Pan and zoom with smooth animations
 * - Easing functions for natural movement
 * - Entity following with dead zones
 * - Camera bounds constraints
 * - Zoom constraints
 * - Integration with SpatialEventBus for camera events
 */

import type {
  MapCameraState,
  CameraAnimationOptions,
  CameraMoveEvent,
  CameraZoomEvent,
} from '../types/mapLayer';
import type { WorldCoord, GridCoord, GridConfig } from '../types/spatial';
import { createGridService, type IGridService } from './GridService';
import { getSpatialEventBus, SpatialEventBus } from './SpatialEventBus';

// ============================================================================
// Types
// ============================================================================

interface AnimationState {
  startTime: number;
  duration: number;
  startValue: { x: number; y: number; zoom: number };
  endValue: { x: number; y: number; zoom: number };
  easing: CameraAnimationOptions['easing'];
  onComplete?: () => void;
  resolve?: () => void;
}

type CameraChangeCallback = (state: MapCameraState) => void;

// ============================================================================
// Easing Functions
// ============================================================================

const easingFunctions = {
  linear: (t: number) => t,
  easeIn: (t: number) => t * t,
  easeOut: (t: number) => t * (2 - t),
  easeInOut: (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  bounce: (t: number) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) {
      return n1 * t * t;
    } else if (t < 2 / d1) {
      return n1 * (t -= 1.5 / d1) * t + 0.75;
    } else if (t < 2.5 / d1) {
      return n1 * (t -= 2.25 / d1) * t + 0.9375;
    } else {
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
  },
};

// ============================================================================
// Map Camera Service
// ============================================================================

export class MapCameraService {
  private state: MapCameraState;
  private gridService: IGridService;
  private eventBus: SpatialEventBus;

  private animation: AnimationState | null = null;
  private animationFrameId: number | null = null;

  private subscribers: Set<CameraChangeCallback> = new Set();

  private entityPositions: Map<string, WorldCoord> = new Map();

  constructor(
    gridConfig?: GridConfig,
    eventBus?: SpatialEventBus
  ) {
    this.gridService = createGridService(gridConfig);
    this.eventBus = eventBus || getSpatialEventBus();

    this.state = {
      position: { x: 0, y: 0 },
      zoom: 1,
      rotation: 0,
      viewport: { width: 800, height: 600 },
      bounds: null,
      zoomBounds: { min: 0.1, max: 5 },
      isAnimating: false,
      followTarget: null,
      followSettings: {
        smoothing: 0.1,
        deadZone: { x: 50, y: 50 },
        offset: { x: 0, y: 0 },
      },
    };
  }

  // ============================================================================
  // State Access
  // ============================================================================

  /**
   * Get current camera state
   */
  getState(): MapCameraState {
    return { ...this.state };
  }

  /**
   * Subscribe to camera state changes
   */
  subscribe(callback: CameraChangeCallback): () => void {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  /**
   * Notify subscribers of state change
   */
  private notifySubscribers(): void {
    const stateCopy = this.getState();
    this.subscribers.forEach(cb => {
      try {
        cb(stateCopy);
      } catch (error) {
        console.error('[MapCameraService] Subscriber error:', error);
      }
    });
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  /**
   * Set viewport size
   */
  setViewport(width: number, height: number): void {
    this.state.viewport = { width, height };
    this.notifySubscribers();
  }

  /**
   * Set camera bounds (pan limits)
   */
  setBounds(bounds: MapCameraState['bounds']): void {
    this.state.bounds = bounds;
    this.applyBounds();
    this.notifySubscribers();
  }

  /**
   * Set zoom constraints
   */
  setZoomBounds(min: number, max: number): void {
    this.state.zoomBounds = { min, max };
    this.state.zoom = Math.max(min, Math.min(max, this.state.zoom));
    this.notifySubscribers();
  }

  /**
   * Update grid service configuration
   */
  setGridConfig(config: GridConfig): void {
    this.gridService = createGridService(config);
  }

  // ============================================================================
  // Instant Position/Zoom
  // ============================================================================

  /**
   * Set camera position instantly
   */
  setPosition(position: WorldCoord): void {
    const oldState = { x: this.state.position.x, y: this.state.position.y, zoom: this.state.zoom };

    this.state.position = { ...position };
    this.applyBounds();

    this.emitMoveEvent(oldState, { ...this.state.position, zoom: this.state.zoom }, false);
    this.notifySubscribers();
  }

  /**
   * Set zoom level instantly
   */
  setZoom(zoom: number, center?: WorldCoord): void {
    const oldZoom = this.state.zoom;
    const newZoom = Math.max(
      this.state.zoomBounds.min,
      Math.min(this.state.zoomBounds.max, zoom)
    );

    if (center) {
      // Zoom toward the center point
      const zoomRatio = newZoom / oldZoom;
      this.state.position = {
        x: center.x - (center.x - this.state.position.x) * zoomRatio,
        y: center.y - (center.y - this.state.position.y) * zoomRatio,
      };
    }

    this.state.zoom = newZoom;
    this.applyBounds();

    this.emitZoomEvent(oldZoom, newZoom, center || this.state.position);
    this.notifySubscribers();
  }

  // ============================================================================
  // Animated Position/Zoom
  // ============================================================================

  /**
   * Pan to position with animation
   */
  panTo(position: WorldCoord, options?: CameraAnimationOptions): Promise<void> {
    return this.animateTo(
      { x: position.x, y: position.y, zoom: this.state.zoom },
      options
    );
  }

  /**
   * Zoom to level with animation
   */
  zoomTo(zoom: number, options?: CameraAnimationOptions): Promise<void> {
    const clampedZoom = Math.max(
      this.state.zoomBounds.min,
      Math.min(this.state.zoomBounds.max, zoom)
    );

    return this.animateTo(
      { x: this.state.position.x, y: this.state.position.y, zoom: clampedZoom },
      options
    );
  }

  /**
   * Animate to target position and zoom
   */
  private animateTo(
    target: { x: number; y: number; zoom: number },
    options?: CameraAnimationOptions
  ): Promise<void> {
    // Cancel any existing animation
    this.cancelAnimation();

    const duration = options?.duration ?? 300;
    const easing = options?.easing ?? 'easeOut';

    return new Promise(resolve => {
      this.animation = {
        startTime: performance.now(),
        duration,
        startValue: {
          x: this.state.position.x,
          y: this.state.position.y,
          zoom: this.state.zoom,
        },
        endValue: target,
        easing,
        onComplete: options?.onComplete,
        resolve,
      };

      this.state.isAnimating = true;
      this.notifySubscribers();
      this.runAnimationFrame();
    });
  }

  /**
   * Run a single animation frame
   */
  private runAnimationFrame = (): void => {
    if (!this.animation) return;

    const now = performance.now();
    const elapsed = now - this.animation.startTime;
    const progress = Math.min(elapsed / this.animation.duration, 1);

    const easedProgress = easingFunctions[this.animation.easing](progress);

    const oldState = {
      x: this.state.position.x,
      y: this.state.position.y,
      zoom: this.state.zoom,
    };

    // Interpolate values
    this.state.position = {
      x: this.animation.startValue.x + (this.animation.endValue.x - this.animation.startValue.x) * easedProgress,
      y: this.animation.startValue.y + (this.animation.endValue.y - this.animation.startValue.y) * easedProgress,
    };
    this.state.zoom = this.animation.startValue.zoom + (this.animation.endValue.zoom - this.animation.startValue.zoom) * easedProgress;

    this.applyBounds();
    this.notifySubscribers();

    if (progress < 1) {
      this.animationFrameId = requestAnimationFrame(this.runAnimationFrame);
    } else {
      // Animation complete
      const animation = this.animation;
      this.animation = null;
      this.animationFrameId = null;
      this.state.isAnimating = false;

      this.emitMoveEvent(oldState, { ...this.state.position, zoom: this.state.zoom }, true);
      this.notifySubscribers();

      animation.onComplete?.();
      animation.resolve?.();
    }
  };

  /**
   * Cancel current animation
   */
  cancelAnimation(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.animation) {
      this.animation.resolve?.();
      this.animation = null;
    }
    this.state.isAnimating = false;
  }

  // ============================================================================
  // Centering Methods
  // ============================================================================

  /**
   * Center camera on a grid tile
   */
  centerOnTile(col: number, row: number, elevation: number = 0): void {
    const worldPos = this.gridService.gridToWorldWithElevation(
      { col, row },
      elevation,
      16 // Default elevation height
    );
    this.setPosition(worldPos);
  }

  /**
   * Center camera on a grid tile with animation
   */
  panToTile(
    col: number,
    row: number,
    elevation: number = 0,
    options?: CameraAnimationOptions
  ): Promise<void> {
    const worldPos = this.gridService.gridToWorldWithElevation(
      { col, row },
      elevation,
      16
    );
    return this.panTo(worldPos, options);
  }

  /**
   * Center camera on an entity
   */
  centerOnEntity(entityId: string): void {
    const position = this.entityPositions.get(entityId);
    if (position) {
      this.setPosition(position);
    }
  }

  /**
   * Pan to an entity with animation
   */
  panToEntity(entityId: string, options?: CameraAnimationOptions): Promise<void> {
    const position = this.entityPositions.get(entityId);
    if (position) {
      return this.panTo(position, options);
    }
    return Promise.resolve();
  }

  // ============================================================================
  // Entity Following
  // ============================================================================

  /**
   * Make camera follow an entity
   */
  followEntity(
    entityId: string,
    settings?: Partial<MapCameraState['followSettings']>
  ): void {
    this.state.followTarget = entityId;
    if (settings) {
      this.state.followSettings = {
        ...this.state.followSettings,
        ...settings,
      };
    }
    this.notifySubscribers();
  }

  /**
   * Stop following any entity
   */
  stopFollowing(): void {
    this.state.followTarget = null;
    this.notifySubscribers();
  }

  /**
   * Update entity position (called by MapEntitySystem)
   */
  updateEntityPosition(entityId: string, position: WorldCoord): void {
    this.entityPositions.set(entityId, position);

    // If following this entity, update camera
    if (this.state.followTarget === entityId && !this.state.isAnimating) {
      this.updateFollowCamera(position);
    }
  }

  /**
   * Remove entity position tracking
   */
  removeEntityPosition(entityId: string): void {
    this.entityPositions.delete(entityId);

    // Stop following if this was the followed entity
    if (this.state.followTarget === entityId) {
      this.stopFollowing();
    }
  }

  /**
   * Update camera position to follow target
   */
  private updateFollowCamera(targetPosition: WorldCoord): void {
    const { smoothing, deadZone, offset } = this.state.followSettings;

    const targetX = targetPosition.x + offset.x;
    const targetY = targetPosition.y + offset.y;

    const dx = targetX - this.state.position.x;
    const dy = targetY - this.state.position.y;

    // Apply dead zone
    if (Math.abs(dx) < deadZone.x && Math.abs(dy) < deadZone.y) {
      return;
    }

    // Apply smoothing (lerp toward target)
    const newX = this.state.position.x + dx * smoothing;
    const newY = this.state.position.y + dy * smoothing;

    this.state.position = { x: newX, y: newY };
    this.applyBounds();
    this.notifySubscribers();
  }

  // ============================================================================
  // Fit Methods
  // ============================================================================

  /**
   * Fit camera to show entire map
   */
  fitToMap(mapWidth: number, mapHeight: number, padding: number = 50): void {
    const { width: viewWidth, height: viewHeight } = this.state.viewport;

    const zoomX = (viewWidth - padding * 2) / mapWidth;
    const zoomY = (viewHeight - padding * 2) / mapHeight;
    const zoom = Math.min(zoomX, zoomY, this.state.zoomBounds.max);

    this.state.zoom = Math.max(this.state.zoomBounds.min, zoom);
    this.state.position = {
      x: mapWidth / 2,
      y: mapHeight / 2,
    };

    this.notifySubscribers();
  }

  /**
   * Fit camera to show a grid region
   */
  fitToRegion(
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number,
    padding: number = 50
  ): void {
    const topLeft = this.gridService.gridToWorld({ col: startCol, row: startRow });
    const bottomRight = this.gridService.gridToWorld({ col: endCol, row: endRow });

    const regionWidth = bottomRight.x - topLeft.x;
    const regionHeight = bottomRight.y - topLeft.y;

    const { width: viewWidth, height: viewHeight } = this.state.viewport;

    const zoomX = (viewWidth - padding * 2) / regionWidth;
    const zoomY = (viewHeight - padding * 2) / regionHeight;
    const zoom = Math.min(zoomX, zoomY, this.state.zoomBounds.max);

    this.state.zoom = Math.max(this.state.zoomBounds.min, zoom);
    this.state.position = {
      x: (topLeft.x + bottomRight.x) / 2,
      y: (topLeft.y + bottomRight.y) / 2,
    };

    this.notifySubscribers();
  }

  // ============================================================================
  // Coordinate Conversion
  // ============================================================================

  /**
   * Convert screen position to world position
   */
  screenToWorld(screenX: number, screenY: number): WorldCoord {
    const { position, zoom, viewport } = this.state;

    return {
      x: position.x + (screenX - viewport.width / 2) / zoom,
      y: position.y + (screenY - viewport.height / 2) / zoom,
    };
  }

  /**
   * Convert world position to screen position
   */
  worldToScreen(worldX: number, worldY: number): { x: number; y: number } {
    const { position, zoom, viewport } = this.state;

    return {
      x: (worldX - position.x) * zoom + viewport.width / 2,
      y: (worldY - position.y) * zoom + viewport.height / 2,
    };
  }

  /**
   * Convert screen position to grid position
   */
  screenToGrid(screenX: number, screenY: number): GridCoord {
    const world = this.screenToWorld(screenX, screenY);
    return this.gridService.worldToGrid(world);
  }

  /**
   * Convert grid position to screen position
   */
  gridToScreen(col: number, row: number, elevation: number = 0): { x: number; y: number } {
    const world = this.gridService.gridToWorldWithElevation(
      { col, row },
      elevation,
      16
    );
    return this.worldToScreen(world.x, world.y);
  }

  /**
   * Get visible world bounds
   */
  getVisibleBounds(): { minX: number; maxX: number; minY: number; maxY: number } {
    const { position, zoom, viewport } = this.state;
    const halfWidth = viewport.width / 2 / zoom;
    const halfHeight = viewport.height / 2 / zoom;

    return {
      minX: position.x - halfWidth,
      maxX: position.x + halfWidth,
      minY: position.y - halfHeight,
      maxY: position.y + halfHeight,
    };
  }

  // ============================================================================
  // Bounds Enforcement
  // ============================================================================

  /**
   * Apply camera bounds constraints
   */
  private applyBounds(): void {
    if (!this.state.bounds) return;

    const { minX, maxX, minY, maxY } = this.state.bounds;

    this.state.position = {
      x: Math.max(minX, Math.min(maxX, this.state.position.x)),
      y: Math.max(minY, Math.min(maxY, this.state.position.y)),
    };
  }

  // ============================================================================
  // Event Emission
  // ============================================================================

  /**
   * Emit camera move event
   */
  private emitMoveEvent(
    from: { x: number; y: number; zoom: number },
    to: { x: number; y: number; zoom: number },
    animated: boolean
  ): void {
    this.eventBus.emit<CameraMoveEvent>({
      type: 'camera:move',
      scope: 'camera',
      payload: { from, to, animated },
      worldPosition: { x: to.x, y: to.y },
      timestamp: Date.now(),
    });
  }

  /**
   * Emit camera zoom event
   */
  private emitZoomEvent(oldZoom: number, newZoom: number, center: WorldCoord): void {
    this.eventBus.emit<CameraZoomEvent>({
      type: 'camera:zoom',
      scope: 'camera',
      payload: { oldZoom, newZoom, center },
      worldPosition: center,
      timestamp: Date.now(),
    });
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clean up resources
   */
  destroy(): void {
    this.cancelAnimation();
    this.subscribers.clear();
    this.entityPositions.clear();
  }
}

// ============================================================================
// Factory
// ============================================================================

let cameraServiceInstance: MapCameraService | null = null;

/**
 * Get or create the global MapCameraService instance
 */
export function getMapCameraService(): MapCameraService {
  if (!cameraServiceInstance) {
    cameraServiceInstance = new MapCameraService();
  }
  return cameraServiceInstance;
}

/**
 * Create a new isolated MapCameraService
 */
export function createMapCameraService(
  gridConfig?: GridConfig,
  eventBus?: SpatialEventBus
): MapCameraService {
  return new MapCameraService(gridConfig, eventBus);
}

export default MapCameraService;

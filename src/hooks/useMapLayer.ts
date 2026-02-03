/**
 * StickerNest - useMapLayer Hook
 *
 * React hook for widgets to interact with the MapLayer system.
 * Provides:
 * - Access to MapLayerAPI
 * - Reactive state subscriptions
 * - Event subscriptions with automatic cleanup
 * - Convenience methods for common operations
 *
 * Usage:
 * ```tsx
 * function MyMapWidget() {
 *   const { api, state, isAvailable } = useMapLayer();
 *
 *   const handleClick = () => {
 *     api.centerOnTile(5, 5);
 *   };
 *
 *   return <div>Zoom: {state.camera.zoom}</div>;
 * }
 * ```
 */

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type {
  MapLayerAPI,
  MapLayerState,
  UseMapLayerOptions,
  UseMapLayerReturn,
  AnySpatialEvent,
  SpatialEventScope,
  SpatialEventHandler,
  MapEntity,
  GridCoord,
} from '../types/mapLayer';
import { getMapLayerService, MapLayerService } from '../services/MapLayerService';

// ============================================================================
// Main Hook
// ============================================================================

/**
 * Hook to access the MapLayer system
 */
export function useMapLayer(options?: UseMapLayerOptions): UseMapLayerReturn {
  const [state, setState] = useState<MapLayerState>(() => {
    const service = getMapLayerService();
    return service.state;
  });

  const serviceRef = useRef<MapLayerService>(getMapLayerService());

  // Subscribe to state changes
  useEffect(() => {
    const service = serviceRef.current;

    // Subscribe to camera changes
    const unsubCamera = service.getServices().cameraService.subscribe(() => {
      setState(service.state);
    });

    // Subscribe to entity changes
    const unsubEntities = service.getServices().entitySystem.subscribe(() => {
      setState(service.state);
    });

    return () => {
      unsubCamera();
      unsubEntities();
    };
  }, []);

  // Subscribe to events if specified
  useEffect(() => {
    if (!options?.events?.length && !options?.scopes?.length) return;

    const service = serviceRef.current;
    const unsubscribes: Array<() => void> = [];

    // Subscribe to specific event types
    if (options?.events) {
      for (const eventType of options.events) {
        const unsub = service.on(eventType as AnySpatialEvent['type'], () => {
          setState(service.state);
        });
        unsubscribes.push(unsub);
      }
    }

    // Subscribe to scopes
    if (options?.scopes) {
      for (const scope of options.scopes) {
        const unsub = service.onScope(scope, () => {
          setState(service.state);
        });
        unsubscribes.push(unsub);
      }
    }

    return () => {
      unsubscribes.forEach(unsub => unsub());
    };
  }, [options?.events, options?.scopes]);

  const api = useMemo(() => serviceRef.current as MapLayerAPI, []);

  return {
    api,
    state,
    isAvailable: state.isReady,
  };
}

// ============================================================================
// Specialized Hooks
// ============================================================================

/**
 * Hook to subscribe to specific spatial events
 */
export function useMapEvent<T extends AnySpatialEvent>(
  eventType: T['type'],
  handler: SpatialEventHandler<T>,
  deps: React.DependencyList = []
): void {
  const service = useRef(getMapLayerService());
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const unsub = service.current.on(eventType, (event) => {
      handlerRef.current(event as T);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventType, ...deps]);
}

/**
 * Hook to subscribe to all events in a scope
 */
export function useMapScopeEvents(
  scope: SpatialEventScope,
  handler: SpatialEventHandler<AnySpatialEvent>,
  deps: React.DependencyList = []
): void {
  const service = useRef(getMapLayerService());
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const unsub = service.current.onScope(scope, (event) => {
      handlerRef.current(event);
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, ...deps]);
}

/**
 * Hook to get the current camera state
 */
export function useMapCamera() {
  const { state } = useMapLayer();
  return state.camera;
}

/**
 * Hook to get entities (optionally filtered)
 */
export function useMapEntities(filter?: {
  type?: MapEntity['type'];
  tag?: string;
  owner?: string;
}): MapEntity[] {
  const { state, api } = useMapLayer();

  return useMemo(() => {
    if (!filter) {
      return Array.from(state.entities.values());
    }

    let entities = Array.from(state.entities.values());

    if (filter.type) {
      entities = entities.filter(e => e.type === filter.type);
    }
    if (filter.tag) {
      entities = entities.filter(e => e.tags.includes(filter.tag!));
    }
    if (filter.owner) {
      entities = entities.filter(e => e.ownerWidgetId === filter.owner);
    }

    return entities;
  }, [state.entities, filter?.type, filter?.tag, filter?.owner]);
}

/**
 * Hook to get the hovered tile
 */
export function useHoveredTile(): (GridCoord & { elevation: number }) | null {
  const { state } = useMapLayer();
  return state.hoveredTile;
}

/**
 * Hook to get selected tiles
 */
export function useSelectedTiles(): Array<GridCoord & { elevation: number }> {
  const { state } = useMapLayer();
  return state.selectedTiles;
}

/**
 * Hook to get selected entities
 */
export function useSelectedEntities(): MapEntity[] {
  const { state } = useMapLayer();

  return useMemo(() => {
    return state.selectedEntities
      .map(id => state.entities.get(id))
      .filter((e): e is MapEntity => e !== undefined);
  }, [state.selectedEntities, state.entities]);
}

/**
 * Hook for tile painting operations
 */
export function useTilePainter() {
  const service = useRef(getMapLayerService());

  const paintTile = useCallback((
    layerId: string,
    col: number,
    row: number,
    tilesetId: string,
    tileIndex: number
  ) => {
    service.current.setTile(layerId, col, row, { tilesetId, tileIndex });
  }, []);

  const eraseTile = useCallback((layerId: string, col: number, row: number) => {
    service.current.setTile(layerId, col, row, null);
  }, []);

  const fillArea = useCallback((
    layerId: string,
    startCol: number,
    startRow: number,
    endCol: number,
    endRow: number,
    tilesetId: string,
    tileIndex: number
  ) => {
    service.current.fillRegion(
      layerId,
      startCol,
      startRow,
      endCol,
      endRow,
      { tilesetId, tileIndex }
    );
  }, []);

  const floodFill = useCallback((
    layerId: string,
    col: number,
    row: number,
    tilesetId: string,
    tileIndex: number
  ) => {
    service.current.floodFill(layerId, col, row, { tilesetId, tileIndex });
  }, []);

  return { paintTile, eraseTile, fillArea, floodFill };
}

/**
 * Hook for elevation editing
 */
export function useElevationEditor() {
  const service = useRef(getMapLayerService());

  const setElevation = useCallback((col: number, row: number, elevation: number) => {
    service.current.setElevation(col, row, elevation);
  }, []);

  const raiseElevation = useCallback((col: number, row: number, amount: number = 1) => {
    const current = service.current.getElevationAt(col, row);
    service.current.setElevation(col, row, current + amount);
  }, []);

  const lowerElevation = useCallback((col: number, row: number, amount: number = 1) => {
    const current = service.current.getElevationAt(col, row);
    service.current.setElevation(col, row, Math.max(0, current - amount));
  }, []);

  const getElevation = useCallback((col: number, row: number): number => {
    return service.current.getElevationAt(col, row);
  }, []);

  return { setElevation, raiseElevation, lowerElevation, getElevation };
}

/**
 * Hook for entity management
 */
export function useEntityManager() {
  const service = useRef(getMapLayerService());

  const spawnEntity = useCallback((entity: MapEntity): string => {
    return service.current.spawnEntity(entity);
  }, []);

  const despawnEntity = useCallback((entityId: string) => {
    service.current.despawnEntity(entityId);
  }, []);

  const moveEntity = useCallback((
    entityId: string,
    to: GridCoord & { elevation: number }
  ) => {
    service.current.moveEntity(entityId, to);
  }, []);

  const moveEntityAlongPath = useCallback((
    entityId: string,
    path: Array<GridCoord & { elevation: number }>,
    speed?: number
  ): Promise<void> => {
    return service.current.moveEntityAlongPath(entityId, path, speed || 4);
  }, []);

  const findPath = useCallback((
    from: GridCoord & { elevation: number },
    to: GridCoord & { elevation: number }
  ): Array<GridCoord & { elevation: number }> | null => {
    return service.current.findPath(from, to);
  }, []);

  return {
    spawnEntity,
    despawnEntity,
    moveEntity,
    moveEntityAlongPath,
    findPath,
  };
}

/**
 * Hook for camera control
 */
export function useCameraControl() {
  const service = useRef(getMapLayerService());

  const panTo = useCallback((x: number, y: number, duration?: number): Promise<void> => {
    return service.current.panCameraTo({ x, y }, { duration: duration || 300, easing: 'easeOut' });
  }, []);

  const zoomTo = useCallback((zoom: number, duration?: number): Promise<void> => {
    return service.current.zoomCameraTo(zoom, { duration: duration || 300, easing: 'easeOut' });
  }, []);

  const centerOnTile = useCallback((col: number, row: number, elevation?: number) => {
    service.current.centerOnTile(col, row, elevation);
  }, []);

  const centerOnEntity = useCallback((entityId: string) => {
    service.current.centerOnEntity(entityId);
  }, []);

  const followEntity = useCallback((entityId: string) => {
    service.current.followEntity(entityId);
  }, []);

  const stopFollowing = useCallback(() => {
    service.current.stopFollowing();
  }, []);

  const fitToMap = useCallback(() => {
    service.current.fitToMap();
  }, []);

  return {
    panTo,
    zoomTo,
    centerOnTile,
    centerOnEntity,
    followEntity,
    stopFollowing,
    fitToMap,
  };
}

/**
 * Hook for fog of war management
 */
export function useFogOfWar() {
  const service = useRef(getMapLayerService());

  const setVisible = useCallback((tiles: GridCoord[]) => {
    service.current.setFogOfWar(tiles);
  }, []);

  const setVisibleAndExplored = useCallback((
    visible: GridCoord[],
    explored: GridCoord[]
  ) => {
    service.current.setFogOfWar(visible, explored);
  }, []);

  const clearFog = useCallback(() => {
    service.current.clearFogOfWar();
  }, []);

  const revealArea = useCallback((
    centerCol: number,
    centerRow: number,
    radius: number,
    currentVisible: GridCoord[] = []
  ): GridCoord[] => {
    const newVisible = [...currentVisible];

    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -radius; dy <= radius; dy++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const col = centerCol + dx;
          const row = centerRow + dy;
          if (!newVisible.some(t => t.col === col && t.row === row)) {
            newVisible.push({ col, row });
          }
        }
      }
    }

    return newVisible;
  }, []);

  return { setVisible, setVisibleAndExplored, clearFog, revealArea };
}

/**
 * Hook for tile highlights
 */
export function useHighlights() {
  const service = useRef(getMapLayerService());
  const [activeHighlights, setActiveHighlights] = useState<string[]>([]);

  const highlight = useCallback((tiles: GridCoord[], color: string): string => {
    const id = service.current.highlightTiles(tiles, color);
    setActiveHighlights(prev => [...prev, id]);
    return id;
  }, []);

  const removeHighlight = useCallback((id: string) => {
    service.current.removeHighlight(id);
    setActiveHighlights(prev => prev.filter(h => h !== id));
  }, []);

  const clearHighlights = useCallback(() => {
    service.current.clearHighlights();
    setActiveHighlights([]);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      activeHighlights.forEach(id => {
        service.current.removeHighlight(id);
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { highlight, removeHighlight, clearHighlights, activeHighlights };
}

export default useMapLayer;

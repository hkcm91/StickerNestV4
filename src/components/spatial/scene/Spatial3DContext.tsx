/**
 * Spatial 3D Context
 *
 * Provides spatial mode, interaction state, and event bus access to native 3D widgets.
 * This bridges the gap between the spatial mode store and isolated 3D widget components.
 *
 * All native 3D widgets should consume this context to:
 * - Know the current spatial mode (desktop/vr/ar)
 * - Know if passthrough is enabled
 * - Check interaction mode (edit/view) before allowing edits
 * - Emit events to the EventBus
 * - Access detected AR surfaces for placement
 */

import { createContext, useContext, useMemo, useCallback, type ReactNode } from 'react';
import type { SpatialMode, SpatialInteractionMode } from '../../../state/useSpatialModeStore';
import type { CollisionSurface, SnapPoint } from '../../../types/collisionTypes';
import { useGridStore, snapToGrid, snapToGridXZ, type GridConfig } from '../../../state/useGridStore';

// ============================================================================
// Types
// ============================================================================

export interface Spatial3DContextValue {
  /** Current spatial mode (desktop/vr/ar) */
  spatialMode: SpatialMode;

  /** Whether passthrough (AR simulation) is enabled */
  passthroughEnabled: boolean;

  /** Current interaction mode (edit/view) */
  interactionMode: SpatialInteractionMode;

  /** Whether editing is allowed (interactionMode === 'edit') */
  canEdit: boolean;

  /** Whether we're in AR mode (includes passthrough simulation) */
  isARMode: boolean;

  /** Detected surfaces from XR plane/mesh detection */
  detectedSurfaces: CollisionSurface[];

  /** Floor surfaces specifically (for ground placement) */
  floorSurfaces: CollisionSurface[];

  /** Wall surfaces specifically (for wall placement) */
  wallSurfaces: CollisionSurface[];

  /** Emit an event from a widget */
  emitEvent: (type: string, payload: unknown, sourceWidgetId?: string) => void;

  /** Get snap points for a surface type */
  getSnapPointsForType: (type: 'floor' | 'wall' | 'table' | 'ceiling') => SnapPoint[];

  // ========== GRID SYSTEM ==========

  /** Grid configuration */
  gridConfig: GridConfig;

  /** Whether the grid is currently visible */
  gridVisible: boolean;

  /** Whether grid snapping is enabled */
  gridEnabled: boolean;

  /** Snap a point to the grid (all 3 axes) */
  snapToGrid: (point: [number, number, number]) => [number, number, number];

  /** Snap a point to the grid (X and Z only, keeps Y) */
  snapToGridXZ: (point: [number, number, number]) => [number, number, number];

  /** Toggle grid visibility */
  toggleGrid: () => void;

  /** Toggle grid snapping */
  toggleGridSnap: () => void;
}

// ============================================================================
// Context
// ============================================================================

const Spatial3DContext = createContext<Spatial3DContextValue | null>(null);

// ============================================================================
// Provider Props
// ============================================================================

export interface Spatial3DProviderProps {
  children: ReactNode;
  spatialMode: SpatialMode;
  passthroughEnabled: boolean;
  interactionMode: SpatialInteractionMode;
  detectedSurfaces?: CollisionSurface[];
  onEmitEvent?: (type: string, payload: unknown, sourceWidgetId?: string) => void;
}

// ============================================================================
// Provider Component
// ============================================================================

export function Spatial3DProvider({
  children,
  spatialMode,
  passthroughEnabled,
  interactionMode,
  detectedSurfaces = [],
  onEmitEvent,
}: Spatial3DProviderProps) {
  // Derived states
  const canEdit = interactionMode === 'edit';
  const isARMode = spatialMode === 'ar' || passthroughEnabled;

  // Grid store integration - use individual selectors to avoid subscribing to entire store
  const gridEnabled = useGridStore((s) => s.enabled);
  const gridVisible = useGridStore((s) => s.visible);
  const gridCellSize = useGridStore((s) => s.cellSize);
  const gridColor = useGridStore((s) => s.color);
  const gridOpacity = useGridStore((s) => s.opacity);
  const gridExtent = useGridStore((s) => s.extent);
  const gridShowSections = useGridStore((s) => s.showSections);
  const gridSectionSize = useGridStore((s) => s.sectionSize);
  const toggleVisibility = useGridStore((s) => s.toggleVisibility);
  const toggleEnabled = useGridStore((s) => s.toggleEnabled);

  // Memoize gridConfig to prevent new object on every render
  const gridConfig: GridConfig = useMemo(() => ({
    enabled: gridEnabled,
    visible: gridVisible,
    cellSize: gridCellSize,
    color: gridColor,
    opacity: gridOpacity,
    extent: gridExtent,
    showSections: gridShowSections,
    sectionSize: gridSectionSize,
  }), [gridEnabled, gridVisible, gridCellSize, gridColor, gridOpacity, gridExtent, gridShowSections, gridSectionSize]);

  // Ensure detectedSurfaces is always an array (defensive coding)
  // Use try-catch to prevent any errors from crashing the XR scene
  const surfacesArray = useMemo((): CollisionSurface[] => {
    try {
      if (!detectedSurfaces) return [];
      if (Array.isArray(detectedSurfaces)) return detectedSurfaces;
      // Handle Map.values() or other iterables
      if (typeof detectedSurfaces === 'object' && 'values' in detectedSurfaces) {
        return Array.from((detectedSurfaces as Map<string, CollisionSurface>).values());
      }
      return [];
    } catch (e) {
      console.warn('[Spatial3DContext] Error processing surfaces:', e);
      return [];
    }
  }, [detectedSurfaces]);

  // Filter surfaces by type (with defensive try-catch)
  const floorSurfaces = useMemo((): CollisionSurface[] => {
    try {
      return surfacesArray.filter((s) => s.type === 'floor' || s.type === 'table');
    } catch {
      return [];
    }
  }, [surfacesArray]);

  const wallSurfaces = useMemo((): CollisionSurface[] => {
    try {
      return surfacesArray.filter((s) => s.type === 'wall');
    } catch {
      return [];
    }
  }, [surfacesArray]);

  // Event emitter
  const emitEvent = useCallback(
    (type: string, payload: unknown, sourceWidgetId?: string) => {
      if (onEmitEvent) {
        onEmitEvent(type, payload, sourceWidgetId);
      } else {
        console.warn('[Spatial3DContext] No event emitter configured, event dropped:', type);
      }
    },
    [onEmitEvent]
  );

  // Snap point getter (with defensive try-catch)
  const getSnapPointsForType = useCallback(
    (type: 'floor' | 'wall' | 'table' | 'ceiling'): SnapPoint[] => {
      try {
        const surfaces = surfacesArray.filter((s) => s.type === type);
        const snapPoints: SnapPoint[] = [];
        for (const surface of surfaces) {
          if (surface.snapPoints) {
            snapPoints.push(...surface.snapPoints);
          }
        }
        return snapPoints;
      } catch {
        return [];
      }
    },
    [surfacesArray]
  );

  // Grid snapping functions using the store's cell size
  const snapToGridFn = useCallback(
    (point: [number, number, number]): [number, number, number] => {
      if (!gridEnabled) return point;
      return snapToGrid(point, gridCellSize);
    },
    [gridEnabled, gridCellSize]
  );

  const snapToGridXZFn = useCallback(
    (point: [number, number, number]): [number, number, number] => {
      if (!gridEnabled) return point;
      return snapToGridXZ(point, gridCellSize);
    },
    [gridEnabled, gridCellSize]
  );

  // Memoize context value
  const value = useMemo<Spatial3DContextValue>(
    () => ({
      spatialMode,
      passthroughEnabled,
      interactionMode,
      canEdit,
      isARMode,
      detectedSurfaces: surfacesArray,
      floorSurfaces,
      wallSurfaces,
      emitEvent,
      getSnapPointsForType,
      // Grid system
      gridConfig,
      gridVisible,
      gridEnabled,
      snapToGrid: snapToGridFn,
      snapToGridXZ: snapToGridXZFn,
      toggleGrid: toggleVisibility,
      toggleGridSnap: toggleEnabled,
    }),
    [
      spatialMode,
      passthroughEnabled,
      interactionMode,
      canEdit,
      isARMode,
      surfacesArray,
      floorSurfaces,
      wallSurfaces,
      emitEvent,
      getSnapPointsForType,
      gridConfig,
      gridVisible,
      gridEnabled,
      snapToGridFn,
      snapToGridXZFn,
      toggleVisibility,
      toggleEnabled,
    ]
  );

  return <Spatial3DContext.Provider value={value}>{children}</Spatial3DContext.Provider>;
}

// ============================================================================
// Hook
// ============================================================================

/**
 * Access the Spatial 3D context.
 * Must be used within a Spatial3DProvider.
 *
 * @example
 * ```tsx
 * function MyWidget() {
 *   const { canEdit, isARMode, emitEvent } = useSpatial3DContext();
 *
 *   const handleClick = () => {
 *     if (!canEdit) {
 *       console.log('Editing disabled in view mode');
 *       return;
 *     }
 *     emitEvent('widget:clicked', { widgetId: 'my-widget' });
 *   };
 *
 *   return <mesh onClick={handleClick} />;
 * }
 * ```
 */
export function useSpatial3DContext(): Spatial3DContextValue {
  const context = useContext(Spatial3DContext);

  // Get grid store for fallback values
  const gridStore = useGridStore.getState();

  if (!context) {
    // Return safe defaults when outside provider (for backwards compatibility)
    return {
      spatialMode: 'desktop',
      passthroughEnabled: false,
      interactionMode: 'edit',
      canEdit: true,
      isARMode: false,
      detectedSurfaces: [],
      floorSurfaces: [],
      wallSurfaces: [],
      emitEvent: () => {
        console.warn('[Spatial3DContext] useSpatial3DContext called outside provider');
      },
      getSnapPointsForType: () => [],
      // Grid system fallbacks using store directly
      gridConfig: {
        enabled: gridStore.enabled,
        visible: gridStore.visible,
        cellSize: gridStore.cellSize,
        color: gridStore.color,
        opacity: gridStore.opacity,
        extent: gridStore.extent,
        showSections: gridStore.showSections,
        sectionSize: gridStore.sectionSize,
      },
      gridVisible: gridStore.visible,
      gridEnabled: gridStore.enabled,
      snapToGrid: (point) => gridStore.enabled ? snapToGrid(point, gridStore.cellSize) : point,
      snapToGridXZ: (point) => gridStore.enabled ? snapToGridXZ(point, gridStore.cellSize) : point,
      toggleGrid: gridStore.toggleVisibility,
      toggleGridSnap: gridStore.toggleEnabled,
    };
  }

  return context;
}

/**
 * Check if we're inside a Spatial3D provider.
 * Useful for optional context consumption.
 */
export function useHasSpatial3DContext(): boolean {
  return useContext(Spatial3DContext) !== null;
}

export default Spatial3DContext;

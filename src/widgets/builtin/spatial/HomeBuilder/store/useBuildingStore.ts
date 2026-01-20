/**
 * HomeBuilder Widget - Building Store
 *
 * Zustand store managing all building elements, placement state,
 * and builder configuration.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { useMemo } from 'react';
import type {
  WallSegment,
  FloorSection,
  BuildingMode,
  PlacementState,
  SelectionState,
  GridConfig,
  MaterialConfig,
} from '../types';
import {
  generateId,
  DEFAULT_WALL_MATERIAL,
  DEFAULT_FLOOR_MATERIAL,
  DEFAULT_GRID_CONFIG,
  WALL_HEIGHT,
  WALL_THICKNESS,
  FLOOR_THICKNESS,
} from '../types';

// ============================================================================
// Store Interface
// ============================================================================

interface BuildingState {
  // Building elements
  walls: Map<string, WallSegment>;
  floors: Map<string, FloorSection>;

  // Builder state
  mode: BuildingMode;
  placement: PlacementState;
  selection: SelectionState;

  // Configuration
  grid: GridConfig;
  wallHeight: number;
  wallThickness: number;
  wallMaterial: MaterialConfig;
  floorMaterial: MaterialConfig;
  collisionEnabled: boolean;

  // Actions - Mode
  setMode: (mode: BuildingMode) => void;

  // Actions - Walls
  addWall: (start: [number, number, number], end: [number, number, number]) => string;
  updateWall: (id: string, updates: Partial<WallSegment>) => void;
  removeWall: (id: string) => void;
  clearWalls: () => void;

  // Actions - Floors
  addFloor: (corners: [number, number, number][]) => string;
  updateFloor: (id: string, updates: Partial<FloorSection>) => void;
  removeFloor: (id: string) => void;
  clearFloors: () => void;

  // Actions - Placement
  startPlacement: (point: [number, number, number]) => void;
  updatePreview: (point: [number, number, number]) => void;
  addFloorPoint: (point: [number, number, number]) => void;
  confirmPlacement: () => void;
  cancelPlacement: () => void;

  // Actions - Selection
  select: (id: string) => void;
  deselect: (id: string) => void;
  clearSelection: () => void;
  setHovered: (id: string | null) => void;
  deleteSelected: () => void;

  // Actions - Configuration
  setGrid: (config: Partial<GridConfig>) => void;
  setWallHeight: (height: number) => void;
  setWallThickness: (thickness: number) => void;
  setWallMaterial: (material: Partial<MaterialConfig>) => void;
  setFloorMaterial: (material: Partial<MaterialConfig>) => void;
  setCollisionEnabled: (enabled: boolean) => void;

  // Actions - Serialization
  exportBuilding: () => SerializedBuilding;
  importBuilding: (data: SerializedBuilding) => void;
  clearAll: () => void;
}

interface SerializedBuilding {
  version: string;
  walls: WallSegment[];
  floors: FloorSection[];
  settings: {
    wallHeight: number;
    wallThickness: number;
    grid: GridConfig;
  };
}

// ============================================================================
// Initial State
// ============================================================================

const initialPlacement: PlacementState = {
  isPlacing: false,
  startPoint: null,
  previewPoint: null,
  points: [],
};

const initialSelection: SelectionState = {
  selectedIds: [],
  hoveredId: null,
};

// ============================================================================
// Store Implementation
// ============================================================================

export const useBuildingStore = create<BuildingState>()(
  persist(
    (set, get) => ({
      // Initial state
      walls: new Map(),
      floors: new Map(),
      mode: 'select',
      placement: initialPlacement,
      selection: initialSelection,
      grid: DEFAULT_GRID_CONFIG,
      wallHeight: WALL_HEIGHT,
      wallThickness: WALL_THICKNESS,
      wallMaterial: DEFAULT_WALL_MATERIAL,
      floorMaterial: DEFAULT_FLOOR_MATERIAL,
      collisionEnabled: true,

      // Mode
      setMode: (mode) => {
        set({
          mode,
          placement: initialPlacement,
          selection: initialSelection,
        });
      },

      // Walls
      addWall: (start, end) => {
        const { wallHeight, wallThickness, wallMaterial, collisionEnabled, walls } = get();
        const id = generateId('wall');
        const wall: WallSegment = {
          id,
          startPoint: start,
          endPoint: end,
          height: wallHeight,
          thickness: wallThickness,
          material: { ...wallMaterial },
          hasCollision: collisionEnabled,
          visible: true,
          openings: [],
          createdAt: Date.now(),
        };
        const newWalls = new Map(walls);
        newWalls.set(id, wall);
        set({ walls: newWalls });
        return id;
      },

      updateWall: (id, updates) => {
        const { walls } = get();
        const wall = walls.get(id);
        if (!wall) return;
        const newWalls = new Map(walls);
        newWalls.set(id, { ...wall, ...updates });
        set({ walls: newWalls });
      },

      removeWall: (id) => {
        const { walls } = get();
        const newWalls = new Map(walls);
        newWalls.delete(id);
        set({ walls: newWalls });
      },

      clearWalls: () => {
        set({ walls: new Map() });
      },

      // Floors
      addFloor: (corners) => {
        const { floorMaterial, collisionEnabled, floors } = get();
        const id = generateId('floor');
        const floor: FloorSection = {
          id,
          corners,
          thickness: FLOOR_THICKNESS,
          yPosition: corners[0]?.[1] ?? 0,
          material: { ...floorMaterial },
          hasCollision: collisionEnabled,
          visible: true,
          createdAt: Date.now(),
        };
        const newFloors = new Map(floors);
        newFloors.set(id, floor);
        set({ floors: newFloors });
        return id;
      },

      updateFloor: (id, updates) => {
        const { floors } = get();
        const floor = floors.get(id);
        if (!floor) return;
        const newFloors = new Map(floors);
        newFloors.set(id, { ...floor, ...updates });
        set({ floors: newFloors });
      },

      removeFloor: (id) => {
        const { floors } = get();
        const newFloors = new Map(floors);
        newFloors.delete(id);
        set({ floors: newFloors });
      },

      clearFloors: () => {
        set({ floors: new Map() });
      },

      // Placement
      startPlacement: (point) => {
        const { mode } = get();
        if (mode === 'wall') {
          set({
            placement: {
              isPlacing: true,
              startPoint: point,
              previewPoint: point,
              points: [],
            },
          });
        } else if (mode === 'floor') {
          set({
            placement: {
              isPlacing: true,
              startPoint: null,
              previewPoint: point,
              points: [point],
            },
          });
        }
      },

      updatePreview: (point) => {
        set((state) => ({
          placement: {
            ...state.placement,
            previewPoint: point,
          },
        }));
      },

      addFloorPoint: (point) => {
        set((state) => ({
          placement: {
            ...state.placement,
            points: [...state.placement.points, point],
            previewPoint: point,
          },
        }));
      },

      confirmPlacement: () => {
        const { mode, placement, addWall, addFloor } = get();

        if (mode === 'wall' && placement.startPoint && placement.previewPoint) {
          addWall(placement.startPoint, placement.previewPoint);
        } else if (mode === 'floor' && placement.points.length >= 3) {
          addFloor(placement.points);
        }

        set({ placement: initialPlacement });
      },

      cancelPlacement: () => {
        set({ placement: initialPlacement });
      },

      // Selection
      select: (id) => {
        set((state) => ({
          selection: {
            ...state.selection,
            selectedIds: [...state.selection.selectedIds, id],
          },
        }));
      },

      deselect: (id) => {
        set((state) => ({
          selection: {
            ...state.selection,
            selectedIds: state.selection.selectedIds.filter((i) => i !== id),
          },
        }));
      },

      clearSelection: () => {
        set({ selection: initialSelection });
      },

      setHovered: (id) => {
        set((state) => ({
          selection: {
            ...state.selection,
            hoveredId: id,
          },
        }));
      },

      deleteSelected: () => {
        const { selection, walls, floors } = get();
        const newWalls = new Map(walls);
        const newFloors = new Map(floors);

        selection.selectedIds.forEach((id) => {
          newWalls.delete(id);
          newFloors.delete(id);
        });

        set({
          walls: newWalls,
          floors: newFloors,
          selection: initialSelection,
        });
      },

      // Configuration
      setGrid: (config) => {
        set((state) => ({
          grid: { ...state.grid, ...config },
        }));
      },

      setWallHeight: (height) => {
        set({ wallHeight: height });
      },

      setWallThickness: (thickness) => {
        set({ wallThickness: thickness });
      },

      setWallMaterial: (material) => {
        set((state) => ({
          wallMaterial: { ...state.wallMaterial, ...material },
        }));
      },

      setFloorMaterial: (material) => {
        set((state) => ({
          floorMaterial: { ...state.floorMaterial, ...material },
        }));
      },

      setCollisionEnabled: (enabled) => {
        set({ collisionEnabled: enabled });
      },

      // Serialization
      exportBuilding: () => {
        const { walls, floors, wallHeight, wallThickness, grid } = get();
        return {
          version: '1.0.0',
          walls: Array.from(walls.values()),
          floors: Array.from(floors.values()),
          settings: {
            wallHeight,
            wallThickness,
            grid,
          },
        };
      },

      importBuilding: (data) => {
        const newWalls = new Map<string, WallSegment>();
        const newFloors = new Map<string, FloorSection>();

        data.walls.forEach((w) => newWalls.set(w.id, w));
        data.floors.forEach((f) => newFloors.set(f.id, f));

        set({
          walls: newWalls,
          floors: newFloors,
          wallHeight: data.settings?.wallHeight ?? WALL_HEIGHT,
          wallThickness: data.settings?.wallThickness ?? WALL_THICKNESS,
          grid: { ...DEFAULT_GRID_CONFIG, ...(data.settings?.grid ?? {}) },
        });
      },

      clearAll: () => {
        set({
          walls: new Map(),
          floors: new Map(),
          placement: initialPlacement,
          selection: initialSelection,
        });
      },
    }),
    {
      name: 'stickernest-building-store',
      partialize: (state) => ({
        walls: Array.from(state.walls.entries()),
        floors: Array.from(state.floors.entries()),
        grid: state.grid,
        wallHeight: state.wallHeight,
        wallThickness: state.wallThickness,
        wallMaterial: state.wallMaterial,
        floorMaterial: state.floorMaterial,
        collisionEnabled: state.collisionEnabled,
      }),
      merge: (persisted: any, current) => ({
        ...current,
        walls: new Map(persisted?.walls || []),
        floors: new Map(persisted?.floors || []),
        grid: { ...current.grid, ...(persisted?.grid || {}) },
        wallHeight: persisted?.wallHeight || current.wallHeight,
        wallThickness: persisted?.wallThickness || current.wallThickness,
        wallMaterial: persisted?.wallMaterial || current.wallMaterial,
        floorMaterial: persisted?.floorMaterial || current.floorMaterial,
        collisionEnabled: persisted?.collisionEnabled ?? current.collisionEnabled,
      }),
    }
  )
);

// ============================================================================
// Selector Hooks (use shallow comparison to prevent infinite re-renders)
// ============================================================================

/** Get walls as array - stable reference via useMemo */
export function useWalls(): WallSegment[] {
  const wallsMap = useBuildingStore((s) => s.walls);
  return useMemo(() => Array.from(wallsMap.values()), [wallsMap]);
}

/** Get floors as array - stable reference via useMemo */
export function useFloors(): FloorSection[] {
  const floorsMap = useBuildingStore((s) => s.floors);
  return useMemo(() => Array.from(floorsMap.values()), [floorsMap]);
}

/** Get current building mode (primitive, no memoization needed) */
export const useBuildingMode = () => useBuildingStore((s) => s.mode);

/** Get placement state with shallow equality */
export const usePlacementState = () =>
  useBuildingStore(useShallow((s) => s.placement));

/** Get selection state with shallow equality */
export const useSelectionState = () =>
  useBuildingStore(useShallow((s) => s.selection));

/** Get grid config with shallow equality */
export const useGridConfig = () =>
  useBuildingStore(useShallow((s) => s.grid));

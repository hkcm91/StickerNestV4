/**
 * StickerNest - Core Grid Store
 *
 * Centralized grid system for the entire application.
 * The grid is a core feature that can be used by:
 * - HomeBuilder widget for room/wall building
 * - Game widgets for tile-based gameplay
 * - Any third-party widget that needs grid snapping
 *
 * Features:
 * - Toggle visibility on/off
 * - Configurable cell size
 * - Grid snapping utilities
 * - Multiple grid presets
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';

// ============================================================================
// Types
// ============================================================================

export interface GridConfig {
  /** Whether grid snapping is enabled */
  enabled: boolean;
  /** Whether the grid is visually displayed */
  visible: boolean;
  /** Size of each grid cell in meters */
  cellSize: number;
  /** Grid color (hex) */
  color: string;
  /** Grid line opacity (0-1) */
  opacity: number;
  /** How far the grid extends from origin (in meters) */
  extent: number;
  /** Whether to show section lines (every N cells) */
  showSections: boolean;
  /** How many cells per section */
  sectionSize: number;
}

export type GridPreset = 'small' | 'medium' | 'large' | 'custom';

export interface GridState extends GridConfig {
  /** Active preset name */
  preset: GridPreset;
}

export interface GridActions {
  /** Toggle grid visibility */
  toggleVisibility: () => void;
  /** Toggle grid snapping */
  toggleEnabled: () => void;
  /** Set grid visibility */
  setVisible: (visible: boolean) => void;
  /** Set grid enabled state */
  setEnabled: (enabled: boolean) => void;
  /** Set cell size */
  setCellSize: (size: number) => void;
  /** Set grid color */
  setColor: (color: string) => void;
  /** Set grid opacity */
  setOpacity: (opacity: number) => void;
  /** Set grid extent */
  setExtent: (extent: number) => void;
  /** Apply a preset configuration */
  applyPreset: (preset: GridPreset) => void;
  /** Update multiple config values at once */
  updateConfig: (config: Partial<GridConfig>) => void;
  /** Reset to default configuration */
  reset: () => void;
}

// ============================================================================
// Presets
// ============================================================================

export const GRID_PRESETS: Record<GridPreset, Partial<GridConfig>> = {
  small: {
    cellSize: 0.25,
    extent: 10,
    sectionSize: 4,
  },
  medium: {
    cellSize: 0.5,
    extent: 15,
    sectionSize: 4,
  },
  large: {
    cellSize: 1.0,
    extent: 25,
    sectionSize: 5,
  },
  custom: {},
};

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_GRID_CONFIG: GridState = {
  enabled: true,
  visible: true,
  cellSize: 0.5,
  color: '#8b5cf6', // Purple
  opacity: 0.3,
  extent: 15,
  showSections: true,
  sectionSize: 4,
  preset: 'medium',
};

// ============================================================================
// Grid Utilities
// ============================================================================

/**
 * Snap a 3D point to the nearest grid intersection
 */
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

/**
 * Snap only X and Z coordinates (keep Y as-is)
 * Useful for floor/ground placement
 */
export function snapToGridXZ(
  point: [number, number, number],
  gridSize: number
): [number, number, number] {
  return [
    Math.round(point[0] / gridSize) * gridSize,
    point[1],
    Math.round(point[2] / gridSize) * gridSize,
  ];
}

/**
 * Check if a point is on a grid intersection
 */
export function isOnGrid(
  point: [number, number, number],
  gridSize: number,
  tolerance: number = 0.001
): boolean {
  const snapped = snapToGrid(point, gridSize);
  const dx = Math.abs(point[0] - snapped[0]);
  const dy = Math.abs(point[1] - snapped[1]);
  const dz = Math.abs(point[2] - snapped[2]);
  return dx <= tolerance && dy <= tolerance && dz <= tolerance;
}

/**
 * Get the grid cell that contains a point
 */
export function getGridCell(
  point: [number, number, number],
  gridSize: number
): [number, number, number] {
  return [
    Math.floor(point[0] / gridSize),
    Math.floor(point[1] / gridSize),
    Math.floor(point[2] / gridSize),
  ];
}

/**
 * Get the center of a grid cell
 */
export function getGridCellCenter(
  cellX: number,
  cellY: number,
  cellZ: number,
  gridSize: number
): [number, number, number] {
  return [
    cellX * gridSize + gridSize / 2,
    cellY * gridSize + gridSize / 2,
    cellZ * gridSize + gridSize / 2,
  ];
}

// ============================================================================
// Store
// ============================================================================

type GridStore = GridState & GridActions;

export const useGridStore = create<GridStore>()(
  persist(
    (set, get) => ({
      // Initial state
      ...DEFAULT_GRID_CONFIG,

      // Actions
      toggleVisibility: () => {
        set((state) => ({ visible: !state.visible }));
      },

      toggleEnabled: () => {
        set((state) => ({ enabled: !state.enabled }));
      },

      setVisible: (visible) => {
        set({ visible });
      },

      setEnabled: (enabled) => {
        set({ enabled });
      },

      setCellSize: (cellSize) => {
        // Clamp to reasonable range
        const clampedSize = Math.max(0.1, Math.min(10, cellSize));
        set({ cellSize: clampedSize, preset: 'custom' });
      },

      setColor: (color) => {
        set({ color });
      },

      setOpacity: (opacity) => {
        const clampedOpacity = Math.max(0, Math.min(1, opacity));
        set({ opacity: clampedOpacity });
      },

      setExtent: (extent) => {
        const clampedExtent = Math.max(1, Math.min(100, extent));
        set({ extent: clampedExtent, preset: 'custom' });
      },

      applyPreset: (preset) => {
        const presetConfig = GRID_PRESETS[preset];
        set({
          ...get(),
          ...presetConfig,
          preset,
        });
      },

      updateConfig: (config) => {
        set((state) => ({
          ...state,
          ...config,
          // If any size-related config changes, switch to custom preset
          preset: config.cellSize !== undefined || config.extent !== undefined
            ? 'custom'
            : state.preset,
        }));
      },

      reset: () => {
        set(DEFAULT_GRID_CONFIG);
      },
    }),
    {
      name: 'stickernest-grid-store',
      storage: createJSONStorage(() => localStorage),
      // Persist all grid settings
      partialize: (state) => ({
        enabled: state.enabled,
        visible: state.visible,
        cellSize: state.cellSize,
        color: state.color,
        opacity: state.opacity,
        extent: state.extent,
        showSections: state.showSections,
        sectionSize: state.sectionSize,
        preset: state.preset,
      }),
    }
  )
);

// ============================================================================
// Selector Hooks
// ============================================================================

/** Get the full grid configuration */
export function useGridConfig(): GridConfig {
  return useGridStore(
    useShallow((state) => ({
      enabled: state.enabled,
      visible: state.visible,
      cellSize: state.cellSize,
      color: state.color,
      opacity: state.opacity,
      extent: state.extent,
      showSections: state.showSections,
      sectionSize: state.sectionSize,
    }))
  );
}

/** Check if grid is visible */
export function useGridVisible(): boolean {
  return useGridStore((state) => state.visible);
}

/** Check if grid snapping is enabled */
export function useGridEnabled(): boolean {
  return useGridStore((state) => state.enabled);
}

/** Get the grid cell size */
export function useGridCellSize(): number {
  return useGridStore((state) => state.cellSize);
}

/** Get grid toggle action */
export function useGridToggle(): () => void {
  return useGridStore((state) => state.toggleVisibility);
}

/** Get grid snapping toggle action */
export function useGridSnapToggle(): () => void {
  return useGridStore((state) => state.toggleEnabled);
}

export default useGridStore;

/**
 * StickerNest - Elevation Store
 *
 * Zustand store for managing tile elevation state.
 * Supports elevation editing separate from tile visuals, allowing the same
 * tile graphics to be used at different heights.
 *
 * Features:
 * - Elevation data management independent of tile visual data
 * - Height brush tools for editing elevation (raise, lower, flatten, smooth, sample)
 * - Cliff cache for optimized cliff face rendering
 * - Undo/redo history for elevation changes
 * - Import/export of elevation data
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import type { CliffFace } from '../types/tileMap';

// ============================================================================
// Types
// ============================================================================

/** Tool types available for elevation editing */
export type ElevationTool = 'raise' | 'lower' | 'flatten' | 'smooth' | 'sample';

/** Brush shape options */
export type BrushShape = 'square' | 'circle';

/**
 * Computed cliff data for a tile position.
 * Cached for performance during rendering.
 */
export interface TileCliffData {
  /** Column position */
  col: number;
  /** Row position */
  row: number;
  /** Base elevation level */
  elevation: number;
  /** Height offset in pixels from base elevation */
  heightOffset: number;
  /** Cliff faces to render (detected from neighbors) */
  cliffFaces: CliffFace[];
  /** Height differences for each cliff face */
  cliffHeights: Partial<Record<CliffFace, number>>;
}

/**
 * Snapshot of elevation state for undo/redo history.
 */
export interface ElevationSnapshot {
  /** The elevation data at the time of snapshot */
  elevations: Record<string, number>;
  /** Timestamp when the snapshot was created */
  timestamp: number;
  /** Description of the action that created this snapshot */
  description: string;
}

/** Editor state for elevation tools */
export interface ElevationEditorState {
  /** Currently active map ID being edited */
  activeMapId: string | null;
  /** Brush size in tiles (1, 2, or 3) */
  brushSize: number;
  /** Brush shape (square or circle) */
  brushShape: BrushShape;
  /** Target elevation level to paint */
  targetElevation: number;
  /** Enable smooth transitions between elevation levels */
  smoothing: boolean;
  /** Currently active tool */
  activeTool: ElevationTool;
}

/** Elevation store state */
export interface ElevationState {
  /** Elevation data: "mapId:col,row" -> elevation level */
  elevations: Record<string, number>;

  /** Editor state */
  editor: ElevationEditorState;

  /** Computed cliff data cache: mapId -> TileCliffData[] */
  cliffCache: Record<string, TileCliffData[]>;

  /** Undo/redo history */
  history: {
    past: ElevationSnapshot[];
    future: ElevationSnapshot[];
  };

  /** Maximum number of history entries to keep */
  maxHistorySize: number;
}

/** Elevation store actions */
export interface ElevationActions {
  // === Core Operations ===
  /** Set elevation at a specific position */
  setElevation: (mapId: string, col: number, row: number, elevation: number) => void;
  /** Get elevation at a specific position */
  getElevation: (mapId: string, col: number, row: number) => number;
  /** Set elevation for multiple positions in a batch */
  setElevationBatch: (
    mapId: string,
    changes: Array<{ col: number; row: number; elevation: number }>
  ) => void;

  // === Brush Operations ===
  /** Apply the current brush tool at a position */
  applyBrush: (mapId: string, centerCol: number, centerRow: number) => void;
  /** Raise elevation at a position by a specified amount */
  raiseElevation: (mapId: string, col: number, row: number, amount?: number) => void;
  /** Lower elevation at a position by a specified amount */
  lowerElevation: (mapId: string, col: number, row: number, amount?: number) => void;
  /** Flatten area to a specific elevation level */
  flattenToElevation: (
    mapId: string,
    col: number,
    row: number,
    targetElevation: number
  ) => void;
  /** Smooth elevation by averaging with neighbors */
  smoothElevation: (mapId: string, col: number, row: number) => void;

  // === Editor Settings ===
  /** Set the active elevation tool */
  setActiveTool: (tool: ElevationTool) => void;
  /** Set the brush size (1, 2, or 3 tiles) */
  setBrushSize: (size: number) => void;
  /** Set the brush shape */
  setBrushShape: (shape: BrushShape) => void;
  /** Set the target elevation for painting */
  setTargetElevation: (elevation: number) => void;
  /** Set the active map for editing */
  setActiveMap: (mapId: string | null) => void;
  /** Toggle smoothing mode */
  setSmoothing: (enabled: boolean) => void;

  // === Cliff Cache ===
  /** Invalidate cliff cache for a map (forces recalculation) */
  invalidateCliffCache: (mapId: string) => void;
  /** Get cached cliff data for a map */
  getCliffData: (mapId: string) => TileCliffData[];
  /** Compute and cache cliff data for a map */
  computeCliffData: (mapId: string, mapWidth: number, mapHeight: number) => TileCliffData[];

  // === History ===
  /** Undo the last elevation change */
  undo: () => void;
  /** Redo the last undone change */
  redo: () => void;
  /** Save current state as a snapshot (internal) */
  saveSnapshot: (description?: string) => void;
  /** Check if undo is available */
  canUndo: () => boolean;
  /** Check if redo is available */
  canRedo: () => boolean;
  /** Clear all history */
  clearHistory: () => void;

  // === Import/Export ===
  /** Export elevation data for a specific map */
  exportElevationData: (mapId: string) => Record<string, number>;
  /** Import elevation data for a specific map */
  importElevationData: (mapId: string, data: Record<string, number>) => void;

  // === Utilities ===
  /** Get elevation map as a Map object for a specific map */
  getElevationMap: (mapId: string) => Map<string, number>;
  /** Get the maximum elevation value in a map */
  getMaxElevation: (mapId: string) => number;
  /** Get the minimum elevation value in a map */
  getMinElevation: (mapId: string) => number;
  /** Clear all elevation data for a map */
  clearElevations: (mapId: string) => void;
  /** Reset the entire store to initial state */
  reset: () => void;
}

// ============================================================================
// Constants
// ============================================================================

/** Default elevation value for tiles without explicit elevation */
export const DEFAULT_ELEVATION = 0;

/** Maximum allowed elevation level */
export const MAX_ELEVATION = 10;

/** Minimum allowed elevation level */
export const MIN_ELEVATION = -10;

/** Default pixel height per elevation unit */
export const ELEVATION_HEIGHT_PX = 16;

// ============================================================================
// Default Values
// ============================================================================

const DEFAULT_EDITOR_STATE: ElevationEditorState = {
  activeMapId: null,
  brushSize: 1,
  brushShape: 'square',
  targetElevation: 1,
  smoothing: false,
  activeTool: 'raise',
};

const DEFAULT_STATE: ElevationState = {
  elevations: {},
  editor: DEFAULT_EDITOR_STATE,
  cliffCache: {},
  history: {
    past: [],
    future: [],
  },
  maxHistorySize: 50,
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create an elevation key for the sparse map storage.
 * Format: "mapId:col,row"
 */
export function elevationKey(mapId: string, col: number, row: number): string {
  return `${mapId}:${col},${row}`;
}

/**
 * Parse an elevation key back to its components.
 */
export function parseElevationKey(key: string): { mapId: string; col: number; row: number } {
  const [mapId, coords] = key.split(':');
  const [col, row] = coords.split(',').map(Number);
  return { mapId, col, row };
}

/**
 * Get positions affected by a brush at a center position.
 */
function getBrushPositions(
  centerCol: number,
  centerRow: number,
  brushSize: number,
  brushShape: BrushShape
): Array<{ col: number; row: number }> {
  const positions: Array<{ col: number; row: number }> = [];
  const radius = Math.floor(brushSize / 2);

  for (let dRow = -radius; dRow <= radius; dRow++) {
    for (let dCol = -radius; dCol <= radius; dCol++) {
      if (brushShape === 'circle') {
        // For circle, check if within radius using Euclidean distance
        const distance = Math.sqrt(dCol * dCol + dRow * dRow);
        if (distance > radius + 0.5) continue;
      }
      positions.push({
        col: centerCol + dCol,
        row: centerRow + dRow,
      });
    }
  }

  return positions;
}

/**
 * Calculate cliff faces for a tile based on neighboring elevations.
 */
function calculateCliffFaces(
  mapId: string,
  col: number,
  row: number,
  elevations: Record<string, number>
): { faces: CliffFace[]; heights: Partial<Record<CliffFace, number>> } {
  const currentElevation = elevations[elevationKey(mapId, col, row)] ?? DEFAULT_ELEVATION;
  const faces: CliffFace[] = [];
  const heights: Partial<Record<CliffFace, number>> = {};

  // Check front (below) neighbor
  const frontElevation = elevations[elevationKey(mapId, col, row + 1)] ?? DEFAULT_ELEVATION;
  if (currentElevation > frontElevation) {
    faces.push('front');
    heights.front = currentElevation - frontElevation;
  }

  // Check left neighbor
  const leftElevation = elevations[elevationKey(mapId, col - 1, row)] ?? DEFAULT_ELEVATION;
  if (currentElevation > leftElevation) {
    faces.push('left');
    heights.left = currentElevation - leftElevation;
  }

  // Check right neighbor
  const rightElevation = elevations[elevationKey(mapId, col + 1, row)] ?? DEFAULT_ELEVATION;
  if (currentElevation > rightElevation) {
    faces.push('right');
    heights.right = currentElevation - rightElevation;
  }

  // Check front-left corner
  const frontLeftElevation = elevations[elevationKey(mapId, col - 1, row + 1)] ?? DEFAULT_ELEVATION;
  if (currentElevation > frontLeftElevation && faces.includes('front') && faces.includes('left')) {
    faces.push('front-left');
    heights['front-left'] = currentElevation - frontLeftElevation;
  }

  // Check front-right corner
  const frontRightElevation = elevations[elevationKey(mapId, col + 1, row + 1)] ?? DEFAULT_ELEVATION;
  if (currentElevation > frontRightElevation && faces.includes('front') && faces.includes('right')) {
    faces.push('front-right');
    heights['front-right'] = currentElevation - frontRightElevation;
  }

  return { faces, heights };
}

// ============================================================================
// Store
// ============================================================================

type ElevationStore = ElevationState & ElevationActions;

export const useElevationStore = create<ElevationStore>()(
  persist(
    (set, get) => ({
      // Initial state
      ...DEFAULT_STATE,

      // === Core Operations ===
      setElevation: (mapId, col, row, elevation) => {
        const key = elevationKey(mapId, col, row);
        const clampedElevation = Math.max(MIN_ELEVATION, Math.min(MAX_ELEVATION, elevation));

        // Save snapshot before change
        get().saveSnapshot(`Set elevation at (${col}, ${row})`);

        set((state) => {
          const newElevations = { ...state.elevations };

          // If elevation is 0 (default), remove the key to keep storage sparse
          if (clampedElevation === DEFAULT_ELEVATION) {
            delete newElevations[key];
          } else {
            newElevations[key] = clampedElevation;
          }

          return {
            elevations: newElevations,
            // Invalidate cliff cache for this map
            cliffCache: { ...state.cliffCache, [mapId]: [] },
          };
        });
      },

      getElevation: (mapId, col, row) => {
        const key = elevationKey(mapId, col, row);
        return get().elevations[key] ?? DEFAULT_ELEVATION;
      },

      setElevationBatch: (mapId, changes) => {
        if (changes.length === 0) return;

        // Save snapshot before batch change
        get().saveSnapshot(`Batch elevation change (${changes.length} tiles)`);

        set((state) => {
          const newElevations = { ...state.elevations };

          for (const { col, row, elevation } of changes) {
            const key = elevationKey(mapId, col, row);
            const clampedElevation = Math.max(MIN_ELEVATION, Math.min(MAX_ELEVATION, elevation));

            if (clampedElevation === DEFAULT_ELEVATION) {
              delete newElevations[key];
            } else {
              newElevations[key] = clampedElevation;
            }
          }

          return {
            elevations: newElevations,
            // Invalidate cliff cache for this map
            cliffCache: { ...state.cliffCache, [mapId]: [] },
          };
        });
      },

      // === Brush Operations ===
      applyBrush: (mapId, centerCol, centerRow) => {
        const { editor, getElevation, setElevationBatch } = get();
        const positions = getBrushPositions(
          centerCol,
          centerRow,
          editor.brushSize,
          editor.brushShape
        );

        switch (editor.activeTool) {
          case 'raise': {
            const changes = positions.map(({ col, row }) => ({
              col,
              row,
              elevation: getElevation(mapId, col, row) + 1,
            }));
            setElevationBatch(mapId, changes);
            break;
          }

          case 'lower': {
            const changes = positions.map(({ col, row }) => ({
              col,
              row,
              elevation: getElevation(mapId, col, row) - 1,
            }));
            setElevationBatch(mapId, changes);
            break;
          }

          case 'flatten': {
            const changes = positions.map(({ col, row }) => ({
              col,
              row,
              elevation: editor.targetElevation,
            }));
            setElevationBatch(mapId, changes);
            break;
          }

          case 'smooth': {
            const changes: Array<{ col: number; row: number; elevation: number }> = [];
            for (const { col, row } of positions) {
              // Calculate average of neighbors
              const neighbors = [
                getElevation(mapId, col - 1, row),
                getElevation(mapId, col + 1, row),
                getElevation(mapId, col, row - 1),
                getElevation(mapId, col, row + 1),
                getElevation(mapId, col, row),
              ];
              const avgElevation = Math.round(
                neighbors.reduce((a, b) => a + b, 0) / neighbors.length
              );
              changes.push({ col, row, elevation: avgElevation });
            }
            setElevationBatch(mapId, changes);
            break;
          }

          case 'sample': {
            // Sample the elevation at the center position
            const elevation = getElevation(mapId, centerCol, centerRow);
            set((state) => ({
              editor: { ...state.editor, targetElevation: elevation },
            }));
            break;
          }
        }
      },

      raiseElevation: (mapId, col, row, amount = 1) => {
        const current = get().getElevation(mapId, col, row);
        get().setElevation(mapId, col, row, current + amount);
      },

      lowerElevation: (mapId, col, row, amount = 1) => {
        const current = get().getElevation(mapId, col, row);
        get().setElevation(mapId, col, row, current - amount);
      },

      flattenToElevation: (mapId, col, row, targetElevation) => {
        get().setElevation(mapId, col, row, targetElevation);
      },

      smoothElevation: (mapId, col, row) => {
        const { getElevation, setElevation } = get();

        // Calculate average of neighbors and self
        const neighbors = [
          getElevation(mapId, col - 1, row),
          getElevation(mapId, col + 1, row),
          getElevation(mapId, col, row - 1),
          getElevation(mapId, col, row + 1),
          getElevation(mapId, col, row),
        ];

        const avgElevation = Math.round(
          neighbors.reduce((a, b) => a + b, 0) / neighbors.length
        );

        setElevation(mapId, col, row, avgElevation);
      },

      // === Editor Settings ===
      setActiveTool: (tool) => {
        set((state) => ({
          editor: { ...state.editor, activeTool: tool },
        }));
      },

      setBrushSize: (size) => {
        const clampedSize = Math.max(1, Math.min(3, size));
        set((state) => ({
          editor: { ...state.editor, brushSize: clampedSize },
        }));
      },

      setBrushShape: (shape) => {
        set((state) => ({
          editor: { ...state.editor, brushShape: shape },
        }));
      },

      setTargetElevation: (elevation) => {
        const clampedElevation = Math.max(MIN_ELEVATION, Math.min(MAX_ELEVATION, elevation));
        set((state) => ({
          editor: { ...state.editor, targetElevation: clampedElevation },
        }));
      },

      setActiveMap: (mapId) => {
        set((state) => ({
          editor: { ...state.editor, activeMapId: mapId },
        }));
      },

      setSmoothing: (enabled) => {
        set((state) => ({
          editor: { ...state.editor, smoothing: enabled },
        }));
      },

      // === Cliff Cache ===
      invalidateCliffCache: (mapId) => {
        set((state) => ({
          cliffCache: { ...state.cliffCache, [mapId]: [] },
        }));
      },

      getCliffData: (mapId) => {
        return get().cliffCache[mapId] ?? [];
      },

      computeCliffData: (mapId, mapWidth, mapHeight) => {
        const { elevations } = get();
        const cliffData: TileCliffData[] = [];

        for (let row = 0; row < mapHeight; row++) {
          for (let col = 0; col < mapWidth; col++) {
            const elevation = elevations[elevationKey(mapId, col, row)] ?? DEFAULT_ELEVATION;

            // Only compute cliff data for tiles with non-zero elevation
            if (elevation !== DEFAULT_ELEVATION) {
              const { faces, heights } = calculateCliffFaces(mapId, col, row, elevations);

              cliffData.push({
                col,
                row,
                elevation,
                heightOffset: -elevation * ELEVATION_HEIGHT_PX,
                cliffFaces: faces,
                cliffHeights: heights,
              });
            }
          }
        }

        // Update cache
        set((state) => ({
          cliffCache: { ...state.cliffCache, [mapId]: cliffData },
        }));

        return cliffData;
      },

      // === History ===
      saveSnapshot: (description = 'Elevation change') => {
        set((state) => {
          const snapshot: ElevationSnapshot = {
            elevations: { ...state.elevations },
            timestamp: Date.now(),
            description,
          };

          const newPast = [...state.history.past, snapshot];

          // Trim history if it exceeds max size
          if (newPast.length > state.maxHistorySize) {
            newPast.shift();
          }

          return {
            history: {
              past: newPast,
              future: [], // Clear future on new action
            },
          };
        });
      },

      undo: () => {
        const { history, elevations } = get();
        if (history.past.length === 0) return;

        const previousSnapshot = history.past[history.past.length - 1];
        const currentSnapshot: ElevationSnapshot = {
          elevations: { ...elevations },
          timestamp: Date.now(),
          description: 'Current state',
        };

        set((state) => ({
          elevations: previousSnapshot.elevations,
          history: {
            past: state.history.past.slice(0, -1),
            future: [currentSnapshot, ...state.history.future],
          },
          cliffCache: {}, // Invalidate all cliff caches
        }));
      },

      redo: () => {
        const { history, elevations } = get();
        if (history.future.length === 0) return;

        const nextSnapshot = history.future[0];
        const currentSnapshot: ElevationSnapshot = {
          elevations: { ...elevations },
          timestamp: Date.now(),
          description: 'Current state',
        };

        set((state) => ({
          elevations: nextSnapshot.elevations,
          history: {
            past: [...state.history.past, currentSnapshot],
            future: state.history.future.slice(1),
          },
          cliffCache: {}, // Invalidate all cliff caches
        }));
      },

      canUndo: () => {
        return get().history.past.length > 0;
      },

      canRedo: () => {
        return get().history.future.length > 0;
      },

      clearHistory: () => {
        set({
          history: {
            past: [],
            future: [],
          },
        });
      },

      // === Import/Export ===
      exportElevationData: (mapId) => {
        const { elevations } = get();
        const exportData: Record<string, number> = {};
        const prefix = `${mapId}:`;

        for (const [key, value] of Object.entries(elevations)) {
          if (key.startsWith(prefix)) {
            // Remove mapId prefix for export, keep only "col,row" -> elevation
            const coordKey = key.slice(prefix.length);
            exportData[coordKey] = value;
          }
        }

        return exportData;
      },

      importElevationData: (mapId, data) => {
        get().saveSnapshot(`Import elevation data for map ${mapId}`);

        set((state) => {
          const newElevations = { ...state.elevations };

          // First, clear existing data for this map
          const prefix = `${mapId}:`;
          for (const key of Object.keys(newElevations)) {
            if (key.startsWith(prefix)) {
              delete newElevations[key];
            }
          }

          // Then, import new data
          for (const [coordKey, elevation] of Object.entries(data)) {
            const fullKey = `${mapId}:${coordKey}`;
            const clampedElevation = Math.max(MIN_ELEVATION, Math.min(MAX_ELEVATION, elevation));

            if (clampedElevation !== DEFAULT_ELEVATION) {
              newElevations[fullKey] = clampedElevation;
            }
          }

          return {
            elevations: newElevations,
            cliffCache: { ...state.cliffCache, [mapId]: [] },
          };
        });
      },

      // === Utilities ===
      getElevationMap: (mapId) => {
        const { elevations } = get();
        const map = new Map<string, number>();
        const prefix = `${mapId}:`;

        for (const [key, value] of Object.entries(elevations)) {
          if (key.startsWith(prefix)) {
            // Store with just "col,row" as key
            const coordKey = key.slice(prefix.length);
            map.set(coordKey, value);
          }
        }

        return map;
      },

      getMaxElevation: (mapId) => {
        const { elevations } = get();
        const prefix = `${mapId}:`;
        let max = DEFAULT_ELEVATION;

        for (const [key, value] of Object.entries(elevations)) {
          if (key.startsWith(prefix) && value > max) {
            max = value;
          }
        }

        return max;
      },

      getMinElevation: (mapId) => {
        const { elevations } = get();
        const prefix = `${mapId}:`;
        let min = DEFAULT_ELEVATION;

        for (const [key, value] of Object.entries(elevations)) {
          if (key.startsWith(prefix) && value < min) {
            min = value;
          }
        }

        return min;
      },

      clearElevations: (mapId) => {
        get().saveSnapshot(`Clear elevations for map ${mapId}`);

        set((state) => {
          const newElevations = { ...state.elevations };
          const prefix = `${mapId}:`;

          for (const key of Object.keys(newElevations)) {
            if (key.startsWith(prefix)) {
              delete newElevations[key];
            }
          }

          return {
            elevations: newElevations,
            cliffCache: { ...state.cliffCache, [mapId]: [] },
          };
        });
      },

      reset: () => {
        set(DEFAULT_STATE);
      },
    }),
    {
      name: 'stickernest-elevation-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        elevations: state.elevations,
        editor: {
          brushSize: state.editor.brushSize,
          brushShape: state.editor.brushShape,
          targetElevation: state.editor.targetElevation,
          smoothing: state.editor.smoothing,
          activeTool: state.editor.activeTool,
        },
      }),
    }
  )
);

// ============================================================================
// Selector Hooks
// ============================================================================

/** Get the active map ID for elevation editing */
export function useActiveElevationMapId(): string | null {
  return useElevationStore((state) => state.editor.activeMapId);
}

/** Get elevation editor state */
export function useElevationEditor(): ElevationEditorState {
  return useElevationStore(useShallow((state) => state.editor));
}

/** Get the current active elevation tool */
export function useActiveElevationTool(): ElevationTool {
  return useElevationStore((state) => state.editor.activeTool);
}

/** Get the current brush size */
export function useElevationBrushSize(): number {
  return useElevationStore((state) => state.editor.brushSize);
}

/** Get the current brush shape */
export function useElevationBrushShape(): BrushShape {
  return useElevationStore((state) => state.editor.brushShape);
}

/** Get the target elevation value */
export function useTargetElevation(): number {
  return useElevationStore((state) => state.editor.targetElevation);
}

/** Check if undo is available */
export function useCanUndoElevation(): boolean {
  return useElevationStore((state) => state.history.past.length > 0);
}

/** Check if redo is available */
export function useCanRedoElevation(): boolean {
  return useElevationStore((state) => state.history.future.length > 0);
}

/** Get elevation at a specific position (reactive hook) */
export function useElevationAt(mapId: string | null, col: number, row: number): number {
  return useElevationStore((state) => {
    if (!mapId) return DEFAULT_ELEVATION;
    const key = elevationKey(mapId, col, row);
    return state.elevations[key] ?? DEFAULT_ELEVATION;
  });
}

/** Get cliff data for a map (reactive hook) */
export function useCliffData(mapId: string | null): TileCliffData[] {
  return useElevationStore(useShallow((state) => {
    if (!mapId) return [];
    return state.cliffCache[mapId] ?? [];
  }));
}

/** Get elevation statistics for a map */
export function useElevationStats(mapId: string | null): {
  min: number;
  max: number;
  count: number;
} {
  return useElevationStore(
    useShallow((state) => {
      if (!mapId) return { min: 0, max: 0, count: 0 };

      const prefix = `${mapId}:`;
      let min = DEFAULT_ELEVATION;
      let max = DEFAULT_ELEVATION;
      let count = 0;

      for (const [key, value] of Object.entries(state.elevations)) {
        if (key.startsWith(prefix)) {
          count++;
          if (value < min) min = value;
          if (value > max) max = value;
        }
      }

      return { min, max, count };
    })
  );
}

export default useElevationStore;

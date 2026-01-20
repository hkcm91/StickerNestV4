/**
 * Unified undo/redo hook for canvas interactions.
 *
 * Priority order:
 * 1. Unified History Store (new comprehensive system)
 * 2. Canvas History Store (snapshot-based fallback)
 * 3. UndoRedo Store (command-based fallback)
 * 4. Canvas Store command stack (legacy)
 * 5. Canvas Store snapshots (deprecated)
 */

import { useCallback } from 'react';
import { useCanvasStore } from '../state/useCanvasStore';
import { useUndoRedoStore } from '../state/useUndoRedoStore';
import { useCanvasHistoryStore } from '../state/useCanvasHistoryStore';
import {
  useUnifiedHistoryStore,
  useCanUndo as useUnifiedCanUndo,
  useCanRedo as useUnifiedCanRedo,
} from '../history/useUnifiedHistoryStore';

export interface CanvasUndoRedo {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  /** Name of the next undo action */
  undoName: string | null;
  /** Name of the next redo action */
  redoName: string | null;
  /** Number of undoable actions */
  undoCount: number;
  /** Number of redoable actions */
  redoCount: number;
}

export function useCanvasUndoRedo(): CanvasUndoRedo {
  // Unified History Store (primary - new system)
  const unifiedUndo = useUnifiedHistoryStore((state) => state.undo);
  const unifiedRedo = useUnifiedHistoryStore((state) => state.redo);
  const unifiedCanUndo = useUnifiedCanUndo();
  const unifiedCanRedo = useUnifiedCanRedo();
  const unifiedUndoName = useUnifiedHistoryStore((state) => state.getUndoName());
  const unifiedRedoName = useUnifiedHistoryStore((state) => state.getRedoName());
  const unifiedUndoCount = useUnifiedHistoryStore((state) => state.undoStack.length);
  const unifiedRedoCount = useUnifiedHistoryStore((state) => state.redoStack.length);

  // Canvas History Store (snapshot-based fallback)
  const historyUndo = useCanvasHistoryStore((state) => state.undo);
  const historyRedo = useCanvasHistoryStore((state) => state.redo);
  const historyCanUndo = useCanvasHistoryStore((state) => state.canUndo);
  const historyCanRedo = useCanvasHistoryStore((state) => state.canRedo);

  // UndoRedo Store (command-based fallback)
  const undoRedoUndo = useUndoRedoStore((state) => state.undo);
  const undoRedoRedo = useUndoRedoStore((state) => state.redo);
  const undoRedoCanUndo = useUndoRedoStore((state) => state.canUndo);
  const undoRedoCanRedo = useUndoRedoStore((state) => state.canRedo);

  // Canvas Store command stack (legacy)
  const undoCommand = useCanvasStore((state) => state.undoCommand);
  const redoCommand = useCanvasStore((state) => state.redoCommand);
  const canUndoCommand = useCanvasStore((state) => state.canUndoCommand);
  const canRedoCommand = useCanvasStore((state) => state.canRedoCommand);

  // Canvas Store snapshots (deprecated)
  const undoSnapshot = useCanvasStore((state) => state.undo);
  const redoSnapshot = useCanvasStore((state) => state.redo);
  const canUndoSnapshot = useCanvasStore((state) => state.canUndo);
  const canRedoSnapshot = useCanvasStore((state) => state.canRedo);

  // Combined canUndo/canRedo checks
  const canUndo =
    unifiedCanUndo ||
    historyCanUndo ||
    undoRedoCanUndo() ||
    canUndoCommand() ||
    canUndoSnapshot();

  const canRedo =
    unifiedCanRedo ||
    historyCanRedo ||
    undoRedoCanRedo() ||
    canRedoCommand() ||
    canRedoSnapshot();

  const undo = useCallback(() => {
    // Priority 1: Unified History Store
    if (unifiedCanUndo) {
      unifiedUndo();
      return;
    }
    // Priority 2: Canvas History Store
    if (historyCanUndo) {
      historyUndo();
      return;
    }
    // Priority 3: UndoRedo Store
    if (undoRedoCanUndo()) {
      undoRedoUndo();
      return;
    }
    // Priority 4: Canvas command stack
    if (canUndoCommand()) {
      undoCommand();
      return;
    }
    // Priority 5: Canvas snapshots (deprecated)
    if (canUndoSnapshot()) {
      undoSnapshot();
    }
  }, [
    unifiedCanUndo,
    unifiedUndo,
    historyCanUndo,
    historyUndo,
    undoRedoCanUndo,
    undoRedoUndo,
    canUndoCommand,
    undoCommand,
    canUndoSnapshot,
    undoSnapshot,
  ]);

  const redo = useCallback(() => {
    // Priority 1: Unified History Store
    if (unifiedCanRedo) {
      unifiedRedo();
      return;
    }
    // Priority 2: Canvas History Store
    if (historyCanRedo) {
      historyRedo();
      return;
    }
    // Priority 3: UndoRedo Store
    if (undoRedoCanRedo()) {
      undoRedoRedo();
      return;
    }
    // Priority 4: Canvas command stack
    if (canRedoCommand()) {
      redoCommand();
      return;
    }
    // Priority 5: Canvas snapshots (deprecated)
    if (canRedoSnapshot()) {
      redoSnapshot();
    }
  }, [
    unifiedCanRedo,
    unifiedRedo,
    historyCanRedo,
    historyRedo,
    undoRedoCanRedo,
    undoRedoRedo,
    canRedoCommand,
    redoCommand,
    canRedoSnapshot,
    redoSnapshot,
  ]);

  return {
    undo,
    redo,
    canUndo,
    canRedo,
    undoName: unifiedUndoName,
    redoName: unifiedRedoName,
    undoCount: unifiedUndoCount,
    redoCount: unifiedRedoCount,
  };
}

export default useCanvasUndoRedo;

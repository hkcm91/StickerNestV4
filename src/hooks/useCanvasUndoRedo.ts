/**
 * Unified undo/redo selector for canvas interactions.
 * Prefers the command-based undo/redo store, then the canvas command stack,
 * and finally falls back to the snapshot history.
 */

import { useCallback } from 'react';
import { useCanvasStore } from '../state/useCanvasStore';
import { useUndoRedoStore } from '../state/useUndoRedoStore';
import { useCanvasHistoryStore } from '../state/useCanvasHistoryStore';

export interface CanvasUndoRedo {
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export function useCanvasUndoRedo(): CanvasUndoRedo {
  const historyUndo = useCanvasHistoryStore((state) => state.undo);
  const historyRedo = useCanvasHistoryStore((state) => state.redo);
  const historyCanUndo = useCanvasHistoryStore((state) => state.canUndo);
  const historyCanRedo = useCanvasHistoryStore((state) => state.canRedo);

  const undoRedoUndo = useUndoRedoStore((state) => state.undo);
  const undoRedoRedo = useUndoRedoStore((state) => state.redo);
  const undoRedoCanUndo = useUndoRedoStore((state) => state.canUndo);
  const undoRedoCanRedo = useUndoRedoStore((state) => state.canRedo);

  const undoCommand = useCanvasStore((state) => state.undoCommand);
  const redoCommand = useCanvasStore((state) => state.redoCommand);
  const canUndoCommand = useCanvasStore((state) => state.canUndoCommand);
  const canRedoCommand = useCanvasStore((state) => state.canRedoCommand);

  const undoSnapshot = useCanvasStore((state) => state.undo);
  const redoSnapshot = useCanvasStore((state) => state.redo);
  const canUndoSnapshot = useCanvasStore((state) => state.canUndo);
  const canRedoSnapshot = useCanvasStore((state) => state.canRedo);

  const canUndo = historyCanUndo || undoRedoCanUndo() || canUndoCommand() || canUndoSnapshot();
  const canRedo = historyCanRedo || undoRedoCanRedo() || canRedoCommand() || canRedoSnapshot();

  const undo = useCallback(() => {
    if (historyCanUndo) {
      historyUndo();
      return;
    }
    if (undoRedoCanUndo()) {
      undoRedoUndo();
      return;
    }
    if (canUndoCommand()) {
      undoCommand();
      return;
    }
    if (canUndoSnapshot()) {
      undoSnapshot();
    }
  }, [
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
    if (historyCanRedo) {
      historyRedo();
      return;
    }
    if (undoRedoCanRedo()) {
      undoRedoRedo();
      return;
    }
    if (canRedoCommand()) {
      redoCommand();
      return;
    }
    if (canRedoSnapshot()) {
      redoSnapshot();
    }
  }, [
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
  };
}

export default useCanvasUndoRedo;

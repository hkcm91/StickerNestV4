/**
 * StickerNest Widget Lab - History Management Hook
 *
 * Provides undo/redo functionality for Widget Lab sessions.
 * Tracks state changes and allows reverting to previous states.
 */

import { useState, useCallback, useRef } from 'react';

// =============================================================================
// TYPES
// =============================================================================

export interface HistoryEntry<T> {
  state: T;
  timestamp: number;
  description: string;
}

export interface UseLabHistoryOptions {
  maxHistory?: number;
}

export interface UseLabHistoryReturn<T> {
  /** Current state */
  current: T;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Number of undo steps available */
  undoCount: number;
  /** Number of redo steps available */
  redoCount: number;
  /** Push a new state to history */
  pushState: (state: T, description: string) => void;
  /** Undo to previous state */
  undo: () => T | null;
  /** Redo to next state */
  redo: () => T | null;
  /** Clear all history */
  clearHistory: () => void;
  /** Get undo history descriptions */
  getUndoStack: () => string[];
  /** Get redo history descriptions */
  getRedoStack: () => string[];
}

// =============================================================================
// HOOK
// =============================================================================

export function useLabHistory<T>(
  initialState: T,
  options: UseLabHistoryOptions = {}
): UseLabHistoryReturn<T> {
  const { maxHistory = 50 } = options;

  // History stacks
  const [undoStack, setUndoStack] = useState<HistoryEntry<T>[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry<T>[]>([]);
  const [current, setCurrent] = useState<T>(initialState);

  // Track if we're currently undoing/redoing to avoid pushing to history
  const isUndoRedoing = useRef(false);

  // Push a new state to history
  const pushState = useCallback((state: T, description: string) => {
    if (isUndoRedoing.current) {
      isUndoRedoing.current = false;
      return;
    }

    // Add current state to undo stack
    setUndoStack(prev => {
      const newStack = [
        ...prev,
        {
          state: current,
          timestamp: Date.now(),
          description,
        },
      ];
      // Limit stack size
      if (newStack.length > maxHistory) {
        return newStack.slice(-maxHistory);
      }
      return newStack;
    });

    // Clear redo stack on new action
    setRedoStack([]);

    // Update current state
    setCurrent(state);
  }, [current, maxHistory]);

  // Undo to previous state
  const undo = useCallback((): T | null => {
    if (undoStack.length === 0) return null;

    const lastEntry = undoStack[undoStack.length - 1];

    // Move current state to redo stack
    setRedoStack(prev => [
      ...prev,
      {
        state: current,
        timestamp: Date.now(),
        description: 'Undo',
      },
    ]);

    // Pop from undo stack
    setUndoStack(prev => prev.slice(0, -1));

    // Set flag to prevent pushing to history
    isUndoRedoing.current = true;

    // Update current state
    setCurrent(lastEntry.state);

    return lastEntry.state;
  }, [undoStack, current]);

  // Redo to next state
  const redo = useCallback((): T | null => {
    if (redoStack.length === 0) return null;

    const nextEntry = redoStack[redoStack.length - 1];

    // Move current state to undo stack
    setUndoStack(prev => [
      ...prev,
      {
        state: current,
        timestamp: Date.now(),
        description: 'Redo',
      },
    ]);

    // Pop from redo stack
    setRedoStack(prev => prev.slice(0, -1));

    // Set flag to prevent pushing to history
    isUndoRedoing.current = true;

    // Update current state
    setCurrent(nextEntry.state);

    return nextEntry.state;
  }, [redoStack, current]);

  // Clear all history
  const clearHistory = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  // Get undo stack descriptions
  const getUndoStack = useCallback(() => {
    return undoStack.map(entry => entry.description);
  }, [undoStack]);

  // Get redo stack descriptions
  const getRedoStack = useCallback(() => {
    return redoStack.map(entry => entry.description);
  }, [redoStack]);

  return {
    current,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    undoCount: undoStack.length,
    redoCount: redoStack.length,
    pushState,
    undo,
    redo,
    clearHistory,
    getUndoStack,
    getRedoStack,
  };
}

// =============================================================================
// KEYBOARD SHORTCUT HELPER
// =============================================================================

/**
 * Hook to handle undo/redo keyboard shortcuts
 */
export function useHistoryKeyboardShortcuts(
  undo: () => void,
  redo: () => void,
  canUndo: boolean,
  canRedo: boolean
) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Cmd/Ctrl + Z for undo
    if ((e.metaKey || e.ctrlKey) && e.key === 'z' && !e.shiftKey) {
      if (canUndo) {
        e.preventDefault();
        undo();
      }
    }
    // Cmd/Ctrl + Shift + Z or Cmd/Ctrl + Y for redo
    if ((e.metaKey || e.ctrlKey) && ((e.key === 'z' && e.shiftKey) || e.key === 'y')) {
      if (canRedo) {
        e.preventDefault();
        redo();
      }
    }
  }, [undo, redo, canUndo, canRedo]);

  return handleKeyDown;
}

export default useLabHistory;

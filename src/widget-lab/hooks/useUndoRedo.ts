/**
 * Generic Undo/Redo Hook
 * Provides undo/redo functionality with configurable history limits
 *
 * Features:
 * - Type-safe state management with full history
 * - Configurable maximum history size
 * - Clear history function
 * - History depth tracking
 */

import { useCallback, useReducer, useMemo } from 'react';

/** State structure for undo/redo */
export interface UndoRedoState<T> {
  past: T[];
  present: T;
  future: T[];
}

/** Options for configuring the hook */
export interface UseUndoRedoOptions<T> {
  /** Initial state value */
  initialState: T;
  /** Maximum number of history entries (default: 50) */
  maxHistory?: number;
}

/** Return type of the useUndoRedo hook */
export interface UseUndoRedoReturn<T> {
  /** Current state value */
  state: T;
  /** Set a new state (pushes current to history) */
  setState: (newState: T | ((prev: T) => T)) => void;
  /** Undo the last change */
  undo: () => void;
  /** Redo a previously undone change */
  redo: () => void;
  /** Whether undo is available */
  canUndo: boolean;
  /** Whether redo is available */
  canRedo: boolean;
  /** Clear all history (keeps current state) */
  clear: () => void;
  /** Reset to initial state and clear history */
  reset: () => void;
  /** History depth information */
  history: { past: number; future: number };
}

/** Action types for the reducer */
type UndoRedoAction<T> =
  | { type: 'SET'; payload: T; maxHistory: number }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'CLEAR' }
  | { type: 'RESET'; payload: T };

/** Reducer for undo/redo state management */
function undoRedoReducer<T>(
  state: UndoRedoState<T>,
  action: UndoRedoAction<T>
): UndoRedoState<T> {
  switch (action.type) {
    case 'SET': {
      // Don't add to history if the new state is the same as current
      if (state.present === action.payload) {
        return state;
      }

      // Deep equality check for objects
      if (
        typeof state.present === 'object' &&
        typeof action.payload === 'object' &&
        JSON.stringify(state.present) === JSON.stringify(action.payload)
      ) {
        return state;
      }

      const newPast = [...state.past, state.present];

      // Trim history if it exceeds max
      if (newPast.length > action.maxHistory) {
        newPast.splice(0, newPast.length - action.maxHistory);
      }

      return {
        past: newPast,
        present: action.payload,
        future: [], // Clear future on new changes
      };
    }

    case 'UNDO': {
      if (state.past.length === 0) {
        return state;
      }

      const previous = state.past[state.past.length - 1];
      const newPast = state.past.slice(0, -1);

      return {
        past: newPast,
        present: previous,
        future: [state.present, ...state.future],
      };
    }

    case 'REDO': {
      if (state.future.length === 0) {
        return state;
      }

      const next = state.future[0];
      const newFuture = state.future.slice(1);

      return {
        past: [...state.past, state.present],
        present: next,
        future: newFuture,
      };
    }

    case 'CLEAR': {
      return {
        past: [],
        present: state.present,
        future: [],
      };
    }

    case 'RESET': {
      return {
        past: [],
        present: action.payload,
        future: [],
      };
    }

    default:
      return state;
  }
}

/**
 * Generic undo/redo hook for managing state with history
 *
 * @example
 * ```tsx
 * const { state, setState, undo, redo, canUndo, canRedo } = useUndoRedo({
 *   initialState: { text: '' },
 *   maxHistory: 50
 * });
 *
 * // Update state
 * setState({ text: 'new value' });
 *
 * // Or with functional update
 * setState(prev => ({ ...prev, text: prev.text + ' appended' }));
 *
 * // Undo/redo
 * if (canUndo) undo();
 * if (canRedo) redo();
 * ```
 */
export function useUndoRedo<T>(options: UseUndoRedoOptions<T>): UseUndoRedoReturn<T> {
  const { initialState, maxHistory = 50 } = options;

  const [undoRedoState, dispatch] = useReducer(
    undoRedoReducer as React.Reducer<UndoRedoState<T>, UndoRedoAction<T>>,
    {
      past: [],
      present: initialState,
      future: [],
    }
  );

  const setState = useCallback(
    (newState: T | ((prev: T) => T)) => {
      const resolvedState =
        typeof newState === 'function'
          ? (newState as (prev: T) => T)(undoRedoState.present)
          : newState;
      dispatch({ type: 'SET', payload: resolvedState, maxHistory });
    },
    [undoRedoState.present, maxHistory]
  );

  const undo = useCallback(() => {
    dispatch({ type: 'UNDO' });
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'REDO' });
  }, []);

  const clear = useCallback(() => {
    dispatch({ type: 'CLEAR' });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: 'RESET', payload: initialState });
  }, [initialState]);

  const history = useMemo(
    () => ({
      past: undoRedoState.past.length,
      future: undoRedoState.future.length,
    }),
    [undoRedoState.past.length, undoRedoState.future.length]
  );

  return {
    state: undoRedoState.present,
    setState,
    undo,
    redo,
    canUndo: undoRedoState.past.length > 0,
    canRedo: undoRedoState.future.length > 0,
    clear,
    reset,
    history,
  };
}

export default useUndoRedo;

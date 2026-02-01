/**
 * StickerNest Widget Lab - useLabHistory Hook Tests
 *
 * Tests for the undo/redo history management hook.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useLabHistory, useHistoryKeyboardShortcuts } from '../hooks/useLabHistory';

interface TestState {
  value: number;
  name: string;
}

describe('useLabHistory', () => {
  const initialState: TestState = { value: 0, name: 'initial' };

  describe('Initialization', () => {
    it('should initialize with the provided initial state', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      expect(result.current.current).toEqual(initialState);
      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
      expect(result.current.undoCount).toBe(0);
      expect(result.current.redoCount).toBe(0);
    });

    it('should respect maxHistory option', () => {
      const { result } = renderHook(() =>
        useLabHistory(initialState, { maxHistory: 3 })
      );

      // Push 5 states
      for (let i = 1; i <= 5; i++) {
        act(() => {
          result.current.pushState({ value: i, name: `state-${i}` }, `Action ${i}`);
        });
      }

      // Should only keep 3 history entries
      expect(result.current.undoCount).toBe(3);
    });
  });

  describe('Push State', () => {
    it('should push new state to history', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'First action');
      });

      expect(result.current.current).toEqual({ value: 1, name: 'first' });
      expect(result.current.canUndo).toBe(true);
      expect(result.current.undoCount).toBe(1);
    });

    it('should clear redo stack on new action', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      // Push first state
      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'First');
      });

      // Push second state
      act(() => {
        result.current.pushState({ value: 2, name: 'second' }, 'Second');
      });

      // Undo to create redo stack
      act(() => {
        result.current.undo();
      });

      expect(result.current.canRedo).toBe(true);

      // Push new state - first push after undo clears the isUndoRedoing flag
      act(() => {
        result.current.pushState({ value: 3, name: 'third' }, 'Third');
      });

      // Push another state - this actually pushes and clears redo
      act(() => {
        result.current.pushState({ value: 4, name: 'fourth' }, 'Fourth');
      });

      expect(result.current.canRedo).toBe(false);
      expect(result.current.redoCount).toBe(0);
      expect(result.current.current).toEqual({ value: 4, name: 'fourth' });
    });
  });

  describe('Undo', () => {
    it('should undo to previous state', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'First');
      });

      act(() => {
        const previousState = result.current.undo();
        expect(previousState).toEqual(initialState);
      });

      expect(result.current.current).toEqual(initialState);
      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(true);
    });

    it('should return null when undo stack is empty', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      act(() => {
        const previousState = result.current.undo();
        expect(previousState).toBeNull();
      });
    });

    it('should support multiple undos', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      // Push 3 states one at a time
      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'First');
      });
      act(() => {
        result.current.pushState({ value: 2, name: 'second' }, 'Second');
      });
      act(() => {
        result.current.pushState({ value: 3, name: 'third' }, 'Third');
      });

      expect(result.current.undoCount).toBe(3);
      expect(result.current.current).toEqual({ value: 3, name: 'third' });

      // Undo one at a time
      act(() => {
        result.current.undo();
      });
      expect(result.current.current).toEqual({ value: 2, name: 'second' });

      act(() => {
        result.current.undo();
      });
      expect(result.current.current).toEqual({ value: 1, name: 'first' });

      act(() => {
        result.current.undo();
      });
      expect(result.current.current).toEqual(initialState);
      expect(result.current.undoCount).toBe(0);
    });
  });

  describe('Redo', () => {
    it('should redo to next state', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'First');
      });

      act(() => {
        result.current.undo();
      });

      act(() => {
        const nextState = result.current.redo();
        expect(nextState).toEqual({ value: 1, name: 'first' });
      });

      expect(result.current.current).toEqual({ value: 1, name: 'first' });
      expect(result.current.canUndo).toBe(true);
      expect(result.current.canRedo).toBe(false);
    });

    it('should return null when redo stack is empty', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      act(() => {
        const nextState = result.current.redo();
        expect(nextState).toBeNull();
      });
    });

    it('should support multiple redos', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      // Push 3 states one at a time
      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'First');
      });
      act(() => {
        result.current.pushState({ value: 2, name: 'second' }, 'Second');
      });
      act(() => {
        result.current.pushState({ value: 3, name: 'third' }, 'Third');
      });

      // Undo all one at a time
      act(() => {
        result.current.undo();
      });
      act(() => {
        result.current.undo();
      });
      act(() => {
        result.current.undo();
      });

      expect(result.current.current).toEqual(initialState);
      expect(result.current.redoCount).toBe(3);

      // Redo all one at a time
      act(() => {
        result.current.redo();
      });
      expect(result.current.current).toEqual({ value: 1, name: 'first' });

      act(() => {
        result.current.redo();
      });
      expect(result.current.current).toEqual({ value: 2, name: 'second' });

      act(() => {
        result.current.redo();
      });
      expect(result.current.current).toEqual({ value: 3, name: 'third' });
      expect(result.current.redoCount).toBe(0);
    });
  });

  describe('Clear History', () => {
    it('should clear both undo and redo stacks', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      // Build some history
      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'First');
        result.current.pushState({ value: 2, name: 'second' }, 'Second');
      });

      act(() => {
        result.current.undo();
      });

      expect(result.current.canUndo).toBe(true);
      expect(result.current.canRedo).toBe(true);

      act(() => {
        result.current.clearHistory();
      });

      expect(result.current.canUndo).toBe(false);
      expect(result.current.canRedo).toBe(false);
      expect(result.current.undoCount).toBe(0);
      expect(result.current.redoCount).toBe(0);
    });
  });

  describe('Get Stacks', () => {
    it('should return undo stack descriptions', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'Create widget');
        result.current.pushState({ value: 2, name: 'second' }, 'Update position');
      });

      const undoStack = result.current.getUndoStack();
      expect(undoStack).toEqual(['Create widget', 'Update position']);
    });

    it('should return redo stack descriptions', () => {
      const { result } = renderHook(() => useLabHistory(initialState));

      act(() => {
        result.current.pushState({ value: 1, name: 'first' }, 'Create widget');
        result.current.pushState({ value: 2, name: 'second' }, 'Update position');
      });

      act(() => {
        result.current.undo();
        result.current.undo();
      });

      const redoStack = result.current.getRedoStack();
      expect(redoStack.length).toBe(2);
    });
  });
});

describe('useHistoryKeyboardShortcuts', () => {
  it('should call undo on Ctrl+Z', () => {
    const undo = vi.fn();
    const redo = vi.fn();

    const { result } = renderHook(() =>
      useHistoryKeyboardShortcuts(undo, redo, true, true)
    );

    const event = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      result.current(event);
    });

    expect(undo).toHaveBeenCalled();
    expect(redo).not.toHaveBeenCalled();
  });

  it('should call redo on Ctrl+Shift+Z', () => {
    const undo = vi.fn();
    const redo = vi.fn();

    const { result } = renderHook(() =>
      useHistoryKeyboardShortcuts(undo, redo, true, true)
    );

    const event = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      result.current(event);
    });

    expect(redo).toHaveBeenCalled();
    expect(undo).not.toHaveBeenCalled();
  });

  it('should call redo on Ctrl+Y', () => {
    const undo = vi.fn();
    const redo = vi.fn();

    const { result } = renderHook(() =>
      useHistoryKeyboardShortcuts(undo, redo, true, true)
    );

    const event = new KeyboardEvent('keydown', {
      key: 'y',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      result.current(event);
    });

    expect(redo).toHaveBeenCalled();
    expect(undo).not.toHaveBeenCalled();
  });

  it('should not call undo when canUndo is false', () => {
    const undo = vi.fn();
    const redo = vi.fn();

    const { result } = renderHook(() =>
      useHistoryKeyboardShortcuts(undo, redo, false, true)
    );

    const event = new KeyboardEvent('keydown', {
      key: 'z',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      result.current(event);
    });

    expect(undo).not.toHaveBeenCalled();
  });

  it('should not call redo when canRedo is false', () => {
    const undo = vi.fn();
    const redo = vi.fn();

    const { result } = renderHook(() =>
      useHistoryKeyboardShortcuts(undo, redo, true, false)
    );

    const event = new KeyboardEvent('keydown', {
      key: 'y',
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      result.current(event);
    });

    expect(redo).not.toHaveBeenCalled();
  });
});

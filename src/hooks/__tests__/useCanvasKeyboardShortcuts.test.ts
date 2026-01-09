/**
 * StickerNest v3 - useCanvasKeyboardShortcuts Tests
 * Comprehensive unit tests for keyboard shortcuts hook including
 * basic shortcuts, navigation, mode switching, and conflict handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCanvasKeyboardShortcuts, formatShortcut, type KeyboardShortcut } from '../useCanvasKeyboardShortcuts';

// Create mock function instances
const mockFunctions = {
  undoCommand: vi.fn(),
  redoCommand: vi.fn(),
  canUndoCommand: vi.fn(() => true),
  canRedoCommand: vi.fn(() => true),
  selectAll: vi.fn(),
  deselectAll: vi.fn(),
  deleteSelectedWidgets: vi.fn(),
  duplicateSelectedWidgets: vi.fn(),
  bringToFront: vi.fn(),
  sendToBack: vi.fn(),
  bringForward: vi.fn(),
  sendBackward: vi.fn(),
  groupSelectedWidgets: vi.fn(),
  ungroupSelectedWidgets: vi.fn(),
  toggleGrid: vi.fn(),
  toggleSnapToGrid: vi.fn(),
  lockSelectedWidgets: vi.fn(),
  unlockSelectedWidgets: vi.fn(),
  setMode: vi.fn(),
  moveSelectedWidgets: vi.fn(),
  saveSnapshot: vi.fn(),
  toggleCanvasLock: vi.fn(),
  isCanvasLocked: vi.fn(() => false),
  setCanvasScale: vi.fn(),
  getCanvasScale: vi.fn(() => 1),
  resetCanvasScale: vi.fn(),
  zoomToFit: vi.fn(),
  removeSticker: vi.fn(),
  selectSticker: vi.fn(),
};

// Mock store states
let mockCanvasState = {
  ...mockFunctions,
  mode: 'edit' as const,
  selection: {
    selectedIds: new Set<string>(),
    primaryId: null as string | null,
  },
  getState: vi.fn(() => mockCanvasState),
};

let mockExtendedState = {
  toggleCanvasLock: mockFunctions.toggleCanvasLock,
  isCanvasLocked: mockFunctions.isCanvasLocked,
  setCanvasScale: mockFunctions.setCanvasScale,
  getCanvasScale: mockFunctions.getCanvasScale,
  resetCanvasScale: mockFunctions.resetCanvasScale,
  zoomToFit: mockFunctions.zoomToFit,
  getState: vi.fn(() => mockExtendedState),
};

let mockStickerState = {
  removeSticker: mockFunctions.removeSticker,
  selectSticker: mockFunctions.selectSticker,
  selectedStickerId: null as string | null,
  getState: vi.fn(() => mockStickerState),
};

// Mock stores with proper Zustand pattern
vi.mock('../../state/useCanvasStore', () => ({
  useCanvasStore: Object.assign(
    (selector?: any) => {
      if (typeof selector === 'function') {
        return selector(mockCanvasState);
      }
      return mockCanvasState;
    },
    {
      getState: () => mockCanvasState,
    }
  ),
}));

vi.mock('../../state/useCanvasExtendedStore', () => ({
  useCanvasExtendedStore: Object.assign(
    (selector?: any) => {
      if (typeof selector === 'function') {
        return selector(mockExtendedState);
      }
      return mockExtendedState;
    },
    {
      getState: () => mockExtendedState,
    }
  ),
}));

vi.mock('../../state/useStickerStore', () => ({
  useStickerStore: Object.assign(
    (selector?: any) => {
      if (typeof selector === 'function') {
        return selector(mockStickerState);
      }
      return mockStickerState;
    },
    {
      getState: () => mockStickerState,
    }
  ),
}));

// Helper to create keyboard events
function createKeyboardEvent(
  key: string,
  options: {
    ctrlKey?: boolean;
    metaKey?: boolean;
    shiftKey?: boolean;
    altKey?: boolean;
    target?: EventTarget;
  } = {}
): KeyboardEvent {
  const event = new KeyboardEvent('keydown', {
    key,
    ctrlKey: options.ctrlKey || false,
    metaKey: options.metaKey || false,
    shiftKey: options.shiftKey || false,
    altKey: options.altKey || false,
    bubbles: true,
    cancelable: true,
  });

  // Override target if provided
  if (options.target) {
    Object.defineProperty(event, 'target', {
      value: options.target,
      writable: false,
    });
  }

  return event;
}

describe('useCanvasKeyboardShortcuts', () => {
  beforeEach(() => {
    // Reset all mocks
    vi.clearAllMocks();

    // Reset mock states
    mockCanvasState.mode = 'edit';
    mockCanvasState.selection = {
      selectedIds: new Set(),
      primaryId: null,
    };
    mockExtendedState.isCanvasLocked = vi.fn(() => false);
    mockExtendedState.getCanvasScale = vi.fn(() => 1);
    mockStickerState.selectedStickerId = null;
    mockFunctions.canUndoCommand.mockReturnValue(true);
    mockFunctions.canRedoCommand.mockReturnValue(true);
  });

  afterEach(() => {
    // Clean up event listeners
    vi.clearAllMocks();
  });

  describe('Hook Initialization', () => {
    it('should initialize with shortcuts list', () => {
      const { result } = renderHook(() => useCanvasKeyboardShortcuts());

      expect(result.current.shortcuts).toBeDefined();
      expect(result.current.shortcuts.length).toBeGreaterThan(0);
      expect(result.current.getShortcutsByCategory).toBeDefined();
    });

    it('should have getShortcutsByCategory helper', () => {
      const { result } = renderHook(() => useCanvasKeyboardShortcuts());

      const editShortcuts = result.current.getShortcutsByCategory('edit');
      const viewShortcuts = result.current.getShortcutsByCategory('view');

      expect(editShortcuts.length).toBeGreaterThan(0);
      expect(viewShortcuts.length).toBeGreaterThan(0);
      expect(editShortcuts.every(s => s.category === 'edit')).toBe(true);
      expect(viewShortcuts.every(s => s.category === 'view')).toBe(true);
    });

    it('should categorize shortcuts correctly', () => {
      const { result } = renderHook(() => useCanvasKeyboardShortcuts());

      const editShortcuts = result.current.getShortcutsByCategory('edit');
      const selectionShortcuts = result.current.getShortcutsByCategory('selection');
      const viewShortcuts = result.current.getShortcutsByCategory('view');
      const canvasShortcuts = result.current.getShortcutsByCategory('canvas');
      const zIndexShortcuts = result.current.getShortcutsByCategory('z-index');

      expect(editShortcuts.length).toBeGreaterThan(0);
      expect(selectionShortcuts.length).toBeGreaterThan(0);
      expect(viewShortcuts.length).toBeGreaterThan(0);
      expect(canvasShortcuts.length).toBeGreaterThan(0);
      expect(zIndexShortcuts.length).toBeGreaterThan(0);
    });
  });

  describe('Basic Shortcuts', () => {
    describe('Undo/Redo', () => {
      it('should trigger undo on Ctrl+Z', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('z', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.canUndoCommand).toHaveBeenCalled();
        expect(mockFunctions.undoCommand).toHaveBeenCalled();
      });

      it('should trigger undo on Cmd+Z (Mac)', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('z', { metaKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.canUndoCommand).toHaveBeenCalled();
        expect(mockFunctions.undoCommand).toHaveBeenCalled();
      });

      it('should not undo if canUndo returns false', () => {
        mockFunctions.canUndoCommand.mockReturnValue(false);
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('z', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.canUndoCommand).toHaveBeenCalled();
        expect(mockFunctions.undoCommand).not.toHaveBeenCalled();
      });

      it('should trigger redo on Ctrl+Shift+Z', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('z', { ctrlKey: true, shiftKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.canRedoCommand).toHaveBeenCalled();
        expect(mockFunctions.redoCommand).toHaveBeenCalled();
      });

      it('should trigger redo on Ctrl+Y', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('y', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.canRedoCommand).toHaveBeenCalled();
        expect(mockFunctions.redoCommand).toHaveBeenCalled();
      });

      it('should not redo if canRedo returns false', () => {
        mockFunctions.canRedoCommand.mockReturnValue(false);
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('y', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.canRedoCommand).toHaveBeenCalled();
        expect(mockFunctions.redoCommand).not.toHaveBeenCalled();
      });
    });

    describe('Selection', () => {
      it('should select all on Ctrl+A', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('a', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.selectAll).toHaveBeenCalled();
      });

      it('should deselect all on Escape', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('Escape');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.deselectAll).toHaveBeenCalled();
      });
    });

    describe('Delete', () => {
      it('should delete selection on Delete key', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('Delete');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.deleteSelectedWidgets).toHaveBeenCalled();
      });

      it('should delete selection on Backspace key', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('Backspace');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.deleteSelectedWidgets).toHaveBeenCalled();
      });

      it('should delete selected sticker on Delete key', () => {
        mockStickerState.selectedStickerId = 'sticker-1';

        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('Delete');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.removeSticker).toHaveBeenCalledWith('sticker-1');
        expect(mockFunctions.selectSticker).toHaveBeenCalledWith(null);
      });
    });

    describe('Duplicate', () => {
      it('should duplicate selection on Ctrl+D', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('d', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.duplicateSelectedWidgets).toHaveBeenCalled();
      });
    });
  });

  describe('Navigation Shortcuts - Arrow Keys', () => {
    beforeEach(() => {
      // Mock selection with items
      mockCanvasState.selection = {
        selectedIds: new Set(['widget-1']),
        primaryId: 'widget-1',
      };
    });

    describe('1px movement', () => {
      it('should move selection up by 1px on ArrowUp', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowUp');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(0, -1);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });

      it('should move selection down by 1px on ArrowDown', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowDown');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(0, 1);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });

      it('should move selection left by 1px on ArrowLeft', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowLeft');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(-1, 0);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });

      it('should move selection right by 1px on ArrowRight', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowRight');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(1, 0);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });
    });

    describe('10px movement (Shift+Arrow)', () => {
      it('should move selection up by 10px on Shift+ArrowUp', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowUp', { shiftKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(0, -10);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });

      it('should move selection down by 10px on Shift+ArrowDown', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowDown', { shiftKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(0, 10);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });

      it('should move selection left by 10px on Shift+ArrowLeft', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowLeft', { shiftKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(-10, 0);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });

      it('should move selection right by 10px on Shift+ArrowRight', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowRight', { shiftKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).toHaveBeenCalledWith(10, 0);
        expect(mockFunctions.saveSnapshot).toHaveBeenCalled();
      });
    });

    describe('Movement restrictions', () => {
      it('should not move when canvas is locked', () => {
        mockExtendedState.isCanvasLocked = vi.fn(() => true);
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowUp');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).not.toHaveBeenCalled();
      });

      it('should not move when no selection', () => {
        mockCanvasState.selection = {
          selectedIds: new Set(),
          primaryId: null,
        };

        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('ArrowUp');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.moveSelectedWidgets).not.toHaveBeenCalled();
      });
    });
  });

  describe('Zoom Shortcuts', () => {
    it('should zoom in on Ctrl+=', () => {
      mockExtendedState.getCanvasScale = vi.fn(() => 1.0);
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('=', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockExtendedState.getCanvasScale).toHaveBeenCalled();
      expect(mockFunctions.setCanvasScale).toHaveBeenCalledWith(1.1);
    });

    it('should zoom out on Ctrl+-', () => {
      mockExtendedState.getCanvasScale = vi.fn(() => 1.0);
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('-', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockExtendedState.getCanvasScale).toHaveBeenCalled();
      expect(mockFunctions.setCanvasScale).toHaveBeenCalledWith(0.9);
    });

    it('should reset zoom on Ctrl+0', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('0', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.resetCanvasScale).toHaveBeenCalled();
    });

    it('should zoom to fit on Ctrl+1', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('1', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.zoomToFit).toHaveBeenCalled();
    });
  });

  describe('Mode Shortcuts', () => {
    it('should toggle edit mode on E key', () => {
      mockCanvasState.mode = 'edit';
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('e');
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.setMode).toHaveBeenCalledWith('view');
    });

    it('should toggle to edit mode when in view mode', () => {
      mockCanvasState.mode = 'view';
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('e');
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.setMode).toHaveBeenCalledWith('edit');
    });

    it('should toggle canvas lock on Shift+L', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('l', { shiftKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.toggleCanvasLock).toHaveBeenCalled();
    });
  });

  describe('View Shortcuts', () => {
    it('should toggle grid on Ctrl+\'', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('\'', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.toggleGrid).toHaveBeenCalled();
    });

    it('should toggle snap to grid on Ctrl+;', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent(';', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.toggleSnapToGrid).toHaveBeenCalled();
    });
  });

  describe('Group/Ungroup Shortcuts', () => {
    it('should group selection on Ctrl+G when 2+ widgets selected', () => {
      mockCanvasState.selection = {
        selectedIds: new Set(['widget-1', 'widget-2']),
        primaryId: 'widget-1',
      };

      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('g', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.groupSelectedWidgets).toHaveBeenCalled();
    });

    it('should not group when less than 2 widgets selected', () => {
      mockCanvasState.selection = {
        selectedIds: new Set(['widget-1']),
        primaryId: 'widget-1',
      };

      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('g', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.groupSelectedWidgets).not.toHaveBeenCalled();
    });

    it('should ungroup selection on Ctrl+Shift+G', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('g', { ctrlKey: true, shiftKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.ungroupSelectedWidgets).toHaveBeenCalled();
    });
  });

  describe('Lock/Unlock Shortcuts', () => {
    it('should lock selection on Ctrl+L', () => {
      mockExtendedState.isCanvasLocked = vi.fn(() => false);
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('l', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.lockSelectedWidgets).toHaveBeenCalled();
    });

    it('should not lock when canvas is locked', () => {
      mockExtendedState.isCanvasLocked = vi.fn(() => true);
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('l', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.lockSelectedWidgets).not.toHaveBeenCalled();
    });

    it('should unlock selection on Ctrl+Shift+L', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('l', { ctrlKey: true, shiftKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.unlockSelectedWidgets).toHaveBeenCalled();
    });
  });

  describe('Z-index Shortcuts', () => {
    beforeEach(() => {
      mockCanvasState.selection = {
        selectedIds: new Set(['widget-1']),
        primaryId: 'widget-1',
      };
    });

    it('should bring to front on Ctrl+]', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent(']', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.bringToFront).toHaveBeenCalledWith('widget-1');
    });

    it('should send to back on Ctrl+[', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('[', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.sendToBack).toHaveBeenCalledWith('widget-1');
    });

    it('should bring forward on Ctrl+Shift+]', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent(']', { ctrlKey: true, shiftKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.bringForward).toHaveBeenCalledWith('widget-1');
    });

    it('should send backward on Ctrl+Shift+[', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent('[', { ctrlKey: true, shiftKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.sendBackward).toHaveBeenCalledWith('widget-1');
    });

    it('should not change z-index when canvas is locked', () => {
      mockExtendedState.isCanvasLocked = vi.fn(() => true);
      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent(']', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.bringToFront).not.toHaveBeenCalled();
    });

    it('should not change z-index when no primary selection', () => {
      mockCanvasState.selection = {
        selectedIds: new Set(),
        primaryId: null,
      };

      renderHook(() => useCanvasKeyboardShortcuts());

      const event = createKeyboardEvent(']', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(event);
      });

      expect(mockFunctions.bringToFront).not.toHaveBeenCalled();
    });
  });

  describe('Conflict Handling', () => {
    describe('Input element focus', () => {
      it('should not trigger shortcuts when input is focused', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const input = document.createElement('input');
        document.body.appendChild(input);

        const event = createKeyboardEvent('z', { ctrlKey: true, target: input });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.undoCommand).not.toHaveBeenCalled();

        document.body.removeChild(input);
      });

      it('should not trigger shortcuts when textarea is focused', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const textarea = document.createElement('textarea');
        document.body.appendChild(textarea);

        const event = createKeyboardEvent('a', { ctrlKey: true, target: textarea });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.selectAll).not.toHaveBeenCalled();

        document.body.removeChild(textarea);
      });

      it('should not trigger shortcuts when select is focused', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const select = document.createElement('select');
        document.body.appendChild(select);

        const event = createKeyboardEvent('Escape', { target: select });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.deselectAll).not.toHaveBeenCalled();

        document.body.removeChild(select);
      });

      it('should not trigger shortcuts when contentEditable is focused', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const div = document.createElement('div');
        div.contentEditable = 'true';
        document.body.appendChild(div);

        const event = createKeyboardEvent('Delete', { target: div });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.deleteSelectedWidgets).not.toHaveBeenCalled();

        document.body.removeChild(div);
      });
    });

    describe('Disabled state', () => {
      it('should not trigger shortcuts when disabled', () => {
        renderHook(() => useCanvasKeyboardShortcuts({ enabled: false }));

        const event = createKeyboardEvent('z', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.undoCommand).not.toHaveBeenCalled();
      });

      it('should trigger shortcuts when enabled', () => {
        renderHook(() => useCanvasKeyboardShortcuts({ enabled: true }));

        const event = createKeyboardEvent('z', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.canUndoCommand).toHaveBeenCalled();
      });
    });

    describe('Modifier key combinations', () => {
      it('should not trigger Ctrl+Z when only Z is pressed', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('z');
        act(() => {
          document.dispatchEvent(event);
        });

        expect(mockFunctions.undoCommand).not.toHaveBeenCalled();
      });

      it('should not trigger plain key when Ctrl is pressed', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('e', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        // E without ctrl toggles mode, but Ctrl+E should not
        expect(mockFunctions.setMode).not.toHaveBeenCalled();
      });

      it('should distinguish between Ctrl+G and Ctrl+Shift+G', () => {
        mockCanvasState.selection = {
          selectedIds: new Set(['widget-1', 'widget-2']),
          primaryId: 'widget-1',
        };

        renderHook(() => useCanvasKeyboardShortcuts());

        // Ctrl+G groups
        const groupEvent = createKeyboardEvent('g', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(groupEvent);
        });
        expect(mockFunctions.groupSelectedWidgets).toHaveBeenCalled();
        expect(mockFunctions.ungroupSelectedWidgets).not.toHaveBeenCalled();

        vi.clearAllMocks();

        // Ctrl+Shift+G ungroups
        const ungroupEvent = createKeyboardEvent('g', { ctrlKey: true, shiftKey: true });
        act(() => {
          document.dispatchEvent(ungroupEvent);
        });
        expect(mockFunctions.ungroupSelectedWidgets).toHaveBeenCalled();
        expect(mockFunctions.groupSelectedWidgets).not.toHaveBeenCalled();
      });
    });

    describe('Event prevention', () => {
      it('should prevent default on matched shortcuts', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('z', { ctrlKey: true });
        const preventDefaultSpy = vi.spyOn(event, 'preventDefault');
        const stopPropagationSpy = vi.spyOn(event, 'stopPropagation');

        act(() => {
          document.dispatchEvent(event);
        });

        expect(preventDefaultSpy).toHaveBeenCalled();
        expect(stopPropagationSpy).toHaveBeenCalled();
      });

      it('should not prevent default on unmatched keys', () => {
        renderHook(() => useCanvasKeyboardShortcuts());

        const event = createKeyboardEvent('x', { ctrlKey: true });
        const preventDefaultSpy = vi.spyOn(event, 'preventDefault');

        act(() => {
          document.dispatchEvent(event);
        });

        expect(preventDefaultSpy).not.toHaveBeenCalled();
      });
    });

    describe('Shortcut callback', () => {
      it('should call onShortcutTriggered callback', () => {
        const onShortcutTriggered = vi.fn();
        renderHook(() => useCanvasKeyboardShortcuts({ onShortcutTriggered }));

        const event = createKeyboardEvent('z', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(onShortcutTriggered).toHaveBeenCalled();
        expect(onShortcutTriggered).toHaveBeenCalledWith(
          expect.objectContaining({
            key: 'z',
            ctrl: true,
            category: 'edit',
            description: 'Undo',
          })
        );
      });

      it('should not call callback for unmatched shortcuts', () => {
        const onShortcutTriggered = vi.fn();
        renderHook(() => useCanvasKeyboardShortcuts({ onShortcutTriggered }));

        const event = createKeyboardEvent('x', { ctrlKey: true });
        act(() => {
          document.dispatchEvent(event);
        });

        expect(onShortcutTriggered).not.toHaveBeenCalled();
      });
    });

    describe('Custom target element', () => {
      it('should attach to custom target element', () => {
        const customElement = document.createElement('div');
        document.body.appendChild(customElement);

        const targetRef = { current: customElement };
        const addEventListenerSpy = vi.spyOn(customElement, 'addEventListener');

        renderHook(() => useCanvasKeyboardShortcuts({ targetRef }));

        expect(addEventListenerSpy).toHaveBeenCalledWith('keydown', expect.any(Function));

        document.body.removeChild(customElement);
      });
    });
  });

  describe('Case Insensitivity', () => {
    it('should handle uppercase and lowercase keys', () => {
      renderHook(() => useCanvasKeyboardShortcuts());

      // Test with uppercase
      const upperEvent = createKeyboardEvent('Z', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(upperEvent);
      });
      expect(mockFunctions.undoCommand).toHaveBeenCalled();

      vi.clearAllMocks();

      // Test with lowercase
      const lowerEvent = createKeyboardEvent('z', { ctrlKey: true });
      act(() => {
        document.dispatchEvent(lowerEvent);
      });
      expect(mockFunctions.undoCommand).toHaveBeenCalled();
    });
  });
});

describe('formatShortcut', () => {
  // Save original navigator
  const originalNavigator = global.navigator;

  afterEach(() => {
    // Restore original navigator
    Object.defineProperty(global, 'navigator', {
      value: originalNavigator,
      writable: true,
      configurable: true,
    });
  });

  describe('Windows/Linux formatting', () => {
    beforeEach(() => {
      // Mock Windows platform
      Object.defineProperty(global, 'navigator', {
        value: { platform: 'Win32' },
        writable: true,
        configurable: true,
      });
    });

    it('should format Ctrl+Z correctly', () => {
      const shortcut: KeyboardShortcut = {
        key: 'z',
        ctrl: true,
        description: 'Undo',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(shortcut)).toBe('Ctrl+Z');
    });

    it('should format Ctrl+Shift+Z correctly', () => {
      const shortcut: KeyboardShortcut = {
        key: 'z',
        ctrl: true,
        shift: true,
        description: 'Redo',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(shortcut)).toBe('Ctrl+Shift+Z');
    });

    it('should format Ctrl+Alt+A correctly', () => {
      const shortcut: KeyboardShortcut = {
        key: 'a',
        ctrl: true,
        alt: true,
        description: 'Test',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(shortcut)).toBe('Ctrl+Alt+A');
    });

    it('should format special keys correctly', () => {
      const deleteShortcut: KeyboardShortcut = {
        key: 'Delete',
        description: 'Delete',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(deleteShortcut)).toBe('Del');
    });

    it('should format arrow keys correctly', () => {
      const upShortcut: KeyboardShortcut = {
        key: 'ArrowUp',
        description: 'Up',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(upShortcut)).toBe('↑');
    });
  });

  describe('Mac formatting', () => {
    beforeEach(() => {
      // Mock Mac platform
      Object.defineProperty(global, 'navigator', {
        value: { platform: 'MacIntel' },
        writable: true,
        configurable: true,
      });
    });

    it('should format Cmd+Z correctly on Mac', () => {
      const shortcut: KeyboardShortcut = {
        key: 'z',
        ctrl: true,
        description: 'Undo',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(shortcut)).toBe('⌘Z');
    });

    it('should format Cmd+Shift+Z correctly on Mac', () => {
      const shortcut: KeyboardShortcut = {
        key: 'z',
        ctrl: true,
        shift: true,
        description: 'Redo',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(shortcut)).toBe('⌘⇧Z');
    });

    it('should format Cmd+Option+A correctly on Mac', () => {
      const shortcut: KeyboardShortcut = {
        key: 'a',
        ctrl: true,
        alt: true,
        description: 'Test',
        category: 'edit',
        action: () => {},
      };

      expect(formatShortcut(shortcut)).toBe('⌘⌥A');
    });
  });
});

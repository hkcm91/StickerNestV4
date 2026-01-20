/**
 * StickerNest v2 - Unified History Store
 *
 * Consolidates all undo/redo functionality into a single, comprehensive system.
 * This store combines the best aspects of:
 * - Command-based undo/redo (granular operations)
 * - Snapshot-based history (full state capture)
 * - Automatic change tracking (middleware-based)
 *
 * Features:
 * - Tracks ALL changes: canvas, widgets, entities, stickers, appearance
 * - Command merging for rapid sequential operations
 * - Batch/transaction support for grouped operations
 * - Event emission for UI updates
 * - History timeline navigation
 */

import { create } from 'zustand';
import { devtools, subscribeWithSelector } from 'zustand/middleware';
import type { Command } from '../canvas/history/Command';
import { generateCommandId } from '../canvas/history/Command';
import type {
  HistoryEntry,
  HistoryState,
  CommandCategory,
  TrackedStoreType,
  HistoryListener,
  HistoryUnsubscribe,
  TrackingConfig,
  DEFAULT_TRACKING_CONFIG,
} from './types';

// ==================
// Constants
// ==================

const MAX_HISTORY_SIZE = 100;
const MERGE_WINDOW_MS = 500;

// ==================
// Store Actions Interface
// ==================

export interface UnifiedHistoryActions {
  // === Core Operations ===

  /** Record a command that has already been executed */
  record: (
    command: Command,
    options?: {
      category?: CommandCategory;
      affectedIds?: string[];
      affectedStores?: TrackedStoreType[];
      icon?: string;
      description?: string;
    }
  ) => void;

  /** Execute a command and record it */
  execute: (
    command: Command,
    options?: {
      category?: CommandCategory;
      affectedIds?: string[];
      affectedStores?: TrackedStoreType[];
      icon?: string;
      description?: string;
    }
  ) => void;

  /** Undo the last operation */
  undo: () => boolean;

  /** Redo the last undone operation */
  redo: () => boolean;

  /** Undo multiple operations */
  undoMultiple: (count: number) => void;

  /** Redo multiple operations */
  redoMultiple: (count: number) => void;

  /** Jump to a specific point in history */
  jumpToIndex: (index: number) => void;

  // === Batch Operations ===

  /** Start a batch operation (groups commands) */
  startBatch: (name: string) => void;

  /** End batch and create single command */
  endBatch: () => void;

  /** Cancel batch without creating command */
  cancelBatch: () => void;

  /** Execute operations within a batch */
  withBatch: <T>(name: string, fn: () => T) => T;

  // === Query Operations ===

  /** Check if undo is available */
  canUndo: () => boolean;

  /** Check if redo is available */
  canRedo: () => boolean;

  /** Get undo stack length */
  getUndoCount: () => number;

  /** Get redo stack length */
  getRedoCount: () => number;

  /** Get name of next undo action */
  getUndoName: () => string | null;

  /** Get redo command name */
  getRedoName: () => string | null;

  /** Get full undo history for timeline display */
  getHistory: () => HistoryEntry[];

  /** Get recent history entries */
  getRecentHistory: (count?: number) => HistoryEntry[];

  // === Management ===

  /** Clear all history */
  clear: () => void;

  /** Clear redo stack only */
  clearRedo: () => void;

  /** Add event listener */
  addListener: (id: string, listener: HistoryListener) => void;

  /** Remove event listener */
  removeListener: (id: string) => void;

  /** Reset to initial state */
  reset: () => void;

  /** Pause tracking (for bulk operations) */
  pauseTracking: () => void;

  /** Resume tracking */
  resumeTracking: () => void;

  /** Check if tracking is paused */
  isTrackingPaused: () => boolean;
}

// ==================
// Initial State
// ==================

interface InternalState extends HistoryState {
  listeners: Map<string, HistoryListener>;
  trackingPaused: boolean;
}

const initialState: InternalState = {
  undoStack: [],
  redoStack: [],
  currentIndex: -1,
  isOperating: false,
  isBatching: false,
  batchName: '',
  batchCommands: [],
  listeners: new Map(),
  trackingPaused: false,
};

// ==================
// Helper Functions
// ==================

function createHistoryEntry(
  command: Command,
  options: {
    category?: CommandCategory;
    affectedIds?: string[];
    affectedStores?: TrackedStoreType[];
    icon?: string;
    description?: string;
  } = {}
): HistoryEntry {
  return {
    id: command.id,
    command,
    category: options.category || 'canvas:property',
    description: options.description || command.name,
    timestamp: command.timestamp,
    affectedIds: options.affectedIds || [],
    affectedStores: options.affectedStores || ['canvas'],
    icon: options.icon,
  };
}

function createBatchCommand(commands: Command[], name: string): Command {
  const id = generateCommandId('batch');
  const timestamp = Date.now();

  return {
    id,
    name,
    timestamp,

    execute() {
      commands.forEach(cmd => cmd.execute());
    },

    undo() {
      [...commands].reverse().forEach(cmd => cmd.undo());
    },

    merge: undefined,
  };
}

// ==================
// Store Creation
// ==================

export const useUnifiedHistoryStore = create<InternalState & UnifiedHistoryActions>()(
  devtools(
    subscribeWithSelector((set, get) => ({
      ...initialState,

      // === Core Operations ===

      record: (command, options = {}) => {
        const state = get();

        // Skip if tracking is paused
        if (state.trackingPaused) return;

        // If in batch mode, accumulate commands
        if (state.isBatching) {
          set((s) => ({
            batchCommands: [...s.batchCommands, command],
          }), false, 'record/batch');
          return;
        }

        // Prevent recursive operations
        if (state.isOperating) return;

        const entry = createHistoryEntry(command, options);
        let undoStack = [...state.undoStack];
        const lastEntry = undoStack[undoStack.length - 1];

        // Try to merge with last command
        if (lastEntry && command.merge) {
          const timeDiff = command.timestamp - lastEntry.timestamp;
          if (timeDiff < MERGE_WINDOW_MS) {
            const merged = command.merge(lastEntry.command);
            if (merged) {
              const mergedEntry = createHistoryEntry(merged, {
                ...options,
                description: options.description || merged.name,
              });
              undoStack[undoStack.length - 1] = mergedEntry;
              set({
                undoStack,
                redoStack: [],
                currentIndex: undoStack.length - 1,
              }, false, 'record/merged');

              // Notify listeners
              state.listeners.forEach(listener => listener('record', mergedEntry));
              return;
            }
          }
        }

        // Add as new entry
        undoStack.push(entry);

        // Trim history if too long
        if (undoStack.length > MAX_HISTORY_SIZE) {
          undoStack = undoStack.slice(-MAX_HISTORY_SIZE);
        }

        set({
          undoStack,
          redoStack: [],
          currentIndex: undoStack.length - 1,
        }, false, 'record/new');

        // Notify listeners
        state.listeners.forEach(listener => listener('record', entry));
      },

      execute: (command, options = {}) => {
        const state = get();

        if (state.trackingPaused) {
          command.execute();
          return;
        }

        if (state.isBatching) {
          command.execute();
          set((s) => ({
            batchCommands: [...s.batchCommands, command],
          }), false, 'execute/batch');
          return;
        }

        if (state.isOperating) return;

        set({ isOperating: true }, false, 'execute/start');
        command.execute();
        set({ isOperating: false }, false, 'execute/done');

        get().record(command, options);
      },

      undo: () => {
        const state = get();
        if (state.undoStack.length === 0 || state.isOperating) {
          return false;
        }

        set({ isOperating: true }, false, 'undo/start');

        const undoStack = [...state.undoStack];
        const redoStack = [...state.redoStack];

        const entry = undoStack.pop()!;
        entry.command.undo();
        redoStack.push(entry);

        // Notify listeners
        state.listeners.forEach(listener => listener('undo', entry));

        set({
          undoStack,
          redoStack,
          currentIndex: undoStack.length - 1,
          isOperating: false,
        }, false, 'undo/complete');

        return true;
      },

      redo: () => {
        const state = get();
        if (state.redoStack.length === 0 || state.isOperating) {
          return false;
        }

        set({ isOperating: true }, false, 'redo/start');

        const undoStack = [...state.undoStack];
        const redoStack = [...state.redoStack];

        const entry = redoStack.pop()!;
        entry.command.execute();
        undoStack.push(entry);

        // Notify listeners
        state.listeners.forEach(listener => listener('redo', entry));

        set({
          undoStack,
          redoStack,
          currentIndex: undoStack.length - 1,
          isOperating: false,
        }, false, 'redo/complete');

        return true;
      },

      undoMultiple: (count) => {
        for (let i = 0; i < count && get().canUndo(); i++) {
          get().undo();
        }
      },

      redoMultiple: (count) => {
        for (let i = 0; i < count && get().canRedo(); i++) {
          get().redo();
        }
      },

      jumpToIndex: (targetIndex) => {
        const state = get();
        const currentIndex = state.undoStack.length - 1;

        if (targetIndex < -1 || targetIndex > currentIndex + state.redoStack.length) {
          return;
        }

        if (targetIndex < currentIndex) {
          // Need to undo
          const undoCount = currentIndex - targetIndex;
          get().undoMultiple(undoCount);
        } else if (targetIndex > currentIndex) {
          // Need to redo
          const redoCount = targetIndex - currentIndex;
          get().redoMultiple(redoCount);
        }
      },

      // === Batch Operations ===

      startBatch: (name) => {
        if (get().isBatching) {
          console.warn('[UnifiedHistory] Already in batch mode');
          return;
        }
        set({
          isBatching: true,
          batchCommands: [],
          batchName: name,
        }, false, 'startBatch');
      },

      endBatch: () => {
        const state = get();
        if (!state.isBatching) return;

        const { batchCommands, batchName } = state;

        // Reset batch state first
        set({
          isBatching: false,
          batchCommands: [],
          batchName: '',
        }, false, 'endBatch/reset');

        // Create and record batch command if there were any commands
        if (batchCommands.length > 0) {
          const batchCommand = createBatchCommand(batchCommands, batchName);
          get().record(batchCommand, {
            category: 'batch',
            description: batchName,
            affectedIds: batchCommands.flatMap(cmd => {
              const data = (cmd as any)._data;
              return data?.widgetId ? [data.widgetId] : [];
            }),
          });
        }
      },

      cancelBatch: () => {
        const state = get();
        if (!state.isBatching) return;

        // Undo all commands in the batch in reverse order
        [...state.batchCommands].reverse().forEach(cmd => cmd.undo());

        set({
          isBatching: false,
          batchCommands: [],
          batchName: '',
        }, false, 'cancelBatch');
      },

      withBatch: (name, fn) => {
        get().startBatch(name);
        try {
          const result = fn();
          get().endBatch();
          return result;
        } catch (error) {
          get().cancelBatch();
          throw error;
        }
      },

      // === Query Operations ===

      canUndo: () => {
        const state = get();
        return state.undoStack.length > 0 && !state.isOperating;
      },

      canRedo: () => {
        const state = get();
        return state.redoStack.length > 0 && !state.isOperating;
      },

      getUndoCount: () => get().undoStack.length,

      getRedoCount: () => get().redoStack.length,

      getUndoName: () => {
        const { undoStack } = get();
        if (undoStack.length === 0) return null;
        return undoStack[undoStack.length - 1].description;
      },

      getRedoName: () => {
        const { redoStack } = get();
        if (redoStack.length === 0) return null;
        return redoStack[redoStack.length - 1].description;
      },

      getHistory: () => {
        const { undoStack, redoStack } = get();
        // Return all entries: past (reversed) + future
        return [...undoStack, ...[...redoStack].reverse()];
      },

      getRecentHistory: (count = 10) => {
        const { undoStack } = get();
        return undoStack.slice(-count).reverse();
      },

      // === Management ===

      clear: () => {
        set({
          undoStack: [],
          redoStack: [],
          currentIndex: -1,
        }, false, 'clear');
      },

      clearRedo: () => {
        set({ redoStack: [] }, false, 'clearRedo');
      },

      addListener: (id, listener) => {
        set((state) => {
          const listeners = new Map(state.listeners);
          listeners.set(id, listener);
          return { listeners };
        }, false, 'addListener');
      },

      removeListener: (id) => {
        set((state) => {
          const listeners = new Map(state.listeners);
          listeners.delete(id);
          return { listeners };
        }, false, 'removeListener');
      },

      reset: () => {
        set({
          ...initialState,
          listeners: new Map(),
        }, false, 'reset');
      },

      pauseTracking: () => {
        set({ trackingPaused: true }, false, 'pauseTracking');
      },

      resumeTracking: () => {
        set({ trackingPaused: false }, false, 'resumeTracking');
      },

      isTrackingPaused: () => get().trackingPaused,
    })),
    {
      name: 'UnifiedHistoryStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ==================
// Selector Hooks
// ==================

/** Get undo availability */
export const useCanUndo = () => useUnifiedHistoryStore((state) => state.undoStack.length > 0 && !state.isOperating);

/** Get redo availability */
export const useCanRedo = () => useUnifiedHistoryStore((state) => state.redoStack.length > 0 && !state.isOperating);

/** Get undo command name */
export const useUndoName = () => useUnifiedHistoryStore((state) => {
  const { undoStack } = state;
  return undoStack.length > 0 ? undoStack[undoStack.length - 1].description : null;
});

/** Get redo command name */
export const useRedoName = () => useUnifiedHistoryStore((state) => {
  const { redoStack } = state;
  return redoStack.length > 0 ? redoStack[redoStack.length - 1].description : null;
});

/** Get undo/redo counts */
export const useHistoryCounts = () => useUnifiedHistoryStore((state) => ({
  undoCount: state.undoStack.length,
  redoCount: state.redoStack.length,
}));

/** Get history entries for timeline display */
export const useHistoryEntries = () => useUnifiedHistoryStore((state) => state.undoStack);

/** Get current history index */
export const useHistoryIndex = () => useUnifiedHistoryStore((state) => state.currentIndex);

/** Get undo/redo actions */
export const useHistoryActions = () => useUnifiedHistoryStore((state) => ({
  undo: state.undo,
  redo: state.redo,
  execute: state.execute,
  record: state.record,
  startBatch: state.startBatch,
  endBatch: state.endBatch,
  cancelBatch: state.cancelBatch,
  withBatch: state.withBatch,
  clear: state.clear,
  jumpToIndex: state.jumpToIndex,
}));

/** Check if currently in batch mode */
export const useIsBatching = () => useUnifiedHistoryStore((state) => state.isBatching);

/** Check if currently executing operation */
export const useIsOperating = () => useUnifiedHistoryStore((state) => state.isOperating);

export default useUnifiedHistoryStore;

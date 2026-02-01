/**
 * Widget Lab Hooks
 * Export all hooks for easy imports
 */

// Core handlers
export { useWidgetLabHandlers } from './useWidgetLabHandlers';

// Pipeline planning
export { usePipelinePlan } from './usePipelinePlan';

// Undo/Redo System
export { useUndoRedo } from './useUndoRedo';
export type {
  UndoRedoState,
  UseUndoRedoOptions,
  UseUndoRedoReturn,
} from './useUndoRedo';

export { useDraftHistory } from './useDraftHistory';
export type {
  DraftHistoryEntry,
  DraftSnapshot,
  UseDraftHistoryOptions,
  UseDraftHistoryReturn,
} from './useDraftHistory';

// Lab V2 History
export { useLabHistory, useHistoryKeyboardShortcuts } from './useLabHistory';
export type {
  UseLabHistoryReturn,
  UseLabHistoryOptions,
  HistoryEntry,
} from './useLabHistory';

// Clipboard (Copy/Paste)
export { useClipboard, createClipboardKeyboardHandler } from './useClipboard';
export type {
  ClipboardEntry,
  UseClipboardOptions,
  UseClipboardReturn,
  ClipboardKeyboardOptions,
} from './useClipboard';

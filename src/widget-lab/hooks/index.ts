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

// System Status
export { useSystemStatus } from './useSystemStatus';
export type {
  SystemStatusState,
  UseSystemStatusOptions,
} from './useSystemStatus';

// Connection Management
export { useConnectionManagement } from './useConnectionManagement';
export type {
  ConnectionContextMenuState,
  UseConnectionManagementOptions,
  UseConnectionManagementReturn,
} from './useConnectionManagement';

// Demo Pipeline
export { useDemoPipeline } from './useDemoPipeline';
export type {
  PipelineBuildOptions,
  PipelineBuildResult,
  UseDemoPipelineOptions,
  UseDemoPipelineReturn,
} from './useDemoPipeline';

// Pipeline Library
export { usePipelineLibrary } from './usePipelineLibrary';
export type {
  UsePipelineLibraryOptions,
  UsePipelineLibraryReturn,
} from './usePipelineLibrary';

// Activity Store (Node Graph Aliveness)
export {
  useActivityStore,
  useTriggerPortRipple,
  useSendDataPacket,
} from './useActivityStore';
export type {
  PortActivity,
  DataPacket,
} from './useActivityStore';

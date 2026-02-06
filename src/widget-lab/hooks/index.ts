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

// Widget Lab V2 Extracted Hooks
export { useWidgetLabState } from './useWidgetLabState';
export type {
  UseWidgetLabStateOptions,
  UseWidgetLabStateReturn,
} from './useWidgetLabState';

export { usePipelineManagement } from './usePipelineManagement';
export type {
  PipelineBuildOptions as PipelineManagementBuildOptions,
  PipelineBuildResult as PipelineManagementBuildResult,
  UsePipelineManagementOptions,
  UsePipelineManagementReturn,
} from './usePipelineManagement';

export { usePlannedNodes } from './usePlannedNodes';
export type {
  UsePlannedNodesOptions,
  UsePlannedNodesReturn,
} from './usePlannedNodes';

export { useAIEngagement } from './useAIEngagement';
export type {
  UseAIEngagementOptions,
  UseAIEngagementReturn,
} from './useAIEngagement';

export { useWidgetLabTimeline } from './useWidgetLabTimeline';
export type {
  UseWidgetLabTimelineOptions,
  UseWidgetLabTimelineReturn,
} from './useWidgetLabTimeline';

export { useWidgetLabEffects } from './useWidgetLabEffects';
export type {
  SystemStatusState as WidgetLabSystemStatusState,
  UseWidgetLabEffectsOptions,
  UseWidgetLabEffectsReturn,
} from './useWidgetLabEffects';

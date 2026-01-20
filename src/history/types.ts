/**
 * StickerNest v2 - History System Types
 * Comprehensive type definitions for the unified undo/redo system.
 */

import type { Command } from '../canvas/history/Command';

// ==================
// Command Categories
// ==================

/** Categories of trackable operations */
export type CommandCategory =
  | 'canvas:move'
  | 'canvas:resize'
  | 'canvas:rotate'
  | 'canvas:create'
  | 'canvas:delete'
  | 'canvas:property'
  | 'canvas:layer'
  | 'canvas:group'
  | 'widget:state'
  | 'widget:content'
  | 'widget:text'
  | 'entity:transform'
  | 'entity:create'
  | 'entity:delete'
  | 'entity:property'
  | 'sticker:create'
  | 'sticker:delete'
  | 'sticker:transform'
  | 'appearance:change'
  | 'batch';

/** Store types that can be tracked */
export type TrackedStoreType =
  | 'canvas'
  | 'canvasEntity'
  | 'sticker'
  | 'widgetState'
  | 'appearance'
  | 'extended';

// ==================
// Enhanced Command
// ==================

/** Extended command with additional metadata */
export interface EnhancedCommand extends Command {
  /** Category of the operation */
  category: CommandCategory;
  /** IDs of affected items */
  affectedIds: string[];
  /** Which stores this command affects */
  affectedStores: TrackedStoreType[];
  /** Optional icon for UI display */
  icon?: string;
  /** Whether this command can be merged with others */
  mergeable?: boolean;
}

// ==================
// State Delta
// ==================

/** Represents a change to state */
export interface StateDelta {
  /** Type of delta storage */
  type: 'patch' | 'snapshot';
  /** State before the change */
  before: Record<string, unknown>;
  /** State after the change */
  after: Record<string, unknown>;
  /** Path within the state tree (for nested changes) */
  path?: string[];
}

// ==================
// History Entry
// ==================

/** Single history entry with full context */
export interface HistoryEntry {
  /** Unique ID for this entry */
  id: string;
  /** The command that was executed */
  command: Command;
  /** Category of the operation */
  category: CommandCategory;
  /** Human-readable description */
  description: string;
  /** When this was recorded */
  timestamp: number;
  /** IDs of affected items */
  affectedIds: string[];
  /** Which stores were affected */
  affectedStores: TrackedStoreType[];
  /** Icon for UI display */
  icon?: string;
}

// ==================
// History State
// ==================

/** Current history state */
export interface HistoryState {
  /** Past entries that can be undone (most recent last) */
  undoStack: HistoryEntry[];
  /** Future entries that can be redone (most recent last) */
  redoStack: HistoryEntry[];
  /** Current history index (for timeline view) */
  currentIndex: number;
  /** Whether an operation is in progress */
  isOperating: boolean;
  /** Whether we're in a batch/transaction */
  isBatching: boolean;
  /** Current batch name */
  batchName: string;
  /** Commands accumulated in current batch */
  batchCommands: Command[];
}

// ==================
// History Events
// ==================

/** Events emitted by the history system */
export type HistoryEventType =
  | 'history:recorded'
  | 'history:undo'
  | 'history:redo'
  | 'history:batch-start'
  | 'history:batch-end'
  | 'history:cleared'
  | 'history:jumped';

/** Payload for history events */
export interface HistoryEventPayload {
  type: HistoryEventType;
  entry?: HistoryEntry;
  entries?: HistoryEntry[];
  batchName?: string;
  targetIndex?: number;
}

// ==================
// Tracking Configuration
// ==================

/** Configuration for what to track */
export interface TrackingConfig {
  /** Maximum history size */
  maxHistorySize: number;
  /** Time window for command merging (ms) */
  mergeWindowMs: number;
  /** Debounce time for snapshot-based tracking (ms) */
  debounceMs: number;
  /** Whether to track canvas operations */
  trackCanvas: boolean;
  /** Whether to track widget state */
  trackWidgetState: boolean;
  /** Whether to track entities */
  trackEntities: boolean;
  /** Whether to track stickers */
  trackStickers: boolean;
  /** Whether to track appearance changes */
  trackAppearance: boolean;
}

/** Default tracking configuration */
export const DEFAULT_TRACKING_CONFIG: TrackingConfig = {
  maxHistorySize: 100,
  mergeWindowMs: 500,
  debounceMs: 150,
  trackCanvas: true,
  trackWidgetState: true,
  trackEntities: true,
  trackStickers: true,
  trackAppearance: true,
};

// ==================
// Widget State Command Data
// ==================

/** Data for widget state change commands */
export interface WidgetStateCommandData {
  widgetId: string;
  beforeState: Record<string, unknown>;
  afterState: Record<string, unknown>;
  changedKeys: string[];
}

// ==================
// Entity Command Data
// ==================

/** Data for entity change commands */
export interface EntityCommandData {
  entityId: string;
  entityType: string;
  beforeData: Record<string, unknown>;
  afterData: Record<string, unknown>;
}

// ==================
// Batch Command Data
// ==================

/** Data for batch commands */
export interface BatchCommandData {
  name: string;
  commands: Command[];
  affectedIds: string[];
}

// ==================
// Utility Types
// ==================

/** Function signature for undo/redo listeners */
export type HistoryListener = (
  action: 'undo' | 'redo' | 'record',
  entry: HistoryEntry
) => void;

/** Function to unsubscribe from history events */
export type HistoryUnsubscribe = () => void;

export default HistoryState;

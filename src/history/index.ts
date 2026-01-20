/**
 * StickerNest v2 - History System
 *
 * Comprehensive undo/redo system that tracks all changes:
 * - Canvas operations (move, resize, rotate, create, delete)
 * - Widget state changes (text editing, property modifications)
 * - Entity changes (text entities, shapes, images)
 * - Sticker operations
 * - Appearance changes
 *
 * Usage:
 * ```typescript
 * import {
 *   useUnifiedHistoryStore,
 *   startChangeTracking,
 *   useHistoryActions,
 * } from '@/history';
 *
 * // In your app initialization:
 * startChangeTracking();
 *
 * // In components:
 * const { undo, redo, canUndo, canRedo } = useHistoryActions();
 * ```
 */

// Core store
export {
  useUnifiedHistoryStore,
  useCanUndo,
  useCanRedo,
  useUndoName,
  useRedoName,
  useHistoryCounts,
  useHistoryEntries,
  useHistoryIndex,
  useHistoryActions,
  useIsBatching,
  useIsOperating,
} from './useUnifiedHistoryStore';

// Types
export type {
  CommandCategory,
  TrackedStoreType,
  EnhancedCommand,
  StateDelta,
  HistoryEntry,
  HistoryState,
  HistoryEventType,
  HistoryEventPayload,
  TrackingConfig,
  WidgetStateCommandData,
  EntityCommandData,
  BatchCommandData,
  HistoryListener,
  HistoryUnsubscribe,
} from './types';

export { DEFAULT_TRACKING_CONFIG } from './types';

// Commands
export {
  createWidgetStateCommand,
  createTextContentCommand,
  createWidgetPropertyChangeCommand,
  detectWidgetStateChanges,
} from './commands/WidgetStateCommand';

export {
  createEntityUpdateCommand,
  createEntityTransformCommand,
  createEntityCreateCommand,
  createEntityDeleteCommand,
  createEntityTextCommand,
  createEntityStyleCommand,
  createMultiEntityUpdateCommand,
  detectEntityChanges,
} from './commands/EntityCommand';

// Change tracking
export {
  startChangeTracking,
  stopChangeTracking,
  isTrackingActive,
  flushPendingChanges,
} from './middleware/trackChanges';

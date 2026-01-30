/**
 * StickerNest v5 - Real-time Collaboration Module
 *
 * Provides infrastructure for multi-user collaborative editing.
 *
 * ## Features
 *
 * - **Presence System**: Track who's viewing/editing a canvas
 * - **Real-time Cursors**: Display other users' cursor positions
 * - **Collaborative Editing**: Sync widget changes across clients
 * - **Conflict Resolution**: Handle concurrent edits gracefully
 *
 * ## Usage
 *
 * ```tsx
 * import {
 *   CollaborationProvider,
 *   useCollaboration,
 *   usePresence,
 *   useCursors,
 *   useCollaborativeEdit,
 * } from '@/platform/collaboration';
 *
 * // Wrap your canvas
 * function App() {
 *   return (
 *     <CollaborationProvider
 *       canvasId="canvas-123"
 *       user={{ id: 'user-1', username: 'alice' }}
 *     >
 *       <Canvas />
 *     </CollaborationProvider>
 *   );
 * }
 *
 * // Use in components
 * function Canvas() {
 *   const { participants, cursors, isConnected } = useCollaboration();
 *   const { updateCursor, cursorList } = useCursors();
 *   const { updateWidget, undo, redo } = useCollaborativeEdit();
 *
 *   // Handle mouse move
 *   const handleMouseMove = (e) => {
 *     updateCursor({ x: e.clientX, y: e.clientY, timestamp: Date.now() });
 *   };
 *
 *   // Render remote cursors
 *   return (
 *     <div onMouseMove={handleMouseMove}>
 *       {cursorList.map(cursor => (
 *         <RemoteCursor key={cursor.participantId} cursor={cursor} />
 *       ))}
 *     </div>
 *   );
 * }
 * ```
 *
 * ## Architecture
 *
 * The collaboration module consists of three main services:
 *
 * 1. **PresenceService**: Manages participant presence in sessions
 * 2. **CursorService**: Handles cursor position synchronization
 * 3. **SyncService**: Manages operation synchronization with conflict resolution
 *
 * All services use Supabase Realtime for WebSocket transport.
 *
 * @module platform/collaboration
 * @version 5.0.0
 */

// ============================================================================
// Types
// ============================================================================

export type {
  // Session types
  SessionId,
  ParticipantId,
  CollaborationSession,
  SessionConfig,
  SessionState,

  // Participant types
  Participant,
  ParticipantUser,
  ParticipantRole,
  ParticipantConnectionState,
  DeviceInfo,

  // Presence types
  PresenceState,
  PresenceStatus,

  // Cursor types
  CursorPosition,
  CursorWithTrail,
  CursorRenderHint,

  // Selection types
  Selection,
  SelectionBounds,
  Viewport,

  // Edit operation types
  EditOperationType,
  EditOperation,
  EditOperationPayload,
  VectorClock,
  WidgetCreatePayload,
  WidgetUpdatePayload,
  WidgetDeletePayload,
  WidgetMovePayload,
  WidgetResizePayload,
  WidgetStatePayload,
  WidgetLockPayload,
  CanvasUpdatePayload,
  LayerReorderPayload,
  BatchPayload,

  // Conflict types
  Conflict,
  ConflictType,
  ConflictResolution,
  ConflictResolutionStrategy,

  // Undo/Redo types
  UndoEntry,
  UndoRedoState,

  // Event types
  CollaborationEventType,
  CollaborationEvent,
  CollaborationEventHandler,

  // Message types
  CollaborationMessageType,
  CollaborationMessage,

  // Service interfaces
  IPresenceService,
  ICursorService,
  ISyncService,

  // Configuration
  CollaborationConfig,

  // Context types
  CollaborationContextValue,
} from './types';

export {
  // Constants
  DEFAULT_SESSION_CONFIG,
  DEFAULT_PRESENCE_STATE,
  DEFAULT_COLLABORATION_CONFIG,
  COLLABORATOR_COLORS,

  // Utility functions
  getParticipantColor,
  generateOperationId,
  generateSessionId,
  compareVectorClocks,
  mergeVectorClocks,
  incrementVectorClock,
} from './types';

// ============================================================================
// Services
// ============================================================================

export {
  PresenceService,
  getPresenceService,
  resetPresenceService,
  PRESENCE_ERROR_CODES,
} from './PresenceService';

export {
  CursorService,
  getCursorService,
  resetCursorService,
} from './CursorService';

export {
  SyncService,
  getSyncService,
  resetSyncService,
  SYNC_ERROR_CODES,
} from './SyncService';

// ============================================================================
// React Components & Hooks
// ============================================================================

export {
  // Provider
  CollaborationProvider,
  CollaborationContext,

  // Hooks
  useCollaboration,
  usePresence,
  useCursors,
  useCollaborativeEdit,
  useParticipant,
  useWidgetEditors,
  useIsWidgetLocked,
} from './CollaborationProvider';

export type { CollaborationProviderProps } from './CollaborationProvider';

// ============================================================================
// Convenience Initializer
// ============================================================================

import { PresenceService, getPresenceService, resetPresenceService } from './PresenceService';
import { CursorService, getCursorService, resetCursorService } from './CursorService';
import { SyncService, getSyncService, resetSyncService } from './SyncService';
import type { CollaborationConfig } from './types';

/**
 * Collaboration services bundle
 */
export interface CollaborationServices {
  presence: PresenceService;
  cursor: CursorService;
  sync: SyncService;
}

/**
 * Initialize all collaboration services
 *
 * @param config - Optional configuration
 * @returns Bundle of all collaboration services
 */
export function initializeCollaborationServices(
  config?: Partial<CollaborationConfig>
): CollaborationServices {
  const presence = getPresenceService(config);
  const cursor = getCursorService(presence, config);
  const sync = getSyncService(presence, config);

  return {
    presence,
    cursor,
    sync,
  };
}

/**
 * Reset all collaboration services (for testing)
 */
export function resetCollaborationServices(): void {
  resetPresenceService();
  resetCursorService();
  resetSyncService();
}

/**
 * StickerNest v5 - Real-time Collaboration Types
 *
 * Core type definitions for the collaboration infrastructure.
 * Supports multi-user canvas editing with presence, cursors,
 * and conflict-free replicated data types (CRDT).
 *
 * Phase 7 of V5 Roadmap
 *
 * @module platform/collaboration/types
 * @version 5.0.0
 */

import type { PlatformResult, PlatformError, PlatformUser } from '../types';

// ============================================================================
// Session & Participant Types
// ============================================================================

/**
 * Unique identifier for a collaboration session
 */
export type SessionId = string;

/**
 * Unique identifier for a participant
 */
export type ParticipantId = string;

/**
 * Participant role in a collaboration session
 */
export type ParticipantRole = 'owner' | 'editor' | 'commenter' | 'viewer';

/**
 * Participant connection state
 */
export type ParticipantConnectionState =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'disconnected';

/**
 * A collaboration session for a canvas
 */
export interface CollaborationSession {
  /** Unique session identifier */
  id: SessionId;
  /** Canvas ID this session is for */
  canvasId: string;
  /** Session owner's user ID */
  ownerId: string;
  /** When the session was created */
  createdAt: string;
  /** Last activity timestamp */
  lastActivityAt: string;
  /** Session configuration */
  config: SessionConfig;
  /** Active participants */
  participants: Map<ParticipantId, Participant>;
  /** Session state */
  state: SessionState;
}

/**
 * Session configuration options
 */
export interface SessionConfig {
  /** Maximum number of participants (0 = unlimited) */
  maxParticipants: number;
  /** Allow anonymous viewers */
  allowAnonymous: boolean;
  /** Default role for new participants */
  defaultRole: ParticipantRole;
  /** Enable voice/video (future) */
  enableAV: boolean;
  /** Enable chat */
  enableChat: boolean;
  /** Show cursor trails */
  showCursorTrails: boolean;
  /** Cursor trail length in ms */
  cursorTrailLength: number;
  /** Sync viewport across participants */
  syncViewport: boolean;
  /** Idle timeout in minutes (0 = disabled) */
  idleTimeout: number;
  /** Require authentication */
  requireAuth: boolean;
}

/**
 * Default session configuration
 */
export const DEFAULT_SESSION_CONFIG: SessionConfig = {
  maxParticipants: 50,
  allowAnonymous: false,
  defaultRole: 'viewer',
  enableAV: false,
  enableChat: true,
  showCursorTrails: true,
  cursorTrailLength: 500,
  syncViewport: false,
  idleTimeout: 30,
  requireAuth: true,
};

/**
 * Session state
 */
export type SessionState = 'active' | 'paused' | 'ended';

/**
 * A participant in a collaboration session
 */
export interface Participant {
  /** Unique participant identifier */
  id: ParticipantId;
  /** User information (null for anonymous) */
  user: ParticipantUser | null;
  /** Role in the session */
  role: ParticipantRole;
  /** Assigned color for presence indicators */
  color: string;
  /** Connection state */
  connectionState: ParticipantConnectionState;
  /** When participant joined */
  joinedAt: string;
  /** Last activity timestamp */
  lastActivityAt: string;
  /** Last heartbeat received */
  lastHeartbeatAt: string;
  /** Current presence state */
  presence: PresenceState;
  /** Device information */
  device: DeviceInfo;
  /** Is this the local participant */
  isLocal: boolean;
}

/**
 * Minimal user information for participants
 */
export interface ParticipantUser {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
}

/**
 * Device information for a participant
 */
export interface DeviceInfo {
  type: 'desktop' | 'tablet' | 'mobile' | 'unknown';
  browser?: string;
  os?: string;
  screenWidth?: number;
  screenHeight?: number;
}

// ============================================================================
// Presence Types
// ============================================================================

/**
 * User presence state within a session
 */
export interface PresenceState {
  /** Current status */
  status: PresenceStatus;
  /** Custom status message */
  statusMessage?: string;
  /** Current cursor position (null if not on canvas) */
  cursor: CursorPosition | null;
  /** Current selection */
  selection: Selection | null;
  /** Current viewport */
  viewport: Viewport | null;
  /** Active tool being used */
  activeTool?: string;
  /** Widget being edited (if any) */
  editingWidgetId?: string;
  /** Is user typing/editing text */
  isTyping: boolean;
  /** Is user in a call (future) */
  inCall: boolean;
}

/**
 * Presence status values
 */
export type PresenceStatus =
  | 'active'      // Actively using the canvas
  | 'idle'        // Present but inactive
  | 'away'        // Stepped away
  | 'busy'        // Do not disturb
  | 'offline';    // Disconnected

/**
 * Default presence state for new participants
 */
export const DEFAULT_PRESENCE_STATE: PresenceState = {
  status: 'active',
  cursor: null,
  selection: null,
  viewport: null,
  isTyping: false,
  inCall: false,
};

// ============================================================================
// Cursor Types
// ============================================================================

/**
 * Cursor position on the canvas
 */
export interface CursorPosition {
  /** X coordinate in canvas space */
  x: number;
  /** Y coordinate in canvas space */
  y: number;
  /** Timestamp of this position */
  timestamp: number;
}

/**
 * Cursor with trail history for smooth rendering
 */
export interface CursorWithTrail {
  /** Current position */
  current: CursorPosition;
  /** Trail of recent positions */
  trail: CursorPosition[];
}

/**
 * Cursor rendering hints
 */
export interface CursorRenderHint {
  /** Participant ID */
  participantId: ParticipantId;
  /** Display name to show */
  displayName: string;
  /** Cursor color */
  color: string;
  /** Position */
  position: CursorPosition;
  /** Trail positions */
  trail?: CursorPosition[];
  /** Is actively moving */
  isMoving: boolean;
  /** Tool icon to show (optional) */
  toolIcon?: string;
}

// ============================================================================
// Selection Types
// ============================================================================

/**
 * User's current selection on the canvas
 */
export interface Selection {
  /** Selected widget IDs */
  widgetIds: string[];
  /** Selection bounding box (in canvas coordinates) */
  bounds?: SelectionBounds;
  /** Selection timestamp */
  timestamp: number;
}

/**
 * Bounding box for a selection
 */
export interface SelectionBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Viewport state
 */
export interface Viewport {
  /** Center X position */
  x: number;
  /** Center Y position */
  y: number;
  /** Zoom level (1.0 = 100%) */
  zoom: number;
  /** Viewport width */
  width: number;
  /** Viewport height */
  height: number;
}

// ============================================================================
// Edit Operation Types (for CRDT sync)
// ============================================================================

/**
 * Types of edit operations
 */
export type EditOperationType =
  | 'widget:create'
  | 'widget:update'
  | 'widget:delete'
  | 'widget:move'
  | 'widget:resize'
  | 'widget:state'
  | 'widget:lock'
  | 'widget:unlock'
  | 'canvas:update'
  | 'layer:reorder'
  | 'batch';

/**
 * An edit operation that can be synchronized
 */
export interface EditOperation {
  /** Unique operation ID (UUID) */
  id: string;
  /** Operation type */
  type: EditOperationType;
  /** Target entity ID (widget ID, canvas ID, etc.) */
  targetId: string;
  /** Participant who made the change */
  participantId: ParticipantId;
  /** Vector clock for ordering */
  vectorClock: VectorClock;
  /** Operation-specific payload */
  payload: EditOperationPayload;
  /** Client timestamp */
  clientTimestamp: number;
  /** Server timestamp (set by server) */
  serverTimestamp?: number;
  /** Parent operation ID (for undo/redo chains) */
  parentId?: string;
  /** Is this operation undoable */
  undoable: boolean;
}

/**
 * Vector clock for causal ordering of operations
 */
export type VectorClock = Record<ParticipantId, number>;

/**
 * Payload types for different operations
 */
export type EditOperationPayload =
  | WidgetCreatePayload
  | WidgetUpdatePayload
  | WidgetDeletePayload
  | WidgetMovePayload
  | WidgetResizePayload
  | WidgetStatePayload
  | WidgetLockPayload
  | CanvasUpdatePayload
  | LayerReorderPayload
  | BatchPayload;

/**
 * Payload for widget creation
 */
export interface WidgetCreatePayload {
  type: 'widget:create';
  widget: {
    id: string;
    widgetDefId: string;
    position: { x: number; y: number };
    width: number;
    height: number;
    zIndex: number;
    rotation?: number;
    state?: Record<string, unknown>;
    isLocked?: boolean;
    isVisible?: boolean;
  };
}

/**
 * Payload for widget updates
 */
export interface WidgetUpdatePayload {
  type: 'widget:update';
  widgetId: string;
  changes: Record<string, unknown>;
  previousValues?: Record<string, unknown>;
}

/**
 * Payload for widget deletion
 */
export interface WidgetDeletePayload {
  type: 'widget:delete';
  widgetId: string;
  /** Snapshot for undo */
  snapshot?: Record<string, unknown>;
}

/**
 * Payload for widget movement
 */
export interface WidgetMovePayload {
  type: 'widget:move';
  widgetId: string;
  position: { x: number; y: number };
  previousPosition?: { x: number; y: number };
}

/**
 * Payload for widget resize
 */
export interface WidgetResizePayload {
  type: 'widget:resize';
  widgetId: string;
  dimensions: { width: number; height: number };
  previousDimensions?: { width: number; height: number };
}

/**
 * Payload for widget state changes
 */
export interface WidgetStatePayload {
  type: 'widget:state';
  widgetId: string;
  state: Record<string, unknown>;
  previousState?: Record<string, unknown>;
  /** Whether to merge with existing state */
  partial: boolean;
}

/**
 * Payload for widget lock/unlock
 */
export interface WidgetLockPayload {
  type: 'widget:lock' | 'widget:unlock';
  widgetId: string;
  lockedBy?: ParticipantId;
}

/**
 * Payload for canvas updates
 */
export interface CanvasUpdatePayload {
  type: 'canvas:update';
  changes: {
    name?: string;
    description?: string;
    background?: string;
    settings?: Record<string, unknown>;
  };
  previousValues?: Record<string, unknown>;
}

/**
 * Payload for layer reordering
 */
export interface LayerReorderPayload {
  type: 'layer:reorder';
  /** Widget IDs in new z-order */
  order: string[];
  previousOrder?: string[];
}

/**
 * Payload for batch operations
 */
export interface BatchPayload {
  type: 'batch';
  operations: EditOperation[];
}

// ============================================================================
// Conflict Resolution Types
// ============================================================================

/**
 * Conflict resolution strategies
 */
export type ConflictResolutionStrategy =
  | 'last-write-wins'     // Most recent operation wins
  | 'first-write-wins'    // First operation wins
  | 'merge'               // Attempt to merge changes
  | 'manual'              // Require user intervention
  | 'server-authority';   // Server decides

/**
 * A detected conflict between operations
 */
export interface Conflict {
  /** Unique conflict ID */
  id: string;
  /** Conflicting operations */
  operations: EditOperation[];
  /** Affected target ID */
  targetId: string;
  /** Conflict type */
  type: ConflictType;
  /** When conflict was detected */
  detectedAt: string;
  /** Resolution (if resolved) */
  resolution?: ConflictResolution;
}

/**
 * Types of conflicts
 */
export type ConflictType =
  | 'concurrent-edit'     // Same property edited
  | 'delete-update'       // One deleted, one updated
  | 'move-resize'         // Concurrent move and resize
  | 'state-divergence';   // Widget state diverged

/**
 * Conflict resolution result
 */
export interface ConflictResolution {
  /** Strategy used */
  strategy: ConflictResolutionStrategy;
  /** Winning operation ID */
  winningOperationId?: string;
  /** Merged result (if merge strategy) */
  mergedResult?: Record<string, unknown>;
  /** When resolved */
  resolvedAt: string;
  /** Who resolved (if manual) */
  resolvedBy?: ParticipantId;
}

// ============================================================================
// Undo/Redo Types
// ============================================================================

/**
 * An entry in the undo/redo stack
 */
export interface UndoEntry {
  /** Operation that can be undone */
  operation: EditOperation;
  /** Inverse operation to apply for undo */
  inverseOperation: EditOperation;
  /** Group ID for batch undo */
  groupId?: string;
}

/**
 * Undo/Redo stack state
 */
export interface UndoRedoState {
  /** Stack of undoable operations */
  undoStack: UndoEntry[];
  /** Stack of redoable operations */
  redoStack: UndoEntry[];
  /** Maximum stack size */
  maxSize: number;
}

// ============================================================================
// Event Types
// ============================================================================

/**
 * Collaboration event types
 */
export type CollaborationEventType =
  // Session events
  | 'session:created'
  | 'session:joined'
  | 'session:left'
  | 'session:ended'
  | 'session:config-changed'
  // Participant events
  | 'participant:joined'
  | 'participant:left'
  | 'participant:updated'
  | 'participant:kicked'
  | 'participant:role-changed'
  // Presence events
  | 'presence:updated'
  | 'presence:cursor-moved'
  | 'presence:selection-changed'
  | 'presence:viewport-changed'
  // Edit events
  | 'edit:operation-received'
  | 'edit:operation-applied'
  | 'edit:operation-rejected'
  | 'edit:conflict-detected'
  | 'edit:conflict-resolved'
  // Connection events
  | 'connection:connected'
  | 'connection:disconnected'
  | 'connection:reconnecting'
  | 'connection:error';

/**
 * Collaboration event
 */
export interface CollaborationEvent {
  type: CollaborationEventType;
  sessionId: SessionId;
  timestamp: number;
  payload: unknown;
}

/**
 * Collaboration event handler
 */
export type CollaborationEventHandler = (event: CollaborationEvent) => void;

// ============================================================================
// Message Types (WebSocket Protocol)
// ============================================================================

/**
 * WebSocket message types for collaboration
 */
export type CollaborationMessageType =
  // Auth
  | 'auth'
  | 'auth:success'
  | 'auth:error'
  // Session
  | 'session:join'
  | 'session:leave'
  | 'session:state'
  | 'session:config'
  // Presence
  | 'presence:update'
  | 'presence:cursor'
  | 'presence:selection'
  | 'presence:viewport'
  | 'presence:sync'
  // Operations
  | 'op:broadcast'
  | 'op:ack'
  | 'op:reject'
  | 'op:sync'
  // System
  | 'heartbeat'
  | 'error';

/**
 * Base collaboration message
 */
export interface CollaborationMessage {
  type: CollaborationMessageType;
  id: string;
  sessionId: SessionId;
  participantId: ParticipantId;
  timestamp: number;
  payload?: unknown;
}

// ============================================================================
// Service Interfaces
// ============================================================================

/**
 * Configuration for collaboration services
 */
export interface CollaborationConfig {
  /** Supabase project URL */
  supabaseUrl?: string;
  /** Supabase anon key */
  supabaseAnonKey?: string;
  /** Custom WebSocket URL (if not using Supabase) */
  wsUrl?: string;
  /** Cursor update throttle in ms (default: ~16ms for 60fps) */
  cursorThrottleMs: number;
  /** Presence update interval in ms */
  presenceIntervalMs: number;
  /** Heartbeat interval in ms */
  heartbeatIntervalMs: number;
  /** Reconnection attempts */
  maxReconnectAttempts: number;
  /** Reconnection delay in ms */
  reconnectDelayMs: number;
  /** Conflict resolution strategy */
  conflictStrategy: ConflictResolutionStrategy;
  /** Enable offline support */
  enableOfflineSupport: boolean;
  /** Operation history size for undo/redo */
  undoHistorySize: number;
}

/**
 * Default collaboration configuration
 */
export const DEFAULT_COLLABORATION_CONFIG: CollaborationConfig = {
  cursorThrottleMs: 16,          // ~60fps
  presenceIntervalMs: 2000,      // Every 2 seconds
  heartbeatIntervalMs: 30000,    // Every 30 seconds
  maxReconnectAttempts: 10,
  reconnectDelayMs: 1000,
  conflictStrategy: 'last-write-wins',
  enableOfflineSupport: true,
  undoHistorySize: 100,
};

/**
 * Presence service interface
 */
export interface IPresenceService {
  // Session management
  joinSession(canvasId: string, user: ParticipantUser): Promise<PlatformResult<Participant>>;
  leaveSession(): Promise<PlatformResult<void>>;
  getSession(): CollaborationSession | null;
  getParticipants(): Participant[];
  getParticipant(id: ParticipantId): Participant | undefined;

  // Presence updates
  updatePresence(presence: Partial<PresenceState>): void;
  setStatus(status: PresenceStatus): void;

  // Heartbeat
  startHeartbeat(): void;
  stopHeartbeat(): void;

  // Events
  onParticipantJoined(callback: (participant: Participant) => void): () => void;
  onParticipantLeft(callback: (participantId: ParticipantId) => void): () => void;
  onPresenceUpdated(callback: (participantId: ParticipantId, presence: PresenceState) => void): () => void;

  // Lifecycle
  dispose(): void;
}

/**
 * Cursor service interface
 */
export interface ICursorService {
  // Cursor broadcasting
  updateCursor(position: CursorPosition): void;
  hideCursor(): void;

  // Cursor receiving
  getCursors(): Map<ParticipantId, CursorRenderHint>;
  getCursor(participantId: ParticipantId): CursorRenderHint | undefined;

  // Events
  onCursorMoved(callback: (participantId: ParticipantId, cursor: CursorRenderHint) => void): () => void;
  onCursorHidden(callback: (participantId: ParticipantId) => void): () => void;

  // Configuration
  setThrottleMs(ms: number): void;
  setTrailEnabled(enabled: boolean): void;
  setTrailLength(ms: number): void;

  // Lifecycle
  dispose(): void;
}

/**
 * Sync service interface
 */
export interface ISyncService {
  // Operation broadcasting
  broadcastOperation(operation: Omit<EditOperation, 'id' | 'vectorClock' | 'serverTimestamp'>): Promise<PlatformResult<EditOperation>>;
  broadcastBatch(operations: Array<Omit<EditOperation, 'id' | 'vectorClock' | 'serverTimestamp'>>): Promise<PlatformResult<EditOperation[]>>;

  // Operation receiving
  onOperationReceived(callback: (operation: EditOperation) => void): () => void;
  onOperationApplied(callback: (operation: EditOperation) => void): () => void;

  // Conflict handling
  onConflictDetected(callback: (conflict: Conflict) => void): () => void;
  resolveConflict(conflictId: string, resolution: ConflictResolution): Promise<PlatformResult<void>>;

  // Undo/Redo
  undo(): Promise<PlatformResult<EditOperation | null>>;
  redo(): Promise<PlatformResult<EditOperation | null>>;
  canUndo(): boolean;
  canRedo(): boolean;
  getUndoStack(): UndoEntry[];
  getRedoStack(): UndoEntry[];

  // State synchronization
  requestFullSync(): Promise<PlatformResult<void>>;
  getVectorClock(): VectorClock;

  // Lifecycle
  dispose(): void;
}

// ============================================================================
// React Context Types
// ============================================================================

/**
 * Collaboration context value
 */
export interface CollaborationContextValue {
  // State
  session: CollaborationSession | null;
  localParticipant: Participant | null;
  participants: Participant[];
  cursors: Map<ParticipantId, CursorRenderHint>;
  isConnected: boolean;
  isConnecting: boolean;
  connectionError: PlatformError | null;

  // Actions
  joinSession: (canvasId: string) => Promise<void>;
  leaveSession: () => Promise<void>;
  updatePresence: (presence: Partial<PresenceState>) => void;
  updateCursor: (position: CursorPosition | null) => void;
  updateSelection: (selection: Selection | null) => void;
  broadcastOperation: (operation: Omit<EditOperation, 'id' | 'vectorClock' | 'serverTimestamp'>) => Promise<void>;

  // Undo/Redo
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  canUndo: boolean;
  canRedo: boolean;
}

// ============================================================================
// Utility Types
// ============================================================================

/**
 * Predefined collaborator colors
 */
export const COLLABORATOR_COLORS = [
  '#FF6B6B', // Red
  '#4ECDC4', // Teal
  '#45B7D1', // Blue
  '#96CEB4', // Green
  '#FFEAA7', // Yellow
  '#DDA0DD', // Plum
  '#98D8C8', // Mint
  '#F7DC6F', // Gold
  '#BB8FCE', // Purple
  '#85C1E9', // Sky
  '#F8B500', // Amber
  '#00CED1', // Dark Cyan
  '#FF69B4', // Hot Pink
  '#32CD32', // Lime Green
  '#FF7F50', // Coral
] as const;

/**
 * Get a color for a participant based on index
 */
export function getParticipantColor(index: number): string {
  return COLLABORATOR_COLORS[index % COLLABORATOR_COLORS.length];
}

/**
 * Generate a unique operation ID
 */
export function generateOperationId(): string {
  return `op_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Generate a unique session ID
 */
export function generateSessionId(): string {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * Compare two vector clocks
 * Returns: -1 if a < b, 1 if a > b, 0 if concurrent
 */
export function compareVectorClocks(a: VectorClock, b: VectorClock): -1 | 0 | 1 {
  let aLessThanB = false;
  let bLessThanA = false;

  // Get unique keys from both clocks
  const allKeys = Array.from(new Set([...Object.keys(a), ...Object.keys(b)]));

  for (let i = 0; i < allKeys.length; i++) {
    const key = allKeys[i];
    const aVal = a[key] || 0;
    const bVal = b[key] || 0;

    if (aVal < bVal) aLessThanB = true;
    if (bVal < aVal) bLessThanA = true;
  }

  if (aLessThanB && !bLessThanA) return -1;
  if (bLessThanA && !aLessThanB) return 1;
  return 0; // Concurrent
}

/**
 * Merge two vector clocks
 */
export function mergeVectorClocks(a: VectorClock, b: VectorClock): VectorClock {
  const result: VectorClock = { ...a };
  for (const [key, value] of Object.entries(b)) {
    result[key] = Math.max(result[key] || 0, value);
  }
  return result;
}

/**
 * Increment a vector clock for a participant
 */
export function incrementVectorClock(
  clock: VectorClock,
  participantId: ParticipantId
): VectorClock {
  return {
    ...clock,
    [participantId]: (clock[participantId] || 0) + 1,
  };
}

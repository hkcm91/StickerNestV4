/**
 * StickerNest v5 - Sync Service
 *
 * Manages state synchronization for collaborative editing.
 * Implements vector clock-based ordering, conflict detection and resolution,
 * operation broadcasting, and coordinated undo/redo.
 *
 * Uses a simplified CRDT-like approach with Last-Write-Wins (LWW) as the
 * default conflict resolution strategy.
 *
 * @module platform/collaboration/SyncService
 * @version 5.0.0
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabaseClient, isLocalDevMode } from '../../services/supabaseClient';
import type { PlatformResult, PlatformError } from '../types';
import type {
  ParticipantId,
  EditOperation,
  EditOperationType,
  EditOperationPayload,
  VectorClock,
  Conflict,
  ConflictType,
  ConflictResolution,
  ConflictResolutionStrategy,
  UndoEntry,
  UndoRedoState,
  ISyncService,
  CollaborationConfig,
} from './types';
import {
  generateOperationId,
  compareVectorClocks,
  mergeVectorClocks,
  incrementVectorClock,
} from './types';
import { getPresenceService, PresenceService } from './PresenceService';

// ============================================================================
// Constants
// ============================================================================

const LOG_PREFIX = '[SyncService]';

/**
 * Error codes specific to sync operations
 */
export const SYNC_ERROR_CODES = {
  NOT_CONNECTED: 'SYNC_NOT_CONNECTED',
  OPERATION_REJECTED: 'SYNC_OPERATION_REJECTED',
  CONFLICT_UNRESOLVED: 'SYNC_CONFLICT_UNRESOLVED',
  INVALID_OPERATION: 'SYNC_INVALID_OPERATION',
  UNDO_FAILED: 'SYNC_UNDO_FAILED',
  REDO_FAILED: 'SYNC_REDO_FAILED',
} as const;

/** Default undo history size */
const DEFAULT_UNDO_HISTORY_SIZE = 100;

/** Operation buffer timeout for batching */
const OPERATION_BUFFER_MS = 50;

// ============================================================================
// Helpers
// ============================================================================

/**
 * Create a platform error
 */
function createError(code: string, message: string, recoverable = true): PlatformError {
  return { code, message, recoverable };
}

/**
 * Deep clone an object
 */
function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Check if two operations conflict
 */
function doOperationsConflict(op1: EditOperation, op2: EditOperation): boolean {
  // Same target
  if (op1.targetId !== op2.targetId) return false;

  // Check for conflicting operation types
  const conflictingTypes: Array<[EditOperationType, EditOperationType]> = [
    ['widget:update', 'widget:update'],
    ['widget:update', 'widget:delete'],
    ['widget:delete', 'widget:update'],
    ['widget:move', 'widget:move'],
    ['widget:move', 'widget:resize'],
    ['widget:resize', 'widget:move'],
    ['widget:resize', 'widget:resize'],
    ['widget:state', 'widget:state'],
    ['canvas:update', 'canvas:update'],
    ['layer:reorder', 'layer:reorder'],
  ];

  return conflictingTypes.some(
    ([t1, t2]) =>
      (op1.type === t1 && op2.type === t2) ||
      (op1.type === t2 && op2.type === t1)
  );
}

/**
 * Determine conflict type
 */
function determineConflictType(op1: EditOperation, op2: EditOperation): ConflictType {
  if (op1.type === 'widget:delete' || op2.type === 'widget:delete') {
    return 'delete-update';
  }

  if (
    (op1.type === 'widget:move' && op2.type === 'widget:resize') ||
    (op1.type === 'widget:resize' && op2.type === 'widget:move')
  ) {
    return 'move-resize';
  }

  if (op1.type === 'widget:state' && op2.type === 'widget:state') {
    return 'state-divergence';
  }

  return 'concurrent-edit';
}

// ============================================================================
// SyncService Class
// ============================================================================

/**
 * Sync service implementation
 *
 * Manages operation synchronization with conflict detection and resolution.
 */
export class SyncService implements ISyncService {
  private presenceService: PresenceService;
  private channel: RealtimeChannel | null = null;
  private canvasId: string | null = null;

  // Vector clock for causal ordering
  private vectorClock: VectorClock = {};

  // Conflict resolution
  private conflictStrategy: ConflictResolutionStrategy;
  private pendingConflicts: Map<string, Conflict> = new Map();

  // Operation history for conflict detection
  private recentOperations: EditOperation[] = [];
  private maxRecentOperations = 100;

  // Undo/Redo state
  private undoRedoState: UndoRedoState;

  // Operation buffering for batching
  private operationBuffer: EditOperation[] = [];
  private bufferTimeout: ReturnType<typeof setTimeout> | null = null;

  // Event listeners
  private operationReceivedCallbacks: Set<(operation: EditOperation) => void> = new Set();
  private operationAppliedCallbacks: Set<(operation: EditOperation) => void> = new Set();
  private conflictDetectedCallbacks: Set<(conflict: Conflict) => void> = new Set();

  constructor(
    presenceService?: PresenceService,
    config?: Partial<CollaborationConfig>
  ) {
    this.presenceService = presenceService || getPresenceService();
    this.conflictStrategy = config?.conflictStrategy ?? 'last-write-wins';

    this.undoRedoState = {
      undoStack: [],
      redoStack: [],
      maxSize: config?.undoHistorySize ?? DEFAULT_UNDO_HISTORY_SIZE,
    };
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  /**
   * Initialize sync service for a canvas
   */
  async initialize(canvasId: string): Promise<void> {
    if (this.canvasId === canvasId) return;

    // Cleanup previous channel
    await this.cleanup();

    this.canvasId = canvasId;

    // Reset state
    this.vectorClock = {};
    this.recentOperations = [];
    this.pendingConflicts.clear();
    this.undoRedoState = {
      undoStack: [],
      redoStack: [],
      maxSize: this.undoRedoState.maxSize,
    };

    // In local dev mode, don't connect to Supabase
    if (isLocalDevMode || !supabaseClient) {
      console.log(`${LOG_PREFIX} Local dev mode - sync disabled`);
      return;
    }

    // Subscribe to operations channel
    const channelName = `operations:${canvasId}`;

    this.channel = supabaseClient.channel(channelName);

    this.channel
      .on('broadcast', { event: 'op:broadcast' }, (payload: { payload: EditOperation }) => {
        this.handleRemoteOperation(payload);
      })
      .on('broadcast', { event: 'op:batch' }, (payload: { payload: { operations: EditOperation[]; groupId: string } }) => {
        this.handleRemoteBatch(payload);
      })
      .on('broadcast', { event: 'op:sync-request' }, (payload: { payload: { participantId: ParticipantId; vectorClock: VectorClock; timestamp: number } }) => {
        this.handleSyncRequest(payload);
      })
      .on('broadcast', { event: 'op:sync-response' }, (payload: { payload: { targetParticipantId: ParticipantId; operations: EditOperation[]; vectorClock: VectorClock } }) => {
        this.handleSyncResponse(payload);
      });

    await this.channel.subscribe();

    console.log(`${LOG_PREFIX} Initialized for canvas ${canvasId}`);
  }

  // ============================================================================
  // Operation Broadcasting
  // ============================================================================

  /**
   * Broadcast a single operation
   */
  async broadcastOperation(
    operation: Omit<EditOperation, 'id' | 'vectorClock' | 'serverTimestamp'>
  ): Promise<PlatformResult<EditOperation>> {
    const localParticipant = this.presenceService.getLocalParticipant();
    if (!localParticipant) {
      return {
        success: false,
        error: createError(
          SYNC_ERROR_CODES.NOT_CONNECTED,
          'Not connected to a collaboration session'
        ),
      };
    }

    // Increment vector clock for local participant
    this.vectorClock = incrementVectorClock(this.vectorClock, localParticipant.id);

    // Create full operation
    const fullOperation: EditOperation = {
      ...operation,
      id: generateOperationId(),
      vectorClock: { ...this.vectorClock },
      participantId: localParticipant.id,
    };

    // Check for conflicts with recent operations
    const conflict = this.detectConflict(fullOperation);
    if (conflict) {
      this.pendingConflicts.set(conflict.id, conflict);
      this.conflictDetectedCallbacks.forEach((cb) => cb(conflict));

      // Apply conflict resolution strategy
      const resolution = this.resolveConflictAutomatically(conflict);
      if (resolution) {
        conflict.resolution = resolution;

        // If our operation lost, reject it
        if (resolution.winningOperationId !== fullOperation.id) {
          return {
            success: false,
            error: createError(
              SYNC_ERROR_CODES.OPERATION_REJECTED,
              'Operation rejected due to conflict resolution'
            ),
          };
        }
      }
    }

    // Add to recent operations
    this.addToRecentOperations(fullOperation);

    // Add to undo stack if undoable
    if (fullOperation.undoable) {
      this.addToUndoStack(fullOperation);
    }

    // Broadcast to other participants
    if (this.channel) {
      this.channel.send({
        type: 'broadcast',
        event: 'op:broadcast',
        payload: fullOperation,
      });
    }

    // Notify local listeners that operation was applied
    this.operationAppliedCallbacks.forEach((cb) => cb(fullOperation));

    return { success: true, data: fullOperation };
  }

  /**
   * Broadcast multiple operations as a batch
   */
  async broadcastBatch(
    operations: Array<Omit<EditOperation, 'id' | 'vectorClock' | 'serverTimestamp'>>
  ): Promise<PlatformResult<EditOperation[]>> {
    const localParticipant = this.presenceService.getLocalParticipant();
    if (!localParticipant) {
      return {
        success: false,
        error: createError(
          SYNC_ERROR_CODES.NOT_CONNECTED,
          'Not connected to a collaboration session'
        ),
      };
    }

    const fullOperations: EditOperation[] = [];
    const groupId = generateOperationId();

    for (const operation of operations) {
      // Increment vector clock
      this.vectorClock = incrementVectorClock(this.vectorClock, localParticipant.id);

      const fullOperation: EditOperation = {
        ...operation,
        id: generateOperationId(),
        vectorClock: { ...this.vectorClock },
        participantId: localParticipant.id,
      };

      fullOperations.push(fullOperation);
      this.addToRecentOperations(fullOperation);
    }

    // Add batch to undo stack as a group
    if (fullOperations.length > 0 && fullOperations[0].undoable) {
      this.addBatchToUndoStack(fullOperations, groupId);
    }

    // Broadcast batch
    if (this.channel) {
      this.channel.send({
        type: 'broadcast',
        event: 'op:batch',
        payload: {
          operations: fullOperations,
          groupId,
        },
      });
    }

    // Notify listeners
    fullOperations.forEach((op) => {
      this.operationAppliedCallbacks.forEach((cb) => cb(op));
    });

    return { success: true, data: fullOperations };
  }

  // ============================================================================
  // Remote Operation Handling
  // ============================================================================

  /**
   * Handle incoming remote operation
   */
  private handleRemoteOperation(payload: { payload: EditOperation }): void {
    const operation = payload.payload;

    // Don't process our own operations
    const localParticipant = this.presenceService.getLocalParticipant();
    if (operation.participantId === localParticipant?.id) return;

    // Merge vector clocks
    this.vectorClock = mergeVectorClocks(this.vectorClock, operation.vectorClock);

    // Check for conflicts
    const conflict = this.detectConflict(operation);
    if (conflict) {
      this.pendingConflicts.set(conflict.id, conflict);
      this.conflictDetectedCallbacks.forEach((cb) => cb(conflict));

      // Apply automatic resolution
      const resolution = this.resolveConflictAutomatically(conflict);
      if (resolution) {
        conflict.resolution = resolution;

        // If remote operation lost, don't apply it
        if (resolution.winningOperationId !== operation.id) {
          console.log(`${LOG_PREFIX} Remote operation rejected due to conflict:`, operation.id);
          return;
        }
      }
    }

    // Add to recent operations
    this.addToRecentOperations(operation);

    // Notify listeners
    this.operationReceivedCallbacks.forEach((cb) => cb(operation));

    console.log(`${LOG_PREFIX} Received operation:`, operation.type, operation.targetId);
  }

  /**
   * Handle incoming batch of operations
   */
  private handleRemoteBatch(payload: {
    payload: { operations: EditOperation[]; groupId: string };
  }): void {
    const { operations, groupId } = payload.payload;

    for (const operation of operations) {
      // Don't process our own operations
      const localParticipant = this.presenceService.getLocalParticipant();
      if (operation.participantId === localParticipant?.id) continue;

      // Merge vector clocks
      this.vectorClock = mergeVectorClocks(this.vectorClock, operation.vectorClock);

      // Add to recent operations
      this.addToRecentOperations(operation);

      // Notify listeners
      this.operationReceivedCallbacks.forEach((cb) => cb(operation));
    }

    console.log(`${LOG_PREFIX} Received batch of ${operations.length} operations`);
  }

  /**
   * Add operation to recent operations list
   */
  private addToRecentOperations(operation: EditOperation): void {
    this.recentOperations.push(operation);

    // Trim to max size
    while (this.recentOperations.length > this.maxRecentOperations) {
      this.recentOperations.shift();
    }
  }

  // ============================================================================
  // Conflict Detection and Resolution
  // ============================================================================

  /**
   * Detect if an operation conflicts with recent operations
   */
  private detectConflict(operation: EditOperation): Conflict | null {
    // Find potentially conflicting operations
    const conflictingOps = this.recentOperations.filter((recentOp) => {
      // Skip if same operation
      if (recentOp.id === operation.id) return false;

      // Skip if same participant
      if (recentOp.participantId === operation.participantId) return false;

      // Check if operations are concurrent (neither happened-before the other)
      const comparison = compareVectorClocks(recentOp.vectorClock, operation.vectorClock);
      if (comparison !== 0) return false; // Not concurrent

      // Check if they actually conflict
      return doOperationsConflict(recentOp, operation);
    });

    if (conflictingOps.length === 0) return null;

    return {
      id: `conflict_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      operations: [operation, ...conflictingOps],
      targetId: operation.targetId,
      type: determineConflictType(operation, conflictingOps[0]),
      detectedAt: new Date().toISOString(),
    };
  }

  /**
   * Automatically resolve a conflict based on strategy
   */
  private resolveConflictAutomatically(conflict: Conflict): ConflictResolution | null {
    if (this.conflictStrategy === 'manual') {
      return null; // Let user resolve
    }

    let winningOperation: EditOperation;

    switch (this.conflictStrategy) {
      case 'last-write-wins':
        // Most recent client timestamp wins
        winningOperation = conflict.operations.reduce((latest, op) =>
          op.clientTimestamp > latest.clientTimestamp ? op : latest
        );
        break;

      case 'first-write-wins':
        // Earliest client timestamp wins
        winningOperation = conflict.operations.reduce((earliest, op) =>
          op.clientTimestamp < earliest.clientTimestamp ? op : earliest
        );
        break;

      case 'server-authority':
        // If server timestamp available, use it; otherwise fall back to LWW
        const withServerTime = conflict.operations.filter((op) => op.serverTimestamp);
        if (withServerTime.length > 0) {
          winningOperation = withServerTime.reduce((latest, op) =>
            (op.serverTimestamp || 0) > (latest.serverTimestamp || 0) ? op : latest
          );
        } else {
          winningOperation = conflict.operations.reduce((latest, op) =>
            op.clientTimestamp > latest.clientTimestamp ? op : latest
          );
        }
        break;

      case 'merge':
        // Attempt to merge changes
        const merged = this.attemptMerge(conflict);
        if (merged) {
          return {
            strategy: 'merge',
            mergedResult: merged,
            resolvedAt: new Date().toISOString(),
          };
        }
        // Fall back to LWW if merge fails
        winningOperation = conflict.operations.reduce((latest, op) =>
          op.clientTimestamp > latest.clientTimestamp ? op : latest
        );
        break;

      default:
        winningOperation = conflict.operations[0];
    }

    return {
      strategy: this.conflictStrategy,
      winningOperationId: winningOperation.id,
      resolvedAt: new Date().toISOString(),
    };
  }

  /**
   * Attempt to merge conflicting operations
   */
  private attemptMerge(conflict: Conflict): Record<string, unknown> | null {
    // Only merge for update operations on the same target
    if (conflict.type !== 'concurrent-edit') return null;

    const updates = conflict.operations.filter(
      (op) => op.type === 'widget:update' || op.type === 'widget:state'
    );

    if (updates.length !== conflict.operations.length) return null;

    // Merge all changes
    const merged: Record<string, unknown> = {};

    for (const op of updates) {
      const payload = op.payload as { changes?: Record<string, unknown>; state?: Record<string, unknown> };
      const changes = payload.changes || payload.state || {};

      for (const [key, value] of Object.entries(changes)) {
        // LWW for individual properties
        if (!(key in merged) || op.clientTimestamp > (merged[`__ts_${key}`] as number || 0)) {
          merged[key] = value;
          merged[`__ts_${key}`] = op.clientTimestamp;
        }
      }
    }

    // Remove timestamp metadata
    for (const key of Object.keys(merged)) {
      if (key.startsWith('__ts_')) {
        delete merged[key];
      }
    }

    return merged;
  }

  /**
   * Manually resolve a conflict
   */
  async resolveConflict(
    conflictId: string,
    resolution: ConflictResolution
  ): Promise<PlatformResult<void>> {
    const conflict = this.pendingConflicts.get(conflictId);
    if (!conflict) {
      return {
        success: false,
        error: createError(
          SYNC_ERROR_CODES.CONFLICT_UNRESOLVED,
          'Conflict not found'
        ),
      };
    }

    conflict.resolution = resolution;
    this.pendingConflicts.delete(conflictId);

    console.log(`${LOG_PREFIX} Conflict resolved:`, conflictId);

    return { success: true };
  }

  // ============================================================================
  // Undo/Redo
  // ============================================================================

  /**
   * Add operation to undo stack
   */
  private addToUndoStack(operation: EditOperation): void {
    const inverse = this.createInverseOperation(operation);
    if (!inverse) return;

    this.undoRedoState.undoStack.push({
      operation,
      inverseOperation: inverse,
    });

    // Clear redo stack on new operation
    this.undoRedoState.redoStack = [];

    // Trim to max size
    while (this.undoRedoState.undoStack.length > this.undoRedoState.maxSize) {
      this.undoRedoState.undoStack.shift();
    }
  }

  /**
   * Add batch to undo stack
   */
  private addBatchToUndoStack(operations: EditOperation[], groupId: string): void {
    for (const operation of operations) {
      const inverse = this.createInverseOperation(operation);
      if (!inverse) continue;

      this.undoRedoState.undoStack.push({
        operation,
        inverseOperation: inverse,
        groupId,
      });
    }

    // Clear redo stack
    this.undoRedoState.redoStack = [];

    // Trim to max size
    while (this.undoRedoState.undoStack.length > this.undoRedoState.maxSize) {
      this.undoRedoState.undoStack.shift();
    }
  }

  /**
   * Create inverse operation for undo
   */
  private createInverseOperation(operation: EditOperation): EditOperation | null {
    const payload = operation.payload as EditOperationPayload;
    let inversePayload: EditOperationPayload;
    let inverseType: EditOperationType = operation.type;

    switch (operation.type) {
      case 'widget:create':
        inverseType = 'widget:delete';
        inversePayload = {
          type: 'widget:delete',
          widgetId: (payload as { widget: { id: string } }).widget.id,
          snapshot: deepClone((payload as { widget: Record<string, unknown> }).widget),
        };
        break;

      case 'widget:delete':
        inverseType = 'widget:create';
        const deletePayload = payload as { widgetId: string; snapshot?: Record<string, unknown> };
        if (!deletePayload.snapshot) return null;
        inversePayload = {
          type: 'widget:create',
          widget: deepClone(deletePayload.snapshot) as {
            id: string;
            widgetDefId: string;
            position: { x: number; y: number };
            width: number;
            height: number;
            zIndex: number;
          },
        };
        break;

      case 'widget:update':
        const updatePayload = payload as { widgetId: string; changes: Record<string, unknown>; previousValues?: Record<string, unknown> };
        if (!updatePayload.previousValues) return null;
        inversePayload = {
          type: 'widget:update',
          widgetId: updatePayload.widgetId,
          changes: deepClone(updatePayload.previousValues),
          previousValues: deepClone(updatePayload.changes),
        };
        break;

      case 'widget:move':
        const movePayload = payload as { widgetId: string; position: { x: number; y: number }; previousPosition?: { x: number; y: number } };
        if (!movePayload.previousPosition) return null;
        inversePayload = {
          type: 'widget:move',
          widgetId: movePayload.widgetId,
          position: deepClone(movePayload.previousPosition),
          previousPosition: deepClone(movePayload.position),
        };
        break;

      case 'widget:resize':
        const resizePayload = payload as { widgetId: string; dimensions: { width: number; height: number }; previousDimensions?: { width: number; height: number } };
        if (!resizePayload.previousDimensions) return null;
        inversePayload = {
          type: 'widget:resize',
          widgetId: resizePayload.widgetId,
          dimensions: deepClone(resizePayload.previousDimensions),
          previousDimensions: deepClone(resizePayload.dimensions),
        };
        break;

      case 'widget:state':
        const statePayload = payload as { widgetId: string; state: Record<string, unknown>; previousState?: Record<string, unknown>; partial: boolean };
        if (!statePayload.previousState) return null;
        inversePayload = {
          type: 'widget:state',
          widgetId: statePayload.widgetId,
          state: deepClone(statePayload.previousState),
          previousState: deepClone(statePayload.state),
          partial: statePayload.partial,
        };
        break;

      default:
        return null;
    }

    return {
      ...operation,
      id: generateOperationId(),
      type: inverseType,
      payload: inversePayload,
      parentId: operation.id,
    };
  }

  /**
   * Undo the last operation
   */
  async undo(): Promise<PlatformResult<EditOperation | null>> {
    if (this.undoRedoState.undoStack.length === 0) {
      return { success: true, data: null };
    }

    const entry = this.undoRedoState.undoStack.pop()!;
    const groupId = entry.groupId;

    // Collect all operations in the same group
    const entriesToUndo = [entry];
    if (groupId) {
      while (
        this.undoRedoState.undoStack.length > 0 &&
        this.undoRedoState.undoStack[this.undoRedoState.undoStack.length - 1].groupId === groupId
      ) {
        entriesToUndo.push(this.undoRedoState.undoStack.pop()!);
      }
    }

    // Apply inverse operations in reverse order
    const inverseOps: EditOperation[] = [];
    for (const e of entriesToUndo.reverse()) {
      const result = await this.broadcastOperation({
        ...e.inverseOperation,
        undoable: false, // Don't add to undo stack
      });

      if (result.success && result.data) {
        inverseOps.push(result.data);

        // Add to redo stack
        this.undoRedoState.redoStack.push({
          operation: e.inverseOperation,
          inverseOperation: e.operation,
          groupId,
        });
      }
    }

    return { success: true, data: inverseOps[0] || null };
  }

  /**
   * Redo the last undone operation
   */
  async redo(): Promise<PlatformResult<EditOperation | null>> {
    if (this.undoRedoState.redoStack.length === 0) {
      return { success: true, data: null };
    }

    const entry = this.undoRedoState.redoStack.pop()!;
    const groupId = entry.groupId;

    // Collect all operations in the same group
    const entriesToRedo = [entry];
    if (groupId) {
      while (
        this.undoRedoState.redoStack.length > 0 &&
        this.undoRedoState.redoStack[this.undoRedoState.redoStack.length - 1].groupId === groupId
      ) {
        entriesToRedo.push(this.undoRedoState.redoStack.pop()!);
      }
    }

    // Apply operations in reverse order (which gives us the original order)
    const redoneOps: EditOperation[] = [];
    for (const e of entriesToRedo.reverse()) {
      const result = await this.broadcastOperation({
        ...e.inverseOperation,
        undoable: false,
      });

      if (result.success && result.data) {
        redoneOps.push(result.data);

        // Add back to undo stack
        this.undoRedoState.undoStack.push({
          operation: e.inverseOperation,
          inverseOperation: e.operation,
          groupId,
        });
      }
    }

    return { success: true, data: redoneOps[0] || null };
  }

  /**
   * Check if undo is available
   */
  canUndo(): boolean {
    return this.undoRedoState.undoStack.length > 0;
  }

  /**
   * Check if redo is available
   */
  canRedo(): boolean {
    return this.undoRedoState.redoStack.length > 0;
  }

  /**
   * Get undo stack
   */
  getUndoStack(): UndoEntry[] {
    return [...this.undoRedoState.undoStack];
  }

  /**
   * Get redo stack
   */
  getRedoStack(): UndoEntry[] {
    return [...this.undoRedoState.redoStack];
  }

  // ============================================================================
  // State Synchronization
  // ============================================================================

  /**
   * Request full state sync from other participants
   */
  async requestFullSync(): Promise<PlatformResult<void>> {
    if (!this.channel) {
      return {
        success: false,
        error: createError(
          SYNC_ERROR_CODES.NOT_CONNECTED,
          'Not connected to sync channel'
        ),
      };
    }

    const localParticipant = this.presenceService.getLocalParticipant();
    if (!localParticipant) {
      return {
        success: false,
        error: createError(
          SYNC_ERROR_CODES.NOT_CONNECTED,
          'Not in a collaboration session'
        ),
      };
    }

    this.channel.send({
      type: 'broadcast',
      event: 'op:sync-request',
      payload: {
        participantId: localParticipant.id,
        vectorClock: this.vectorClock,
        timestamp: Date.now(),
      },
    });

    console.log(`${LOG_PREFIX} Requested full sync`);

    return { success: true };
  }

  /**
   * Handle sync request from another participant
   */
  private handleSyncRequest(payload: {
    payload: { participantId: ParticipantId; vectorClock: VectorClock; timestamp: number };
  }): void {
    const data = payload.payload;
    const localParticipant = this.presenceService.getLocalParticipant();

    // Don't respond to our own requests
    if (data.participantId === localParticipant?.id) return;

    // Find operations the requester hasn't seen
    const missingOps = this.recentOperations.filter((op) => {
      const comparison = compareVectorClocks(op.vectorClock, data.vectorClock);
      return comparison === 1; // op happened after requester's clock
    });

    if (missingOps.length > 0 && this.channel) {
      this.channel.send({
        type: 'broadcast',
        event: 'op:sync-response',
        payload: {
          targetParticipantId: data.participantId,
          operations: missingOps,
          vectorClock: this.vectorClock,
        },
      });

      console.log(`${LOG_PREFIX} Sent ${missingOps.length} missing operations to ${data.participantId}`);
    }
  }

  /**
   * Handle sync response from another participant
   */
  private handleSyncResponse(payload: {
    payload: { targetParticipantId: ParticipantId; operations: EditOperation[]; vectorClock: VectorClock };
  }): void {
    const data = payload.payload;
    const localParticipant = this.presenceService.getLocalParticipant();

    // Only process responses meant for us
    if (data.targetParticipantId !== localParticipant?.id) return;

    // Merge vector clocks
    this.vectorClock = mergeVectorClocks(this.vectorClock, data.vectorClock);

    // Apply missing operations
    for (const op of data.operations) {
      // Check if we already have this operation
      if (this.recentOperations.some((recent) => recent.id === op.id)) continue;

      this.addToRecentOperations(op);
      this.operationReceivedCallbacks.forEach((cb) => cb(op));
    }

    console.log(`${LOG_PREFIX} Received ${data.operations.length} missing operations`);
  }

  /**
   * Get current vector clock
   */
  getVectorClock(): VectorClock {
    return { ...this.vectorClock };
  }

  // ============================================================================
  // Event Subscriptions
  // ============================================================================

  /**
   * Subscribe to operation received events
   */
  onOperationReceived(callback: (operation: EditOperation) => void): () => void {
    this.operationReceivedCallbacks.add(callback);
    return () => this.operationReceivedCallbacks.delete(callback);
  }

  /**
   * Subscribe to operation applied events
   */
  onOperationApplied(callback: (operation: EditOperation) => void): () => void {
    this.operationAppliedCallbacks.add(callback);
    return () => this.operationAppliedCallbacks.delete(callback);
  }

  /**
   * Subscribe to conflict detected events
   */
  onConflictDetected(callback: (conflict: Conflict) => void): () => void {
    this.conflictDetectedCallbacks.add(callback);
    return () => this.conflictDetectedCallbacks.delete(callback);
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clean up resources
   */
  private async cleanup(): Promise<void> {
    // Clear buffer timeout
    if (this.bufferTimeout) {
      clearTimeout(this.bufferTimeout);
      this.bufferTimeout = null;
    }

    // Clear state
    this.vectorClock = {};
    this.recentOperations = [];
    this.pendingConflicts.clear();
    this.operationBuffer = [];

    // Unsubscribe from channel
    if (this.channel && supabaseClient) {
      await supabaseClient.removeChannel(this.channel);
      this.channel = null;
    }

    this.canvasId = null;
  }

  /**
   * Dispose the service
   */
  dispose(): void {
    this.cleanup().catch(() => {
      // Ignore errors during dispose
    });

    this.operationReceivedCallbacks.clear();
    this.operationAppliedCallbacks.clear();
    this.conflictDetectedCallbacks.clear();
  }
}

// ============================================================================
// Singleton Management
// ============================================================================

let syncServiceInstance: SyncService | null = null;

/**
 * Get the sync service singleton
 */
export function getSyncService(
  presenceService?: PresenceService,
  config?: Partial<CollaborationConfig>
): SyncService {
  if (!syncServiceInstance) {
    syncServiceInstance = new SyncService(presenceService, config);
  }
  return syncServiceInstance;
}

/**
 * Reset the sync service singleton (for testing)
 */
export function resetSyncService(): void {
  if (syncServiceInstance) {
    syncServiceInstance.dispose();
    syncServiceInstance = null;
  }
}

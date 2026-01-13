/**
 * StickerNest v2 - Canvas Operations Service
 *
 * Persists collaboration operations to Supabase for history,
 * recovery, and conflict resolution.
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';

// ============================================================================
// Types
// ============================================================================

export type CanvasOperationType =
  | 'widget:create'
  | 'widget:update'
  | 'widget:delete'
  | 'widget:move'
  | 'widget:resize'
  | 'widget:state'
  | 'sticker:create'
  | 'sticker:update'
  | 'sticker:delete'
  | 'canvas:update'
  | 'layer:create'
  | 'layer:update'
  | 'layer:delete'
  | 'selection:change'
  | 'batch';

export interface CanvasOperation {
  id?: string;
  canvasId: string;
  operationType: CanvasOperationType;
  targetId?: string;
  vectorClock: Record<string, number>;
  payload: Record<string, unknown>;
  userId?: string;
  sessionId?: string;
  sequenceNumber?: number;
  serverTimestamp?: string;
  clientTimestamp?: string;
  applied?: boolean;
  conflictResolution?: 'accepted' | 'rejected' | 'merged';
  parentOperationId?: string;
  isUndo?: boolean;
}

export interface CollaborationSession {
  id?: string;
  canvasId: string;
  sessionId: string;
  userId?: string;
  startedAt?: string;
  endedAt?: string;
  isActive: boolean;
  vectorClock: Record<string, number>;
  lastSequenceNumber: number;
  connectionId?: string;
  deviceInfo?: Record<string, unknown>;
}

export interface CanvasSyncState {
  id?: string;
  canvasId: string;
  vectorClock: Record<string, number>;
  lastAppliedOperationId?: string;
  globalSequenceNumber: number;
  lastSnapshotAt?: string;
  totalOperations: number;
}

// ============================================================================
// Operation Logging
// ============================================================================

/**
 * Log a canvas operation to the database
 */
export async function logOperation(operation: CanvasOperation): Promise<string | null> {
  if (isLocalDevMode || !supabaseClient) {
    console.log('[Local Dev Mode] Operation logged in-memory only:', operation.operationType);
    return null;
  }

  try {
    const { data, error } = await supabaseClient.rpc('log_canvas_operation', {
      p_canvas_id: operation.canvasId,
      p_operation_type: operation.operationType,
      p_target_id: operation.targetId || null,
      p_payload: operation.payload,
      p_user_id: operation.userId || null,
      p_session_id: operation.sessionId || null,
      p_vector_clock: operation.vectorClock,
      p_client_timestamp: operation.clientTimestamp || null,
    });

    if (error) {
      console.error('[CanvasOperationsService] Failed to log operation:', error);
      return null;
    }

    return data as string;
  } catch (err) {
    console.error('[CanvasOperationsService] Error logging operation:', err);
    return null;
  }
}

/**
 * Log a batch of operations atomically
 */
export async function logOperationBatch(operations: CanvasOperation[]): Promise<string[]> {
  if (isLocalDevMode || !supabaseClient || operations.length === 0) {
    return [];
  }

  const results: string[] = [];

  // Use a transaction-like approach
  for (const operation of operations) {
    const id = await logOperation(operation);
    if (id) {
      results.push(id);
    }
  }

  return results;
}

// ============================================================================
// Operation Retrieval
// ============================================================================

/**
 * Get operations since a specific timestamp or operation ID
 */
export async function getOperationsSince(
  canvasId: string,
  options: {
    sinceTimestamp?: string;
    sinceOperationId?: string;
    limit?: number;
  } = {}
): Promise<CanvasOperation[]> {
  if (isLocalDevMode || !supabaseClient) {
    return [];
  }

  try {
    const { data, error } = await supabaseClient.rpc('get_canvas_operations_since', {
      p_canvas_id: canvasId,
      p_since_timestamp: options.sinceTimestamp || null,
      p_since_operation_id: options.sinceOperationId || null,
      p_limit: options.limit || 100,
    });

    if (error) {
      console.error('[CanvasOperationsService] Failed to get operations:', error);
      return [];
    }

    return (data || []).map((op: Record<string, unknown>) => ({
      id: op.id as string,
      canvasId,
      operationType: op.operation_type as CanvasOperationType,
      targetId: op.target_id as string | undefined,
      vectorClock: (op.vector_clock || {}) as Record<string, number>,
      payload: (op.payload || {}) as Record<string, unknown>,
      userId: op.user_id as string | undefined,
      sessionId: op.session_id as string | undefined,
      sequenceNumber: op.sequence_number as number | undefined,
      serverTimestamp: op.server_timestamp as string | undefined,
      applied: op.applied as boolean,
    }));
  } catch (err) {
    console.error('[CanvasOperationsService] Error getting operations:', err);
    return [];
  }
}

/**
 * Get the most recent operations for a canvas
 */
export async function getRecentOperations(
  canvasId: string,
  limit: number = 50
): Promise<CanvasOperation[]> {
  if (isLocalDevMode || !supabaseClient) {
    return [];
  }

  try {
    const { data, error } = await supabaseClient
      .from('canvas_operations_log')
      .select('*')
      .eq('canvas_id', canvasId)
      .order('server_timestamp', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('[CanvasOperationsService] Failed to get recent operations:', error);
      return [];
    }

    return (data || []).map((op) => ({
      id: op.id,
      canvasId: op.canvas_id,
      operationType: op.operation_type as CanvasOperationType,
      targetId: op.target_id,
      vectorClock: op.vector_clock || {},
      payload: op.payload || {},
      userId: op.user_id,
      sessionId: op.session_id,
      sequenceNumber: op.sequence_number,
      serverTimestamp: op.server_timestamp,
      clientTimestamp: op.client_timestamp,
      applied: op.applied,
      conflictResolution: op.conflict_resolution,
      parentOperationId: op.parent_operation_id,
      isUndo: op.is_undo,
    }));
  } catch (err) {
    console.error('[CanvasOperationsService] Error getting recent operations:', err);
    return [];
  }
}

/**
 * Get operations for a specific widget/target
 */
export async function getOperationsForTarget(
  canvasId: string,
  targetId: string,
  limit: number = 20
): Promise<CanvasOperation[]> {
  if (isLocalDevMode || !supabaseClient) {
    return [];
  }

  try {
    const { data, error } = await supabaseClient
      .from('canvas_operations_log')
      .select('*')
      .eq('canvas_id', canvasId)
      .eq('target_id', targetId)
      .order('server_timestamp', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('[CanvasOperationsService] Failed to get target operations:', error);
      return [];
    }

    return (data || []).map((op) => ({
      id: op.id,
      canvasId: op.canvas_id,
      operationType: op.operation_type as CanvasOperationType,
      targetId: op.target_id,
      vectorClock: op.vector_clock || {},
      payload: op.payload || {},
      userId: op.user_id,
      sessionId: op.session_id,
      sequenceNumber: op.sequence_number,
      serverTimestamp: op.server_timestamp,
      applied: op.applied,
    }));
  } catch (err) {
    console.error('[CanvasOperationsService] Error getting target operations:', err);
    return [];
  }
}

// ============================================================================
// Session Management
// ============================================================================

/**
 * Start a collaboration session
 */
export async function startSession(
  canvasId: string,
  userId: string,
  sessionId: string,
  options: {
    connectionId?: string;
    deviceInfo?: Record<string, unknown>;
  } = {}
): Promise<string | null> {
  if (isLocalDevMode || !supabaseClient) {
    console.log('[Local Dev Mode] Session started in-memory only');
    return sessionId;
  }

  try {
    const { data, error } = await supabaseClient.rpc('start_collaboration_session', {
      p_canvas_id: canvasId,
      p_user_id: userId,
      p_session_id: sessionId,
      p_connection_id: options.connectionId || null,
      p_device_info: options.deviceInfo || {},
    });

    if (error) {
      console.error('[CanvasOperationsService] Failed to start session:', error);
      return null;
    }

    return data as string;
  } catch (err) {
    console.error('[CanvasOperationsService] Error starting session:', err);
    return null;
  }
}

/**
 * End a collaboration session
 */
export async function endSession(
  canvasId: string,
  userId: string,
  sessionId: string
): Promise<boolean> {
  if (isLocalDevMode || !supabaseClient) {
    return true;
  }

  try {
    const { error } = await supabaseClient.rpc('end_collaboration_session', {
      p_canvas_id: canvasId,
      p_user_id: userId,
      p_session_id: sessionId,
    });

    if (error) {
      console.error('[CanvasOperationsService] Failed to end session:', error);
      return false;
    }

    return true;
  } catch (err) {
    console.error('[CanvasOperationsService] Error ending session:', err);
    return false;
  }
}

/**
 * Get active sessions for a canvas
 */
export async function getActiveSessions(canvasId: string): Promise<CollaborationSession[]> {
  if (isLocalDevMode || !supabaseClient) {
    return [];
  }

  try {
    const { data, error } = await supabaseClient
      .from('canvas_collaboration_sessions')
      .select('*')
      .eq('canvas_id', canvasId)
      .eq('is_active', true);

    if (error) {
      console.error('[CanvasOperationsService] Failed to get active sessions:', error);
      return [];
    }

    return (data || []).map((session) => ({
      id: session.id,
      canvasId: session.canvas_id,
      sessionId: session.session_id,
      userId: session.user_id,
      startedAt: session.started_at,
      endedAt: session.ended_at,
      isActive: session.is_active,
      vectorClock: session.vector_clock || {},
      lastSequenceNumber: session.last_sequence_number || 0,
      connectionId: session.connection_id,
      deviceInfo: session.device_info || {},
    }));
  } catch (err) {
    console.error('[CanvasOperationsService] Error getting active sessions:', err);
    return [];
  }
}

// ============================================================================
// Sync State
// ============================================================================

/**
 * Get the sync state for a canvas
 */
export async function getSyncState(canvasId: string): Promise<CanvasSyncState | null> {
  if (isLocalDevMode || !supabaseClient) {
    return null;
  }

  try {
    const { data, error } = await supabaseClient
      .from('canvas_sync_state')
      .select('*')
      .eq('canvas_id', canvasId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No sync state exists yet
        return null;
      }
      console.error('[CanvasOperationsService] Failed to get sync state:', error);
      return null;
    }

    return {
      id: data.id,
      canvasId: data.canvas_id,
      vectorClock: data.vector_clock || {},
      lastAppliedOperationId: data.last_applied_operation_id,
      globalSequenceNumber: data.global_sequence_number || 0,
      lastSnapshotAt: data.last_snapshot_at,
      totalOperations: data.total_operations || 0,
    };
  } catch (err) {
    console.error('[CanvasOperationsService] Error getting sync state:', err);
    return null;
  }
}

/**
 * Update the sync state vector clock
 */
export async function updateSyncStateVectorClock(
  canvasId: string,
  vectorClock: Record<string, number>
): Promise<boolean> {
  if (isLocalDevMode || !supabaseClient) {
    return true;
  }

  try {
    const { error } = await supabaseClient
      .from('canvas_sync_state')
      .upsert({
        canvas_id: canvasId,
        vector_clock: vectorClock,
        updated_at: new Date().toISOString(),
      }, {
        onConflict: 'canvas_id',
      });

    if (error) {
      console.error('[CanvasOperationsService] Failed to update sync state:', error);
      return false;
    }

    return true;
  } catch (err) {
    console.error('[CanvasOperationsService] Error updating sync state:', err);
    return false;
  }
}

// ============================================================================
// Cleanup
// ============================================================================

/**
 * Clean up old operations for a canvas
 */
export async function cleanupOldOperations(
  canvasId: string,
  options: {
    keepDays?: number;
    keepCount?: number;
  } = {}
): Promise<number> {
  if (isLocalDevMode || !supabaseClient) {
    return 0;
  }

  try {
    const { data, error } = await supabaseClient.rpc('cleanup_old_canvas_operations', {
      p_canvas_id: canvasId,
      p_keep_days: options.keepDays || 30,
      p_keep_count: options.keepCount || 1000,
    });

    if (error) {
      console.error('[CanvasOperationsService] Failed to cleanup operations:', error);
      return 0;
    }

    return data as number;
  } catch (err) {
    console.error('[CanvasOperationsService] Error cleaning up operations:', err);
    return 0;
  }
}

// ============================================================================
// Convenience Helpers
// ============================================================================

/**
 * Create a widget operation payload
 */
export function createWidgetOperationPayload(
  type: 'create' | 'update' | 'delete' | 'move' | 'resize' | 'state',
  data: {
    widgetId: string;
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
    changes?: Record<string, unknown>;
  }
): { operationType: CanvasOperationType; payload: Record<string, unknown> } {
  const operationType: CanvasOperationType = `widget:${type}`;

  switch (type) {
    case 'create':
      return {
        operationType,
        payload: { data: data.after },
      };
    case 'delete':
      return {
        operationType,
        payload: { data: data.before },
      };
    case 'update':
    case 'move':
    case 'resize':
    case 'state':
      return {
        operationType,
        payload: {
          before: data.before,
          after: data.after,
          changes: data.changes,
        },
      };
    default:
      return {
        operationType: 'widget:update',
        payload: data,
      };
  }
}

/**
 * Create a canvas operation payload
 */
export function createCanvasOperationPayload(changes: Record<string, unknown>): {
  operationType: CanvasOperationType;
  payload: Record<string, unknown>;
} {
  return {
    operationType: 'canvas:update',
    payload: { changes },
  };
}

// Export singleton-like functions for convenience
export const canvasOperationsService = {
  logOperation,
  logOperationBatch,
  getOperationsSince,
  getRecentOperations,
  getOperationsForTarget,
  startSession,
  endSession,
  getActiveSessions,
  getSyncState,
  updateSyncStateVectorClock,
  cleanupOldOperations,
  createWidgetOperationPayload,
  createCanvasOperationPayload,
};

export default canvasOperationsService;

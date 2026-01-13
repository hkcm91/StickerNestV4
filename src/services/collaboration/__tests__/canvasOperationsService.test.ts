/**
 * StickerNest v2 - canvasOperationsService Tests
 * Comprehensive unit tests for the canvas operations persistence service including:
 * - Operation logging
 * - Operation retrieval
 * - Session management
 * - Sync state
 * - Helper functions
 *
 * @vitest-environment node
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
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
  type CanvasOperation,
  type CanvasOperationType,
} from '../canvasOperationsService';

// Mock the supabase client
vi.mock('../../supabaseClient', () => ({
  supabaseClient: {
    rpc: vi.fn(),
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          order: vi.fn(() => ({
            limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
          })),
          single: vi.fn(() => Promise.resolve({ data: null, error: { code: 'PGRST116' } })),
        })),
      })),
      upsert: vi.fn(() => Promise.resolve({ error: null })),
    })),
  },
  isLocalDevMode: false,
}));

import { supabaseClient } from '../../supabaseClient';

describe('canvasOperationsService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('logOperation', () => {
    it('should call supabase rpc with correct parameters', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ data: 'op-123', error: null });
      (supabaseClient.rpc as any) = mockRpc;

      const operation: CanvasOperation = {
        canvasId: 'canvas-1',
        operationType: 'widget:create',
        targetId: 'widget-1',
        vectorClock: { 'user-1': 1 },
        payload: { data: { x: 100, y: 200 } },
        userId: 'user-1',
        sessionId: 'session-1',
      };

      const result = await logOperation(operation);

      expect(mockRpc).toHaveBeenCalledWith('log_canvas_operation', {
        p_canvas_id: 'canvas-1',
        p_operation_type: 'widget:create',
        p_target_id: 'widget-1',
        p_payload: { data: { x: 100, y: 200 } },
        p_user_id: 'user-1',
        p_session_id: 'session-1',
        p_vector_clock: { 'user-1': 1 },
        p_client_timestamp: null,
      });
      expect(result).toBe('op-123');
    });

    it('should handle client timestamp', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ data: 'op-123', error: null });
      (supabaseClient.rpc as any) = mockRpc;

      const timestamp = new Date().toISOString();
      const operation: CanvasOperation = {
        canvasId: 'canvas-1',
        operationType: 'widget:update',
        targetId: 'widget-1',
        vectorClock: {},
        payload: {},
        clientTimestamp: timestamp,
      };

      await logOperation(operation);

      expect(mockRpc).toHaveBeenCalledWith('log_canvas_operation', expect.objectContaining({
        p_client_timestamp: timestamp,
      }));
    });

    it('should return null on error', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Error' } });
      (supabaseClient.rpc as any) = mockRpc;

      const operation: CanvasOperation = {
        canvasId: 'canvas-1',
        operationType: 'widget:create',
        targetId: 'widget-1',
        vectorClock: {},
        payload: {},
      };

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await logOperation(operation);

      expect(result).toBeNull();
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('logOperationBatch', () => {
    it('should log multiple operations', async () => {
      const mockRpc = vi.fn()
        .mockResolvedValueOnce({ data: 'op-1', error: null })
        .mockResolvedValueOnce({ data: 'op-2', error: null });
      (supabaseClient.rpc as any) = mockRpc;

      const operations: CanvasOperation[] = [
        {
          canvasId: 'canvas-1',
          operationType: 'widget:create',
          targetId: 'widget-1',
          vectorClock: {},
          payload: {},
        },
        {
          canvasId: 'canvas-1',
          operationType: 'widget:update',
          targetId: 'widget-2',
          vectorClock: {},
          payload: {},
        },
      ];

      const results = await logOperationBatch(operations);

      expect(results).toHaveLength(2);
      expect(results).toContain('op-1');
      expect(results).toContain('op-2');
    });

    it('should return empty array for empty input', async () => {
      const results = await logOperationBatch([]);
      expect(results).toEqual([]);
    });
  });

  describe('getRecentOperations', () => {
    it('should call supabase with correct query', async () => {
      const mockSelect = vi.fn().mockReturnThis();
      const mockEq = vi.fn().mockReturnThis();
      const mockOrder = vi.fn().mockReturnThis();
      const mockLimit = vi.fn().mockResolvedValue({ data: [], error: null });

      (supabaseClient.from as any) = vi.fn().mockReturnValue({
        select: mockSelect,
      });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ order: mockOrder });
      mockOrder.mockReturnValue({ limit: mockLimit });

      await getRecentOperations('canvas-1', 25);

      expect(supabaseClient.from).toHaveBeenCalledWith('canvas_operations_log');
      expect(mockEq).toHaveBeenCalledWith('canvas_id', 'canvas-1');
      expect(mockOrder).toHaveBeenCalledWith('server_timestamp', { ascending: false });
      expect(mockLimit).toHaveBeenCalledWith(25);
    });

    it('should transform returned data correctly', async () => {
      const mockData = [
        {
          id: 'op-1',
          canvas_id: 'canvas-1',
          operation_type: 'widget:create',
          target_id: 'widget-1',
          vector_clock: { 'user-1': 1 },
          payload: { data: {} },
          user_id: 'user-1',
          session_id: 'session-1',
          sequence_number: 1,
          server_timestamp: '2024-01-01T00:00:00Z',
          client_timestamp: null,
          applied: true,
          conflict_resolution: null,
          parent_operation_id: null,
          is_undo: false,
        },
      ];

      const mockLimit = vi.fn().mockResolvedValue({ data: mockData, error: null });
      (supabaseClient.from as any) = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: mockLimit,
            }),
          }),
        }),
      });

      const operations = await getRecentOperations('canvas-1');

      expect(operations).toHaveLength(1);
      expect(operations[0]).toEqual({
        id: 'op-1',
        canvasId: 'canvas-1',
        operationType: 'widget:create',
        targetId: 'widget-1',
        vectorClock: { 'user-1': 1 },
        payload: { data: {} },
        userId: 'user-1',
        sessionId: 'session-1',
        sequenceNumber: 1,
        serverTimestamp: '2024-01-01T00:00:00Z',
        clientTimestamp: null,
        applied: true,
        conflictResolution: null,
        parentOperationId: null,
        isUndo: false,
      });
    });

    it('should return empty array on error', async () => {
      (supabaseClient.from as any) = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({ data: null, error: { message: 'Error' } }),
            }),
          }),
        }),
      });

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const operations = await getRecentOperations('canvas-1');

      expect(operations).toEqual([]);
      consoleSpy.mockRestore();
    });
  });

  describe('startSession', () => {
    it('should call supabase rpc with correct parameters', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ data: 'session-id', error: null });
      (supabaseClient.rpc as any) = mockRpc;

      const result = await startSession(
        'canvas-1',
        'user-1',
        'session-1',
        { connectionId: 'conn-1', deviceInfo: { browser: 'Chrome' } }
      );

      expect(mockRpc).toHaveBeenCalledWith('start_collaboration_session', {
        p_canvas_id: 'canvas-1',
        p_user_id: 'user-1',
        p_session_id: 'session-1',
        p_connection_id: 'conn-1',
        p_device_info: { browser: 'Chrome' },
      });
      expect(result).toBe('session-id');
    });

    it('should return null on error', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'Error' } });
      (supabaseClient.rpc as any) = mockRpc;

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await startSession('canvas-1', 'user-1', 'session-1');

      expect(result).toBeNull();
      consoleSpy.mockRestore();
    });
  });

  describe('endSession', () => {
    it('should call supabase rpc with correct parameters', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ error: null });
      (supabaseClient.rpc as any) = mockRpc;

      const result = await endSession('canvas-1', 'user-1', 'session-1');

      expect(mockRpc).toHaveBeenCalledWith('end_collaboration_session', {
        p_canvas_id: 'canvas-1',
        p_user_id: 'user-1',
        p_session_id: 'session-1',
      });
      expect(result).toBe(true);
    });

    it('should return false on error', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ error: { message: 'Error' } });
      (supabaseClient.rpc as any) = mockRpc;

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await endSession('canvas-1', 'user-1', 'session-1');

      expect(result).toBe(false);
      consoleSpy.mockRestore();
    });
  });

  describe('getSyncState', () => {
    it('should return null when no sync state exists', async () => {
      (supabaseClient.from as any) = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: null,
              error: { code: 'PGRST116' }, // Not found error
            }),
          }),
        }),
      });

      const result = await getSyncState('canvas-1');
      expect(result).toBeNull();
    });

    it('should transform sync state data correctly', async () => {
      const mockData = {
        id: 'sync-1',
        canvas_id: 'canvas-1',
        vector_clock: { 'user-1': 5 },
        last_applied_operation_id: 'op-100',
        global_sequence_number: 100,
        last_snapshot_at: '2024-01-01T00:00:00Z',
        total_operations: 500,
      };

      (supabaseClient.from as any) = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({ data: mockData, error: null }),
          }),
        }),
      });

      const result = await getSyncState('canvas-1');

      expect(result).toEqual({
        id: 'sync-1',
        canvasId: 'canvas-1',
        vectorClock: { 'user-1': 5 },
        lastAppliedOperationId: 'op-100',
        globalSequenceNumber: 100,
        lastSnapshotAt: '2024-01-01T00:00:00Z',
        totalOperations: 500,
      });
    });
  });

  describe('updateSyncStateVectorClock', () => {
    it('should call supabase upsert with correct parameters', async () => {
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      (supabaseClient.from as any) = vi.fn().mockReturnValue({
        upsert: mockUpsert,
      });

      const vectorClock = { 'user-1': 10, 'user-2': 5 };
      const result = await updateSyncStateVectorClock('canvas-1', vectorClock);

      expect(supabaseClient.from).toHaveBeenCalledWith('canvas_sync_state');
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          canvas_id: 'canvas-1',
          vector_clock: vectorClock,
        }),
        { onConflict: 'canvas_id' }
      );
      expect(result).toBe(true);
    });

    it('should return false on error', async () => {
      (supabaseClient.from as any) = vi.fn().mockReturnValue({
        upsert: vi.fn().mockResolvedValue({ error: { message: 'Error' } }),
      });

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await updateSyncStateVectorClock('canvas-1', {});

      expect(result).toBe(false);
      consoleSpy.mockRestore();
    });
  });

  describe('cleanupOldOperations', () => {
    it('should call supabase rpc with correct parameters', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ data: 150, error: null });
      (supabaseClient.rpc as any) = mockRpc;

      const result = await cleanupOldOperations('canvas-1', { keepDays: 14, keepCount: 500 });

      expect(mockRpc).toHaveBeenCalledWith('cleanup_old_canvas_operations', {
        p_canvas_id: 'canvas-1',
        p_keep_days: 14,
        p_keep_count: 500,
      });
      expect(result).toBe(150);
    });

    it('should use default values when options not provided', async () => {
      const mockRpc = vi.fn().mockResolvedValue({ data: 0, error: null });
      (supabaseClient.rpc as any) = mockRpc;

      await cleanupOldOperations('canvas-1');

      expect(mockRpc).toHaveBeenCalledWith('cleanup_old_canvas_operations', {
        p_canvas_id: 'canvas-1',
        p_keep_days: 30,
        p_keep_count: 1000,
      });
    });
  });

  describe('createWidgetOperationPayload', () => {
    it('should create payload for widget:create', () => {
      const result = createWidgetOperationPayload('create', {
        widgetId: 'widget-1',
        after: { x: 100, y: 200 },
      });

      expect(result).toEqual({
        operationType: 'widget:create',
        payload: { data: { x: 100, y: 200 } },
      });
    });

    it('should create payload for widget:delete', () => {
      const result = createWidgetOperationPayload('delete', {
        widgetId: 'widget-1',
        before: { x: 100, y: 200, name: 'Deleted Widget' },
      });

      expect(result).toEqual({
        operationType: 'widget:delete',
        payload: { data: { x: 100, y: 200, name: 'Deleted Widget' } },
      });
    });

    it('should create payload for widget:update', () => {
      const result = createWidgetOperationPayload('update', {
        widgetId: 'widget-1',
        before: { name: 'Old Name' },
        after: { name: 'New Name' },
        changes: { name: 'New Name' },
      });

      expect(result).toEqual({
        operationType: 'widget:update',
        payload: {
          before: { name: 'Old Name' },
          after: { name: 'New Name' },
          changes: { name: 'New Name' },
        },
      });
    });

    it('should create payload for widget:move', () => {
      const result = createWidgetOperationPayload('move', {
        widgetId: 'widget-1',
        before: { x: 0, y: 0 },
        after: { x: 100, y: 200 },
      });

      expect(result).toEqual({
        operationType: 'widget:move',
        payload: {
          before: { x: 0, y: 0 },
          after: { x: 100, y: 200 },
          changes: undefined,
        },
      });
    });

    it('should create payload for widget:resize', () => {
      const result = createWidgetOperationPayload('resize', {
        widgetId: 'widget-1',
        before: { width: 100, height: 100 },
        after: { width: 200, height: 150 },
      });

      expect(result.operationType).toBe('widget:resize');
    });

    it('should create payload for widget:state', () => {
      const result = createWidgetOperationPayload('state', {
        widgetId: 'widget-1',
        before: { count: 0 },
        after: { count: 5 },
        changes: { count: 5 },
      });

      expect(result.operationType).toBe('widget:state');
    });
  });

  describe('createCanvasOperationPayload', () => {
    it('should create payload for canvas update', () => {
      const changes = { name: 'New Canvas Name', background: '#ffffff' };
      const result = createCanvasOperationPayload(changes);

      expect(result).toEqual({
        operationType: 'canvas:update',
        payload: { changes },
      });
    });
  });

  describe('Operation Types', () => {
    const validOperationTypes: CanvasOperationType[] = [
      'widget:create',
      'widget:update',
      'widget:delete',
      'widget:move',
      'widget:resize',
      'widget:state',
      'sticker:create',
      'sticker:update',
      'sticker:delete',
      'canvas:update',
      'layer:create',
      'layer:update',
      'layer:delete',
      'selection:change',
      'batch',
    ];

    validOperationTypes.forEach((operationType) => {
      it(`should accept ${operationType} as valid operation type`, async () => {
        const mockRpc = vi.fn().mockResolvedValue({ data: 'op-123', error: null });
        (supabaseClient.rpc as any) = mockRpc;

        const operation: CanvasOperation = {
          canvasId: 'canvas-1',
          operationType,
          vectorClock: {},
          payload: {},
        };

        await logOperation(operation);

        expect(mockRpc).toHaveBeenCalledWith('log_canvas_operation', expect.objectContaining({
          p_operation_type: operationType,
        }));
      });
    });
  });
});

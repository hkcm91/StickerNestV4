/**
 * StickerNest v2 - Widget Instance Service Tests
 * Comprehensive unit tests covering:
 * - Instance Creation (conversion, validation, defaults)
 * - Instance Updates (properties, debouncing, batching)
 * - Instance Deletion (cleanup, state removal)
 * - Instance Queries (loading, filtering)
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { WidgetInstance } from '../../types/domain';

// Create mocks
const mockSupabaseClient = {
  from: vi.fn(),
};

let mockIsLocalDevMode = false;

const mockSetWidgetState = vi.fn();
const mockGetWidgetState = vi.fn();
const mockGetWidgetStateEntry = vi.fn();
const mockUseWidgetStateStore = {
  getState: vi.fn(),
  setState: vi.fn(),
};

// Mock modules
vi.mock('../supabaseClient', () => ({
  get supabaseClient() {
    return mockSupabaseClient;
  },
  get isLocalDevMode() {
    return mockIsLocalDevMode;
  },
}));

vi.mock('../../state/useWidgetStateStore', () => ({
  get useWidgetStateStore() {
    return mockUseWidgetStateStore;
  },
  get setWidgetState() {
    return mockSetWidgetState;
  },
  get getWidgetState() {
    return mockGetWidgetState;
  },
  get getWidgetStateEntry() {
    return mockGetWidgetStateEntry;
  },
}));

// Import after mocking
const {
  loadWidgetInstances,
  saveWidgetInstance,
  saveWidgetState,
  saveWidgetPosition,
  saveWidgetSize,
  saveWidgetRotation,
  saveWidgetZIndex,
  saveAllWidgetInstances,
  deleteWidgetInstance,
  deleteCanvasWidgetInstances,
  flushPendingSaves,
} = await import('../widgetInstanceService');

// Import types separately
import type { WidgetInstanceRow } from '../widgetInstanceService';

describe('widgetInstanceService', () => {
  // Mock data
  const mockUserId = 'user-123';
  const mockCanvasId = 'canvas-456';
  const mockWidgetId = 'widget-789';
  const mockWidgetDefId = 'widget-def-abc';

  const createMockInstance = (overrides?: Partial<WidgetInstance>): WidgetInstance => ({
    id: mockWidgetId,
    canvasId: mockCanvasId,
    widgetDefId: mockWidgetDefId,
    position: { x: 100, y: 200 },
    width: 300,
    height: 400,
    rotation: 0,
    zIndex: 1,
    sizePreset: 'md',
    state: { foo: 'bar' },
    visible: true,
    locked: false,
    opacity: 1,
    scaleMode: 'contain',
    ...overrides,
  });

  const createMockRow = (overrides?: Partial<WidgetInstanceRow>): WidgetInstanceRow => ({
    id: mockWidgetId,
    canvas_id: mockCanvasId,
    widget_def_id: mockWidgetDefId,
    user_id: mockUserId,
    position_x: 100,
    position_y: 200,
    width: 300,
    height: 400,
    rotation: 0,
    z_index: 1,
    visible: true,
    locked: false,
    opacity: 1,
    scale_mode: 'contain',
    state: { foo: 'bar' },
    mobile_layout: null,
    metadata: null,
    size_preset: 'md',
    version: null,
    name: null,
    group_id: null,
    parent_id: null,
    is_container: false,
    child_ids: null,
    content_width: null,
    content_height: null,
    flip_x: false,
    flip_y: false,
    aspect_locked: false,
    crop_top: 0,
    crop_right: 0,
    crop_bottom: 0,
    crop_left: 0,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z',
    ...overrides,
  });

  // Setup and teardown
  beforeEach(() => {
    // Clear all mocks
    mockSupabaseClient.from.mockClear();
    mockSetWidgetState.mockClear();
    mockGetWidgetState.mockClear();
    mockGetWidgetStateEntry.mockClear();
    mockUseWidgetStateStore.getState.mockClear();

    vi.useFakeTimers();

    // Reset module mocks
    mockIsLocalDevMode = false;

    // Setup default widget state store mock
    mockUseWidgetStateStore.getState.mockReturnValue({
      getCanvasWidgetStates: vi.fn().mockReturnValue([]),
      removeWidgetState: vi.fn(),
      removeCanvasWidgetStates: vi.fn(),
    } as any);
  });

  afterEach(() => {
    vi.useRealTimers();
    flushPendingSaves();
  });

  // ==================
  // Instance Creation Tests
  // ==================

  describe('Instance Creation', () => {
    it('should convert instance to database row with all required fields', () => {
      const instance = createMockInstance();

      // Test by saving and checking the database call
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockSupabaseClient.from).toHaveBeenCalledWith('widget_instances');
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockWidgetId,
          canvas_id: mockCanvasId,
          widget_def_id: mockWidgetDefId,
          user_id: mockUserId,
          position_x: 100,
          position_y: 200,
          width: 300,
          height: 400,
          rotation: 0,
          z_index: 1,
          visible: true,
          locked: false,
          opacity: 1,
          scale_mode: 'contain',
          state: { foo: 'bar' },
          size_preset: 'md',
        }),
        { onConflict: 'id' }
      );
    });

    it('should set default values for optional fields in conversion', () => {
      const instance = createMockInstance({
        visible: undefined,
        locked: undefined,
        opacity: undefined,
        scaleMode: undefined,
      });

      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          visible: true,
          locked: false,
          opacity: 1,
          scale_mode: 'contain',
        }),
        expect.any(Object)
      );
    });

    it('should handle instance with all optional fields populated', () => {
      const instance = createMockInstance({
        version: '1.0.0',
        name: 'My Widget',
        groupId: 'group-123',
        parentId: 'parent-456',
        isContainer: true,
        childIds: ['child-1', 'child-2'],
        metadata: { custom: 'data' },
        mobileLayout: {
          position: { x: 10, y: 20 },
          width: 200,
          height: 300,
          visible: true,
        },
        contentSize: { width: 400, height: 500 },
        crop: { top: 10, right: 20, bottom: 30, left: 40 },
        flipX: true,
        flipY: true,
        aspectLocked: true,
      });

      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          version: '1.0.0',
          name: 'My Widget',
          group_id: 'group-123',
          parent_id: 'parent-456',
          is_container: true,
          child_ids: ['child-1', 'child-2'],
          metadata: { custom: 'data' },
          mobile_layout: expect.any(Object),
          content_width: 400,
          content_height: 500,
          crop_top: 10,
          crop_right: 20,
          crop_bottom: 30,
          crop_left: 40,
          flip_x: true,
          flip_y: true,
          aspect_locked: true,
        }),
        expect.any(Object)
      );
    });

    it('should handle empty state object', () => {
      const instance = createMockInstance({ state: {} });

      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          state: {},
        }),
        expect.any(Object)
      );
    });

    it('should handle null values for optional fields', () => {
      const instance = createMockInstance({
        version: undefined,
        name: undefined,
        groupId: undefined,
        parentId: undefined,
        childIds: undefined,
        metadata: undefined,
        contentSize: undefined,
      });

      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          version: null,
          name: null,
          group_id: null,
          parent_id: null,
          child_ids: null,
          metadata: null,
          content_width: null,
          content_height: null,
        }),
        expect.any(Object)
      );
    });
  });

  // ==================
  // Instance Loading Tests
  // ==================

  describe('Instance Loading', () => {
    it('should load widget instances from database', async () => {
      const mockRows = [createMockRow()];
      const mockOrder = vi.fn().mockResolvedValue({ data: mockRows, error: null });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockSupabaseClient.from.mockReturnValue({
        select: mockSelect,
      } as any);

      const instances = await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(mockSupabaseClient.from).toHaveBeenCalledWith('widget_instances');
      expect(mockSelect).toHaveBeenCalledWith('*');
      expect(mockEq).toHaveBeenCalledWith('canvas_id', mockCanvasId);
      expect(mockOrder).toHaveBeenCalledWith('z_index', { ascending: true });
      expect(instances).toHaveLength(1);
      expect(instances[0].id).toBe(mockWidgetId);
    });

    it('should sync loaded state to widget state store', async () => {
      const mockRows = [createMockRow({ state: { loaded: 'data' } })];
      const mockOrder = vi.fn().mockResolvedValue({ data: mockRows, error: null });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockSupabaseClient.from.mockReturnValue({
        select: mockSelect,
      } as any);

      await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(mockSetWidgetState).toHaveBeenCalledWith(
        mockWidgetId,
        { loaded: 'data' },
        {
          canvasId: mockCanvasId,
          widgetDefId: mockWidgetDefId,
        }
      );
    });

    it('should handle empty result set', async () => {
      const mockOrder = vi.fn().mockResolvedValue({ data: [], error: null });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockSupabaseClient.from.mockReturnValue({
        select: mockSelect,
      } as any);

      const instances = await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(instances).toEqual([]);
    });

    it('should handle database error gracefully', async () => {
      const mockOrder = vi.fn().mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
      });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockSupabaseClient.from.mockReturnValue({
        select: mockSelect,
      } as any);

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const instances = await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(instances).toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should handle exception during load', async () => {
      mockSupabaseClient.from.mockImplementation(() => {
        throw new Error('Network error');
      });

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const instances = await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(instances).toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should convert database row to instance with all fields', async () => {
      const mockRow = createMockRow({
        version: '2.0.0',
        name: 'Test Widget',
        group_id: 'group-abc',
        parent_id: 'parent-xyz',
        is_container: true,
        child_ids: ['child-1'],
        content_width: 600,
        content_height: 700,
        flip_x: true,
        flip_y: false,
        aspect_locked: true,
        crop_top: 5,
        crop_right: 10,
        crop_bottom: 15,
        crop_left: 20,
      });
      const mockOrder = vi.fn().mockResolvedValue({ data: [mockRow], error: null });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockSupabaseClient.from.mockReturnValue({
        select: mockSelect,
      } as any);

      const instances = await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(instances[0]).toMatchObject({
        version: '2.0.0',
        name: 'Test Widget',
        groupId: 'group-abc',
        parentId: 'parent-xyz',
        isContainer: true,
        childIds: ['child-1'],
        contentSize: { width: 600, height: 700 },
        flipX: true,
        flipY: false,
        aspectLocked: true,
        crop: {
          top: 5,
          right: 10,
          bottom: 15,
          left: 20,
        },
      });
    });

    it('should not include crop if all values are zero', async () => {
      const mockRow = createMockRow({
        crop_top: 0,
        crop_right: 0,
        crop_bottom: 0,
        crop_left: 0,
      });
      const mockOrder = vi.fn().mockResolvedValue({ data: [mockRow], error: null });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockSupabaseClient.from.mockReturnValue({
        select: mockSelect,
      } as any);

      const instances = await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(instances[0].crop).toBeUndefined();
    });

    it('should not sync state if empty', async () => {
      const mockRow = createMockRow({ state: {} });
      const mockOrder = vi.fn().mockResolvedValue({ data: [mockRow], error: null });
      const mockEq = vi.fn().mockReturnValue({ order: mockOrder });
      const mockSelect = vi.fn().mockReturnValue({ eq: mockEq });
      mockSupabaseClient.from.mockReturnValue({
        select: mockSelect,
      } as any);

      await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(mockSetWidgetState).not.toHaveBeenCalled();
    });
  });

  // ==================
  // Instance Save Tests
  // ==================

  describe('Instance Saving', () => {
    it('should save instance immediately when immediate flag is true', async () => {
      const instance = createMockInstance();
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockUpsert).toHaveBeenCalled();
      expect(mockSetWidgetState).toHaveBeenCalledWith(
        mockWidgetId,
        { foo: 'bar' },
        expect.any(Object)
      );
    });

    it('should debounce save when immediate flag is false', async () => {
      const instance = createMockInstance();
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, false);

      // Should not be called immediately
      expect(mockUpsert).not.toHaveBeenCalled();

      // Fast-forward time to trigger debounce
      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpsert).toHaveBeenCalled();
    });

    it('should cancel previous debounced save when called again', async () => {
      const instance = createMockInstance();
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, false);
      await vi.advanceTimersByTimeAsync(250);

      saveWidgetInstance({ ...instance, width: 500 }, mockUserId, false);
      await vi.advanceTimersByTimeAsync(250);

      // First save should be cancelled, only 1 call after full debounce
      expect(mockUpsert).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(250);
      expect(mockUpsert).toHaveBeenCalledTimes(1);
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({ width: 500 }),
        expect.any(Object)
      );
    });

    it('should handle save error gracefully', async () => {
      const instance = createMockInstance();
      const mockUpsert = vi.fn().mockResolvedValue({
        error: { message: 'Save failed' },
      });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      saveWidgetInstance(instance, mockUserId, true);

      await vi.runAllTimersAsync();

      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should handle save exception gracefully', async () => {
      const instance = createMockInstance();
      mockSupabaseClient.from.mockImplementation(() => {
        throw new Error('Network error');
      });

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      saveWidgetInstance(instance, mockUserId, true);

      await vi.runAllTimersAsync();

      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should always save to local widget state store', () => {
      const instance = createMockInstance({ state: { test: 'data' } });
      mockSupabaseClient.from.mockReturnValue({
        upsert: vi.fn().mockResolvedValue({ error: null }),
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockSetWidgetState).toHaveBeenCalledWith(
        mockWidgetId,
        { test: 'data' },
        {
          canvasId: mockCanvasId,
          widgetDefId: mockWidgetDefId,
        }
      );
    });
  });

  // ==================
  // Widget State Save Tests
  // ==================

  describe('Widget State Saving', () => {
    it('should save widget state with debounce', async () => {
      const state = { updated: 'state' };
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      const mockEq = vi.fn().mockReturnValue({});
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: mockEq }),
      } as any);

      saveWidgetState(mockWidgetId, state, mockCanvasId, mockWidgetDefId, mockUserId);

      expect(mockUpdate).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          state,
          updated_at: expect.any(String),
        })
      );
      expect(mockEq).toHaveBeenCalledWith('id', mockWidgetId);
    });

    it('should save state to local store before database', async () => {
      const state = { local: 'data' };
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      const mockEq = vi.fn().mockReturnValue({});
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: mockEq }),
      } as any);

      // Save widget state
      saveWidgetState(mockWidgetId, state, mockCanvasId, mockWidgetDefId, mockUserId);

      // The database update should be debounced (not called immediately)
      expect(mockUpdate).not.toHaveBeenCalled();

      // After advancing timers, database should be updated
      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ state })
      );
    });

    it('should cancel previous state save when called again', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetState(mockWidgetId, { v: 1 }, mockCanvasId, mockWidgetDefId, mockUserId);
      await vi.advanceTimersByTimeAsync(250);

      saveWidgetState(mockWidgetId, { v: 2 }, mockCanvasId, mockWidgetDefId, mockUserId);
      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledTimes(1);
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({ state: { v: 2 } })
      );
    });
  });

  // ==================
  // Widget Position Save Tests
  // ==================

  describe('Widget Position Saving', () => {
    it('should save position with debounce', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      const mockEq = vi.fn().mockReturnValue({});
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: mockEq }),
      } as any);

      saveWidgetPosition(mockWidgetId, 150, 250, mockUserId);

      expect(mockUpdate).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          position_x: 150,
          position_y: 250,
          updated_at: expect.any(String),
        })
      );
    });

    it('should batch rapid position updates', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetPosition(mockWidgetId, 100, 100, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetPosition(mockWidgetId, 200, 200, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetPosition(mockWidgetId, 300, 300, mockUserId);
      await vi.advanceTimersByTimeAsync(500);

      // Should only save the last position
      expect(mockUpdate).toHaveBeenCalledTimes(1);
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          position_x: 300,
          position_y: 300,
        })
      );
    });
  });

  // ==================
  // Widget Size Save Tests
  // ==================

  describe('Widget Size Saving', () => {
    it('should save size with debounce', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      const mockEq = vi.fn().mockReturnValue({});
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: mockEq }),
      } as any);

      saveWidgetSize(mockWidgetId, 400, 500, mockUserId);

      expect(mockUpdate).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          width: 400,
          height: 500,
          updated_at: expect.any(String),
        })
      );
    });

    it('should batch rapid size updates', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetSize(mockWidgetId, 100, 100, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetSize(mockWidgetId, 200, 200, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetSize(mockWidgetId, 300, 300, mockUserId);
      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledTimes(1);
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          width: 300,
          height: 300,
        })
      );
    });
  });

  // ==================
  // Widget Rotation Save Tests
  // ==================

  describe('Widget Rotation Saving', () => {
    it('should save rotation with debounce', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      const mockEq = vi.fn().mockReturnValue({});
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: mockEq }),
      } as any);

      saveWidgetRotation(mockWidgetId, 45, mockUserId);

      expect(mockUpdate).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          rotation: 45,
          updated_at: expect.any(String),
        })
      );
    });

    it('should batch rapid rotation updates', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetRotation(mockWidgetId, 10, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetRotation(mockWidgetId, 20, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetRotation(mockWidgetId, 30, mockUserId);
      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledTimes(1);
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          rotation: 30,
        })
      );
    });
  });

  // ==================
  // Widget Z-Index Save Tests
  // ==================

  describe('Widget Z-Index Saving', () => {
    it('should save z-index with debounce', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      const mockEq = vi.fn().mockReturnValue({});
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: mockEq }),
      } as any);

      saveWidgetZIndex(mockWidgetId, 10, mockUserId);

      expect(mockUpdate).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          z_index: 10,
          updated_at: expect.any(String),
        })
      );
    });

    it('should batch rapid z-index updates', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetZIndex(mockWidgetId, 1, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetZIndex(mockWidgetId, 2, mockUserId);
      await vi.advanceTimersByTimeAsync(100);
      saveWidgetZIndex(mockWidgetId, 3, mockUserId);
      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledTimes(1);
      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          z_index: 3,
        })
      );
    });
  });

  // ==================
  // Batch Save Tests
  // ==================

  describe('Batch Instance Saving', () => {
    it('should save all instances in batch', async () => {
      const instances = [
        createMockInstance({ id: 'widget-1' }),
        createMockInstance({ id: 'widget-2' }),
        createMockInstance({ id: 'widget-3' }),
      ];
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      const result = await saveAllWidgetInstances(instances, mockUserId);

      expect(result.success).toBe(true);
      expect(result.savedCount).toBe(3);
      expect(mockUpsert).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: 'widget-1' }),
          expect.objectContaining({ id: 'widget-2' }),
          expect.objectContaining({ id: 'widget-3' }),
        ]),
        { onConflict: 'id' }
      );
    });

    it('should flush pending saves before batch save', async () => {
      const instances = [createMockInstance()];
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
        update: vi.fn().mockReturnValue({ eq: vi.fn() }),
      } as any);

      // Queue a pending save
      saveWidgetPosition(mockWidgetId, 100, 100, mockUserId);

      // Batch save should flush it
      await saveAllWidgetInstances(instances, mockUserId);

      // The pending position save should not execute after this
      const mockUpdate = vi.fn();
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
        upsert: mockUpsert,
      } as any);

      await vi.advanceTimersByTimeAsync(500);

      // Only the batch upsert should have been called, update should not
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('should save all states to local store', async () => {
      const instances = [
        createMockInstance({ id: 'widget-1', state: { a: 1 } }),
        createMockInstance({ id: 'widget-2', state: { b: 2 } }),
      ];
      mockSupabaseClient.from.mockReturnValue({
        upsert: vi.fn().mockResolvedValue({ error: null }),
      } as any);

      await saveAllWidgetInstances(instances, mockUserId);

      expect(mockSetWidgetState).toHaveBeenCalledTimes(2);
      expect(mockSetWidgetState).toHaveBeenCalledWith('widget-1', { a: 1 }, expect.any(Object));
      expect(mockSetWidgetState).toHaveBeenCalledWith('widget-2', { b: 2 }, expect.any(Object));
    });

    it('should handle batch save error', async () => {
      const instances = [createMockInstance()];
      const mockUpsert = vi.fn().mockResolvedValue({
        error: { message: 'Batch save failed' },
      });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await saveAllWidgetInstances(instances, mockUserId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Batch save failed');
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should handle batch save exception', async () => {
      const instances = [createMockInstance()];
      mockSupabaseClient.from.mockImplementation(() => {
        throw new Error('Network error');
      });

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await saveAllWidgetInstances(instances, mockUserId);

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should handle empty instances array', async () => {
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      const result = await saveAllWidgetInstances([], mockUserId);

      expect(result.success).toBe(true);
      expect(result.savedCount).toBe(0);
      expect(mockUpsert).toHaveBeenCalledWith([], { onConflict: 'id' });
    });
  });

  // ==================
  // Instance Deletion Tests
  // ==================

  describe('Instance Deletion', () => {
    it('should delete widget instance from database', async () => {
      const mockEq = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
      } as any);

      const mockRemoveWidgetState = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeWidgetState: mockRemoveWidgetState,
      } as any);

      const result = await deleteWidgetInstance(mockWidgetId);

      expect(result).toBe(true);
      expect(mockRemoveWidgetState).toHaveBeenCalledWith(mockWidgetId);
    });

    it('should remove from local state', async () => {
      const mockRemoveWidgetState = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeWidgetState: mockRemoveWidgetState,
      } as any);

      const mockEq = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
      } as any);

      await deleteWidgetInstance(mockWidgetId);

      expect(mockRemoveWidgetState).toHaveBeenCalledWith(mockWidgetId);
    });

    it('should clear pending saves for deleted instance', async () => {
      const mockEq = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
        update: vi.fn().mockReturnValue({ eq: vi.fn() }),
      } as any);

      const mockRemoveWidgetState = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeWidgetState: mockRemoveWidgetState,
      } as any);

      // Queue some pending saves
      saveWidgetPosition(mockWidgetId, 100, 100, mockUserId);
      saveWidgetSize(mockWidgetId, 200, 200, mockUserId);
      saveWidgetRotation(mockWidgetId, 45, mockUserId);

      // Delete the instance
      await deleteWidgetInstance(mockWidgetId);

      // Advance timers - the saves should not execute
      const mockUpdate = vi.fn();
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
      } as any);

      await vi.advanceTimersByTimeAsync(500);

      // Update should not be called for the deleted widget
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('should handle deletion error gracefully', async () => {
      const mockEq = vi.fn().mockResolvedValue({
        error: { message: 'Delete failed' },
      });
      mockSupabaseClient.from.mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
      } as any);

      const mockRemoveWidgetState = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeWidgetState: mockRemoveWidgetState,
      } as any);

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await deleteWidgetInstance(mockWidgetId);

      expect(result).toBe(false);
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });

    it('should handle deletion exception gracefully', async () => {
      mockSupabaseClient.from.mockImplementation(() => {
        throw new Error('Network error');
      });

      const mockRemoveWidgetState = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeWidgetState: mockRemoveWidgetState,
      } as any);

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await deleteWidgetInstance(mockWidgetId);

      expect(result).toBe(false);
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });

  // ==================
  // Canvas Deletion Tests
  // ==================

  describe('Canvas Widget Deletion', () => {
    it('should delete all widgets for a canvas', async () => {
      const mockEq = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
      } as any);

      const mockRemoveCanvasWidgetStates = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeCanvasWidgetStates: mockRemoveCanvasWidgetStates,
      } as any);

      const result = await deleteCanvasWidgetInstances(mockCanvasId);

      expect(result).toBe(true);
      expect(mockRemoveCanvasWidgetStates).toHaveBeenCalledWith(mockCanvasId);
    });

    it('should remove canvas widgets from local state', async () => {
      const mockRemoveCanvasWidgetStates = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeCanvasWidgetStates: mockRemoveCanvasWidgetStates,
      } as any);

      const mockEq = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
      } as any);

      await deleteCanvasWidgetInstances(mockCanvasId);

      expect(mockRemoveCanvasWidgetStates).toHaveBeenCalledWith(mockCanvasId);
    });

    it('should handle canvas deletion error gracefully', async () => {
      const mockEq = vi.fn().mockResolvedValue({
        error: { message: 'Delete failed' },
      });
      mockSupabaseClient.from.mockReturnValue({
        delete: vi.fn().mockReturnValue({ eq: mockEq }),
      } as any);

      const mockRemoveCanvasWidgetStates = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeCanvasWidgetStates: mockRemoveCanvasWidgetStates,
      } as any);

      const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const result = await deleteCanvasWidgetInstances(mockCanvasId);

      expect(result).toBe(false);
      expect(consoleErrorSpy).toHaveBeenCalled();
      consoleErrorSpy.mockRestore();
    });
  });

  // ==================
  // Local Dev Mode Tests
  // ==================

  describe('Local Dev Mode', () => {
    beforeEach(() => {
      // Set local dev mode
      mockIsLocalDevMode = true;
    });

    it('should return empty array when loading in local mode', async () => {
      const instances = await loadWidgetInstances(mockCanvasId, mockUserId);

      expect(instances).toEqual([]);
      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
    });

    it('should only save to localStorage in local mode', async () => {
      const instance = createMockInstance();
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockSetWidgetState).toHaveBeenCalled();
      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Local mode - saved')
      );
      consoleLogSpy.mockRestore();
    });

    it('should return success for batch save in local mode', async () => {
      const instances = [createMockInstance()];
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      const result = await saveAllWidgetInstances(instances, mockUserId);

      expect(result.success).toBe(true);
      expect(result.savedCount).toBe(1);
      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
      consoleLogSpy.mockRestore();
    });

    it('should return true for delete in local mode', async () => {
      const mockRemoveWidgetState = vi.fn();
      mockUseWidgetStateStore.getState.mockReturnValue({
        removeWidgetState: mockRemoveWidgetState,
      } as any);

      const result = await deleteWidgetInstance(mockWidgetId);

      expect(result).toBe(true);
      expect(mockRemoveWidgetState).toHaveBeenCalledWith(mockWidgetId);
      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
    });

    it('should not save state updates to database in local mode', async () => {
      saveWidgetState(mockWidgetId, { test: 'data' }, mockCanvasId, mockWidgetDefId, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockSetWidgetState).toHaveBeenCalled();
      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
    });

    it('should not save position updates to database in local mode', async () => {
      saveWidgetPosition(mockWidgetId, 100, 100, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
    });

    it('should not save size updates to database in local mode', async () => {
      saveWidgetSize(mockWidgetId, 200, 200, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
    });

    it('should not save rotation updates to database in local mode', async () => {
      saveWidgetRotation(mockWidgetId, 45, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
    });

    it('should not save z-index updates to database in local mode', async () => {
      saveWidgetZIndex(mockWidgetId, 10, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockSupabaseClient.from).not.toHaveBeenCalled();
    });
  });

  // ==================
  // Flush Pending Saves Tests
  // ==================

  describe('Flush Pending Saves', () => {
    it('should clear all pending saves', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      // Queue multiple pending saves
      saveWidgetPosition(mockWidgetId, 100, 100, mockUserId);
      saveWidgetSize(mockWidgetId, 200, 200, mockUserId);
      saveWidgetRotation(mockWidgetId, 45, mockUserId);

      // Flush all pending saves
      flushPendingSaves();

      // Advance timers - nothing should execute
      await vi.advanceTimersByTimeAsync(1000);

      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('should log flush message', () => {
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      flushPendingSaves();

      expect(consoleLogSpy).toHaveBeenCalledWith(
        expect.stringContaining('Flushed pending saves')
      );
      consoleLogSpy.mockRestore();
    });
  });

  // ==================
  // Edge Cases and Error Handling
  // ==================

  describe('Edge Cases', () => {
    it('should handle widget with very large state object', async () => {
      const largeState: Record<string, any> = {};
      for (let i = 0; i < 1000; i++) {
        largeState[`key${i}`] = `value${i}`;
      }

      const instance = createMockInstance({ state: largeState });
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          state: largeState,
        }),
        expect.any(Object)
      );
    });

    it('should handle widget with nested state objects', async () => {
      const nestedState = {
        level1: {
          level2: {
            level3: {
              data: 'deep',
            },
          },
        },
      };

      const instance = createMockInstance({ state: nestedState });
      const mockUpsert = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        upsert: mockUpsert,
      } as any);

      saveWidgetInstance(instance, mockUserId, true);

      expect(mockUpsert).toHaveBeenCalledWith(
        expect.objectContaining({
          state: nestedState,
        }),
        expect.any(Object)
      );
    });

    it('should handle widget with extreme position values', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetPosition(mockWidgetId, -9999, 99999, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          position_x: -9999,
          position_y: 99999,
        })
      );
    });

    it('should handle widget with zero dimensions', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetSize(mockWidgetId, 0, 0, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          width: 0,
          height: 0,
        })
      );
    });

    it('should handle widget with rotation beyond 360 degrees', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetRotation(mockWidgetId, 720, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          rotation: 720,
        })
      );
    });

    it('should handle negative z-index', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetZIndex(mockWidgetId, -5, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          z_index: -5,
        })
      );
    });

    it('should handle multiple rapid updates of different types', async () => {
      const mockUpdate = vi.fn().mockResolvedValue({ error: null });
      mockSupabaseClient.from.mockReturnValue({
        update: mockUpdate.mockReturnValue({ eq: vi.fn() }),
      } as any);

      saveWidgetPosition(mockWidgetId, 100, 100, mockUserId);
      saveWidgetSize(mockWidgetId, 200, 200, mockUserId);
      saveWidgetRotation(mockWidgetId, 45, mockUserId);
      saveWidgetZIndex(mockWidgetId, 5, mockUserId);

      await vi.advanceTimersByTimeAsync(500);

      // Each update type uses a different debounce key, so all should execute
      expect(mockUpdate).toHaveBeenCalledTimes(4);
    });
  });
});

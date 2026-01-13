/**
 * StickerNest v2 - useCollaborationConflicts Tests
 * Comprehensive unit tests for the collaboration conflicts hook including:
 * - Conflict detection using vector clocks
 * - Conflict resolution (local wins, remote wins, dismiss)
 * - Operation tracking
 * - EventBus integration
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react-hooks';
import { useCollaborationConflicts } from '../useCollaborationConflicts';
import type { CollaborationConflict } from '../../components/collaboration/ConflictToast';

// Mock EventBus
const createMockEventBus = () => {
  const subscribers: Array<(event: { type: string; payload?: Record<string, unknown> }) => void> = [];
  return {
    subscribe: vi.fn((callback: (event: { type: string; payload?: Record<string, unknown> }) => void) => {
      subscribers.push(callback);
      return () => {
        const index = subscribers.indexOf(callback);
        if (index > -1) subscribers.splice(index, 1);
      };
    }),
    emit: vi.fn((event: { type: string; scope: string; payload?: unknown }) => {
      subscribers.forEach(cb => cb({ type: event.type, payload: event.payload as Record<string, unknown> }));
    }),
    getSubscribers: () => subscribers,
  };
};

describe('useCollaborationConflicts', () => {
  let mockEventBus: ReturnType<typeof createMockEventBus>;

  beforeEach(() => {
    mockEventBus = createMockEventBus();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Initial State', () => {
    it('should have empty conflicts initially', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      expect(result.current.conflicts).toEqual([]);
      expect(result.current.conflictCount).toBe(0);
    });

    it('should provide all required functions', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      expect(typeof result.current.addConflict).toBe('function');
      expect(typeof result.current.resolveConflict).toBe('function');
      expect(typeof result.current.dismissConflict).toBe('function');
      expect(typeof result.current.clearConflicts).toBe('function');
      expect(typeof result.current.trackLocalOperation).toBe('function');
      expect(typeof result.current.hasConflictForTarget).toBe('function');
    });
  });

  describe('Adding Conflicts', () => {
    it('should add a conflict and return its ID', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      let conflictId: string;
      act(() => {
        conflictId = result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: { x: 100 },
          remoteChange: { x: 200 },
          remoteUserId: 'user-2',
          remoteUserName: 'User 2',
        });
      });

      expect(conflictId!).toMatch(/^conflict_/);
      expect(result.current.conflicts).toHaveLength(1);
      expect(result.current.conflictCount).toBe(1);
    });

    it('should add conflict with correct properties', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      act(() => {
        result.current.addConflict({
          type: 'widget:deleted_while_editing',
          targetId: 'widget-123',
          localChange: { name: 'My Widget' },
          remoteChange: {},
          remoteUserId: 'user-2',
          remoteUserName: 'Alice',
        });
      });

      const conflict = result.current.conflicts[0];
      expect(conflict.type).toBe('widget:deleted_while_editing');
      expect(conflict.targetId).toBe('widget-123');
      expect(conflict.remoteUserId).toBe('user-2');
      expect(conflict.remoteUserName).toBe('Alice');
      expect(conflict.timestamp).toBeGreaterThan(0);
    });

    it('should add multiple conflicts', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      act(() => {
        result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
        result.current.addConflict({
          type: 'widget:move_conflict',
          targetId: 'widget-2',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-3',
        });
      });

      expect(result.current.conflicts).toHaveLength(2);
      expect(result.current.conflictCount).toBe(2);
    });

    it('should call onConflict callback when conflict is added', () => {
      const onConflict = vi.fn();
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1', onConflict })
      );

      act(() => {
        result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
      });

      expect(onConflict).toHaveBeenCalledTimes(1);
      expect(onConflict).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
        })
      );
    });
  });

  describe('Resolving Conflicts', () => {
    it('should resolve conflict with local_wins', () => {
      const onResolve = vi.fn();
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1', onResolve })
      );

      let conflictId: string;
      act(() => {
        conflictId = result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
      });

      act(() => {
        result.current.resolveConflict(conflictId!, 'local_wins');
      });

      // Conflict should be marked as resolved
      const conflict = result.current.conflicts.find(c => c.id === conflictId);
      expect(conflict?.resolution).toBe('local_wins');

      // After animation delay, conflict should be removed
      act(() => {
        vi.advanceTimersByTime(400);
      });

      expect(result.current.conflicts.find(c => c.id === conflictId)).toBeUndefined();
      expect(onResolve).toHaveBeenCalledWith(conflictId, 'local_wins');
    });

    it('should resolve conflict with remote_wins', () => {
      const onResolve = vi.fn();
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1', onResolve })
      );

      let conflictId: string;
      act(() => {
        conflictId = result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
      });

      act(() => {
        result.current.resolveConflict(conflictId!, 'remote_wins');
      });

      const conflict = result.current.conflicts.find(c => c.id === conflictId);
      expect(conflict?.resolution).toBe('remote_wins');
      expect(onResolve).toHaveBeenCalledWith(conflictId, 'remote_wins');
    });

    it('should dismiss conflict', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      let conflictId: string;
      act(() => {
        conflictId = result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
      });

      act(() => {
        result.current.dismissConflict(conflictId!);
      });

      const conflict = result.current.conflicts.find(c => c.id === conflictId);
      expect(conflict?.resolution).toBe('dismissed');
    });
  });

  describe('Clearing Conflicts', () => {
    it('should clear all conflicts', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      act(() => {
        result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
        result.current.addConflict({
          type: 'widget:move_conflict',
          targetId: 'widget-2',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-3',
        });
      });

      expect(result.current.conflicts).toHaveLength(2);

      act(() => {
        result.current.clearConflicts();
      });

      expect(result.current.conflicts).toHaveLength(0);
      expect(result.current.conflictCount).toBe(0);
    });
  });

  describe('Operation Tracking', () => {
    it('should track local operation and return ID', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      let opId: string;
      act(() => {
        opId = result.current.trackLocalOperation({
          targetId: 'widget-1',
          type: 'widget:update',
          data: { x: 100 },
          timestamp: Date.now(),
          vectorClock: {},
        });
      });

      expect(opId!).toMatch(/^conflict_/);
    });
  });

  describe('hasConflictForTarget', () => {
    it('should return true when target has active conflict', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      act(() => {
        result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
      });

      expect(result.current.hasConflictForTarget('widget-1')).toBe(true);
      expect(result.current.hasConflictForTarget('widget-2')).toBe(false);
    });

    it('should return false when conflict is resolved', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      let conflictId: string;
      act(() => {
        conflictId = result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
      });

      act(() => {
        result.current.resolveConflict(conflictId!, 'local_wins');
      });

      expect(result.current.hasConflictForTarget('widget-1')).toBe(false);
    });
  });

  describe('conflictCount', () => {
    it('should count only unresolved conflicts', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({ userId: 'user-1' })
      );

      let conflictId1: string;
      act(() => {
        conflictId1 = result.current.addConflict({
          type: 'widget:concurrent_edit',
          targetId: 'widget-1',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-2',
        });
        result.current.addConflict({
          type: 'widget:move_conflict',
          targetId: 'widget-2',
          localChange: {},
          remoteChange: {},
          remoteUserId: 'user-3',
        });
      });

      expect(result.current.conflictCount).toBe(2);

      act(() => {
        result.current.resolveConflict(conflictId1!, 'local_wins');
      });

      expect(result.current.conflictCount).toBe(1);
    });
  });

  describe('EventBus Integration', () => {
    it('should subscribe to EventBus on mount', () => {
      renderHook(() =>
        useCollaborationConflicts({
          userId: 'user-1',
          eventBus: mockEventBus as any,
        })
      );

      expect(mockEventBus.subscribe).toHaveBeenCalled();
    });

    it('should unsubscribe from EventBus on unmount', () => {
      const { unmount } = renderHook(() =>
        useCollaborationConflicts({
          userId: 'user-1',
          eventBus: mockEventBus as any,
        })
      );

      const initialSubscriberCount = mockEventBus.getSubscribers().length;
      unmount();

      expect(mockEventBus.getSubscribers().length).toBeLessThan(initialSubscriberCount);
    });

    it('should ignore own operations from EventBus', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({
          userId: 'user-1',
          eventBus: mockEventBus as any,
        })
      );

      // Track a local operation first
      act(() => {
        result.current.trackLocalOperation({
          targetId: 'widget-1',
          type: 'widget:update',
          data: { x: 100 },
          timestamp: Date.now(),
          vectorClock: {},
        });
      });

      // Simulate event from same user
      act(() => {
        mockEventBus.emit({
          type: 'collaboration:widget:updated',
          scope: 'canvas',
          payload: {
            widgetId: 'widget-1',
            userId: 'user-1', // Same as local user
            changes: { x: 200 },
            timestamp: Date.now(),
          },
        });
      });

      // Should not create conflict for own operation
      expect(result.current.conflicts).toHaveLength(0);
    });
  });

  describe('Conflict Types', () => {
    const conflictTypes: Array<{
      type: CollaborationConflict['type'];
      description: string;
    }> = [
      { type: 'widget:concurrent_edit', description: 'concurrent edit' },
      { type: 'widget:deleted_while_editing', description: 'deleted while editing' },
      { type: 'widget:move_conflict', description: 'move conflict' },
      { type: 'canvas:concurrent_update', description: 'canvas concurrent update' },
      { type: 'stale_data', description: 'stale data' },
    ];

    conflictTypes.forEach(({ type, description }) => {
      it(`should handle ${description} conflict type`, () => {
        const { result } = renderHook(() =>
          useCollaborationConflicts({ userId: 'user-1' })
        );

        act(() => {
          result.current.addConflict({
            type,
            targetId: 'target-1',
            localChange: {},
            remoteChange: {},
            remoteUserId: 'user-2',
          });
        });

        expect(result.current.conflicts[0].type).toBe(type);
      });
    });
  });

  describe('Custom Concurrency Window', () => {
    it('should use custom concurrency window', () => {
      const { result } = renderHook(() =>
        useCollaborationConflicts({
          userId: 'user-1',
          concurrencyWindow: 5000, // 5 seconds
        })
      );

      // The hook should accept custom concurrency window
      // Testing by checking no errors occur
      act(() => {
        result.current.trackLocalOperation({
          targetId: 'widget-1',
          type: 'widget:update',
          data: {},
          timestamp: Date.now(),
          vectorClock: {},
        });
      });

      expect(result.current.conflicts).toHaveLength(0);
    });
  });
});

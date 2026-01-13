/**
 * StickerNest v2 - Collaboration Conflicts Hook
 * Manages conflict detection and resolution for real-time collaboration
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import { EventBus } from '../runtime/EventBus';
import type { CollaborationConflict, ConflictType } from '../components/collaboration/ConflictToast';

// ============================================
// Types
// ============================================

interface VectorClock {
  [userId: string]: number;
}

interface PendingOperation {
  id: string;
  targetId: string;
  type: string;
  timestamp: number;
  vectorClock: VectorClock;
  data: Record<string, unknown>;
}

interface UseCollaborationConflictsOptions {
  /** Current user ID */
  userId: string;
  /** EventBus for listening to collaboration events */
  eventBus?: EventBus | null;
  /** Time window (ms) to detect concurrent edits */
  concurrencyWindow?: number;
  /** Callback when conflict is detected */
  onConflict?: (conflict: CollaborationConflict) => void;
  /** Callback when conflict is resolved */
  onResolve?: (conflictId: string, resolution: string) => void;
}

interface UseCollaborationConflictsReturn {
  /** Current active conflicts */
  conflicts: CollaborationConflict[];
  /** Add a conflict manually */
  addConflict: (conflict: Omit<CollaborationConflict, 'id' | 'timestamp'>) => string;
  /** Resolve a conflict */
  resolveConflict: (conflictId: string, resolution: 'local_wins' | 'remote_wins' | 'dismiss') => void;
  /** Dismiss a conflict without resolution */
  dismissConflict: (conflictId: string) => void;
  /** Clear all conflicts */
  clearConflicts: () => void;
  /** Track a local operation for conflict detection */
  trackLocalOperation: (operation: Omit<PendingOperation, 'id'>) => string;
  /** Check if there's a conflict for a target */
  hasConflictForTarget: (targetId: string) => boolean;
  /** Get conflict count */
  conflictCount: number;
}

// ============================================
// Hook Implementation
// ============================================

export function useCollaborationConflicts(
  options: UseCollaborationConflictsOptions
): UseCollaborationConflictsReturn {
  const {
    userId,
    eventBus,
    concurrencyWindow = 2000, // 2 seconds
    onConflict,
    onResolve,
  } = options;

  const [conflicts, setConflicts] = useState<CollaborationConflict[]>([]);
  const pendingOperations = useRef<Map<string, PendingOperation>>(new Map());
  const vectorClock = useRef<VectorClock>({ [userId]: 0 });

  // Generate unique ID
  const generateId = useCallback(() => {
    return `conflict_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }, []);

  // Increment local vector clock
  const incrementVectorClock = useCallback(() => {
    vectorClock.current[userId] = (vectorClock.current[userId] || 0) + 1;
    return { ...vectorClock.current };
  }, [userId]);

  // Merge vector clocks
  const mergeVectorClocks = useCallback((local: VectorClock, remote: VectorClock): VectorClock => {
    const merged: VectorClock = { ...local };
    for (const [key, value] of Object.entries(remote)) {
      merged[key] = Math.max(merged[key] || 0, value);
    }
    return merged;
  }, []);

  // Check if vector clocks are concurrent (neither dominates)
  const areConcurrent = useCallback((a: VectorClock, b: VectorClock): boolean => {
    let aGreater = false;
    let bGreater = false;

    const allKeys = new Set([...Object.keys(a), ...Object.keys(b)]);

    for (const key of allKeys) {
      const aVal = a[key] || 0;
      const bVal = b[key] || 0;

      if (aVal > bVal) aGreater = true;
      if (bVal > aVal) bGreater = true;
    }

    // Concurrent if both have some values greater than the other
    return aGreater && bGreater;
  }, []);

  // Add a conflict
  const addConflict = useCallback(
    (conflictData: Omit<CollaborationConflict, 'id' | 'timestamp'>): string => {
      const id = generateId();
      const conflict: CollaborationConflict = {
        ...conflictData,
        id,
        timestamp: Date.now(),
      };

      setConflicts((prev) => [...prev, conflict]);
      onConflict?.(conflict);

      return id;
    },
    [generateId, onConflict]
  );

  // Resolve a conflict
  const resolveConflict = useCallback(
    (conflictId: string, resolution: 'local_wins' | 'remote_wins' | 'dismiss') => {
      setConflicts((prev) =>
        prev.map((c) =>
          c.id === conflictId
            ? { ...c, resolution: resolution === 'dismiss' ? 'dismissed' : resolution }
            : c
        )
      );

      // Remove after a short delay to allow animation
      setTimeout(() => {
        setConflicts((prev) => prev.filter((c) => c.id !== conflictId));
      }, 300);

      onResolve?.(conflictId, resolution);
    },
    [onResolve]
  );

  // Dismiss a conflict
  const dismissConflict = useCallback(
    (conflictId: string) => {
      resolveConflict(conflictId, 'dismiss');
    },
    [resolveConflict]
  );

  // Clear all conflicts
  const clearConflicts = useCallback(() => {
    setConflicts([]);
  }, []);

  // Track a local operation
  const trackLocalOperation = useCallback(
    (operation: Omit<PendingOperation, 'id'>): string => {
      const id = generateId();
      const fullOperation: PendingOperation = {
        ...operation,
        id,
        vectorClock: incrementVectorClock(),
      };

      pendingOperations.current.set(operation.targetId, fullOperation);

      // Clean up old operations after concurrency window
      setTimeout(() => {
        const current = pendingOperations.current.get(operation.targetId);
        if (current?.id === id) {
          pendingOperations.current.delete(operation.targetId);
        }
      }, concurrencyWindow * 2);

      return id;
    },
    [generateId, incrementVectorClock, concurrencyWindow]
  );

  // Check for conflict on target
  const hasConflictForTarget = useCallback(
    (targetId: string): boolean => {
      return conflicts.some((c) => c.targetId === targetId && !c.resolution);
    },
    [conflicts]
  );

  // Detect conflict from remote operation
  const detectConflict = useCallback(
    (
      remoteOperation: {
        type: string;
        targetId: string;
        userId: string;
        userName?: string;
        vectorClock?: VectorClock;
        data: Record<string, unknown>;
        timestamp: number;
      }
    ) => {
      // Don't conflict with own operations
      if (remoteOperation.userId === userId) return;

      const pendingOp = pendingOperations.current.get(remoteOperation.targetId);

      if (pendingOp) {
        const timeDiff = Math.abs(remoteOperation.timestamp - pendingOp.timestamp);

        // Check if operations are within concurrency window
        if (timeDiff <= concurrencyWindow) {
          // Determine conflict type
          let conflictType: ConflictType = 'widget:concurrent_edit';

          if (remoteOperation.type.includes('delete')) {
            conflictType = 'widget:deleted_while_editing';
          } else if (remoteOperation.type.includes('move')) {
            conflictType = 'widget:move_conflict';
          } else if (remoteOperation.type.includes('canvas')) {
            conflictType = 'canvas:concurrent_update';
          }

          // Check vector clocks for true concurrency
          const isConcurrent =
            remoteOperation.vectorClock &&
            areConcurrent(pendingOp.vectorClock, remoteOperation.vectorClock);

          if (isConcurrent || timeDiff <= concurrencyWindow / 2) {
            addConflict({
              type: conflictType,
              targetId: remoteOperation.targetId,
              localChange: pendingOp.data,
              remoteChange: remoteOperation.data,
              remoteUserId: remoteOperation.userId,
              remoteUserName: remoteOperation.userName,
            });
          }
        }
      }

      // Update our vector clock with remote
      if (remoteOperation.vectorClock) {
        vectorClock.current = mergeVectorClocks(
          vectorClock.current,
          remoteOperation.vectorClock
        );
      }
    },
    [userId, concurrencyWindow, areConcurrent, addConflict, mergeVectorClocks]
  );

  // Listen for collaboration events
  useEffect(() => {
    if (!eventBus) return;

    const handleCollaborationEvent = (event: { type: string; payload?: Record<string, unknown> }) => {
      if (!event.type.startsWith('collaboration:')) return;

      const payload = event.payload as {
        widgetId?: string;
        canvasId?: string;
        userId?: string;
        userName?: string;
        changes?: Record<string, unknown>;
        vectorClock?: VectorClock;
        timestamp?: number;
      } | undefined;

      if (!payload) return;

      const targetId = payload.widgetId || payload.canvasId || '';
      const remoteUserId = payload.userId || '';

      if (targetId && remoteUserId && remoteUserId !== userId) {
        detectConflict({
          type: event.type,
          targetId,
          userId: remoteUserId,
          userName: payload.userName,
          vectorClock: payload.vectorClock,
          data: payload.changes || payload,
          timestamp: payload.timestamp || Date.now(),
        });
      }
    };

    const unsubscribe = eventBus.subscribe(handleCollaborationEvent);

    return () => {
      unsubscribe();
    };
  }, [eventBus, userId, detectConflict]);

  return {
    conflicts,
    addConflict,
    resolveConflict,
    dismissConflict,
    clearConflicts,
    trackLocalOperation,
    hasConflictForTarget,
    conflictCount: conflicts.filter((c) => !c.resolution).length,
  };
}

export default useCollaborationConflicts;

/**
 * StickerNest v2 - Collaboration Conflict Provider
 * Provides conflict detection and UI for canvas collaboration
 */

import React, { createContext, useContext, useCallback, useMemo } from 'react';
import { useCollaborationConflicts } from '../../hooks/useCollaborationConflicts';
import { ConflictToastContainer, type CollaborationConflict } from './ConflictToast';
import { EventBus } from '../../runtime/EventBus';
import { useCanvasStore } from '../../state/useCanvasStore';
import { CollaborationService } from '../../services/collaboration/CollaborationService';

// ============================================
// Context Types
// ============================================

interface CollaborationConflictContextValue {
  /** Current active conflicts */
  conflicts: CollaborationConflict[];
  /** Number of unresolved conflicts */
  conflictCount: number;
  /** Track a local operation for conflict detection */
  trackOperation: (targetId: string, type: string, data: Record<string, unknown>) => void;
  /** Check if a target has an active conflict */
  hasConflict: (targetId: string) => boolean;
  /** Resolve a conflict */
  resolveConflict: (conflictId: string, resolution: 'local_wins' | 'remote_wins' | 'dismiss') => void;
  /** Clear all conflicts */
  clearConflicts: () => void;
}

const CollaborationConflictContext = createContext<CollaborationConflictContextValue | null>(null);

// ============================================
// Provider Props
// ============================================

interface CollaborationConflictProviderProps {
  children: React.ReactNode;
  /** Current user ID */
  userId: string;
  /** EventBus for collaboration events */
  eventBus?: EventBus | null;
  /** Whether to show conflict toasts */
  showToasts?: boolean;
  /** Callback when conflict is detected */
  onConflict?: (conflict: CollaborationConflict) => void;
  /** Callback when conflict is resolved */
  onResolve?: (conflictId: string, resolution: string) => void;
}

// ============================================
// Provider Component
// ============================================

export const CollaborationConflictProvider: React.FC<CollaborationConflictProviderProps> = ({
  children,
  userId,
  eventBus,
  showToasts = true,
  onConflict,
  onResolve,
}) => {
  const updateWidget = useCanvasStore(state => state.updateWidget);

  const handleConflict = useCallback(
    (conflict: CollaborationConflict) => {
      console.log('[CollaborationConflict] Detected:', conflict);
      onConflict?.(conflict);

      // Emit event for other listeners
      eventBus?.emit({
        type: 'collaboration:conflict:detected',
        scope: 'canvas',
        payload: conflict,
      });
    },
    [eventBus, onConflict]
  );

  const handleResolve = useCallback(
    (conflictId: string, resolution: string) => {
      console.log('[CollaborationConflict] Resolved:', conflictId, resolution);
      onResolve?.(conflictId, resolution);

      // Emit event for other listeners
      eventBus?.emit({
        type: 'collaboration:conflict:resolved',
        scope: 'canvas',
        payload: { conflictId, resolution },
      });
    },
    [eventBus, onResolve]
  );

  const {
    conflicts,
    resolveConflict,
    dismissConflict,
    clearConflicts,
    trackLocalOperation,
    hasConflictForTarget,
    conflictCount,
  } = useCollaborationConflicts({
    userId,
    eventBus,
    onConflict: handleConflict,
    onResolve: handleResolve,
  });

  // Handle conflict resolution with actual data application
  const handleResolveConflict = useCallback(
    (conflictId: string, resolution: 'local_wins' | 'remote_wins' | 'dismiss') => {
      const conflict = conflicts.find((c) => c.id === conflictId);

      if (conflict && resolution !== 'dismiss') {
        // Apply the winning change
        if (resolution === 'local_wins') {
          // Re-apply local changes (they should already be applied)
          // Just broadcast to override remote
          if (conflict.type.includes('widget')) {
            CollaborationService.broadcastWidgetUpdate(
              conflict.targetId,
              conflict.localChange
            );
          } else if (conflict.type.includes('canvas')) {
            CollaborationService.broadcastCanvasUpdate(
              conflict.localChange as { name?: string; description?: string }
            );
          }
        } else if (resolution === 'remote_wins') {
          // Apply remote changes locally
          if (conflict.type.includes('widget')) {
            updateWidget(conflict.targetId, conflict.remoteChange);
          }
          // Canvas updates would need extended store access
        }
      }

      resolveConflict(conflictId, resolution);
    },
    [conflicts, resolveConflict, updateWidget]
  );

  // Track operation wrapper
  const trackOperation = useCallback(
    (targetId: string, type: string, data: Record<string, unknown>) => {
      trackLocalOperation({
        targetId,
        type,
        data,
        timestamp: Date.now(),
        vectorClock: {},
      });
    },
    [trackLocalOperation]
  );

  const contextValue = useMemo<CollaborationConflictContextValue>(
    () => ({
      conflicts,
      conflictCount,
      trackOperation,
      hasConflict: hasConflictForTarget,
      resolveConflict: handleResolveConflict,
      clearConflicts,
    }),
    [
      conflicts,
      conflictCount,
      trackOperation,
      hasConflictForTarget,
      handleResolveConflict,
      clearConflicts,
    ]
  );

  return (
    <CollaborationConflictContext.Provider value={contextValue}>
      {children}
      {showToasts && conflicts.length > 0 && (
        <ConflictToastContainer
          conflicts={conflicts.filter((c) => !c.resolution)}
          onResolve={handleResolveConflict}
          onDismiss={dismissConflict}
        />
      )}
    </CollaborationConflictContext.Provider>
  );
};

// ============================================
// Hook to use context
// ============================================

export function useCollaborationConflictContext(): CollaborationConflictContextValue {
  const context = useContext(CollaborationConflictContext);

  if (!context) {
    // Return a no-op implementation when not inside provider
    return {
      conflicts: [],
      conflictCount: 0,
      trackOperation: () => {},
      hasConflict: () => false,
      resolveConflict: () => {},
      clearConflicts: () => {},
    };
  }

  return context;
}

export default CollaborationConflictProvider;

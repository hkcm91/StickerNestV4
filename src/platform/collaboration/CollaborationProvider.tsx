/**
 * StickerNest v5 - Collaboration Provider
 *
 * React context and hooks for real-time collaboration features.
 * Provides unified access to presence, cursor, and sync services.
 *
 * Usage:
 * ```tsx
 * // Wrap your canvas with the provider
 * <CollaborationProvider canvasId={canvasId}>
 *   <Canvas />
 * </CollaborationProvider>
 *
 * // Use hooks in child components
 * const { participants, cursors } = useCollaboration();
 * const { updatePresence } = usePresence();
 * const { updateCursor } = useCursors();
 * ```
 *
 * @module platform/collaboration/CollaborationProvider
 * @version 5.0.0
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import type { PlatformError } from '../types';
import type {
  CollaborationSession,
  Participant,
  ParticipantId,
  ParticipantUser,
  PresenceState,
  CursorPosition,
  CursorRenderHint,
  Selection,
  EditOperation,
  CollaborationConfig,
  CollaborationContextValue,
} from './types';
import { PresenceService, getPresenceService, resetPresenceService } from './PresenceService';
import { CursorService, getCursorService, resetCursorService } from './CursorService';
import { SyncService, getSyncService, resetSyncService } from './SyncService';

// ============================================================================
// Context
// ============================================================================

/**
 * Collaboration context
 */
const CollaborationContext = createContext<CollaborationContextValue | null>(null);

// ============================================================================
// Provider Props
// ============================================================================

export interface CollaborationProviderProps {
  /** Canvas ID to collaborate on */
  canvasId: string;
  /** Current user information */
  user: ParticipantUser;
  /** Optional configuration */
  config?: Partial<CollaborationConfig>;
  /** Auto-join session on mount (default: true) */
  autoJoin?: boolean;
  /** Called when session is joined */
  onSessionJoined?: (session: CollaborationSession) => void;
  /** Called when session is left */
  onSessionLeft?: () => void;
  /** Called when an operation is received from another participant */
  onOperationReceived?: (operation: EditOperation) => void;
  /** Called when connection state changes */
  onConnectionChange?: (isConnected: boolean) => void;
  /** Children */
  children: React.ReactNode;
}

// ============================================================================
// Provider Component
// ============================================================================

/**
 * Collaboration provider component
 *
 * Wraps canvas components to enable real-time collaboration features.
 */
export function CollaborationProvider({
  canvasId,
  user,
  config,
  autoJoin = true,
  onSessionJoined,
  onSessionLeft,
  onOperationReceived,
  onConnectionChange,
  children,
}: CollaborationProviderProps): React.ReactElement {
  // Services
  const presenceServiceRef = useRef<PresenceService | null>(null);
  const cursorServiceRef = useRef<CursorService | null>(null);
  const syncServiceRef = useRef<SyncService | null>(null);

  // State
  const [session, setSession] = useState<CollaborationSession | null>(null);
  const [localParticipant, setLocalParticipant] = useState<Participant | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [cursors, setCursors] = useState<Map<ParticipantId, CursorRenderHint>>(new Map());
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<PlatformError | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Initialize services
  useEffect(() => {
    presenceServiceRef.current = getPresenceService(config);
    cursorServiceRef.current = getCursorService(presenceServiceRef.current, config);
    syncServiceRef.current = getSyncService(presenceServiceRef.current, config);

    return () => {
      // Services are singletons, don't dispose on unmount
      // They'll be reset when needed
    };
  }, [config]);

  // Join session
  const joinSession = useCallback(async () => {
    if (!presenceServiceRef.current || !cursorServiceRef.current || !syncServiceRef.current) {
      return;
    }

    setIsConnecting(true);
    setConnectionError(null);

    try {
      // Join presence session
      const result = await presenceServiceRef.current.joinSession(canvasId, user);

      if (!result.success) {
        setConnectionError(result.error || null);
        setIsConnecting(false);
        return;
      }

      // Initialize cursor service
      await cursorServiceRef.current.initialize(canvasId);

      // Initialize sync service
      await syncServiceRef.current.initialize(canvasId);

      // Request full sync
      await syncServiceRef.current.requestFullSync();

      // Update state
      const sessionData = presenceServiceRef.current.getSession();
      setSession(sessionData);
      setLocalParticipant(result.data!);
      setParticipants(presenceServiceRef.current.getParticipants());
      setIsConnected(true);
      setIsConnecting(false);

      // Notify callback
      if (sessionData) {
        onSessionJoined?.(sessionData);
      }
      onConnectionChange?.(true);
    } catch (error) {
      console.error('[CollaborationProvider] Failed to join session:', error);
      setConnectionError({
        code: 'JOIN_FAILED',
        message: error instanceof Error ? error.message : 'Failed to join session',
        recoverable: true,
      });
      setIsConnecting(false);
    }
  }, [canvasId, user, onSessionJoined, onConnectionChange]);

  // Leave session
  const leaveSession = useCallback(async () => {
    if (!presenceServiceRef.current) return;

    try {
      await presenceServiceRef.current.leaveSession();

      // Reset state
      setSession(null);
      setLocalParticipant(null);
      setParticipants([]);
      setCursors(new Map());
      setIsConnected(false);

      // Notify callback
      onSessionLeft?.();
      onConnectionChange?.(false);
    } catch (error) {
      console.error('[CollaborationProvider] Failed to leave session:', error);
    }
  }, [onSessionLeft, onConnectionChange]);

  // Auto-join on mount
  useEffect(() => {
    if (autoJoin && canvasId && user) {
      joinSession();
    }

    return () => {
      // Leave session on unmount
      if (presenceServiceRef.current?.getSession()) {
        presenceServiceRef.current.leaveSession().catch(() => {
          // Ignore errors during cleanup
        });
      }
    };
  }, [autoJoin, canvasId, user, joinSession]);

  // Subscribe to presence events
  useEffect(() => {
    if (!presenceServiceRef.current) return;

    const presenceService = presenceServiceRef.current;

    const unsubJoined = presenceService.onParticipantJoined((participant) => {
      setParticipants(presenceService.getParticipants());
    });

    const unsubLeft = presenceService.onParticipantLeft(() => {
      setParticipants(presenceService.getParticipants());
    });

    const unsubUpdated = presenceService.onPresenceUpdated(() => {
      setParticipants(presenceService.getParticipants());
    });

    return () => {
      unsubJoined();
      unsubLeft();
      unsubUpdated();
    };
  }, []);

  // Subscribe to cursor events
  useEffect(() => {
    if (!cursorServiceRef.current) return;

    const cursorService = cursorServiceRef.current;

    const unsubMoved = cursorService.onCursorMoved(() => {
      setCursors(cursorService.getCursors());
    });

    const unsubHidden = cursorService.onCursorHidden(() => {
      setCursors(cursorService.getCursors());
    });

    return () => {
      unsubMoved();
      unsubHidden();
    };
  }, []);

  // Subscribe to sync events
  useEffect(() => {
    if (!syncServiceRef.current) return;

    const syncService = syncServiceRef.current;

    const unsubReceived = syncService.onOperationReceived((operation) => {
      onOperationReceived?.(operation);

      // Update undo/redo state
      setCanUndo(syncService.canUndo());
      setCanRedo(syncService.canRedo());
    });

    const unsubApplied = syncService.onOperationApplied(() => {
      // Update undo/redo state
      setCanUndo(syncService.canUndo());
      setCanRedo(syncService.canRedo());
    });

    return () => {
      unsubReceived();
      unsubApplied();
    };
  }, [onOperationReceived]);

  // Update presence
  const updatePresence = useCallback((presence: Partial<PresenceState>) => {
    presenceServiceRef.current?.updatePresence(presence);
  }, []);

  // Update cursor
  const updateCursor = useCallback((position: CursorPosition | null) => {
    if (position) {
      cursorServiceRef.current?.updateCursor(position);
    } else {
      cursorServiceRef.current?.hideCursor();
    }
  }, []);

  // Update selection
  const updateSelection = useCallback((selection: Selection | null) => {
    presenceServiceRef.current?.updatePresence({ selection });
  }, []);

  // Broadcast operation
  const broadcastOperation = useCallback(
    async (operation: Omit<EditOperation, 'id' | 'vectorClock' | 'serverTimestamp'>) => {
      const result = await syncServiceRef.current?.broadcastOperation(operation);
      if (!result?.success) {
        console.error('[CollaborationProvider] Failed to broadcast operation:', result?.error);
      }
    },
    []
  );

  // Undo
  const undo = useCallback(async () => {
    await syncServiceRef.current?.undo();
    setCanUndo(syncServiceRef.current?.canUndo() ?? false);
    setCanRedo(syncServiceRef.current?.canRedo() ?? false);
  }, []);

  // Redo
  const redo = useCallback(async () => {
    await syncServiceRef.current?.redo();
    setCanUndo(syncServiceRef.current?.canUndo() ?? false);
    setCanRedo(syncServiceRef.current?.canRedo() ?? false);
  }, []);

  // Context value
  const contextValue = useMemo<CollaborationContextValue>(
    () => ({
      session,
      localParticipant,
      participants,
      cursors,
      isConnected,
      isConnecting,
      connectionError,
      joinSession,
      leaveSession,
      updatePresence,
      updateCursor,
      updateSelection,
      broadcastOperation,
      undo,
      redo,
      canUndo,
      canRedo,
    }),
    [
      session,
      localParticipant,
      participants,
      cursors,
      isConnected,
      isConnecting,
      connectionError,
      joinSession,
      leaveSession,
      updatePresence,
      updateCursor,
      updateSelection,
      broadcastOperation,
      undo,
      redo,
      canUndo,
      canRedo,
    ]
  );

  return (
    <CollaborationContext.Provider value={contextValue}>
      {children}
    </CollaborationContext.Provider>
  );
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * Hook to access full collaboration context
 */
export function useCollaboration(): CollaborationContextValue {
  const context = useContext(CollaborationContext);
  if (!context) {
    throw new Error('useCollaboration must be used within a CollaborationProvider');
  }
  return context;
}

/**
 * Hook for presence-specific functionality
 */
export function usePresence() {
  const { localParticipant, participants, updatePresence, isConnected } = useCollaboration();

  const setStatus = useCallback(
    (status: PresenceState['status']) => {
      updatePresence({ status });
    },
    [updatePresence]
  );

  const setActiveTool = useCallback(
    (tool: string | undefined) => {
      updatePresence({ activeTool: tool });
    },
    [updatePresence]
  );

  const setEditingWidget = useCallback(
    (widgetId: string | undefined) => {
      updatePresence({ editingWidgetId: widgetId });
    },
    [updatePresence]
  );

  const setTyping = useCallback(
    (isTyping: boolean) => {
      updatePresence({ isTyping });
    },
    [updatePresence]
  );

  return {
    localParticipant,
    participants,
    remoteParticipants: useMemo(
      () => participants.filter((p) => !p.isLocal),
      [participants]
    ),
    isConnected,
    updatePresence,
    setStatus,
    setActiveTool,
    setEditingWidget,
    setTyping,
  };
}

/**
 * Hook for cursor-specific functionality
 */
export function useCursors() {
  const { cursors, updateCursor, localParticipant } = useCollaboration();

  const remoteCursors = useMemo(() => {
    const remote = new Map(cursors);
    if (localParticipant) {
      remote.delete(localParticipant.id);
    }
    return remote;
  }, [cursors, localParticipant]);

  const hideCursor = useCallback(() => {
    updateCursor(null);
  }, [updateCursor]);

  return {
    cursors: remoteCursors,
    cursorList: useMemo(() => Array.from(remoteCursors.values()), [remoteCursors]),
    updateCursor,
    hideCursor,
  };
}

/**
 * Hook for collaborative editing
 */
export function useCollaborativeEdit() {
  const { broadcastOperation, undo, redo, canUndo, canRedo } = useCollaboration();

  const createWidget = useCallback(
    async (widget: {
      id: string;
      widgetDefId: string;
      position: { x: number; y: number };
      width: number;
      height: number;
      zIndex: number;
      rotation?: number;
      state?: Record<string, unknown>;
    }) => {
      await broadcastOperation({
        type: 'widget:create',
        targetId: widget.id,
        participantId: '', // Will be set by service
        clientTimestamp: Date.now(),
        payload: {
          type: 'widget:create',
          widget,
        },
        undoable: true,
      });
    },
    [broadcastOperation]
  );

  const updateWidget = useCallback(
    async (widgetId: string, changes: Record<string, unknown>, previousValues?: Record<string, unknown>) => {
      await broadcastOperation({
        type: 'widget:update',
        targetId: widgetId,
        participantId: '',
        clientTimestamp: Date.now(),
        payload: {
          type: 'widget:update',
          widgetId,
          changes,
          previousValues,
        },
        undoable: !!previousValues,
      });
    },
    [broadcastOperation]
  );

  const deleteWidget = useCallback(
    async (widgetId: string, snapshot?: Record<string, unknown>) => {
      await broadcastOperation({
        type: 'widget:delete',
        targetId: widgetId,
        participantId: '',
        clientTimestamp: Date.now(),
        payload: {
          type: 'widget:delete',
          widgetId,
          snapshot,
        },
        undoable: !!snapshot,
      });
    },
    [broadcastOperation]
  );

  const moveWidget = useCallback(
    async (widgetId: string, position: { x: number; y: number }, previousPosition?: { x: number; y: number }) => {
      await broadcastOperation({
        type: 'widget:move',
        targetId: widgetId,
        participantId: '',
        clientTimestamp: Date.now(),
        payload: {
          type: 'widget:move',
          widgetId,
          position,
          previousPosition,
        },
        undoable: !!previousPosition,
      });
    },
    [broadcastOperation]
  );

  const resizeWidget = useCallback(
    async (
      widgetId: string,
      dimensions: { width: number; height: number },
      previousDimensions?: { width: number; height: number }
    ) => {
      await broadcastOperation({
        type: 'widget:resize',
        targetId: widgetId,
        participantId: '',
        clientTimestamp: Date.now(),
        payload: {
          type: 'widget:resize',
          widgetId,
          dimensions,
          previousDimensions,
        },
        undoable: !!previousDimensions,
      });
    },
    [broadcastOperation]
  );

  const updateWidgetState = useCallback(
    async (
      widgetId: string,
      state: Record<string, unknown>,
      previousState?: Record<string, unknown>,
      partial = true
    ) => {
      await broadcastOperation({
        type: 'widget:state',
        targetId: widgetId,
        participantId: '',
        clientTimestamp: Date.now(),
        payload: {
          type: 'widget:state',
          widgetId,
          state,
          previousState,
          partial,
        },
        undoable: !!previousState,
      });
    },
    [broadcastOperation]
  );

  return {
    createWidget,
    updateWidget,
    deleteWidget,
    moveWidget,
    resizeWidget,
    updateWidgetState,
    undo,
    redo,
    canUndo,
    canRedo,
  };
}

/**
 * Hook to get a specific participant
 */
export function useParticipant(participantId: ParticipantId): Participant | undefined {
  const { participants } = useCollaboration();
  return useMemo(
    () => participants.find((p) => p.id === participantId),
    [participants, participantId]
  );
}

/**
 * Hook to track who's editing a specific widget
 */
export function useWidgetEditors(widgetId: string): Participant[] {
  const { participants } = useCollaboration();
  return useMemo(
    () => participants.filter((p) => p.presence.editingWidgetId === widgetId && !p.isLocal),
    [participants, widgetId]
  );
}

/**
 * Hook to check if a widget is being edited by someone else
 */
export function useIsWidgetLocked(widgetId: string): { isLocked: boolean; lockedBy: Participant | null } {
  const editors = useWidgetEditors(widgetId);

  return useMemo(
    () => ({
      isLocked: editors.length > 0,
      lockedBy: editors[0] || null,
    }),
    [editors]
  );
}

// ============================================================================
// Exports
// ============================================================================

export { CollaborationContext };

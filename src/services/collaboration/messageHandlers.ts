/**
 * StickerNest v2 - Collaboration Message Handlers
 * Handlers for incoming WebSocket messages.
 */

import { useCollaborationStore, type CollaboratorRole } from '../../state/useCollaborationStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useCanvasExtendedStore } from '../../state/useCanvasExtendedStore';
import { EventBus } from '../../runtime/EventBus';
import type { WSMessage, RemoteUser, CollaborationConfig, CollaborationEventType } from './types';
import { logOperation, type CanvasOperationType } from './canvasOperationsService';

type EventEmitter = (event: { type: CollaborationEventType; data?: unknown }) => void;

export interface MessageHandlerContext {
  config: CollaborationConfig | null;
  remoteUsers: Map<string, RemoteUser>;
  currentCanvasId: string | null;
  eventBus: EventBus | null;
  emitEvent: EventEmitter;
  pendingAcks: Map<string, { resolve: () => void; reject: (err: Error) => void }>;
  startHeartbeat: () => void;
  flushMessageQueue: () => void;
}

/**
 * Handle ACK messages
 */
export function handleAck(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const originalId = message.originalMessageId as string;
  const success = message.success as boolean;

  // Handle auth acknowledgment
  if (originalId === 'auth' || message.id === 'auth') {
    const pending = context.pendingAcks.get('auth');
    if (pending) {
      const authStore = useCollaborationStore.getState();
      if (success !== false) {
        authStore.setConnectionStatus('connected');
        authStore.updateLocalUser({ connectionQuality: 'excellent' });
        context.startHeartbeat();
        context.flushMessageQueue();
        context.emitEvent({ type: 'connected' });
        pending.resolve();
      } else {
        authStore.setConnectionStatus('error', 'Authentication failed');
        pending.reject(new Error('Authentication failed'));
      }
      context.pendingAcks.delete('auth');
    }
  }

  // Handle other acks
  const pending = context.pendingAcks.get(originalId);
  if (pending) {
    pending.resolve();
    context.pendingAcks.delete(originalId);
  }
}

/**
 * Handle error messages
 */
export function handleError(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  console.error('[CollaborationService] Server error:', message.code, message.message);
  context.emitEvent({ type: 'error', data: { code: message.code, message: message.message } });
}

/**
 * Handle presence join
 */
export function handlePresenceJoin(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const user = message.user as { id: string; username: string; color: string };
  if (!user || user.id === context.config?.user.id) return;

  const remoteUser: RemoteUser = {
    id: user.id,
    username: user.username,
    color: user.color,
  };

  context.remoteUsers.set(user.id, remoteUser);

  const store = useCollaborationStore.getState();
  store.addCollaborator({
    id: user.id,
    displayName: user.username,
    color: user.color,
    role: 'viewer' as CollaboratorRole,
    isLocal: false,
    lastActivity: Date.now(),
    isActive: true,
    currentCanvasId: context.currentCanvasId || undefined,
    deviceType: 'desktop',
    connectionQuality: 'good',
  });

  context.emitEvent({ type: 'user:joined', data: remoteUser });
  console.log('[CollaborationService] User joined:', user.username);
}

/**
 * Handle presence leave
 */
export function handlePresenceLeave(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const userId = message.userId as string;
  if (!userId) return;

  const user = context.remoteUsers.get(userId);
  context.remoteUsers.delete(userId);

  const store = useCollaborationStore.getState();
  store.removeCollaborator(userId);

  context.emitEvent({ type: 'user:left', data: { userId, username: user?.username } });
  console.log('[CollaborationService] User left:', userId);
}

/**
 * Handle presence update
 */
export function handlePresenceUpdate(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const userId = message.userId as string;
  if (!userId || userId === context.config?.user.id) return;

  const user = context.remoteUsers.get(userId);
  if (!user) return;

  // Update cursor
  if (message.cursor) {
    user.cursor = message.cursor as { x: number; y: number };
    context.emitEvent({ type: 'cursor:moved', data: { userId, cursor: user.cursor } });
  }

  // Update selection
  if (message.selectedIds) {
    user.selectedIds = message.selectedIds as string[];
    context.emitEvent({ type: 'selection:changed', data: { userId, selectedIds: user.selectedIds } });
  }

  // Update collaboration store
  const store = useCollaborationStore.getState();
  store.updateCollaborator(userId, { lastActivity: Date.now(), isActive: true });
}

/**
 * Handle remote widget create
 */
export function handleRemoteWidgetCreate(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const widget = message.widget as {
    id: string;
    widgetDefId: string;
    position: { x: number; y: number };
    width: number;
    height: number;
    zIndex: number;
    rotation?: number;
    sizePreset?: string;
    state?: Record<string, unknown>;
    isLocked?: boolean;
    isVisible?: boolean;
  };

  if (!widget) return;

  // Update canvas store to add the widget locally
  const canvasStore = useCanvasStore.getState();
  const currentCanvasId = context.currentCanvasId;

  if (currentCanvasId) {
    canvasStore.addWidget({
      id: widget.id,
      widgetDefId: widget.widgetDefId,
      canvasId: currentCanvasId,
      position: widget.position,
      width: widget.width,
      height: widget.height,
      zIndex: widget.zIndex,
      rotation: widget.rotation ?? 0,
      sizePreset: (widget.sizePreset as 'auto' | 'sm' | 'md' | 'lg' | 'xl') ?? 'auto',
      state: widget.state ?? {},
      isLocked: widget.isLocked ?? false,
      isVisible: widget.isVisible ?? true,
    });

    // Persist operation to database
    logOperation({
      canvasId: currentCanvasId,
      operationType: 'widget:create' as CanvasOperationType,
      targetId: widget.id,
      vectorClock: {},
      payload: { data: widget },
      userId: message.userId as string | undefined,
      sessionId: message.sessionId as string | undefined,
      clientTimestamp: message.timestamp ? new Date(message.timestamp).toISOString() : undefined,
    }).catch((err) => console.warn('[MessageHandlers] Failed to log widget:create operation:', err));
  }

  context.emitEvent({ type: 'widget:created', data: widget });

  context.eventBus?.emit({
    type: 'collaboration:widget:created',
    scope: 'canvas',
    payload: widget,
  });
}

/**
 * Handle remote widget update
 */
export function handleRemoteWidgetUpdate(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const widgetId = message.widgetId as string;
  const changes = message.changes as Record<string, unknown>;

  if (!widgetId || !changes) return;

  // Update canvas store directly for real-time sync
  const canvasStore = useCanvasStore.getState();
  const currentCanvasId = context.currentCanvasId;

  // Get widget state before update for logging
  const beforeState = canvasStore.getWidget(widgetId);
  canvasStore.updateWidget(widgetId, changes);

  // Persist operation to database
  if (currentCanvasId) {
    logOperation({
      canvasId: currentCanvasId,
      operationType: 'widget:update' as CanvasOperationType,
      targetId: widgetId,
      vectorClock: {},
      payload: { before: beforeState, changes },
      userId: message.userId as string | undefined,
      sessionId: message.sessionId as string | undefined,
      clientTimestamp: message.timestamp ? new Date(message.timestamp).toISOString() : undefined,
    }).catch((err) => console.warn('[MessageHandlers] Failed to log widget:update operation:', err));
  }

  context.emitEvent({ type: 'widget:updated', data: { widgetId, changes } });

  context.eventBus?.emit({
    type: 'collaboration:widget:updated',
    scope: 'canvas',
    payload: { widgetId, changes },
  });
}

/**
 * Handle remote widget delete
 */
export function handleRemoteWidgetDelete(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const widgetId = message.widgetId as string;
  if (!widgetId) return;

  // Remove widget from canvas store
  const canvasStore = useCanvasStore.getState();
  const currentCanvasId = context.currentCanvasId;

  // Get widget state before delete for logging
  const beforeState = canvasStore.getWidget(widgetId);
  canvasStore.removeWidget(widgetId);

  // Persist operation to database
  if (currentCanvasId) {
    logOperation({
      canvasId: currentCanvasId,
      operationType: 'widget:delete' as CanvasOperationType,
      targetId: widgetId,
      vectorClock: {},
      payload: { data: beforeState },
      userId: message.userId as string | undefined,
      sessionId: message.sessionId as string | undefined,
      clientTimestamp: message.timestamp ? new Date(message.timestamp).toISOString() : undefined,
    }).catch((err) => console.warn('[MessageHandlers] Failed to log widget:delete operation:', err));
  }

  context.emitEvent({ type: 'widget:deleted', data: { widgetId } });

  context.eventBus?.emit({
    type: 'collaboration:widget:deleted',
    scope: 'canvas',
    payload: { widgetId },
  });
}

/**
 * Handle remote widget move
 */
export function handleRemoteWidgetMove(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const widgetId = message.widgetId as string;
  const position = message.position as { x: number; y: number };

  if (!widgetId || !position) return;

  // Update canvas store directly for smooth movement
  const canvasStore = useCanvasStore.getState();
  const currentCanvasId = context.currentCanvasId;

  const beforeState = canvasStore.getWidget(widgetId);
  canvasStore.updateWidget(widgetId, { position });

  // Persist operation to database
  if (currentCanvasId) {
    logOperation({
      canvasId: currentCanvasId,
      operationType: 'widget:move' as CanvasOperationType,
      targetId: widgetId,
      vectorClock: {},
      payload: {
        before: beforeState ? { position: beforeState.position } : {},
        after: { position },
      },
      userId: message.userId as string | undefined,
      sessionId: message.sessionId as string | undefined,
      clientTimestamp: message.timestamp ? new Date(message.timestamp).toISOString() : undefined,
    }).catch((err) => console.warn('[MessageHandlers] Failed to log widget:move operation:', err));
  }

  context.emitEvent({ type: 'widget:moved', data: { widgetId, position } });
}

/**
 * Handle remote widget resize
 */
export function handleRemoteWidgetResize(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const widgetId = message.widgetId as string;
  const dimensions = message.dimensions as { width: number; height: number };

  if (!widgetId || !dimensions) return;

  // Update canvas store directly
  const canvasStore = useCanvasStore.getState();
  const currentCanvasId = context.currentCanvasId;

  const beforeState = canvasStore.getWidget(widgetId);
  canvasStore.updateWidget(widgetId, dimensions);

  // Persist operation to database
  if (currentCanvasId) {
    logOperation({
      canvasId: currentCanvasId,
      operationType: 'widget:resize' as CanvasOperationType,
      targetId: widgetId,
      vectorClock: {},
      payload: {
        before: beforeState ? { width: beforeState.width, height: beforeState.height } : {},
        after: dimensions,
      },
      userId: message.userId as string | undefined,
      sessionId: message.sessionId as string | undefined,
      clientTimestamp: message.timestamp ? new Date(message.timestamp).toISOString() : undefined,
    }).catch((err) => console.warn('[MessageHandlers] Failed to log widget:resize operation:', err));
  }

  context.emitEvent({ type: 'widget:resized', data: { widgetId, dimensions } });
}

/**
 * Handle remote widget state
 */
export function handleRemoteWidgetState(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const widgetId = message.widgetId as string;
  const state = message.state as Record<string, unknown>;
  const partial = message.partial as boolean;

  if (!widgetId || !state) return;

  // Update widget state in canvas store
  const canvasStore = useCanvasStore.getState();
  const currentCanvasId = context.currentCanvasId;
  const widget = canvasStore.getWidget(widgetId);

  if (widget) {
    const beforeState = widget.state;
    // If partial, merge with existing state; otherwise replace entirely
    const newState = partial
      ? { ...widget.state, ...state }
      : state;
    canvasStore.updateWidget(widgetId, { state: newState });

    // Persist operation to database
    if (currentCanvasId) {
      logOperation({
        canvasId: currentCanvasId,
        operationType: 'widget:state' as CanvasOperationType,
        targetId: widgetId,
        vectorClock: {},
        payload: { before: beforeState, after: newState, changes: state, partial },
        userId: message.userId as string | undefined,
        sessionId: message.sessionId as string | undefined,
        clientTimestamp: message.timestamp ? new Date(message.timestamp).toISOString() : undefined,
      }).catch((err) => console.warn('[MessageHandlers] Failed to log widget:state operation:', err));
    }
  }

  context.eventBus?.emit({
    type: 'collaboration:widget:state',
    scope: 'canvas',
    payload: { widgetId, state, partial },
  });
}

/**
 * Handle remote canvas update (name, description, visibility, background, settings)
 */
export function handleRemoteCanvasUpdate(
  message: WSMessage & Record<string, unknown>,
  context: MessageHandlerContext
): void {
  const canvasId = message.canvasId as string;
  const changes = message.changes as {
    name?: string;
    description?: string;
    visibility?: string;
    background?: string;
    settings?: Record<string, unknown>;
  };

  if (!canvasId || !changes) return;

  // Update canvas in extended store
  const canvasExtendedStore = useCanvasExtendedStore.getState();
  canvasExtendedStore.updateCanvas(canvasId, changes);

  // Persist operation to database
  logOperation({
    canvasId: canvasId,
    operationType: 'canvas:update' as CanvasOperationType,
    targetId: canvasId,
    vectorClock: {},
    payload: { changes },
    userId: message.userId as string | undefined,
    sessionId: message.sessionId as string | undefined,
    clientTimestamp: message.timestamp ? new Date(message.timestamp).toISOString() : undefined,
  }).catch((err) => console.warn('[MessageHandlers] Failed to log canvas:update operation:', err));

  context.emitEvent({ type: 'canvas:updated', data: { canvasId, changes } });

  context.eventBus?.emit({
    type: 'collaboration:canvas:updated',
    scope: 'canvas',
    payload: { canvasId, changes },
  });
}

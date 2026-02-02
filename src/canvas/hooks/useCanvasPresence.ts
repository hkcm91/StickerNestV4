/**
 * StickerNest v2 - Canvas Presence Hook
 *
 * Wires the PresenceManager to canvas components for real-time collaboration.
 * Handles:
 * - Joining/leaving canvas presence
 * - Cursor position updates
 * - Selection state synchronization
 * - Remote cursor rendering data
 */

import { useEffect, useCallback, useRef, useMemo } from 'react';
import { PresenceManager, type PresenceEntry, type CursorPosition } from '../../runtime/PresenceManager';
import { usePresenceStore, type CursorState, type SelectionState } from '../../state/usePresenceStore';
import { useAuth } from '../../contexts/AuthContext';
import { throttle } from '../../utils/throttle';

// ============================================
// Types
// ============================================

export interface UseCanvasPresenceOptions {
  /** Canvas ID to track presence for */
  canvasId: string;
  /** Whether presence tracking is enabled */
  enabled?: boolean;
  /** Cursor update throttle in ms (default: 50) */
  cursorThrottleMs?: number;
  /** Container ref for coordinate calculations */
  containerRef?: React.RefObject<HTMLDivElement>;
  /** Current viewport state */
  viewport?: {
    panX: number;
    panY: number;
    zoom: number;
  };
}

export interface UseCanvasPresenceResult {
  /** Remote cursors on this canvas */
  remoteCursors: CursorState[];
  /** Remote selections on this canvas */
  remoteSelections: SelectionState[];
  /** Update local cursor position */
  updateCursor: (screenX: number, screenY: number) => void;
  /** Hide local cursor (e.g., when mouse leaves canvas) */
  hideCursor: () => void;
  /** Update local selection */
  updateSelection: (widgetIds: string[]) => void;
  /** Number of online collaborators */
  collaboratorCount: number;
  /** Whether presence is connected */
  isConnected: boolean;
}

// ============================================
// Hook Implementation
// ============================================

export function useCanvasPresence({
  canvasId,
  enabled = true,
  cursorThrottleMs = 50,
  containerRef,
  viewport,
}: UseCanvasPresenceOptions): UseCanvasPresenceResult {
  const { user, isAuthenticated } = useAuth();
  const userId = user?.id;
  const displayName = user?.username || 'Anonymous';

  // Presence store state
  const updateRemoteCursor = usePresenceStore((s) => s.updateRemoteCursor);
  const removeRemoteCursor = usePresenceStore((s) => s.removeRemoteCursor);
  const updateRemoteSelection = usePresenceStore((s) => s.updateRemoteSelection);
  const removeRemoteSelection = usePresenceStore((s) => s.removeRemoteSelection);
  const getCursorsOnCanvas = usePresenceStore((s) => s.getCursorsOnCanvas);
  const getSelectionsOnCanvas = usePresenceStore((s) => s.getSelectionsOnCanvas);
  const setLocalCursor = usePresenceStore((s) => s.setLocalCursor);
  const hideLocalCursor = usePresenceStore((s) => s.hideLocalCursor);
  const setLocalSelection = usePresenceStore((s) => s.setLocalSelection);

  // Connection state
  const isConnected = useRef(false);

  // Get remote cursors and selections for this canvas
  const remoteCursors = useMemo(() => {
    if (!enabled || !canvasId) return [];
    return getCursorsOnCanvas(canvasId);
  }, [enabled, canvasId, getCursorsOnCanvas]);

  const remoteSelections = useMemo(() => {
    if (!enabled || !canvasId) return [];
    return getSelectionsOnCanvas(canvasId);
  }, [enabled, canvasId, getSelectionsOnCanvas]);

  // Convert screen coordinates to canvas coordinates
  const screenToCanvas = useCallback((screenX: number, screenY: number): { x: number; y: number } => {
    if (!containerRef?.current || !viewport) {
      return { x: screenX, y: screenY };
    }

    const rect = containerRef.current.getBoundingClientRect();
    const canvasX = (screenX - rect.left - viewport.panX) / viewport.zoom;
    const canvasY = (screenY - rect.top - viewport.panY) / viewport.zoom;

    return { x: canvasX, y: canvasY };
  }, [containerRef, viewport]);

  // Throttled cursor update to PresenceManager
  const throttledCursorUpdate = useMemo(() => {
    return throttle((x: number, y: number) => {
      if (!enabled || !canvasId) return;
      PresenceManager.updateCursor(x, y);
    }, cursorThrottleMs);
  }, [enabled, canvasId, cursorThrottleMs]);

  // Update cursor position
  const updateCursor = useCallback((screenX: number, screenY: number) => {
    if (!enabled || !canvasId) return;

    const { x, y } = screenToCanvas(screenX, screenY);

    // Update local store
    setLocalCursor({ x, y }, canvasId);

    // Broadcast via PresenceManager
    throttledCursorUpdate(x, y);
  }, [enabled, canvasId, screenToCanvas, setLocalCursor, throttledCursorUpdate]);

  // Hide cursor
  const hideCursor = useCallback(() => {
    if (!enabled || !canvasId) return;

    hideLocalCursor();
    PresenceManager.hideCursor();
  }, [enabled, canvasId, hideLocalCursor]);

  // Update selection
  const updateSelection = useCallback((widgetIds: string[]) => {
    if (!enabled || !canvasId) return;

    // Update local store
    setLocalSelection(widgetIds, canvasId);

    // Broadcast via PresenceManager
    PresenceManager.updateSelection(widgetIds);
  }, [enabled, canvasId, setLocalSelection]);

  // Join canvas on mount, leave on unmount
  useEffect(() => {
    if (!enabled || !canvasId || !userId || !isAuthenticated) {
      return;
    }

    console.log('[useCanvasPresence] Joining canvas:', canvasId, 'as user:', userId);

    // Set canvas context in PresenceManager
    PresenceManager.setCanvasId(canvasId);
    isConnected.current = true;

    // Subscribe to presence changes
    const unsubscribePresence = PresenceManager.onPresenceChange((presences: PresenceEntry[]) => {
      // Filter to presences on this canvas and convert to store format
      presences.forEach((presence) => {
        if (presence.userId !== userId) {
          const cursorState: CursorState = {
            userId: presence.userId || presence.id,
            displayName: presence.displayName,
            color: presence.color,
            position: presence.cursor ? { x: presence.cursor.x, y: presence.cursor.y } : { x: 0, y: 0 },
            previousPosition: presence.cursor ? { x: presence.cursor.prevX ?? presence.cursor.x, y: presence.cursor.prevY ?? presence.cursor.y } : { x: 0, y: 0 },
            timestamp: presence.cursor?.timestamp || Date.now(),
            visible: presence.cursor !== null,
            tool: 'select',
            isPressed: false,
            canvasId,
          };
          updateRemoteCursor(cursorState);

          if (presence.selection.selectedWidgetIds.length > 0) {
            const selectionState: SelectionState = {
              userId: presence.userId || presence.id,
              displayName: presence.displayName,
              color: presence.color,
              widgetIds: presence.selection.selectedWidgetIds,
              bounds: presence.selection.selectionBounds,
              canvasId,
              timestamp: Date.now(),
            };
            updateRemoteSelection(selectionState);
          }
        }
      });
    });

    // Subscribe to cursor moves for smooth updates
    const unsubscribeCursor = PresenceManager.onCursorMove((id: string, cursor: CursorPosition) => {
      // Get the presence entry for this cursor
      const presences = PresenceManager.getAllPresences();
      const presence = presences.find(p => p.id === id || p.tabId === id);

      if (presence && presence.userId !== userId) {
        const cursorState: CursorState = {
          userId: presence.userId || presence.id,
          displayName: presence.displayName,
          color: presence.color,
          position: { x: cursor.x, y: cursor.y },
          previousPosition: { x: cursor.prevX ?? cursor.x, y: cursor.prevY ?? cursor.y },
          timestamp: cursor.timestamp,
          visible: true,
          tool: 'select',
          isPressed: false,
          canvasId,
        };
        updateRemoteCursor(cursorState);
      }
    });

    return () => {
      console.log('[useCanvasPresence] Leaving canvas:', canvasId);

      // Clear canvas context
      PresenceManager.setCanvasId(undefined);
      isConnected.current = false;

      // Cleanup subscriptions
      unsubscribePresence();
      unsubscribeCursor();

      // Clear remote presence for this canvas
      remoteCursors.forEach((cursor) => {
        removeRemoteCursor(cursor.userId);
      });
      remoteSelections.forEach((selection) => {
        removeRemoteSelection(selection.userId);
      });
    };
  }, [enabled, canvasId, userId, isAuthenticated, updateRemoteCursor, removeRemoteCursor, updateRemoteSelection, removeRemoteSelection, remoteCursors, remoteSelections]);

  // Calculate collaborator count
  const collaboratorCount = remoteCursors.filter(c => c.visible).length;

  return {
    remoteCursors,
    remoteSelections,
    updateCursor,
    hideCursor,
    updateSelection,
    collaboratorCount,
    isConnected: isConnected.current,
  };
}

export default useCanvasPresence;

/**
 * Integration Tests: Presence Flow
 * =================================
 *
 * Tests the complete presence/collaboration flow:
 * 1. Join canvas session
 * 2. Track cursor movements
 * 3. Handle cursor updates from other users
 * 4. Selection synchronization
 * 5. Typing indicators
 * 6. Online/offline status
 * 7. Leave canvas and cleanup
 *
 * These tests verify the real-time collaboration features
 * work correctly across the presence store.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  usePresenceStore,
  type CursorState,
  type SelectionState,
  type TypingState,
  type Point,
  CURSOR_STALE_THRESHOLD,
  REACTION_DURATION,
  TRAIL_DURATION,
} from '../../state/usePresenceStore';
import { useSocialStore } from '../../state/useSocialStore';

// Mock user data
const currentUser = {
  id: 'user-current',
  username: 'current_user',
  displayName: 'Current User',
  color: '#FF5733',
};

const collaborator1 = {
  id: 'user-collab-1',
  username: 'collaborator_1',
  displayName: 'Collaborator One',
  color: '#33FF57',
};

const collaborator2 = {
  id: 'user-collab-2',
  username: 'collaborator_2',
  displayName: 'Collaborator Two',
  color: '#3357FF',
};

const testCanvas = { id: 'canvas-123', name: 'Test Canvas' };

describe('Presence Flow Integration', () => {
  beforeEach(() => {
    // Reset stores
    usePresenceStore.getState().reset();
    useSocialStore.getState().reset();

    // Clear all mocks
    vi.clearAllMocks();

    // Use fake timers for testing time-dependent features
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Complete Presence Cycle', () => {
    it('should handle join -> cursor update -> selection -> leave flow', () => {
      // ========================================
      // Step 1: Join canvas (set local cursor)
      // ========================================
      const { setLocalCursor, setLocalSelection, hideLocalCursor, reset } =
        usePresenceStore.getState();

      setLocalCursor({ x: 100, y: 200 }, testCanvas.id, 'select');

      const stateAfterJoin = usePresenceStore.getState();
      expect(stateAfterJoin.localCursor).not.toBeNull();
      expect(stateAfterJoin.localCursor?.position).toEqual({ x: 100, y: 200 });
      expect(stateAfterJoin.localCursor?.canvasId).toBe(testCanvas.id);
      expect(stateAfterJoin.localCursor?.tool).toBe('select');

      // ========================================
      // Step 2: Move cursor
      // ========================================
      setLocalCursor({ x: 150, y: 250 }, testCanvas.id, 'select');

      const stateAfterMove = usePresenceStore.getState();
      expect(stateAfterMove.localCursor?.position).toEqual({ x: 150, y: 250 });
      expect(stateAfterMove.localCursor?.previousPosition).toEqual({ x: 100, y: 200 });

      // ========================================
      // Step 3: Make a selection
      // ========================================
      setLocalSelection(['widget-1', 'widget-2'], testCanvas.id, {
        x: 50,
        y: 50,
        width: 200,
        height: 150,
      });

      const stateAfterSelection = usePresenceStore.getState();
      expect(stateAfterSelection.localSelection).not.toBeNull();
      expect(stateAfterSelection.localSelection?.widgetIds).toEqual(['widget-1', 'widget-2']);
      expect(stateAfterSelection.localSelection?.bounds).toEqual({
        x: 50,
        y: 50,
        width: 200,
        height: 150,
      });

      // ========================================
      // Step 4: Leave canvas
      // ========================================
      hideLocalCursor();
      usePresenceStore.getState().clearLocalSelection();

      const stateAfterLeave = usePresenceStore.getState();
      expect(stateAfterLeave.localCursor?.visible).toBe(false);
      expect(stateAfterLeave.localSelection).toBeNull();
    });
  });

  describe('Remote Cursor Management', () => {
    it('should track remote cursors from collaborators', () => {
      const { updateRemoteCursor, getCursorsOnCanvas } = usePresenceStore.getState();

      // Collaborator 1 joins
      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 300, y: 400 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      // Collaborator 2 joins
      updateRemoteCursor({
        userId: collaborator2.id,
        displayName: collaborator2.displayName,
        color: collaborator2.color,
        position: { x: 500, y: 600 },
        timestamp: Date.now(),
        visible: true,
        tool: 'pan',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      const cursorsOnCanvas = getCursorsOnCanvas(testCanvas.id);
      expect(cursorsOnCanvas).toHaveLength(2);
      expect(cursorsOnCanvas.find((c) => c.userId === collaborator1.id)?.position).toEqual({
        x: 300,
        y: 400,
      });
    });

    it('should update cursor position with smooth interpolation tracking', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();

      // Initial position
      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      // Update position
      vi.advanceTimersByTime(50);

      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      const cursor = usePresenceStore.getState().cursors.get(collaborator1.id);
      expect(cursor?.position).toEqual({ x: 200, y: 200 });
      expect(cursor?.previousPosition).toEqual({ x: 100, y: 100 });
    });

    it('should remove remote cursor when collaborator leaves', () => {
      const { updateRemoteCursor, removeRemoteCursor } = usePresenceStore.getState();

      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      expect(usePresenceStore.getState().cursors.has(collaborator1.id)).toBe(true);

      removeRemoteCursor(collaborator1.id);

      expect(usePresenceStore.getState().cursors.has(collaborator1.id)).toBe(false);
    });

    it('should cleanup stale cursors', () => {
      const { updateRemoteCursor, cleanupStaleCursors } = usePresenceStore.getState();

      // Add cursor with old timestamp
      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: Date.now() - CURSOR_STALE_THRESHOLD - 1000,
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      // Add cursor with recent timestamp
      updateRemoteCursor({
        userId: collaborator2.id,
        displayName: collaborator2.displayName,
        color: collaborator2.color,
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      // Advance time past stale threshold
      vi.advanceTimersByTime(CURSOR_STALE_THRESHOLD + 100);

      cleanupStaleCursors();

      const state = usePresenceStore.getState();
      expect(state.cursors.has(collaborator1.id)).toBe(false);
      expect(state.cursors.has(collaborator2.id)).toBe(true);
    });
  });

  describe('Selection Synchronization', () => {
    it('should track remote selections', () => {
      const { updateRemoteSelection, getSelectionsOnCanvas } = usePresenceStore.getState();

      updateRemoteSelection({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        widgetIds: ['widget-1', 'widget-2'],
        bounds: { x: 100, y: 100, width: 200, height: 150 },
        canvasId: testCanvas.id,
        timestamp: Date.now(),
      });

      const selections = getSelectionsOnCanvas(testCanvas.id);
      expect(selections).toHaveLength(1);
      expect(selections[0].widgetIds).toEqual(['widget-1', 'widget-2']);
    });

    it('should remove remote selection when cleared', () => {
      const { updateRemoteSelection, removeRemoteSelection } = usePresenceStore.getState();

      updateRemoteSelection({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        widgetIds: ['widget-1'],
        canvasId: testCanvas.id,
        timestamp: Date.now(),
      });

      expect(usePresenceStore.getState().selections.has(collaborator1.id)).toBe(true);

      removeRemoteSelection(collaborator1.id);

      expect(usePresenceStore.getState().selections.has(collaborator1.id)).toBe(false);
    });

    it('should toggle selection visibility', () => {
      const { toggleSelections } = usePresenceStore.getState();

      expect(usePresenceStore.getState().showSelections).toBe(true);

      toggleSelections(false);
      expect(usePresenceStore.getState().showSelections).toBe(false);

      toggleSelections(true);
      expect(usePresenceStore.getState().showSelections).toBe(true);
    });
  });

  describe('Typing Indicators', () => {
    it('should set typing indicator for text editing', () => {
      const { setTypingIndicator, removeTypingIndicator } = usePresenceStore.getState();

      setTypingIndicator({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        widgetId: 'text-widget-1',
        fieldName: 'content',
        timestamp: Date.now(),
      });

      const indicators = usePresenceStore.getState().typingIndicators;
      expect(indicators.has(collaborator1.id)).toBe(true);
      expect(indicators.get(collaborator1.id)?.widgetId).toBe('text-widget-1');

      removeTypingIndicator(collaborator1.id);

      expect(usePresenceStore.getState().typingIndicators.has(collaborator1.id)).toBe(false);
    });

    it('should handle local typing state', () => {
      const { setLocalTyping, clearLocalTyping } = usePresenceStore.getState();

      setLocalTyping('text-widget-1', 'title');

      const localTyping = usePresenceStore.getState().localTyping;
      expect(localTyping).not.toBeNull();
      expect(localTyping?.widgetId).toBe('text-widget-1');
      expect(localTyping?.fieldName).toBe('title');

      clearLocalTyping();

      expect(usePresenceStore.getState().localTyping).toBeNull();
    });
  });

  describe('Cursor Trails', () => {
    it('should track cursor trails when enabled', () => {
      const { updateRemoteCursor, toggleTrails } = usePresenceStore.getState();

      toggleTrails(true);

      // Multiple cursor updates
      for (let i = 0; i < 5; i++) {
        updateRemoteCursor({
          userId: collaborator1.id,
          displayName: collaborator1.displayName,
          color: collaborator1.color,
          position: { x: 100 + i * 20, y: 100 + i * 20 },
          timestamp: Date.now(),
          visible: true,
          tool: 'draw',
          isPressed: true,
          canvasId: testCanvas.id,
        });
        vi.advanceTimersByTime(50);
      }

      const trails = usePresenceStore.getState().cursorTrails.get(collaborator1.id);
      expect(trails).toBeDefined();
      expect(trails!.length).toBeGreaterThan(0);
    });

    it('should cleanup old trail points', () => {
      const { updateRemoteCursor, cleanupTrails, toggleTrails } = usePresenceStore.getState();

      toggleTrails(true);

      // Add some trail points
      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'draw',
        isPressed: true,
        canvasId: testCanvas.id,
      });

      // Advance time past trail duration
      vi.advanceTimersByTime(TRAIL_DURATION + 100);

      cleanupTrails();

      const trails = usePresenceStore.getState().cursorTrails.get(collaborator1.id);
      // Trail should be cleaned up or empty
      expect(trails?.length || 0).toBe(0);
    });

    it('should disable trails when toggled off', () => {
      const { toggleTrails, updateRemoteCursor } = usePresenceStore.getState();

      toggleTrails(false);

      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'draw',
        isPressed: true,
        canvasId: testCanvas.id,
      });

      expect(usePresenceStore.getState().cursorTrails.size).toBe(0);
    });
  });

  describe('Reactions', () => {
    it('should add and display reactions', () => {
      const { addReaction } = usePresenceStore.getState();

      addReaction({
        userId: collaborator1.id,
        emoji: '👍',
        position: { x: 200, y: 300 },
        canvasId: testCanvas.id,
      });

      const reactions = usePresenceStore.getState().reactions;
      expect(reactions).toHaveLength(1);
      expect(reactions[0].emoji).toBe('👍');
      expect(reactions[0].position).toEqual({ x: 200, y: 300 });
    });

    it('should auto-cleanup reactions after duration', () => {
      const { addReaction } = usePresenceStore.getState();

      addReaction({
        userId: collaborator1.id,
        emoji: '🎉',
        position: { x: 200, y: 300 },
        canvasId: testCanvas.id,
      });

      expect(usePresenceStore.getState().reactions).toHaveLength(1);

      // Advance time past reaction duration
      vi.advanceTimersByTime(REACTION_DURATION + 100);

      expect(usePresenceStore.getState().reactions).toHaveLength(0);
    });

    it('should remove specific reaction', () => {
      const { addReaction, removeReaction } = usePresenceStore.getState();

      addReaction({
        userId: collaborator1.id,
        emoji: '👍',
        position: { x: 200, y: 300 },
        canvasId: testCanvas.id,
      });

      const reactionId = usePresenceStore.getState().reactions[0].id;

      removeReaction(reactionId);

      expect(usePresenceStore.getState().reactions).toHaveLength(0);
    });
  });

  describe('Cursor Press State', () => {
    it('should track cursor pressed state', () => {
      const { setLocalCursor, setLocalCursorPressed } = usePresenceStore.getState();

      setLocalCursor({ x: 100, y: 100 }, testCanvas.id, 'select');
      expect(usePresenceStore.getState().localCursor?.isPressed).toBe(false);

      setLocalCursorPressed(true);
      expect(usePresenceStore.getState().localCursor?.isPressed).toBe(true);

      setLocalCursorPressed(false);
      expect(usePresenceStore.getState().localCursor?.isPressed).toBe(false);
    });
  });

  describe('Cursor Interpolation', () => {
    it('should interpolate cursor position', () => {
      const { updateRemoteCursor, getInterpolatedPosition } = usePresenceStore.getState();

      const startTime = Date.now();

      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: startTime,
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });

      // Get interpolated position at a later time
      vi.advanceTimersByTime(25); // Half of broadcast interval

      const interpolated = getInterpolatedPosition(collaborator1.id, Date.now());

      expect(interpolated).not.toBeNull();
      // Position should be somewhere between previous and current
    });

    it('should toggle cursor smoothing', () => {
      const { setCursorSmoothing, setInterpolationFactor } = usePresenceStore.getState();

      setCursorSmoothing(false);
      expect(usePresenceStore.getState().cursorSmoothingEnabled).toBe(false);

      setCursorSmoothing(true);
      expect(usePresenceStore.getState().cursorSmoothingEnabled).toBe(true);

      setInterpolationFactor(0.5);
      expect(usePresenceStore.getState().interpolationFactor).toBe(0.5);

      // Should clamp to valid range
      setInterpolationFactor(2);
      expect(usePresenceStore.getState().interpolationFactor).toBe(1);

      setInterpolationFactor(-1);
      expect(usePresenceStore.getState().interpolationFactor).toBe(0);
    });
  });

  describe('Online Users Tracking', () => {
    it('should track online users', () => {
      const { setUserOnline, setUserOffline, isUserOnline, setOnlineUsers } =
        usePresenceStore.getState();

      setUserOnline(collaborator1.id);
      expect(isUserOnline(collaborator1.id)).toBe(true);

      setUserOnline(collaborator2.id);
      expect(usePresenceStore.getState().onlineUsers.size).toBe(2);

      setUserOffline(collaborator1.id);
      expect(isUserOnline(collaborator1.id)).toBe(false);

      // Bulk set
      setOnlineUsers([collaborator1.id, collaborator2.id, 'user-3']);
      expect(usePresenceStore.getState().onlineUsers.size).toBe(3);
    });

    it('should track last seen timestamp', () => {
      const { setUserOnline, setUserOffline, getUserLastSeen } = usePresenceStore.getState();

      const beforeTime = Date.now();
      setUserOnline(collaborator1.id);

      const lastSeen = getUserLastSeen(collaborator1.id);
      expect(lastSeen).toBeGreaterThanOrEqual(beforeTime);

      vi.advanceTimersByTime(1000);

      setUserOffline(collaborator1.id);

      const lastSeenAfterOffline = getUserLastSeen(collaborator1.id);
      expect(lastSeenAfterOffline).toBeGreaterThan(lastSeen!);
    });
  });

  describe('Canvas-specific Filtering', () => {
    it('should filter cursors by canvas', () => {
      const { updateRemoteCursor, getCursorsOnCanvas } = usePresenceStore.getState();

      // Cursor on canvas 1
      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-1',
      });

      // Cursor on canvas 2
      updateRemoteCursor({
        userId: collaborator2.id,
        displayName: collaborator2.displayName,
        color: collaborator2.color,
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-2',
      });

      expect(getCursorsOnCanvas('canvas-1')).toHaveLength(1);
      expect(getCursorsOnCanvas('canvas-2')).toHaveLength(1);
      expect(getCursorsOnCanvas('canvas-3')).toHaveLength(0);
    });

    it('should reset presence for specific canvas', () => {
      const { updateRemoteCursor, updateRemoteSelection, resetForCanvas } =
        usePresenceStore.getState();

      // Add cursors to multiple canvases
      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-1',
      });

      updateRemoteCursor({
        userId: collaborator2.id,
        displayName: collaborator2.displayName,
        color: collaborator2.color,
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-2',
      });

      // Reset only canvas-1
      resetForCanvas('canvas-1');

      const state = usePresenceStore.getState();
      expect(state.cursors.has(collaborator1.id)).toBe(false);
      expect(state.cursors.has(collaborator2.id)).toBe(true);
    });
  });

  describe('Concurrent Users', () => {
    it('should handle many concurrent cursors', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();

      // Simulate 10 concurrent users
      for (let i = 0; i < 10; i++) {
        updateRemoteCursor({
          userId: `user-${i}`,
          displayName: `User ${i}`,
          color: `#${i.toString().padStart(6, '0')}`,
          position: { x: i * 50, y: i * 50 },
          timestamp: Date.now(),
          visible: true,
          tool: 'select',
          isPressed: false,
          canvasId: testCanvas.id,
        });
      }

      expect(usePresenceStore.getState().cursors.size).toBe(10);
    });

    it('should handle rapid cursor updates from multiple users', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();

      // Rapid updates from 3 users
      for (let frame = 0; frame < 60; frame++) {
        for (let user = 0; user < 3; user++) {
          updateRemoteCursor({
            userId: `user-${user}`,
            displayName: `User ${user}`,
            color: '#FF0000',
            position: { x: frame * 2 + user * 100, y: frame * 2 + user * 100 },
            timestamp: Date.now(),
            visible: true,
            tool: 'select',
            isPressed: false,
            canvasId: testCanvas.id,
          });
        }
        vi.advanceTimersByTime(16); // ~60fps
      }

      // All cursors should still be tracked
      expect(usePresenceStore.getState().cursors.size).toBe(3);
    });
  });

  describe('Tool States', () => {
    it('should track different tool states', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();

      const tools: CursorState['tool'][] = ['select', 'pan', 'draw', 'text', 'resize', 'rotate'];

      tools.forEach((tool, index) => {
        updateRemoteCursor({
          userId: `user-${index}`,
          displayName: `User ${index}`,
          color: '#FF0000',
          position: { x: 100, y: 100 },
          timestamp: Date.now(),
          visible: true,
          tool,
          isPressed: false,
          canvasId: testCanvas.id,
        });
      });

      const cursors = Array.from(usePresenceStore.getState().cursors.values());
      const toolsFound = cursors.map((c) => c.tool);

      tools.forEach((tool) => {
        expect(toolsFound).toContain(tool);
      });
    });
  });

  describe('Full Reset', () => {
    it('should completely reset presence state', () => {
      const {
        updateRemoteCursor,
        updateRemoteSelection,
        setTypingIndicator,
        addReaction,
        setLocalCursor,
        setLocalSelection,
        setUserOnline,
        reset,
      } = usePresenceStore.getState();

      // Set up various state
      setLocalCursor({ x: 100, y: 100 }, testCanvas.id, 'select');
      setLocalSelection(['widget-1'], testCanvas.id);
      updateRemoteCursor({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: testCanvas.id,
      });
      updateRemoteSelection({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        color: collaborator1.color,
        widgetIds: ['widget-2'],
        canvasId: testCanvas.id,
        timestamp: Date.now(),
      });
      setTypingIndicator({
        userId: collaborator1.id,
        displayName: collaborator1.displayName,
        widgetId: 'text-1',
        fieldName: 'content',
        timestamp: Date.now(),
      });
      addReaction({
        userId: collaborator1.id,
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: testCanvas.id,
      });
      setUserOnline(collaborator1.id);

      // Reset
      reset();

      const state = usePresenceStore.getState();
      expect(state.localCursor).toBeNull();
      expect(state.localSelection).toBeNull();
      expect(state.cursors.size).toBe(0);
      expect(state.selections.size).toBe(0);
      expect(state.typingIndicators.size).toBe(0);
      expect(state.reactions).toHaveLength(0);
      expect(state.onlineUsers.size).toBe(0);
    });
  });

  describe('Integration with Social Store', () => {
    it('should sync online status with social store', () => {
      const { setOnlineUsers } = usePresenceStore.getState();

      // Set online users in presence store
      setOnlineUsers([collaborator1.id, collaborator2.id]);

      // Sync to social store
      useSocialStore.getState().setOnlineFriends([collaborator1.id, collaborator2.id]);

      // Verify both stores are in sync
      expect(usePresenceStore.getState().onlineUsers.has(collaborator1.id)).toBe(true);
      expect(useSocialStore.getState().isOnline(collaborator1.id)).toBe(true);
    });
  });
});

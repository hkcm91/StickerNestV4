/**
 * StickerNest v2 - usePresenceStore Tests
 * Comprehensive unit tests for the Presence Store including:
 * - Cursor tracking and management
 * - Selection state
 * - Typing indicators
 * - Drawings and reactions
 * - Cursor trails and interpolation
 * - Canvas filtering and reset operations
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { usePresenceStore } from '../usePresenceStore';
import type {
  CursorState,
  SelectionState,
  TypingState,
  DrawingState,
  Reaction,
  Point,
} from '../usePresenceStore';
import {
  CURSOR_STALE_THRESHOLD,
  TRAIL_DURATION,
  MAX_TRAIL_POINTS,
  REACTION_DURATION,
  CURSOR_BROADCAST_INTERVAL,
} from '../usePresenceStore';

describe('usePresenceStore', () => {
  // Reset store state before each test
  beforeEach(() => {
    usePresenceStore.setState({
      cursors: new Map(),
      cursorTrails: new Map(),
      showTrails: true,
      selections: new Map(),
      showSelections: true,
      typingIndicators: new Map(),
      activeDrawings: new Map(),
      reactions: [],
      localCursor: null,
      localSelection: null,
      localTyping: null,
      cursorSmoothingEnabled: true,
      interpolationFactor: 0.3,
      onlineUsers: new Set(),
      userLastSeen: new Map(),
    });
  });

  afterEach(() => {
    // Clean up after each test
    usePresenceStore.getState().reset();
    vi.restoreAllMocks();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = usePresenceStore.getState();

      expect(state.cursors).toBeInstanceOf(Map);
      expect(state.cursors.size).toBe(0);
      expect(state.cursorTrails).toBeInstanceOf(Map);
      expect(state.cursorTrails.size).toBe(0);
      expect(state.showTrails).toBe(true);
      expect(state.selections).toBeInstanceOf(Map);
      expect(state.selections.size).toBe(0);
      expect(state.showSelections).toBe(true);
      expect(state.typingIndicators).toBeInstanceOf(Map);
      expect(state.typingIndicators.size).toBe(0);
      expect(state.activeDrawings).toBeInstanceOf(Map);
      expect(state.activeDrawings.size).toBe(0);
      expect(state.reactions).toEqual([]);
      expect(state.localCursor).toBeNull();
      expect(state.localSelection).toBeNull();
      expect(state.localTyping).toBeNull();
      expect(state.cursorSmoothingEnabled).toBe(true);
      expect(state.interpolationFactor).toBe(0.3);
      expect(state.onlineUsers).toBeInstanceOf(Set);
      expect(state.onlineUsers.size).toBe(0);
      expect(state.userLastSeen).toBeInstanceOf(Map);
      expect(state.userLastSeen.size).toBe(0);
    });
  });

  describe('Remote Cursor Management', () => {
    const createMockCursor = (
      userId: string,
      overrides?: Partial<Omit<CursorState, 'previousPosition'>>
    ): Omit<CursorState, 'previousPosition'> => ({
      userId,
      displayName: `User ${userId}`,
      color: '#ff0000',
      position: { x: 100, y: 100 },
      timestamp: Date.now(),
      visible: true,
      tool: 'select',
      isPressed: false,
      canvasId: 'canvas-1',
      ...overrides,
    });

    it('should add remote cursor', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();
      const cursor = createMockCursor('user-1');

      updateRemoteCursor(cursor);

      const cursors = usePresenceStore.getState().cursors;
      expect(cursors.size).toBe(1);
      expect(cursors.get('user-1')).toBeDefined();
      expect(cursors.get('user-1')?.userId).toBe('user-1');
      expect(cursors.get('user-1')?.position).toEqual({ x: 100, y: 100 });
    });

    it('should set previousPosition to current position for new cursor', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();
      const cursor = createMockCursor('user-1', {
        position: { x: 100, y: 100 },
      });

      updateRemoteCursor(cursor);

      const storedCursor = usePresenceStore.getState().cursors.get('user-1');
      expect(storedCursor?.previousPosition).toEqual({ x: 100, y: 100 });
    });

    it('should update previousPosition when updating existing cursor', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();

      // First update
      updateRemoteCursor(createMockCursor('user-1', { position: { x: 100, y: 100 } }));

      // Second update
      updateRemoteCursor(createMockCursor('user-1', { position: { x: 200, y: 200 } }));

      const cursor = usePresenceStore.getState().cursors.get('user-1');
      expect(cursor?.position).toEqual({ x: 200, y: 200 });
      expect(cursor?.previousPosition).toEqual({ x: 100, y: 100 });
    });

    it('should update cursor trail when trails are enabled', () => {
      const { updateRemoteCursor } = usePresenceStore.getState();
      const cursor = createMockCursor('user-1', { position: { x: 100, y: 100 } });

      updateRemoteCursor(cursor);

      const trails = usePresenceStore.getState().cursorTrails;
      expect(trails.has('user-1')).toBe(true);
      expect(trails.get('user-1')?.length).toBe(1);
    });

    it('should not update cursor trail when trails are disabled', () => {
      const { updateRemoteCursor, toggleTrails } = usePresenceStore.getState();
      toggleTrails(false);

      const cursor = createMockCursor('user-1', { position: { x: 100, y: 100 } });
      updateRemoteCursor(cursor);

      const trails = usePresenceStore.getState().cursorTrails;
      expect(trails.size).toBe(0);
    });

    it('should remove remote cursor', () => {
      const { updateRemoteCursor, removeRemoteCursor } = usePresenceStore.getState();
      const cursor = createMockCursor('user-1');

      updateRemoteCursor(cursor);
      expect(usePresenceStore.getState().cursors.size).toBe(1);

      removeRemoteCursor('user-1');

      const cursors = usePresenceStore.getState().cursors;
      expect(cursors.size).toBe(0);
      expect(cursors.has('user-1')).toBe(false);
    });

    it('should remove cursor trails when removing cursor', () => {
      const { updateRemoteCursor, removeRemoteCursor } = usePresenceStore.getState();
      const cursor = createMockCursor('user-1');

      updateRemoteCursor(cursor);
      expect(usePresenceStore.getState().cursorTrails.has('user-1')).toBe(true);

      removeRemoteCursor('user-1');

      const trails = usePresenceStore.getState().cursorTrails;
      expect(trails.has('user-1')).toBe(false);
    });

    it('should cleanup stale cursors', () => {
      const { updateRemoteCursor, cleanupStaleCursors } = usePresenceStore.getState();

      // Mock Date.now
      const now = 10000;
      vi.spyOn(Date, 'now').mockReturnValue(now);

      // Add fresh cursor
      updateRemoteCursor(createMockCursor('user-1', { timestamp: now }));

      // Add stale cursor
      updateRemoteCursor(
        createMockCursor('user-2', { timestamp: now - CURSOR_STALE_THRESHOLD - 1000 })
      );

      expect(usePresenceStore.getState().cursors.size).toBe(2);

      cleanupStaleCursors();

      const cursors = usePresenceStore.getState().cursors;
      expect(cursors.size).toBe(1);
      expect(cursors.has('user-1')).toBe(true);
      expect(cursors.has('user-2')).toBe(false);
    });

    it('should not change state if no stale cursors', () => {
      const { updateRemoteCursor, cleanupStaleCursors } = usePresenceStore.getState();

      const now = Date.now();
      vi.spyOn(Date, 'now').mockReturnValue(now);

      updateRemoteCursor(createMockCursor('user-1', { timestamp: now }));
      updateRemoteCursor(createMockCursor('user-2', { timestamp: now - 1000 }));

      cleanupStaleCursors();

      expect(usePresenceStore.getState().cursors.size).toBe(2);
    });
  });

  describe('Local Cursor', () => {
    it('should set local cursor', () => {
      const { setLocalCursor } = usePresenceStore.getState();

      setLocalCursor({ x: 150, y: 200 }, 'canvas-1', 'select');

      const localCursor = usePresenceStore.getState().localCursor;
      expect(localCursor).toBeDefined();
      expect(localCursor?.userId).toBe('local');
      expect(localCursor?.position).toEqual({ x: 150, y: 200 });
      expect(localCursor?.canvasId).toBe('canvas-1');
      expect(localCursor?.tool).toBe('select');
      expect(localCursor?.visible).toBe(true);
      expect(localCursor?.isPressed).toBe(false);
    });

    it('should default to select tool', () => {
      const { setLocalCursor } = usePresenceStore.getState();

      setLocalCursor({ x: 150, y: 200 }, 'canvas-1');

      const localCursor = usePresenceStore.getState().localCursor;
      expect(localCursor?.tool).toBe('select');
    });

    it('should preserve previousPosition when updating local cursor', () => {
      const { setLocalCursor } = usePresenceStore.getState();

      setLocalCursor({ x: 100, y: 100 }, 'canvas-1');
      setLocalCursor({ x: 200, y: 200 }, 'canvas-1');

      const localCursor = usePresenceStore.getState().localCursor;
      expect(localCursor?.position).toEqual({ x: 200, y: 200 });
      expect(localCursor?.previousPosition).toEqual({ x: 100, y: 100 });
    });

    it('should preserve isPressed state when updating position', () => {
      const { setLocalCursor, setLocalCursorPressed } = usePresenceStore.getState();

      setLocalCursor({ x: 100, y: 100 }, 'canvas-1');
      setLocalCursorPressed(true);
      setLocalCursor({ x: 200, y: 200 }, 'canvas-1');

      const localCursor = usePresenceStore.getState().localCursor;
      expect(localCursor?.isPressed).toBe(true);
    });

    it('should set local cursor pressed state', () => {
      const { setLocalCursor, setLocalCursorPressed } = usePresenceStore.getState();

      setLocalCursor({ x: 100, y: 100 }, 'canvas-1');
      setLocalCursorPressed(true);

      expect(usePresenceStore.getState().localCursor?.isPressed).toBe(true);

      setLocalCursorPressed(false);

      expect(usePresenceStore.getState().localCursor?.isPressed).toBe(false);
    });

    it('should not set pressed state if no local cursor', () => {
      const { setLocalCursorPressed } = usePresenceStore.getState();

      setLocalCursorPressed(true);

      expect(usePresenceStore.getState().localCursor).toBeNull();
    });

    it('should hide local cursor', () => {
      const { setLocalCursor, hideLocalCursor } = usePresenceStore.getState();

      setLocalCursor({ x: 100, y: 100 }, 'canvas-1');
      expect(usePresenceStore.getState().localCursor?.visible).toBe(true);

      hideLocalCursor();

      expect(usePresenceStore.getState().localCursor?.visible).toBe(false);
    });

    it('should not crash when hiding non-existent cursor', () => {
      const { hideLocalCursor } = usePresenceStore.getState();

      expect(() => hideLocalCursor()).not.toThrow();
      expect(usePresenceStore.getState().localCursor).toBeNull();
    });
  });

  describe('Remote Selection Management', () => {
    const createMockSelection = (
      userId: string,
      overrides?: Partial<SelectionState>
    ): SelectionState => ({
      userId,
      displayName: `User ${userId}`,
      color: '#00ff00',
      widgetIds: ['widget-1'],
      canvasId: 'canvas-1',
      timestamp: Date.now(),
      ...overrides,
    });

    it('should add remote selection', () => {
      const { updateRemoteSelection } = usePresenceStore.getState();
      const selection = createMockSelection('user-1');

      updateRemoteSelection(selection);

      const selections = usePresenceStore.getState().selections;
      expect(selections.size).toBe(1);
      expect(selections.get('user-1')).toBeDefined();
      expect(selections.get('user-1')?.widgetIds).toEqual(['widget-1']);
    });

    it('should update existing remote selection', () => {
      const { updateRemoteSelection } = usePresenceStore.getState();

      updateRemoteSelection(createMockSelection('user-1', { widgetIds: ['widget-1'] }));
      updateRemoteSelection(createMockSelection('user-1', { widgetIds: ['widget-2', 'widget-3'] }));

      const selection = usePresenceStore.getState().selections.get('user-1');
      expect(selection?.widgetIds).toEqual(['widget-2', 'widget-3']);
    });

    it('should remove remote selection', () => {
      const { updateRemoteSelection, removeRemoteSelection } = usePresenceStore.getState();
      const selection = createMockSelection('user-1');

      updateRemoteSelection(selection);
      expect(usePresenceStore.getState().selections.size).toBe(1);

      removeRemoteSelection('user-1');

      const selections = usePresenceStore.getState().selections;
      expect(selections.size).toBe(0);
      expect(selections.has('user-1')).toBe(false);
    });

    it('should store selection bounds', () => {
      const { updateRemoteSelection } = usePresenceStore.getState();
      const selection = createMockSelection('user-1', {
        bounds: { x: 10, y: 20, width: 100, height: 50 },
      });

      updateRemoteSelection(selection);

      const storedSelection = usePresenceStore.getState().selections.get('user-1');
      expect(storedSelection?.bounds).toEqual({ x: 10, y: 20, width: 100, height: 50 });
    });
  });

  describe('Local Selection', () => {
    it('should set local selection', () => {
      const { setLocalSelection } = usePresenceStore.getState();

      setLocalSelection(['widget-1', 'widget-2'], 'canvas-1');

      const localSelection = usePresenceStore.getState().localSelection;
      expect(localSelection).toBeDefined();
      expect(localSelection?.userId).toBe('local');
      expect(localSelection?.widgetIds).toEqual(['widget-1', 'widget-2']);
      expect(localSelection?.canvasId).toBe('canvas-1');
    });

    it('should set local selection with bounds', () => {
      const { setLocalSelection } = usePresenceStore.getState();
      const bounds = { x: 0, y: 0, width: 200, height: 100 };

      setLocalSelection(['widget-1'], 'canvas-1', bounds);

      const localSelection = usePresenceStore.getState().localSelection;
      expect(localSelection?.bounds).toEqual(bounds);
    });

    it('should clear local selection', () => {
      const { setLocalSelection, clearLocalSelection } = usePresenceStore.getState();

      setLocalSelection(['widget-1'], 'canvas-1');
      expect(usePresenceStore.getState().localSelection).toBeDefined();

      clearLocalSelection();

      expect(usePresenceStore.getState().localSelection).toBeNull();
    });
  });

  describe('Typing Indicators', () => {
    const createMockTypingIndicator = (
      userId: string,
      overrides?: Partial<TypingState>
    ): TypingState => ({
      userId,
      displayName: `User ${userId}`,
      widgetId: 'widget-1',
      fieldName: 'title',
      timestamp: Date.now(),
      ...overrides,
    });

    it('should set typing indicator', () => {
      const { setTypingIndicator } = usePresenceStore.getState();
      const indicator = createMockTypingIndicator('user-1');

      setTypingIndicator(indicator);

      const indicators = usePresenceStore.getState().typingIndicators;
      expect(indicators.size).toBe(1);
      expect(indicators.get('user-1')).toBeDefined();
      expect(indicators.get('user-1')?.widgetId).toBe('widget-1');
      expect(indicators.get('user-1')?.fieldName).toBe('title');
    });

    it('should update existing typing indicator', () => {
      const { setTypingIndicator } = usePresenceStore.getState();

      setTypingIndicator(createMockTypingIndicator('user-1', { fieldName: 'title' }));
      setTypingIndicator(createMockTypingIndicator('user-1', { fieldName: 'description' }));

      const indicator = usePresenceStore.getState().typingIndicators.get('user-1');
      expect(indicator?.fieldName).toBe('description');
    });

    it('should remove typing indicator', () => {
      const { setTypingIndicator, removeTypingIndicator } = usePresenceStore.getState();
      const indicator = createMockTypingIndicator('user-1');

      setTypingIndicator(indicator);
      expect(usePresenceStore.getState().typingIndicators.size).toBe(1);

      removeTypingIndicator('user-1');

      const indicators = usePresenceStore.getState().typingIndicators;
      expect(indicators.size).toBe(0);
      expect(indicators.has('user-1')).toBe(false);
    });

    it('should set local typing indicator', () => {
      const { setLocalTyping } = usePresenceStore.getState();

      setLocalTyping('widget-1', 'title');

      const localTyping = usePresenceStore.getState().localTyping;
      expect(localTyping).toBeDefined();
      expect(localTyping?.userId).toBe('local');
      expect(localTyping?.widgetId).toBe('widget-1');
      expect(localTyping?.fieldName).toBe('title');
    });

    it('should clear local typing indicator', () => {
      const { setLocalTyping, clearLocalTyping } = usePresenceStore.getState();

      setLocalTyping('widget-1', 'title');
      expect(usePresenceStore.getState().localTyping).toBeDefined();

      clearLocalTyping();

      expect(usePresenceStore.getState().localTyping).toBeNull();
    });
  });

  describe('Drawings', () => {
    const createMockDrawing = (userId: string, overrides?: Partial<DrawingState>): DrawingState => ({
      userId,
      color: '#0000ff',
      strokeWidth: 2,
      points: [
        { x: 10, y: 10 },
        { x: 20, y: 20 },
      ],
      canvasId: 'canvas-1',
      startTime: Date.now(),
      ...overrides,
    });

    it('should add drawing', () => {
      const { updateDrawing } = usePresenceStore.getState();
      const drawing = createMockDrawing('user-1');

      updateDrawing(drawing);

      const drawings = usePresenceStore.getState().activeDrawings;
      expect(drawings.size).toBe(1);
      expect(drawings.get('user-1')).toBeDefined();
      expect(drawings.get('user-1')?.points.length).toBe(2);
    });

    it('should update existing drawing', () => {
      const { updateDrawing } = usePresenceStore.getState();

      updateDrawing(
        createMockDrawing('user-1', {
          points: [
            { x: 10, y: 10 },
            { x: 20, y: 20 },
          ],
        })
      );

      updateDrawing(
        createMockDrawing('user-1', {
          points: [
            { x: 10, y: 10 },
            { x: 20, y: 20 },
            { x: 30, y: 30 },
          ],
        })
      );

      const drawing = usePresenceStore.getState().activeDrawings.get('user-1');
      expect(drawing?.points.length).toBe(3);
    });

    it('should remove drawing', () => {
      const { updateDrawing, removeDrawing } = usePresenceStore.getState();
      const drawing = createMockDrawing('user-1');

      updateDrawing(drawing);
      expect(usePresenceStore.getState().activeDrawings.size).toBe(1);

      removeDrawing('user-1');

      const drawings = usePresenceStore.getState().activeDrawings;
      expect(drawings.size).toBe(0);
      expect(drawings.has('user-1')).toBe(false);
    });
  });

  describe('Reactions', () => {
    it('should add reaction', () => {
      const { addReaction } = usePresenceStore.getState();

      addReaction({
        userId: 'user-1',
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: 'canvas-1',
      });

      const reactions = usePresenceStore.getState().reactions;
      expect(reactions.length).toBe(1);
      expect(reactions[0].emoji).toBe('👍');
      expect(reactions[0].userId).toBe('user-1');
      expect(reactions[0].id).toBeDefined();
      expect(reactions[0].createdAt).toBeDefined();
    });

    it('should generate unique IDs for reactions', () => {
      const { addReaction } = usePresenceStore.getState();

      addReaction({
        userId: 'user-1',
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: 'canvas-1',
      });

      addReaction({
        userId: 'user-2',
        emoji: '❤️',
        position: { x: 200, y: 200 },
        canvasId: 'canvas-1',
      });

      const reactions = usePresenceStore.getState().reactions;
      expect(reactions[0].id).not.toBe(reactions[1].id);
    });

    it('should remove reaction by ID', () => {
      const { addReaction, removeReaction } = usePresenceStore.getState();

      addReaction({
        userId: 'user-1',
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: 'canvas-1',
      });

      const reactionId = usePresenceStore.getState().reactions[0].id;
      removeReaction(reactionId);

      const reactions = usePresenceStore.getState().reactions;
      expect(reactions.length).toBe(0);
    });

    it('should cleanup expired reactions', () => {
      const { addReaction, cleanupExpiredReactions } = usePresenceStore.getState();

      const now = 10000;
      vi.spyOn(Date, 'now').mockReturnValue(now);

      // Add fresh reaction
      addReaction({
        userId: 'user-1',
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: 'canvas-1',
      });

      // Manually add expired reaction
      usePresenceStore.setState({
        reactions: [
          ...usePresenceStore.getState().reactions,
          {
            id: 'expired-1',
            userId: 'user-2',
            emoji: '❤️',
            position: { x: 200, y: 200 },
            canvasId: 'canvas-1',
            createdAt: now - REACTION_DURATION - 1000,
          },
        ],
      });

      expect(usePresenceStore.getState().reactions.length).toBe(2);

      cleanupExpiredReactions();

      const reactions = usePresenceStore.getState().reactions;
      expect(reactions.length).toBe(1);
      expect(reactions[0].userId).toBe('user-1');
    });

    it('should auto-cleanup reactions after duration', () => {
      vi.useFakeTimers();
      const { addReaction } = usePresenceStore.getState();

      addReaction({
        userId: 'user-1',
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: 'canvas-1',
      });

      expect(usePresenceStore.getState().reactions.length).toBe(1);

      // Fast-forward time
      vi.advanceTimersByTime(REACTION_DURATION + 100);

      expect(usePresenceStore.getState().reactions.length).toBe(0);

      vi.useRealTimers();
    });
  });

  describe('Cursor Trails', () => {
    it('should update cursor trail', () => {
      const { updateCursorTrail } = usePresenceStore.getState();

      updateCursorTrail('user-1', { x: 100, y: 100 });

      const trails = usePresenceStore.getState().cursorTrails;
      expect(trails.has('user-1')).toBe(true);
      expect(trails.get('user-1')?.length).toBe(1);
      expect(trails.get('user-1')?.[0]).toMatchObject({
        x: 100,
        y: 100,
        opacity: 1,
      });
    });

    it('should append to existing trail', () => {
      const { updateCursorTrail } = usePresenceStore.getState();

      updateCursorTrail('user-1', { x: 100, y: 100 });
      updateCursorTrail('user-1', { x: 110, y: 110 });
      updateCursorTrail('user-1', { x: 120, y: 120 });

      const trail = usePresenceStore.getState().cursorTrails.get('user-1');
      expect(trail?.length).toBe(3);
    });

    it('should limit trail to MAX_TRAIL_POINTS', () => {
      const { updateCursorTrail } = usePresenceStore.getState();

      for (let i = 0; i < MAX_TRAIL_POINTS + 10; i++) {
        updateCursorTrail('user-1', { x: i * 10, y: i * 10 });
      }

      const trail = usePresenceStore.getState().cursorTrails.get('user-1');
      expect(trail?.length).toBe(MAX_TRAIL_POINTS);
    });

    it('should cleanup old trail points', () => {
      const { updateCursorTrail, cleanupTrails } = usePresenceStore.getState();

      const now = 10000;
      vi.spyOn(Date, 'now').mockReturnValue(now);

      // Add recent point
      updateCursorTrail('user-1', { x: 100, y: 100 });

      // Manually add old point
      usePresenceStore.setState({
        cursorTrails: new Map([
          [
            'user-1',
            [
              {
                x: 50,
                y: 50,
                timestamp: now - TRAIL_DURATION - 1000,
                opacity: 1,
              },
              ...(usePresenceStore.getState().cursorTrails.get('user-1') || []),
            ],
          ],
        ]),
      });

      expect(usePresenceStore.getState().cursorTrails.get('user-1')?.length).toBe(2);

      cleanupTrails();

      const trail = usePresenceStore.getState().cursorTrails.get('user-1');
      expect(trail?.length).toBe(1);
      expect(trail?.[0].x).toBe(100);
    });

    it('should update opacity based on age during cleanup', () => {
      const { cleanupTrails } = usePresenceStore.getState();

      const now = 10000;
      vi.spyOn(Date, 'now').mockReturnValue(now);

      // Manually add trail points with different ages
      usePresenceStore.setState({
        cursorTrails: new Map([
          [
            'user-1',
            [
              {
                x: 50,
                y: 50,
                timestamp: now - TRAIL_DURATION - 1000, // Old point to be filtered
                opacity: 1,
              },
              {
                x: 100,
                y: 100,
                timestamp: now - 250, // 250ms old
                opacity: 1,
              },
            ],
          ],
        ]),
      });

      cleanupTrails();

      const trail = usePresenceStore.getState().cursorTrails.get('user-1');
      expect(trail?.length).toBe(1); // Old point removed
      expect(trail?.[0].opacity).toBeCloseTo(0.5, 1); // 250ms old out of 500ms duration
    });

    it('should remove trail if all points are old', () => {
      const { cleanupTrails } = usePresenceStore.getState();

      const now = 10000;
      vi.spyOn(Date, 'now').mockReturnValue(now);

      // Manually add old trail
      usePresenceStore.setState({
        cursorTrails: new Map([
          [
            'user-1',
            [
              {
                x: 50,
                y: 50,
                timestamp: now - TRAIL_DURATION - 1000,
                opacity: 1,
              },
            ],
          ],
        ]),
      });

      cleanupTrails();

      const trails = usePresenceStore.getState().cursorTrails;
      expect(trails.has('user-1')).toBe(false);
    });

    it('should toggle trails on', () => {
      const { toggleTrails } = usePresenceStore.getState();

      usePresenceStore.setState({ showTrails: false });

      toggleTrails(true);

      expect(usePresenceStore.getState().showTrails).toBe(true);
    });

    it('should toggle trails off and clear all trails', () => {
      const { updateCursorTrail, toggleTrails } = usePresenceStore.getState();

      updateCursorTrail('user-1', { x: 100, y: 100 });
      updateCursorTrail('user-2', { x: 200, y: 200 });

      expect(usePresenceStore.getState().cursorTrails.size).toBe(2);

      toggleTrails(false);

      expect(usePresenceStore.getState().showTrails).toBe(false);
      expect(usePresenceStore.getState().cursorTrails.size).toBe(0);
    });
  });

  describe('Interpolation', () => {
    const createCursorWithPositions = (
      userId: string,
      previous: Point,
      current: Point,
      timestamp: number
    ): CursorState => ({
      userId,
      displayName: `User ${userId}`,
      color: '#ff0000',
      position: current,
      previousPosition: previous,
      timestamp,
      visible: true,
      tool: 'select',
      isPressed: false,
      canvasId: 'canvas-1',
    });

    it('should return current position when smoothing is disabled', () => {
      const { setCursorSmoothing, getInterpolatedPosition } = usePresenceStore.getState();

      setCursorSmoothing(false);

      usePresenceStore.setState({
        cursors: new Map([
          [
            'user-1',
            createCursorWithPositions('user-1', { x: 100, y: 100 }, { x: 200, y: 200 }, Date.now()),
          ],
        ]),
      });

      const position = getInterpolatedPosition('user-1', Date.now());
      expect(position).toEqual({ x: 200, y: 200 });
    });

    it('should return null for non-existent cursor', () => {
      const { getInterpolatedPosition } = usePresenceStore.getState();

      const position = getInterpolatedPosition('non-existent', Date.now());
      expect(position).toBeNull();
    });

    it('should interpolate position when data is fresh', () => {
      const { getInterpolatedPosition } = usePresenceStore.getState();

      const cursorTime = 1000;
      const currentTime = cursorTime + CURSOR_BROADCAST_INTERVAL / 2; // Halfway through interval

      usePresenceStore.setState({
        cursors: new Map([
          ['user-1', createCursorWithPositions('user-1', { x: 100, y: 100 }, { x: 200, y: 200 }, cursorTime)],
        ]),
        interpolationFactor: 1.0, // Full interpolation for easier testing
      });

      const position = getInterpolatedPosition('user-1', currentTime);
      expect(position).toBeDefined();
      // At halfway point with factor 1.0, should be 50% interpolated
      expect(position?.x).toBeCloseTo(150, 0);
      expect(position?.y).toBeCloseTo(150, 0);
    });

    it('should return current position when data is stale', () => {
      const { getInterpolatedPosition } = usePresenceStore.getState();

      const cursorTime = 1000;
      const currentTime = cursorTime + CURSOR_BROADCAST_INTERVAL * 3; // Too old

      usePresenceStore.setState({
        cursors: new Map([
          ['user-1', createCursorWithPositions('user-1', { x: 100, y: 100 }, { x: 200, y: 200 }, cursorTime)],
        ]),
      });

      const position = getInterpolatedPosition('user-1', currentTime);
      expect(position).toEqual({ x: 200, y: 200 });
    });

    it('should set cursor smoothing', () => {
      const { setCursorSmoothing } = usePresenceStore.getState();

      setCursorSmoothing(true);
      expect(usePresenceStore.getState().cursorSmoothingEnabled).toBe(true);

      setCursorSmoothing(false);
      expect(usePresenceStore.getState().cursorSmoothingEnabled).toBe(false);
    });

    it('should set interpolation factor', () => {
      const { setInterpolationFactor } = usePresenceStore.getState();

      setInterpolationFactor(0.5);
      expect(usePresenceStore.getState().interpolationFactor).toBe(0.5);
    });

    it('should clamp interpolation factor to 0-1 range', () => {
      const { setInterpolationFactor } = usePresenceStore.getState();

      setInterpolationFactor(-0.5);
      expect(usePresenceStore.getState().interpolationFactor).toBe(0);

      setInterpolationFactor(1.5);
      expect(usePresenceStore.getState().interpolationFactor).toBe(1);
    });
  });

  describe('Selections Visibility', () => {
    it('should toggle selections on', () => {
      const { toggleSelections } = usePresenceStore.getState();

      usePresenceStore.setState({ showSelections: false });

      toggleSelections(true);

      expect(usePresenceStore.getState().showSelections).toBe(true);
    });

    it('should toggle selections off', () => {
      const { toggleSelections } = usePresenceStore.getState();

      toggleSelections(false);

      expect(usePresenceStore.getState().showSelections).toBe(false);
    });
  });

  describe('Canvas Filtering', () => {
    beforeEach(() => {
      const { updateRemoteCursor, updateRemoteSelection } = usePresenceStore.getState();

      // Add cursors on different canvases
      updateRemoteCursor({
        userId: 'user-1',
        displayName: 'User 1',
        color: '#ff0000',
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-1',
      });

      updateRemoteCursor({
        userId: 'user-2',
        displayName: 'User 2',
        color: '#00ff00',
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-2',
      });

      updateRemoteCursor({
        userId: 'user-3',
        displayName: 'User 3',
        color: '#0000ff',
        position: { x: 300, y: 300 },
        timestamp: Date.now(),
        visible: false, // Not visible
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-1',
      });

      // Add selections on different canvases
      updateRemoteSelection({
        userId: 'user-1',
        displayName: 'User 1',
        color: '#ff0000',
        widgetIds: ['widget-1'],
        canvasId: 'canvas-1',
        timestamp: Date.now(),
      });

      updateRemoteSelection({
        userId: 'user-2',
        displayName: 'User 2',
        color: '#00ff00',
        widgetIds: ['widget-2'],
        canvasId: 'canvas-2',
        timestamp: Date.now(),
      });
    });

    it('should get cursors on specific canvas', () => {
      const { getCursorsOnCanvas } = usePresenceStore.getState();

      const canvas1Cursors = getCursorsOnCanvas('canvas-1');
      expect(canvas1Cursors.length).toBe(1); // Only visible cursor
      expect(canvas1Cursors[0].userId).toBe('user-1');
    });

    it('should only return visible cursors', () => {
      const { getCursorsOnCanvas } = usePresenceStore.getState();

      const canvas1Cursors = getCursorsOnCanvas('canvas-1');
      expect(canvas1Cursors.every((c) => c.visible)).toBe(true);
    });

    it('should return empty array for canvas with no cursors', () => {
      const { getCursorsOnCanvas } = usePresenceStore.getState();

      const cursors = getCursorsOnCanvas('canvas-3');
      expect(cursors).toEqual([]);
    });

    it('should get selections on specific canvas', () => {
      const { getSelectionsOnCanvas } = usePresenceStore.getState();

      const canvas1Selections = getSelectionsOnCanvas('canvas-1');
      expect(canvas1Selections.length).toBe(1);
      expect(canvas1Selections[0].userId).toBe('user-1');
    });

    it('should return empty array for canvas with no selections', () => {
      const { getSelectionsOnCanvas } = usePresenceStore.getState();

      const selections = getSelectionsOnCanvas('canvas-3');
      expect(selections).toEqual([]);
    });
  });

  describe('Reset Operations', () => {
    beforeEach(() => {
      const {
        updateRemoteCursor,
        updateRemoteSelection,
        setTypingIndicator,
        updateDrawing,
        addReaction,
        setLocalCursor,
        setLocalSelection,
        setLocalTyping,
      } = usePresenceStore.getState();

      // Populate state
      updateRemoteCursor({
        userId: 'user-1',
        displayName: 'User 1',
        color: '#ff0000',
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-1',
      });

      updateRemoteSelection({
        userId: 'user-1',
        displayName: 'User 1',
        color: '#ff0000',
        widgetIds: ['widget-1'],
        canvasId: 'canvas-1',
        timestamp: Date.now(),
      });

      setTypingIndicator({
        userId: 'user-1',
        displayName: 'User 1',
        widgetId: 'widget-1',
        fieldName: 'title',
        timestamp: Date.now(),
      });

      updateDrawing({
        userId: 'user-1',
        color: '#0000ff',
        strokeWidth: 2,
        points: [{ x: 10, y: 10 }],
        canvasId: 'canvas-1',
        startTime: Date.now(),
      });

      addReaction({
        userId: 'user-1',
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: 'canvas-1',
      });

      setLocalCursor({ x: 100, y: 100 }, 'canvas-1');
      setLocalSelection(['widget-1'], 'canvas-1');
      setLocalTyping('widget-1', 'title');
    });

    it('should reset all state', () => {
      const { reset } = usePresenceStore.getState();

      reset();

      const state = usePresenceStore.getState();
      expect(state.cursors.size).toBe(0);
      expect(state.cursorTrails.size).toBe(0);
      expect(state.selections.size).toBe(0);
      expect(state.typingIndicators.size).toBe(0);
      expect(state.activeDrawings.size).toBe(0);
      expect(state.reactions.length).toBe(0);
      expect(state.localCursor).toBeNull();
      expect(state.localSelection).toBeNull();
      expect(state.localTyping).toBeNull();
    });

    it('should reset for specific canvas only', () => {
      const { updateRemoteCursor, updateRemoteSelection, addReaction, resetForCanvas } =
        usePresenceStore.getState();

      // Add items to canvas-2
      updateRemoteCursor({
        userId: 'user-2',
        displayName: 'User 2',
        color: '#00ff00',
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-2',
      });

      updateRemoteSelection({
        userId: 'user-2',
        displayName: 'User 2',
        color: '#00ff00',
        widgetIds: ['widget-2'],
        canvasId: 'canvas-2',
        timestamp: Date.now(),
      });

      addReaction({
        userId: 'user-2',
        emoji: '❤️',
        position: { x: 200, y: 200 },
        canvasId: 'canvas-2',
      });

      resetForCanvas('canvas-1');

      const state = usePresenceStore.getState();
      expect(state.cursors.size).toBe(1); // Only canvas-2 cursor remains
      expect(state.cursors.has('user-2')).toBe(true);
      expect(state.cursors.has('user-1')).toBe(false);
      expect(state.selections.size).toBe(1); // Only canvas-2 selection remains
      expect(state.selections.has('user-2')).toBe(true);
      expect(state.selections.has('user-1')).toBe(false);
      expect(state.reactions.length).toBe(1); // Only canvas-2 reaction remains
      expect(state.reactions[0].userId).toBe('user-2');
    });

    it('should remove cursor trails when resetting canvas', () => {
      const { updateCursorTrail, resetForCanvas } = usePresenceStore.getState();

      updateCursorTrail('user-1', { x: 100, y: 100 });

      expect(usePresenceStore.getState().cursorTrails.has('user-1')).toBe(true);

      resetForCanvas('canvas-1');

      expect(usePresenceStore.getState().cursorTrails.has('user-1')).toBe(false);
    });

    it('should remove drawings when resetting canvas', () => {
      const { updateDrawing, resetForCanvas } = usePresenceStore.getState();

      updateDrawing({
        userId: 'user-2',
        color: '#00ff00',
        strokeWidth: 2,
        points: [{ x: 10, y: 10 }],
        canvasId: 'canvas-2',
        startTime: Date.now(),
      });

      expect(usePresenceStore.getState().activeDrawings.size).toBe(2);

      resetForCanvas('canvas-1');

      const drawings = usePresenceStore.getState().activeDrawings;
      expect(drawings.size).toBe(1);
      expect(drawings.has('user-2')).toBe(true);
      expect(drawings.has('user-1')).toBe(false);
    });
  });

  describe('Selectors', () => {
    beforeEach(() => {
      const { updateRemoteCursor } = usePresenceStore.getState();

      updateRemoteCursor({
        userId: 'user-1',
        displayName: 'User 1',
        color: '#ff0000',
        position: { x: 100, y: 100 },
        timestamp: Date.now(),
        visible: true,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-1',
      });

      updateRemoteCursor({
        userId: 'user-2',
        displayName: 'User 2',
        color: '#00ff00',
        position: { x: 200, y: 200 },
        timestamp: Date.now(),
        visible: false,
        tool: 'select',
        isPressed: false,
        canvasId: 'canvas-1',
      });
    });

    it('should select visible cursors only', async () => {
      const { selectVisibleCursors } = await import('../usePresenceStore');
      const state = usePresenceStore.getState();

      const visibleCursors = selectVisibleCursors(state);
      expect(visibleCursors.length).toBe(1);
      expect(visibleCursors[0].userId).toBe('user-1');
    });

    it('should select cursor count', async () => {
      const { selectCursorCount } = await import('../usePresenceStore');
      const state = usePresenceStore.getState();

      const count = selectCursorCount(state);
      expect(count).toBe(2);
    });

    it('should select all selections', async () => {
      const { selectAllSelections } = await import('../usePresenceStore');
      const { updateRemoteSelection } = usePresenceStore.getState();

      updateRemoteSelection({
        userId: 'user-1',
        displayName: 'User 1',
        color: '#ff0000',
        widgetIds: ['widget-1'],
        canvasId: 'canvas-1',
        timestamp: Date.now(),
      });

      const state = usePresenceStore.getState();
      const selections = selectAllSelections(state);
      expect(selections.length).toBe(1);
    });

    it('should select typing indicators', async () => {
      const { selectTypingIndicators } = await import('../usePresenceStore');
      const { setTypingIndicator } = usePresenceStore.getState();

      setTypingIndicator({
        userId: 'user-1',
        displayName: 'User 1',
        widgetId: 'widget-1',
        fieldName: 'title',
        timestamp: Date.now(),
      });

      const state = usePresenceStore.getState();
      const indicators = selectTypingIndicators(state);
      expect(indicators.length).toBe(1);
    });

    it('should select reactions', async () => {
      const { selectReactions } = await import('../usePresenceStore');
      const { addReaction } = usePresenceStore.getState();

      addReaction({
        userId: 'user-1',
        emoji: '👍',
        position: { x: 100, y: 100 },
        canvasId: 'canvas-1',
      });

      const state = usePresenceStore.getState();
      const reactions = selectReactions(state);
      expect(reactions.length).toBe(1);
    });

    it('should select show trails', async () => {
      const { selectShowTrails } = await import('../usePresenceStore');
      const state = usePresenceStore.getState();

      const showTrails = selectShowTrails(state);
      expect(showTrails).toBe(true);
    });

    it('should select local cursor', async () => {
      const { selectLocalCursor } = await import('../usePresenceStore');
      const { setLocalCursor } = usePresenceStore.getState();

      setLocalCursor({ x: 100, y: 100 }, 'canvas-1');

      const state = usePresenceStore.getState();
      const localCursor = selectLocalCursor(state);
      expect(localCursor).toBeDefined();
      expect(localCursor?.userId).toBe('local');
    });

    it('should select local selection', async () => {
      const { selectLocalSelection } = await import('../usePresenceStore');
      const { setLocalSelection } = usePresenceStore.getState();

      setLocalSelection(['widget-1'], 'canvas-1');

      const state = usePresenceStore.getState();
      const localSelection = selectLocalSelection(state);
      expect(localSelection).toBeDefined();
      expect(localSelection?.userId).toBe('local');
    });

    it('should select online users', async () => {
      const { selectOnlineUsers } = await import('../usePresenceStore');
      const { setOnlineUsers } = usePresenceStore.getState();

      setOnlineUsers(['user-1', 'user-2']);

      const state = usePresenceStore.getState();
      const onlineUsers = selectOnlineUsers(state);
      expect(onlineUsers.size).toBe(2);
      expect(onlineUsers.has('user-1')).toBe(true);
      expect(onlineUsers.has('user-2')).toBe(true);
    });

    it('should select online user count', async () => {
      const { selectOnlineUserCount } = await import('../usePresenceStore');
      const { setOnlineUsers } = usePresenceStore.getState();

      setOnlineUsers(['user-1', 'user-2', 'user-3']);

      const state = usePresenceStore.getState();
      const count = selectOnlineUserCount(state);
      expect(count).toBe(3);
    });

    it('should select if user is online', async () => {
      const { selectIsUserOnline } = await import('../usePresenceStore');
      const { setOnlineUsers } = usePresenceStore.getState();

      setOnlineUsers(['user-1', 'user-2']);

      const state = usePresenceStore.getState();
      expect(selectIsUserOnline('user-1')(state)).toBe(true);
      expect(selectIsUserOnline('user-3')(state)).toBe(false);
    });

    it('should select user last seen', async () => {
      const { selectUserLastSeen } = await import('../usePresenceStore');
      const { setUserOnline, setUserOffline } = usePresenceStore.getState();

      setUserOnline('user-1');

      const state = usePresenceStore.getState();
      const lastSeen = selectUserLastSeen('user-1')(state);
      expect(lastSeen).toBeDefined();
      expect(typeof lastSeen).toBe('number');
    });
  });

  describe('Online Users Management', () => {
    it('should set user online', () => {
      const { setUserOnline } = usePresenceStore.getState();

      setUserOnline('user-1');

      const state = usePresenceStore.getState();
      expect(state.onlineUsers.has('user-1')).toBe(true);
      expect(state.userLastSeen.has('user-1')).toBe(true);
    });

    it('should update last seen when setting user online', () => {
      const { setUserOnline } = usePresenceStore.getState();

      const before = Date.now();
      setUserOnline('user-1');
      const after = Date.now();

      const state = usePresenceStore.getState();
      const lastSeen = state.userLastSeen.get('user-1');
      expect(lastSeen).toBeGreaterThanOrEqual(before);
      expect(lastSeen).toBeLessThanOrEqual(after);
    });

    it('should set user offline', () => {
      const { setUserOnline, setUserOffline } = usePresenceStore.getState();

      setUserOnline('user-1');
      expect(usePresenceStore.getState().onlineUsers.has('user-1')).toBe(true);

      setUserOffline('user-1');

      const state = usePresenceStore.getState();
      expect(state.onlineUsers.has('user-1')).toBe(false);
      // Last seen should still be tracked
      expect(state.userLastSeen.has('user-1')).toBe(true);
    });

    it('should set multiple online users at once', () => {
      const { setOnlineUsers } = usePresenceStore.getState();

      setOnlineUsers(['user-1', 'user-2', 'user-3']);

      const state = usePresenceStore.getState();
      expect(state.onlineUsers.size).toBe(3);
      expect(state.onlineUsers.has('user-1')).toBe(true);
      expect(state.onlineUsers.has('user-2')).toBe(true);
      expect(state.onlineUsers.has('user-3')).toBe(true);
    });

    it('should replace existing online users when setting all', () => {
      const { setOnlineUsers } = usePresenceStore.getState();

      setOnlineUsers(['user-1', 'user-2']);
      expect(usePresenceStore.getState().onlineUsers.size).toBe(2);

      setOnlineUsers(['user-3', 'user-4']);

      const state = usePresenceStore.getState();
      expect(state.onlineUsers.size).toBe(2);
      expect(state.onlineUsers.has('user-1')).toBe(false);
      expect(state.onlineUsers.has('user-3')).toBe(true);
      expect(state.onlineUsers.has('user-4')).toBe(true);
    });

    it('should check if user is online', () => {
      const { setOnlineUsers, isUserOnline } = usePresenceStore.getState();

      setOnlineUsers(['user-1', 'user-2']);

      expect(isUserOnline('user-1')).toBe(true);
      expect(isUserOnline('user-2')).toBe(true);
      expect(isUserOnline('user-3')).toBe(false);
    });

    it('should get user last seen', () => {
      const { setUserOnline, setUserOffline, getUserLastSeen } = usePresenceStore.getState();

      setUserOnline('user-1');
      const lastSeen = getUserLastSeen('user-1');

      expect(lastSeen).toBeDefined();
      expect(typeof lastSeen).toBe('number');
    });

    it('should return undefined for unknown user last seen', () => {
      const { getUserLastSeen } = usePresenceStore.getState();

      const lastSeen = getUserLastSeen('unknown-user');
      expect(lastSeen).toBeUndefined();
    });

    it('should update last seen on offline', () => {
      const { setUserOnline, setUserOffline, getUserLastSeen } = usePresenceStore.getState();

      setUserOnline('user-1');
      const onlineLastSeen = getUserLastSeen('user-1');

      // Small delay to ensure different timestamps
      const laterTime = Date.now() + 1000;
      vi.spyOn(Date, 'now').mockReturnValue(laterTime);

      setUserOffline('user-1');
      const offlineLastSeen = getUserLastSeen('user-1');

      expect(offlineLastSeen).toBeGreaterThanOrEqual(onlineLastSeen!);
    });
  });

  describe('formatLastSeen', () => {
    it('should format unknown timestamp', async () => {
      const { formatLastSeen } = await import('../usePresenceStore');

      expect(formatLastSeen(undefined)).toBe('Unknown');
    });

    it('should format just now', async () => {
      const { formatLastSeen } = await import('../usePresenceStore');

      const now = Date.now();
      expect(formatLastSeen(now)).toBe('Just now');
      expect(formatLastSeen(now - 30000)).toBe('Just now'); // 30 seconds ago
    });

    it('should format minutes ago', async () => {
      const { formatLastSeen } = await import('../usePresenceStore');

      const now = Date.now();
      expect(formatLastSeen(now - 120000)).toBe('2m ago'); // 2 minutes ago
      expect(formatLastSeen(now - 300000)).toBe('5m ago'); // 5 minutes ago
    });

    it('should format hours ago', async () => {
      const { formatLastSeen } = await import('../usePresenceStore');

      const now = Date.now();
      expect(formatLastSeen(now - 3600000)).toBe('1h ago'); // 1 hour ago
      expect(formatLastSeen(now - 7200000)).toBe('2h ago'); // 2 hours ago
    });

    it('should format days ago', async () => {
      const { formatLastSeen } = await import('../usePresenceStore');

      const now = Date.now();
      expect(formatLastSeen(now - 86400000)).toBe('1d ago'); // 1 day ago
      expect(formatLastSeen(now - 172800000)).toBe('2d ago'); // 2 days ago
    });

    it('should format dates for over a week ago', async () => {
      const { formatLastSeen } = await import('../usePresenceStore');

      const now = Date.now();
      const weekAgo = now - 604800000 - 1000; // Over 7 days ago
      const result = formatLastSeen(weekAgo);

      // Should be a date string
      expect(result).not.toBe('Unknown');
      expect(result).not.toContain('ago');
    });
  });
});

/**
 * StickerNest v2 - useCollaborationStore Tests
 * Comprehensive unit tests for the Collaboration Store including:
 * - Connection management (connect, disconnect, status)
 * - Local user management
 * - Room management (create, join, leave, settings, invites)
 * - Collaborator management (add, remove, update, roles, kick)
 * - View switching (canvas navigation, following users)
 * - Offline support (pending operations, sync)
 * - UI state (sidebar, modals, tabs)
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  useCollaborationStore,
  selectConnectionStatus,
  selectLocalUser,
  selectCurrentRoom,
  selectCollaborators,
  selectRemoteCollaborators,
  selectCollaboratorCount,
  selectFollowingUser,
  selectIsRoomOwner,
  selectCanEdit,
  selectPendingOperationCount,
} from '../useCollaborationStore';
import type {
  Collaborator,
  CollaborationRoom,
  ConnectionStatus,
  CollaboratorRole,
  RoomSettings,
  PendingOperation,
} from '../useCollaborationStore';

// Helper function to create mock collaborator
const createMockCollaborator = (
  id: string,
  overrides?: Partial<Collaborator>
): Collaborator => ({
  id,
  displayName: `User ${id}`,
  color: '#FF6B6B',
  role: 'editor',
  isLocal: false,
  lastActivity: Date.now(),
  isActive: true,
  deviceType: 'desktop',
  connectionQuality: 'excellent',
  ...overrides,
});

// Helper function to create mock room
const createMockRoom = (
  id: string,
  ownerId: string,
  overrides?: Partial<CollaborationRoom>
): CollaborationRoom => ({
  id,
  name: `Room ${id}`,
  ownerId,
  canvasIds: ['canvas-1', 'canvas-2'],
  activeCanvasId: 'canvas-1',
  createdAt: Date.now(),
  lastActivity: Date.now(),
  settings: {
    viewerReactions: true,
    viewerChat: true,
    editorsCanInvite: false,
    showCursorTrails: true,
    showSelections: true,
    maxParticipants: 0,
    requirePassword: false,
    idleTimeout: 30,
    syncViewport: false,
  },
  ...overrides,
});

describe('useCollaborationStore', () => {
  // Reset store state before each test
  beforeEach(() => {
    useCollaborationStore.setState({
      connectionStatus: 'disconnected',
      serverUrl: null,
      connectionError: null,
      lastConnected: null,
      reconnectAttempts: 0,
      localUser: null,
      currentRoom: null,
      collaborators: new Map(),
      viewStates: new Map(),
      followingUserId: null,
      pendingOperations: [],
      isOfflineMode: false,
      isSidebarOpen: false,
      isInviteModalOpen: false,
      activeTab: 'participants',
    });
  });

  afterEach(() => {
    // Clean up after each test
    useCollaborationStore.getState().reset();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useCollaborationStore.getState();

      expect(state.connectionStatus).toBe('disconnected');
      expect(state.serverUrl).toBeNull();
      expect(state.connectionError).toBeNull();
      expect(state.lastConnected).toBeNull();
      expect(state.reconnectAttempts).toBe(0);
      expect(state.localUser).toBeNull();
      expect(state.currentRoom).toBeNull();
      expect(state.collaborators.size).toBe(0);
      expect(state.viewStates.size).toBe(0);
      expect(state.followingUserId).toBeNull();
      expect(state.pendingOperations).toEqual([]);
      expect(state.isOfflineMode).toBe(false);
      expect(state.isSidebarOpen).toBe(false);
      expect(state.isInviteModalOpen).toBe(false);
      expect(state.activeTab).toBe('participants');
    });
  });

  describe('Connection Management', () => {
    it('should connect to server', () => {
      const { connect } = useCollaborationStore.getState();

      connect('wss://example.com/collab');

      const state = useCollaborationStore.getState();
      expect(state.serverUrl).toBe('wss://example.com/collab');
      expect(state.connectionStatus).toBe('connecting');
      expect(state.connectionError).toBeNull();
      expect(state.reconnectAttempts).toBe(0);
    });

    it('should disconnect from server', () => {
      const { connect, disconnect } = useCollaborationStore.getState();

      // Setup connected state
      connect('wss://example.com/collab');
      useCollaborationStore.setState({
        connectionStatus: 'connected',
        currentRoom: createMockRoom('room-1', 'user-1'),
        collaborators: new Map([['user-2', createMockCollaborator('user-2')]]),
        followingUserId: 'user-2',
      });

      disconnect();

      const state = useCollaborationStore.getState();
      expect(state.connectionStatus).toBe('disconnected');
      expect(state.currentRoom).toBeNull();
      expect(state.collaborators.size).toBe(0);
      expect(state.followingUserId).toBeNull();
    });

    it('should set connection status to connected', () => {
      const { setConnectionStatus } = useCollaborationStore.getState();
      const beforeTime = Date.now();

      setConnectionStatus('connected');

      const state = useCollaborationStore.getState();
      expect(state.connectionStatus).toBe('connected');
      expect(state.lastConnected).toBeGreaterThanOrEqual(beforeTime);
      expect(state.connectionError).toBeNull();
      expect(state.reconnectAttempts).toBe(0);
      expect(state.isOfflineMode).toBe(false);
    });

    it('should set connection status with error', () => {
      const { setConnectionStatus } = useCollaborationStore.getState();

      setConnectionStatus('error', 'Connection timeout');

      const state = useCollaborationStore.getState();
      expect(state.connectionStatus).toBe('error');
      expect(state.connectionError).toBe('Connection timeout');
    });

    it('should increment reconnect attempts when reconnecting', () => {
      const { setConnectionStatus } = useCollaborationStore.getState();

      setConnectionStatus('reconnecting');
      expect(useCollaborationStore.getState().reconnectAttempts).toBe(1);

      setConnectionStatus('reconnecting');
      expect(useCollaborationStore.getState().reconnectAttempts).toBe(2);

      setConnectionStatus('reconnecting');
      expect(useCollaborationStore.getState().reconnectAttempts).toBe(3);
    });

    it('should reset reconnect attempts on successful connection', () => {
      const { setConnectionStatus } = useCollaborationStore.getState();

      useCollaborationStore.setState({ reconnectAttempts: 5 });

      setConnectionStatus('connected');

      expect(useCollaborationStore.getState().reconnectAttempts).toBe(0);
    });
  });

  describe('Local User Management', () => {
    it('should set local user', () => {
      const { setLocalUser } = useCollaborationStore.getState();
      const user = createMockCollaborator('user-1', { isLocal: false });

      setLocalUser(user);

      const state = useCollaborationStore.getState();
      expect(state.localUser).toBeDefined();
      expect(state.localUser?.id).toBe('user-1');
      expect(state.localUser?.isLocal).toBe(true); // Should be forced to true
    });

    it('should update local user properties', () => {
      const { setLocalUser, updateLocalUser } = useCollaborationStore.getState();
      const user = createMockCollaborator('user-1', { displayName: 'Original' });

      setLocalUser(user);
      updateLocalUser({ displayName: 'Updated Name', currentCanvasId: 'canvas-2' });

      const state = useCollaborationStore.getState();
      expect(state.localUser?.displayName).toBe('Updated Name');
      expect(state.localUser?.currentCanvasId).toBe('canvas-2');
    });

    it('should not update if local user not set', () => {
      const { updateLocalUser } = useCollaborationStore.getState();

      updateLocalUser({ displayName: 'Updated' });

      expect(useCollaborationStore.getState().localUser).toBeNull();
    });
  });

  describe('Room Management - Creation and Joining', () => {
    it('should create a room', () => {
      const { setLocalUser, createRoom } = useCollaborationStore.getState();
      const user = createMockCollaborator('user-1');

      setLocalUser(user);
      const room = createRoom('My Room', ['canvas-1', 'canvas-2']);

      expect(room).toBeDefined();
      expect(room.name).toBe('My Room');
      expect(room.ownerId).toBe('user-1');
      expect(room.canvasIds).toEqual(['canvas-1', 'canvas-2']);
      expect(room.activeCanvasId).toBe('canvas-1');
      expect(room.id).toMatch(/^room_/);

      const state = useCollaborationStore.getState();
      expect(state.currentRoom).toBe(room);
      expect(state.collaborators.size).toBe(1);
      expect(state.collaborators.get('user-1')?.role).toBe('owner');
    });

    it('should throw error when creating room without local user', () => {
      const { createRoom } = useCollaborationStore.getState();

      expect(() => createRoom('My Room', ['canvas-1'])).toThrow(
        'Must be logged in to create a room'
      );
    });

    it('should create room with default settings', () => {
      const { setLocalUser, createRoom } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-1'));
      const room = createRoom('Test Room', ['canvas-1']);

      expect(room.settings).toEqual({
        viewerReactions: true,
        viewerChat: true,
        editorsCanInvite: false,
        showCursorTrails: true,
        showSelections: true,
        maxParticipants: 0,
        requirePassword: false,
        idleTimeout: 30,
        syncViewport: false,
      });
    });

    it('should join room', () => {
      const { joinRoom } = useCollaborationStore.getState();
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      joinRoom('room-123', 'invite-code');

      expect(useCollaborationStore.getState().connectionStatus).toBe('connecting');
      expect(consoleLogSpy).toHaveBeenCalledWith('Joining room: room-123');

      consoleLogSpy.mockRestore();
    });

    it('should leave room', () => {
      const { setLocalUser, createRoom, leaveRoom } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);

      // Add some state
      useCollaborationStore.setState({
        viewStates: new Map([
          [
            'canvas-1',
            {
              canvasId: 'canvas-1',
              viewport: { x: 0, y: 0, zoom: 1 },
              updatedAt: Date.now(),
            },
          ],
        ]),
        followingUserId: 'user-2',
      });

      leaveRoom();

      const state = useCollaborationStore.getState();
      expect(state.currentRoom).toBeNull();
      expect(state.collaborators.size).toBe(0);
      expect(state.viewStates.size).toBe(0);
      expect(state.followingUserId).toBeNull();
    });
  });

  describe('Room Management - Settings', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
    });

    it('should update room settings', () => {
      const { updateRoomSettings } = useCollaborationStore.getState();

      updateRoomSettings({
        viewerReactions: false,
        maxParticipants: 10,
        syncViewport: true,
      });

      const room = useCollaborationStore.getState().currentRoom;
      expect(room?.settings.viewerReactions).toBe(false);
      expect(room?.settings.maxParticipants).toBe(10);
      expect(room?.settings.syncViewport).toBe(true);
      // Other settings should remain unchanged
      expect(room?.settings.viewerChat).toBe(true);
    });

    it('should update room last activity when settings change', () => {
      const { updateRoomSettings } = useCollaborationStore.getState();
      const beforeTime = Date.now();

      updateRoomSettings({ viewerChat: false });

      const room = useCollaborationStore.getState().currentRoom;
      expect(room?.lastActivity).toBeGreaterThanOrEqual(beforeTime);
    });

    it('should not update settings if no current room', () => {
      const { leaveRoom, updateRoomSettings } = useCollaborationStore.getState();

      leaveRoom();
      updateRoomSettings({ viewerReactions: false });

      expect(useCollaborationStore.getState().currentRoom).toBeNull();
    });
  });

  describe('Room Management - Invite Codes', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
    });

    it('should generate invite code', () => {
      const { generateInviteCode } = useCollaborationStore.getState();
      const beforeTime = Date.now();

      const code = generateInviteCode(60);

      expect(code).toBeDefined();
      expect(code).toHaveLength(6);
      expect(code).toMatch(/^[A-Z0-9]+$/);

      const room = useCollaborationStore.getState().currentRoom;
      expect(room?.inviteCode).toBe(code);
      expect(room?.inviteExpires).toBeGreaterThanOrEqual(beforeTime + 60 * 60 * 1000);
    });

    it('should generate invite code with default 60 minute expiry', () => {
      const { generateInviteCode } = useCollaborationStore.getState();
      const beforeTime = Date.now();

      generateInviteCode();

      const room = useCollaborationStore.getState().currentRoom;
      expect(room?.inviteExpires).toBeGreaterThanOrEqual(beforeTime + 60 * 60 * 1000);
    });

    it('should return empty string if no current room', () => {
      const { leaveRoom, generateInviteCode } = useCollaborationStore.getState();

      leaveRoom();
      const code = generateInviteCode();

      expect(code).toBe('');
    });

    it('should revoke invite code', () => {
      const { generateInviteCode, revokeInviteCode } = useCollaborationStore.getState();

      generateInviteCode();
      revokeInviteCode();

      const room = useCollaborationStore.getState().currentRoom;
      expect(room?.inviteCode).toBeUndefined();
      expect(room?.inviteExpires).toBeUndefined();
    });

    it('should not error when revoking without current room', () => {
      const { leaveRoom, revokeInviteCode } = useCollaborationStore.getState();

      leaveRoom();
      revokeInviteCode();

      expect(useCollaborationStore.getState().currentRoom).toBeNull();
    });
  });

  describe('Collaborator Management - Add/Remove', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
    });

    it('should add collaborator', () => {
      const { addCollaborator } = useCollaborationStore.getState();
      const collaborator = createMockCollaborator('user-2');

      addCollaborator(collaborator);

      const state = useCollaborationStore.getState();
      expect(state.collaborators.size).toBe(2); // owner + new collaborator
      expect(state.collaborators.get('user-2')).toBeDefined();
    });

    it('should assign color to collaborator if not set', () => {
      const { addCollaborator } = useCollaborationStore.getState();
      const collaborator = createMockCollaborator('user-2', { color: '' });

      addCollaborator(collaborator);

      const addedCollaborator = useCollaborationStore.getState().collaborators.get('user-2');
      expect(addedCollaborator?.color).toBeTruthy();
      expect(addedCollaborator?.color).toMatch(/^#[0-9A-F]{6}$/i);
    });

    it('should update room last activity when adding collaborator', () => {
      const { addCollaborator } = useCollaborationStore.getState();
      const beforeTime = Date.now();

      addCollaborator(createMockCollaborator('user-2'));

      const room = useCollaborationStore.getState().currentRoom;
      expect(room?.lastActivity).toBeGreaterThanOrEqual(beforeTime);
    });

    it('should remove collaborator', () => {
      const { addCollaborator, removeCollaborator } = useCollaborationStore.getState();

      addCollaborator(createMockCollaborator('user-2'));
      addCollaborator(createMockCollaborator('user-3'));

      removeCollaborator('user-2');

      const state = useCollaborationStore.getState();
      expect(state.collaborators.has('user-2')).toBe(false);
      expect(state.collaborators.has('user-3')).toBe(true);
    });

    it('should stop following when removed user was being followed', () => {
      const { addCollaborator, removeCollaborator } = useCollaborationStore.getState();

      addCollaborator(createMockCollaborator('user-2'));
      useCollaborationStore.setState({ followingUserId: 'user-2' });

      removeCollaborator('user-2');

      expect(useCollaborationStore.getState().followingUserId).toBeNull();
    });

    it('should not affect followingUserId when removing different user', () => {
      const { addCollaborator, removeCollaborator } = useCollaborationStore.getState();

      addCollaborator(createMockCollaborator('user-2'));
      addCollaborator(createMockCollaborator('user-3'));
      useCollaborationStore.setState({ followingUserId: 'user-2' });

      removeCollaborator('user-3');

      expect(useCollaborationStore.getState().followingUserId).toBe('user-2');
    });
  });

  describe('Collaborator Management - Update and Roles', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom, addCollaborator } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
      addCollaborator(createMockCollaborator('user-2'));
    });

    it('should update collaborator properties', () => {
      const { updateCollaborator } = useCollaborationStore.getState();

      updateCollaborator('user-2', {
        displayName: 'Updated Name',
        isActive: false,
        connectionQuality: 'poor',
      });

      const collaborator = useCollaborationStore.getState().collaborators.get('user-2');
      expect(collaborator?.displayName).toBe('Updated Name');
      expect(collaborator?.isActive).toBe(false);
      expect(collaborator?.connectionQuality).toBe('poor');
    });

    it('should not update non-existent collaborator', () => {
      const { updateCollaborator } = useCollaborationStore.getState();

      updateCollaborator('user-999', { displayName: 'Ghost User' });

      expect(useCollaborationStore.getState().collaborators.has('user-999')).toBe(false);
    });

    it('should set collaborator role', () => {
      const { setCollaboratorRole } = useCollaborationStore.getState();

      setCollaboratorRole('user-2', 'viewer');

      const collaborator = useCollaborationStore.getState().collaborators.get('user-2');
      expect(collaborator?.role).toBe('viewer');
    });

    it('should change collaborator from editor to owner', () => {
      const { setCollaboratorRole } = useCollaborationStore.getState();

      setCollaboratorRole('user-2', 'owner');

      const collaborator = useCollaborationStore.getState().collaborators.get('user-2');
      expect(collaborator?.role).toBe('owner');
    });
  });

  describe('Collaborator Management - Kick', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom, addCollaborator } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
      addCollaborator(createMockCollaborator('user-2', { role: 'editor' }));
      addCollaborator(createMockCollaborator('user-3', { role: 'viewer' }));
    });

    it('should kick collaborator as room owner', () => {
      const { kickCollaborator } = useCollaborationStore.getState();

      kickCollaborator('user-2');

      expect(useCollaborationStore.getState().collaborators.has('user-2')).toBe(false);
    });

    it('should not kick room owner', () => {
      const { kickCollaborator } = useCollaborationStore.getState();
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      kickCollaborator('user-1'); // user-1 is the owner

      expect(useCollaborationStore.getState().collaborators.has('user-1')).toBe(true);
      expect(consoleWarnSpy).toHaveBeenCalledWith('Cannot kick room owner');

      consoleWarnSpy.mockRestore();
    });

    it('should not kick if not room owner', () => {
      const { setLocalUser, kickCollaborator } = useCollaborationStore.getState();
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Change local user to non-owner
      setLocalUser(createMockCollaborator('user-2', { role: 'editor' }));

      kickCollaborator('user-3');

      expect(useCollaborationStore.getState().collaborators.has('user-3')).toBe(true);
      expect(consoleWarnSpy).toHaveBeenCalledWith('Only room owner can kick collaborators');

      consoleWarnSpy.mockRestore();
    });

    it('should not error when kicking non-existent user', () => {
      const { kickCollaborator } = useCollaborationStore.getState();

      expect(() => kickCollaborator('user-999')).not.toThrow();
    });
  });

  describe('Collaborator Management - Colors', () => {
    it('should get collaborator color from palette', () => {
      const { getCollaboratorColor } = useCollaborationStore.getState();

      const color0 = getCollaboratorColor(0);
      const color1 = getCollaboratorColor(1);
      const color11 = getCollaboratorColor(11);

      expect(color0).toMatch(/^#[0-9A-F]{6}$/i);
      expect(color1).toMatch(/^#[0-9A-F]{6}$/i);
      expect(color11).toMatch(/^#[0-9A-F]{6}$/i);
      expect(color0).not.toBe(color1);
    });

    it('should wrap around color palette', () => {
      const { getCollaboratorColor } = useCollaborationStore.getState();

      const color0 = getCollaboratorColor(0);
      const color12 = getCollaboratorColor(12); // 12 colors in palette

      expect(color0).toBe(color12); // Should wrap around
    });
  });

  describe('View Switching - Canvas Navigation', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1', 'canvas-2', 'canvas-3']);
    });

    it('should switch canvas', () => {
      const { switchCanvas } = useCollaborationStore.getState();

      switchCanvas('canvas-2');

      const state = useCollaborationStore.getState();
      expect(state.localUser?.currentCanvasId).toBe('canvas-2');
      expect(state.currentRoom?.activeCanvasId).toBe('canvas-2');
    });

    it('should update room last activity on canvas switch', () => {
      const { switchCanvas } = useCollaborationStore.getState();
      const beforeTime = Date.now();

      switchCanvas('canvas-3');

      const room = useCollaborationStore.getState().currentRoom;
      expect(room?.lastActivity).toBeGreaterThanOrEqual(beforeTime);
    });

    it('should update view state', () => {
      const { updateViewState } = useCollaborationStore.getState();

      updateViewState('canvas-1', { x: 100, y: 200, zoom: 1.5 });

      const viewStates = useCollaborationStore.getState().viewStates;
      const viewState = viewStates.get('canvas-1');

      expect(viewState).toBeDefined();
      expect(viewState?.canvasId).toBe('canvas-1');
      expect(viewState?.viewport.x).toBe(100);
      expect(viewState?.viewport.y).toBe(200);
      expect(viewState?.viewport.zoom).toBe(1.5);
      expect(viewState?.updatedAt).toBeGreaterThan(0);
    });

    it('should update existing view state', () => {
      const { updateViewState } = useCollaborationStore.getState();

      updateViewState('canvas-1', { x: 100, y: 200, zoom: 1.5 });
      updateViewState('canvas-1', { x: 300, y: 400, zoom: 2.0 });

      const viewState = useCollaborationStore.getState().viewStates.get('canvas-1');
      expect(viewState?.viewport.x).toBe(300);
      expect(viewState?.viewport.y).toBe(400);
      expect(viewState?.viewport.zoom).toBe(2.0);
    });

    it('should maintain multiple view states', () => {
      const { updateViewState } = useCollaborationStore.getState();

      updateViewState('canvas-1', { x: 100, y: 200, zoom: 1.5 });
      updateViewState('canvas-2', { x: 300, y: 400, zoom: 2.0 });

      const viewStates = useCollaborationStore.getState().viewStates;
      expect(viewStates.size).toBe(2);
      expect(viewStates.get('canvas-1')?.viewport.x).toBe(100);
      expect(viewStates.get('canvas-2')?.viewport.x).toBe(300);
    });
  });

  describe('View Switching - Following Users', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom, addCollaborator } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
      addCollaborator(createMockCollaborator('user-2', { currentCanvasId: 'canvas-1' }));
      addCollaborator(createMockCollaborator('user-3', { currentCanvasId: 'canvas-2' }));
    });

    it('should follow user', () => {
      const { followUser } = useCollaborationStore.getState();

      followUser('user-2');

      expect(useCollaborationStore.getState().followingUserId).toBe('user-2');
    });

    it('should unfollow user', () => {
      const { followUser } = useCollaborationStore.getState();

      followUser('user-2');
      followUser(null);

      expect(useCollaborationStore.getState().followingUserId).toBeNull();
    });

    it('should switch followed user', () => {
      const { followUser } = useCollaborationStore.getState();

      followUser('user-2');
      followUser('user-3');

      expect(useCollaborationStore.getState().followingUserId).toBe('user-3');
    });

    it('should get collaborators on specific canvas', () => {
      const { addCollaborator, getCollaboratorsOnCanvas } = useCollaborationStore.getState();

      addCollaborator(createMockCollaborator('user-4', { currentCanvasId: 'canvas-1' }));
      addCollaborator(createMockCollaborator('user-5', { currentCanvasId: 'canvas-1' }));

      const collaborators = getCollaboratorsOnCanvas('canvas-1');

      expect(collaborators).toHaveLength(3); // user-2, user-4, user-5 (not local user-1)
      expect(collaborators.every((c) => c.currentCanvasId === 'canvas-1')).toBe(true);
      expect(collaborators.every((c) => !c.isLocal)).toBe(true);
    });

    it('should exclude local user from collaborators on canvas', () => {
      const { switchCanvas, getCollaboratorsOnCanvas } = useCollaborationStore.getState();

      switchCanvas('canvas-1');

      const collaborators = getCollaboratorsOnCanvas('canvas-1');

      expect(collaborators.every((c) => !c.isLocal)).toBe(true);
    });

    it('should return empty array for canvas with no collaborators', () => {
      const { getCollaboratorsOnCanvas } = useCollaborationStore.getState();

      const collaborators = getCollaboratorsOnCanvas('canvas-999');

      expect(collaborators).toEqual([]);
    });
  });

  describe('Offline Support - Pending Operations', () => {
    it('should add pending operation', () => {
      const { addPendingOperation } = useCollaborationStore.getState();

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: { name: 'Test Widget' },
      });

      const ops = useCollaborationStore.getState().pendingOperations;
      expect(ops).toHaveLength(1);
      expect(ops[0].type).toBe('create');
      expect(ops[0].target).toBe('widget');
      expect(ops[0].targetId).toBe('widget-1');
      expect(ops[0].id).toMatch(/^op_/);
      expect(ops[0].retries).toBe(0);
    });

    it('should add multiple pending operations', () => {
      const { addPendingOperation } = useCollaborationStore.getState();

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });

      addPendingOperation({
        type: 'update',
        target: 'canvas',
        targetId: 'canvas-1',
        data: {},
      });

      const ops = useCollaborationStore.getState().pendingOperations;
      expect(ops).toHaveLength(2);
    });

    it('should remove pending operation', () => {
      const { addPendingOperation, removePendingOperation } = useCollaborationStore.getState();

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });

      const ops = useCollaborationStore.getState().pendingOperations;
      const opId = ops[0].id;

      removePendingOperation(opId);

      expect(useCollaborationStore.getState().pendingOperations).toHaveLength(0);
    });

    it('should not error when removing non-existent operation', () => {
      const { removePendingOperation } = useCollaborationStore.getState();

      expect(() => removePendingOperation('non-existent-id')).not.toThrow();
    });

    it('should sync pending operations when connected', async () => {
      const { addPendingOperation, setConnectionStatus, syncPendingOperations } =
        useCollaborationStore.getState();
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });

      setConnectionStatus('connected');
      await syncPendingOperations();

      expect(consoleLogSpy).toHaveBeenCalledWith('Syncing 1 pending operations');

      consoleLogSpy.mockRestore();
    });

    it('should not sync when disconnected', async () => {
      const { addPendingOperation, syncPendingOperations } = useCollaborationStore.getState();
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });

      await syncPendingOperations();

      expect(consoleLogSpy).not.toHaveBeenCalled();

      consoleLogSpy.mockRestore();
    });

    it('should not sync when no pending operations', async () => {
      const { setConnectionStatus, syncPendingOperations } = useCollaborationStore.getState();
      const consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      setConnectionStatus('connected');
      await syncPendingOperations();

      expect(consoleLogSpy).not.toHaveBeenCalled();

      consoleLogSpy.mockRestore();
    });
  });

  describe('Offline Support - Offline Mode', () => {
    it('should set offline mode', () => {
      const { setOfflineMode } = useCollaborationStore.getState();

      setOfflineMode(true);

      expect(useCollaborationStore.getState().isOfflineMode).toBe(true);
    });

    it('should clear offline mode', () => {
      const { setOfflineMode } = useCollaborationStore.getState();

      setOfflineMode(true);
      setOfflineMode(false);

      expect(useCollaborationStore.getState().isOfflineMode).toBe(false);
    });

    it('should clear offline mode on successful connection', () => {
      const { setOfflineMode, setConnectionStatus } = useCollaborationStore.getState();

      setOfflineMode(true);
      setConnectionStatus('connected');

      expect(useCollaborationStore.getState().isOfflineMode).toBe(false);
    });
  });

  describe('UI State - Sidebar', () => {
    it('should toggle sidebar open', () => {
      const { toggleSidebar } = useCollaborationStore.getState();

      toggleSidebar();

      expect(useCollaborationStore.getState().isSidebarOpen).toBe(true);
    });

    it('should toggle sidebar closed', () => {
      const { toggleSidebar } = useCollaborationStore.getState();

      toggleSidebar();
      toggleSidebar();

      expect(useCollaborationStore.getState().isSidebarOpen).toBe(false);
    });
  });

  describe('UI State - Invite Modal', () => {
    it('should open invite modal', () => {
      const { setInviteModalOpen } = useCollaborationStore.getState();

      setInviteModalOpen(true);

      expect(useCollaborationStore.getState().isInviteModalOpen).toBe(true);
    });

    it('should close invite modal', () => {
      const { setInviteModalOpen } = useCollaborationStore.getState();

      setInviteModalOpen(true);
      setInviteModalOpen(false);

      expect(useCollaborationStore.getState().isInviteModalOpen).toBe(false);
    });
  });

  describe('UI State - Active Tab', () => {
    it('should set active tab to participants', () => {
      const { setActiveTab } = useCollaborationStore.getState();

      setActiveTab('participants');

      expect(useCollaborationStore.getState().activeTab).toBe('participants');
    });

    it('should set active tab to chat', () => {
      const { setActiveTab } = useCollaborationStore.getState();

      setActiveTab('chat');

      expect(useCollaborationStore.getState().activeTab).toBe('chat');
    });

    it('should set active tab to history', () => {
      const { setActiveTab } = useCollaborationStore.getState();

      setActiveTab('history');

      expect(useCollaborationStore.getState().activeTab).toBe('history');
    });
  });

  describe('Reset', () => {
    it('should reset all state', () => {
      const {
        connect,
        setLocalUser,
        createRoom,
        addCollaborator,
        updateViewState,
        addPendingOperation,
        toggleSidebar,
        setActiveTab,
        reset,
      } = useCollaborationStore.getState();

      // Set up complex state
      connect('wss://example.com');
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
      addCollaborator(createMockCollaborator('user-2'));
      updateViewState('canvas-1', { x: 100, y: 200, zoom: 1.5 });
      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });
      toggleSidebar();
      setActiveTab('chat');

      reset();

      const state = useCollaborationStore.getState();
      expect(state.connectionStatus).toBe('disconnected');
      expect(state.serverUrl).toBeNull();
      expect(state.localUser).toBeNull();
      expect(state.currentRoom).toBeNull();
      expect(state.collaborators.size).toBe(0);
      expect(state.viewStates.size).toBe(0);
      expect(state.followingUserId).toBeNull();
      expect(state.pendingOperations).toEqual([]);
      expect(state.isOfflineMode).toBe(false);
      expect(state.isSidebarOpen).toBe(false);
      expect(state.activeTab).toBe('participants');
    });
  });

  describe('Selectors', () => {
    beforeEach(() => {
      const { setLocalUser, createRoom, addCollaborator } = useCollaborationStore.getState();
      setLocalUser(createMockCollaborator('user-1'));
      createRoom('Test Room', ['canvas-1']);
      addCollaborator(createMockCollaborator('user-2', { isLocal: false }));
      addCollaborator(createMockCollaborator('user-3', { isLocal: false }));
    });

    it('selectConnectionStatus should return connection status', () => {
      const status = selectConnectionStatus(useCollaborationStore.getState());

      expect(status).toBe('disconnected');
    });

    it('selectLocalUser should return local user', () => {
      const localUser = selectLocalUser(useCollaborationStore.getState());

      expect(localUser?.id).toBe('user-1');
      expect(localUser?.isLocal).toBe(true);
    });

    it('selectCurrentRoom should return current room', () => {
      const room = selectCurrentRoom(useCollaborationStore.getState());

      expect(room).toBeDefined();
      expect(room?.name).toBe('Test Room');
    });

    it('selectCollaborators should return all collaborators as array', () => {
      const collaborators = selectCollaborators(useCollaborationStore.getState());

      expect(collaborators).toHaveLength(3); // user-1, user-2, user-3
      expect(Array.isArray(collaborators)).toBe(true);
    });

    it('selectRemoteCollaborators should exclude local user', () => {
      const remoteCollaborators = selectRemoteCollaborators(useCollaborationStore.getState());

      expect(remoteCollaborators).toHaveLength(2); // user-2, user-3
      expect(remoteCollaborators.every((c) => !c.isLocal)).toBe(true);
    });

    it('selectCollaboratorCount should return collaborator count', () => {
      const count = selectCollaboratorCount(useCollaborationStore.getState());

      expect(count).toBe(3);
    });

    it('selectFollowingUser should return followed user', () => {
      useCollaborationStore.setState({ followingUserId: 'user-2' });

      const followedUser = selectFollowingUser(useCollaborationStore.getState());

      expect(followedUser?.id).toBe('user-2');
    });

    it('selectFollowingUser should return null when not following', () => {
      const followedUser = selectFollowingUser(useCollaborationStore.getState());

      expect(followedUser).toBeNull();
    });

    it('selectIsRoomOwner should return true for owner', () => {
      const isOwner = selectIsRoomOwner(useCollaborationStore.getState());

      expect(isOwner).toBe(true);
    });

    it('selectIsRoomOwner should return false for non-owner', () => {
      const { setLocalUser } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-2', { role: 'editor' }));

      const isOwner = selectIsRoomOwner(useCollaborationStore.getState());

      expect(isOwner).toBe(false);
    });

    it('selectCanEdit should return true for owner', () => {
      const canEdit = selectCanEdit(useCollaborationStore.getState());

      expect(canEdit).toBe(true);
    });

    it('selectCanEdit should return true for editor', () => {
      const { setLocalUser } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-2', { role: 'editor' }));

      const canEdit = selectCanEdit(useCollaborationStore.getState());

      expect(canEdit).toBe(true);
    });

    it('selectCanEdit should return false for viewer', () => {
      const { setLocalUser } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-2', { role: 'viewer' }));

      const canEdit = selectCanEdit(useCollaborationStore.getState());

      expect(canEdit).toBe(false);
    });

    it('selectPendingOperationCount should return pending operation count', () => {
      const { addPendingOperation } = useCollaborationStore.getState();

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });

      const count = selectPendingOperationCount(useCollaborationStore.getState());

      expect(count).toBe(1);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle creating multiple rooms sequentially', () => {
      const { setLocalUser, createRoom, leaveRoom } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-1'));

      const room1 = createRoom('Room 1', ['canvas-1']);
      expect(room1.name).toBe('Room 1');

      leaveRoom();

      const room2 = createRoom('Room 2', ['canvas-2']);
      expect(room2.name).toBe('Room 2');
      expect(room2.id).not.toBe(room1.id);
    });

    it('should handle updating collaborator that does not exist', () => {
      const { updateCollaborator } = useCollaborationStore.getState();

      expect(() => {
        updateCollaborator('non-existent', { displayName: 'Test' });
      }).not.toThrow();
    });

    it('should handle switching to canvas without local user', () => {
      const { createRoom, switchCanvas } = useCollaborationStore.getState();

      // Create room without local user first (this will fail, but test the switch behavior)
      useCollaborationStore.setState({
        currentRoom: createMockRoom('room-1', 'user-1'),
      });

      switchCanvas('canvas-2');

      expect(useCollaborationStore.getState().currentRoom?.activeCanvasId).toBe('canvas-2');
    });

    it('should generate unique room IDs', () => {
      const { setLocalUser, createRoom, leaveRoom } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-1'));

      const room1 = createRoom('Room 1', ['canvas-1']);
      const roomId1 = room1.id;

      leaveRoom();

      const room2 = createRoom('Room 1', ['canvas-1']); // Same name
      const roomId2 = room2.id;

      expect(roomId1).not.toBe(roomId2);
    });

    it('should generate unique operation IDs', () => {
      const { addPendingOperation } = useCollaborationStore.getState();

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });

      addPendingOperation({
        type: 'create',
        target: 'widget',
        targetId: 'widget-1',
        data: {},
      });

      const ops = useCollaborationStore.getState().pendingOperations;
      expect(ops[0].id).not.toBe(ops[1].id);
    });

    it('should handle empty canvas IDs when creating room', () => {
      const { setLocalUser, createRoom } = useCollaborationStore.getState();

      setLocalUser(createMockCollaborator('user-1'));

      const room = createRoom('Empty Room', []);

      expect(room.canvasIds).toEqual([]);
      expect(room.activeCanvasId).toBe('');
    });
  });
});

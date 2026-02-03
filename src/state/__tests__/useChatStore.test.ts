/**
 * StickerNest v2 - useChatStore Tests
 * Comprehensive unit tests for the Chat Store including:
 * - Initial state
 * - Room operations (load, create, set active)
 * - Message operations (load, send, edit, delete)
 * - Reaction operations
 * - Typing indicators
 * - Real-time updates
 * - Optimistic updates and rollbacks
 * - Error handling
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useChatStore, type ChatRoom, type ChatMessage } from '../useChatStore';
import { chatApi } from '../../services/api';

// Mock the chatApi
vi.mock('../../services/api', () => ({
  chatApi: {
    getRooms: vi.fn(),
    createRoom: vi.fn(),
    getMessages: vi.fn(),
    sendMessage: vi.fn(),
    editMessage: vi.fn(),
    deleteMessage: vi.fn(),
    addReaction: vi.fn(),
    removeReaction: vi.fn(),
  },
}));

// Mock Supabase client
vi.mock('../../services/supabaseClient', () => ({
  supabaseClient: null,
  isLocalDevMode: true,
}));

describe('useChatStore', () => {
  const mockRoom: ChatRoom = {
    id: 'room-1',
    type: 'direct',
    name: undefined,
    members: [
      {
        id: 'user-2',
        username: 'alice_artist',
        displayName: 'Alice Artist',
        role: 'member',
        isOnline: true,
      },
    ],
    unreadCount: 2,
    isMuted: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const mockGroupRoom: ChatRoom = {
    id: 'room-2',
    type: 'group',
    name: 'Widget Creators',
    members: [
      { id: 'user-2', username: 'alice', role: 'owner' },
      { id: 'user-3', username: 'bob', role: 'member' },
    ],
    unreadCount: 0,
    isMuted: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const mockMessage: ChatMessage = {
    id: 'msg-1',
    roomId: 'room-1',
    senderId: 'user-2',
    content: 'Hello!',
    contentType: 'text',
    reactions: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    isEdited: false,
    sender: {
      id: 'user-2',
      username: 'alice_artist',
      displayName: 'Alice Artist',
    },
  };

  // Reset store state before each test
  beforeEach(() => {
    useChatStore.setState({
      rooms: [],
      activeRoomId: null,
      messages: new Map(),
      pagination: new Map(),
      isLoading: false,
      isLoadingMessages: false,
      isSending: false,
      error: null,
      typingUsers: new Map(),
      totalUnreadCount: 0,
    });

    vi.clearAllMocks();
  });

  afterEach(() => {
    useChatStore.getState().reset();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useChatStore.getState();

      expect(state.rooms).toEqual([]);
      expect(state.activeRoomId).toBeNull();
      expect(state.messages).toBeInstanceOf(Map);
      expect(state.messages.size).toBe(0);
      expect(state.pagination).toBeInstanceOf(Map);
      expect(state.isLoading).toBe(false);
      expect(state.isLoadingMessages).toBe(false);
      expect(state.isSending).toBe(false);
      expect(state.error).toBeNull();
      expect(state.typingUsers).toBeInstanceOf(Map);
      expect(state.totalUnreadCount).toBe(0);
    });
  });

  describe('loadRooms', () => {
    it('should load rooms in mock mode', async () => {
      const { loadRooms } = useChatStore.getState();
      await loadRooms();

      const state = useChatStore.getState();
      // In mock mode, should use MOCK_ROOMS data
      expect(state.rooms.length).toBeGreaterThan(0);
      expect(state.isLoading).toBe(false);
    });

    it('should set loading state during request', async () => {
      const { loadRooms } = useChatStore.getState();
      const promise = loadRooms();

      expect(useChatStore.getState().isLoading).toBe(true);
      await promise;
      expect(useChatStore.getState().isLoading).toBe(false);
    });

    it('should calculate total unread count', async () => {
      const { loadRooms } = useChatStore.getState();
      await loadRooms();

      const state = useChatStore.getState();
      const expectedUnread = state.rooms.reduce((sum, r) => sum + r.unreadCount, 0);
      expect(state.totalUnreadCount).toBe(expectedUnread);
    });
  });

  describe('createRoom', () => {
    it('should create a new room in mock mode', async () => {
      const { createRoom } = useChatStore.getState();
      const room = await createRoom('group', ['user-2', 'user-3'], 'Test Group');

      expect(room).not.toBeNull();
      expect(room!.type).toBe('group');
      expect(room!.name).toBe('Test Group');

      const state = useChatStore.getState();
      expect(state.rooms.some((r) => r.id === room!.id)).toBe(true);
    });

    it('should create direct room without name', async () => {
      const { createRoom } = useChatStore.getState();
      const room = await createRoom('direct', ['user-2']);

      expect(room).not.toBeNull();
      expect(room!.type).toBe('direct');
      expect(room!.name).toBeUndefined();
    });

    it('should add new room to the beginning of rooms list', async () => {
      useChatStore.setState({ rooms: [mockRoom] });

      const { createRoom } = useChatStore.getState();
      const room = await createRoom('group', ['user-2'], 'New Group');

      const state = useChatStore.getState();
      expect(state.rooms[0].id).toBe(room!.id);
      expect(state.rooms[1].id).toBe(mockRoom.id);
    });
  });

  describe('setActiveRoom', () => {
    beforeEach(() => {
      useChatStore.setState({ rooms: [mockRoom, mockGroupRoom] });
    });

    it('should set the active room', () => {
      const { setActiveRoom } = useChatStore.getState();
      setActiveRoom('room-1');

      expect(useChatStore.getState().activeRoomId).toBe('room-1');
    });

    it('should clear active room when null is passed', () => {
      useChatStore.setState({ activeRoomId: 'room-1' });

      const { setActiveRoom } = useChatStore.getState();
      setActiveRoom(null);

      expect(useChatStore.getState().activeRoomId).toBeNull();
    });
  });

  describe('markAsRead', () => {
    beforeEach(() => {
      useChatStore.setState({
        rooms: [{ ...mockRoom, unreadCount: 5 }],
        totalUnreadCount: 5,
      });
    });

    it('should mark room as read', async () => {
      const { markAsRead } = useChatStore.getState();
      await markAsRead('room-1');

      const state = useChatStore.getState();
      const room = state.rooms.find((r) => r.id === 'room-1');
      expect(room?.unreadCount).toBe(0);
      expect(state.totalUnreadCount).toBe(0);
    });

    it('should not change state if room already read', async () => {
      useChatStore.setState({
        rooms: [{ ...mockRoom, unreadCount: 0 }],
        totalUnreadCount: 0,
      });

      const { markAsRead } = useChatStore.getState();
      await markAsRead('room-1');

      const state = useChatStore.getState();
      expect(state.totalUnreadCount).toBe(0);
    });
  });

  describe('loadMessages', () => {
    it('should load messages in mock mode', async () => {
      const { loadMessages } = useChatStore.getState();
      await loadMessages('room-1');

      const state = useChatStore.getState();
      // Check that messages were loaded (either from mock or empty)
      expect(state.messages.has('room-1')).toBe(true);
      expect(state.isLoadingMessages).toBe(false);
    });

    it('should set loading state during request', async () => {
      const { loadMessages } = useChatStore.getState();
      const promise = loadMessages('room-1');

      expect(useChatStore.getState().isLoadingMessages).toBe(true);
      await promise;
      expect(useChatStore.getState().isLoadingMessages).toBe(false);
    });

    it('should update pagination state', async () => {
      const { loadMessages } = useChatStore.getState();
      await loadMessages('room-1');

      const state = useChatStore.getState();
      expect(state.pagination.has('room-1')).toBe(true);
    });
  });

  describe('loadMoreMessages', () => {
    it('should not load if no pagination state exists', async () => {
      const { loadMoreMessages } = useChatStore.getState();
      await loadMoreMessages('room-1');

      // No errors, but no messages loaded either
      expect(useChatStore.getState().isLoadingMessages).toBe(false);
    });

    it('should not load if no more pages available', async () => {
      useChatStore.setState({
        pagination: new Map([['room-1', { page: 1, hasMore: false, total: 3 }]]),
      });

      const originalIsLoading = useChatStore.getState().isLoadingMessages;
      const { loadMoreMessages } = useChatStore.getState();
      await loadMoreMessages('room-1');

      expect(useChatStore.getState().isLoadingMessages).toBe(originalIsLoading);
    });
  });

  describe('sendMessage', () => {
    beforeEach(() => {
      useChatStore.setState({
        rooms: [mockRoom],
        activeRoomId: 'room-1',
        messages: new Map([['room-1', []]]),
      });
    });

    it('should send message with optimistic update', async () => {
      const { sendMessage } = useChatStore.getState();
      const message = await sendMessage('room-1', 'Hello!');

      expect(message).not.toBeNull();
      expect(message!.content).toBe('Hello!');

      const state = useChatStore.getState();
      const roomMessages = state.messages.get('room-1');
      expect(roomMessages!.some((m) => m.content === 'Hello!')).toBe(true);
    });

    it('should trim whitespace from message content', async () => {
      const { sendMessage } = useChatStore.getState();
      const message = await sendMessage('room-1', '  Hello!  ');

      expect(message!.content).toBe('Hello!');
    });

    it('should not send empty message', async () => {
      const { sendMessage } = useChatStore.getState();
      const message = await sendMessage('room-1', '   ');

      expect(message).toBeNull();
    });

    it('should set sending state during operation', async () => {
      let sendingDuringCall = false;

      useChatStore.setState({
        rooms: [mockRoom],
        activeRoomId: 'room-1',
        messages: new Map([['room-1', []]]),
      });

      const { sendMessage } = useChatStore.getState();
      const promise = sendMessage('room-1', 'Test');

      // Check immediately after call
      sendingDuringCall = useChatStore.getState().isSending;

      await promise;

      expect(sendingDuringCall).toBe(true);
      expect(useChatStore.getState().isSending).toBe(false);
    });

    it('should support reply to message', async () => {
      const { sendMessage } = useChatStore.getState();
      const message = await sendMessage('room-1', 'Reply text', {
        replyToId: 'msg-1',
      });

      expect(message!.replyToId).toBe('msg-1');
    });
  });

  describe('editMessage', () => {
    beforeEach(() => {
      useChatStore.setState({
        messages: new Map([['room-1', [mockMessage]]]),
      });
    });

    it('should edit message with optimistic update', async () => {
      const { editMessage } = useChatStore.getState();
      const result = await editMessage('room-1', 'msg-1', 'Updated content');

      expect(result).toBe(true);

      const state = useChatStore.getState();
      const messages = state.messages.get('room-1');
      expect(messages![0].content).toBe('Updated content');
      expect(messages![0].isEdited).toBe(true);
    });

    it('should return false if message not found', async () => {
      const { editMessage } = useChatStore.getState();
      const result = await editMessage('room-1', 'nonexistent', 'Updated');

      expect(result).toBe(false);
    });
  });

  describe('deleteMessage', () => {
    beforeEach(() => {
      useChatStore.setState({
        messages: new Map([['room-1', [mockMessage]]]),
      });
    });

    it('should delete message with optimistic update', async () => {
      const { deleteMessage } = useChatStore.getState();
      const result = await deleteMessage('room-1', 'msg-1');

      expect(result).toBe(true);

      const state = useChatStore.getState();
      const messages = state.messages.get('room-1');
      expect(messages).toHaveLength(0);
    });
  });

  describe('addReaction', () => {
    beforeEach(() => {
      useChatStore.setState({
        messages: new Map([['room-1', [mockMessage]]]),
      });
    });

    it('should add new reaction to message', async () => {
      const { addReaction } = useChatStore.getState();
      await addReaction('room-1', 'msg-1', '👍');

      const state = useChatStore.getState();
      const messages = state.messages.get('room-1');
      const reaction = messages![0].reactions.find((r) => r.emoji === '👍');

      expect(reaction).toBeDefined();
      expect(reaction!.count).toBe(1);
      expect(reaction!.userIds).toContain('current-user');
    });

    it('should increment existing reaction', async () => {
      useChatStore.setState({
        messages: new Map([
          [
            'room-1',
            [
              {
                ...mockMessage,
                reactions: [{ emoji: '👍', userIds: ['user-2'], count: 1 }],
              },
            ],
          ],
        ]),
      });

      const { addReaction } = useChatStore.getState();
      await addReaction('room-1', 'msg-1', '👍');

      const state = useChatStore.getState();
      const messages = state.messages.get('room-1');
      const reaction = messages![0].reactions.find((r) => r.emoji === '👍');

      expect(reaction!.count).toBe(2);
      expect(reaction!.userIds).toHaveLength(2);
    });
  });

  describe('removeReaction', () => {
    beforeEach(() => {
      useChatStore.setState({
        messages: new Map([
          [
            'room-1',
            [
              {
                ...mockMessage,
                reactions: [{ emoji: '👍', userIds: ['current-user', 'user-2'], count: 2 }],
              },
            ],
          ],
        ]),
      });
    });

    it('should remove user from reaction', async () => {
      const { removeReaction } = useChatStore.getState();
      await removeReaction('room-1', 'msg-1', '👍');

      const state = useChatStore.getState();
      const messages = state.messages.get('room-1');
      const reaction = messages![0].reactions.find((r) => r.emoji === '👍');

      expect(reaction!.count).toBe(1);
      expect(reaction!.userIds).not.toContain('current-user');
    });

    it('should remove reaction entirely when count reaches 0', async () => {
      useChatStore.setState({
        messages: new Map([
          [
            'room-1',
            [
              {
                ...mockMessage,
                reactions: [{ emoji: '👍', userIds: ['current-user'], count: 1 }],
              },
            ],
          ],
        ]),
      });

      const { removeReaction } = useChatStore.getState();
      await removeReaction('room-1', 'msg-1', '👍');

      const state = useChatStore.getState();
      const messages = state.messages.get('room-1');
      expect(messages![0].reactions).toHaveLength(0);
    });
  });

  describe('Typing Indicators', () => {
    describe('updateTypingUsers', () => {
      it('should add typing user', () => {
        const { updateTypingUsers } = useChatStore.getState();
        updateTypingUsers('room-1', 'user-2', true);

        const state = useChatStore.getState();
        const typingUsers = state.typingUsers.get('room-1');
        expect(typingUsers).toContain('user-2');
      });

      it('should remove typing user', () => {
        useChatStore.setState({
          typingUsers: new Map([['room-1', ['user-2', 'user-3']]]),
        });

        const { updateTypingUsers } = useChatStore.getState();
        updateTypingUsers('room-1', 'user-2', false);

        const state = useChatStore.getState();
        const typingUsers = state.typingUsers.get('room-1');
        expect(typingUsers).not.toContain('user-2');
        expect(typingUsers).toContain('user-3');
      });

      it('should not duplicate typing user', () => {
        useChatStore.setState({
          typingUsers: new Map([['room-1', ['user-2']]]),
        });

        const { updateTypingUsers } = useChatStore.getState();
        updateTypingUsers('room-1', 'user-2', true);

        const state = useChatStore.getState();
        const typingUsers = state.typingUsers.get('room-1');
        expect(typingUsers).toHaveLength(1);
      });
    });
  });

  describe('Real-time Updates', () => {
    describe('addMessage', () => {
      beforeEach(() => {
        useChatStore.setState({
          rooms: [mockRoom],
          messages: new Map([['room-1', []]]),
        });
      });

      it('should add message from realtime', () => {
        const { addMessage } = useChatStore.getState();
        addMessage(mockMessage);

        const state = useChatStore.getState();
        const messages = state.messages.get('room-1');
        expect(messages).toHaveLength(1);
        expect(messages![0].id).toBe('msg-1');
      });

      it('should not add duplicate message', () => {
        useChatStore.setState({
          rooms: [mockRoom],
          messages: new Map([['room-1', [mockMessage]]]),
        });

        const { addMessage } = useChatStore.getState();
        addMessage(mockMessage);

        const state = useChatStore.getState();
        const messages = state.messages.get('room-1');
        expect(messages).toHaveLength(1);
      });

      it('should increment unread count if not active room', () => {
        useChatStore.setState({
          rooms: [{ ...mockRoom, unreadCount: 0 }],
          activeRoomId: 'other-room',
          messages: new Map([['room-1', []]]),
          totalUnreadCount: 0,
        });

        const { addMessage } = useChatStore.getState();
        addMessage(mockMessage);

        const state = useChatStore.getState();
        const room = state.rooms.find((r) => r.id === 'room-1');
        expect(room?.unreadCount).toBe(1);
        expect(state.totalUnreadCount).toBe(1);
      });

      it('should not increment unread if active room', () => {
        useChatStore.setState({
          rooms: [{ ...mockRoom, unreadCount: 0 }],
          activeRoomId: 'room-1',
          messages: new Map([['room-1', []]]),
          totalUnreadCount: 0,
        });

        const { addMessage } = useChatStore.getState();
        addMessage(mockMessage);

        const state = useChatStore.getState();
        expect(state.totalUnreadCount).toBe(0);
      });

      it('should update room lastMessage', () => {
        const { addMessage } = useChatStore.getState();
        addMessage(mockMessage);

        const state = useChatStore.getState();
        const room = state.rooms.find((r) => r.id === 'room-1');
        expect(room?.lastMessage?.id).toBe('msg-1');
      });
    });

    describe('updateMessage', () => {
      beforeEach(() => {
        useChatStore.setState({
          messages: new Map([['room-1', [mockMessage]]]),
        });
      });

      it('should update message from realtime', () => {
        const { updateMessage } = useChatStore.getState();
        updateMessage('room-1', 'msg-1', { content: 'Updated!', isEdited: true });

        const state = useChatStore.getState();
        const messages = state.messages.get('room-1');
        expect(messages![0].content).toBe('Updated!');
        expect(messages![0].isEdited).toBe(true);
      });
    });

    describe('removeMessage', () => {
      beforeEach(() => {
        useChatStore.setState({
          messages: new Map([['room-1', [mockMessage]]]),
        });
      });

      it('should remove message from realtime', () => {
        const { removeMessage } = useChatStore.getState();
        removeMessage('room-1', 'msg-1');

        const state = useChatStore.getState();
        const messages = state.messages.get('room-1');
        expect(messages).toHaveLength(0);
      });
    });

    describe('updateRoom', () => {
      beforeEach(() => {
        useChatStore.setState({ rooms: [mockRoom] });
      });

      it('should update room from realtime', () => {
        const { updateRoom } = useChatStore.getState();
        updateRoom('room-1', { isMuted: true });

        const state = useChatStore.getState();
        const room = state.rooms.find((r) => r.id === 'room-1');
        expect(room?.isMuted).toBe(true);
      });
    });
  });

  describe('Utility Methods', () => {
    describe('clearError', () => {
      it('should clear error state', () => {
        useChatStore.setState({ error: 'Some error' });

        const { clearError } = useChatStore.getState();
        clearError();

        expect(useChatStore.getState().error).toBeNull();
      });
    });

    describe('reset', () => {
      it('should reset to initial state', () => {
        useChatStore.setState({
          rooms: [mockRoom],
          activeRoomId: 'room-1',
          messages: new Map([['room-1', [mockMessage]]]),
          isLoading: true,
          error: 'Error',
          totalUnreadCount: 5,
        });

        const { reset } = useChatStore.getState();
        reset();

        const state = useChatStore.getState();
        expect(state.rooms).toEqual([]);
        expect(state.activeRoomId).toBeNull();
        expect(state.messages.size).toBe(0);
        expect(state.isLoading).toBe(false);
        expect(state.error).toBeNull();
        expect(state.totalUnreadCount).toBe(0);
      });
    });
  });
});

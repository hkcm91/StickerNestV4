/**
 * Integration Tests: Chat Flow
 * ============================
 *
 * Tests the complete chat messaging flow:
 * 1. Create/join a chat room
 * 2. Send messages
 * 3. Edit messages
 * 4. Delete messages
 * 5. Add reactions to messages
 * 6. Real-time message updates
 * 7. Typing indicators
 *
 * These tests verify the chat system works end-to-end
 * with proper state management.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useSocialStore } from '../../state/useSocialStore';

// Mock the supabaseClient module
vi.mock('../../services/supabaseClient', () => ({
  supabaseClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    channel: vi.fn(),
    removeChannel: vi.fn(),
  },
  isLocalDevMode: false,
}));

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

import { supabaseClient } from '../../services/supabaseClient';
import { chatApi } from '../../services/api';
import { ChatService, type ChatRoom, type ChatRoomMessage } from '../../services/social/ChatService';

// Mock user data
const currentUser = { id: 'user-current', username: 'current_user', displayName: 'Current User' };
const otherUser = { id: 'user-other', username: 'other_user', displayName: 'Other User' };

// Mock chat data
const mockRoom: ChatRoom = {
  id: 'room-1',
  type: 'direct',
  name: undefined,
  members: [
    { id: currentUser.id, username: currentUser.username, role: 'member' },
    { id: otherUser.id, username: otherUser.username, role: 'member' },
  ],
  unreadCount: 0,
  isMuted: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const mockMessage: ChatRoomMessage = {
  id: 'msg-1',
  roomId: 'room-1',
  senderId: currentUser.id,
  content: 'Hello, world!',
  contentType: 'text',
  reactions: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  isEdited: false,
  sender: {
    id: currentUser.id,
    username: currentUser.username,
  },
};

describe('Chat Flow Integration', () => {
  let mockChannel: any;

  beforeEach(() => {
    // Reset stores
    useSocialStore.getState().reset();

    // Clear all mocks
    vi.clearAllMocks();

    // Setup default auth mock
    vi.mocked(supabaseClient.auth.getUser).mockResolvedValue({
      data: { user: { id: currentUser.id, email: 'current@test.com' } as any },
      error: null,
    });

    // Setup mock channel for real-time subscriptions
    mockChannel = {
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn((callback) => {
        if (callback) callback('SUBSCRIBED');
        return mockChannel;
      }),
      send: vi.fn().mockResolvedValue('ok'),
    };
    vi.mocked(supabaseClient.channel).mockReturnValue(mockChannel);
    vi.mocked(supabaseClient.removeChannel).mockImplementation(() => {});
  });

  afterEach(() => {
    // Cleanup subscriptions
    ChatService.cleanup();
    vi.clearAllMocks();
  });

  describe('Complete Chat Cycle', () => {
    it('should handle create room -> send message -> edit -> delete flow', async () => {
      // ========================================
      // Step 1: Create a chat room
      // ========================================
      vi.mocked(chatApi.createRoom).mockResolvedValueOnce({
        success: true,
        data: {
          id: mockRoom.id,
          type: 'direct',
          members: [
            { userId: currentUser.id, username: currentUser.username, role: 'member' },
            { userId: otherUser.id, username: otherUser.username, role: 'member' },
          ],
          createdAt: mockRoom.createdAt,
        } as any,
      });

      const room = await ChatService.createRoom('direct', [otherUser.id]);

      expect(room).not.toBeNull();
      expect(room?.type).toBe('direct');
      expect(room?.members).toHaveLength(2);
      expect(chatApi.createRoom).toHaveBeenCalledWith({
        type: 'direct',
        memberIds: [otherUser.id],
        name: undefined,
      });

      // ========================================
      // Step 2: Send a message
      // ========================================
      vi.mocked(chatApi.sendMessage).mockResolvedValueOnce({
        success: true,
        data: {
          id: mockMessage.id,
          roomId: mockRoom.id,
          senderId: currentUser.id,
          content: 'Hello, world!',
          contentType: 'text',
          reactions: {},
          createdAt: mockMessage.createdAt,
          isEdited: false,
          sender: {
            id: currentUser.id,
            username: currentUser.username,
          },
        } as any,
      });

      const message = await ChatService.sendRoomMessage(mockRoom.id, 'Hello, world!');

      expect(message).not.toBeNull();
      expect(message?.content).toBe('Hello, world!');
      expect(message?.senderId).toBe(currentUser.id);

      // ========================================
      // Step 3: Edit the message
      // ========================================
      vi.mocked(chatApi.editMessage).mockResolvedValueOnce({
        success: true,
        data: undefined,
      });

      const editSuccess = await ChatService.editRoomMessage(
        mockRoom.id,
        mockMessage.id,
        'Hello, world! (edited)'
      );

      expect(editSuccess).toBe(true);
      expect(chatApi.editMessage).toHaveBeenCalledWith(
        mockRoom.id,
        mockMessage.id,
        'Hello, world! (edited)'
      );

      // ========================================
      // Step 4: Delete the message
      // ========================================
      vi.mocked(chatApi.deleteMessage).mockResolvedValueOnce({
        success: true,
        data: undefined,
      });

      const deleteSuccess = await ChatService.deleteRoomMessage(
        mockRoom.id,
        mockMessage.id
      );

      expect(deleteSuccess).toBe(true);
      expect(chatApi.deleteMessage).toHaveBeenCalledWith(mockRoom.id, mockMessage.id);
    });

    it('should handle message reactions flow', async () => {
      // Add reaction
      vi.mocked(chatApi.addReaction).mockResolvedValueOnce({
        success: true,
        data: undefined,
      });

      const addResult = await ChatService.addRoomReaction(
        mockRoom.id,
        mockMessage.id,
        '👍'
      );

      expect(addResult).toBe(true);
      expect(chatApi.addReaction).toHaveBeenCalledWith(
        mockRoom.id,
        mockMessage.id,
        '👍'
      );

      // Remove reaction
      vi.mocked(chatApi.removeReaction).mockResolvedValueOnce({
        success: true,
        data: undefined,
      });

      const removeResult = await ChatService.removeRoomReaction(
        mockRoom.id,
        mockMessage.id,
        '👍'
      );

      expect(removeResult).toBe(true);
    });
  });

  describe('Room Management', () => {
    it('should get list of rooms', async () => {
      vi.mocked(chatApi.getRooms).mockResolvedValueOnce({
        success: true,
        data: [
          {
            id: 'room-1',
            type: 'direct',
            members: [
              { userId: currentUser.id, username: currentUser.username, role: 'member' },
              { userId: otherUser.id, username: otherUser.username, role: 'member' },
            ],
            createdAt: new Date().toISOString(),
          },
          {
            id: 'room-2',
            type: 'group',
            name: 'Team Chat',
            members: [
              { userId: currentUser.id, username: currentUser.username, role: 'owner' },
              { userId: otherUser.id, username: otherUser.username, role: 'member' },
              { userId: 'user-3', username: 'user3', role: 'member' },
            ],
            createdAt: new Date().toISOString(),
          },
        ] as any[],
      });

      const rooms = await ChatService.getRooms();

      expect(rooms).toHaveLength(2);
      expect(rooms[0].type).toBe('direct');
      expect(rooms[1].type).toBe('group');
      expect(rooms[1].name).toBe('Team Chat');
    });

    it('should create group room with name', async () => {
      vi.mocked(chatApi.createRoom).mockResolvedValueOnce({
        success: true,
        data: {
          id: 'room-group',
          type: 'group',
          name: 'My Group',
          members: [
            { userId: currentUser.id, username: currentUser.username, role: 'owner' },
            { userId: otherUser.id, username: otherUser.username, role: 'member' },
          ],
          createdAt: new Date().toISOString(),
        } as any,
      });

      const room = await ChatService.createRoom(
        'group',
        [otherUser.id],
        'My Group'
      );

      expect(room?.name).toBe('My Group');
      expect(room?.type).toBe('group');
      expect(chatApi.createRoom).toHaveBeenCalledWith({
        type: 'group',
        memberIds: [otherUser.id],
        name: 'My Group',
      });
    });

    it('should handle room creation failure', async () => {
      vi.mocked(chatApi.createRoom).mockResolvedValueOnce({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Cannot create room with blocked user' },
      });

      const room = await ChatService.createRoom('direct', ['blocked-user-id']);

      expect(room).toBeNull();
    });
  });

  describe('Message History', () => {
    it('should load message history with pagination', async () => {
      const mockMessages = Array.from({ length: 50 }, (_, i) => ({
        id: `msg-${i}`,
        roomId: mockRoom.id,
        senderId: i % 2 === 0 ? currentUser.id : otherUser.id,
        content: `Message ${i}`,
        contentType: 'text' as const,
        reactions: {},
        createdAt: new Date(Date.now() - i * 60000).toISOString(),
        isEdited: false,
        sender: {
          id: i % 2 === 0 ? currentUser.id : otherUser.id,
          username: i % 2 === 0 ? currentUser.username : otherUser.username,
        },
      }));

      vi.mocked(chatApi.getMessages).mockResolvedValueOnce({
        success: true,
        data: {
          items: mockMessages,
          total: 100,
          page: 1,
          pageSize: 50,
          totalPages: 2,
        },
      });

      const result = await ChatService.getRoomMessages(mockRoom.id, 1, 50);

      expect(result.messages).toHaveLength(50);
      expect(result.hasMore).toBe(true);
      expect(result.total).toBe(100);
    });

    it('should handle empty message history', async () => {
      vi.mocked(chatApi.getMessages).mockResolvedValueOnce({
        success: true,
        data: {
          items: [],
          total: 0,
          page: 1,
          pageSize: 50,
          totalPages: 0,
        },
      });

      const result = await ChatService.getRoomMessages(mockRoom.id);

      expect(result.messages).toHaveLength(0);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('Message Sending Options', () => {
    it('should send message with reply reference', async () => {
      vi.mocked(chatApi.sendMessage).mockResolvedValueOnce({
        success: true,
        data: {
          id: 'msg-reply',
          roomId: mockRoom.id,
          senderId: currentUser.id,
          content: 'This is a reply',
          contentType: 'text',
          replyToId: 'msg-original',
          reactions: {},
          createdAt: new Date().toISOString(),
          isEdited: false,
        } as any,
      });

      const message = await ChatService.sendRoomMessage(
        mockRoom.id,
        'This is a reply',
        { replyToId: 'msg-original' }
      );

      expect(message?.replyToId).toBe('msg-original');
      expect(chatApi.sendMessage).toHaveBeenCalledWith(mockRoom.id, {
        content: 'This is a reply',
        contentType: undefined,
        replyToId: 'msg-original',
        attachments: undefined,
      });
    });

    it('should send message with different content types', async () => {
      const contentTypes: Array<'text' | 'image' | 'file' | 'canvas_link' | 'widget_link'> = [
        'text',
        'image',
        'file',
        'canvas_link',
        'widget_link',
      ];

      for (const contentType of contentTypes) {
        vi.mocked(chatApi.sendMessage).mockResolvedValueOnce({
          success: true,
          data: {
            id: `msg-${contentType}`,
            roomId: mockRoom.id,
            senderId: currentUser.id,
            content: `Content of type ${contentType}`,
            contentType,
            reactions: {},
            createdAt: new Date().toISOString(),
            isEdited: false,
          } as any,
        });

        const message = await ChatService.sendRoomMessage(
          mockRoom.id,
          `Content of type ${contentType}`,
          { contentType }
        );

        expect(message?.contentType).toBe(contentType);
      }
    });

    it('should send message with attachments', async () => {
      vi.mocked(chatApi.sendMessage).mockResolvedValueOnce({
        success: true,
        data: {
          id: 'msg-attachment',
          roomId: mockRoom.id,
          senderId: currentUser.id,
          content: 'Check out this file',
          contentType: 'file',
          attachments: [
            { type: 'file', url: 'https://example.com/file.pdf', name: 'document.pdf', size: 1024 },
          ],
          reactions: {},
          createdAt: new Date().toISOString(),
          isEdited: false,
        } as any,
      });

      const message = await ChatService.sendRoomMessage(
        mockRoom.id,
        'Check out this file',
        {
          contentType: 'file',
          attachments: [
            { type: 'file', url: 'https://example.com/file.pdf', name: 'document.pdf', size: 1024 },
          ],
        }
      );

      expect(message?.attachments).toHaveLength(1);
      expect(message?.attachments?.[0].name).toBe('document.pdf');
    });
  });

  describe('Real-time Subscriptions', () => {
    it('should subscribe to room messages', () => {
      const callbacks = {
        onMessage: vi.fn(),
        onMessageUpdate: vi.fn(),
        onMessageDelete: vi.fn(),
        onTyping: vi.fn(),
      };

      const unsubscribe = ChatService.subscribeToRoom(mockRoom.id, callbacks);

      expect(supabaseClient.channel).toHaveBeenCalled();
      expect(mockChannel.on).toHaveBeenCalled();
      expect(mockChannel.subscribe).toHaveBeenCalled();

      // Cleanup
      unsubscribe();
      expect(supabaseClient.removeChannel).toHaveBeenCalled();
    });

    it('should broadcast typing indicator', () => {
      ChatService.broadcastRoomTyping(mockRoom.id, currentUser.id, true);

      // Should create channel and send
      expect(supabaseClient.channel).toHaveBeenCalled();
    });

    it('should debounce rapid typing broadcasts', () => {
      // First broadcast goes through
      ChatService.broadcastRoomTyping(mockRoom.id, currentUser.id, true);

      // Immediate second broadcast should be debounced
      ChatService.broadcastRoomTyping(mockRoom.id, currentUser.id, true);

      // Channel should only be created once
      expect(supabaseClient.channel).toHaveBeenCalledTimes(1);
    });
  });

  describe('Error Handling', () => {
    it('should handle send message failure', async () => {
      vi.mocked(chatApi.sendMessage).mockResolvedValueOnce({
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Too many messages' },
      });

      const message = await ChatService.sendRoomMessage(
        mockRoom.id,
        'Test message'
      );

      expect(message).toBeNull();
    });

    it('should handle edit message failure', async () => {
      vi.mocked(chatApi.editMessage).mockResolvedValueOnce({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Message not found' },
      });

      const success = await ChatService.editRoomMessage(
        mockRoom.id,
        'non-existent-msg',
        'Updated content'
      );

      expect(success).toBe(false);
    });

    it('should handle network errors gracefully', async () => {
      vi.mocked(chatApi.getMessages).mockRejectedValueOnce(new Error('Network error'));

      const result = await ChatService.getRoomMessages(mockRoom.id);

      expect(result.messages).toHaveLength(0);
      expect(result.hasMore).toBe(false);
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle multiple messages being sent simultaneously', async () => {
      const messages = ['Message 1', 'Message 2', 'Message 3'];

      vi.mocked(chatApi.sendMessage)
        .mockResolvedValueOnce({
          success: true,
          data: { ...mockMessage, id: 'msg-1', content: 'Message 1' } as any,
        })
        .mockResolvedValueOnce({
          success: true,
          data: { ...mockMessage, id: 'msg-2', content: 'Message 2' } as any,
        })
        .mockResolvedValueOnce({
          success: true,
          data: { ...mockMessage, id: 'msg-3', content: 'Message 3' } as any,
        });

      const results = await Promise.all(
        messages.map((content) => ChatService.sendRoomMessage(mockRoom.id, content))
      );

      expect(results.every((r) => r !== null)).toBe(true);
      expect(results.map((r) => r?.content)).toEqual(messages);
    });

    it('should handle room subscription across multiple rooms', () => {
      const room1 = 'room-1';
      const room2 = 'room-2';

      const unsubscribe1 = ChatService.subscribeToRoom(room1, { onMessage: vi.fn() });
      const unsubscribe2 = ChatService.subscribeToRoom(room2, { onMessage: vi.fn() });

      // Both rooms should have subscriptions
      expect(supabaseClient.channel).toHaveBeenCalledTimes(2);

      // Cleanup one
      unsubscribe1();

      // Other should still be active
      unsubscribe2();
    });
  });

  describe('Canvas Chat (Legacy)', () => {
    it('should get messages for canvas', async () => {
      const canvasId = 'canvas-123';

      vi.mocked(supabaseClient.from).mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({
                data: [
                  {
                    id: 'msg-canvas-1',
                    canvas_id: canvasId,
                    user_id: currentUser.id,
                    content: 'Canvas message',
                    reply_to: null,
                    metadata: {},
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                    profiles: {
                      id: currentUser.id,
                      username: currentUser.username,
                      avatar_url: null,
                    },
                  },
                ],
                error: null,
              }),
            }),
          }),
        }),
      } as any);

      const messages = await ChatService.getMessages(canvasId);

      expect(messages).toHaveLength(1);
      expect(messages[0].content).toBe('Canvas message');
    });

    it('should send message to canvas', async () => {
      const canvasId = 'canvas-123';

      vi.mocked(supabaseClient.from).mockReturnValue({
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: {
                id: 'msg-canvas-new',
                canvas_id: canvasId,
                user_id: currentUser.id,
                content: 'New canvas message',
                reply_to: null,
                metadata: {},
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
                profiles: {
                  id: currentUser.id,
                  username: currentUser.username,
                  avatar_url: null,
                },
              },
              error: null,
            }),
          }),
        }),
      } as any);

      const message = await ChatService.sendMessage(canvasId, 'New canvas message');

      expect(message.content).toBe('New canvas message');
    });

    it('should subscribe to canvas messages', () => {
      const canvasId = 'canvas-123';
      const callback = vi.fn();

      const unsubscribe = ChatService.subscribeToMessages(canvasId, callback);

      expect(supabaseClient.channel).toHaveBeenCalled();
      expect(mockChannel.on).toHaveBeenCalled();

      // Cleanup
      unsubscribe();
    });
  });

  describe('Message Reactions', () => {
    it('should add reaction to canvas message', async () => {
      const messageId = 'msg-1';

      // Mock fetch current message
      vi.mocked(supabaseClient.from).mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: { metadata: { reactions: {} } },
              error: null,
            }),
          }),
        }),
      } as any);

      // Mock update
      vi.mocked(supabaseClient.from).mockReturnValueOnce({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      } as any);

      await ChatService.addReaction(messageId, '👍', currentUser.id);

      expect(supabaseClient.from).toHaveBeenCalledWith('chat_messages');
    });

    it('should toggle reaction off if already exists', async () => {
      const messageId = 'msg-1';

      // Mock fetch with existing reaction
      vi.mocked(supabaseClient.from).mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            single: vi.fn().mockResolvedValue({
              data: {
                metadata: {
                  reactions: { '👍': [currentUser.id] },
                },
              },
              error: null,
            }),
          }),
        }),
      } as any);

      // Mock update
      vi.mocked(supabaseClient.from).mockReturnValueOnce({
        update: vi.fn().mockReturnValue({
          eq: vi.fn().mockResolvedValue({ error: null }),
        }),
      } as any);

      await ChatService.addReaction(messageId, '👍', currentUser.id);

      // Should remove the reaction
      expect(supabaseClient.from).toHaveBeenCalled();
    });
  });

  describe('Cleanup', () => {
    it('should cleanup all subscriptions', () => {
      // Create multiple subscriptions
      ChatService.subscribeToMessages('canvas-1', vi.fn());
      ChatService.subscribeToRoom('room-1', { onMessage: vi.fn() });

      // Cleanup
      ChatService.cleanup();

      expect(supabaseClient.removeChannel).toHaveBeenCalled();
    });

    it('should cleanup room subscriptions separately', () => {
      ChatService.subscribeToRoom('room-1', { onMessage: vi.fn() });
      ChatService.subscribeToRoom('room-2', { onMessage: vi.fn() });

      ChatService.cleanupRoomSubscriptions();

      expect(supabaseClient.removeChannel).toHaveBeenCalledTimes(2);
    });
  });

  describe('Integration with Blocking', () => {
    it('should not allow creating room with blocked user', async () => {
      // Setup blocked user
      useSocialStore.setState({
        blocked: new Set([otherUser.id]),
      });

      vi.mocked(chatApi.createRoom).mockResolvedValueOnce({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Cannot chat with blocked user' },
      });

      const room = await ChatService.createRoom('direct', [otherUser.id]);

      expect(room).toBeNull();
    });
  });
});

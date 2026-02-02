/**
 * StickerNest v2 - Chat Store (Zustand)
 * =====================================
 *
 * State management for real-time chat in the social layer.
 * Handles chat rooms, messages, reactions, and typing indicators.
 *
 * ## Architecture Notes for Future Developers
 *
 * The chat system supports multiple room types:
 *
 * ```
 * ┌─────────────────────────────────────────────────────────────┐
 * │                    ROOM TYPES                               │
 * ├─────────────────────────────────────────────────────────────┤
 * │  'direct'  │ 1-on-1 direct messages between users          │
 * │  'group'   │ Multi-user group chat rooms                   │
 * │  'canvas'  │ Chat tied to a specific canvas collaboration  │
 * └─────────────────────────────────────────────────────────────┘
 * ```
 *
 * ## Usage
 *
 * ```tsx
 * // In components
 * const { rooms, loadRooms, sendMessage } = useChatStore();
 *
 * // Load rooms
 * await loadRooms();
 *
 * // Send a message
 * await sendMessage('room-123', 'Hello world!');
 *
 * // Get messages for a room
 * const messages = useRoomMessages('room-123');
 * ```
 *
 * @see ChatService - Backend API wrapper for chat
 * @see DirectMessagePanel - Chat UI component
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';
import { chatApi, type ChatRoom as ApiChatRoom, type ChatMessage as ApiChatMessage } from '../services/api';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';
import { DEFAULT_PAGE_SIZE, MOCK_API_DELAY_MS } from './constants';

// Type for Supabase realtime channel (using any to avoid version-specific type issues)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type RealtimeChannel = any;

// ============================================
// Types
// ============================================

/**
 * Chat room member with user information
 */
export interface ChatMember {
  id: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  role: 'owner' | 'admin' | 'member';
  isOnline?: boolean;
  joinedAt?: string;
}

/**
 * Reaction on a message
 */
export interface Reaction {
  emoji: string;
  userIds: string[];
  count: number;
}

/**
 * Attachment on a message
 */
export interface Attachment {
  type: 'image' | 'file';
  url: string;
  name: string;
  size?: number;
}

/**
 * Chat message with full details
 */
export interface ChatMessage {
  id: string;
  roomId: string;
  senderId: string;
  content: string;
  contentType: 'text' | 'image' | 'file' | 'canvas_link' | 'widget_link';
  attachments?: Attachment[];
  reactions: Reaction[];
  replyToId?: string;
  replyTo?: {
    id: string;
    content: string;
    senderId: string;
    senderName?: string;
  };
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
  sender?: {
    id: string;
    username: string;
    displayName?: string;
    avatarUrl?: string;
  };
  /** Optimistic update flag - true while sending */
  isPending?: boolean;
  /** Error flag for failed sends */
  hasError?: boolean;
}

/**
 * Chat room with members and last message
 */
export interface ChatRoom {
  id: string;
  type: 'direct' | 'group' | 'canvas';
  name?: string;
  avatarUrl?: string;
  members: ChatMember[];
  lastMessage?: ChatMessage;
  unreadCount: number;
  isMuted: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Options for loading messages
 */
export interface LoadMessagesOptions {
  page?: number;
  pageSize?: number;
  before?: string;
}

/**
 * Options for sending messages
 */
export interface SendMessageOptions {
  contentType?: 'text' | 'image' | 'file' | 'canvas_link' | 'widget_link';
  replyToId?: string;
  attachments?: Attachment[];
}

// ============================================
// Store State
// ============================================

export interface ChatState {
  /** All chat rooms the user is a member of */
  rooms: ChatRoom[];

  /** Currently active room ID */
  activeRoomId: string | null;

  /** Messages cache by room ID */
  messages: Map<string, ChatMessage[]>;

  /** Pagination state by room ID */
  pagination: Map<string, { page: number; hasMore: boolean; total: number }>;

  /** Loading states */
  isLoading: boolean;
  isLoadingMessages: boolean;
  isSending: boolean;

  /** Error state */
  error: string | null;

  /** Typing users by room ID */
  typingUsers: Map<string, string[]>;

  /** Total unread count across all rooms */
  totalUnreadCount: number;
}

// ============================================
// Store Actions
// ============================================

export interface ChatActions {
  // === Room Operations ===
  /** Load all chat rooms for the current user */
  loadRooms: () => Promise<void>;

  /** Create a new chat room */
  createRoom: (
    type: 'direct' | 'group',
    memberIds: string[],
    name?: string
  ) => Promise<ChatRoom | null>;

  /** Set the active chat room */
  setActiveRoom: (roomId: string | null) => void;

  /** Mark messages in a room as read */
  markAsRead: (roomId: string) => Promise<void>;

  // === Message Operations ===
  /** Load messages for a room with pagination */
  loadMessages: (roomId: string, options?: LoadMessagesOptions) => Promise<void>;

  /** Load more messages (infinite scroll) */
  loadMoreMessages: (roomId: string) => Promise<void>;

  /** Send a new message */
  sendMessage: (
    roomId: string,
    content: string,
    options?: SendMessageOptions
  ) => Promise<ChatMessage | null>;

  /** Edit an existing message */
  editMessage: (
    roomId: string,
    messageId: string,
    content: string
  ) => Promise<boolean>;

  /** Delete a message */
  deleteMessage: (roomId: string, messageId: string) => Promise<boolean>;

  // === Reaction Operations ===
  /** Add a reaction to a message */
  addReaction: (roomId: string, messageId: string, emoji: string) => Promise<void>;

  /** Remove a reaction from a message */
  removeReaction: (roomId: string, messageId: string, emoji: string) => Promise<void>;

  // === Typing Indicators ===
  /** Update typing status for current user */
  setTyping: (roomId: string, isTyping: boolean) => void;

  /** Update typing users (from realtime) */
  updateTypingUsers: (roomId: string, userId: string, isTyping: boolean) => void;

  // === Real-time Updates ===
  /** Add a new message from realtime */
  addMessage: (message: ChatMessage) => void;

  /** Update a message from realtime */
  updateMessage: (roomId: string, messageId: string, updates: Partial<ChatMessage>) => void;

  /** Remove a message from realtime */
  removeMessage: (roomId: string, messageId: string) => void;

  /** Update room from realtime */
  updateRoom: (roomId: string, updates: Partial<ChatRoom>) => void;

  // === Utility ===
  /** Clear error state */
  clearError: () => void;

  /** Reset store */
  reset: () => void;
}

// ============================================
// Mock Data
// ============================================

const MOCK_ROOMS: ChatRoom[] = [
  {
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
    lastMessage: {
      id: 'msg-1',
      roomId: 'room-1',
      senderId: 'user-2',
      content: 'Your canvas looks amazing!',
      contentType: 'text',
      reactions: [],
      createdAt: new Date(Date.now() - 3600000).toISOString(),
      updatedAt: new Date(Date.now() - 3600000).toISOString(),
      isEdited: false,
    },
    unreadCount: 2,
    isMuted: false,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'room-2',
    type: 'group',
    name: 'Widget Creators',
    members: [
      {
        id: 'user-2',
        username: 'alice_artist',
        displayName: 'Alice Artist',
        role: 'owner',
      },
      {
        id: 'user-3',
        username: 'bob_builder',
        displayName: 'Bob Builder',
        role: 'member',
      },
    ],
    unreadCount: 0,
    isMuted: false,
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    updatedAt: new Date(Date.now() - 7200000).toISOString(),
  },
];

const MOCK_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    roomId: 'room-1',
    senderId: 'user-2',
    content: 'Hey! I saw your sticker collection.',
    contentType: 'text',
    reactions: [],
    createdAt: new Date(Date.now() - 7200000).toISOString(),
    updatedAt: new Date(Date.now() - 7200000).toISOString(),
    isEdited: false,
    sender: {
      id: 'user-2',
      username: 'alice_artist',
      displayName: 'Alice Artist',
    },
  },
  {
    id: 'msg-2',
    roomId: 'room-1',
    senderId: 'local-user',
    content: 'Thanks! Which ones did you like?',
    contentType: 'text',
    reactions: [{ emoji: '👍', userIds: ['user-2'], count: 1 }],
    createdAt: new Date(Date.now() - 7000000).toISOString(),
    updatedAt: new Date(Date.now() - 7000000).toISOString(),
    isEdited: false,
  },
  {
    id: 'msg-3',
    roomId: 'room-1',
    senderId: 'user-2',
    content: 'Your canvas looks amazing!',
    contentType: 'text',
    reactions: [],
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    updatedAt: new Date(Date.now() - 3600000).toISOString(),
    isEdited: false,
    sender: {
      id: 'user-2',
      username: 'alice_artist',
      displayName: 'Alice Artist',
    },
  },
];

// ============================================
// Initial State
// ============================================

const initialState: ChatState = {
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
};

// ============================================
// Helper Functions
// ============================================

/**
 * Transform API chat room to store format
 */
function transformRoom(apiRoom: ApiChatRoom & { avatarUrl?: string; unreadCount?: number; isMuted?: boolean; lastMessage?: { content: string; createdAt: string } }): ChatRoom {
  return {
    id: apiRoom.id,
    type: apiRoom.type as 'direct' | 'group' | 'canvas',
    name: apiRoom.name,
    avatarUrl: apiRoom.avatarUrl,
    members: (apiRoom.members || []).map((m) => ({
      id: m.userId,
      username: m.username,
      avatarUrl: m.avatarUrl,
      role: m.role,
      isOnline: m.isOnline,
    })),
    lastMessage: apiRoom.lastMessage
      ? {
          id: 'last-message',
          roomId: apiRoom.id,
          senderId: '',
          content: apiRoom.lastMessage.content,
          contentType: 'text',
          reactions: [],
          createdAt: apiRoom.lastMessage.createdAt,
          updatedAt: apiRoom.lastMessage.createdAt,
          isEdited: false,
        }
      : undefined,
    unreadCount: apiRoom.unreadCount || 0,
    isMuted: apiRoom.isMuted || false,
    createdAt: apiRoom.createdAt,
    updatedAt: apiRoom.updatedAt || apiRoom.createdAt,
  };
}

/**
 * Transform API message to store format
 */
function transformMessage(apiMessage: ApiChatMessage): ChatMessage {
  // Convert reactions from Record<string, string[]> to Reaction[]
  const reactions: Reaction[] = Object.entries(apiMessage.reactions || {}).map(
    ([emoji, userIds]) => ({
      emoji,
      userIds,
      count: userIds.length,
    })
  );

  return {
    id: apiMessage.id,
    roomId: apiMessage.roomId,
    senderId: apiMessage.senderId,
    content: apiMessage.content,
    contentType: apiMessage.contentType,
    attachments: apiMessage.attachments?.map((a) => ({
      type: a.type,
      url: a.url,
      name: a.name,
      size: a.size,
    })),
    reactions,
    replyToId: apiMessage.replyToId,
    createdAt: apiMessage.createdAt,
    updatedAt: apiMessage.updatedAt || apiMessage.createdAt,
    isEdited: apiMessage.isEdited,
    sender: apiMessage.sender
      ? {
          id: apiMessage.sender.id,
          username: apiMessage.sender.username,
          avatarUrl: apiMessage.sender.avatarUrl,
        }
      : undefined,
  };
}

/**
 * Generate optimistic message ID
 */
function generateOptimisticId(): string {
  return `optimistic-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// ============================================
// Realtime Service State
// ============================================

/** Active realtime channels by room ID */
const realtimeChannels: Map<string, RealtimeChannel> = new Map();

/** Typing broadcast debounce */
const typingDebounce: Map<string, ReturnType<typeof setTimeout>> = new Map();
const TYPING_DEBOUNCE_MS = 1000;
const TYPING_TIMEOUT_MS = 3000;

// ============================================
// Store Creation
// ============================================

export const useChatStore = create<ChatState & ChatActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==================
      // Room Operations
      // ==================

      loadRooms: async () => {
        set({ isLoading: true, error: null }, false, 'loadRooms:start');

        try {
          // Mock mode for local development
          if (isLocalDevMode) {
            await new Promise((resolve) => setTimeout(resolve, MOCK_API_DELAY_MS));
            const totalUnread = MOCK_ROOMS.reduce((sum, r) => sum + r.unreadCount, 0);
            set(
              { rooms: MOCK_ROOMS, totalUnreadCount: totalUnread, isLoading: false },
              false,
              'loadRooms:mock'
            );
            return;
          }

          const result = await chatApi.getRooms();

          if (!result.success || !result.data) {
            const errMsg = typeof result.error === 'string' ? result.error : 'Failed to load rooms';
            throw new Error(errMsg);
          }

          const rooms = result.data.map(transformRoom);
          const totalUnread = rooms.reduce((sum, r) => sum + r.unreadCount, 0);

          set(
            { rooms, totalUnreadCount: totalUnread, isLoading: false },
            false,
            'loadRooms:success'
          );
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to load rooms';
          console.error('[ChatStore] Failed to load rooms:', error);
          set(
            { error: errorMessage, isLoading: false },
            false,
            'loadRooms:error'
          );
        }
      },

      createRoom: async (type, memberIds, name) => {
        set({ isLoading: true, error: null }, false, 'createRoom:start');

        try {
          if (isLocalDevMode) {
            await new Promise((resolve) => setTimeout(resolve, MOCK_API_DELAY_MS));
            const newRoom: ChatRoom = {
              id: `room-${Date.now()}`,
              type,
              name,
              members: memberIds.map((id) => ({
                id,
                username: `user-${id}`,
                role: 'member' as const,
              })),
              unreadCount: 0,
              isMuted: false,
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            set(
              (state) => ({ rooms: [newRoom, ...state.rooms], isLoading: false }),
              false,
              'createRoom:mock'
            );
            return newRoom;
          }

          const result = await chatApi.createRoom({ type, memberIds, name });

          if (!result.success || !result.data) {
            const errMsg = typeof result.error === 'string' ? result.error : 'Failed to create room';
            throw new Error(errMsg);
          }

          const newRoom = transformRoom(result.data);

          set(
            (state) => ({ rooms: [newRoom, ...state.rooms], isLoading: false }),
            false,
            'createRoom:success'
          );

          return newRoom;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to create room';
          console.error('[ChatStore] Failed to create room:', error);
          set(
            { error: errorMessage, isLoading: false },
            false,
            'createRoom:error'
          );
          return null;
        }
      },

      setActiveRoom: (roomId) => {
        const { activeRoomId } = get();

        // Clean up previous room's subscription
        if (activeRoomId && realtimeChannels.has(activeRoomId)) {
          const channel = realtimeChannels.get(activeRoomId);
          if (channel && supabaseClient) {
            supabaseClient.removeChannel(channel);
          }
          realtimeChannels.delete(activeRoomId);
        }

        set(
          { activeRoomId: roomId, typingUsers: new Map(get().typingUsers).set(roomId || '', []) },
          false,
          'setActiveRoom'
        );

        // Load messages if room is set
        if (roomId) {
          get().loadMessages(roomId);
          get().markAsRead(roomId);

          // Subscribe to realtime updates for this room
          if (!isLocalDevMode && supabaseClient) {
            const channel = supabaseClient
              .channel(`chat:${roomId}`)
              .on('broadcast', { event: 'message' }, (event: { payload: unknown }) => {
                const message = event.payload as ChatMessage;
                get().addMessage(message);
              })
              .on('broadcast', { event: 'typing' }, (event: { payload: unknown }) => {
                const { userId, isTyping } = event.payload as { userId: string; isTyping: boolean };
                get().updateTypingUsers(roomId, userId, isTyping);
              })
              .subscribe();

            realtimeChannels.set(roomId, channel);
          }
        }
      },

      markAsRead: async (roomId) => {
        try {
          // Update local state immediately
          set(
            (state) => {
              const room = state.rooms.find((r) => r.id === roomId);
              if (!room || room.unreadCount === 0) return state;

              const newRooms = state.rooms.map((r) =>
                r.id === roomId ? { ...r, unreadCount: 0 } : r
              );
              const newTotalUnread = state.totalUnreadCount - room.unreadCount;

              return {
                rooms: newRooms,
                totalUnreadCount: Math.max(0, newTotalUnread),
              };
            },
            false,
            'markAsRead'
          );

          // Mark as read on server (messages are marked read when fetched)
          // The backend handles this when getting messages
        } catch (error) {
          console.error('[ChatStore] Failed to mark as read:', error);
        }
      },

      // ==================
      // Message Operations
      // ==================

      loadMessages: async (roomId, options = {}) => {
        set({ isLoadingMessages: true, error: null }, false, 'loadMessages:start');

        const { page = 1, pageSize = DEFAULT_PAGE_SIZE, before } = options;

        try {
          if (isLocalDevMode) {
            await new Promise((resolve) => setTimeout(resolve, MOCK_API_DELAY_MS));
            const roomMessages = MOCK_MESSAGES.filter((m) => m.roomId === roomId);

            set(
              (state) => {
                const newMessages = new Map(state.messages);
                newMessages.set(roomId, roomMessages);

                const newPagination = new Map(state.pagination);
                newPagination.set(roomId, {
                  page: 1,
                  hasMore: false,
                  total: roomMessages.length,
                });

                return {
                  messages: newMessages,
                  pagination: newPagination,
                  isLoadingMessages: false,
                };
              },
              false,
              'loadMessages:mock'
            );
            return;
          }

          const result = await chatApi.getMessages(roomId, page, pageSize, before);

          if (!result.success || !result.data) {
            const errMsg = typeof result.error === 'string' ? result.error : 'Failed to load messages';
            throw new Error(errMsg);
          }

          // Store data locally so TypeScript knows it's defined
          const responseData = result.data;
          const messages = (responseData.items || []).map(transformMessage);

          set(
            (state) => {
              const newMessages = new Map(state.messages);

              if (page === 1) {
                newMessages.set(roomId, messages);
              } else {
                // Prepend older messages
                const existing = newMessages.get(roomId) || [];
                newMessages.set(roomId, [...messages, ...existing]);
              }

              const newPagination = new Map(state.pagination);
              newPagination.set(roomId, {
                page,
                hasMore: messages.length >= pageSize,
                total: responseData.total,
              });

              return {
                messages: newMessages,
                pagination: newPagination,
                isLoadingMessages: false,
              };
            },
            false,
            'loadMessages:success'
          );
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to load messages';
          console.error('[ChatStore] Failed to load messages:', error);
          set(
            { error: errorMessage, isLoadingMessages: false },
            false,
            'loadMessages:error'
          );
        }
      },

      loadMoreMessages: async (roomId) => {
        const { pagination, isLoadingMessages } = get();
        const paginationState = pagination.get(roomId);

        if (isLoadingMessages || !paginationState?.hasMore) return;

        const messages = get().messages.get(roomId) || [];
        const oldestMessage = messages[0];

        await get().loadMessages(roomId, {
          page: paginationState.page + 1,
          before: oldestMessage?.id,
        });
      },

      sendMessage: async (roomId, content, options = {}) => {
        const { activeRoomId } = get();
        if (!content.trim()) return null;

        // Create optimistic message
        const optimisticId = generateOptimisticId();
        const optimisticMessage: ChatMessage = {
          id: optimisticId,
          roomId,
          senderId: 'current-user', // Will be replaced by actual user ID
          content: content.trim(),
          contentType: options.contentType || 'text',
          attachments: options.attachments,
          reactions: [],
          replyToId: options.replyToId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isEdited: false,
          isPending: true,
        };

        // Optimistic update
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMessages = newMessages.get(roomId) || [];
            newMessages.set(roomId, [...roomMessages, optimisticMessage]);
            return { messages: newMessages, isSending: true };
          },
          false,
          'sendMessage:optimistic'
        );

        try {
          if (isLocalDevMode) {
            await new Promise((resolve) => setTimeout(resolve, MOCK_API_DELAY_MS));

            const confirmedMessage: ChatMessage = {
              ...optimisticMessage,
              id: `msg-${Date.now()}`,
              senderId: 'local-user',
              isPending: false,
            };

            set(
              (state) => {
                const newMessages = new Map(state.messages);
                const roomMessages = newMessages.get(roomId) || [];
                const filteredMessages = roomMessages.filter((m) => m.id !== optimisticId);
                newMessages.set(roomId, [...filteredMessages, confirmedMessage]);
                return { messages: newMessages, isSending: false };
              },
              false,
              'sendMessage:mock'
            );

            return confirmedMessage;
          }

          const result = await chatApi.sendMessage(roomId, {
            content: content.trim(),
            contentType: options.contentType || 'text',
            replyToId: options.replyToId,
            attachments: options.attachments,
          });

          if (!result.success || !result.data) {
            const errMsg = typeof result.error === 'string' ? result.error : 'Failed to send message';
            throw new Error(errMsg);
          }

          const confirmedMessage = transformMessage(result.data);

          // Replace optimistic message with confirmed one
          set(
            (state) => {
              const newMessages = new Map(state.messages);
              const roomMessages = newMessages.get(roomId) || [];
              const filteredMessages = roomMessages.filter((m) => m.id !== optimisticId);
              newMessages.set(roomId, [...filteredMessages, confirmedMessage]);

              // Update room's last message
              const newRooms = state.rooms.map((r) =>
                r.id === roomId
                  ? { ...r, lastMessage: confirmedMessage, updatedAt: confirmedMessage.createdAt }
                  : r
              );

              return { messages: newMessages, rooms: newRooms, isSending: false };
            },
            false,
            'sendMessage:success'
          );

          return confirmedMessage;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to send message';
          console.error('[ChatStore] Failed to send message:', error);

          // Mark optimistic message as failed
          set(
            (state) => {
              const newMessages = new Map(state.messages);
              const roomMessages = newMessages.get(roomId) || [];
              const updatedMessages = roomMessages.map((m) =>
                m.id === optimisticId ? { ...m, isPending: false, hasError: true } : m
              );
              newMessages.set(roomId, updatedMessages);
              return { messages: newMessages, isSending: false, error: errorMessage };
            },
            false,
            'sendMessage:error'
          );

          return null;
        }
      },

      editMessage: async (roomId, messageId, content) => {
        const { messages } = get();
        const roomMessages = messages.get(roomId) || [];
        const originalMessage = roomMessages.find((m) => m.id === messageId);

        if (!originalMessage) return false;

        // Optimistic update
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMsgs = newMessages.get(roomId) || [];
            const updatedMessages = roomMsgs.map((m) =>
              m.id === messageId
                ? { ...m, content, isEdited: true, updatedAt: new Date().toISOString() }
                : m
            );
            newMessages.set(roomId, updatedMessages);
            return { messages: newMessages };
          },
          false,
          'editMessage:optimistic'
        );

        try {
          if (isLocalDevMode) {
            await new Promise((resolve) => setTimeout(resolve, MOCK_API_DELAY_MS));
            return true;
          }

          const result = await chatApi.editMessage(roomId, messageId, content);

          if (!result.success) {
            const errMsg = typeof result.error === 'string' ? result.error : 'Failed to edit message';
            throw new Error(errMsg);
          }

          return true;
        } catch (error) {
          console.error('[ChatStore] Failed to edit message:', error);

          // Revert optimistic update
          set(
            (state) => {
              const newMessages = new Map(state.messages);
              const roomMsgs = newMessages.get(roomId) || [];
              const revertedMessages = roomMsgs.map((m) =>
                m.id === messageId ? originalMessage : m
              );
              newMessages.set(roomId, revertedMessages);
              return { messages: newMessages };
            },
            false,
            'editMessage:revert'
          );

          return false;
        }
      },

      deleteMessage: async (roomId, messageId) => {
        const { messages } = get();
        const roomMessages = messages.get(roomId) || [];
        const deletedMessage = roomMessages.find((m) => m.id === messageId);

        // Optimistic update
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMsgs = newMessages.get(roomId) || [];
            const filteredMessages = roomMsgs.filter((m) => m.id !== messageId);
            newMessages.set(roomId, filteredMessages);
            return { messages: newMessages };
          },
          false,
          'deleteMessage:optimistic'
        );

        try {
          if (isLocalDevMode) {
            await new Promise((resolve) => setTimeout(resolve, MOCK_API_DELAY_MS));
            return true;
          }

          const result = await chatApi.deleteMessage(roomId, messageId);

          if (!result.success) {
            const errMsg = typeof result.error === 'string' ? result.error : 'Failed to delete message';
            throw new Error(errMsg);
          }

          return true;
        } catch (error) {
          console.error('[ChatStore] Failed to delete message:', error);

          // Revert optimistic update
          if (deletedMessage) {
            set(
              (state) => {
                const newMessages = new Map(state.messages);
                const roomMsgs = newMessages.get(roomId) || [];
                // Re-insert at original position (simplified: append)
                newMessages.set(roomId, [...roomMsgs, deletedMessage]);
                return { messages: newMessages };
              },
              false,
              'deleteMessage:revert'
            );
          }

          return false;
        }
      },

      // ==================
      // Reaction Operations
      // ==================

      addReaction: async (roomId, messageId, emoji) => {
        // Optimistic update
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMsgs = newMessages.get(roomId) || [];
            const updatedMessages = roomMsgs.map((m) => {
              if (m.id !== messageId) return m;

              const existingReaction = m.reactions.find((r) => r.emoji === emoji);
              let newReactions: Reaction[];

              if (existingReaction) {
                newReactions = m.reactions.map((r) =>
                  r.emoji === emoji
                    ? { ...r, userIds: [...r.userIds, 'current-user'], count: r.count + 1 }
                    : r
                );
              } else {
                newReactions = [
                  ...m.reactions,
                  { emoji, userIds: ['current-user'], count: 1 },
                ];
              }

              return { ...m, reactions: newReactions };
            });
            newMessages.set(roomId, updatedMessages);
            return { messages: newMessages };
          },
          false,
          'addReaction:optimistic'
        );

        try {
          if (isLocalDevMode) return;

          await chatApi.addReaction(roomId, messageId, emoji);
        } catch (error) {
          console.error('[ChatStore] Failed to add reaction:', error);
          // Could revert here, but reactions are non-critical
        }
      },

      removeReaction: async (roomId, messageId, emoji) => {
        // Optimistic update
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMsgs = newMessages.get(roomId) || [];
            const updatedMessages = roomMsgs.map((m) => {
              if (m.id !== messageId) return m;

              const newReactions = m.reactions
                .map((r) => {
                  if (r.emoji !== emoji) return r;
                  const newUserIds = r.userIds.filter((id) => id !== 'current-user');
                  return { ...r, userIds: newUserIds, count: newUserIds.length };
                })
                .filter((r) => r.count > 0);

              return { ...m, reactions: newReactions };
            });
            newMessages.set(roomId, updatedMessages);
            return { messages: newMessages };
          },
          false,
          'removeReaction:optimistic'
        );

        try {
          if (isLocalDevMode) return;

          await chatApi.removeReaction(roomId, messageId, emoji);
        } catch (error) {
          console.error('[ChatStore] Failed to remove reaction:', error);
        }
      },

      // ==================
      // Typing Indicators
      // ==================

      setTyping: (roomId, isTyping) => {
        if (isLocalDevMode || !supabaseClient) return;

        // Debounce typing broadcasts
        const existingTimeout = typingDebounce.get(roomId);
        if (existingTimeout) {
          clearTimeout(existingTimeout);
        }

        const channel = realtimeChannels.get(roomId);
        if (!channel) return;

        // Broadcast typing status
        channel.send({
          type: 'broadcast',
          event: 'typing',
          payload: { userId: 'current-user', isTyping },
        });

        // Auto-clear typing after timeout
        if (isTyping) {
          const timeout = setTimeout(() => {
            channel.send({
              type: 'broadcast',
              event: 'typing',
              payload: { userId: 'current-user', isTyping: false },
            });
          }, TYPING_TIMEOUT_MS);
          typingDebounce.set(roomId, timeout);
        }
      },

      updateTypingUsers: (roomId, userId, isTyping) => {
        set(
          (state) => {
            const newTypingUsers = new Map(state.typingUsers);
            const roomTyping = newTypingUsers.get(roomId) || [];

            if (isTyping) {
              if (!roomTyping.includes(userId)) {
                newTypingUsers.set(roomId, [...roomTyping, userId]);
              }
            } else {
              newTypingUsers.set(roomId, roomTyping.filter((id) => id !== userId));
            }

            return { typingUsers: newTypingUsers };
          },
          false,
          'updateTypingUsers'
        );
      },

      // ==================
      // Real-time Updates
      // ==================

      addMessage: (message) => {
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMessages = newMessages.get(message.roomId) || [];

            // Check for duplicates
            if (roomMessages.some((m) => m.id === message.id)) {
              return state;
            }

            newMessages.set(message.roomId, [...roomMessages, message]);

            // Update room's last message and unread count
            const newRooms = state.rooms.map((r) => {
              if (r.id !== message.roomId) return r;
              const isActive = state.activeRoomId === r.id;
              return {
                ...r,
                lastMessage: message,
                updatedAt: message.createdAt,
                unreadCount: isActive ? r.unreadCount : r.unreadCount + 1,
              };
            });

            // Check if the active room is the one receiving the message
            const isActiveRoom = state.activeRoomId === message.roomId;
            const totalUnread = isActiveRoom
              ? state.totalUnreadCount
              : state.totalUnreadCount + 1;

            return {
              messages: newMessages,
              rooms: newRooms,
              totalUnreadCount: totalUnread,
            };
          },
          false,
          'addMessage:realtime'
        );
      },

      updateMessage: (roomId, messageId, updates) => {
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMessages = newMessages.get(roomId) || [];
            const updatedMessages = roomMessages.map((m) =>
              m.id === messageId ? { ...m, ...updates } : m
            );
            newMessages.set(roomId, updatedMessages);
            return { messages: newMessages };
          },
          false,
          'updateMessage:realtime'
        );
      },

      removeMessage: (roomId, messageId) => {
        set(
          (state) => {
            const newMessages = new Map(state.messages);
            const roomMessages = newMessages.get(roomId) || [];
            const filteredMessages = roomMessages.filter((m) => m.id !== messageId);
            newMessages.set(roomId, filteredMessages);
            return { messages: newMessages };
          },
          false,
          'removeMessage:realtime'
        );
      },

      updateRoom: (roomId, updates) => {
        set(
          (state) => ({
            rooms: state.rooms.map((r) =>
              r.id === roomId ? { ...r, ...updates } : r
            ),
          }),
          false,
          'updateRoom:realtime'
        );
      },

      // ==================
      // Utility
      // ==================

      clearError: () => {
        set({ error: null }, false, 'clearError');
      },

      reset: () => {
        // Clean up all realtime channels
        realtimeChannels.forEach((channel) => {
          if (supabaseClient) {
            supabaseClient.removeChannel(channel);
          }
        });
        realtimeChannels.clear();

        // Clear typing debounce timers
        typingDebounce.forEach((timeout) => clearTimeout(timeout));
        typingDebounce.clear();

        set(initialState, false, 'reset');
      },
    }),
    { name: 'ChatStore', enabled: import.meta.env.DEV }
  )
);

// ============================================
// Selector Hooks
// ============================================

/**
 * Get all chat rooms
 */
export const useRooms = () => useChatStore((s) => s.rooms);

/**
 * Get the active chat room
 */
export const useActiveRoom = () => {
  const activeRoomId = useChatStore((s) => s.activeRoomId);
  const rooms = useChatStore((s) => s.rooms);
  return rooms.find((r) => r.id === activeRoomId) || null;
};

/**
 * Get messages for a specific room
 */
export const useRoomMessages = (roomId: string) =>
  useChatStore(useShallow((s) => s.messages.get(roomId) || []));

/**
 * Get messages for the active room
 */
export const useActiveRoomMessages = () => {
  const activeRoomId = useChatStore((s) => s.activeRoomId);
  return useChatStore(useShallow((s) => (activeRoomId ? s.messages.get(activeRoomId) || [] : [])));
};

/**
 * Get typing users for a room
 */
export const useRoomTypingUsers = (roomId: string) =>
  useChatStore(useShallow((s) => s.typingUsers.get(roomId) || []));

/**
 * Get typing users for the active room
 */
export const useActiveRoomTypingUsers = () => {
  const activeRoomId = useChatStore((s) => s.activeRoomId);
  return useChatStore(useShallow((s) => (activeRoomId ? s.typingUsers.get(activeRoomId) || [] : [])));
};

/**
 * Get loading states
 */
export const useChatLoading = () =>
  useChatStore(
    useShallow((s) => ({
      isLoading: s.isLoading,
      isLoadingMessages: s.isLoadingMessages,
      isSending: s.isSending,
    }))
  );

/**
 * Get error state
 */
export const useChatError = () => useChatStore((s) => s.error);

/**
 * Get total unread count
 */
export const useTotalUnreadCount = () => useChatStore((s) => s.totalUnreadCount);

/**
 * Get unread count for a specific room
 */
export const useRoomUnreadCount = (roomId: string) =>
  useChatStore((s) => s.rooms.find((r) => r.id === roomId)?.unreadCount || 0);

/**
 * Check if a room has more messages to load
 */
export const useRoomHasMoreMessages = (roomId: string) =>
  useChatStore((s) => s.pagination.get(roomId)?.hasMore ?? true);

// ============================================
// Convenience Hook
// ============================================

/**
 * Combined hook for chat functionality in components
 */
export function useChat(roomId?: string) {
  const activeRoom = useActiveRoom();
  const messages = useActiveRoomMessages();
  const typingUsers = useActiveRoomTypingUsers();
  const { isLoading, isLoadingMessages, isSending } = useChatLoading();
  const error = useChatError();

  const loadRooms = useChatStore((s) => s.loadRooms);
  const setActiveRoom = useChatStore((s) => s.setActiveRoom);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const loadMoreMessages = useChatStore((s) => s.loadMoreMessages);
  const setTyping = useChatStore((s) => s.setTyping);
  const clearError = useChatStore((s) => s.clearError);

  return {
    // State
    activeRoom,
    messages,
    typingUsers,
    isLoading,
    isLoadingMessages,
    isSending,
    error,

    // Actions
    loadRooms,
    setActiveRoom,
    sendMessage: roomId
      ? (content: string, options?: SendMessageOptions) => sendMessage(roomId, content, options)
      : sendMessage,
    loadMoreMessages: roomId ? () => loadMoreMessages(roomId) : loadMoreMessages,
    setTyping: roomId ? (isTyping: boolean) => setTyping(roomId, isTyping) : setTyping,
    clearError,
  };
}

export default useChatStore;

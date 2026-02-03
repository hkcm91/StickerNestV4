/**
 * StickerNest v2 - Direct Message Store (Zustand)
 * Manages DM conversations and messages with Supabase integration
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';
import { BlockService } from '../services/social/BlockService';
import { useBlockStore } from './useBlockStore';

// ============================================
// Types
// ============================================

export interface DMConversation {
  id: string;
  user1Id: string;
  user2Id: string;
  lastMessageAt: string;
  lastMessagePreview: string | null;
  createdAt: string;
  /** The other user in the conversation (resolved) */
  otherUser?: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
  /** Unread message count */
  unreadCount: number;
  /** Whether the other user is blocked (either direction) */
  isBlocked?: boolean;
}

export interface DMMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  readAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  deletedAt: string | null;
  /** Sender info (for display) */
  sender?: {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
}

// ============================================
// Store Types
// ============================================

interface DirectMessageState {
  /** All conversations for current user */
  conversations: DMConversation[];
  /** Currently active conversation ID */
  activeConversationId: string | null;
  /** Messages for active conversation */
  messages: DMMessage[];
  /** Total unread count across all conversations */
  totalUnread: number;
  /** Loading states */
  isLoadingConversations: boolean;
  isLoadingMessages: boolean;
  isSending: boolean;
  /** Error state */
  error: string | null;
  /** Typing indicator (who is typing in active conversation) */
  typingUsers: string[];
}

interface DirectMessageActions {
  /** Load all conversations for current user */
  loadConversations: () => Promise<void>;
  /** Load messages for a conversation */
  loadMessages: (conversationId: string, limit?: number) => Promise<void>;
  /** Load more messages (pagination) */
  loadMoreMessages: () => Promise<void>;
  /** Set active conversation */
  setActiveConversation: (conversationId: string | null) => void;
  /** Start or get existing conversation with a user */
  startConversation: (otherUserId: string) => Promise<string | null>;
  /** Send a message */
  sendMessage: (content: string) => Promise<boolean>;
  /** Mark messages as read */
  markAsRead: (conversationId: string) => Promise<void>;
  /** Add a new message (for realtime updates) */
  addMessage: (message: DMMessage) => void;
  /** Update typing indicator */
  setTypingUser: (userId: string, isTyping: boolean) => void;
  /** Delete a message */
  deleteMessage: (messageId: string) => Promise<boolean>;
  /** Reset store */
  reset: () => void;
}

// ============================================
// Mock Data
// ============================================

const MOCK_CONVERSATIONS: DMConversation[] = [
  {
    id: 'conv-1',
    user1Id: 'local-user',
    user2Id: 'user-2',
    lastMessageAt: new Date().toISOString(),
    lastMessagePreview: 'Hey, loved your canvas design!',
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    otherUser: {
      id: 'user-2',
      username: 'artist_jane',
      displayName: 'Jane Artist',
      avatarUrl: null,
    },
    unreadCount: 2,
  },
  {
    id: 'conv-2',
    user1Id: 'local-user',
    user2Id: 'user-3',
    lastMessageAt: new Date(Date.now() - 3600000).toISOString(),
    lastMessagePreview: 'Sure, I can collaborate!',
    createdAt: new Date(Date.now() - 172800000).toISOString(),
    otherUser: {
      id: 'user-3',
      username: 'creative_mike',
      displayName: 'Mike Creative',
      avatarUrl: null,
    },
    unreadCount: 0,
  },
];

const MOCK_MESSAGES: DMMessage[] = [
  {
    id: 'msg-1',
    conversationId: 'conv-1',
    senderId: 'user-2',
    content: 'Hey there! I saw your amazing sticker collection.',
    readAt: new Date().toISOString(),
    metadata: {},
    createdAt: new Date(Date.now() - 3600000).toISOString(),
    deletedAt: null,
    sender: {
      id: 'user-2',
      username: 'artist_jane',
      displayName: 'Jane Artist',
      avatarUrl: null,
    },
  },
  {
    id: 'msg-2',
    conversationId: 'conv-1',
    senderId: 'local-user',
    content: 'Thanks! Which ones caught your eye?',
    readAt: new Date().toISOString(),
    metadata: {},
    createdAt: new Date(Date.now() - 3500000).toISOString(),
    deletedAt: null,
  },
  {
    id: 'msg-3',
    conversationId: 'conv-1',
    senderId: 'user-2',
    content: 'Hey, loved your canvas design!',
    readAt: null,
    metadata: {},
    createdAt: new Date().toISOString(),
    deletedAt: null,
    sender: {
      id: 'user-2',
      username: 'artist_jane',
      displayName: 'Jane Artist',
      avatarUrl: null,
    },
  },
];

// ============================================
// Initial State
// ============================================

const initialState: DirectMessageState = {
  conversations: [],
  activeConversationId: null,
  messages: [],
  totalUnread: 0,
  isLoadingConversations: false,
  isLoadingMessages: false,
  isSending: false,
  error: null,
  typingUsers: [],
};

// ============================================
// Store
// ============================================

export const useDirectMessageStore = create<DirectMessageState & DirectMessageActions>()(
  devtools(
    (set, get) => ({
      ...initialState,

      // ==================
      // Load Conversations
      // ==================

      loadConversations: async () => {
        set({ isLoadingConversations: true, error: null }, false, 'loadConversations:start');

        try {
          if (isLocalDevMode || !supabaseClient) {
            await new Promise(resolve => setTimeout(resolve, 300));
            const totalUnread = MOCK_CONVERSATIONS.reduce((sum, c) => sum + c.unreadCount, 0);
            set({
              conversations: MOCK_CONVERSATIONS,
              totalUnread,
              isLoadingConversations: false,
            }, false, 'loadConversations:mock');
            return;
          }

          const { data: { user } } = await supabaseClient.auth.getUser();
          if (!user) throw new Error('Not authenticated');

          // Get conversations with other user info
          const { data, error } = await supabaseClient
            .from('dm_conversations')
            .select(`
              *,
              user1:profiles!dm_conversations_user1_id_fkey(id, username, display_name, avatar_url),
              user2:profiles!dm_conversations_user2_id_fkey(id, username, display_name, avatar_url)
            `)
            .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
            .order('last_message_at', { ascending: false });

          if (error) throw new Error(error.message);

          // Get other user IDs for block check
          const otherUserIds = (data || []).map((conv) => {
            return conv.user1_id === user.id ? conv.user2_id : conv.user1_id;
          });

          // Batch check block status
          const blockStatusMap = await BlockService.checkBlockStatusBatch(otherUserIds);

          // Get unread counts for each conversation and add block status
          const conversations: DMConversation[] = await Promise.all(
            (data || []).map(async (conv) => {
              const otherUser = conv.user1_id === user.id ? conv.user2 : conv.user1;
              const otherUserId = conv.user1_id === user.id ? conv.user2_id : conv.user1_id;

              // Count unread messages
              const { count } = await supabaseClient
                .from('dm_messages')
                .select('*', { count: 'exact', head: true })
                .eq('conversation_id', conv.id)
                .neq('sender_id', user.id)
                .is('read_at', null);

              // Check block status
              const blockStatus = blockStatusMap.get(otherUserId);
              const isBlocked = blockStatus?.isBlocked || blockStatus?.isBlockedBy || false;

              return {
                id: conv.id,
                user1Id: conv.user1_id,
                user2Id: conv.user2_id,
                lastMessageAt: conv.last_message_at,
                lastMessagePreview: isBlocked ? '[Blocked User]' : conv.last_message_preview,
                createdAt: conv.created_at,
                otherUser: otherUser ? {
                  id: otherUser.id,
                  username: isBlocked ? 'Blocked User' : otherUser.username,
                  displayName: isBlocked ? 'Blocked User' : otherUser.display_name,
                  avatarUrl: isBlocked ? null : otherUser.avatar_url,
                } : undefined,
                unreadCount: isBlocked ? 0 : (count || 0),
                isBlocked,
              };
            })
          );

          const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

          set({
            conversations,
            totalUnread,
            isLoadingConversations: false,
          }, false, 'loadConversations:success');

        } catch (error) {
          console.error('[DM] Failed to load conversations:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to load conversations',
            isLoadingConversations: false,
          }, false, 'loadConversations:error');
        }
      },

      // ==================
      // Load Messages
      // ==================

      loadMessages: async (conversationId, limit = 50) => {
        set({
          isLoadingMessages: true,
          error: null,
          activeConversationId: conversationId,
        }, false, 'loadMessages:start');

        try {
          if (isLocalDevMode || !supabaseClient) {
            await new Promise(resolve => setTimeout(resolve, 200));
            const messages = MOCK_MESSAGES.filter(m => m.conversationId === conversationId);
            set({
              messages,
              isLoadingMessages: false,
            }, false, 'loadMessages:mock');
            return;
          }

          const { data, error } = await supabaseClient
            .from('dm_messages')
            .select(`
              *,
              sender:profiles!dm_messages_sender_id_fkey(id, username, display_name, avatar_url)
            `)
            .eq('conversation_id', conversationId)
            .is('deleted_at', null)
            .order('created_at', { ascending: true })
            .limit(limit);

          if (error) throw new Error(error.message);

          const messages: DMMessage[] = (data || []).map(msg => ({
            id: msg.id,
            conversationId: msg.conversation_id,
            senderId: msg.sender_id,
            content: msg.content,
            readAt: msg.read_at,
            metadata: msg.metadata || {},
            createdAt: msg.created_at,
            deletedAt: msg.deleted_at,
            sender: msg.sender ? {
              id: msg.sender.id,
              username: msg.sender.username,
              displayName: msg.sender.display_name,
              avatarUrl: msg.sender.avatar_url,
            } : undefined,
          }));

          set({
            messages,
            isLoadingMessages: false,
          }, false, 'loadMessages:success');

          // Mark as read
          get().markAsRead(conversationId);

        } catch (error) {
          console.error('[DM] Failed to load messages:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to load messages',
            isLoadingMessages: false,
          }, false, 'loadMessages:error');
        }
      },

      // ==================
      // Load More Messages
      // ==================

      loadMoreMessages: async () => {
        const { activeConversationId, messages, isLoadingMessages } = get();
        if (!activeConversationId || isLoadingMessages || messages.length === 0) return;

        // Load messages before the oldest one
        const oldestMessage = messages[0];

        try {
          if (isLocalDevMode || !supabaseClient) return;

          const { data, error } = await supabaseClient
            .from('dm_messages')
            .select(`
              *,
              sender:profiles!dm_messages_sender_id_fkey(id, username, display_name, avatar_url)
            `)
            .eq('conversation_id', activeConversationId)
            .is('deleted_at', null)
            .lt('created_at', oldestMessage.createdAt)
            .order('created_at', { ascending: false })
            .limit(50);

          if (error) throw new Error(error.message);

          const olderMessages: DMMessage[] = (data || []).map(msg => ({
            id: msg.id,
            conversationId: msg.conversation_id,
            senderId: msg.sender_id,
            content: msg.content,
            readAt: msg.read_at,
            metadata: msg.metadata || {},
            createdAt: msg.created_at,
            deletedAt: msg.deleted_at,
            sender: msg.sender ? {
              id: msg.sender.id,
              username: msg.sender.username,
              displayName: msg.sender.display_name,
              avatarUrl: msg.sender.avatar_url,
            } : undefined,
          })).reverse();

          set({
            messages: [...olderMessages, ...messages],
          }, false, 'loadMoreMessages:success');

        } catch (error) {
          console.error('[DM] Failed to load more messages:', error);
        }
      },

      // ==================
      // Set Active Conversation
      // ==================

      setActiveConversation: (conversationId) => {
        set({
          activeConversationId: conversationId,
          messages: [],
          typingUsers: [],
        }, false, 'setActiveConversation');

        if (conversationId) {
          get().loadMessages(conversationId);
        }
      },

      // ==================
      // Start Conversation
      // ==================

      startConversation: async (otherUserId) => {
        try {
          // Check block status before starting conversation
          const blockStore = useBlockStore.getState();
          if (blockStore.isInteractionBlocked(otherUserId)) {
            set({ error: 'Cannot message this user' });
            return null;
          }

          // Also check server-side block status for accuracy
          if (!isLocalDevMode) {
            const blockStatus = await BlockService.isBlocked(otherUserId);
            if (blockStatus.isBlocked || blockStatus.isBlockedBy) {
              set({ error: 'Cannot message this user' });
              return null;
            }
          }

          if (isLocalDevMode || !supabaseClient) {
            return 'conv-new';
          }

          const { data, error } = await supabaseClient
            .rpc('get_or_create_dm_conversation', { other_user: otherUserId });

          if (error) throw new Error(error.message);

          // Reload conversations to include the new one
          await get().loadConversations();

          return data as string;
        } catch (error) {
          console.error('[DM] Failed to start conversation:', error);
          set({ error: error instanceof Error ? error.message : 'Failed to start conversation' });
          return null;
        }
      },

      // ==================
      // Send Message
      // ==================

      sendMessage: async (content) => {
        const { activeConversationId, conversations } = get();
        if (!activeConversationId || !content.trim()) return false;

        // Find the conversation to get the other user
        const conversation = conversations.find(c => c.id === activeConversationId);
        if (conversation?.otherUser) {
          // Check if the other user is blocked
          const blockStore = useBlockStore.getState();
          if (blockStore.isInteractionBlocked(conversation.otherUser.id)) {
            set({ error: 'Cannot send messages to this user' }, false, 'sendMessage:blocked');
            return false;
          }
        }

        set({ isSending: true, error: null }, false, 'sendMessage:start');

        try {
          if (isLocalDevMode || !supabaseClient) {
            await new Promise(resolve => setTimeout(resolve, 200));
            const newMessage: DMMessage = {
              id: `msg-${Date.now()}`,
              conversationId: activeConversationId,
              senderId: 'local-user',
              content: content.trim(),
              readAt: null,
              metadata: {},
              createdAt: new Date().toISOString(),
              deletedAt: null,
            };
            set(state => ({
              messages: [...state.messages, newMessage],
              isSending: false,
            }), false, 'sendMessage:mock');
            return true;
          }

          const { data: { user } } = await supabaseClient.auth.getUser();
          if (!user) throw new Error('Not authenticated');

          const { data, error } = await supabaseClient
            .from('dm_messages')
            .insert({
              conversation_id: activeConversationId,
              sender_id: user.id,
              content: content.trim(),
            })
            .select(`
              *,
              sender:profiles!dm_messages_sender_id_fkey(id, username, display_name, avatar_url)
            `)
            .single();

          if (error) throw new Error(error.message);

          const newMessage: DMMessage = {
            id: data.id,
            conversationId: data.conversation_id,
            senderId: data.sender_id,
            content: data.content,
            readAt: data.read_at,
            metadata: data.metadata || {},
            createdAt: data.created_at,
            deletedAt: data.deleted_at,
            sender: data.sender ? {
              id: data.sender.id,
              username: data.sender.username,
              displayName: data.sender.display_name,
              avatarUrl: data.sender.avatar_url,
            } : undefined,
          };

          set(state => ({
            messages: [...state.messages, newMessage],
            isSending: false,
          }), false, 'sendMessage:success');

          return true;
        } catch (error) {
          console.error('[DM] Failed to send message:', error);
          set({
            error: error instanceof Error ? error.message : 'Failed to send message',
            isSending: false,
          }, false, 'sendMessage:error');
          return false;
        }
      },

      // ==================
      // Mark as Read
      // ==================

      markAsRead: async (conversationId) => {
        try {
          if (isLocalDevMode || !supabaseClient) {
            set(state => ({
              conversations: state.conversations.map(c =>
                c.id === conversationId ? { ...c, unreadCount: 0 } : c
              ),
              totalUnread: state.conversations.reduce(
                (sum, c) => sum + (c.id === conversationId ? 0 : c.unreadCount),
                0
              ),
            }), false, 'markAsRead:mock');
            return;
          }

          const { data: { user } } = await supabaseClient.auth.getUser();
          if (!user) return;

          // Mark all unread messages in this conversation as read
          await supabaseClient
            .from('dm_messages')
            .update({ read_at: new Date().toISOString() })
            .eq('conversation_id', conversationId)
            .neq('sender_id', user.id)
            .is('read_at', null);

          // Update local state
          set(state => ({
            conversations: state.conversations.map(c =>
              c.id === conversationId ? { ...c, unreadCount: 0 } : c
            ),
            totalUnread: state.conversations.reduce(
              (sum, c) => sum + (c.id === conversationId ? 0 : c.unreadCount),
              0
            ),
            messages: state.messages.map(m =>
              m.conversationId === conversationId && !m.readAt
                ? { ...m, readAt: new Date().toISOString() }
                : m
            ),
          }), false, 'markAsRead:success');

        } catch (error) {
          console.error('[DM] Failed to mark as read:', error);
        }
      },

      // ==================
      // Add Message (Realtime)
      // ==================

      addMessage: (message) => {
        set(state => {
          const { activeConversationId, messages, conversations } = state;

          // If message is for active conversation, add it
          if (message.conversationId === activeConversationId) {
            // Check if already exists
            if (messages.some(m => m.id === message.id)) {
              return state;
            }
            return {
              ...state,
              messages: [...messages, message],
            };
          }

          // Otherwise, increment unread count for that conversation
          return {
            ...state,
            conversations: conversations.map(c =>
              c.id === message.conversationId
                ? {
                    ...c,
                    unreadCount: c.unreadCount + 1,
                    lastMessageAt: message.createdAt,
                    lastMessagePreview: message.content.substring(0, 100),
                  }
                : c
            ),
            totalUnread: state.totalUnread + 1,
          };
        }, false, 'addMessage');
      },

      // ==================
      // Typing Indicator
      // ==================

      setTypingUser: (userId, isTyping) => {
        set(state => ({
          typingUsers: isTyping
            ? [...new Set([...state.typingUsers, userId])]
            : state.typingUsers.filter(id => id !== userId),
        }), false, 'setTypingUser');
      },

      // ==================
      // Delete Message
      // ==================

      deleteMessage: async (messageId) => {
        try {
          if (isLocalDevMode || !supabaseClient) {
            set(state => ({
              messages: state.messages.filter(m => m.id !== messageId),
            }), false, 'deleteMessage:mock');
            return true;
          }

          const { error } = await supabaseClient
            .from('dm_messages')
            .update({ deleted_at: new Date().toISOString() })
            .eq('id', messageId);

          if (error) throw new Error(error.message);

          set(state => ({
            messages: state.messages.filter(m => m.id !== messageId),
          }), false, 'deleteMessage:success');

          return true;
        } catch (error) {
          console.error('[DM] Failed to delete message:', error);
          return false;
        }
      },

      // ==================
      // Reset
      // ==================

      reset: () => {
        set(initialState, false, 'reset');
      },
    }),
    {
      name: 'DirectMessageStore',
      enabled: process.env.NODE_ENV === 'development',
    }
  )
);

// ============================================
// Selector Hooks
// ============================================

export const useConversations = () =>
  useDirectMessageStore((s) => s.conversations);

export const useActiveConversation = () => {
  const activeId = useDirectMessageStore((s) => s.activeConversationId);
  const conversations = useDirectMessageStore((s) => s.conversations);
  return conversations.find(c => c.id === activeId) || null;
};

export const useMessages = () =>
  useDirectMessageStore((s) => s.messages);

export const useTotalUnread = () =>
  useDirectMessageStore((s) => s.totalUnread);

export const useTypingUsers = () =>
  useDirectMessageStore((s) => s.typingUsers);

export const useIsSending = () =>
  useDirectMessageStore((s) => s.isSending);

export const useIsConversationBlocked = (conversationId: string) =>
  useDirectMessageStore((s) => {
    const conversation = s.conversations.find(c => c.id === conversationId);
    return conversation?.isBlocked || false;
  });

export const useCanSendMessage = () => {
  const activeConversation = useActiveConversation();
  return activeConversation ? !activeConversation.isBlocked : false;
};

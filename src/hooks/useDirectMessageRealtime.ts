/**
 * StickerNest v2 - Direct Message Realtime Hook
 * Subscribes to realtime DM updates via Supabase
 */

import { useEffect, useRef, useCallback } from 'react';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';
import { useDirectMessageStore, DMMessage } from '../state/useDirectMessageStore';
import type { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { eventBus } from '../services/eventBus';

// ============================================
// Types
// ============================================

export interface UseDirectMessageRealtimeOptions {
  /** User ID to subscribe for */
  userId: string | null;
  /** Called when a new message arrives */
  onNewMessage?: (message: DMMessage) => void;
  /** Called when a message is read */
  onMessageRead?: (messageId: string) => void;
  /** Enable/disable subscription */
  enabled?: boolean;
}

// ============================================
// Hook Implementation
// ============================================

export function useDirectMessageRealtime(options: UseDirectMessageRealtimeOptions): void {
  const {
    userId,
    onNewMessage,
    onMessageRead,
    enabled = true,
  } = options;

  const channelRef = useRef<RealtimeChannel | null>(null);
  const addMessage = useDirectMessageStore((s) => s.addMessage);
  const loadConversations = useDirectMessageStore((s) => s.loadConversations);

  // Handle new message from realtime
  const handleNewMessage = useCallback(
    async (payload: RealtimePostgresChangesPayload<{ [key: string]: unknown }>) => {
      if (payload.eventType !== 'INSERT') return;
      if (!supabaseClient) return;

      const record = payload.new as {
        id: string;
        conversation_id: string;
        sender_id: string;
        content: string;
        read_at: string | null;
        metadata: Record<string, unknown>;
        created_at: string;
        deleted_at: string | null;
      };

      // Don't process our own messages (they're already added optimistically)
      if (record.sender_id === userId) return;

      // Fetch sender info
      const { data: senderData } = await supabaseClient
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('id', record.sender_id)
        .single();

      const message: DMMessage = {
        id: record.id,
        conversationId: record.conversation_id,
        senderId: record.sender_id,
        content: record.content,
        readAt: record.read_at,
        metadata: record.metadata || {},
        createdAt: record.created_at,
        deletedAt: record.deleted_at,
        sender: senderData ? {
          id: senderData.id,
          username: senderData.username,
          displayName: senderData.display_name,
          avatarUrl: senderData.avatar_url,
        } : undefined,
      };

      // Add to store
      addMessage(message);

      // Emit to EventBus for widgets
      eventBus.emit('dm:new-message', {
        messageId: message.id,
        conversationId: message.conversationId,
        senderId: message.senderId,
        senderName: message.sender?.displayName || message.sender?.username || 'Unknown',
        preview: message.content.substring(0, 50),
        timestamp: message.createdAt,
      });

      // Call callback
      onNewMessage?.(message);
    },
    [userId, addMessage, onNewMessage]
  );

  // Handle message read update
  const handleMessageUpdate = useCallback(
    (payload: RealtimePostgresChangesPayload<{ [key: string]: unknown }>) => {
      if (payload.eventType !== 'UPDATE') return;

      const record = payload.new as {
        id: string;
        read_at: string | null;
      };

      if (record.read_at) {
        onMessageRead?.(record.id);
      }
    },
    [onMessageRead]
  );

  // Handle conversation updates (new conversation, last message update)
  const handleConversationUpdate = useCallback(() => {
    // Reload conversations to get updated last_message_at and preview
    loadConversations();
  }, [loadConversations]);

  // Setup subscription
  useEffect(() => {
    if (!enabled || !userId || isLocalDevMode || !supabaseClient) {
      return;
    }

    const timestamp = Date.now();

    // Subscribe to dm_messages table for this user's conversations
    // We need to filter by conversations the user is part of
    // This is handled by RLS policies - we'll receive only messages we can see

    const channel = supabaseClient
      .channel(`dm:${userId}:${timestamp}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'dm_messages',
        },
        handleNewMessage
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'dm_messages',
        },
        handleMessageUpdate
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'dm_conversations',
        },
        handleConversationUpdate
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('[DM Realtime] Subscribed to DM updates');
        } else if (status === 'CHANNEL_ERROR') {
          console.error('[DM Realtime] Channel error');
        }
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabaseClient.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [
    enabled,
    userId,
    handleNewMessage,
    handleMessageUpdate,
    handleConversationUpdate,
  ]);
}

// ============================================
// Convenience Hook - Subscribe to Current User's DMs
// ============================================

export function useMyDMUpdates(
  options: Omit<UseDirectMessageRealtimeOptions, 'userId'> = {}
): void {
  const [userId, setUserId] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (isLocalDevMode) {
      setUserId('local-user');
      return;
    }

    if (!supabaseClient) return;

    supabaseClient.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id || null);
    });

    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange(
      (event, session) => {
        setUserId(session?.user?.id || null);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useDirectMessageRealtime({
    ...options,
    userId,
  });
}

// Need React import for the convenience hook
import React from 'react';

// ============================================
// Typing Indicator Hook
// ============================================

export interface UseTypingIndicatorOptions {
  /** Conversation ID */
  conversationId: string | null;
  /** Current user ID */
  userId: string | null;
  /** Typing timeout in ms (default 3000) */
  timeout?: number;
}

export function useTypingIndicator(options: UseTypingIndicatorOptions) {
  const { conversationId, userId, timeout = 3000 } = options;
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const setTypingUser = useDirectMessageStore((s) => s.setTypingUser);

  // Send typing indicator
  const sendTypingIndicator = useCallback(() => {
    if (!conversationId || !userId || isLocalDevMode || !supabaseClient) return;

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Broadcast typing status
    channelRef.current?.send({
      type: 'broadcast',
      event: 'typing',
      payload: { userId, isTyping: true },
    });

    // Set timeout to clear typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'typing',
        payload: { userId, isTyping: false },
      });
    }, timeout);
  }, [conversationId, userId, timeout]);

  // Subscribe to typing indicators
  useEffect(() => {
    if (!conversationId || !userId || isLocalDevMode || !supabaseClient) {
      return;
    }

    const channel = supabaseClient
      .channel(`typing:${conversationId}`)
      .on('broadcast', { event: 'typing' }, (payload) => {
        const { userId: typingUserId, isTyping } = payload.payload as {
          userId: string;
          isTyping: boolean;
        };
        // Don't show our own typing indicator
        if (typingUserId !== userId) {
          setTypingUser(typingUserId, isTyping);
        }
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (channelRef.current) {
        supabaseClient.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [conversationId, userId, setTypingUser]);

  return { sendTypingIndicator };
}

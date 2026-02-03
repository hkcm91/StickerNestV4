/**
 * StickerNest v2 - Direct Message Panel Component
 * Chat UI with message bubbles, input, and typing indicators
 *
 * Supports two store modes:
 * - 'direct-message': Uses useDirectMessageStore (default, for DMs)
 * - 'chat-room': Uses useChatStore (for room-based chat)
 */

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  CSSProperties,
  KeyboardEvent,
} from 'react';
import {
  useDirectMessageStore,
  useMessages as useDMMessages,
  useActiveConversation,
  useTypingUsers as useDMTypingUsers,
  useIsSending as useDMIsSending,
  DMMessage,
} from '../../state/useDirectMessageStore';
import {
  useChatStore,
  useActiveRoom,
  useActiveRoomMessages,
  useActiveRoomTypingUsers,
  useChatLoading,
  useChatError,
  type ChatMessage,
} from '../../state/useChatStore';
import { useTypingIndicator } from '../../hooks/useDirectMessageRealtime';
import { useToast } from '../../shared-ui/SNToast';
import { usePresenceStore, formatLastSeen } from '../../state/usePresenceStore';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import { isLocalDevMode, supabaseClient } from '../../services/supabaseClient';

// ============================================
// Types
// ============================================

/** Store mode for the panel */
export type StoreMode = 'direct-message' | 'chat-room';

export interface DirectMessagePanelProps {
  /** Optional style overrides */
  style?: CSSProperties;
  /** Called when user wants to go back to conversation list */
  onBack?: () => void;
  /** Current user ID (for determining sent vs received) */
  currentUserId?: string;
  /**
   * Store mode to use
   * - 'direct-message': Uses useDirectMessageStore (default)
   * - 'chat-room': Uses useChatStore for room-based chat
   */
  storeMode?: StoreMode;
  /** Room ID when using chat-room mode */
  roomId?: string;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: '#16162a',
    borderRadius: '12px',
    overflow: 'hidden',
  },
  header: {
    padding: '16px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    backgroundColor: '#1a1a2e',
  },
  backButton: {
    background: 'none',
    border: 'none',
    color: 'rgba(255, 255, 255, 0.7)',
    cursor: 'pointer',
    padding: '8px',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'background-color 0.15s ease',
  },
  avatar: {
    width: '40px',
    height: '40px',
    borderRadius: '50%',
    backgroundColor: 'rgba(99, 102, 241, 0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#a5b4fc',
    fontSize: '16px',
    fontWeight: 600,
    flexShrink: 0,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: '50%',
    objectFit: 'cover',
  },
  headerInfo: {
    flex: 1,
  },
  headerName: {
    color: '#ffffff',
    fontSize: '15px',
    fontWeight: 600,
    margin: 0,
  },
  headerStatus: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '12px',
    margin: 0,
  },
  messagesContainer: {
    flex: 1,
    overflowY: 'auto',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  dateGroup: {
    textAlign: 'center',
    margin: '16px 0 8px',
  },
  dateDivider: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: '12px',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    padding: '4px 12px',
    borderRadius: '12px',
    display: 'inline-block',
  },
  messageRow: {
    display: 'flex',
    marginBottom: '2px',
  },
  messageRowSent: {
    justifyContent: 'flex-end',
  },
  messageRowReceived: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '70%',
    padding: '10px 14px',
    borderRadius: '18px',
    wordBreak: 'break-word',
  },
  messageBubbleSent: {
    backgroundColor: '#6366f1',
    color: '#ffffff',
    borderBottomRightRadius: '4px',
  },
  messageBubbleReceived: {
    backgroundColor: '#2a2a4a',
    color: '#ffffff',
    borderBottomLeftRadius: '4px',
  },
  messageContent: {
    fontSize: '14px',
    lineHeight: 1.4,
    margin: 0,
  },
  messageTime: {
    fontSize: '10px',
    opacity: 0.6,
    marginTop: '4px',
    textAlign: 'right',
  },
  messageTimeSent: {
    textAlign: 'right',
  },
  messageTimeReceived: {
    textAlign: 'left',
  },
  readReceipt: {
    fontSize: '10px',
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: '4px',
    textAlign: 'right',
  },
  typingIndicator: {
    padding: '8px 16px',
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: '13px',
    fontStyle: 'italic',
  },
  inputContainer: {
    padding: '12px 16px',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-end',
    backgroundColor: '#1a1a2e',
  },
  inputWrapper: {
    flex: 1,
    position: 'relative',
  },
  input: {
    width: '100%',
    backgroundColor: '#0f0f1a',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '20px',
    padding: '10px 16px',
    color: '#ffffff',
    fontSize: '14px',
    resize: 'none',
    fontFamily: 'inherit',
    maxHeight: '120px',
    outline: 'none',
    transition: 'border-color 0.15s ease',
  },
  inputFocused: {
    borderColor: 'rgba(99, 102, 241, 0.5)',
  },
  sendButton: {
    backgroundColor: '#6366f1',
    border: 'none',
    borderRadius: '50%',
    width: '40px',
    height: '40px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    transition: 'background-color 0.15s ease, transform 0.15s ease',
    flexShrink: 0,
  },
  sendButtonDisabled: {
    backgroundColor: 'rgba(99, 102, 241, 0.3)',
    cursor: 'not-allowed',
  },
  sendButtonHover: {
    backgroundColor: '#5457e5',
    transform: 'scale(1.05)',
  },
  emptyState: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'rgba(255, 255, 255, 0.5)',
    padding: '40px',
    textAlign: 'center',
  },
  emptyIcon: {
    fontSize: '64px',
    marginBottom: '16px',
    opacity: 0.5,
  },
  emptyText: {
    fontSize: '16px',
    marginBottom: '8px',
  },
  emptyHint: {
    fontSize: '13px',
    opacity: 0.7,
  },
  loadingContainer: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: {
    width: '32px',
    height: '32px',
    border: '3px solid rgba(99, 102, 241, 0.2)',
    borderTopColor: '#6366f1',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
};

// ============================================
// Unified Message Type for both stores
// ============================================

interface UnifiedMessage {
  id: string;
  senderId: string;
  content: string;
  createdAt: string;
  readAt?: string | null;
  isEdited?: boolean;
  isPending?: boolean;
  hasError?: boolean;
}

/** Convert DM message to unified format */
function toUnifiedMessage(msg: DMMessage): UnifiedMessage {
  return {
    id: msg.id,
    senderId: msg.senderId,
    content: msg.content,
    createdAt: msg.createdAt,
    readAt: msg.readAt,
  };
}

/** Convert chat message to unified format */
function chatToUnifiedMessage(msg: ChatMessage): UnifiedMessage {
  return {
    id: msg.id,
    senderId: msg.senderId,
    content: msg.content,
    createdAt: msg.createdAt,
    isEdited: msg.isEdited,
    isPending: msg.isPending,
    hasError: msg.hasError,
  };
}

// ============================================
// Component
// ============================================

export function DirectMessagePanel({
  style,
  onBack,
  currentUserId: propUserId,
  storeMode = 'direct-message',
  roomId,
}: DirectMessagePanelProps): React.ReactElement {
  // ==================
  // Direct Message Store (default mode)
  // ==================
  const dmConversation = useActiveConversation();
  const dmMessages = useDMMessages();
  const dmTypingUsers = useDMTypingUsers();
  const dmIsSending = useDMIsSending();
  const dmIsLoading = useDirectMessageStore((s) => s.isLoadingMessages);
  const dmSendMessage = useDirectMessageStore((s) => s.sendMessage);
  const dmError = useDirectMessageStore((s) => s.error);

  // ==================
  // Chat Room Store (chat-room mode)
  // ==================
  const chatRoom = useActiveRoom();
  const chatMessages = useActiveRoomMessages();
  const chatTypingUsers = useActiveRoomTypingUsers();
  const { isSending: chatIsSending, isLoadingMessages: chatIsLoading } = useChatLoading();
  const chatSendMessage = useChatStore((s) => s.sendMessage);
  const chatSetTyping = useChatStore((s) => s.setTyping);
  const chatError = useChatError();

  // ==================
  // Unified State Based on Store Mode
  // ==================
  const isUsingChatStore = storeMode === 'chat-room';

  // Conversation/Room info
  const activeEntity = isUsingChatStore ? chatRoom : dmConversation;
  const entityName = isUsingChatStore
    ? chatRoom?.name || chatRoom?.members[0]?.displayName || chatRoom?.members[0]?.username || 'Unknown'
    : dmConversation?.otherUser?.displayName || dmConversation?.otherUser?.username || 'Unknown User';
  const entityAvatarUrl = isUsingChatStore
    ? chatRoom?.avatarUrl || chatRoom?.members[0]?.avatarUrl
    : dmConversation?.otherUser?.avatarUrl;

  // Messages - convert to unified format
  const messages: UnifiedMessage[] = isUsingChatStore
    ? chatMessages.map(chatToUnifiedMessage)
    : dmMessages.map(toUnifiedMessage);

  // Other state
  const typingUsers = isUsingChatStore ? chatTypingUsers : dmTypingUsers;
  const isSending = isUsingChatStore ? chatIsSending : dmIsSending;
  const isLoading = isUsingChatStore ? chatIsLoading : dmIsLoading;
  const error = isUsingChatStore ? chatError : dmError;

  // Presence tracking for online status
  const isUserOnline = usePresenceStore((s) => s.isUserOnline);
  const getUserLastSeen = usePresenceStore((s) => s.getUserLastSeen);

  // Get other user's ID for presence check
  const otherUserId = isUsingChatStore
    ? chatRoom?.members[0]?.userId
    : dmConversation?.otherUser?.id;

  // Check online status
  const isOtherUserOnline = otherUserId ? isUserOnline(otherUserId) : false;
  const lastSeenTimestamp = otherUserId ? getUserLastSeen(otherUserId) : undefined;

  const toast = useToast();

  const [inputValue, setInputValue] = useState('');
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [isHoveringSend, setIsHoveringSend] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(propUserId || null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Get current user ID
  useEffect(() => {
    if (propUserId) {
      setCurrentUserId(propUserId);
      return;
    }

    if (isLocalDevMode) {
      setCurrentUserId('local-user');
      return;
    }

    if (!supabaseClient) return;

    supabaseClient.auth.getUser().then(({ data: { user } }) => {
      setCurrentUserId(user?.id || null);
    });
  }, [propUserId]);

  // Typing indicator for DM mode
  const { sendTypingIndicator: sendDMTypingIndicator } = useTypingIndicator({
    conversationId: !isUsingChatStore ? dmConversation?.id || null : null,
    userId: currentUserId,
  });

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Handle input change with typing indicator
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputValue(e.target.value);
    if (isUsingChatStore && roomId) {
      chatSetTyping(roomId, true);
    } else {
      sendDMTypingIndicator();
    }
  };

  // Show toast when error occurs
  useEffect(() => {
    if (error) {
      toast.error(error, { title: 'Message Failed' });
    }
  }, [error, toast]);

  // Handle send message
  const handleSend = useCallback(async () => {
    if (!inputValue.trim() || isSending) return;

    let success = false;

    if (isUsingChatStore && roomId) {
      const result = await chatSendMessage(roomId, inputValue.trim());
      success = result !== null;
    } else {
      success = await dmSendMessage(inputValue.trim());
    }

    if (success) {
      setInputValue('');
      inputRef.current?.focus();
      // Clear typing indicator
      if (isUsingChatStore && roomId) {
        chatSetTyping(roomId, false);
      }
    } else {
      // Error will be shown via the error effect above
      console.warn('[DirectMessagePanel] Message send failed');
    }
  }, [inputValue, isSending, isUsingChatStore, roomId, chatSendMessage, dmSendMessage, chatSetTyping]);

  // Handle key press
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Format message time
  const formatMessageTime = (dateStr: string): string => {
    try {
      return format(new Date(dateStr), 'h:mm a');
    } catch {
      return '';
    }
  };

  // Format date for divider
  const formatDateDivider = (dateStr: string): string => {
    try {
      const date = new Date(dateStr);
      if (isToday(date)) return 'Today';
      if (isYesterday(date)) return 'Yesterday';
      return format(date, 'MMMM d, yyyy');
    } catch {
      return '';
    }
  };

  // Check if we should show date divider
  const shouldShowDateDivider = (msg: UnifiedMessage, index: number): boolean => {
    if (index === 0) return true;
    const prevMsg = messages[index - 1];
    return !isSameDay(new Date(msg.createdAt), new Date(prevMsg.createdAt));
  };

  // Get initials for avatar
  const getInitials = (): string => {
    return entityName.charAt(0).toUpperCase();
  };

  // No conversation/room selected
  if (!activeEntity) {
    return (
      <div style={{ ...styles.container, ...style }}>
        <div style={styles.emptyState}>
          <div style={styles.emptyIcon}>💬</div>
          <p style={styles.emptyText}>Select a conversation</p>
          <p style={styles.emptyHint}>Choose a conversation from the list to start chatting</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...styles.container, ...style }}>
      {/* Header */}
      <div style={styles.header}>
        {onBack && (
          <button
            style={styles.backButton}
            onClick={onBack}
            aria-label="Back to conversations"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
        )}
        <div style={styles.avatar}>
          {entityAvatarUrl ? (
            <img
              src={entityAvatarUrl}
              alt=""
              style={styles.avatarImage as CSSProperties}
            />
          ) : (
            getInitials()
          )}
        </div>
        <div style={styles.headerInfo}>
          <h3 style={styles.headerName}>
            {entityName}
          </h3>
          <p style={styles.headerStatus}>
            {typingUsers.length > 0
              ? 'Typing...'
              : isOtherUserOnline
                ? 'Online'
                : lastSeenTimestamp
                  ? `Last seen ${formatLastSeen(lastSeenTimestamp)}`
                  : 'Offline'}
          </p>
        </div>
      </div>

      {/* Messages */}
      <div style={styles.messagesContainer}>
        {isLoading ? (
          <div style={styles.loadingContainer}>
            <div style={styles.spinner} />
          </div>
        ) : messages.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>👋</div>
            <p style={styles.emptyText}>Start the conversation</p>
            <p style={styles.emptyHint}>Say hello to {entityName}!</p>
          </div>
        ) : (
          <>
            {messages.map((msg, index) => {
              const isSent = msg.senderId === currentUserId;
              const showDateDivider = shouldShowDateDivider(msg, index);
              const isPending = msg.isPending;
              const hasError = msg.hasError;

              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider && (
                    <div style={styles.dateGroup}>
                      <span style={styles.dateDivider}>
                        {formatDateDivider(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  <div
                    style={{
                      ...styles.messageRow,
                      ...(isSent ? styles.messageRowSent : styles.messageRowReceived),
                    }}
                  >
                    <div
                      style={{
                        ...styles.messageBubble,
                        ...(isSent ? styles.messageBubbleSent : styles.messageBubbleReceived),
                        ...(isPending ? { opacity: 0.7 } : {}),
                        ...(hasError ? { backgroundColor: '#ef4444' } : {}),
                      }}
                    >
                      <p style={styles.messageContent}>{msg.content}</p>
                      <div
                        style={{
                          ...styles.messageTime,
                          ...(isSent ? styles.messageTimeSent : styles.messageTimeReceived),
                        }}
                      >
                        {isPending ? 'Sending...' : formatMessageTime(msg.createdAt)}
                        {hasError && ' • Failed'}
                        {isSent && !isPending && !hasError && msg.readAt && ' • Read'}
                        {msg.isEdited && ' • Edited'}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <div style={styles.typingIndicator}>
          {entityName} is typing...
        </div>
      )}

      {/* Input */}
      <div style={styles.inputContainer}>
        <div style={styles.inputWrapper}>
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsInputFocused(true)}
            onBlur={() => setIsInputFocused(false)}
            placeholder="Type a message..."
            rows={1}
            style={{
              ...styles.input,
              ...(isInputFocused ? styles.inputFocused : {}),
            }}
            disabled={isSending}
            aria-label="Message input"
          />
        </div>
        <button
          onClick={handleSend}
          disabled={!inputValue.trim() || isSending}
          onMouseEnter={() => setIsHoveringSend(true)}
          onMouseLeave={() => setIsHoveringSend(false)}
          style={{
            ...styles.sendButton,
            ...(!inputValue.trim() || isSending ? styles.sendButtonDisabled : {}),
            ...(isHoveringSend && inputValue.trim() && !isSending ? styles.sendButtonHover : {}),
          }}
          aria-label="Send message"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
          </svg>
        </button>
      </div>

      {/* Spinner animation */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default DirectMessagePanel;

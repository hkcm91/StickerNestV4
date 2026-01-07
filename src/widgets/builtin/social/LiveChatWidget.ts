/**
 * StickerNest v2 - LiveChatWidget
 * ================================
 *
 * Real-time chat widget for canvas collaboration.
 * Enables live messaging between users viewing the same canvas.
 *
 * ## Features
 *
 * - Real-time message delivery via WebSocket
 * - Message history with pagination
 * - Typing indicators
 * - User presence awareness
 * - Emoji reactions on messages
 * - Reply threading
 * - Message timestamps with relative time
 *
 * ## Architecture
 *
 * ```
 * ┌─────────────────────────────────────────────────────────┐
 * │                    LiveChatWidget                        │
 * ├─────────────────────────────────────────────────────────┤
 * │  ┌─────────────────────────────────────────────────┐    │
 * │  │              Message List                        │    │
 * │  │  ┌────────────────────────────────────────────┐ │    │
 * │  │  │ 👤 Alice                          2m ago   │ │    │
 * │  │  │ Hey, check out this widget!               │ │    │
 * │  │  │                              😊 👍 💡 ↩️  │ │    │
 * │  │  └────────────────────────────────────────────┘ │    │
 * │  │  ┌────────────────────────────────────────────┐ │    │
 * │  │  │ 👤 Bob (You)                      Just now │ │    │
 * │  │  │ Nice! I love the animation.               │ │    │
 * │  │  └────────────────────────────────────────────┘ │    │
 * │  └─────────────────────────────────────────────────┘    │
 * │  ┌─────────────────────────────────────────────────┐    │
 * │  │  Alice is typing...                             │    │
 * │  └─────────────────────────────────────────────────┘    │
 * │  ┌─────────────────────────────────────────────────┐    │
 * │  │ [Message input...]                    [Send ➤] │    │
 * │  └─────────────────────────────────────────────────┘    │
 * └─────────────────────────────────────────────────────────┘
 * ```
 *
 * ## Pipeline I/O
 *
 * **Inputs:**
 * - canvasId: Canvas to chat in
 * - maxMessages: Max messages to show (default: 50)
 * - showTypingIndicator: Show who's typing
 *
 * **Outputs:**
 * - messageSent: When user sends a message
 * - userClicked: When user avatar/name is clicked
 * - reactionAdded: When reaction is added to message
 *
 * ## Events (Broadcast)
 *
 * Listens for:
 * - social:chat-message-new: New message received
 * - social:chat-typing: Typing indicator update
 * - social:presence-update: User join/leave
 *
 * @see ChatService - For WebSocket messaging
 * @see PresenceWidget - For canvas presence
 *
 * @author StickerNest Team
 * @since v2.0.0
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { LiveChatWidgetStyles } from './LiveChatWidgetStyles';
import { LiveChatWidgetScript } from './LiveChatWidgetScript';

// ============================================================================
// MANIFEST
// ============================================================================

export const LiveChatWidgetManifest: WidgetManifest = {
  id: 'stickernest.live-chat',
  name: 'Live Chat',
  version: '1.0.0',
  description: 'Real-time chat for canvas collaboration',
  author: 'StickerNest',
  category: 'social',
  tags: ['chat', 'messaging', 'real-time', 'collaboration', 'social'],

  // Default size for chat widget
  defaultSize: {
    width: 320,
    height: 480
  },

  minSize: {
    width: 280,
    height: 300
  },

  // Pipeline inputs
  inputs: [
    {
      name: 'canvasId',
      type: 'string',
      description: 'Canvas ID to join chat for'
    },
    {
      name: 'maxMessages',
      type: 'number',
      description: 'Maximum messages to display (default: 50)'
    },
    {
      name: 'showTypingIndicator',
      type: 'boolean',
      description: 'Show typing indicators (default: true)'
    }
  ],

  // Pipeline outputs
  outputs: [
    {
      name: 'messageSent',
      type: 'object',
      description: 'Emitted when a message is sent { messageId, content, timestamp }'
    },
    {
      name: 'userClicked',
      type: 'string',
      description: 'Emitted when a user avatar/name is clicked (userId)'
    },
    {
      name: 'reactionAdded',
      type: 'object',
      description: 'Emitted when reaction added { messageId, reaction, userId }'
    }
  ],

  permissions: ['network', 'storage']
};

// ============================================================================
// HTML TEMPLATE STRUCTURE
// ============================================================================

const LiveChatWidgetHTMLStructure = `
  <div class="chat-container">
    <!-- Header -->
    <header class="chat-header">
      <div class="chat-title">
        <h1>💬 Canvas Chat</h1>
      </div>
      <div class="online-count">
        <span class="online-dot"></span>
        <span id="online-count">0 online</span>
      </div>
    </header>

    <!-- Message List -->
    <div class="message-list" id="message-list">
      <div class="empty-state" id="empty-state">
        <div class="empty-icon">💬</div>
        <div class="empty-text">No messages yet.<br>Start the conversation!</div>
      </div>
    </div>

    <!-- Typing Indicator -->
    <div class="typing-indicator" id="typing-indicator">
      <span id="typing-users">Someone</span> is typing
      <span class="typing-dots">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
      </span>
    </div>

    <!-- Input Area -->
    <div class="input-area">
      <div class="input-wrapper">
        <textarea
          class="message-input"
          id="message-input"
          placeholder="Type a message..."
          rows="1"
        ></textarea>
      </div>
      <button class="send-btn" id="send-btn" disabled>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
        </svg>
      </button>
    </div>
  </div>
`;

// ============================================================================
// COMPOSED HTML TEMPLATE
// ============================================================================

export const LiveChatWidgetHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Live Chat</title>
  <style>
${LiveChatWidgetStyles}
  </style>
</head>
<body>
${LiveChatWidgetHTMLStructure}
  <script>
${LiveChatWidgetScript}
  </script>
</body>
</html>
`;

// ============================================================================
// WIDGET EXPORT
// ============================================================================

/**
 * LiveChatWidget - Real-time chat for canvas collaboration
 *
 * Features:
 * - Real-time message delivery
 * - Typing indicators
 * - Emoji reactions
 * - Reply threading
 * - User presence awareness
 *
 * @example Pipeline connection:
 * PresenceWidget.userClicked -> LiveChatWidget.canvasId
 */
export const LiveChatWidget: BuiltinWidget = {
  manifest: LiveChatWidgetManifest,
  html: LiveChatWidgetHTML
};

export default LiveChatWidget;

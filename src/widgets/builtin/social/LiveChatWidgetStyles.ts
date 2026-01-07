/**
 * LiveChatWidget - CSS Styles
 * Extracted for modularity. Contains all CSS custom properties and styles.
 */

export const LiveChatWidgetStyles = `
    /* ========================================
     * CSS Custom Properties (StickerNest Theme)
     * ======================================== */
    :root {
      /* Surface colors - use CSS vars from host when available */
      --chat-bg: var(--sn-surface-1, #1a1a2e);
      --chat-surface: var(--sn-surface-2, #16213e);
      --chat-surface-hover: var(--sn-surface-3, #1f3460);
      --chat-border: var(--sn-border, #2a2a4a);

      /* Text colors */
      --chat-text: var(--sn-text-primary, #e8e8e8);
      --chat-text-secondary: var(--sn-text-secondary, #a0a0a0);
      --chat-text-muted: var(--sn-text-muted, #666);

      /* Accent colors */
      --chat-accent: var(--sn-accent, #6c5ce7);
      --chat-accent-hover: var(--sn-accent-hover, #7d6ef0);
      --chat-own-message: var(--sn-accent-subtle, #4834d4);

      /* Status colors */
      --chat-online: var(--sn-success, #00d26a);
      --chat-typing: var(--sn-info, #4dabf7);

      /* Spacing */
      --chat-spacing-xs: 4px;
      --chat-spacing-sm: 8px;
      --chat-spacing-md: 12px;
      --chat-spacing-lg: 16px;

      /* Border radius */
      --chat-radius-sm: 4px;
      --chat-radius-md: 8px;
      --chat-radius-lg: 16px;
      --chat-radius-full: 9999px;

      /* Typography */
      --chat-font: var(--sn-font-family, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
      --chat-font-size: 14px;
      --chat-font-size-sm: 12px;
      --chat-font-size-xs: 10px;

      /* Shadows */
      --chat-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
    }

    /* ========================================
     * Base Styles
     * ======================================== */
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    html, body {
      height: 100%;
      overflow: hidden;
    }

    body {
      font-family: var(--chat-font);
      font-size: var(--chat-font-size);
      color: var(--chat-text);
      background: var(--chat-bg);
      display: flex;
      flex-direction: column;
    }

    /* ========================================
     * Chat Container
     * ======================================== */
    .chat-container {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
    }

    /* ========================================
     * Header
     * ======================================== */
    .chat-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: var(--chat-spacing-md);
      background: var(--chat-surface);
      border-bottom: 1px solid var(--chat-border);
      flex-shrink: 0;
    }

    .chat-title {
      display: flex;
      align-items: center;
      gap: var(--chat-spacing-sm);
    }

    .chat-title h1 {
      font-size: var(--chat-font-size);
      font-weight: 600;
    }

    .online-count {
      display: flex;
      align-items: center;
      gap: var(--chat-spacing-xs);
      font-size: var(--chat-font-size-sm);
      color: var(--chat-text-secondary);
    }

    .online-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--chat-online);
    }

    /* ========================================
     * Message List
     * ======================================== */
    .message-list {
      flex: 1;
      overflow-y: auto;
      padding: var(--chat-spacing-md);
      display: flex;
      flex-direction: column;
      gap: var(--chat-spacing-md);
    }

    .message-list::-webkit-scrollbar {
      width: 6px;
    }

    .message-list::-webkit-scrollbar-track {
      background: transparent;
    }

    .message-list::-webkit-scrollbar-thumb {
      background: var(--chat-border);
      border-radius: var(--chat-radius-full);
    }

    /* ========================================
     * Message Item
     * ======================================== */
    .message {
      display: flex;
      gap: var(--chat-spacing-sm);
      animation: messageIn 0.2s ease-out;
    }

    @keyframes messageIn {
      from {
        opacity: 0;
        transform: translateY(10px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .message.own {
      flex-direction: row-reverse;
    }

    .message-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
      cursor: pointer;
      transition: transform 0.15s ease;
    }

    .message-avatar:hover {
      transform: scale(1.1);
    }

    .avatar-placeholder {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--chat-accent);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-weight: 600;
      font-size: var(--chat-font-size-sm);
      flex-shrink: 0;
      cursor: pointer;
    }

    .message-content {
      display: flex;
      flex-direction: column;
      gap: var(--chat-spacing-xs);
      max-width: 75%;
    }

    .message.own .message-content {
      align-items: flex-end;
    }

    .message-header {
      display: flex;
      align-items: center;
      gap: var(--chat-spacing-sm);
    }

    .message.own .message-header {
      flex-direction: row-reverse;
    }

    .message-author {
      font-weight: 600;
      font-size: var(--chat-font-size-sm);
      cursor: pointer;
    }

    .message-author:hover {
      color: var(--chat-accent);
    }

    .message-time {
      font-size: var(--chat-font-size-xs);
      color: var(--chat-text-muted);
    }

    .message-bubble {
      background: var(--chat-surface);
      padding: var(--chat-spacing-sm) var(--chat-spacing-md);
      border-radius: var(--chat-radius-lg);
      border-top-left-radius: var(--chat-radius-sm);
      line-height: 1.4;
      word-wrap: break-word;
    }

    .message.own .message-bubble {
      background: var(--chat-own-message);
      border-top-left-radius: var(--chat-radius-lg);
      border-top-right-radius: var(--chat-radius-sm);
    }

    /* Reply thread indicator */
    .message-reply-indicator {
      display: flex;
      align-items: center;
      gap: var(--chat-spacing-xs);
      font-size: var(--chat-font-size-xs);
      color: var(--chat-text-muted);
      margin-bottom: var(--chat-spacing-xs);
      cursor: pointer;
    }

    .message-reply-indicator:hover {
      color: var(--chat-accent);
    }

    /* ========================================
     * Message Reactions
     * ======================================== */
    .message-reactions {
      display: flex;
      gap: var(--chat-spacing-xs);
      flex-wrap: wrap;
      margin-top: var(--chat-spacing-xs);
    }

    .reaction {
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 2px 6px;
      background: var(--chat-surface);
      border: 1px solid var(--chat-border);
      border-radius: var(--chat-radius-full);
      font-size: var(--chat-font-size-xs);
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .reaction:hover {
      background: var(--chat-surface-hover);
      border-color: var(--chat-accent);
    }

    .reaction.own {
      background: var(--chat-accent);
      border-color: var(--chat-accent);
      color: white;
    }

    .reaction-count {
      font-weight: 500;
    }

    /* ========================================
     * Message Actions (on hover)
     * ======================================== */
    .message-actions {
      display: none;
      position: absolute;
      top: -8px;
      right: 0;
      background: var(--chat-surface);
      border: 1px solid var(--chat-border);
      border-radius: var(--chat-radius-md);
      padding: 2px;
      gap: 2px;
      box-shadow: var(--chat-shadow);
    }

    .message-wrapper {
      position: relative;
    }

    .message-wrapper:hover .message-actions {
      display: flex;
    }

    .action-btn {
      background: none;
      border: none;
      padding: 4px 6px;
      cursor: pointer;
      border-radius: var(--chat-radius-sm);
      font-size: var(--chat-font-size-sm);
      transition: background 0.15s ease;
    }

    .action-btn:hover {
      background: var(--chat-surface-hover);
    }

    /* ========================================
     * Typing Indicator
     * ======================================== */
    .typing-indicator {
      display: none;
      padding: var(--chat-spacing-sm) var(--chat-spacing-md);
      font-size: var(--chat-font-size-sm);
      color: var(--chat-typing);
      animation: pulse 1.5s infinite;
    }

    .typing-indicator.visible {
      display: block;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.6; }
    }

    .typing-dots {
      display: inline-flex;
      gap: 2px;
      margin-left: 4px;
    }

    .typing-dot {
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--chat-typing);
      animation: typingBounce 1.4s infinite;
    }

    .typing-dot:nth-child(2) { animation-delay: 0.2s; }
    .typing-dot:nth-child(3) { animation-delay: 0.4s; }

    @keyframes typingBounce {
      0%, 60%, 100% { transform: translateY(0); }
      30% { transform: translateY(-4px); }
    }

    /* ========================================
     * Input Area
     * ======================================== */
    .input-area {
      display: flex;
      align-items: flex-end;
      gap: var(--chat-spacing-sm);
      padding: var(--chat-spacing-md);
      background: var(--chat-surface);
      border-top: 1px solid var(--chat-border);
      flex-shrink: 0;
    }

    .input-wrapper {
      flex: 1;
      position: relative;
    }

    .message-input {
      width: 100%;
      min-height: 40px;
      max-height: 120px;
      padding: var(--chat-spacing-sm) var(--chat-spacing-md);
      background: var(--chat-bg);
      border: 1px solid var(--chat-border);
      border-radius: var(--chat-radius-lg);
      color: var(--chat-text);
      font-family: var(--chat-font);
      font-size: var(--chat-font-size);
      resize: none;
      outline: none;
      transition: border-color 0.15s ease;
    }

    .message-input:focus {
      border-color: var(--chat-accent);
    }

    .message-input::placeholder {
      color: var(--chat-text-muted);
    }

    .send-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--chat-accent);
      border: none;
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s ease;
      flex-shrink: 0;
    }

    .send-btn:hover {
      background: var(--chat-accent-hover);
      transform: scale(1.05);
    }

    .send-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
      transform: none;
    }

    .send-btn svg {
      width: 18px;
      height: 18px;
    }

    /* ========================================
     * Empty State
     * ======================================== */
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      padding: var(--chat-spacing-lg);
      text-align: center;
      color: var(--chat-text-secondary);
    }

    .empty-icon {
      font-size: 48px;
      margin-bottom: var(--chat-spacing-md);
      opacity: 0.5;
    }

    .empty-text {
      font-size: var(--chat-font-size);
    }

    /* ========================================
     * Reaction Picker
     * ======================================== */
    .reaction-picker {
      display: none;
      position: absolute;
      bottom: 100%;
      left: 0;
      background: var(--chat-surface);
      border: 1px solid var(--chat-border);
      border-radius: var(--chat-radius-md);
      padding: var(--chat-spacing-sm);
      gap: var(--chat-spacing-xs);
      box-shadow: var(--chat-shadow);
      z-index: 100;
    }

    .reaction-picker.visible {
      display: flex;
    }

    .reaction-option {
      padding: 4px 8px;
      cursor: pointer;
      border-radius: var(--chat-radius-sm);
      transition: background 0.15s ease;
    }

    .reaction-option:hover {
      background: var(--chat-surface-hover);
    }

    /* ========================================
     * Loading State
     * ======================================== */
    .loading {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: var(--chat-spacing-lg);
    }

    .spinner {
      width: 24px;
      height: 24px;
      border: 2px solid var(--chat-border);
      border-top-color: var(--chat-accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* ========================================
     * Date Separator
     * ======================================== */
    .date-separator {
      display: flex;
      align-items: center;
      gap: var(--chat-spacing-md);
      margin: var(--chat-spacing-md) 0;
    }

    .date-separator::before,
    .date-separator::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--chat-border);
    }

    .date-separator span {
      font-size: var(--chat-font-size-xs);
      color: var(--chat-text-muted);
      white-space: nowrap;
    }
`;

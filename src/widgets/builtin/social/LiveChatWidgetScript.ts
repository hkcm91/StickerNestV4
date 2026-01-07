/**
 * LiveChatWidget - Client Script
 * Extracted for modularity. Contains all client-side JavaScript.
 */

export const LiveChatWidgetScript = `
    /**
     * LiveChatWidget Client Script
     * ============================
     *
     * Handles real-time messaging, typing indicators, and reactions.
     * Communicates with host via postMessage (WidgetAPI Protocol v3.0).
     */

    // ========================================
    // State
    // ========================================
    const state = {
      canvasId: null,
      maxMessages: 50,
      showTypingIndicator: true,
      messages: [],
      currentUserId: null,
      currentUserName: 'Anonymous',
      onlineUsers: new Map(),
      typingUsers: new Map(),
      replyingTo: null,
      isLoading: false
    };

    // Quick reactions
    const REACTIONS = ['😊', '👍', '❤️', '😂', '😮', '🎉'];

    // ========================================
    // DOM Elements
    // ========================================
    const elements = {
      messageList: document.getElementById('message-list'),
      emptyState: document.getElementById('empty-state'),
      typingIndicator: document.getElementById('typing-indicator'),
      typingUsers: document.getElementById('typing-users'),
      messageInput: document.getElementById('message-input'),
      sendBtn: document.getElementById('send-btn'),
      onlineCount: document.getElementById('online-count')
    };

    // ========================================
    // WidgetAPI Communication (Protocol v3.0)
    // ========================================

    /**
     * Send message to host application
     */
    function sendToHost(type, payload) {
      payload = payload || {};
      window.parent.postMessage({
        type: type,
        source: 'widget',
        widgetId: 'stickernest.live-chat',
        payload: payload
      }, '*');
    }

    /**
     * Emit output event for pipeline connections
     */
    function emitOutput(name, value) {
      sendToHost('widget:output', { name: name, value: value });
    }

    /**
     * Initialize widget - request current user info
     */
    function initWidget() {
      sendToHost('widget:ready');
      sendToHost('widget:request-user');
      sendToHost('widget:subscribe-events', {
        events: [
          'social:chat-message-new',
          'social:chat-message-deleted',
          'social:chat-typing',
          'social:presence-update',
          'presence:user-joined',
          'presence:user-left'
        ]
      });
    }

    // ========================================
    // Message Handling
    // ========================================

    /**
     * Format relative time
     */
    function formatRelativeTime(timestamp) {
      var now = Date.now();
      var diff = now - new Date(timestamp).getTime();
      var seconds = Math.floor(diff / 1000);
      var minutes = Math.floor(seconds / 60);
      var hours = Math.floor(minutes / 60);
      var days = Math.floor(hours / 24);

      if (seconds < 60) return 'Just now';
      if (minutes < 60) return minutes + 'm ago';
      if (hours < 24) return hours + 'h ago';
      if (days < 7) return days + 'd ago';

      return new Date(timestamp).toLocaleDateString();
    }

    /**
     * Get initials from name
     */
    function getInitials(name) {
      return name
        .split(' ')
        .map(function(w) { return w[0]; })
        .join('')
        .substring(0, 2)
        .toUpperCase();
    }

    /**
     * Escape HTML to prevent XSS
     */
    function escapeHtml(text) {
      var div = document.createElement('div');
      div.textContent = text;
      return div.innerHTML;
    }

    /**
     * Render a single message
     */
    function renderMessage(message) {
      var isOwn = message.userId === state.currentUserId;
      var wrapper = document.createElement('div');
      wrapper.className = 'message-wrapper';
      wrapper.dataset.messageId = message.id;

      var messageDiv = document.createElement('div');
      messageDiv.className = 'message' + (isOwn ? ' own' : '');

      // Avatar
      var avatarHtml = message.userAvatar
        ? '<img class="message-avatar" src="' + message.userAvatar + '" alt="' + message.userName + '" data-user-id="' + message.userId + '">'
        : '<div class="avatar-placeholder" data-user-id="' + message.userId + '">' + getInitials(message.userName) + '</div>';

      // Reply indicator
      var replyHtml = '';
      if (message.replyTo) {
        replyHtml = '<div class="message-reply-indicator">↩️ Reply to ' + (message.replyToName || 'a message') + '</div>';
      }

      // Reactions
      var reactionsHtml = '';
      if (message.reactions && Object.keys(message.reactions).length > 0) {
        reactionsHtml = '<div class="message-reactions">';
        for (var emoji in message.reactions) {
          var users = message.reactions[emoji];
          var isOwnReaction = users.indexOf(state.currentUserId) !== -1;
          reactionsHtml += '<span class="reaction' + (isOwnReaction ? ' own' : '') + '" data-emoji="' + emoji + '">';
          reactionsHtml += emoji + ' <span class="reaction-count">' + users.length + '</span>';
          reactionsHtml += '</span>';
        }
        reactionsHtml += '</div>';
      }

      messageDiv.innerHTML =
        avatarHtml +
        '<div class="message-content">' +
          replyHtml +
          '<div class="message-header">' +
            '<span class="message-author" data-user-id="' + message.userId + '">' + message.userName + '</span>' +
            '<span class="message-time">' + formatRelativeTime(message.timestamp) + '</span>' +
          '</div>' +
          '<div class="message-bubble">' + escapeHtml(message.content) + '</div>' +
          reactionsHtml +
        '</div>';

      // Actions (show on hover)
      var actionsDiv = document.createElement('div');
      actionsDiv.className = 'message-actions';
      actionsDiv.innerHTML =
        '<button class="action-btn" data-action="react" title="React">😊</button>' +
        '<button class="action-btn" data-action="reply" title="Reply">↩️</button>';

      wrapper.appendChild(messageDiv);
      wrapper.appendChild(actionsDiv);

      return wrapper;
    }

    /**
     * Format date separator text
     */
    function formatDateSeparator(timestamp) {
      var date = new Date(timestamp);
      var today = new Date();
      var yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      if (date.toDateString() === today.toDateString()) {
        return 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        return 'Yesterday';
      } else {
        return date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
      }
    }

    /**
     * Render all messages
     */
    function renderMessages() {
      // Clear existing messages (except empty state)
      var children = Array.from(elements.messageList.children);
      children.forEach(function(child) {
        if (child.id !== 'empty-state') {
          child.remove();
        }
      });

      // Show/hide empty state
      elements.emptyState.style.display = state.messages.length === 0 ? 'flex' : 'none';

      // Group messages by date
      var lastDate = null;

      state.messages.forEach(function(message) {
        var messageDate = new Date(message.timestamp).toDateString();

        // Add date separator if new day
        if (messageDate !== lastDate) {
          lastDate = messageDate;
          var separator = document.createElement('div');
          separator.className = 'date-separator';
          separator.innerHTML = '<span>' + formatDateSeparator(message.timestamp) + '</span>';
          elements.messageList.appendChild(separator);
        }

        var messageEl = renderMessage(message);
        elements.messageList.appendChild(messageEl);
      });

      // Scroll to bottom
      scrollToBottom();
    }

    /**
     * Add a new message to the list
     */
    function addMessage(message) {
      // Check for duplicates
      if (state.messages.some(function(m) { return m.id === message.id; })) {
        return;
      }

      state.messages.push(message);

      // Limit messages
      if (state.messages.length > state.maxMessages) {
        state.messages = state.messages.slice(-state.maxMessages);
      }

      // Persist messages to widget state store
      var API = window.WidgetAPI;
      if (API && API.setState) {
        API.setState({ messages: state.messages });
      }

      renderMessages();
    }

    /**
     * Scroll message list to bottom
     */
    function scrollToBottom() {
      elements.messageList.scrollTop = elements.messageList.scrollHeight;
    }

    // ========================================
    // Typing Indicator
    // ========================================

    var typingTimeout = null;

    /**
     * Update typing indicator display
     */
    function updateTypingIndicator() {
      var typingUserNames = Array.from(state.typingUsers.values())
        .filter(function(u) { return u.id !== state.currentUserId; });

      if (typingUserNames.length === 0 || !state.showTypingIndicator) {
        elements.typingIndicator.classList.remove('visible');
        return;
      }

      elements.typingIndicator.classList.add('visible');

      if (typingUserNames.length === 1) {
        elements.typingUsers.textContent = typingUserNames[0].name;
      } else if (typingUserNames.length === 2) {
        elements.typingUsers.textContent = typingUserNames[0].name + ' and ' + typingUserNames[1].name;
      } else {
        elements.typingUsers.textContent = typingUserNames.length + ' people';
      }
    }

    /**
     * Send typing indicator
     */
    function sendTypingIndicator() {
      sendToHost('widget:broadcast', {
        event: 'social:chat-typing',
        payload: {
          canvasId: state.canvasId,
          userId: state.currentUserId,
          userName: state.currentUserName,
          isTyping: true
        }
      });

      // Clear after 3 seconds
      if (typingTimeout) clearTimeout(typingTimeout);
      typingTimeout = setTimeout(function() {
        sendToHost('widget:broadcast', {
          event: 'social:chat-typing',
          payload: {
            canvasId: state.canvasId,
            userId: state.currentUserId,
            userName: state.currentUserName,
            isTyping: false
          }
        });
      }, 3000);
    }

    // ========================================
    // Online Users
    // ========================================

    /**
     * Update online count display
     */
    function updateOnlineCount() {
      var count = state.onlineUsers.size;
      elements.onlineCount.textContent = count + ' online';
    }

    // ========================================
    // Send Message
    // ========================================

    /**
     * Send a new message
     */
    function sendMessage() {
      console.log('[LiveChat] sendMessage() called!');
      var content = elements.messageInput.value.trim();
      console.log('[LiveChat] Content:', content, 'Length:', content.length);
      if (!content) {
        console.log('[LiveChat] No content, returning early');
        return;
      }

      var messageId = 'msg-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);

      var message = {
        id: messageId,
        canvasId: state.canvasId,
        userId: state.currentUserId,
        userName: state.currentUserName,
        content: content,
        timestamp: new Date().toISOString(),
        replyTo: state.replyingTo ? state.replyingTo.id : null,
        replyToName: state.replyingTo ? state.replyingTo.userName : null,
        reactions: {}
      };

      console.log('[LiveChat] Created message:', message);

      // Add to local state immediately (optimistic)
      addMessage(message);

      // Clear input
      elements.messageInput.value = '';
      elements.sendBtn.disabled = true;
      autoResizeInput();

      // Clear reply state
      state.replyingTo = null;

      // Broadcast to other widgets/users via EventBus
      console.log('[LiveChat] Checking window.WidgetAPI:', typeof window.WidgetAPI, window.WidgetAPI ? 'exists' : 'undefined');
      var API = window.WidgetAPI;
      if (API) {
        console.log('[LiveChat] API.emit:', typeof API.emit, API.emit ? 'exists' : 'undefined');
      }
      if (API && API.emit) {
        console.log('[LiveChat] About to emit social:chat-message...');
        API.emit('social:chat-message', message, 'canvas');
        console.log('[LiveChat] Emitted social:chat-message:', message);
      } else {
        console.error('[LiveChat] Cannot emit! API:', API, 'emit:', API ? API.emit : 'N/A');
      }

      // Emit output for pipeline connections
      emitOutput('messageSent', {
        messageId: message.id,
        content: message.content,
        timestamp: message.timestamp
      });

      // Clear typing indicator
      if (typingTimeout) clearTimeout(typingTimeout);
    }

    // ========================================
    // Reactions
    // ========================================

    /**
     * Add reaction to a message
     */
    function addReaction(messageId, emoji) {
      var message = state.messages.find(function(m) { return m.id === messageId; });
      if (!message) return;

      if (!message.reactions) message.reactions = {};
      if (!message.reactions[emoji]) message.reactions[emoji] = [];

      var userIndex = message.reactions[emoji].indexOf(state.currentUserId);

      if (userIndex === -1) {
        // Add reaction
        message.reactions[emoji].push(state.currentUserId);
      } else {
        // Remove reaction (toggle)
        message.reactions[emoji].splice(userIndex, 1);
        if (message.reactions[emoji].length === 0) {
          delete message.reactions[emoji];
        }
      }

      renderMessages();

      // Emit output
      emitOutput('reactionAdded', {
        messageId: messageId,
        reaction: emoji,
        userId: state.currentUserId
      });

      // Broadcast reaction change
      sendToHost('widget:broadcast', {
        event: 'social:chat-reaction',
        payload: {
          canvasId: state.canvasId,
          messageId: messageId,
          emoji: emoji,
          userId: state.currentUserId,
          action: userIndex === -1 ? 'add' : 'remove'
        }
      });
    }

    // ========================================
    // Input Handling
    // ========================================

    /**
     * Auto-resize textarea based on content
     */
    function autoResizeInput() {
      var input = elements.messageInput;
      input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px';
    }

    // ========================================
    // Event Listeners
    // ========================================

    // Message input
    elements.messageInput.addEventListener('input', function() {
      elements.sendBtn.disabled = !elements.messageInput.value.trim();
      autoResizeInput();
      sendTypingIndicator();
    });

    // Send on Enter (Shift+Enter for newline)
    elements.messageInput.addEventListener('keydown', function(e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });

    // Send button click
    elements.sendBtn.addEventListener('click', sendMessage);

    // Click handlers for message list (delegation)
    elements.messageList.addEventListener('click', function(e) {
      var target = e.target;

      // User click (avatar or name)
      if (target.dataset.userId) {
        emitOutput('userClicked', target.dataset.userId);
        return;
      }

      // Reaction click
      if (target.classList.contains('reaction') || target.closest('.reaction')) {
        var reactionEl = target.classList.contains('reaction') ? target : target.closest('.reaction');
        var messageWrapper = reactionEl.closest('.message-wrapper');
        var emoji = reactionEl.dataset.emoji;
        if (messageWrapper && emoji) {
          addReaction(messageWrapper.dataset.messageId, emoji);
        }
        return;
      }

      // Action buttons
      var actionBtn = target.closest('.action-btn');
      if (actionBtn) {
        var messageWrapper = actionBtn.closest('.message-wrapper');
        var messageId = messageWrapper ? messageWrapper.dataset.messageId : null;
        var action = actionBtn.dataset.action;

        if (action === 'react' && messageId) {
          // Show reaction picker (simple: cycle through first reaction)
          addReaction(messageId, REACTIONS[0]);
        } else if (action === 'reply' && messageId) {
          var message = state.messages.find(function(m) { return m.id === messageId; });
          if (message) {
            state.replyingTo = message;
            elements.messageInput.placeholder = 'Reply to ' + message.userName + '...';
            elements.messageInput.focus();
          }
        }
      }
    });

    // ========================================
    // Host Message Handler
    // ========================================

    window.addEventListener('message', function(event) {
      var data = event.data || {};
      var type = data.type;
      var payload = data.payload;

      switch (type) {
        case 'widget:init':
          // Initial configuration from host
          if (payload && payload.config) {
            state.canvasId = payload.config.canvasId || state.canvasId;
            state.maxMessages = payload.config.maxMessages || state.maxMessages;
            state.showTypingIndicator = payload.config.showTypingIndicator !== false;
          }
          break;

        case 'widget:input':
          // Pipeline input
          if (payload) {
            if (payload.name === 'canvasId') state.canvasId = payload.value;
            if (payload.name === 'maxMessages') state.maxMessages = payload.value;
            if (payload.name === 'showTypingIndicator') state.showTypingIndicator = payload.value;
          }
          break;

        case 'widget:user-info':
          // Current user info
          if (payload) {
            state.currentUserId = payload.userId;
            state.currentUserName = payload.userName || 'Anonymous';
          }
          break;

        case 'widget:event':
          // Broadcast events
          if (payload) {
            handleBroadcastEvent(payload);
          }
          break;

        case 'widget:load-history':
          // Load message history
          if (payload && payload.messages && Array.isArray(payload.messages)) {
            state.messages = payload.messages.slice(-state.maxMessages);
            renderMessages();
          }
          break;
      }
    });

    /**
     * Handle broadcast events from other widgets/users
     */
    function handleBroadcastEvent(payload) {
      var event = payload.event;
      var data = payload.data;

      switch (event) {
        case 'social:chat-message-new':
          // New message from another user
          if (data.canvasId === state.canvasId) {
            addMessage(data);
          }
          break;

        case 'social:chat-message-deleted':
          // Message deleted
          if (data.canvasId === state.canvasId) {
            state.messages = state.messages.filter(function(m) { return m.id !== data.messageId; });
            renderMessages();
          }
          break;

        case 'social:chat-typing':
          // Typing indicator from another user
          if (data.canvasId === state.canvasId) {
            if (data.isTyping) {
              state.typingUsers.set(data.userId, { id: data.userId, name: data.userName });
            } else {
              state.typingUsers.delete(data.userId);
            }
            updateTypingIndicator();
          }
          break;

        case 'social:current-user':
          // Set current user info
          state.currentUserId = data.userId;
          state.currentUserName = data.userName || data.username || 'Anonymous';
          console.log('[LiveChat] Current user set:', state.currentUserId, state.currentUserName);
          break;

        case 'social:presence-update':
        case 'presence:user-joined':
          // User joined canvas
          if (data.canvasId === state.canvasId || !data.canvasId) {
            state.onlineUsers.set(data.userId, {
              id: data.userId,
              name: data.userName || data.username || 'Anonymous',
              avatar: data.userAvatar || data.avatarUrl
            });
            updateOnlineCount();
          }
          break;

        case 'presence:user-left':
          // User left canvas
          state.onlineUsers.delete(data.userId);
          state.typingUsers.delete(data.userId);
          updateOnlineCount();
          updateTypingIndicator();
          break;

        case 'social:chat-reaction':
          // Reaction update from another user
          if (data.canvasId === state.canvasId) {
            var message = state.messages.find(function(m) { return m.id === data.messageId; });
            if (message) {
              if (!message.reactions) message.reactions = {};
              if (!message.reactions[data.emoji]) message.reactions[data.emoji] = [];

              if (data.action === 'add') {
                if (message.reactions[data.emoji].indexOf(data.userId) === -1) {
                  message.reactions[data.emoji].push(data.userId);
                }
              } else {
                var idx = message.reactions[data.emoji].indexOf(data.userId);
                if (idx !== -1) {
                  message.reactions[data.emoji].splice(idx, 1);
                  if (message.reactions[data.emoji].length === 0) {
                    delete message.reactions[data.emoji];
                  }
                }
              }
              renderMessages();
            }
          }
          break;
      }
    }

    // ========================================
    // Initialize
    // ========================================
    initWidget();

    // Subscribe to social events via WidgetAPI
    var API = window.WidgetAPI;
    if (API && API.on) {
      // Load persisted state on mount
      API.onMount(function(context) {
        console.log('[LiveChat] onMount called with context:', context);
        if (context.state && context.state.messages && Array.isArray(context.state.messages)) {
          console.log('[LiveChat] Loading', context.state.messages.length, 'persisted messages');
          state.messages = context.state.messages;
          renderMessages();
        }
        // Also load other persisted state
        if (context.state && context.state.currentUserId) {
          state.currentUserId = context.state.currentUserId;
          state.currentUserName = context.state.currentUserName || 'Anonymous';
        }
        if (context.canvasId) {
          state.canvasId = context.canvasId;
        }
      });

      API.on('social:current-user', function(data) {
        state.currentUserId = data.userId;
        state.currentUserName = data.userName || data.username || 'Anonymous';
        console.log('[LiveChat] Current user set via API.on:', state.currentUserId, state.currentUserName);
        // Persist user info
        API.setState({ currentUserId: state.currentUserId, currentUserName: state.currentUserName });
      });

      API.on('social:chat-message-new', function(data) {
        if (data.canvasId === state.canvasId || !state.canvasId) {
          addMessage(data);
        }
      });

      // Also listen for social:chat-message (cross-canvas forwarded messages)
      API.on('social:chat-message', function(data) {
        // Don't add our own messages again (we already added them locally)
        if (data.userId === state.currentUserId) return;
        console.log('[LiveChat] Received cross-canvas message:', data);
        addMessage(data);
      });

      API.on('presence:user-joined', function(data) {
        if (data.canvasId === state.canvasId || !data.canvasId) {
          state.onlineUsers.set(data.userId, {
            id: data.userId,
            name: data.userName || data.username || 'Anonymous',
            avatar: data.userAvatar || data.avatarUrl
          });
          updateOnlineCount();
        }
      });

      API.on('presence:user-left', function(data) {
        state.onlineUsers.delete(data.userId);
        state.typingUsers.delete(data.userId);
        updateOnlineCount();
        updateTypingIndicator();
      });

      API.on('social:chat-typing', function(data) {
        if (data.canvasId === state.canvasId || !state.canvasId) {
          if (data.isTyping) {
            state.typingUsers.set(data.userId, { id: data.userId, name: data.userName });
          } else {
            state.typingUsers.delete(data.userId);
          }
          updateTypingIndicator();
        }
      });
    }

    // Update relative times every minute
    setInterval(function() {
      var timeEls = elements.messageList.querySelectorAll('.message-time');
      timeEls.forEach(function(el) {
        var messageWrapper = el.closest('.message-wrapper');
        if (messageWrapper) {
          var message = state.messages.find(function(m) { return m.id === messageWrapper.dataset.messageId; });
          if (message) {
            el.textContent = formatRelativeTime(message.timestamp);
          }
        }
      });
    }, 60000);
`;

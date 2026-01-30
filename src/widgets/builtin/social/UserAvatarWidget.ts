/**
 * StickerNest v5 - User Avatar Widget (Phase 6)
 * ==============================================
 *
 * A social widget that displays a user's avatar with presence indicator,
 * role badges, and interactive tooltip. Designed to be composable with
 * other social widgets.
 *
 * ## Features
 * - Avatar image or initials fallback
 * - Real-time presence indicator (online, idle, dnd, offline)
 * - Role/verification badges
 * - Configurable sizes (xs, sm, md, lg, xl)
 * - Hover tooltip with user info
 * - Click to open profile
 * - Activity status display
 *
 * ## Data Binding
 *
 * Inputs:
 * - user: SocialUser - User data to display
 * - presence: UserPresence - Presence state
 * - showStatus: boolean - Show presence indicator
 * - showBadge: boolean - Show role badge
 *
 * Outputs:
 * - avatarClicked: { userId } - Avatar clicked
 * - statusClicked: { userId, status } - Status indicator clicked
 *
 * ## Events
 *
 * Subscribes to:
 * - social:presence-changed
 *
 * @module social/UserAvatarWidget
 * @version 5.0.0
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const UserAvatarWidgetManifest: WidgetManifest = {
  id: 'stickernest.user-avatar',
  name: 'User Avatar',
  version: '5.0.0',
  kind: 'display',
  entry: 'index.html',
  description: 'Display user avatar with presence indicator and role badges.',
  author: 'StickerNest',
  category: 'connect',
  secondaryCategory: 'display',
  tags: ['social', 'avatar', 'user', 'presence', 'profile', 'v5'],

  inputs: {
    userId: {
      type: 'string',
      portType: 'string',
      description: 'User ID',
    },
    displayName: {
      type: 'string',
      portType: 'string',
      description: 'Display name for initials fallback',
    },
    avatarUrl: {
      type: 'string',
      portType: 'url',
      description: 'Avatar image URL',
    },
    status: {
      type: 'string',
      portType: 'enum:online,idle,dnd,offline',
      description: 'Presence status',
      default: 'offline',
    },
    statusMessage: {
      type: 'string',
      portType: 'string',
      description: 'Custom status message',
    },
    role: {
      type: 'string',
      portType: 'enum:user,creator,moderator,admin',
      description: 'User role for badge',
      default: 'user',
    },
    isVerified: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Show verified badge',
      default: false,
    },
    size: {
      type: 'string',
      portType: 'enum:xs,sm,md,lg,xl',
      description: 'Avatar size',
      default: 'md',
    },
    showStatus: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Show presence indicator',
      default: true,
    },
    showBadge: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Show role/verified badge',
      default: false,
    },
    showTooltip: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Show tooltip on hover',
      default: true,
    },
    interactive: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Enable click interactions',
      default: true,
    },
  },

  outputs: {
    avatarClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when avatar is clicked',
    },
    statusClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when status indicator is clicked',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['user.set', 'presence.set', 'data.set'],
    outputs: ['avatar.clicked', 'status.clicked'],
  },

  events: {
    listens: ['social:presence-changed'],
    emits: [],
  },

  permissions: ['social:read', 'social:presence'],

  size: {
    width: 48,
    height: 48,
    minWidth: 24,
    minHeight: 24,
    maxWidth: 128,
    maxHeight: 128,
    scaleMode: 'contain',
  },
};

export const UserAvatarWidgetHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>User Avatar</title>
  <style>
    :root {
      --bg-avatar: #252538;
      --text-primary: #e2e8f0;
      --text-secondary: #94a3b8;
      --text-muted: #64748b;
      --accent: #8b5cf6;
      --status-online: #22c55e;
      --status-idle: #f59e0b;
      --status-dnd: #ef4444;
      --status-offline: #64748b;
      --border: rgba(139, 92, 246, 0.3);
      --transition: 150ms ease;
    }

    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }

    html, body {
      width: 100%;
      height: 100%;
      overflow: visible;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: transparent;
    }

    .avatar-container {
      position: relative;
      display: inline-flex;
      width: 100%;
      height: 100%;
    }

    /* Avatar */
    .avatar {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      background: var(--bg-avatar);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      transition: all var(--transition);
      border: 2px solid transparent;
    }

    .avatar.interactive {
      cursor: pointer;
    }

    .avatar.interactive:hover {
      transform: scale(1.05);
      border-color: var(--accent);
    }

    .avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .avatar-initials {
      font-weight: 600;
      color: var(--accent);
      text-transform: uppercase;
      user-select: none;
    }

    /* Size-based font sizes */
    .avatar.size-xs .avatar-initials { font-size: 10px; }
    .avatar.size-sm .avatar-initials { font-size: 12px; }
    .avatar.size-md .avatar-initials { font-size: 16px; }
    .avatar.size-lg .avatar-initials { font-size: 22px; }
    .avatar.size-xl .avatar-initials { font-size: 32px; }

    /* Status Indicator */
    .status-indicator {
      position: absolute;
      border-radius: 50%;
      border: 2px solid #0f0f19;
      transition: all var(--transition);
    }

    /* Status position and size based on avatar size */
    .avatar.size-xs ~ .status-indicator {
      width: 8px;
      height: 8px;
      bottom: 0;
      right: 0;
      border-width: 1px;
    }

    .avatar.size-sm ~ .status-indicator {
      width: 10px;
      height: 10px;
      bottom: 0;
      right: 0;
    }

    .avatar.size-md ~ .status-indicator {
      width: 12px;
      height: 12px;
      bottom: 1px;
      right: 1px;
    }

    .avatar.size-lg ~ .status-indicator {
      width: 16px;
      height: 16px;
      bottom: 2px;
      right: 2px;
    }

    .avatar.size-xl ~ .status-indicator {
      width: 20px;
      height: 20px;
      bottom: 4px;
      right: 4px;
      border-width: 3px;
    }

    .status-indicator.interactive {
      cursor: pointer;
    }

    .status-indicator.interactive:hover {
      transform: scale(1.2);
    }

    /* Status colors */
    .status-indicator.online { background: var(--status-online); }
    .status-indicator.idle { background: var(--status-idle); }
    .status-indicator.dnd { background: var(--status-dnd); }
    .status-indicator.offline { background: var(--status-offline); }

    /* Animated online pulse */
    .status-indicator.online::after {
      content: '';
      position: absolute;
      top: -2px;
      left: -2px;
      right: -2px;
      bottom: -2px;
      border-radius: 50%;
      background: var(--status-online);
      animation: pulse 2s ease-in-out infinite;
      z-index: -1;
    }

    @keyframes pulse {
      0%, 100% { opacity: 0; transform: scale(0.8); }
      50% { opacity: 0.4; transform: scale(1.4); }
    }

    /* Role Badge */
    .role-badge {
      position: absolute;
      top: -4px;
      right: -4px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #0f0f19;
    }

    .role-badge svg {
      width: 12px;
      height: 12px;
    }

    .role-badge.creator {
      background: var(--accent);
      color: white;
    }

    .role-badge.moderator {
      background: #3b82f6;
      color: white;
    }

    .role-badge.admin {
      background: #ef4444;
      color: white;
    }

    .role-badge.verified {
      background: #22c55e;
      color: white;
    }

    /* Size adjustments for badge */
    .avatar.size-xs ~ .role-badge {
      width: 12px;
      height: 12px;
      top: -2px;
      right: -2px;
    }

    .avatar.size-xs ~ .role-badge svg {
      width: 8px;
      height: 8px;
    }

    .avatar.size-sm ~ .role-badge {
      width: 14px;
      height: 14px;
      top: -2px;
      right: -2px;
    }

    .avatar.size-sm ~ .role-badge svg {
      width: 9px;
      height: 9px;
    }

    .avatar.size-lg ~ .role-badge,
    .avatar.size-xl ~ .role-badge {
      width: 24px;
      height: 24px;
    }

    .avatar.size-lg ~ .role-badge svg,
    .avatar.size-xl ~ .role-badge svg {
      width: 14px;
      height: 14px;
    }

    /* Tooltip */
    .tooltip {
      position: absolute;
      bottom: calc(100% + 8px);
      left: 50%;
      transform: translateX(-50%) translateY(10px);
      background: #1a1a2e;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 12px;
      min-width: 120px;
      text-align: center;
      opacity: 0;
      visibility: hidden;
      transition: all var(--transition);
      pointer-events: none;
      z-index: 1000;
      white-space: nowrap;
    }

    .tooltip::after {
      content: '';
      position: absolute;
      top: 100%;
      left: 50%;
      margin-left: -6px;
      border: 6px solid transparent;
      border-top-color: #1a1a2e;
    }

    .avatar-container:hover .tooltip {
      opacity: 1;
      visibility: visible;
      transform: translateX(-50%) translateY(0);
    }

    .tooltip-name {
      font-weight: 600;
      font-size: 13px;
      color: var(--text-primary);
      margin-bottom: 2px;
    }

    .tooltip-status {
      font-size: 11px;
      color: var(--text-muted);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }

    .tooltip-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
    }

    .tooltip-status-dot.online { background: var(--status-online); }
    .tooltip-status-dot.idle { background: var(--status-idle); }
    .tooltip-status-dot.dnd { background: var(--status-dnd); }
    .tooltip-status-dot.offline { background: var(--status-offline); }

    .tooltip-message {
      font-size: 10px;
      color: var(--text-secondary);
      margin-top: 4px;
      font-style: italic;
    }

    /* Hide tooltip when disabled */
    .avatar-container.no-tooltip .tooltip {
      display: none;
    }
  </style>
</head>
<body>
  <div class="avatar-container" id="container">
    <div class="avatar" id="avatar">
      <span class="avatar-initials" id="initials">?</span>
    </div>
    <div class="status-indicator" id="statusIndicator" style="display: none;"></div>
    <div class="role-badge" id="roleBadge" style="display: none;">
      <svg id="badgeIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"></svg>
    </div>
    <div class="tooltip" id="tooltip">
      <div class="tooltip-name" id="tooltipName">Unknown</div>
      <div class="tooltip-status" id="tooltipStatus">
        <span class="tooltip-status-dot" id="tooltipDot"></span>
        <span id="tooltipStatusText">Offline</span>
      </div>
      <div class="tooltip-message" id="tooltipMessage" style="display: none;"></div>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // State
      let state = {
        userId: null,
        displayName: null,
        avatarUrl: null,
        status: 'offline',
        statusMessage: null,
        role: 'user',
        isVerified: false,
        size: 'md',
        showStatus: true,
        showBadge: false,
        showTooltip: true,
        interactive: true
      };

      // DOM Elements
      const container = document.getElementById('container');
      const avatar = document.getElementById('avatar');
      const initials = document.getElementById('initials');
      const statusIndicator = document.getElementById('statusIndicator');
      const roleBadge = document.getElementById('roleBadge');
      const badgeIcon = document.getElementById('badgeIcon');
      const tooltipName = document.getElementById('tooltipName');
      const tooltipDot = document.getElementById('tooltipDot');
      const tooltipStatusText = document.getElementById('tooltipStatusText');
      const tooltipMessage = document.getElementById('tooltipMessage');

      // Get initials
      function getInitials(name) {
        if (!name) return '?';
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
      }

      // Get status text
      function getStatusText(status) {
        switch (status) {
          case 'online': return 'Online';
          case 'idle': return 'Away';
          case 'dnd': return 'Do Not Disturb';
          case 'offline':
          default: return 'Offline';
        }
      }

      // Get badge icon
      function getBadgeIcon(role, isVerified) {
        if (isVerified) {
          return '<polyline points="20 6 9 17 4 12"/>';
        }
        switch (role) {
          case 'creator':
            return '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>';
          case 'moderator':
            return '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>';
          case 'admin':
            return '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>';
          default:
            return '';
        }
      }

      // Render
      function render() {
        // Container classes
        container.classList.toggle('no-tooltip', !state.showTooltip);

        // Avatar
        avatar.className = 'avatar size-' + state.size + (state.interactive ? ' interactive' : '');

        if (state.avatarUrl) {
          initials.innerHTML = '<img src="' + state.avatarUrl + '" alt="" onerror="this.parentElement.textContent=\\'' + getInitials(state.displayName) + '\\'" />';
        } else {
          initials.textContent = getInitials(state.displayName);
        }

        // Status indicator
        if (state.showStatus) {
          statusIndicator.style.display = 'block';
          statusIndicator.className = 'status-indicator ' + state.status + (state.interactive ? ' interactive' : '');
        } else {
          statusIndicator.style.display = 'none';
        }

        // Role badge
        if (state.showBadge && (state.isVerified || state.role !== 'user')) {
          roleBadge.style.display = 'flex';
          roleBadge.className = 'role-badge ' + (state.isVerified ? 'verified' : state.role);
          badgeIcon.innerHTML = getBadgeIcon(state.role, state.isVerified);
        } else {
          roleBadge.style.display = 'none';
        }

        // Tooltip
        tooltipName.textContent = state.displayName || 'Unknown';
        tooltipDot.className = 'tooltip-status-dot ' + state.status;
        tooltipStatusText.textContent = getStatusText(state.status);

        if (state.statusMessage) {
          tooltipMessage.style.display = 'block';
          tooltipMessage.textContent = '"' + state.statusMessage + '"';
        } else {
          tooltipMessage.style.display = 'none';
        }
      }

      // Click handlers
      avatar.addEventListener('click', () => {
        if (state.interactive && state.userId) {
          API.emitOutput('avatar.clicked', {
            userId: state.userId,
            displayName: state.displayName
          });
        }
      });

      statusIndicator.addEventListener('click', (e) => {
        if (state.interactive && state.userId) {
          e.stopPropagation();
          API.emitOutput('status.clicked', {
            userId: state.userId,
            status: state.status,
            statusMessage: state.statusMessage
          });
        }
      });

      // Initialize
      API.onMount(function(context) {
        const saved = context.state || {};
        Object.assign(state, {
          userId: saved.userId || null,
          displayName: saved.displayName || null,
          avatarUrl: saved.avatarUrl || null,
          status: saved.status || 'offline',
          statusMessage: saved.statusMessage || null,
          role: saved.role || 'user',
          isVerified: saved.isVerified || false,
          size: saved.size || 'md',
          showStatus: saved.showStatus !== false,
          showBadge: saved.showBadge || false,
          showTooltip: saved.showTooltip !== false,
          interactive: saved.interactive !== false
        });

        render();
        API.log('UserAvatarWidget mounted for user:', state.userId);
      });

      // Input handlers
      API.onInput('user.set', function(user) {
        if (typeof user === 'string') {
          state.userId = user;
        } else if (typeof user === 'object') {
          state.userId = user.id || user.userId;
          state.displayName = user.displayName || user.username;
          state.avatarUrl = user.avatarUrl;
          state.role = user.role || 'user';
          state.isVerified = user.isVerified || false;
        }
        render();
        API.setState(state);
      });

      API.onInput('presence.set', function(presence) {
        if (typeof presence === 'object') {
          state.status = presence.status || 'offline';
          state.statusMessage = presence.statusMessage || null;
        } else if (typeof presence === 'string') {
          state.status = presence;
        }
        render();
        API.setState({ status: state.status, statusMessage: state.statusMessage });
      });

      API.onInput('data.set', function(data) {
        if (typeof data === 'object') {
          Object.assign(state, {
            userId: data.userId ?? state.userId,
            displayName: data.displayName ?? state.displayName,
            avatarUrl: data.avatarUrl ?? state.avatarUrl,
            status: data.status ?? state.status,
            statusMessage: data.statusMessage ?? state.statusMessage,
            role: data.role ?? state.role,
            isVerified: data.isVerified ?? state.isVerified,
            size: data.size ?? state.size,
            showStatus: data.showStatus ?? state.showStatus,
            showBadge: data.showBadge ?? state.showBadge,
            showTooltip: data.showTooltip ?? state.showTooltip,
            interactive: data.interactive ?? state.interactive
          });
        }
        render();
        API.setState(state);
      });

      // Real-time presence updates
      API.on('social:presence-changed', function(payload) {
        if (payload.userId === state.userId && payload.presence) {
          state.status = payload.presence.status || state.status;
          state.statusMessage = payload.presence.statusMessage || null;
          render();
        }
      });

      API.onDestroy(function() {
        API.log('UserAvatarWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const UserAvatarWidget: BuiltinWidget = {
  manifest: UserAvatarWidgetManifest,
  html: UserAvatarWidgetHTML,
};

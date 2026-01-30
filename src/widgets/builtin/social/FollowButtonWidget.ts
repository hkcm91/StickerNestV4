/**
 * StickerNest v5 - Follow Button Widget (Phase 6)
 * ================================================
 *
 * A social widget for following/unfollowing users with real-time
 * state updates and configurable display styles.
 *
 * ## Features
 * - Follow/unfollow toggle with state feedback
 * - Multiple display styles (button, compact, expanded with stats)
 * - Real-time follower count updates
 * - Mutual follow indicator ("Follows you")
 * - Confirmation on unfollow
 * - Block/unblock support
 *
 * ## Data Binding
 *
 * Inputs:
 * - userId: string - Target user ID to follow
 * - followState: FollowState - Current follow relationship
 * - stats: UserSocialStats - User follower/following counts
 *
 * Outputs:
 * - followToggled: { userId, isFollowing } - Follow state changed
 * - profileClicked: { userId } - User name clicked
 * - statsClicked: { userId, type } - Stats clicked
 *
 * ## Events
 *
 * Subscribes to:
 * - social:follow-toggled
 * - social:follow-stats-updated
 *
 * @module social/FollowButtonWidget
 * @version 5.0.0
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const FollowButtonWidgetManifest: WidgetManifest = {
  id: 'stickernest.follow-button',
  name: 'Follow Button',
  version: '5.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Follow/unfollow button for users with real-time state updates.',
  author: 'StickerNest',
  category: 'connect',
  tags: ['social', 'follow', 'user', 'connection', 'relationship', 'v5'],

  inputs: {
    userId: {
      type: 'string',
      portType: 'string',
      description: 'Target user ID to follow',
      required: true,
    },
    username: {
      type: 'string',
      portType: 'string',
      description: 'Username for display',
    },
    isFollowing: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Whether current user follows this user',
      default: false,
    },
    isFollowedBy: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Whether this user follows current user',
      default: false,
    },
    followerCount: {
      type: 'number',
      portType: 'integer',
      description: 'User follower count',
      default: 0,
    },
    followingCount: {
      type: 'number',
      portType: 'integer',
      description: 'User following count',
      default: 0,
    },
    style: {
      type: 'string',
      portType: 'enum:button,compact,expanded',
      description: 'Display style variant',
      default: 'button',
    },
    showStats: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Show follower/following stats',
      default: false,
    },
    confirmUnfollow: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Require confirmation to unfollow',
      default: false,
    },
    disabled: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Disable interactions',
      default: false,
    },
  },

  outputs: {
    followToggled: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when follow state changes',
    },
    profileClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when username is clicked',
    },
    statsClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when follower/following stats are clicked',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['user.set', 'state.set', 'data.set'],
    outputs: ['follow.toggled', 'profile.clicked', 'stats.clicked'],
  },

  events: {
    listens: ['social:follow-toggled', 'social:follow-stats-updated'],
    emits: [],
  },

  permissions: ['social:read', 'social:follow'],

  size: {
    width: 120,
    height: 40,
    minWidth: 80,
    minHeight: 32,
    maxWidth: 300,
    maxHeight: 100,
    scaleMode: 'contain',
  },
};

export const FollowButtonWidgetHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Follow Button</title>
  <style>
    :root {
      --bg-primary: transparent;
      --bg-secondary: #1a1a2e;
      --bg-tertiary: #252538;
      --text-primary: #e2e8f0;
      --text-secondary: #94a3b8;
      --text-muted: #64748b;
      --accent: #8b5cf6;
      --accent-hover: #7c3aed;
      --accent-light: rgba(139, 92, 246, 0.15);
      --danger: #ef4444;
      --danger-hover: #dc2626;
      --success: #22c55e;
      --border: rgba(139, 92, 246, 0.3);
      --radius: 20px;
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
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: transparent;
    }

    .container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
    }

    /* Button Style */
    .follow-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      background: var(--accent);
      color: white;
      border: none;
      border-radius: var(--radius);
      padding: 8px 20px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all var(--transition);
      font-family: inherit;
      white-space: nowrap;
    }

    .follow-btn:hover:not(:disabled) {
      background: var(--accent-hover);
      transform: translateY(-1px);
    }

    .follow-btn:active:not(:disabled) {
      transform: translateY(0);
    }

    .follow-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .follow-btn svg {
      width: 16px;
      height: 16px;
    }

    /* Following State */
    .follow-btn.following {
      background: transparent;
      color: var(--accent);
      border: 1px solid var(--border);
    }

    .follow-btn.following:hover:not(:disabled) {
      background: rgba(239, 68, 68, 0.1);
      border-color: var(--danger);
      color: var(--danger);
    }

    .follow-btn.following:hover:not(:disabled) .btn-text::after {
      content: 'Unfollow';
    }

    .follow-btn.following:hover:not(:disabled) .btn-text {
      visibility: hidden;
      position: relative;
    }

    .follow-btn.following:hover:not(:disabled) .btn-text::after {
      visibility: visible;
      position: absolute;
      left: 0;
    }

    .follow-btn.following:hover:not(:disabled) .check-icon {
      display: none;
    }

    .follow-btn.following:hover:not(:disabled) .unfollow-icon {
      display: block;
    }

    .unfollow-icon {
      display: none;
    }

    /* Follows You Badge */
    .follows-you {
      font-size: 10px;
      color: var(--text-muted);
      margin-top: 4px;
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .follows-you svg {
      width: 12px;
      height: 12px;
    }

    /* Expanded Style */
    .container.style-expanded {
      background: var(--bg-secondary);
      border-radius: 12px;
      padding: 16px;
      border: 1px solid var(--border);
    }

    .container.style-expanded .follow-btn {
      width: 100%;
      margin-bottom: 12px;
    }

    .stats-row {
      display: none;
      width: 100%;
      justify-content: center;
      gap: 24px;
    }

    .container.style-expanded .stats-row,
    .container.show-stats .stats-row {
      display: flex;
    }

    .stat {
      display: flex;
      flex-direction: column;
      align-items: center;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 6px;
      transition: background var(--transition);
    }

    .stat:hover {
      background: var(--bg-tertiary);
    }

    .stat-value {
      font-size: 16px;
      font-weight: 700;
      color: var(--text-primary);
    }

    .stat-label {
      font-size: 11px;
      color: var(--text-muted);
    }

    /* Compact Style */
    .container.style-compact .follow-btn {
      padding: 6px 12px;
      font-size: 12px;
      border-radius: 16px;
    }

    .container.style-compact .follow-btn svg {
      width: 14px;
      height: 14px;
    }

    /* Loading State */
    .follow-btn.loading {
      pointer-events: none;
    }

    .follow-btn.loading .btn-content {
      visibility: hidden;
    }

    .follow-btn.loading::after {
      content: '';
      position: absolute;
      width: 16px;
      height: 16px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Mutual indicator */
    .mutual-badge {
      display: none;
      align-items: center;
      gap: 4px;
      font-size: 11px;
      color: var(--success);
      margin-top: 4px;
    }

    .mutual-badge.show {
      display: flex;
    }

    .mutual-badge svg {
      width: 14px;
      height: 14px;
    }
  </style>
</head>
<body>
  <div class="container" id="container">
    <button class="follow-btn" id="followBtn">
      <span class="btn-content">
        <svg class="plus-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="8.5" cy="7" r="4"/>
          <line x1="20" y1="8" x2="20" y2="14"/>
          <line x1="23" y1="11" x2="17" y2="11"/>
        </svg>
        <svg class="check-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="display: none;">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="8.5" cy="7" r="4"/>
          <polyline points="17 11 19 13 23 9"/>
        </svg>
        <svg class="unfollow-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="8.5" cy="7" r="4"/>
          <line x1="18" y1="11" x2="23" y2="11"/>
        </svg>
        <span class="btn-text" id="btnText">Follow</span>
      </span>
    </button>

    <div class="mutual-badge" id="mutualBadge">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
        <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
      </svg>
      <span>Follows you</span>
    </div>

    <div class="stats-row" id="statsRow">
      <div class="stat" id="followersStat">
        <span class="stat-value" id="followerCount">0</span>
        <span class="stat-label">Followers</span>
      </div>
      <div class="stat" id="followingStat">
        <span class="stat-value" id="followingCount">0</span>
        <span class="stat-label">Following</span>
      </div>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // State
      let state = {
        userId: null,
        username: null,
        isFollowing: false,
        isFollowedBy: false,
        followerCount: 0,
        followingCount: 0,
        style: 'button',
        showStats: false,
        confirmUnfollow: false,
        disabled: false,
        isLoading: false
      };

      // DOM Elements
      const container = document.getElementById('container');
      const followBtn = document.getElementById('followBtn');
      const btnText = document.getElementById('btnText');
      const plusIcon = followBtn.querySelector('.plus-icon');
      const checkIcon = followBtn.querySelector('.check-icon');
      const mutualBadge = document.getElementById('mutualBadge');
      const followerCountEl = document.getElementById('followerCount');
      const followingCountEl = document.getElementById('followingCount');
      const followersStat = document.getElementById('followersStat');
      const followingStat = document.getElementById('followingStat');

      // Format number
      function formatNumber(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\\.0$/, '') + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1).replace(/\\.0$/, '') + 'K';
        return num.toString();
      }

      // Render
      function render() {
        // Container classes
        container.className = 'container' +
          ' style-' + state.style +
          (state.showStats ? ' show-stats' : '');

        // Button state
        followBtn.classList.toggle('following', state.isFollowing);
        followBtn.classList.toggle('loading', state.isLoading);
        followBtn.disabled = state.disabled || !state.userId;

        // Icon visibility
        plusIcon.style.display = state.isFollowing ? 'none' : 'block';
        checkIcon.style.display = state.isFollowing ? 'block' : 'none';

        // Button text
        btnText.textContent = state.isFollowing ? 'Following' : 'Follow';

        // Mutual badge
        mutualBadge.classList.toggle('show', state.isFollowedBy && !state.isFollowing);

        // Stats
        followerCountEl.textContent = formatNumber(state.followerCount);
        followingCountEl.textContent = formatNumber(state.followingCount);
      }

      // Handle follow click
      followBtn.addEventListener('click', async () => {
        if (state.disabled || state.isLoading || !state.userId) return;

        // Confirm unfollow if enabled
        if (state.isFollowing && state.confirmUnfollow) {
          if (!confirm('Unfollow ' + (state.username || 'this user') + '?')) {
            return;
          }
        }

        const prevFollowing = state.isFollowing;
        const prevFollowerCount = state.followerCount;

        // Optimistic update
        state.isFollowing = !prevFollowing;
        state.followerCount = prevFollowerCount + (state.isFollowing ? 1 : -1);
        render();

        // Emit event
        API.emitOutput('follow.toggled', {
          userId: state.userId,
          username: state.username,
          isFollowing: state.isFollowing,
          previousFollowing: prevFollowing
        });

        API.setState({
          isFollowing: state.isFollowing,
          followerCount: state.followerCount
        });
      });

      // Handle stats click
      followersStat.addEventListener('click', () => {
        API.emitOutput('stats.clicked', {
          userId: state.userId,
          type: 'followers',
          count: state.followerCount
        });
      });

      followingStat.addEventListener('click', () => {
        API.emitOutput('stats.clicked', {
          userId: state.userId,
          type: 'following',
          count: state.followingCount
        });
      });

      // Initialize
      API.onMount(function(context) {
        const saved = context.state || {};
        Object.assign(state, {
          userId: saved.userId || null,
          username: saved.username || null,
          isFollowing: saved.isFollowing || false,
          isFollowedBy: saved.isFollowedBy || false,
          followerCount: saved.followerCount || 0,
          followingCount: saved.followingCount || 0,
          style: saved.style || 'button',
          showStats: saved.showStats || false,
          confirmUnfollow: saved.confirmUnfollow || false,
          disabled: saved.disabled || false
        });

        render();
        API.log('FollowButtonWidget mounted for user:', state.userId);
      });

      // Input handlers
      API.onInput('user.set', function(userId) {
        state.userId = typeof userId === 'object' ? userId.id : userId;
        state.username = typeof userId === 'object' ? userId.username : null;
        // Reset follow state when user changes
        state.isFollowing = false;
        state.isFollowedBy = false;
        render();
        API.setState({ userId: state.userId, username: state.username });
      });

      API.onInput('state.set', function(data) {
        if (typeof data === 'object') {
          if (data.isFollowing !== undefined) state.isFollowing = data.isFollowing;
          if (data.isFollowedBy !== undefined) state.isFollowedBy = data.isFollowedBy;
          if (data.followerCount !== undefined) state.followerCount = data.followerCount;
          if (data.followingCount !== undefined) state.followingCount = data.followingCount;
        }
        render();
        API.setState(state);
      });

      API.onInput('data.set', function(data) {
        if (typeof data === 'object') {
          if (data.userId) state.userId = data.userId;
          if (data.username) state.username = data.username;
          if (data.isFollowing !== undefined) state.isFollowing = data.isFollowing;
          if (data.isFollowedBy !== undefined) state.isFollowedBy = data.isFollowedBy;
          if (data.followerCount !== undefined) state.followerCount = data.followerCount;
          if (data.followingCount !== undefined) state.followingCount = data.followingCount;
          if (data.style) state.style = data.style;
          if (data.showStats !== undefined) state.showStats = data.showStats;
          if (data.confirmUnfollow !== undefined) state.confirmUnfollow = data.confirmUnfollow;
          if (data.disabled !== undefined) state.disabled = data.disabled;
        }
        render();
        API.setState(state);
      });

      // Real-time events
      API.on('social:follow-toggled', function(payload) {
        if (payload.followedId === state.userId) {
          // Someone followed/unfollowed this user
          state.followerCount = Math.max(0, state.followerCount + (payload.isFollowing ? 1 : -1));
          render();
        }
        if (payload.followerId === state.userId) {
          // This user followed/unfollowed someone
          state.followingCount = Math.max(0, state.followingCount + (payload.isFollowing ? 1 : -1));
          render();
        }
      });

      API.on('social:follow-stats-updated', function(payload) {
        if (payload.userId === state.userId) {
          state.followerCount = payload.followerCount;
          state.followingCount = payload.followingCount;
          render();
        }
      });

      API.onDestroy(function() {
        API.log('FollowButtonWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const FollowButtonWidget: BuiltinWidget = {
  manifest: FollowButtonWidgetManifest,
  html: FollowButtonWidgetHTML,
};

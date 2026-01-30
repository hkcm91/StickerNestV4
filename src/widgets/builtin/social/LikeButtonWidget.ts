/**
 * StickerNest v5 - Like Button Widget (Phase 6)
 * ==============================================
 *
 * A compact social widget for liking/unliking any target (canvas, widget,
 * sticker, comment) with animated count display and real-time updates.
 *
 * ## Features
 * - Like/unlike toggle with heart animation
 * - Real-time like count updates
 * - Configurable display styles (icon-only, with count, expanded)
 * - Tooltip showing recent likers
 * - Optimistic updates with rollback
 *
 * ## Data Binding
 *
 * Inputs:
 * - target: LikeTarget - Set the like target
 * - likeState: LikeState - Bind like state data
 * - style: string - Display style variant
 *
 * Outputs:
 * - likeToggled: { target, isLiked, count } - Like state changed
 * - likersClicked: { target } - Likers list clicked
 *
 * ## Events
 *
 * Subscribes to:
 * - social:like-toggled
 *
 * @module social/LikeButtonWidget
 * @version 5.0.0
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const LikeButtonWidgetManifest: WidgetManifest = {
  id: 'stickernest.like-button',
  name: 'Like Button',
  version: '5.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Like/unlike button with count display for any canvas, widget, or content.',
  author: 'StickerNest',
  category: 'connect',
  tags: ['social', 'like', 'heart', 'reaction', 'engagement', 'v5'],

  inputs: {
    target: {
      type: 'object',
      portType: 'object',
      description: 'Like target { type: "canvas"|"widget"|"sticker"|"comment", id: string }',
      required: true,
    },
    isLiked: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Whether current user has liked',
      default: false,
    },
    count: {
      type: 'number',
      portType: 'integer',
      description: 'Current like count',
      default: 0,
    },
    style: {
      type: 'string',
      portType: 'enum:minimal,compact,expanded',
      description: 'Display style variant',
      default: 'compact',
    },
    showCount: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Whether to show the like count',
      default: true,
    },
    size: {
      type: 'string',
      portType: 'enum:sm,md,lg',
      description: 'Button size',
      default: 'md',
    },
    color: {
      type: 'string',
      portType: 'color',
      description: 'Custom like color (default: red)',
    },
    disabled: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Disable interactions',
      default: false,
    },
  },

  outputs: {
    likeToggled: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when like state changes',
    },
    likersClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when likers count is clicked',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['target.set', 'state.set', 'data.set'],
    outputs: ['like.toggled', 'likers.clicked'],
  },

  events: {
    listens: ['social:like-toggled'],
    emits: [],
  },

  permissions: ['social:read', 'social:write'],

  size: {
    width: 80,
    height: 40,
    minWidth: 40,
    minHeight: 32,
    maxWidth: 200,
    maxHeight: 60,
    scaleMode: 'contain',
  },
};

export const LikeButtonWidgetHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Like Button</title>
  <style>
    :root {
      --bg-primary: transparent;
      --bg-hover: rgba(239, 68, 68, 0.1);
      --bg-active: rgba(239, 68, 68, 0.15);
      --text-primary: #e2e8f0;
      --text-secondary: #94a3b8;
      --like-color: #ef4444;
      --like-color-light: rgba(239, 68, 68, 0.2);
      --border: rgba(139, 92, 246, 0.2);
      --radius: 8px;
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

    .like-button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      width: 100%;
      height: 100%;
      background: var(--bg-primary);
      border: none;
      border-radius: var(--radius);
      cursor: pointer;
      transition: all var(--transition);
      padding: 8px 12px;
      font-family: inherit;
    }

    .like-button:hover:not(:disabled) {
      background: var(--bg-hover);
    }

    .like-button:active:not(:disabled) {
      background: var(--bg-active);
      transform: scale(0.95);
    }

    .like-button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Heart Icon */
    .heart-icon {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .heart-icon svg {
      width: 24px;
      height: 24px;
      transition: all var(--transition);
    }

    .heart-icon .heart-outline {
      color: var(--text-secondary);
      stroke: currentColor;
      fill: none;
    }

    .heart-icon .heart-filled {
      color: var(--like-color);
      fill: currentColor;
      stroke: currentColor;
      position: absolute;
      top: 0;
      left: 0;
      opacity: 0;
      transform: scale(0);
    }

    .like-button.liked .heart-outline {
      opacity: 0;
    }

    .like-button.liked .heart-filled {
      opacity: 1;
      transform: scale(1);
    }

    /* Animation */
    .like-button.animating .heart-filled {
      animation: heartPop 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }

    @keyframes heartPop {
      0% { transform: scale(0); }
      50% { transform: scale(1.3); }
      100% { transform: scale(1); }
    }

    /* Burst particles */
    .burst {
      position: absolute;
      width: 40px;
      height: 40px;
      pointer-events: none;
    }

    .burst-particle {
      position: absolute;
      width: 6px;
      height: 6px;
      background: var(--like-color);
      border-radius: 50%;
      opacity: 0;
    }

    .like-button.animating .burst-particle {
      animation: burstParticle 0.4s ease-out forwards;
    }

    @keyframes burstParticle {
      0% {
        opacity: 1;
        transform: translate(0, 0) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(var(--tx), var(--ty)) scale(0);
      }
    }

    /* Count */
    .like-count {
      font-size: 14px;
      font-weight: 600;
      color: var(--text-secondary);
      min-width: 20px;
      text-align: left;
      transition: all var(--transition);
    }

    .like-button.liked .like-count {
      color: var(--like-color);
    }

    .like-count.changing {
      animation: countPop 0.3s ease;
    }

    @keyframes countPop {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.2); }
    }

    /* Sizes */
    .like-button.size-sm .heart-icon svg {
      width: 18px;
      height: 18px;
    }

    .like-button.size-sm .like-count {
      font-size: 12px;
    }

    .like-button.size-lg .heart-icon svg {
      width: 32px;
      height: 32px;
    }

    .like-button.size-lg .like-count {
      font-size: 16px;
    }

    /* Styles */
    .like-button.style-minimal {
      padding: 4px;
    }

    .like-button.style-expanded {
      background: rgba(30, 30, 50, 0.8);
      border: 1px solid var(--border);
      padding: 10px 16px;
    }

    .like-button.style-expanded:hover:not(:disabled) {
      background: rgba(40, 40, 60, 0.9);
      border-color: var(--like-color);
    }

    .like-button.style-expanded.liked {
      background: var(--like-color-light);
      border-color: var(--like-color);
    }

    /* Hide count in minimal style */
    .like-button.style-minimal .like-count.hidden {
      display: none;
    }
  </style>
</head>
<body>
  <button class="like-button" id="likeButton">
    <div class="heart-icon">
      <svg class="heart-outline" viewBox="0 0 24 24" stroke-width="2">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
      </svg>
      <svg class="heart-filled" viewBox="0 0 24 24" stroke-width="2">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
      </svg>
      <div class="burst" id="burst"></div>
    </div>
    <span class="like-count" id="likeCount">0</span>
  </button>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // State
      let state = {
        target: null,
        isLiked: false,
        count: 0,
        style: 'compact',
        showCount: true,
        size: 'md',
        color: null,
        disabled: false,
        isAnimating: false
      };

      // DOM Elements
      const likeButton = document.getElementById('likeButton');
      const likeCount = document.getElementById('likeCount');
      const burst = document.getElementById('burst');

      // Format count
      function formatCount(num) {
        if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\\.0$/, '') + 'M';
        if (num >= 1000) return (num / 1000).toFixed(1).replace(/\\.0$/, '') + 'K';
        return num.toString();
      }

      // Create burst particles
      function createBurstParticles() {
        burst.innerHTML = '';
        const particleCount = 8;
        for (let i = 0; i < particleCount; i++) {
          const particle = document.createElement('div');
          particle.className = 'burst-particle';
          const angle = (i / particleCount) * Math.PI * 2;
          const distance = 15 + Math.random() * 10;
          particle.style.setProperty('--tx', Math.cos(angle) * distance + 'px');
          particle.style.setProperty('--ty', Math.sin(angle) * distance + 'px');
          particle.style.left = '50%';
          particle.style.top = '50%';
          particle.style.marginLeft = '-3px';
          particle.style.marginTop = '-3px';
          burst.appendChild(particle);
        }
      }

      // Render
      function render() {
        // Update classes
        likeButton.className = 'like-button' +
          (state.isLiked ? ' liked' : '') +
          (state.isAnimating ? ' animating' : '') +
          ' size-' + state.size +
          ' style-' + state.style;

        likeButton.disabled = state.disabled;

        // Update count
        likeCount.textContent = formatCount(state.count);
        likeCount.className = 'like-count' + (state.showCount ? '' : ' hidden');

        // Custom color
        if (state.color) {
          document.documentElement.style.setProperty('--like-color', state.color);
          document.documentElement.style.setProperty('--like-color-light', state.color + '33');
        }
      }

      // Handle click
      likeButton.addEventListener('click', () => {
        if (state.disabled || !state.target) return;

        const prevLiked = state.isLiked;
        const prevCount = state.count;

        // Optimistic update
        state.isLiked = !prevLiked;
        state.count = prevCount + (state.isLiked ? 1 : -1);

        // Animate if liking
        if (state.isLiked) {
          state.isAnimating = true;
          createBurstParticles();
          likeCount.classList.add('changing');

          setTimeout(() => {
            state.isAnimating = false;
            likeCount.classList.remove('changing');
            render();
          }, 400);
        }

        render();

        // Emit event
        API.emitOutput('like.toggled', {
          target: state.target,
          isLiked: state.isLiked,
          count: state.count,
          previousLiked: prevLiked
        });

        API.setState({
          isLiked: state.isLiked,
          count: state.count
        });
      });

      // Handle count click (show likers)
      likeCount.addEventListener('click', (e) => {
        if (state.count > 0) {
          e.stopPropagation();
          API.emitOutput('likers.clicked', {
            target: state.target,
            count: state.count
          });
        }
      });

      // Initialize
      API.onMount(function(context) {
        const saved = context.state || {};
        Object.assign(state, {
          target: saved.target || null,
          isLiked: saved.isLiked || false,
          count: saved.count || 0,
          style: saved.style || 'compact',
          showCount: saved.showCount !== false,
          size: saved.size || 'md',
          color: saved.color || null,
          disabled: saved.disabled || false
        });

        render();
        API.log('LikeButtonWidget mounted');
      });

      // Input handlers
      API.onInput('target.set', function(target) {
        state.target = typeof target === 'string'
          ? { type: 'canvas', id: target }
          : target;
        API.setState({ target: state.target });
      });

      API.onInput('state.set', function(data) {
        if (typeof data === 'object') {
          if (data.isLiked !== undefined) state.isLiked = data.isLiked;
          if (data.count !== undefined) state.count = data.count;
        }
        render();
        API.setState({ isLiked: state.isLiked, count: state.count });
      });

      API.onInput('data.set', function(data) {
        if (typeof data === 'object') {
          if (data.target) state.target = data.target;
          if (data.isLiked !== undefined) state.isLiked = data.isLiked;
          if (data.count !== undefined) state.count = data.count;
          if (data.style) state.style = data.style;
          if (data.showCount !== undefined) state.showCount = data.showCount;
          if (data.size) state.size = data.size;
          if (data.color) state.color = data.color;
          if (data.disabled !== undefined) state.disabled = data.disabled;
        }
        render();
        API.setState(state);
      });

      // Real-time events
      API.on('social:like-toggled', function(payload) {
        if (payload.target?.id === state.target?.id && payload.target?.type === state.target?.type) {
          state.count = payload.count;
          // Only update isLiked if the event is for another user
          // to avoid overwriting our optimistic update
          if (payload.userId && payload.userId !== 'current-user') {
            // Another user liked/unliked
            render();
          }
        }
      });

      API.onDestroy(function() {
        API.log('LikeButtonWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const LikeButtonWidget: BuiltinWidget = {
  manifest: LikeButtonWidgetManifest,
  html: LikeButtonWidgetHTML,
};

/**
 * StickerNest v5 - Activity Feed Widget (Phase 6)
 * ================================================
 *
 * A social widget that displays a stream of activity events including
 * canvas creations, likes, follows, comments, and collaborations.
 * Supports real-time updates and filtering.
 *
 * ## Features
 * - Real-time activity stream updates
 * - Grouped activities (e.g., "5 people liked your canvas")
 * - Filterable by activity type
 * - Click to navigate to activity target
 * - Unseen activity indicator
 * - Infinite scroll pagination
 * - Rich activity cards with thumbnails
 *
 * ## Data Binding
 *
 * Inputs:
 * - activities: ActivityItem[] - Activity feed data
 * - filter: ActivityFeedFilter - Filter options
 * - refresh: trigger - Refresh feed
 *
 * Outputs:
 * - activityClicked: { activity } - Activity item clicked
 * - userClicked: { userId } - Actor clicked
 * - targetClicked: { target } - Activity target clicked
 * - filterChanged: { filter } - Filter updated
 *
 * ## Events
 *
 * Subscribes to:
 * - social:activity-new
 * - social:activity-seen
 *
 * @module social/ActivityFeedWidget
 * @version 5.0.0
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const ActivityFeedWidgetManifest: WidgetManifest = {
  id: 'stickernest.activity-feed',
  name: 'Activity Feed',
  version: '5.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Display a stream of social activities with real-time updates.',
  author: 'StickerNest',
  category: 'connect',
  secondaryCategory: 'display',
  tags: ['social', 'activity', 'feed', 'stream', 'notifications', 'v5'],

  inputs: {
    activities: {
      type: 'array',
      portType: 'object[]',
      description: 'Array of activity items',
    },
    filter: {
      type: 'object',
      portType: 'object',
      description: 'Filter options { types, userIds, mentionsOnly, followingOnly }',
    },
    showFilters: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Show filter controls',
      default: true,
    },
    showTimestamps: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Show activity timestamps',
      default: true,
    },
    groupSimilar: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Group similar activities',
      default: true,
    },
    maxItems: {
      type: 'number',
      portType: 'integer',
      description: 'Maximum items to display',
      default: 50,
    },
    compact: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Use compact display mode',
      default: false,
    },
  },

  outputs: {
    activityClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when an activity is clicked',
    },
    userClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when an actor is clicked',
    },
    targetClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when activity target is clicked',
    },
    filterChanged: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when filter changes',
    },
    loadMore: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when more items requested',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['activities.set', 'filter.set', 'data.set', 'refresh'],
    outputs: ['activity.clicked', 'user.clicked', 'target.clicked', 'filter.changed', 'load.more'],
  },

  events: {
    listens: ['social:activity-new', 'social:activity-seen'],
    emits: [],
  },

  permissions: ['social:read', 'social:activity'],

  size: {
    width: 360,
    height: 480,
    minWidth: 280,
    minHeight: 200,
    maxWidth: 600,
    maxHeight: 800,
    scaleMode: 'stretch',
  },

};

export const ActivityFeedWidgetHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Activity Feed</title>
  <style>
    :root {
      --bg-primary: #0f0f19;
      --bg-secondary: #1a1a2e;
      --bg-tertiary: #252538;
      --bg-hover: #2a2a40;
      --text-primary: #e2e8f0;
      --text-secondary: #94a3b8;
      --text-muted: #64748b;
      --accent: #8b5cf6;
      --accent-hover: #7c3aed;
      --accent-light: rgba(139, 92, 246, 0.15);
      --border: rgba(139, 92, 246, 0.2);
      --success: #22c55e;
      --like: #ef4444;
      --follow: #3b82f6;
      --create: #22c55e;
      --comment: #f59e0b;
      --radius: 8px;
      --radius-lg: 12px;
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
      font-size: 14px;
      background: var(--bg-primary);
      color: var(--text-primary);
    }

    .container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      border-radius: var(--radius-lg);
      overflow: hidden;
      border: 1px solid var(--border);
    }

    /* Header */
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 16px;
      background: var(--bg-secondary);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .header-icon {
      width: 20px;
      height: 20px;
      color: var(--accent);
    }

    .header-title {
      font-weight: 600;
      font-size: 15px;
    }

    .unseen-badge {
      background: var(--accent);
      color: white;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 10px;
      display: none;
    }

    .unseen-badge.show {
      display: inline-block;
    }

    /* Filter Bar */
    .filter-bar {
      display: flex;
      gap: 8px;
      padding: 10px 16px;
      background: var(--bg-secondary);
      border-bottom: 1px solid var(--border);
      overflow-x: auto;
      flex-shrink: 0;
    }

    .filter-bar::-webkit-scrollbar {
      display: none;
    }

    .filter-btn {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 6px 12px;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      border-radius: 16px;
      color: var(--text-secondary);
      font-size: 12px;
      cursor: pointer;
      transition: all var(--transition);
      white-space: nowrap;
    }

    .filter-btn:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    .filter-btn.active {
      background: var(--accent-light);
      border-color: var(--accent);
      color: var(--accent);
    }

    .filter-btn svg {
      width: 14px;
      height: 14px;
    }

    /* Activity List */
    .activity-list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
    }

    .activity-list::-webkit-scrollbar {
      width: 6px;
    }

    .activity-list::-webkit-scrollbar-track {
      background: transparent;
    }

    .activity-list::-webkit-scrollbar-thumb {
      background: var(--bg-tertiary);
      border-radius: 3px;
    }

    /* Activity Item */
    .activity {
      display: flex;
      gap: 12px;
      padding: 12px;
      background: var(--bg-secondary);
      border-radius: var(--radius);
      margin-bottom: 8px;
      cursor: pointer;
      transition: all var(--transition);
      animation: fadeIn 0.2s ease;
    }

    .activity:hover {
      background: var(--bg-hover);
    }

    .activity.unseen {
      border-left: 3px solid var(--accent);
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    /* Activity Icon */
    .activity-icon {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .activity-icon svg {
      width: 20px;
      height: 20px;
    }

    .activity-icon.like {
      background: rgba(239, 68, 68, 0.15);
      color: var(--like);
    }

    .activity-icon.follow {
      background: rgba(59, 130, 246, 0.15);
      color: var(--follow);
    }

    .activity-icon.comment {
      background: rgba(245, 158, 11, 0.15);
      color: var(--comment);
    }

    .activity-icon.create {
      background: rgba(34, 197, 94, 0.15);
      color: var(--create);
    }

    .activity-icon.canvas {
      background: var(--accent-light);
      color: var(--accent);
    }

    /* Activity Content */
    .activity-content {
      flex: 1;
      min-width: 0;
    }

    .activity-text {
      font-size: 13px;
      color: var(--text-secondary);
      line-height: 1.4;
      margin-bottom: 4px;
    }

    .activity-text .actor {
      font-weight: 600;
      color: var(--text-primary);
      cursor: pointer;
    }

    .activity-text .actor:hover {
      color: var(--accent);
    }

    .activity-text .target {
      font-weight: 500;
      color: var(--text-primary);
      cursor: pointer;
    }

    .activity-text .target:hover {
      color: var(--accent);
      text-decoration: underline;
    }

    .activity-text .verb {
      color: var(--text-muted);
    }

    .activity-time {
      font-size: 11px;
      color: var(--text-muted);
    }

    /* Activity Thumbnail */
    .activity-thumbnail {
      width: 48px;
      height: 48px;
      border-radius: 6px;
      background: var(--bg-tertiary);
      overflow: hidden;
      flex-shrink: 0;
    }

    .activity-thumbnail img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    /* Grouped Activities */
    .activity.grouped .actors-stack {
      display: flex;
      margin-top: 8px;
    }

    .actors-stack .actor-avatar {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: var(--bg-tertiary);
      border: 2px solid var(--bg-secondary);
      margin-left: -8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      color: var(--accent);
      overflow: hidden;
    }

    .actors-stack .actor-avatar:first-child {
      margin-left: 0;
    }

    .actors-stack .actor-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .actors-stack .more-count {
      background: var(--bg-tertiary);
      color: var(--text-muted);
    }

    /* Empty State */
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100%;
      padding: 32px;
      text-align: center;
      color: var(--text-muted);
    }

    .empty-state svg {
      width: 48px;
      height: 48px;
      margin-bottom: 12px;
      opacity: 0.5;
    }

    .empty-state p {
      font-size: 13px;
      line-height: 1.5;
    }

    /* Load More */
    .load-more {
      display: flex;
      justify-content: center;
      padding: 16px;
    }

    .load-more-btn {
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      color: var(--text-secondary);
      padding: 8px 20px;
      border-radius: 20px;
      font-size: 13px;
      cursor: pointer;
      transition: all var(--transition);
    }

    .load-more-btn:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    /* Compact Mode */
    .container.compact .activity {
      padding: 8px;
      gap: 10px;
    }

    .container.compact .activity-icon {
      width: 32px;
      height: 32px;
    }

    .container.compact .activity-icon svg {
      width: 16px;
      height: 16px;
    }

    .container.compact .activity-text {
      font-size: 12px;
    }

    .container.compact .activity-thumbnail {
      width: 36px;
      height: 36px;
    }

    /* Date Dividers */
    .date-divider {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 16px;
      margin: 8px 0;
    }

    .date-divider::before,
    .date-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--border);
    }

    .date-divider span {
      font-size: 11px;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
  </style>
</head>
<body>
  <div class="container" id="container">
    <div class="header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
        </svg>
        <span class="header-title">Activity</span>
        <span class="unseen-badge" id="unseenBadge">0</span>
      </div>
    </div>

    <div class="filter-bar" id="filterBar">
      <button class="filter-btn active" data-filter="all">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="12" cy="12" r="10"/>
        </svg>
        All
      </button>
      <button class="filter-btn" data-filter="likes">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
        </svg>
        Likes
      </button>
      <button class="filter-btn" data-filter="follows">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
          <circle cx="8.5" cy="7" r="4"/>
          <line x1="20" y1="8" x2="20" y2="14"/>
          <line x1="23" y1="11" x2="17" y2="11"/>
        </svg>
        Follows
      </button>
      <button class="filter-btn" data-filter="comments">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
        Comments
      </button>
      <button class="filter-btn" data-filter="canvases">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="3" y="3" width="18" height="18" rx="2"/>
        </svg>
        Canvases
      </button>
    </div>

    <div class="activity-list" id="activityList">
      <div class="empty-state" id="emptyState">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
        </svg>
        <p>No activity yet.<br>Your feed will show updates when things happen!</p>
      </div>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // State
      let state = {
        activities: [],
        filter: { types: null },
        showFilters: true,
        showTimestamps: true,
        groupSimilar: true,
        maxItems: 50,
        compact: false,
        unseenCount: 0,
        lastSeenId: null,
        hasMore: false
      };

      // DOM Elements
      const container = document.getElementById('container');
      const activityList = document.getElementById('activityList');
      const emptyState = document.getElementById('emptyState');
      const filterBar = document.getElementById('filterBar');
      const unseenBadge = document.getElementById('unseenBadge');
      const filterBtns = filterBar.querySelectorAll('.filter-btn');

      // Activity type mapping
      const activityIcons = {
        like_added: { icon: 'like', svg: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>' },
        follow_added: { icon: 'follow', svg: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>' },
        comment_added: { icon: 'comment', svg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>' },
        canvas_created: { icon: 'create', svg: '<rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/>' },
        canvas_published: { icon: 'canvas', svg: '<rect x="3" y="3" width="18" height="18" rx="2"/><polyline points="17 8 12 13 7 8"/>' },
        canvas_updated: { icon: 'canvas', svg: '<rect x="3" y="3" width="18" height="18" rx="2"/>' },
        widget_added: { icon: 'canvas', svg: '<rect x="3" y="3" width="18" height="18" rx="2"/><rect x="7" y="7" width="10" height="10" rx="1"/>' },
        user_joined: { icon: 'follow', svg: '<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>' },
        collaboration_started: { icon: 'follow', svg: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' }
      };

      // Utility: Time ago
      function timeAgo(timestamp) {
        const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);
        if (seconds < 60) return 'just now';
        if (seconds < 3600) return Math.floor(seconds / 60) + 'm';
        if (seconds < 86400) return Math.floor(seconds / 3600) + 'h';
        if (seconds < 604800) return Math.floor(seconds / 86400) + 'd';
        return new Date(timestamp).toLocaleDateString();
      }

      // Utility: Get initials
      function getInitials(name) {
        if (!name) return '?';
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
      }

      // Utility: Escape HTML
      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text || '';
        return div.innerHTML;
      }

      // Filter activities
      function filterActivities(activities) {
        if (!state.filter.types || state.filter.types.length === 0) {
          return activities;
        }

        const filterMap = {
          likes: ['like_added'],
          follows: ['follow_added', 'user_joined'],
          comments: ['comment_added'],
          canvases: ['canvas_created', 'canvas_published', 'canvas_updated', 'widget_added']
        };

        const allowedTypes = state.filter.types.flatMap(t => filterMap[t] || [t]);
        return activities.filter(a => allowedTypes.includes(a.type));
      }

      // Create activity element
      function createActivityElement(activity) {
        const div = document.createElement('div');
        const iconData = activityIcons[activity.type] || { icon: 'canvas', svg: '<circle cx="12" cy="12" r="10"/>' };
        const isUnseen = !activity.isSeen && (!state.lastSeenId || activity.id > state.lastSeenId);

        div.className = 'activity' + (isUnseen ? ' unseen' : '') + (activity.grouped ? ' grouped' : '');
        div.dataset.id = activity.id;

        const actor = activity.actor || { displayName: 'Someone' };
        const target = activity.target;

        // Build activity text
        let activityText = '';
        activityText += '<span class="actor" data-user-id="' + escapeHtml(actor.id || '') + '">' + escapeHtml(actor.displayName) + '</span>';
        activityText += ' <span class="verb">' + escapeHtml(activity.verb || 'did something') + '</span>';
        if (target && target.name) {
          activityText += ' <span class="target" data-target-type="' + escapeHtml(target.type) + '" data-target-id="' + escapeHtml(target.id) + '">' + escapeHtml(target.name) + '</span>';
        }

        // Thumbnail
        let thumbnailHtml = '';
        if (target && target.thumbnailUrl) {
          thumbnailHtml = '<div class="activity-thumbnail"><img src="' + escapeHtml(target.thumbnailUrl) + '" alt="" /></div>';
        }

        // Grouped actors
        let groupedHtml = '';
        if (activity.grouped && activity.grouped.actors) {
          const actors = activity.grouped.actors.slice(0, 5);
          const moreCount = activity.grouped.count - actors.length;

          groupedHtml = '<div class="actors-stack">';
          actors.forEach(a => {
            if (a.avatarUrl) {
              groupedHtml += '<div class="actor-avatar"><img src="' + escapeHtml(a.avatarUrl) + '" alt="" /></div>';
            } else {
              groupedHtml += '<div class="actor-avatar">' + getInitials(a.displayName) + '</div>';
            }
          });
          if (moreCount > 0) {
            groupedHtml += '<div class="actor-avatar more-count">+' + moreCount + '</div>';
          }
          groupedHtml += '</div>';
        }

        div.innerHTML = \`
          <div class="activity-icon \${iconData.icon}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              \${iconData.svg}
            </svg>
          </div>
          <div class="activity-content">
            <div class="activity-text">\${activityText}</div>
            \${state.showTimestamps ? '<div class="activity-time">' + timeAgo(activity.timestamp) + '</div>' : ''}
            \${groupedHtml}
          </div>
          \${thumbnailHtml}
        \`;

        // Event handlers
        div.addEventListener('click', () => {
          API.emitOutput('activity.clicked', { activity });
        });

        const actorEl = div.querySelector('.actor');
        if (actorEl) {
          actorEl.addEventListener('click', (e) => {
            e.stopPropagation();
            API.emitOutput('user.clicked', {
              userId: actor.id,
              displayName: actor.displayName
            });
          });
        }

        const targetEl = div.querySelector('.target');
        if (targetEl) {
          targetEl.addEventListener('click', (e) => {
            e.stopPropagation();
            API.emitOutput('target.clicked', {
              type: target.type,
              id: target.id,
              name: target.name
            });
          });
        }

        return div;
      }

      // Render
      function render() {
        container.classList.toggle('compact', state.compact);
        filterBar.style.display = state.showFilters ? 'flex' : 'none';

        // Update unseen badge
        const unseenCount = state.activities.filter(a => !a.isSeen).length;
        unseenBadge.textContent = unseenCount;
        unseenBadge.classList.toggle('show', unseenCount > 0);

        // Filter and limit activities
        const filtered = filterActivities(state.activities).slice(0, state.maxItems);

        if (filtered.length === 0) {
          emptyState.style.display = 'flex';
          // Clear existing items
          Array.from(activityList.children).forEach(child => {
            if (child.id !== 'emptyState') child.remove();
          });
          return;
        }

        emptyState.style.display = 'none';

        // Build activity list
        const fragment = document.createDocumentFragment();
        filtered.forEach(activity => {
          fragment.appendChild(createActivityElement(activity));
        });

        // Clear and rebuild
        Array.from(activityList.children).forEach(child => {
          if (child.id !== 'emptyState') child.remove();
        });
        activityList.appendChild(fragment);
      }

      // Filter click handlers
      filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          const filter = btn.dataset.filter;

          // Update active state
          filterBtns.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');

          // Update filter
          if (filter === 'all') {
            state.filter.types = null;
          } else {
            state.filter.types = [filter];
          }

          render();
          API.emitOutput('filter.changed', { filter: state.filter });
          API.setState({ filter: state.filter });
        });
      });

      // Infinite scroll
      activityList.addEventListener('scroll', () => {
        if (activityList.scrollHeight - activityList.scrollTop <= activityList.clientHeight + 100) {
          if (state.hasMore) {
            API.emitOutput('load.more', {
              cursor: state.activities[state.activities.length - 1]?.id
            });
          }
        }
      });

      // Initialize
      API.onMount(function(context) {
        const saved = context.state || {};
        Object.assign(state, {
          activities: saved.activities || [],
          filter: saved.filter || { types: null },
          showFilters: saved.showFilters !== false,
          showTimestamps: saved.showTimestamps !== false,
          groupSimilar: saved.groupSimilar !== false,
          maxItems: saved.maxItems || 50,
          compact: saved.compact || false,
          lastSeenId: saved.lastSeenId || null,
          hasMore: saved.hasMore || false
        });

        // Apply active filter button
        if (state.filter.types && state.filter.types.length > 0) {
          filterBtns.forEach(btn => {
            btn.classList.toggle('active', state.filter.types.includes(btn.dataset.filter));
          });
        }

        render();
        API.log('ActivityFeedWidget mounted');
      });

      // Input handlers
      API.onInput('activities.set', function(activities) {
        if (Array.isArray(activities)) {
          state.activities = activities;
          render();
          API.setState({ activities: state.activities });
        }
      });

      API.onInput('filter.set', function(filter) {
        if (typeof filter === 'object') {
          state.filter = { ...state.filter, ...filter };
          render();
          API.setState({ filter: state.filter });
        }
      });

      API.onInput('data.set', function(data) {
        if (typeof data === 'object') {
          if (data.activities) state.activities = data.activities;
          if (data.filter) state.filter = data.filter;
          if (data.showFilters !== undefined) state.showFilters = data.showFilters;
          if (data.showTimestamps !== undefined) state.showTimestamps = data.showTimestamps;
          if (data.groupSimilar !== undefined) state.groupSimilar = data.groupSimilar;
          if (data.maxItems !== undefined) state.maxItems = data.maxItems;
          if (data.compact !== undefined) state.compact = data.compact;
          if (data.hasMore !== undefined) state.hasMore = data.hasMore;
        }
        render();
        API.setState(state);
      });

      API.onInput('refresh', function() {
        render();
        API.log('Activity feed refreshed');
      });

      // Real-time events
      API.on('social:activity-new', function(payload) {
        if (payload.activity) {
          // Add to beginning of list
          state.activities.unshift(payload.activity);
          // Limit to maxItems
          if (state.activities.length > state.maxItems) {
            state.activities = state.activities.slice(0, state.maxItems);
          }
          render();
          API.setState({ activities: state.activities });
        }
      });

      API.on('social:activity-seen', function(payload) {
        if (payload.activityIds) {
          payload.activityIds.forEach(id => {
            const activity = state.activities.find(a => a.id === id);
            if (activity) {
              activity.isSeen = true;
            }
          });
          if (payload.activityIds.length > 0) {
            state.lastSeenId = payload.activityIds[payload.activityIds.length - 1];
          }
          render();
        }
      });

      API.onDestroy(function() {
        API.log('ActivityFeedWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const ActivityFeedWidget: BuiltinWidget = {
  manifest: ActivityFeedWidgetManifest,
  html: ActivityFeedWidgetHTML,
};

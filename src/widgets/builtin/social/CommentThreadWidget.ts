/**
 * StickerNest v5 - Comment Thread Widget (Phase 6)
 * =================================================
 *
 * A first-class social widget that displays threaded comments for any target
 * (canvas, sticker, or widget). Connects to platform social services via
 * data binding and receives real-time updates.
 *
 * ## Features
 * - Threaded comment display with configurable depth
 * - Real-time comment updates via event subscription
 * - Like/reply interactions
 * - Mention support with @username
 * - Markdown content rendering
 * - Infinite scroll pagination
 *
 * ## Data Binding
 *
 * Inputs:
 * - target: CommentTarget - Set the comment target
 * - comments: Comment[] - Bind comment data
 * - refresh: trigger - Refresh comments
 *
 * Outputs:
 * - commentAdded: Comment - New comment submitted
 * - commentLiked: { commentId, liked } - Comment liked/unliked
 * - userClicked: SocialUser - User avatar/name clicked
 * - replyStarted: { commentId } - Reply mode started
 *
 * ## Events
 *
 * Subscribes to:
 * - social:comment-new
 * - social:comment-updated
 * - social:comment-deleted
 * - social:comment-liked
 *
 * @module social/CommentThreadWidget
 * @version 5.0.0
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const CommentThreadWidgetManifest: WidgetManifest = {
  id: 'stickernest.comment-thread',
  name: 'Comment Thread',
  version: '5.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Display threaded comments for any canvas, widget, or sticker with real-time updates.',
  author: 'StickerNest',
  category: 'connect',
  secondaryCategory: 'display',
  tags: ['social', 'comments', 'thread', 'discussion', 'community', 'v5'],

  inputs: {
    target: {
      type: 'object',
      portType: 'object',
      description: 'Comment target { type: "canvas"|"widget"|"sticker", id: string }',
      required: true,
    },
    comments: {
      type: 'array',
      portType: 'object[]',
      description: 'Array of comments to display (data binding)',
    },
    currentUserId: {
      type: 'string',
      portType: 'string',
      description: 'Current user ID for highlighting own comments',
    },
    maxDepth: {
      type: 'number',
      portType: 'integer',
      description: 'Maximum reply depth (default: 3)',
      default: 3,
    },
    sortOrder: {
      type: 'string',
      portType: 'enum:newest,oldest,popular',
      description: 'Comment sort order',
      default: 'newest',
    },
    allowReplies: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Whether to allow replies',
      default: true,
    },
    compact: {
      type: 'boolean',
      portType: 'boolean',
      description: 'Use compact display mode',
      default: false,
    },
  },

  outputs: {
    commentAdded: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when a comment is submitted',
    },
    commentLiked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when a comment is liked/unliked',
    },
    commentDeleted: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when a comment is deleted',
    },
    userClicked: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when a user avatar or name is clicked',
    },
    replyStarted: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when reply mode is started',
    },
    threadLoaded: {
      type: 'object',
      portType: 'object',
      description: 'Emitted when thread is loaded with stats',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  io: {
    inputs: ['target.set', 'comments.set', 'refresh', 'data.set'],
    outputs: ['comment.added', 'comment.liked', 'comment.deleted', 'user.clicked', 'reply.started', 'thread.loaded'],
  },

  events: {
    listens: ['social:comment-new', 'social:comment-updated', 'social:comment-deleted', 'social:comment-liked'],
    emits: ['social:comment-submitted'],
  },

  permissions: ['social:read', 'social:write'],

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

export const CommentThreadWidgetHTML = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Comment Thread</title>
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
      --error: #ef4444;
      --warning: #f59e0b;
      --like: #ef4444;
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

    .comment-count {
      background: var(--accent);
      color: white;
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 10px;
    }

    .sort-select {
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      color: var(--text-secondary);
      font-size: 12px;
      padding: 4px 8px;
      border-radius: 6px;
      cursor: pointer;
      outline: none;
    }

    .sort-select:hover {
      border-color: var(--accent);
    }

    /* Comments List */
    .comments-list {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
    }

    .comments-list::-webkit-scrollbar {
      width: 6px;
    }

    .comments-list::-webkit-scrollbar-track {
      background: transparent;
    }

    .comments-list::-webkit-scrollbar-thumb {
      background: var(--bg-tertiary);
      border-radius: 3px;
    }

    /* Comment Item */
    .comment {
      display: flex;
      gap: 10px;
      padding: 10px;
      margin-bottom: 8px;
      background: var(--bg-secondary);
      border-radius: var(--radius);
      transition: background var(--transition);
      animation: fadeIn 0.2s ease;
    }

    .comment:hover {
      background: var(--bg-hover);
    }

    .comment.own-comment {
      border-left: 2px solid var(--accent);
    }

    .comment.reply {
      margin-left: 32px;
      background: var(--bg-tertiary);
    }

    .comment.reply.depth-2 {
      margin-left: 52px;
    }

    .comment.reply.depth-3 {
      margin-left: 68px;
    }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-4px); }
      to { opacity: 1; transform: translateY(0); }
    }

    /* Avatar */
    .avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--bg-tertiary);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 600;
      color: var(--accent);
      flex-shrink: 0;
      cursor: pointer;
      overflow: hidden;
      transition: transform var(--transition);
    }

    .avatar:hover {
      transform: scale(1.1);
    }

    .avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .comment.reply .avatar {
      width: 28px;
      height: 28px;
      font-size: 11px;
    }

    /* Comment Body */
    .comment-body {
      flex: 1;
      min-width: 0;
    }

    .comment-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }

    .comment-author {
      font-weight: 600;
      font-size: 13px;
      cursor: pointer;
      transition: color var(--transition);
    }

    .comment-author:hover {
      color: var(--accent);
    }

    .comment-author .badge {
      font-size: 10px;
      padding: 1px 5px;
      border-radius: 4px;
      margin-left: 4px;
      font-weight: 500;
    }

    .badge.creator {
      background: var(--accent-light);
      color: var(--accent);
    }

    .badge.verified {
      background: rgba(34, 197, 94, 0.15);
      color: var(--success);
    }

    .comment-time {
      font-size: 11px;
      color: var(--text-muted);
    }

    .comment-content {
      font-size: 13px;
      line-height: 1.5;
      color: var(--text-secondary);
      word-break: break-word;
      white-space: pre-wrap;
    }

    .comment-content .mention {
      color: var(--accent);
      font-weight: 500;
      cursor: pointer;
    }

    /* Comment Actions */
    .comment-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 8px;
    }

    .action-btn {
      display: flex;
      align-items: center;
      gap: 4px;
      background: none;
      border: none;
      color: var(--text-muted);
      font-size: 12px;
      cursor: pointer;
      padding: 4px 8px;
      border-radius: 4px;
      transition: all var(--transition);
    }

    .action-btn:hover {
      background: var(--bg-tertiary);
      color: var(--text-primary);
    }

    .action-btn.liked {
      color: var(--like);
    }

    .action-btn.liked:hover {
      color: var(--like);
    }

    .action-btn svg {
      width: 14px;
      height: 14px;
    }

    .action-btn.delete:hover {
      color: var(--error);
    }

    /* Compose Area */
    .compose {
      padding: 12px 16px;
      background: var(--bg-secondary);
      border-top: 1px solid var(--border);
      flex-shrink: 0;
    }

    .replying-to {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      color: var(--accent);
      margin-bottom: 8px;
      padding: 6px 10px;
      background: var(--accent-light);
      border-radius: 6px;
    }

    .replying-to .cancel-reply {
      margin-left: auto;
      background: none;
      border: none;
      color: var(--text-secondary);
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
    }

    .replying-to .cancel-reply:hover {
      color: var(--text-primary);
    }

    .compose-row {
      display: flex;
      gap: 10px;
    }

    .compose-input {
      flex: 1;
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      border-radius: 20px;
      padding: 10px 16px;
      color: var(--text-primary);
      font-size: 13px;
      outline: none;
      transition: border-color var(--transition);
      resize: none;
      min-height: 40px;
      max-height: 100px;
      font-family: inherit;
    }

    .compose-input:focus {
      border-color: var(--accent);
    }

    .compose-input::placeholder {
      color: var(--text-muted);
    }

    .send-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: var(--accent);
      border: none;
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all var(--transition);
      flex-shrink: 0;
    }

    .send-btn:hover:not(:disabled) {
      background: var(--accent-hover);
      transform: scale(1.05);
    }

    .send-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    .send-btn svg {
      width: 18px;
      height: 18px;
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

    /* Loading State */
    .loading {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }

    .spinner {
      width: 24px;
      height: 24px;
      border: 2px solid var(--bg-tertiary);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Load More */
    .load-more {
      display: flex;
      justify-content: center;
      padding: 12px;
    }

    .load-more-btn {
      background: var(--bg-tertiary);
      border: 1px solid var(--border);
      color: var(--text-secondary);
      padding: 8px 16px;
      border-radius: 6px;
      font-size: 12px;
      cursor: pointer;
      transition: all var(--transition);
    }

    .load-more-btn:hover {
      background: var(--bg-hover);
      color: var(--text-primary);
    }

    /* Compact Mode */
    .container.compact .comment {
      padding: 8px;
      margin-bottom: 4px;
    }

    .container.compact .avatar {
      width: 28px;
      height: 28px;
      font-size: 11px;
    }

    .container.compact .comment-content {
      font-size: 12px;
    }

    .container.compact .compose {
      padding: 8px 12px;
    }
  </style>
</head>
<body>
  <div class="container" id="container">
    <div class="header">
      <div class="header-left">
        <svg class="header-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
        <span class="header-title">Comments</span>
        <span class="comment-count" id="commentCount">0</span>
      </div>
      <select class="sort-select" id="sortSelect">
        <option value="newest">Newest</option>
        <option value="oldest">Oldest</option>
        <option value="popular">Popular</option>
      </select>
    </div>

    <div class="comments-list" id="commentsList">
      <div class="empty-state" id="emptyState">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
        <p>No comments yet.<br>Be the first to share your thoughts!</p>
      </div>
    </div>

    <div class="compose">
      <div class="replying-to" id="replyingTo" style="display: none;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="9 14 4 9 9 4"/>
          <path d="M20 20v-7a4 4 0 0 0-4-4H4"/>
        </svg>
        <span>Replying to <strong id="replyingToName"></strong></span>
        <button class="cancel-reply" id="cancelReply">&times;</button>
      </div>
      <div class="compose-row">
        <textarea class="compose-input" id="commentInput" placeholder="Write a comment..." rows="1"></textarea>
        <button class="send-btn" id="sendBtn" disabled>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
          </svg>
        </button>
      </div>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // State
      let state = {
        target: null,
        comments: [],
        currentUserId: null,
        maxDepth: 3,
        sortOrder: 'newest',
        allowReplies: true,
        compact: false,
        replyingTo: null,
        isLoading: false,
        hasMore: false,
        cursor: null
      };

      // DOM Elements
      const container = document.getElementById('container');
      const commentsList = document.getElementById('commentsList');
      const emptyState = document.getElementById('emptyState');
      const commentCount = document.getElementById('commentCount');
      const sortSelect = document.getElementById('sortSelect');
      const commentInput = document.getElementById('commentInput');
      const sendBtn = document.getElementById('sendBtn');
      const replyingToEl = document.getElementById('replyingTo');
      const replyingToName = document.getElementById('replyingToName');
      const cancelReply = document.getElementById('cancelReply');

      // Utility: Format time ago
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
        div.textContent = text;
        return div.innerHTML;
      }

      // Utility: Process mentions
      function processMentions(content) {
        return escapeHtml(content).replace(
          /@(\\w+)/g,
          '<span class="mention" data-username="$1">@$1</span>'
        );
      }

      // Sort comments
      function sortComments(comments) {
        const sorted = [...comments];
        switch (state.sortOrder) {
          case 'oldest':
            sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
            break;
          case 'popular':
            sorted.sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
            break;
          case 'newest':
          default:
            sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }
        return sorted;
      }

      // Build comment tree
      function buildTree(comments) {
        const roots = [];
        const byParent = {};

        comments.forEach(comment => {
          if (!comment.parentId) {
            roots.push({ ...comment, replies: [] });
          } else {
            if (!byParent[comment.parentId]) {
              byParent[comment.parentId] = [];
            }
            byParent[comment.parentId].push(comment);
          }
        });

        function addReplies(node, depth = 0) {
          if (depth >= state.maxDepth) return;
          const replies = byParent[node.id] || [];
          node.replies = sortComments(replies).map(r => {
            const replyNode = { ...r, replies: [], depth: depth + 1 };
            addReplies(replyNode, depth + 1);
            return replyNode;
          });
        }

        return sortComments(roots).map(r => {
          addReplies(r, 0);
          return r;
        });
      }

      // Create comment element
      function createCommentElement(comment) {
        const div = document.createElement('div');
        const isOwn = comment.author?.id === state.currentUserId;
        const depth = comment.depth || 0;

        div.className = 'comment' +
          (comment.parentId ? ' reply' : '') +
          (depth > 0 ? ' depth-' + Math.min(depth, 3) : '') +
          (isOwn ? ' own-comment' : '');
        div.dataset.id = comment.id;

        const author = comment.author || { displayName: 'Anonymous' };
        const avatarContent = author.avatarUrl
          ? '<img src="' + escapeHtml(author.avatarUrl) + '" alt="" />'
          : getInitials(author.displayName);

        let badges = '';
        if (author.role === 'creator') {
          badges += '<span class="badge creator">Creator</span>';
        }
        if (author.isVerified) {
          badges += '<span class="badge verified">Verified</span>';
        }

        const likeIcon = comment.isLiked
          ? '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>';

        div.innerHTML = \`
          <div class="avatar" data-user-id="\${escapeHtml(author.id || '')}">\${avatarContent}</div>
          <div class="comment-body">
            <div class="comment-header">
              <span class="comment-author" data-user-id="\${escapeHtml(author.id || '')}">
                \${escapeHtml(author.displayName || 'Anonymous')}\${badges}
              </span>
              <span class="comment-time">\${timeAgo(comment.createdAt)}</span>
            </div>
            <div class="comment-content">\${processMentions(comment.content || '')}</div>
            <div class="comment-actions">
              <button class="action-btn like-btn \${comment.isLiked ? 'liked' : ''}" data-id="\${escapeHtml(comment.id)}">
                \${likeIcon}
                <span>\${comment.likeCount || 0}</span>
              </button>
              \${state.allowReplies && depth < state.maxDepth ? \`
                <button class="action-btn reply-btn" data-id="\${escapeHtml(comment.id)}" data-name="\${escapeHtml(author.displayName || 'Anonymous')}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="9 14 4 9 9 4"/>
                    <path d="M20 20v-7a4 4 0 0 0-4-4H4"/>
                  </svg>
                  Reply
                </button>
              \` : ''}
              \${isOwn ? \`
                <button class="action-btn delete" data-id="\${escapeHtml(comment.id)}">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  </svg>
                </button>
              \` : ''}
            </div>
          </div>
        \`;

        // Event handlers
        div.querySelector('.avatar').addEventListener('click', () => handleUserClick(author));
        div.querySelector('.comment-author').addEventListener('click', () => handleUserClick(author));
        div.querySelector('.like-btn').addEventListener('click', () => handleLike(comment));

        const replyBtn = div.querySelector('.reply-btn');
        if (replyBtn) {
          replyBtn.addEventListener('click', () => handleReply(comment));
        }

        const deleteBtn = div.querySelector('.delete');
        if (deleteBtn) {
          deleteBtn.addEventListener('click', () => handleDelete(comment));
        }

        // Mention click handlers
        div.querySelectorAll('.mention').forEach(mention => {
          mention.addEventListener('click', () => {
            const username = mention.dataset.username;
            API.emitOutput('user.clicked', { username });
          });
        });

        return div;
      }

      // Render comments
      function render() {
        container.classList.toggle('compact', state.compact);

        const tree = buildTree(state.comments);
        const totalCount = state.comments.length;
        commentCount.textContent = totalCount;
        sortSelect.value = state.sortOrder;

        if (totalCount === 0) {
          emptyState.style.display = 'flex';
          // Clear existing comments but keep empty state
          Array.from(commentsList.children).forEach(child => {
            if (child.id !== 'emptyState') child.remove();
          });
          return;
        }

        emptyState.style.display = 'none';

        // Clear and rebuild
        const fragment = document.createDocumentFragment();

        function renderNode(node) {
          fragment.appendChild(createCommentElement(node));
          if (node.replies) {
            node.replies.forEach(renderNode);
          }
        }

        tree.forEach(renderNode);

        // Clear existing (except empty state)
        Array.from(commentsList.children).forEach(child => {
          if (child.id !== 'emptyState') child.remove();
        });

        commentsList.appendChild(fragment);
      }

      // Handle user click
      function handleUserClick(user) {
        API.emitOutput('user.clicked', {
          userId: user.id,
          username: user.username,
          displayName: user.displayName
        });
      }

      // Handle like
      function handleLike(comment) {
        const newLiked = !comment.isLiked;
        const prevCount = comment.likeCount || 0;

        // Optimistic update
        comment.isLiked = newLiked;
        comment.likeCount = prevCount + (newLiked ? 1 : -1);
        render();

        API.emitOutput('comment.liked', {
          commentId: comment.id,
          liked: newLiked,
          targetId: state.target?.id,
          targetType: state.target?.type
        });
      }

      // Handle reply
      function handleReply(comment) {
        state.replyingTo = comment.id;
        replyingToName.textContent = comment.author?.displayName || 'Anonymous';
        replyingToEl.style.display = 'flex';
        commentInput.focus();

        API.emitOutput('reply.started', { commentId: comment.id });
      }

      // Handle delete
      function handleDelete(comment) {
        if (confirm('Delete this comment?')) {
          state.comments = state.comments.filter(c => c.id !== comment.id && c.parentId !== comment.id);
          render();

          API.emitOutput('comment.deleted', {
            commentId: comment.id,
            targetId: state.target?.id,
            targetType: state.target?.type
          });

          API.setState({ comments: state.comments });
        }
      }

      // Cancel reply
      cancelReply.addEventListener('click', () => {
        state.replyingTo = null;
        replyingToEl.style.display = 'none';
      });

      // Sort change
      sortSelect.addEventListener('change', () => {
        state.sortOrder = sortSelect.value;
        render();
        API.setState({ sortOrder: state.sortOrder });
      });

      // Input handling
      commentInput.addEventListener('input', () => {
        sendBtn.disabled = commentInput.value.trim().length === 0;
        // Auto-resize
        commentInput.style.height = 'auto';
        commentInput.style.height = Math.min(commentInput.scrollHeight, 100) + 'px';
      });

      commentInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !sendBtn.disabled) {
          e.preventDefault();
          submitComment();
        }
      });

      sendBtn.addEventListener('click', submitComment);

      // Submit comment
      function submitComment() {
        const content = commentInput.value.trim();
        if (!content || !state.target) return;

        const newComment = {
          id: 'temp-' + Date.now(),
          content: content,
          author: {
            id: state.currentUserId || 'current-user',
            displayName: 'You',
            username: 'you'
          },
          target: state.target,
          parentId: state.replyingTo,
          depth: state.replyingTo ? 1 : 0,
          replyCount: 0,
          likeCount: 0,
          isLiked: false,
          createdAt: new Date().toISOString()
        };

        // Optimistic update
        state.comments.push(newComment);
        render();

        // Clear input
        commentInput.value = '';
        commentInput.style.height = 'auto';
        sendBtn.disabled = true;
        state.replyingTo = null;
        replyingToEl.style.display = 'none';

        // Scroll to bottom
        commentsList.scrollTop = commentsList.scrollHeight;

        // Emit event
        API.emitOutput('comment.added', {
          id: newComment.id,
          content: content,
          parentId: newComment.parentId,
          target: state.target
        });

        API.setState({ comments: state.comments });
      }

      // Initialize
      API.onMount(function(context) {
        const saved = context.state || {};
        Object.assign(state, {
          target: saved.target || null,
          comments: saved.comments || [],
          currentUserId: saved.currentUserId || null,
          maxDepth: saved.maxDepth ?? 3,
          sortOrder: saved.sortOrder || 'newest',
          allowReplies: saved.allowReplies !== false,
          compact: saved.compact || false,
          replyingTo: null
        });

        render();
        API.log('CommentThreadWidget mounted for target:', state.target);

        API.emitOutput('thread.loaded', {
          target: state.target,
          commentCount: state.comments.length
        });
      });

      // Input handlers
      API.onInput('target.set', function(target) {
        state.target = typeof target === 'string'
          ? { type: 'canvas', id: target }
          : target;
        state.comments = [];
        state.replyingTo = null;
        replyingToEl.style.display = 'none';
        render();
        API.setState({ target: state.target, comments: [] });
        API.log('Target set:', state.target);
      });

      API.onInput('comments.set', function(comments) {
        if (Array.isArray(comments)) {
          state.comments = comments;
          render();
          API.setState({ comments: state.comments });
        }
      });

      API.onInput('data.set', function(data) {
        if (typeof data === 'object') {
          if (data.target) state.target = data.target;
          if (data.comments) state.comments = data.comments;
          if (data.currentUserId) state.currentUserId = data.currentUserId;
          if (data.maxDepth !== undefined) state.maxDepth = data.maxDepth;
          if (data.sortOrder) state.sortOrder = data.sortOrder;
          if (data.allowReplies !== undefined) state.allowReplies = data.allowReplies;
          if (data.compact !== undefined) state.compact = data.compact;
        }
        render();
        API.setState(state);
      });

      API.onInput('refresh', function() {
        render();
        API.log('Comments refreshed');
      });

      // Real-time event handlers
      API.on('social:comment-new', function(payload) {
        if (payload.target?.id === state.target?.id && payload.target?.type === state.target?.type) {
          if (!state.comments.some(c => c.id === payload.comment.id)) {
            state.comments.push(payload.comment);
            render();
            API.setState({ comments: state.comments });
          }
        }
      });

      API.on('social:comment-updated', function(payload) {
        if (payload.target?.id === state.target?.id) {
          const comment = state.comments.find(c => c.id === payload.commentId);
          if (comment) {
            comment.content = payload.content;
            comment.isEdited = true;
            render();
          }
        }
      });

      API.on('social:comment-deleted', function(payload) {
        if (payload.target?.id === state.target?.id) {
          state.comments = state.comments.filter(c => c.id !== payload.commentId);
          render();
          API.setState({ comments: state.comments });
        }
      });

      API.on('social:comment-liked', function(payload) {
        const comment = state.comments.find(c => c.id === payload.commentId);
        if (comment) {
          comment.likeCount = payload.likeCount;
          if (payload.userId === state.currentUserId) {
            comment.isLiked = payload.liked;
          }
          render();
        }
      });

      API.onDestroy(function() {
        API.log('CommentThreadWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const CommentThreadWidget: BuiltinWidget = {
  manifest: CommentThreadWidgetManifest,
  html: CommentThreadWidgetHTML,
};

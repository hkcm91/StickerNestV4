/**
 * StickerNest v2 - Bucket Widget
 *
 * A vacuum bucket tool that collects entities from the canvas.
 * Features a vacuum cursor mode and a bucket UI for viewing collected items.
 * When vacuum mode is active, clicking entities on the canvas collects them into the bucket.
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

export const BucketWidgetManifest: WidgetManifest = {
  id: 'stickernest.bucket',
  name: 'Bucket',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'A vacuum tool that sucks up canvas entities into a bucket for storage. Click the vacuum to activate, then click entities to collect them.',
  author: 'StickerNest',
  tags: ['bucket', 'vacuum', 'collect', 'storage', 'tool', 'organizer', 'cleanup'],
  inputs: {
    'entity-collected': {
      type: 'object',
      description: 'Entity data when an item is collected (triggered externally)',
    },
    'vacuum-toggle': {
      type: 'boolean',
      description: 'Toggle vacuum mode on/off',
    },
    'clear-bucket': {
      type: 'boolean',
      description: 'Clear all items from the bucket',
    },
  },
  outputs: {
    'vacuum-mode-changed': {
      type: 'boolean',
      description: 'Emitted when vacuum mode is toggled',
    },
    'request-collect': {
      type: 'object',
      description: 'Request to collect a specific entity by ID',
    },
    'release-item': {
      type: 'object',
      description: 'Release an item back to the canvas',
    },
    'bucket-changed': {
      type: 'object',
      description: 'Emitted when bucket contents change (item count, items array)',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  io: {
    inputs: ['entity-collected', 'vacuum-toggle', 'clear-bucket'],
    outputs: ['vacuum-mode-changed', 'request-collect', 'release-item', 'bucket-changed'],
  },
  size: {
    width: 320,
    height: 400,
    minWidth: 280,
    minHeight: 300,
    scaleMode: 'contain',
  },
};

export const BucketWidgetHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: transparent;
    }

    .bucket-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: linear-gradient(145deg, #2a2a3a, #1a1a2a);
      border-radius: 12px;
      overflow: hidden;
      border: 2px solid rgba(139, 92, 246, 0.3);
    }

    /* Header with vacuum control */
    .bucket-header {
      padding: 12px 16px;
      background: linear-gradient(135deg, rgba(139, 92, 246, 0.2), rgba(59, 130, 246, 0.2));
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }

    .header-title {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .bucket-icon {
      font-size: 24px;
    }

    .bucket-title {
      font-size: 16px;
      font-weight: 600;
      color: #fff;
    }

    .item-count {
      font-size: 12px;
      color: rgba(255, 255, 255, 0.6);
      margin-left: 4px;
    }

    /* Vacuum button */
    .vacuum-btn {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 8px 16px;
      background: linear-gradient(135deg, #4a4a6a, #3a3a5a);
      border: 2px solid rgba(139, 92, 246, 0.4);
      border-radius: 8px;
      color: #fff;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .vacuum-btn:hover {
      background: linear-gradient(135deg, #5a5a7a, #4a4a6a);
      border-color: rgba(139, 92, 246, 0.6);
      transform: translateY(-1px);
    }

    .vacuum-btn.active {
      background: linear-gradient(135deg, #8b5cf6, #7c3aed);
      border-color: #a78bfa;
      box-shadow: 0 0 20px rgba(139, 92, 246, 0.4);
      animation: pulse 1.5s infinite;
    }

    .vacuum-btn.active .vacuum-icon {
      animation: suck 0.5s ease-in-out infinite;
    }

    @keyframes pulse {
      0%, 100% { box-shadow: 0 0 20px rgba(139, 92, 246, 0.4); }
      50% { box-shadow: 0 0 30px rgba(139, 92, 246, 0.6); }
    }

    @keyframes suck {
      0%, 100% { transform: scale(1); }
      50% { transform: scale(1.15); }
    }

    .vacuum-icon {
      font-size: 18px;
      transition: transform 0.2s ease;
    }

    /* Bucket content area */
    .bucket-content {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(70px, 1fr));
      gap: 8px;
      align-content: start;
    }

    .bucket-content::-webkit-scrollbar {
      width: 6px;
    }

    .bucket-content::-webkit-scrollbar-track {
      background: rgba(255, 255, 255, 0.05);
      border-radius: 3px;
    }

    .bucket-content::-webkit-scrollbar-thumb {
      background: rgba(139, 92, 246, 0.4);
      border-radius: 3px;
    }

    /* Collected item */
    .collected-item {
      aspect-ratio: 1;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease;
      position: relative;
      overflow: hidden;
    }

    .collected-item:hover {
      background: rgba(139, 92, 246, 0.2);
      border-color: rgba(139, 92, 246, 0.4);
      transform: translateY(-2px);
    }

    .collected-item:hover .item-actions {
      opacity: 1;
    }

    .item-preview {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px;
    }

    .item-preview img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      border-radius: 4px;
    }

    .item-preview .type-icon {
      font-size: 28px;
      opacity: 0.7;
    }

    .item-type-label {
      position: absolute;
      bottom: 4px;
      left: 0;
      right: 0;
      text-align: center;
      font-size: 9px;
      color: rgba(255, 255, 255, 0.5);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    .item-actions {
      position: absolute;
      top: 4px;
      right: 4px;
      opacity: 0;
      transition: opacity 0.2s ease;
    }

    .release-btn {
      width: 20px;
      height: 20px;
      background: rgba(239, 68, 68, 0.8);
      border: none;
      border-radius: 50%;
      color: #fff;
      font-size: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }

    .release-btn:hover {
      background: #ef4444;
      transform: scale(1.1);
    }

    /* Empty state */
    .empty-state {
      grid-column: 1 / -1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 40px 20px;
      text-align: center;
      color: rgba(255, 255, 255, 0.4);
    }

    .empty-icon {
      font-size: 48px;
      margin-bottom: 12px;
      opacity: 0.5;
    }

    .empty-text {
      font-size: 14px;
      margin-bottom: 4px;
    }

    .empty-hint {
      font-size: 12px;
      opacity: 0.7;
    }

    /* Footer with actions */
    .bucket-footer {
      padding: 10px 16px;
      background: rgba(0, 0, 0, 0.2);
      border-top: 1px solid rgba(255, 255, 255, 0.05);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .footer-info {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.5);
    }

    .clear-btn {
      padding: 6px 12px;
      background: rgba(239, 68, 68, 0.2);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: 6px;
      color: #fca5a5;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.2s ease;
    }

    .clear-btn:hover {
      background: rgba(239, 68, 68, 0.3);
      border-color: rgba(239, 68, 68, 0.5);
    }

    .clear-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    /* Collection animation */
    @keyframes collectItem {
      0% {
        transform: scale(0) rotate(-180deg);
        opacity: 0;
      }
      50% {
        transform: scale(1.2) rotate(10deg);
      }
      100% {
        transform: scale(1) rotate(0deg);
        opacity: 1;
      }
    }

    .collected-item.new {
      animation: collectItem 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    }
  </style>
</head>
<body>
  <div class="bucket-container">
    <div class="bucket-header">
      <div class="header-title">
        <span class="bucket-icon">🪣</span>
        <span class="bucket-title">Bucket</span>
        <span class="item-count" id="item-count">(0)</span>
      </div>
      <button class="vacuum-btn" id="vacuum-btn">
        <span class="vacuum-icon">🌀</span>
        <span id="vacuum-label">Vacuum</span>
      </button>
    </div>

    <div class="bucket-content" id="bucket-content">
      <div class="empty-state" id="empty-state">
        <span class="empty-icon">🪣</span>
        <span class="empty-text">Bucket is empty</span>
        <span class="empty-hint">Click vacuum to start collecting</span>
      </div>
    </div>

    <div class="bucket-footer">
      <span class="footer-info" id="footer-info">Click vacuum, then click items to collect</span>
      <button class="clear-btn" id="clear-btn" disabled>Clear All</button>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // DOM elements
      const vacuumBtn = document.getElementById('vacuum-btn');
      const vacuumLabel = document.getElementById('vacuum-label');
      const bucketContent = document.getElementById('bucket-content');
      const emptyState = document.getElementById('empty-state');
      const itemCount = document.getElementById('item-count');
      const footerInfo = document.getElementById('footer-info');
      const clearBtn = document.getElementById('clear-btn');

      // State
      let state = {
        vacuumActive: false,
        collectedItems: []
      };

      // Type icons for different entity types
      const TYPE_ICONS = {
        'image': '🖼️',
        'vector': '✏️',
        'text': '📝',
        'widget': '📦',
        'shape': '⬜',
        'sticker': '⭐',
        'object3d': '🎲',
        'button': '🔘',
        'default': '📄'
      };

      // Get icon for entity type
      function getTypeIcon(type) {
        return TYPE_ICONS[type] || TYPE_ICONS.default;
      }

      // Update UI
      function updateUI() {
        // Update vacuum button state
        if (state.vacuumActive) {
          vacuumBtn.classList.add('active');
          vacuumLabel.textContent = 'Active';
          footerInfo.textContent = 'Click any entity on canvas to collect';
        } else {
          vacuumBtn.classList.remove('active');
          vacuumLabel.textContent = 'Vacuum';
          footerInfo.textContent = 'Click vacuum, then click items to collect';
        }

        // Update item count
        const count = state.collectedItems.length;
        itemCount.textContent = '(' + count + ')';
        clearBtn.disabled = count === 0;

        // Update bucket content
        if (count === 0) {
          emptyState.style.display = 'flex';
        } else {
          emptyState.style.display = 'none';
        }

        // Render collected items (preserve existing ones, only add new)
        renderItems();
      }

      // Render collected items
      function renderItems() {
        // Remove items no longer in state
        const existingIds = new Set(state.collectedItems.map(item => item.id));
        const existingElements = bucketContent.querySelectorAll('.collected-item');
        existingElements.forEach(el => {
          if (!existingIds.has(el.dataset.itemId)) {
            el.remove();
          }
        });

        // Add new items
        state.collectedItems.forEach((item, index) => {
          let element = bucketContent.querySelector('[data-item-id="' + item.id + '"]');
          if (!element) {
            element = createItemElement(item, true);
            bucketContent.appendChild(element);
          }
        });
      }

      // Create item element
      function createItemElement(item, isNew) {
        const div = document.createElement('div');
        div.className = 'collected-item' + (isNew ? ' new' : '');
        div.dataset.itemId = item.id;
        div.title = item.name || item.type || 'Unknown item';

        // Preview content
        const preview = document.createElement('div');
        preview.className = 'item-preview';

        if (item.thumbnail) {
          const img = document.createElement('img');
          img.src = item.thumbnail;
          img.alt = item.name || 'Item preview';
          preview.appendChild(img);
        } else {
          const icon = document.createElement('span');
          icon.className = 'type-icon';
          icon.textContent = getTypeIcon(item.type);
          preview.appendChild(icon);
        }
        div.appendChild(preview);

        // Type label
        const label = document.createElement('div');
        label.className = 'item-type-label';
        label.textContent = item.type || 'item';
        div.appendChild(label);

        // Actions
        const actions = document.createElement('div');
        actions.className = 'item-actions';

        const releaseBtn = document.createElement('button');
        releaseBtn.className = 'release-btn';
        releaseBtn.textContent = '↩';
        releaseBtn.title = 'Release back to canvas';
        releaseBtn.addEventListener('click', function(e) {
          e.stopPropagation();
          releaseItem(item);
        });
        actions.appendChild(releaseBtn);
        div.appendChild(actions);

        // Click to select/inspect
        div.addEventListener('click', function() {
          API.emit('item-selected', { item: item });
        });

        // Remove 'new' class after animation
        if (isNew) {
          setTimeout(function() {
            div.classList.remove('new');
          }, 500);
        }

        return div;
      }

      // Toggle vacuum mode
      function toggleVacuum() {
        state.vacuumActive = !state.vacuumActive;
        API.setState(state);
        API.emitOutput('vacuum-mode-changed', state.vacuumActive);
        API.emit('vacuum:mode', { active: state.vacuumActive });
        updateUI();
        API.log('Vacuum mode: ' + (state.vacuumActive ? 'ON' : 'OFF'));
      }

      // Collect an entity
      function collectEntity(entityData) {
        // Check if already collected
        if (state.collectedItems.some(item => item.id === entityData.id)) {
          API.log('Item already in bucket: ' + entityData.id);
          return;
        }

        // Add to collection
        const item = {
          id: entityData.id,
          type: entityData.type || 'unknown',
          name: entityData.name || entityData.type || 'Unnamed',
          thumbnail: entityData.thumbnail || null,
          data: entityData,
          collectedAt: Date.now()
        };

        state.collectedItems.push(item);
        API.setState(state);

        // Emit bucket changed event
        API.emitOutput('bucket-changed', {
          count: state.collectedItems.length,
          items: state.collectedItems.map(i => ({ id: i.id, type: i.type, name: i.name }))
        });

        updateUI();
        API.log('Collected: ' + item.name + ' (' + item.type + ')');
      }

      // Release an item back to canvas
      function releaseItem(item) {
        const index = state.collectedItems.findIndex(i => i.id === item.id);
        if (index === -1) return;

        // Remove from collection
        state.collectedItems.splice(index, 1);
        API.setState(state);

        // Emit release event
        API.emitOutput('release-item', {
          id: item.id,
          type: item.type,
          data: item.data
        });

        // Emit bucket changed event
        API.emitOutput('bucket-changed', {
          count: state.collectedItems.length,
          items: state.collectedItems.map(i => ({ id: i.id, type: i.type, name: i.name }))
        });

        updateUI();
        API.log('Released: ' + item.name);
      }

      // Clear all items
      function clearBucket() {
        if (state.collectedItems.length === 0) return;

        // Release all items
        state.collectedItems.forEach(item => {
          API.emitOutput('release-item', {
            id: item.id,
            type: item.type,
            data: item.data
          });
        });

        state.collectedItems = [];
        API.setState(state);

        // Emit bucket changed event
        API.emitOutput('bucket-changed', {
          count: 0,
          items: []
        });

        updateUI();
        API.log('Bucket cleared');
      }

      // Event listeners
      vacuumBtn.addEventListener('click', toggleVacuum);
      clearBtn.addEventListener('click', clearBucket);

      // Initialize
      API.onMount(function(context) {
        if (context.state && context.state.collectedItems) {
          state = { ...state, ...context.state };
          // Don't persist vacuum active state
          state.vacuumActive = false;
        }
        updateUI();
        API.log('BucketWidget mounted with ' + state.collectedItems.length + ' items');
      });

      // Handle entity collection input
      API.onInput('entity-collected', function(entityData) {
        if (entityData && entityData.id) {
          collectEntity(entityData);
        }
      });

      // Handle vacuum toggle input
      API.onInput('vacuum-toggle', function(value) {
        if (typeof value === 'boolean') {
          state.vacuumActive = value;
        } else {
          state.vacuumActive = !state.vacuumActive;
        }
        API.setState(state);
        API.emitOutput('vacuum-mode-changed', state.vacuumActive);
        API.emit('vacuum:mode', { active: state.vacuumActive });
        updateUI();
      });

      // Handle clear bucket input
      API.onInput('clear-bucket', function() {
        clearBucket();
      });

      // State changes
      API.onStateChange(function(newState) {
        if (newState.collectedItems) {
          state.collectedItems = newState.collectedItems;
          updateUI();
        }
      });

      // Cleanup
      API.onDestroy(function() {
        // Persist state before destruction
        API.setState(state);
        API.log('BucketWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const BucketWidget: BuiltinWidget = {
  manifest: BucketWidgetManifest,
  html: BucketWidgetHTML,
};

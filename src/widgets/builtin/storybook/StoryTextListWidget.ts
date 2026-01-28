/**
 * StickerNest v2 - Story Text List Widget
 *
 * A text aggregator widget for the storybook pipeline. Collects text from
 * canvas text widgets, allows manual text entry, and organizes content
 * into an ordered list per page. Supports vocabulary highlighting for
 * language learning applications.
 *
 * Pipeline Role: First widget in the storybook reading pipeline.
 * Outputs: text list → StoryPlayerWidget → StoryAudioRecorderWidget
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { COLORS, SIZES, TIMING, CSS, SCROLLBAR_CSS } from './constants';

/**
 * Story Text Item - A single text entry in the list
 */
export interface StoryTextItem {
  id: string;
  /** The text content */
  text: string;
  /** Page number this text belongs to (1-indexed) */
  pageNumber: number;
  /** Order within the page */
  order: number;
  /** Words marked as vocabulary (indices into text words) */
  vocabularyIndices: number[];
  /** Source: 'manual' | 'canvas' | 'import' */
  source: 'manual' | 'canvas' | 'import';
  /** Source widget ID if from canvas */
  sourceWidgetId?: string;
  /** Created timestamp */
  createdAt: number;
  /** Updated timestamp */
  updatedAt: number;
}

/**
 * Widget State
 */
export interface StoryTextListState {
  /** All text items */
  items: StoryTextItem[];
  /** Current page filter (0 = all pages) */
  currentPage: number;
  /** Total pages */
  totalPages: number;
  /** Currently editing item ID */
  editingItemId: string | null;
  /** Document ID for persistence */
  documentId: string | null;
}

export const StoryTextListWidgetManifest: WidgetManifest = {
  id: 'stickernest.story-text-list',
  name: 'Story Text List',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Collects and organizes text for storybook pages with vocabulary highlighting',
  author: 'StickerNest',
  tags: ['storybook', 'text', 'list', 'language', 'vocabulary', 'pipeline', 'reading'],
  inputs: {
    items: {
      type: 'array',
      description: 'List of text items',
      default: [],
    },
    page: {
      type: 'number',
      description: 'Page number to filter/add to',
      default: 1,
    },
  },
  outputs: {
    listChanged: {
      type: 'array',
      description: 'Emitted when the list changes (full list)',
    },
    itemSelected: {
      type: 'object',
      description: 'Emitted when an item is selected for editing',
    },
    itemUpdated: {
      type: 'object',
      description: 'Emitted when an item is updated',
    },
    pageText: {
      type: 'object',
      description: 'Emitted with text for current page { pageNumber, items[] }',
    },
    vocabularyChanged: {
      type: 'object',
      description: 'Emitted when vocabulary words are marked/unmarked',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
  },
  io: {
    inputs: [
      'data.set',
      'list.add',
      'list.clear',
      'text.add',
      'text.bulk',
      'canvas.scan',
      'page.set',
      'vocabulary.mark',
    ],
    outputs: [
      'list.changed',
      'list.itemSelected',
      'list.itemUpdated',
      'page.text',
      'vocabulary.changed',
      'data.changed',
    ],
  },
  events: {
    emits: ['story-text:changed', 'story-text:item-selected', 'story-vocabulary:changed'],
    listens: ['text.changed', 'entity:text-updated', 'storybook:page-changed'],
  },
  size: {
    width: 320,
    height: 480,
    minWidth: 280,
    minHeight: 300,
    scaleMode: 'stretch',
  },
};

export const StoryTextListWidgetHTML = `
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
      font-family: ${CSS.fontFamily};
    }
    ${SCROLLBAR_CSS}

    .container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: linear-gradient(135deg, #1e3a5f 0%, #0d1b2a 100%);
      color: ${COLORS.white.primary};
      border-radius: ${SIZES.borderRadius.lg}px;
      overflow: hidden;
    }

    /* Header */
    .header {
      padding: ${SIZES.padding.lg}px;
      background: ${COLORS.black.subtle};
      border-bottom: 1px solid ${COLORS.white.border};
    }
    .header-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: ${SIZES.gap.sm}px;
    }
    .header h2 {
      font-size: ${SIZES.fontSize.lg}px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: ${SIZES.gap.sm}px;
    }
    .header h2::before {
      content: '📖';
    }
    .count-badge {
      font-size: ${SIZES.fontSize.xs}px;
      background: ${COLORS.accent.subtle};
      padding: 2px 8px;
      border-radius: 10px;
    }

    /* Page selector */
    .page-selector {
      display: flex;
      align-items: center;
      gap: ${SIZES.gap.sm}px;
      font-size: ${SIZES.fontSize.sm}px;
    }
    .page-selector select {
      padding: 4px 8px;
      border-radius: ${SIZES.borderRadius.sm}px;
      background: ${COLORS.black.medium};
      color: ${COLORS.white.primary};
      border: 1px solid ${COLORS.white.border};
      font-size: ${SIZES.fontSize.sm}px;
      cursor: pointer;
    }
    .page-selector select:focus {
      outline: none;
      border-color: ${COLORS.accent.medium};
    }

    /* Add form */
    .add-form {
      display: flex;
      gap: ${SIZES.gap.sm}px;
      padding: ${SIZES.padding.md}px ${SIZES.padding.lg}px;
      background: ${COLORS.black.ghost};
    }
    .add-input {
      flex: 1;
      padding: 10px 14px;
      border: 1px solid ${COLORS.white.border};
      border-radius: 20px;
      font-size: ${SIZES.fontSize.md}px;
      background: ${COLORS.black.light};
      color: ${COLORS.white.primary};
      outline: none;
      transition: ${CSS.transitionNormal};
    }
    .add-input:focus {
      border-color: ${COLORS.accent.medium};
      background: ${COLORS.black.medium};
    }
    .add-input::placeholder {
      color: ${COLORS.white.muted};
    }
    .add-btn {
      width: 40px;
      height: 40px;
      border: none;
      border-radius: 50%;
      background: ${COLORS.accent.base};
      color: white;
      font-size: 20px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: ${CSS.transitionNormal};
    }
    .add-btn:hover {
      transform: scale(1.1);
      background: ${COLORS.accent.light};
    }

    /* Toolbar */
    .toolbar {
      display: flex;
      gap: ${SIZES.gap.sm}px;
      padding: ${SIZES.padding.sm}px ${SIZES.padding.lg}px;
      background: ${COLORS.black.ghost};
      border-bottom: 1px solid ${COLORS.white.ghost};
    }
    .toolbar-btn {
      padding: 6px 12px;
      border: none;
      border-radius: ${SIZES.borderRadius.sm}px;
      background: ${COLORS.white.ghost};
      color: ${COLORS.white.secondary};
      font-size: ${SIZES.fontSize.xs}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .toolbar-btn:hover {
      background: ${COLORS.white.faint};
      color: ${COLORS.white.full};
    }
    .toolbar-btn.active {
      background: ${COLORS.accent.subtle};
      color: ${COLORS.accent.base};
    }

    /* List */
    .list {
      flex: 1;
      overflow-y: auto;
      padding: ${SIZES.padding.sm}px 0;
    }

    /* Item */
    .item {
      display: flex;
      flex-direction: column;
      padding: ${SIZES.padding.md}px ${SIZES.padding.lg}px;
      margin: 4px ${SIZES.padding.md}px;
      background: ${COLORS.white.ghost};
      border-radius: ${SIZES.borderRadius.md}px;
      border: 1px solid transparent;
      transition: ${CSS.transitionNormal};
      cursor: pointer;
    }
    .item:hover {
      background: ${COLORS.white.faint};
      border-color: ${COLORS.white.border};
    }
    .item.selected {
      background: ${COLORS.accent.ghost};
      border-color: ${COLORS.accent.medium};
    }
    .item.editing {
      background: ${COLORS.accent.faint};
      border-color: ${COLORS.accent.base};
    }

    .item-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 6px;
    }
    .item-meta {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: ${SIZES.fontSize.xs}px;
      color: ${COLORS.white.muted};
    }
    .page-badge {
      background: ${COLORS.accent.ghost};
      color: ${COLORS.accent.light};
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 10px;
    }
    .source-badge {
      opacity: 0.7;
    }
    .source-badge.canvas::before { content: '🎨 '; }
    .source-badge.manual::before { content: '✏️ '; }
    .source-badge.import::before { content: '📥 '; }

    .item-actions {
      display: flex;
      gap: 4px;
      opacity: 0;
      transition: ${CSS.transitionFast};
    }
    .item:hover .item-actions {
      opacity: 1;
    }
    .item-action-btn {
      width: 24px;
      height: 24px;
      border: none;
      background: transparent;
      color: ${COLORS.white.muted};
      cursor: pointer;
      border-radius: ${SIZES.borderRadius.xs}px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      transition: ${CSS.transitionFast};
    }
    .item-action-btn:hover {
      background: ${COLORS.white.faint};
      color: ${COLORS.white.full};
    }
    .item-action-btn.delete:hover {
      background: ${COLORS.danger.subtle};
      color: ${COLORS.danger.base};
    }

    /* Text content with vocabulary highlighting */
    .item-text {
      font-size: ${SIZES.fontSize.md}px;
      line-height: 1.5;
      word-wrap: break-word;
    }
    .item-text .word {
      display: inline;
      cursor: pointer;
      padding: 1px 2px;
      border-radius: 3px;
      transition: ${CSS.transitionFast};
    }
    .item-text .word:hover {
      background: ${COLORS.white.faint};
    }
    .item-text .word.vocabulary {
      background: #22c55e;
      color: #000;
      font-weight: 500;
      padding: 2px 4px;
    }

    /* Edit mode */
    .edit-area {
      margin-top: 8px;
    }
    .edit-textarea {
      width: 100%;
      min-height: 60px;
      padding: 8px;
      border: 1px solid ${COLORS.accent.medium};
      border-radius: ${SIZES.borderRadius.sm}px;
      background: ${COLORS.black.medium};
      color: ${COLORS.white.primary};
      font-size: ${SIZES.fontSize.md}px;
      font-family: inherit;
      resize: vertical;
      outline: none;
    }
    .edit-actions {
      display: flex;
      gap: 8px;
      margin-top: 8px;
      justify-content: flex-end;
    }
    .edit-btn {
      padding: 6px 12px;
      border: none;
      border-radius: ${SIZES.borderRadius.sm}px;
      font-size: ${SIZES.fontSize.sm}px;
      cursor: pointer;
      transition: ${CSS.transitionFast};
    }
    .edit-btn.save {
      background: ${COLORS.accent.base};
      color: white;
    }
    .edit-btn.save:hover {
      background: ${COLORS.accent.light};
    }
    .edit-btn.cancel {
      background: ${COLORS.white.ghost};
      color: ${COLORS.white.secondary};
    }
    .edit-btn.cancel:hover {
      background: ${COLORS.white.faint};
    }

    /* Empty state */
    .empty {
      padding: 32px 16px;
      text-align: center;
      color: ${COLORS.white.muted};
    }
    .empty-icon {
      font-size: 48px;
      margin-bottom: 12px;
      opacity: 0.5;
    }
    .empty-text {
      font-size: ${SIZES.fontSize.md}px;
    }
    .empty-hint {
      font-size: ${SIZES.fontSize.sm}px;
      margin-top: 8px;
      opacity: 0.7;
    }

    /* Footer */
    .footer {
      padding: ${SIZES.padding.md}px ${SIZES.padding.lg}px;
      background: ${COLORS.black.subtle};
      border-top: 1px solid ${COLORS.white.border};
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: ${SIZES.fontSize.xs}px;
      color: ${COLORS.white.muted};
    }
    .vocab-count {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .vocab-count::before {
      content: '🟢';
      font-size: 8px;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-top">
        <h2>Story Text</h2>
        <span class="count-badge" id="countBadge">0 items</span>
      </div>
      <div class="page-selector">
        <span>Page:</span>
        <select id="pageSelect">
          <option value="0">All Pages</option>
        </select>
        <button class="toolbar-btn" id="addPageBtn" title="Add Page">+ Page</button>
      </div>
    </div>

    <form class="add-form" id="addForm">
      <input type="text" class="add-input" id="addInput" placeholder="Add text for this page..." />
      <button type="submit" class="add-btn" title="Add text">+</button>
    </form>

    <div class="toolbar">
      <button class="toolbar-btn" id="scanCanvasBtn" title="Scan canvas for text widgets">🔍 Scan Canvas</button>
      <button class="toolbar-btn" id="reorderBtn" title="Toggle reorder mode">↕️ Reorder</button>
      <button class="toolbar-btn" id="vocabModeBtn" title="Toggle vocabulary marking mode">🟢 Vocab Mode</button>
    </div>

    <div class="list" id="list"></div>

    <div class="footer">
      <span id="itemCount">0 items on this page</span>
      <span class="vocab-count" id="vocabCount">0 vocabulary words</span>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // DOM elements
      const listEl = document.getElementById('list');
      const addForm = document.getElementById('addForm');
      const addInput = document.getElementById('addInput');
      const pageSelect = document.getElementById('pageSelect');
      const addPageBtn = document.getElementById('addPageBtn');
      const scanCanvasBtn = document.getElementById('scanCanvasBtn');
      const reorderBtn = document.getElementById('reorderBtn');
      const vocabModeBtn = document.getElementById('vocabModeBtn');
      const countBadge = document.getElementById('countBadge');
      const itemCountEl = document.getElementById('itemCount');
      const vocabCountEl = document.getElementById('vocabCount');

      // State
      let items = [];
      let currentPage = 1;
      let totalPages = 1;
      let editingItemId = null;
      let documentId = null;
      let nextId = 1;
      let saveTimeout = null;
      let vocabMode = false;
      let reorderMode = false;
      let draggedItem = null;

      // Generate unique ID
      function generateId() {
        return 'txt-' + Date.now() + '-' + (nextId++);
      }

      // Get filtered items for current page
      function getFilteredItems() {
        if (currentPage === 0) {
          return items.slice().sort((a, b) => {
            if (a.pageNumber !== b.pageNumber) return a.pageNumber - b.pageNumber;
            return a.order - b.order;
          });
        }
        return items
          .filter(item => item.pageNumber === currentPage)
          .sort((a, b) => a.order - b.order);
      }

      // Count vocabulary words
      function countVocabulary() {
        return items.reduce((sum, item) => sum + item.vocabularyIndices.length, 0);
      }

      // Render text with vocabulary highlighting
      function renderTextWithVocab(item) {
        const words = item.text.split(/\\s+/);
        return words.map((word, idx) => {
          const isVocab = item.vocabularyIndices.includes(idx);
          const vocabClass = isVocab ? ' vocabulary' : '';
          return '<span class="word' + vocabClass + '" data-word-idx="' + idx + '">' + escapeHtml(word) + '</span>';
        }).join(' ');
      }

      // Escape HTML
      function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      // Render the list
      function render() {
        const filtered = getFilteredItems();

        if (filtered.length === 0) {
          listEl.innerHTML = \`
            <div class="empty">
              <div class="empty-icon">📝</div>
              <div class="empty-text">No text entries yet</div>
              <div class="empty-hint">Add text above or scan the canvas for text widgets</div>
            </div>
          \`;
        } else {
          listEl.innerHTML = filtered.map(item => {
            const isEditing = editingItemId === item.id;
            const editingClass = isEditing ? ' editing' : '';
            const sourceClass = item.source;

            return \`
              <div class="item\${editingClass}" data-id="\${item.id}" draggable="\${reorderMode}">
                <div class="item-header">
                  <div class="item-meta">
                    <span class="page-badge">Page \${item.pageNumber}</span>
                    <span class="source-badge \${sourceClass}">\${item.source}</span>
                  </div>
                  <div class="item-actions">
                    <button class="item-action-btn edit" data-action="edit" title="Edit">✏️</button>
                    <button class="item-action-btn delete" data-action="delete" title="Delete">🗑️</button>
                  </div>
                </div>
                <div class="item-text" data-item-id="\${item.id}">
                  \${renderTextWithVocab(item)}
                </div>
                \${isEditing ? \`
                  <div class="edit-area">
                    <textarea class="edit-textarea" id="edit-\${item.id}">\${escapeHtml(item.text)}</textarea>
                    <div class="edit-actions">
                      <button class="edit-btn cancel" data-action="cancel">Cancel</button>
                      <button class="edit-btn save" data-action="save">Save</button>
                    </div>
                  </div>
                \` : ''}
              </div>
            \`;
          }).join('');
        }

        // Update counts
        countBadge.textContent = items.length + ' item' + (items.length !== 1 ? 's' : '');
        itemCountEl.textContent = filtered.length + ' item' + (filtered.length !== 1 ? 's' : '') +
          (currentPage === 0 ? ' total' : ' on page ' + currentPage);
        vocabCountEl.textContent = countVocabulary() + ' vocabulary words';

        // Update page selector
        updatePageSelector();
      }

      // Update page selector dropdown
      function updatePageSelector() {
        const currentValue = pageSelect.value;
        pageSelect.innerHTML = '<option value="0">All Pages</option>';
        for (let i = 1; i <= totalPages; i++) {
          const count = items.filter(item => item.pageNumber === i).length;
          pageSelect.innerHTML += '<option value="' + i + '">Page ' + i + ' (' + count + ')</option>';
        }
        pageSelect.value = currentValue;
      }

      // Add a new item
      function addItem(text, source = 'manual', sourceWidgetId = null) {
        if (!text.trim()) return null;

        const pageNum = currentPage === 0 ? 1 : currentPage;
        const pageItems = items.filter(i => i.pageNumber === pageNum);
        const maxOrder = pageItems.length > 0 ? Math.max(...pageItems.map(i => i.order)) : 0;

        const item = {
          id: generateId(),
          text: text.trim(),
          pageNumber: pageNum,
          order: maxOrder + 1,
          vocabularyIndices: [],
          source: source,
          sourceWidgetId: sourceWidgetId,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };

        items.push(item);
        render();
        saveAndEmit();

        API.log('Text item added: ' + item.text.substring(0, 30) + '...');
        return item;
      }

      // Update an item
      function updateItem(id, newText) {
        const item = items.find(i => i.id === id);
        if (item) {
          item.text = newText.trim();
          item.updatedAt = Date.now();
          // Reset vocabulary indices when text changes
          item.vocabularyIndices = [];
          editingItemId = null;
          render();
          saveAndEmit();
          API.emitOutput('list.itemUpdated', item);
        }
      }

      // Delete an item
      function deleteItem(id) {
        const item = items.find(i => i.id === id);
        if (item) {
          items = items.filter(i => i.id !== id);
          render();
          saveAndEmit();
          API.log('Text item deleted');
        }
      }

      // Toggle vocabulary word
      function toggleVocabulary(itemId, wordIdx) {
        const item = items.find(i => i.id === itemId);
        if (!item) return;

        const idx = item.vocabularyIndices.indexOf(wordIdx);
        if (idx >= 0) {
          item.vocabularyIndices.splice(idx, 1);
        } else {
          item.vocabularyIndices.push(wordIdx);
        }
        item.updatedAt = Date.now();

        render();
        saveAndEmit();

        // Emit vocabulary change
        const words = item.text.split(/\\s+/);
        const vocabWords = item.vocabularyIndices.map(i => words[i]);
        API.emitOutput('vocabulary.changed', {
          itemId: item.id,
          vocabularyIndices: item.vocabularyIndices,
          vocabularyWords: vocabWords
        });
        API.emit('story-vocabulary:changed', { item, vocabWords });
      }

      // Add a new page
      function addPage() {
        totalPages++;
        currentPage = totalPages;
        pageSelect.value = currentPage;
        render();
        saveAndEmit();
        API.log('Added page ' + totalPages);
      }

      // Scan canvas for text widgets
      async function scanCanvas() {
        scanCanvasBtn.textContent = '🔍 Scanning...';
        scanCanvasBtn.disabled = true;

        try {
          // Request canvas entities with text
          const result = await API.request('canvas:get-entities', {
            filter: { types: ['text', 'widget'] }
          });

          if (result && result.entities) {
            let addedCount = 0;
            for (const entity of result.entities) {
              // Check if text entity
              if (entity.type === 'text' && entity.content && entity.content.text) {
                // Check if already imported
                const existing = items.find(i =>
                  i.sourceWidgetId === entity.id && i.source === 'canvas'
                );
                if (!existing) {
                  addItem(entity.content.text, 'canvas', entity.id);
                  addedCount++;
                }
              }
              // Check widget text content
              if (entity.type === 'widget' && entity.state && entity.state.content) {
                const existing = items.find(i =>
                  i.sourceWidgetId === entity.id && i.source === 'canvas'
                );
                if (!existing) {
                  addItem(entity.state.content, 'canvas', entity.id);
                  addedCount++;
                }
              }
            }
            API.log('Canvas scan complete: added ' + addedCount + ' items');
          }
        } catch (err) {
          API.log('Canvas scan failed: ' + err.message, 'warn');
        }

        scanCanvasBtn.textContent = '🔍 Scan Canvas';
        scanCanvasBtn.disabled = false;
      }

      // Save and emit changes
      async function saveAndEmit() {
        if (saveTimeout) clearTimeout(saveTimeout);
        saveTimeout = setTimeout(async () => {
          const content = JSON.stringify({ items, totalPages });
          const title = 'Story Text (' + items.length + ' items)';

          try {
            if (documentId) {
              await API.request('document:update', {
                id: documentId,
                updates: { title, content }
              });
            } else {
              const result = await API.request('document:create', {
                title,
                content,
                contentType: 'text',
                category: 'storybook',
                tags: ['storybook', 'text', 'story'],
                sourceType: 'manual',
              });
              documentId = result.document.id;
              API.setState({ documentId });
            }
          } catch (err) {
            API.log('Failed to save: ' + err.message, 'error');
          }

          // Emit events
          API.emitOutput('list.changed', items);
          API.emitOutput('data.changed', items);
          API.emit('story-text:changed', { items, totalPages });

          // Emit page-specific text
          const pageItems = getFilteredItems();
          API.emitOutput('page.text', {
            pageNumber: currentPage,
            items: pageItems
          });
        }, 500);
      }

      // Initialize
      API.onMount(async function(context) {
        const state = context.state || {};

        if (state.documentId) {
          documentId = state.documentId;
          try {
            const result = await API.request('document:get', { id: documentId });
            if (result.document && result.document.content) {
              const data = JSON.parse(result.document.content);
              items = data.items || [];
              totalPages = data.totalPages || 1;
              nextId = Math.max(1, ...items.map(i => parseInt(i.id.split('-')[2]) || 0)) + 1;
              API.log('Loaded story text from store');
            }
          } catch (err) {
            API.log('Failed to load: ' + err.message, 'error');
          }
        }

        render();
        API.log('StoryTextListWidget mounted');
      });

      // Form submit
      addForm.addEventListener('submit', function(e) {
        e.preventDefault();
        addItem(addInput.value);
        addInput.value = '';
      });

      // Page selector change
      pageSelect.addEventListener('change', function() {
        currentPage = parseInt(this.value, 10);
        render();
      });

      // Add page button
      addPageBtn.addEventListener('click', addPage);

      // Scan canvas button
      scanCanvasBtn.addEventListener('click', scanCanvas);

      // Reorder mode toggle
      reorderBtn.addEventListener('click', function() {
        reorderMode = !reorderMode;
        this.classList.toggle('active', reorderMode);
        render();
      });

      // Vocab mode toggle
      vocabModeBtn.addEventListener('click', function() {
        vocabMode = !vocabMode;
        this.classList.toggle('active', vocabMode);
        API.log('Vocabulary mode: ' + (vocabMode ? 'ON' : 'OFF'));
      });

      // List click handlers
      listEl.addEventListener('click', function(e) {
        const target = e.target;
        const action = target.dataset.action;
        const itemEl = target.closest('.item');

        // Word click (vocabulary toggle)
        if (vocabMode && target.classList.contains('word')) {
          const itemId = target.closest('.item-text').dataset.itemId;
          const wordIdx = parseInt(target.dataset.wordIdx, 10);
          toggleVocabulary(itemId, wordIdx);
          return;
        }

        if (!itemEl) return;
        const id = itemEl.dataset.id;

        if (action === 'edit') {
          editingItemId = id;
          render();
          const textarea = document.getElementById('edit-' + id);
          if (textarea) textarea.focus();
        } else if (action === 'delete') {
          deleteItem(id);
        } else if (action === 'save') {
          const textarea = document.getElementById('edit-' + id);
          if (textarea) {
            updateItem(id, textarea.value);
          }
        } else if (action === 'cancel') {
          editingItemId = null;
          render();
        } else if (!vocabMode && !action) {
          // Select item
          const item = items.find(i => i.id === id);
          if (item) {
            API.emitOutput('list.itemSelected', item);
            API.emit('story-text:item-selected', item);
          }
        }
      });

      // Handle drag and drop for reordering
      listEl.addEventListener('dragstart', function(e) {
        if (!reorderMode) return;
        const itemEl = e.target.closest('.item');
        if (itemEl) {
          draggedItem = itemEl.dataset.id;
          e.dataTransfer.effectAllowed = 'move';
        }
      });

      listEl.addEventListener('dragover', function(e) {
        if (!reorderMode || !draggedItem) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      });

      listEl.addEventListener('drop', function(e) {
        if (!reorderMode || !draggedItem) return;
        e.preventDefault();

        const targetEl = e.target.closest('.item');
        if (targetEl && targetEl.dataset.id !== draggedItem) {
          const draggedIdx = items.findIndex(i => i.id === draggedItem);
          const targetIdx = items.findIndex(i => i.id === targetEl.dataset.id);

          if (draggedIdx >= 0 && targetIdx >= 0) {
            const [item] = items.splice(draggedIdx, 1);
            items.splice(targetIdx, 0, item);

            // Recalculate orders
            const pageItems = items.filter(i => i.pageNumber === item.pageNumber);
            pageItems.forEach((item, idx) => {
              item.order = idx + 1;
            });

            render();
            saveAndEmit();
          }
        }
        draggedItem = null;
      });

      // Input handlers
      API.onInput('data.set', function(data) {
        if (Array.isArray(data)) {
          items = data.map((item, idx) => ({
            id: item.id || generateId(),
            text: item.text || String(item),
            pageNumber: item.pageNumber || 1,
            order: item.order || idx + 1,
            vocabularyIndices: item.vocabularyIndices || [],
            source: item.source || 'import',
            sourceWidgetId: item.sourceWidgetId || null,
            createdAt: item.createdAt || Date.now(),
            updatedAt: item.updatedAt || Date.now()
          }));
          totalPages = Math.max(1, ...items.map(i => i.pageNumber));
        }
        render();
        saveAndEmit();
      });

      API.onInput('text.add', function(value) {
        if (typeof value === 'string') {
          addItem(value);
        } else if (value && value.text) {
          addItem(value.text, value.source || 'import', value.sourceWidgetId);
        }
      });

      API.onInput('text.bulk', function(texts) {
        if (Array.isArray(texts)) {
          texts.forEach(text => {
            if (typeof text === 'string') {
              addItem(text);
            } else if (text && text.text) {
              addItem(text.text, text.source || 'import', text.sourceWidgetId);
            }
          });
        }
      });

      API.onInput('page.set', function(page) {
        const pageNum = parseInt(page, 10);
        if (pageNum >= 0) {
          if (pageNum > totalPages) {
            totalPages = pageNum;
          }
          currentPage = pageNum;
          pageSelect.value = currentPage;
          render();
        }
      });

      API.onInput('list.clear', function() {
        items = [];
        render();
        saveAndEmit();
      });

      API.onInput('vocabulary.mark', function(data) {
        if (data && data.itemId && typeof data.wordIdx === 'number') {
          toggleVocabulary(data.itemId, data.wordIdx);
        }
      });

      // Listen for storybook page changes
      API.onEvent('storybook:page-changed', function(event) {
        if (event.payload && typeof event.payload.pageNumber === 'number') {
          currentPage = event.payload.pageNumber;
          pageSelect.value = currentPage;
          render();
        }
      });

      // Listen for text updates from canvas
      API.onEvent('text.changed', function(event) {
        if (event.sourceWidgetId) {
          const item = items.find(i =>
            i.sourceWidgetId === event.sourceWidgetId && i.source === 'canvas'
          );
          if (item && event.payload && event.payload.content) {
            item.text = event.payload.content;
            item.updatedAt = Date.now();
            render();
            saveAndEmit();
          }
        }
      });

      API.onDestroy(function() {
        if (saveTimeout) clearTimeout(saveTimeout);
        API.log('StoryTextListWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const StoryTextListWidget: BuiltinWidget = {
  manifest: StoryTextListWidgetManifest,
  html: StoryTextListWidgetHTML,
};

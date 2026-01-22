/**
 * StickerNest v2 - Storybook Widget
 *
 * A page-based graphic novel / storybook container widget.
 * Supports multiple pages, draggable panels (frames), and entity placement.
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const StorybookWidgetManifest: WidgetManifest = {
  id: 'stickernest.storybook',
  name: 'Storybook',
  version: '1.0.0',
  kind: 'container',
  entry: 'index.html',
  description: 'A page-based graphic novel / storybook container for creating sequential visual narratives with panels and entities',
  author: 'StickerNest',
  tags: ['storybook', 'comic', 'graphic-novel', 'pages', 'panels', 'container', 'narrative', 'storytelling'],
  category: 'creative',
  inputs: {
    'story.load': {
      type: 'object',
      description: 'Load story data (pages, panels, entities)',
    },
    'page.goto': {
      type: 'number',
      description: 'Go to specific page number (1-indexed)',
    },
    'page.next': {
      type: 'boolean',
      description: 'Go to next page',
    },
    'page.previous': {
      type: 'boolean',
      description: 'Go to previous page',
    },
    'mode.set': {
      type: 'string',
      description: 'Set mode: "edit" or "preview"',
    },
    'entity.add': {
      type: 'object',
      description: 'Add an entity to the current page',
    },
    'panel.add': {
      type: 'object',
      description: 'Add a panel to the current page',
    },
  },
  outputs: {
    'page.changed': {
      type: 'object',
      description: 'Emitted when page changes: { pageIndex, pageNumber, totalPages }',
    },
    'mode.changed': {
      type: 'string',
      description: 'Emitted when mode changes: "edit" or "preview"',
    },
    'entity.placed': {
      type: 'object',
      description: 'Emitted when an entity is placed: { entityId, panelId, position }',
    },
    'entity.moved': {
      type: 'object',
      description: 'Emitted when an entity is moved between panels or to page root',
    },
    'panel.created': {
      type: 'object',
      description: 'Emitted when a panel is created',
    },
    'panel.deleted': {
      type: 'object',
      description: 'Emitted when a panel is deleted',
    },
    'state.changed': {
      type: 'object',
      description: 'Emitted when storybook state changes',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  io: {
    inputs: ['ui.show', 'ui.hide', 'state.set', 'data.set'],
    outputs: ['ui.clicked', 'state.changed'],
  },
  events: {
    emits: [
      'storybook:page-changed',
      'storybook:mode-changed',
      'storybook:entity-placed',
      'storybook:panel-created',
    ],
    listens: [
      'entity:selected',
      'sticker:dropped',
      'widget:dropped',
    ],
  },
  size: {
    width: 850,
    height: 700,
    minWidth: 400,
    minHeight: 300,
    scaleMode: 'contain',
  },
  contentTypes: [
    {
      type: 'storybook',
      capabilities: ['view', 'edit', 'create'],
      displayName: 'Storybook',
    },
  ],
};

export const StorybookWidgetHTML = `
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

    .storybook-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: rgba(20, 20, 30, 0.95);
      backdrop-filter: blur(12px);
      border-radius: 12px;
      border: 1px solid rgba(255,255,255,0.08);
      overflow: hidden;
    }

    /* Header / Toolbar */
    .storybook-header {
      display: flex;
      align-items: center;
      padding: 8px 12px;
      background: rgba(0,0,0,0.3);
      border-bottom: 1px solid rgba(255,255,255,0.05);
      gap: 8px;
      flex-shrink: 0;
    }

    .storybook-title {
      font-size: 14px;
      font-weight: 600;
      color: rgba(255,255,255,0.9);
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .mode-toggle {
      display: flex;
      background: rgba(255,255,255,0.05);
      border-radius: 6px;
      overflow: hidden;
    }

    .mode-btn {
      padding: 6px 12px;
      font-size: 11px;
      font-weight: 500;
      color: rgba(255,255,255,0.5);
      background: transparent;
      border: none;
      cursor: pointer;
      transition: all 0.2s;
    }

    .mode-btn.active {
      background: rgba(139, 92, 246, 0.3);
      color: white;
    }

    .mode-btn:hover:not(.active) {
      background: rgba(255,255,255,0.1);
      color: rgba(255,255,255,0.8);
    }

    .toolbar-btn {
      width: 32px;
      height: 32px;
      border: none;
      background: rgba(255,255,255,0.05);
      color: rgba(255,255,255,0.6);
      font-size: 14px;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .toolbar-btn:hover {
      background: rgba(255,255,255,0.15);
      color: white;
    }

    .toolbar-btn:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    /* Page Viewport */
    .page-viewport {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      overflow: auto;
      background: rgba(0,0,0,0.2);
    }

    .page-container {
      position: relative;
      background: #1a1a2e;
      border-radius: 4px;
      box-shadow: 0 8px 32px rgba(0,0,0,0.4);
      overflow: hidden;
    }

    /* Panels */
    .panel {
      position: absolute;
      background: rgba(255,255,255,0.03);
      border: 2px solid rgba(255,255,255,0.15);
      border-radius: 4px;
      cursor: move;
      transition: box-shadow 0.2s;
    }

    .panel:hover {
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.3);
    }

    .panel.selected {
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.6);
    }

    .panel.locked {
      cursor: default;
    }

    .panel-content {
      width: 100%;
      height: 100%;
      position: relative;
      overflow: hidden;
    }

    .panel-resize-handle {
      position: absolute;
      width: 12px;
      height: 12px;
      background: rgba(139, 92, 246, 0.6);
      border-radius: 2px;
      cursor: nwse-resize;
      bottom: -6px;
      right: -6px;
      opacity: 0;
      transition: opacity 0.2s;
    }

    .panel:hover .panel-resize-handle,
    .panel.selected .panel-resize-handle {
      opacity: 1;
    }

    .preview-mode .panel-resize-handle {
      display: none;
    }

    .preview-mode .panel {
      cursor: default;
    }

    /* Entity */
    .entity {
      position: absolute;
      cursor: move;
      user-select: none;
    }

    .entity.selected {
      outline: 2px solid rgba(139, 92, 246, 0.8);
      outline-offset: 2px;
    }

    .entity.locked {
      cursor: default;
    }

    .preview-mode .entity {
      cursor: default;
    }

    /* Drop Zone */
    .drop-zone {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.2s;
    }

    .drop-zone.active {
      opacity: 1;
      pointer-events: auto;
      background: rgba(139, 92, 246, 0.1);
      border: 2px dashed rgba(139, 92, 246, 0.5);
    }

    .drop-zone-text {
      color: rgba(139, 92, 246, 0.8);
      font-size: 14px;
      font-weight: 500;
    }

    /* Navigation Footer */
    .storybook-footer {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 8px 12px;
      background: rgba(0,0,0,0.3);
      border-top: 1px solid rgba(255,255,255,0.05);
      gap: 12px;
      flex-shrink: 0;
    }

    .nav-btn {
      width: 36px;
      height: 36px;
      border: none;
      background: rgba(255,255,255,0.05);
      color: rgba(255,255,255,0.7);
      font-size: 16px;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .nav-btn:hover:not(:disabled) {
      background: rgba(139, 92, 246, 0.3);
      color: white;
    }

    .nav-btn:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    .page-indicator {
      font-size: 13px;
      color: rgba(255,255,255,0.7);
      min-width: 80px;
      text-align: center;
    }

    .add-page-btn {
      background: rgba(139, 92, 246, 0.2);
      color: rgba(139, 92, 246, 0.9);
    }

    .add-page-btn:hover {
      background: rgba(139, 92, 246, 0.4);
      color: white;
    }

    /* Panel Toolbar (Edit Mode) */
    .panel-toolbar {
      position: absolute;
      top: -32px;
      left: 0;
      display: flex;
      gap: 4px;
      opacity: 0;
      transition: opacity 0.2s;
      z-index: 100;
    }

    .panel:hover .panel-toolbar,
    .panel.selected .panel-toolbar {
      opacity: 1;
    }

    .panel-toolbar-btn {
      width: 24px;
      height: 24px;
      border: none;
      background: rgba(0,0,0,0.8);
      color: rgba(255,255,255,0.8);
      font-size: 12px;
      border-radius: 4px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .panel-toolbar-btn:hover {
      background: rgba(139, 92, 246, 0.8);
      color: white;
    }

    .preview-mode .panel-toolbar {
      display: none;
    }

    /* Add Panel Button */
    .add-panel-btn {
      position: absolute;
      bottom: 16px;
      right: 16px;
      width: 48px;
      height: 48px;
      border: 2px dashed rgba(255,255,255,0.2);
      background: rgba(255,255,255,0.05);
      color: rgba(255,255,255,0.5);
      font-size: 24px;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s;
    }

    .add-panel-btn:hover {
      border-color: rgba(139, 92, 246, 0.5);
      background: rgba(139, 92, 246, 0.1);
      color: rgba(139, 92, 246, 0.8);
    }

    .preview-mode .add-panel-btn {
      display: none;
    }

    /* Empty State */
    .empty-state {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      text-align: center;
      color: rgba(255,255,255,0.4);
    }

    .empty-state-icon {
      font-size: 48px;
      margin-bottom: 12px;
      opacity: 0.5;
    }

    .empty-state-text {
      font-size: 14px;
      line-height: 1.5;
    }

    /* Scrollbar */
    .page-viewport::-webkit-scrollbar {
      width: 8px;
      height: 8px;
    }
    .page-viewport::-webkit-scrollbar-track {
      background: rgba(0,0,0,0.1);
    }
    .page-viewport::-webkit-scrollbar-thumb {
      background: rgba(255,255,255,0.1);
      border-radius: 4px;
    }
    .page-viewport::-webkit-scrollbar-thumb:hover {
      background: rgba(255,255,255,0.2);
    }
  </style>
</head>
<body>
  <div class="storybook-container" id="container">
    <!-- Header -->
    <div class="storybook-header">
      <span class="storybook-title" id="title">My Storybook</span>
      <div class="mode-toggle">
        <button class="mode-btn active" id="editModeBtn" data-mode="edit">Edit</button>
        <button class="mode-btn" id="previewModeBtn" data-mode="preview">Preview</button>
      </div>
      <button class="toolbar-btn" id="addPanelHeaderBtn" title="Add Panel">+</button>
      <button class="toolbar-btn" id="settingsBtn" title="Settings">...</button>
    </div>

    <!-- Page Viewport -->
    <div class="page-viewport" id="viewport">
      <div class="page-container" id="pageContainer">
        <!-- Panels and entities render here -->
        <div class="drop-zone" id="dropZone">
          <span class="drop-zone-text">Drop here</span>
        </div>
        <button class="add-panel-btn" id="addPanelBtn" title="Add Panel">+</button>
      </div>
    </div>

    <!-- Footer / Navigation -->
    <div class="storybook-footer">
      <button class="nav-btn" id="prevPageBtn" title="Previous Page">&lt;</button>
      <span class="page-indicator" id="pageIndicator">Page 1 of 1</span>
      <button class="nav-btn" id="nextPageBtn" title="Next Page">&gt;</button>
      <button class="nav-btn add-page-btn" id="addPageBtn" title="Add Page">+</button>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // DOM Elements
      const container = document.getElementById('container');
      const titleEl = document.getElementById('title');
      const viewport = document.getElementById('viewport');
      const pageContainer = document.getElementById('pageContainer');
      const dropZone = document.getElementById('dropZone');
      const editModeBtn = document.getElementById('editModeBtn');
      const previewModeBtn = document.getElementById('previewModeBtn');
      const addPanelBtn = document.getElementById('addPanelBtn');
      const addPanelHeaderBtn = document.getElementById('addPanelHeaderBtn');
      const prevPageBtn = document.getElementById('prevPageBtn');
      const nextPageBtn = document.getElementById('nextPageBtn');
      const addPageBtn = document.getElementById('addPageBtn');
      const pageIndicator = document.getElementById('pageIndicator');

      // State
      let state = {
        currentPageIndex: 0,
        mode: 'edit',
        pages: [{
          id: 'page-1',
          pageNumber: 1,
          backgroundColor: '#1a1a2e',
          panels: [],
          entities: [],
          panelsEnabled: true
        }],
        pageWidth: 800,
        pageHeight: 600,
        title: 'My Storybook',
        showPageNumbers: true,
        autoSave: true
      };

      let selectedPanelId = null;
      let selectedEntityId = null;
      let dragState = null;
      let panelIdCounter = 0;
      let entityIdCounter = 0;

      // Generate unique IDs
      function generatePanelId() {
        return 'panel-' + (++panelIdCounter) + '-' + Date.now();
      }

      function generateEntityId() {
        return 'entity-' + (++entityIdCounter) + '-' + Date.now();
      }

      // Get current page
      function getCurrentPage() {
        return state.pages[state.currentPageIndex] || state.pages[0];
      }

      // Update page dimensions
      function updatePageDimensions() {
        pageContainer.style.width = state.pageWidth + 'px';
        pageContainer.style.height = state.pageHeight + 'px';
      }

      // Render current page
      function renderPage() {
        const page = getCurrentPage();
        if (!page) return;

        // Clear existing panels and entities
        const existingPanels = pageContainer.querySelectorAll('.panel');
        existingPanels.forEach(p => p.remove());
        const existingEntities = pageContainer.querySelectorAll('.entity');
        existingEntities.forEach(e => e.remove());

        // Set page background
        pageContainer.style.backgroundColor = page.backgroundColor || '#1a1a2e';
        if (page.backgroundImage) {
          pageContainer.style.backgroundImage = 'url(' + page.backgroundImage + ')';
          pageContainer.style.backgroundSize = 'cover';
        } else {
          pageContainer.style.backgroundImage = 'none';
        }

        // Render panels
        page.panels.forEach(panel => {
          renderPanel(panel);
        });

        // Render entities (both in panels and on page root)
        page.entities.forEach(entity => {
          renderEntity(entity);
        });

        // Update page indicator
        pageIndicator.textContent = 'Page ' + (state.currentPageIndex + 1) + ' of ' + state.pages.length;

        // Update navigation buttons
        prevPageBtn.disabled = state.currentPageIndex === 0;
        nextPageBtn.disabled = state.currentPageIndex === state.pages.length - 1;

        // Update mode class
        if (state.mode === 'preview') {
          pageContainer.classList.add('preview-mode');
        } else {
          pageContainer.classList.remove('preview-mode');
        }
      }

      // Render a panel
      function renderPanel(panel) {
        const panelEl = document.createElement('div');
        panelEl.className = 'panel' + (panel.locked ? ' locked' : '');
        panelEl.dataset.panelId = panel.id;
        panelEl.style.left = panel.position.x + 'px';
        panelEl.style.top = panel.position.y + 'px';
        panelEl.style.width = panel.size.width + 'px';
        panelEl.style.height = panel.size.height + 'px';
        panelEl.style.padding = panel.padding + 'px';
        panelEl.style.borderRadius = panel.borderRadius + 'px';
        panelEl.style.backgroundColor = panel.backgroundColor;
        panelEl.style.borderColor = panel.borderColor;
        panelEl.style.borderWidth = panel.borderWidth + 'px';
        panelEl.style.zIndex = panel.zIndex;

        if (!panel.visible) {
          panelEl.style.display = 'none';
        }

        // Panel content area
        const contentEl = document.createElement('div');
        contentEl.className = 'panel-content';
        panelEl.appendChild(contentEl);

        // Resize handle (edit mode only)
        const resizeHandle = document.createElement('div');
        resizeHandle.className = 'panel-resize-handle';
        panelEl.appendChild(resizeHandle);

        // Panel toolbar (edit mode only)
        const toolbar = document.createElement('div');
        toolbar.className = 'panel-toolbar';

        const lockBtn = document.createElement('button');
        lockBtn.className = 'panel-toolbar-btn';
        lockBtn.textContent = panel.locked ? '...' : '...';
        lockBtn.title = panel.locked ? 'Unlock' : 'Lock';
        lockBtn.onclick = (e) => {
          e.stopPropagation();
          togglePanelLock(panel.id);
        };

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'panel-toolbar-btn';
        deleteBtn.textContent = 'x';
        deleteBtn.title = 'Delete Panel';
        deleteBtn.onclick = (e) => {
          e.stopPropagation();
          deletePanel(panel.id);
        };

        toolbar.appendChild(lockBtn);
        toolbar.appendChild(deleteBtn);
        panelEl.appendChild(toolbar);

        // Event handlers
        if (!panel.locked && state.mode === 'edit') {
          panelEl.addEventListener('mousedown', (e) => {
            if (e.target === resizeHandle) {
              startPanelResize(e, panel.id);
            } else if (e.target === panelEl || e.target === contentEl) {
              selectPanel(panel.id);
              startPanelDrag(e, panel.id);
            }
          });
        }

        // Drop zone for entities
        panelEl.addEventListener('dragover', (e) => {
          if (state.mode === 'edit') {
            e.preventDefault();
            panelEl.classList.add('selected');
          }
        });

        panelEl.addEventListener('dragleave', () => {
          if (selectedPanelId !== panel.id) {
            panelEl.classList.remove('selected');
          }
        });

        panelEl.addEventListener('drop', (e) => {
          e.preventDefault();
          panelEl.classList.remove('selected');
          handleEntityDrop(e, panel.id);
        });

        pageContainer.appendChild(panelEl);
      }

      // Render an entity
      function renderEntity(entity) {
        const entityEl = document.createElement('div');
        entityEl.className = 'entity' + (entity.locked ? ' locked' : '');
        entityEl.dataset.entityId = entity.id;

        // Calculate position
        let parentEl = pageContainer;
        if (entity.panelId) {
          const panelEl = pageContainer.querySelector('[data-panel-id="' + entity.panelId + '"] .panel-content');
          if (panelEl) {
            parentEl = panelEl;
          }
        }

        entityEl.style.left = entity.position.x + 'px';
        entityEl.style.top = entity.position.y + 'px';
        entityEl.style.transform = 'scale(' + entity.scale + ') rotate(' + entity.rotation + 'deg)';
        entityEl.style.zIndex = entity.zIndex;

        if (!entity.visible) {
          entityEl.style.display = 'none';
        }

        // Render content based on type
        const content = entity.content;
        if (content.type === 'image') {
          const img = document.createElement('img');
          img.src = content.src;
          img.alt = content.alt || '';
          img.style.width = content.width + 'px';
          img.style.height = content.height + 'px';
          img.style.pointerEvents = 'none';
          img.draggable = false;
          entityEl.appendChild(img);
        } else if (content.type === 'text') {
          const textEl = document.createElement('div');
          textEl.textContent = content.text;
          textEl.style.fontSize = content.fontSize + 'px';
          textEl.style.fontFamily = content.fontFamily;
          textEl.style.color = content.color;
          if (content.backgroundColor) {
            textEl.style.backgroundColor = content.backgroundColor;
          }
          if (content.padding) {
            textEl.style.padding = content.padding + 'px';
          }
          if (content.borderRadius) {
            textEl.style.borderRadius = content.borderRadius + 'px';
          }
          entityEl.appendChild(textEl);
        } else if (content.type === 'sticker') {
          const img = document.createElement('img');
          img.src = content.src;
          img.style.width = content.width + 'px';
          img.style.height = content.height + 'px';
          img.style.pointerEvents = 'none';
          img.draggable = false;
          entityEl.appendChild(img);
        }

        // Drag handling
        if (!entity.locked && state.mode === 'edit') {
          entityEl.addEventListener('mousedown', (e) => {
            e.stopPropagation();
            selectEntity(entity.id);
            startEntityDrag(e, entity.id);
          });
        }

        if (entity.panelId) {
          const panelContent = pageContainer.querySelector('[data-panel-id="' + entity.panelId + '"] .panel-content');
          if (panelContent) {
            panelContent.appendChild(entityEl);
          } else {
            pageContainer.appendChild(entityEl);
          }
        } else {
          pageContainer.appendChild(entityEl);
        }
      }

      // Panel operations
      function addPanel(x, y) {
        const page = getCurrentPage();
        const panelId = generatePanelId();

        const panel = {
          id: panelId,
          position: { x: x || 50, y: y || 50 },
          size: { width: 300, height: 250 },
          padding: 12,
          borderRadius: 4,
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          borderColor: 'rgba(255, 255, 255, 0.15)',
          borderWidth: 2,
          zIndex: page.panels.length + 1,
          locked: false,
          visible: true
        };

        page.panels.push(panel);
        saveState();
        renderPage();

        API.emitOutput('panel.created', { panelId: panel.id, pageIndex: state.currentPageIndex });
        API.emit('storybook:panel-created', { panelId: panel.id });
      }

      function deletePanel(panelId) {
        const page = getCurrentPage();
        const panelIndex = page.panels.findIndex(p => p.id === panelId);

        if (panelIndex !== -1) {
          // Move entities from panel to page root
          page.entities.forEach(entity => {
            if (entity.panelId === panelId) {
              const panel = page.panels[panelIndex];
              entity.position.x += panel.position.x;
              entity.position.y += panel.position.y;
              entity.panelId = null;
            }
          });

          page.panels.splice(panelIndex, 1);
          selectedPanelId = null;
          saveState();
          renderPage();

          API.emitOutput('panel.deleted', { panelId: panelId, pageIndex: state.currentPageIndex });
        }
      }

      function togglePanelLock(panelId) {
        const page = getCurrentPage();
        const panel = page.panels.find(p => p.id === panelId);
        if (panel) {
          panel.locked = !panel.locked;
          saveState();
          renderPage();
        }
      }

      function selectPanel(panelId) {
        selectedPanelId = panelId;
        selectedEntityId = null;

        // Update visual selection
        pageContainer.querySelectorAll('.panel').forEach(p => {
          p.classList.toggle('selected', p.dataset.panelId === panelId);
        });
      }

      function selectEntity(entityId) {
        selectedEntityId = entityId;
        selectedPanelId = null;

        // Update visual selection
        pageContainer.querySelectorAll('.entity').forEach(e => {
          e.classList.toggle('selected', e.dataset.entityId === entityId);
        });
        pageContainer.querySelectorAll('.panel').forEach(p => {
          p.classList.remove('selected');
        });
      }

      // Drag operations
      function startPanelDrag(e, panelId) {
        if (state.mode !== 'edit') return;

        const page = getCurrentPage();
        const panel = page.panels.find(p => p.id === panelId);
        if (!panel || panel.locked) return;

        dragState = {
          type: 'panel-move',
          id: panelId,
          startX: e.clientX,
          startY: e.clientY,
          originalX: panel.position.x,
          originalY: panel.position.y
        };

        document.addEventListener('mousemove', handleDrag);
        document.addEventListener('mouseup', endDrag);
      }

      function startPanelResize(e, panelId) {
        if (state.mode !== 'edit') return;
        e.stopPropagation();

        const page = getCurrentPage();
        const panel = page.panels.find(p => p.id === panelId);
        if (!panel || panel.locked) return;

        dragState = {
          type: 'panel-resize',
          id: panelId,
          startX: e.clientX,
          startY: e.clientY,
          originalWidth: panel.size.width,
          originalHeight: panel.size.height
        };

        document.addEventListener('mousemove', handleDrag);
        document.addEventListener('mouseup', endDrag);
      }

      function startEntityDrag(e, entityId) {
        if (state.mode !== 'edit') return;

        const page = getCurrentPage();
        const entity = page.entities.find(en => en.id === entityId);
        if (!entity || entity.locked) return;

        dragState = {
          type: 'entity-move',
          id: entityId,
          startX: e.clientX,
          startY: e.clientY,
          originalX: entity.position.x,
          originalY: entity.position.y
        };

        document.addEventListener('mousemove', handleDrag);
        document.addEventListener('mouseup', endDrag);
      }

      function handleDrag(e) {
        if (!dragState) return;

        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        const page = getCurrentPage();

        if (dragState.type === 'panel-move') {
          const panel = page.panels.find(p => p.id === dragState.id);
          if (panel) {
            panel.position.x = Math.max(0, dragState.originalX + dx);
            panel.position.y = Math.max(0, dragState.originalY + dy);

            const panelEl = pageContainer.querySelector('[data-panel-id="' + panel.id + '"]');
            if (panelEl) {
              panelEl.style.left = panel.position.x + 'px';
              panelEl.style.top = panel.position.y + 'px';
            }
          }
        } else if (dragState.type === 'panel-resize') {
          const panel = page.panels.find(p => p.id === dragState.id);
          if (panel) {
            panel.size.width = Math.max(100, dragState.originalWidth + dx);
            panel.size.height = Math.max(80, dragState.originalHeight + dy);

            const panelEl = pageContainer.querySelector('[data-panel-id="' + panel.id + '"]');
            if (panelEl) {
              panelEl.style.width = panel.size.width + 'px';
              panelEl.style.height = panel.size.height + 'px';
            }
          }
        } else if (dragState.type === 'entity-move') {
          const entity = page.entities.find(en => en.id === dragState.id);
          if (entity) {
            entity.position.x = dragState.originalX + dx;
            entity.position.y = dragState.originalY + dy;

            const entityEl = pageContainer.querySelector('[data-entity-id="' + entity.id + '"]');
            if (entityEl) {
              entityEl.style.left = entity.position.x + 'px';
              entityEl.style.top = entity.position.y + 'px';
            }
          }
        }
      }

      function endDrag() {
        if (dragState) {
          saveState();
          dragState = null;
        }
        document.removeEventListener('mousemove', handleDrag);
        document.removeEventListener('mouseup', endDrag);
      }

      // Entity drop handling
      function handleEntityDrop(e, targetPanelId) {
        if (state.mode !== 'edit') return;

        try {
          const data = e.dataTransfer.getData('application/json');
          if (data) {
            const entityData = JSON.parse(data);
            addEntityFromDrop(entityData, targetPanelId, e);
          }
        } catch (err) {
          API.log('Drop error:', err);
        }
      }

      function addEntityFromDrop(entityData, panelId, e) {
        const page = getCurrentPage();
        const entityId = generateEntityId();

        // Calculate position relative to panel or page
        const rect = panelId
          ? pageContainer.querySelector('[data-panel-id="' + panelId + '"]').getBoundingClientRect()
          : pageContainer.getBoundingClientRect();

        const x = e.clientX - rect.left - 50;
        const y = e.clientY - rect.top - 50;

        const entity = {
          id: entityId,
          panelId: panelId,
          position: { x: Math.max(0, x), y: Math.max(0, y) },
          scale: 1,
          rotation: 0,
          zIndex: page.entities.length + 10,
          type: entityData.type || 'image',
          content: entityData.content || {
            type: 'image',
            src: entityData.src || '',
            width: entityData.width || 100,
            height: entityData.height || 100
          },
          locked: false,
          visible: true,
          name: entityData.name || 'Entity'
        };

        page.entities.push(entity);
        saveState();
        renderPage();

        API.emitOutput('entity.placed', {
          entityId: entity.id,
          panelId: panelId,
          position: entity.position
        });
        API.emit('storybook:entity-placed', { entityId: entity.id });
      }

      // Page operations
      function addPage() {
        const newPageNumber = state.pages.length + 1;
        const newPage = {
          id: 'page-' + newPageNumber + '-' + Date.now(),
          pageNumber: newPageNumber,
          backgroundColor: '#1a1a2e',
          panels: [],
          entities: [],
          panelsEnabled: true
        };

        state.pages.push(newPage);
        state.currentPageIndex = state.pages.length - 1;
        saveState();
        renderPage();
        emitPageChanged();
      }

      function goToPage(index) {
        if (index >= 0 && index < state.pages.length) {
          state.currentPageIndex = index;
          selectedPanelId = null;
          selectedEntityId = null;
          saveState();
          renderPage();
          emitPageChanged();
        }
      }

      function emitPageChanged() {
        API.emitOutput('page.changed', {
          pageIndex: state.currentPageIndex,
          pageNumber: state.currentPageIndex + 1,
          totalPages: state.pages.length
        });
        API.emit('storybook:page-changed', {
          pageIndex: state.currentPageIndex,
          pageNumber: state.currentPageIndex + 1
        });
      }

      // Mode operations
      function setMode(newMode) {
        state.mode = newMode;

        editModeBtn.classList.toggle('active', newMode === 'edit');
        previewModeBtn.classList.toggle('active', newMode === 'preview');

        if (newMode === 'preview') {
          pageContainer.classList.add('preview-mode');
          addPanelHeaderBtn.disabled = true;
        } else {
          pageContainer.classList.remove('preview-mode');
          addPanelHeaderBtn.disabled = false;
        }

        saveState();
        API.emitOutput('mode.changed', newMode);
        API.emit('storybook:mode-changed', { mode: newMode });
      }

      // State management
      function saveState() {
        state.lastSaved = Date.now();
        API.setState(state);
        API.emitOutput('state.changed', { lastSaved: state.lastSaved });
      }

      function loadState(newState) {
        if (newState) {
          state = {
            ...state,
            ...newState,
            pages: newState.pages || state.pages
          };

          titleEl.textContent = state.title || 'My Storybook';
          updatePageDimensions();
          setMode(state.mode || 'edit');
          renderPage();
        }
      }

      // Event listeners
      editModeBtn.addEventListener('click', () => setMode('edit'));
      previewModeBtn.addEventListener('click', () => setMode('preview'));

      addPanelBtn.addEventListener('click', () => addPanel());
      addPanelHeaderBtn.addEventListener('click', () => addPanel());

      prevPageBtn.addEventListener('click', () => goToPage(state.currentPageIndex - 1));
      nextPageBtn.addEventListener('click', () => goToPage(state.currentPageIndex + 1));
      addPageBtn.addEventListener('click', () => addPage());

      // Page container drop zone
      pageContainer.addEventListener('dragover', (e) => {
        if (state.mode === 'edit') {
          e.preventDefault();
          dropZone.classList.add('active');
        }
      });

      pageContainer.addEventListener('dragleave', (e) => {
        if (!pageContainer.contains(e.relatedTarget)) {
          dropZone.classList.remove('active');
        }
      });

      pageContainer.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('active');

        // Only handle if not dropped on a panel
        if (!e.target.closest('.panel')) {
          handleEntityDrop(e, null);
        }
      });

      // Click to deselect
      pageContainer.addEventListener('click', (e) => {
        if (e.target === pageContainer || e.target === dropZone) {
          selectedPanelId = null;
          selectedEntityId = null;
          pageContainer.querySelectorAll('.panel.selected, .entity.selected').forEach(el => {
            el.classList.remove('selected');
          });
        }
      });

      // API Input handlers
      API.onInput('story.load', (data) => {
        if (data && data.pages) {
          loadState(data);
        }
      });

      API.onInput('page.goto', (pageNum) => {
        goToPage(pageNum - 1); // Convert to 0-indexed
      });

      API.onInput('page.next', () => {
        goToPage(state.currentPageIndex + 1);
      });

      API.onInput('page.previous', () => {
        goToPage(state.currentPageIndex - 1);
      });

      API.onInput('mode.set', (mode) => {
        if (mode === 'edit' || mode === 'preview') {
          setMode(mode);
        }
      });

      API.onInput('entity.add', (entityData) => {
        addEntityFromDrop(entityData, null, { clientX: 100, clientY: 100 });
      });

      API.onInput('panel.add', (panelData) => {
        addPanel(panelData?.x, panelData?.y);
      });

      API.onInput('state.set', (newState) => {
        loadState(newState);
      });

      API.onStateChange((newState) => {
        loadState(newState);
      });

      // Listen for external entity drops
      API.onEvent('sticker:dropped', (event) => {
        if (state.mode === 'edit' && event.payload) {
          addEntityFromDrop({
            type: 'sticker',
            content: {
              type: 'sticker',
              stickerId: event.payload.stickerId,
              src: event.payload.src,
              width: event.payload.width || 100,
              height: event.payload.height || 100
            },
            name: event.payload.name || 'Sticker'
          }, null, { clientX: 100, clientY: 100 });
        }
      });

      // Initialize
      API.onMount(function(context) {
        const initialState = context.state;
        if (initialState && initialState.pages) {
          loadState(initialState);
        } else {
          updatePageDimensions();
          renderPage();
        }
        API.log('StorybookWidget mounted');
      });

      API.onDestroy(function() {
        API.log('StorybookWidget destroyed');
      });

    })();
  </script>
</body>
</html>
`;

export const StorybookWidget: BuiltinWidget = {
  manifest: StorybookWidgetManifest,
  html: StorybookWidgetHTML,
};

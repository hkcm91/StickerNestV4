/**
 * StickerNest v2 - Storybook Widget
 *
 * A page-based graphic novel / storybook container widget.
 * Supports multiple pages, draggable panels (frames), and entity placement.
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { COLORS, SIZES, TIMING, CSS, KEYFRAMES, MEDIA_QUERIES, SHADOWS, PERSPECTIVE } from './constants';
import { GENERATE_ID_JS } from './utils/helpers';

export const StorybookWidgetManifest: WidgetManifest = {
  id: 'stickernest.storybook',
  name: 'Storybook',
  version: '3.0.0',
  kind: 'container',
  entry: 'index.html',
  description: 'A page-based graphic novel / storybook container with realistic page-turn animations and spread view support',
  author: 'StickerNest',
  tags: ['storybook', 'comic', 'graphic-novel', 'pages', 'panels', 'container', 'narrative', 'storytelling', 'book'],
  inputs: {
    'story.load': { type: 'object', description: 'Load story data (pages, panels, entities)' },
    'page.goto': { type: 'number', description: 'Go to specific page number (1-indexed)' },
    'page.next': { type: 'boolean', description: 'Go to next page' },
    'page.previous': { type: 'boolean', description: 'Go to previous page' },
    'entity.add': { type: 'object', description: 'Add an entity to the current page' },
    'panel.add': { type: 'object', description: 'Add a panel to the current page' },
    'display.mode': { type: 'string', description: 'Set display mode: "single" or "spread"' },
  },
  outputs: {
    'page.changed': { type: 'object', description: 'Emitted when page changes' },
    'entity.placed': { type: 'object', description: 'Emitted when an entity is placed' },
    'entity.dropped': { type: 'object', description: 'Emitted when an external entity is dropped' },
    'panel.created': { type: 'object', description: 'Emitted when a panel is created' },
    'state.changed': { type: 'object', description: 'Emitted when storybook state changes' },
    'display.modeChanged': { type: 'object', description: 'Emitted when display mode changes' },
  },
  capabilities: { draggable: true, resizable: true, rotatable: false },
  io: {
    inputs: ['ui.show', 'ui.hide', 'state.set', 'data.set'],
    outputs: ['ui.clicked', 'state.changed'],
  },
  events: {
    emits: ['storybook:page-changed', 'storybook:entity-placed', 'storybook:panel-created'],
    listens: ['entity:selected', 'sticker:dropped', 'widget:dropped', 'autoturn:page-turn', 'autoturn:started', 'autoturn:stopped', 'template:applied', 'widget:output'],
  },
  size: { width: 900, height: 650, minWidth: 400, minHeight: 300, scaleMode: 'contain' },
};

// CSS built using shared constants
const STORYBOOK_STYLES = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: ${CSS.fontFamily};
      background: transparent;
    }

    .storybook-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: transparent;
    }

    /* Book Viewport */
    .book-viewport {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: ${SIZES.padding.xl}px;
      perspective: ${PERSPECTIVE.book}px;
    }

    .book-container {
      position: relative;
      display: flex;
      justify-content: center;
      align-items: center;
      transform-style: preserve-3d;
      transition: ${CSS.transitionSmooth};
    }

    /* Single Page Mode */
    .book-container.single-mode {
      justify-content: center;
    }

    .book-container.single-mode .page-wrapper {
      border-radius: ${SIZES.borderRadius.lg}px;
      box-shadow: ${SHADOWS.singlePage};
    }

    /* Spread Mode */
    .book-container.spread-mode {
      gap: 0;
    }

    .book-container.spread-mode::before {
      content: '';
      position: absolute;
      top: 0;
      left: 50%;
      transform: translateX(-50%);
      width: 4px;
      height: 100%;
      background: linear-gradient(to right,
        ${COLORS.black.light},
        ${COLORS.black.faint},
        ${COLORS.black.light});
      z-index: 50;
      border-radius: 2px;
    }

    /* Page Wrappers */
    .page-wrapper {
      position: relative;
      background: ${COLORS.background.page};
      overflow: hidden;
      backface-visibility: hidden;
      transform-style: preserve-3d;
      transition: ${CSS.transitionSmooth};
    }

    .page-wrapper.left {
      border-radius: ${SIZES.borderRadius.lg}px 0 0 ${SIZES.borderRadius.lg}px;
      box-shadow: ${SHADOWS.leftPage};
    }

    .page-wrapper.right {
      border-radius: 0 ${SIZES.borderRadius.lg}px ${SIZES.borderRadius.lg}px 0;
      box-shadow: ${SHADOWS.rightPage};
    }

    .page-content {
      width: 100%;
      height: 100%;
      position: relative;
      overflow: hidden;
    }

    /* Page Flipper */
    .page-flipper {
      position: absolute;
      top: 0;
      height: 100%;
      transform-style: preserve-3d;
      pointer-events: none;
      z-index: 100;
      opacity: 0;
      visibility: hidden;
    }

    .page-flipper.right {
      right: 0;
      transform-origin: left center;
    }

    .page-flipper.left {
      left: 0;
      transform-origin: right center;
    }

    .page-flipper.animating {
      opacity: 1;
      visibility: visible;
    }

    .page-flipper .page-front,
    .page-flipper .page-back {
      position: absolute;
      width: 100%;
      height: 100%;
      backface-visibility: hidden;
      background: ${COLORS.background.page};
    }

    .page-flipper.right .page-front,
    .page-flipper.right .page-back {
      border-radius: 0 ${SIZES.borderRadius.lg}px ${SIZES.borderRadius.lg}px 0;
    }

    .page-flipper.left .page-front,
    .page-flipper.left .page-back {
      border-radius: ${SIZES.borderRadius.lg}px 0 0 ${SIZES.borderRadius.lg}px;
    }

    .page-flipper .page-front {
      box-shadow: ${SHADOWS.pageFront};
    }

    .page-flipper .page-back {
      transform: rotateY(180deg);
      box-shadow: ${SHADOWS.pageBack};
    }

    ${KEYFRAMES.pageFlipForward}
    ${KEYFRAMES.pageFlipBackward}

    .page-flipper.flip-forward {
      animation: pageFlipForward ${TIMING.transition.pageFlip}s ${TIMING.easing.smooth} forwards;
    }

    .page-flipper.flip-backward {
      animation: pageFlipBackward ${TIMING.transition.pageFlip}s ${TIMING.easing.smooth} forwards;
    }

    ${MEDIA_QUERIES.reducedMotion} {
      .page-flipper { animation: none !important; opacity: 0 !important; }
      .book-container, .page-wrapper { transition: none !important; }
    }

    /* Panels */
    .panel {
      position: absolute;
      background: ${COLORS.white.panelLight};
      border: 2px solid ${COLORS.white.border};
      border-radius: ${SIZES.borderRadius.sm}px;
      cursor: move;
      transition: box-shadow ${TIMING.transition.normal}s;
    }

    .panel:hover { box-shadow: ${SHADOWS.cardHover}; }
    .panel.selected { box-shadow: ${SHADOWS.cardSelected}; }
    .panel.locked { cursor: default; }

    .panel-content {
      width: 100%;
      height: 100%;
      position: relative;
      overflow: hidden;
    }

    .panel-resize-handle {
      position: absolute;
      width: ${SIZES.panel.resizeHandleSize}px;
      height: ${SIZES.panel.resizeHandleSize}px;
      background: ${COLORS.accent.medium};
      border-radius: 2px;
      cursor: nwse-resize;
      bottom: -6px;
      right: -6px;
      opacity: 0;
      transition: opacity ${TIMING.transition.normal}s;
    }

    .panel:hover .panel-resize-handle,
    .panel.selected .panel-resize-handle {
      opacity: 1;
    }

    /* Entity */
    .entity {
      position: absolute;
      cursor: move;
      user-select: none;
    }

    .entity.selected {
      outline: 2px solid ${COLORS.accent.light};
      outline-offset: 2px;
    }

    .entity.locked { cursor: default; }

    /* Drop Zone */
    .drop-zone {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: ${SIZES.gap.md}px;
      pointer-events: none;
      opacity: 0;
      transition: opacity ${TIMING.transition.normal}s, background ${TIMING.transition.normal}s;
      z-index: 50;
      border-radius: ${SIZES.borderRadius.md}px;
    }

    .drop-zone.active {
      opacity: 1;
      pointer-events: auto;
      background: ${COLORS.accent.ghost};
      border: 3px dashed ${COLORS.accent.medium};
      animation: dropzone-pulse 1.5s ease-in-out infinite;
    }

    @keyframes dropzone-pulse {
      0%, 100% {
        background: ${COLORS.accent.ghost};
        border-color: ${COLORS.accent.medium};
      }
      50% {
        background: ${COLORS.accent.subtle};
        border-color: ${COLORS.accent.light};
      }
    }

    .drop-zone-icon {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: ${COLORS.accent.subtle};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      color: ${COLORS.accent.base};
    }

    .drop-zone-text {
      color: ${COLORS.accent.light};
      font-size: ${SIZES.fontSize.lg}px;
      font-weight: 600;
      text-align: center;
    }

    .drop-zone-hint {
      color: ${COLORS.white.muted};
      font-size: ${SIZES.fontSize.sm}px;
      font-weight: 400;
    }

    /* Navigation Footer */
    .storybook-footer {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: ${SIZES.padding.lg}px ${SIZES.padding.xl}px;
      background: ${COLORS.background.footer};
      gap: ${SIZES.gap.lg}px;
    }

    .nav-btn {
      width: ${SIZES.button.large}px;
      height: ${SIZES.button.large}px;
      border: none;
      background: ${COLORS.white.ghostLight};
      color: ${COLORS.white.secondary};
      font-size: ${SIZES.fontSize.xl}px;
      border-radius: ${SIZES.borderRadius.lg}px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: ${CSS.transitionNormal};
    }

    .nav-btn:hover:not(:disabled) {
      background: ${COLORS.accent.medium};
      color: white;
    }

    .nav-btn:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    .nav-btn.active {
      background: ${COLORS.accent.subtle};
      color: ${COLORS.accent.base};
    }

    .page-indicator {
      font-size: ${SIZES.fontSize.lg}px;
      color: ${COLORS.white.tertiary};
      min-width: 120px;
      text-align: center;
    }

    .add-page-btn {
      background: ${COLORS.accent.faint};
      color: ${COLORS.accent.light};
    }

    .add-page-btn:hover {
      background: ${COLORS.accent.medium};
      color: white;
    }

    /* Panel Toolbar */
    .panel-toolbar {
      position: absolute;
      top: -32px;
      left: 0;
      display: flex;
      gap: ${SIZES.gap.xs}px;
      opacity: 0;
      transition: opacity ${TIMING.transition.normal}s;
      z-index: 100;
    }

    .panel:hover .panel-toolbar,
    .panel.selected .panel-toolbar {
      opacity: 1;
    }

    .panel-toolbar-btn {
      width: ${SIZES.button.small}px;
      height: ${SIZES.button.small}px;
      border: none;
      background: ${COLORS.black.heavy};
      color: ${COLORS.white.secondary};
      font-size: ${SIZES.fontSize.sm}px;
      border-radius: ${SIZES.borderRadius.sm}px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .panel-toolbar-btn:hover {
      background: ${COLORS.accent.light};
      color: white;
    }

    /* Add Panel Button */
    .add-panel-btn {
      position: absolute;
      bottom: ${SIZES.padding.lg}px;
      right: ${SIZES.padding.lg}px;
      width: ${SIZES.button.medium}px;
      height: ${SIZES.button.medium}px;
      border: 2px dashed ${COLORS.white.borderLight};
      background: ${COLORS.white.panel};
      color: ${COLORS.white.subtle};
      font-size: ${SIZES.fontSize.xl}px;
      border-radius: ${SIZES.borderRadius.lg}px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: ${CSS.transitionNormal};
      z-index: 20;
    }

    .add-panel-btn:hover {
      border-color: ${COLORS.accent.medium};
      background: ${COLORS.accent.ghost};
      color: ${COLORS.accent.light};
    }
`;

// JavaScript code with shared generateId function
const STORYBOOK_SCRIPT = `
    (function() {
      const API = window.WidgetAPI;

      // DOM Elements
      const bookContainer = document.getElementById('bookContainer');
      const leftPageWrapper = document.getElementById('leftPageWrapper');
      const rightPageWrapper = document.getElementById('rightPageWrapper');
      const leftPage = document.getElementById('leftPage');
      const rightPage = document.getElementById('rightPage');
      const pageFlipper = document.getElementById('pageFlipper');
      const flipperFront = document.getElementById('flipperFront');
      const flipperBack = document.getElementById('flipperBack');
      const displayModeBtn = document.getElementById('displayModeBtn');
      const prevPageBtn = document.getElementById('prevPageBtn');
      const nextPageBtn = document.getElementById('nextPageBtn');
      const addPageBtn = document.getElementById('addPageBtn');
      const pageIndicator = document.getElementById('pageIndicator');
      const addPanelBtnLeft = document.getElementById('addPanelBtnLeft');
      const addPanelBtnRight = document.getElementById('addPanelBtnRight');

      // Shared utility function
      ${GENERATE_ID_JS}

      // State
      let state = {
        currentPageIndex: 0,
        pages: [{
          id: 'page-1',
          pageNumber: 1,
          backgroundColor: '${COLORS.background.page}',
          panels: [],
          entities: [],
          panelsEnabled: true
        }],
        pageWidth: ${SIZES.page.defaultWidth},
        pageHeight: ${SIZES.page.defaultHeight},
        displayMode: 'spread',
        animationsEnabled: true
      };

      let selectedPanelId = null;
      let selectedEntityId = null;
      let isAnimating = false;
      let panelIdCounter = 0;
      let entityIdCounter = 0;

      function getVisiblePages(currentIndex, totalPages, displayMode) {
        if (displayMode === 'single') return [currentIndex];
        const pageNum = currentIndex + 1;
        if (pageNum === 1) return [0]; // Cover alone
        if (pageNum % 2 === 0) {
          return currentIndex + 1 < totalPages ? [currentIndex, currentIndex + 1] : [currentIndex];
        }
        return [currentIndex - 1, currentIndex];
      }

      function updateDisplayMode() {
        const isSpread = state.displayMode === 'spread';
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);

        bookContainer.classList.toggle('single-mode', !isSpread);
        bookContainer.classList.toggle('spread-mode', isSpread);

        displayModeBtn.textContent = isSpread ? '2' : '1';
        displayModeBtn.title = isSpread ? 'Switch to Single Page' : 'Switch to Spread View';
        displayModeBtn.classList.toggle('active', isSpread);

        // Update page dimensions
        leftPageWrapper.style.width = state.pageWidth + 'px';
        leftPageWrapper.style.height = state.pageHeight + 'px';
        rightPageWrapper.style.width = state.pageWidth + 'px';
        rightPageWrapper.style.height = state.pageHeight + 'px';

        if (isSpread && visibleIndices.length === 2) {
          // Two-page spread
          leftPageWrapper.style.display = 'block';
          leftPageWrapper.classList.add('left');
          leftPageWrapper.classList.remove('right');
          rightPageWrapper.classList.add('right');
          rightPageWrapper.classList.remove('left');
        } else {
          // Single page (cover or single mode)
          leftPageWrapper.style.display = 'none';
          rightPageWrapper.classList.remove('left', 'right');
        }

        renderPages();
      }

      function renderPages() {
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);
        const isSpread = state.displayMode === 'spread';

        // Clear content
        leftPage.querySelectorAll('.panel, .entity').forEach(el => el.remove());
        rightPage.querySelectorAll('.panel, .entity').forEach(el => el.remove());

        if (isSpread && visibleIndices.length === 2) {
          const leftPageData = state.pages[visibleIndices[0]];
          const rightPageData = state.pages[visibleIndices[1]];
          if (leftPageData) renderPageContent(leftPageData, leftPage);
          if (rightPageData) renderPageContent(rightPageData, rightPage);
          pageIndicator.textContent = 'Pages ' + (visibleIndices[0] + 1) + '-' + (visibleIndices[1] + 1) + ' of ' + state.pages.length;
        } else {
          const pageData = state.pages[visibleIndices[0]];
          if (pageData) renderPageContent(pageData, rightPage);
          pageIndicator.textContent = 'Page ' + (visibleIndices[0] + 1) + ' of ' + state.pages.length;
        }

        updateNavigationButtons();
      }

      function renderPageContent(page, container) {
        container.style.backgroundColor = page.backgroundColor || '${COLORS.background.page}';
        if (page.backgroundImage) {
          container.style.backgroundImage = 'url(' + page.backgroundImage + ')';
          container.style.backgroundSize = 'cover';
        } else {
          container.style.backgroundImage = 'none';
        }

        page.panels.forEach(panel => renderPanel(panel, container));
        page.entities.forEach(entity => renderEntity(entity, container));
      }

      function renderPanel(panel, container) {
        const panelEl = document.createElement('div');
        panelEl.className = 'panel' + (panel.locked ? ' locked' : '') + (panel.id === selectedPanelId ? ' selected' : '');
        panelEl.id = panel.id;
        panelEl.style.cssText = 'left:' + panel.position.x + 'px;top:' + panel.position.y + 'px;' +
          'width:' + panel.size.width + 'px;height:' + panel.size.height + 'px;' +
          'background:' + (panel.backgroundColor || '${COLORS.white.panelLight}') + ';' +
          'border-color:' + (panel.borderColor || '${COLORS.white.border}') + ';' +
          'border-radius:' + (panel.borderRadius || ${SIZES.panel.defaultBorderRadius}) + 'px;z-index:' + (panel.zIndex || 1) + ';';

        panelEl.innerHTML = '<div class="panel-content"></div><div class="panel-resize-handle"></div>' +
          '<div class="panel-toolbar"><button class="panel-toolbar-btn" data-action="delete">×</button></div>';

        if (!panel.locked) {
          setupPanelDrag(panelEl, panel);
          setupPanelResize(panelEl, panel);
        }

        panelEl.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedPanelId = panel.id;
          selectedEntityId = null;
          document.querySelectorAll('.panel.selected, .entity.selected').forEach(el => el.classList.remove('selected'));
          panelEl.classList.add('selected');
        });

        const deleteBtn = panelEl.querySelector('[data-action="delete"]');
        deleteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          deletePanel(panel.id);
        });

        container.appendChild(panelEl);
      }

      function renderEntity(entity, container) {
        const entityEl = document.createElement('div');
        entityEl.className = 'entity' + (entity.locked ? ' locked' : '') + (entity.id === selectedEntityId ? ' selected' : '');
        entityEl.id = entity.id;
        entityEl.style.cssText = 'left:' + entity.position.x + 'px;top:' + entity.position.y + 'px;' +
          'transform:rotate(' + (entity.rotation || 0) + 'deg) scale(' + (entity.scale || 1) + ');' +
          'z-index:' + (entity.zIndex || 1) + ';';

        const content = entity.content;
        if (content.type === 'image' || content.type === 'sticker') {
          entityEl.innerHTML = '<img src="' + content.src + '" style="width:' + content.width + 'px;height:' + content.height + 'px;pointer-events:none;">';
        } else if (content.type === 'text') {
          entityEl.innerHTML = '<div style="font-size:' + content.fontSize + 'px;font-family:' + content.fontFamily + ';color:' + content.color + ';padding:' + (content.padding || 0) + 'px;background:' + (content.backgroundColor || 'transparent') + ';border-radius:' + (content.borderRadius || 0) + 'px;">' + content.text + '</div>';
        }

        if (!entity.locked) setupEntityDrag(entityEl, entity);

        entityEl.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedEntityId = entity.id;
          selectedPanelId = null;
          document.querySelectorAll('.panel.selected, .entity.selected').forEach(el => el.classList.remove('selected'));
          entityEl.classList.add('selected');
        });

        container.appendChild(entityEl);
      }

      function setupPanelDrag(element, panel) {
        let isDragging = false, startX, startY, origX, origY;

        element.addEventListener('mousedown', (e) => {
          if (e.target.classList.contains('panel-resize-handle') || e.target.classList.contains('panel-toolbar-btn')) return;
          isDragging = true;
          startX = e.clientX;
          startY = e.clientY;
          origX = panel.position.x;
          origY = panel.position.y;
          e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
          if (!isDragging) return;
          panel.position.x = origX + (e.clientX - startX);
          panel.position.y = origY + (e.clientY - startY);
          element.style.left = panel.position.x + 'px';
          element.style.top = panel.position.y + 'px';
        });

        document.addEventListener('mouseup', () => {
          if (isDragging) {
            isDragging = false;
            saveState();
          }
        });
      }

      function setupPanelResize(element, panel) {
        const handle = element.querySelector('.panel-resize-handle');
        let isResizing = false, startX, startY, origW, origH;

        handle.addEventListener('mousedown', (e) => {
          isResizing = true;
          startX = e.clientX;
          startY = e.clientY;
          origW = panel.size.width;
          origH = panel.size.height;
          e.preventDefault();
          e.stopPropagation();
        });

        document.addEventListener('mousemove', (e) => {
          if (!isResizing) return;
          panel.size.width = Math.max(${SIZES.panel.minWidth}, origW + (e.clientX - startX));
          panel.size.height = Math.max(${SIZES.panel.minHeight}, origH + (e.clientY - startY));
          element.style.width = panel.size.width + 'px';
          element.style.height = panel.size.height + 'px';
        });

        document.addEventListener('mouseup', () => {
          if (isResizing) {
            isResizing = false;
            saveState();
          }
        });
      }

      function setupEntityDrag(element, entity) {
        let isDragging = false, startX, startY, origX, origY;

        element.addEventListener('mousedown', (e) => {
          isDragging = true;
          startX = e.clientX;
          startY = e.clientY;
          origX = entity.position.x;
          origY = entity.position.y;
          e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
          if (!isDragging) return;
          entity.position.x = origX + (e.clientX - startX);
          entity.position.y = origY + (e.clientY - startY);
          element.style.left = entity.position.x + 'px';
          element.style.top = entity.position.y + 'px';
        });

        document.addEventListener('mouseup', () => {
          if (isDragging) {
            isDragging = false;
            saveState();
          }
        });
      }

      function addPanel(x, y, pageIndex) {
        const idx = pageIndex !== undefined ? pageIndex : state.currentPageIndex;
        const page = state.pages[idx];
        if (!page) return;

        const panel = {
          id: generateId('panel'),
          position: { x: x || 50, y: y || 50 },
          size: { width: ${SIZES.panel.defaultWidth}, height: ${SIZES.panel.defaultHeight} },
          padding: ${SIZES.panel.defaultPadding},
          borderRadius: ${SIZES.panel.defaultBorderRadius},
          backgroundColor: '${COLORS.white.panelLight}',
          borderColor: '${COLORS.white.border}',
          borderWidth: ${SIZES.panel.defaultBorderWidth},
          zIndex: page.panels.length + 1,
          locked: false,
          visible: true
        };

        page.panels.push(panel);
        saveState();
        renderPages();
        API.emitOutput('panel.created', { panelId: panel.id, pageIndex: idx });
      }

      function deletePanel(panelId) {
        state.pages.forEach(page => {
          page.panels = page.panels.filter(p => p.id !== panelId);
        });
        if (selectedPanelId === panelId) selectedPanelId = null;
        saveState();
        renderPages();
      }

      function addPage() {
        const newPage = {
          id: generateId('page'),
          pageNumber: state.pages.length + 1,
          backgroundColor: '${COLORS.background.page}',
          panels: [],
          entities: [],
          panelsEnabled: true
        };
        state.pages.push(newPage);
        state.currentPageIndex = state.pages.length - 1;
        saveState();
        updateDisplayMode();
        emitPageChanged();
      }

      function updateNavigationButtons() {
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);
        const isSpread = state.displayMode === 'spread';

        let canGoPrev = visibleIndices[0] > 0;
        let canGoNext = visibleIndices[visibleIndices.length - 1] < state.pages.length - 1;

        prevPageBtn.disabled = !canGoPrev;
        nextPageBtn.disabled = !canGoNext;
      }

      function animatePageTurn(direction, callback) {
        if (!state.animationsEnabled || isAnimating) {
          callback();
          return;
        }

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          callback();
          return;
        }

        isAnimating = true;

        pageFlipper.style.width = state.pageWidth + 'px';
        pageFlipper.style.height = state.pageHeight + 'px';

        if (direction === 'forward') {
          pageFlipper.className = 'page-flipper right animating flip-forward';
        } else {
          pageFlipper.className = 'page-flipper left animating flip-backward';
        }

        setTimeout(() => {
          pageFlipper.className = 'page-flipper right';
          isAnimating = false;
          callback();
        }, ${TIMING.transition.pageFlip * 1000});
      }

      function goToPage(index, animate) {
        if (index < 0 || index >= state.pages.length || isAnimating) return;
        const direction = index > state.currentPageIndex ? 'forward' : 'backward';

        if (animate !== false && state.animationsEnabled) {
          animatePageTurn(direction, () => {
            state.currentPageIndex = index;
            selectedPanelId = null;
            selectedEntityId = null;
            saveState();
            updateDisplayMode();
            emitPageChanged();
          });
        } else {
          state.currentPageIndex = index;
          selectedPanelId = null;
          selectedEntityId = null;
          saveState();
          updateDisplayMode();
          emitPageChanged();
        }
      }

      function navigatePages(direction) {
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);
        const isSpread = state.displayMode === 'spread';

        let newIndex;
        if (direction === 'next') {
          newIndex = isSpread && visibleIndices.length === 2 ? visibleIndices[1] + 1 : state.currentPageIndex + 1;
        } else {
          newIndex = isSpread && visibleIndices[0] > 1 ? visibleIndices[0] - 2 : state.currentPageIndex - 1;
        }

        if (newIndex >= 0 && newIndex < state.pages.length) {
          goToPage(newIndex, true);
        }
      }

      function emitPageChanged() {
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);
        API.emitOutput('page.changed', {
          pageIndex: state.currentPageIndex,
          pageNumber: state.currentPageIndex + 1,
          totalPages: state.pages.length,
          visiblePages: visibleIndices.map(i => i + 1),
          displayMode: state.displayMode
        });
      }

      function toggleDisplayMode() {
        state.displayMode = state.displayMode === 'single' ? 'spread' : 'single';
        saveState();
        updateDisplayMode();
        API.emitOutput('display.modeChanged', { mode: state.displayMode });
      }

      function saveState() {
        state.lastSaved = Date.now();
        API.setState(state);
        API.emitOutput('state.changed', { lastSaved: state.lastSaved });
      }

      function loadState(newState) {
        if (newState) {
          state = { ...state, ...newState, pages: newState.pages || state.pages };
          updateDisplayMode();
        }
      }

      // Setup drop zones
      [leftPage, rightPage].forEach((pageEl, idx) => {
        const dropZone = pageEl.querySelector('.drop-zone');

        pageEl.addEventListener('dragover', (e) => {
          e.preventDefault();
          dropZone.classList.add('active');
        });

        pageEl.addEventListener('dragleave', (e) => {
          if (!pageEl.contains(e.relatedTarget)) dropZone.classList.remove('active');
        });

        pageEl.addEventListener('drop', (e) => {
          e.preventDefault();
          dropZone.classList.remove('active');
          handleDrop(e, idx);
        });
      });

      function handleDrop(e, pageIdx) {
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);
        const targetPageIndex = state.displayMode === 'spread' && visibleIndices.length === 2
          ? visibleIndices[pageIdx]
          : visibleIndices[0];

        const page = state.pages[targetPageIndex];
        if (!page) return;

        const rect = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Handle template drops (from GraphicNovelTemplatesWidget)
        const templateId = e.dataTransfer.getData('text/template-id');
        if (templateId) {
          const panelsJson = e.dataTransfer.getData('application/json');
          if (panelsJson) {
            try {
              const panels = JSON.parse(panelsJson);
              if (Array.isArray(panels)) {
                // Clear existing panels and add template panels
                page.panels = panels.map(p => ({
                  ...p,
                  id: generateId('panel') // Generate new IDs
                }));
                saveState();
                renderPages();
                API.emitOutput('panel.created', { templateId, pageIndex: targetPageIndex, panelCount: panels.length });
                API.log('Applied template:', templateId, 'with', panels.length, 'panels');
                return;
              }
            } catch (err) {
              API.log('Error parsing template panels:', err);
            }
          }
        }

        // Handle rich JSON payload from canvas (DragEntityData format)
        const widgetSource = e.dataTransfer.getData('text/widget-source');
        if (widgetSource === 'canvas') {
          const jsonPayload = e.dataTransfer.getData('application/json');
          if (jsonPayload) {
            try {
              const entityData = JSON.parse(jsonPayload);
              // Handle single or batch entity drops
              const entities = Array.isArray(entityData) ? entityData : [entityData];
              entities.forEach((data, idx) => {
                const entity = {
                  id: generateId('entity'),
                  panelId: null,
                  position: { x: x + (idx * 20), y: y + (idx * 20) },
                  scale: data.scale || 1,
                  rotation: data.rotation || 0,
                  zIndex: page.entities.length + idx + 1,
                  type: data.type || 'widget',
                  content: {
                    type: data.type || 'widget',
                    widgetId: data.widgetDefId || data.id,
                    name: data.name,
                    width: data.width || ${SIZES.panel.defaultWidth},
                    height: data.height || ${SIZES.panel.defaultHeight},
                    stickerId: data.stickerId,
                    src: data.mediaSrc
                  },
                  locked: false,
                  visible: true
                };
                page.entities.push(entity);
              });
              saveState();
              renderPages();
              API.emitOutput('entity.dropped', {
                type: 'canvas-batch',
                count: entities.length,
                entityIds: page.entities.slice(-entities.length).map(e => e.id)
              });
              API.log('Canvas entities dropped:', entities.length);
              return;
            } catch (err) {
              API.log('Error parsing canvas entity data:', err);
            }
          }
        }

        // Handle sticker drops from sticker library (multiple MIME type formats)
        const stickerLibraryId = e.dataTransfer.getData('text/sticker-library-id');
        const stickerId = e.dataTransfer.getData('text/sticker-id');
        const stickerUrl = e.dataTransfer.getData('text/sticker-url');
        const resolvedStickerId = stickerLibraryId || stickerId;
        if (resolvedStickerId) {
          const entity = {
            id: generateId('entity'),
            panelId: null,
            position: { x, y },
            scale: 1,
            rotation: 0,
            zIndex: page.entities.length + 1,
            type: 'sticker',
            content: {
              type: 'sticker',
              stickerId: resolvedStickerId,
              src: e.dataTransfer.getData('text/sticker-media-src') || stickerUrl || '',
              width: parseInt(e.dataTransfer.getData('text/sticker-width')) || 100,
              height: parseInt(e.dataTransfer.getData('text/sticker-height')) || 100
            },
            locked: false,
            visible: true
          };
          page.entities.push(entity);
          saveState();
          renderPages();
          API.emitOutput('entity.dropped', { type: 'sticker', entityId: entity.id });
          API.log('Sticker dropped on storybook:', resolvedStickerId);
          return;
        }

        // Handle widget drops from canvas or library
        const widgetId = e.dataTransfer.getData('text/widget-id') || e.dataTransfer.getData('text/widget-def-id');
        if (widgetId) {
          const widgetName = e.dataTransfer.getData('text/widget-name') || widgetId;
          const entity = {
            id: generateId('entity'),
            panelId: null,
            position: { x, y },
            scale: 1,
            rotation: 0,
            zIndex: page.entities.length + 1,
            type: 'widget',
            content: {
              type: 'widget',
              widgetId: widgetId,
              name: widgetName,
              width: ${SIZES.panel.defaultWidth},
              height: ${SIZES.panel.defaultHeight}
            },
            locked: false,
            visible: true
          };
          page.entities.push(entity);
          saveState();
          renderPages();
          API.emitOutput('entity.dropped', { type: 'widget', entityId: entity.id, widgetId });
          return;
        }

        // Handle image drops (from files or external sources)
        const imageUrl = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
        if (imageUrl && (imageUrl.startsWith('http') || imageUrl.startsWith('data:image'))) {
          const entity = {
            id: generateId('entity'),
            panelId: null,
            position: { x, y },
            scale: 1,
            rotation: 0,
            zIndex: page.entities.length + 1,
            type: 'image',
            content: {
              type: 'image',
              src: imageUrl,
              width: ${SIZES.panel.defaultWidth},
              height: ${SIZES.panel.defaultWidth}
            },
            locked: false,
            visible: true
          };
          page.entities.push(entity);
          saveState();
          renderPages();
          API.emitOutput('entity.dropped', { type: 'image', entityId: entity.id });
          return;
        }
      }

      // Deselect on click outside
      bookContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('page-content') || e.target.classList.contains('drop-zone')) {
          selectedPanelId = null;
          selectedEntityId = null;
          document.querySelectorAll('.panel.selected, .entity.selected').forEach(el => el.classList.remove('selected'));
        }
      });

      // Paste handler (Ctrl+V / Cmd+V) - reads from localStorage clipboard
      document.addEventListener('keydown', (e) => {
        const hasModifier = e.ctrlKey || e.metaKey;
        const key = e.key.toLowerCase();

        // Only handle Ctrl+V / Cmd+V
        if (!hasModifier || key !== 'v') return;

        // Don't intercept if typing in an input
        const target = e.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          return;
        }

        // Try to read from localStorage (parent window writes here)
        const storedData = localStorage.getItem('stickernest-clipboard');
        if (!storedData) return;

        try {
          const data = JSON.parse(storedData);
          let entities = [];

          // Parse clipboard format
          if (data.type === 'stickernest-entities' && Array.isArray(data.entities)) {
            entities = data.entities;
          } else if (Array.isArray(data) && data.length > 0 && data[0].type) {
            entities = data;
          } else if (data.type && data.id) {
            entities = [data];
          }

          if (entities.length === 0) return;

          e.preventDefault();

          const page = state.pages[state.currentPageIndex];
          if (!page) return;

          // Add each entity to the current page
          let offsetX = 0;
          let offsetY = 0;
          entities.forEach((entityData, index) => {
            const entity = {
              id: generateId('entity'),
              panelId: null,
              position: { x: 100 + offsetX, y: 100 + offsetY },
              scale: entityData.scale || 1,
              rotation: entityData.rotation || 0,
              zIndex: page.entities.length + 1 + index,
              type: entityData.type || 'widget',
              content: {
                type: entityData.type || 'widget',
                widgetDefId: entityData.widgetDefId,
                name: entityData.name || 'Pasted Widget',
                width: entityData.width || ${SIZES.panel.defaultWidth},
                height: entityData.height || ${SIZES.panel.defaultHeight},
                canvasId: entityData.id,
                opacity: entityData.opacity
              },
              locked: false,
              visible: true
            };
            page.entities.push(entity);

            // Offset subsequent entities to avoid stacking
            offsetX += 20;
            offsetY += 20;
          });

          saveState();
          renderPages();
          API.emitOutput('entity.pasted', {
            count: entities.length,
            source: 'clipboard'
          });
          API.log('Pasted', entities.length, 'entity(ies) from clipboard');
        } catch (err) {
          API.log('Failed to parse clipboard data:', err);
        }
      });

      // Event listeners
      displayModeBtn.addEventListener('click', toggleDisplayMode);
      prevPageBtn.addEventListener('click', () => navigatePages('prev'));
      nextPageBtn.addEventListener('click', () => navigatePages('next'));
      addPageBtn.addEventListener('click', addPage);
      addPanelBtnLeft.addEventListener('click', () => {
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);
        addPanel(50, 50, visibleIndices[0]);
      });
      addPanelBtnRight.addEventListener('click', () => {
        const visibleIndices = getVisiblePages(state.currentPageIndex, state.pages.length, state.displayMode);
        addPanel(50, 50, visibleIndices[visibleIndices.length - 1]);
      });

      // API handlers
      API.onInput('story.load', (data) => { if (data && data.pages) loadState(data); });
      API.onInput('page.goto', (pageNum) => goToPage(pageNum - 1, true));
      API.onInput('page.next', () => navigatePages('next'));
      API.onInput('page.previous', () => navigatePages('prev'));
      API.onInput('display.mode', (mode) => {
        if (mode === 'single' || mode === 'spread') {
          state.displayMode = mode;
          saveState();
          updateDisplayMode();
          API.emitOutput('display.modeChanged', { mode });
        }
      });

      // Handle panel.add input (from templates widget or pipelines)
      API.onInput('panel.add', (panelData) => {
        if (!panelData) return;
        const page = state.pages[state.currentPageIndex];
        if (!page) return;

        // If it's an array of panels (from template), replace all panels
        if (Array.isArray(panelData)) {
          page.panels = panelData.map(p => ({
            ...p,
            id: p.id || generateId('panel')
          }));
          saveState();
          renderPages();
          API.emitOutput('panel.created', { pageIndex: state.currentPageIndex, panelCount: panelData.length });
          API.log('Added', panelData.length, 'panels from pipeline');
        } else if (typeof panelData === 'object') {
          // Single panel
          const panel = {
            id: panelData.id || generateId('panel'),
            position: panelData.position || { x: 50, y: 50 },
            size: panelData.size || { width: ${SIZES.panel.defaultWidth}, height: ${SIZES.panel.defaultHeight} },
            padding: panelData.padding || ${SIZES.panel.defaultPadding},
            borderRadius: panelData.borderRadius || ${SIZES.panel.defaultBorderRadius},
            backgroundColor: panelData.backgroundColor || '${COLORS.white.panelLight}',
            borderColor: panelData.borderColor || '${COLORS.white.border}',
            borderWidth: panelData.borderWidth || ${SIZES.panel.defaultBorderWidth},
            zIndex: page.panels.length + 1,
            locked: false,
            visible: true
          };
          page.panels.push(panel);
          saveState();
          renderPages();
          API.emitOutput('panel.created', { panelId: panel.id, pageIndex: state.currentPageIndex });
        }
      });

      // Handle entity.add input (for adding entities via pipeline)
      API.onInput('entity.add', (entityData) => {
        if (!entityData) return;
        const page = state.pages[state.currentPageIndex];
        if (!page) return;

        const entity = {
          id: entityData.id || generateId('entity'),
          panelId: entityData.panelId || null,
          position: entityData.position || { x: 100, y: 100 },
          scale: entityData.scale || 1,
          rotation: entityData.rotation || 0,
          zIndex: page.entities.length + 1,
          type: entityData.type || 'image',
          content: entityData.content || { type: 'image', src: '', width: 100, height: 100 },
          locked: false,
          visible: true
        };
        page.entities.push(entity);
        saveState();
        renderPages();
        API.emitOutput('entity.placed', { entityId: entity.id, type: entity.type });
      });

      API.onStateChange((newState) => loadState(newState));

      // Listen for Auto Page Turner events
      // Note: onEvent callback receives (payload, fullEvent) - first arg IS the payload
      API.onEvent('autoturn:page-turn', (payload, fullEvent) => {
        API.log('Received autoturn:page-turn event', payload);
        if (payload) {
          const pageNum = payload.page;
          if (payload.looped) {
            // Looped back to page 1
            goToPage(0, true);
          } else if (typeof pageNum === 'number') {
            goToPage(pageNum - 1, true);
          }
        }
      });

      // Listen for template:applied events from GraphicNovelTemplatesWidget
      // Note: onEvent callback receives (payload, fullEvent) - first arg IS the payload
      API.onEvent('template:applied', (payload, fullEvent) => {
        API.log('Received template:applied event', payload);
        if (payload && payload.panels) {
          const page = state.pages[state.currentPageIndex];
          if (page) {
            page.panels = payload.panels.map(p => ({
              ...p,
              id: generateId('panel')
            }));
            saveState();
            renderPages();
            API.emitOutput('panel.created', {
              templateId: payload.templateId,
              pageIndex: state.currentPageIndex,
              panelCount: payload.panels.length
            });
            API.log('Applied template from event:', payload.templateId);
          }
        }
      });

      // Listen for widget:output events from other widgets (for pipeline-free communication)
      // Note: onEvent callback receives (payload, fullEvent) - first arg IS the payload
      // For widget:output, payload has: { widgetInstanceId, portName, value }
      API.onEvent('widget:output', (payload, fullEvent) => {
        if (payload && payload.portName !== undefined) {
          const { portName, value } = payload;
          API.log('Received widget:output event', { portName, value });
          if (portName === 'page.next' && value) {
            navigatePages('next');
          } else if (portName === 'page.goto' && typeof value === 'number') {
            goToPage(value - 1, true);
          } else if (portName === 'page.previous' && value) {
            navigatePages('prev');
          } else if (portName === 'panels.export' && Array.isArray(value)) {
            // Handle panels.export output from templates widget
            const page = state.pages[state.currentPageIndex];
            if (page) {
              page.panels = value.map(p => ({
                ...p,
                id: generateId('panel')
              }));
              saveState();
              renderPages();
              API.emitOutput('panel.created', { pageIndex: state.currentPageIndex, panelCount: value.length });
              API.log('Applied panels from widget:output');
            }
          }
        }
      });

      API.onMount(function(context) {
        if (context.state && context.state.pages) {
          loadState(context.state);
        } else {
          updateDisplayMode();
        }
        API.log('StorybookWidget v3.0 mounted');

        // Emit initial page info for Auto Page Turner and other listeners
        setTimeout(() => {
          emitPageChanged();
          API.emit('storybook:page-changed', {
            pageIndex: state.currentPageIndex,
            totalPages: state.pages.length,
            displayMode: state.displayMode
          });
        }, ${TIMING.interval.debounce});
      });

      API.onDestroy(function() {
        API.log('StorybookWidget destroyed');
      });
    })();
`;

export const StorybookWidgetHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
${STORYBOOK_STYLES}
  </style>
</head>
<body>
  <div class="storybook-container" id="container">
    <div class="book-viewport" id="bookViewport">
      <div class="book-container spread-mode" id="bookContainer">
        <!-- Left page (verso) -->
        <div class="page-wrapper left" id="leftPageWrapper">
          <div class="page-content" id="leftPage">
            <div class="drop-zone">
              <div class="drop-zone-icon">+</div>
              <span class="drop-zone-text">Drop to add</span>
              <span class="drop-zone-hint">Widgets, stickers, or images</span>
            </div>
            <button class="add-panel-btn" id="addPanelBtnLeft" title="Add Panel">+</button>
          </div>
        </div>

        <!-- Right page (recto) -->
        <div class="page-wrapper right" id="rightPageWrapper">
          <div class="page-content" id="rightPage">
            <div class="drop-zone">
              <div class="drop-zone-icon">+</div>
              <span class="drop-zone-text">Drop to add</span>
              <span class="drop-zone-hint">Widgets, stickers, or images</span>
            </div>
            <button class="add-panel-btn" id="addPanelBtnRight" title="Add Panel">+</button>
          </div>
        </div>

        <!-- Page flipper -->
        <div class="page-flipper right" id="pageFlipper">
          <div class="page-front" id="flipperFront"></div>
          <div class="page-back" id="flipperBack"></div>
        </div>
      </div>
    </div>

    <div class="storybook-footer">
      <button class="nav-btn active" id="displayModeBtn" title="Toggle display mode">2</button>
      <button class="nav-btn" id="prevPageBtn" title="Previous">&lt;</button>
      <span class="page-indicator" id="pageIndicator">Page 1 of 1</span>
      <button class="nav-btn" id="nextPageBtn" title="Next">&gt;</button>
      <button class="nav-btn add-page-btn" id="addPageBtn" title="Add Page">+</button>
    </div>
  </div>

  <script>
${STORYBOOK_SCRIPT}
  </script>
</body>
</html>
`;

export const StorybookWidget: BuiltinWidget = {
  manifest: StorybookWidgetManifest,
  html: StorybookWidgetHTML,
};

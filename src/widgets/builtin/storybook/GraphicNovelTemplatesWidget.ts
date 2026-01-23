/**
 * StickerNest v2 - Graphic Novel Templates Widget
 *
 * Provides pre-designed panel layout templates for storybook pages.
 * Templates can be applied to pages via drag-and-drop or pipeline connection.
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';
import { COLORS, SIZES, TIMING, CSS, SCROLLBAR_CSS } from './constants';

export const GraphicNovelTemplatesManifest: WidgetManifest = {
  id: 'stickernest.graphic-novel-templates',
  name: 'Panel Templates',
  version: '1.0.0',
  kind: 'utility',
  entry: 'index.html',
  description: 'Pre-designed comic panel layouts for storybook pages - drag templates onto pages or connect via pipeline',
  author: 'StickerNest',
  tags: ['templates', 'panels', 'comic', 'graphic-novel', 'layout', 'manga', 'storybook'],
  inputs: {
    'template.select': { type: 'string', description: 'Select a template by ID' },
    'pageSize.set': { type: 'object', description: 'Set target page dimensions { width, height }' },
  },
  outputs: {
    'template.selected': { type: 'object', description: 'Emitted when a template is selected' },
    'template.applied': { type: 'object', description: 'Emitted when a template is applied to a page' },
    'panels.export': { type: 'array', description: 'Export panels array for the selected template' },
  },
  capabilities: { draggable: true, resizable: true, rotatable: false },
  io: {
    inputs: ['ui.show', 'ui.hide'],
    outputs: ['ui.clicked'],
  },
  events: {
    emits: ['template:selected', 'template:applied'],
    listens: ['storybook:page-changed'],
  },
  size: { width: 320, height: 500, minWidth: 280, minHeight: 400, scaleMode: 'contain' },
};

// CSS built using shared constants
const TEMPLATES_STYLES = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: ${CSS.fontFamily};
      background: ${COLORS.background.dark};
      color: ${COLORS.white.primary};
    }

    .templates-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .templates-header {
      padding: ${SIZES.padding.lg}px ${SIZES.padding.xl}px;
      background: ${COLORS.background.darker};
      border-bottom: 1px solid ${COLORS.white.ghost};
    }

    .templates-header h3 {
      font-size: ${SIZES.fontSize.lg}px;
      font-weight: 600;
      margin-bottom: ${SIZES.gap.sm}px;
    }

    .category-tabs {
      display: flex;
      gap: ${SIZES.gap.sm}px;
    }

    .category-tab {
      padding: ${SIZES.padding.sm}px ${SIZES.padding.lg}px;
      font-size: ${SIZES.fontSize.sm}px;
      background: ${COLORS.white.panel};
      border: none;
      color: ${COLORS.white.muted};
      border-radius: ${SIZES.borderRadius.md}px;
      cursor: pointer;
      transition: ${CSS.transitionNormal};
    }

    .category-tab:hover {
      background: ${COLORS.white.ghost};
      color: ${COLORS.white.secondary};
    }

    .category-tab.active {
      background: ${COLORS.accent.subtle};
      color: ${COLORS.accent.base};
    }

    .templates-grid {
      flex: 1;
      overflow-y: auto;
      padding: ${SIZES.padding.lg}px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: ${SIZES.gap.md}px;
      align-content: start;
    }

    .template-card {
      aspect-ratio: 2/3;
      background: ${COLORS.white.panel};
      border: 2px solid ${COLORS.white.ghost};
      border-radius: ${SIZES.borderRadius.lg}px;
      cursor: grab;
      position: relative;
      overflow: hidden;
      transition: ${CSS.transitionNormal};
    }

    .template-card:hover {
      border-color: ${COLORS.accent.medium};
      background: ${COLORS.accent.ghost};
      transform: translateY(-2px);
    }

    .template-card.selected {
      border-color: ${COLORS.accent.light};
      box-shadow: 0 0 0 2px ${COLORS.accent.subtle};
    }

    .template-card:active {
      cursor: grabbing;
    }

    .template-preview {
      width: 100%;
      height: calc(100% - 28px);
      padding: ${SIZES.padding.md}px;
      display: flex;
      flex-direction: column;
      gap: ${SIZES.gap.xs}px;
    }

    .template-row {
      display: flex;
      gap: ${SIZES.gap.xs}px;
      flex: 1;
    }

    .template-panel {
      background: ${COLORS.accent.faint};
      border: 1px solid ${COLORS.accent.medium};
      border-radius: 2px;
      flex: 1;
    }

    .template-name {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      padding: ${SIZES.padding.sm}px;
      font-size: ${SIZES.fontSize.xs}px;
      text-align: center;
      background: ${COLORS.black.medium};
      color: ${COLORS.white.secondary};
    }

    .templates-footer {
      padding: ${SIZES.padding.lg}px;
      background: ${COLORS.background.darker};
      border-top: 1px solid ${COLORS.white.ghost};
      display: flex;
      gap: ${SIZES.gap.sm}px;
    }

    .apply-btn {
      flex: 1;
      padding: 10px;
      font-size: ${SIZES.fontSize.md}px;
      font-weight: 500;
      background: ${COLORS.accent.subtle};
      border: none;
      color: ${COLORS.accent.base};
      border-radius: ${SIZES.borderRadius.lg}px;
      cursor: pointer;
      transition: ${CSS.transitionNormal};
    }

    .apply-btn:hover:not(:disabled) {
      background: ${COLORS.accent.medium};
      color: white;
    }

    .apply-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    ${SCROLLBAR_CSS.replace('::-webkit-scrollbar', '.templates-grid::-webkit-scrollbar').replace('::-webkit-scrollbar-track', '.templates-grid::-webkit-scrollbar-track').replace('::-webkit-scrollbar-thumb', '.templates-grid::-webkit-scrollbar-thumb')}
`;

// JavaScript code
const TEMPLATES_SCRIPT = `
    (function() {
      const API = window.WidgetAPI;

      const templatesGrid = document.getElementById('templatesGrid');
      const applyBtn = document.getElementById('applyBtn');
      const categoryTabs = document.querySelectorAll('.category-tab');

      let selectedTemplate = null;
      let pageWidth = ${SIZES.page.defaultWidth};
      let pageHeight = ${SIZES.page.defaultHeight};

      // Template definitions - panels are defined as percentages
      const templates = {
        basic: [
          {
            id: 'single-full',
            name: 'Full Page',
            rows: [[1]]
          },
          {
            id: 'two-equal',
            name: '2 Equal',
            rows: [[1], [1]]
          },
          {
            id: 'three-equal',
            name: '3 Equal',
            rows: [[1], [1], [1]]
          },
          {
            id: 'four-grid',
            name: '4 Grid',
            rows: [[1, 1], [1, 1]]
          },
          {
            id: 'top-split',
            name: 'Top Split',
            rows: [[1], [1, 1]]
          },
          {
            id: 'bottom-split',
            name: 'Bottom Split',
            rows: [[1, 1], [1]]
          },
        ],
        action: [
          {
            id: 'hero-top',
            name: 'Hero Top',
            rows: [[1], [1, 1, 1]],
            rowHeights: [0.6, 0.4]
          },
          {
            id: 'hero-bottom',
            name: 'Hero Bottom',
            rows: [[1, 1, 1], [1]],
            rowHeights: [0.4, 0.6]
          },
          {
            id: 'diagonal-focus',
            name: 'Focus',
            rows: [[1, 2], [2, 1]]
          },
          {
            id: 'action-strip',
            name: 'Action Strip',
            rows: [[1], [1, 1, 1, 1], [1]]
          },
          {
            id: 'cascade',
            name: 'Cascade',
            rows: [[1], [1, 1], [1, 1, 1]]
          },
          {
            id: 'spotlight',
            name: 'Spotlight',
            rows: [[1, 1], [2], [1, 1]],
            rowHeights: [0.25, 0.5, 0.25]
          },
        ],
        manga: [
          {
            id: 'manga-basic',
            name: 'Manga Basic',
            rows: [[1, 1], [1], [1, 1]]
          },
          {
            id: 'manga-vertical',
            name: 'Vertical',
            rows: [[1, 1, 1]]
          },
          {
            id: 'manga-dramatic',
            name: 'Dramatic',
            rows: [[3, 1], [1, 3]],
            rowHeights: [0.5, 0.5]
          },
          {
            id: 'manga-flow',
            name: 'Flow',
            rows: [[1], [1, 2], [2, 1], [1]]
          },
          {
            id: 'manga-tense',
            name: 'Tension',
            rows: [[1, 1], [1], [1, 1], [1]],
            rowHeights: [0.2, 0.3, 0.2, 0.3]
          },
          {
            id: 'manga-impact',
            name: 'Impact',
            rows: [[1, 1, 1], [3], [1, 1, 1]],
            rowHeights: [0.25, 0.5, 0.25]
          },
        ]
      };

      let currentCategory = 'basic';

      function renderTemplates() {
        templatesGrid.innerHTML = '';
        const categoryTemplates = templates[currentCategory] || [];

        categoryTemplates.forEach(template => {
          const card = document.createElement('div');
          card.className = 'template-card' + (selectedTemplate?.id === template.id ? ' selected' : '');
          card.dataset.templateId = template.id;
          card.draggable = true;

          // Build preview
          const preview = document.createElement('div');
          preview.className = 'template-preview';

          const rowHeights = template.rowHeights || template.rows.map(() => 1 / template.rows.length);
          const totalHeight = rowHeights.reduce((a, b) => a + b, 0);

          template.rows.forEach((row, rowIdx) => {
            const rowEl = document.createElement('div');
            rowEl.className = 'template-row';
            rowEl.style.flex = (rowHeights[rowIdx] / totalHeight);

            const totalFlex = row.reduce((a, b) => a + b, 0);
            row.forEach(flex => {
              const panel = document.createElement('div');
              panel.className = 'template-panel';
              panel.style.flex = flex / totalFlex;
              rowEl.appendChild(panel);
            });

            preview.appendChild(rowEl);
          });

          const name = document.createElement('div');
          name.className = 'template-name';
          name.textContent = template.name;

          card.appendChild(preview);
          card.appendChild(name);

          card.addEventListener('click', () => selectTemplate(template));
          card.addEventListener('dragstart', (e) => {
            selectTemplate(template);
            e.dataTransfer.setData('text/template-id', template.id);
            e.dataTransfer.setData('application/json', JSON.stringify(generatePanels(template)));
          });

          templatesGrid.appendChild(card);
        });
      }

      function selectTemplate(template) {
        selectedTemplate = template;
        renderTemplates();
        applyBtn.disabled = false;
        applyBtn.textContent = 'Apply: ' + template.name;

        API.emitOutput('template.selected', {
          id: template.id,
          name: template.name,
          panels: generatePanels(template)
        });
      }

      function generatePanels(template) {
        const panels = [];
        const padding = ${SIZES.padding.lg};
        const gap = ${SIZES.gap.sm};
        const usableWidth = pageWidth - (padding * 2);
        const usableHeight = pageHeight - (padding * 2);

        const rowHeights = template.rowHeights || template.rows.map(() => 1 / template.rows.length);
        const totalHeightRatio = rowHeights.reduce((a, b) => a + b, 0);

        let currentY = padding;

        template.rows.forEach((row, rowIdx) => {
          const rowHeight = (rowHeights[rowIdx] / totalHeightRatio) * usableHeight - (rowIdx < template.rows.length - 1 ? gap : 0);
          const totalFlex = row.reduce((a, b) => a + b, 0);

          let currentX = padding;

          row.forEach((flex, colIdx) => {
            const panelWidth = (flex / totalFlex) * usableWidth - (colIdx < row.length - 1 ? gap : 0);

            panels.push({
              id: 'panel-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9),
              position: { x: Math.round(currentX), y: Math.round(currentY) },
              size: { width: Math.round(panelWidth), height: Math.round(rowHeight) },
              padding: ${SIZES.panel.defaultPadding},
              borderRadius: ${SIZES.panel.defaultBorderRadius},
              backgroundColor: '${COLORS.white.panelLight}',
              borderColor: '${COLORS.white.border}',
              borderWidth: ${SIZES.panel.defaultBorderWidth},
              zIndex: panels.length + 1,
              locked: false,
              visible: true
            });

            currentX += panelWidth + gap;
          });

          currentY += rowHeight + gap;
        });

        return panels;
      }

      function applyTemplate() {
        if (!selectedTemplate) return;

        const panels = generatePanels(selectedTemplate);
        API.emitOutput('panels.export', panels);
        API.emitOutput('template.applied', {
          id: selectedTemplate.id,
          name: selectedTemplate.name,
          panelCount: panels.length
        });
        API.emit('template:applied', { templateId: selectedTemplate.id, panels });
      }

      // Event listeners
      categoryTabs.forEach(tab => {
        tab.addEventListener('click', () => {
          categoryTabs.forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          currentCategory = tab.dataset.category;
          selectedTemplate = null;
          applyBtn.disabled = true;
          applyBtn.textContent = 'Select a Template';
          renderTemplates();
        });
      });

      applyBtn.addEventListener('click', applyTemplate);

      // API handlers
      API.onInput('template.select', (templateId) => {
        for (const category of Object.values(templates)) {
          const template = category.find(t => t.id === templateId);
          if (template) {
            selectTemplate(template);
            break;
          }
        }
      });

      API.onInput('pageSize.set', (size) => {
        if (size && size.width && size.height) {
          pageWidth = size.width;
          pageHeight = size.height;
        }
      });

      API.onMount(function() {
        renderTemplates();
        API.log('GraphicNovelTemplatesWidget mounted');
      });
    })();
`;

export const GraphicNovelTemplatesHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
${TEMPLATES_STYLES}
  </style>
</head>
<body>
  <div class="templates-container">
    <div class="templates-header">
      <h3>Panel Templates</h3>
      <div class="category-tabs">
        <button class="category-tab active" data-category="basic">Basic</button>
        <button class="category-tab" data-category="action">Action</button>
        <button class="category-tab" data-category="manga">Manga</button>
      </div>
    </div>

    <div class="templates-grid" id="templatesGrid"></div>

    <div class="templates-footer">
      <button class="apply-btn" id="applyBtn" disabled>Select a Template</button>
    </div>
  </div>

  <script>
${TEMPLATES_SCRIPT}
  </script>
</body>
</html>
`;

export const GraphicNovelTemplatesWidget: BuiltinWidget = {
  manifest: GraphicNovelTemplatesManifest,
  html: GraphicNovelTemplatesHTML,
};

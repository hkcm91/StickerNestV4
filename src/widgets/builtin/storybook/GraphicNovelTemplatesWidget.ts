/**
 * StickerNest v2 - Graphic Novel Templates Widget
 *
 * Provides pre-designed panel layout templates for storybook pages.
 * Templates can be applied to pages via drag-and-drop or pipeline connection.
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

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

export const GraphicNovelTemplatesHTML = `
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
      background: rgba(20, 20, 30, 0.95);
      color: rgba(255,255,255,0.9);
    }

    .templates-container {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .templates-header {
      padding: 12px 16px;
      background: rgba(0,0,0,0.3);
      border-bottom: 1px solid rgba(255,255,255,0.1);
    }

    .templates-header h3 {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 8px;
    }

    .category-tabs {
      display: flex;
      gap: 8px;
    }

    .category-tab {
      padding: 6px 12px;
      font-size: 12px;
      background: rgba(255,255,255,0.05);
      border: none;
      color: rgba(255,255,255,0.6);
      border-radius: 6px;
      cursor: pointer;
      transition: all 0.2s;
    }

    .category-tab:hover {
      background: rgba(255,255,255,0.1);
      color: rgba(255,255,255,0.8);
    }

    .category-tab.active {
      background: rgba(139, 92, 246, 0.3);
      color: rgba(139, 92, 246, 1);
    }

    .templates-grid {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      align-content: start;
    }

    .template-card {
      aspect-ratio: 2/3;
      background: rgba(255,255,255,0.05);
      border: 2px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      cursor: grab;
      position: relative;
      overflow: hidden;
      transition: all 0.2s;
    }

    .template-card:hover {
      border-color: rgba(139, 92, 246, 0.5);
      background: rgba(139, 92, 246, 0.1);
      transform: translateY(-2px);
    }

    .template-card.selected {
      border-color: rgba(139, 92, 246, 0.8);
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.3);
    }

    .template-card:active {
      cursor: grabbing;
    }

    .template-preview {
      width: 100%;
      height: calc(100% - 28px);
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .template-row {
      display: flex;
      gap: 4px;
      flex: 1;
    }

    .template-panel {
      background: rgba(139, 92, 246, 0.2);
      border: 1px solid rgba(139, 92, 246, 0.4);
      border-radius: 2px;
      flex: 1;
    }

    .template-name {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 6px;
      font-size: 10px;
      text-align: center;
      background: rgba(0,0,0,0.5);
      color: rgba(255,255,255,0.8);
    }

    .templates-footer {
      padding: 12px;
      background: rgba(0,0,0,0.3);
      border-top: 1px solid rgba(255,255,255,0.1);
      display: flex;
      gap: 8px;
    }

    .apply-btn {
      flex: 1;
      padding: 10px;
      font-size: 13px;
      font-weight: 500;
      background: rgba(139, 92, 246, 0.3);
      border: none;
      color: rgba(139, 92, 246, 1);
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.2s;
    }

    .apply-btn:hover:not(:disabled) {
      background: rgba(139, 92, 246, 0.5);
      color: white;
    }

    .apply-btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .templates-grid::-webkit-scrollbar {
      width: 6px;
    }
    .templates-grid::-webkit-scrollbar-track {
      background: rgba(0,0,0,0.1);
    }
    .templates-grid::-webkit-scrollbar-thumb {
      background: rgba(255,255,255,0.1);
      border-radius: 3px;
    }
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
    (function() {
      const API = window.WidgetAPI;

      const templatesGrid = document.getElementById('templatesGrid');
      const applyBtn = document.getElementById('applyBtn');
      const categoryTabs = document.querySelectorAll('.category-tab');

      let selectedTemplate = null;
      let pageWidth = 320;
      let pageHeight = 450;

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
        const padding = 12;
        const gap = 8;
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
              padding: 8,
              borderRadius: 4,
              backgroundColor: 'rgba(255,255,255,0.03)',
              borderColor: 'rgba(255,255,255,0.15)',
              borderWidth: 2,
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
  </script>
</body>
</html>
`;

export const GraphicNovelTemplatesWidget: BuiltinWidget = {
  manifest: GraphicNovelTemplatesManifest,
  html: GraphicNovelTemplatesHTML,
};

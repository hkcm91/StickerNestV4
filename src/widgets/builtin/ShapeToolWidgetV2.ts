/**
 * StickerNest v2 - Shape Tool Widget (Industry Standard - Figma/Canva/Adobe-level)
 *
 * Professional vector shape tool with:
 * - 22+ shape types
 * - Gradient fills (linear/radial)
 * - Full shadow controls
 * - Stroke styles (solid/dashed/dotted)
 * - Shape-specific options (polygon sides, star points, arrow heads)
 * - Collapsible sections
 * - Real-time preview
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

export const ShapeToolWidgetV2Manifest: WidgetManifest = {
  id: 'stickernest.shape-tool-v2',
  name: 'Shape Tool Pro',
  version: '3.0.0',
  kind: '2d',
  entry: 'index.html',
  description: 'Industry-standard shape tool with gradients, shadows, stroke styles, and 22+ shapes',
  author: 'StickerNest',
  tags: ['shape', 'vector', 'design', 'tool', 'graphics', 'svg', 'gradient'],
  capabilities: {
    draggable: true,
    resizable: true,
    canEdit: ['shape', 'vector'],
    canCreate: ['shape'],
    isDesignTool: true,
  },
  inputs: {
    'shape.load': {
      type: 'object',
      description: 'Load shape properties from external source',
    },
    'style.apply': {
      type: 'object',
      description: 'Apply style preset or custom styles',
    },
    'color.set': {
      type: 'string',
      description: 'Set fill color from color picker',
    },
    'entity:selected': {
      type: 'object',
      description: 'Entity selected on canvas',
    },
  },
  outputs: {
    'shape.created': {
      type: 'object',
      description: 'Emitted when shape is added to canvas',
    },
    'shape.style-changed': {
      type: 'object',
      description: 'Emitted when shape style changes',
    },
  },
  events: {
    emits: ['canvas:add-shape', 'canvas:style-changed'],
    listens: ['widget:selected', 'widget:deselected', 'entity:selected', 'selection:cleared', 'brand:color-changed'],
  },
  io: {
    inputs: ['shape.load', 'style.apply', 'color.set'],
    outputs: ['shape.created', 'shape.style-changed'],
  },
  size: {
    width: 340,
    height: 800,
    minWidth: 300,
    minHeight: 600,
    maxWidth: 500,
  },
};

export const ShapeToolWidgetV2HTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no">
  <style>
    :root {
      --sn-bg-primary: #0f0f19;
      --sn-bg-secondary: #1a1a2e;
      --sn-bg-tertiary: #252538;
      --sn-bg-quaternary: #2d2d44;
      --sn-text-primary: #e2e8f0;
      --sn-text-secondary: #94a3b8;
      --sn-text-muted: #64748b;
      --sn-accent-primary: #8b5cf6;
      --sn-accent-secondary: #a78bfa;
      --sn-accent-gradient: linear-gradient(135deg, #8b5cf6, #06b6d4);
      --sn-border-primary: rgba(139, 92, 246, 0.2);
      --sn-border-hover: rgba(139, 92, 246, 0.4);
      --sn-radius-sm: 4px;
      --sn-radius-md: 6px;
      --sn-radius-lg: 8px;
      --sn-transition: 0.15s ease;
      --sn-success: #22c55e;
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }

    html, body {
      width: 100%;
      height: 100%;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: var(--sn-bg-primary);
      color: var(--sn-text-primary);
    }

    body { display: flex; flex-direction: column; }

    /* Header */
    .header {
      padding: 10px 12px;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
    }

    .add-btn {
      width: 100%;
      padding: 10px 14px;
      background: var(--sn-accent-gradient);
      border: none;
      border-radius: var(--sn-radius-md);
      color: white;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: all var(--sn-transition);
      touch-action: manipulation;
    }

    .add-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3); }
    .add-btn:active { transform: scale(0.98); }
    .add-btn svg { width: 16px; height: 16px; }

    /* Selection Status */
    .selection-status {
      padding: 6px 12px;
      background: var(--sn-bg-secondary);
      border-bottom: 1px solid var(--sn-border-primary);
      font-size: 10px;
      color: var(--sn-text-muted);
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .selection-status.has-selection { color: var(--sn-success); }
    .selection-status .dot {
      width: 5px; height: 5px;
      border-radius: 50%;
      background: var(--sn-text-muted);
    }
    .selection-status.has-selection .dot { background: var(--sn-success); }

    /* Preview Canvas */
    .preview-canvas {
      flex: 0 0 90px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
      position: relative;
    }

    #shapePreview { max-width: 70px; max-height: 70px; }

    /* Shape Grid */
    .shape-picker {
      padding: 8px;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
    }

    .shape-grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      gap: 3px;
    }

    .shape-btn {
      aspect-ratio: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      cursor: pointer;
      transition: all var(--sn-transition);
      padding: 4px;
      touch-action: manipulation;
    }

    .shape-btn:hover { border-color: var(--sn-border-hover); background: var(--sn-bg-quaternary); }
    .shape-btn.active { border-color: var(--sn-accent-primary); background: rgba(139, 92, 246, 0.15); }
    .shape-btn svg { width: 100%; height: 100%; fill: var(--sn-text-secondary); }
    .shape-btn.active svg { fill: var(--sn-accent-primary); }

    /* Controls Panel */
    .controls-panel {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      background: var(--sn-bg-secondary);
      -webkit-overflow-scrolling: touch;
    }

    /* Collapsible Section */
    .collapsible-section {
      border-bottom: 1px solid var(--sn-border-primary);
    }

    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      cursor: pointer;
      background: var(--sn-bg-tertiary);
      user-select: none;
    }

    .section-header:hover { background: var(--sn-bg-quaternary); }

    .section-title {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sn-text-secondary);
    }

    .section-chevron {
      width: 14px;
      height: 14px;
      fill: var(--sn-text-muted);
      transition: transform var(--sn-transition);
    }

    .collapsible-section.collapsed .section-chevron { transform: rotate(-90deg); }

    .section-content {
      padding: 10px 12px;
      display: block;
    }

    .collapsible-section.collapsed .section-content { display: none; }

    .control-row {
      display: flex;
      gap: 8px;
      margin-bottom: 8px;
    }

    .control-row:last-child { margin-bottom: 0; }

    .control-group { flex: 1; min-width: 0; }

    .control-label {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: var(--sn-text-secondary);
      margin-bottom: 4px;
    }

    .control-value {
      color: var(--sn-accent-primary);
      font-weight: 600;
      font-size: 9px;
      font-family: monospace;
    }

    /* Range Sliders */
    input[type="range"] {
      width: 100%;
      height: 4px;
      -webkit-appearance: none;
      background: var(--sn-bg-primary);
      border-radius: 2px;
      cursor: pointer;
    }

    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 14px; height: 14px;
      background: var(--sn-accent-primary);
      border-radius: 50%;
      cursor: pointer;
      transition: transform var(--sn-transition);
    }

    input[type="range"]::-webkit-slider-thumb:hover { transform: scale(1.15); }

    /* Toggle Row */
    .toggle-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 6px 8px;
      background: var(--sn-bg-primary);
      border-radius: var(--sn-radius-sm);
      margin-bottom: 8px;
    }

    .toggle-label { font-size: 10px; color: var(--sn-text-secondary); }

    .toggle-switch {
      position: relative;
      width: 32px; height: 18px;
      background: var(--sn-bg-tertiary);
      border-radius: 9px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .toggle-switch.active { background: var(--sn-accent-primary); }

    .toggle-switch::after {
      content: '';
      position: absolute;
      top: 2px; left: 2px;
      width: 14px; height: 14px;
      background: white;
      border-radius: 50%;
      transition: all var(--sn-transition);
    }

    .toggle-switch.active::after { left: 16px; }

    /* Color Row */
    .color-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    input[type="color"] {
      width: 32px; height: 28px;
      padding: 0;
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      cursor: pointer;
      background: none;
    }

    input[type="color"]::-webkit-color-swatch-wrapper { padding: 2px; }
    input[type="color"]::-webkit-color-swatch { border: none; border-radius: 2px; }

    .color-hex {
      flex: 1;
      padding: 6px 8px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
      font-family: monospace;
    }

    /* Color Presets */
    .color-presets {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      margin-top: 6px;
    }

    .color-preset {
      width: 18px; height: 18px;
      border-radius: 3px;
      cursor: pointer;
      border: 2px solid transparent;
      transition: all var(--sn-transition);
    }

    .color-preset:hover { transform: scale(1.15); }
    .color-preset.active { border-color: white; }

    /* Select Dropdown */
    select {
      width: 100%;
      padding: 6px 8px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
      cursor: pointer;
    }

    select option { background: var(--sn-bg-primary); }

    /* Button Group */
    .btn-group {
      display: flex;
      gap: 3px;
      background: var(--sn-bg-primary);
      padding: 3px;
      border-radius: var(--sn-radius-sm);
    }

    .btn-group-item {
      flex: 1;
      padding: 5px 8px;
      background: transparent;
      border: none;
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      font-size: 10px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .btn-group-item:hover { background: var(--sn-bg-quaternary); }
    .btn-group-item.active { background: var(--sn-accent-primary); color: white; }

    /* Gradient Stops Editor */
    .gradient-bar {
      height: 24px;
      border-radius: var(--sn-radius-sm);
      margin-bottom: 8px;
      position: relative;
      cursor: pointer;
    }

    .gradient-stop {
      position: absolute;
      top: -2px;
      width: 12px;
      height: 28px;
      background: white;
      border: 2px solid var(--sn-accent-primary);
      border-radius: 3px;
      transform: translateX(-50%);
      cursor: grab;
    }

    .gradient-stop.active { border-color: #06b6d4; }

    /* Scrollbar */
    ::-webkit-scrollbar { width: 5px; }
    ::-webkit-scrollbar-track { background: var(--sn-bg-primary); }
    ::-webkit-scrollbar-thumb { background: var(--sn-bg-tertiary); border-radius: 3px; }

    /* Mobile */
    @media (pointer: coarse) {
      .shape-btn { min-height: 36px; }
      .toggle-switch { width: 40px; height: 22px; }
      .toggle-switch::after { width: 18px; height: 18px; }
      .toggle-switch.active::after { left: 20px; }
      input[type="range"]::-webkit-slider-thumb { width: 18px; height: 18px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
  </style>
</head>
<body>
  <div class="header">
    <button class="add-btn" id="addShapeBtn" aria-label="Add shape to canvas">
      <svg viewBox="0 0 24 24" fill="currentColor">
        <path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>
      </svg>
      Add Shape to Canvas
    </button>
  </div>

  <div class="selection-status" id="selectionStatus" role="status" aria-live="polite">
    <span class="dot"></span>
    <span id="statusText">No shape selected</span>
  </div>

  <div class="preview-canvas">
    <svg id="shapePreview" viewBox="0 0 100 100" width="70" height="70">
      <defs id="previewDefs"></defs>
      <g id="previewGroup"></g>
    </svg>
  </div>

  <div class="shape-picker">
    <div class="shape-grid" id="shapeGrid"></div>
  </div>

  <div class="controls-panel" id="controlsPanel"></div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // =========================================================================
      // Shape Definitions
      // =========================================================================
      // =========================================================================
      // Sanitization Utilities (XSS Prevention)
      // =========================================================================
      function sanitizeColor(color) {
        // Allow valid hex colors, rgb/rgba, and named colors
        if (typeof color !== 'string') return '#888888';
        // Hex colors
        if (/^#[0-9A-Fa-f]{3,8}$/.test(color)) return color;
        // rgb/rgba with only numbers, commas, spaces, periods, and parentheses
        if (/^rgba?\\([\\d\\s,.%]+\\)$/.test(color)) return color;
        // url() references for gradients (only alphanumeric and hyphens)
        if (/^url\\(#[a-zA-Z0-9_-]+\\)$/.test(color)) return color;
        // 'none' keyword
        if (color === 'none') return color;
        return '#888888'; // Default safe color
      }

      function sanitizeNumber(value, defaultVal, min, max) {
        var num = parseFloat(value);
        if (isNaN(num)) return defaultVal;
        if (min !== undefined && num < min) return min;
        if (max !== undefined && num > max) return max;
        return num;
      }

      function sanitizeStrokeDasharray(dasharray) {
        if (!dasharray || dasharray === 'none' || dasharray === '') return 'none';
        // Only allow numbers and commas
        if (/^[\\d,\\s]+$/.test(dasharray)) return dasharray;
        return 'none';
      }

      function sanitizeLinecap(value) {
        var allowed = ['butt', 'round', 'square'];
        return allowed.includes(value) ? value : 'round';
      }

      function sanitizeLinejoin(value) {
        var allowed = ['miter', 'round', 'bevel'];
        return allowed.includes(value) ? value : 'round';
      }

      function escapeHtml(text) {
        if (typeof text !== 'string') return '';
        var div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
      }

      const SHAPES = [
        { id: 'rectangle', label: 'Rectangle', svg: '<rect x="3" y="3" width="18" height="18" rx="0"/>' },
        { id: 'roundedRect', label: 'Rounded Rectangle', svg: '<rect x="3" y="3" width="18" height="18" rx="4"/>' },
        { id: 'circle', label: 'Circle', svg: '<circle cx="12" cy="12" r="9"/>' },
        { id: 'ellipse', label: 'Ellipse', svg: '<ellipse cx="12" cy="12" rx="10" ry="6"/>' },
        { id: 'triangle', label: 'Triangle', svg: '<polygon points="12,3 22,21 2,21"/>' },
        { id: 'roundedTriangle', label: 'Rounded Triangle', svg: '<path d="M12 4 Q21 20 20 21 L4 21 Q3 20 12 4 Z"/>' },
        { id: 'diamond', label: 'Diamond', svg: '<polygon points="12,2 22,12 12,22 2,12"/>' },
        { id: 'rhombus', label: 'Rhombus', svg: '<polygon points="12,2 20,12 12,22 4,12"/>' },
        { id: 'pentagon', label: 'Pentagon', svg: '<polygon points="12,2 22,9 18,21 6,21 2,9"/>' },
        { id: 'hexagon', label: 'Hexagon', svg: '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7"/>' },
        { id: 'octagon', label: 'Octagon', svg: '<polygon points="7,2 17,2 22,7 22,17 17,22 7,22 2,17 2,7"/>' },
        { id: 'polygon', label: 'Polygon', svg: '<polygon points="12,2 21,7 21,17 12,22 3,17 3,7"/>' },
        { id: 'star', label: 'Star', svg: '<polygon points="12,2 15,9 22,9 17,14 19,21 12,17 5,21 7,14 2,9 9,9"/>' },
        { id: 'cross', label: 'Cross', svg: '<path d="M9,2 L15,2 L15,9 L22,9 L22,15 L15,15 L15,22 L9,22 L9,15 L2,15 L2,9 L9,9 Z"/>' },
        { id: 'plus', label: 'Plus', svg: '<path d="M10,4 L14,4 L14,10 L20,10 L20,14 L14,14 L14,20 L10,20 L10,14 L4,14 L4,10 L10,10 Z"/>' },
        { id: 'heart', label: 'Heart', svg: '<path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/>' },
        { id: 'cloud', label: 'Cloud', svg: '<path d="M19.35 10.04A7.49 7.49 0 0012 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 000 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" transform="scale(0.95) translate(1,1)"/>' },
        { id: 'speechBubble', label: 'Speech Bubble', svg: '<path d="M20 2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4V4c0-1.1-.9-2-2-2z"/>' },
        { id: 'chevron', label: 'Chevron', svg: '<path d="M4 2 L12 12 L4 22 L10 22 L18 12 L10 2 Z"/>' },
        { id: 'parallelogram', label: 'Parallelogram', svg: '<polygon points="6,3 22,3 18,21 2,21"/>' },
        { id: 'arrow', label: 'Arrow', svg: '<path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8-8-8z"/>' },
        { id: 'line', label: 'Line', svg: '<line x1="3" y1="21" x2="21" y2="3" stroke-width="2"/>' },
      ];

      // =========================================================================
      // State
      // =========================================================================
      const state = {
        shape: 'rectangle',
        fill: {
          enabled: true,
          type: 'solid',
          color: '#8b5cf6',
          gradientStops: [
            { offset: 0, color: '#8b5cf6' },
            { offset: 1, color: '#06b6d4' }
          ],
          gradientAngle: 135,
          gradientCenter: { x: 0.5, y: 0.5 }
        },
        stroke: {
          enabled: false,
          color: '#6d28d9',
          width: 2,
          dasharray: '',
          linecap: 'round',
          linejoin: 'round'
        },
        cornerRadius: 0,
        opacity: 100,
        shadow: {
          enabled: false,
          offsetX: 2,
          offsetY: 4,
          blur: 8,
          spread: 0,
          color: '#000000',
          opacity: 0.3
        },
        // Shape-specific options
        polygonSides: 6,
        starPoints: 5,
        starInnerRadius: 0.5,
        arrowHead: 'arrow',
        arrowTail: 'none',
        selectedId: null,
      };

      // Collapsed sections state
      const collapsedSections = {
        fill: false,
        stroke: false,
        shadow: true,
        shapeOptions: true
      };

      // =========================================================================
      // Shape Path Generators
      // =========================================================================
      function createPolygon(sides, radius, cx, cy) {
        var points = [];
        for (var i = 0; i < sides; i++) {
          var angle = (i * 2 * Math.PI / sides) - Math.PI / 2;
          var x = cx + radius * Math.cos(angle);
          var y = cy + radius * Math.sin(angle);
          points.push(x + ',' + y);
        }
        return '<polygon points="' + points.join(' ') + '"/>';
      }

      function createStar(pts, outerR, innerR, cx, cy) {
        var points = [];
        for (var i = 0; i < pts * 2; i++) {
          var r = i % 2 === 0 ? outerR : innerR;
          var angle = (i * Math.PI / pts) - Math.PI / 2;
          var x = cx + r * Math.cos(angle);
          var y = cy + r * Math.sin(angle);
          points.push(x + ',' + y);
        }
        return '<polygon points="' + points.join(' ') + '"/>';
      }

      function createRoundedTriangle(cx, cy, size, radius) {
        var r = Math.min(radius, size * 0.3);
        return '<path d="M' + cx + ' ' + (cy - size * 0.45) +
               ' Q' + (cx + size * 0.45) + ' ' + (cy + size * 0.35) + ' ' + (cx + size * 0.4) + ' ' + (cy + size * 0.45) +
               ' L' + (cx - size * 0.4) + ' ' + (cy + size * 0.45) +
               ' Q' + (cx - size * 0.45) + ' ' + (cy + size * 0.35) + ' ' + cx + ' ' + (cy - size * 0.45) +
               ' Z"/>';
      }

      function createCloud(cx, cy, width, height) {
        var w = width * 0.8;
        var h = height * 0.6;
        return '<ellipse cx="' + (cx - w * 0.25) + '" cy="' + (cy + h * 0.1) + '" rx="' + (w * 0.35) + '" ry="' + (h * 0.4) + '"/>' +
               '<ellipse cx="' + cx + '" cy="' + (cy - h * 0.1) + '" rx="' + (w * 0.4) + '" ry="' + (h * 0.5) + '"/>' +
               '<ellipse cx="' + (cx + w * 0.28) + '" cy="' + (cy + h * 0.05) + '" rx="' + (w * 0.3) + '" ry="' + (h * 0.35) + '"/>' +
               '<rect x="' + (cx - w * 0.45) + '" y="' + cy + '" width="' + (w * 0.9) + '" height="' + (h * 0.5) + '"/>';
      }

      function createSpeechBubble(cx, cy, width, height) {
        var w = width * 0.9;
        var h = height * 0.7;
        var r = Math.min(w, h) * 0.15;
        return '<path d="M' + (cx - w/2 + r) + ' ' + (cy - h/2) +
               ' h' + (w - 2*r) +
               ' a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r +
               ' v' + (h * 0.5) +
               ' a' + r + ' ' + r + ' 0 0 1 -' + r + ' ' + r +
               ' h-' + (w * 0.4) +
               ' l-' + (w * 0.1) + ' ' + (h * 0.25) +
               ' l0 -' + (h * 0.25) +
               ' h-' + (w * 0.3 - r) +
               ' a' + r + ' ' + r + ' 0 0 1 -' + r + ' -' + r +
               ' v-' + (h * 0.5) +
               ' a' + r + ' ' + r + ' 0 0 1 ' + r + ' -' + r +
               ' Z"/>';
      }

      function createChevron(cx, cy, width, height) {
        var w = width * 0.8;
        var h = height * 0.8;
        return '<path d="M' + (cx - w/2) + ' ' + (cy - h/2) +
               ' L' + (cx - w/6) + ' ' + cy +
               ' L' + (cx - w/2) + ' ' + (cy + h/2) +
               ' L' + (cx + w/6) + ' ' + (cy + h/2) +
               ' L' + (cx + w/2) + ' ' + cy +
               ' L' + (cx + w/6) + ' ' + (cy - h/2) +
               ' Z"/>';
      }

      function createParallelogram(cx, cy, width, height) {
        var w = width * 0.9;
        var h = height * 0.8;
        var skew = w * 0.2;
        return '<polygon points="' + (cx - w/2 + skew) + ',' + (cy - h/2) + ' ' +
               (cx + w/2) + ',' + (cy - h/2) + ' ' +
               (cx + w/2 - skew) + ',' + (cy + h/2) + ' ' +
               (cx - w/2) + ',' + (cy + h/2) + '"/>';
      }

      function createCross(cx, cy, size) {
        var arm = size * 0.3;
        var half = size * 0.45;
        return '<path d="M' + (cx - arm) + ' ' + (cy - half) +
               ' h' + (arm * 2) +
               ' v' + (half - arm) +
               ' h' + (half - arm) +
               ' v' + (arm * 2) +
               ' h-' + (half - arm) +
               ' v' + (half - arm) +
               ' h-' + (arm * 2) +
               ' v-' + (half - arm) +
               ' h-' + (half - arm) +
               ' v-' + (arm * 2) +
               ' h' + (half - arm) +
               ' Z"/>';
      }

      function createHeart(cx, cy, size) {
        var s = size * 0.9;
        return '<path d="M' + cx + ' ' + (cy + s * 0.4) +
               ' C' + (cx - s * 0.5) + ' ' + (cy + s * 0.1) + ',' + (cx - s * 0.5) + ' ' + (cy - s * 0.3) + ',' + cx + ' ' + (cy - s * 0.1) +
               ' C' + (cx + s * 0.5) + ' ' + (cy - s * 0.3) + ',' + (cx + s * 0.5) + ' ' + (cy + s * 0.1) + ',' + cx + ' ' + (cy + s * 0.4) +
               ' Z"/>';
      }

      function createArrowShape(cx, cy, width, height, headStyle, tailStyle) {
        var w = width * 0.8;
        var h = height * 0.3;
        var arrowSize = Math.min(w, h) * 0.5;

        var path = 'M' + (cx - w/2) + ' ' + cy;
        path += ' L' + (cx + w/2 - arrowSize) + ' ' + cy;

        if (headStyle === 'arrow' || headStyle === 'triangle') {
          path += ' L' + (cx + w/2 - arrowSize) + ' ' + (cy - h/2);
          path += ' L' + (cx + w/2) + ' ' + cy;
          path += ' L' + (cx + w/2 - arrowSize) + ' ' + (cy + h/2);
          path += ' L' + (cx + w/2 - arrowSize) + ' ' + cy;
        }

        return '<path d="' + path + '" stroke-width="' + Math.max(2, h * 0.3) + '" fill="none"/>';
      }

      function getShapePath(shapeType, cx, cy, width, height) {
        var r = state.cornerRadius;
        var w = width || 80;
        var h = height || 80;

        switch (shapeType) {
          case 'rectangle':
            return '<rect x="' + (cx - w/2) + '" y="' + (cy - h/2) + '" width="' + w + '" height="' + h + '" rx="' + r + '"/>';
          case 'roundedRect':
            return '<rect x="' + (cx - w/2) + '" y="' + (cy - h/2) + '" width="' + w + '" height="' + h + '" rx="' + Math.max(r, 8) + '"/>';
          case 'circle':
            return '<circle cx="' + cx + '" cy="' + cy + '" r="' + Math.min(w, h) / 2 + '"/>';
          case 'ellipse':
            return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (w / 2) + '" ry="' + (h / 2 * 0.6) + '"/>';
          case 'triangle':
            return '<polygon points="' + cx + ',' + (cy - h/2) + ' ' + (cx + w/2) + ',' + (cy + h/2) + ' ' + (cx - w/2) + ',' + (cy + h/2) + '"/>';
          case 'roundedTriangle':
            return createRoundedTriangle(cx, cy, Math.min(w, h), r);
          case 'diamond':
          case 'rhombus':
            return '<polygon points="' + cx + ',' + (cy - h/2) + ' ' + (cx + w/2) + ',' + cy + ' ' + cx + ',' + (cy + h/2) + ' ' + (cx - w/2) + ',' + cy + '"/>';
          case 'pentagon':
            return createPolygon(5, Math.min(w, h) / 2, cx, cy);
          case 'hexagon':
            return createPolygon(6, Math.min(w, h) / 2, cx, cy);
          case 'octagon':
            return createPolygon(8, Math.min(w, h) / 2, cx, cy);
          case 'polygon':
            return createPolygon(state.polygonSides, Math.min(w, h) / 2, cx, cy);
          case 'star':
            return createStar(state.starPoints, Math.min(w, h) / 2, Math.min(w, h) / 2 * state.starInnerRadius, cx, cy);
          case 'cross':
          case 'plus':
            return createCross(cx, cy, Math.min(w, h));
          case 'heart':
            return createHeart(cx, cy, Math.min(w, h));
          case 'cloud':
            return createCloud(cx, cy, w, h);
          case 'speechBubble':
            return createSpeechBubble(cx, cy, w, h);
          case 'chevron':
            return createChevron(cx, cy, w, h);
          case 'parallelogram':
            return createParallelogram(cx, cy, w, h);
          case 'arrow':
            return createArrowShape(cx, cy, w, h, state.arrowHead, state.arrowTail);
          case 'line':
            return '<line x1="' + (cx - w/2) + '" y1="' + (cy + h/2) + '" x2="' + (cx + w/2) + '" y2="' + (cy - h/2) + '"/>';
          default:
            return '<rect x="' + (cx - w/2) + '" y="' + (cy - h/2) + '" width="' + w + '" height="' + h + '"/>';
        }
      }

      // =========================================================================
      // Rendering
      // =========================================================================
      function renderShapeGrid() {
        var grid = document.getElementById('shapeGrid');
        grid.textContent = ''; // Clear safely

        SHAPES.forEach(function(s) {
          var btn = document.createElement('button');
          btn.className = 'shape-btn' + (s.id === state.shape ? ' active' : '');
          btn.dataset.shape = s.id;
          btn.title = s.label;

          // SVG content is from hardcoded SHAPES array (trusted source)
          // Still using innerHTML for SVG but with trusted static content only
          var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          svg.setAttribute('viewBox', '0 0 24 24');
          svg.innerHTML = s.svg; // Trusted: SHAPES is hardcoded constant

          btn.appendChild(svg);
          grid.appendChild(btn);

          btn.addEventListener('click', function() {
            state.shape = btn.dataset.shape;
            renderShapeGrid();
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        });
      }

      function getGradientDef(id) {
        // Sanitize gradient ID to prevent injection
        var safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');

        if (state.fill.type === 'linear-gradient') {
          var angle = sanitizeNumber(state.fill.gradientAngle, 0, 0, 360);
          var rad = angle * Math.PI / 180;
          var x1 = 50 - Math.cos(rad) * 50;
          var y1 = 50 - Math.sin(rad) * 50;
          var x2 = 50 + Math.cos(rad) * 50;
          var y2 = 50 + Math.sin(rad) * 50;
          var stops = state.fill.gradientStops.map(function(s) {
            var offset = sanitizeNumber(s.offset * 100, 0, 0, 100);
            var color = sanitizeColor(s.color);
            return '<stop offset="' + offset + '%" stop-color="' + color + '"/>';
          }).join('');
          return '<linearGradient id="' + safeId + '" x1="' + x1 + '%" y1="' + y1 + '%" x2="' + x2 + '%" y2="' + y2 + '%">' + stops + '</linearGradient>';
        } else if (state.fill.type === 'radial-gradient') {
          var cx = sanitizeNumber((state.fill.gradientCenter?.x || 0.5) * 100, 50, 0, 100);
          var cy = sanitizeNumber((state.fill.gradientCenter?.y || 0.5) * 100, 50, 0, 100);
          var stops = state.fill.gradientStops.map(function(s) {
            var offset = sanitizeNumber(s.offset * 100, 0, 0, 100);
            var color = sanitizeColor(s.color);
            return '<stop offset="' + offset + '%" stop-color="' + color + '"/>';
          }).join('');
          return '<radialGradient id="' + safeId + '" cx="' + cx + '%" cy="' + cy + '%" r="50%">' + stops + '</radialGradient>';
        }
        return '';
      }

      function getShadowFilter(id) {
        if (!state.shadow.enabled) return '';

        // Sanitize filter ID to prevent injection
        var safeId = id.replace(/[^a-zA-Z0-9_-]/g, '');

        var opacity = sanitizeNumber(state.shadow.opacity, 0.3, 0, 1);
        var colorHex = sanitizeColor(state.shadow.color);
        // Ensure valid hex format for parsing
        if (!/^#[0-9A-Fa-f]{6}$/.test(colorHex)) colorHex = '#000000';

        // Convert hex to rgba - parse safely
        var r = parseInt(colorHex.slice(1,3), 16) || 0;
        var g = parseInt(colorHex.slice(3,5), 16) || 0;
        var b = parseInt(colorHex.slice(5,7), 16) || 0;

        var dx = sanitizeNumber(state.shadow.offsetX, 2, -100, 100);
        var dy = sanitizeNumber(state.shadow.offsetY, 4, -100, 100);
        var blur = sanitizeNumber(state.shadow.blur, 8, 0, 100);

        return '<filter id="' + safeId + '" x="-50%" y="-50%" width="200%" height="200%">' +
               '<feDropShadow dx="' + dx + '" dy="' + dy + '" ' +
               'stdDeviation="' + blur + '" flood-color="rgba(' + r + ',' + g + ',' + b + ',' + opacity + ')"/>' +
               '</filter>';
      }

      function renderPreview() {
        var defs = document.getElementById('previewDefs');
        var group = document.getElementById('previewGroup');

        // Build defs
        var defsContent = '';
        if (state.fill.enabled && state.fill.type !== 'solid') {
          defsContent += getGradientDef('previewGradient');
        }
        defsContent += getShadowFilter('previewShadow');
        defs.innerHTML = defsContent;

        // Determine fill - sanitize color values
        var fill = 'none';
        if (state.fill.enabled) {
          fill = state.fill.type === 'solid' ? sanitizeColor(state.fill.color) : 'url(#previewGradient)';
        }

        // Determine stroke - sanitize all values
        var stroke = state.stroke.enabled ? sanitizeColor(state.stroke.color) : 'none';
        var strokeWidth = state.stroke.enabled ? sanitizeNumber(state.stroke.width, 0, 0, 100) : 0;
        var strokeDash = sanitizeStrokeDasharray(state.stroke.dasharray);

        // Build shape with sanitized values
        var shapePath = getShapePath(state.shape, 50, 50, 75, 75);
        var filter = state.shadow.enabled ? 'url(#previewShadow)' : 'none';
        var opacity = sanitizeNumber(state.opacity / 100, 1, 0, 1);
        var linecap = sanitizeLinecap(state.stroke.linecap);
        var linejoin = sanitizeLinejoin(state.stroke.linejoin);

        group.innerHTML = '<g fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + strokeWidth + '" ' +
                         'stroke-dasharray="' + strokeDash + '" stroke-linecap="' + linecap + '" ' +
                         'stroke-linejoin="' + linejoin + '" opacity="' + opacity + '" filter="' + filter + '">' +
                         shapePath + '</g>';
      }

      function renderControls() {
        var panel = document.getElementById('controlsPanel');

        var html = '';

        // ===================== FILL SECTION =====================
        html += '<div class="collapsible-section' + (collapsedSections.fill ? ' collapsed' : '') + '" data-section="fill">';
        html += '<div class="section-header">';
        html += '<span class="section-title">Fill</span>';
        html += '<svg class="section-chevron" viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>';
        html += '</div>';
        html += '<div class="section-content">';

        html += '<div class="toggle-row">';
        html += '<span class="toggle-label">Enable Fill</span>';
        html += '<div class="toggle-switch' + (state.fill.enabled ? ' active' : '') + '" id="fillEnabled"></div>';
        html += '</div>';

        html += '<div class="control-row"><div class="control-group">';
        html += '<div class="control-label"><span>Fill Type</span></div>';
        html += '<div class="btn-group">';
        html += '<button class="btn-group-item' + (state.fill.type === 'solid' ? ' active' : '') + '" data-filltype="solid">Solid</button>';
        html += '<button class="btn-group-item' + (state.fill.type === 'linear-gradient' ? ' active' : '') + '" data-filltype="linear-gradient">Linear</button>';
        html += '<button class="btn-group-item' + (state.fill.type === 'radial-gradient' ? ' active' : '') + '" data-filltype="radial-gradient">Radial</button>';
        html += '</div></div></div>';

        if (state.fill.type === 'solid') {
          html += '<div class="control-row"><div class="control-group">';
          html += '<div class="control-label"><span>Color</span></div>';
          html += '<div class="color-row">';
          // Sanitize color values to prevent XSS via attribute injection
          html += '<input type="color" id="fillColor" value="' + sanitizeColor(state.fill.color) + '">';
          html += '<input type="text" class="color-hex" id="fillHex" value="' + sanitizeColor(state.fill.color).toUpperCase() + '">';
          html += '</div>';
          html += '<div class="color-presets" id="fillPresets"></div>';
          html += '</div></div>';
        } else {
          // Gradient controls - sanitize all color/numeric values
          html += '<div class="control-row"><div class="control-group">';
          html += '<div class="control-label"><span>Gradient Stops</span></div>';
          var gradientStopsStr = state.fill.gradientStops.map(function(s) {
            return sanitizeColor(s.color) + ' ' + sanitizeNumber(s.offset * 100, 0, 0, 100) + '%';
          }).join(', ');
          html += '<div class="gradient-bar" id="gradientBar" style="background: linear-gradient(90deg, ' + gradientStopsStr + ');">';
          state.fill.gradientStops.forEach(function(stop, i) {
            html += '<div class="gradient-stop" data-index="' + i + '" style="left: ' + sanitizeNumber(stop.offset * 100, 0, 0, 100) + '%"></div>';
          });
          html += '</div>';
          html += '</div></div>';

          html += '<div class="control-row">';
          state.fill.gradientStops.forEach(function(stop, i) {
            html += '<div class="control-group">';
            html += '<div class="control-label"><span>Stop ' + (i + 1) + '</span></div>';
            html += '<input type="color" id="gradientStop' + i + '" value="' + sanitizeColor(stop.color) + '" data-index="' + i + '">';
            html += '</div>';
          });
          html += '</div>';

          if (state.fill.type === 'linear-gradient') {
            html += '<div class="control-row"><div class="control-group">';
            html += '<div class="control-label"><span>Angle</span><span class="control-value">' + state.fill.gradientAngle + 'deg</span></div>';
            html += '<input type="range" id="gradientAngle" min="0" max="360" value="' + state.fill.gradientAngle + '">';
            html += '</div></div>';
          }
        }

        html += '</div></div>';

        // ===================== STROKE SECTION =====================
        html += '<div class="collapsible-section' + (collapsedSections.stroke ? ' collapsed' : '') + '" data-section="stroke">';
        html += '<div class="section-header">';
        html += '<span class="section-title">Stroke</span>';
        html += '<svg class="section-chevron" viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>';
        html += '</div>';
        html += '<div class="section-content">';

        html += '<div class="toggle-row">';
        html += '<span class="toggle-label">Enable Stroke</span>';
        html += '<div class="toggle-switch' + (state.stroke.enabled ? ' active' : '') + '" id="strokeEnabled"></div>';
        html += '</div>';

        html += '<div class="control-row"><div class="control-group">';
        html += '<div class="control-label"><span>Color</span></div>';
        html += '<div class="color-row">';
        // Sanitize stroke color values to prevent XSS
        html += '<input type="color" id="strokeColor" value="' + sanitizeColor(state.stroke.color) + '">';
        html += '<input type="text" class="color-hex" id="strokeHex" value="' + sanitizeColor(state.stroke.color).toUpperCase() + '">';
        html += '</div></div></div>';

        html += '<div class="control-row"><div class="control-group">';
        html += '<div class="control-label"><span>Width</span><span class="control-value">' + state.stroke.width + 'px</span></div>';
        html += '<input type="range" id="strokeWidth" min="0" max="20" value="' + state.stroke.width + '">';
        html += '</div></div>';

        html += '<div class="control-row"><div class="control-group">';
        html += '<div class="control-label"><span>Style</span></div>';
        html += '<div class="btn-group">';
        html += '<button class="btn-group-item' + (state.stroke.dasharray === '' ? ' active' : '') + '" data-stroke-style="">Solid</button>';
        html += '<button class="btn-group-item' + (state.stroke.dasharray === '8,4' ? ' active' : '') + '" data-stroke-style="8,4">Dashed</button>';
        html += '<button class="btn-group-item' + (state.stroke.dasharray === '2,4' ? ' active' : '') + '" data-stroke-style="2,4">Dotted</button>';
        html += '</div></div></div>';

        html += '<div class="control-row">';
        html += '<div class="control-group">';
        html += '<div class="control-label"><span>Line Cap</span></div>';
        html += '<select id="strokeLinecap">';
        html += '<option value="butt"' + (state.stroke.linecap === 'butt' ? ' selected' : '') + '>Butt</option>';
        html += '<option value="round"' + (state.stroke.linecap === 'round' ? ' selected' : '') + '>Round</option>';
        html += '<option value="square"' + (state.stroke.linecap === 'square' ? ' selected' : '') + '>Square</option>';
        html += '</select></div>';
        html += '<div class="control-group">';
        html += '<div class="control-label"><span>Line Join</span></div>';
        html += '<select id="strokeLinejoin">';
        html += '<option value="miter"' + (state.stroke.linejoin === 'miter' ? ' selected' : '') + '>Miter</option>';
        html += '<option value="round"' + (state.stroke.linejoin === 'round' ? ' selected' : '') + '>Round</option>';
        html += '<option value="bevel"' + (state.stroke.linejoin === 'bevel' ? ' selected' : '') + '>Bevel</option>';
        html += '</select></div></div>';

        html += '</div></div>';

        // ===================== SHADOW SECTION =====================
        html += '<div class="collapsible-section' + (collapsedSections.shadow ? ' collapsed' : '') + '" data-section="shadow">';
        html += '<div class="section-header">';
        html += '<span class="section-title">Shadow</span>';
        html += '<svg class="section-chevron" viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>';
        html += '</div>';
        html += '<div class="section-content">';

        html += '<div class="toggle-row">';
        html += '<span class="toggle-label">Enable Shadow</span>';
        html += '<div class="toggle-switch' + (state.shadow.enabled ? ' active' : '') + '" id="shadowEnabled"></div>';
        html += '</div>';

        html += '<div class="control-row"><div class="control-group">';
        html += '<div class="control-label"><span>Color</span></div>';
        html += '<div class="color-row">';
        // Sanitize shadow color value to prevent XSS
        html += '<input type="color" id="shadowColor" value="' + sanitizeColor(state.shadow.color) + '">';
        html += '</div></div></div>';

        html += '<div class="control-row">';
        html += '<div class="control-group">';
        html += '<div class="control-label"><span>Offset X</span><span class="control-value">' + state.shadow.offsetX + '</span></div>';
        html += '<input type="range" id="shadowOffsetX" min="-50" max="50" value="' + state.shadow.offsetX + '">';
        html += '</div>';
        html += '<div class="control-group">';
        html += '<div class="control-label"><span>Offset Y</span><span class="control-value">' + state.shadow.offsetY + '</span></div>';
        html += '<input type="range" id="shadowOffsetY" min="-50" max="50" value="' + state.shadow.offsetY + '">';
        html += '</div></div>';

        html += '<div class="control-row">';
        html += '<div class="control-group">';
        html += '<div class="control-label"><span>Blur</span><span class="control-value">' + state.shadow.blur + '</span></div>';
        html += '<input type="range" id="shadowBlur" min="0" max="50" value="' + state.shadow.blur + '">';
        html += '</div>';
        html += '<div class="control-group">';
        html += '<div class="control-label"><span>Spread</span><span class="control-value">' + state.shadow.spread + '</span></div>';
        html += '<input type="range" id="shadowSpread" min="-20" max="50" value="' + state.shadow.spread + '">';
        html += '</div></div>';

        html += '<div class="control-row"><div class="control-group">';
        html += '<div class="control-label"><span>Opacity</span><span class="control-value">' + Math.round(state.shadow.opacity * 100) + '%</span></div>';
        html += '<input type="range" id="shadowOpacity" min="0" max="100" value="' + Math.round(state.shadow.opacity * 100) + '">';
        html += '</div></div>';

        html += '</div></div>';

        // ===================== SHAPE OPTIONS SECTION =====================
        var showShapeOptions = ['polygon', 'star', 'arrow', 'rectangle', 'roundedRect', 'roundedTriangle'].includes(state.shape);
        if (showShapeOptions) {
          html += '<div class="collapsible-section' + (collapsedSections.shapeOptions ? ' collapsed' : '') + '" data-section="shapeOptions">';
          html += '<div class="section-header">';
          html += '<span class="section-title">Shape Options</span>';
          html += '<svg class="section-chevron" viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>';
          html += '</div>';
          html += '<div class="section-content">';

          if (['rectangle', 'roundedRect', 'roundedTriangle'].includes(state.shape)) {
            html += '<div class="control-row"><div class="control-group">';
            html += '<div class="control-label"><span>Corner Radius</span><span class="control-value">' + state.cornerRadius + 'px</span></div>';
            html += '<input type="range" id="cornerRadius" min="0" max="50" value="' + state.cornerRadius + '">';
            html += '</div></div>';
          }

          if (state.shape === 'polygon') {
            html += '<div class="control-row"><div class="control-group">';
            html += '<div class="control-label"><span>Number of Sides</span><span class="control-value">' + state.polygonSides + '</span></div>';
            html += '<input type="range" id="polygonSides" min="3" max="12" value="' + state.polygonSides + '">';
            html += '</div></div>';
          }

          if (state.shape === 'star') {
            html += '<div class="control-row"><div class="control-group">';
            html += '<div class="control-label"><span>Number of Points</span><span class="control-value">' + state.starPoints + '</span></div>';
            html += '<input type="range" id="starPoints" min="3" max="12" value="' + state.starPoints + '">';
            html += '</div></div>';

            html += '<div class="control-row"><div class="control-group">';
            html += '<div class="control-label"><span>Inner Radius</span><span class="control-value">' + Math.round(state.starInnerRadius * 100) + '%</span></div>';
            html += '<input type="range" id="starInnerRadius" min="10" max="90" value="' + Math.round(state.starInnerRadius * 100) + '">';
            html += '</div></div>';
          }

          if (state.shape === 'arrow') {
            html += '<div class="control-row">';
            html += '<div class="control-group">';
            html += '<div class="control-label"><span>Head Style</span></div>';
            html += '<select id="arrowHead">';
            html += '<option value="none"' + (state.arrowHead === 'none' ? ' selected' : '') + '>None</option>';
            html += '<option value="arrow"' + (state.arrowHead === 'arrow' ? ' selected' : '') + '>Arrow</option>';
            html += '<option value="triangle"' + (state.arrowHead === 'triangle' ? ' selected' : '') + '>Triangle</option>';
            html += '<option value="circle"' + (state.arrowHead === 'circle' ? ' selected' : '') + '>Circle</option>';
            html += '<option value="diamond"' + (state.arrowHead === 'diamond' ? ' selected' : '') + '>Diamond</option>';
            html += '</select></div>';
            html += '<div class="control-group">';
            html += '<div class="control-label"><span>Tail Style</span></div>';
            html += '<select id="arrowTail">';
            html += '<option value="none"' + (state.arrowTail === 'none' ? ' selected' : '') + '>None</option>';
            html += '<option value="arrow"' + (state.arrowTail === 'arrow' ? ' selected' : '') + '>Arrow</option>';
            html += '<option value="triangle"' + (state.arrowTail === 'triangle' ? ' selected' : '') + '>Triangle</option>';
            html += '<option value="circle"' + (state.arrowTail === 'circle' ? ' selected' : '') + '>Circle</option>';
            html += '<option value="diamond"' + (state.arrowTail === 'diamond' ? ' selected' : '') + '>Diamond</option>';
            html += '</select></div></div>';
          }

          html += '</div></div>';
        }

        // ===================== OPACITY SECTION =====================
        html += '<div class="collapsible-section" data-section="opacity">';
        html += '<div class="section-header">';
        html += '<span class="section-title">Opacity</span>';
        html += '<svg class="section-chevron" viewBox="0 0 24 24"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>';
        html += '</div>';
        html += '<div class="section-content">';
        html += '<div class="control-row"><div class="control-group">';
        html += '<div class="control-label"><span>Opacity</span><span class="control-value">' + state.opacity + '%</span></div>';
        html += '<input type="range" id="opacity" min="0" max="100" value="' + state.opacity + '">';
        html += '</div></div>';
        html += '</div></div>';

        panel.innerHTML = html;

        // Render color presets for fill using safe DOM manipulation
        if (state.fill.type === 'solid') {
          var presets = ['#8b5cf6', '#ec4899', '#06b6d4', '#22c55e', '#f97316', '#ef4444', '#fbbf24', '#e2e8f0', '#1f2937', '#000000'];
          var presetsContainer = document.getElementById('fillPresets');
          presetsContainer.textContent = ''; // Clear safely

          presets.forEach(function(c) {
            var colorDiv = document.createElement('div');
            colorDiv.className = 'color-preset' + (c === state.fill.color ? ' active' : '');
            colorDiv.style.background = sanitizeColor(c);
            colorDiv.dataset.color = c;
            presetsContainer.appendChild(colorDiv);
          });
        }

        bindEvents();
      }

      function bindEvents() {
        // Section collapse toggles
        document.querySelectorAll('.section-header').forEach(function(header) {
          header.addEventListener('click', function() {
            var section = header.closest('.collapsible-section');
            var sectionName = section.dataset.section;
            section.classList.toggle('collapsed');
            if (sectionName && collapsedSections.hasOwnProperty(sectionName)) {
              collapsedSections[sectionName] = section.classList.contains('collapsed');
            }
          });
        });

        // Fill controls
        var fillEnabled = document.getElementById('fillEnabled');
        if (fillEnabled) {
          fillEnabled.addEventListener('click', function() {
            state.fill.enabled = !state.fill.enabled;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        document.querySelectorAll('[data-filltype]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            state.fill.type = btn.dataset.filltype;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        });

        var fillColor = document.getElementById('fillColor');
        if (fillColor) {
          fillColor.addEventListener('input', function(e) {
            state.fill.color = e.target.value;
            document.getElementById('fillHex').value = e.target.value.toUpperCase();
            renderPreview();
            emitStyleChange();
          });
        }

        var fillHex = document.getElementById('fillHex');
        if (fillHex) {
          fillHex.addEventListener('input', function(e) {
            var hex = e.target.value;
            if (!hex.startsWith('#')) hex = '#' + hex;
            if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
              state.fill.color = hex;
              document.getElementById('fillColor').value = hex;
              renderPreview();
              emitStyleChange();
            }
          });
        }

        // Gradient stops
        document.querySelectorAll('[id^="gradientStop"]').forEach(function(input) {
          input.addEventListener('input', function(e) {
            var index = parseInt(e.target.dataset.index);
            state.fill.gradientStops[index].color = e.target.value;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        });

        var gradientAngle = document.getElementById('gradientAngle');
        if (gradientAngle) {
          gradientAngle.addEventListener('input', function(e) {
            state.fill.gradientAngle = parseInt(e.target.value);
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        // Color presets
        document.querySelectorAll('.color-preset').forEach(function(preset) {
          preset.addEventListener('click', function() {
            state.fill.color = preset.dataset.color;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        });

        // Stroke controls
        var strokeEnabled = document.getElementById('strokeEnabled');
        if (strokeEnabled) {
          strokeEnabled.addEventListener('click', function() {
            state.stroke.enabled = !state.stroke.enabled;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        var strokeColor = document.getElementById('strokeColor');
        if (strokeColor) {
          strokeColor.addEventListener('input', function(e) {
            state.stroke.color = e.target.value;
            document.getElementById('strokeHex').value = e.target.value.toUpperCase();
            renderPreview();
            emitStyleChange();
          });
        }

        var strokeHex = document.getElementById('strokeHex');
        if (strokeHex) {
          strokeHex.addEventListener('input', function(e) {
            var hex = e.target.value;
            if (!hex.startsWith('#')) hex = '#' + hex;
            if (/^#[0-9A-Fa-f]{6}$/.test(hex)) {
              state.stroke.color = hex;
              document.getElementById('strokeColor').value = hex;
              renderPreview();
              emitStyleChange();
            }
          });
        }

        var strokeWidth = document.getElementById('strokeWidth');
        if (strokeWidth) {
          strokeWidth.addEventListener('input', function(e) {
            state.stroke.width = parseInt(e.target.value);
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        document.querySelectorAll('[data-stroke-style]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            state.stroke.dasharray = btn.dataset.strokeStyle;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        });

        var strokeLinecap = document.getElementById('strokeLinecap');
        if (strokeLinecap) {
          strokeLinecap.addEventListener('change', function(e) {
            state.stroke.linecap = e.target.value;
            renderPreview();
            emitStyleChange();
          });
        }

        var strokeLinejoin = document.getElementById('strokeLinejoin');
        if (strokeLinejoin) {
          strokeLinejoin.addEventListener('change', function(e) {
            state.stroke.linejoin = e.target.value;
            renderPreview();
            emitStyleChange();
          });
        }

        // Shadow controls
        var shadowEnabled = document.getElementById('shadowEnabled');
        if (shadowEnabled) {
          shadowEnabled.addEventListener('click', function() {
            state.shadow.enabled = !state.shadow.enabled;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        var shadowColor = document.getElementById('shadowColor');
        if (shadowColor) {
          shadowColor.addEventListener('input', function(e) {
            state.shadow.color = e.target.value;
            renderPreview();
            emitStyleChange();
          });
        }

        ['shadowOffsetX', 'shadowOffsetY', 'shadowBlur', 'shadowSpread'].forEach(function(id) {
          var el = document.getElementById(id);
          if (el) {
            el.addEventListener('input', function(e) {
              var prop = id.replace('shadow', '').toLowerCase();
              if (prop === 'offsetx') prop = 'offsetX';
              if (prop === 'offsety') prop = 'offsetY';
              state.shadow[prop] = parseInt(e.target.value);
              renderControls();
              renderPreview();
              emitStyleChange();
            });
          }
        });

        var shadowOpacity = document.getElementById('shadowOpacity');
        if (shadowOpacity) {
          shadowOpacity.addEventListener('input', function(e) {
            state.shadow.opacity = parseInt(e.target.value) / 100;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        // Shape options
        var cornerRadius = document.getElementById('cornerRadius');
        if (cornerRadius) {
          cornerRadius.addEventListener('input', function(e) {
            state.cornerRadius = parseInt(e.target.value);
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        var polygonSides = document.getElementById('polygonSides');
        if (polygonSides) {
          polygonSides.addEventListener('input', function(e) {
            state.polygonSides = parseInt(e.target.value);
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        var starPoints = document.getElementById('starPoints');
        if (starPoints) {
          starPoints.addEventListener('input', function(e) {
            state.starPoints = parseInt(e.target.value);
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        var starInnerRadius = document.getElementById('starInnerRadius');
        if (starInnerRadius) {
          starInnerRadius.addEventListener('input', function(e) {
            state.starInnerRadius = parseInt(e.target.value) / 100;
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }

        var arrowHead = document.getElementById('arrowHead');
        if (arrowHead) {
          arrowHead.addEventListener('change', function(e) {
            state.arrowHead = e.target.value;
            renderPreview();
            emitStyleChange();
          });
        }

        var arrowTail = document.getElementById('arrowTail');
        if (arrowTail) {
          arrowTail.addEventListener('change', function(e) {
            state.arrowTail = e.target.value;
            renderPreview();
            emitStyleChange();
          });
        }

        // Opacity
        var opacity = document.getElementById('opacity');
        if (opacity) {
          opacity.addEventListener('input', function(e) {
            state.opacity = parseInt(e.target.value);
            renderControls();
            renderPreview();
            emitStyleChange();
          });
        }
      }

      function updateSelectionStatus() {
        var status = document.getElementById('selectionStatus');
        var text = document.getElementById('statusText');
        if (state.selectedId) {
          status.classList.add('has-selection');
          text.textContent = 'Editing: ' + state.selectedId.slice(0, 12) + '...';
        } else {
          status.classList.remove('has-selection');
          text.textContent = 'No shape selected';
        }
      }

      function getStyleData() {
        return {
          type: state.shape,
          fill: {
            enabled: state.fill.enabled,
            type: state.fill.type,
            color: state.fill.color
          },
          fillType: state.fill.type,
          gradientStops: state.fill.gradientStops,
          gradientAngle: state.fill.gradientAngle,
          gradientCenter: state.fill.gradientCenter,
          stroke: {
            enabled: state.stroke.enabled,
            color: state.stroke.color,
            width: state.stroke.width
          },
          strokeDasharray: state.stroke.dasharray,
          strokeLinecap: state.stroke.linecap,
          strokeLinejoin: state.stroke.linejoin,
          cornerRadius: state.cornerRadius,
          opacity: state.opacity,
          shadow: state.shadow,
          sides: state.polygonSides,
          points: state.starPoints,
          innerRadius: state.starInnerRadius,
          arrowHead: state.arrowHead,
          arrowTail: state.arrowTail
        };
      }

      function emitStyleChange() {
        var styleData = getStyleData();
        API.emit('canvas:style-changed', { targetType: 'shape', targetId: state.selectedId, styles: styleData });
        API.emitOutput('shape.style-changed', styleData);
        API.setState(state);
      }

      // Add shape button
      document.getElementById('addShapeBtn').addEventListener('click', function() {
        var styleData = getStyleData();
        API.emit('canvas:add-shape', styleData);
        API.emitOutput('shape.created', styleData);
        API.log('Added shape to canvas: ' + state.shape);
      });

      // =========================================================================
      // WidgetAPI Integration
      // =========================================================================
      API.onMount(function(context) {
        if (context.state) {
          Object.assign(state, context.state);
        }
        renderShapeGrid();
        renderControls();
        renderPreview();
        updateSelectionStatus();
        API.log('ShapeTool Pro v3 mounted');
      });

      API.onInput('shape.load', function(value) {
        if (value && typeof value === 'object') {
          if (value.shape) state.shape = value.shape;
          if (value.fill) state.fill = { ...state.fill, ...value.fill };
          if (value.stroke) state.stroke = { ...state.stroke, ...value.stroke };
          if (value.cornerRadius !== undefined) state.cornerRadius = value.cornerRadius;
          if (value.opacity !== undefined) state.opacity = value.opacity;
          if (value.shadow) state.shadow = { ...state.shadow, ...value.shadow };
          if (value.polygonSides !== undefined) state.polygonSides = value.polygonSides;
          if (value.starPoints !== undefined) state.starPoints = value.starPoints;
          if (value.starInnerRadius !== undefined) state.starInnerRadius = value.starInnerRadius;
          renderShapeGrid();
          renderControls();
          renderPreview();
        }
      });

      API.onInput('style.apply', function(value) {
        if (value && typeof value === 'object') {
          if (value.fill) state.fill = { ...state.fill, ...value.fill };
          if (value.stroke) state.stroke = { ...state.stroke, ...value.stroke };
          renderControls();
          renderPreview();
          emitStyleChange();
        }
      });

      API.onInput('color.set', function(value) {
        if (value && typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)) {
          state.fill.color = value;
          renderControls();
          renderPreview();
          emitStyleChange();
        }
      });

      // Note: e is event.payload, not the full event
      API.on('entity:selected', function(e) {
        if (e && (e.entityType === 'shape' || e.entityType === 'vector' || e.type === 'vector' || e.type === 'shape')) {
          state.selectedId = e.id || e.widgetInstanceId;
          // Support both styles object and direct props
          var styles = e.styles || e;
          if (styles.fill) state.fill = { ...state.fill, ...styles.fill };
          if (styles.stroke) state.stroke = { ...state.stroke, ...styles.stroke };
          if (styles.cornerRadius !== undefined) state.cornerRadius = styles.cornerRadius;
          if (styles.opacity !== undefined) state.opacity = styles.opacity;
          if (styles.shadow) state.shadow = { ...state.shadow, ...styles.shadow };
          if (styles.shape || styles.shapeType) state.shape = styles.shape || styles.shapeType;
          if (styles.sides !== undefined) state.polygonSides = styles.sides;
          if (styles.points !== undefined) state.starPoints = styles.points;
          if (styles.innerRadius !== undefined) state.starInnerRadius = styles.innerRadius;
          if (styles.fillType) state.fill.type = styles.fillType;
          if (styles.gradientStops) state.fill.gradientStops = styles.gradientStops;
          if (styles.gradientAngle !== undefined) state.fill.gradientAngle = styles.gradientAngle;
          if (styles.strokeDasharray !== undefined) state.stroke.dasharray = styles.strokeDasharray;
          if (styles.strokeLinecap) state.stroke.linecap = styles.strokeLinecap;
          if (styles.strokeLinejoin) state.stroke.linejoin = styles.strokeLinejoin;
          renderShapeGrid();
          renderControls();
          renderPreview();
          updateSelectionStatus();
        }
      });

      API.on('selection:cleared', function() {
        state.selectedId = null;
        updateSelectionStatus();
      });

      // Note: e is event.payload, not the full event
      API.on('brand:color-changed', function(e) {
        if (e && e.color) {
          state.fill.color = e.color;
          renderControls();
          renderPreview();
          emitStyleChange();
        }
      });

      API.onDestroy(function() {
        API.log('ShapeTool Pro v3 destroyed');
      });

    })();
  </script>
</body>
</html>
`;

export const ShapeToolWidgetV2: BuiltinWidget = {
  manifest: ShapeToolWidgetV2Manifest,
  html: ShapeToolWidgetV2HTML,
};

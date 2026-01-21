/**
 * StickerNest v2 - Gradient Tool Widget
 *
 * Beautiful gradient creator for vectors and text.
 * Supports linear, radial, and conic gradients with
 * multiple color stops and preset templates.
 *
 * Features:
 * - Linear, radial, and conic gradient types
 * - Interactive color stop editor
 * - Angle/position controls
 * - Curated gradient presets
 * - Live preview
 * - Copy CSS output
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

// ============================================================================
// Manifest
// ============================================================================

export const GradientToolWidgetManifest: WidgetManifest = {
  id: 'stickernest.gradient-tool',
  name: 'Gradient Tool',
  version: '1.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Create beautiful gradients for vectors and text with presets and custom stops.',
  author: 'StickerNest',
  tags: ['gradient', 'color', 'design', 'tool', 'vector-tools', 'canvas-tools', 'fill'],

  inputs: {
    'gradient.set': {
      type: 'object',
      description: 'Set gradient from external source',
    },
    'selection.info': {
      type: 'object',
      description: 'Info about selected entity',
    },
  },

  outputs: {
    'gradient.changed': {
      type: 'object',
      description: 'Gradient configuration changed',
    },
    'gradient.css': {
      type: 'string',
      description: 'CSS gradient string',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  size: {
    width: 280,
    height: 480,
    minWidth: 260,
    minHeight: 400,
    maxWidth: 360,
    maxHeight: 600,
  },

  io: {
    inputs: ['gradient.set', 'selection.info'],
    outputs: ['gradient.changed', 'gradient.css'],
  },

  events: {
    emits: ['gradient:changed', 'canvas:fill-changed'],
    listens: ['entity:selected', 'selection:cleared'],
  },

  skin: {
    themeable: true,
    defaultSkin: 'gradient-default',
    slots: [
      { name: 'panel-bg', type: 'color', defaultValue: '#1a1a2e', description: 'Panel background' },
      { name: 'input-bg', type: 'color', defaultValue: '#252538', description: 'Input background' },
      { name: 'accent', type: 'color', defaultValue: '#8b5cf6', description: 'Accent color' },
    ],
    usesVariables: ['--sn-bg-secondary', '--sn-text-secondary', '--sn-accent-primary'],
  },
};

// ============================================================================
// HTML Template
// ============================================================================

export const GradientToolWidgetHTML = `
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
      --sn-text-primary: #e2e8f0;
      --sn-text-secondary: #94a3b8;
      --sn-text-muted: #64748b;
      --sn-accent-primary: #8b5cf6;
      --sn-accent-secondary: #a78bfa;
      --sn-border-primary: rgba(139, 92, 246, 0.2);
      --sn-border-hover: rgba(139, 92, 246, 0.4);
      --sn-radius-sm: 4px;
      --sn-radius-md: 6px;
      --sn-radius-lg: 8px;
      --sn-transition: 0.15s ease;
      --sn-success: #22c55e;
      --sn-error: #ef4444;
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

    body {
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      overflow-y: auto;
      overflow-x: hidden;
    }

    .section-header {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sn-text-secondary);
      margin-bottom: 4px;
    }

    /* Preview Area */
    .preview-area {
      width: 100%;
      height: 60px;
      min-height: 60px;
      flex-shrink: 0;
      border-radius: var(--sn-radius-lg);
      background: linear-gradient(90deg, #8b5cf6 0%, #06b6d4 50%, #22c55e 100%);
      position: relative;
      overflow: hidden;
      border: 1px solid var(--sn-border-primary);
    }

    .preview-area::before {
      content: '';
      position: absolute;
      inset: 0;
      background: repeating-conic-gradient(#333 0% 25%, #222 0% 50%) 50% / 16px 16px;
      z-index: -1;
    }

    /* Gradient Type Selector */
    .type-selector {
      display: flex;
      gap: 4px;
      background: var(--sn-bg-secondary);
      padding: 3px;
      border-radius: var(--sn-radius-md);
      flex-shrink: 0;
    }

    .type-btn {
      flex: 1;
      padding: 6px 8px;
      background: transparent;
      border: none;
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      font-size: 10px;
      font-weight: 500;
      cursor: pointer;
      transition: all var(--sn-transition);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }

    .type-btn:hover { color: var(--sn-text-primary); background: var(--sn-bg-tertiary); }
    .type-btn.active { background: var(--sn-accent-primary); color: white; }
    .type-btn svg { width: 14px; height: 14px; }

    /* Angle/Position Controls */
    .control-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .control-label {
      font-size: 10px;
      color: var(--sn-text-secondary);
      min-width: 40px;
    }

    .control-slider {
      flex: 1;
      -webkit-appearance: none;
      height: 3px;
      background: var(--sn-bg-tertiary);
      border-radius: 2px;
      outline: none;
    }

    .control-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 12px;
      height: 12px;
      background: var(--sn-accent-primary);
      border-radius: 50%;
      cursor: pointer;
      transition: transform var(--sn-transition);
    }

    .control-slider::-webkit-slider-thumb:hover { transform: scale(1.2); }

    .control-value {
      font-size: 10px;
      font-family: monospace;
      color: var(--sn-text-primary);
      min-width: 32px;
      text-align: right;
    }

    /* Color Stops Editor */
    .stops-track {
      width: 100%;
      height: 20px;
      background: var(--sn-bg-tertiary);
      border-radius: var(--sn-radius-sm);
      position: relative;
      cursor: pointer;
      margin: 4px 0;
    }

    .stops-gradient {
      position: absolute;
      inset: 2px;
      border-radius: 3px;
      pointer-events: none;
    }

    .stop-marker {
      position: absolute;
      top: -2px;
      width: 10px;
      height: 24px;
      transform: translateX(-50%);
      cursor: grab;
    }

    .stop-marker::before {
      content: '';
      position: absolute;
      top: 2px;
      left: 1px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      border: 2px solid white;
      box-shadow: 0 1px 2px rgba(0,0,0,0.3);
    }

    .stop-marker::after {
      content: '';
      position: absolute;
      bottom: 2px;
      left: 3px;
      width: 4px;
      height: 10px;
      background: white;
      border-radius: 2px;
      box-shadow: 0 1px 2px rgba(0,0,0,0.3);
    }

    .stop-marker.active::before { border-color: var(--sn-accent-primary); }
    .stop-marker:active { cursor: grabbing; }

    /* Stop Color Controls */
    .stop-controls {
      display: flex;
      gap: 6px;
      align-items: center;
      padding: 6px 8px;
      background: var(--sn-bg-secondary);
      border-radius: var(--sn-radius-md);
    }

    .stop-color-swatch {
      width: 28px;
      height: 28px;
      border-radius: var(--sn-radius-sm);
      border: 2px solid var(--sn-border-primary);
      cursor: pointer;
      flex-shrink: 0;
      transition: border-color var(--sn-transition);
    }

    .stop-color-swatch:hover { border-color: var(--sn-border-hover); }

    .stop-color-input {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }

    .stop-hex-input {
      flex: 1;
      min-width: 0;
      padding: 6px 8px;
      background: var(--sn-bg-tertiary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
      font-family: monospace;
      text-transform: uppercase;
    }

    .stop-hex-input:focus { outline: none; border-color: var(--sn-accent-primary); }

    .stop-position-input {
      width: 44px;
      padding: 6px;
      background: var(--sn-bg-tertiary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
      font-family: monospace;
      text-align: center;
    }

    .stop-position-input:focus { outline: none; border-color: var(--sn-accent-primary); }

    .stop-btn {
      width: 24px;
      height: 24px;
      flex-shrink: 0;
      background: var(--sn-bg-tertiary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all var(--sn-transition);
    }

    .stop-btn:hover { background: var(--sn-accent-primary); color: white; border-color: var(--sn-accent-primary); }
    .stop-btn.danger:hover { background: var(--sn-error); border-color: var(--sn-error); }
    .stop-btn svg { width: 12px; height: 12px; }

    /* Presets Grid */
    .presets-grid {
      display: grid;
      grid-template-columns: repeat(8, 1fr);
      gap: 4px;
    }

    .preset-swatch {
      aspect-ratio: 1;
      border-radius: 3px;
      cursor: pointer;
      border: 1px solid transparent;
      transition: all var(--sn-transition);
    }

    .preset-swatch:hover { transform: scale(1.1); border-color: var(--sn-border-hover); }
    .preset-swatch.active { border-color: white; }

    /* Action Buttons */
    .action-row {
      display: flex;
      gap: 8px;
      margin-top: auto;
      flex-shrink: 0;
    }

    .action-btn {
      flex: 1;
      padding: 8px 10px;
      background: var(--sn-bg-secondary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      color: var(--sn-text-primary);
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      transition: all var(--sn-transition);
    }

    .action-btn:hover { background: var(--sn-bg-tertiary); border-color: var(--sn-border-hover); }
    .action-btn.primary { background: var(--sn-accent-primary); border-color: var(--sn-accent-primary); color: white; }
    .action-btn.primary:hover { background: var(--sn-accent-secondary); }
    .action-btn svg { width: 14px; height: 14px; }

    /* Toast */
    .toast {
      position: fixed;
      bottom: 12px;
      left: 50%;
      transform: translateX(-50%) translateY(100px);
      background: var(--sn-success);
      color: white;
      padding: 8px 16px;
      border-radius: var(--sn-radius-md);
      font-size: 12px;
      font-weight: 500;
      opacity: 0;
      transition: all 0.3s ease;
      pointer-events: none;
    }

    .toast.show {
      transform: translateX(-50%) translateY(0);
      opacity: 1;
    }

    /* Radial/Conic Position Controls */
    .position-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 3px;
      background: var(--sn-bg-secondary);
      padding: 6px;
      border-radius: var(--sn-radius-md);
      max-width: 100px;
    }

    .position-btn {
      aspect-ratio: 1;
      background: var(--sn-bg-tertiary);
      border: 1px solid var(--sn-border-primary);
      border-radius: 2px;
      cursor: pointer;
      position: relative;
      transition: all var(--sn-transition);
    }

    .position-btn::after {
      content: '';
      position: absolute;
      width: 4px;
      height: 4px;
      background: var(--sn-text-secondary);
      border-radius: 50%;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      transition: all var(--sn-transition);
    }

    .position-btn:hover { border-color: var(--sn-border-hover); }
    .position-btn:hover::after { background: var(--sn-text-primary); }
    .position-btn.active { border-color: var(--sn-accent-primary); }
    .position-btn.active::after { background: var(--sn-accent-primary); }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
  </style>
</head>
<body>
  <!-- Preview -->
  <div class="preview-area" id="preview"></div>

  <!-- Type Selector -->
  <div class="type-selector">
    <button class="type-btn active" data-type="linear">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <line x1="5" y1="19" x2="19" y2="5"/>
      </svg>
      Linear
    </button>
    <button class="type-btn" data-type="radial">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="8"/>
        <circle cx="12" cy="12" r="3"/>
      </svg>
      Radial
    </button>
    <button class="type-btn" data-type="conic">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="8"/>
        <line x1="12" y1="12" x2="12" y2="4"/>
        <line x1="12" y1="12" x2="18" y2="16"/>
      </svg>
      Conic
    </button>
  </div>

  <!-- Controls -->
  <div id="linear-controls">
    <div class="section-header">Angle</div>
    <div class="control-row">
      <input type="range" class="control-slider" id="angle" min="0" max="360" value="90">
      <span class="control-value" id="angle-value">90&deg;</span>
    </div>
  </div>

  <div id="radial-controls" style="display:none">
    <div class="section-header">Position</div>
    <div class="position-grid">
      <button class="position-btn" data-pos="top-left"></button>
      <button class="position-btn" data-pos="top"></button>
      <button class="position-btn" data-pos="top-right"></button>
      <button class="position-btn" data-pos="left"></button>
      <button class="position-btn active" data-pos="center"></button>
      <button class="position-btn" data-pos="right"></button>
      <button class="position-btn" data-pos="bottom-left"></button>
      <button class="position-btn" data-pos="bottom"></button>
      <button class="position-btn" data-pos="bottom-right"></button>
    </div>
  </div>

  <div id="conic-controls" style="display:none">
    <div class="section-header">Start Angle</div>
    <div class="control-row">
      <input type="range" class="control-slider" id="conic-angle" min="0" max="360" value="0">
      <span class="control-value" id="conic-angle-value">0&deg;</span>
    </div>
  </div>

  <!-- Color Stops -->
  <div>
    <div class="section-header">Color Stops</div>
    <div class="stops-track" id="stops-track">
      <div class="stops-gradient" id="stops-gradient"></div>
    </div>
    <div class="stop-controls" id="stop-controls">
      <div class="stop-color-swatch" id="stop-swatch" style="background: #8b5cf6"></div>
      <input type="color" class="stop-color-input" id="stop-color-input" value="#8b5cf6">
      <input type="text" class="stop-hex-input" id="stop-hex" value="#8B5CF6" maxlength="7">
      <input type="number" class="stop-position-input" id="stop-position" value="0" min="0" max="100">
      <span style="font-size:11px;color:var(--sn-text-secondary)">%</span>
      <button class="stop-btn" id="add-stop" title="Add Color Stop">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </button>
      <button class="stop-btn danger" id="remove-stop" title="Remove Color Stop">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </button>
    </div>
  </div>

  <!-- Presets -->
  <div>
    <div class="section-header">Presets</div>
    <div class="presets-grid" id="presets-grid"></div>
  </div>

  <!-- Actions -->
  <div class="action-row">
    <button class="action-btn" id="copy-css">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="9" y="9" width="13" height="13" rx="2"/>
        <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
      </svg>
      Copy CSS
    </button>
    <button class="action-btn primary" id="apply-gradient">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <polyline points="20 6 9 17 4 12"/>
      </svg>
      Apply
    </button>
  </div>

  <div class="toast" id="toast">Copied to clipboard!</div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // ================================================================
      // State
      // ================================================================
      let state = {
        type: 'linear',
        angle: 90,
        conicAngle: 0,
        position: 'center',
        stops: [
          { color: '#8b5cf6', position: 0 },
          { color: '#06b6d4', position: 50 },
          { color: '#22c55e', position: 100 },
        ],
        activeStopIndex: 0,
      };

      // Beautiful preset gradients
      const presets = [
        // Sunset & Warm
        [{ color: '#ff6b6b', position: 0 }, { color: '#feca57', position: 100 }],
        [{ color: '#ff9ff3', position: 0 }, { color: '#feca57', position: 100 }],
        [{ color: '#f093fb', position: 0 }, { color: '#f5576c', position: 100 }],
        [{ color: '#fa709a', position: 0 }, { color: '#fee140', position: 100 }],
        // Ocean & Cool
        [{ color: '#667eea', position: 0 }, { color: '#764ba2', position: 100 }],
        [{ color: '#4facfe', position: 0 }, { color: '#00f2fe', position: 100 }],
        [{ color: '#43e97b', position: 0 }, { color: '#38f9d7', position: 100 }],
        [{ color: '#0cebeb', position: 0 }, { color: '#20e3b2', position: 50 }, { color: '#29ffc6', position: 100 }],
        // Night & Dark
        [{ color: '#0f0c29', position: 0 }, { color: '#302b63', position: 50 }, { color: '#24243e', position: 100 }],
        [{ color: '#200122', position: 0 }, { color: '#6f0000', position: 100 }],
        [{ color: '#0f2027', position: 0 }, { color: '#203a43', position: 50 }, { color: '#2c5364', position: 100 }],
        [{ color: '#1a1a2e', position: 0 }, { color: '#16213e', position: 50 }, { color: '#0f3460', position: 100 }],
        // Rainbow & Multi
        [{ color: '#8b5cf6', position: 0 }, { color: '#06b6d4', position: 50 }, { color: '#22c55e', position: 100 }],
        [{ color: '#ff0844', position: 0 }, { color: '#ffb199', position: 100 }],
        [{ color: '#a18cd1', position: 0 }, { color: '#fbc2eb', position: 100 }],
        [{ color: '#ffecd2', position: 0 }, { color: '#fcb69f', position: 100 }],
      ];

      // Position mapping
      const positionMap = {
        'top-left': 'at 0% 0%',
        'top': 'at 50% 0%',
        'top-right': 'at 100% 0%',
        'left': 'at 0% 50%',
        'center': 'at 50% 50%',
        'right': 'at 100% 50%',
        'bottom-left': 'at 0% 100%',
        'bottom': 'at 50% 100%',
        'bottom-right': 'at 100% 100%',
      };

      // ================================================================
      // DOM References
      // ================================================================
      const preview = document.getElementById('preview');
      const stopsTrack = document.getElementById('stops-track');
      const stopsGradient = document.getElementById('stops-gradient');
      const angleSlider = document.getElementById('angle');
      const angleValue = document.getElementById('angle-value');
      const conicAngleSlider = document.getElementById('conic-angle');
      const conicAngleValue = document.getElementById('conic-angle-value');
      const stopSwatch = document.getElementById('stop-swatch');
      const stopColorInput = document.getElementById('stop-color-input');
      const stopHexInput = document.getElementById('stop-hex');
      const stopPositionInput = document.getElementById('stop-position');
      const presetsGrid = document.getElementById('presets-grid');
      const toast = document.getElementById('toast');

      // ================================================================
      // Gradient Generation
      // ================================================================
      function generateGradientCSS() {
        const sortedStops = [...state.stops].sort((a, b) => a.position - b.position);
        const stopsStr = sortedStops.map(s => s.color + ' ' + s.position + '%').join(', ');

        switch (state.type) {
          case 'linear':
            return 'linear-gradient(' + state.angle + 'deg, ' + stopsStr + ')';
          case 'radial':
            return 'radial-gradient(circle ' + positionMap[state.position] + ', ' + stopsStr + ')';
          case 'conic':
            return 'conic-gradient(from ' + state.conicAngle + 'deg at 50% 50%, ' + stopsStr + ')';
          default:
            return 'linear-gradient(90deg, ' + stopsStr + ')';
        }
      }

      // ================================================================
      // UI Updates
      // ================================================================
      function updateUI() {
        // Update preview
        const gradient = generateGradientCSS();
        preview.style.background = gradient;

        // Update stops track gradient (always linear for visualization)
        const sortedStops = [...state.stops].sort((a, b) => a.position - b.position);
        const stopsStr = sortedStops.map(s => s.color + ' ' + s.position + '%').join(', ');
        stopsGradient.style.background = 'linear-gradient(90deg, ' + stopsStr + ')';

        // Update angle display
        angleValue.textContent = state.angle + '\\u00B0';
        angleSlider.value = state.angle;
        conicAngleValue.textContent = state.conicAngle + '\\u00B0';
        conicAngleSlider.value = state.conicAngle;

        // Update type buttons
        document.querySelectorAll('.type-btn').forEach(function(btn) {
          btn.classList.toggle('active', btn.dataset.type === state.type);
        });

        // Show/hide control sections
        document.getElementById('linear-controls').style.display = state.type === 'linear' ? 'block' : 'none';
        document.getElementById('radial-controls').style.display = state.type === 'radial' ? 'block' : 'none';
        document.getElementById('conic-controls').style.display = state.type === 'conic' ? 'block' : 'none';

        // Update position buttons
        document.querySelectorAll('.position-btn').forEach(function(btn) {
          btn.classList.toggle('active', btn.dataset.pos === state.position);
        });

        // Render stop markers
        renderStopMarkers();

        // Update active stop controls
        updateActiveStopControls();
      }

      function renderStopMarkers() {
        // Remove existing markers
        stopsTrack.querySelectorAll('.stop-marker').forEach(function(m) { m.remove(); });

        // Add markers for each stop
        state.stops.forEach(function(stop, index) {
          var marker = document.createElement('div');
          marker.className = 'stop-marker' + (index === state.activeStopIndex ? ' active' : '');
          marker.style.left = stop.position + '%';
          marker.style.setProperty('--stop-color', stop.color);
          marker.querySelector('::before')?.style?.setProperty('background', stop.color);
          marker.dataset.index = index;

          // Make marker draggable
          marker.addEventListener('mousedown', function(e) {
            e.preventDefault();
            state.activeStopIndex = index;
            updateActiveStopControls();

            var trackRect = stopsTrack.getBoundingClientRect();

            function onMove(e2) {
              var x = (e2.clientX - trackRect.left) / trackRect.width * 100;
              x = Math.max(0, Math.min(100, x));
              state.stops[index].position = Math.round(x);
              updateUI();
            }

            function onUp() {
              document.removeEventListener('mousemove', onMove);
              document.removeEventListener('mouseup', onUp);
              emitChanges();
            }

            document.addEventListener('mousemove', onMove);
            document.addEventListener('mouseup', onUp);
          });

          marker.addEventListener('click', function() {
            state.activeStopIndex = index;
            updateUI();
          });

          stopsTrack.appendChild(marker);
        });
      }

      function updateActiveStopControls() {
        var stop = state.stops[state.activeStopIndex];
        if (!stop) return;

        stopSwatch.style.background = stop.color;
        stopColorInput.value = stop.color;
        stopHexInput.value = stop.color.toUpperCase();
        stopPositionInput.value = stop.position;
      }

      function renderPresets() {
        presetsGrid.innerHTML = presets.map(function(stops, index) {
          var stopsStr = stops.map(function(s) { return s.color + ' ' + s.position + '%'; }).join(', ');
          var gradient = 'linear-gradient(135deg, ' + stopsStr + ')';
          return '<div class="preset-swatch" data-index="' + index + '" style="background: ' + gradient + '"></div>';
        }).join('');

        presetsGrid.querySelectorAll('.preset-swatch').forEach(function(el) {
          el.addEventListener('click', function() {
            var idx = parseInt(el.dataset.index);
            state.stops = presets[idx].map(function(s) { return { color: s.color, position: s.position }; });
            state.activeStopIndex = 0;
            updateUI();
            emitChanges();
          });
        });
      }

      function showToast(message) {
        toast.textContent = message;
        toast.classList.add('show');
        setTimeout(function() { toast.classList.remove('show'); }, 2000);
      }

      function emitChanges() {
        var gradient = generateGradientCSS();
        API.setState(state);
        API.emitOutput('gradient.changed', state);
        API.emitOutput('gradient.css', gradient);
        API.emit('gradient:changed', { gradient: gradient, state: state });
        API.emit('canvas:fill-changed', {
          type: 'gradient',
          gradient: gradient,
          gradientState: state,
        });
      }

      // ================================================================
      // Event Handlers
      // ================================================================

      // Type selector
      document.querySelectorAll('.type-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          state.type = btn.dataset.type;
          updateUI();
          emitChanges();
        });
      });

      // Angle slider
      angleSlider.addEventListener('input', function(e) {
        state.angle = parseInt(e.target.value);
        angleValue.textContent = state.angle + '\\u00B0';
        updateUI();
      });

      angleSlider.addEventListener('change', function() {
        emitChanges();
      });

      // Conic angle slider
      conicAngleSlider.addEventListener('input', function(e) {
        state.conicAngle = parseInt(e.target.value);
        conicAngleValue.textContent = state.conicAngle + '\\u00B0';
        updateUI();
      });

      conicAngleSlider.addEventListener('change', function() {
        emitChanges();
      });

      // Position buttons
      document.querySelectorAll('.position-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          state.position = btn.dataset.pos;
          updateUI();
          emitChanges();
        });
      });

      // Stop color swatch click
      stopSwatch.addEventListener('click', function() {
        stopColorInput.click();
      });

      // Stop color input change
      stopColorInput.addEventListener('input', function(e) {
        state.stops[state.activeStopIndex].color = e.target.value;
        updateUI();
      });

      stopColorInput.addEventListener('change', function() {
        emitChanges();
      });

      // Stop hex input
      stopHexInput.addEventListener('input', function(e) {
        var val = e.target.value;
        if (!val.startsWith('#')) val = '#' + val;
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
          state.stops[state.activeStopIndex].color = val;
          updateUI();
        }
      });

      stopHexInput.addEventListener('change', function() {
        emitChanges();
      });

      // Stop position input
      stopPositionInput.addEventListener('input', function(e) {
        var val = Math.max(0, Math.min(100, parseInt(e.target.value) || 0));
        state.stops[state.activeStopIndex].position = val;
        updateUI();
      });

      stopPositionInput.addEventListener('change', function() {
        emitChanges();
      });

      // Add stop
      document.getElementById('add-stop').addEventListener('click', function() {
        if (state.stops.length >= 8) return;

        // Find a position between existing stops
        var positions = state.stops.map(function(s) { return s.position; }).sort(function(a, b) { return a - b; });
        var newPos = 50;
        for (var i = 0; i < positions.length - 1; i++) {
          var gap = positions[i + 1] - positions[i];
          if (gap > 10) {
            newPos = positions[i] + gap / 2;
            break;
          }
        }

        state.stops.push({ color: '#ffffff', position: Math.round(newPos) });
        state.activeStopIndex = state.stops.length - 1;
        updateUI();
        emitChanges();
      });

      // Remove stop
      document.getElementById('remove-stop').addEventListener('click', function() {
        if (state.stops.length <= 2) return;

        state.stops.splice(state.activeStopIndex, 1);
        state.activeStopIndex = Math.max(0, state.activeStopIndex - 1);
        updateUI();
        emitChanges();
      });

      // Add stop on track click
      stopsTrack.addEventListener('click', function(e) {
        if (e.target !== stopsTrack && e.target !== stopsGradient) return;
        if (state.stops.length >= 8) return;

        var rect = stopsTrack.getBoundingClientRect();
        var pos = Math.round((e.clientX - rect.left) / rect.width * 100);
        pos = Math.max(0, Math.min(100, pos));

        // Interpolate color
        var sortedStops = [...state.stops].sort(function(a, b) { return a.position - b.position; });
        var color = '#ffffff';
        for (var i = 0; i < sortedStops.length - 1; i++) {
          if (pos >= sortedStops[i].position && pos <= sortedStops[i + 1].position) {
            color = sortedStops[i].color;
            break;
          }
        }

        state.stops.push({ color: color, position: pos });
        state.activeStopIndex = state.stops.length - 1;
        updateUI();
        emitChanges();
      });

      // Copy CSS
      document.getElementById('copy-css').addEventListener('click', function() {
        var css = generateGradientCSS();
        navigator.clipboard.writeText(css).then(function() {
          showToast('Copied to clipboard!');
        });
      });

      // Apply gradient
      document.getElementById('apply-gradient').addEventListener('click', function() {
        emitChanges();
        showToast('Gradient applied!');
      });

      // ================================================================
      // API Handlers
      // ================================================================
      API.onMount(function(context) {
        if (context.state) {
          state = { ...state, ...context.state };
        }
        renderPresets();
        updateUI();
        API.log('Gradient Tool mounted');
      });

      API.onInput('gradient.set', function(value) {
        if (value && typeof value === 'object') {
          state = { ...state, ...value };
          updateUI();
        }
      });

      API.onInput('selection.info', function(info) {
        if (info && info.gradient) {
          state = { ...state, ...info.gradient };
          updateUI();
        }
      });

      // Note: e is event.payload, not the full event
      API.on('entity:selected', function(e) {
        if (e && e.gradient) {
          state = { ...state, ...e.gradient };
          updateUI();
        }
      });

      API.on('selection:cleared', function() {
        // Optionally reset or keep current state
      });

      API.onDestroy(function() {
        API.log('Gradient Tool destroyed');
      });

    })();
  </script>
</body>
</html>
`;

// ============================================================================
// Export
// ============================================================================

export const GradientToolWidget: BuiltinWidget = {
  manifest: GradientToolWidgetManifest,
  html: GradientToolWidgetHTML,
};

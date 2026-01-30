/**
 * StickerNest v5 - Background Controller Widget
 *
 * A "world" widget that allows users to control the parent canvas background.
 * This is a V5 widget demonstrating the Canvas as Node architecture where
 * widgets can modify their parent canvas via implicit port connections.
 *
 * Features:
 * - Color picker for solid backgrounds
 * - Gradient picker with direction control
 * - Preset background options
 * - Real-time preview
 * - Works in nested canvases
 *
 * @category world
 * @version 5.0.0
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../index';

export const BackgroundControllerManifest: WidgetManifest = {
  id: 'stickernest.background-controller',
  name: 'Background Controller',
  version: '5.0.0',
  kind: 'interactive',
  entry: 'index.html',
  description: 'Control the canvas background color and style (V5 World Widget)',
  author: 'StickerNest',
  tags: ['world', 'canvas', 'background', 'v5', 'controller'],
  inputs: {
    color: {
      type: 'color',
      description: 'External color input to set background',
    },
  },
  outputs: {
    currentColor: {
      type: 'color',
      description: 'Current background color',
    },
  },
  // V5: Declare this widget can modify canvas state
  capabilities: {
    canvas: ['appearance', 'background'],
  },
  events: {
    emits: ['canvas:background:changed'],
    listens: ['canvas:enter', 'canvas:exit'],
  },
  size: {
    width: 280,
    height: 320,
    minWidth: 240,
    minHeight: 280,
  },
};

export const BackgroundControllerHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      width: 100%;
      height: 100%;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      overflow: hidden;
    }
    .container {
      width: 100%;
      height: 100%;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .header {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .icon { font-size: 20px; }
    .title {
      font-size: 14px;
      font-weight: 600;
      color: #f1f5f9;
    }
    .canvas-info {
      font-size: 10px;
      color: #94a3b8;
      padding: 2px 8px;
      background: rgba(255,255,255,0.1);
      border-radius: 4px;
      margin-left: auto;
    }
    .preview {
      width: 100%;
      height: 80px;
      border-radius: 12px;
      border: 2px solid rgba(255,255,255,0.1);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.3s ease;
      position: relative;
      overflow: hidden;
    }
    .preview-label {
      font-size: 11px;
      color: rgba(255,255,255,0.8);
      text-shadow: 0 1px 3px rgba(0,0,0,0.5);
      font-weight: 500;
    }
    .controls {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .control-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .control-label {
      font-size: 11px;
      color: #94a3b8;
      min-width: 60px;
    }
    input[type="color"] {
      width: 36px;
      height: 36px;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      background: transparent;
    }
    input[type="color"]::-webkit-color-swatch-wrapper {
      padding: 2px;
    }
    input[type="color"]::-webkit-color-swatch {
      border-radius: 6px;
      border: 2px solid rgba(255,255,255,0.2);
    }
    .presets {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
    }
    .preset {
      width: 100%;
      aspect-ratio: 1;
      border-radius: 6px;
      border: 2px solid transparent;
      cursor: pointer;
      transition: all 0.2s;
    }
    .preset:hover {
      transform: scale(1.1);
      border-color: rgba(255,255,255,0.5);
    }
    .preset.active {
      border-color: #3b82f6;
      box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.3);
    }
    .mode-toggle {
      display: flex;
      gap: 4px;
      background: rgba(255,255,255,0.1);
      padding: 4px;
      border-radius: 8px;
      flex: 1;
    }
    .mode-btn {
      flex: 1;
      padding: 6px 12px;
      font-size: 11px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      background: transparent;
      color: #94a3b8;
      transition: all 0.2s;
    }
    .mode-btn.active {
      background: #3b82f6;
      color: white;
    }
    .mode-btn:hover:not(.active) {
      background: rgba(255,255,255,0.1);
    }
    .apply-btn {
      width: 100%;
      padding: 10px;
      font-size: 12px;
      font-weight: 600;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%);
      color: white;
      transition: all 0.2s;
    }
    .apply-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
    }
    .apply-btn:active {
      transform: translateY(0);
    }
    .status {
      font-size: 10px;
      color: #22c55e;
      text-align: center;
      opacity: 0;
      transition: opacity 0.3s;
    }
    .status.show {
      opacity: 1;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <span class="icon">🎨</span>
      <span class="title">Background</span>
      <span class="canvas-info" id="canvasInfo">Loading...</span>
    </div>

    <div class="preview" id="preview">
      <span class="preview-label">Preview</span>
    </div>

    <div class="controls">
      <div class="control-row">
        <span class="control-label">Mode</span>
        <div class="mode-toggle">
          <button class="mode-btn active" data-mode="solid">Solid</button>
          <button class="mode-btn" data-mode="gradient">Gradient</button>
        </div>
      </div>

      <div class="control-row" id="solidControls">
        <span class="control-label">Color</span>
        <input type="color" id="colorPicker" value="#1a1a2e">
      </div>

      <div class="control-row" id="gradientControls" style="display:none">
        <span class="control-label">Start</span>
        <input type="color" id="gradientStart" value="#1a1a2e">
        <span class="control-label">End</span>
        <input type="color" id="gradientEnd" value="#16213e">
      </div>

      <div class="control-row">
        <span class="control-label">Presets</span>
      </div>
      <div class="presets" id="presets"></div>
    </div>

    <button class="apply-btn" id="applyBtn">Apply to Canvas</button>
    <div class="status" id="status">✓ Applied!</div>
  </div>

  <script>
    (function() {
      // State
      var mode = 'solid';
      var currentColor = '#1a1a2e';
      var gradientStart = '#1a1a2e';
      var gradientEnd = '#16213e';

      // Preset colors
      var presets = [
        '#1a1a2e', '#0f172a', '#18181b', '#1c1917', '#0c0a09',
        '#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e', '#f97316',
        '#22c55e', '#14b8a6', '#06b6d4', '#0ea5e9', '#6366f1'
      ];

      // Elements
      var preview = document.getElementById('preview');
      var colorPicker = document.getElementById('colorPicker');
      var gradientStart = document.getElementById('gradientStart');
      var gradientEnd = document.getElementById('gradientEnd');
      var solidControls = document.getElementById('solidControls');
      var gradientControls = document.getElementById('gradientControls');
      var presetsContainer = document.getElementById('presets');
      var applyBtn = document.getElementById('applyBtn');
      var status = document.getElementById('status');
      var canvasInfo = document.getElementById('canvasInfo');

      // Initialize presets
      presets.forEach(function(color) {
        var preset = document.createElement('div');
        preset.className = 'preset';
        preset.style.background = color;
        preset.dataset.color = color;
        preset.onclick = function() {
          selectPreset(color);
        };
        presetsContainer.appendChild(preset);
      });

      // Mode toggle
      document.querySelectorAll('.mode-btn').forEach(function(btn) {
        btn.onclick = function() {
          mode = btn.dataset.mode;
          document.querySelectorAll('.mode-btn').forEach(function(b) {
            b.classList.remove('active');
          });
          btn.classList.add('active');

          solidControls.style.display = mode === 'solid' ? 'flex' : 'none';
          gradientControls.style.display = mode === 'gradient' ? 'flex' : 'none';
          updatePreview();
        };
      });

      // Color pickers
      colorPicker.oninput = function() {
        currentColor = this.value;
        updatePreview();
        clearPresetSelection();
      };

      gradientStart.oninput = function() {
        updatePreview();
      };

      gradientEnd.oninput = function() {
        updatePreview();
      };

      function selectPreset(color) {
        currentColor = color;
        colorPicker.value = color;
        updatePreview();

        document.querySelectorAll('.preset').forEach(function(p) {
          p.classList.toggle('active', p.dataset.color === color);
        });
      }

      function clearPresetSelection() {
        document.querySelectorAll('.preset').forEach(function(p) {
          p.classList.remove('active');
        });
      }

      function updatePreview() {
        if (mode === 'solid') {
          preview.style.background = currentColor;
        } else {
          preview.style.background = 'linear-gradient(135deg, ' +
            gradientStart.value + ' 0%, ' +
            gradientEnd.value + ' 100%)';
        }
      }

      // Apply button
      applyBtn.onclick = function() {
        applyToCanvas();
      };

      function applyToCanvas() {
        if (mode === 'solid') {
          // Use V5 API to set parent canvas background
          if (window.WidgetAPI && window.WidgetAPI.setParentBackground) {
            window.WidgetAPI.setParentBackground(currentColor);
          }
          // Fallback to legacy API
          if (window.WidgetAPI && window.WidgetAPI.setCanvasBackgroundColor) {
            window.WidgetAPI.setCanvasBackgroundColor(currentColor);
          }
        } else {
          // Gradient mode
          if (window.WidgetAPI && window.WidgetAPI.setCanvasBackgroundGradient) {
            window.WidgetAPI.setCanvasBackgroundGradient(
              gradientStart.value,
              gradientEnd.value,
              135
            );
          }
        }

        // Emit output
        if (window.WidgetAPI && window.WidgetAPI.emit) {
          window.WidgetAPI.emit('canvas:background:changed', {
            mode: mode,
            color: currentColor,
            gradientStart: gradientStart.value,
            gradientEnd: gradientEnd.value
          });
        }

        // Show status
        status.classList.add('show');
        setTimeout(function() {
          status.classList.remove('show');
        }, 2000);
      }

      // Initialize canvas info using V5 API
      function initCanvasInfo() {
        if (window.WidgetAPI && window.WidgetAPI.getCurrentCanvas) {
          window.WidgetAPI.getCurrentCanvas().then(function(info) {
            if (info) {
              var label = info.canvasName || 'Canvas';
              if (info.parentCanvasId) {
                label += ' (nested)';
              }
              canvasInfo.textContent = label;
            }
          }).catch(function() {
            canvasInfo.textContent = 'Canvas';
          });
        } else {
          canvasInfo.textContent = 'Canvas';
        }
      }

      // Listen for external color input
      if (window.WidgetAPI && window.WidgetAPI.onInput) {
        window.WidgetAPI.onInput('color', function(data) {
          if (data && data.value) {
            currentColor = data.value;
            colorPicker.value = data.value;
            mode = 'solid';
            document.querySelectorAll('.mode-btn').forEach(function(btn) {
              btn.classList.toggle('active', btn.dataset.mode === 'solid');
            });
            solidControls.style.display = 'flex';
            gradientControls.style.display = 'none';
            updatePreview();
          }
        });
      }

      // Listen for canvas navigation events
      if (window.WidgetAPI && window.WidgetAPI.onCanvasEnter) {
        window.WidgetAPI.onCanvasEnter(function(data) {
          console.log('[BackgroundController] Canvas entered:', data);
          initCanvasInfo();
        });
      }

      // Initialize
      updatePreview();
      initCanvasInfo();

      // Signal ready
      if (window.WidgetAPI && window.WidgetAPI.ready) {
        window.WidgetAPI.ready();
      }
    })();
  </script>
</body>
</html>
`;

export const BackgroundControllerWidget: BuiltinWidget = {
  manifest: BackgroundControllerManifest,
  html: BackgroundControllerHTML,
};

export default BackgroundControllerWidget;

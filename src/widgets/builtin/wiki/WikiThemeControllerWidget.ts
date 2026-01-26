/**
 * StickerNest - Wiki Theme Controller Widget
 *
 * Control the visual theme of all wiki widgets on the canvas.
 * Features:
 * - Preset themes (Default, Ocean, Forest, Sunset, Midnight, etc.)
 * - Custom accent color picker
 * - Light/Dark mode toggle
 * - Real-time preview
 * - Broadcasts theme changes to all wiki widgets via event bus
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

export const WikiThemeControllerManifest: WidgetManifest = {
  id: 'stickernest.wiki-theme-controller',
  name: 'Wiki Themes',
  version: '1.0.0',
  kind: 'interactive',
  category: 'wiki',
  entry: 'index.html',
  description: 'Control the visual theme of wiki widgets: colors, presets, and appearance',
  author: 'StickerNest',
  tags: ['wiki', 'theme', 'customization', 'appearance', 'colors', 'styling'],
  inputs: {
    'wiki.theme.apply': {
      type: 'object',
      description: 'Apply a theme configuration from another widget',
    },
  },
  outputs: {
    'wiki.theme.changed': {
      type: 'object',
      description: 'Emitted when wiki theme changes',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
  },
  io: {
    inputs: ['wiki.theme.apply'],
    outputs: ['wiki.theme.changed'],
  },
  events: {
    emits: ['wiki.theme.changed'],
    listens: ['wiki.theme.apply'],
  },
  size: {
    width: 280,
    height: 420,
    minWidth: 240,
    minHeight: 360,
  },
};

export const WikiThemeControllerHTML = `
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
    }
    .container {
      width: 100%;
      height: 100%;
      background: var(--sn-bg-primary, #0f0f19);
      color: var(--sn-text-primary, #e2e8f0);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    /* Header */
    .header {
      padding: 12px 14px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-bottom: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .header-icon { font-size: 18px; }
    .header-title {
      font-size: 13px;
      font-weight: 600;
      flex: 1;
    }

    /* Content */
    .content {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
    }

    /* Section */
    .section {
      margin-bottom: 18px;
    }
    .section-title {
      font-size: 11px;
      font-weight: 600;
      color: var(--sn-text-secondary, #94a3b8);
      margin-bottom: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Theme Grid */
    .theme-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }

    .theme-card {
      position: relative;
      border-radius: 10px;
      overflow: hidden;
      cursor: pointer;
      transition: all 0.2s ease;
      border: 2px solid transparent;
      aspect-ratio: 1.4;
    }
    .theme-card:hover {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    }
    .theme-card.active {
      border-color: var(--sn-accent-primary, #8b5cf6);
      box-shadow: 0 0 12px rgba(139, 92, 246, 0.3);
    }

    .theme-preview {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      flex-direction: column;
      padding: 8px;
    }

    /* Theme Preview Styles */
    .theme-preview.default {
      background: linear-gradient(135deg, #0a0a1a 0%, #1a1a3a 100%);
    }
    .theme-preview.default .preview-accent { background: #8b5cf6; }

    .theme-preview.ocean {
      background: linear-gradient(135deg, #0a1628 0%, #1a3a5c 100%);
    }
    .theme-preview.ocean .preview-accent { background: #06b6d4; }

    .theme-preview.forest {
      background: linear-gradient(135deg, #0a1a0f 0%, #1a3a25 100%);
    }
    .theme-preview.forest .preview-accent { background: #22c55e; }

    .theme-preview.sunset {
      background: linear-gradient(135deg, #1a0f0a 0%, #3a251a 100%);
    }
    .theme-preview.sunset .preview-accent { background: #f97316; }

    .theme-preview.midnight {
      background: linear-gradient(135deg, #05050f 0%, #10102a 100%);
    }
    .theme-preview.midnight .preview-accent { background: #6366f1; }

    .theme-preview.rose {
      background: linear-gradient(135deg, #1a0a14 0%, #3a1a2a 100%);
    }
    .theme-preview.rose .preview-accent { background: #ec4899; }

    .preview-bar {
      height: 6px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 3px;
      margin-bottom: 4px;
    }
    .preview-bar.short { width: 60%; }
    .preview-accent {
      height: 4px;
      width: 30%;
      border-radius: 2px;
      margin-top: auto;
    }

    .theme-name {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      padding: 6px 8px;
      background: linear-gradient(transparent, rgba(0,0,0,0.7));
      font-size: 10px;
      font-weight: 500;
    }

    /* Color Picker */
    .color-picker-group {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      border-radius: 8px;
      margin-bottom: 8px;
    }
    .color-label {
      font-size: 12px;
      flex: 1;
    }
    .color-input-wrapper {
      position: relative;
      width: 32px;
      height: 32px;
    }
    .color-input {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0;
      cursor: pointer;
    }
    .color-preview {
      width: 32px;
      height: 32px;
      border-radius: 6px;
      border: 2px solid rgba(255, 255, 255, 0.2);
      pointer-events: none;
    }

    /* Toggle */
    .toggle-group {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border: 1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2));
      border-radius: 8px;
      margin-bottom: 8px;
    }
    .toggle-label {
      font-size: 12px;
    }
    .toggle {
      position: relative;
      width: 36px;
      height: 20px;
      cursor: pointer;
    }
    .toggle input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .toggle-slider {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: var(--sn-bg-tertiary, #252538);
      border-radius: 20px;
      transition: 0.2s;
    }
    .toggle-slider:before {
      position: absolute;
      content: "";
      height: 14px;
      width: 14px;
      left: 3px;
      bottom: 3px;
      background: white;
      border-radius: 50%;
      transition: 0.2s;
    }
    .toggle input:checked + .toggle-slider {
      background: var(--sn-accent-primary, #8b5cf6);
    }
    .toggle input:checked + .toggle-slider:before {
      transform: translateX(16px);
    }

    /* Quick Colors */
    .quick-colors {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .quick-color {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      cursor: pointer;
      border: 2px solid transparent;
      transition: all 0.2s;
    }
    .quick-color:hover {
      transform: scale(1.1);
    }
    .quick-color.active {
      border-color: white;
      box-shadow: 0 0 8px rgba(255, 255, 255, 0.3);
    }

    /* Apply Button */
    .apply-btn {
      width: 100%;
      padding: 10px;
      background: var(--sn-accent-primary, #8b5cf6);
      border: none;
      border-radius: 8px;
      color: white;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
      margin-top: 10px;
    }
    .apply-btn:hover {
      filter: brightness(1.1);
    }
    .apply-btn:active {
      transform: scale(0.98);
    }

    /* Status */
    .status {
      font-size: 10px;
      color: var(--sn-text-secondary, #94a3b8);
      text-align: center;
      margin-top: 8px;
      padding: 6px;
      background: var(--sn-bg-secondary, #1a1a2e);
      border-radius: 4px;
    }
    .status.success {
      color: #22c55e;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <span class="header-icon">🎨</span>
      <span class="header-title">Wiki Themes</span>
    </div>

    <div class="content">
      <!-- Preset Themes -->
      <div class="section">
        <div class="section-title">Presets</div>
        <div class="theme-grid">
          <div class="theme-card active" data-theme="default">
            <div class="theme-preview default">
              <div class="preview-bar"></div>
              <div class="preview-bar short"></div>
              <div class="preview-accent"></div>
            </div>
            <div class="theme-name">Default</div>
          </div>

          <div class="theme-card" data-theme="ocean">
            <div class="theme-preview ocean">
              <div class="preview-bar"></div>
              <div class="preview-bar short"></div>
              <div class="preview-accent"></div>
            </div>
            <div class="theme-name">Ocean</div>
          </div>

          <div class="theme-card" data-theme="forest">
            <div class="theme-preview forest">
              <div class="preview-bar"></div>
              <div class="preview-bar short"></div>
              <div class="preview-accent"></div>
            </div>
            <div class="theme-name">Forest</div>
          </div>

          <div class="theme-card" data-theme="sunset">
            <div class="theme-preview sunset">
              <div class="preview-bar"></div>
              <div class="preview-bar short"></div>
              <div class="preview-accent"></div>
            </div>
            <div class="theme-name">Sunset</div>
          </div>

          <div class="theme-card" data-theme="midnight">
            <div class="theme-preview midnight">
              <div class="preview-bar"></div>
              <div class="preview-bar short"></div>
              <div class="preview-accent"></div>
            </div>
            <div class="theme-name">Midnight</div>
          </div>

          <div class="theme-card" data-theme="rose">
            <div class="theme-preview rose">
              <div class="preview-bar"></div>
              <div class="preview-bar short"></div>
              <div class="preview-accent"></div>
            </div>
            <div class="theme-name">Rose</div>
          </div>
        </div>
      </div>

      <!-- Appearance -->
      <div class="section">
        <div class="section-title">Appearance</div>

        <div class="toggle-group">
          <span class="toggle-label">Dark Mode</span>
          <label class="toggle">
            <input type="checkbox" id="dark-mode-toggle" checked>
            <span class="toggle-slider"></span>
          </label>
        </div>

        <div class="toggle-group">
          <span class="toggle-label">High Contrast</span>
          <label class="toggle">
            <input type="checkbox" id="high-contrast-toggle">
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>

      <!-- Custom Accent -->
      <div class="section">
        <div class="section-title">Accent Color</div>

        <div class="color-picker-group">
          <span class="color-label">Custom Color</span>
          <div class="color-input-wrapper">
            <input type="color" class="color-input" id="accent-color" value="#8b5cf6">
            <div class="color-preview" id="accent-preview" style="background: #8b5cf6;"></div>
          </div>
        </div>

        <div class="quick-colors">
          <div class="quick-color active" data-color="#8b5cf6" style="background: #8b5cf6;"></div>
          <div class="quick-color" data-color="#06b6d4" style="background: #06b6d4;"></div>
          <div class="quick-color" data-color="#22c55e" style="background: #22c55e;"></div>
          <div class="quick-color" data-color="#f97316" style="background: #f97316;"></div>
          <div class="quick-color" data-color="#ec4899" style="background: #ec4899;"></div>
          <div class="quick-color" data-color="#6366f1" style="background: #6366f1;"></div>
          <div class="quick-color" data-color="#eab308" style="background: #eab308;"></div>
          <div class="quick-color" data-color="#ef4444" style="background: #ef4444;"></div>
        </div>
      </div>

      <button class="apply-btn" id="apply-btn">Apply Theme</button>
      <div class="status" id="status">Theme: Default</div>
    </div>
  </div>

  <script>
    (function() {
      'use strict';

      // ================================================================
      // Theme Presets
      // ================================================================
      const THEME_PRESETS = {
        default: {
          name: 'Default',
          bgPrimary: '#0a0a1a',
          bgSecondary: '#12122a',
          bgPanel: '#1a1a3a',
          textPrimary: '#f0f4f8',
          textSecondary: '#94a3b8',
          accent: '#8b5cf6',
        },
        ocean: {
          name: 'Ocean',
          bgPrimary: '#0a1628',
          bgSecondary: '#0f2942',
          bgPanel: '#1a3a5c',
          textPrimary: '#e0f2fe',
          textSecondary: '#7dd3fc',
          accent: '#06b6d4',
        },
        forest: {
          name: 'Forest',
          bgPrimary: '#0a1a0f',
          bgSecondary: '#0f2918',
          bgPanel: '#1a3a25',
          textPrimary: '#dcfce7',
          textSecondary: '#86efac',
          accent: '#22c55e',
        },
        sunset: {
          name: 'Sunset',
          bgPrimary: '#1a0f0a',
          bgSecondary: '#291808',
          bgPanel: '#3a251a',
          textPrimary: '#ffedd5',
          textSecondary: '#fdba74',
          accent: '#f97316',
        },
        midnight: {
          name: 'Midnight',
          bgPrimary: '#05050f',
          bgSecondary: '#0a0a1a',
          bgPanel: '#10102a',
          textPrimary: '#e0e7ff',
          textSecondary: '#a5b4fc',
          accent: '#6366f1',
        },
        rose: {
          name: 'Rose',
          bgPrimary: '#1a0a14',
          bgSecondary: '#29101e',
          bgPanel: '#3a1a2a',
          textPrimary: '#fce7f3',
          textSecondary: '#f9a8d4',
          accent: '#ec4899',
        },
      };

      // ================================================================
      // State
      // ================================================================
      const state = {
        preset: 'default',
        accentColor: '#8b5cf6',
        darkMode: true,
        highContrast: false,
      };

      // ================================================================
      // DOM Elements
      // ================================================================
      const themeCards = document.querySelectorAll('.theme-card');
      const quickColors = document.querySelectorAll('.quick-color');
      const accentColorInput = document.getElementById('accent-color');
      const accentPreview = document.getElementById('accent-preview');
      const darkModeToggle = document.getElementById('dark-mode-toggle');
      const highContrastToggle = document.getElementById('high-contrast-toggle');
      const applyBtn = document.getElementById('apply-btn');
      const statusEl = document.getElementById('status');

      // ================================================================
      // Functions
      // ================================================================

      function buildThemePayload() {
        const preset = THEME_PRESETS[state.preset];

        return {
          preset: state.preset,
          presetName: preset.name,
          accentColor: state.accentColor,
          darkMode: state.darkMode,
          highContrast: state.highContrast,
          tokens: {
            '--wiki-color-bg-primary': state.darkMode ? preset.bgPrimary : '#ffffff',
            '--wiki-color-bg-secondary': state.darkMode ? preset.bgSecondary : '#f8fafc',
            '--wiki-color-panel': state.darkMode ? preset.bgPanel : '#f1f5f9',
            '--wiki-color-text-primary': state.darkMode ? preset.textPrimary : '#1e293b',
            '--wiki-color-text-secondary': state.darkMode ? preset.textSecondary : '#64748b',
            '--wiki-color-accent': state.accentColor,
          },
          timestamp: Date.now(),
        };
      }

      function applyTheme() {
        const payload = buildThemePayload();

        // Emit to connected widgets via output port
        API.emitOutput('wiki.theme.changed', payload);

        // Also emit via event bus for real-time sync
        API.emit('wiki.theme.changed', payload);

        // Update status
        showStatus('Theme applied!', true);

        // Save state
        API.setState(state);

        API.log('Wiki theme applied: ' + state.preset + ' with accent ' + state.accentColor);
      }

      function showStatus(message, success = false) {
        statusEl.textContent = message;
        statusEl.className = 'status' + (success ? ' success' : '');

        if (success) {
          setTimeout(() => {
            statusEl.textContent = 'Theme: ' + THEME_PRESETS[state.preset].name;
            statusEl.className = 'status';
          }, 2000);
        }
      }

      function updateUI() {
        // Update theme cards
        themeCards.forEach(card => {
          card.classList.toggle('active', card.dataset.theme === state.preset);
        });

        // Update quick colors
        quickColors.forEach(color => {
          color.classList.toggle('active', color.dataset.color === state.accentColor);
        });

        // Update color picker
        accentColorInput.value = state.accentColor;
        accentPreview.style.background = state.accentColor;

        // Update toggles
        darkModeToggle.checked = state.darkMode;
        highContrastToggle.checked = state.highContrast;

        // Update status
        statusEl.textContent = 'Theme: ' + THEME_PRESETS[state.preset].name;
      }

      // ================================================================
      // Event Handlers
      // ================================================================

      // Theme preset selection
      themeCards.forEach(card => {
        card.addEventListener('click', () => {
          state.preset = card.dataset.theme;
          // Update accent to preset's default
          state.accentColor = THEME_PRESETS[state.preset].accent;
          updateUI();
        });
      });

      // Quick color selection
      quickColors.forEach(color => {
        color.addEventListener('click', () => {
          state.accentColor = color.dataset.color;
          updateUI();
        });
      });

      // Custom color picker
      accentColorInput.addEventListener('input', (e) => {
        state.accentColor = e.target.value;
        accentPreview.style.background = state.accentColor;

        // Deselect quick colors
        quickColors.forEach(c => c.classList.remove('active'));
      });

      // Dark mode toggle
      darkModeToggle.addEventListener('change', (e) => {
        state.darkMode = e.target.checked;
      });

      // High contrast toggle
      highContrastToggle.addEventListener('change', (e) => {
        state.highContrast = e.target.checked;
      });

      // Apply button
      applyBtn.addEventListener('click', applyTheme);

      // ================================================================
      // API Lifecycle
      // ================================================================

      API.onMount(function(context) {
        // Restore state
        if (context.state) {
          Object.assign(state, context.state);
        }

        updateUI();
        API.log('WikiThemeController mounted');
      });

      API.onInput('wiki.theme.apply', function(data) {
        // Accept theme from another widget
        if (data.preset && THEME_PRESETS[data.preset]) {
          state.preset = data.preset;
        }
        if (data.accentColor) {
          state.accentColor = data.accentColor;
        }
        if (typeof data.darkMode === 'boolean') {
          state.darkMode = data.darkMode;
        }
        if (typeof data.highContrast === 'boolean') {
          state.highContrast = data.highContrast;
        }

        updateUI();
        applyTheme();
      });

      API.onDestroy(function() {
        API.setState(state);
        API.log('WikiThemeController destroyed');
      });

    })();
  </script>
</body>
</html>
`;

// ============================================================================
// Export
// ============================================================================

export const WikiThemeControllerWidget: BuiltinWidget = {
  manifest: WikiThemeControllerManifest,
  html: WikiThemeControllerHTML,
};

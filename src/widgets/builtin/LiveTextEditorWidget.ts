/**
 * StickerNest v2 - Live Text Editor Widget
 *
 * A widget that enables direct, live manipulation of text entities on the canvas.
 * All changes are applied immediately to the canvas - no "apply" or "preview" buttons needed.
 *
 * Features:
 * - Live content editing with immediate canvas updates
 * - Font family, size, weight, and style controls
 * - Color and alignment controls
 * - Line height and letter spacing adjustments
 * - Text decoration and transform options
 * - Text shadow and stroke effects
 * - Background color support
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

export const LiveTextEditorWidgetManifest: WidgetManifest = {
  id: 'stickernest.live-text-editor',
  name: 'Live Text Editor',
  version: '1.0.0',
  kind: 'tool',
  entry: 'index.html',
  description: 'Edit text entities on the canvas with live, real-time updates. No apply button needed - all changes reflect immediately.',
  author: 'StickerNest',
  tags: ['text', 'editor', 'live', 'tool', 'design', 'typography'],
  inputs: {
    'entity.load': {
      type: 'object',
      description: 'Load a text entity for editing',
    },
    'color.set': {
      type: 'string',
      description: 'Set text color from external source',
    },
  },
  outputs: {
    'text.updated': {
      type: 'object',
      description: 'Emitted when text entity is updated',
    },
    'text.created': {
      type: 'object',
      description: 'Emitted when new text is added to canvas',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  events: {
    emits: ['entity:update', 'canvas:add-text'],
    listens: ['entity:selected', 'selection:cleared'],
  },
  io: {
    inputs: ['text.edit', 'style.apply'],
    outputs: ['text.updated', 'text.created'],
  },
  size: {
    width: 320,
    height: 520,
    minWidth: 280,
    minHeight: 400,
    scaleMode: 'scale',
  },
};

export const LiveTextEditorWidgetHTML = `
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
      overflow-y: auto;
      overflow-x: hidden;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: #e2e8f0;
    }

    .container {
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(139, 92, 246, 0.3);
    }

    .header h2 {
      font-size: 14px;
      font-weight: 600;
      color: #a78bfa;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .header .icon {
      width: 18px;
      height: 18px;
    }

    .status {
      font-size: 10px;
      padding: 3px 8px;
      border-radius: 10px;
      background: rgba(139, 92, 246, 0.2);
      color: #c4b5fd;
    }

    .status.editing {
      background: rgba(34, 197, 94, 0.2);
      color: #86efac;
    }

    .section {
      background: rgba(255, 255, 255, 0.03);
      border-radius: 8px;
      padding: 10px;
      border: 1px solid rgba(255, 255, 255, 0.05);
    }

    .section-title {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #94a3b8;
      margin-bottom: 8px;
      font-weight: 600;
    }

    /* Text Content Area */
    .content-area {
      width: 100%;
      min-height: 80px;
      background: rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(139, 92, 246, 0.3);
      border-radius: 6px;
      padding: 10px;
      font-size: 14px;
      color: #e2e8f0;
      resize: vertical;
      font-family: inherit;
      line-height: 1.5;
    }

    .content-area:focus {
      outline: none;
      border-color: #8b5cf6;
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.2);
    }

    .content-area::placeholder {
      color: #64748b;
    }

    /* Form Controls */
    .control-row {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-bottom: 8px;
    }

    .control-row:last-child {
      margin-bottom: 0;
    }

    .control-group {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .control-label {
      font-size: 10px;
      color: #94a3b8;
      font-weight: 500;
    }

    select, input[type="number"], input[type="text"] {
      width: 100%;
      padding: 6px 8px;
      background: rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      color: #e2e8f0;
      font-size: 12px;
    }

    select:focus, input:focus {
      outline: none;
      border-color: #8b5cf6;
    }

    input[type="color"] {
      width: 36px;
      height: 28px;
      padding: 2px;
      background: rgba(0, 0, 0, 0.3);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 4px;
      cursor: pointer;
    }

    input[type="range"] {
      width: 100%;
      height: 4px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 2px;
      -webkit-appearance: none;
      cursor: pointer;
    }

    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 14px;
      height: 14px;
      background: #8b5cf6;
      border-radius: 50%;
      cursor: pointer;
    }

    /* Button Groups */
    .btn-group {
      display: flex;
      gap: 4px;
    }

    .btn {
      flex: 1;
      padding: 6px 8px;
      background: rgba(139, 92, 246, 0.1);
      border: 1px solid rgba(139, 92, 246, 0.3);
      border-radius: 4px;
      color: #c4b5fd;
      font-size: 11px;
      cursor: pointer;
      transition: all 0.15s ease;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
    }

    .btn:hover {
      background: rgba(139, 92, 246, 0.2);
      border-color: #8b5cf6;
    }

    .btn.active {
      background: rgba(139, 92, 246, 0.3);
      border-color: #8b5cf6;
      color: #fff;
    }

    .btn-icon {
      width: 14px;
      height: 14px;
    }

    /* Add New Text Button */
    .add-text-btn {
      width: 100%;
      padding: 10px;
      background: linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%);
      border: none;
      border-radius: 6px;
      color: #fff;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s ease;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    .add-text-btn:hover {
      transform: translateY(-1px);
      box-shadow: 0 4px 12px rgba(139, 92, 246, 0.4);
    }

    .add-text-btn:active {
      transform: translateY(0);
    }

    /* No Selection State */
    .no-selection {
      text-align: center;
      padding: 30px 20px;
      color: #64748b;
    }

    .no-selection-icon {
      width: 48px;
      height: 48px;
      margin: 0 auto 12px;
      opacity: 0.5;
    }

    .no-selection p {
      font-size: 12px;
      margin-bottom: 16px;
    }

    /* Checkbox styles */
    .checkbox-row {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .checkbox-row input[type="checkbox"] {
      width: 16px;
      height: 16px;
      accent-color: #8b5cf6;
    }

    .checkbox-row label {
      font-size: 12px;
      color: #e2e8f0;
      cursor: pointer;
    }

    /* Range with value display */
    .range-with-value {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .range-with-value input[type="range"] {
      flex: 1;
    }

    .range-value {
      font-size: 11px;
      color: #94a3b8;
      min-width: 36px;
      text-align: right;
    }

    /* Collapsible sections */
    .collapsible-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      cursor: pointer;
      padding: 4px 0;
    }

    .collapsible-header:hover .section-title {
      color: #c4b5fd;
    }

    .collapse-icon {
      width: 12px;
      height: 12px;
      transition: transform 0.2s ease;
      color: #94a3b8;
    }

    .collapsed .collapse-icon {
      transform: rotate(-90deg);
    }

    .collapsible-content {
      display: block;
    }

    .collapsed .collapsible-content {
      display: none;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
        </svg>
        Live Text Editor
      </h2>
      <span class="status" id="status">No Selection</span>
    </div>

    <div id="no-selection" class="no-selection">
      <svg class="no-selection-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
        <path d="M4 7V4h3M4 17v3h3M17 4h3v3M17 20h3v-3"/>
        <path d="M9 9h6v6H9z" stroke-dasharray="2 2"/>
      </svg>
      <p>Select a text element on the canvas to edit it live, or add new text below.</p>
      <button class="add-text-btn" id="add-new-text">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        Add New Text
      </button>
    </div>

    <div id="editor" style="display: none;">
      <!-- Content Section -->
      <div class="section">
        <div class="section-title">Text Content</div>
        <textarea class="content-area" id="content" placeholder="Enter your text here..."></textarea>
      </div>

      <!-- Font Section -->
      <div class="section">
        <div class="section-title">Typography</div>
        <div class="control-row">
          <div class="control-group" style="flex: 2;">
            <label class="control-label">Font Family</label>
            <select id="fontFamily">
              <option value="Inter, system-ui, sans-serif">Inter</option>
              <option value="Arial, sans-serif">Arial</option>
              <option value="Helvetica, sans-serif">Helvetica</option>
              <option value="Georgia, serif">Georgia</option>
              <option value="Times New Roman, serif">Times New Roman</option>
              <option value="Courier New, monospace">Courier New</option>
              <option value="Verdana, sans-serif">Verdana</option>
              <option value="Trebuchet MS, sans-serif">Trebuchet MS</option>
              <option value="Impact, sans-serif">Impact</option>
              <option value="Comic Sans MS, cursive">Comic Sans MS</option>
              <option value="Palatino, serif">Palatino</option>
              <option value="Garamond, serif">Garamond</option>
            </select>
          </div>
          <div class="control-group">
            <label class="control-label">Size</label>
            <input type="number" id="fontSize" value="24" min="8" max="200" step="1">
          </div>
        </div>

        <div class="control-row">
          <div class="control-group">
            <label class="control-label">Weight</label>
            <select id="fontWeight">
              <option value="100">Thin</option>
              <option value="200">Extra Light</option>
              <option value="300">Light</option>
              <option value="normal">Normal</option>
              <option value="500">Medium</option>
              <option value="600">Semi Bold</option>
              <option value="bold">Bold</option>
              <option value="800">Extra Bold</option>
              <option value="900">Black</option>
            </select>
          </div>
          <div class="control-group">
            <label class="control-label">Style</label>
            <div class="btn-group">
              <button class="btn" id="italicBtn" title="Italic">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="19" y1="4" x2="10" y2="4"/>
                  <line x1="14" y1="20" x2="5" y2="20"/>
                  <line x1="15" y1="4" x2="9" y2="20"/>
                </svg>
              </button>
              <button class="btn" id="underlineBtn" title="Underline">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M6 3v7a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3"/>
                  <line x1="4" y1="21" x2="20" y2="21"/>
                </svg>
              </button>
              <button class="btn" id="strikeBtn" title="Strikethrough">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="4" y1="12" x2="20" y2="12"/>
                  <path d="M17.5 7.5c-1.5-1.5-4-2-6.5-1.5s-4.5 2-5 4"/>
                  <path d="M6.5 16.5c1.5 1.5 4 2 6.5 1.5s4.5-2 5-4"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Color & Alignment Section -->
      <div class="section">
        <div class="section-title">Color & Alignment</div>
        <div class="control-row">
          <div class="control-group">
            <label class="control-label">Text Color</label>
            <div style="display: flex; gap: 6px; align-items: center;">
              <input type="color" id="color" value="#1f2937">
              <input type="text" id="colorHex" value="#1f2937" style="flex: 1;">
            </div>
          </div>
        </div>

        <div class="control-row">
          <div class="control-group">
            <label class="control-label">Alignment</label>
            <div class="btn-group">
              <button class="btn active" id="alignLeft" title="Align Left">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="3" y1="12" x2="15" y2="12"/>
                  <line x1="3" y1="18" x2="18" y2="18"/>
                </svg>
              </button>
              <button class="btn" id="alignCenter" title="Align Center">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="6" y1="12" x2="18" y2="12"/>
                  <line x1="4" y1="18" x2="20" y2="18"/>
                </svg>
              </button>
              <button class="btn" id="alignRight" title="Align Right">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="9" y1="12" x2="21" y2="12"/>
                  <line x1="6" y1="18" x2="21" y2="18"/>
                </svg>
              </button>
              <button class="btn" id="alignJustify" title="Justify">
                <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="3" y1="6" x2="21" y2="6"/>
                  <line x1="3" y1="12" x2="21" y2="12"/>
                  <line x1="3" y1="18" x2="21" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Spacing Section -->
      <div class="section">
        <div class="section-title">Spacing</div>
        <div class="control-row">
          <div class="control-group">
            <label class="control-label">Line Height</label>
            <div class="range-with-value">
              <input type="range" id="lineHeight" min="0.5" max="3" step="0.1" value="1.5">
              <span class="range-value" id="lineHeightValue">1.5</span>
            </div>
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <label class="control-label">Letter Spacing</label>
            <div class="range-with-value">
              <input type="range" id="letterSpacing" min="-5" max="20" step="0.5" value="0">
              <span class="range-value" id="letterSpacingValue">0px</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Effects Section (Collapsible) -->
      <div class="section" id="effectsSection">
        <div class="collapsible-header" id="effectsToggle">
          <span class="section-title" style="margin: 0;">Effects</span>
          <svg class="collapse-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"/>
          </svg>
        </div>
        <div class="collapsible-content" id="effectsContent">
          <div class="control-row" style="margin-top: 8px;">
            <div class="control-group">
              <label class="control-label">Transform</label>
              <select id="textTransform">
                <option value="none">None</option>
                <option value="uppercase">UPPERCASE</option>
                <option value="lowercase">lowercase</option>
                <option value="capitalize">Capitalize</option>
              </select>
            </div>
          </div>

          <div class="control-row">
            <div class="control-group">
              <div class="checkbox-row">
                <input type="checkbox" id="enableShadow">
                <label for="enableShadow">Text Shadow</label>
              </div>
            </div>
          </div>

          <div id="shadowControls" style="display: none;">
            <div class="control-row">
              <div class="control-group">
                <label class="control-label">Shadow X</label>
                <input type="number" id="shadowX" value="2" min="-50" max="50">
              </div>
              <div class="control-group">
                <label class="control-label">Shadow Y</label>
                <input type="number" id="shadowY" value="2" min="-50" max="50">
              </div>
              <div class="control-group">
                <label class="control-label">Blur</label>
                <input type="number" id="shadowBlur" value="4" min="0" max="50">
              </div>
            </div>
            <div class="control-row">
              <div class="control-group">
                <label class="control-label">Shadow Color</label>
                <input type="color" id="shadowColor" value="#000000">
              </div>
            </div>
          </div>

          <div class="control-row">
            <div class="control-group">
              <div class="checkbox-row">
                <input type="checkbox" id="enableStroke">
                <label for="enableStroke">Text Stroke</label>
              </div>
            </div>
          </div>

          <div id="strokeControls" style="display: none;">
            <div class="control-row">
              <div class="control-group">
                <label class="control-label">Stroke Width</label>
                <input type="number" id="strokeWidth" value="1" min="0" max="10" step="0.5">
              </div>
              <div class="control-group">
                <label class="control-label">Stroke Color</label>
                <input type="color" id="strokeColor" value="#000000">
              </div>
            </div>
          </div>

          <div class="control-row">
            <div class="control-group">
              <div class="checkbox-row">
                <input type="checkbox" id="enableBackground">
                <label for="enableBackground">Background Color</label>
              </div>
            </div>
          </div>

          <div id="bgControls" style="display: none;">
            <div class="control-row">
              <div class="control-group">
                <label class="control-label">Background</label>
                <input type="color" id="backgroundColor" value="#ffffff">
              </div>
              <div class="control-group">
                <label class="control-label">Padding</label>
                <input type="number" id="backgroundPadding" value="8" min="0" max="50">
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Action Buttons -->
      <div class="section">
        <button class="add-text-btn" id="add-another-text">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="12" y1="5" x2="12" y2="19"/>
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Add Another Text
        </button>
      </div>
    </div>
  </div>

  <script>
    (function() {
      const API = window.WidgetAPI;

      // DOM Elements
      const noSelectionEl = document.getElementById('no-selection');
      const editorEl = document.getElementById('editor');
      const statusEl = document.getElementById('status');
      const contentEl = document.getElementById('content');

      // State
      let state = {
        selectedId: null,
        content: 'Text',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: 24,
        fontWeight: 'normal',
        fontStyle: 'normal',
        color: '#1f2937',
        textAlign: 'left',
        lineHeight: 1.5,
        letterSpacing: 0,
        textDecoration: 'none',
        textTransform: 'none',
        textShadow: null,
        textStroke: null,
        backgroundColor: null,
        backgroundPadding: 0,
      };

      let isUpdating = false; // Prevent circular updates
      let debounceTimer = null;

      // Emit entity update with debouncing for performance
      function emitUpdate(immediate = false) {
        if (!state.selectedId || isUpdating) return;

        if (debounceTimer) clearTimeout(debounceTimer);

        const doUpdate = function() {
          const updates = {
            content: state.content,
            fontFamily: state.fontFamily,
            fontSize: state.fontSize,
            fontWeight: state.fontWeight,
            fontStyle: state.fontStyle,
            color: state.color,
            textAlign: state.textAlign,
            lineHeight: state.lineHeight,
            letterSpacing: state.letterSpacing,
            textDecoration: state.textDecoration,
            textTransform: state.textTransform,
            textShadow: state.textShadow,
            textStroke: state.textStroke,
            backgroundColor: state.backgroundColor,
            backgroundPadding: state.backgroundPadding,
          };

          // Emit entity:update event for live canvas update
          API.emit('entity:update', {
            entityId: state.selectedId,
            updates: updates,
          });

          // Also emit output for pipeline connections
          API.emitOutput('text.updated', {
            id: state.selectedId,
            ...updates,
          });

          API.log('Live update sent for entity: ' + state.selectedId);
        };

        if (immediate) {
          doUpdate();
        } else {
          // Debounce rapid changes (typing) for smoother performance
          debounceTimer = setTimeout(doUpdate, 50);
        }
      }

      // Add new text to canvas
      function addNewText() {
        const newTextData = {
          content: 'New Text',
          fontFamily: state.fontFamily,
          fontSize: state.fontSize,
          fontWeight: state.fontWeight,
          fontStyle: state.fontStyle,
          color: state.color,
          textAlign: state.textAlign,
          lineHeight: state.lineHeight,
          letterSpacing: state.letterSpacing,
          textDecoration: state.textDecoration,
          textTransform: state.textTransform,
          textShadow: state.textShadow,
          textStroke: state.textStroke,
          backgroundColor: state.backgroundColor,
          backgroundPadding: state.backgroundPadding,
          position: { x: 400, y: 300 },
        };

        API.emit('canvas:add-text', newTextData);
        API.emitOutput('text.created', newTextData);
        API.log('New text added to canvas');
      }

      // Update UI from state
      function updateUI() {
        isUpdating = true;

        contentEl.value = state.content;
        document.getElementById('fontFamily').value = state.fontFamily;
        document.getElementById('fontSize').value = state.fontSize;
        document.getElementById('fontWeight').value = state.fontWeight;

        // Font style buttons
        document.getElementById('italicBtn').classList.toggle('active', state.fontStyle === 'italic');

        // Text decoration buttons
        const hasUnderline = state.textDecoration.includes('underline');
        const hasStrike = state.textDecoration.includes('line-through');
        document.getElementById('underlineBtn').classList.toggle('active', hasUnderline);
        document.getElementById('strikeBtn').classList.toggle('active', hasStrike);

        // Color
        document.getElementById('color').value = state.color;
        document.getElementById('colorHex').value = state.color;

        // Alignment
        ['alignLeft', 'alignCenter', 'alignRight', 'alignJustify'].forEach(function(id) {
          document.getElementById(id).classList.remove('active');
        });
        var alignId = 'align' + state.textAlign.charAt(0).toUpperCase() + state.textAlign.slice(1);
        var alignEl = document.getElementById(alignId);
        if (alignEl) alignEl.classList.add('active');

        // Spacing
        document.getElementById('lineHeight').value = state.lineHeight;
        document.getElementById('lineHeightValue').textContent = state.lineHeight.toFixed(1);
        document.getElementById('letterSpacing').value = state.letterSpacing;
        document.getElementById('letterSpacingValue').textContent = state.letterSpacing + 'px';

        // Transform
        document.getElementById('textTransform').value = state.textTransform || 'none';

        // Shadow
        var hasShadow = state.textShadow !== null;
        document.getElementById('enableShadow').checked = hasShadow;
        document.getElementById('shadowControls').style.display = hasShadow ? 'block' : 'none';
        if (hasShadow && state.textShadow) {
          document.getElementById('shadowX').value = state.textShadow.offsetX || 2;
          document.getElementById('shadowY').value = state.textShadow.offsetY || 2;
          document.getElementById('shadowBlur').value = state.textShadow.blur || 4;
          document.getElementById('shadowColor').value = state.textShadow.color || '#000000';
        }

        // Stroke
        var hasStroke = state.textStroke !== null;
        document.getElementById('enableStroke').checked = hasStroke;
        document.getElementById('strokeControls').style.display = hasStroke ? 'block' : 'none';
        if (hasStroke && state.textStroke) {
          document.getElementById('strokeWidth').value = state.textStroke.width || 1;
          document.getElementById('strokeColor').value = state.textStroke.color || '#000000';
        }

        // Background
        var hasBg = state.backgroundColor !== null && state.backgroundColor !== undefined;
        document.getElementById('enableBackground').checked = hasBg;
        document.getElementById('bgControls').style.display = hasBg ? 'block' : 'none';
        if (hasBg) {
          document.getElementById('backgroundColor').value = state.backgroundColor || '#ffffff';
          document.getElementById('backgroundPadding').value = state.backgroundPadding || 8;
        }

        isUpdating = false;
      }

      // Show editor UI
      function showEditor() {
        noSelectionEl.style.display = 'none';
        editorEl.style.display = 'block';
        statusEl.textContent = 'Editing';
        statusEl.classList.add('editing');
      }

      // Show no selection UI
      function showNoSelection() {
        noSelectionEl.style.display = 'block';
        editorEl.style.display = 'none';
        statusEl.textContent = 'No Selection';
        statusEl.classList.remove('editing');
      }

      // Load entity data into state
      function loadEntity(payload) {
        state.selectedId = payload.id || payload.widgetInstanceId;
        state.content = payload.content || 'Text';
        state.fontFamily = payload.fontFamily || 'Inter, system-ui, sans-serif';
        state.fontSize = payload.fontSize || 24;
        state.fontWeight = payload.fontWeight || 'normal';
        state.fontStyle = payload.fontStyle || 'normal';
        state.color = payload.color || '#1f2937';
        state.textAlign = payload.textAlign || 'left';
        state.lineHeight = payload.lineHeight || 1.5;
        state.letterSpacing = payload.letterSpacing || 0;
        state.textDecoration = payload.textDecoration || 'none';
        state.textTransform = payload.textTransform || 'none';
        state.textShadow = payload.textShadow || null;
        state.textStroke = payload.textStroke || null;
        state.backgroundColor = payload.backgroundColor || null;
        state.backgroundPadding = payload.backgroundPadding || 0;

        updateUI();
        showEditor();
      }

      // === Event Bindings ===

      // Content textarea - live update on input
      contentEl.addEventListener('input', function() {
        if (isUpdating) return;
        state.content = this.value;
        emitUpdate();
      });

      // Font family
      document.getElementById('fontFamily').addEventListener('change', function() {
        if (isUpdating) return;
        state.fontFamily = this.value;
        emitUpdate(true);
      });

      // Font size
      document.getElementById('fontSize').addEventListener('input', function() {
        if (isUpdating) return;
        state.fontSize = parseInt(this.value) || 24;
        emitUpdate();
      });

      // Font weight
      document.getElementById('fontWeight').addEventListener('change', function() {
        if (isUpdating) return;
        state.fontWeight = this.value;
        emitUpdate(true);
      });

      // Italic toggle
      document.getElementById('italicBtn').addEventListener('click', function() {
        state.fontStyle = state.fontStyle === 'italic' ? 'normal' : 'italic';
        this.classList.toggle('active', state.fontStyle === 'italic');
        emitUpdate(true);
      });

      // Underline toggle
      document.getElementById('underlineBtn').addEventListener('click', function() {
        var decorations = state.textDecoration.split(' ').filter(function(d) { return d && d !== 'none'; });
        var idx = decorations.indexOf('underline');
        if (idx >= 0) {
          decorations.splice(idx, 1);
        } else {
          decorations.push('underline');
        }
        state.textDecoration = decorations.length > 0 ? decorations.join(' ') : 'none';
        this.classList.toggle('active', decorations.indexOf('underline') >= 0);
        emitUpdate(true);
      });

      // Strikethrough toggle
      document.getElementById('strikeBtn').addEventListener('click', function() {
        var decorations = state.textDecoration.split(' ').filter(function(d) { return d && d !== 'none'; });
        var idx = decorations.indexOf('line-through');
        if (idx >= 0) {
          decorations.splice(idx, 1);
        } else {
          decorations.push('line-through');
        }
        state.textDecoration = decorations.length > 0 ? decorations.join(' ') : 'none';
        this.classList.toggle('active', decorations.indexOf('line-through') >= 0);
        emitUpdate(true);
      });

      // Color picker
      document.getElementById('color').addEventListener('input', function() {
        if (isUpdating) return;
        state.color = this.value;
        document.getElementById('colorHex').value = this.value;
        emitUpdate();
      });

      // Color hex input
      document.getElementById('colorHex').addEventListener('change', function() {
        if (isUpdating) return;
        var val = this.value;
        if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
          state.color = val;
          document.getElementById('color').value = val;
          emitUpdate(true);
        }
      });

      // Alignment buttons
      ['Left', 'Center', 'Right', 'Justify'].forEach(function(align) {
        document.getElementById('align' + align).addEventListener('click', function() {
          state.textAlign = align.toLowerCase();
          ['alignLeft', 'alignCenter', 'alignRight', 'alignJustify'].forEach(function(id) {
            document.getElementById(id).classList.remove('active');
          });
          this.classList.add('active');
          emitUpdate(true);
        });
      });

      // Line height
      document.getElementById('lineHeight').addEventListener('input', function() {
        if (isUpdating) return;
        state.lineHeight = parseFloat(this.value);
        document.getElementById('lineHeightValue').textContent = state.lineHeight.toFixed(1);
        emitUpdate();
      });

      // Letter spacing
      document.getElementById('letterSpacing').addEventListener('input', function() {
        if (isUpdating) return;
        state.letterSpacing = parseFloat(this.value);
        document.getElementById('letterSpacingValue').textContent = state.letterSpacing + 'px';
        emitUpdate();
      });

      // Text transform
      document.getElementById('textTransform').addEventListener('change', function() {
        if (isUpdating) return;
        state.textTransform = this.value;
        emitUpdate(true);
      });

      // Effects section toggle
      document.getElementById('effectsToggle').addEventListener('click', function() {
        document.getElementById('effectsSection').classList.toggle('collapsed');
      });

      // Shadow toggle
      document.getElementById('enableShadow').addEventListener('change', function() {
        if (this.checked) {
          state.textShadow = {
            offsetX: parseInt(document.getElementById('shadowX').value) || 2,
            offsetY: parseInt(document.getElementById('shadowY').value) || 2,
            blur: parseInt(document.getElementById('shadowBlur').value) || 4,
            color: document.getElementById('shadowColor').value || '#000000',
          };
          document.getElementById('shadowControls').style.display = 'block';
        } else {
          state.textShadow = null;
          document.getElementById('shadowControls').style.display = 'none';
        }
        emitUpdate(true);
      });

      // Shadow controls
      ['shadowX', 'shadowY', 'shadowBlur'].forEach(function(id) {
        document.getElementById(id).addEventListener('input', function() {
          if (!state.textShadow) return;
          state.textShadow.offsetX = parseInt(document.getElementById('shadowX').value) || 0;
          state.textShadow.offsetY = parseInt(document.getElementById('shadowY').value) || 0;
          state.textShadow.blur = parseInt(document.getElementById('shadowBlur').value) || 0;
          emitUpdate();
        });
      });

      document.getElementById('shadowColor').addEventListener('input', function() {
        if (!state.textShadow) return;
        state.textShadow.color = this.value;
        emitUpdate();
      });

      // Stroke toggle
      document.getElementById('enableStroke').addEventListener('change', function() {
        if (this.checked) {
          state.textStroke = {
            width: parseFloat(document.getElementById('strokeWidth').value) || 1,
            color: document.getElementById('strokeColor').value || '#000000',
          };
          document.getElementById('strokeControls').style.display = 'block';
        } else {
          state.textStroke = null;
          document.getElementById('strokeControls').style.display = 'none';
        }
        emitUpdate(true);
      });

      // Stroke controls
      document.getElementById('strokeWidth').addEventListener('input', function() {
        if (!state.textStroke) return;
        state.textStroke.width = parseFloat(this.value) || 1;
        emitUpdate();
      });

      document.getElementById('strokeColor').addEventListener('input', function() {
        if (!state.textStroke) return;
        state.textStroke.color = this.value;
        emitUpdate();
      });

      // Background toggle
      document.getElementById('enableBackground').addEventListener('change', function() {
        if (this.checked) {
          state.backgroundColor = document.getElementById('backgroundColor').value || '#ffffff';
          state.backgroundPadding = parseInt(document.getElementById('backgroundPadding').value) || 8;
          document.getElementById('bgControls').style.display = 'block';
        } else {
          state.backgroundColor = null;
          state.backgroundPadding = 0;
          document.getElementById('bgControls').style.display = 'none';
        }
        emitUpdate(true);
      });

      // Background controls
      document.getElementById('backgroundColor').addEventListener('input', function() {
        if (state.backgroundColor === null) return;
        state.backgroundColor = this.value;
        emitUpdate();
      });

      document.getElementById('backgroundPadding').addEventListener('input', function() {
        state.backgroundPadding = parseInt(this.value) || 0;
        emitUpdate();
      });

      // Add new text buttons
      document.getElementById('add-new-text').addEventListener('click', addNewText);
      document.getElementById('add-another-text').addEventListener('click', addNewText);

      // === Widget API Events ===

      // Helper to extract entity data from various event formats
      function extractEntityFromEvent(event) {
        // Handle different event payload structures
        // Sometimes payload is the entity directly, sometimes wrapped
        var data = event;
        if (event && event.payload) {
          data = event.payload;
        }
        return data;
      }

      // Check if data represents a text entity
      function isTextEntity(data) {
        if (!data) return false;
        return data.entityType === 'text' || data.type === 'text';
      }

      // Register all event handlers - called after API is confirmed ready
      function registerEventHandlers() {
        // Listen for entity selection
        API.on('entity:selected', function(event) {
          API.log('entity:selected received: ' + JSON.stringify(event).substring(0, 200));
          var data = extractEntityFromEvent(event);
          if (isTextEntity(data)) {
            loadEntity(data);
            API.log('Text entity loaded: ' + state.selectedId);
          }
        });

        // Listen for selection cleared
        API.on('selection:cleared', function(event) {
          API.log('selection:cleared received');
          state.selectedId = null;
          showNoSelection();
        });

        // Also listen for widget:deselected as a fallback
        API.on('widget:deselected', function(event) {
          API.log('widget:deselected received');
          state.selectedId = null;
          showNoSelection();
        });

        // Listen for external color changes
        API.on('color:primary-changed', function(event) {
          var data = extractEntityFromEvent(event);
          if (state.selectedId && data && data.color) {
            state.color = data.color;
            updateUI();
            emitUpdate(true);
          }
        });

        API.log('Event handlers registered');
      }

      API.onMount(function(context) {
        API.log('LiveTextEditorWidget mounted');

        // Register event handlers now that API is definitely ready
        registerEventHandlers();

        // Restore state if provided
        if (context && context.state) {
          Object.assign(state, context.state);
          if (state.selectedId) {
            updateUI();
            showEditor();
          }
        }

        // Request current selection in case something is already selected
        // This handles the case where widget opens after selection was made
        API.emit('widget:request-selection', {
          widgetId: context ? context.instanceId : 'live-text-editor',
          requestTypes: ['text']
        });
        API.log('Requested current selection');
      });

      // Handle pipeline inputs
      API.onInput('entity.load', function(value) {
        if (value && value.type === 'text') {
          loadEntity(value);
        }
      });

      API.onInput('color.set', function(color) {
        if (typeof color === 'string' && state.selectedId) {
          state.color = color;
          updateUI();
          emitUpdate(true);
        }
      });

      API.onStateChange(function(newState) {
        if (newState && newState.selectedId && newState.selectedId !== state.selectedId) {
          loadEntity(newState);
        }
      });

      API.onDestroy(function() {
        if (debounceTimer) clearTimeout(debounceTimer);
        API.log('LiveTextEditorWidget destroyed');
      });
    })();
  </script>
</body>
</html>
`;

export const LiveTextEditorWidget: BuiltinWidget = {
  manifest: LiveTextEditorWidgetManifest,
  html: LiveTextEditorWidgetHTML,
};

/**
 * StickerNest v2 - Advanced Text Widget
 *
 * Industry-standard text editor for copy editors and designers.
 * Features: Live preview, character/word count, find/replace,
 * text styles library, undo/redo, OpenType features, text gradients,
 * paragraph controls, and CSS export.
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './types';

export const AdvancedTextWidgetManifest: WidgetManifest = {
  id: 'stickernest.advanced-text',
  name: 'Advanced Text Editor',
  version: '1.1.0',
  kind: '2d',
  entry: 'index.html',
  description: 'Live text editor for canvas text elements. Select text on canvas to edit with real-time preview, typography controls, effects, and style presets.',
  author: 'StickerNest',
  tags: ['text', 'typography', 'editor', 'professional', 'copy-editor', 'designer', 'live-preview', 'styles', 'css-export'],
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  inputs: {
    'text.load': { type: 'object', description: 'Load text with styles' },
    'style.apply': { type: 'object', description: 'Apply saved style preset' },
    'entity:selected': { type: 'object', description: 'Entity selected on canvas' },
  },
  outputs: {
    'text.updated': { type: 'object', description: 'Text style updated' },
    'style.saved': { type: 'object', description: 'Custom style saved' },
    'css.exported': { type: 'string', description: 'CSS code exported' },
  },
  events: {
    emits: ['canvas:style-changed', 'notification:show'],
    listens: ['entity:selected', 'selection:cleared', 'brand:color-changed', 'brand:font-changed'],
  },
  size: {
    width: 420,
    height: 720,
    minWidth: 380,
    minHeight: 500,
    maxWidth: 520,
  },
};

export const AdvancedTextWidgetHTML = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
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
      --sn-accent-gradient: linear-gradient(135deg, #8b5cf6, #ec4899);
      --sn-border-primary: rgba(139, 92, 246, 0.2);
      --sn-border-hover: rgba(139, 92, 246, 0.4);
      --sn-radius-sm: 4px;
      --sn-radius-md: 6px;
      --sn-radius-lg: 8px;
      --sn-success: #22c55e;
      --sn-warning: #f59e0b;
      --sn-error: #ef4444;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: var(--sn-bg-primary); color: var(--sn-text-primary); }
    body { display: flex; flex-direction: column; }

    /* Tabs Navigation */
    .tabs { display: flex; background: var(--sn-bg-tertiary); border-bottom: 1px solid var(--sn-border-primary); }
    .tab { flex: 1; padding: 10px 8px; background: none; border: none; color: var(--sn-text-secondary); font-size: 11px; cursor: pointer; border-bottom: 2px solid transparent; transition: all 0.15s; }
    .tab:hover { color: var(--sn-text-primary); background: var(--sn-bg-secondary); }
    .tab.active { color: var(--sn-accent-primary); border-bottom-color: var(--sn-accent-primary); }

    /* Tab Content */
    .tab-content { display: none; flex: 1; overflow-y: auto; padding: 12px; }
    .tab-content.active { display: flex; flex-direction: column; gap: 12px; }

    /* Live Preview */
    .preview-container { background: var(--sn-bg-secondary); border: 1px solid var(--sn-border-primary); border-radius: var(--sn-radius-md); padding: 16px; min-height: 120px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .preview-text { transition: all 0.15s; word-break: break-word; text-align: center; max-width: 100%; }

    /* Stats Bar */
    .stats-bar { display: flex; gap: 12px; padding: 8px 12px; background: var(--sn-bg-tertiary); border-radius: var(--sn-radius-sm); font-size: 10px; color: var(--sn-text-muted); }
    .stat { display: flex; align-items: center; gap: 4px; }
    .stat-value { color: var(--sn-accent-primary); font-weight: 600; font-family: monospace; }

    /* Text Area */
    .text-area { width: 100%; padding: 12px; background: var(--sn-bg-primary); border: 1px solid var(--sn-border-primary); border-radius: var(--sn-radius-sm); color: var(--sn-text-primary); font-size: 14px; resize: none; min-height: 100px; font-family: inherit; }
    .text-area:focus { outline: none; border-color: var(--sn-accent-primary); }

    /* Control Sections */
    .section { background: var(--sn-bg-secondary); border-radius: var(--sn-radius-md); padding: 12px; }
    .section-title { font-size: 10px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--sn-text-secondary); margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }
    .section-title button { background: none; border: none; color: var(--sn-accent-primary); font-size: 10px; cursor: pointer; }

    /* Control Rows */
    .row { display: flex; gap: 8px; margin-bottom: 8px; }
    .row:last-child { margin-bottom: 0; }
    .col { flex: 1; min-width: 0; }
    .col-label { font-size: 10px; color: var(--sn-text-muted); margin-bottom: 4px; display: flex; justify-content: space-between; }
    .col-value { color: var(--sn-accent-primary); font-family: monospace; }

    /* Form Elements */
    select, input[type="text"], input[type="number"] { width: 100%; padding: 8px; background: var(--sn-bg-primary); border: 1px solid var(--sn-border-primary); border-radius: var(--sn-radius-sm); color: var(--sn-text-primary); font-size: 12px; }
    select:focus, input:focus { outline: none; border-color: var(--sn-accent-primary); }
    input[type="range"] { width: 100%; height: 4px; -webkit-appearance: none; background: var(--sn-bg-primary); border-radius: 2px; cursor: pointer; }
    input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; width: 14px; height: 14px; background: var(--sn-accent-primary); border-radius: 50%; cursor: pointer; }
    input[type="color"] { width: 32px; height: 32px; padding: 0; border: 2px solid var(--sn-border-primary); border-radius: var(--sn-radius-sm); cursor: pointer; background: none; }
    input[type="color"]::-webkit-color-swatch-wrapper { padding: 2px; }
    input[type="color"]::-webkit-color-swatch { border: none; border-radius: 2px; }

    /* Buttons */
    .btn { padding: 8px 12px; background: var(--sn-bg-primary); border: 1px solid var(--sn-border-primary); border-radius: var(--sn-radius-sm); color: var(--sn-text-secondary); font-size: 11px; cursor: pointer; transition: all 0.15s; display: flex; align-items: center; justify-content: center; gap: 4px; }
    .btn:hover { background: var(--sn-bg-tertiary); border-color: var(--sn-border-hover); color: var(--sn-text-primary); }
    .btn.active { background: var(--sn-accent-primary); border-color: var(--sn-accent-primary); color: white; }
    .btn.primary { background: var(--sn-accent-gradient); border: none; color: white; }
    .btn.primary:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3); }
    .btn-group { display: flex; gap: 4px; }
    .btn-icon { width: 32px; height: 32px; padding: 0; }
    .btn svg { width: 14px; height: 14px; fill: currentColor; }

    /* Find/Replace */
    .find-row { display: flex; gap: 8px; align-items: center; }
    .find-input { flex: 1; }
    .find-count { font-size: 10px; color: var(--sn-text-muted); white-space: nowrap; }

    /* Styles Library */
    .styles-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; max-height: 200px; overflow-y: auto; }
    .style-card { padding: 10px; background: var(--sn-bg-primary); border: 1px solid var(--sn-border-primary); border-radius: var(--sn-radius-sm); cursor: pointer; transition: all 0.15s; }
    .style-card:hover { border-color: var(--sn-accent-primary); }
    .style-card.selected { border-color: var(--sn-accent-primary); background: rgba(139, 92, 246, 0.1); }
    .style-name { font-size: 11px; font-weight: 600; margin-bottom: 4px; }
    .style-preview { font-size: 10px; color: var(--sn-text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* Export Panel */
    .export-code { width: 100%; height: 150px; padding: 12px; background: var(--sn-bg-primary); border: 1px solid var(--sn-border-primary); border-radius: var(--sn-radius-sm); color: var(--sn-text-secondary); font-family: 'JetBrains Mono', monospace; font-size: 11px; resize: none; }

    /* Undo/Redo Bar */
    .history-bar { display: flex; gap: 4px; padding: 8px; background: var(--sn-bg-tertiary); border-bottom: 1px solid var(--sn-border-primary); }
    .history-bar .btn { flex: 0 0 auto; }
    .history-bar .spacer { flex: 1; }

    /* Readability */
    .readability { display: flex; gap: 8px; padding: 8px; background: var(--sn-bg-tertiary); border-radius: var(--sn-radius-sm); }
    .readability-item { flex: 1; text-align: center; }
    .readability-label { font-size: 9px; color: var(--sn-text-muted); text-transform: uppercase; }
    .readability-value { font-size: 14px; font-weight: 600; color: var(--sn-accent-primary); margin-top: 2px; }
    .readability-grade { font-size: 9px; color: var(--sn-text-secondary); }

    /* OpenType Features */
    .opentype-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
    .opentype-toggle { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--sn-text-secondary); cursor: pointer; }
    .opentype-toggle input { accent-color: var(--sn-accent-primary); }

    /* Gradient Controls */
    .gradient-preview { height: 24px; border-radius: var(--sn-radius-sm); margin-bottom: 8px; }
    .gradient-stops { display: flex; gap: 8px; }

    /* Selection Status */
    .selection-status { display: flex; align-items: center; justify-content: center; gap: 8px; padding: 12px; background: var(--sn-bg-tertiary); border-bottom: 1px solid var(--sn-border-primary); font-size: 11px; color: var(--sn-text-muted); }
    .selection-status.active { color: var(--sn-success); }
    .selection-status .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--sn-text-muted); }
    .selection-status.active .dot { background: var(--sn-success); }
    .no-selection-overlay { position: absolute; inset: 0; background: rgba(15, 15, 25, 0.9); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; z-index: 100; }
    .no-selection-overlay.hidden { display: none; }
    .no-selection-overlay svg { width: 48px; height: 48px; fill: var(--sn-text-muted); }
    .no-selection-overlay p { color: var(--sn-text-secondary); font-size: 13px; text-align: center; max-width: 200px; }

    /* Scrollbar */
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: var(--sn-bg-primary); }
    ::-webkit-scrollbar-thumb { background: var(--sn-bg-tertiary); border-radius: 3px; }
  </style>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@100..900&family=Montserrat:wght@100..900&family=Playfair+Display:wght@400..900&family=JetBrains+Mono&display=swap" rel="stylesheet">
</head>
<body>
  <!-- No Selection Overlay -->
  <div class="no-selection-overlay" id="noSelectionOverlay">
    <svg viewBox="0 0 24 24"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
    <p>Select a text element on the canvas to edit it</p>
  </div>

  <!-- Selection Status -->
  <div class="selection-status" id="selectionStatus">
    <span class="dot"></span>
    <span id="statusText">No text selected</span>
  </div>

  <!-- History Bar -->
  <div class="history-bar">
    <button class="btn btn-icon" id="undoBtn" title="Undo (Ctrl+Z)" disabled><svg viewBox="0 0 24 24"><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg></button>
    <button class="btn btn-icon" id="redoBtn" title="Redo (Ctrl+Y)" disabled><svg viewBox="0 0 24 24"><path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z"/></svg></button>
    <span class="spacer"></span>
    <span class="stat"><span>History:</span><span class="stat-value" id="historyCount">0</span></span>
  </div>

  <!-- Tabs -->
  <div class="tabs">
    <button class="tab active" data-tab="edit">Edit</button>
    <button class="tab" data-tab="style">Style</button>
    <button class="tab" data-tab="effects">Effects</button>
    <button class="tab" data-tab="library">Library</button>
    <button class="tab" data-tab="export">Export</button>
  </div>

  <!-- Edit Tab -->
  <div class="tab-content active" id="tab-edit">
    <div class="preview-container">
      <div class="preview-text" id="previewText">Sample Text</div>
    </div>
    <div class="stats-bar">
      <div class="stat"><span>Characters:</span><span class="stat-value" id="charCount">11</span></div>
      <div class="stat"><span>Words:</span><span class="stat-value" id="wordCount">2</span></div>
      <div class="stat"><span>Lines:</span><span class="stat-value" id="lineCount">1</span></div>
      <div class="stat"><span>Sentences:</span><span class="stat-value" id="sentenceCount">0</span></div>
    </div>
    <textarea class="text-area" id="textContent" placeholder="Enter your text...">Sample Text</textarea>
    <div class="section">
      <div class="section-title">Find & Replace</div>
      <div class="find-row">
        <input type="text" class="find-input" id="findInput" placeholder="Find...">
        <span class="find-count" id="findCount">0 found</span>
      </div>
      <div class="row" style="margin-top: 8px;">
        <input type="text" class="col" id="replaceInput" placeholder="Replace with...">
        <button class="btn" id="replaceBtn">Replace</button>
        <button class="btn" id="replaceAllBtn">All</button>
      </div>
    </div>
    <div class="readability">
      <div class="readability-item">
        <div class="readability-label">Flesch Score</div>
        <div class="readability-value" id="fleschScore">--</div>
        <div class="readability-grade" id="fleschGrade">--</div>
      </div>
      <div class="readability-item">
        <div class="readability-label">Grade Level</div>
        <div class="readability-value" id="gradeLevel">--</div>
        <div class="readability-grade" id="gradeName">--</div>
      </div>
      <div class="readability-item">
        <div class="readability-label">Reading Time</div>
        <div class="readability-value" id="readingTime">0s</div>
        <div class="readability-grade">~200 wpm</div>
      </div>
    </div>
  </div>

  <!-- Style Tab -->
  <div class="tab-content" id="tab-style">
    <div class="section">
      <div class="section-title">Typography</div>
      <div class="row">
        <div class="col">
          <div class="col-label">Font Family</div>
          <select id="fontFamily">
            <optgroup label="Sans-Serif"><option value="Inter" selected>Inter</option><option value="Montserrat">Montserrat</option><option value="system-ui">System UI</option></optgroup>
            <optgroup label="Serif"><option value="Playfair Display">Playfair Display</option><option value="Georgia">Georgia</option></optgroup>
            <optgroup label="Mono"><option value="JetBrains Mono">JetBrains Mono</option></optgroup>
          </select>
        </div>
      </div>
      <div class="row">
        <div class="col">
          <div class="col-label"><span>Size</span><span class="col-value" id="fontSizeVal">32px</span></div>
          <input type="range" id="fontSize" min="8" max="200" value="32">
        </div>
        <div class="col">
          <div class="col-label"><span>Weight</span><span class="col-value" id="fontWeightVal">400</span></div>
          <input type="range" id="fontWeight" min="100" max="900" step="100" value="400">
        </div>
      </div>
      <div class="row">
        <div class="col">
          <div class="col-label"><span>Letter Spacing</span><span class="col-value" id="letterSpacingVal">0px</span></div>
          <input type="range" id="letterSpacing" min="-5" max="20" step="0.5" value="0">
        </div>
        <div class="col">
          <div class="col-label"><span>Line Height</span><span class="col-value" id="lineHeightVal">1.5</span></div>
          <input type="range" id="lineHeight" min="0.8" max="3" step="0.1" value="1.5">
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-title">Formatting</div>
      <div class="row">
        <div class="btn-group">
          <button class="btn btn-icon" id="boldBtn" title="Bold"><svg viewBox="0 0 24 24"><path d="M15.6 10.79c.97-.67 1.65-1.77 1.65-2.79 0-2.26-1.75-4-4-4H7v14h7.04c2.09 0 3.71-1.7 3.71-3.79 0-1.52-.86-2.82-2.15-3.42zM10 6.5h3c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3v-3zm3.5 9H10v-3h3.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5z"/></svg></button>
          <button class="btn btn-icon" id="italicBtn" title="Italic"><svg viewBox="0 0 24 24"><path d="M10 4v2h2.21l-3.42 12H6v2h8v-2h-2.21l3.42-12H18V4h-8z"/></svg></button>
          <button class="btn btn-icon" id="underlineBtn" title="Underline"><svg viewBox="0 0 24 24"><path d="M12 17c3.31 0 6-2.69 6-6V3h-2.5v8c0 1.93-1.57 3.5-3.5 3.5S8.5 12.93 8.5 11V3H6v8c0 3.31 2.69 6 6 6zm-7 2v2h14v-2H5z"/></svg></button>
          <button class="btn btn-icon" id="strikeBtn" title="Strikethrough"><svg viewBox="0 0 24 24"><path d="M10 19h4v-3h-4v3zM5 4v3h5v3h4V7h5V4H5zM3 14h18v-2H3v2z"/></svg></button>
        </div>
      </div>
      <div class="row">
        <div class="btn-group">
          <button class="btn active" data-align="left" title="Left"><svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm0 4h12v2H3V7zm0 4h18v2H3v-2zm0 4h12v2H3v-2zm0 4h18v2H3v-2z"/></svg></button>
          <button class="btn" data-align="center" title="Center"><svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm3 4h12v2H6V7zm-3 4h18v2H3v-2zm3 4h12v2H6v-2zm-3 4h18v2H3v-2z"/></svg></button>
          <button class="btn" data-align="right" title="Right"><svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm6 4h12v2H9V7zm-6 4h18v2H3v-2zm6 4h12v2H9v-2zm-6 4h18v2H3v-2z"/></svg></button>
          <button class="btn" data-align="justify" title="Justify"><svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm0 4h18v2H3V7zm0 4h18v2H3v-2zm0 4h18v2H3v-2zm0 4h18v2H3v-2z"/></svg></button>
        </div>
        <div class="btn-group">
          <button class="btn active" data-transform="none">Aa</button>
          <button class="btn" data-transform="uppercase">AA</button>
          <button class="btn" data-transform="lowercase">aa</button>
          <button class="btn" data-transform="capitalize">Aa.</button>
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-title">Color</div>
      <div class="row">
        <input type="color" id="textColor" value="#e2e8f0">
        <input type="text" id="colorHex" value="#E2E8F0" style="flex:1; text-transform:uppercase; font-family:monospace;">
      </div>
    </div>
    <div class="section">
      <div class="section-title">Paragraph</div>
      <div class="row">
        <div class="col">
          <div class="col-label"><span>First Line Indent</span><span class="col-value" id="indentVal">0px</span></div>
          <input type="range" id="textIndent" min="0" max="100" value="0">
        </div>
        <div class="col">
          <div class="col-label"><span>Paragraph Spacing</span><span class="col-value" id="paraSpaceVal">0px</span></div>
          <input type="range" id="paragraphSpacing" min="0" max="48" value="0">
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-title">OpenType Features</div>
      <div class="opentype-grid">
        <label class="opentype-toggle"><input type="checkbox" id="otLiga" checked> Ligatures</label>
        <label class="opentype-toggle"><input type="checkbox" id="otSmcp"> Small Caps</label>
        <label class="opentype-toggle"><input type="checkbox" id="otOnum"> Old-style Nums</label>
        <label class="opentype-toggle"><input type="checkbox" id="otFrac"> Fractions</label>
      </div>
    </div>
  </div>

  <!-- Effects Tab -->
  <div class="tab-content" id="tab-effects">
    <div class="section">
      <div class="section-title"><span>Text Shadow</span><label><input type="checkbox" id="shadowEnabled"> Enable</label></div>
      <div id="shadowControls" style="display:none;">
        <div class="row">
          <div class="col"><div class="col-label"><span>X</span><span class="col-value" id="shadowXVal">2px</span></div><input type="range" id="shadowX" min="-20" max="20" value="2"></div>
          <div class="col"><div class="col-label"><span>Y</span><span class="col-value" id="shadowYVal">2px</span></div><input type="range" id="shadowY" min="-20" max="20" value="2"></div>
        </div>
        <div class="row">
          <div class="col"><div class="col-label"><span>Blur</span><span class="col-value" id="shadowBlurVal">4px</span></div><input type="range" id="shadowBlur" min="0" max="30" value="4"></div>
          <div class="col"><div class="col-label">Color</div><input type="color" id="shadowColor" value="#000000" style="width:100%;height:28px;"></div>
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-title"><span>Text Stroke</span><label><input type="checkbox" id="strokeEnabled"> Enable</label></div>
      <div id="strokeControls" style="display:none;">
        <div class="row">
          <div class="col"><div class="col-label"><span>Width</span><span class="col-value" id="strokeWidthVal">1px</span></div><input type="range" id="strokeWidth" min="0.5" max="10" step="0.5" value="1"></div>
          <div class="col"><div class="col-label">Color</div><input type="color" id="strokeColor" value="#000000" style="width:100%;height:28px;"></div>
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-title"><span>Text Gradient</span><label><input type="checkbox" id="gradientEnabled"> Enable</label></div>
      <div id="gradientControls" style="display:none;">
        <div class="gradient-preview" id="gradientPreview" style="background: linear-gradient(90deg, #8b5cf6, #ec4899);"></div>
        <div class="row">
          <div class="col"><div class="col-label">Start</div><input type="color" id="gradStart" value="#8b5cf6" style="width:100%;height:28px;"></div>
          <div class="col"><div class="col-label">End</div><input type="color" id="gradEnd" value="#ec4899" style="width:100%;height:28px;"></div>
          <div class="col"><div class="col-label"><span>Angle</span><span class="col-value" id="gradAngleVal">90</span></div><input type="range" id="gradAngle" min="0" max="360" value="90"></div>
        </div>
      </div>
    </div>
    <div class="section">
      <div class="section-title"><span>Background</span><label><input type="checkbox" id="bgEnabled"> Enable</label></div>
      <div id="bgControls" style="display:none;">
        <div class="row">
          <div class="col"><div class="col-label">Color</div><input type="color" id="bgColor" value="#8b5cf6" style="width:100%;height:28px;"></div>
          <div class="col"><div class="col-label"><span>Padding</span><span class="col-value" id="bgPadVal">8px</span></div><input type="range" id="bgPadding" min="0" max="32" value="8"></div>
          <div class="col"><div class="col-label"><span>Radius</span><span class="col-value" id="bgRadVal">4px</span></div><input type="range" id="bgRadius" min="0" max="24" value="4"></div>
        </div>
      </div>
    </div>
  </div>

  <!-- Library Tab -->
  <div class="tab-content" id="tab-library">
    <div class="section">
      <div class="section-title"><span>Saved Styles</span><button id="saveStyleBtn">+ Save Current</button></div>
      <div class="styles-grid" id="stylesGrid">
        <div class="style-card" data-style="headline"><div class="style-name">Headline</div><div class="style-preview">Bold 48px Montserrat</div></div>
        <div class="style-card" data-style="body"><div class="style-name">Body</div><div class="style-preview">Regular 16px Inter</div></div>
        <div class="style-card" data-style="caption"><div class="style-name">Caption</div><div class="style-preview">Regular 12px Inter</div></div>
        <div class="style-card" data-style="quote"><div class="style-name">Quote</div><div class="style-preview">Italic 24px Playfair</div></div>
      </div>
    </div>
    <div class="section">
      <div class="section-title">Quick Presets</div>
      <div class="btn-group" style="flex-wrap:wrap;">
        <button class="btn" data-preset="minimal">Minimal</button>
        <button class="btn" data-preset="bold">Bold Impact</button>
        <button class="btn" data-preset="elegant">Elegant</button>
        <button class="btn" data-preset="modern">Modern</button>
        <button class="btn" data-preset="retro">Retro</button>
        <button class="btn" data-preset="neon">Neon Glow</button>
      </div>
    </div>
  </div>

  <!-- Export Tab -->
  <div class="tab-content" id="tab-export">
    <div class="section">
      <div class="section-title"><span>CSS Output</span><button id="copyCssBtn">Copy</button></div>
      <textarea class="export-code" id="cssOutput" readonly></textarea>
    </div>
    <div class="section">
      <div class="section-title"><span>Inline Style</span><button id="copyInlineBtn">Copy</button></div>
      <textarea class="export-code" id="inlineOutput" readonly style="height:80px;"></textarea>
    </div>
    <div class="section">
      <div class="section-title"><span>Tailwind Classes</span><button id="copyTwBtn">Copy</button></div>
      <textarea class="export-code" id="tailwindOutput" readonly style="height:60px;"></textarea>
    </div>
  </div>

  <script>
(function() {
  var API = window.WidgetAPI;

  // State
  var state = {
    content: 'Sample Text', fontFamily: 'Inter', fontSize: 32, fontWeight: 400, color: '#e2e8f0',
    letterSpacing: 0, lineHeight: 1.5, textAlign: 'left', textTransform: 'none',
    fontStyle: 'normal', textDecoration: 'none', textIndent: 0, paragraphSpacing: 0,
    shadow: null, stroke: null, gradient: null, background: null,
    openType: { liga: true, smcp: false, onum: false, frac: false }
  };

  // Selection tracking
  var selectedEntityId = null;
  var isTextSelected = false;

  // History for undo/redo
  var history = [], historyIndex = -1, maxHistory = 50;

  // Presets
  var presets = {
    headline: { fontFamily: 'Montserrat', fontSize: 48, fontWeight: 700, letterSpacing: -1, lineHeight: 1.1 },
    body: { fontFamily: 'Inter', fontSize: 16, fontWeight: 400, letterSpacing: 0, lineHeight: 1.6 },
    caption: { fontFamily: 'Inter', fontSize: 12, fontWeight: 400, letterSpacing: 0.5, lineHeight: 1.4 },
    quote: { fontFamily: 'Playfair Display', fontSize: 24, fontWeight: 400, fontStyle: 'italic', lineHeight: 1.4 },
    minimal: { fontFamily: 'Inter', fontSize: 18, fontWeight: 300, letterSpacing: 2, color: '#94a3b8' },
    bold: { fontFamily: 'Montserrat', fontSize: 64, fontWeight: 900, letterSpacing: -2, textTransform: 'uppercase' },
    elegant: { fontFamily: 'Playfair Display', fontSize: 36, fontWeight: 500, letterSpacing: 1, fontStyle: 'italic' },
    modern: { fontFamily: 'Inter', fontSize: 24, fontWeight: 600, letterSpacing: 4, textTransform: 'uppercase' },
    retro: { fontFamily: 'Georgia', fontSize: 28, fontWeight: 400, letterSpacing: 0, fontStyle: 'italic' },
    neon: { fontFamily: 'Inter', fontSize: 32, fontWeight: 700, color: '#8b5cf6', shadow: { x: 0, y: 0, blur: 20, color: '#8b5cf6' } }
  };

  var customStyles = [];

  // DOM refs
  var $ = function(id) { return document.getElementById(id); };

  // Save state to history
  function saveHistory() {
    if (historyIndex < history.length - 1) history = history.slice(0, historyIndex + 1);
    history.push(JSON.parse(JSON.stringify(state)));
    if (history.length > maxHistory) history.shift();
    historyIndex = history.length - 1;
    updateHistoryUI();
  }

  function undo() {
    if (historyIndex > 0) { historyIndex--; state = JSON.parse(JSON.stringify(history[historyIndex])); updateAll(); emitChange(); }
  }

  function redo() {
    if (historyIndex < history.length - 1) { historyIndex++; state = JSON.parse(JSON.stringify(history[historyIndex])); updateAll(); emitChange(); }
  }

  function updateHistoryUI() {
    $('undoBtn').disabled = historyIndex <= 0;
    $('redoBtn').disabled = historyIndex >= history.length - 1;
    $('historyCount').textContent = history.length;
  }

  // Update selection UI
  function updateSelectionUI() {
    var overlay = $('noSelectionOverlay');
    var status = $('selectionStatus');
    var statusText = $('statusText');

    if (isTextSelected) {
      overlay.classList.add('hidden');
      status.classList.add('active');
      statusText.textContent = 'Editing: ' + (state.content || 'Text').substring(0, 20) + (state.content && state.content.length > 20 ? '...' : '');
    } else {
      overlay.classList.remove('hidden');
      status.classList.remove('active');
      statusText.textContent = 'No text selected';
    }
  }

  // Update preview
  function updatePreview() {
    var el = $('previewText');
    el.textContent = state.content || 'Preview';
    el.style.fontFamily = state.fontFamily;
    el.style.fontSize = state.fontSize + 'px';
    el.style.fontWeight = state.fontWeight;
    el.style.color = state.gradient ? 'transparent' : state.color;
    el.style.letterSpacing = state.letterSpacing + 'px';
    el.style.lineHeight = state.lineHeight;
    el.style.textAlign = state.textAlign;
    el.style.textTransform = state.textTransform;
    el.style.fontStyle = state.fontStyle;
    el.style.textDecoration = state.textDecoration;
    el.style.textIndent = state.textIndent + 'px';

    // OpenType features
    var features = [];
    if (state.openType.liga) features.push('"liga" 1');
    if (state.openType.smcp) features.push('"smcp" 1');
    if (state.openType.onum) features.push('"onum" 1');
    if (state.openType.frac) features.push('"frac" 1');
    el.style.fontFeatureSettings = features.length ? features.join(', ') : 'normal';

    // Shadow
    el.style.textShadow = state.shadow ? state.shadow.x + 'px ' + state.shadow.y + 'px ' + state.shadow.blur + 'px ' + state.shadow.color : 'none';

    // Stroke
    el.style.webkitTextStroke = state.stroke ? state.stroke.width + 'px ' + state.stroke.color : '';

    // Gradient
    if (state.gradient) {
      el.style.background = 'linear-gradient(' + state.gradient.angle + 'deg, ' + state.gradient.start + ', ' + state.gradient.end + ')';
      el.style.webkitBackgroundClip = 'text';
      el.style.backgroundClip = 'text';
    } else {
      el.style.background = '';
      el.style.webkitBackgroundClip = '';
      el.style.backgroundClip = '';
    }

    // Background
    if (state.background) {
      el.style.backgroundColor = state.background.color;
      el.style.padding = state.background.padding + 'px';
      el.style.borderRadius = state.background.radius + 'px';
    } else {
      el.style.backgroundColor = '';
      el.style.padding = '';
      el.style.borderRadius = '';
    }
  }

  // Update stats
  function updateStats() {
    var text = state.content || '';
    $('charCount').textContent = text.length;
    $('wordCount').textContent = text.trim() ? text.trim().split(/\\s+/).length : 0;
    $('lineCount').textContent = text.split(/\\n/).length;
    $('sentenceCount').textContent = (text.match(/[.!?]+/g) || []).length;

    // Readability
    var words = text.trim().split(/\\s+/).filter(function(w) { return w; });
    var sentences = (text.match(/[.!?]+/g) || []).length || 1;
    var syllables = words.reduce(function(sum, word) { return sum + countSyllables(word); }, 0);

    if (words.length >= 10) {
      var flesch = 206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length);
      flesch = Math.max(0, Math.min(100, Math.round(flesch)));
      $('fleschScore').textContent = flesch;
      $('fleschGrade').textContent = flesch >= 90 ? 'Very Easy' : flesch >= 70 ? 'Easy' : flesch >= 50 ? 'Moderate' : flesch >= 30 ? 'Difficult' : 'Very Hard';

      var grade = 0.39 * (words.length / sentences) + 11.8 * (syllables / words.length) - 15.59;
      grade = Math.max(1, Math.min(18, Math.round(grade)));
      $('gradeLevel').textContent = grade;
      $('gradeName').textContent = grade <= 5 ? 'Elementary' : grade <= 8 ? 'Middle School' : grade <= 12 ? 'High School' : 'College';
    } else {
      $('fleschScore').textContent = '--';
      $('fleschGrade').textContent = 'Need 10+ words';
      $('gradeLevel').textContent = '--';
      $('gradeName').textContent = '--';
    }

    $('readingTime').textContent = Math.ceil(words.length / 200 * 60) + 's';
  }

  function countSyllables(word) {
    word = word.toLowerCase().replace(/[^a-z]/g, '');
    if (word.length <= 3) return 1;
    word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    var matches = word.match(/[aeiouy]{1,2}/g);
    return matches ? matches.length : 1;
  }

  // Update form controls
  function updateControls() {
    $('textContent').value = state.content;
    $('fontFamily').value = state.fontFamily;
    $('fontSize').value = state.fontSize;
    $('fontSizeVal').textContent = state.fontSize + 'px';
    $('fontWeight').value = state.fontWeight;
    $('fontWeightVal').textContent = state.fontWeight;
    $('letterSpacing').value = state.letterSpacing;
    $('letterSpacingVal').textContent = state.letterSpacing + 'px';
    $('lineHeight').value = state.lineHeight;
    $('lineHeightVal').textContent = state.lineHeight.toFixed(1);
    $('textColor').value = state.color;
    $('colorHex').value = state.color.toUpperCase();
    $('textIndent').value = state.textIndent;
    $('indentVal').textContent = state.textIndent + 'px';
    $('paragraphSpacing').value = state.paragraphSpacing;
    $('paraSpaceVal').textContent = state.paragraphSpacing + 'px';

    // Format buttons
    $('boldBtn').classList.toggle('active', state.fontWeight >= 700);
    $('italicBtn').classList.toggle('active', state.fontStyle === 'italic');
    $('underlineBtn').classList.toggle('active', state.textDecoration.includes('underline'));
    $('strikeBtn').classList.toggle('active', state.textDecoration.includes('line-through'));

    document.querySelectorAll('[data-align]').forEach(function(b) { b.classList.toggle('active', b.dataset.align === state.textAlign); });
    document.querySelectorAll('[data-transform]').forEach(function(b) { b.classList.toggle('active', b.dataset.transform === state.textTransform); });

    // OpenType
    $('otLiga').checked = state.openType.liga;
    $('otSmcp').checked = state.openType.smcp;
    $('otOnum').checked = state.openType.onum;
    $('otFrac').checked = state.openType.frac;

    // Effects
    $('shadowEnabled').checked = !!state.shadow;
    $('shadowControls').style.display = state.shadow ? 'block' : 'none';
    if (state.shadow) {
      $('shadowX').value = state.shadow.x; $('shadowXVal').textContent = state.shadow.x + 'px';
      $('shadowY').value = state.shadow.y; $('shadowYVal').textContent = state.shadow.y + 'px';
      $('shadowBlur').value = state.shadow.blur; $('shadowBlurVal').textContent = state.shadow.blur + 'px';
      $('shadowColor').value = state.shadow.color;
    }

    $('strokeEnabled').checked = !!state.stroke;
    $('strokeControls').style.display = state.stroke ? 'block' : 'none';
    if (state.stroke) {
      $('strokeWidth').value = state.stroke.width; $('strokeWidthVal').textContent = state.stroke.width + 'px';
      $('strokeColor').value = state.stroke.color;
    }

    $('gradientEnabled').checked = !!state.gradient;
    $('gradientControls').style.display = state.gradient ? 'block' : 'none';
    if (state.gradient) {
      $('gradStart').value = state.gradient.start;
      $('gradEnd').value = state.gradient.end;
      $('gradAngle').value = state.gradient.angle; $('gradAngleVal').textContent = state.gradient.angle;
      $('gradientPreview').style.background = 'linear-gradient(' + state.gradient.angle + 'deg, ' + state.gradient.start + ', ' + state.gradient.end + ')';
    }

    $('bgEnabled').checked = !!state.background;
    $('bgControls').style.display = state.background ? 'block' : 'none';
    if (state.background) {
      $('bgColor').value = state.background.color;
      $('bgPadding').value = state.background.padding; $('bgPadVal').textContent = state.background.padding + 'px';
      $('bgRadius').value = state.background.radius; $('bgRadVal').textContent = state.background.radius + 'px';
    }
  }

  // Generate CSS
  function generateCSS() {
    var css = '.text-style {\\n';
    css += '  font-family: "' + state.fontFamily + '", sans-serif;\\n';
    css += '  font-size: ' + state.fontSize + 'px;\\n';
    css += '  font-weight: ' + state.fontWeight + ';\\n';
    css += '  color: ' + state.color + ';\\n';
    css += '  letter-spacing: ' + state.letterSpacing + 'px;\\n';
    css += '  line-height: ' + state.lineHeight + ';\\n';
    css += '  text-align: ' + state.textAlign + ';\\n';
    if (state.textTransform !== 'none') css += '  text-transform: ' + state.textTransform + ';\\n';
    if (state.fontStyle !== 'normal') css += '  font-style: ' + state.fontStyle + ';\\n';
    if (state.textDecoration !== 'none') css += '  text-decoration: ' + state.textDecoration + ';\\n';
    if (state.textIndent) css += '  text-indent: ' + state.textIndent + 'px;\\n';
    if (state.shadow) css += '  text-shadow: ' + state.shadow.x + 'px ' + state.shadow.y + 'px ' + state.shadow.blur + 'px ' + state.shadow.color + ';\\n';
    if (state.stroke) css += '  -webkit-text-stroke: ' + state.stroke.width + 'px ' + state.stroke.color + ';\\n';
    css += '}';
    $('cssOutput').value = css;

    // Inline
    var inline = 'font-family:"' + state.fontFamily + '";font-size:' + state.fontSize + 'px;font-weight:' + state.fontWeight + ';color:' + state.color + ';';
    $('inlineOutput').value = inline;

    // Tailwind
    var tw = 'text-[' + state.fontSize + 'px] font-[' + state.fontWeight + '] tracking-[' + state.letterSpacing + 'px] leading-[' + state.lineHeight + ']';
    $('tailwindOutput').value = tw;
  }

  function updateAll() {
    updatePreview();
    updateStats();
    updateControls();
    generateCSS();
    updateSelectionUI();
  }

  function emitChange() {
    if (!isTextSelected) return; // Only emit if we have a selected text
    var data = Object.assign({}, state);
    // Emit with targetId for direct update to the selected entity
    API.emit('canvas:style-changed', { targetType: 'text', targetId: selectedEntityId, styles: data });
    API.emitOutput('text.updated', data);
  }

  // Event handlers
  $('textContent').addEventListener('input', function(e) { state.content = e.target.value; updatePreview(); updateStats(); saveHistory(); emitChange(); });
  $('fontFamily').addEventListener('change', function(e) { state.fontFamily = e.target.value; updateAll(); saveHistory(); emitChange(); });

  ['fontSize', 'fontWeight', 'letterSpacing', 'lineHeight', 'textIndent', 'paragraphSpacing'].forEach(function(id) {
    $(id).addEventListener('input', function(e) {
      var val = parseFloat(e.target.value);
      if (id === 'fontSize' || id === 'fontWeight') state[id] = parseInt(val);
      else state[id] = val;
      $(id + 'Val') && ($(id + 'Val').textContent = val + (id === 'lineHeight' ? '' : 'px'));
      updatePreview();
    });
    $(id).addEventListener('change', function() { saveHistory(); emitChange(); });
  });

  $('textColor').addEventListener('input', function(e) { state.color = e.target.value; $('colorHex').value = e.target.value.toUpperCase(); updatePreview(); });
  $('textColor').addEventListener('change', function() { saveHistory(); emitChange(); });
  $('colorHex').addEventListener('input', function(e) {
    var v = e.target.value; if (!v.startsWith('#')) v = '#' + v;
    if (/^#[0-9A-Fa-f]{6}$/.test(v)) { state.color = v; $('textColor').value = v; updatePreview(); }
  });

  // Format toggles
  $('boldBtn').addEventListener('click', function() { state.fontWeight = state.fontWeight >= 700 ? 400 : 700; updateAll(); saveHistory(); emitChange(); });
  $('italicBtn').addEventListener('click', function() { state.fontStyle = state.fontStyle === 'italic' ? 'normal' : 'italic'; updateAll(); saveHistory(); emitChange(); });
  $('underlineBtn').addEventListener('click', function() {
    state.textDecoration = state.textDecoration.includes('underline') ? state.textDecoration.replace('underline', '').trim() || 'none' : (state.textDecoration === 'none' ? 'underline' : state.textDecoration + ' underline');
    updateAll(); saveHistory(); emitChange();
  });
  $('strikeBtn').addEventListener('click', function() {
    state.textDecoration = state.textDecoration.includes('line-through') ? state.textDecoration.replace('line-through', '').trim() || 'none' : (state.textDecoration === 'none' ? 'line-through' : state.textDecoration + ' line-through');
    updateAll(); saveHistory(); emitChange();
  });

  document.querySelectorAll('[data-align]').forEach(function(b) { b.addEventListener('click', function() { state.textAlign = b.dataset.align; updateAll(); saveHistory(); emitChange(); }); });
  document.querySelectorAll('[data-transform]').forEach(function(b) { b.addEventListener('click', function() { state.textTransform = b.dataset.transform; updateAll(); saveHistory(); emitChange(); }); });

  // OpenType
  ['otLiga', 'otSmcp', 'otOnum', 'otFrac'].forEach(function(id) {
    $(id).addEventListener('change', function(e) { state.openType[id.replace('ot', '').toLowerCase()] = e.target.checked; updatePreview(); saveHistory(); emitChange(); });
  });

  // Effects
  $('shadowEnabled').addEventListener('change', function(e) {
    state.shadow = e.target.checked ? { x: 2, y: 2, blur: 4, color: '#000000' } : null;
    updateAll(); saveHistory(); emitChange();
  });
  ['shadowX', 'shadowY', 'shadowBlur'].forEach(function(id) {
    $(id).addEventListener('input', function(e) { if (state.shadow) { state.shadow[id.replace('shadow', '').toLowerCase()] = parseInt(e.target.value); $(id + 'Val').textContent = e.target.value + 'px'; updatePreview(); } });
    $(id).addEventListener('change', function() { saveHistory(); emitChange(); });
  });
  $('shadowColor').addEventListener('input', function(e) { if (state.shadow) { state.shadow.color = e.target.value; updatePreview(); } });
  $('shadowColor').addEventListener('change', function() { saveHistory(); emitChange(); });

  $('strokeEnabled').addEventListener('change', function(e) {
    state.stroke = e.target.checked ? { width: 1, color: '#000000' } : null;
    updateAll(); saveHistory(); emitChange();
  });
  $('strokeWidth').addEventListener('input', function(e) { if (state.stroke) { state.stroke.width = parseFloat(e.target.value); $('strokeWidthVal').textContent = e.target.value + 'px'; updatePreview(); } });
  $('strokeWidth').addEventListener('change', function() { saveHistory(); emitChange(); });
  $('strokeColor').addEventListener('input', function(e) { if (state.stroke) { state.stroke.color = e.target.value; updatePreview(); } });
  $('strokeColor').addEventListener('change', function() { saveHistory(); emitChange(); });

  $('gradientEnabled').addEventListener('change', function(e) {
    state.gradient = e.target.checked ? { start: '#8b5cf6', end: '#ec4899', angle: 90 } : null;
    updateAll(); saveHistory(); emitChange();
  });
  $('gradStart').addEventListener('input', function(e) { if (state.gradient) { state.gradient.start = e.target.value; $('gradientPreview').style.background = 'linear-gradient(' + state.gradient.angle + 'deg, ' + state.gradient.start + ', ' + state.gradient.end + ')'; updatePreview(); } });
  $('gradEnd').addEventListener('input', function(e) { if (state.gradient) { state.gradient.end = e.target.value; $('gradientPreview').style.background = 'linear-gradient(' + state.gradient.angle + 'deg, ' + state.gradient.start + ', ' + state.gradient.end + ')'; updatePreview(); } });
  $('gradAngle').addEventListener('input', function(e) { if (state.gradient) { state.gradient.angle = parseInt(e.target.value); $('gradAngleVal').textContent = e.target.value; $('gradientPreview').style.background = 'linear-gradient(' + state.gradient.angle + 'deg, ' + state.gradient.start + ', ' + state.gradient.end + ')'; updatePreview(); } });
  ['gradStart', 'gradEnd', 'gradAngle'].forEach(function(id) { $(id).addEventListener('change', function() { saveHistory(); emitChange(); }); });

  $('bgEnabled').addEventListener('change', function(e) {
    state.background = e.target.checked ? { color: '#8b5cf6', padding: 8, radius: 4 } : null;
    updateAll(); saveHistory(); emitChange();
  });
  $('bgColor').addEventListener('input', function(e) { if (state.background) { state.background.color = e.target.value; updatePreview(); } });
  $('bgPadding').addEventListener('input', function(e) { if (state.background) { state.background.padding = parseInt(e.target.value); $('bgPadVal').textContent = e.target.value + 'px'; updatePreview(); } });
  $('bgRadius').addEventListener('input', function(e) { if (state.background) { state.background.radius = parseInt(e.target.value); $('bgRadVal').textContent = e.target.value + 'px'; updatePreview(); } });
  ['bgColor', 'bgPadding', 'bgRadius'].forEach(function(id) { $(id).addEventListener('change', function() { saveHistory(); emitChange(); }); });

  // Tabs
  document.querySelectorAll('.tab').forEach(function(t) {
    t.addEventListener('click', function() {
      document.querySelectorAll('.tab').forEach(function(x) { x.classList.remove('active'); });
      document.querySelectorAll('.tab-content').forEach(function(x) { x.classList.remove('active'); });
      t.classList.add('active');
      document.getElementById('tab-' + t.dataset.tab).classList.add('active');
    });
  });

  // Find/Replace - escape special regex chars
  function escapeRegex(s) { return s.replace(/[-\\/\\\\^$*+?.()|[\\]{}]/g, '\\\\$&'); }
  $('findInput').addEventListener('input', function(e) {
    var q = e.target.value;
    if (!q) { $('findCount').textContent = '0 found'; return; }
    try { var matches = (state.content.match(new RegExp(escapeRegex(q), 'gi')) || []).length; $('findCount').textContent = matches + ' found'; }
    catch(err) { $('findCount').textContent = '0 found'; }
  });
  $('replaceBtn').addEventListener('click', function() {
    var find = $('findInput').value, replace = $('replaceInput').value;
    if (!find) return;
    try { state.content = state.content.replace(new RegExp(escapeRegex(find), 'i'), replace); updateAll(); saveHistory(); emitChange(); }
    catch(err) {}
  });
  $('replaceAllBtn').addEventListener('click', function() {
    var find = $('findInput').value, replace = $('replaceInput').value;
    if (!find) return;
    try { state.content = state.content.replace(new RegExp(escapeRegex(find), 'gi'), replace); updateAll(); saveHistory(); emitChange(); }
    catch(err) {}
  });

  // Presets
  document.querySelectorAll('[data-preset]').forEach(function(b) {
    b.addEventListener('click', function() {
      var p = presets[b.dataset.preset];
      if (p) { Object.assign(state, p); updateAll(); saveHistory(); emitChange(); }
    });
  });
  document.querySelectorAll('[data-style]').forEach(function(b) {
    b.addEventListener('click', function() {
      var p = presets[b.dataset.style];
      if (p) { Object.assign(state, p); updateAll(); saveHistory(); emitChange(); }
    });
  });

  // Save style
  $('saveStyleBtn').addEventListener('click', function() {
    var name = prompt('Style name:');
    if (!name) return;
    customStyles.push({ name: name, style: JSON.parse(JSON.stringify(state)) });
    var card = document.createElement('div');
    card.className = 'style-card';
    card.innerHTML = '<div class="style-name">' + name + '</div><div class="style-preview">' + state.fontFamily + ' ' + state.fontSize + 'px</div>';
    card.addEventListener('click', function() { Object.assign(state, customStyles[customStyles.length - 1].style); updateAll(); saveHistory(); emitChange(); });
    $('stylesGrid').appendChild(card);
    API.emitOutput('style.saved', { name: name, style: state });
    API.emit('notification:show', { message: 'Style "' + name + '" saved!', type: 'success' });
  });

  // Export copy
  $('copyCssBtn').addEventListener('click', function() { navigator.clipboard.writeText($('cssOutput').value); API.emit('notification:show', { message: 'CSS copied!', type: 'success' }); });
  $('copyInlineBtn').addEventListener('click', function() { navigator.clipboard.writeText($('inlineOutput').value); API.emit('notification:show', { message: 'Inline style copied!', type: 'success' }); });
  $('copyTwBtn').addEventListener('click', function() { navigator.clipboard.writeText($('tailwindOutput').value); API.emit('notification:show', { message: 'Tailwind copied!', type: 'success' }); });

  // Undo/Redo
  $('undoBtn').addEventListener('click', undo);
  $('redoBtn').addEventListener('click', redo);
  document.addEventListener('keydown', function(e) {
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'z') { e.preventDefault(); undo(); }
      if (e.key === 'y') { e.preventDefault(); redo(); }
    }
  });

  // Widget API
  API.onMount(function(ctx) {
    if (ctx.state) Object.assign(state, ctx.state);
    saveHistory();
    updateAll();
    updateSelectionUI(); // Show no selection overlay on mount
    API.log('Advanced Text Editor mounted');
  });

  API.on('entity:selected', function(e) {
    // Note: e is event.payload (the entity data), not the full event object
    API.log('entity:selected received: ' + JSON.stringify(e).substring(0, 300));

    if (e && (e.entityType === 'text' || e.type === 'text')) {
      // Track the selected entity
      selectedEntityId = e.id || e.widgetInstanceId;
      isTextSelected = true;

      // Load the entity's styles - props are directly on e for canvas entities
      if (e.content) state.content = e.content;
      if (e.fontSize) state.fontSize = e.fontSize;
      if (e.fontFamily) state.fontFamily = e.fontFamily;
      if (e.fontWeight) state.fontWeight = e.fontWeight;
      if (e.fontStyle) state.fontStyle = e.fontStyle;
      if (e.color) state.color = e.color;
      if (e.textAlign) state.textAlign = e.textAlign;
      if (e.letterSpacing !== undefined) state.letterSpacing = e.letterSpacing;
      if (e.lineHeight !== undefined) state.lineHeight = e.lineHeight;
      if (e.textDecoration) state.textDecoration = e.textDecoration;
      if (e.textTransform) state.textTransform = e.textTransform;
      // Also support styles object for widget entities
      if (e.styles) Object.assign(state, e.styles);

      updateAll();
      API.log('Text selected: ' + selectedEntityId);
    } else {
      API.log('entity:selected: Not a text entity, type=' + (e ? e.type || e.entityType : 'null'));
    }
  });

  API.on('selection:cleared', function() {
    selectedEntityId = null;
    isTextSelected = false;
    updateSelectionUI();
    API.log('Selection cleared');
  });

  API.onInput('text.load', function(v) { if (v) { Object.assign(state, v); updateAll(); saveHistory(); } });
  API.onInput('style.apply', function(v) { if (v) { Object.assign(state, v); updateAll(); saveHistory(); emitChange(); } });

  API.onDestroy(function() { API.setState(state); API.log('Advanced Text Editor destroyed'); });
})();
  </script>
</body>
</html>
`;

export const AdvancedTextWidget: BuiltinWidget = {
  manifest: AdvancedTextWidgetManifest,
  html: AdvancedTextWidgetHTML,
};

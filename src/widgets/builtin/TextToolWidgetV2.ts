/**
 * StickerNest v2 - Text Tool Widget (Enhanced X5)
 *
 * Adobe-style text tool with comprehensive typography controls,
 * proper pipeline I/O, canvas entity integration, and mobile support.
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

export const TextToolWidgetV2Manifest: WidgetManifest = {
  id: 'stickernest.text-tool-v2',
  name: 'Text Tool Pro',
  version: '3.0.0',
  kind: '2d',
  entry: 'index.html',
  description: 'Industry-standard text tool with rich formatting, text effects, extended font library, and professional typography controls',
  author: 'StickerNest',
  tags: ['text', 'typography', 'design', 'tool', 'editor', 'fonts', 'styling', 'effects', 'shadow', 'stroke'],
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },
  inputs: {
    'text.load': {
      type: 'object',
      description: 'Load text properties from external source',
    },
    'style.apply': {
      type: 'object',
      description: 'Apply style preset or custom styles',
    },
    'color.set': {
      type: 'string',
      description: 'Set text color from color picker',
    },
    'entity:selected': {
      type: 'object',
      description: 'Entity selected on canvas',
    },
  },
  outputs: {
    'text.created': {
      type: 'object',
      description: 'Emitted when text is added to canvas',
    },
    'text.style-changed': {
      type: 'object',
      description: 'Emitted when text style changes',
    },
    'text.content': {
      type: 'string',
      description: 'Current text content',
    },
  },
  events: {
    emits: ['canvas:add-text', 'canvas:style-changed'],
    listens: ['widget:selected', 'widget:deselected', 'entity:selected', 'selection:cleared', 'brand:color-changed', 'brand:font-changed'],
  },
  io: {
    inputs: ['text.load', 'style.apply', 'color.set'],
    outputs: ['text.created', 'text.style-changed', 'text.content'],
  },
  size: {
    width: 340,
    height: 750,
    minWidth: 300,
    minHeight: 600,
    maxWidth: 480,
  },
};

export const TextToolWidgetV2HTML = `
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
      --sn-accent-gradient: linear-gradient(135deg, #8b5cf6, #ec4899);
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

    body { display: flex; flex-direction: column; }

    /* Header */
    .header {
      padding: 12px;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
      display: flex;
      gap: 8px;
    }

    .add-btn {
      flex: 1;
      padding: 12px 16px;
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
    .add-btn svg { width: 18px; height: 18px; }

    /* Selection Status */
    .selection-status {
      padding: 8px 12px;
      background: var(--sn-bg-secondary);
      border-bottom: 1px solid var(--sn-border-primary);
      font-size: 11px;
      color: var(--sn-text-muted);
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .selection-status.has-selection { color: var(--sn-success); }
    .selection-status .dot { width: 6px; height: 6px; border-radius: 50%; background: var(--sn-text-muted); }
    .selection-status.has-selection .dot { background: var(--sn-success); }

    /* Controls Panel */
    .controls-panel {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      background: var(--sn-bg-secondary);
      padding: 12px;
      -webkit-overflow-scrolling: touch;
    }

    .control-section {
      margin-bottom: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--sn-border-primary);
    }

    .control-section:last-child { border-bottom: none; }

    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sn-text-secondary);
      margin-bottom: 8px;
      cursor: pointer;
      user-select: none;
    }

    .section-header .toggle-icon {
      width: 12px;
      height: 12px;
      transition: transform var(--sn-transition);
    }

    .section-header.collapsed .toggle-icon { transform: rotate(-90deg); }
    .section-content.collapsed { display: none; }

    .control-row { display: flex; gap: 8px; margin-bottom: 8px; }
    .control-row:last-child { margin-bottom: 0; }
    .control-group { flex: 1; min-width: 0; }
    .control-group.half { flex: 0 0 48%; }

    .control-label {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: var(--sn-text-secondary);
      margin-bottom: 4px;
    }

    .control-value {
      color: var(--sn-accent-primary);
      font-weight: 600;
      font-size: 10px;
      font-family: monospace;
    }

    /* Form Elements */
    textarea {
      width: 100%;
      padding: 10px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 13px;
      resize: vertical;
      min-height: 60px;
      font-family: inherit;
      transition: border-color var(--sn-transition);
    }

    textarea:focus { outline: none; border-color: var(--sn-accent-primary); }

    select, input[type="number"] {
      width: 100%;
      padding: 8px 10px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 12px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    select:hover, input[type="number"]:hover { border-color: var(--sn-border-hover); }
    select:focus, input[type="number"]:focus { outline: none; border-color: var(--sn-accent-primary); }

    input[type="range"] {
      width: 100%;
      height: 6px;
      -webkit-appearance: none;
      background: var(--sn-bg-primary);
      border-radius: 3px;
      cursor: pointer;
    }

    input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 14px;
      height: 14px;
      background: var(--sn-accent-primary);
      border-radius: 50%;
      cursor: pointer;
      transition: transform var(--sn-transition);
    }

    input[type="range"]::-webkit-slider-thumb:hover { transform: scale(1.15); }

    /* Color Input */
    .color-row { display: flex; align-items: center; gap: 8px; }

    input[type="color"] {
      width: 36px;
      height: 32px;
      padding: 0;
      border: 2px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      cursor: pointer;
      background: none;
      flex-shrink: 0;
    }

    input[type="color"]::-webkit-color-swatch-wrapper { padding: 2px; }
    input[type="color"]::-webkit-color-swatch { border: none; border-radius: 3px; }

    .color-hex {
      flex: 1;
      padding: 8px 10px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 12px;
      font-family: monospace;
      text-transform: uppercase;
    }

    /* Button Groups */
    .btn-group { display: flex; gap: 4px; flex-wrap: wrap; }

    .btn {
      flex: 1;
      min-width: 36px;
      padding: 8px 6px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      font-size: 11px;
      cursor: pointer;
      transition: all var(--sn-transition);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      touch-action: manipulation;
    }

    .btn:hover { background: var(--sn-bg-tertiary); border-color: var(--sn-border-hover); color: var(--sn-text-primary); }
    .btn.active { background: var(--sn-accent-primary); border-color: var(--sn-accent-primary); color: white; }
    .btn svg { width: 14px; height: 14px; fill: currentColor; }
    .btn.icon-only { flex: 0 0 36px; padding: 8px; }

    /* Font Size Presets */
    .size-presets { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 6px; }
    .size-preset {
      padding: 4px 8px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-muted);
      font-size: 10px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }
    .size-preset:hover { border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }

    /* Toggle Switch */
    .toggle-row { display: flex; align-items: center; justify-content: space-between; padding: 6px 0; }
    .toggle-label { font-size: 11px; color: var(--sn-text-secondary); }
    .toggle-switch {
      width: 36px;
      height: 20px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: 10px;
      cursor: pointer;
      position: relative;
      transition: all var(--sn-transition);
    }
    .toggle-switch::after {
      content: '';
      position: absolute;
      top: 2px;
      left: 2px;
      width: 14px;
      height: 14px;
      background: var(--sn-text-muted);
      border-radius: 50%;
      transition: all var(--sn-transition);
    }
    .toggle-switch.active { background: var(--sn-accent-primary); border-color: var(--sn-accent-primary); }
    .toggle-switch.active::after { left: 18px; background: white; }

    /* Preset Grid */
    .preset-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }

    .preset-btn {
      padding: 10px 8px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      font-size: 10px;
      cursor: pointer;
      transition: all var(--sn-transition);
      text-align: left;
      touch-action: manipulation;
    }

    .preset-btn:hover { border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }
    .preset-btn .preview { margin-bottom: 4px; color: var(--sn-text-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .preset-btn[data-preset="headline"] .preview { font-weight: 700; font-size: 14px; }
    .preset-btn[data-preset="subheading"] .preview { font-weight: 600; font-size: 12px; }
    .preset-btn[data-preset="body"] .preview { font-weight: 400; font-size: 11px; }
    .preset-btn[data-preset="caption"] .preview { font-weight: 400; font-size: 9px; color: var(--sn-text-secondary); }

    /* Scrollbar */
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: var(--sn-bg-primary); }
    ::-webkit-scrollbar-thumb { background: var(--sn-bg-tertiary); border-radius: 3px; }
    ::-webkit-scrollbar-thumb:hover { background: var(--sn-accent-primary); }

    /* Mobile */
    @media (pointer: coarse) {
      .btn { min-height: 40px; }
      .preset-btn { min-height: 50px; }
      input[type="range"]::-webkit-slider-thumb { width: 18px; height: 18px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
  </style>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@100;200;300;400;500;600;700;800;900&family=Inter:ital,wght@1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Roboto:ital,wght@0,100;0,300;0,400;0,500;0,700;0,900;1,100;1,300;1,400;1,500;1,700;1,900&family=Open+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,300;1,400;1,500;1,600;1,700;1,800&family=Lato:ital,wght@0,100;0,300;0,400;0,700;0,900;1,100;1,300;1,400;1,700;1,900&family=Montserrat:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Raleway:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Nunito:ital,wght@0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Oswald:wght@200;300;400;500;600;700&family=Source+Sans+3:ital,wght@0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,500;1,600;1,700;1,800;1,900&family=Merriweather:ital,wght@0,300;0,400;0,700;0,900;1,300;1,400;1,700;1,900&family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&family=Libre+Baskerville:ital,wght@0,400;0,700;1,400&family=Bebas+Neue&family=Anton&family=Righteous&family=Pacifico&family=Dancing+Script:wght@400;500;600;700&family=Lobster&family=Caveat:wght@400;500;600;700&family=Permanent+Marker&family=Indie+Flower&family=Source+Code+Pro:ital,wght@0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&family=JetBrains+Mono:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800&display=swap" rel="stylesheet">
</head>
<body>
  <div class="header">
    <button class="add-btn" id="addTextBtn" aria-label="Add text to canvas">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
      Add Text to Canvas
    </button>
  </div>

  <div class="selection-status" id="selectionStatus" role="status" aria-live="polite">
    <span class="dot"></span>
    <span id="statusText">No text selected</span>
  </div>

  <div class="controls-panel">
    <!-- Text Content -->
    <div class="control-section">
      <div class="section-header"><span>Text Content</span></div>
      <div class="section-content">
        <textarea id="textContent" placeholder="Enter your text..." aria-label="Text content">Sample Text</textarea>
      </div>
    </div>

    <!-- Font Selection -->
    <div class="control-section">
      <div class="section-header"><span>Font</span></div>
      <div class="section-content">
        <select id="fontFamily" aria-label="Font family">
          <optgroup label="Sans-Serif">
            <option value="Inter" selected style="font-family: Inter">Inter</option>
            <option value="Roboto" style="font-family: Roboto">Roboto</option>
            <option value="Open Sans" style="font-family: 'Open Sans'">Open Sans</option>
            <option value="Lato" style="font-family: Lato">Lato</option>
            <option value="Montserrat" style="font-family: Montserrat">Montserrat</option>
            <option value="Poppins" style="font-family: Poppins">Poppins</option>
            <option value="Raleway" style="font-family: Raleway">Raleway</option>
            <option value="Nunito" style="font-family: Nunito">Nunito</option>
            <option value="Oswald" style="font-family: Oswald">Oswald</option>
            <option value="Source Sans 3" style="font-family: 'Source Sans 3'">Source Sans 3</option>
          </optgroup>
          <optgroup label="Serif">
            <option value="Playfair Display" style="font-family: 'Playfair Display'">Playfair Display</option>
            <option value="Merriweather" style="font-family: Merriweather">Merriweather</option>
            <option value="Lora" style="font-family: Lora">Lora</option>
            <option value="PT Serif" style="font-family: 'PT Serif'">PT Serif</option>
            <option value="Libre Baskerville" style="font-family: 'Libre Baskerville'">Libre Baskerville</option>
          </optgroup>
          <optgroup label="Display">
            <option value="Bebas Neue" style="font-family: 'Bebas Neue'">Bebas Neue</option>
            <option value="Anton" style="font-family: Anton">Anton</option>
            <option value="Righteous" style="font-family: Righteous">Righteous</option>
          </optgroup>
          <optgroup label="Script/Handwriting">
            <option value="Pacifico" style="font-family: Pacifico">Pacifico</option>
            <option value="Dancing Script" style="font-family: 'Dancing Script'">Dancing Script</option>
            <option value="Lobster" style="font-family: Lobster">Lobster</option>
            <option value="Caveat" style="font-family: Caveat">Caveat</option>
            <option value="Permanent Marker" style="font-family: 'Permanent Marker'">Permanent Marker</option>
            <option value="Indie Flower" style="font-family: 'Indie Flower'">Indie Flower</option>
          </optgroup>
          <optgroup label="Monospace">
            <option value="Source Code Pro" style="font-family: 'Source Code Pro'">Source Code Pro</option>
            <option value="JetBrains Mono" style="font-family: 'JetBrains Mono'">JetBrains Mono</option>
          </optgroup>
          <optgroup label="System">
            <option value="system-ui">System UI</option>
            <option value="Georgia">Georgia</option>
            <option value="Arial">Arial</option>
          </optgroup>
        </select>
      </div>
    </div>

    <!-- Size & Weight -->
    <div class="control-section">
      <div class="section-header"><span>Size & Weight</span></div>
      <div class="section-content">
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Font Size</span><span class="control-value" id="fontSizeValue">32px</span></div>
            <input type="range" id="fontSize" min="8" max="200" value="32" aria-label="Font size">
            <div class="size-presets">
              <button class="size-preset" data-size="12">12</button>
              <button class="size-preset" data-size="14">14</button>
              <button class="size-preset" data-size="16">16</button>
              <button class="size-preset" data-size="18">18</button>
              <button class="size-preset" data-size="24">24</button>
              <button class="size-preset" data-size="32">32</button>
              <button class="size-preset" data-size="48">48</button>
              <button class="size-preset" data-size="64">64</button>
              <button class="size-preset" data-size="72">72</button>
            </div>
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Font Weight</span><span class="control-value" id="fontWeightValue">400</span></div>
            <input type="range" id="fontWeight" min="100" max="900" step="100" value="400" aria-label="Font weight">
          </div>
        </div>
      </div>
    </div>

    <!-- Style & Formatting -->
    <div class="control-section">
      <div class="section-header"><span>Style & Formatting</span></div>
      <div class="section-content">
        <div class="control-row">
          <div class="btn-group" role="group" aria-label="Text styles">
            <button class="btn icon-only" id="toggleBold" aria-pressed="false" title="Bold (Ctrl+B)">
              <svg viewBox="0 0 24 24"><path d="M15.6 10.79c.97-.67 1.65-1.77 1.65-2.79 0-2.26-1.75-4-4-4H7v14h7.04c2.09 0 3.71-1.7 3.71-3.79 0-1.52-.86-2.82-2.15-3.42zM10 6.5h3c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3v-3zm3.5 9H10v-3h3.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5z"/></svg>
            </button>
            <button class="btn icon-only" id="toggleItalic" aria-pressed="false" title="Italic (Ctrl+I)">
              <svg viewBox="0 0 24 24"><path d="M10 4v2h2.21l-3.42 12H6v2h8v-2h-2.21l3.42-12H18V4h-8z"/></svg>
            </button>
            <button class="btn icon-only" id="toggleUnderline" aria-pressed="false" title="Underline (Ctrl+U)">
              <svg viewBox="0 0 24 24"><path d="M12 17c3.31 0 6-2.69 6-6V3h-2.5v8c0 1.93-1.57 3.5-3.5 3.5S8.5 12.93 8.5 11V3H6v8c0 3.31 2.69 6 6 6zm-7 2v2h14v-2H5z"/></svg>
            </button>
            <button class="btn icon-only" id="toggleStrike" aria-pressed="false" title="Strikethrough">
              <svg viewBox="0 0 24 24"><path d="M10 19h4v-3h-4v3zM5 4v3h5v3h4V7h5V4H5zM3 14h18v-2H3v2z"/></svg>
            </button>
          </div>
        </div>
        <div class="control-row">
          <div class="btn-group" role="group" aria-label="Text alignment">
            <button class="btn icon-only active" data-align="left" aria-pressed="true" title="Align Left">
              <svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm0 4h12v2H3V7zm0 4h18v2H3v-2zm0 4h12v2H3v-2zm0 4h18v2H3v-2z"/></svg>
            </button>
            <button class="btn icon-only" data-align="center" aria-pressed="false" title="Align Center">
              <svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm3 4h12v2H6V7zm-3 4h18v2H3v-2zm3 4h12v2H6v-2zm-3 4h18v2H3v-2z"/></svg>
            </button>
            <button class="btn icon-only" data-align="right" aria-pressed="false" title="Align Right">
              <svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm6 4h12v2H9V7zm-6 4h18v2H3v-2zm6 4h12v2H9v-2zm-6 4h18v2H3v-2z"/></svg>
            </button>
            <button class="btn icon-only" data-align="justify" aria-pressed="false" title="Justify">
              <svg viewBox="0 0 24 24"><path d="M3 3h18v2H3V3zm0 4h18v2H3V7zm0 4h18v2H3v-2zm0 4h18v2H3v-2zm0 4h18v2H3v-2z"/></svg>
            </button>
          </div>
        </div>
        <div class="control-row">
          <div class="btn-group" role="group" aria-label="Text transform">
            <button class="btn active" data-transform="none" aria-pressed="true">Aa</button>
            <button class="btn" data-transform="uppercase" aria-pressed="false">AA</button>
            <button class="btn" data-transform="lowercase" aria-pressed="false">aa</button>
            <button class="btn" data-transform="capitalize" aria-pressed="false">Aa.</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Color -->
    <div class="control-section">
      <div class="section-header"><span>Color</span></div>
      <div class="section-content">
        <div class="color-row">
          <input type="color" id="textColor" value="#e2e8f0" aria-label="Text color">
          <input type="text" class="color-hex" id="colorHex" value="#E2E8F0" maxlength="7" aria-label="Color hex code">
        </div>
      </div>
    </div>

    <!-- Spacing -->
    <div class="control-section">
      <div class="section-header"><span>Spacing</span></div>
      <div class="section-content">
        <div class="control-row">
          <div class="control-group half">
            <div class="control-label"><span>Letter</span><span class="control-value" id="letterSpacingValue">0px</span></div>
            <input type="range" id="letterSpacing" min="-5" max="20" value="0" step="0.5" aria-label="Letter spacing">
          </div>
          <div class="control-group half">
            <div class="control-label"><span>Line</span><span class="control-value" id="lineHeightValue">1.5</span></div>
            <input type="range" id="lineHeight" min="0.8" max="3" value="1.5" step="0.1" aria-label="Line height">
          </div>
        </div>
      </div>
    </div>

    <!-- Text Effects -->
    <div class="control-section">
      <div class="section-header"><span>Text Shadow</span></div>
      <div class="section-content">
        <div class="toggle-row">
          <span class="toggle-label">Enable Shadow</span>
          <div class="toggle-switch" id="shadowEnabled" role="switch" aria-checked="false"></div>
        </div>
        <div id="shadowControls" style="display: none;">
          <div class="control-row">
            <div class="control-group half">
              <div class="control-label"><span>X Offset</span><span class="control-value" id="shadowXValue">2px</span></div>
              <input type="range" id="shadowOffsetX" min="-20" max="20" value="2" aria-label="Shadow X offset">
            </div>
            <div class="control-group half">
              <div class="control-label"><span>Y Offset</span><span class="control-value" id="shadowYValue">2px</span></div>
              <input type="range" id="shadowOffsetY" min="-20" max="20" value="2" aria-label="Shadow Y offset">
            </div>
          </div>
          <div class="control-row">
            <div class="control-group half">
              <div class="control-label"><span>Blur</span><span class="control-value" id="shadowBlurValue">4px</span></div>
              <input type="range" id="shadowBlur" min="0" max="30" value="4" aria-label="Shadow blur">
            </div>
            <div class="control-group half">
              <div class="control-label"><span>Color</span></div>
              <div class="color-row">
                <input type="color" id="shadowColor" value="#000000" aria-label="Shadow color">
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Text Stroke -->
    <div class="control-section">
      <div class="section-header"><span>Text Outline</span></div>
      <div class="section-content">
        <div class="toggle-row">
          <span class="toggle-label">Enable Outline</span>
          <div class="toggle-switch" id="strokeEnabled" role="switch" aria-checked="false"></div>
        </div>
        <div id="strokeControls" style="display: none;">
          <div class="control-row">
            <div class="control-group half">
              <div class="control-label"><span>Width</span><span class="control-value" id="strokeWidthValue">1px</span></div>
              <input type="range" id="strokeWidth" min="0.5" max="10" step="0.5" value="1" aria-label="Stroke width">
            </div>
            <div class="control-group half">
              <div class="control-label"><span>Color</span></div>
              <div class="color-row">
                <input type="color" id="strokeColor" value="#000000" aria-label="Stroke color">
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Background -->
    <div class="control-section">
      <div class="section-header"><span>Background</span></div>
      <div class="section-content">
        <div class="toggle-row">
          <span class="toggle-label">Enable Background</span>
          <div class="toggle-switch" id="bgEnabled" role="switch" aria-checked="false"></div>
        </div>
        <div id="bgControls" style="display: none;">
          <div class="control-row">
            <div class="control-group half">
              <div class="control-label"><span>Color</span></div>
              <div class="color-row">
                <input type="color" id="bgColor" value="#8b5cf6" aria-label="Background color">
              </div>
            </div>
            <div class="control-group half">
              <div class="control-label"><span>Padding</span><span class="control-value" id="bgPaddingValue">8px</span></div>
              <input type="range" id="bgPadding" min="0" max="32" value="8" aria-label="Background padding">
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Quick Presets -->
    <div class="control-section">
      <div class="section-header"><span>Quick Presets</span></div>
      <div class="section-content">
        <div class="preset-grid">
          <button class="preset-btn" data-preset="headline"><div class="preview">Headline</div><span>Bold 48px</span></button>
          <button class="preset-btn" data-preset="subheading"><div class="preview">Subheading</div><span>Semibold 24px</span></button>
          <button class="preset-btn" data-preset="body"><div class="preview">Body Text</div><span>Regular 16px</span></button>
          <button class="preset-btn" data-preset="caption"><div class="preview">Caption</div><span>Regular 12px</span></button>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function() {
      var API = window.WidgetAPI;

      // State with all new properties
      var state = {
        content: 'Sample Text',
        fontFamily: 'Inter',
        fontSize: 32,
        fontWeight: 400,
        color: '#e2e8f0',
        letterSpacing: 0,
        lineHeight: 1.5,
        textAlign: 'left',
        textTransform: 'none',
        fontStyle: 'normal',
        textDecoration: 'none',
        // New properties
        textShadow: null,
        textStroke: null,
        backgroundColor: null,
        backgroundPadding: 8,
        selectedId: null,
      };

      // Shadow/stroke/bg states for UI
      var effectsUI = {
        shadowEnabled: false,
        shadowOffsetX: 2,
        shadowOffsetY: 2,
        shadowBlur: 4,
        shadowColor: '#000000',
        strokeEnabled: false,
        strokeWidth: 1,
        strokeColor: '#000000',
        bgEnabled: false,
        bgColor: '#8b5cf6',
        bgPadding: 8,
      };

      var presets = {
        headline: { fontFamily: 'Montserrat', fontSize: 48, fontWeight: 700, letterSpacing: -1, lineHeight: 1.1 },
        subheading: { fontFamily: 'Inter', fontSize: 24, fontWeight: 600, letterSpacing: 0, lineHeight: 1.3 },
        body: { fontFamily: 'Inter', fontSize: 16, fontWeight: 400, letterSpacing: 0, lineHeight: 1.6 },
        caption: { fontFamily: 'Inter', fontSize: 12, fontWeight: 400, letterSpacing: 0.5, lineHeight: 1.4 },
      };

      var els = {
        textContent: document.getElementById('textContent'),
        fontFamily: document.getElementById('fontFamily'),
        fontSize: document.getElementById('fontSize'),
        fontWeight: document.getElementById('fontWeight'),
        textColor: document.getElementById('textColor'),
        colorHex: document.getElementById('colorHex'),
        letterSpacing: document.getElementById('letterSpacing'),
        lineHeight: document.getElementById('lineHeight'),
        selectionStatus: document.getElementById('selectionStatus'),
        statusText: document.getElementById('statusText'),
        shadowEnabled: document.getElementById('shadowEnabled'),
        shadowControls: document.getElementById('shadowControls'),
        shadowOffsetX: document.getElementById('shadowOffsetX'),
        shadowOffsetY: document.getElementById('shadowOffsetY'),
        shadowBlur: document.getElementById('shadowBlur'),
        shadowColor: document.getElementById('shadowColor'),
        strokeEnabled: document.getElementById('strokeEnabled'),
        strokeControls: document.getElementById('strokeControls'),
        strokeWidth: document.getElementById('strokeWidth'),
        strokeColor: document.getElementById('strokeColor'),
        bgEnabled: document.getElementById('bgEnabled'),
        bgControls: document.getElementById('bgControls'),
        bgColor: document.getElementById('bgColor'),
        bgPadding: document.getElementById('bgPadding'),
      };

      function updateUI() {
        els.textContent.value = state.content;
        els.fontFamily.value = state.fontFamily;
        els.fontSize.value = state.fontSize;
        els.fontWeight.value = state.fontWeight;
        els.textColor.value = state.color;
        els.colorHex.value = state.color.toUpperCase();
        els.letterSpacing.value = state.letterSpacing;
        els.lineHeight.value = state.lineHeight;

        document.getElementById('fontSizeValue').textContent = state.fontSize + 'px';
        document.getElementById('fontWeightValue').textContent = state.fontWeight;
        document.getElementById('letterSpacingValue').textContent = state.letterSpacing + 'px';
        document.getElementById('lineHeightValue').textContent = state.lineHeight.toFixed(1);

        document.querySelectorAll('[data-align]').forEach(function(btn) {
          var isActive = btn.dataset.align === state.textAlign;
          btn.classList.toggle('active', isActive);
          btn.setAttribute('aria-pressed', String(isActive));
        });

        document.querySelectorAll('[data-transform]').forEach(function(btn) {
          var isActive = btn.dataset.transform === state.textTransform;
          btn.classList.toggle('active', isActive);
          btn.setAttribute('aria-pressed', String(isActive));
        });

        var boldBtn = document.getElementById('toggleBold');
        var italicBtn = document.getElementById('toggleItalic');
        var underlineBtn = document.getElementById('toggleUnderline');
        var strikeBtn = document.getElementById('toggleStrike');

        var isBold = state.fontWeight >= 700;
        boldBtn.classList.toggle('active', isBold);
        boldBtn.setAttribute('aria-pressed', String(isBold));
        italicBtn.classList.toggle('active', state.fontStyle === 'italic');
        italicBtn.setAttribute('aria-pressed', String(state.fontStyle === 'italic'));
        underlineBtn.classList.toggle('active', state.textDecoration.includes('underline'));
        underlineBtn.setAttribute('aria-pressed', String(state.textDecoration.includes('underline')));
        strikeBtn.classList.toggle('active', state.textDecoration.includes('line-through'));
        strikeBtn.setAttribute('aria-pressed', String(state.textDecoration.includes('line-through')));

        // Effects UI
        els.shadowEnabled.classList.toggle('active', effectsUI.shadowEnabled);
        els.shadowEnabled.setAttribute('aria-checked', String(effectsUI.shadowEnabled));
        els.shadowControls.style.display = effectsUI.shadowEnabled ? 'block' : 'none';
        els.shadowOffsetX.value = effectsUI.shadowOffsetX;
        els.shadowOffsetY.value = effectsUI.shadowOffsetY;
        els.shadowBlur.value = effectsUI.shadowBlur;
        els.shadowColor.value = effectsUI.shadowColor;
        document.getElementById('shadowXValue').textContent = effectsUI.shadowOffsetX + 'px';
        document.getElementById('shadowYValue').textContent = effectsUI.shadowOffsetY + 'px';
        document.getElementById('shadowBlurValue').textContent = effectsUI.shadowBlur + 'px';

        els.strokeEnabled.classList.toggle('active', effectsUI.strokeEnabled);
        els.strokeEnabled.setAttribute('aria-checked', String(effectsUI.strokeEnabled));
        els.strokeControls.style.display = effectsUI.strokeEnabled ? 'block' : 'none';
        els.strokeWidth.value = effectsUI.strokeWidth;
        els.strokeColor.value = effectsUI.strokeColor;
        document.getElementById('strokeWidthValue').textContent = effectsUI.strokeWidth + 'px';

        els.bgEnabled.classList.toggle('active', effectsUI.bgEnabled);
        els.bgEnabled.setAttribute('aria-checked', String(effectsUI.bgEnabled));
        els.bgControls.style.display = effectsUI.bgEnabled ? 'block' : 'none';
        els.bgColor.value = effectsUI.bgColor;
        els.bgPadding.value = effectsUI.bgPadding;
        document.getElementById('bgPaddingValue').textContent = effectsUI.bgPadding + 'px';
      }

      function updateSelectionStatus() {
        if (state.selectedId) {
          els.selectionStatus.classList.add('has-selection');
          els.statusText.textContent = 'Editing: ' + state.selectedId.slice(0, 12) + '...';
        } else {
          els.selectionStatus.classList.remove('has-selection');
          els.statusText.textContent = 'No text selected';
        }
      }

      function syncEffectsToState() {
        if (effectsUI.shadowEnabled) {
          state.textShadow = {
            offsetX: effectsUI.shadowOffsetX,
            offsetY: effectsUI.shadowOffsetY,
            blur: effectsUI.shadowBlur,
            color: effectsUI.shadowColor
          };
        } else {
          state.textShadow = null;
        }

        if (effectsUI.strokeEnabled) {
          state.textStroke = {
            width: effectsUI.strokeWidth,
            color: effectsUI.strokeColor
          };
        } else {
          state.textStroke = null;
        }

        if (effectsUI.bgEnabled) {
          state.backgroundColor = effectsUI.bgColor;
          state.backgroundPadding = effectsUI.bgPadding;
        } else {
          state.backgroundColor = null;
        }
      }

      function getStyleData() {
        syncEffectsToState();
        return {
          content: state.content,
          fontFamily: state.fontFamily,
          fontSize: state.fontSize,
          fontWeight: state.fontWeight,
          color: state.color,
          letterSpacing: state.letterSpacing,
          lineHeight: state.lineHeight,
          textAlign: state.textAlign,
          textTransform: state.textTransform,
          fontStyle: state.fontStyle,
          textDecoration: state.textDecoration,
          textShadow: state.textShadow,
          textStroke: state.textStroke,
          backgroundColor: state.backgroundColor,
          backgroundPadding: state.backgroundPadding,
        };
      }

      function emitStyleChange() {
        var styleData = getStyleData();
        API.emit('canvas:style-changed', { targetType: 'text', targetId: state.selectedId, styles: styleData });
        API.emitOutput('text.style-changed', styleData);
        API.emitOutput('text.content', state.content);
        API.setState(state);
      }

      // Event handlers
      document.getElementById('addTextBtn').addEventListener('click', function() {
        var styleData = getStyleData();
        API.emit('canvas:add-text', styleData);
        API.emitOutput('text.created', styleData);
        API.log('Added text to canvas');
      });

      els.textContent.addEventListener('input', function(e) { state.content = e.target.value; emitStyleChange(); });
      els.fontFamily.addEventListener('change', function(e) { state.fontFamily = e.target.value; emitStyleChange(); });
      els.fontSize.addEventListener('input', function(e) {
        state.fontSize = parseInt(e.target.value);
        document.getElementById('fontSizeValue').textContent = state.fontSize + 'px';
        emitStyleChange();
      });
      els.fontWeight.addEventListener('input', function(e) {
        state.fontWeight = parseInt(e.target.value);
        document.getElementById('fontWeightValue').textContent = state.fontWeight;
        emitStyleChange();
      });
      els.textColor.addEventListener('input', function(e) {
        state.color = e.target.value;
        els.colorHex.value = state.color.toUpperCase();
        emitStyleChange();
      });
      els.colorHex.addEventListener('input', function(e) {
        var hex = e.target.value;
        if (!hex.startsWith('#')) hex = '#' + hex;
        if (/^#[0-9A-Fa-f]{6}$/.test(hex)) { state.color = hex; els.textColor.value = hex; emitStyleChange(); }
      });
      els.letterSpacing.addEventListener('input', function(e) {
        state.letterSpacing = parseFloat(e.target.value);
        document.getElementById('letterSpacingValue').textContent = state.letterSpacing + 'px';
        emitStyleChange();
      });
      els.lineHeight.addEventListener('input', function(e) {
        state.lineHeight = parseFloat(e.target.value);
        document.getElementById('lineHeightValue').textContent = state.lineHeight.toFixed(1);
        emitStyleChange();
      });

      // Size presets
      document.querySelectorAll('.size-preset').forEach(function(btn) {
        btn.addEventListener('click', function() {
          state.fontSize = parseInt(btn.dataset.size);
          els.fontSize.value = state.fontSize;
          document.getElementById('fontSizeValue').textContent = state.fontSize + 'px';
          emitStyleChange();
        });
      });

      // Alignment
      document.querySelectorAll('[data-align]').forEach(function(btn) {
        btn.addEventListener('click', function() { state.textAlign = btn.dataset.align; updateUI(); emitStyleChange(); });
      });

      // Transform
      document.querySelectorAll('[data-transform]').forEach(function(btn) {
        btn.addEventListener('click', function() { state.textTransform = btn.dataset.transform; updateUI(); emitStyleChange(); });
      });

      // Bold toggle
      document.getElementById('toggleBold').addEventListener('click', function() {
        state.fontWeight = state.fontWeight >= 700 ? 400 : 700;
        els.fontWeight.value = state.fontWeight;
        updateUI();
        emitStyleChange();
      });

      // Italic toggle
      document.getElementById('toggleItalic').addEventListener('click', function() {
        state.fontStyle = state.fontStyle === 'italic' ? 'normal' : 'italic';
        updateUI();
        emitStyleChange();
      });

      // Underline toggle
      document.getElementById('toggleUnderline').addEventListener('click', function() {
        if (state.textDecoration.includes('underline')) {
          state.textDecoration = state.textDecoration.replace('underline', '').trim() || 'none';
        } else {
          state.textDecoration = state.textDecoration === 'none' ? 'underline' : state.textDecoration + ' underline';
        }
        updateUI();
        emitStyleChange();
      });

      // Strikethrough toggle
      document.getElementById('toggleStrike').addEventListener('click', function() {
        if (state.textDecoration.includes('line-through')) {
          state.textDecoration = state.textDecoration.replace('line-through', '').trim() || 'none';
        } else {
          state.textDecoration = state.textDecoration === 'none' ? 'line-through' : state.textDecoration + ' line-through';
        }
        updateUI();
        emitStyleChange();
      });

      // Shadow controls
      els.shadowEnabled.addEventListener('click', function() {
        effectsUI.shadowEnabled = !effectsUI.shadowEnabled;
        updateUI();
        emitStyleChange();
      });
      els.shadowOffsetX.addEventListener('input', function(e) {
        effectsUI.shadowOffsetX = parseInt(e.target.value);
        document.getElementById('shadowXValue').textContent = effectsUI.shadowOffsetX + 'px';
        emitStyleChange();
      });
      els.shadowOffsetY.addEventListener('input', function(e) {
        effectsUI.shadowOffsetY = parseInt(e.target.value);
        document.getElementById('shadowYValue').textContent = effectsUI.shadowOffsetY + 'px';
        emitStyleChange();
      });
      els.shadowBlur.addEventListener('input', function(e) {
        effectsUI.shadowBlur = parseInt(e.target.value);
        document.getElementById('shadowBlurValue').textContent = effectsUI.shadowBlur + 'px';
        emitStyleChange();
      });
      els.shadowColor.addEventListener('input', function(e) { effectsUI.shadowColor = e.target.value; emitStyleChange(); });

      // Stroke controls
      els.strokeEnabled.addEventListener('click', function() {
        effectsUI.strokeEnabled = !effectsUI.strokeEnabled;
        updateUI();
        emitStyleChange();
      });
      els.strokeWidth.addEventListener('input', function(e) {
        effectsUI.strokeWidth = parseFloat(e.target.value);
        document.getElementById('strokeWidthValue').textContent = effectsUI.strokeWidth + 'px';
        emitStyleChange();
      });
      els.strokeColor.addEventListener('input', function(e) { effectsUI.strokeColor = e.target.value; emitStyleChange(); });

      // Background controls
      els.bgEnabled.addEventListener('click', function() {
        effectsUI.bgEnabled = !effectsUI.bgEnabled;
        updateUI();
        emitStyleChange();
      });
      els.bgColor.addEventListener('input', function(e) { effectsUI.bgColor = e.target.value; emitStyleChange(); });
      els.bgPadding.addEventListener('input', function(e) {
        effectsUI.bgPadding = parseInt(e.target.value);
        document.getElementById('bgPaddingValue').textContent = effectsUI.bgPadding + 'px';
        emitStyleChange();
      });

      // Presets
      document.querySelectorAll('.preset-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var preset = presets[btn.dataset.preset];
          if (preset) {
            Object.assign(state, preset);
            els.fontWeight.value = state.fontWeight;
            updateUI();
            emitStyleChange();
            API.log('Applied preset: ' + btn.dataset.preset);
          }
        });
      });

      // WidgetAPI Integration
      API.onMount(function(ctx) {
        if (ctx.state) {
          Object.assign(state, ctx.state);
          // Restore effects UI from state
          if (state.textShadow) {
            effectsUI.shadowEnabled = true;
            effectsUI.shadowOffsetX = state.textShadow.offsetX;
            effectsUI.shadowOffsetY = state.textShadow.offsetY;
            effectsUI.shadowBlur = state.textShadow.blur;
            effectsUI.shadowColor = state.textShadow.color;
          }
          if (state.textStroke) {
            effectsUI.strokeEnabled = true;
            effectsUI.strokeWidth = state.textStroke.width;
            effectsUI.strokeColor = state.textStroke.color;
          }
          if (state.backgroundColor) {
            effectsUI.bgEnabled = true;
            effectsUI.bgColor = state.backgroundColor;
            effectsUI.bgPadding = state.backgroundPadding || 8;
          }
        }
        updateUI();
        updateSelectionStatus();
        API.log('TextTool Pro v3 mounted');
      });

      API.onInput('text.load', function(value) {
        if (value && typeof value === 'object') {
          Object.entries(value).forEach(function(e) { if (e[0] in state) state[e[0]] = e[1]; });
          updateUI();
        }
      });

      API.onInput('style.apply', function(value) {
        if (value && typeof value === 'object') {
          Object.entries(value).forEach(function(e) { if (e[0] in state) state[e[0]] = e[1]; });
          updateUI();
          emitStyleChange();
        }
      });

      API.onInput('color.set', function(value) {
        if (value && typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value)) {
          state.color = value;
          updateUI();
          emitStyleChange();
        }
      });

      // Note: e is event.payload (the entity data), not the full event object
      API.on('entity:selected', function(e) {
        if (e && (e.entityType === 'text' || e.type === 'text')) {
          state.selectedId = e.id || e.widgetInstanceId;
          // Load styles from widget entities (styles object) or canvas entities (direct props)
          if (e.styles) {
            Object.entries(e.styles).forEach(function(entry) { if (entry[0] in state) state[entry[0]] = entry[1]; });
          }
          // Direct props from canvas entities
          if (e.content) state.content = e.content;
          if (e.fontSize) state.fontSize = e.fontSize;
          if (e.fontFamily) state.fontFamily = e.fontFamily;
          if (e.fontWeight) state.fontWeight = e.fontWeight;
          if (e.color) state.color = e.color;
          if (e.textAlign) state.textAlign = e.textAlign;
          // Sync effects
          if (e.textShadow) {
            effectsUI.shadowEnabled = true;
            Object.assign(effectsUI, {
              shadowOffsetX: e.textShadow.offsetX,
              shadowOffsetY: e.textShadow.offsetY,
              shadowBlur: e.textShadow.blur,
              shadowColor: e.textShadow.color,
            });
          } else {
            effectsUI.shadowEnabled = false;
          }
          if (e.textStroke) {
            effectsUI.strokeEnabled = true;
            effectsUI.strokeWidth = e.textStroke.width;
            effectsUI.strokeColor = e.textStroke.color;
          } else {
            effectsUI.strokeEnabled = false;
          }
          if (e.backgroundColor) {
            effectsUI.bgEnabled = true;
            effectsUI.bgColor = e.backgroundColor;
            effectsUI.bgPadding = e.backgroundPadding || 8;
          } else {
            effectsUI.bgEnabled = false;
          }
          updateUI();
          updateSelectionStatus();
        }
      });

      API.on('selection:cleared', function() { state.selectedId = null; updateSelectionStatus(); });
      API.on('widget:deselected', function() { state.selectedId = null; updateSelectionStatus(); });

      // Note: e is event.payload, not the full event
      API.on('brand:color-changed', function(e) {
        if (e && e.color) { state.color = e.color; updateUI(); emitStyleChange(); }
      });

      API.on('brand:font-changed', function(e) {
        if (e && e.fontFamily) { state.fontFamily = e.fontFamily; updateUI(); emitStyleChange(); }
      });

      API.onDestroy(function() { API.log('TextTool Pro v3 destroyed'); });

    })();
  </script>
</body>
</html>
`;

export const TextToolWidgetV2: BuiltinWidget = {
  manifest: TextToolWidgetV2Manifest,
  html: TextToolWidgetV2HTML,
};

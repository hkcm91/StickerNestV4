/**
 * StickerNest v2 - Image Tool Widget Pro (Industry Standard)
 *
 * Professional image tool with Figma/Canva/Adobe-level features:
 * - File/URL/drag upload with recent images
 * - Crop with aspect ratio presets
 * - Rotation and flip transforms
 * - Extended filters (brightness, contrast, saturation, hue, sepia, etc.)
 * - Filter presets (Vintage, B&W, High Contrast, Warm, Cool, etc.)
 * - Blend modes
 * - Mask shapes
 * - Replace image functionality
 */

import type { WidgetManifest } from '../../types/manifest';
import type { BuiltinWidget } from './index';

export const ImageToolWidgetV2Manifest: WidgetManifest = {
  id: 'stickernest.image-tool-v2',
  name: 'Image Tool Pro',
  version: '3.0.0',
  kind: '2d',
  entry: 'index.html',
  description: 'Industry-standard image tool with crop, filters, presets, transforms, and blend modes',
  author: 'StickerNest',
  tags: ['image', 'photo', 'design', 'tool', 'filter', 'mask', 'upload', 'crop', 'rotate', 'preset'],
  capabilities: {
    draggable: true,
    resizable: true,
    canEdit: ['image'],
    canCreate: ['image'],
    isDesignTool: true,
  },
  inputs: {
    'image.load': {
      type: 'string',
      description: 'Load image from URL or data URL',
    },
    'filter.apply': {
      type: 'object',
      description: 'Apply filter adjustments',
    },
    'entity:selected': {
      type: 'object',
      description: 'Entity selected on canvas',
    },
  },
  outputs: {
    'image.created': {
      type: 'object',
      description: 'Emitted when image is added to canvas',
    },
    'image.style-changed': {
      type: 'object',
      description: 'Emitted when image style changes',
    },
  },
  events: {
    emits: ['canvas:add-image', 'canvas:style-changed'],
    listens: ['widget:selected', 'widget:deselected', 'entity:selected', 'selection:cleared', 'asset:image-selected'],
  },
  io: {
    inputs: ['image.load', 'filter.apply'],
    outputs: ['image.created', 'image.style-changed'],
  },
  size: {
    width: 340,
    height: 800,
    minWidth: 300,
    minHeight: 700,
    maxWidth: 480,
  },
};

export const ImageToolWidgetV2HTML = `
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
      --sn-accent-gradient: linear-gradient(135deg, #ec4899, #8b5cf6);
      --sn-border-primary: rgba(139, 92, 246, 0.2);
      --sn-border-hover: rgba(139, 92, 246, 0.4);
      --sn-radius-sm: 4px;
      --sn-radius-md: 6px;
      --sn-radius-lg: 8px;
      --sn-transition: 0.15s ease;
      --sn-success: #22c55e;
      --sn-warning: #f59e0b;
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
      padding: 10px;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
      display: flex;
      gap: 8px;
    }

    .add-btn {
      flex: 1;
      padding: 10px 14px;
      background: var(--sn-accent-gradient);
      border: none;
      border-radius: var(--sn-radius-md);
      color: white;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: all var(--sn-transition);
      touch-action: manipulation;
    }

    .add-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(236, 72, 153, 0.3); }
    .add-btn:active { transform: scale(0.98); }
    .add-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
    .add-btn svg { width: 16px; height: 16px; }

    .replace-btn {
      padding: 10px 14px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      color: var(--sn-text-secondary);
      font-size: 11px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .replace-btn:hover { border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }
    .replace-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    /* Selection Status */
    .selection-status {
      padding: 6px 10px;
      background: var(--sn-bg-secondary);
      border-bottom: 1px solid var(--sn-border-primary);
      font-size: 10px;
      color: var(--sn-text-muted);
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .selection-status.has-selection { color: var(--sn-success); }
    .selection-status .dot { width: 5px; height: 5px; border-radius: 50%; background: var(--sn-text-muted); }
    .selection-status.has-selection .dot { background: var(--sn-success); }

    /* Preview Canvas */
    .preview-canvas {
      flex: 0 0 130px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
      position: relative;
      overflow: hidden;
    }

    .preview-canvas.empty {
      border: 2px dashed var(--sn-border-primary);
      margin: 8px;
      border-radius: 8px;
      cursor: pointer;
    }

    .preview-canvas.empty:hover { border-color: var(--sn-accent-primary); }
    .preview-canvas.empty::after {
      content: 'Click or drop image';
      position: absolute;
      color: var(--sn-text-secondary);
      font-size: 11px;
    }

    .preview-image {
      max-width: 110px;
      max-height: 110px;
      object-fit: contain;
      border-radius: var(--sn-radius-sm);
      transition: all var(--sn-transition);
    }

    /* Controls Panel */
    .controls-panel {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      background: var(--sn-bg-secondary);
      padding: 10px;
      -webkit-overflow-scrolling: touch;
    }

    .control-section {
      margin-bottom: 12px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--sn-border-primary);
    }

    .control-section:last-child { border-bottom: none; }

    .section-header {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sn-text-secondary);
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .section-header svg { width: 12px; height: 12px; opacity: 0.7; }

    /* Collapsible sections */
    .section-toggle {
      cursor: pointer;
      user-select: none;
    }

    .section-toggle::after {
      content: '';
      display: inline-block;
      width: 0;
      height: 0;
      border-left: 4px solid transparent;
      border-right: 4px solid transparent;
      border-top: 4px solid var(--sn-text-secondary);
      margin-left: auto;
      transition: transform var(--sn-transition);
    }

    .section-toggle.collapsed::after { transform: rotate(-90deg); }
    .section-content.collapsed { display: none; }

    .control-row { display: flex; gap: 6px; margin-bottom: 6px; }
    .control-group { flex: 1; min-width: 0; }
    .control-label { display: flex; justify-content: space-between; font-size: 10px; color: var(--sn-text-secondary); margin-bottom: 3px; }
    .control-value { color: var(--sn-accent-primary); font-weight: 600; font-size: 9px; font-family: monospace; }

    /* Buttons */
    .load-btn {
      width: 100%;
      padding: 8px;
      background: var(--sn-bg-primary);
      border: 2px dashed var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      color: var(--sn-text-secondary);
      font-size: 11px;
      cursor: pointer;
      margin-bottom: 8px;
      transition: all var(--sn-transition);
    }

    .load-btn:hover { border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }

    .url-input {
      width: 100%;
      padding: 7px 9px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
      margin-bottom: 8px;
    }

    .url-input:focus { outline: none; border-color: var(--sn-accent-primary); }

    /* Recent Images */
    .recent-images {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .recent-thumb {
      width: 36px;
      height: 36px;
      border-radius: var(--sn-radius-sm);
      border: 2px solid var(--sn-border-primary);
      cursor: pointer;
      object-fit: cover;
      transition: all var(--sn-transition);
    }

    .recent-thumb:hover { border-color: var(--sn-accent-primary); transform: scale(1.05); }

    /* Range Sliders */
    input[type="range"] {
      width: 100%;
      height: 5px;
      -webkit-appearance: none;
      background: var(--sn-bg-primary);
      border-radius: 3px;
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

    /* Transform Buttons */
    .transform-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }

    .transform-btn {
      padding: 8px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      font-size: 10px;
      cursor: pointer;
      transition: all var(--sn-transition);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
    }

    .transform-btn:hover { border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }
    .transform-btn.active { background: rgba(139, 92, 246, 0.15); border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }
    .transform-btn svg { width: 14px; height: 14px; }

    /* Crop Presets */
    .crop-presets {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 8px;
    }

    .crop-preset {
      padding: 5px 10px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      font-size: 10px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .crop-preset:hover { border-color: var(--sn-accent-primary); }
    .crop-preset.active { background: rgba(139, 92, 246, 0.15); border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }

    /* Filter Presets Grid */
    .preset-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }

    .preset-btn {
      aspect-ratio: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: var(--sn-bg-primary);
      border: 2px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      cursor: pointer;
      transition: all var(--sn-transition);
      padding: 4px;
      font-size: 8px;
      color: var(--sn-text-secondary);
      text-align: center;
    }

    .preset-btn:hover { border-color: var(--sn-border-hover); transform: scale(1.02); }
    .preset-btn.active { border-color: var(--sn-accent-primary); background: rgba(139, 92, 246, 0.1); }
    .preset-btn .preview { width: 24px; height: 24px; background: var(--sn-accent-primary); border-radius: 2px; margin-bottom: 2px; }

    /* Mask Grid */
    .mask-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
    }

    .mask-btn {
      aspect-ratio: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--sn-bg-primary);
      border: 2px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      cursor: pointer;
      transition: all var(--sn-transition);
      padding: 4px;
    }

    .mask-btn:hover { border-color: var(--sn-border-hover); transform: scale(1.05); }
    .mask-btn.active { border-color: var(--sn-accent-primary); background: rgba(139, 92, 246, 0.1); }
    .mask-btn .preview { width: 100%; height: 100%; background: var(--sn-accent-primary); }

    .mask-btn[data-mask="rect"] .preview { clip-path: inset(0); }
    .mask-btn[data-mask="rounded"] .preview { border-radius: 20%; }
    .mask-btn[data-mask="circle"] .preview { clip-path: circle(50% at 50% 50%); }
    .mask-btn[data-mask="triangle"] .preview { clip-path: polygon(50% 0%, 0% 100%, 100% 100%); }
    .mask-btn[data-mask="diamond"] .preview { clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%); }
    .mask-btn[data-mask="hexagon"] .preview { clip-path: polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%); }
    .mask-btn[data-mask="star"] .preview { clip-path: polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }
    .mask-btn[data-mask="heart"] .preview { clip-path: polygon(50% 15%, 30% 0%, 0% 15%, 0% 45%, 50% 100%, 100% 45%, 100% 15%, 70% 0%); }

    select {
      width: 100%;
      padding: 7px 9px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
      cursor: pointer;
    }

    select:focus { outline: none; border-color: var(--sn-accent-primary); }

    /* Number input */
    input[type="number"] {
      width: 100%;
      padding: 6px 8px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
      text-align: center;
    }

    input[type="number"]:focus { outline: none; border-color: var(--sn-accent-primary); }

    /* Shadow controls */
    .shadow-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      margin-bottom: 6px;
    }

    .color-input-wrapper {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    input[type="color"] {
      width: 28px;
      height: 28px;
      padding: 0;
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      cursor: pointer;
      background: transparent;
    }

    #fileInput { display: none; }
    #replaceFileInput { display: none; }

    ::-webkit-scrollbar { width: 5px; }
    ::-webkit-scrollbar-track { background: var(--sn-bg-primary); }
    ::-webkit-scrollbar-thumb { background: var(--sn-bg-tertiary); border-radius: 3px; }

    @media (pointer: coarse) {
      .mask-btn { min-height: 40px; }
      input[type="range"]::-webkit-slider-thumb { width: 18px; height: 18px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
  </style>
</head>
<body>
  <div class="header">
    <button class="add-btn" id="addImageBtn" disabled aria-label="Add image to canvas">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
      Add to Canvas
    </button>
    <button class="replace-btn" id="replaceBtn" disabled>Replace</button>
  </div>

  <div class="selection-status" id="selectionStatus" role="status">
    <span class="dot"></span>
    <span id="statusText">No image selected</span>
  </div>

  <div class="preview-canvas empty" id="previewCanvas">
    <img class="preview-image" id="previewImage" src="" alt="Preview" style="display: none;">
  </div>

  <div class="controls-panel">
    <!-- Upload Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="upload">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg>
        Upload
      </div>
      <div class="section-content" id="uploadContent">
        <button class="load-btn" id="loadImageBtn">Click to browse or drop image</button>
        <input type="text" class="url-input" id="imageUrl" placeholder="Or paste image URL...">
        <input type="file" id="fileInput" accept="image/*">
        <input type="file" id="replaceFileInput" accept="image/*">
        <div class="section-header" style="margin-top: 8px; font-size: 8px;">Recent Images</div>
        <div class="recent-images" id="recentImages"></div>
      </div>
    </div>

    <!-- Transform Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="transform">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg>
        Transform
      </div>
      <div class="section-content" id="transformContent">
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Rotation</span><span class="control-value" id="rotationValue">0 deg</span></div>
            <input type="range" id="imageRotation" min="0" max="360" value="0">
          </div>
        </div>
        <div class="transform-grid">
          <button class="transform-btn" id="rotate90CW" title="Rotate 90 CW">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.55 5.55L11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10l4.55-4.45zM19.93 11c-.17-1.39-.72-2.73-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47h2.02zM13 17.9v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.44-1.44c-.75.54-1.59.89-2.46 1.03zm3.89-2.42l1.42 1.41c.9-1.16 1.45-2.5 1.62-3.89h-2.02c-.14.87-.48 1.72-1.02 2.48z"/></svg>
            90 CW
          </button>
          <button class="transform-btn" id="rotate90CCW" title="Rotate 90 CCW">
            <svg viewBox="0 0 24 24" fill="currentColor" style="transform: scaleX(-1);"><path d="M15.55 5.55L11 1v3.07C7.06 4.56 4 7.92 4 12s3.05 7.44 7 7.93v-2.02c-2.84-.48-5-2.94-5-5.91s2.16-5.43 5-5.91V10l4.55-4.45zM19.93 11c-.17-1.39-.72-2.73-1.62-3.89l-1.42 1.42c.54.75.88 1.6 1.02 2.47h2.02zM13 17.9v2.02c1.39-.17 2.74-.71 3.9-1.61l-1.44-1.44c-.75.54-1.59.89-2.46 1.03zm3.89-2.42l1.42 1.41c.9-1.16 1.45-2.5 1.62-3.89h-2.02c-.14.87-.48 1.72-1.02 2.48z"/></svg>
            90 CCW
          </button>
          <button class="transform-btn" id="flipX" title="Flip Horizontal">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 21h2v-2h-2v2zm4-12h2V7h-2v2zM3 5v14c0 1.1.9 2 2 2h4v-2H5V5h4V3H5c-1.1 0-2 .9-2 2zm16-2v2h2c0-1.1-.9-2-2-2zm-8 20h2V1h-2v22zm8-6h2v-2h-2v2zM15 5h2V3h-2v2zm4 8h2v-2h-2v2zm0 8c1.1 0 2-.9 2-2h-2v2z"/></svg>
            Flip H
          </button>
          <button class="transform-btn" id="flipY" title="Flip Vertical">
            <svg viewBox="0 0 24 24" fill="currentColor" style="transform: rotate(90deg);"><path d="M15 21h2v-2h-2v2zm4-12h2V7h-2v2zM3 5v14c0 1.1.9 2 2 2h4v-2H5V5h4V3H5c-1.1 0-2 .9-2 2zm16-2v2h2c0-1.1-.9-2-2-2zm-8 20h2V1h-2v22zm8-6h2v-2h-2v2zM15 5h2V3h-2v2zm4 8h2v-2h-2v2zm0 8c1.1 0 2-.9 2-2h-2v2z"/></svg>
            Flip V
          </button>
        </div>
      </div>
    </div>

    <!-- Crop Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="crop">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 15h2V7c0-1.1-.9-2-2-2H9v2h8v8zM7 17V1H5v4H1v2h4v10c0 1.1.9 2 2 2h10v4h2v-4h4v-2H7z"/></svg>
        Crop
      </div>
      <div class="section-content" id="cropContent">
        <div class="crop-presets">
          <button class="crop-preset active" data-ratio="free">Free</button>
          <button class="crop-preset" data-ratio="1:1">1:1</button>
          <button class="crop-preset" data-ratio="4:3">4:3</button>
          <button class="crop-preset" data-ratio="16:9">16:9</button>
          <button class="crop-preset" data-ratio="3:2">3:2</button>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>X</span><span class="control-value" id="cropXValue">0%</span></div>
            <input type="range" id="cropX" min="0" max="100" value="0">
          </div>
          <div class="control-group">
            <div class="control-label"><span>Y</span><span class="control-value" id="cropYValue">0%</span></div>
            <input type="range" id="cropY" min="0" max="100" value="0">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Width</span><span class="control-value" id="cropWidthValue">100%</span></div>
            <input type="range" id="cropWidth" min="10" max="100" value="100">
          </div>
          <div class="control-group">
            <div class="control-label"><span>Height</span><span class="control-value" id="cropHeightValue">100%</span></div>
            <input type="range" id="cropHeight" min="10" max="100" value="100">
          </div>
        </div>
        <div class="control-row">
          <button class="transform-btn" id="applyCrop" style="flex: 1;">Apply Crop</button>
          <button class="transform-btn" id="resetCrop" style="flex: 1;">Reset</button>
        </div>
      </div>
    </div>

    <!-- Filter Presets Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="presets">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14zm-7-2h2v-4h4v-2h-4V7h-2v4H8v2h4z"/></svg>
        Filter Presets
      </div>
      <div class="section-content" id="presetsContent">
        <div class="preset-grid">
          <button class="preset-btn active" data-preset="none" title="None"><div class="preview"></div>None</button>
          <button class="preset-btn" data-preset="vintage" title="Vintage"><div class="preview" style="filter: sepia(60%) saturate(80%);"></div>Vintage</button>
          <button class="preset-btn" data-preset="bw" title="B&W"><div class="preview" style="filter: grayscale(100%);"></div>B&W</button>
          <button class="preset-btn" data-preset="contrast" title="High Contrast"><div class="preview" style="filter: contrast(140%);"></div>Contrast</button>
          <button class="preset-btn" data-preset="warm" title="Warm"><div class="preview" style="filter: hue-rotate(-15deg) saturate(120%);"></div>Warm</button>
          <button class="preset-btn" data-preset="cool" title="Cool"><div class="preview" style="filter: hue-rotate(15deg) saturate(90%);"></div>Cool</button>
          <button class="preset-btn" data-preset="dramatic" title="Dramatic"><div class="preview" style="filter: contrast(130%) saturate(85%);"></div>Dramatic</button>
          <button class="preset-btn" data-preset="fade" title="Fade"><div class="preview" style="filter: contrast(85%) brightness(110%);"></div>Fade</button>
        </div>
      </div>
    </div>

    <!-- Adjustments Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="adjustments">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"/></svg>
        Adjustments
      </div>
      <div class="section-content" id="adjustmentsContent">
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Opacity</span><span class="control-value" id="opacityValue">100%</span></div>
            <input type="range" id="opacity" min="0" max="100" value="100">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Brightness</span><span class="control-value" id="brightnessValue">100%</span></div>
            <input type="range" id="brightness" min="0" max="200" value="100">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Contrast</span><span class="control-value" id="contrastValue">100%</span></div>
            <input type="range" id="contrast" min="0" max="200" value="100">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Saturation</span><span class="control-value" id="saturationValue">100%</span></div>
            <input type="range" id="saturation" min="0" max="200" value="100">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Hue</span><span class="control-value" id="hueValue">0 deg</span></div>
            <input type="range" id="hue" min="-180" max="180" value="0">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Blur</span><span class="control-value" id="blurValue">0px</span></div>
            <input type="range" id="blur" min="0" max="20" value="0">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Grayscale</span><span class="control-value" id="grayscaleValue">0%</span></div>
            <input type="range" id="grayscale" min="0" max="100" value="0">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Sepia</span><span class="control-value" id="sepiaValue">0%</span></div>
            <input type="range" id="sepia" min="0" max="100" value="0">
          </div>
        </div>
        <div class="control-row">
          <div class="control-group">
            <div class="control-label"><span>Invert</span><span class="control-value" id="invertValue">0%</span></div>
            <input type="range" id="invert" min="0" max="100" value="0">
          </div>
        </div>
      </div>
    </div>

    <!-- Drop Shadow Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="shadow">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 8.69V4h-4.69L12 .69 8.69 4H4v4.69L.69 12 4 15.31V20h4.69L12 23.31 15.31 20H20v-4.69L23.31 12 20 8.69zM12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6zm0-10c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4z"/></svg>
        Drop Shadow
      </div>
      <div class="section-content" id="shadowContent">
        <div class="shadow-row">
          <div class="control-group">
            <div class="control-label"><span>Offset X</span><span class="control-value" id="shadowXValue">0px</span></div>
            <input type="range" id="shadowX" min="-50" max="50" value="0">
          </div>
          <div class="control-group">
            <div class="control-label"><span>Offset Y</span><span class="control-value" id="shadowYValue">0px</span></div>
            <input type="range" id="shadowY" min="-50" max="50" value="0">
          </div>
        </div>
        <div class="shadow-row">
          <div class="control-group">
            <div class="control-label"><span>Blur</span><span class="control-value" id="shadowBlurValue">0px</span></div>
            <input type="range" id="shadowBlur" min="0" max="50" value="0">
          </div>
          <div class="control-group">
            <div class="control-label"><span>Color</span></div>
            <div class="color-input-wrapper">
              <input type="color" id="shadowColor" value="#000000">
              <span style="font-size: 10px; color: var(--sn-text-muted);" id="shadowColorValue">#000000</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Blend Mode Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="blend">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 22C6.49 22 2 17.51 2 12S6.49 2 12 2s10 4.04 10 9c0 3.31-2.69 6-6 6h-1.77c-.28 0-.5.22-.5.5 0 .12.05.23.13.33.41.47.64 1.06.64 1.67A2.5 2.5 0 0 1 12 22zm0-18c-4.41 0-8 3.59-8 8s3.59 8 8 8c.28 0 .5-.22.5-.5 0-.16-.08-.28-.14-.35-.41-.46-.63-1.05-.63-1.65a2.5 2.5 0 0 1 2.5-2.5H16c2.21 0 4-1.79 4-4 0-3.86-3.59-7-8-7z"/></svg>
        Blend Mode
      </div>
      <div class="section-content" id="blendContent">
        <select id="blendMode">
          <option value="normal">Normal</option>
          <option value="multiply">Multiply</option>
          <option value="screen">Screen</option>
          <option value="overlay">Overlay</option>
          <option value="darken">Darken</option>
          <option value="lighten">Lighten</option>
          <option value="color-dodge">Color Dodge</option>
          <option value="color-burn">Color Burn</option>
          <option value="hard-light">Hard Light</option>
          <option value="soft-light">Soft Light</option>
          <option value="difference">Difference</option>
          <option value="exclusion">Exclusion</option>
        </select>
      </div>
    </div>

    <!-- Mask Shape Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="mask">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8z"/></svg>
        Mask Shape
      </div>
      <div class="section-content" id="maskContent">
        <div class="mask-grid">
          <button class="mask-btn active" data-mask="rect" title="Rectangle"><div class="preview"></div></button>
          <button class="mask-btn" data-mask="rounded" title="Rounded"><div class="preview"></div></button>
          <button class="mask-btn" data-mask="circle" title="Circle"><div class="preview"></div></button>
          <button class="mask-btn" data-mask="triangle" title="Triangle"><div class="preview"></div></button>
          <button class="mask-btn" data-mask="diamond" title="Diamond"><div class="preview"></div></button>
          <button class="mask-btn" data-mask="hexagon" title="Hexagon"><div class="preview"></div></button>
          <button class="mask-btn" data-mask="star" title="Star"><div class="preview"></div></button>
          <button class="mask-btn" data-mask="heart" title="Heart"><div class="preview"></div></button>
        </div>
      </div>
    </div>

    <!-- Object Fit Section -->
    <div class="control-section">
      <div class="section-header section-toggle" data-section="fit">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 3H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H3V5h18v14zM5 15h14v3H5z"/></svg>
        Object Fit
      </div>
      <div class="section-content" id="fitContent">
        <select id="objectFit">
          <option value="contain">Contain</option>
          <option value="cover" selected>Cover</option>
          <option value="fill">Fill</option>
          <option value="none">None</option>
          <option value="scale-down">Scale Down</option>
        </select>
        <div class="control-row" style="margin-top: 8px;">
          <div class="control-group">
            <div class="control-label"><span>Border Radius</span><span class="control-value" id="borderRadiusValue">0px</span></div>
            <input type="range" id="borderRadius" min="0" max="100" value="0">
          </div>
        </div>
      </div>
    </div>
  </div>

  <script>
    (function() {
      var API = window.WidgetAPI;
      var RECENT_IMAGES_KEY = 'stickernest-recent-images';
      var MAX_RECENT_IMAGES = 10;

      // Filter presets definitions
      var FILTER_PRESETS = {
        none: { brightness: 100, contrast: 100, saturation: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0 },
        vintage: { brightness: 100, contrast: 95, saturation: 80, hue: 0, blur: 0, grayscale: 0, sepia: 60, invert: 0 },
        bw: { brightness: 100, contrast: 100, saturation: 100, hue: 0, blur: 0, grayscale: 100, sepia: 0, invert: 0 },
        contrast: { brightness: 100, contrast: 140, saturation: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0 },
        warm: { brightness: 100, contrast: 100, saturation: 120, hue: -15, blur: 0, grayscale: 0, sepia: 0, invert: 0 },
        cool: { brightness: 100, contrast: 100, saturation: 90, hue: 15, blur: 0, grayscale: 0, sepia: 0, invert: 0 },
        dramatic: { brightness: 100, contrast: 130, saturation: 85, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0 },
        fade: { brightness: 110, contrast: 85, saturation: 100, hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0 }
      };

      // State
      var state = {
        src: null,
        naturalWidth: 0,
        naturalHeight: 0,
        mask: 'rect',
        objectFit: 'cover',
        opacity: 100,
        borderRadius: 0,
        imageRotation: 0,
        flipX: false,
        flipY: false,
        blendMode: 'normal',
        crop: { enabled: false, x: 0, y: 0, width: 100, height: 100 },
        cropRatio: 'free',
        filters: {
          brightness: 100,
          contrast: 100,
          saturation: 100,
          hue: 0,
          blur: 0,
          grayscale: 0,
          sepia: 0,
          invert: 0,
          opacity: 100
        },
        dropShadow: { offsetX: 0, offsetY: 0, blur: 0, color: '#000000' },
        selectedId: null,
        activePreset: 'none'
      };

      // DOM elements
      var previewCanvas = document.getElementById('previewCanvas');
      var previewImage = document.getElementById('previewImage');
      var fileInput = document.getElementById('fileInput');
      var replaceFileInput = document.getElementById('replaceFileInput');
      var addBtn = document.getElementById('addImageBtn');
      var replaceBtn = document.getElementById('replaceBtn');

      // Recent Images Management
      function getRecentImages() {
        try {
          var stored = localStorage.getItem(RECENT_IMAGES_KEY);
          return stored ? JSON.parse(stored) : [];
        } catch (e) { return []; }
      }

      function addToRecentImages(src) {
        if (!src || src.length > 500000) return; // Skip very large data URLs
        var recent = getRecentImages();
        recent = recent.filter(function(img) { return img !== src; });
        recent.unshift(src);
        if (recent.length > MAX_RECENT_IMAGES) recent = recent.slice(0, MAX_RECENT_IMAGES);
        try { localStorage.setItem(RECENT_IMAGES_KEY, JSON.stringify(recent)); } catch (e) {}
        renderRecentImages();
      }

      function renderRecentImages() {
        var container = document.getElementById('recentImages');
        var recent = getRecentImages();
        container.innerHTML = '';
        recent.forEach(function(src) {
          var img = document.createElement('img');
          img.className = 'recent-thumb';
          img.src = src;
          img.onclick = function() { loadImage(src); };
          container.appendChild(img);
        });
      }

      function loadImage(src) {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function() {
          state.src = src;
          state.naturalWidth = img.width;
          state.naturalHeight = img.height;
          previewImage.src = src;
          previewImage.style.display = 'block';
          previewCanvas.classList.remove('empty');
          addBtn.disabled = false;
          replaceBtn.disabled = false;
          addToRecentImages(src);
          updatePreview();
          emitStyleChange();
          API.log('Image loaded: ' + img.width + 'x' + img.height);
        };
        img.onerror = function() { API.log('Failed to load image'); };
        img.src = src;
      }

      function buildFilterString() {
        var parts = [];
        var f = state.filters;
        if (f.brightness !== 100) parts.push('brightness(' + f.brightness + '%)');
        if (f.contrast !== 100) parts.push('contrast(' + f.contrast + '%)');
        if (f.saturation !== 100) parts.push('saturate(' + f.saturation + '%)');
        if (f.hue !== 0) parts.push('hue-rotate(' + f.hue + 'deg)');
        if (f.blur > 0) parts.push('blur(' + f.blur + 'px)');
        if (f.grayscale > 0) parts.push('grayscale(' + f.grayscale + '%)');
        if (f.sepia > 0) parts.push('sepia(' + f.sepia + '%)');
        if (f.invert > 0) parts.push('invert(' + f.invert + '%)');
        var ds = state.dropShadow;
        if (ds.blur > 0 || ds.offsetX !== 0 || ds.offsetY !== 0) {
          parts.push('drop-shadow(' + ds.offsetX + 'px ' + ds.offsetY + 'px ' + ds.blur + 'px ' + ds.color + ')');
        }
        return parts.length > 0 ? parts.join(' ') : 'none';
      }

      function buildTransformString() {
        var parts = [];
        if (state.imageRotation !== 0) parts.push('rotate(' + state.imageRotation + 'deg)');
        if (state.flipX) parts.push('scaleX(-1)');
        if (state.flipY) parts.push('scaleY(-1)');
        return parts.length > 0 ? parts.join(' ') : 'none';
      }

      function updatePreview() {
        if (!state.src) return;
        var clipPaths = {
          rect: 'none', rounded: 'none',
          circle: 'circle(50% at 50% 50%)',
          triangle: 'polygon(50% 0%, 0% 100%, 100% 100%)',
          diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
          hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
          star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
          heart: 'polygon(50% 15%, 30% 0%, 0% 15%, 0% 45%, 50% 100%, 100% 45%, 100% 15%, 70% 0%)'
        };
        previewImage.style.clipPath = clipPaths[state.mask] || 'none';
        previewImage.style.borderRadius = ['rounded', 'rect'].includes(state.mask) ? state.borderRadius + 'px' : '0';
        previewImage.style.opacity = state.opacity / 100;
        previewImage.style.objectFit = state.objectFit;
        previewImage.style.filter = buildFilterString();
        previewImage.style.transform = buildTransformString();
        previewImage.style.mixBlendMode = state.blendMode;
      }

      function updateUI() {
        // Masks
        document.querySelectorAll('.mask-btn').forEach(function(b) { b.classList.remove('active'); });
        var maskBtn = document.querySelector('[data-mask="' + state.mask + '"]');
        if (maskBtn) maskBtn.classList.add('active');

        // Presets
        document.querySelectorAll('.preset-btn').forEach(function(b) { b.classList.remove('active'); });
        var presetBtn = document.querySelector('[data-preset="' + state.activePreset + '"]');
        if (presetBtn) presetBtn.classList.add('active');

        // Flip buttons
        document.getElementById('flipX').classList.toggle('active', state.flipX);
        document.getElementById('flipY').classList.toggle('active', state.flipY);

        // Crop presets
        document.querySelectorAll('.crop-preset').forEach(function(b) { b.classList.remove('active'); });
        var cropBtn = document.querySelector('[data-ratio="' + state.cropRatio + '"]');
        if (cropBtn) cropBtn.classList.add('active');

        // Selects
        document.getElementById('objectFit').value = state.objectFit;
        document.getElementById('blendMode').value = state.blendMode;

        // Sliders and values
        var updates = {
          opacity: { val: state.opacity, suffix: '%' },
          borderRadius: { val: state.borderRadius, suffix: 'px' },
          imageRotation: { val: state.imageRotation, suffix: ' deg', id: 'rotation' },
          brightness: { val: state.filters.brightness, suffix: '%' },
          contrast: { val: state.filters.contrast, suffix: '%' },
          saturation: { val: state.filters.saturation, suffix: '%' },
          hue: { val: state.filters.hue, suffix: ' deg' },
          blur: { val: state.filters.blur, suffix: 'px' },
          grayscale: { val: state.filters.grayscale, suffix: '%' },
          sepia: { val: state.filters.sepia, suffix: '%' },
          invert: { val: state.filters.invert, suffix: '%' },
          cropX: { val: state.crop.x, suffix: '%' },
          cropY: { val: state.crop.y, suffix: '%' },
          cropWidth: { val: state.crop.width, suffix: '%' },
          cropHeight: { val: state.crop.height, suffix: '%' },
          shadowX: { val: state.dropShadow.offsetX, suffix: 'px' },
          shadowY: { val: state.dropShadow.offsetY, suffix: 'px' },
          shadowBlur: { val: state.dropShadow.blur, suffix: 'px' }
        };

        for (var key in updates) {
          var el = document.getElementById(key);
          if (el) el.value = updates[key].val;
          var valId = (updates[key].id || key) + 'Value';
          var valEl = document.getElementById(valId);
          if (valEl) valEl.textContent = updates[key].val + updates[key].suffix;
        }

        // Shadow color
        document.getElementById('shadowColor').value = state.dropShadow.color;
        document.getElementById('shadowColorValue').textContent = state.dropShadow.color;

        updatePreview();
      }

      function updateSelectionStatus() {
        var status = document.getElementById('selectionStatus');
        var text = document.getElementById('statusText');
        if (state.selectedId) {
          status.classList.add('has-selection');
          text.textContent = 'Editing: ' + state.selectedId.slice(0, 12) + '...';
        } else {
          status.classList.remove('has-selection');
          text.textContent = 'No image selected';
        }
      }

      function getStyleData() {
        return {
          src: state.src,
          naturalWidth: state.naturalWidth,
          naturalHeight: state.naturalHeight,
          mask: state.mask,
          objectFit: state.objectFit,
          opacity: state.opacity,
          borderRadius: state.borderRadius,
          imageRotation: state.imageRotation,
          flipX: state.flipX,
          flipY: state.flipY,
          blendMode: state.blendMode,
          crop: state.crop.enabled ? {
            enabled: true,
            x: state.crop.x / 100,
            y: state.crop.y / 100,
            width: state.crop.width / 100,
            height: state.crop.height / 100
          } : undefined,
          filters: {
            brightness: state.filters.brightness,
            contrast: state.filters.contrast,
            saturation: state.filters.saturation,
            hue: state.filters.hue,
            blur: state.filters.blur,
            grayscale: state.filters.grayscale,
            sepia: state.filters.sepia,
            invert: state.filters.invert,
            opacity: state.filters.opacity,
            dropShadow: (state.dropShadow.blur > 0 || state.dropShadow.offsetX !== 0 || state.dropShadow.offsetY !== 0)
              ? state.dropShadow : undefined
          }
        };
      }

      function emitStyleChange() {
        var styleData = getStyleData();
        API.emit('canvas:style-changed', { targetType: 'image', targetId: state.selectedId, styles: styleData });
        API.emitOutput('image.style-changed', styleData);
        API.setState(state);
      }

      // Section toggle
      document.querySelectorAll('.section-toggle').forEach(function(header) {
        header.addEventListener('click', function() {
          var section = header.dataset.section;
          var content = document.getElementById(section + 'Content');
          header.classList.toggle('collapsed');
          content.classList.toggle('collapsed');
        });
      });

      // Add/Replace buttons
      addBtn.addEventListener('click', function() {
        if (!state.src) return;
        var styleData = getStyleData();
        API.emit('canvas:add-image', styleData);
        API.emitOutput('image.created', styleData);
        API.log('Added image to canvas');
      });

      replaceBtn.addEventListener('click', function() {
        replaceFileInput.click();
      });

      replaceFileInput.addEventListener('change', function(e) {
        var file = e.target.files[0];
        if (file) {
          var reader = new FileReader();
          reader.onload = function(ev) {
            // Keep settings, just swap image
            var img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = function() {
              state.src = ev.target.result;
              state.naturalWidth = img.width;
              state.naturalHeight = img.height;
              previewImage.src = ev.target.result;
              addToRecentImages(ev.target.result);
              updatePreview();
              emitStyleChange();
              API.log('Replaced image');
            };
            img.src = ev.target.result;
          };
          reader.readAsDataURL(file);
        }
        replaceFileInput.value = '';
      });

      // Load image buttons
      document.getElementById('loadImageBtn').addEventListener('click', function() { fileInput.click(); });
      previewCanvas.addEventListener('click', function() {
        if (previewCanvas.classList.contains('empty')) fileInput.click();
      });

      fileInput.addEventListener('change', function(e) {
        var file = e.target.files[0];
        if (file) {
          var reader = new FileReader();
          reader.onload = function(ev) { loadImage(ev.target.result); };
          reader.readAsDataURL(file);
        }
        fileInput.value = '';
      });

      document.getElementById('imageUrl').addEventListener('change', function(e) {
        if (e.target.value) loadImage(e.target.value);
      });

      // Drag and drop
      previewCanvas.addEventListener('dragover', function(e) {
        e.preventDefault();
        previewCanvas.style.borderColor = 'var(--sn-accent-primary)';
      });

      previewCanvas.addEventListener('dragleave', function() {
        previewCanvas.style.borderColor = '';
      });

      previewCanvas.addEventListener('drop', function(e) {
        e.preventDefault();
        previewCanvas.style.borderColor = '';
        var file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
          var reader = new FileReader();
          reader.onload = function(ev) { loadImage(ev.target.result); };
          reader.readAsDataURL(file);
        }
      });

      // Transform controls
      document.getElementById('rotate90CW').addEventListener('click', function() {
        state.imageRotation = (state.imageRotation + 90) % 360;
        updateUI();
        emitStyleChange();
      });

      document.getElementById('rotate90CCW').addEventListener('click', function() {
        state.imageRotation = (state.imageRotation - 90 + 360) % 360;
        updateUI();
        emitStyleChange();
      });

      document.getElementById('flipX').addEventListener('click', function() {
        state.flipX = !state.flipX;
        updateUI();
        emitStyleChange();
      });

      document.getElementById('flipY').addEventListener('click', function() {
        state.flipY = !state.flipY;
        updateUI();
        emitStyleChange();
      });

      // Crop presets
      document.querySelectorAll('.crop-preset').forEach(function(btn) {
        btn.addEventListener('click', function() {
          state.cropRatio = btn.dataset.ratio;
          updateUI();
        });
      });

      document.getElementById('applyCrop').addEventListener('click', function() {
        state.crop.enabled = true;
        emitStyleChange();
        API.log('Crop applied');
      });

      document.getElementById('resetCrop').addEventListener('click', function() {
        state.crop = { enabled: false, x: 0, y: 0, width: 100, height: 100 };
        updateUI();
        emitStyleChange();
      });

      // Filter presets
      document.querySelectorAll('.preset-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          var preset = btn.dataset.preset;
          state.activePreset = preset;
          var presetValues = FILTER_PRESETS[preset] || FILTER_PRESETS.none;
          Object.assign(state.filters, presetValues);
          updateUI();
          emitStyleChange();
        });
      });

      // Mask buttons
      document.querySelectorAll('.mask-btn').forEach(function(btn) {
        btn.addEventListener('click', function() {
          state.mask = btn.dataset.mask;
          updateUI();
          emitStyleChange();
        });
      });

      // Select controls
      document.getElementById('objectFit').addEventListener('change', function(e) {
        state.objectFit = e.target.value;
        updateUI();
        emitStyleChange();
      });

      document.getElementById('blendMode').addEventListener('change', function(e) {
        state.blendMode = e.target.value;
        updateUI();
        emitStyleChange();
      });

      // Range sliders - basic properties
      ['opacity', 'borderRadius', 'imageRotation'].forEach(function(id) {
        document.getElementById(id).addEventListener('input', function(e) {
          var val = parseInt(e.target.value);
          state[id] = val;
          var suffix = id === 'imageRotation' ? ' deg' : (id === 'borderRadius' ? 'px' : '%');
          var valId = (id === 'imageRotation' ? 'rotation' : id) + 'Value';
          document.getElementById(valId).textContent = val + suffix;
          updatePreview();
          emitStyleChange();
        });
      });

      // Range sliders - filters
      ['brightness', 'contrast', 'saturation', 'hue', 'blur', 'grayscale', 'sepia', 'invert'].forEach(function(id) {
        document.getElementById(id).addEventListener('input', function(e) {
          var val = parseInt(e.target.value);
          state.filters[id] = val;
          state.activePreset = 'none'; // Reset preset indicator when manually adjusting
          var suffix = (id === 'hue') ? ' deg' : (id === 'blur' ? 'px' : '%');
          document.getElementById(id + 'Value').textContent = val + suffix;
          updatePreview();
          emitStyleChange();
        });
      });

      // Range sliders - crop
      ['cropX', 'cropY', 'cropWidth', 'cropHeight'].forEach(function(id) {
        document.getElementById(id).addEventListener('input', function(e) {
          var val = parseInt(e.target.value);
          var key = id.replace('crop', '').toLowerCase();
          state.crop[key] = val;
          document.getElementById(id + 'Value').textContent = val + '%';
          updatePreview();
        });
      });

      // Range sliders - shadow
      ['shadowX', 'shadowY', 'shadowBlur'].forEach(function(id) {
        document.getElementById(id).addEventListener('input', function(e) {
          var val = parseInt(e.target.value);
          var key = id === 'shadowX' ? 'offsetX' : (id === 'shadowY' ? 'offsetY' : 'blur');
          state.dropShadow[key] = val;
          document.getElementById(id + 'Value').textContent = val + 'px';
          updatePreview();
          emitStyleChange();
        });
      });

      document.getElementById('shadowColor').addEventListener('input', function(e) {
        state.dropShadow.color = e.target.value;
        document.getElementById('shadowColorValue').textContent = e.target.value;
        updatePreview();
        emitStyleChange();
      });

      // WidgetAPI Integration
      API.onMount(function(context) {
        if (context.state) {
          // Merge saved state
          if (context.state.src) state.src = context.state.src;
          if (context.state.naturalWidth) state.naturalWidth = context.state.naturalWidth;
          if (context.state.naturalHeight) state.naturalHeight = context.state.naturalHeight;
          if (context.state.mask) state.mask = context.state.mask;
          if (context.state.objectFit) state.objectFit = context.state.objectFit;
          if (context.state.opacity !== undefined) state.opacity = context.state.opacity;
          if (context.state.borderRadius !== undefined) state.borderRadius = context.state.borderRadius;
          if (context.state.imageRotation !== undefined) state.imageRotation = context.state.imageRotation;
          if (context.state.flipX !== undefined) state.flipX = context.state.flipX;
          if (context.state.flipY !== undefined) state.flipY = context.state.flipY;
          if (context.state.blendMode) state.blendMode = context.state.blendMode;
          if (context.state.crop) state.crop = context.state.crop;
          if (context.state.filters) Object.assign(state.filters, context.state.filters);
          if (context.state.dropShadow) Object.assign(state.dropShadow, context.state.dropShadow);
          if (context.state.activePreset) state.activePreset = context.state.activePreset;
        }
        if (state.src) {
          previewImage.src = state.src;
          previewImage.style.display = 'block';
          previewCanvas.classList.remove('empty');
          addBtn.disabled = false;
          replaceBtn.disabled = false;
        }
        renderRecentImages();
        updateUI();
        updateSelectionStatus();
        API.log('ImageTool Pro v3 mounted');
      });

      API.onInput('image.load', function(value) {
        if (value && typeof value === 'string') loadImage(value);
      });

      API.onInput('filter.apply', function(value) {
        if (value && typeof value === 'object') {
          Object.assign(state.filters, value);
          state.activePreset = 'none';
          updateUI();
          emitStyleChange();
        }
      });

      // Note: e is event.payload, not the full event
      API.on('entity:selected', function(e) {
        if (e && (e.type === 'image' || e.entityType === 'image')) {
          state.selectedId = e.id || e.widgetInstanceId;
          if (e.src) loadImage(e.src);
          // Support both styles object and direct props
          var s = e.styles || e;
          if (s.mask) state.mask = s.mask;
          if (s.objectFit) state.objectFit = s.objectFit;
          if (s.opacity !== undefined) state.opacity = s.opacity;
          if (s.borderRadius !== undefined) state.borderRadius = s.borderRadius;
          if (s.imageRotation !== undefined) state.imageRotation = s.imageRotation;
          if (s.flipX !== undefined) state.flipX = s.flipX;
          if (s.flipY !== undefined) state.flipY = s.flipY;
          if (s.blendMode) state.blendMode = s.blendMode;
          if (s.crop) {
            state.crop = {
              enabled: s.crop.enabled,
              x: (s.crop.x || 0) * 100,
              y: (s.crop.y || 0) * 100,
              width: (s.crop.width || 1) * 100,
              height: (s.crop.height || 1) * 100
            };
          }
          if (s.filters) Object.assign(state.filters, s.filters);
          updateUI();
          updateSelectionStatus();
        }
      });

      API.on('selection:cleared', function() {
        state.selectedId = null;
        updateSelectionStatus();
      });

      // Note: e is event.payload, not the full event
      API.on('asset:image-selected', function(e) {
        if (e && e.url) loadImage(e.url);
      });

      API.onDestroy(function() {
        API.log('ImageTool Pro v3 destroyed');
      });

    })();
  </script>
</body>
</html>
`;

export const ImageToolWidgetV2: BuiltinWidget = {
  manifest: ImageToolWidgetV2Manifest,
  html: ImageToolWidgetV2HTML,
};

/**
 * StickerNest v2 - AI Image Studio Pro Widget
 *
 * Premium AI image generation widget with multi-provider support:
 * - OpenAI/DALL-E (DALL-E 3, DALL-E 2)
 * - Replicate (Flux Schnell, Flux Dev, SDXL, SDXL Lightning)
 * - Claude/Anthropic (Prompt enhancement)
 *
 * Features:
 * - Secure API key storage with AES-GCM encryption
 * - Style presets (Photography, Illustration, 3D, Anime, etc.)
 * - Advanced parameters (size, steps, guidance, seed)
 * - Generation history with thumbnail gallery
 * - Progress tracking and error handling
 */

import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

// ============================================
// Types
// ============================================

export type AIImageProvider = 'openai' | 'replicate' | 'anthropic';
export type KeyStatus = 'valid' | 'invalid' | 'missing' | 'validating';

export interface StylePreset {
  id: string;
  name: string;
  prefix: string;
  guidance: number;
  icon: string;
}

export interface ModelConfig {
  id: string;
  name: string;
  provider: AIImageProvider;
  modelId: string;
  description: string;
  defaultSteps: number;
  sizes: string[];
  qualities?: string[];
}

export interface GenerationHistoryItem {
  id: string;
  imageUrl: string;
  prompt: string;
  provider: AIImageProvider;
  model: string;
  timestamp: number;
  seed?: number;
}

// ============================================
// Manifest
// ============================================

export const AIImageStudioManifest: WidgetManifest = {
  id: 'stickernest.ai-image-studio',
  name: 'AI Image Studio Pro',
  version: '1.0.0',
  kind: '2d',
  entry: 'index.html',
  description: 'Premium AI image generation with multi-provider support (OpenAI, Replicate, Claude). Secure API key storage with AES-GCM encryption.',
  author: 'StickerNest',
  tags: ['ai', 'image', 'generation', 'design', 'tool', 'openai', 'replicate', 'dall-e', 'flux'],
  capabilities: {
    draggable: true,
    resizable: true,
  },
  inputs: {
    'prompt.set': {
      type: 'string',
      description: 'Set the generation prompt',
    },
    'config.provider': {
      type: 'string',
      description: 'Set the AI provider (openai, replicate, anthropic)',
    },
    'trigger.generate': {
      type: 'trigger',
      description: 'Start image generation',
    },
  },
  outputs: {
    'image.generated': {
      type: 'object',
      description: 'Emitted when image generation completes',
    },
    'status.progress': {
      type: 'object',
      description: 'Generation progress updates',
    },
    'error': {
      type: 'object',
      description: 'Error information',
    },
  },
  events: {
    emits: ['canvas:add-image', 'image:generated'],
    listens: ['widget:selected', 'widget:deselected'],
  },
  io: {
    inputs: ['prompt.set', 'config.provider', 'trigger.generate'],
    outputs: ['image.generated', 'status.progress', 'error'],
  },
  size: {
    width: 420,
    height: 720,
    minWidth: 380,
    minHeight: 600,
    maxWidth: 520,
  },
};

// ============================================
// Widget HTML
// ============================================

export const AIImageStudioHTML = `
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
      padding: 10px 12px;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .header-title {
      flex: 1;
      font-size: 13px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .header-icon {
      width: 20px;
      height: 20px;
      background: var(--sn-accent-gradient);
      border-radius: var(--sn-radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: bold;
    }

    .settings-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: var(--sn-bg-secondary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-secondary);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all var(--sn-transition);
    }

    .settings-btn:hover { background: var(--sn-bg-primary); color: var(--sn-accent-primary); }
    .settings-btn svg { width: 16px; height: 16px; }

    /* Provider Tabs */
    .provider-tabs {
      display: flex;
      gap: 4px;
      padding: 8px 12px;
      background: var(--sn-bg-secondary);
      border-bottom: 1px solid var(--sn-border-primary);
    }

    .provider-tab {
      flex: 1;
      padding: 6px 10px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: 20px;
      color: var(--sn-text-secondary);
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      transition: all var(--sn-transition);
      text-align: center;
    }

    .provider-tab:hover { border-color: var(--sn-border-hover); color: var(--sn-text-primary); }
    .provider-tab.active {
      background: rgba(139, 92, 246, 0.15);
      border-color: var(--sn-accent-primary);
      color: var(--sn-accent-primary);
    }

    .provider-tab .status-dot {
      display: inline-block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      margin-left: 4px;
      background: var(--sn-text-muted);
    }

    .provider-tab .status-dot.valid { background: var(--sn-success); }
    .provider-tab .status-dot.invalid { background: var(--sn-error); }

    /* Main Content */
    .main-content {
      flex: 1;
      overflow-y: auto;
      overflow-x: hidden;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    /* Preview Area */
    .preview-area {
      height: 200px;
      background: var(--sn-bg-tertiary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-lg);
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
    }

    .preview-area.empty {
      border: 2px dashed var(--sn-border-primary);
    }

    .preview-placeholder {
      text-align: center;
      color: var(--sn-text-muted);
      font-size: 12px;
    }

    .preview-placeholder svg { width: 32px; height: 32px; margin-bottom: 8px; opacity: 0.5; }

    .preview-image {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      border-radius: var(--sn-radius-md);
    }

    .preview-loading {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.7);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
    }

    .preview-loading.hidden { display: none; }

    .spinner {
      width: 32px;
      height: 32px;
      border: 3px solid var(--sn-bg-tertiary);
      border-top-color: var(--sn-accent-primary);
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }

    @keyframes spin { to { transform: rotate(360deg); } }

    .progress-text { font-size: 11px; color: var(--sn-text-secondary); }

    .preview-actions {
      position: absolute;
      bottom: 8px;
      right: 8px;
      display: flex;
      gap: 4px;
    }

    .preview-actions.hidden { display: none; }

    .preview-action-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: rgba(0, 0, 0, 0.6);
      border-radius: var(--sn-radius-sm);
      color: white;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all var(--sn-transition);
    }

    .preview-action-btn:hover { background: var(--sn-accent-primary); }
    .preview-action-btn svg { width: 14px; height: 14px; }

    /* Prompt Section */
    .section { margin-bottom: 4px; }

    .section-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 6px;
    }

    .section-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--sn-text-secondary);
    }

    .char-counter {
      font-size: 9px;
      color: var(--sn-text-muted);
      font-family: monospace;
    }

    .prompt-textarea {
      width: 100%;
      min-height: 80px;
      padding: 10px;
      background: var(--sn-bg-secondary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      color: var(--sn-text-primary);
      font-size: 12px;
      font-family: inherit;
      resize: vertical;
      line-height: 1.4;
    }

    .prompt-textarea:focus {
      outline: none;
      border-color: var(--sn-accent-primary);
    }

    .prompt-textarea::placeholder { color: var(--sn-text-muted); }

    /* Style Presets */
    .collapsible-header {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 10px;
      background: var(--sn-bg-secondary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .collapsible-header:hover { border-color: var(--sn-border-hover); }
    .collapsible-header svg { width: 14px; height: 14px; color: var(--sn-text-secondary); }
    .collapsible-header span { flex: 1; font-size: 11px; color: var(--sn-text-secondary); }

    .collapsible-chevron {
      width: 12px;
      height: 12px;
      transition: transform var(--sn-transition);
    }

    .collapsible-header.open .collapsible-chevron { transform: rotate(180deg); }

    .collapsible-content {
      display: none;
      padding: 10px;
      background: var(--sn-bg-tertiary);
      border: 1px solid var(--sn-border-primary);
      border-top: none;
      border-radius: 0 0 var(--sn-radius-md) var(--sn-radius-md);
      margin-top: -1px;
    }

    .collapsible-content.open { display: block; }

    .style-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 6px;
    }

    .style-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding: 8px 4px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .style-btn:hover { border-color: var(--sn-border-hover); transform: translateY(-1px); }
    .style-btn.active {
      background: rgba(139, 92, 246, 0.15);
      border-color: var(--sn-accent-primary);
    }

    .style-btn .icon { font-size: 16px; }
    .style-btn .label { font-size: 8px; color: var(--sn-text-secondary); }
    .style-btn.active .label { color: var(--sn-accent-primary); }

    /* Model Selector */
    .select-wrapper {
      position: relative;
    }

    select {
      width: 100%;
      padding: 8px 10px;
      background: var(--sn-bg-secondary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      color: var(--sn-text-primary);
      font-size: 11px;
      cursor: pointer;
      appearance: none;
    }

    select:focus { outline: none; border-color: var(--sn-accent-primary); }

    .select-arrow {
      position: absolute;
      right: 10px;
      top: 50%;
      transform: translateY(-50%);
      pointer-events: none;
      color: var(--sn-text-muted);
    }

    /* Advanced Settings */
    .settings-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .setting-group label {
      display: block;
      font-size: 9px;
      color: var(--sn-text-secondary);
      margin-bottom: 4px;
    }

    .setting-group input[type="number"],
    .setting-group input[type="text"] {
      width: 100%;
      padding: 6px 8px;
      background: var(--sn-bg-primary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-sm);
      color: var(--sn-text-primary);
      font-size: 11px;
    }

    .setting-group input:focus { outline: none; border-color: var(--sn-accent-primary); }

    .slider-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .slider-group input[type="range"] {
      flex: 1;
      height: 4px;
      -webkit-appearance: none;
      background: var(--sn-bg-primary);
      border-radius: 2px;
    }

    .slider-group input[type="range"]::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 12px;
      height: 12px;
      background: var(--sn-accent-primary);
      border-radius: 50%;
      cursor: pointer;
    }

    .slider-value {
      font-size: 10px;
      color: var(--sn-accent-primary);
      font-family: monospace;
      min-width: 28px;
      text-align: right;
    }

    /* Generate Button */
    .generate-btn {
      width: 100%;
      padding: 12px;
      background: var(--sn-accent-gradient);
      border: none;
      border-radius: var(--sn-radius-md);
      color: white;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      transition: all var(--sn-transition);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      position: relative;
      overflow: hidden;
    }

    .generate-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(139, 92, 246, 0.3); }
    .generate-btn:active { transform: scale(0.98); }
    .generate-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
    .generate-btn svg { width: 16px; height: 16px; }

    .generate-progress {
      position: absolute;
      left: 0;
      bottom: 0;
      height: 3px;
      background: rgba(255, 255, 255, 0.5);
      width: 0%;
      transition: width 0.3s ease;
    }

    /* History */
    .history-grid {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }

    .history-thumb {
      width: 48px;
      height: 48px;
      border-radius: var(--sn-radius-sm);
      border: 2px solid var(--sn-border-primary);
      cursor: pointer;
      object-fit: cover;
      transition: all var(--sn-transition);
    }

    .history-thumb:hover { border-color: var(--sn-accent-primary); transform: scale(1.05); }

    .history-empty {
      font-size: 11px;
      color: var(--sn-text-muted);
      text-align: center;
      padding: 12px;
    }

    /* Settings Panel */
    .settings-panel {
      position: fixed;
      top: 0;
      right: -100%;
      width: 100%;
      height: 100%;
      background: var(--sn-bg-primary);
      z-index: 1000;
      transition: right 0.3s ease;
      display: flex;
      flex-direction: column;
    }

    .settings-panel.open { right: 0; }

    .settings-panel-header {
      padding: 12px;
      background: var(--sn-bg-tertiary);
      border-bottom: 1px solid var(--sn-border-primary);
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .back-btn {
      width: 28px;
      height: 28px;
      border: none;
      background: transparent;
      color: var(--sn-text-secondary);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .back-btn:hover { color: var(--sn-text-primary); }
    .back-btn svg { width: 18px; height: 18px; }

    .settings-panel-title { flex: 1; font-size: 14px; font-weight: 600; }

    .settings-panel-content {
      flex: 1;
      overflow-y: auto;
      padding: 12px;
    }

    .api-key-section {
      margin-bottom: 16px;
    }

    .api-key-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 8px;
    }

    .api-key-header .provider-icon {
      width: 24px;
      height: 24px;
      background: var(--sn-bg-tertiary);
      border-radius: var(--sn-radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: bold;
    }

    .api-key-header .provider-name { flex: 1; font-size: 12px; font-weight: 500; }

    .status-badge {
      font-size: 9px;
      padding: 2px 6px;
      border-radius: 10px;
      text-transform: uppercase;
    }

    .status-badge.valid { background: rgba(34, 197, 94, 0.2); color: var(--sn-success); }
    .status-badge.invalid { background: rgba(239, 68, 68, 0.2); color: var(--sn-error); }
    .status-badge.missing { background: rgba(100, 116, 139, 0.2); color: var(--sn-text-muted); }
    .status-badge.validating { background: rgba(245, 158, 11, 0.2); color: var(--sn-warning); }

    .api-key-input-wrapper {
      display: flex;
      gap: 6px;
    }

    .api-key-input {
      flex: 1;
      padding: 8px 10px;
      background: var(--sn-bg-secondary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      color: var(--sn-text-primary);
      font-size: 11px;
      font-family: monospace;
    }

    .api-key-input:focus { outline: none; border-color: var(--sn-accent-primary); }

    .validate-btn {
      padding: 8px 12px;
      background: var(--sn-bg-tertiary);
      border: 1px solid var(--sn-border-primary);
      border-radius: var(--sn-radius-md);
      color: var(--sn-text-secondary);
      font-size: 10px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .validate-btn:hover { border-color: var(--sn-accent-primary); color: var(--sn-accent-primary); }

    .server-keys-toggle {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px;
      background: var(--sn-bg-secondary);
      border-radius: var(--sn-radius-md);
      margin-bottom: 16px;
    }

    .server-keys-toggle label { flex: 1; font-size: 11px; color: var(--sn-text-secondary); }

    .toggle-switch {
      width: 36px;
      height: 20px;
      background: var(--sn-bg-primary);
      border-radius: 10px;
      position: relative;
      cursor: pointer;
      transition: background var(--sn-transition);
    }

    .toggle-switch.active { background: var(--sn-accent-primary); }

    .toggle-switch::after {
      content: '';
      position: absolute;
      width: 16px;
      height: 16px;
      background: white;
      border-radius: 50%;
      top: 2px;
      left: 2px;
      transition: left var(--sn-transition);
    }

    .toggle-switch.active::after { left: 18px; }

    .clear-all-btn {
      width: 100%;
      padding: 10px;
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: var(--sn-radius-md);
      color: var(--sn-error);
      font-size: 11px;
      cursor: pointer;
      transition: all var(--sn-transition);
    }

    .clear-all-btn:hover { background: rgba(239, 68, 68, 0.2); }

    /* Error Toast */
    .error-toast {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: var(--sn-error);
      color: white;
      padding: 10px 16px;
      border-radius: var(--sn-radius-md);
      font-size: 11px;
      z-index: 2000;
      display: none;
      max-width: 90%;
      text-align: center;
    }

    .error-toast.visible { display: block; animation: slideUp 0.3s ease; }

    @keyframes slideUp {
      from { transform: translateX(-50%) translateY(20px); opacity: 0; }
      to { transform: translateX(-50%) translateY(0); opacity: 1; }
    }

    /* Scrollbar */
    ::-webkit-scrollbar { width: 5px; }
    ::-webkit-scrollbar-track { background: var(--sn-bg-primary); }
    ::-webkit-scrollbar-thumb { background: var(--sn-bg-tertiary); border-radius: 3px; }

    @media (pointer: coarse) {
      .style-btn { min-height: 48px; }
      .generate-btn { padding: 14px; }
    }

    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
    }
  </style>
</head>
<body>
  <!-- Header -->
  <div class="header">
    <div class="header-title">
      <div class="header-icon">AI</div>
      <span>AI Image Studio Pro</span>
    </div>
    <button class="settings-btn" id="openSettingsBtn" title="Settings">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>
    </button>
  </div>

  <!-- Provider Tabs -->
  <div class="provider-tabs">
    <button class="provider-tab active" data-provider="openai">OpenAI<span class="status-dot" data-status="openai"></span></button>
    <button class="provider-tab" data-provider="replicate">Replicate<span class="status-dot" data-status="replicate"></span></button>
    <button class="provider-tab" data-provider="anthropic">Claude<span class="status-dot" data-status="anthropic"></span></button>
  </div>

  <!-- Main Content -->
  <div class="main-content">
    <!-- Preview Area -->
    <div class="preview-area empty" id="previewArea">
      <div class="preview-placeholder" id="previewPlaceholder">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
        <div>Generate an image to preview</div>
      </div>
      <img class="preview-image" id="previewImage" style="display: none;">
      <div class="preview-loading hidden" id="previewLoading">
        <div class="spinner"></div>
        <div class="progress-text" id="progressText">Generating...</div>
      </div>
      <div class="preview-actions hidden" id="previewActions">
        <button class="preview-action-btn" id="addToCanvasBtn" title="Add to Canvas">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
        </button>
        <button class="preview-action-btn" id="downloadBtn" title="Download">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
        </button>
        <button class="preview-action-btn" id="copyPromptBtn" title="Copy Prompt">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/></svg>
        </button>
      </div>
    </div>

    <!-- Prompt Section -->
    <div class="section">
      <div class="section-header">
        <span class="section-label">Prompt</span>
        <span class="char-counter"><span id="charCount">0</span>/1000</span>
      </div>
      <textarea class="prompt-textarea" id="promptInput" placeholder="Describe the image you want to generate..." maxlength="1000"></textarea>
    </div>

    <!-- Style Presets -->
    <div class="section">
      <div class="collapsible-header" id="stylesHeader">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3c-4.97 0-9 4.03-9 9s4.03 9 9 9c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>
        <span>Style Presets</span>
        <svg class="collapsible-chevron" viewBox="0 0 24 24" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>
      </div>
      <div class="collapsible-content" id="stylesContent">
        <div class="style-grid" id="styleGrid">
          <!-- Populated by JS -->
        </div>
      </div>
    </div>

    <!-- Model Selector -->
    <div class="section">
      <div class="section-header">
        <span class="section-label">Model</span>
      </div>
      <div class="select-wrapper">
        <select id="modelSelect">
          <!-- Populated by JS based on provider -->
        </select>
        <svg class="select-arrow" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>
      </div>
    </div>

    <!-- Advanced Settings -->
    <div class="section">
      <div class="collapsible-header" id="advancedHeader">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"/></svg>
        <span>Advanced Settings</span>
        <svg class="collapsible-chevron" viewBox="0 0 24 24" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>
      </div>
      <div class="collapsible-content" id="advancedContent">
        <div class="settings-grid">
          <div class="setting-group">
            <label>Width</label>
            <select id="widthSelect">
              <option value="512">512px</option>
              <option value="768">768px</option>
              <option value="1024" selected>1024px</option>
              <option value="1792">1792px</option>
            </select>
          </div>
          <div class="setting-group">
            <label>Height</label>
            <select id="heightSelect">
              <option value="512">512px</option>
              <option value="768">768px</option>
              <option value="1024" selected>1024px</option>
              <option value="1792">1792px</option>
            </select>
          </div>
          <div class="setting-group">
            <label>Steps</label>
            <div class="slider-group">
              <input type="range" id="stepsSlider" min="1" max="50" value="30">
              <span class="slider-value" id="stepsValue">30</span>
            </div>
          </div>
          <div class="setting-group">
            <label>Guidance</label>
            <div class="slider-group">
              <input type="range" id="guidanceSlider" min="1" max="20" value="7" step="0.5">
              <span class="slider-value" id="guidanceValue">7.0</span>
            </div>
          </div>
          <div class="setting-group" style="grid-column: span 2;">
            <label>Seed (empty for random)</label>
            <input type="number" id="seedInput" placeholder="Random">
          </div>
        </div>
      </div>
    </div>

    <!-- Generate Button -->
    <button class="generate-btn" id="generateBtn">
      <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/></svg>
      Generate Image
      <div class="generate-progress" id="generateProgress"></div>
    </button>

    <!-- History -->
    <div class="section">
      <div class="collapsible-header open" id="historyHeader">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"/></svg>
        <span>History</span>
        <svg class="collapsible-chevron" viewBox="0 0 24 24" fill="currentColor"><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/></svg>
      </div>
      <div class="collapsible-content open" id="historyContent">
        <div class="history-grid" id="historyGrid">
          <div class="history-empty">No generations yet</div>
        </div>
      </div>
    </div>
  </div>

  <!-- Settings Panel -->
  <div class="settings-panel" id="settingsPanel">
    <div class="settings-panel-header">
      <button class="back-btn" id="closeSettingsBtn">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
      </button>
      <div class="settings-panel-title">API Settings</div>
    </div>
    <div class="settings-panel-content">
      <!-- Server Keys Toggle -->
      <div class="server-keys-toggle">
        <label>Use server-provided keys (fallback)</label>
        <div class="toggle-switch" id="serverKeysToggle"></div>
      </div>

      <!-- OpenAI -->
      <div class="api-key-section" data-provider="openai">
        <div class="api-key-header">
          <div class="provider-icon" style="background: linear-gradient(135deg, #10a37f, #00d4aa);">OA</div>
          <span class="provider-name">OpenAI (DALL-E)</span>
          <span class="status-badge missing" id="openaiStatus">Missing</span>
        </div>
        <div class="api-key-input-wrapper">
          <input type="password" class="api-key-input" id="openaiKeyInput" placeholder="sk-...">
          <button class="validate-btn" data-provider="openai">Validate</button>
        </div>
      </div>

      <!-- Replicate -->
      <div class="api-key-section" data-provider="replicate">
        <div class="api-key-header">
          <div class="provider-icon" style="background: linear-gradient(135deg, #0f172a, #334155);">R</div>
          <span class="provider-name">Replicate (Flux, SDXL)</span>
          <span class="status-badge missing" id="replicateStatus">Missing</span>
        </div>
        <div class="api-key-input-wrapper">
          <input type="password" class="api-key-input" id="replicateKeyInput" placeholder="r8_...">
          <button class="validate-btn" data-provider="replicate">Validate</button>
        </div>
      </div>

      <!-- Anthropic -->
      <div class="api-key-section" data-provider="anthropic">
        <div class="api-key-header">
          <div class="provider-icon" style="background: linear-gradient(135deg, #cc785c, #d97757);">C</div>
          <span class="provider-name">Anthropic (Prompt Enhancement)</span>
          <span class="status-badge missing" id="anthropicStatus">Missing</span>
        </div>
        <div class="api-key-input-wrapper">
          <input type="password" class="api-key-input" id="anthropicKeyInput" placeholder="sk-ant-...">
          <button class="validate-btn" data-provider="anthropic">Validate</button>
        </div>
      </div>

      <!-- Clear All -->
      <button class="clear-all-btn" id="clearAllKeysBtn">Clear All API Keys</button>
    </div>
  </div>

  <!-- Error Toast -->
  <div class="error-toast" id="errorToast"></div>

  <script>
    (function() {
      var API = window.WidgetAPI;

      // ============================================
      // Constants
      // ============================================

      var STYLE_PRESETS = [
        { id: 'photography', name: 'Photo', prefix: 'Professional photograph, high resolution, ', guidance: 7.5, icon: '📷' },
        { id: 'illustration', name: 'Illustr.', prefix: 'Digital illustration, artistic style, ', guidance: 8.0, icon: '🎨' },
        { id: 'digitalArt', name: 'Digital', prefix: 'Digital art, vibrant colors, ', guidance: 7.0, icon: '💻' },
        { id: 'anime', name: 'Anime', prefix: 'Anime style, cel shaded, ', guidance: 8.5, icon: '🌸' },
        { id: 'render3d', name: '3D', prefix: '3D render, octane render, ', guidance: 7.0, icon: '🎮' },
        { id: 'sticker', name: 'Sticker', prefix: 'Cute sticker design, kawaii style, white border, ', guidance: 8.5, icon: '✨' },
        { id: 'logo', name: 'Logo', prefix: 'Minimalist logo design, vector style, ', guidance: 8.0, icon: '🏷️' },
        { id: 'painting', name: 'Painting', prefix: 'Oil painting style, artistic brushstrokes, ', guidance: 7.5, icon: '🖼️' },
      ];

      var MODELS = {
        openai: [
          { id: 'dall-e-3', name: 'DALL-E 3', description: 'Latest OpenAI model, best quality', steps: 1, sizes: ['1024x1024', '1024x1792', '1792x1024'], qualities: ['standard', 'hd'] },
          { id: 'dall-e-2', name: 'DALL-E 2', description: 'Classic model, faster generation', steps: 1, sizes: ['256x256', '512x512', '1024x1024'] },
        ],
        replicate: [
          { id: 'black-forest-labs/flux-schnell', name: 'Flux Schnell', description: 'Ultra fast, 4 steps', steps: 4, sizes: ['1024x1024', '1024x768', '768x1024'] },
          { id: 'black-forest-labs/flux-dev', name: 'Flux Dev', description: 'Higher quality, 28 steps', steps: 28, sizes: ['1024x1024', '1024x768', '768x1024'] },
          { id: 'stability-ai/sdxl', name: 'Stable Diffusion XL', description: 'Classic SDXL model', steps: 30, sizes: ['1024x1024', '1024x768', '768x1024'] },
          { id: 'bytedance/sdxl-lightning-4step', name: 'SDXL Lightning', description: 'Ultra-fast SDXL', steps: 4, sizes: ['1024x1024', '1024x768', '768x1024'] },
        ],
        anthropic: [
          { id: 'claude-3-5-sonnet', name: 'Claude 3.5 Sonnet', description: 'For prompt enhancement only', steps: 0, sizes: [] },
        ],
      };

      var HISTORY_KEY = 'stickernest-ai-image-studio-history';
      var MAX_HISTORY = 20;
      var ENCRYPTION_KEY_SEED = 'stickernest-ai-studio-v1';

      // Get the parent origin for API calls (iframe uses about:srcdoc)
      var API_BASE_URL = '';
      try {
        API_BASE_URL = window.parent.location.origin;
      } catch (e) {
        // Fallback if parent access is blocked
        API_BASE_URL = window.location.origin !== 'null' ? window.location.origin : '';
      }

      // ============================================
      // State
      // ============================================

      var state = {
        activeProvider: 'openai',
        selectedModel: 'dall-e-3',
        selectedStyle: null,
        promptText: '',
        negativePrompt: '',
        width: 1024,
        height: 1024,
        steps: 30,
        guidance: 7.5,
        seed: null,
        isGenerating: false,
        progress: 0,
        progressMessage: '',
        lastResult: null,
        history: [],
        settingsOpen: false,
        apiStatus: { openai: 'missing', replicate: 'missing', anthropic: 'missing' },
        useServerKeys: false,
        encryptedKeys: { openai: null, replicate: null, anthropic: null },
      };

      // ============================================
      // DOM Elements
      // ============================================

      var els = {
        openSettingsBtn: document.getElementById('openSettingsBtn'),
        settingsPanel: document.getElementById('settingsPanel'),
        closeSettingsBtn: document.getElementById('closeSettingsBtn'),
        providerTabs: document.querySelectorAll('.provider-tab'),
        previewArea: document.getElementById('previewArea'),
        previewPlaceholder: document.getElementById('previewPlaceholder'),
        previewImage: document.getElementById('previewImage'),
        previewLoading: document.getElementById('previewLoading'),
        previewActions: document.getElementById('previewActions'),
        progressText: document.getElementById('progressText'),
        promptInput: document.getElementById('promptInput'),
        charCount: document.getElementById('charCount'),
        stylesHeader: document.getElementById('stylesHeader'),
        stylesContent: document.getElementById('stylesContent'),
        styleGrid: document.getElementById('styleGrid'),
        modelSelect: document.getElementById('modelSelect'),
        advancedHeader: document.getElementById('advancedHeader'),
        advancedContent: document.getElementById('advancedContent'),
        widthSelect: document.getElementById('widthSelect'),
        heightSelect: document.getElementById('heightSelect'),
        stepsSlider: document.getElementById('stepsSlider'),
        stepsValue: document.getElementById('stepsValue'),
        guidanceSlider: document.getElementById('guidanceSlider'),
        guidanceValue: document.getElementById('guidanceValue'),
        seedInput: document.getElementById('seedInput'),
        generateBtn: document.getElementById('generateBtn'),
        generateProgress: document.getElementById('generateProgress'),
        historyHeader: document.getElementById('historyHeader'),
        historyContent: document.getElementById('historyContent'),
        historyGrid: document.getElementById('historyGrid'),
        addToCanvasBtn: document.getElementById('addToCanvasBtn'),
        downloadBtn: document.getElementById('downloadBtn'),
        copyPromptBtn: document.getElementById('copyPromptBtn'),
        serverKeysToggle: document.getElementById('serverKeysToggle'),
        clearAllKeysBtn: document.getElementById('clearAllKeysBtn'),
        errorToast: document.getElementById('errorToast'),
      };

      // ============================================
      // Encryption Utilities (AES-GCM)
      // ============================================

      var IV_LENGTH = 12;

      async function getEncryptionKey() {
        var seed = ENCRYPTION_KEY_SEED + '-' + window.location.origin;
        var encoder = new TextEncoder();
        var keyMaterial = await crypto.subtle.importKey(
          'raw',
          encoder.encode(seed),
          { name: 'PBKDF2' },
          false,
          ['deriveKey']
        );

        var salt = encoder.encode('stickernest-ai-key-salt');
        return crypto.subtle.deriveKey(
          { name: 'PBKDF2', salt: salt, iterations: 100000, hash: 'SHA-256' },
          keyMaterial,
          { name: 'AES-GCM', length: 256 },
          false,
          ['encrypt', 'decrypt']
        );
      }

      function arrayBufferToBase64(buffer) {
        var bytes = new Uint8Array(buffer);
        var binary = '';
        for (var i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary);
      }

      function base64ToArrayBuffer(base64) {
        var binary = atob(base64);
        var bytes = new Uint8Array(binary.length);
        for (var i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        return bytes.buffer;
      }

      async function encryptKey(plainKey) {
        try {
          var key = await getEncryptionKey();
          var iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
          var encoded = new TextEncoder().encode(plainKey);
          var encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, encoded);
          return {
            data: arrayBufferToBase64(encrypted),
            iv: arrayBufferToBase64(iv.buffer),
          };
        } catch (e) {
          API.log('Encryption failed: ' + e.message);
          return null;
        }
      }

      async function decryptKey(encryptedData) {
        if (!encryptedData || !encryptedData.data || !encryptedData.iv) return null;
        try {
          var key = await getEncryptionKey();
          var iv = new Uint8Array(base64ToArrayBuffer(encryptedData.iv));
          var encrypted = base64ToArrayBuffer(encryptedData.data);
          var decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, encrypted);
          return new TextDecoder().decode(decrypted);
        } catch (e) {
          API.log('Decryption failed: ' + e.message);
          return null;
        }
      }

      // ============================================
      // API Key Management
      // ============================================

      async function saveApiKey(provider, plainKey) {
        if (!plainKey || plainKey.trim() === '') {
          state.encryptedKeys[provider] = null;
          state.apiStatus[provider] = 'missing';
        } else {
          var encrypted = await encryptKey(plainKey.trim());
          state.encryptedKeys[provider] = encrypted;
          state.apiStatus[provider] = 'valid'; // Assume valid until validation
        }
        saveEncryptedKeys();
        updateApiStatusUI();
      }

      async function getApiKey(provider) {
        var encrypted = state.encryptedKeys[provider];
        if (!encrypted) return null;
        return await decryptKey(encrypted);
      }

      function saveEncryptedKeys() {
        try {
          localStorage.setItem('stickernest-secure-api-keys', JSON.stringify({
            encryptedKeys: state.encryptedKeys,
            apiStatus: state.apiStatus,
            useServerKeys: state.useServerKeys,
          }));
        } catch (e) { /* ignore */ }
      }

      function loadEncryptedKeys() {
        try {
          var stored = localStorage.getItem('stickernest-secure-api-keys');
          if (stored) {
            var data = JSON.parse(stored);
            state.encryptedKeys = data.encryptedKeys || state.encryptedKeys;
            state.apiStatus = data.apiStatus || state.apiStatus;
            state.useServerKeys = data.useServerKeys || false;
          }
        } catch (e) { /* ignore */ }
      }

      async function validateApiKey(provider) {
        state.apiStatus[provider] = 'validating';
        updateApiStatusUI();

        var apiKey = await getApiKey(provider);
        if (!apiKey) {
          state.apiStatus[provider] = 'missing';
          updateApiStatusUI();
          return false;
        }

        try {
          // Use server-side proxy to avoid CORS
          var resp = await fetch(API_BASE_URL + '/api/validate-api-key', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ provider: provider, apiKey: apiKey }),
          });

          if (resp.ok) {
            var data = await resp.json();
            state.apiStatus[provider] = data.valid ? 'valid' : 'invalid';
          } else {
            state.apiStatus[provider] = 'invalid';
          }
        } catch (e) {
          console.error('Validation error:', e);
          state.apiStatus[provider] = 'invalid';
        }

        saveEncryptedKeys();
        updateApiStatusUI();
        return state.apiStatus[provider] === 'valid';
      }

      function clearAllApiKeys() {
        state.encryptedKeys = { openai: null, replicate: null, anthropic: null };
        state.apiStatus = { openai: 'missing', replicate: 'missing', anthropic: 'missing' };
        document.getElementById('openaiKeyInput').value = '';
        document.getElementById('replicateKeyInput').value = '';
        document.getElementById('anthropicKeyInput').value = '';
        saveEncryptedKeys();
        updateApiStatusUI();
      }

      // ============================================
      // UI Updates
      // ============================================

      function updateApiStatusUI() {
        ['openai', 'replicate', 'anthropic'].forEach(function(provider) {
          var status = state.apiStatus[provider];
          var badge = document.getElementById(provider + 'Status');
          var dot = document.querySelector('.status-dot[data-status="' + provider + '"]');
          if (badge) {
            badge.className = 'status-badge ' + status;
            badge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
          }
          if (dot) {
            dot.className = 'status-dot ' + status;
          }
        });
      }

      function updateModelSelect() {
        var models = MODELS[state.activeProvider] || [];
        els.modelSelect.innerHTML = '';
        models.forEach(function(model) {
          var option = document.createElement('option');
          option.value = model.id;
          option.textContent = model.name + ' - ' + model.description;
          els.modelSelect.appendChild(option);
        });
        if (models.length > 0) {
          state.selectedModel = models[0].id;
          updateStepsForModel(models[0]);
        }
      }

      function updateStepsForModel(model) {
        if (model && model.steps) {
          state.steps = model.steps;
          els.stepsSlider.value = model.steps;
          els.stepsValue.textContent = model.steps;
        }
      }

      function renderStyleGrid() {
        els.styleGrid.innerHTML = '';
        STYLE_PRESETS.forEach(function(style) {
          var btn = document.createElement('button');
          btn.className = 'style-btn' + (state.selectedStyle === style.id ? ' active' : '');
          btn.dataset.style = style.id;
          btn.innerHTML = '<span class="icon">' + style.icon + '</span><span class="label">' + style.name + '</span>';
          btn.onclick = function() {
            state.selectedStyle = state.selectedStyle === style.id ? null : style.id;
            state.guidance = style.guidance;
            els.guidanceSlider.value = style.guidance;
            els.guidanceValue.textContent = style.guidance.toFixed(1);
            renderStyleGrid();
          };
          els.styleGrid.appendChild(btn);
        });
      }

      function renderHistory() {
        if (state.history.length === 0) {
          els.historyGrid.innerHTML = '<div class="history-empty">No generations yet</div>';
          return;
        }
        els.historyGrid.innerHTML = '';
        state.history.slice(0, MAX_HISTORY).forEach(function(item) {
          var img = document.createElement('img');
          img.className = 'history-thumb';
          img.src = item.imageUrl;
          img.title = item.prompt.substring(0, 50) + '...';
          img.onclick = function() {
            showImage(item.imageUrl);
            state.lastResult = item;
            els.promptInput.value = item.prompt;
            state.promptText = item.prompt;
            els.charCount.textContent = item.prompt.length;
          };
          els.historyGrid.appendChild(img);
        });
      }

      function showImage(url) {
        els.previewImage.src = url;
        els.previewImage.style.display = 'block';
        els.previewPlaceholder.style.display = 'none';
        els.previewArea.classList.remove('empty');
        els.previewActions.classList.remove('hidden');
      }

      function showLoading(message) {
        els.previewLoading.classList.remove('hidden');
        els.progressText.textContent = message || 'Generating...';
      }

      function hideLoading() {
        els.previewLoading.classList.add('hidden');
      }

      function setProgress(percent) {
        state.progress = percent;
        els.generateProgress.style.width = percent + '%';
      }

      function showError(message) {
        els.errorToast.textContent = message;
        els.errorToast.classList.add('visible');
        setTimeout(function() {
          els.errorToast.classList.remove('visible');
        }, 4000);
      }

      // ============================================
      // Generation
      // ============================================

      async function generateImage() {
        if (state.isGenerating) return;

        var prompt = state.promptText.trim();
        if (!prompt) {
          showError('Please enter a prompt');
          return;
        }

        // Check API key
        var apiKey = await getApiKey(state.activeProvider);
        if (!apiKey && !state.useServerKeys) {
          showError('Configure API key in Settings');
          els.settingsPanel.classList.add('open');
          return;
        }

        state.isGenerating = true;
        els.generateBtn.disabled = true;
        showLoading('Starting generation...');
        setProgress(10);

        // Apply style prefix
        var finalPrompt = prompt;
        if (state.selectedStyle) {
          var style = STYLE_PRESETS.find(function(s) { return s.id === state.selectedStyle; });
          if (style) {
            finalPrompt = style.prefix + prompt;
          }
        }

        try {
          var result;
          switch (state.activeProvider) {
            case 'openai':
              result = await generateWithOpenAI(apiKey, finalPrompt);
              break;
            case 'replicate':
              result = await generateWithReplicate(apiKey, finalPrompt);
              break;
            case 'anthropic':
              showError('Claude is for prompt enhancement only. Select OpenAI or Replicate to generate.');
              state.isGenerating = false;
              els.generateBtn.disabled = false;
              hideLoading();
              setProgress(0);
              return;
          }

          if (result && result.imageUrl) {
            showImage(result.imageUrl);
            state.lastResult = {
              id: Date.now().toString(),
              imageUrl: result.imageUrl,
              prompt: prompt,
              provider: state.activeProvider,
              model: state.selectedModel,
              timestamp: Date.now(),
              seed: result.seed,
            };

            // Add to history
            state.history.unshift(state.lastResult);
            if (state.history.length > MAX_HISTORY) {
              state.history = state.history.slice(0, MAX_HISTORY);
            }
            saveHistory();
            renderHistory();

            // Emit output
            API.emitOutput('image.generated', state.lastResult);
            API.log('Image generated successfully');
          }

        } catch (err) {
          showError(err.message || 'Generation failed');
          API.emitOutput('error', { code: 'GENERATION_FAILED', message: err.message });
        }

        state.isGenerating = false;
        els.generateBtn.disabled = false;
        hideLoading();
        setProgress(0);
      }

      async function generateWithOpenAI(apiKey, prompt) {
        setProgress(20);
        showLoading('Connecting to OpenAI...');

        setProgress(40);
        showLoading('Generating with ' + state.selectedModel + '...');

        // Use server-side proxy to avoid CORS
        var response = await fetch(API_BASE_URL + '/api/image-generation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            provider: 'openai',
            model: state.selectedModel,
            prompt: prompt,
            width: state.width,
            height: state.height,
            quality: 'standard',
            apiKey: apiKey, // Pass user's key if provided
          }),
        });

        if (!response.ok) {
          var errData = await response.json();
          throw new Error(errData.error || 'OpenAI API error');
        }

        setProgress(80);
        var data = await response.json();
        setProgress(100);

        return {
          imageUrl: data.imageUrl,
          revisedPrompt: data.revisedPrompt,
        };
      }

      async function generateWithReplicate(apiKey, prompt) {
        setProgress(20);
        showLoading('Connecting to Replicate...');

        setProgress(30);
        showLoading('Generation queued...');

        // Use server-side proxy to avoid CORS
        var response = await fetch(API_BASE_URL + '/api/image-generation', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            provider: 'replicate',
            model: state.selectedModel,
            prompt: prompt,
            width: state.width,
            height: state.height,
            steps: state.steps,
            guidance: state.guidance,
            seed: state.seed ? parseInt(state.seed) : undefined,
            apiKey: apiKey, // Pass user's key if provided
          }),
        });

        // Show progress while waiting
        var progressInterval = setInterval(function() {
          if (state.progress < 90) {
            var newProgress = state.progress + 5;
            setProgress(newProgress);
            showLoading('Generating... ' + Math.round(newProgress) + '%');
            API.emitOutput('status.progress', {
              stage: 'generating',
              percent: newProgress,
              message: 'AI is creating your image...',
            });
          }
        }, 2000);

        try {
          if (!response.ok) {
            clearInterval(progressInterval);
            var errData = await response.json();
            throw new Error(errData.error || 'Replicate API error');
          }

          clearInterval(progressInterval);
          setProgress(100);
          var data = await response.json();

          return {
            imageUrl: data.imageUrl,
            seed: data.seed,
          };
        } catch (err) {
          clearInterval(progressInterval);
          throw err;
        }
      }

      // ============================================
      // History Persistence
      // ============================================

      function saveHistory() {
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history));
        } catch (e) { /* ignore */ }
      }

      function loadHistory() {
        try {
          var stored = localStorage.getItem(HISTORY_KEY);
          if (stored) {
            state.history = JSON.parse(stored);
          }
        } catch (e) { /* ignore */ }
      }

      // ============================================
      // Event Handlers
      // ============================================

      // Settings Panel
      els.openSettingsBtn.onclick = function() {
        els.settingsPanel.classList.add('open');
        state.settingsOpen = true;
      };

      els.closeSettingsBtn.onclick = function() {
        els.settingsPanel.classList.remove('open');
        state.settingsOpen = false;
      };

      // Provider Tabs
      els.providerTabs.forEach(function(tab) {
        tab.onclick = function() {
          els.providerTabs.forEach(function(t) { t.classList.remove('active'); });
          tab.classList.add('active');
          state.activeProvider = tab.dataset.provider;
          updateModelSelect();
        };
      });

      // Prompt Input
      els.promptInput.oninput = function() {
        state.promptText = els.promptInput.value;
        els.charCount.textContent = state.promptText.length;
      };

      // Collapsible Sections
      els.stylesHeader.onclick = function() {
        els.stylesHeader.classList.toggle('open');
        els.stylesContent.classList.toggle('open');
      };

      els.advancedHeader.onclick = function() {
        els.advancedHeader.classList.toggle('open');
        els.advancedContent.classList.toggle('open');
      };

      els.historyHeader.onclick = function() {
        els.historyHeader.classList.toggle('open');
        els.historyContent.classList.toggle('open');
      };

      // Model Select
      els.modelSelect.onchange = function() {
        state.selectedModel = els.modelSelect.value;
        var model = MODELS[state.activeProvider].find(function(m) { return m.id === state.selectedModel; });
        if (model) updateStepsForModel(model);
      };

      // Advanced Settings
      els.widthSelect.onchange = function() { state.width = parseInt(els.widthSelect.value); };
      els.heightSelect.onchange = function() { state.height = parseInt(els.heightSelect.value); };
      els.stepsSlider.oninput = function() {
        state.steps = parseInt(els.stepsSlider.value);
        els.stepsValue.textContent = state.steps;
      };
      els.guidanceSlider.oninput = function() {
        state.guidance = parseFloat(els.guidanceSlider.value);
        els.guidanceValue.textContent = state.guidance.toFixed(1);
      };
      els.seedInput.onchange = function() {
        state.seed = els.seedInput.value ? parseInt(els.seedInput.value) : null;
      };

      // Generate Button
      els.generateBtn.onclick = generateImage;

      // Preview Actions
      els.addToCanvasBtn.onclick = function() {
        if (state.lastResult) {
          API.emit('canvas:add-image', {
            src: state.lastResult.imageUrl,
            naturalWidth: state.width,
            naturalHeight: state.height,
          });
          API.log('Added image to canvas');
        }
      };

      els.downloadBtn.onclick = function() {
        if (state.lastResult) {
          var link = document.createElement('a');
          link.href = state.lastResult.imageUrl;
          link.download = 'ai-generated-' + Date.now() + '.png';
          link.click();
        }
      };

      els.copyPromptBtn.onclick = function() {
        if (state.lastResult) {
          navigator.clipboard.writeText(state.lastResult.prompt);
          API.log('Prompt copied to clipboard');
        }
      };

      // API Key Inputs
      document.querySelectorAll('.api-key-input').forEach(function(input) {
        input.onchange = function() {
          var provider = input.id.replace('KeyInput', '');
          saveApiKey(provider, input.value);
        };
      });

      // Validate Buttons
      document.querySelectorAll('.validate-btn').forEach(function(btn) {
        btn.onclick = function() {
          validateApiKey(btn.dataset.provider);
        };
      });

      // Server Keys Toggle
      els.serverKeysToggle.onclick = function() {
        state.useServerKeys = !state.useServerKeys;
        els.serverKeysToggle.classList.toggle('active', state.useServerKeys);
        saveEncryptedKeys();
      };

      // Clear All Keys
      els.clearAllKeysBtn.onclick = clearAllApiKeys;

      // ============================================
      // WidgetAPI Integration
      // ============================================

      API.onMount(function(context) {
        if (context.state) {
          if (context.state.promptText) state.promptText = context.state.promptText;
          if (context.state.activeProvider) state.activeProvider = context.state.activeProvider;
          if (context.state.selectedModel) state.selectedModel = context.state.selectedModel;
          if (context.state.selectedStyle) state.selectedStyle = context.state.selectedStyle;
        }

        // Load encrypted keys
        loadEncryptedKeys();
        loadHistory();

        // Initialize UI
        renderStyleGrid();
        updateModelSelect();
        updateApiStatusUI();
        renderHistory();

        // Restore UI state
        if (state.promptText) {
          els.promptInput.value = state.promptText;
          els.charCount.textContent = state.promptText.length;
        }
        els.serverKeysToggle.classList.toggle('active', state.useServerKeys);

        API.log('AI Image Studio Pro mounted');
      });

      API.onInput('prompt.set', function(prompt) {
        if (prompt && typeof prompt === 'string') {
          state.promptText = prompt;
          els.promptInput.value = prompt;
          els.charCount.textContent = prompt.length;
        }
      });

      API.onInput('config.provider', function(provider) {
        if (['openai', 'replicate', 'anthropic'].includes(provider)) {
          state.activeProvider = provider;
          els.providerTabs.forEach(function(tab) {
            tab.classList.toggle('active', tab.dataset.provider === provider);
          });
          updateModelSelect();
        }
      });

      API.onInput('trigger.generate', function() {
        generateImage();
      });

      API.onDestroy(function() {
        API.setState({
          promptText: state.promptText,
          activeProvider: state.activeProvider,
          selectedModel: state.selectedModel,
          selectedStyle: state.selectedStyle,
        });
        API.log('AI Image Studio Pro destroyed');
      });

    })();
  </script>
</body>
</html>
`;

// ============================================
// Export
// ============================================

export const AIImageStudioWidget: BuiltinWidget = {
  manifest: AIImageStudioManifest,
  html: AIImageStudioHTML,
};

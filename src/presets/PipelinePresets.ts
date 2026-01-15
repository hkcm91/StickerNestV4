/**
 * StickerNest v2 - Pipeline Presets
 * Pre-configured widget pipeline collections for common use cases
 */

import React from 'react';
import {
  Sliders,
  Bell,
  Clock,
  MousePointer2,
  Users,
  Wand2,
  Camera,
  Video,
  Tv,
  Music,
  Gamepad2,
  PenTool,
  Box,
  Grid3X3,
  MessageSquare,
  BarChart3,
  FileText,
  ShoppingCart,
  Zap,
  Layers,
  Sparkles,
  Mic,
} from 'lucide-react';

// ============================================
// Types
// ============================================

export interface PipelinePreset {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  category: PipelineCategory;
  widgetIds: string[];
  accentColor: string;
}

export type PipelineCategory =
  | 'Data Flow'
  | 'AI Pipeline'
  | 'Media Pipeline'
  | 'Games'
  | 'Controls'
  | 'Design Pipeline'
  | 'Social'
  | 'Streaming'
  | 'Commerce'
  | 'Productivity'
  | 'Home'
  | 'Essentials';

// ============================================
// Pipeline Presets
// ============================================

export const PIPELINE_PRESETS: PipelinePreset[] = [
  // ============================================
  // Connected Data Flow Pipelines
  // ============================================
  {
    id: 'color-flow',
    name: 'Color Flow Pipeline',
    description: 'Color picker → data display with color sync',
    icon: React.createElement(Sliders, { size: 24 }),
    category: 'Data Flow',
    widgetIds: [
      'stickernest.color-picker',
      'stickernest.color-sync',
      'stickernest.data-display',
    ],
    accentColor: '#f43f5e',
  },
  {
    id: 'ping-notification',
    name: 'Counter → Notification',
    description: 'Counter clicks trigger notification alerts',
    icon: React.createElement(Bell, { size: 24 }),
    category: 'Data Flow',
    widgetIds: [
      'stickernest.counter',
      'stickernest.notification',
      'stickernest.data-display',
    ],
    accentColor: '#f97316',
  },
  {
    id: 'timer-progress',
    name: 'Timer → Progress Bar',
    description: 'Timer output drives progress bar visualization',
    icon: React.createElement(Clock, { size: 24 }),
    category: 'Data Flow',
    widgetIds: [
      'stickernest.timer',
      'stickernest.progress-bar',
      'stickernest.data-display',
    ],
    accentColor: '#06b6d4',
  },
  {
    id: 'button-echo',
    name: 'Counter → Text Display',
    description: 'Counter clicks update text display',
    icon: React.createElement(MousePointer2, { size: 24 }),
    category: 'Data Flow',
    widgetIds: [
      'stickernest.counter',
      'stickernest.basic-text',
      'stickernest.data-display',
    ],
    accentColor: '#8b5cf6',
  },
  {
    id: 'cross-canvas-sync',
    name: 'Cross-Canvas Sync',
    description: 'Broadcast events between canvases',
    icon: React.createElement(Users, { size: 24 }),
    category: 'Data Flow',
    widgetIds: [
      'stickernest.cross-canvas-broadcaster',
      'stickernest.cross-canvas-listener',
      'stickernest.color-sync',
    ],
    accentColor: '#14b8a6',
  },

  // ============================================
  // AI & Generation Pipelines
  // ============================================
  {
    id: 'ai-image-pipeline',
    name: 'AI Image Generation',
    description: 'AI brain → image generator → preview export',
    icon: React.createElement(Wand2, { size: 24 }),
    category: 'AI Pipeline',
    widgetIds: [
      'stickernest.ai-brain',
      'stickernest.ai-image-generator',
      'stickernest.preview-export',
    ],
    accentColor: '#a855f7',
  },
  {
    id: 'ai-template-pipeline',
    name: 'AI Template Engine',
    description: 'Template loader → engine → compositor output',
    icon: React.createElement(Wand2, { size: 24 }),
    category: 'AI Pipeline',
    widgetIds: [
      'stickernest.template-loader',
      'stickernest.template-engine',
      'stickernest.compositor',
    ],
    accentColor: '#dc2626',
  },
  {
    id: 'ai-config-flow',
    name: 'AI Configuration Pipeline',
    description: 'AI configurator → pipeline controller → preview',
    icon: React.createElement(Wand2, { size: 24 }),
    category: 'AI Pipeline',
    widgetIds: [
      'stickernest.ai-configurator',
      'stickernest.pipeline-controller',
      'stickernest.preview-export',
    ],
    accentColor: '#7c3aed',
  },

  // ============================================
  // Media Processing Pipelines
  // ============================================
  {
    id: 'image-editing',
    name: 'Image Editing Suite',
    description: 'Image tool → effects → transform → export',
    icon: React.createElement(Camera, { size: 24 }),
    category: 'Media Pipeline',
    widgetIds: [
      'stickernest.image-tool-v2',
      'stickernest.effects',
      'stickernest.transform',
      'stickernest.preview-export',
    ],
    accentColor: '#0ea5e9',
  },
  {
    id: 'retro-media',
    name: 'Retro Media Display',
    description: 'TikTok playlist → retro TV → lottie effects',
    icon: React.createElement(Video, { size: 24 }),
    category: 'Media Pipeline',
    widgetIds: [
      'stickernest.tiktok-playlist',
      'stickernest.retro-tv',
      'stickernest.lottie-player',
    ],
    accentColor: '#ef4444',
  },
  {
    id: 'webcam-stream',
    name: 'Webcam Stream Setup',
    description: 'Webcam → frame overlay → retro TV display',
    icon: React.createElement(Tv, { size: 24 }),
    category: 'Media Pipeline',
    widgetIds: [
      'stickernest.webcam',
      'stickernest.webcam-frame',
      'stickernest.retro-tv',
    ],
    accentColor: '#8b5cf6',
  },
  {
    id: 'media-display',
    name: 'Media Display Pack',
    description: 'Image sticker → lottie → speech bubble',
    icon: React.createElement(Music, { size: 24 }),
    category: 'Media Pipeline',
    widgetIds: [
      'stickernest.image-sticker',
      'stickernest.lottie-player',
      'stickernest.speech-bubble',
    ],
    accentColor: '#22c55e',
  },

  // ============================================
  // Game & Interactive Pipelines
  // ============================================
  {
    id: 'interactive-games',
    name: 'Interactive Game Pack',
    description: 'Bubble hunter → bubbles → counter for scoring',
    icon: React.createElement(Gamepad2, { size: 24 }),
    category: 'Games',
    widgetIds: [
      'stickernest.bubble-hunter',
      'stickernest.bubbles',
      'stickernest.counter',
    ],
    accentColor: '#22c55e',
  },
  {
    id: 'interactive-controls',
    name: 'Interactive Controls',
    description: 'Counter → progress bar → notification feedback',
    icon: React.createElement(MousePointer2, { size: 24 }),
    category: 'Controls',
    widgetIds: [
      'stickernest.counter',
      'stickernest.progress-bar',
      'stickernest.notification',
    ],
    accentColor: '#0891b2',
  },

  // ============================================
  // Design Tools Pipelines
  // ============================================
  {
    id: 'design-tools',
    name: 'Design Toolbar Suite',
    description: 'Design toolbar → color picker → typography',
    icon: React.createElement(PenTool, { size: 24 }),
    category: 'Design Pipeline',
    widgetIds: [
      'stickernest.design-toolbar',
      'stickernest.color-picker-v2',
      'stickernest.typography',
    ],
    accentColor: '#f472b6',
  },
  {
    id: 'shape-text-tools',
    name: 'Shape & Text Tools',
    description: 'Shape tool → text tool → effects panel',
    icon: React.createElement(Box, { size: 24 }),
    category: 'Design Pipeline',
    widgetIds: [
      'stickernest.shape-tool-v2',
      'stickernest.text-tool-v2',
      'stickernest.effects',
    ],
    accentColor: '#7c3aed',
  },
  {
    id: 'canvas-tools',
    name: 'Canvas Control Suite',
    description: 'Canvas control → transform → view switcher',
    icon: React.createElement(Grid3X3, { size: 24 }),
    category: 'Design Pipeline',
    widgetIds: [
      'stickernest.canvas-control-v2',
      'stickernest.transform',
      'stickernest.view-switcher',
    ],
    accentColor: '#64748b',
  },

  // ============================================
  // Social & Collaboration Pipelines
  // ============================================
  {
    id: 'live-chat-feed',
    name: 'Live Chat + Feed',
    description: 'Chat messages → feed display → notifications',
    icon: React.createElement(MessageSquare, { size: 24 }),
    category: 'Social',
    widgetIds: [
      'stickernest.live-chat',
      'stickernest.live-feed',
      'stickernest.notification',
    ],
    accentColor: '#3b82f6',
  },
  {
    id: 'user-presence',
    name: 'User Presence System',
    description: 'User card → presence indicator → collaborator list',
    icon: React.createElement(Users, { size: 24 }),
    category: 'Social',
    widgetIds: [
      'stickernest.user-card',
      'stickernest.presence',
      'stickernest.collaborator-list',
    ],
    accentColor: '#14b8a6',
  },
  {
    id: 'social-interaction',
    name: 'Social Interaction Kit',
    description: 'Comments → user cards → live feed',
    icon: React.createElement(MessageSquare, { size: 24 }),
    category: 'Social',
    widgetIds: [
      'stickernest.comment-widget',
      'stickernest.user-card',
      'stickernest.live-feed',
    ],
    accentColor: '#ec4899',
  },

  // ============================================
  // Streaming Pipelines
  // ============================================
  {
    id: 'stream-alerts',
    name: 'Stream Alert System',
    description: 'Viewer count → alerts → OBS control',
    icon: React.createElement(Tv, { size: 24 }),
    category: 'Streaming',
    widgetIds: [
      'stickernest.viewer-count',
      'stickernest.stream-alert',
      'stickernest.obs-control',
    ],
    accentColor: '#8b5cf6',
  },
  {
    id: 'stream-overlay',
    name: 'Stream Overlay Pack',
    description: 'Webcam frame → speech bubble → viewer count',
    icon: React.createElement(Tv, { size: 24 }),
    category: 'Streaming',
    widgetIds: [
      'stickernest.webcam-frame',
      'stickernest.speech-bubble',
      'stickernest.viewer-count',
    ],
    accentColor: '#a855f7',
  },

  // ============================================
  // Commerce Pipelines
  // ============================================
  {
    id: 'storefront',
    name: 'Storefront Setup',
    description: 'Product gallery → checkout flow → customer dashboard',
    icon: React.createElement(BarChart3, { size: 24 }),
    category: 'Commerce',
    widgetIds: [
      'stickernest.product-gallery',
      'stickernest.checkout-flow',
      'stickernest.customer-dashboard',
    ],
    accentColor: '#10b981',
  },
  {
    id: 'product-display',
    name: 'Product Display Kit',
    description: 'Product card → lead capture → customer gate',
    icon: React.createElement(BarChart3, { size: 24 }),
    category: 'Commerce',
    widgetIds: [
      'stickernest.product-card',
      'stickernest.lead-capture',
      'stickernest.customer-gate',
    ],
    accentColor: '#f59e0b',
  },

  // ============================================
  // Productivity Pipelines
  // ============================================
  {
    id: 'notes-workflow',
    name: 'Notes Workflow',
    description: 'Notes → bookmarks → quote collection',
    icon: React.createElement(FileText, { size: 24 }),
    category: 'Productivity',
    widgetIds: [
      'stickernest.notes',
      'stickernest.bookmark',
      'stickernest.quote',
    ],
    accentColor: '#6366f1',
  },
  {
    id: 'time-management',
    name: 'Time Management',
    description: 'Clock → timer → todo list',
    icon: React.createElement(Clock, { size: 24 }),
    category: 'Productivity',
    widgetIds: [
      'stickernest.clock',
      'stickernest.timer',
      'stickernest.todo-list',
    ],
    accentColor: '#06b6d4',
  },
  {
    id: 'task-tracking',
    name: 'Task Tracking Suite',
    description: 'Todo list → progress bar → counter',
    icon: React.createElement(BarChart3, { size: 24 }),
    category: 'Productivity',
    widgetIds: [
      'stickernest.todo-list',
      'stickernest.progress-bar',
      'stickernest.counter',
    ],
    accentColor: '#f59e0b',
  },
  {
    id: 'halos-widgets-pipeline',
    name: "Halo's Widgets",
    description: 'Personal document management with OCR, voice notes, and export to Word/LibreOffice',
    icon: React.createElement(Mic, { size: 24 }),
    category: 'Productivity',
    widgetIds: [
      'stickernest.ocr-scanner',
      'stickernest.voice-notes',
      'stickernest.document-editor',
      'stickernest.note-hub',
    ],
    accentColor: '#8b5cf6',
  },

  // ============================================
  // Home & Lifestyle Pipelines
  // ============================================
  {
    id: 'grocery-management-pipeline',
    name: 'Grocery Management',
    description: 'Complete grocery management with shopping lists, pantry tracking, recipes, AI meal suggestions, and meal planning',
    icon: React.createElement(ShoppingCart, { size: 24 }),
    category: 'Home',
    widgetIds: [
      'stickernest.shopping-list',
      'stickernest.pantry',
      'stickernest.receipt-scanner',
      'stickernest.price-tracker',
      'stickernest.recipe-manager',
      'stickernest.ai-meal-suggester',
      'stickernest.meal-planner',
    ],
    accentColor: '#22c55e',
  },

  // ============================================
  // Quick Start & Essentials
  // ============================================
  {
    id: 'quick-start',
    name: 'Quick Start Kit',
    description: 'Essential standalone widgets to get started',
    icon: React.createElement(Zap, { size: 24 }),
    category: 'Essentials',
    widgetIds: [
      'stickernest.basic-text',
      'stickernest.notes',
      'stickernest.clock',
      'stickernest.weather',
    ],
    accentColor: '#10b981',
  },
  {
    id: 'dashboard-basics',
    name: 'Dashboard Basics',
    description: 'Data display → counter → progress bar',
    icon: React.createElement(BarChart3, { size: 24 }),
    category: 'Essentials',
    widgetIds: [
      'stickernest.data-display',
      'stickernest.counter',
      'stickernest.progress-bar',
    ],
    accentColor: '#f59e0b',
  },
  {
    id: 'wiki-workspace',
    name: 'Wiki Workspace',
    description: 'Navigator → Page Editor → Sticker renderer for knowledge bases',
    icon: React.createElement(FileText, { size: 24 }),
    category: 'Productivity',
    widgetIds: [
      'stickernest.wiki-navigator',
      'stickernest.wiki-page-editor',
      'stickernest.wiki-sticker',
    ],
    accentColor: '#8b5cf6',
  },
  {
    id: 'display-widgets',
    name: 'Display Widget Pack',
    description: 'Basic text → image sticker → quote → shelf',
    icon: React.createElement(Layers, { size: 24 }),
    category: 'Essentials',
    widgetIds: [
      'stickernest.basic-text',
      'stickernest.image-sticker',
      'stickernest.quote',
      'stickernest.shelf',
    ],
    accentColor: '#8b5cf6',
  },
  {
    id: 'fun-interactive',
    name: 'Fun & Interactive',
    description: 'Bubbles → bubble hunter → AI brain',
    icon: React.createElement(Sparkles, { size: 24 }),
    category: 'Essentials',
    widgetIds: [
      'stickernest.bubbles',
      'stickernest.bubble-hunter',
      'stickernest.ai-brain',
    ],
    accentColor: '#ec4899',
  },
];

// ============================================
// Helper Functions
// ============================================

/**
 * Get all pipeline presets
 */
export function getAllPipelinePresets(): PipelinePreset[] {
  return PIPELINE_PRESETS;
}

/**
 * Get pipeline presets by category
 */
export function getPipelinesByCategory(category: PipelineCategory): PipelinePreset[] {
  return PIPELINE_PRESETS.filter(p => p.category === category);
}

/**
 * Get pipeline preset by ID
 */
export function getPipelineById(id: string): PipelinePreset | undefined {
  return PIPELINE_PRESETS.find(p => p.id === id);
}

/**
 * Search pipeline presets by name, description, or category
 */
export function searchPipelines(query: string): PipelinePreset[] {
  const lowerQuery = query.toLowerCase();
  return PIPELINE_PRESETS.filter(p =>
    p.name.toLowerCase().includes(lowerQuery) ||
    p.description.toLowerCase().includes(lowerQuery) ||
    p.category.toLowerCase().includes(lowerQuery)
  );
}

/**
 * Get all unique pipeline categories
 */
export function getPipelineCategories(): PipelineCategory[] {
  return [...new Set(PIPELINE_PRESETS.map(p => p.category))];
}

/**
 * Get pipelines containing a specific widget
 */
export function getPipelinesWithWidget(widgetId: string): PipelinePreset[] {
  return PIPELINE_PRESETS.filter(p => p.widgetIds.includes(widgetId));
}

export default {
  PIPELINE_PRESETS,
  getAllPipelinePresets,
  getPipelinesByCategory,
  getPipelineById,
  searchPipelines,
  getPipelineCategories,
  getPipelinesWithWidget,
};

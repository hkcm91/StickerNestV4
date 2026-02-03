/**
 * Widget Lab V2 Constants
 *
 * Demo widget configurations, layout constants, and registry widget IDs.
 */

export const DEMO_PIPELINE_NAME = 'Widget Lab Demo Pipeline';

export const DEMO_WIDGET_FOLDERS: Record<string, string> = {
  'pipeline-test-button': 'pipeline-button',
  'pipeline-test-timer': 'pipeline-timer',
  'pipeline-test-progressbar': 'pipeline-progressbar',
  'pipeline-test-text': 'pipeline-text',
  'test-color-sender': 'color-sender',
  'test-color-receiver': 'color-receiver',
  'test-ping-sender': 'ping-sender',
  'test-ping-receiver': 'ping-receiver',
};

export const DEMO_WIDGET_IDS = {
  timer: 'pipeline-test-timer',
  progress: 'pipeline-test-progressbar',
  text: 'pipeline-test-text',
} as const;

export const DEMO_LAYOUT = {
  timer: { x: 120, y: 140 },
  progress: { x: 420, y: 140 },
  text: { x: 740, y: 140 },
} as const;

export const REGISTRY_WIDGET_IDS = [
  'ai-chat-organizer',
  'ai-note-organizer-pipeline',
  'ai-widget-generator',
  'api-settings-widget',
  'button-deck',
  'canvas-bg-color',
  'canvas-bg-pattern',
  'canvas-dimension-listener',
  'canvas-filters',
  'canvas-grid',
  'color-receiver',
  'color-sender',
  'cursor-tracker',
  'echo-widget',
  'event-flooder',
  'farm-crop-plot',
  'farm-seed-bag',
  'farm-sprinkler',
  'farm-stats',
  'farm-weather',
  'folder-widget',
  'gallery-widget',
  'game-character',
  'gradient-maker',
  'identity-debugger',
  'image-crop-mask',
  'image-editor',
  'image-tool',
  'isometric-grid',
  'latency-simulator',
  'link-button',
  'lora-training-widget',
  'message-receiver',
  'message-sender',
  'notes-database-widget',
  'ocr-widget',
  'photobooth-widget',
  'photo-generation-widget',
  'ping-receiver',
  'ping-sender',
  'pipeline-button',
  'pipeline-progressbar',
  'pipeline-text',
  'pipeline-timer',
  'pipeline-visualizer',
  'polaroid-widget',
  'preview-player-widget',
  'prompt-options-widget',
  'random-state-mutator',
  'sandbox-breaker',
  'shape-generator',
  'shape-tool',
  'slideshow-widget',
  'speech-to-text-widget',
  'spotify-playlist-widget',
  'sprite-manager',
  'state-mirror',
  'stress-generator',
  'tamagotchi-hub',
  'tamagotchi-moodlet',
  'tamagotchi-pet',
  'tamagotchi-todo',
  'text-editor',
  'text-effects',
  'text-styles',
  'text-tool',
  'transport-monitor',
  'type-receiver',
  'type-sender',
  'vector-editor',
  'video-generation-widget',
  'voice-notes-widget',
  'word-processor-widget',
  'youtube-playlist-widget',
] as const;

export type DemoStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface PanelSizes {
  outliner: number;
  inspector: number;
  console: number;
  assistant: number;
}

export interface PanelCollapsedState {
  outliner: boolean;
  inspector: boolean;
  console: boolean;
  assistant: boolean;
}

export const DEFAULT_PANEL_SIZES: PanelSizes = {
  outliner: 260,
  inspector: 320,
  console: 200,
  assistant: 340,
};

export const DEFAULT_PANEL_COLLAPSED: PanelCollapsedState = {
  outliner: false,
  inspector: false,
  console: false,
  assistant: false,
};

/** Width of collapsed panel tabs */
export const COLLAPSED_PANEL_WIDTH = 32;

/** Panel size constraints */
export const PANEL_CONSTRAINTS = {
  outliner: { min: 180, max: 450 },
  inspector: { min: 240, max: 520 },
  console: { min: 80, max: 450 },
  assistant: { min: 280, max: 550 },
} as const;

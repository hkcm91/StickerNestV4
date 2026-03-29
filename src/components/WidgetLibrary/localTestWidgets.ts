/**
 * StickerNest v2 - Local Test Widgets
 *
 * Local test widget definitions for dev mode.
 * Migrated from the legacy WidgetLibrary.tsx single-file component.
 */

export interface LocalWidget {
    id: string;
    name: string;
    category: string;
}

// Local test widgets for dev mode - exported for use in StickerPropertiesPanel
export const LOCAL_TEST_WIDGETS: LocalWidget[] = [
    // Canvas Elements - appear directly on canvas
    { id: 'text-block', name: 'Text Block', category: 'element' },
    { id: 'shape-element', name: 'Shape', category: 'element' },
    { id: 'button-element', name: 'Button', category: 'element' },
    // AI Tools
    { id: 'ai-widget-generator', name: 'AI Widget Generator', category: 'ai' },
    // Design Editors - style the canvas elements
    { id: 'text-styles', name: 'Text Styles', category: 'design' },
    { id: 'text-effects', name: 'Text Effects', category: 'design' },
    { id: 'shape-generator', name: 'Shape Generator', category: 'design' },
    { id: 'link-button', name: 'Link Button', category: 'design' },
    { id: 'image-crop-mask', name: 'Image Crop & Mask', category: 'design' },
    { id: 'gradient-maker', name: 'Gradient Maker', category: 'design' },
    { id: 'image-tool', name: 'Image Tool', category: 'design' },
    { id: 'shape-tool', name: 'Shape Tool', category: 'design' },
    { id: 'text-tool', name: 'Text Tool', category: 'design' },
    // Canvas Control Widgets
    { id: 'canvas-bg-color', name: 'Canvas Background Color', category: 'canvas' },
    { id: 'canvas-bg-pattern', name: 'Canvas Background Pattern', category: 'canvas' },
    { id: 'canvas-filters', name: 'Canvas Filters', category: 'canvas' },
    { id: 'canvas-grid', name: 'Canvas Grid Controller', category: 'canvas' },
    // Organization - folders and file management
    { id: 'folder-widget', name: 'Folder Manager', category: 'organization' },
    // Project Management Ecosystem (interconnected widgets)
    { id: 'project-tracker', name: 'Project Tracker', category: 'ecosystem' },
    { id: 'time-tracker', name: 'Time Tracker', category: 'ecosystem' },
    { id: 'notes-widget', name: 'Task Notes', category: 'ecosystem' },
    { id: 'notification-center', name: 'Notification Center', category: 'ecosystem' },
    { id: 'activity-feed', name: 'Activity Feed', category: 'ecosystem' },
    // Gallery & Photo widgets (interconnected)
    { id: 'gallery-widget', name: 'Gallery', category: 'gallery' },
    { id: 'polaroid-widget', name: 'Polaroid', category: 'gallery' },
    { id: 'photobooth-widget', name: 'Photobooth Strip', category: 'gallery' },
    { id: 'slideshow-widget', name: 'Slideshow', category: 'gallery' },
    { id: 'youtube-playlist-widget', name: 'YouTube Playlist', category: 'gallery' },
    { id: 'spotify-playlist-widget', name: 'Spotify Playlist', category: 'gallery' },
    { id: 'preview-player-widget', name: 'Preview Player', category: 'gallery' },
    // Complex standalone widgets
    { id: 'dashboard-analytics', name: 'Analytics Dashboard', category: 'dashboard' },
    { id: 'chat-room', name: 'Chat Room', category: 'social' },
    { id: 'kanban-board', name: 'Kanban Board', category: 'productivity' },
    { id: 'sticky-notes-widget', name: 'Sticky Notes', category: 'productivity' },
    { id: 'word-processor-widget', name: 'Word Processor', category: 'productivity' },
    // Farming simulation
    { id: 'farm-crop-plot', name: 'Crop Plot', category: 'farming' },
    { id: 'farm-seed-bag', name: 'Seed Bag', category: 'farming' },
    { id: 'farm-weather', name: 'Weather Station', category: 'farming' },
    { id: 'farm-stats', name: 'Farm Stats', category: 'farming' },
    { id: 'farm-sprinkler', name: 'Water Sprinkler', category: 'farming' },
    // Game Development
    { id: 'isometric-grid', name: 'Isometric Grid', category: 'game' },
    { id: 'game-character', name: 'Game Character', category: 'game' },
    // Pipeline test widgets
    { id: 'pipeline-button', name: 'Pipeline Button', category: 'pipeline' },
    { id: 'pipeline-text', name: 'Pipeline Text', category: 'pipeline' },
    { id: 'pipeline-timer', name: 'Pipeline Timer', category: 'pipeline' },
    { id: 'pipeline-progressbar', name: 'Pipeline Progress', category: 'pipeline' },
    { id: 'pipeline-visualizer', name: 'Pipeline Visualizer', category: 'pipeline' },
    // Type system test widgets
    { id: 'type-sender', name: 'Type Sender', category: 'pipeline' },
    { id: 'type-receiver', name: 'Type Receiver', category: 'pipeline' },
    // Cross-canvas messaging test widgets
    { id: 'message-sender', name: 'Message Sender', category: 'pipeline' },
    { id: 'message-receiver', name: 'Message Receiver', category: 'pipeline' },
    // Debug & monitoring widgets
    { id: 'identity-debugger', name: 'Identity Debugger', category: 'debug' },
    { id: 'transport-monitor', name: 'Transport Monitor', category: 'debug' },
    { id: 'echo-widget', name: 'Echo Widget', category: 'debug' },
    // Stress test widgets
    { id: 'event-flooder', name: 'Event Flooder', category: 'stress' },
    { id: 'latency-simulator', name: 'Latency Simulator', category: 'stress' },
    { id: 'random-state-mutator', name: 'Random State Mutator', category: 'stress' },
    { id: 'stress-generator', name: 'Stress Generator', category: 'stress' },
    { id: 'sandbox-breaker', name: 'Sandbox Breaker', category: 'stress' },
    // Utility widgets
    { id: 'canvas-dimension-listener', name: 'Canvas Dimensions', category: 'utility' },
    { id: 'cursor-tracker', name: 'Cursor Tracker', category: 'utility' },
    { id: 'state-mirror', name: 'State Mirror', category: 'utility' },
    { id: 'buttonpad', name: 'Button Pad', category: 'utility' },
    { id: 'button-deck', name: 'Button Deck', category: 'utility' },
    // Editor widgets (nested/parent-child)
    { id: 'text-editor', name: 'Text Editor', category: 'editor' },
    { id: 'vector-editor', name: 'Vector Editor', category: 'editor' },
    { id: 'image-editor', name: 'Image Editor', category: 'editor' },
    // Vector Graphics Ecosystem
    { id: 'vector-canvas', name: 'Vector Canvas', category: 'vector' },
    { id: 'shape-spawner', name: 'Shape Spawner', category: 'vector' },
    { id: 'vector-color-picker', name: 'Color Picker', category: 'vector' },
    { id: 'vector-transform', name: 'Transform Tool', category: 'vector' },
    { id: 'vector-style-panel', name: 'Style Panel', category: 'vector' },
    { id: 'vector-layers', name: 'Layer Manager', category: 'vector' },
    { id: 'vector-export', name: 'SVG Export', category: 'vector' },
    { id: 'drop-shadow-control', name: 'Drop Shadow Control', category: 'vector' },
    // Basic test widgets
    { id: 'color-sender', name: 'Color Picker', category: 'test' },
    { id: 'color-receiver', name: 'Color Display', category: 'test' },
    { id: 'ping-sender', name: 'Ping Sender', category: 'test' },
    { id: 'ping-receiver', name: 'Ping Receiver', category: 'test' },
    // Creative Suite
    { id: 'filter-overlay', name: 'Filter Overlay', category: 'creative' },
    { id: 'synth-master', name: 'Synth Master', category: 'creative' },
    { id: 'effect-glitch', name: 'Glitch Effect', category: 'creative' },
    { id: 'source-audio', name: 'Audio Source', category: 'creative' },
    { id: 'source-video', name: 'Video Source', category: 'creative' },
    // AI & Generation
    { id: 'lora-training-widget', name: 'LoRA Trainer', category: 'ai' },
    { id: 'photo-generation-widget', name: 'Photo Generator', category: 'ai' },
    { id: 'video-generation-widget', name: 'Video Generator', category: 'ai' },
    { id: 'prompt-options-widget', name: 'Prompt Options', category: 'ai' },
    { id: 'api-settings-widget', name: 'API Settings', category: 'ai' },
    // Productivity
    { id: 'word-processor-widget', name: 'Word Processor', category: 'productivity' },
    // Design
    { id: 'sprite-manager', name: 'Sprite Manager', category: 'design' },
];

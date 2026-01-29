/**
 * StickerNest v4 - Creative Widget Manifests
 *
 * Manifests for drawing, image editing, color tools, and creative widgets.
 *
 * @module creativeManifests
 */

import type { WidgetManifestV4, SlotDefinition } from '../../types/hierarchy';

// =============================================================================
// HELPER
// =============================================================================

const slot = (
  id: string,
  name: string,
  direction: 'input' | 'output',
  type: string,
  options: Partial<SlotDefinition> = {}
): SlotDefinition => ({
  id,
  name,
  direction,
  type,
  cardinality: options.cardinality ?? 'optional',
  ...options,
});

// =============================================================================
// DRAWING CANVAS WIDGET
// =============================================================================

export const drawingCanvasManifest: WidgetManifestV4 = {
  id: 'sn:drawing-canvas',
  name: 'Drawing Canvas',
  version: '4.0.0',
  description: 'Freehand drawing with brushes, colors, and layers.',

  category: 'drawing',
  additionalCategories: ['brush', 'canvas'],
  tags: ['draw', 'paint', 'sketch', 'art', 'brush', 'pencil'],

  kind: '2d',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
    container: true,
  },

  slots: [
    // INPUTS
    slot('brushColor', 'Brush Color', 'input', 'color', {
      description: 'Current brush color',
      suggestedCategories: ['color-picker'],
      group: 'Brush',
      defaultValue: '#000000',
    }),
    slot('brushSize', 'Brush Size', 'input', 'number', {
      description: 'Brush size in pixels',
      group: 'Brush',
      defaultValue: 5,
    }),
    slot('brushType', 'Brush Type', 'input', 'string', {
      description: 'pencil, marker, spray, eraser',
      group: 'Brush',
      defaultValue: 'pencil',
    }),
    slot('backgroundImage', 'Background', 'input', 'image', {
      description: 'Background image to draw over',
      suggestedCategories: ['image-display'],
      group: 'Canvas',
    }),
    slot('layers', 'Layers', 'input', 'object[]', {
      description: 'Layer data to restore',
      group: 'Data',
    }),
    slot('clear', 'Clear', 'input', 'trigger', {
      description: 'Clear the canvas',
      group: 'Actions',
    }),
    slot('undo', 'Undo', 'input', 'trigger', {
      description: 'Undo last stroke',
      group: 'Actions',
    }),

    // OUTPUTS
    slot('imageOutput', 'Image', 'output', 'image', {
      description: 'Current canvas as image',
      group: 'Export',
    }),
    slot('layersOutput', 'Layers Data', 'output', 'object[]', {
      description: 'Layer data for persistence',
      group: 'Data',
    }),
    slot('events', 'Drawing Events', 'output', 'event', {
      description: 'Events: strokeStart, strokeEnd, layerChanged',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/DrawingCanvasWidget.tsx',
  defaultSize: { width: 500, height: 400 },
  defaultState: { brushType: 'pencil', brushSize: 5, layers: [] },
};

// =============================================================================
// COLOR PICKER WIDGET
// =============================================================================

export const colorPickerManifest: WidgetManifestV4 = {
  id: 'sn:color-picker',
  name: 'Color Picker',
  version: '4.0.0',
  description: 'Advanced color picker with palettes and formats.',

  category: 'color-picker',
  additionalCategories: ['palette'],
  tags: ['color', 'picker', 'palette', 'hex', 'rgb', 'hsl'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('initialColor', 'Initial Color', 'input', 'color', {
      description: 'Starting color value',
      group: 'Color',
      defaultValue: '#3B82F6',
    }),
    slot('format', 'Format', 'input', 'string', {
      description: 'hex, rgb, hsl, or hsv',
      group: 'Config',
      defaultValue: 'hex',
    }),
    slot('showPalette', 'Show Palette', 'input', 'boolean', {
      description: 'Show saved color palette',
      group: 'Display',
      defaultValue: true,
    }),
    slot('palette', 'Palette Colors', 'input', 'color[]', {
      description: 'Saved palette colors',
      group: 'Data',
    }),

    // OUTPUTS
    slot('color', 'Selected Color', 'output', 'color', {
      description: 'Currently selected color',
      group: 'Color',
    }),
    slot('colorHex', 'Hex', 'output', 'string', {
      description: 'Color as hex string',
      group: 'Formats',
    }),
    slot('colorRgb', 'RGB', 'output', 'object', {
      description: 'Color as {r, g, b}',
      group: 'Formats',
    }),
    slot('colorHsl', 'HSL', 'output', 'object', {
      description: 'Color as {h, s, l}',
      group: 'Formats',
    }),
    slot('events', 'Color Events', 'output', 'event', {
      description: 'Events: colorChanged, paletteUpdated',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ColorPickerWidget.tsx',
  defaultSize: { width: 250, height: 300 },
  defaultState: { color: '#3B82F6', format: 'hex' },
};

// =============================================================================
// GRADIENT EDITOR WIDGET
// =============================================================================

export const gradientEditorManifest: WidgetManifestV4 = {
  id: 'sn:gradient-editor',
  name: 'Gradient Editor',
  version: '4.0.0',
  description: 'Create and edit gradients with multiple color stops.',

  category: 'gradient',
  additionalCategories: ['color-picker'],
  tags: ['gradient', 'color', 'stops', 'linear', 'radial'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('stops', 'Color Stops', 'input', 'object[]', {
      description: 'Gradient color stops',
      group: 'Gradient',
      defaultValue: [
        { color: '#3B82F6', position: 0 },
        { color: '#8B5CF6', position: 100 },
      ],
    }),
    slot('type', 'Gradient Type', 'input', 'string', {
      description: 'linear, radial, or conic',
      group: 'Config',
      defaultValue: 'linear',
    }),
    slot('angle', 'Angle', 'input', 'number', {
      description: 'Gradient angle (for linear)',
      group: 'Config',
      defaultValue: 90,
    }),

    // OUTPUTS
    slot('gradient', 'Gradient', 'output', 'gradient', {
      description: 'The gradient value',
      group: 'Output',
    }),
    slot('cssValue', 'CSS Value', 'output', 'string', {
      description: 'CSS gradient string',
      group: 'Output',
    }),
    slot('events', 'Gradient Events', 'output', 'event', {
      description: 'Events: stopAdded, stopRemoved, gradientChanged',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/GradientEditorWidget.tsx',
  defaultSize: { width: 300, height: 200 },
  defaultState: { type: 'linear', angle: 90 },
};

// =============================================================================
// IMAGE EDITOR WIDGET
// =============================================================================

export const imageEditorManifest: WidgetManifestV4 = {
  id: 'sn:image-editor',
  name: 'Image Editor',
  version: '4.0.0',
  description: 'Image editing with filters, crop, and adjustments.',

  category: 'image-editor',
  additionalCategories: ['filter', 'crop'],
  tags: ['image', 'edit', 'filter', 'crop', 'adjust', 'photo'],

  kind: '2d',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('sourceImage', 'Source Image', 'input', 'image', {
      description: 'Image to edit',
      required: true,
      group: 'Source',
    }),
    slot('filter', 'Filter', 'input', 'string', {
      description: 'Apply filter: grayscale, sepia, blur, etc.',
      group: 'Adjustments',
    }),
    slot('brightness', 'Brightness', 'input', 'percentage', {
      description: 'Brightness adjustment',
      group: 'Adjustments',
      defaultValue: 100,
    }),
    slot('contrast', 'Contrast', 'input', 'percentage', {
      description: 'Contrast adjustment',
      group: 'Adjustments',
      defaultValue: 100,
    }),
    slot('saturation', 'Saturation', 'input', 'percentage', {
      description: 'Saturation adjustment',
      group: 'Adjustments',
      defaultValue: 100,
    }),
    slot('cropRect', 'Crop Area', 'input', 'rect', {
      description: 'Crop rectangle',
      group: 'Transform',
    }),
    slot('rotation', 'Rotation', 'input', 'number', {
      description: 'Rotation in degrees',
      group: 'Transform',
      defaultValue: 0,
    }),

    // OUTPUTS
    slot('editedImage', 'Edited Image', 'output', 'image', {
      description: 'The edited image',
      group: 'Output',
    }),
    slot('events', 'Editor Events', 'output', 'event', {
      description: 'Events: filterApplied, cropped, adjusted',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ImageEditorWidget.tsx',
  defaultSize: { width: 600, height: 450 },
  defaultState: { brightness: 100, contrast: 100, saturation: 100 },
};

// =============================================================================
// SHAPE TOOL WIDGET
// =============================================================================

export const shapeToolManifest: WidgetManifestV4 = {
  id: 'sn:shape-tool',
  name: 'Shape Tool',
  version: '4.0.0',
  description: 'Draw and manipulate vector shapes.',

  category: 'shape-tool',
  additionalCategories: ['vector'],
  tags: ['shape', 'vector', 'rectangle', 'circle', 'polygon'],

  kind: '2d',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
  },

  slots: [
    // INPUTS
    slot('shapeType', 'Shape Type', 'input', 'string', {
      description: 'rectangle, circle, polygon, star, arrow',
      group: 'Shape',
      defaultValue: 'rectangle',
    }),
    slot('fillColor', 'Fill Color', 'input', 'color', {
      description: 'Shape fill color',
      suggestedCategories: ['color-picker'],
      group: 'Style',
    }),
    slot('strokeColor', 'Stroke Color', 'input', 'color', {
      description: 'Shape stroke color',
      suggestedCategories: ['color-picker'],
      group: 'Style',
    }),
    slot('strokeWidth', 'Stroke Width', 'input', 'number', {
      description: 'Stroke width in pixels',
      group: 'Style',
      defaultValue: 2,
    }),
    slot('cornerRadius', 'Corner Radius', 'input', 'number', {
      description: 'Corner radius for rectangles',
      group: 'Shape',
      defaultValue: 0,
    }),
    slot('sides', 'Sides', 'input', 'integer', {
      description: 'Number of sides for polygon',
      group: 'Shape',
      defaultValue: 6,
    }),

    // OUTPUTS
    slot('shapeSvg', 'Shape SVG', 'output', 'svg', {
      description: 'Shape as SVG',
      group: 'Output',
    }),
    slot('bounds', 'Bounds', 'output', 'rect', {
      description: 'Shape bounding box',
      group: 'Geometry',
    }),
    slot('events', 'Shape Events', 'output', 'event', {
      description: 'Events: shapeChanged, clicked',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/ShapeToolWidget.tsx',
  defaultSize: { width: 200, height: 200 },
  defaultState: { shapeType: 'rectangle' },
};

// =============================================================================
// TEXT STYLING WIDGET
// =============================================================================

export const textStylingManifest: WidgetManifestV4 = {
  id: 'sn:text-styling',
  name: 'Text Styling',
  version: '4.0.0',
  description: 'Typography controls for fonts, sizes, and effects.',

  category: 'typography',
  additionalCategories: ['text-style'],
  tags: ['text', 'font', 'typography', 'style', 'formatting'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('text', 'Text', 'input', 'text', {
      description: 'Text to style',
      group: 'Content',
      defaultValue: 'Sample Text',
    }),
    slot('fontFamily', 'Font Family', 'input', 'string', {
      description: 'Font family name',
      group: 'Font',
      defaultValue: 'Inter',
    }),
    slot('fontSize', 'Font Size', 'input', 'number', {
      description: 'Font size in pixels',
      group: 'Font',
      defaultValue: 16,
    }),
    slot('fontWeight', 'Font Weight', 'input', 'number', {
      description: '100-900',
      group: 'Font',
      defaultValue: 400,
    }),
    slot('color', 'Color', 'input', 'color', {
      description: 'Text color',
      suggestedCategories: ['color-picker'],
      group: 'Style',
    }),
    slot('letterSpacing', 'Letter Spacing', 'input', 'number', {
      description: 'Letter spacing in pixels',
      group: 'Spacing',
      defaultValue: 0,
    }),
    slot('lineHeight', 'Line Height', 'input', 'number', {
      description: 'Line height multiplier',
      group: 'Spacing',
      defaultValue: 1.5,
    }),

    // OUTPUTS
    slot('styledText', 'Styled Text', 'output', 'richtext', {
      description: 'The styled text output',
      group: 'Output',
    }),
    slot('cssStyles', 'CSS Styles', 'output', 'object', {
      description: 'CSS style object',
      group: 'Output',
    }),
    slot('events', 'Text Events', 'output', 'event', {
      description: 'Events: styleChanged',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/TextStylingWidget.tsx',
  defaultSize: { width: 300, height: 150 },
  defaultState: { fontFamily: 'Inter', fontSize: 16 },
};

// =============================================================================
// STICKER CREATOR WIDGET
// =============================================================================

export const stickerCreatorManifest: WidgetManifestV4 = {
  id: 'sn:sticker-creator',
  name: 'Sticker Creator',
  version: '4.0.0',
  description: 'Create custom stickers with images, text, and effects.',

  category: 'sticker-maker',
  additionalCategories: ['image-editor'],
  tags: ['sticker', 'create', 'custom', 'emoji', 'badge'],

  kind: '2d',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
    container: true,
  },

  slots: [
    // INPUTS
    slot('baseImage', 'Base Image', 'input', 'image', {
      description: 'Base image for sticker',
      group: 'Content',
    }),
    slot('outline', 'Outline', 'input', 'object', {
      description: 'Outline settings',
      group: 'Style',
      defaultValue: { enabled: true, color: '#FFFFFF', width: 3 },
    }),
    slot('shadow', 'Shadow', 'input', 'object', {
      description: 'Shadow settings',
      group: 'Style',
    }),
    slot('shape', 'Shape', 'input', 'string', {
      description: 'circle, square, heart, star, custom',
      group: 'Shape',
      defaultValue: 'circle',
    }),
    slot('text', 'Text', 'input', 'text', {
      description: 'Text overlay',
      group: 'Content',
    }),

    // OUTPUTS
    slot('stickerImage', 'Sticker Image', 'output', 'image', {
      description: 'The final sticker image',
      group: 'Output',
    }),
    slot('stickerData', 'Sticker Data', 'output', 'object', {
      description: 'Sticker data for saving',
      group: 'Data',
    }),
    slot('events', 'Sticker Events', 'output', 'event', {
      description: 'Events: created, updated, exported',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/StickerCreatorWidget.tsx',
  defaultSize: { width: 400, height: 400 },
  defaultState: { shape: 'circle' },
};

// =============================================================================
// ANIMATION TIMELINE WIDGET
// =============================================================================

export const animationTimelineManifest: WidgetManifestV4 = {
  id: 'sn:animation-timeline',
  name: 'Animation Timeline',
  version: '4.0.0',
  description: 'Keyframe animation editor with timeline controls.',

  category: 'animation',
  additionalCategories: ['timeline'],
  tags: ['animation', 'keyframe', 'timeline', 'motion', 'tween'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('target', 'Target', 'input', 'widget_ref', {
      description: 'Widget to animate',
      group: 'Animation',
      required: true,
    }),
    slot('keyframes', 'Keyframes', 'input', 'object[]', {
      description: 'Keyframe data',
      group: 'Data',
    }),
    slot('duration', 'Duration', 'input', 'duration', {
      description: 'Total animation duration',
      group: 'Timing',
      defaultValue: 1000,
    }),
    slot('easing', 'Easing', 'input', 'string', {
      description: 'Easing function',
      group: 'Timing',
      defaultValue: 'easeInOut',
    }),
    slot('play', 'Play', 'input', 'trigger', {
      description: 'Start animation',
      group: 'Controls',
    }),
    slot('pause', 'Pause', 'input', 'trigger', {
      description: 'Pause animation',
      group: 'Controls',
    }),
    slot('seek', 'Seek', 'input', 'percentage', {
      description: 'Seek to position',
      group: 'Controls',
    }),

    // OUTPUTS
    slot('currentTime', 'Current Time', 'output', 'duration', {
      description: 'Current playback time',
      group: 'State',
    }),
    slot('progress', 'Progress', 'output', 'percentage', {
      description: 'Playback progress (0-1)',
      group: 'State',
    }),
    slot('isPlaying', 'Is Playing', 'output', 'boolean', {
      description: 'Whether animation is playing',
      group: 'State',
    }),
    slot('events', 'Animation Events', 'output', 'event', {
      description: 'Events: started, ended, keyframeReached',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/AnimationTimelineWidget.tsx',
  defaultSize: { width: 600, height: 200 },
  defaultState: { duration: 1000, easing: 'easeInOut' },
};

// =============================================================================
// ASSET BROWSER WIDGET
// =============================================================================

export const assetBrowserManifest: WidgetManifestV4 = {
  id: 'sn:asset-browser',
  name: 'Asset Browser',
  version: '4.0.0',
  description: 'Browse and manage creative assets.',

  category: 'asset-library',
  additionalCategories: ['file-browser'],
  tags: ['assets', 'browse', 'library', 'images', 'files'],

  kind: 'hybrid',
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
  },

  slots: [
    // INPUTS
    slot('source', 'Source', 'input', 'widget_ref', {
      description: 'Asset source (database, folder, URL)',
      suggestedCategories: ['database-bridge', 'folder-picker'],
      group: 'Source',
    }),
    slot('filter', 'Filter', 'input', 'string', {
      description: 'Filter by type or tag',
      group: 'Display',
    }),
    slot('viewMode', 'View Mode', 'input', 'string', {
      description: 'grid, list, or compact',
      group: 'Display',
      defaultValue: 'grid',
    }),
    slot('sortBy', 'Sort By', 'input', 'string', {
      description: 'name, date, size, or type',
      group: 'Display',
      defaultValue: 'name',
    }),

    // OUTPUTS
    slot('selectedAsset', 'Selected Asset', 'output', 'asset', {
      description: 'Currently selected asset',
      group: 'Selection',
    }),
    slot('selectedAssets', 'Selected Assets', 'output', 'asset[]', {
      description: 'Multiple selected assets',
      group: 'Selection',
    }),
    slot('assetUrl', 'Asset URL', 'output', 'url', {
      description: 'URL of selected asset',
      group: 'Selection',
    }),
    slot('events', 'Browser Events', 'output', 'event', {
      description: 'Events: selected, doubleClicked, uploaded, deleted',
      cardinality: 'multiple',
      group: 'Events',
    }),
  ],

  entry: 'widgets/builtin/AssetBrowserWidget.tsx',
  defaultSize: { width: 500, height: 400 },
  defaultState: { viewMode: 'grid', sortBy: 'name' },
};

// =============================================================================
// EXPORT ALL
// =============================================================================

export const creativeManifests: WidgetManifestV4[] = [
  drawingCanvasManifest,
  colorPickerManifest,
  gradientEditorManifest,
  imageEditorManifest,
  shapeToolManifest,
  textStylingManifest,
  stickerCreatorManifest,
  animationTimelineManifest,
  assetBrowserManifest,
];

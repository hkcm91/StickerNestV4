# Widget Manifest Guide

**Version:** 2.1.0
**Date:** 2026-01-29

This guide explains how to create widget manifests for StickerNest. It's designed for both human developers and AI systems that auto-generate manifests.

---

## Quick Reference

```typescript
interface WidgetManifest {
  // Required
  id: string;           // 'sn:widget-name' or 'user:widget-name'
  name: string;         // Human-readable name
  version: string;      // Semver: '1.0.0'
  kind: WidgetKind;     // '2d' | '3d' | 'audio' | 'video' | 'hybrid'
  entry: string;        // Path to widget code
  inputs: Record<string, WidgetInputSchema>;
  outputs: Record<string, WidgetOutputSchema>;
  capabilities: WidgetCapabilities;

  // Discovery (important for store/library)
  category?: WidgetCategory;      // Primary: 'display' | 'create' | 'data' | 'logic' | 'layout' | 'connect' | 'world'
  secondaryCategory?: WidgetCategory;  // Optional secondary
  description?: string;           // For search and AI context
  tags?: string[];               // Max 10 keywords

  // Optional
  author?: string;
  size?: WidgetSizeConfig;
  stateSchema?: WidgetStateSchema;
  permissions?: string[];
}
```

---

## Categories (Choose One Primary)

| Category | Use When Widget... | Examples |
|----------|-------------------|----------|
| `display` | Shows or plays content | Sprite, Video Player, Stats Bar, Card |
| `create` | Makes or edits content | Drawing Canvas, Image Editor, Wiki Editor |
| `data` | Stores, browses, or queries data | Inventory, Wiki Navigator, Database |
| `logic` | Controls or automates behavior | Timer, AI Brain, Button, Trigger Zone |
| `layout` | Organizes other widgets | Container, Tab Panel, Grid, Storybook |
| `connect` | Bridges external sources | Notion Sync, API Connector, OAuth |
| `world` | Affects scene/environment | Lighting, Weather, Physics Zone |

### Decision Tree

```
Does the widget primarily...
├── Show/play something? → display
├── Create/edit content? → create
├── Store/browse/query data? → data
├── Control behavior or timing? → logic
├── Hold/organize other widgets? → layout
├── Connect to external services? → connect
└── Affect the scene environment? → world
```

### Secondary Category

If your widget spans two categories, use `secondaryCategory`:

```typescript
// Wiki Editor: primarily creates/edits, but also browses data
category: 'create',
secondaryCategory: 'data',
```

---

## Capabilities

Capabilities provide additional filtering and describe widget behavior:

```typescript
capabilities: {
  // Required
  draggable: true,        // Can be moved on canvas
  resizable: true,        // Can be resized

  // Optional interaction
  rotatable: false,       // Can be rotated
  container: false,       // Can hold child widgets

  // Optional content
  createsContent: false,  // Creates new data (drawing, recording)
  editsContent: false,    // Modifies existing data
  playsMedia: false,      // Plays audio/video with controls

  // Optional data
  persistent: false,      // Saves data across sessions
  queryable: false,       // Can be queried by other widgets
  emitsEvents: false,     // Emits events others can listen to

  // Optional runtime
  realtime: false,        // Needs 60fps updates
  aiPowered: false,       // Uses AI/ML
  requiresAuth: false,    // Needs user login
  sandboxed: false,       // Runs in iframe sandbox

  // Optional platform
  supports2d: true,       // Works on 2D canvas (default)
  supports3d: false,      // Works in 3D/spatial mode
  supportsAudio: false,   // Has audio output
  supportsMobile: true,   // Touch-friendly
  supportsXR: false,      // VR/AR compatible
}
```

---

## Tags (Max 10)

Tags help users find your widget through search. Guidelines:

1. **Lowercase with hyphens**: `wiki-editor` not `Wiki Editor`
2. **Include synonyms**: Users search differently
3. **Include domain hints**: `game`, `creative`, `productivity`
4. **Be specific**: `sprite-animation` not just `animation`

```typescript
// Good tags for a wiki navigator
tags: ['wiki', 'navigation', 'search', 'documentation', 'knowledge-base', 'tree-view', 'productivity']

// Good tags for a drawing canvas
tags: ['draw', 'paint', 'sketch', 'art', 'brush', 'canvas', 'creative', 'image']
```

---

## Inputs and Outputs (Ports)

Ports define how widgets connect in pipelines. Use semantic types from `portTypes.ts`.

### Common Port Types

| Type | Description |
|------|-------------|
| `string`, `text` | Plain text |
| `number`, `integer`, `float` | Numeric values |
| `boolean` | True/false |
| `image` | Image data or URL |
| `audio` | Audio data or URL |
| `video` | Video data or URL |
| `color` | Color value |
| `trigger` | Event signal (no data) |
| `object` | Generic object |
| `any` | Accepts anything |

### Input Schema

```typescript
inputs: {
  data: {
    type: 'object',
    portType: 'wiki-page',    // Semantic type for compatibility
    description: 'The wiki page to display',
    required: true,
  },
  theme: {
    type: 'string',
    portType: 'color',
    description: 'Theme color',
    required: false,
    default: '#3B82F6',
  },
}
```

### Output Schema

```typescript
outputs: {
  selectedItem: {
    type: 'object',
    portType: 'wiki-page',
    description: 'The currently selected page',
  },
  onSelect: {
    type: 'void',
    portType: 'trigger',
    description: 'Fired when user selects a page',
  },
}
```

---

## Complete Examples

### Example 1: Wiki Navigator (Data + Browse)

```typescript
export const manifest: WidgetManifest = {
  id: 'sn:wiki-navigator',
  name: 'Wiki Navigator',
  version: '1.0.0',
  description: 'Browse and search wiki pages with tree navigation',

  category: 'data',
  secondaryCategory: 'display',
  tags: ['wiki', 'navigation', 'search', 'documentation', 'tree-view', 'browse'],

  kind: '2d',
  entry: './WikiNavigatorWidget.tsx',

  inputs: {
    database: {
      type: 'object',
      portType: 'wiki-database',
      description: 'Wiki database connection',
      required: true,
    },
  },
  outputs: {
    selectedPage: {
      type: 'object',
      portType: 'wiki-page',
      description: 'Currently selected page',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    persistent: true,
    queryable: true,
  },

  size: {
    width: 300,
    height: 400,
    minWidth: 200,
    minHeight: 300,
  },
};
```

### Example 2: Drawing Canvas (Create)

```typescript
export const manifest: WidgetManifest = {
  id: 'sn:drawing-canvas',
  name: 'Drawing Canvas',
  version: '1.0.0',
  description: 'Freehand drawing with brushes, colors, and layers',

  category: 'create',
  tags: ['draw', 'paint', 'sketch', 'art', 'brush', 'canvas', 'creative'],

  kind: '2d',
  entry: './DrawingCanvas.tsx',

  inputs: {
    brush: {
      type: 'object',
      portType: 'brush-settings',
      description: 'Brush configuration',
      required: false,
    },
    color: {
      type: 'string',
      portType: 'color',
      description: 'Drawing color',
      default: '#000000',
    },
  },
  outputs: {
    image: {
      type: 'string',
      portType: 'image',
      description: 'Canvas image as data URL',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    createsContent: true,
    editsContent: true,
    persistent: true,
    supportsMobile: true,
  },

  size: {
    width: 600,
    height: 400,
    minWidth: 300,
    minHeight: 200,
  },
};
```

### Example 3: Timer (Logic)

```typescript
export const manifest: WidgetManifest = {
  id: 'sn:timer',
  name: 'Timer',
  version: '1.0.0',
  description: 'Countdown timer that triggers events when complete',

  category: 'logic',
  tags: ['timer', 'countdown', 'automation', 'trigger', 'time', 'schedule'],

  kind: '2d',
  entry: './TimerWidget.tsx',

  inputs: {
    duration: {
      type: 'number',
      description: 'Duration in seconds',
      default: 60,
    },
    start: {
      type: 'void',
      portType: 'trigger',
      description: 'Start the timer',
    },
    stop: {
      type: 'void',
      portType: 'trigger',
      description: 'Stop the timer',
    },
  },
  outputs: {
    onComplete: {
      type: 'void',
      portType: 'trigger',
      description: 'Fired when timer completes',
    },
    remaining: {
      type: 'number',
      description: 'Seconds remaining',
    },
  },

  capabilities: {
    draggable: true,
    resizable: true,
    realtime: true,
    emitsEvents: true,
  },

  size: {
    width: 200,
    height: 100,
  },
};
```

---

## AI Manifest Generation

When auto-generating manifests, follow this process:

1. **Analyze the widget code** to understand its purpose
2. **Choose primary category** based on the decision tree above
3. **Add secondary category** only if widget clearly spans two categories
4. **Generate tags** from widget name, description, and functionality
5. **Infer capabilities** from code analysis:
   - Look for `localStorage` or `IndexedDB` → `persistent: true`
   - Look for `requestAnimationFrame` or game loops → `realtime: true`
   - Look for `fetch` to AI APIs → `aiPowered: true`
   - Look for `<canvas>` drawing code → `createsContent: true`
6. **Define ports** based on component props and events

### AI Prompt Template

```
Analyze this widget and generate a manifest:

Widget Code:
[code here]

Generate a WidgetManifest with:
- Appropriate category from: display, create, data, logic, layout, connect, world
- Up to 10 relevant tags
- Inputs/outputs based on the widget's data flow
- Capabilities based on behavior analysis
```

---

## File Location

Manifests should live with their widgets:

```
/src/widgets/builtin/wiki/
├── WikiNavigatorWidget/
│   ├── manifest.ts          ← Manifest lives here
│   ├── WikiNavigatorWidget.tsx
│   ├── styles.css
│   └── index.ts
└── WikiPageEditorWidget/
    ├── manifest.ts
    └── ...
```

---

## Validation

Before publishing, ensure:

- [ ] `id` follows format: `sn:name` (official) or `user:name` (user-created)
- [ ] `category` is one of the 7 valid categories
- [ ] `tags` has 10 or fewer items
- [ ] `tags` are lowercase with hyphens
- [ ] `inputs` and `outputs` have `description` fields
- [ ] `capabilities.draggable` and `capabilities.resizable` are set
- [ ] `size` has reasonable defaults
- [ ] `description` clearly explains what the widget does

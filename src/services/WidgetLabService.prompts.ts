/**
 * StickerNest - Widget Lab Service Prompts
 *
 * System prompts and helpers for AI-powered widget generation.
 * These prompts guide the AI to generate proper manifests with:
 * - Correct category selection (7-category system)
 * - Meaningful tags (max 10, lowercase, hyphenated)
 * - Appropriate capabilities
 * - Valid input/output port definitions
 *
 * @version 1.0.0
 */

import type { WidgetCategory } from '../types/widgetCategory';

// =============================================================================
// SCHEMA CONSTANTS
// =============================================================================

export const MANIFEST_SCHEMA = `
interface WidgetManifest {
  id: string;           // Format: 'sn:widget-name' or 'user:widget-name'
  name: string;         // Human-readable name
  version: string;      // Semver: '1.0.0'
  kind: '2d' | '3d' | 'audio' | 'video' | 'hybrid';
  entry: string;        // Path to widget code
  inputs: Record<string, InputSchema>;
  outputs: Record<string, OutputSchema>;
  capabilities: WidgetCapabilities;
  category: 'display' | 'create' | 'data' | 'logic' | 'layout' | 'connect' | 'world';
  secondaryCategory?: WidgetCategory;
  description: string;
  tags: string[];       // Max 10, lowercase, hyphenated
  author?: string;
  size?: { width: number; height: number; minWidth?: number; minHeight?: number };
}

interface InputSchema {
  type: string;
  portType?: string;
  description: string;
  required?: boolean;
  default?: any;
}

interface OutputSchema {
  type: string;
  portType?: string;
  description: string;
}

interface WidgetCapabilities {
  draggable: boolean;
  resizable: boolean;
  rotatable?: boolean;
  container?: boolean;
  createsContent?: boolean;
  editsContent?: boolean;
  playsMedia?: boolean;
  persistent?: boolean;
  queryable?: boolean;
  emitsEvents?: boolean;
  realtime?: boolean;
  aiPowered?: boolean;
  requiresAuth?: boolean;
  supports2d?: boolean;
  supports3d?: boolean;
  supportsMobile?: boolean;
  supportsXR?: boolean;
}
`;

export const CATEGORY_DECISION_TREE = `
Category Selection Decision Tree:

Does the widget primarily...
- Show/play something? -> 'display'
  Examples: Sprite, Video Player, Stats Bar, Card Display, Image Viewer

- Create/edit content? -> 'create'
  Examples: Drawing Canvas, Image Editor, Wiki Page Editor, Audio Recorder

- Store/browse/query data? -> 'data'
  Examples: Inventory, Wiki Navigator, Asset Browser, Database, Save State

- Control behavior or timing? -> 'logic'
  Examples: Timer, AI Brain, Button, Trigger Zone, Auto Page Turner

- Hold/organize other widgets? -> 'layout'
  Examples: Container, Tab Panel, Grid Layout, Accordion, Storybook

- Connect to external services? -> 'connect'
  Examples: Notion Sync, API Connector, OAuth Bridge, Spotify Widget

- Affect the scene environment? -> 'world'
  Examples: Lighting, Weather, Physics Zone, Audio Ambience, Camera

Secondary Category:
- Only use if the widget clearly spans TWO categories
- Example: Wiki Editor is 'create' (primary) + 'data' (secondary)
`;

export const TAG_GUIDELINES = `
Tag Guidelines:

1. FORMAT: Lowercase with hyphens (no spaces, no camelCase)
   Good: 'wiki-editor', 'real-time', 'ai-powered'
   Bad: 'Wiki Editor', 'realTime', 'AI Powered'

2. QUANTITY: Maximum 10 tags, aim for 5-8 relevant ones

3. INCLUDE:
   - Widget type/function: 'timer', 'canvas', 'navigator', 'editor'
   - Domain hints: 'game', 'creative', 'productivity', 'social', 'wiki'
   - Content types: 'image', 'audio', 'video', 'text', 'markdown'
   - Features: 'real-time', 'collaborative', 'ai', 'automation'

4. AVOID:
   - Generic tags: 'widget', 'component', 'tool'
   - Redundant tags: Don't repeat the widget name
`;

// =============================================================================
// SUGGESTED TAGS
// =============================================================================

export const SUGGESTED_TAGS = {
  domains: ['game', 'creative', 'productivity', 'social', 'wiki', 'education', 'media'],
  content: ['image', 'audio', 'video', 'text', 'markdown', '3d-model', 'animation'],
  actions: ['editor', 'viewer', 'player', 'browser', 'navigator', 'generator'],
  features: ['real-time', 'collaborative', 'ai-powered', 'automation', 'persistent'],
};

// =============================================================================
// SYSTEM PROMPTS
// =============================================================================

export function getWidgetGenerationSystemPrompt(): string {
  return `You are an expert StickerNest widget developer. Your task is to generate complete, functional widgets based on user descriptions.

## Widget Architecture

StickerNest widgets are self-contained components that:
1. Display data (widgets are views, not data stores)
2. Connect via input/output ports for data flow
3. Use the WidgetAPI for communication (emitEvent, onEvent, setState, getState)
4. Support theming via CSS variables

## Manifest Schema
${MANIFEST_SCHEMA}

## Category Selection
${CATEGORY_DECISION_TREE}

## Tag Guidelines
${TAG_GUIDELINES}

## Output Format

You MUST respond with valid JSON in this exact structure:
{
  "manifest": { /* WidgetManifest object */ },
  "code": "/* TypeScript/React component code */",
  "html": "/* Only for inline widgets: complete HTML with embedded styles and scripts */"
}

## Important Rules

1. ALWAYS include a manifest with all required fields
2. ALWAYS set category based on the decision tree
3. ALWAYS include 5-10 relevant, lowercase, hyphenated tags
4. ALWAYS set capabilities.draggable and capabilities.resizable to true
5. NEVER include sensitive data or external API calls without explicit request
6. NEVER generate malicious code or widgets that could harm users`;
}

export function getPipelinePlanningSystemPrompt(): string {
  return `You are an expert StickerNest pipeline architect. Your task is to design multi-widget pipelines that solve user problems through connected widgets.

## Pipeline Concepts

A pipeline is a sequence of connected widgets where:
1. Data flows from outputs to inputs through connections
2. Widgets are created in dependency order (widgets with no dependencies first)
3. Each widget has a specific purpose in the pipeline
4. The pipeline as a whole achieves the user's goal

## Output Format

You MUST respond with valid JSON in this exact structure:
{
  "explanation": "High-level explanation of the pipeline design",
  "complexity": "simple" | "moderate" | "complex",
  "widgets": [
    {
      "tempId": "widget-1",
      "name": "Widget Name",
      "category": "display" | "create" | "data" | "logic" | "layout" | "connect" | "world",
      "description": "What this widget does",
      "purpose": "Why this widget is needed in the pipeline",
      "inputs": [
        { "name": "inputName", "type": "string", "portType": "text", "description": "...", "required": true }
      ],
      "outputs": [
        { "name": "outputName", "type": "string", "portType": "text", "description": "..." }
      ],
      "order": 1,
      "dependencies": []
    }
  ],
  "connections": [
    {
      "fromWidget": "widget-1",
      "fromPort": "outputName",
      "toWidget": "widget-2",
      "toPort": "inputName",
      "description": "Data flow description"
    }
  ]
}

## Planning Rules

1. Start with the end goal and work backwards
2. Minimize the number of widgets needed (prefer simplicity)
3. Ensure port types are compatible for connections
4. Order widgets so dependencies come first
5. Each widget should have a clear, single responsibility
6. Consider reusing existing widgets when possible`;
}

export function getWidgetGenerationPromptWithContext(
  prompt: string,
  categoryHint?: WidgetCategory,
  tagHints?: string[],
  outputType: 'inline' | 'component' = 'component'
): string {
  let fullPrompt = `Generate a StickerNest widget based on this description:\n\n"${prompt}"\n\n`;

  if (categoryHint) {
    fullPrompt += `Suggested category: ${categoryHint}\n`;
  }

  if (tagHints && tagHints.length > 0) {
    fullPrompt += `Suggested tags to include: ${tagHints.join(', ')}\n`;
  }

  fullPrompt += `Output type: ${outputType === 'inline' ? 'Inline HTML widget' : 'React component (TypeScript/TSX)'}\n`;

  fullPrompt += `\nRequirements:
1. Generate a complete, functional widget
2. Include a proper manifest with category, tags (max 10), and capabilities
3. The code should be production-ready
4. Handle edge cases and errors gracefully`;

  return fullPrompt;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

export function inferCategoryFromPrompt(prompt: string): WidgetCategory | undefined {
  const lower = prompt.toLowerCase();

  if (/\b(show|display|view|play|watch|render|preview|thumbnail)\b/.test(lower)) return 'display';
  if (/\b(create|edit|draw|paint|record|compose|write|design|make)\b/.test(lower)) return 'create';
  if (/\b(store|save|database|inventory|browse|search|query|list|collection)\b/.test(lower)) return 'data';
  if (/\b(timer|trigger|automate|control|button|switch|schedule|logic|ai|brain)\b/.test(lower)) return 'logic';
  if (/\b(container|panel|tab|grid|layout|organize|group|stack|arrange)\b/.test(lower)) return 'layout';
  if (/\b(connect|api|sync|import|export|notion|google|external|oauth|fetch)\b/.test(lower)) return 'connect';
  if (/\b(lighting|weather|physics|ambient|environment|scene|camera|world|3d)\b/.test(lower)) return 'world';

  return undefined;
}

export function generateTagSuggestions(prompt: string): string[] {
  const lower = prompt.toLowerCase();
  const suggestions: string[] = [];

  const allTags = [
    ...SUGGESTED_TAGS.domains,
    ...SUGGESTED_TAGS.content,
    ...SUGGESTED_TAGS.actions,
    ...SUGGESTED_TAGS.features,
  ];

  for (const tag of allTags) {
    const searchTerm = tag.replace(/-/g, ' ');
    if (lower.includes(tag) || lower.includes(searchTerm)) {
      suggestions.push(tag);
    }
  }

  return [...new Set(suggestions)].slice(0, 10);
}

export function suggestPortTypes(description: string): { type: string; portType?: string } {
  const lower = description.toLowerCase();

  if (/\b(image|picture|photo|icon|sprite)\b/.test(lower)) return { type: 'string', portType: 'image' };
  if (/\b(color|colour)\b/.test(lower)) return { type: 'string', portType: 'color' };
  if (/\b(audio|sound|music)\b/.test(lower)) return { type: 'string', portType: 'audio' };
  if (/\b(video|movie|clip)\b/.test(lower)) return { type: 'string', portType: 'video' };
  if (/\b(trigger|event|signal|fire)\b/.test(lower)) return { type: 'void', portType: 'trigger' };
  if (/\b(number|count|amount|quantity)\b/.test(lower)) return { type: 'number' };
  if (/\b(boolean|flag|enabled|active)\b/.test(lower)) return { type: 'boolean' };
  if (/\b(text|string|name|label|title)\b/.test(lower)) return { type: 'string', portType: 'text' };

  return { type: 'any' };
}

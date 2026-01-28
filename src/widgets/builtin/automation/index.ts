/**
 * Automation Widgets
 *
 * Backend pipeline components for AI-powered design generation.
 * These widgets handle the processing logic and can be reused
 * across different project types (business cards, tarot, flyers, etc.)
 *
 * Widget Types:
 * - Automation Widgets: Processing pipeline (TemplateEngine, AIGenerator, Compositor)
 * - System Widgets: Pipeline owner control panels (TemplateManager, AIConfigurator, PipelineController)
 */

import type { BuiltinWidget } from '../types';

// Automation Widget imports
import { TemplateEngineWidget } from './TemplateEngineWidget';
import { AIImageGeneratorWidget } from './AIImageGeneratorWidget';
import { CompositorWidget } from './CompositorWidget';
import { TemplateLoaderWidget } from './TemplateLoaderWidget';

// System Widget imports (Pipeline Owner Control Panels)
import { TemplateManagerWidget } from './TemplateManagerWidget';
import { AIConfiguratorWidget } from './AIConfiguratorWidget';
import { PipelineControllerWidget } from './PipelineControllerWidget';

// Type exports
export * from './types';

// Reactive template engine exports
export * from './ReactiveTemplateEngine';

// Widget exports
export {
  // Automation Widgets
  TemplateEngineWidget,
  AIImageGeneratorWidget,
  CompositorWidget,
  TemplateLoaderWidget,
  // System Widgets
  TemplateManagerWidget,
  AIConfiguratorWidget,
  PipelineControllerWidget,
};

/**
 * Automation widgets registry (processing pipeline)
 */
export const AUTOMATION_WIDGETS: Record<string, BuiltinWidget> = {
  'stickernest.template-engine': TemplateEngineWidget,
  'stickernest.ai-image-generator': AIImageGeneratorWidget,
  'stickernest.compositor': CompositorWidget,
  'stickernest.template-loader': TemplateLoaderWidget,
};

/**
 * System widgets registry (pipeline owner control panels)
 */
export const SYSTEM_WIDGETS: Record<string, BuiltinWidget> = {
  'stickernest.template-manager': TemplateManagerWidget,
  'stickernest.ai-configurator': AIConfiguratorWidget,
  'stickernest.pipeline-controller': PipelineControllerWidget,
};

/**
 * All backend widgets (automation + system)
 */
export const ALL_BACKEND_WIDGETS: Record<string, BuiltinWidget> = {
  ...AUTOMATION_WIDGETS,
  ...SYSTEM_WIDGETS,
};

/**
 * All automation widget IDs (processing pipeline)
 */
export const AUTOMATION_WIDGET_IDS = [
  'stickernest.template-engine',
  'stickernest.ai-image-generator',
  'stickernest.compositor',
  'stickernest.template-loader',
] as const;

/**
 * System widget IDs (pipeline owner control panels)
 */
export const SYSTEM_WIDGET_IDS = [
  'stickernest.template-manager',
  'stickernest.ai-configurator',
  'stickernest.pipeline-controller',
] as const;

/**
 * All backend widget IDs
 */
export const ALL_BACKEND_WIDGET_IDS = [
  ...AUTOMATION_WIDGET_IDS,
  ...SYSTEM_WIDGET_IDS,
] as const;

/**
 * Automation Pipeline Preset
 *
 * AI-powered design generation pipeline connecting:
 * Template Loading → Template Processing → AI Generation → Composition
 * With system widgets for configuration and orchestration.
 */
export const AUTOMATION_PIPELINE_PRESET = {
  id: 'automation-design-pipeline',
  name: 'AI Design Generator',
  description: 'AI-powered design generation with templates, image generation, and composition',
  version: '1.0.0',
  widgets: ALL_BACKEND_WIDGET_IDS,
  connections: [
    // TemplateLoader → TemplateEngine (selected template triggers processing)
    {
      from: { widgetId: 'stickernest.template-loader', port: 'template.selected' },
      to: { widgetId: 'stickernest.template-engine', port: 'template.select' },
    },
    // TemplateEngine → AIImageGenerator (prompt ready triggers generation)
    {
      from: { widgetId: 'stickernest.template-engine', port: 'prompt.ready' },
      to: { widgetId: 'stickernest.ai-image-generator', port: 'prompt.generate' },
    },
    // TemplateEngine → AIImageGenerator (mask for inpainting)
    {
      from: { widgetId: 'stickernest.template-engine', port: 'mask.ready' },
      to: { widgetId: 'stickernest.ai-image-generator', port: 'mask.input' },
    },
    // AIImageGenerator → Compositor (generated image as base)
    {
      from: { widgetId: 'stickernest.ai-image-generator', port: 'image.generated' },
      to: { widgetId: 'stickernest.compositor', port: 'image.base' },
    },
    // TemplateLoader → Compositor (layout zones from template)
    {
      from: { widgetId: 'stickernest.template-loader', port: 'zones.computed' },
      to: { widgetId: 'stickernest.compositor', port: 'layout.zones' },
    },
    // TemplateManager → TemplateLoader (managed templates available)
    {
      from: { widgetId: 'stickernest.template-manager', port: 'template.selected' },
      to: { widgetId: 'stickernest.template-loader', port: 'template.select' },
    },
    // AIConfigurator → AIImageGenerator (configuration)
    {
      from: { widgetId: 'stickernest.ai-configurator', port: 'config.updated' },
      to: { widgetId: 'stickernest.ai-image-generator', port: 'config.provider' },
    },
    // PipelineController orchestration triggers
    {
      from: { widgetId: 'stickernest.pipeline-controller', port: 'trigger.templateEngine' },
      to: { widgetId: 'stickernest.template-engine', port: 'trigger.process' },
    },
    {
      from: { widgetId: 'stickernest.pipeline-controller', port: 'trigger.aiGeneration' },
      to: { widgetId: 'stickernest.ai-image-generator', port: 'trigger.generate' },
    },
    {
      from: { widgetId: 'stickernest.pipeline-controller', port: 'trigger.compositor' },
      to: { widgetId: 'stickernest.compositor', port: 'trigger.compose' },
    },
    // Compositor result back to PipelineController
    {
      from: { widgetId: 'stickernest.compositor', port: 'image.composed' },
      to: { widgetId: 'stickernest.pipeline-controller', port: 'data.composite' },
    },
  ],
  layout: {
    positions: [
      // System widgets (top row)
      { widgetId: 'stickernest.template-manager', x: 50, y: 50 },
      { widgetId: 'stickernest.ai-configurator', x: 500, y: 50 },
      { widgetId: 'stickernest.pipeline-controller', x: 950, y: 50 },
      // Automation widgets (bottom row - processing flow)
      { widgetId: 'stickernest.template-loader', x: 50, y: 350 },
      { widgetId: 'stickernest.template-engine', x: 300, y: 350 },
      { widgetId: 'stickernest.ai-image-generator', x: 550, y: 350 },
      { widgetId: 'stickernest.compositor', x: 800, y: 350 },
    ],
  },
};

/**
 * Get all automation widget manifests
 */
export function getAutomationManifests() {
  return Object.values(AUTOMATION_WIDGETS).map(w => w.manifest);
}

/**
 * Check if a widget ID is an automation widget
 */
export function isAutomationWidget(id: string): boolean {
  return id in AUTOMATION_WIDGETS;
}

/**
 * Widget Lab V2 Utilities
 *
 * Pure utility functions for widget lab operations including:
 * - ID generation and validation
 * - Manifest fetching and caching
 * - Port building from manifests
 * - Bounds computation for pipelines and widgets
 * - Position calculations
 */

import type { Pipeline, PipelineNode, PipelinePort, WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import {
  DEMO_WIDGET_FOLDERS,
  DEMO_WIDGET_IDS,
  DEMO_LAYOUT,
  DEMO_PIPELINE_NAME,
} from './widgetLabConstants';

// =============================================================================
// ID UTILITIES
// =============================================================================

/**
 * Check if an ID is a definition ID (vs instance ID)
 * Definition IDs have fewer dashes than UUIDs
 */
export function isDefinitionId(id: string): boolean {
  return !id.includes('-') || id.split('-').length < 5;
}

/**
 * Generate a unique ID with optional prefix
 */
export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Normalize demo widget folder names for manifest fetching
 */
export function normalizeDemoWidgetFolder(widgetDefId: string): string {
  return DEMO_WIDGET_FOLDERS[widgetDefId] || widgetDefId;
}

/**
 * Resolve definition ID from a pipeline node
 */
export function resolveDefinitionId(node: PipelineNode): string {
  if (node.widgetInstanceId && isDefinitionId(node.widgetInstanceId)) {
    return node.widgetInstanceId;
  }
  if (node.label && isDefinitionId(node.label)) {
    return node.label;
  }
  return node.widgetInstanceId || node.label || 'unknown-widget';
}

// =============================================================================
// MANIFEST FETCHING
// =============================================================================

const builtinManifestCache = new Map<string, WidgetManifest>();

/**
 * Fetch a builtin widget manifest from the widget registry
 */
export async function fetchBuiltinManifest(widgetDefId: string): Promise<WidgetManifest | null> {
  if (builtinManifestCache.has(widgetDefId)) {
    return builtinManifestCache.get(widgetDefId) || null;
  }

  try {
    const mod = await import('../../widgets/builtin');
    const builtin = mod.getBuiltinWidget?.(widgetDefId);
    if (builtin?.manifest) {
      builtinManifestCache.set(widgetDefId, builtin.manifest);
      return builtin.manifest;
    }
  } catch {
    // Ignore builtin lookup errors
  }

  return null;
}

/**
 * Fetch a widget manifest from test-widgets or builtin registry.
 * Uses centralized cache to deduplicate requests.
 */
export async function fetchWidgetManifest(widgetDefId: string): Promise<WidgetManifest | null> {
  const folder = normalizeDemoWidgetFolder(widgetDefId);
  try {
    const { fetchManifest } = await import('../../services/manifestCache');
    const manifest = await fetchManifest(folder);
    if (manifest) return manifest;
  } catch {
    // continue to builtin lookup
  }

  return fetchBuiltinManifest(widgetDefId);
}

// =============================================================================
// PORT BUILDING
// =============================================================================

/**
 * Build pipeline ports from a widget manifest
 */
export function buildPipelinePorts(manifest: WidgetManifest | null, direction: 'input' | 'output'): PipelinePort[] {
  if (!manifest) return [];
  const ports: PipelinePort[] = [];
  const addPort = (name: string, type?: string, description?: string) => {
    if (!name) return;
    if (ports.some(p => p.name === name)) return;
    ports.push({
      name,
      direction,
      type: type || 'any',
      description,
    });
  };

  if (direction === 'input') {
    if (manifest.inputs) {
      Object.entries(manifest.inputs).forEach(([name, def]) => {
        addPort(name, (def as any)?.type, (def as any)?.description);
      });
    }
    if (manifest.io?.inputs) {
      manifest.io.inputs.forEach((input: any) => {
        if (typeof input === 'string') {
          addPort(input, 'any');
        } else if (input?.id) {
          addPort(input.id, input.type, input.description);
        }
      });
    }
  } else {
    if (manifest.outputs) {
      Object.entries(manifest.outputs).forEach(([name, def]) => {
        addPort(name, (def as any)?.type, (def as any)?.description);
      });
    }
    if (manifest.io?.outputs) {
      manifest.io.outputs.forEach((output: any) => {
        if (typeof output === 'string') {
          addPort(output, 'any');
        } else if (output?.id) {
          addPort(output.id, output.type, output.description);
        }
      });
    }
  }

  return ports;
}

/**
 * Build selectable ports from a manifest (for widget selector)
 */
export function buildSelectablePorts(manifest: WidgetManifest | null, direction: 'input' | 'output') {
  return buildPipelinePorts(manifest, direction).map(port => ({
    id: port.name,
    name: port.name,
    type: port.type,
    description: port.description,
  }));
}

// =============================================================================
// BOUNDS COMPUTATION
// =============================================================================

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * Compute bounding box for a list of positioned items
 */
export function computeBounds(items: Array<{ x: number; y: number; width: number; height: number }>): Bounds | null {
  if (items.length === 0) return null;
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  items.forEach(item => {
    minX = Math.min(minX, item.x);
    minY = Math.min(minY, item.y);
    maxX = Math.max(maxX, item.x + item.width);
    maxY = Math.max(maxY, item.y + item.height);
  });

  return { minX, minY, maxX, maxY };
}

/**
 * Get position for a pipeline node, falling back to grid layout
 */
export function getPipelineNodePosition(node: PipelineNode, index: number) {
  if (node.position && Number.isFinite(node.position.x) && Number.isFinite(node.position.y)) {
    return node.position;
  }
  return { x: 120 + index * 280, y: 140 + (index % 2) * 140 };
}

/**
 * Get bounding box for all nodes in a pipeline
 */
export function getPipelineBounds(pipeline: Pipeline): Bounds | null {
  const items = pipeline.nodes.map((node, index) => {
    const pos = getPipelineNodePosition(node, index);
    return { x: pos.x, y: pos.y, width: 260, height: 180 };
  });
  return computeBounds(items);
}

/**
 * Get bounding box for a list of widget instances
 */
export function getWidgetBounds(widgets: WidgetInstance[]): Bounds | null {
  const items = widgets.map(widget => ({
    x: widget.position.x,
    y: widget.position.y,
    width: widget.width || 260,
    height: widget.height || 180,
  }));
  return computeBounds(items);
}

/**
 * Calculate offset to position a pipeline relative to existing widgets
 */
export function getPipelineOffset(pipeline: Pipeline, widgets: WidgetInstance[]): { x: number; y: number } {
  const widgetBounds = getWidgetBounds(widgets);
  const pipelineBounds = getPipelineBounds(pipeline);
  if (!widgetBounds || !pipelineBounds) {
    return { x: 0, y: 0 };
  }

  const padding = 140;
  return {
    x: widgetBounds.maxX - pipelineBounds.minX + padding,
    y: widgetBounds.minY - pipelineBounds.minY,
  };
}

/**
 * Calculate insertion position for a new node in a pipeline
 */
export function getPipelineInsertionPosition(pipeline: Pipeline, index: number): { x: number; y: number } {
  const bounds = getPipelineBounds(pipeline);
  const baseX = bounds ? bounds.maxX + 260 : 120;
  const baseY = bounds ? bounds.minY : 140;
  return {
    x: baseX,
    y: baseY + index * 220,
  };
}

// =============================================================================
// DEMO PIPELINE
// =============================================================================

/**
 * Create a fallback demo pipeline when none exists
 */
export function createFallbackDemoPipeline(): Pipeline {
  const timerNode: PipelineNode = {
    id: `demo-node-timer`,
    widgetInstanceId: DEMO_WIDGET_IDS.timer,
    type: 'widget',
    position: DEMO_LAYOUT.timer,
    label: 'Timer',
  };
  const progressNode: PipelineNode = {
    id: `demo-node-progress`,
    widgetInstanceId: DEMO_WIDGET_IDS.progress,
    type: 'widget',
    position: DEMO_LAYOUT.progress,
    label: 'Progress',
  };
  const textNode: PipelineNode = {
    id: `demo-node-text`,
    widgetInstanceId: DEMO_WIDGET_IDS.text,
    type: 'widget',
    position: DEMO_LAYOUT.text,
    label: 'Text',
  };

  return {
    id: `demo-pipeline-${Date.now().toString(36)}`,
    canvasId: 'default',
    name: DEMO_PIPELINE_NAME,
    description: 'Demo pipeline: timer -> progress -> text',
    enabled: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    nodes: [timerNode, progressNode, textNode],
    connections: [
      {
        id: 'demo-conn-tick-progress',
        from: { nodeId: timerNode.id, portName: 'tick' },
        to: { nodeId: progressNode.id, portName: 'setValue' },
        enabled: true,
      },
      {
        id: 'demo-conn-complete-text',
        from: { nodeId: progressNode.id, portName: 'complete' },
        to: { nodeId: textNode.id, portName: 'trigger' },
        enabled: true,
      },
    ],
  };
}

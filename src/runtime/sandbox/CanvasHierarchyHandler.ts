/**
 * StickerNest - Canvas Hierarchy Handler
 *
 * Handles V5 canvas hierarchy operations from widgets:
 * - Canvas navigation (enter, exit, goto)
 * - Canvas hierarchy queries (getParent, getPath, getCurrent, isNested)
 * - Canvas state modifications (background, theme, zoom, pan)
 *
 * Extracted from WidgetSandboxHost to improve modularity while
 * preserving all security patterns.
 */

import type { Event } from '../../types/runtime';
import type { EventBus } from '../EventBus';
import type { CanvasContext } from '../SandboxTypes';

// =============================================================================
// TYPES
// =============================================================================

export interface CanvasHierarchyHandlerContext {
  widgetInstanceId: string;
  widgetName: string;
  canvasContext: CanvasContext;
  eventBus: EventBus | null;
  isDestroyed: () => boolean;
}

export interface CanvasNavigationPayload {
  targetCanvasId?: string;
  levels?: number;
  transition?: string;
  sourceWidgetId: string;
}

export interface CanvasStateChangePayload {
  property: string;
  value: unknown;
  canvasId: string;
  sourceWidgetId: string;
  sourceWidgetName: string;
  timestamp: number;
}

// =============================================================================
// CANVAS HIERARCHY HANDLER
// =============================================================================

/**
 * Handle V5 canvas hierarchy operations
 * Provides widgets with access to canvas parent/child relationships and navigation
 */
export function handleCanvasHierarchyRequest(
  action: string,
  data: any,
  ctx: CanvasHierarchyHandlerContext
): any {
  const { canvasContext, widgetInstanceId, widgetName } = ctx;

  console.log(`[CanvasHierarchyHandler] 🏠 Request from ${widgetName}:`, { action, data });

  switch (action) {
    // === Read Operations ===
    case 'canvas:hierarchy:getParent':
      return {
        parentCanvasId: canvasContext.parentCanvasId ?? null,
        canvasId: canvasContext.canvasId,
      };

    case 'canvas:hierarchy:getPath':
      return {
        path: canvasContext.canvasPath ?? [],
        currentCanvasId: canvasContext.canvasId,
      };

    case 'canvas:hierarchy:getCurrent':
      return {
        canvasId: canvasContext.canvasId,
        canvasName: canvasContext.canvasName,
        parentCanvasId: canvasContext.parentCanvasId ?? null,
        width: canvasContext.width,
        height: canvasContext.height,
        zoom: canvasContext.zoom,
        pan: canvasContext.pan ?? { x: 0, y: 0 },
        theme: canvasContext.theme,
        background: canvasContext.background,
      };

    case 'canvas:hierarchy:isNested':
      return {
        isNested: !!canvasContext.parentCanvasId,
        depth: (canvasContext.canvasPath ?? []).length,
      };

    // === Navigation Operations ===
    case 'canvas:navigate:enter':
      if (!data?.canvasId) {
        throw new Error('canvas:navigate:enter requires canvasId');
      }
      emitCanvasNavigationEvent(ctx, 'canvas:enter', {
        targetCanvasId: data.canvasId,
        transition: data.transition ?? 'zoom',
        sourceWidgetId: widgetInstanceId,
      });
      return { success: true, navigating: true };

    case 'canvas:navigate:exit':
      emitCanvasNavigationEvent(ctx, 'canvas:exit', {
        levels: data?.levels ?? 1,
        sourceWidgetId: widgetInstanceId,
      });
      return { success: true, navigating: true };

    case 'canvas:navigate:goto':
      if (!data?.canvasId) {
        throw new Error('canvas:navigate:goto requires canvasId');
      }
      emitCanvasNavigationEvent(ctx, 'canvas:goto', {
        targetCanvasId: data.canvasId,
        sourceWidgetId: widgetInstanceId,
      });
      return { success: true, navigating: true };

    // === State Modification (V5 implicit ports) ===
    case 'canvas:hierarchy:setBackground':
      emitCanvasStateChange(ctx, 'background', data);
      return { success: true };

    case 'canvas:hierarchy:setTheme':
      emitCanvasStateChange(ctx, 'theme', data);
      return { success: true };

    case 'canvas:hierarchy:setZoom':
      emitCanvasStateChange(ctx, 'zoom', data);
      return { success: true };

    case 'canvas:hierarchy:setPan':
      emitCanvasStateChange(ctx, 'pan', data);
      return { success: true };

    default:
      throw new Error(`Unknown canvas hierarchy action: ${action}`);
  }
}

// =============================================================================
// EVENT EMITTERS
// =============================================================================

/**
 * Emit canvas navigation event for V5 canvas-as-node navigation
 */
export function emitCanvasNavigationEvent(
  ctx: CanvasHierarchyHandlerContext,
  type: string,
  payload: Record<string, unknown>
): void {
  if (!ctx.eventBus || ctx.isDestroyed()) return;

  ctx.eventBus.emit({
    type,
    scope: 'canvas',
    payload: {
      ...payload,
      sourceWidgetId: ctx.widgetInstanceId,
      sourceWidgetName: ctx.widgetName,
      timestamp: Date.now(),
    },
  });
}

/**
 * Emit canvas state change event for V5 implicit port connections
 */
export function emitCanvasStateChange(
  ctx: CanvasHierarchyHandlerContext,
  property: string,
  data: any
): void {
  if (!ctx.eventBus || ctx.isDestroyed()) return;

  ctx.eventBus.emit({
    type: `canvas:implicit-port:${property}`,
    scope: 'canvas',
    payload: {
      property,
      value: data.value ?? data,
      canvasId: ctx.canvasContext.canvasId,
      sourceWidgetId: ctx.widgetInstanceId,
      sourceWidgetName: ctx.widgetName,
      timestamp: Date.now(),
    },
  });
}

// =============================================================================
// APPEARANCE EVENT HELPERS
// =============================================================================

/**
 * Map action to EventBus event type for canvas appearance changes
 */
const APPEARANCE_EVENT_MAP: Record<string, string> = {
  'canvas:background:color': 'canvas:set-background-color',
  'canvas:background:image': 'canvas:set-background-image',
  'canvas:background:gradient': 'canvas:set-background',
  'canvas:background': 'canvas:set-background',
  'canvas:glass': 'canvas:appearance-changed',
  'canvas:glass:toggle': 'canvas:appearance-changed',
  'canvas:glass:blur': 'canvas:appearance-changed',
  'canvas:border': 'canvas:appearance-changed',
  'canvas:border:toggle': 'canvas:appearance-changed',
  'canvas:border:radius': 'canvas:set-border-radius',
  'canvas:grid': 'canvas:set-grid',
  'canvas:grid:toggle': 'canvas:set-grid',
  'canvas:grid:snap': 'canvas:set-grid',
  'canvas:grid:type': 'canvas:set-grid',
  'canvas:mask': 'canvas:appearance-changed',
  'canvas:mask:toggle': 'canvas:appearance-changed',
  'canvas:colors': 'canvas:appearance-changed',
  'canvas:colors:accent': 'canvas:appearance-changed',
  'canvas:set': 'canvas:appearance-changed',
  'canvas:reset': 'canvas:appearance-changed',
};

/**
 * Emit canvas appearance change events to EventBus
 * This allows other widgets and components to react to appearance changes
 */
export function emitCanvasAppearanceEvent(
  ctx: CanvasHierarchyHandlerContext,
  action: string,
  requestData: any,
  responseData: any
): void {
  if (!ctx.eventBus || ctx.isDestroyed()) return;

  const eventType = APPEARANCE_EVENT_MAP[action] || 'canvas:appearance-changed';

  // Build appropriate payload based on the action
  let payload: Record<string, unknown> = {
    action,
    sourceWidgetId: ctx.widgetInstanceId,
    sourceWidgetName: ctx.widgetName,
  };

  // Add specific payload data based on action type
  if (action === 'canvas:background:color' && requestData?.color) {
    payload.color = requestData.color;
  } else if (action === 'canvas:background:image') {
    payload.url = requestData?.url;
    payload.opacity = requestData?.opacity;
    payload.blur = requestData?.blur;
  } else if (action === 'canvas:border:radius' && requestData?.radius !== undefined) {
    payload.radius = requestData.radius;
  } else if (responseData !== undefined) {
    payload.data = responseData;
  }

  // Include the request data for generic events
  if (requestData) {
    payload = { ...payload, ...requestData };
  }

  console.log(`[CanvasHierarchyHandler] 📤 Emitting canvas appearance event:`, eventType, payload);

  ctx.eventBus.emit({
    type: eventType,
    scope: 'canvas',
    sourceWidgetId: ctx.widgetInstanceId,
    payload,
  });
}

/**
 * Check if action is a canvas hierarchy or navigation action
 */
export function isCanvasHierarchyAction(action: string): boolean {
  return action.startsWith('canvas:hierarchy:') || action.startsWith('canvas:navigate:');
}

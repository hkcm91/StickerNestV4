/**
 * StickerNest v2 - Runtime Types
 * Event system, runtime context, and widget API interfaces
 */

import type { WidgetInstance } from './domain';

export type EventScope = "widget" | "canvas" | "user" | "global" | "spatial-widget" | "social";

/**
 * Event metadata for identity and loop prevention
 */
export interface EventMetadata {
  /** Unique event ID */
  eventId: string;

  /** Identity of the originator */
  originTabId: string;
  originDeviceId?: string;
  originSessionId?: string;

  /** Loop guard - tabs that have already processed this event */
  seenBy: string[];

  /** Hop count for tracking propagation depth */
  hopCount: number;

  /** Original timestamp when event was first created */
  originTimestamp: number;
}

export interface Event {
  type: string;
  scope: EventScope;
  payload: any;
  sourceWidgetId?: string;
  targetWidgetId?: string;
  timestamp?: number;

  /** Metadata for cross-context sync (optional for backwards compatibility) */
  metadata?: EventMetadata;
}

export type EventHandler = (event: Event) => void;

export type UnsubscribeFn = () => void;

export interface EventBus {
  emit(event: Event): void;
  on(type: string, handler: EventHandler): UnsubscribeFn;
}

export interface GlobalStateStore {
  get(key: string): any;
  set(key: string, value: any): void;
  subscribe(key: string, handler: (value: any) => void): UnsubscribeFn;
}

export interface RuntimeContext {
  userId: string;
  canvasId: string;
  widgetInstances: WidgetInstance[];
  eventBus: EventBus;
  stateStore: GlobalStateStore;
}

export interface WidgetAPI {
  emitEvent(event: Event): void;
  onEvent(type: string, handler: EventHandler): UnsubscribeFn;
  getState(): any;
  setState(patch: any): void;
  getAssetUrl(path: string): string;
  debugLog(msg: string, data?: any): void;
}

export interface WidgetSandboxConfig {
  widgetId: string;
  widgetInstanceId: string;
  manifest: any;
  assetBaseUrl: string;
  debugMode: boolean;
}

export interface DebugMessage {
  level: 'log' | 'warn' | 'error' | 'info';
  widgetInstanceId: string;
  message: string;
  data?: any;
  timestamp: number;
}

export type CanvasMode = "view" | "edit" | "connect" | "overlay" | "preview";

export interface CanvasRuntimeConfig {
  canvasId: string;
  userId: string;
  mode: CanvasMode;
  debugEnabled: boolean;
}

// ==================
// History Events
// ==================

/**
 * History event types for the unified undo/redo system
 */
export type HistoryEventType =
  | 'history:recorded'
  | 'history:undo'
  | 'history:redo'
  | 'history:batch-start'
  | 'history:batch-end'
  | 'history:cleared'
  | 'history:jumped'
  | 'history:state-change';

/**
 * Payload for history events
 */
export interface HistoryEventPayload {
  /** Type of history event */
  eventType: HistoryEventType;
  /** Entry that was affected (for record/undo/redo) */
  entryId?: string;
  /** Description of the operation */
  description?: string;
  /** Batch name (for batch operations) */
  batchName?: string;
  /** Target index (for jump operations) */
  targetIndex?: number;
  /** Current undo count */
  undoCount?: number;
  /** Current redo count */
  redoCount?: number;
}

/**
 * Widget history API for recording undoable actions
 */
export interface WidgetHistoryAPI {
  /** Record a state change as undoable */
  recordStateChange: (
    description: string,
    beforeState: Record<string, unknown>,
    afterState: Record<string, unknown>
  ) => void;

  /** Start a batch operation */
  beginHistoryGroup: (name: string) => void;

  /** End the current batch operation */
  endHistoryGroup: () => void;

  /** Check if undo is available */
  canUndo: () => boolean;

  /** Check if redo is available */
  canRedo: () => boolean;
}

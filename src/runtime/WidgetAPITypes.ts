/**
 * WidgetAPI - Type Definitions
 *
 * Message protocol types, lifecycle types, and widget context definitions.
 * Extracted from WidgetAPI.ts for modularity.
 */

import type { WidgetManifest } from '../types/manifest';

// ============================================================================
// WIDGET API VERSION
// ============================================================================

export const WIDGET_API_VERSION = '1.0.0';

// ============================================================================
// MESSAGE PROTOCOL TYPES
// ============================================================================

/**
 * Parent-to-Widget message types
 * These are the message types sent FROM the host TO the widget iframe
 */
export type ParentToWidgetMessageType =
  | 'INIT'           // Initialize widget with state and manifest
  | 'EVENT'          // Forward event to widget
  | 'STATE_UPDATE'   // Update widget state
  | 'DESTROY'        // Widget is being destroyed
  | 'RESIZE'         // Widget container was resized
  | 'CAPABILITY'     // Capability response (storage, network, etc.)
  | 'SETTINGS_UPDATE' // Settings have changed
  | 'SPAWN_RESPONSE' // Response to a spawn request
  | 'RESPONSE';      // Generic response (for history queries, etc.)

/**
 * Widget-to-Parent message types
 * These are the message types sent FROM the widget TO the host
 */
export type WidgetToParentMessageType =
  | 'READY'          // Widget is ready to receive events
  | 'EVENT'          // Emit event to event bus
  | 'STATE_PATCH'    // Update local state
  | 'DEBUG_LOG'      // Debug log message
  | 'ERROR'          // Error occurred
  | 'CAPABILITY_REQUEST' // Request capability access
  | 'OUTPUT'         // Pipeline output
  | 'CANVAS_REQUEST' // Request canvas operation
  | 'CONTENT_SIZE'   // Report actual content dimensions
  | 'SPAWN_REQUEST'  // Request to spawn a new widget/node
  | 'HISTORY_RECORD' // Record history entry for undo/redo
  | 'HISTORY_GROUP_START' // Start a history group
  | 'HISTORY_GROUP_END'   // End a history group
  | 'HISTORY_QUERY'; // Query history state

/**
 * Message structure for parent-to-widget communication
 */
export interface ParentToWidgetMessage {
  type: ParentToWidgetMessageType;
  instanceId: string;
  payload: unknown;
  timestamp?: number;
}

/**
 * Message structure for widget-to-parent communication
 */
export interface WidgetToParentMessage {
  type: WidgetToParentMessageType;
  instanceId: string;
  payload: unknown;
  timestamp?: number;
}

// ============================================================================
// LIFECYCLE TYPES
// ============================================================================

/**
 * Lifecycle event types
 */
export type LifecycleEventType =
  | 'mount'
  | 'destroy'
  | 'resize'
  | 'visibility-change'
  | 'focus'
  | 'blur';

/**
 * Lifecycle event payload
 */
export interface LifecycleEvent {
  type: LifecycleEventType;
  timestamp: number;
  data?: Record<string, unknown>;
}

/**
 * Resize event data
 */
export interface ResizeEventData {
  width: number;
  height: number;
  previousWidth?: number;
  previousHeight?: number;
}

/**
 * Lifecycle handler function
 */
export type LifecycleHandler<T = unknown> = (data?: T) => void | Promise<void>;

// ============================================================================
// WIDGET CONTEXT
// ============================================================================

/**
 * Widget initialization context
 * Passed to the widget on INIT
 */
export interface WidgetInitContext {
  /** Widget instance ID */
  instanceId: string;

  /** Widget ID (alias for instanceId) */
  widgetId: string;

  /** Canvas ID this widget belongs to */
  canvasId: string;

  /** Widget definition ID */
  widgetDefId: string;

  /** Widget manifest */
  manifest: WidgetManifest;

  /** Initial state */
  state: Record<string, unknown>;

  /** Asset base URL */
  assetBaseUrl: string;

  /** Debug mode enabled */
  debugEnabled: boolean;

  /** Widget size */
  size: {
    width: number;
    height: number;
  };

  /** Canvas mode */
  canvasMode: 'view' | 'edit' | 'connect';

  /** Available capabilities */
  capabilities: string[];
}

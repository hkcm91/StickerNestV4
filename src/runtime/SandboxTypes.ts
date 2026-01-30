/**
 * SandboxTypes - Type definitions for widget sandbox communication
 *
 * Extracted from WidgetSandboxHost.ts for modularity.
 */

import type { DebugMessage } from '../types/runtime';

// ============================================================================
// MESSAGE TYPES
// ============================================================================

/** Message types sent from parent to widget iframe */
export type ParentToWidgetMessageType =
  | 'INIT'
  | 'EVENT'
  | 'STATE_UPDATE'
  | 'DESTROY'
  | 'RESIZE'
  | 'CAPABILITY'
  | 'SETTINGS_UPDATE'
  | 'RESPONSE';

/** Message types sent from widget iframe to parent */
export type WidgetToParentMessageType =
  | 'READY'
  | 'EVENT'
  | 'STATE_PATCH'
  | 'DEBUG_LOG'
  | 'ERROR'
  | 'OUTPUT'
  | 'CAPABILITY_REQUEST'
  | 'CANVAS_REQUEST'
  | 'REQUEST'
  | 'CONTENT_SIZE';

/** Message structure from parent to widget */
export interface ParentToWidgetMessage {
  type: ParentToWidgetMessageType;
  payload: any;
  instanceId: string;
}

/** Message structure from widget to parent */
export interface WidgetToParentMessage {
  type: WidgetToParentMessageType;
  payload: any;
  instanceId: string;
}

// ============================================================================
// CALLBACK TYPES
// ============================================================================

/** Callback for debug messages from widget */
export type DebugMessageCallback = (message: DebugMessage) => void;

// ============================================================================
// CONTEXT & CONFIG
// ============================================================================

/** Canvas context for widget initialization */
export interface CanvasContext {
  /** Current canvas mode */
  mode: 'view' | 'edit' | 'preview';
  /** Canvas dimensions */
  width: number;
  height: number;
  /** Current zoom level */
  zoom: number;
  /** Current theme */
  theme: 'dark' | 'light';

  // === V5 Canvas as Node Extensions ===
  /** Unique ID of the canvas this widget is in */
  canvasId?: string;
  /** Parent canvas ID (if this is a nested canvas) */
  parentCanvasId?: string | null;
  /** Full path from root to current canvas */
  canvasPath?: string[];
  /** Human-readable canvas name */
  canvasName?: string;
  /** Current pan offset */
  pan?: { x: number; y: number };
  /** Background color/value */
  background?: string;
}

/** Default canvas context values */
export const DEFAULT_CANVAS_CONTEXT: CanvasContext = {
  mode: 'view',
  width: 1920,
  height: 1080,
  zoom: 1,
  theme: 'dark',
};

// ============================================================================
// SANDBOX CONFIGURATION
// ============================================================================

import type { WidgetInstance } from '../types/domain';
import type { WidgetManifest } from '../types/manifest';

/** Configuration for creating a sandbox */
export interface SandboxConfig {
  widgetInstance: WidgetInstance;
  manifest: WidgetManifest;
  assetBaseUrl: string;
  debugEnabled?: boolean;
  /** For local preview: blob URLs mapped by filename */
  localAssets?: Map<string, string>;
  /** For AI-generated widgets: inline HTML content */
  generatedHtml?: string;
  /** Creator/owner ID for commerce widgets */
  creatorId?: string;
  /** Canvas context for widget initialization */
  canvasContext?: CanvasContext;
}

// ============================================================================
// PROTOCOL VALIDATION
// ============================================================================

/** Known message types for protocol validation */
export const KNOWN_MESSAGE_TYPES = [
  // New protocol
  'READY', 'EVENT', 'STATE_PATCH', 'DEBUG_LOG', 'ERROR', 'OUTPUT',
  'CAPABILITY_REQUEST', 'CANVAS_REQUEST', 'REQUEST', 'CONTENT_SIZE',
  // Legacy protocol
  'widget:emit', 'widget:ready', 'widget:event', 'widget:broadcast'
] as const;

/** Message types that require instanceId */
export const INSTANCE_ID_REQUIRED_TYPES = [
  'READY', 'EVENT', 'STATE_PATCH', 'DEBUG_LOG', 'ERROR'
] as const;

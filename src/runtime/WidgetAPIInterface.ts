/**
 * IWidgetAPI - The official, stable API interface for all widgets
 *
 * This module defines the contract that all widgets (built-in, AI-generated,
 * third-party) must use when communicating with the StickerNest host.
 *
 * VERSION: 1.0.0
 *
 * @module WidgetAPIInterface
 */

import type { Event, EventHandler, UnsubscribeFn, EventScope } from '../types/runtime';
import type {
  StorageCapability,
  NetworkCapability,
  SettingsCapability,
  CanvasCapability
} from './WidgetCapabilityTypes';
import type { ResizeEventData, WidgetInitContext, LifecycleHandler } from './WidgetAPITypes';
import type { WidgetSocialAPI } from './types/social.types';

// ============================================================================
// WIDGET API INTERFACE
// ============================================================================

/**
 * The main WidgetAPI interface available to widgets inside the iframe.
 * This is the stable contract that all widgets must use.
 */
export interface IWidgetAPI {
  // ==================
  // VERSION
  // ==================

  /** API version */
  readonly version: string;

  /** Widget instance ID */
  readonly instanceId: string;

  // ==================
  // LIFECYCLE
  // ==================

  /**
   * Register a handler for when the widget mounts (receives INIT)
   * Called once when the widget is first initialized
   */
  onMount(handler: LifecycleHandler<WidgetInitContext>): UnsubscribeFn;

  /**
   * Register a handler for when the widget is destroyed
   * Called when the widget is being removed from the canvas
   */
  onDestroy(handler: LifecycleHandler): UnsubscribeFn;

  /**
   * Register a handler for when the widget is resized
   * Called whenever the widget container size changes
   */
  onResize(handler: LifecycleHandler<ResizeEventData>): UnsubscribeFn;

  // ==================
  // EVENTS
  // ==================

  /**
   * Subscribe to events of a specific type
   * @param type - Event type to listen for (or '*' for all events)
   * @param handler - Handler function
   * @returns Unsubscribe function
   */
  onEvent(type: string, handler: EventHandler): UnsubscribeFn;

  /**
   * Emit an event to the EventBus
   * @param event - Event to emit
   */
  emitEvent(event: Omit<Event, 'sourceWidgetId' | 'timestamp'>): void;

  /**
   * Emit a typed event with just type and payload
   * Convenience wrapper for emitEvent
   */
  emit(type: string, payload?: unknown, scope?: EventScope): void;

  // ==================
  // PIPELINE I/O
  // ==================

  /**
   * Emit output on a named port
   * Used for pipeline connections between widgets
   */
  emitOutput(portName: string, value: unknown): void;

  /**
   * Subscribe to input on a named port
   * Used for receiving pipeline connections from other widgets
   */
  onInput(portName: string, handler: (value: unknown, source?: { widgetId: string; portName: string }) => void): UnsubscribeFn;

  // ==================
  // STATE
  // ==================

  /**
   * Get the current widget state
   * Returns a deep copy of the state
   */
  getState<T = Record<string, unknown>>(): T;

  /**
   * Update the widget state
   * Merges the patch into the current state
   * @param patch - Partial state to merge
   */
  setState(patch: Record<string, unknown>): void;

  /**
   * Replace the entire widget state
   * @param newState - New state object
   */
  replaceState(newState: Record<string, unknown>): void;

  /**
   * Subscribe to state changes
   */
  onStateChange(handler: (state: Record<string, unknown>) => void): UnsubscribeFn;

  // ==================
  // ASSETS
  // ==================

  /**
   * Resolve an asset path to a full URL
   * @param path - Relative asset path
   */
  getAssetUrl(path: string): string;

  // ==================
  // CAPABILITIES
  // ==================

  /**
   * Get the storage capability (if available)
   */
  getStorage(): StorageCapability | null;

  /**
   * Get the network capability (if available)
   */
  getNetwork(): NetworkCapability | null;

  /**
   * Get the settings capability (if available)
   */
  getSettings(): SettingsCapability | null;

  /**
   * Get the canvas capability (if available)
   */
  getCanvas(): CanvasCapability | null;

  /**
   * Check if a capability is available
   */
  hasCapability(name: string): boolean;

  // ==================
  // CANVAS REQUESTS
  // ==================

  /**
   * Request to update widget position (if allowed)
   */
  requestMove(x: number, y: number): void;

  /**
   * Request to update widget size (if allowed)
   */
  requestResize(width: number, height: number): void;

  /**
   * Request to bring widget to front
   */
  requestBringToFront(): void;

  /**
   * Request to close/remove the widget
   */
  requestClose(): void;

  // ==================
  // CONTENT SIZE
  // ==================

  /**
   * Report the widget's content size to the host
   * Used for auto-sizing widgets
   */
  reportContentSize(width: number, height: number): void;

  /**
   * Automatically detect and report content size
   * Scans the DOM to measure actual content dimensions
   */
  autoReportContentSize(): void;

  // ==================
  // DEBUGGING
  // ==================

  /** Log a debug message */
  log(message: string, data?: unknown): void;

  /** Log an info message */
  info(message: string, data?: unknown): void;

  /** Log a warning */
  warn(message: string, data?: unknown): void;

  /** Log an error */
  error(message: string, data?: unknown): void;

  /** Alias for log() */
  debugLog(message: string, data?: unknown): void;

  // ==================
  // API REQUESTS
  // ==================

  /**
   * Make an API request to the host
   * Used for social APIs, document APIs, etc.
   */
  request<T = unknown>(action: string, data?: Record<string, unknown>): Promise<T>;

  // ==================
  // SOCIAL API
  // ==================

  /**
   * Social API namespace for accessing user data, activity feeds,
   * presence information, and canvas collaboration data.
   *
   * @example
   * // Get current user
   * const user = await API.social.getCurrentUser();
   *
   * // Get followers
   * const followers = await API.social.getFollowers();
   *
   * // Check online status
   * const isOnline = await API.social.isUserOnline('user-123');
   */
  social: WidgetSocialAPI;
}

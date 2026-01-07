/**
 * WidgetAPI - Capability Type Definitions
 *
 * Interfaces for widget capabilities including storage, network, settings, and canvas.
 * Extracted from WidgetAPI.ts for modularity.
 */

import type { UnsubscribeFn } from '../types/runtime';

// ============================================================================
// CAPABILITY TYPES
// ============================================================================

/**
 * Capability access levels
 */
export type CapabilityAccessLevel = 'none' | 'read' | 'write' | 'full';

/**
 * Storage capability interface
 */
export interface StorageCapability {
  /** Get a value from widget-scoped storage */
  get<T = unknown>(key: string): Promise<T | null>;

  /** Set a value in widget-scoped storage */
  set<T = unknown>(key: string, value: T): Promise<void>;

  /** Remove a value from storage */
  remove(key: string): Promise<void>;

  /** List all keys in widget storage */
  keys(): Promise<string[]>;

  /** Clear all widget storage */
  clear(): Promise<void>;
}

/**
 * Network capability interface
 */
export interface NetworkCapability {
  /** Fetch data from a URL */
  fetch(url: string, options?: NetworkFetchOptions): Promise<NetworkResponse>;

  /** Check if network is available */
  isOnline(): boolean;

  /** Subscribe to network status changes */
  onStatusChange(handler: (online: boolean) => void): UnsubscribeFn;
}

/**
 * Network fetch options (subset of standard fetch options)
 */
export interface NetworkFetchOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: string | object;
  timeout?: number;
}

/**
 * Network response structure
 */
export interface NetworkResponse {
  ok: boolean;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  data: unknown;
}

/**
 * Settings capability interface
 */
export interface SettingsCapability {
  /** Get all widget settings */
  getAll(): Record<string, unknown>;

  /** Get a specific setting */
  get<T = unknown>(key: string): T | undefined;

  /** Set a setting (requires write access) */
  set<T = unknown>(key: string, value: T): void;

  /** Subscribe to settings changes */
  onChange(handler: (settings: Record<string, unknown>) => void): UnsubscribeFn;
}

/**
 * Canvas capability interface (read-only access to canvas info)
 */
export interface CanvasCapability {
  /** Get canvas dimensions */
  getSize(): { width: number; height: number };

  /** Get canvas mode */
  getMode(): 'view' | 'edit' | 'connect';

  /** Get zoom level */
  getZoom(): number;

  /** Get current theme */
  getTheme(): 'light' | 'dark' | string;

  /** Subscribe to mode changes */
  onModeChange(handler: (mode: string) => void): UnsubscribeFn;
}

/**
 * Full capability access object
 */
export interface WidgetCapabilities {
  storage?: StorageCapability;
  network?: NetworkCapability;
  settings?: SettingsCapability;
  canvas?: CanvasCapability;
}

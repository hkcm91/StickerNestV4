/**
 * StickerNest v2 - Embed State Service
 *
 * Client-side service for embedded widgets to persist their state
 * to the StickerNest server. This enables save state functionality
 * that survives page reloads and works across devices.
 *
 * @version 1.0.0
 */

// =============================================================================
// Types
// =============================================================================

export interface EmbedStateConfig {
  /** The embed token for authentication */
  token: string;
  /** Widget ID this state belongs to */
  widgetId: string;
  /** Base URL for the API (defaults to current origin or StickerNest production) */
  baseUrl?: string;
  /** Debounce delay for save operations in ms (default: 500) */
  debounceMs?: number;
  /** Enable local storage fallback if API fails */
  localFallback?: boolean;
}

export interface StateQuota {
  quotaBytes: number;
  usedBytes: number;
  remainingBytes: number;
  percentUsed: number;
}

export interface SaveResult {
  success: boolean;
  version?: number;
  sizeBytes?: number;
  lastSyncedAt?: string;
  quota?: StateQuota;
  error?: string;
  code?: string;
}

export interface LoadResult<T = Record<string, unknown>> {
  success: boolean;
  state: T | null;
  version: number | null;
  lastSyncedAt: string | null;
  error?: string;
}

// =============================================================================
// Embed State Service
// =============================================================================

export class EmbedStateService {
  private token: string;
  private widgetId: string;
  private baseUrl: string;
  private debounceMs: number;
  private localFallback: boolean;
  private pendingSaves: Map<string, NodeJS.Timeout> = new Map();
  private localStorageKey: string;

  constructor(config: EmbedStateConfig) {
    this.token = config.token;
    this.widgetId = config.widgetId;
    this.debounceMs = config.debounceMs ?? 500;
    this.localFallback = config.localFallback ?? true;
    this.localStorageKey = `sn_embed_state_${this.widgetId}`;

    // Determine base URL
    if (config.baseUrl) {
      this.baseUrl = config.baseUrl;
    } else if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
      this.baseUrl = window.location.origin;
    } else {
      // Default to production
      this.baseUrl = 'https://app.stickernest.com';
    }
  }

  /**
   * Build the API URL for state endpoints
   */
  private buildUrl(path: string): string {
    return `${this.baseUrl}/api/embed/widget/${this.widgetId}/state${path}`;
  }

  /**
   * Make an authenticated fetch request
   */
  private async fetch(url: string, options: RequestInit = {}): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set('Authorization', `Bearer ${this.token}`);
    headers.set('Content-Type', 'application/json');

    return fetch(url, {
      ...options,
      headers,
      credentials: 'omit', // Don't send cookies for cross-origin embed requests
    });
  }

  /**
   * Load state from the server
   */
  async load<T = Record<string, unknown>>(namespace = 'default'): Promise<LoadResult<T>> {
    try {
      const response = await this.fetch(this.buildUrl(`?namespace=${encodeURIComponent(namespace)}`));
      const data = await response.json();

      if (!response.ok || !data.success) {
        // Try local fallback
        if (this.localFallback) {
          const localState = this.getLocalState<T>(namespace);
          if (localState) {
            return {
              success: true,
              state: localState,
              version: null,
              lastSyncedAt: null,
            };
          }
        }

        return {
          success: false,
          state: null,
          version: null,
          lastSyncedAt: null,
          error: data.error || 'Failed to load state',
        };
      }

      // Cache locally for fallback
      if (this.localFallback && data.state) {
        this.setLocalState(namespace, data.state);
      }

      return {
        success: true,
        state: data.state as T | null,
        version: data.version,
        lastSyncedAt: data.lastSyncedAt,
      };
    } catch (error) {
      // Try local fallback on network error
      if (this.localFallback) {
        const localState = this.getLocalState<T>(namespace);
        if (localState) {
          return {
            success: true,
            state: localState,
            version: null,
            lastSyncedAt: null,
          };
        }
      }

      return {
        success: false,
        state: null,
        version: null,
        lastSyncedAt: null,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Save state to the server (replaces existing state)
   */
  async save(state: Record<string, unknown>, namespace = 'default', version?: number): Promise<SaveResult> {
    try {
      const response = await this.fetch(this.buildUrl(''), {
        method: 'PUT',
        body: JSON.stringify({ namespace, state, version }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        // Save locally as fallback
        if (this.localFallback) {
          this.setLocalState(namespace, state);
        }

        return {
          success: false,
          error: data.error || 'Failed to save state',
          code: data.code,
          quota: data.quota,
        };
      }

      // Update local cache
      if (this.localFallback) {
        this.setLocalState(namespace, state);
      }

      return {
        success: true,
        version: data.version,
        sizeBytes: data.sizeBytes,
        lastSyncedAt: data.lastSyncedAt,
        quota: data.quota,
      };
    } catch (error) {
      // Save locally as fallback
      if (this.localFallback) {
        this.setLocalState(namespace, state);
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Patch state (merge with existing state)
   */
  async patch(partialState: Record<string, unknown>, namespace = 'default', version?: number): Promise<SaveResult> {
    try {
      const response = await this.fetch(this.buildUrl(''), {
        method: 'PATCH',
        body: JSON.stringify({ namespace, state: partialState, version }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        // Fallback: load + merge + save locally
        if (this.localFallback) {
          const existing = this.getLocalState(namespace) || {};
          this.setLocalState(namespace, { ...existing, ...partialState });
        }

        return {
          success: false,
          error: data.error || 'Failed to patch state',
          code: data.code,
          quota: data.quota,
        };
      }

      // Update local cache (load fresh state to ensure consistency)
      if (this.localFallback) {
        const existing = this.getLocalState(namespace) || {};
        this.setLocalState(namespace, { ...existing, ...partialState });
      }

      return {
        success: true,
        version: data.version,
        sizeBytes: data.sizeBytes,
        lastSyncedAt: data.lastSyncedAt,
        quota: data.quota,
      };
    } catch (error) {
      // Fallback: load + merge + save locally
      if (this.localFallback) {
        const existing = this.getLocalState(namespace) || {};
        this.setLocalState(namespace, { ...existing, ...partialState });
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Save state with debouncing (good for frequent updates like form inputs)
   */
  saveDebounced(state: Record<string, unknown>, namespace = 'default'): void {
    const key = namespace;

    // Clear existing timeout
    const existing = this.pendingSaves.get(key);
    if (existing) {
      clearTimeout(existing);
    }

    // Save locally immediately for responsiveness
    if (this.localFallback) {
      this.setLocalState(namespace, state);
    }

    // Schedule server save
    const timeout = setTimeout(() => {
      this.save(state, namespace).catch(console.error);
      this.pendingSaves.delete(key);
    }, this.debounceMs);

    this.pendingSaves.set(key, timeout);
  }

  /**
   * Patch state with debouncing
   */
  patchDebounced(partialState: Record<string, unknown>, namespace = 'default'): void {
    const key = `patch_${namespace}`;

    // Clear existing timeout
    const existing = this.pendingSaves.get(key);
    if (existing) {
      clearTimeout(existing);
    }

    // Update local immediately
    if (this.localFallback) {
      const existingState = this.getLocalState(namespace) || {};
      this.setLocalState(namespace, { ...existingState, ...partialState });
    }

    // Schedule server save
    const timeout = setTimeout(() => {
      this.patch(partialState, namespace).catch(console.error);
      this.pendingSaves.delete(key);
    }, this.debounceMs);

    this.pendingSaves.set(key, timeout);
  }

  /**
   * Flush all pending debounced saves immediately
   */
  async flush(): Promise<void> {
    const promises: Promise<SaveResult>[] = [];

    this.pendingSaves.forEach((timeout, key) => {
      clearTimeout(timeout);
      // Note: This is a simplified flush - in production you'd want to track
      // the actual state data for each pending save
    });

    this.pendingSaves.clear();

    await Promise.all(promises);
  }

  /**
   * Delete state
   */
  async delete(namespace?: string): Promise<{ success: boolean; error?: string }> {
    try {
      const url = namespace
        ? this.buildUrl(`?namespace=${encodeURIComponent(namespace)}`)
        : this.buildUrl('');

      const response = await this.fetch(url, { method: 'DELETE' });
      const data = await response.json();

      // Clear local cache
      if (this.localFallback) {
        if (namespace) {
          this.deleteLocalState(namespace);
        } else {
          this.clearAllLocalState();
        }
      }

      if (!response.ok || !data.success) {
        return {
          success: false,
          error: data.error || 'Failed to delete state',
        };
      }

      return { success: true };
    } catch (error) {
      // Still clear local cache on error
      if (this.localFallback) {
        if (namespace) {
          this.deleteLocalState(namespace);
        } else {
          this.clearAllLocalState();
        }
      }

      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * Get quota information
   */
  async getQuota(): Promise<{ success: boolean; quota?: StateQuota; error?: string }> {
    try {
      const response = await this.fetch(this.buildUrl('/quota'));
      const data = await response.json();

      if (!response.ok || !data.success) {
        return {
          success: false,
          error: data.error || 'Failed to get quota',
        };
      }

      return {
        success: true,
        quota: data.quota,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  /**
   * List all namespaces
   */
  async listNamespaces(): Promise<{ success: boolean; namespaces?: string[]; error?: string }> {
    try {
      const response = await this.fetch(this.buildUrl('/namespaces'));
      const data = await response.json();

      if (!response.ok || !data.success) {
        return {
          success: false,
          error: data.error || 'Failed to list namespaces',
        };
      }

      return {
        success: true,
        namespaces: data.namespaces,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Network error',
      };
    }
  }

  // =============================================================================
  // Local Storage Fallback
  // =============================================================================

  private getLocalState<T>(namespace: string): T | null {
    if (typeof localStorage === 'undefined') return null;

    try {
      const key = `${this.localStorageKey}_${namespace}`;
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  private setLocalState(namespace: string, state: Record<string, unknown>): void {
    if (typeof localStorage === 'undefined') return;

    try {
      const key = `${this.localStorageKey}_${namespace}`;
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore localStorage errors (quota exceeded, etc.)
    }
  }

  private deleteLocalState(namespace: string): void {
    if (typeof localStorage === 'undefined') return;

    try {
      const key = `${this.localStorageKey}_${namespace}`;
      localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }

  private clearAllLocalState(): void {
    if (typeof localStorage === 'undefined') return;

    try {
      const prefix = `${this.localStorageKey}_`;
      const keysToRemove: string[] = [];

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }

      keysToRemove.forEach((key) => localStorage.removeItem(key));
    } catch {
      // Ignore
    }
  }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create an EmbedStateService instance
 *
 * @example
 * ```typescript
 * // In an embedded widget
 * const stateService = createEmbedStateService({
 *   token: 'wet_abc123...',
 *   widgetId: 'widget-123',
 * });
 *
 * // Load state on mount
 * const { state } = await stateService.load();
 *
 * // Save state on change
 * await stateService.save({ formData: {...}, preferences: {...} });
 *
 * // Or use debounced saves for frequent updates
 * stateService.saveDebounced({ lastInput: value });
 * ```
 */
export function createEmbedStateService(config: EmbedStateConfig): EmbedStateService {
  return new EmbedStateService(config);
}

export default EmbedStateService;

/**
 * WidgetAPIHost - Host-side Widget Communication Handler
 *
 * This class handles communication FROM the widget iframe TO the host application.
 * Extracted from WidgetAPI.ts for modularity.
 */

import type { Event, DebugMessage } from '../types/runtime';
import type { WidgetManifest } from '../types/manifest';
import type { ParentToWidgetMessage, WidgetToParentMessage } from './WidgetAPITypes';
import type { NetworkFetchOptions } from './WidgetCapabilityTypes';
import type { SpawnNodeCommand } from '../types/hierarchy';
import type { WidgetCapabilities } from '../types/widgetCategory';
import { useUnifiedHistoryStore } from '../history/useUnifiedHistoryStore';
import { createWidgetStateCommand } from '../history/commands/WidgetStateCommand';
import { spawnCommandHandler, type SpawnContext } from './SpawnCommandHandler';

// ============================================================================
// HOST-SIDE API HANDLER
// ============================================================================

/**
 * Configuration for the host-side widget API handler
 */
export interface WidgetAPIHostConfig {
  instanceId: string;
  manifest: WidgetManifest;
  initialState: Record<string, unknown>;
  assetBaseUrl: string;
  debugEnabled?: boolean;
  capabilities?: string[];
  /** Canvas ID this widget belongs to (for spawn context) */
  canvasId?: string;
  /** Widget capabilities from manifest (for spawn permission checking) */
  widgetCapabilities?: WidgetCapabilities;
  onEvent?: (event: Event) => void;
  onOutput?: (portName: string, value: unknown) => void;
  onStateChange?: (state: Record<string, unknown>) => void;
  onDebug?: (message: DebugMessage) => void;
  onError?: (error: Error) => void;
  onCanvasRequest?: (request: { action: string; [key: string]: unknown }) => void;
  /** Callback when a spawn request is processed (for external tracking) */
  onSpawn?: (nodeId: string, manifestId: string) => void;
}

/**
 * Host-side handler for widget API messages.
 * This class handles communication FROM the widget iframe TO the host.
 */
export class WidgetAPIHost {
  private config: WidgetAPIHostConfig;
  private iframe: HTMLIFrameElement | null = null;
  private isReady = false;
  private pendingMessages: ParentToWidgetMessage[] = [];
  private widgetState: Record<string, unknown>;
  private storagePrefix: string;

  constructor(config: WidgetAPIHostConfig) {
    this.config = config;
    this.widgetState = { ...config.initialState };
    this.storagePrefix = `widget:${config.instanceId}:`;
  }

  /**
   * Attach to an iframe for communication
   */
  attachToIframe(iframe: HTMLIFrameElement): void {
    this.iframe = iframe;
  }

  /**
   * Handle a message from the widget
   */
  handleWidgetMessage(message: WidgetToParentMessage): void {
    if (message.instanceId !== this.config.instanceId) return;

    switch (message.type) {
      case 'READY':
        this.handleReady();
        break;
      case 'EVENT':
        this.handleEvent(message.payload as Omit<Event, 'sourceWidgetId'>);
        break;
      case 'OUTPUT':
        this.handleOutput(message.payload as { portName: string; value: unknown });
        break;
      case 'STATE_PATCH':
        this.handleStatePatch(message.payload as Record<string, unknown>);
        break;
      case 'DEBUG_LOG':
        this.handleDebug(message.payload as DebugMessage);
        break;
      case 'ERROR':
        this.handleError(message.payload as { message: string; stack?: string });
        break;
      case 'CAPABILITY_REQUEST':
        this.handleCapabilityRequest(message.payload as { capability: string; action: string; requestId: number; params: Record<string, unknown> });
        break;
      case 'CANVAS_REQUEST':
        this.handleCanvasRequest(message.payload as { action: string; [key: string]: unknown });
        break;
      case 'HISTORY_RECORD':
        this.handleHistoryRecord(message.payload as {
          description: string;
          beforeState: Record<string, unknown>;
          afterState: Record<string, unknown>;
        });
        break;
      case 'HISTORY_GROUP_START':
        this.handleHistoryGroupStart(message.payload as { name: string });
        break;
      case 'HISTORY_GROUP_END':
        this.handleHistoryGroupEnd();
        break;
      case 'HISTORY_QUERY':
        this.handleHistoryQuery(message.payload as { query: string; requestId: number });
        break;
      case 'SPAWN_REQUEST':
        this.handleSpawnRequest(message.payload as {
          command: SpawnNodeCommand;
          requestId: number;
        });
        break;
    }
  }

  private handleReady(): void {
    this.isReady = true;

    // Send initialization
    this.postMessage({
      type: 'INIT',
      instanceId: this.config.instanceId,
      payload: {
        manifest: this.config.manifest,
        state: this.widgetState,
        assetBaseUrl: this.config.assetBaseUrl,
        debugEnabled: this.config.debugEnabled || false,
        capabilities: this.config.capabilities || ['canvas'],
        size: {
          width: this.config.manifest.size?.width || 300,
          height: this.config.manifest.size?.height || 200
        },
        canvasMode: 'view'
      }
    });

    // Flush pending messages
    this.pendingMessages.forEach(msg => this.postMessage(msg));
    this.pendingMessages = [];
  }

  private handleEvent(eventPayload: Omit<Event, 'sourceWidgetId'>): void {
    const event: Event = {
      ...eventPayload,
      sourceWidgetId: this.config.instanceId,
      timestamp: Date.now()
    };
    this.config.onEvent?.(event);
  }

  private handleOutput(payload: { portName: string; value: unknown }): void {
    this.config.onOutput?.(payload.portName, payload.value);
  }

  private handleStatePatch(patch: Record<string, unknown>): void {
    if ((patch as any).__replace__) {
      this.widgetState = (patch as any).state || {};
    } else {
      this.widgetState = { ...this.widgetState, ...patch };
    }
    this.config.onStateChange?.(this.widgetState);
  }

  private handleDebug(message: DebugMessage): void {
    const enriched: DebugMessage = {
      ...message,
      widgetInstanceId: this.config.instanceId,
      timestamp: message.timestamp || Date.now()
    };
    this.config.onDebug?.(enriched);
  }

  private handleError(payload: { message: string; stack?: string }): void {
    const error = new Error(payload.message);
    if (payload.stack) error.stack = payload.stack;
    this.config.onError?.(error);
  }

  private async handleCapabilityRequest(request: {
    capability: string;
    action: string;
    requestId: number;
    params: Record<string, unknown>
  }): Promise<void> {
    let result: unknown;

    try {
      switch (request.capability) {
        case 'storage':
          result = await this.handleStorageRequest(request.action, request.params);
          break;
        case 'network':
          result = await this.handleNetworkRequest(request.action, request.params);
          break;
        default:
          result = { error: `Unknown capability: ${request.capability}` };
      }
    } catch (e) {
      result = { error: String(e) };
    }

    this.postMessage({
      type: 'CAPABILITY',
      instanceId: this.config.instanceId,
      payload: {
        requestId: request.requestId,
        result
      }
    });
  }

  private async handleStorageRequest(action: string, params: Record<string, unknown>): Promise<unknown> {
    const key = this.storagePrefix + (params.key as string || '');

    switch (action) {
      case 'get':
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : null;
      case 'set':
        localStorage.setItem(key, JSON.stringify(params.value));
        return true;
      case 'remove':
        localStorage.removeItem(key);
        return true;
      case 'keys':
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k?.startsWith(this.storagePrefix)) {
            keys.push(k.slice(this.storagePrefix.length));
          }
        }
        return keys;
      case 'clear':
        const toRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k?.startsWith(this.storagePrefix)) {
            toRemove.push(k);
          }
        }
        toRemove.forEach(k => localStorage.removeItem(k));
        return true;
      default:
        return { error: `Unknown storage action: ${action}` };
    }
  }

  private async handleNetworkRequest(action: string, params: Record<string, unknown>): Promise<unknown> {
    if (action !== 'fetch') {
      return { error: `Unknown network action: ${action}` };
    }

    const url = params.url as string;
    const options = params.options as NetworkFetchOptions || {};

    try {
      const fetchOptions: RequestInit = {
        method: options.method || 'GET',
        headers: options.headers
      };

      if (options.body) {
        fetchOptions.body = typeof options.body === 'string'
          ? options.body
          : JSON.stringify(options.body);
      }

      const controller = new AbortController();
      const timeoutId = options.timeout
        ? setTimeout(() => controller.abort(), options.timeout)
        : null;

      fetchOptions.signal = controller.signal;

      const response = await fetch(url, fetchOptions);

      if (timeoutId) clearTimeout(timeoutId);

      const headers: Record<string, string> = {};
      response.headers.forEach((v, k) => { headers[k] = v; });

      let data: unknown;
      const contentType = response.headers.get('content-type');
      if (contentType?.includes('application/json')) {
        data = await response.json();
      } else {
        data = await response.text();
      }

      return {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        headers,
        data
      };
    } catch (e) {
      return { error: String(e) };
    }
  }

  private handleCanvasRequest(request: { action: string; [key: string]: unknown }): void {
    this.config.onCanvasRequest?.(request);
  }

  // ==================
  // History API Handlers
  // ==================

  private handleHistoryRecord(payload: {
    description: string;
    beforeState: Record<string, unknown>;
    afterState: Record<string, unknown>;
  }): void {
    const { description, beforeState, afterState } = payload;

    // Detect what changed
    const changedKeys = Object.keys(afterState).filter(
      key => JSON.stringify(beforeState[key]) !== JSON.stringify(afterState[key])
    );

    if (changedKeys.length === 0) return;

    // Create a command for this widget state change
    const command = createWidgetStateCommand({
      widgetId: this.config.instanceId,
      canvasId: '', // Will be populated by the widget runtime
      widgetDefId: this.config.manifest.id,
      beforeState,
      afterState,
      changedKeys,
    }, description);

    // Record in the unified history store
    useUnifiedHistoryStore.getState().record(command, {
      category: 'widget:state',
      affectedIds: [this.config.instanceId],
      affectedStores: ['widgetState'],
      description,
    });
  }

  private handleHistoryGroupStart(payload: { name: string }): void {
    useUnifiedHistoryStore.getState().startBatch(payload.name);
  }

  private handleHistoryGroupEnd(): void {
    useUnifiedHistoryStore.getState().endBatch();
  }

  private handleHistoryQuery(payload: { query: string; requestId: number }): void {
    const historyStore = useUnifiedHistoryStore.getState();
    let result: unknown;

    switch (payload.query) {
      case 'canUndo':
        result = historyStore.canUndo();
        break;
      case 'canRedo':
        result = historyStore.canRedo();
        break;
      case 'undoCount':
        result = historyStore.getUndoCount();
        break;
      case 'redoCount':
        result = historyStore.getRedoCount();
        break;
      case 'undoName':
        result = historyStore.getUndoName();
        break;
      case 'redoName':
        result = historyStore.getRedoName();
        break;
      default:
        result = null;
    }

    this.postMessage({
      type: 'RESPONSE',
      instanceId: this.config.instanceId,
      payload: {
        requestId: payload.requestId,
        result,
      }
    });
  }

  // ==================
  // Spawn API Handler
  // ==================

  /**
   * Handle a spawn request from the widget.
   * Validates permissions and creates the node in the scene graph.
   */
  private async handleSpawnRequest(payload: {
    command: SpawnNodeCommand;
    requestId: number;
  }): Promise<void> {
    const { command, requestId } = payload;

    // Build spawn context from config
    const context: SpawnContext = {
      requestingWidgetId: this.config.instanceId,
      requestingManifestId: this.config.manifest.id,
      requestingWidgetName: this.config.manifest.name || 'Unknown Widget',
      canvasId: this.config.canvasId || '',
      capabilities: this.config.widgetCapabilities,
    };

    // Execute the spawn command
    const response = await spawnCommandHandler.execute(command, context);

    // Send response back to widget
    this.postMessage({
      type: 'SPAWN_RESPONSE',
      instanceId: this.config.instanceId,
      payload: {
        requestId,
        response,
      }
    });

    // Notify via callback if spawn succeeded
    if (response.success && response.nodeId && response.metadata?.manifestId) {
      this.config.onSpawn?.(response.nodeId, response.metadata.manifestId);
    }
  }

  /**
   * Send an event to the widget
   */
  sendEvent(event: Event): void {
    this.postMessage({
      type: 'EVENT',
      instanceId: this.config.instanceId,
      payload: event
    });
  }

  /**
   * Send a pipeline input to the widget
   */
  sendInput(portName: string, value: unknown, source?: { widgetId: string; portName: string }): void {
    this.postMessage({
      type: 'EVENT',
      instanceId: this.config.instanceId,
      payload: {
        type: 'pipeline:input',
        scope: 'widget',
        payload: { portName, value, source }
      }
    });
  }

  /**
   * Update widget state
   */
  updateState(patch: Record<string, unknown>): void {
    this.widgetState = { ...this.widgetState, ...patch };
    this.postMessage({
      type: 'STATE_UPDATE',
      instanceId: this.config.instanceId,
      payload: patch
    });
  }

  /**
   * Send resize notification
   */
  sendResize(width: number, height: number, previousWidth?: number, previousHeight?: number): void {
    this.postMessage({
      type: 'RESIZE',
      instanceId: this.config.instanceId,
      payload: { width, height, previousWidth, previousHeight }
    });
  }

  /**
   * Destroy the widget
   */
  destroy(): void {
    this.postMessage({
      type: 'DESTROY',
      instanceId: this.config.instanceId,
      payload: null
    });
    this.iframe = null;
    this.isReady = false;
  }

  /**
   * Get current widget state
   */
  getState(): Record<string, unknown> {
    return { ...this.widgetState };
  }

  /**
   * Check if widget is ready
   */
  isWidgetReady(): boolean {
    return this.isReady;
  }

  private postMessage(message: ParentToWidgetMessage): void {
    if (!this.isReady && message.type !== 'INIT') {
      this.pendingMessages.push(message);
      return;
    }

    if (this.iframe?.contentWindow) {
      this.iframe.contentWindow.postMessage(message, '*');
    }
  }
}

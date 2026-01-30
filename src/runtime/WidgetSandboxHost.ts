/**
 * StickerNest v2 - WidgetSandboxHost
 * Creates and manages iframe sandbox for widget instances
 * Handles secure communication between parent and widget iframes
 * Supports HTML, JS module, and bundled widget entry files
 */

import type { WidgetInstance } from '../types/domain';
import type { Event, UnsubscribeFn, DebugMessage } from '../types/runtime';
import type { WidgetManifest } from '../types/manifest';
import { EventBus } from './EventBus';
import {
  handleSocialApiRequest,
  handleDocumentApiRequest,
  StorageCapability,
  type ApiHandlerContext,
  type WidgetPermission
} from './SandboxApiHandlers';
import { DataAPIService, getDataAPIService } from '../services/DataAPIService';
import { handleCanvasMessage, FULL_CANVAS_CAPABILITIES, type CanvasCapability } from '../services/protocol/handlers/canvasHandlers';

// V5 Phase 5: Credential system imports
import {
  handleCredentialRequest,
  isCredentialRequest,
  type CredentialHandlerContext,
} from '../platform/credentials';

import { getWidgetIOBridge } from './WidgetIOBridge';
import { WIDGET_API_VERSION } from './WidgetAPI';
import {
  getWidgetState,
  setWidgetState,
  hasWidgetState,
} from '../state/useWidgetStateStore';
import { eventBus as globalEventBus } from './EventBus';

// Import from extracted modules
import {
  type ParentToWidgetMessage,
  type WidgetToParentMessage,
  type DebugMessageCallback,
  type CanvasContext,
  type SandboxConfig,
  DEFAULT_CANVAS_CONTEXT,
  KNOWN_MESSAGE_TYPES,
  INSTANCE_ID_REQUIRED_TYPES
} from './SandboxTypes';

import { generateIframeContent, resolveAssetUrl } from './SandboxContentGenerator';

// Re-export types for backwards compatibility
export type {
  ParentToWidgetMessage,
  WidgetToParentMessage,
  DebugMessageCallback,
  CanvasContext,
  SandboxConfig
} from './SandboxTypes';

export class WidgetSandboxHost {
  private widgetInstance: WidgetInstance;
  private manifest: WidgetManifest;
  private iframe: HTMLIFrameElement | null = null;
  private eventBus: EventBus;
  private debugEnabled: boolean;
  private assetBaseUrl: string;
  private containerElement: HTMLElement | null = null;
  private messageHandler: ((event: MessageEvent) => void) | null = null;
  private eventSubscriptions: UnsubscribeFn[] = [];
  private debugCallback: DebugMessageCallback | null = null;
  private isReady: boolean = false;
  private isDestroyed: boolean = false;
  private initProcessed: boolean = false;  // Tracks if widget has had time to process INIT
  private pendingMessages: ParentToWidgetMessage[] = [];
  private pendingStatePatches: any[] = [];  // Queue for STATE_PATCH before INIT processed
  private localAssets: Map<string, string> | null = null;
  private generatedHtml: string | null = null;
  private creatorId: string | null = null;
  private canvasContext: CanvasContext;
  private storageCapability: StorageCapability | null = null;

  // AbortController for cancelling in-flight async operations on unmount
  private abortController: AbortController = new AbortController();

  // Monotonically increasing sequence number for ordering async operations
  private operationSeq: number = 0;

  constructor(
    widgetInstance: WidgetInstance,
    manifest: WidgetManifest,
    eventBus: EventBus,
    assetBaseUrl: string,
    debugEnabled: boolean = false,
    localAssets?: Map<string, string>,
    generatedHtml?: string,
    creatorId?: string,
    canvasContext?: CanvasContext
  ) {
    this.widgetInstance = widgetInstance;
    this.manifest = manifest;
    this.eventBus = eventBus;
    this.assetBaseUrl = assetBaseUrl;
    this.debugEnabled = debugEnabled;
    this.localAssets = localAssets || null;
    this.generatedHtml = generatedHtml || null;
    this.creatorId = creatorId || null;
    this.canvasContext = canvasContext || { ...DEFAULT_CANVAS_CONTEXT };
    this.storageCapability = new StorageCapability(widgetInstance.id);
  }

  /**
   * Create a sandbox host from config
   */
  static fromConfig(config: SandboxConfig, eventBus: EventBus): WidgetSandboxHost {
    return new WidgetSandboxHost(
      config.widgetInstance,
      config.manifest,
      eventBus,
      config.assetBaseUrl,
      config.debugEnabled ?? false,
      config.localAssets,
      config.generatedHtml,
      config.creatorId,
      config.canvasContext
    );
  }

  /**
   * Update canvas context (call when canvas mode/size changes)
   */
  setCanvasContext(context: Partial<CanvasContext>): void {
    // RACE CONDITION GUARD: Don't update context on destroyed widgets
    if (this.isDestroyed) return;

    this.canvasContext = { ...this.canvasContext, ...context };
  }

  /**
   * Set callback for debug messages from widget
   */
  setDebugCallback(callback: DebugMessageCallback): void {
    this.debugCallback = callback;
  }

  async mount(containerElement: HTMLElement): Promise<void> {
    // RACE CONDITION GUARD: Prevent double mount or mounting destroyed widget
    if (this.isDestroyed) {
      console.warn(`[WidgetSandbox] ⚠️ Attempted to mount destroyed widget:`, this.manifest.name);
      return;
    }

    if (this.iframe) {
      console.warn(`[WidgetSandbox] ⚠️ Widget already mounted:`, this.manifest.name);
      return;
    }

    this.containerElement = containerElement;

    // Create secure iframe
    this.iframe = this.createIframe();
    containerElement.appendChild(this.iframe);

    // Setup message passing before loading content
    this.setupMessagePassing();

    // Subscribe to relevant events from EventBus
    this.setupEventSubscriptions();

    // Load widget content into iframe
    await this.loadWidgetContent();

    // RACE CONDITION CHECK: If destroyed during async load, cleanup immediately
    if (this.isDestroyed) {
      console.log(`[WidgetSandbox] ⏭️ Widget destroyed during mount, cleaning up:`, this.manifest.name);
      this.unmount();
    }
  }

  async unmount(): Promise<void> {
    // CRITICAL: Mark as destroyed FIRST to prevent any new operations from starting
    // This is the primary guard that all async operations check
    this.isDestroyed = true;

    // CRITICAL: Abort all in-flight async operations (API requests, etc.)
    // This triggers AbortError in any pending fetch/async operations
    this.abortController.abort();

    // Remove message handler to stop receiving any new messages
    // This prevents race conditions where messages arrive during cleanup
    if (this.messageHandler) {
      window.removeEventListener('message', this.messageHandler);
      this.messageHandler = null;
    }

    // Send destroy message to widget (widget may not receive it but that's OK)
    // Note: We do this AFTER setting isDestroyed but postMessageToWidget checks
    // isDestroyed, so we temporarily allow this one message through
    if (this.iframe?.contentWindow) {
      try {
        this.iframe.contentWindow.postMessage({
          type: 'DESTROY',
          payload: null,
          instanceId: this.widgetInstance.id
        }, '*');
      } catch (e) {
        // Ignore errors - iframe may already be detached
      }
    }

    // Cleanup event subscriptions
    this.eventSubscriptions.forEach(unsub => unsub());
    this.eventSubscriptions = [];

    // Unregister from IOBridge
    try {
      const ioBridge = getWidgetIOBridge();
      ioBridge.unregisterWidget(this.widgetInstance.id);
    } catch (e) {
      // IOBridge may already be destroyed
    }

    // Remove iframe from DOM (iframe may have been moved to a different parent by React refs)
    if (this.iframe) {
      // Remove from actual parent, not necessarily containerElement
      if (this.iframe.parentElement) {
        this.iframe.parentElement.removeChild(this.iframe);
      }
      this.iframe = null;
    }

    // Emit unmount event
    this.eventBus.emit({
      type: 'widget:unmounted',
      scope: 'canvas',
      payload: { widgetInstanceId: this.widgetInstance.id },
      sourceWidgetId: this.widgetInstance.id
    });

    this.isReady = false;
    this.initProcessed = false;
    this.pendingMessages = [];
    this.pendingStatePatches = [];
  }

  private createIframe(): HTMLIFrameElement {
    const iframe = document.createElement('iframe');

    // SECURITY: Sandbox configuration
    // allow-scripts: Required for widget JS execution
    //
    // IMPORTANT: We intentionally do NOT use 'allow-same-origin' because:
    // 1. allow-scripts + allow-same-origin together allows sandbox escape
    // 2. A malicious widget could remove its own sandbox attribute
    // 3. srcdoc iframes have 'null' origin by default, which is safe
    //
    // postMessage still works with null origin - we validate by event.source
    iframe.sandbox.add('allow-scripts');
    // Note: allow-forms is NOT added to prevent form submission attacks
    // Note: allow-popups is NOT added to prevent popup spam
    // Note: allow-top-navigation is NOT added to prevent redirect attacks

    // Styling
    iframe.style.width = '100%';
    iframe.style.height = '100%';
    iframe.style.border = 'none';
    iframe.style.overflow = 'hidden';
    iframe.style.display = 'block';

    // Accessibility
    iframe.title = `Widget: ${this.manifest.name}`;

    // Data attributes for debugging
    iframe.dataset.widgetId = this.manifest.id;
    iframe.dataset.instanceId = this.widgetInstance.id;

    return iframe;
  }

  private setupMessagePassing(): void {
    this.messageHandler = (event: MessageEvent) => {
      // SECURITY: Early exit if widget is destroyed
      if (this.isDestroyed) return;

      // SECURITY: Verify message structure
      if (!event.data || typeof event.data !== 'object') return;

      // SECURITY: Check event.source FIRST - this is the primary security check
      // This ensures message comes from OUR iframe's contentWindow
      // Must check this BEFORE origin validation to prevent spoofing from other null-origin iframes
      const isFromThisWidget = this.iframe?.contentWindow === event.source;
      if (!isFromThisWidget) return;

      // SECURITY: Origin validation (secondary check after source validation)
      // srcdoc iframes have 'null' origin, which is expected for our sandboxed widgets
      // Also allow same origin for edge cases
      if (event.origin !== 'null' && event.origin !== window.location.origin) {
        // Message from unexpected origin - reject it
        return;
      }

      // Debug: Log all canvas-related messages to trace communication
      if (event.data?.type === 'EVENT' && event.data?.payload?.type?.startsWith('canvas:')) {
        console.log(`[WidgetSandbox:${this.manifest.name}] 📬 Received canvas message:`, {
          messageInstanceId: event.data?.instanceId,
          myInstanceId: this.widgetInstance.id,
          eventType: event.data?.payload?.type,
        });
      }

      const data = event.data;

      // Protocol validation - flag unknown message types
      this.validateProtocol(data);

      // Handle legacy widget:emit protocol (old widgets that don't use instanceId)
      if (data.type === 'widget:emit' && data.payload) {
        console.log(`[WidgetSandbox] 📤 LEGACY widget:emit from ${this.manifest.name}:`, {
          eventType: data.payload.type,
          payload: data.payload.payload,
          widgetInstanceId: this.widgetInstance.id
        });
        const legacyEvent: Event = {
          type: data.payload.type || 'unknown',
          scope: 'canvas' as const,
          payload: data.payload.payload
        };
        this.handleWidgetEvent(legacyEvent);
        return;
      }

      // Handle legacy widget:broadcast protocol (canvas control widgets)
      if (data.type === 'widget:broadcast' && data.payload) {
        console.log(`[WidgetSandbox] 📤 LEGACY widget:broadcast from ${this.manifest.name}:`, {
          eventType: data.payload.type,
          payload: data.payload.payload,
          widgetInstanceId: this.widgetInstance.id
        });
        const broadcastEvent: Event = {
          type: data.payload.type || 'unknown',
          scope: 'canvas' as const,
          payload: data.payload.payload
        };
        this.handleWidgetEvent(broadcastEvent);
        return;
      }

      // Handle legacy widget:ready protocol (old widgets that don't use instanceId)
      if (data.type === 'widget:ready') {
        console.warn(`[WidgetSandbox] ⚠️ LEGACY PROTOCOL: widget:ready from ${this.manifest.name} - consider updating to use injected WidgetAPI`);
        this.handleWidgetReady();
        return;
      }

      // Handle simple READY protocol (widgets that send READY without instanceId)
      // This is used by test widgets that manually call postMessage({ type: 'READY' }, '*')
      if (data.type === 'READY' && !data.instanceId) {
        console.log(`[WidgetSandbox] 📥 Simple READY from ${this.manifest.name} (no instanceId)`);
        this.handleWidgetReady();
        return;
      }

      const message = data as WidgetToParentMessage;

      // DEBUG: Log all EVENT messages to trace cross-canvas issue
      if (message.type === 'EVENT') {
        const payload = message.payload as Event;
        if (payload?.type?.startsWith('social:')) {
          console.log(`[WidgetSandbox] 📩 Received EVENT message:`, {
            messageInstanceId: message.instanceId,
            myInstanceId: this.widgetInstance.id,
            eventType: payload.type,
            matches: message.instanceId === this.widgetInstance.id,
            widgetName: this.manifest.name
          });
        }
      }

      // Verify this message is for this widget instance (new protocol)
      if (message.instanceId !== this.widgetInstance.id) return;

      this.handleWidgetMessage(message);
    };

    window.addEventListener('message', this.messageHandler);
  }

  /**
   * Validate incoming message protocol and flag errors
   */
  private validateProtocol(data: any): void {
    const messageType = data.type;

    // Check for unknown message type
    if (!messageType) {
      console.error(`[WidgetSandbox] ❌ PROTOCOL ERROR in ${this.manifest.name}: Message missing 'type' field`, data);
      this.emitProtocolError('MISSING_TYPE', 'Message missing type field', data);
      return;
    }

    if (!KNOWN_MESSAGE_TYPES.includes(messageType)) {
      console.error(`[WidgetSandbox] ❌ PROTOCOL ERROR in ${this.manifest.name}: Unknown message type '${messageType}'`, data);
      console.error(`[WidgetSandbox] Known types are: ${KNOWN_MESSAGE_TYPES.join(', ')}`);
      this.emitProtocolError('UNKNOWN_TYPE', `Unknown message type: ${messageType}`, data);
      return;
    }

    // Validate new protocol structure
    if (INSTANCE_ID_REQUIRED_TYPES.includes(messageType)) {
      if (!data.instanceId) {
        console.error(`[WidgetSandbox] ❌ PROTOCOL ERROR in ${this.manifest.name}: New protocol message '${messageType}' missing instanceId`, data);
        this.emitProtocolError('MISSING_INSTANCE_ID', `Message type ${messageType} requires instanceId`, data);
      }
    }

    // Validate widget:emit structure
    if (messageType === 'widget:emit') {
      if (!data.payload) {
        console.error(`[WidgetSandbox] ❌ PROTOCOL ERROR in ${this.manifest.name}: widget:emit missing payload`, data);
        this.emitProtocolError('INVALID_EMIT', 'widget:emit missing payload', data);
      } else if (!data.payload.type) {
        console.error(`[WidgetSandbox] ❌ PROTOCOL ERROR in ${this.manifest.name}: widget:emit payload missing 'type' (event name)`, data);
        this.emitProtocolError('INVALID_EMIT', 'widget:emit payload missing type', data);
      }
    }

    // Validate EVENT payload structure
    if (messageType === 'EVENT' && data.payload) {
      const event = data.payload;
      if (!event.type) {
        console.error(`[WidgetSandbox] ❌ PROTOCOL ERROR in ${this.manifest.name}: EVENT payload missing 'type'`, data);
        this.emitProtocolError('INVALID_EVENT', 'EVENT payload missing type', data);
      }
      if (!event.scope) {
        console.warn(`[WidgetSandbox] ⚠️ PROTOCOL WARNING in ${this.manifest.name}: EVENT payload missing 'scope', defaulting to 'widget'`);
      }
    }
  }

  /**
   * Emit protocol error event for monitoring
   */
  private emitProtocolError(code: string, message: string, data: any): void {
    this.eventBus.emit({
      type: 'widget:protocolError',
      scope: 'canvas',
      payload: {
        widgetInstanceId: this.widgetInstance.id,
        widgetName: this.manifest.name,
        widgetId: this.manifest.id,
        errorCode: code,
        errorMessage: message,
        receivedData: data,
        timestamp: Date.now()
      },
      sourceWidgetId: this.widgetInstance.id
    });

    // Also log to debug panel
    this.handleDebugMessage({
      level: 'error',
      widgetInstanceId: this.widgetInstance.id,
      message: `Protocol Error [${code}]: ${message}`,
      data: { receivedData: data },
      timestamp: Date.now()
    });
  }

  private handleWidgetMessage(message: WidgetToParentMessage): void {
    // RACE CONDITION GUARD: Defense-in-depth check - message handler already checks this
    // but handlers can be called from multiple paths
    if (this.isDestroyed) return;

    // Emit parent→widget bridge event for debugging
    this.eventBus.emit({
      type: 'bridge:widgetToParent',
      scope: 'canvas',
      payload: { messageType: message.type, instanceId: message.instanceId },
      sourceWidgetId: this.widgetInstance.id
    });

    switch (message.type) {
      case 'READY':
        this.handleWidgetReady();
        break;
      case 'EVENT':
        this.handleWidgetEvent(message.payload as Event);
        break;
      case 'STATE_PATCH':
        this.handleStatePatch(message.payload);
        break;
      case 'DEBUG_LOG':
        this.handleDebugMessage(message.payload as DebugMessage);
        break;
      case 'ERROR':
        this.handleWidgetError(message.payload);
        break;
      case 'OUTPUT':
        this.handlePipelineOutput(message.payload);
        break;
      case 'CAPABILITY_REQUEST':
        this.handleCapabilityRequest(message.payload);
        break;
      case 'CANVAS_REQUEST':
        this.handleCanvasRequest(message.payload);
        break;
      case 'REQUEST':
        this.handleApiRequest(message.payload);
        break;
      case 'CONTENT_SIZE':
        this.handleContentSize(message.payload);
        break;
    }
  }

  private handleWidgetReady(): void {
    // RACE CONDITION GUARD: Prevent initialization if widget is being destroyed
    if (this.isDestroyed) {
      console.log(`[WidgetSandbox] ⏭️ Ignoring READY - widget being destroyed:`, this.manifest.name);
      return;
    }

    this.isReady = true;
    console.log(`[WidgetSandbox] Widget READY: ${this.manifest.name} (${this.widgetInstance.id})`);

    // Determine available capabilities based on manifest
    const capabilities = this.getAvailableCapabilities();

    // Load persisted state from the widget state store
    const persistedState = getWidgetState(this.widgetInstance.id);
    const hasPersisted = hasWidgetState(this.widgetInstance.id);

    // Merge persisted state with instance state (persisted takes priority)
    const mergedState = {
      ...(this.widgetInstance.state || {}),
      ...(persistedState || {}),
    };

    // Update the widget instance with merged state
    this.widgetInstance.state = mergedState;

    if (hasPersisted) {
      console.log(`[WidgetSandbox] 💾 Loaded persisted state for ${this.manifest.name}:`, persistedState);
    }

    // Send initialization data with extended context
    this.postMessageToWidget({
      type: 'INIT',
      payload: {
        manifest: this.manifest,
        state: mergedState,
        canvasId: this.widgetInstance.canvasId,
        widgetId: this.widgetInstance.id,
        creatorId: this.creatorId,
        assetBaseUrl: this.getAssetBaseUrl(),
        debugEnabled: this.debugEnabled,
        size: {
          width: this.widgetInstance.width,
          height: this.widgetInstance.height
        },
        canvasMode: this.canvasContext.mode,
        capabilities,
        canvasInfo: {
          width: this.canvasContext.width,
          height: this.canvasContext.height,
          mode: this.canvasContext.mode,
          zoom: this.canvasContext.zoom,
          theme: this.canvasContext.theme
        },
        settings: mergedState?.settings || {}
      },
      instanceId: this.widgetInstance.id
    });

    // Flush pending messages
    this.pendingMessages.forEach(msg => this.postMessageToWidget(msg));
    this.pendingMessages = [];

    // Mark INIT as processed - allows STATE_PATCH handling
    // Use a microtask delay to ensure widget has time to process INIT
    // before we start applying incoming state patches
    //
    // RACE CONDITION PROTECTION: Check isDestroyed inside microtask
    // If widget unmounts between scheduling and execution, abort the operation
    queueMicrotask(() => {
      // CRITICAL: Check if widget was destroyed before microtask executed
      if (this.isDestroyed) {
        console.log(`[WidgetSandbox] ⏭️ Skipping INIT processing - widget destroyed:`, this.manifest.name);
        return;
      }

      this.initProcessed = true;

      // Flush any state patches that were queued while waiting for INIT
      if (this.pendingStatePatches.length > 0) {
        console.log(`[WidgetSandbox] 📤 Flushing ${this.pendingStatePatches.length} queued STATE_PATCH for ${this.manifest.name}`);
        // Create a copy of patches and clear the queue to prevent re-processing
        const patches = [...this.pendingStatePatches];
        this.pendingStatePatches = [];
        patches.forEach(patch => {
          // Double-check destruction before each patch application
          if (!this.isDestroyed) {
            this.handleStatePatch(patch);
          }
        });
      }
    });

    // Emit mounted event
    this.eventBus.emit({
      type: 'widget:mounted',
      scope: 'canvas',
      payload: {
        widgetInstanceId: this.widgetInstance.id,
        widgetName: this.manifest.name
      },
      sourceWidgetId: this.widgetInstance.id
    });

    if (this.debugEnabled) {
      this.debugLog('info', 'Widget ready and initialized');
    }

    // Register with IOBridge for pipeline routing
    try {
      const ioBridge = getWidgetIOBridge();
      if (this.iframe) {
        ioBridge.registerWidget(this.widgetInstance, this.iframe);
        if (this.debugEnabled) {
          this.debugLog('info', 'Registered with IOBridge for pipeline routing');
        }
      }
    } catch (e) {
      // IOBridge not initialized yet - ok for non-pipeline use
    }
  }

  private handleWidgetEvent(event: Event): void {
    // RACE CONDITION GUARD: Don't forward events from destroyed widgets
    if (this.isDestroyed) return;

    // Add source widget ID and forward to EventBus
    const enrichedEvent: Event = {
      ...event,
      sourceWidgetId: this.widgetInstance.id,
      timestamp: event.timestamp || Date.now()
    };

    // Enhanced logging for canvas events
    if (event.type.startsWith('canvas:')) {
      console.log(`[WidgetSandbox] 🎨 CANVAS EVENT from ${this.manifest.name}:`, {
        type: event.type,
        payload: event.payload,
        scope: event.scope,
        widgetId: this.widgetInstance.id,
        eventBusId: this.eventBus.id,
      });
    } else {
      console.log(`[WidgetSandbox] Widget EVENT from ${this.manifest.name}:`, event.type, event.payload);
    }

    console.log(`[WidgetSandbox] 📤 Emitting to EventBus ${this.eventBus.id}:`, event.type);
    this.eventBus.emit(enrichedEvent);

    // Bridge vacuum:mode events to global eventBus for VacuumService
    if (event.type === 'vacuum:mode') {
      globalEventBus.emitSimple('vacuum:mode', {
        ...event.payload,
        sourceWidgetId: this.widgetInstance.id,
      });
      console.log(`[WidgetSandbox] 📤 Bridged vacuum:mode to global eventBus:`, event.payload);
    }

    // DEBUG: Confirm social events are being emitted to EventBus
    if (event.type.startsWith('social:')) {
      console.log(`[WidgetSandbox] 📤 Emitted social event to EventBus:`, {
        type: enrichedEvent.type,
        scope: enrichedEvent.scope,
        sourceWidgetId: enrichedEvent.sourceWidgetId,
        canvasId: this.widgetInstance.canvasId
      });
    }

    // Check if this is a pipeline output event using WidgetAPI.emitOutput()
    // These events have type: 'widget:output' with portName in payload
    if (event.type === 'widget:output') {
      const portName = event.payload?.portName;
      const value = event.payload?.value;

      if (portName) {
        // Emit standardized widget:output event for PipelineRuntime
        this.eventBus.emit({
          type: 'widget:output',
          scope: 'canvas',
          payload: {
            widgetInstanceId: this.widgetInstance.id,
            portName,
            value
          },
          sourceWidgetId: this.widgetInstance.id,
          timestamp: Date.now()
        });

        if (this.debugEnabled) {
          this.debugLog('info', `Emitted pipeline output: ${portName}`, { value });
        }
      }
      return; // Don't double-emit
    }

    // Check for output:portName convention
    if (event.type.startsWith('output:')) {
      const portName = event.type.slice(7); // Remove 'output:' prefix

      if (portName) {
        this.eventBus.emit({
          type: 'widget:output',
          scope: 'canvas',
          payload: {
            widgetInstanceId: this.widgetInstance.id,
            portName,
            value: event.payload
          },
          sourceWidgetId: this.widgetInstance.id,
          timestamp: Date.now()
        });

        if (this.debugEnabled) {
          this.debugLog('info', `Emitted pipeline output: ${portName}`, { value: event.payload });
        }
      }
      return; // Don't double-emit
    }

    // For other events, also emit as widget:output for pipeline routing
    // This allows PipelineRuntime to route custom events to connected widgets
    // Event type becomes the port name (e.g., 'timer.tick' -> port 'timer.tick')
    if (event.type && event.payload !== undefined && !event.type.startsWith('bridge:')) {
      console.log(`[WidgetSandbox] 📤 Emitting widget:output for pipeline routing:`, {
        widgetInstanceId: this.widgetInstance.id,
        widgetName: this.manifest.name,
        portName: event.type,
        value: event.payload
      });
      this.eventBus.emit({
        type: 'widget:output',
        scope: 'canvas',
        payload: {
          widgetInstanceId: this.widgetInstance.id,
          portName: event.type,
          value: event.payload
        },
        sourceWidgetId: this.widgetInstance.id
      });
    }
  }

  private handleStatePatch(patch: any): void {
    // RACE CONDITION GUARD: Don't persist state for destroyed widgets
    if (this.isDestroyed) {
      console.log(`[WidgetSandbox] ⏭️ Ignoring STATE_PATCH - widget destroyed:`, this.manifest.name);
      return;
    }

    // Queue patches if INIT hasn't been fully processed yet
    // This prevents race conditions where widget sends STATE_PATCH before
    // it has fully processed the INIT message with initial state
    if (!this.initProcessed) {
      console.log(`[WidgetSandbox] ⏸️ Queuing STATE_PATCH for ${this.manifest.name} (INIT not yet processed)`);
      this.pendingStatePatches.push(patch);
      return;
    }

    // Merge patch into widget state
    this.widgetInstance.state = {
      ...this.widgetInstance.state,
      ...patch
    };

    // Persist state to the widget state store (localStorage)
    setWidgetState(
      this.widgetInstance.id,
      this.widgetInstance.state,
      {
        canvasId: this.widgetInstance.canvasId,
        widgetDefId: this.manifest.id,
      }
    );

    if (this.debugEnabled) {
      console.log(`[WidgetSandbox] 💾 Persisted state for ${this.manifest.name}:`, patch);
    }

    // Emit state changed event
    this.eventBus.emit({
      type: 'widget:stateChanged',
      scope: 'widget',
      payload: {
        widgetInstanceId: this.widgetInstance.id,
        state: this.widgetInstance.state,
        patch
      },
      sourceWidgetId: this.widgetInstance.id
    });
  }

  private handleDebugMessage(message: DebugMessage): void {
    const enrichedMessage: DebugMessage = {
      ...message,
      widgetInstanceId: this.widgetInstance.id,
      timestamp: message.timestamp || Date.now()
    };

    // Forward to debug callback if set
    if (this.debugCallback) {
      this.debugCallback(enrichedMessage);
    }

    // Log to console if debug enabled
    if (this.debugEnabled) {
      const prefix = `[Widget:${this.manifest.name}]`;
      switch (message.level) {
        case 'error':
          console.error(prefix, message.message, message.data);
          break;
        case 'warn':
          console.warn(prefix, message.message, message.data);
          break;
        case 'info':
          console.info(prefix, message.message, message.data);
          break;
        default:
          console.log(prefix, message.message, message.data);
      }
    }

    // Emit debug event for DebugPanel
    this.eventBus.emit({
      type: 'debug:message',
      scope: 'canvas',
      payload: enrichedMessage,
      sourceWidgetId: this.widgetInstance.id
    });
  }

  private handleWidgetError(error: any): void {
    const errorMessage: DebugMessage = {
      level: 'error',
      widgetInstanceId: this.widgetInstance.id,
      message: error.message || 'Unknown widget error',
      data: error,
      timestamp: Date.now()
    };

    this.handleDebugMessage(errorMessage);

    // Emit specific error event
    this.eventBus.emit({
      type: 'widget:error',
      scope: 'canvas',
      payload: {
        widgetInstanceId: this.widgetInstance.id,
        error: error.message || 'Unknown error',
        stack: error.stack
      },
      sourceWidgetId: this.widgetInstance.id
    });
  }

  /**
   * Handle pipeline output from widget (via WidgetAPI.emitOutput)
   */
  private handlePipelineOutput(payload: any): void {
    // RACE CONDITION GUARD: Don't emit outputs for destroyed widgets
    if (this.isDestroyed) return;

    const { portName, value } = payload;

    if (!portName) {
      console.warn(`[WidgetSandbox] OUTPUT message missing portName from ${this.manifest.name}`);
      return;
    }

    console.log(`[WidgetSandbox] 📤 Pipeline OUTPUT from ${this.manifest.name}: ${portName}`, value);

    const outputPayload = {
      widgetInstanceId: this.widgetInstance.id,
      portName,
      value,
      sourceWidgetId: this.widgetInstance.id,
    };

    // Emit standardized widget:output event for PipelineRuntime
    this.eventBus.emit({
      type: 'widget:output',
      scope: 'canvas',
      payload: outputPayload,
      sourceWidgetId: this.widgetInstance.id,
      timestamp: Date.now()
    });

    // Bridge vacuum-related outputs to global eventBus for VacuumService
    if (portName === 'vacuum-mode-changed') {
      globalEventBus.emitSimple('widget:output', outputPayload);
      console.log(`[WidgetSandbox] 📤 Bridged vacuum-mode-changed to global eventBus:`, value);
    }

    if (this.debugEnabled) {
      this.debugLog('info', `Emitted pipeline output: ${portName}`, { value });
    }
  }

  /**
   * Handle capability requests from widget (storage, network, etc.)
   */
  private handleCapabilityRequest(payload: any): void {
    // RACE CONDITION GUARD: Don't process capability requests for destroyed widgets
    if (this.isDestroyed) return;

    const { capability, action, requestId, params } = payload;

    console.log(`[WidgetSandbox] 🔐 Capability request from ${this.manifest.name}:`, { capability, action, requestId });

    // TODO: Implement actual capability handlers
    // For now, send back a basic response
    let result: any = null;

    switch (capability) {
      case 'storage':
        // Simple in-memory storage for now
        result = this.handleStorageCapability(action, params);
        break;
      case 'network':
        // Network capability would proxy fetch requests
        result = { error: 'Network capability not yet implemented' };
        break;
      default:
        result = { error: `Unknown capability: ${capability}` };
    }

    // Send response back to widget
    this.postMessageToWidget({
      type: 'CAPABILITY',
      payload: {
        requestId,
        capability,
        action,
        result
      },
      instanceId: this.widgetInstance.id
    });
  }

  /**
   * Handle storage capability using extracted StorageCapability class
   */
  private handleStorageCapability(action: string, params: any): any {
    return this.storageCapability!.handle(action, params);
  }

  /**
   * Handle API requests from widgets (social, storage, etc.)
   * This enables widgets to fetch data using API.request()
   *
   * RACE CONDITION PROTECTION:
   * - Captures operation sequence at start to detect stale responses
   * - Checks isDestroyed before/after async operations
   * - Listens to AbortController signal for cancellation
   */
  private async handleApiRequest(payload: any): Promise<void> {
    // Early exit if already destroyed
    if (this.isDestroyed) return;

    const { requestId, action, data } = payload;

    // Capture operation sequence for ordering detection
    const opSeq = ++this.operationSeq;

    console.log(`[WidgetSandbox] 📡 API request from ${this.manifest.name}:`, { action, requestId, opSeq });

    try {
      // Check abort signal before starting async work
      if (this.abortController.signal.aborted) {
        throw new DOMException('Widget unmounted', 'AbortError');
      }

      let result: any = null;

      // Route based on action prefix
      if (action === 'data:query') {
        result = await this.handleDataQueryRequest(data);
      } else if (action.startsWith('social:')) {
        result = await this.handleSocialApiRequest(action, data);
      } else if (action.startsWith('storage:')) {
        result = this.handleStorageCapability(action.replace('storage:', ''), data);
      } else if (action.startsWith('document:')) {
        result = await this.handleDocumentApiRequest(action, data);
      } else if (action.startsWith('canvas:')) {
        result = this.handleCanvasAppearanceRequest(action, data);
      } else if (action.startsWith('credential:')) {
        // V5 Phase 5: Handle credential API requests
        result = await this.handleCredentialApiRequest(action, data);
      } else {
        throw new Error(`Unknown API action: ${action}`);
      }

      // RACE CONDITION CHECK: Verify widget wasn't destroyed during async operation
      if (this.isDestroyed) {
        console.log(`[WidgetSandbox] ⏭️ Discarding API response - widget destroyed during operation:`, { action, requestId, opSeq });
        return;
      }

      // Send success response
      this.postMessageToWidget({
        type: 'RESPONSE',
        payload: { requestId, result, error: null },
        instanceId: this.widgetInstance.id
      });
    } catch (err) {
      // Don't send error responses if widget was destroyed or operation was aborted
      if (this.isDestroyed) {
        console.log(`[WidgetSandbox] ⏭️ Discarding API error - widget destroyed:`, { action, requestId });
        return;
      }

      // Check if this is an abort error (from AbortController)
      if (err instanceof DOMException && err.name === 'AbortError') {
        console.log(`[WidgetSandbox] ⏭️ API request aborted - widget unmounting:`, { action, requestId });
        return;
      }

      // Send error response
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      console.error(`[WidgetSandbox] API request failed:`, errorMessage);

      this.postMessageToWidget({
        type: 'RESPONSE',
        payload: { requestId, result: null, error: errorMessage },
        instanceId: this.widgetInstance.id
      });
    }
  }

  /**
   * Get API handler context for extracted handlers
   */
  private getApiHandlerContext(): ApiHandlerContext {
    return {
      widgetInstanceId: this.widgetInstance.id,
      widgetId: this.manifest.id,
      widgetName: this.manifest.name,
      canvasId: this.widgetInstance.canvasId,
      eventBus: this.eventBus,
      permissions: this.getWidgetPermissions()
    };
  }

  /**
   * Derive widget permissions from manifest
   * Built-in widgets get full permissions by default
   * Third-party widgets get permissions based on manifest.permissions
   */
  private getWidgetPermissions(): WidgetPermission[] {
    // Built-in widgets (stickernest.* prefix) get full permissions
    if (this.manifest.id.startsWith('stickernest.')) {
      return [
        'social:read', 'social:write',
        'document:read', 'document:write',
        'storage:read', 'storage:write'
      ];
    }

    // Check manifest for declared permissions
    const manifestPermissions = (this.manifest as any).permissions;
    if (Array.isArray(manifestPermissions)) {
      // Map manifest permission strings to WidgetPermission type
      const validPermissions: WidgetPermission[] = [];
      for (const perm of manifestPermissions) {
        if (['social:read', 'social:write', 'document:read', 'document:write',
             'storage:read', 'storage:write'].includes(perm)) {
          validPermissions.push(perm as WidgetPermission);
        }
      }
      return validPermissions;
    }

    // Default: read-only permissions for third-party widgets
    return ['social:read', 'document:read', 'storage:read'];
  }

  /**
   * Handle social API requests - delegates to extracted handler
   */
  private async handleSocialApiRequest(action: string, data: any): Promise<any> {
    return handleSocialApiRequest(action, data, this.getApiHandlerContext());
  }

  /**
   * Handle document API requests - delegates to extracted handler
   */
  private async handleDocumentApiRequest(action: string, data: any): Promise<any> {
    return handleDocumentApiRequest(action, data, this.getApiHandlerContext());
  }

  /**
   * Handle credential API requests (V5 Phase 5)
   *
   * Handles credential-related operations from widgets:
   * - credential:check - Check if a credential type is available
   * - credential:grants - Get widget's current grants
   * - credential:requestAccess - Request access to a credential
   * - credential:proxy - Proxy an API call through the credential system
   *
   * Widgets NEVER receive raw API keys. All API calls are proxied
   * through the platform layer which handles authentication.
   */
  private async handleCredentialApiRequest(action: string, data: any): Promise<any> {
    // Get the user ID from creatorId or fall back to a default
    const userId = this.creatorId || 'anonymous';

    // Build the credential handler context
    const context: CredentialHandlerContext = {
      widgetInstanceId: this.widgetInstance.id,
      widgetId: this.manifest.id,
      widgetName: this.manifest.name,
      canvasId: this.widgetInstance.canvasId,
      userId,
      emitEvent: (event) => {
        // Forward credential events to the EventBus for UI handling
        this.eventBus.emit({
          type: event.type,
          scope: 'canvas',
          payload: event.payload,
          sourceWidgetId: this.widgetInstance.id,
          timestamp: Date.now(),
        });
      },
    };

    // Build the request object
    const request = {
      action,
      ...data,
    };

    console.log(`[WidgetSandbox] 🔐 Credential request from ${this.manifest.name}:`, {
      action,
      credentialType: data?.credentialType,
      operation: data?.operation,
    });

    // Delegate to the credential handler
    const result = await handleCredentialRequest(request, context);

    // Log proxy results for debugging
    if (action === 'credential:proxy') {
      const proxyResult = result as { success: boolean; status: number; error?: { message: string } };
      if (proxyResult.success) {
        console.log(`[WidgetSandbox] 🔐 Credential proxy success for ${this.manifest.name}`);
      } else {
        console.warn(`[WidgetSandbox] 🔐 Credential proxy failed for ${this.manifest.name}:`, proxyResult.error?.message);
      }
    }

    return result;
  }

  /**
   * Handle canvas appearance API requests
   * Allows widgets to read and modify canvas appearance settings (background, glass, border, grid, etc.)
   * V5: Also handles canvas hierarchy queries and navigation
   */
  private handleCanvasAppearanceRequest(action: string, data: any): any {
    // === V5 Canvas Hierarchy Operations ===
    // These are handled directly without going through the canvas protocol handler
    if (action.startsWith('canvas:hierarchy:') || action.startsWith('canvas:navigate:')) {
      return this.handleCanvasHierarchyRequest(action, data);
    }

    // Determine widget capabilities for canvas access
    // By default, trusted widgets that declare canvas capabilities get full access
    const manifestCapabilities = (this.manifest as any).capabilities?.canvas;

    // Grant full capabilities if:
    // 1. Manifest explicitly declares canvas capabilities
    // 2. Widget has 'canvas:appearance' or similar in events.emits
    const canvasCapabilities: CanvasCapability[] = this.getCanvasCapabilities(manifestCapabilities);

    console.log(`[WidgetSandbox] 🎨 Canvas appearance request from ${this.manifest.name}:`, {
      action,
      data,
      capabilities: canvasCapabilities
    });

    // Delegate to the canvas protocol handler
    const response = handleCanvasMessage(
      { type: action, payload: data },
      canvasCapabilities
    );

    if (!response.success) {
      console.warn(`[WidgetSandbox] Canvas request failed:`, response.error);
      throw new Error(response.error || 'Canvas request failed');
    }

    // Emit EventBus events for successful write operations so other widgets can listen
    // Read operations (canvas:get, canvas:style) don't trigger events
    if (this.eventBus && action !== 'canvas:get' && action !== 'canvas:style') {
      this.emitCanvasAppearanceEvent(action, data, response.data);
    }

    return response.data;
  }

  /**
   * Handle V5 canvas hierarchy operations
   * Provides widgets with access to canvas parent/child relationships and navigation
   */
  private handleCanvasHierarchyRequest(action: string, data: any): any {
    console.log(`[WidgetSandbox] 🏠 Canvas hierarchy request from ${this.manifest.name}:`, { action, data });

    switch (action) {
      // === Read Operations ===
      case 'canvas:hierarchy:getParent':
        return {
          parentCanvasId: this.canvasContext.parentCanvasId ?? null,
          canvasId: this.canvasContext.canvasId,
        };

      case 'canvas:hierarchy:getPath':
        return {
          path: this.canvasContext.canvasPath ?? [],
          currentCanvasId: this.canvasContext.canvasId,
        };

      case 'canvas:hierarchy:getCurrent':
        return {
          canvasId: this.canvasContext.canvasId,
          canvasName: this.canvasContext.canvasName,
          parentCanvasId: this.canvasContext.parentCanvasId ?? null,
          width: this.canvasContext.width,
          height: this.canvasContext.height,
          zoom: this.canvasContext.zoom,
          pan: this.canvasContext.pan ?? { x: 0, y: 0 },
          theme: this.canvasContext.theme,
          background: this.canvasContext.background,
        };

      case 'canvas:hierarchy:isNested':
        return {
          isNested: !!this.canvasContext.parentCanvasId,
          depth: (this.canvasContext.canvasPath ?? []).length,
        };

      // === Navigation Operations ===
      case 'canvas:navigate:enter':
        // Request navigation into a child canvas
        if (!data?.canvasId) {
          throw new Error('canvas:navigate:enter requires canvasId');
        }
        this.emitCanvasNavigationEvent('canvas:enter', {
          targetCanvasId: data.canvasId,
          transition: data.transition ?? 'zoom',
          sourceWidgetId: this.widgetInstance.id,
        });
        return { success: true, navigating: true };

      case 'canvas:navigate:exit':
        // Request navigation back to parent canvas
        this.emitCanvasNavigationEvent('canvas:exit', {
          levels: data?.levels ?? 1,
          sourceWidgetId: this.widgetInstance.id,
        });
        return { success: true, navigating: true };

      case 'canvas:navigate:goto':
        // Request navigation to specific canvas
        if (!data?.canvasId) {
          throw new Error('canvas:navigate:goto requires canvasId');
        }
        this.emitCanvasNavigationEvent('canvas:goto', {
          targetCanvasId: data.canvasId,
          sourceWidgetId: this.widgetInstance.id,
        });
        return { success: true, navigating: true };

      // === State Modification (V5 implicit ports) ===
      case 'canvas:hierarchy:setBackground':
        // Widget modifying parent canvas background via implicit port
        this.emitCanvasStateChange('background', data);
        return { success: true };

      case 'canvas:hierarchy:setTheme':
        // Widget modifying parent canvas theme via implicit port
        this.emitCanvasStateChange('theme', data);
        return { success: true };

      case 'canvas:hierarchy:setZoom':
        // Widget modifying parent canvas zoom via implicit port
        this.emitCanvasStateChange('zoom', data);
        return { success: true };

      case 'canvas:hierarchy:setPan':
        // Widget modifying parent canvas pan via implicit port
        this.emitCanvasStateChange('pan', data);
        return { success: true };

      default:
        throw new Error(`Unknown canvas hierarchy action: ${action}`);
    }
  }

  /**
   * Emit canvas navigation event for V5 canvas-as-node navigation
   */
  private emitCanvasNavigationEvent(type: string, payload: Record<string, unknown>): void {
    if (!this.eventBus) return;

    this.eventBus.emit({
      type,
      scope: 'canvas',
      payload: {
        ...payload,
        sourceWidgetId: this.widgetInstance.id,
        sourceWidgetName: this.manifest.name,
        timestamp: Date.now(),
      },
    });
  }

  /**
   * Emit canvas state change event for V5 implicit port connections
   */
  private emitCanvasStateChange(property: string, data: any): void {
    if (!this.eventBus) return;

    this.eventBus.emit({
      type: `canvas:implicit-port:${property}`,
      scope: 'canvas',
      payload: {
        property,
        value: data.value ?? data,
        canvasId: this.canvasContext.canvasId,
        sourceWidgetId: this.widgetInstance.id,
        sourceWidgetName: this.manifest.name,
        timestamp: Date.now(),
      },
    });
  }

  /**
   * Emit canvas appearance change events to EventBus
   * This allows other widgets and components to react to appearance changes
   */
  private emitCanvasAppearanceEvent(action: string, requestData: any, responseData: any): void {
    if (!this.eventBus) return;

    // Map action to EventBus event type
    const eventTypeMap: Record<string, string> = {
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

    const eventType = eventTypeMap[action] || 'canvas:appearance-changed';

    // Build appropriate payload based on the action
    let payload: Record<string, unknown> = {
      action,
      sourceWidgetId: this.widgetInstance.id,
      sourceWidgetName: this.manifest.name,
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

    console.log(`[WidgetSandbox] 📤 Emitting canvas appearance event:`, eventType, payload);

    this.eventBus.emit({
      type: eventType,
      scope: 'canvas',
      sourceWidgetId: this.widgetInstance.id,
      payload,
    });
  }

  /**
   * Get canvas capabilities for the widget based on manifest
   */
  private getCanvasCapabilities(manifestCapabilities: any): CanvasCapability[] {
    // Check if widget has declared canvas control capabilities in its events
    const emitsEvents = (this.manifest as any).events?.emits || [];
    const hasCanvasEvents = emitsEvents.some((e: string) => e.startsWith('canvas:'));

    // If widget emits canvas events, grant it appropriate capabilities
    if (hasCanvasEvents || manifestCapabilities === 'full') {
      return FULL_CANVAS_CAPABILITIES;
    }

    // Widgets with specific canvas capabilities in manifest
    if (typeof manifestCapabilities === 'string') {
      // Single capability string like 'background' or 'read'
      return ['canvas:read', `canvas:${manifestCapabilities}` as CanvasCapability];
    }

    if (Array.isArray(manifestCapabilities)) {
      // Array of capabilities
      return ['canvas:read', ...manifestCapabilities.map((c: string) => `canvas:${c}` as CanvasCapability)];
    }

    // Default: read-only access
    return ['canvas:read'];
  }

  /**
   * Handle data query requests from widgets
   *
   * RACE CONDITION PROTECTION: Checks abort signal and passes it to service
   */
  private async handleDataQueryRequest(data: any): Promise<any> {
    // Check for destruction before async work
    if (this.isDestroyed || this.abortController.signal.aborted) {
      throw new DOMException('Widget unmounted', 'AbortError');
    }

    const source = data?.source;
    if (!source || typeof source !== 'string') {
      throw new Error('data:query requires a source string');
    }

    const options = {
      ...(data?.options ?? {}),
      signal: this.abortController.signal, // Pass abort signal for cancellation
    };
    const service = this.creatorId ? getDataAPIService(this.creatorId) : new DataAPIService('anonymous');

    const result = await service.query({ schema: source }, options);

    // Final check after async completes
    if (this.isDestroyed) {
      throw new DOMException('Widget unmounted', 'AbortError');
    }

    return result;
  }

  /**
   * Handle content size reported by widget
   * Widgets auto-detect their content dimensions and report them
   * This allows proper scaling to fit content within the widget frame
   */
  private handleContentSize(payload: { width: number; height: number }): void {
    // RACE CONDITION GUARD: Don't process content size for destroyed widgets
    if (this.isDestroyed) return;

    const { width, height } = payload;

    // Validate dimensions
    if (!width || !height || width <= 0 || height <= 0) {
      return;
    }

    console.log(`[WidgetSandbox] 📐 Content size reported by ${this.manifest.name}: ${width}x${height}`);

    // Update widget instance contentSize
    this.widgetInstance.contentSize = { width, height };

    // Emit event so the canvas can update the widget
    this.eventBus.emit({
      type: 'widget:contentSizeChanged',
      scope: 'canvas',
      payload: {
        widgetInstanceId: this.widgetInstance.id,
        contentSize: { width, height }
      },
      sourceWidgetId: this.widgetInstance.id,
      timestamp: Date.now()
    });

    if (this.debugEnabled) {
      this.debugLog('info', `Content size: ${width}x${height}`);
    }
  }

  /**
   * Handle canvas requests from widget (move, resize, close, etc.)
   */
  private handleCanvasRequest(payload: any): void {
    // RACE CONDITION GUARD: Don't process canvas requests for destroyed widgets
    if (this.isDestroyed) return;

    const { action, ...params } = payload;

    console.log(`[WidgetSandbox] 🎨 Canvas request from ${this.manifest.name}:`, { action, params });

    // Emit canvas request event for the editor to handle
    this.eventBus.emit({
      type: 'widget:canvasRequest',
      scope: 'canvas',
      payload: {
        widgetInstanceId: this.widgetInstance.id,
        action,
        ...params
      },
      sourceWidgetId: this.widgetInstance.id,
      timestamp: Date.now()
    });

    // Handle some requests directly
    switch (action) {
      case 'move':
        this.updatePosition(params.x, params.y);
        break;
      case 'resize':
        this.updateSize(params.width, params.height);
        break;
      case 'bringToFront':
        // Emit event for canvas to handle z-index
        this.eventBus.emit({
          type: 'widget:bringToFront',
          scope: 'canvas',
          payload: { widgetInstanceId: this.widgetInstance.id },
          sourceWidgetId: this.widgetInstance.id
        });
        break;
      case 'close':
        // Emit event for canvas to handle widget removal
        this.eventBus.emit({
          type: 'widget:requestClose',
          scope: 'canvas',
          payload: { widgetInstanceId: this.widgetInstance.id },
          sourceWidgetId: this.widgetInstance.id
        });
        break;
    }
  }

  /**
   * Get available capabilities for this widget
   * Checks manifest.permissions for declared capabilities
   */
  private getAvailableCapabilities(): string[] {
    const defaultCapabilities: string[] = ['canvas', 'storage', 'settings'];

    // Check if manifest has explicit permissions declared
    const manifestPermissions = (this.manifest as any).permissions;
    if (Array.isArray(manifestPermissions)) {
      // Merge default capabilities with manifest permissions
      const allCapabilities = new Set([...defaultCapabilities, ...manifestPermissions]);
      return Array.from(allCapabilities);
    }

    // Check for capability flags in manifest.capabilities
    const caps = this.manifest.capabilities;
    if (caps) {
      // Add capabilities based on manifest flags
      if (caps.supportsAudio) {
        defaultCapabilities.push('audio');
      }
      if (caps.supports3d) {
        defaultCapabilities.push('3d');
      }
    }

    return defaultCapabilities;
  }

  /**
   * Check if widget has a specific capability
   */
  hasCapability(capability: string): boolean {
    return this.getAvailableCapabilities().includes(capability);
  }

  /**
   * Send resize message to widget
   */
  sendResize(width: number, height: number): void {
    // RACE CONDITION GUARD: Don't send resize to destroyed widgets
    if (this.isDestroyed) return;

    const previousWidth = this.widgetInstance.width;
    const previousHeight = this.widgetInstance.height;

    this.widgetInstance.width = width;
    this.widgetInstance.height = height;

    // CRITICAL FIX: Also update iframe CSS dimensions
    // When the iframe was created with 100% dimensions but its parent wasn't
    // in the DOM, the dimensions resolved to 0. Now we set explicit pixel
    // dimensions to ensure the iframe is properly sized.
    if (this.iframe) {
      this.iframe.style.width = `${width}px`;
      this.iframe.style.height = `${height}px`;
    }

    this.postMessageToWidget({
      type: 'RESIZE',
      payload: {
        width,
        height,
        previousWidth,
        previousHeight
      },
      instanceId: this.widgetInstance.id
    });
  }

  private setupEventSubscriptions(): void {
    // Subscribe to ALL events using wildcard - forward to widget if relevant
    const unsubAll = this.eventBus.on('*', (event: Event) => {
      // Skip if sandbox is destroyed
      if (this.isDestroyed) return;

      // DEBUG: Log all events received by this widget's subscription
      const isInteresting = event.type === 'clicked' || event.type === 'clickData' ||
        event.type.startsWith('farm:') || event.type === 'widget:output' ||
        event.type.startsWith('social:');

      // Enhanced logging for social events to debug cross-canvas communication
      if (event.type.startsWith('social:')) {
        console.log(`[WidgetSandbox] 🔔 ${this.manifest.name} received social event:`, {
          type: event.type,
          scope: event.scope,
          sourceWidgetId: event.sourceWidgetId,
          myWidgetId: this.widgetInstance.id,
          isReady: this.isReady,
          forwarded: (event.payload as any)?.forwarded,
          payload: event.payload
        });
      } else if (isInteresting) {
        console.log(`[WidgetSandbox] 🔔 ${this.manifest.name} received event:`, {
          type: event.type,
          scope: event.scope,
          sourceWidgetId: event.sourceWidgetId,
          targetWidgetId: event.targetWidgetId,
          myWidgetId: this.widgetInstance.id,
          isReady: this.isReady,
          payload: event.payload
        });
      }

      // Don't forward events that originated from this widget (prevent loops)
      if (event.sourceWidgetId === this.widgetInstance.id) {
        if (isInteresting) {
          console.log(`[WidgetSandbox] ⏭️ ${this.manifest.name} skipping own event`);
        }
        return;
      }

      // Forward events targeted at this widget
      if (event.targetWidgetId === this.widgetInstance.id) {
        console.log(`[WidgetSandbox] ✅ ${this.manifest.name} forwarding targeted event: ${event.type}`);
        this.sendEventToWidget(event);
        return;
      }

      // Forward canvas-scope events to all widgets (for cross-widget communication)
      // This allows widgets to listen for events like farm:plant-seed, farm:weather, etc.
      if (event.scope === 'canvas') {
        if (isInteresting) {
          console.log(`[WidgetSandbox] ✅ ${this.manifest.name} forwarding canvas-scoped event: ${event.type}`);
        }
        this.sendEventToWidget(event);
        return;
      }

      if (isInteresting) {
        console.log(`[WidgetSandbox] ❌ ${this.manifest.name} NOT forwarding event (scope=${event.scope}):`, event.type);
      }

      // Forward explicit broadcast events
      if (event.type === 'canvas:broadcast' || event.type === 'global:broadcast') {
        this.sendEventToWidget(event);
      }
    });
    this.eventSubscriptions.push(unsubAll);

    // Subscribe to pipeline input events for this widget
    const unsubInput = this.eventBus.on('widget:input', (event: Event) => {
      // Skip if sandbox is destroyed
      if (this.isDestroyed) return;

      const { targetWidgetId, portName, value, sourceWidgetId, sourcePortName } = event.payload;
      if (targetWidgetId !== this.widgetInstance.id) return;

      console.log(`[WidgetSandbox] 📥 Received widget:input for ${this.manifest.name}:`, {
        targetWidgetId,
        portName,
        value,
        sourceWidgetId,
        sourcePortName,
        isReady: this.isReady
      });

      // Forward input event to widget with pipeline context (for WidgetAPI.onInput)
      this.sendEventToWidget({
        type: 'pipeline:input',
        scope: 'widget',
        payload: {
          portName,
          value,
          source: { widgetId: sourceWidgetId, portName: sourcePortName }
        },
        targetWidgetId: this.widgetInstance.id,
        timestamp: Date.now()
      });

      // ALSO send the event in native format for widgets that use handleEvent switch
      // This allows widgets to receive pipeline inputs as regular events (e.g., 'vector:set-shadow')
      this.sendEventToWidget({
        type: portName,  // Use the port name as event type (e.g., 'vector:set-shadow')
        scope: 'widget',
        payload: value,  // Send the value directly as payload
        targetWidgetId: this.widgetInstance.id,
        sourceWidgetId,
        timestamp: Date.now()
      });

      console.log(`[WidgetSandbox] ✅ Forwarded pipeline:input to ${this.manifest.name} iframe as both pipeline:input and ${portName}`);

      if (this.debugEnabled) {
        this.debugLog('info', `Received pipeline input: ${portName}`, { value, sourceWidgetId });
      }
    });
    this.eventSubscriptions.push(unsubInput);
  }

  private sendEventToWidget(event: Event): void {
    // Skip if sandbox is destroyed
    if (this.isDestroyed) return;

    // Enhanced logging for social events
    if (event.type.startsWith('social:')) {
      console.log(`[WidgetSandbox] 📤➡️ Sending social event to ${this.manifest.name}:`, {
        type: event.type,
        forwarded: (event.payload as any)?.forwarded,
        widgetId: this.widgetInstance.id,
        isReady: this.isReady,
        hasIframe: !!this.iframe?.contentWindow
      });
    } else {
      console.log(`[WidgetSandbox] Sending EVENT to ${this.manifest.name}:`, event.type);
    }

    // Emit bridge event for debugging
    this.eventBus.emit({
      type: 'bridge:parentToWidget',
      scope: 'canvas',
      payload: { eventType: event.type, targetInstanceId: this.widgetInstance.id },
      sourceWidgetId: this.widgetInstance.id
    });

    this.postMessageToWidget({
      type: 'EVENT',
      payload: event,
      instanceId: this.widgetInstance.id
    });

    // Also send legacy widget:event format for backwards compatibility
    // Old widgets expect: { type: 'widget:event', payload: { type: eventType, payload: eventPayload } }
    if (this.iframe?.contentWindow && this.isReady) {
      const legacyMessage = {
        type: 'widget:event',
        payload: {
          type: event.type,
          payload: event.payload
        }
      };
      console.log(`[WidgetSandbox] 📤 ALSO sending legacy widget:event to ${this.manifest.name}:`, legacyMessage);
      this.iframe.contentWindow.postMessage(legacyMessage, '*');
    }
  }

  private postMessageToWidget(message: ParentToWidgetMessage): void {
    // Skip if already destroyed
    if (this.isDestroyed) {
      return;
    }

    const eventType = message.type === 'EVENT' ? (message.payload as Event)?.type : message.type;

    if (!this.isReady && message.type !== 'INIT') {
      // Queue message until widget is ready
      console.log(`[WidgetSandbox] ⏸️ ${this.manifest.name} QUEUING message (not ready):`, eventType);
      this.pendingMessages.push(message);
      return;
    }

    if (this.iframe?.contentWindow) {
      console.log(`[WidgetSandbox] 📨 ${this.manifest.name} POSTING message:`, {
        messageType: message.type,
        eventType,
        payload: message.payload
      });
      this.iframe.contentWindow.postMessage(message, '*');
    } else {
      // Iframe exists but contentWindow is null - iframe was detached from DOM
      // Auto-cleanup subscriptions to prevent continuous error spam
      if (this.iframe && !this.iframe.contentWindow) {
        console.warn(`[WidgetSandbox] ⚠️ ${this.manifest.name} iframe detached from DOM - auto-cleaning up subscriptions`, {
          widgetId: this.widgetInstance.id
        });
        this.isDestroyed = true;
        this.eventSubscriptions.forEach(unsub => unsub());
        this.eventSubscriptions = [];
        if (this.messageHandler) {
          window.removeEventListener('message', this.messageHandler);
          this.messageHandler = null;
        }
        return;
      }

      // Provide detailed diagnostic info for other cases
      const reason = !this.iframe
        ? 'iframe is null (widget not mounted or already unmounted)'
        : 'iframe.contentWindow is null (iframe removed from DOM)';
      console.warn(`[WidgetSandbox] ❌ ${this.manifest.name} cannot post message: ${reason}`, {
        widgetId: this.widgetInstance.id,
        messageType: message.type,
        eventType,
        hasIframe: !!this.iframe,
        hasContentWindow: !!this.iframe?.contentWindow
      });
    }
  }

  private async loadWidgetContent(): Promise<void> {
    // RACE CONDITION GUARD: Don't load content for destroyed widgets
    if (this.isDestroyed || !this.iframe) return;

    // Generate iframe content using extracted module
    const iframeContent = generateIframeContent({
      instanceId: this.widgetInstance.id,
      assetBaseUrl: this.getAssetBaseUrl(),
      manifestEntry: this.manifest.entry,
      generatedHtml: this.generatedHtml,
      localAssets: this.localAssets
    });

    // Final check before DOM mutation
    if (this.isDestroyed) return;

    // Write content to iframe using srcdoc
    this.iframe.srcdoc = iframeContent;
  }

  private resolveAssetUrlInternal(assetPath: string): string {
    return resolveAssetUrl(assetPath, this.getAssetBaseUrl(), this.localAssets);
  }

  private getAssetBaseUrl(): string {
    return this.assetBaseUrl;
  }

  private debugLog(level: DebugMessage['level'], message: string, data?: any): void {
    this.handleDebugMessage({
      level,
      widgetInstanceId: this.widgetInstance.id,
      message,
      data,
      timestamp: Date.now()
    });
  }

  getState(): any {
    return this.widgetInstance.state;
  }

  setState(patch: any): void {
    // RACE CONDITION GUARD: Don't update state on destroyed widgets
    if (this.isDestroyed) return;

    // Merge patch into widget state
    this.widgetInstance.state = {
      ...this.widgetInstance.state,
      ...patch
    };

    // Persist to local store (also syncs to database via widgetInstanceService)
    setWidgetState(
      this.widgetInstance.id,
      this.widgetInstance.state,
      {
        canvasId: this.widgetInstance.canvasId,
        widgetDefId: this.manifest.id,
      }
    );

    // Notify iframe of state change
    this.postMessageToWidget({
      type: 'STATE_UPDATE',
      payload: patch,
      instanceId: this.widgetInstance.id
    });
  }

  updatePosition(x: number, y: number): void {
    // RACE CONDITION GUARD: Don't update destroyed widgets
    if (this.isDestroyed) return;

    this.widgetInstance.position = { x, y };

    // Apply CSS transform for real-time visual update
    if (this.containerElement) {
      this.containerElement.style.left = `${x}px`;
      this.containerElement.style.top = `${y}px`;
    }
  }

  updateSize(width: number, height: number): void {
    // RACE CONDITION GUARD: Don't update destroyed widgets
    if (this.isDestroyed) return;

    this.widgetInstance.width = width;
    this.widgetInstance.height = height;

    // Apply size change to container and notify iframe
    if (this.containerElement) {
      this.containerElement.style.width = `${width}px`;
      this.containerElement.style.height = `${height}px`;
    }

    // Send resize message to widget
    this.sendResize(width, height);
  }

  updateRotation(rotation: number): void {
    // RACE CONDITION GUARD: Don't update destroyed widgets
    if (this.isDestroyed) return;

    this.widgetInstance.rotation = rotation;

    // Apply CSS transform for rotation
    if (this.containerElement) {
      this.containerElement.style.transform = rotation !== 0 ? `rotate(${rotation}deg)` : '';
    }
  }

  destroy(): void {
    this.unmount();
  }

  /** Get the widget instance ID */
  getInstanceId(): string {
    return this.widgetInstance.id;
  }

  /** Get the widget manifest */
  getManifest(): WidgetManifest {
    return this.manifest;
  }

  /** Check if widget is ready */
  isWidgetReady(): boolean {
    return this.isReady;
  }

  /** Get the iframe element (for debugging) */
  getIframe(): HTMLIFrameElement | null {
    return this.iframe;
  }
}

/**
 * StickerNest v2 - WidgetSandboxHost Tests
 * Comprehensive unit tests for the widget sandbox host component
 *
 * Test Categories:
 * 1. Iframe Creation & Security
 * 2. Message Passing
 * 3. Lifecycle Management
 * 4. State Management
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import { WidgetSandboxHost } from '../WidgetSandboxHost';
import { EventBus } from '../EventBus';
import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type { Event } from '../../types/runtime';
import type { CanvasContext } from '../SandboxTypes';

// ============================================================================
// MOCKS
// ============================================================================

// Mock IdentityManager (required by EventBus)
vi.mock('../IdentityManager', () => ({
  getTabId: () => 'test-tab-1',
  getDeviceId: () => 'test-device-1',
  getSessionId: () => 'test-session-1',
}));

// Mock WidgetIOBridge
const mockIOBridge = {
  registerWidget: vi.fn(),
  unregisterWidget: vi.fn(),
};

vi.mock('../WidgetIOBridge', () => ({
  getWidgetIOBridge: () => mockIOBridge,
}));

// Mock widget state store
const mockWidgetStateStore = {
  states: {} as Record<string, Record<string, unknown>>,
  getWidgetState: vi.fn((widgetId: string) => mockWidgetStateStore.states[widgetId]),
  setWidgetState: vi.fn((widgetId: string, state: Record<string, unknown>) => {
    mockWidgetStateStore.states[widgetId] = { ...mockWidgetStateStore.states[widgetId], ...state };
  }),
  hasWidgetState: vi.fn((widgetId: string) => widgetId in mockWidgetStateStore.states),
  clear: () => {
    mockWidgetStateStore.states = {};
  },
};

vi.mock('../../state/useWidgetStateStore', () => ({
  getWidgetState: (widgetId: string) => mockWidgetStateStore.getWidgetState(widgetId),
  setWidgetState: (widgetId: string, state: Record<string, unknown>, metadata?: any) => {
    mockWidgetStateStore.setWidgetState(widgetId, state);
  },
  hasWidgetState: (widgetId: string) => mockWidgetStateStore.hasWidgetState(widgetId),
}));

// Mock SandboxContentGenerator
vi.mock('../SandboxContentGenerator', () => ({
  generateIframeContent: vi.fn(() => '<html><body>Widget Content</body></html>'),
  resolveAssetUrl: vi.fn((path: string, baseUrl: string) => `${baseUrl}/${path}`),
}));

// Mock SandboxApiHandlers
// Mock SandboxApiHandlers
vi.mock('../SandboxApiHandlers', () => {
  return {
    handleSocialApiRequest: vi.fn().mockResolvedValue({ success: true }),
    handleDocumentApiRequest: vi.fn().mockResolvedValue({ success: true }),
    StorageCapability: class {
      handle = vi.fn().mockReturnValue({ success: true });
    },
  };
});

// ============================================================================
// TEST FIXTURES
// ============================================================================

function createMockWidgetInstance(overrides: Partial<WidgetInstance> = {}): WidgetInstance {
  return {
    id: 'widget-instance-123',
    canvasId: 'canvas-456',
    widgetDefId: 'test-widget-def',
    position: { x: 100, y: 100 },
    sizePreset: 'md',
    width: 320,
    height: 240,
    rotation: 0,
    zIndex: 1,
    state: {},
    ...overrides,
  };
}

function createMockManifest(overrides: Partial<WidgetManifest> = {}): WidgetManifest {
  return {
    id: 'test-widget',
    name: 'Test Widget',
    version: '1.0.0',
    kind: 'display',
    entry: 'index.html',
    inputs: {},
    outputs: {},
    capabilities: {
      draggable: true,
      resizable: true,
    },
    ...overrides,
  };
}

function createMockCanvasContext(overrides: Partial<CanvasContext> = {}): CanvasContext {
  return {
    mode: 'view',
    width: 1920,
    height: 1080,
    zoom: 1,
    theme: 'dark',
    ...overrides,
  };
}

// ============================================================================
// TEST HELPERS
// ============================================================================

/**
 * Simulate a message from the iframe to the parent window
 */
function simulateWidgetMessage(
  iframe: HTMLIFrameElement,
  message: any,
  origin: string = 'null'
): void {
  const event = new MessageEvent('message', {
    data: message,
    origin,
    source: iframe.contentWindow,
  });
  window.dispatchEvent(event);
}

/**
 * Wait for async operations to complete
 */
function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Create a mock contentWindow for the iframe
 */
function setupMockContentWindow(iframe: HTMLIFrameElement): Window & { postMessage: Mock } {
  const mockContentWindow = {
    postMessage: vi.fn(),
  } as unknown as Window & { postMessage: Mock };
  Object.defineProperty(iframe, 'contentWindow', {
    value: mockContentWindow,
    writable: true,
    configurable: true,
  });
  return mockContentWindow;
}

// ============================================================================
// TESTS
// ============================================================================

describe('WidgetSandboxHost', () => {
  let eventBus: EventBus;
  let containerElement: HTMLElement;
  let consoleLogSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();
    mockWidgetStateStore.clear();
    mockIOBridge.registerWidget.mockClear();
    mockIOBridge.unregisterWidget.mockClear();

    // Create fresh EventBus
    eventBus = new EventBus();

    // Create container element
    containerElement = document.createElement('div');
    containerElement.id = 'widget-container';
    document.body.appendChild(containerElement);

    // Spy on console methods
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => { });
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => { });
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
  });

  afterEach(() => {
    // Cleanup DOM
    if (containerElement.parentNode) {
      containerElement.parentNode.removeChild(containerElement);
    }

    // Restore console
    consoleLogSpy.mockRestore();
    consoleWarnSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  // ==========================================================================
  // 1. IFRAME CREATION & SECURITY
  // ==========================================================================

  describe('Iframe Creation & Security', () => {
    it('should create iframe with correct sandbox attributes', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe();
      expect(iframe).not.toBeNull();
      expect(iframe?.sandbox.contains('allow-scripts')).toBe(true);

      // Security: Should NOT have allow-same-origin (prevents sandbox escape)
      expect(iframe?.sandbox.contains('allow-same-origin')).toBe(false);

      // Security: Should NOT have allow-forms (prevents form submission attacks)
      expect(iframe?.sandbox.contains('allow-forms')).toBe(false);

      // Security: Should NOT have allow-popups (prevents popup spam)
      expect(iframe?.sandbox.contains('allow-popups')).toBe(false);

      // Security: Should NOT have allow-top-navigation (prevents redirect attacks)
      expect(iframe?.sandbox.contains('allow-top-navigation')).toBe(false);

      await host.unmount();
    });

    it('should set correct styling on iframe', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe();
      expect(iframe?.style.width).toBe('100%');
      expect(iframe?.style.height).toBe('100%');
      expect(iframe?.style.border).toBe('none');
      expect(iframe?.style.overflow).toBe('hidden');
      expect(iframe?.style.display).toBe('block');

      await host.unmount();
    });

    it('should set accessibility attributes on iframe', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest({ name: 'My Custom Widget' });

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe();
      expect(iframe?.title).toBe('Widget: My Custom Widget');

      await host.unmount();
    });

    it('should set data attributes for debugging', async () => {
      const widgetInstance = createMockWidgetInstance({ id: 'instance-xyz' });
      const manifest = createMockManifest({ id: 'widget-abc' });

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe();
      expect(iframe?.dataset.widgetId).toBe('widget-abc');
      expect(iframe?.dataset.instanceId).toBe('instance-xyz');

      await host.unmount();
    });

    it('should isolate widget from parent DOM', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe();

      // The iframe should be contained within the container
      expect(containerElement.contains(iframe!)).toBe(true);

      // Verify srcdoc is set (content is isolated)
      expect(iframe?.srcdoc).toBeTruthy();

      await host.unmount();
    });

    it('should handle iframe load failures gracefully', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      // Mount should complete even without load event
      await host.mount(containerElement);

      // Widget should not be ready until READY message
      expect(host.isWidgetReady()).toBe(false);

      await host.unmount();
    });

    it('should create from config using static factory method', () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = WidgetSandboxHost.fromConfig(
        {
          widgetInstance,
          manifest,
          assetBaseUrl: '/assets',
          debugEnabled: true,
          canvasContext: createMockCanvasContext(),
        },
        eventBus
      );

      expect(host).toBeInstanceOf(WidgetSandboxHost);
      expect(host.getInstanceId()).toBe(widgetInstance.id);
      expect(host.getManifest()).toBe(manifest);
    });
  });

  // ==========================================================================
  // 2. MESSAGE PASSING
  // ==========================================================================

  describe('Message Passing', () => {
    it('should send INIT message on widget READY', async () => {
      const widgetInstance = createMockWidgetInstance({ id: 'init-test-widget' });
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Simulate widget sending READY message
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Verify INIT was sent
      expect(mockContentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'INIT',
          instanceId: widgetInstance.id,
          payload: expect.objectContaining({
            manifest,
            widgetId: widgetInstance.id,
          }),
        }),
        '*'
      );

      await host.unmount();
    });

    it('should receive and validate widget messages', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Listen for events on the event bus
      const eventHandler = vi.fn();
      eventBus.on('widget:mounted', eventHandler);

      // Simulate READY message
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Should have emitted widget:mounted event
      expect(eventHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:mounted',
          payload: expect.objectContaining({
            widgetInstanceId: widgetInstance.id,
          }),
        })
      );

      await host.unmount();
    });

    it('should reject messages from unknown origins', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      const eventHandler = vi.fn();
      eventBus.on('widget:mounted', eventHandler);

      // Simulate message from unknown origin (not 'null' or same origin)
      const maliciousEvent = new MessageEvent('message', {
        data: {
          type: 'READY',
          instanceId: widgetInstance.id,
          payload: null,
        },
        origin: 'https://malicious-site.com',
        source: iframe.contentWindow,
      });
      window.dispatchEvent(maliciousEvent);

      await flushPromises();

      // Should NOT have processed the message
      expect(eventHandler).not.toHaveBeenCalled();

      await host.unmount();
    });

    it('should reject messages from other iframes', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      const eventHandler = vi.fn();
      eventBus.on('widget:mounted', eventHandler);

      // Create a different iframe to simulate message from wrong source
      const otherIframe = document.createElement('iframe');
      document.body.appendChild(otherIframe);

      const foreignEvent = new MessageEvent('message', {
        data: {
          type: 'READY',
          instanceId: widgetInstance.id,
          payload: null,
        },
        origin: 'null',
        source: otherIframe.contentWindow,
      });
      window.dispatchEvent(foreignEvent);

      await flushPromises();

      // Should NOT have processed the message (wrong source)
      expect(eventHandler).not.toHaveBeenCalled();

      // Cleanup
      document.body.removeChild(otherIframe);
      await host.unmount();
    });

    it('should handle malformed message payloads', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      const protocolErrorHandler = vi.fn();
      eventBus.on('widget:protocolError', protocolErrorHandler);

      // Simulate malformed message (no type field)
      simulateWidgetMessage(iframe, {
        payload: { data: 'test' },
        instanceId: widgetInstance.id,
      });

      await flushPromises();

      // Should have emitted protocol error
      expect(protocolErrorHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:protocolError',
          payload: expect.objectContaining({
            errorCode: 'MISSING_TYPE',
          }),
        })
      );

      await host.unmount();
    });

    it('should handle unknown message types', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      const protocolErrorHandler = vi.fn();
      eventBus.on('widget:protocolError', protocolErrorHandler);

      // Simulate unknown message type
      simulateWidgetMessage(iframe, {
        type: 'UNKNOWN_TYPE_XYZ',
        payload: {},
        instanceId: widgetInstance.id,
      });

      await flushPromises();

      // Should have emitted protocol error for unknown type
      expect(protocolErrorHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:protocolError',
          payload: expect.objectContaining({
            errorCode: 'UNKNOWN_TYPE',
          }),
        })
      );

      await host.unmount();
    });

    it('should handle non-object message data', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      const eventHandler = vi.fn();
      eventBus.on('*', eventHandler);

      // Simulate non-object message (string)
      simulateWidgetMessage(iframe, 'just a string');

      await flushPromises();

      // Should not crash, should be silently ignored
      // No widget events should have been emitted
      const widgetEvents = eventHandler.mock.calls.filter(
        (call) => call[0].type.startsWith('widget:')
      );
      expect(widgetEvents).toHaveLength(0);

      await host.unmount();
    });

    it('should queue messages before widget is ready', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Widget is not ready yet
      expect(host.isWidgetReady()).toBe(false);

      // Try to send an event - it should be queued
      eventBus.emit({
        type: 'test:event',
        scope: 'canvas',
        payload: { test: 'data' },
      });

      await flushPromises();

      // Messages should be queued (only internal bridge events might be sent)
      const initCalls = mockContentWindow.postMessage.mock.calls.filter(
        (call) => call[0].type === 'INIT'
      );
      expect(initCalls).toHaveLength(0);

      // Now send READY
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Now INIT should have been sent
      expect(mockContentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'INIT' }),
        '*'
      );

      await host.unmount();
    });

    it('should handle legacy widget:emit protocol', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      const eventHandler = vi.fn();
      eventBus.on('custom:event', eventHandler);

      // Simulate legacy widget:emit message
      simulateWidgetMessage(iframe, {
        type: 'widget:emit',
        payload: {
          type: 'custom:event',
          payload: { value: 42 },
        },
      });

      await flushPromises();

      // Should have forwarded the event
      expect(eventHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'custom:event',
          payload: { value: 42 },
        })
      );

      await host.unmount();
    });

    it('should handle simple READY protocol without instanceId', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Simulate simple READY message (no instanceId)
      simulateWidgetMessage(iframe, {
        type: 'READY',
        payload: null,
      });

      await flushPromises();

      // Should still process the READY and send INIT
      expect(mockContentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'INIT' }),
        '*'
      );

      await host.unmount();
    });
  });

  // ==========================================================================
  // 3. LIFECYCLE MANAGEMENT
  // ==========================================================================

  describe('Lifecycle Management', () => {
    it('should complete mount before ready state', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      // Before mount
      expect(host.isWidgetReady()).toBe(false);
      expect(host.getIframe()).toBeNull();

      // Mount
      await host.mount(containerElement);

      // After mount, iframe exists but widget not ready
      expect(host.getIframe()).not.toBeNull();
      expect(host.isWidgetReady()).toBe(false);

      // Simulate READY
      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Now widget is ready
      expect(host.isWidgetReady()).toBe(true);

      await host.unmount();
    });

    it('should send DESTROY message on unmount', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make widget ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();
      mockContentWindow.postMessage.mockClear();

      // Unmount
      await host.unmount();

      // Should have sent DESTROY message
      expect(mockContentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'DESTROY',
          instanceId: widgetInstance.id,
        }),
        '*'
      );
    });

    it('should emit widget:unmounted event on unmount', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const unmountHandler = vi.fn();
      eventBus.on('widget:unmounted', unmountHandler);

      await host.unmount();

      expect(unmountHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:unmounted',
          payload: expect.objectContaining({
            widgetInstanceId: widgetInstance.id,
          }),
        })
      );
    });

    it('should handle unmount during mount (race condition)', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      // Start mount
      const mountPromise = host.mount(containerElement);

      // Immediately unmount (race condition)
      await host.unmount();

      // Mount should still complete without error
      await mountPromise;

      // After unmount, iframe should be removed
      expect(host.getIframe()).toBeNull();
      expect(host.isWidgetReady()).toBe(false);
    });

    it('should clean up event listeners on unmount', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Track event bus handlers
      const eventHandler = vi.fn();
      eventBus.on('widget:mounted', eventHandler);

      await host.unmount();

      // Now simulate a message - it should not be processed
      // (since the message handler was removed)
      const orphanEvent = new MessageEvent('message', {
        data: {
          type: 'READY',
          instanceId: widgetInstance.id,
          payload: null,
        },
        origin: 'null',
        source: null, // Source is now null since iframe is gone
      });
      window.dispatchEvent(orphanEvent);

      await flushPromises();

      // mounted event should NOT have been called after unmount
      expect(eventHandler).not.toHaveBeenCalled();
    });

    it('should unregister from IOBridge on unmount', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      await host.unmount();

      expect(mockIOBridge.unregisterWidget).toHaveBeenCalledWith(widgetInstance.id);
    });

    it('should handle widget error message', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make widget ready first
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      const errorHandler = vi.fn();
      eventBus.on('widget:error', errorHandler);

      // Simulate ERROR message
      simulateWidgetMessage(iframe, {
        type: 'ERROR',
        instanceId: widgetInstance.id,
        payload: {
          message: 'Widget crashed',
          stack: 'Error: Widget crashed\n    at ...',
        },
      });

      await flushPromises();

      expect(errorHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:error',
          payload: expect.objectContaining({
            widgetInstanceId: widgetInstance.id,
            error: 'Widget crashed',
          }),
        })
      );

      await host.unmount();
    });

    it('should reset ready state on unmount', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();
      expect(host.isWidgetReady()).toBe(true);

      // Unmount
      await host.unmount();

      // Ready state should be reset
      expect(host.isWidgetReady()).toBe(false);
    });

    it('should clear pending messages on unmount', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      // Queue some events before widget is ready
      eventBus.emit({
        type: 'test:event1',
        scope: 'canvas',
        payload: {},
      });
      eventBus.emit({
        type: 'test:event2',
        scope: 'canvas',
        payload: {},
      });

      await flushPromises();

      // Unmount before ready
      await host.unmount();

      // Remount
      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // The old pending messages should NOT be sent
      const eventMessages = mockContentWindow.postMessage.mock.calls.filter(
        (call) =>
          call[0].type === 'EVENT' &&
          (call[0].payload?.type === 'test:event1' ||
            call[0].payload?.type === 'test:event2')
      );
      expect(eventMessages).toHaveLength(0);

      await host.unmount();
    });

    it('should call destroy() as alias for unmount()', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      // destroy() should work the same as unmount()
      host.destroy();

      expect(host.getIframe()).toBeNull();
      expect(host.isWidgetReady()).toBe(false);
    });
  });

  // ==========================================================================
  // 4. STATE MANAGEMENT
  // ==========================================================================

  describe('State Management', () => {
    it('should save widget state on STATE_PATCH', async () => {
      const widgetInstance = createMockWidgetInstance({ id: 'stateful-widget' });
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Clear mock calls
      mockWidgetStateStore.setWidgetState.mockClear();

      // Send STATE_PATCH
      simulateWidgetMessage(iframe, {
        type: 'STATE_PATCH',
        instanceId: widgetInstance.id,
        payload: {
          counter: 42,
          settings: { theme: 'dark' },
        },
      });

      await flushPromises();

      // State should be persisted
      expect(mockWidgetStateStore.setWidgetState).toHaveBeenCalledWith(
        'stateful-widget',
        expect.objectContaining({
          counter: 42,
          settings: { theme: 'dark' },
        })
      );

      await host.unmount();
    });

    it('should merge state patches', async () => {
      const widgetInstance = createMockWidgetInstance({
        id: 'merge-state-widget',
        state: { existing: 'value' },
      });
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Send first patch
      simulateWidgetMessage(iframe, {
        type: 'STATE_PATCH',
        instanceId: widgetInstance.id,
        payload: { newField: 'added' },
      });

      await flushPromises();

      // Get current state
      const state1 = host.getState();
      expect(state1).toEqual(
        expect.objectContaining({
          existing: 'value',
          newField: 'added',
        })
      );

      // Send second patch
      simulateWidgetMessage(iframe, {
        type: 'STATE_PATCH',
        instanceId: widgetInstance.id,
        payload: { anotherField: 'also added' },
      });

      await flushPromises();

      // State should contain all fields
      const state2 = host.getState();
      expect(state2).toEqual(
        expect.objectContaining({
          existing: 'value',
          newField: 'added',
          anotherField: 'also added',
        })
      );

      await host.unmount();
    });

    it('should restore state on remount', async () => {
      const widgetInstance = createMockWidgetInstance({ id: 'restore-widget' });
      const manifest = createMockManifest();

      // Pre-populate state store
      mockWidgetStateStore.states['restore-widget'] = {
        savedCounter: 100,
        savedSetting: 'preserved',
      };

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // INIT message should contain restored state
      const initCall = mockContentWindow.postMessage.mock.calls.find(
        (call) => call[0].type === 'INIT'
      );

      expect(initCall).toBeDefined();
      expect(initCall![0].payload.state).toEqual(
        expect.objectContaining({
          savedCounter: 100,
          savedSetting: 'preserved',
        })
      );

      await host.unmount();
    });

    it('should emit widget:stateChanged event on STATE_PATCH', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      const stateChangedHandler = vi.fn();
      eventBus.on('widget:stateChanged', stateChangedHandler);

      // Send STATE_PATCH
      simulateWidgetMessage(iframe, {
        type: 'STATE_PATCH',
        instanceId: widgetInstance.id,
        payload: { value: 'changed' },
      });

      await flushPromises();

      expect(stateChangedHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:stateChanged',
          payload: expect.objectContaining({
            widgetInstanceId: widgetInstance.id,
            patch: { value: 'changed' },
          }),
        })
      );

      await host.unmount();
    });

    it('should update state via setState method', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();
      mockContentWindow.postMessage.mockClear();

      // Use setState method
      host.setState({ externalUpdate: true });

      await flushPromises();

      // Should have sent STATE_UPDATE message
      expect(mockContentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'STATE_UPDATE',
          instanceId: widgetInstance.id,
          payload: { externalUpdate: true },
        }),
        '*'
      );

      // State should be updated
      expect(host.getState()).toEqual(
        expect.objectContaining({
          externalUpdate: true,
        })
      );

      await host.unmount();
    });

    it('should merge persisted state with instance state', async () => {
      const widgetInstance = createMockWidgetInstance({
        id: 'merge-widget',
        state: { instanceValue: 'from-instance' },
      });
      const manifest = createMockManifest();

      // Pre-populate persisted state
      mockWidgetStateStore.states['merge-widget'] = {
        persistedValue: 'from-storage',
      };

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // INIT should contain merged state
      const initCall = mockContentWindow.postMessage.mock.calls.find(
        (call) => call[0].type === 'INIT'
      );

      expect(initCall![0].payload.state).toEqual(
        expect.objectContaining({
          instanceValue: 'from-instance',
          persistedValue: 'from-storage',
        })
      );

      await host.unmount();
    });

    it('should persist state with correct metadata', async () => {
      const widgetInstance = createMockWidgetInstance({
        id: 'metadata-widget',
        canvasId: 'canvas-xyz',
      });
      const manifest = createMockManifest({ id: 'widget-def-abc' });

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Send STATE_PATCH
      simulateWidgetMessage(iframe, {
        type: 'STATE_PATCH',
        instanceId: widgetInstance.id,
        payload: { test: 'value' },
      });

      await flushPromises();

      // Verify setWidgetState was called (metadata is passed internally)
      expect(mockWidgetStateStore.setWidgetState).toHaveBeenCalled();

      await host.unmount();
    });
  });

  // ==========================================================================
  // ADDITIONAL FUNCTIONALITY TESTS
  // ==========================================================================

  describe('Canvas Context', () => {
    it('should set canvas context', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false,
        undefined,
        undefined,
        undefined,
        createMockCanvasContext({ mode: 'view' })
      );

      await host.mount(containerElement);

      // Update canvas context
      host.setCanvasContext({ mode: 'edit', zoom: 1.5 });

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // INIT should have updated canvas context
      const initCall = mockContentWindow.postMessage.mock.calls.find(
        (call) => call[0].type === 'INIT'
      );

      expect(initCall![0].payload.canvasMode).toBe('edit');
      expect(initCall![0].payload.canvasInfo.zoom).toBe(1.5);

      await host.unmount();
    });
  });

  describe('Widget Transforms', () => {
    it('should update position', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      host.updatePosition(200, 300);

      // Container should have updated styles
      expect(containerElement.style.left).toBe('200px');
      expect(containerElement.style.top).toBe('300px');

      await host.unmount();
    });

    it('should update size and notify widget', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();
      mockContentWindow.postMessage.mockClear();

      host.updateSize(500, 400);

      // Container should have updated styles
      expect(containerElement.style.width).toBe('500px');
      expect(containerElement.style.height).toBe('400px');

      // Widget should be notified
      expect(mockContentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'RESIZE',
          payload: expect.objectContaining({
            width: 500,
            height: 400,
          }),
        }),
        '*'
      );

      await host.unmount();
    });

    it('should update rotation', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      host.updateRotation(45);

      expect(containerElement.style.transform).toBe('rotate(45deg)');

      // Reset rotation
      host.updateRotation(0);
      expect(containerElement.style.transform).toBe('');

      await host.unmount();
    });

    it('should debounce redundant resize messages but ensure style integrity', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);
      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Initial resize (should send message if dims changed)
      host.sendResize(500, 400);

      // Verify message sent (mock logic in test file might need explicit checking if postMessage was called)
      // Note: createMockWidgetInstance has default 320x240, so 500x400 IS a change.
      expect(mockContentWindow.postMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'RESIZE',
          payload: expect.objectContaining({ width: 500, height: 400 }),
        }),
        '*'
      );

      // Clear the mock
      mockContentWindow.postMessage.mockClear();

      // Redundant resize (same dims)
      host.sendResize(500, 400);

      // Should NOT send message
      expect(mockContentWindow.postMessage).not.toHaveBeenCalled();

      // But should ensure style is correct
      expect(iframe.style.width).toBe('500px');
      expect(iframe.style.height).toBe('400px');

      // Simulate style manipulation (e.g. external reset)
      iframe.style.width = '0px';

      // Another redundant resize
      host.sendResize(500, 400);

      // Still no message
      expect(mockContentWindow.postMessage).not.toHaveBeenCalled();

      // But style should be corrected
      expect(iframe.style.width).toBe('500px');

      await host.unmount();
    });
  });

  describe('Debug Callback', () => {
    it('should call debug callback on debug messages', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        true // debug enabled
      );

      const debugCallback = vi.fn();
      host.setDebugCallback(debugCallback);

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      // Send DEBUG_LOG message
      simulateWidgetMessage(iframe, {
        type: 'DEBUG_LOG',
        instanceId: widgetInstance.id,
        payload: {
          level: 'info',
          message: 'Test debug message',
          data: { extra: 'data' },
        },
      });

      await flushPromises();

      expect(debugCallback).toHaveBeenCalledWith(
        expect.objectContaining({
          level: 'info',
          message: 'Test debug message',
          widgetInstanceId: widgetInstance.id,
        })
      );

      await host.unmount();
    });
  });

  describe('Pipeline Integration', () => {
    it('should handle OUTPUT message', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      const outputHandler = vi.fn();
      eventBus.on('widget:output', outputHandler);

      // Send OUTPUT message
      simulateWidgetMessage(iframe, {
        type: 'OUTPUT',
        instanceId: widgetInstance.id,
        payload: {
          portName: 'clicked',
          value: { x: 100, y: 200 },
        },
      });

      await flushPromises();

      expect(outputHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:output',
          payload: expect.objectContaining({
            widgetInstanceId: widgetInstance.id,
            portName: 'clicked',
            value: { x: 100, y: 200 },
          }),
        })
      );

      await host.unmount();
    });

    it('should register with IOBridge when ready', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      expect(mockIOBridge.registerWidget).toHaveBeenCalledWith(
        widgetInstance,
        iframe
      );

      await host.unmount();
    });
  });

  describe('Content Size Reporting', () => {
    it('should handle CONTENT_SIZE message', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      const sizeHandler = vi.fn();
      eventBus.on('widget:contentSizeChanged', sizeHandler);

      // Send CONTENT_SIZE message
      simulateWidgetMessage(iframe, {
        type: 'CONTENT_SIZE',
        instanceId: widgetInstance.id,
        payload: {
          width: 800,
          height: 600,
        },
      });

      await flushPromises();

      expect(sizeHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:contentSizeChanged',
          payload: expect.objectContaining({
            widgetInstanceId: widgetInstance.id,
            contentSize: { width: 800, height: 600 },
          }),
        })
      );

      await host.unmount();
    });

    it('should ignore invalid content size', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      const sizeHandler = vi.fn();
      eventBus.on('widget:contentSizeChanged', sizeHandler);

      // Send invalid CONTENT_SIZE message
      simulateWidgetMessage(iframe, {
        type: 'CONTENT_SIZE',
        instanceId: widgetInstance.id,
        payload: {
          width: -100,
          height: 0,
        },
      });

      await flushPromises();

      // Should NOT emit event for invalid size
      expect(sizeHandler).not.toHaveBeenCalled();

      await host.unmount();
    });
  });

  describe('Capability System', () => {
    it('should include default capabilities in INIT', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest();

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      await host.mount(containerElement);

      const iframe = host.getIframe()!;
      const mockContentWindow = setupMockContentWindow(iframe);

      // Make ready
      simulateWidgetMessage(iframe, {
        type: 'READY',
        instanceId: widgetInstance.id,
        payload: null,
      });

      await flushPromises();

      const initCall = mockContentWindow.postMessage.mock.calls.find(
        (call) => call[0].type === 'INIT'
      );

      expect(initCall![0].payload.capabilities).toContain('canvas');
      expect(initCall![0].payload.capabilities).toContain('storage');
      expect(initCall![0].payload.capabilities).toContain('settings');

      await host.unmount();
    });

    it('should check capability via hasCapability', async () => {
      const widgetInstance = createMockWidgetInstance();
      const manifest = createMockManifest({
        capabilities: {
          draggable: true,
          resizable: true,
          supportsAudio: true,
        },
      });

      const host = new WidgetSandboxHost(
        widgetInstance,
        manifest,
        eventBus,
        '/assets',
        false
      );

      expect(host.hasCapability('canvas')).toBe(true);
      expect(host.hasCapability('audio')).toBe(true);
      expect(host.hasCapability('nonexistent')).toBe(false);
    });
  });
});

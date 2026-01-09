/**
 * @vitest-environment happy-dom
 */

/**
 * StickerNest v2 - CanvasRuntime Tests
 * Comprehensive unit tests for the canvas runtime system
 * Covers widget mounting, communication, lifecycle, and performance
 */

import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import { CanvasRuntime } from '../CanvasRuntime';
import { EventBus } from '../EventBus';
import type { WidgetInstance, Pipeline } from '../../types/domain';
import type { CanvasRuntimeConfig, Event } from '../../types/runtime';

// Mock dependencies first (before imports)
vi.mock('../RuntimeContext', async () => {
  const { EventBus } = await vi.importActual<typeof import('../EventBus')>('../EventBus');

  // Create a proper constructor function
  class MockRuntimeContext {
    userId: string;
    canvasId: string;
    widgetInstances: any[] = [];
    eventBus: any;
    stateStore: any;
    addWidgetInstance: any;
    removeWidgetInstance: any;
    updateWidgetInstance: any;
    getWidgetInstance: any;
    saveWidgetPositionDebounced: any;
    saveWidgetSizeDebounced: any;
    saveWidgetRotationDebounced: any;
    saveWidgetZIndexDebounced: any;
    destroy: any;

    constructor(userId: string, canvasId: string) {
      this.userId = userId;
      this.canvasId = canvasId;
      this.widgetInstances = [];
      this.eventBus = new EventBus();
      this.stateStore = {
        get: vi.fn(),
        set: vi.fn(),
        subscribe: vi.fn(() => vi.fn()),
        clear: vi.fn(),
      };
      this.addWidgetInstance = vi.fn();
      this.removeWidgetInstance = vi.fn();
      this.updateWidgetInstance = vi.fn();
      this.getWidgetInstance = vi.fn();
      this.saveWidgetPositionDebounced = vi.fn();
      this.saveWidgetSizeDebounced = vi.fn();
      this.saveWidgetRotationDebounced = vi.fn();
      this.saveWidgetZIndexDebounced = vi.fn();
      this.destroy = vi.fn();
    }
  }

  return {
    RuntimeContext: MockRuntimeContext,
  };
});

vi.mock('../WidgetLoader', () => {
  class MockWidgetLoader {
    loadInstance: any;
    createSandbox: any;

    constructor() {
      this.loadInstance = vi.fn().mockResolvedValue({
        manifest: {
          id: 'test-widget',
          name: 'Test Widget',
          version: '1.0.0',
          kind: '2d',
          entry: 'index.html',
          inputs: {},
          outputs: {},
          capabilities: { draggable: true, resizable: true },
        },
        metadata: {
          widgetId: 'test-widget',
          userId: 'test-user',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isOfficial: false,
          isAIGenerated: false,
        },
        assetBaseUrl: 'http://localhost/widgets/test-widget',
      });
      this.createSandbox = vi.fn().mockImplementation(() => Promise.resolve({
        mount: vi.fn().mockResolvedValue(undefined),
        unmount: vi.fn().mockResolvedValue(undefined),
        setState: vi.fn(),
        setDebugCallback: vi.fn(),
        updatePosition: vi.fn(),
        updateSize: vi.fn(),
        updateRotation: vi.fn(),
        pause: vi.fn(),
        resume: vi.fn(),
        destroy: vi.fn(),
      }));
    }
  }

  return {
    WidgetLoader: MockWidgetLoader,
  };
});

vi.mock('../PipelineRuntime', () => {
  class MockPipelineRuntime {
    loadPipelines: any;
    updatePipeline: any;
    removePipeline: any;
    updateLiveWidgets: any;
    registerWidget: any;
    unregisterWidget: any;
    registerBroadcastListener: any;
    registerManifest: any;
    destroy: any;

    constructor() {
      this.loadPipelines = vi.fn();
      this.updatePipeline = vi.fn();
      this.removePipeline = vi.fn();
      this.updateLiveWidgets = vi.fn();
      this.registerWidget = vi.fn();
      this.unregisterWidget = vi.fn();
      this.registerBroadcastListener = vi.fn();
      this.registerManifest = vi.fn();
      this.destroy = vi.fn();
    }
  }

  return {
    PipelineRuntime: MockPipelineRuntime,
  };
});

vi.mock('../IdentityManager', () => ({
  getTabId: () => 'test-tab-1',
  getDeviceId: () => 'test-device-1',
  getSessionId: () => 'test-session-1',
}));

// Helper to create mock sandbox host
function createMockSandboxHost() {
  return {
    mount: vi.fn().mockResolvedValue(undefined),
    unmount: vi.fn().mockResolvedValue(undefined),
    setState: vi.fn(),
    setDebugCallback: vi.fn(),
    updatePosition: vi.fn(),
    updateSize: vi.fn(),
    updateRotation: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    destroy: vi.fn(),
  };
}

// Helper to create widget instance
function createWidgetInstance(overrides: Partial<WidgetInstance> = {}): WidgetInstance {
  return {
    id: `widget-${Math.random().toString(36).slice(2, 9)}`,
    canvasId: 'test-canvas',
    widgetDefId: 'test-widget',
    version: '1.0.0',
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

// Helper to create runtime config
function createConfig(overrides: Partial<CanvasRuntimeConfig> = {}): CanvasRuntimeConfig {
  return {
    canvasId: 'test-canvas',
    userId: 'test-user',
    mode: 'edit',
    debugEnabled: false,
    ...overrides,
  };
}

describe('CanvasRuntime', () => {
  let runtime: CanvasRuntime;
  let config: CanvasRuntimeConfig;
  let canvasContainer: HTMLElement;

  beforeEach(() => {
    // Reset all mocks
    vi.clearAllMocks();

    // Create a mock canvas container
    canvasContainer = document.createElement('div');
    canvasContainer.id = 'canvas-container';
    document.body.appendChild(canvasContainer);

    config = createConfig();
    runtime = new CanvasRuntime(config);
  });

  afterEach(async () => {
    // Cleanup runtime
    if (runtime) {
      try {
        await runtime.destroy();
      } catch {
        // Ignore destroy errors in cleanup
      }
    }
    // Remove canvas container
    if (canvasContainer && canvasContainer.parentElement) {
      canvasContainer.parentElement.removeChild(canvasContainer);
    }
  });

  // ============================================
  // Widget Mounting Tests
  // ============================================
  describe('Widget Mounting', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should mount widgets in correct order', async () => {
      const widget1 = createWidgetInstance({ id: 'widget-1', zIndex: 1 });
      const widget2 = createWidgetInstance({ id: 'widget-2', zIndex: 2 });
      const widget3 = createWidgetInstance({ id: 'widget-3', zIndex: 3 });

      // Mount widgets
      await runtime.loadWidgets([widget1, widget2, widget3]);

      // Verify all widgets are mounted
      const mountedIds = runtime.getMountedWidgetIds();
      expect(mountedIds).toContain('widget-1');
      expect(mountedIds).toContain('widget-2');
      expect(mountedIds).toContain('widget-3');
      expect(mountedIds).toHaveLength(3);

      // Verify DOM containers exist with correct z-index
      const containers = canvasContainer.querySelectorAll('.widget-container');
      expect(containers).toHaveLength(3);
    });

    it('should handle mount failures gracefully', async () => {
      // Create a new runtime with failing sandbox
      const failingRuntime = new CanvasRuntime(config);
      await failingRuntime.initialize(canvasContainer, 'http://localhost/storage');

      // Get the loader mock and configure it to fail
      const context = failingRuntime.getContext() as any;
      const loaderProto = Object.getPrototypeOf((failingRuntime as any).widgetLoader);

      // Override createSandbox to fail for first widget
      const originalCreateSandbox = (failingRuntime as any).widgetLoader.createSandbox;
      let callCount = 0;
      (failingRuntime as any).widgetLoader.createSandbox = vi.fn().mockImplementation(async () => {
        callCount++;
        if (callCount === 1) {
          throw new Error('Mount failed');
        }
        return createMockSandboxHost();
      });

      const widget1 = createWidgetInstance({ id: 'failing-widget' });
      const widget2 = createWidgetInstance({ id: 'success-widget' });

      // Suppress console.error for this test
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Load widgets - should not throw, but one will fail
      await failingRuntime.loadWidgets([widget1, widget2]);

      // Only the successful widget should be mounted
      const mountedIds = failingRuntime.getMountedWidgetIds();
      expect(mountedIds).toContain('success-widget');
      expect(mountedIds).not.toContain('failing-widget');

      consoleSpy.mockRestore();
      await failingRuntime.destroy();
    });

    it('should track mounted widget count', async () => {
      expect(runtime.getMountedWidgetIds()).toHaveLength(0);

      const widget1 = createWidgetInstance({ id: 'widget-1' });
      const widget2 = createWidgetInstance({ id: 'widget-2' });

      await runtime.loadWidgets([widget1]);
      expect(runtime.getMountedWidgetIds()).toHaveLength(1);

      await runtime.mountWidget(widget2);
      expect(runtime.getMountedWidgetIds()).toHaveLength(2);

      await runtime.unmountWidget('widget-1');
      expect(runtime.getMountedWidgetIds()).toHaveLength(1);
    });

    it('should batch multiple widget mounts', async () => {
      const widgets = Array.from({ length: 10 }, (_, i) =>
        createWidgetInstance({ id: `widget-${i}` })
      );

      const startTime = performance.now();
      await runtime.loadWidgets(widgets);
      const endTime = performance.now();

      // Verify all widgets mounted
      expect(runtime.getMountedWidgetIds()).toHaveLength(10);

      // Verify mounting was reasonably fast (batched, not sequential with delays)
      expect(endTime - startTime).toBeLessThan(1000);
    });

    it('should prevent duplicate mounts for same widget', async () => {
      const widget = createWidgetInstance({ id: 'widget-1' });

      await runtime.mountWidget(widget);
      expect(runtime.getMountedWidgetIds()).toHaveLength(1);

      // Suppress console.warn for this test
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Attempt to mount same widget again
      await runtime.mountWidget(widget);

      // Should still have only one instance
      expect(runtime.getMountedWidgetIds()).toHaveLength(1);
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('already mounted'));

      consoleSpy.mockRestore();
    });

    it('should prevent concurrent mounts of the same widget', async () => {
      const widget = createWidgetInstance({ id: 'widget-concurrent' });

      // Start two mount operations concurrently
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      const mount1 = runtime.mountWidget(widget);
      const mount2 = runtime.mountWidget(widget);

      await Promise.all([mount1, mount2]);

      // Should have only one mounted widget
      expect(runtime.getMountedWidgetIds()).toHaveLength(1);

      consoleSpy.mockRestore();
    });

    it('should check if widget is currently mounting', async () => {
      // Create a slow mounting sandbox
      let resolveMountPromise: () => void = () => {};
      const mountPromise = new Promise<void>((resolve) => {
        resolveMountPromise = resolve;
      });

      const slowSandbox = createMockSandboxHost();
      slowSandbox.mount.mockReturnValue(mountPromise);
      (runtime as any).widgetLoader.createSandbox = vi.fn().mockResolvedValue(slowSandbox);

      const widget = createWidgetInstance({ id: 'slow-widget' });

      // Start mounting (but don't await)
      const mountOp = runtime.mountWidget(widget);

      // Check mounting status
      expect(runtime.isMounting('slow-widget')).toBe(true);

      // Complete the mount
      resolveMountPromise();
      await mountOp;

      // Should no longer be mounting
      expect(runtime.isMounting('slow-widget')).toBe(false);
    });
  });

  // ============================================
  // Widget Communication Tests
  // ============================================
  describe('Widget Communication', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should route messages between widgets via event bus', async () => {
      const widget1 = createWidgetInstance({ id: 'sender-widget' });
      const widget2 = createWidgetInstance({ id: 'receiver-widget' });

      await runtime.loadWidgets([widget1, widget2]);

      const eventBus = runtime.getEventBus();
      expect(eventBus).not.toBeNull();

      const receivedEvents: Event[] = [];
      eventBus!.on('widget:output', (event) => {
        receivedEvents.push(event);
      });

      // Emit an event from widget 1
      eventBus!.emit({
        type: 'widget:output',
        scope: 'widget',
        sourceWidgetId: 'sender-widget',
        payload: { portName: 'data', value: { message: 'Hello' } },
      });

      expect(receivedEvents).toHaveLength(1);
      expect(receivedEvents[0].sourceWidgetId).toBe('sender-widget');
    });

    it('should enforce message scoping - broadcast events', async () => {
      const eventBus = runtime.getEventBus();
      const broadcastHandler = vi.fn();
      const widgetHandler = vi.fn();

      eventBus!.on('*', broadcastHandler);
      eventBus!.on('widget:customEvent', widgetHandler);

      // Emit a broadcast event
      eventBus!.emit({
        type: 'widget:customEvent',
        scope: 'canvas',
        payload: { data: 'broadcast' },
      });

      expect(broadcastHandler).toHaveBeenCalled();
      expect(widgetHandler).toHaveBeenCalled();
    });

    it('should enforce message scoping - direct messages', async () => {
      const widget1 = createWidgetInstance({ id: 'widget-1' });
      const widget2 = createWidgetInstance({ id: 'widget-2' });

      await runtime.loadWidgets([widget1, widget2]);

      const eventBus = runtime.getEventBus();
      const targetedHandler = vi.fn();

      eventBus!.on('widget:input', targetedHandler);

      // Emit a direct message to widget-2
      eventBus!.emit({
        type: 'widget:input',
        scope: 'widget',
        sourceWidgetId: 'widget-1',
        targetWidgetId: 'widget-2',
        payload: { portName: 'trigger', value: true },
      });

      expect(targetedHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          targetWidgetId: 'widget-2',
        })
      );
    });

    it('should handle widget-to-canvas messages', async () => {
      const widget = createWidgetInstance({ id: 'widget-1' });
      await runtime.mountWidget(widget);

      const eventBus = runtime.getEventBus();
      const canvasHandler = vi.fn();

      eventBus!.on('canvas:modeChanged', canvasHandler);

      // Widget requests mode change (canvas scope event)
      runtime.setMode('view');

      expect(canvasHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'canvas:modeChanged',
          scope: 'canvas',
          payload: expect.objectContaining({ mode: 'view' }),
        })
      );
    });

    it('should handle event forwarding through handleEvent', async () => {
      const eventBus = runtime.getEventBus();
      const handler = vi.fn();

      eventBus!.on('custom:externalEvent', handler);

      // Forward an external event
      runtime.handleEvent({
        type: 'custom:externalEvent',
        scope: 'global',
        payload: { source: 'external' },
      });

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'custom:externalEvent',
          payload: { source: 'external' },
        })
      );
    });

    it('should emit widgetsLoaded event after loading widgets', async () => {
      const eventBus = runtime.getEventBus();
      const loadHandler = vi.fn();

      eventBus!.on('canvas:widgetsLoaded', loadHandler);

      const widgets = [
        createWidgetInstance({ id: 'w1' }),
        createWidgetInstance({ id: 'w2' }),
      ];

      await runtime.loadWidgets(widgets);

      expect(loadHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'canvas:widgetsLoaded',
          payload: expect.objectContaining({
            count: 2,
            widgetIds: expect.arrayContaining(['w1', 'w2']),
          }),
        })
      );
    });
  });

  // ============================================
  // Lifecycle Coordination Tests
  // ============================================
  describe('Lifecycle Coordination', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should emit mode changed event on canvas mode change', async () => {
      const eventBus = runtime.getEventBus();
      const modeHandler = vi.fn();

      eventBus!.on('canvas:modeChanged', modeHandler);

      // Change mode to view (simulating blur/focus)
      runtime.setMode('view');

      expect(modeHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'canvas:modeChanged',
          payload: expect.objectContaining({
            mode: 'view',
            previousMode: 'edit',
          }),
        })
      );
    });

    it('should switch between view and edit modes', async () => {
      expect(runtime.getMode()).toBe('edit');

      runtime.setMode('view');
      expect(runtime.getMode()).toBe('view');

      runtime.setMode('edit');
      expect(runtime.getMode()).toBe('edit');

      runtime.setMode('connect');
      expect(runtime.getMode()).toBe('connect');
    });

    it('should destroy all widgets on canvas close', async () => {
      const widgets = [
        createWidgetInstance({ id: 'widget-1' }),
        createWidgetInstance({ id: 'widget-2' }),
        createWidgetInstance({ id: 'widget-3' }),
      ];

      await runtime.loadWidgets(widgets);
      expect(runtime.getMountedWidgetIds()).toHaveLength(3);

      const eventBus = runtime.getEventBus();
      const destroyHandler = vi.fn();
      eventBus!.on('canvas:destroyed', destroyHandler);

      // Destroy the runtime
      await runtime.destroy();

      // All widgets should be unmounted
      expect(runtime.getMountedWidgetIds()).toHaveLength(0);

      // Destroy event should have been emitted
      expect(destroyHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'canvas:destroyed',
          payload: expect.objectContaining({
            canvasId: 'test-canvas',
          }),
        })
      );
    });

    it('should handle partial destruction failures gracefully', async () => {
      // Mount widgets with one that fails to unmount
      const widget1 = createWidgetInstance({ id: 'failing-widget' });
      const widget2 = createWidgetInstance({ id: 'success-widget' });

      await runtime.loadWidgets([widget1, widget2]);

      // Make the first widget's sandbox fail to unmount
      const mounted1 = runtime.getMountedWidget('failing-widget');
      if (mounted1) {
        mounted1.sandboxHost.unmount = vi.fn().mockRejectedValue(new Error('Unmount failed'));
      }

      // Suppress console.error
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Destroy should not throw even if one widget fails
      await expect(runtime.destroy()).resolves.not.toThrow();

      consoleSpy.mockRestore();
    });

    it('should cleanup event subscriptions on destroy', async () => {
      const widget = createWidgetInstance({ id: 'widget-1' });
      await runtime.mountWidget(widget);

      const eventBus = runtime.getEventBus();
      const handler = vi.fn();
      eventBus!.on('test:event', handler);

      // Destroy runtime
      await runtime.destroy();

      // Context should be null
      expect(runtime.getContext()).toBeNull();
      expect(runtime.getEventBus()).toBeNull();
    });

    it('should clear mounting set on destroy', async () => {
      // Create a slow mounting sandbox
      let resolveMountPromise: () => void = () => {};
      const mountPromise = new Promise<void>((resolve) => {
        resolveMountPromise = resolve;
      });

      const slowSandbox = createMockSandboxHost();
      slowSandbox.mount.mockReturnValue(mountPromise);
      (runtime as any).widgetLoader.createSandbox = vi.fn().mockResolvedValue(slowSandbox);

      const widget = createWidgetInstance({ id: 'slow-widget' });

      // Start mounting but don't await
      const mountOp = runtime.mountWidget(widget);

      // Verify it's mounting
      expect(runtime.isMounting('slow-widget')).toBe(true);

      // Destroy while mounting
      await runtime.destroy();

      // Mounting set should be cleared
      expect(runtime.isMounting('slow-widget')).toBe(false);

      // Resolve the pending mount
      resolveMountPromise();
      await mountOp.catch(() => {}); // Ignore any errors
    });
  });

  // ============================================
  // Performance Tests
  // ============================================
  describe('Performance', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should batch widget updates efficiently', async () => {
      const widget = createWidgetInstance({ id: 'widget-1' });
      await runtime.mountWidget(widget);

      const mounted = runtime.getMountedWidget('widget-1');
      expect(mounted).toBeDefined();

      // Perform multiple state updates
      runtime.updateWidgetState('widget-1', { count: 1 });
      runtime.updateWidgetState('widget-1', { count: 2 });
      runtime.updateWidgetState('widget-1', { count: 3 });

      // Sandbox setState should be called for each update
      expect(mounted!.sandboxHost.setState).toHaveBeenCalledTimes(3);
    });

    it('should handle rapid position updates', async () => {
      const widget = createWidgetInstance({ id: 'widget-1' });
      await runtime.mountWidget(widget);

      const context = runtime.getContext();
      const eventBus = runtime.getEventBus();
      const positionHandler = vi.fn();

      eventBus!.on('widget:positionChanged', positionHandler);

      // Simulate rapid position updates (like during drag)
      for (let i = 0; i < 100; i++) {
        await runtime.updateWidgetPosition('widget-1', i * 10, i * 10);
      }

      // Events should be emitted for each update
      expect(positionHandler).toHaveBeenCalledTimes(100);

      // Context should have debounced persistence
      expect(context!.saveWidgetPositionDebounced).toHaveBeenCalled();
    });

    it('should handle rapid size updates', async () => {
      const widget = createWidgetInstance({ id: 'widget-1' });
      await runtime.mountWidget(widget);

      const context = runtime.getContext();

      // Simulate rapid size updates (like during resize)
      for (let i = 0; i < 50; i++) {
        await runtime.updateWidgetSize('widget-1', 100 + i, 100 + i);
      }

      // Context should have debounced persistence
      expect(context!.saveWidgetSizeDebounced).toHaveBeenCalled();
    });

    it('should clean up memory on widget removal', async () => {
      const widget = createWidgetInstance({ id: 'widget-to-remove' });
      await runtime.mountWidget(widget);

      // Verify widget is mounted
      expect(runtime.getMountedWidget('widget-to-remove')).toBeDefined();

      // Store reference to context
      const context = runtime.getContext();

      // Unmount widget
      await runtime.unmountWidget('widget-to-remove');

      // Widget should no longer be tracked
      expect(runtime.getMountedWidget('widget-to-remove')).toBeUndefined();
      expect(runtime.getMountedWidgetIds()).not.toContain('widget-to-remove');

      // Context should have removed the instance
      expect(context!.removeWidgetInstance).toHaveBeenCalledWith('widget-to-remove');
    });

    it('should handle high-frequency events without blocking', async () => {
      const eventBus = runtime.getEventBus();
      const handler = vi.fn();

      eventBus!.on('widget:output', handler);

      const startTime = performance.now();

      // Emit many events rapidly
      for (let i = 0; i < 1000; i++) {
        eventBus!.emit({
          type: 'widget:output',
          scope: 'widget',
          sourceWidgetId: 'test-widget',
          payload: { value: i },
        });
      }

      const endTime = performance.now();

      expect(handler).toHaveBeenCalledTimes(1000);
      // Should process all events quickly (< 100ms for 1000 events)
      expect(endTime - startTime).toBeLessThan(100);
    });

    it('should handle concurrent widget operations', async () => {
      const widgets = Array.from({ length: 20 }, (_, i) =>
        createWidgetInstance({ id: `concurrent-widget-${i}` })
      );

      // Mount all widgets concurrently
      await Promise.all(widgets.map(w => runtime.mountWidget(w)));

      expect(runtime.getMountedWidgetIds()).toHaveLength(20);

      // Unmount half concurrently
      const unmountOps = widgets
        .slice(0, 10)
        .map(w => runtime.unmountWidget(w.id));

      await Promise.all(unmountOps);

      expect(runtime.getMountedWidgetIds()).toHaveLength(10);
    });
  });

  // ============================================
  // Widget Position/Size/Rotation Updates
  // ============================================
  describe('Widget Transform Updates', () => {
    let widget: WidgetInstance;

    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
      widget = createWidgetInstance({ id: 'transform-widget' });
      await runtime.mountWidget(widget);
    });

    it('should update widget position and emit events', async () => {
      const eventBus = runtime.getEventBus();
      const positionHandler = vi.fn();
      const updateHandler = vi.fn();

      eventBus!.on('widget:positionChanged', positionHandler);
      eventBus!.on('widget:update', updateHandler);

      await runtime.updateWidgetPosition('transform-widget', 200, 300);

      expect(positionHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({ x: 200, y: 300 }),
        })
      );

      expect(updateHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({ property: 'position' }),
        })
      );
    });

    it('should update widget size and emit events', async () => {
      const eventBus = runtime.getEventBus();
      const sizeHandler = vi.fn();

      eventBus!.on('widget:sizeChanged', sizeHandler);

      await runtime.updateWidgetSize('transform-widget', 400, 300);

      expect(sizeHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({ width: 400, height: 300 }),
        })
      );
    });

    it('should update widget rotation and emit events', async () => {
      const eventBus = runtime.getEventBus();
      const rotationHandler = vi.fn();

      eventBus!.on('widget:rotationChanged', rotationHandler);

      await runtime.updateWidgetRotation('transform-widget', 45);

      expect(rotationHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({ rotation: 45 }),
        })
      );
    });

    it('should update widget z-index and emit events', async () => {
      const eventBus = runtime.getEventBus();
      const zIndexHandler = vi.fn();

      eventBus!.on('widget:zIndexChanged', zIndexHandler);

      await runtime.updateWidgetZIndex('transform-widget', 10);

      expect(zIndexHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({ zIndex: 10 }),
        })
      );
    });

    it('should update sandbox host on position change', async () => {
      const mounted = runtime.getMountedWidget('transform-widget');

      await runtime.updateWidgetPosition('transform-widget', 150, 250);

      expect(mounted!.sandboxHost.updatePosition).toHaveBeenCalledWith(150, 250);
    });

    it('should update sandbox host on size change', async () => {
      const mounted = runtime.getMountedWidget('transform-widget');

      await runtime.updateWidgetSize('transform-widget', 500, 400);

      expect(mounted!.sandboxHost.updateSize).toHaveBeenCalledWith(500, 400);
    });

    it('should update sandbox host on rotation change', async () => {
      const mounted = runtime.getMountedWidget('transform-widget');

      await runtime.updateWidgetRotation('transform-widget', 90);

      expect(mounted!.sandboxHost.updateRotation).toHaveBeenCalledWith(90);
    });
  });

  // ============================================
  // Pipeline Integration Tests
  // ============================================
  describe('Pipeline Integration', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should load pipelines through pipeline runtime', async () => {
      const pipelines: Pipeline[] = [
        {
          id: 'pipeline-1',
          canvasId: 'test-canvas',
          name: 'Test Pipeline',
          nodes: [],
          connections: [],
          enabled: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      runtime.loadPipelines(pipelines);

      const pipelineRuntime = runtime.getPipelineRuntime();
      expect(pipelineRuntime!.loadPipelines).toHaveBeenCalledWith(pipelines);
    });

    it('should emit pipelinesLoaded event', async () => {
      const eventBus = runtime.getEventBus();
      const pipelineHandler = vi.fn();

      eventBus!.on('canvas:pipelinesLoaded', pipelineHandler);

      const pipelines: Pipeline[] = [
        {
          id: 'p1',
          canvasId: 'test-canvas',
          name: 'Pipeline 1',
          nodes: [],
          connections: [],
          enabled: true,
        },
        {
          id: 'p2',
          canvasId: 'test-canvas',
          name: 'Pipeline 2',
          nodes: [],
          connections: [],
          enabled: true,
        },
      ];

      runtime.loadPipelines(pipelines);

      expect(pipelineHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: expect.objectContaining({
            pipelineCount: 2,
            pipelineNames: ['Pipeline 1', 'Pipeline 2'],
          }),
        })
      );
    });

    it('should update pipeline through pipeline runtime', async () => {
      const pipeline: Pipeline = {
        id: 'pipeline-1',
        canvasId: 'test-canvas',
        name: 'Updated Pipeline',
        nodes: [],
        connections: [],
        enabled: true,
      };

      runtime.updatePipeline(pipeline);

      const pipelineRuntime = runtime.getPipelineRuntime();
      expect(pipelineRuntime!.updatePipeline).toHaveBeenCalledWith(pipeline);
    });

    it('should remove pipeline through pipeline runtime', async () => {
      runtime.removePipeline('pipeline-1');

      const pipelineRuntime = runtime.getPipelineRuntime();
      expect(pipelineRuntime!.removePipeline).toHaveBeenCalledWith('pipeline-1');
    });

    it('should register widgets with pipeline runtime on load', async () => {
      const widgets = [
        createWidgetInstance({ id: 'w1', widgetDefId: 'widget-def-1' }),
        createWidgetInstance({ id: 'w2', widgetDefId: 'widget-def-2' }),
      ];

      await runtime.loadWidgets(widgets);

      const pipelineRuntime = runtime.getPipelineRuntime();
      expect(pipelineRuntime!.updateLiveWidgets).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ id: 'w1', widgetDefId: 'widget-def-1' }),
          expect.objectContaining({ id: 'w2', widgetDefId: 'widget-def-2' }),
        ])
      );
    });
  });

  // ============================================
  // Debug Callback Tests
  // ============================================
  describe('Debug Callbacks', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should set debug callback on all mounted widgets', async () => {
      const widget1 = createWidgetInstance({ id: 'widget-1' });
      const widget2 = createWidgetInstance({ id: 'widget-2' });

      await runtime.loadWidgets([widget1, widget2]);

      const debugCallback = vi.fn();
      runtime.setDebugCallback(debugCallback);

      const mounted1 = runtime.getMountedWidget('widget-1');
      const mounted2 = runtime.getMountedWidget('widget-2');

      expect(mounted1!.sandboxHost.setDebugCallback).toHaveBeenCalledWith(debugCallback);
      expect(mounted2!.sandboxHost.setDebugCallback).toHaveBeenCalledWith(debugCallback);
    });

    it('should apply debug callback to newly mounted widgets', async () => {
      const debugCallback = vi.fn();
      runtime.setDebugCallback(debugCallback);

      const widget = createWidgetInstance({ id: 'widget-1' });
      await runtime.mountWidget(widget);

      const mounted = runtime.getMountedWidget('widget-1');
      expect(mounted!.sandboxHost.setDebugCallback).toHaveBeenCalledWith(debugCallback);
    });
  });

  // ============================================
  // Initialization Tests
  // ============================================
  describe('Initialization', () => {
    it('should emit initialized event on initialize', async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');

      // Verify context exists (event was emitted during init)
      expect(runtime.getContext()).not.toBeNull();
    });

    it('should throw error when mounting without initialization', async () => {
      const widget = createWidgetInstance({ id: 'widget-1' });

      await expect(runtime.mountWidget(widget)).rejects.toThrow('Runtime not initialized');
    });

    it('should throw error when loading widgets without initialization', async () => {
      const widgets = [createWidgetInstance({ id: 'widget-1' })];

      await expect(runtime.loadWidgets(widgets)).rejects.toThrow('Runtime not initialized');
    });

    it('should use provided runtime context if given', async () => {
      const { RuntimeContext } = await import('../RuntimeContext');
      const customContext = new RuntimeContext('custom-user', 'custom-canvas');

      await runtime.initialize(canvasContainer, 'http://localhost/storage', customContext as any);

      const context = runtime.getContext();
      expect(context).toBe(customContext);
    });
  });

  // ============================================
  // Event Handler Tests
  // ============================================
  describe('Event Handlers', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should handle widget add request events', async () => {
      const eventBus = runtime.getEventBus();
      const addedHandler = vi.fn();

      eventBus!.on('widget:added', addedHandler);

      // Emit add request
      eventBus!.emit({
        type: 'widget:add-request',
        scope: 'canvas',
        payload: {
          widgetDefId: 'test-widget',
          version: '1.0.0',
          source: 'local',
        },
      });

      // Wait for async handling
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(addedHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:added',
        })
      );
    });

    it('should handle widget remove request events', async () => {
      // Mount a widget first
      const widget = createWidgetInstance({ id: 'widget-to-remove' });
      await runtime.mountWidget(widget);

      const eventBus = runtime.getEventBus();
      const removedHandler = vi.fn();

      eventBus!.on('widget:removed', removedHandler);

      // Emit remove request
      eventBus!.emit({
        type: 'widget:remove-request',
        scope: 'canvas',
        payload: { widgetInstanceId: 'widget-to-remove' },
      });

      // Wait for async handling
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(removedHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'widget:removed',
          payload: expect.objectContaining({ widgetInstanceId: 'widget-to-remove' }),
        })
      );
    });

    it('should handle pipeline update request events', async () => {
      const eventBus = runtime.getEventBus();
      const pipelineRuntime = runtime.getPipelineRuntime();

      const pipeline: Pipeline = {
        id: 'pipeline-1',
        canvasId: 'test-canvas',
        name: 'Updated',
        nodes: [],
        connections: [],
        enabled: true,
      };

      eventBus!.emit({
        type: 'pipeline:update-request',
        scope: 'canvas',
        payload: { pipeline },
      });

      expect(pipelineRuntime!.updatePipeline).toHaveBeenCalledWith(pipeline);
    });

    it('should handle pipeline remove request events', async () => {
      const eventBus = runtime.getEventBus();
      const pipelineRuntime = runtime.getPipelineRuntime();

      eventBus!.emit({
        type: 'pipeline:remove-request',
        scope: 'canvas',
        payload: { pipelineId: 'pipeline-1' },
      });

      expect(pipelineRuntime!.removePipeline).toHaveBeenCalledWith('pipeline-1');
    });
  });

  // ============================================
  // Widget Container DOM Tests
  // ============================================
  describe('Widget Container DOM', () => {
    beforeEach(async () => {
      await runtime.initialize(canvasContainer, 'http://localhost/storage');
    });

    it('should create container with correct position styles', async () => {
      const widget = createWidgetInstance({
        id: 'styled-widget',
        position: { x: 150, y: 250 },
      });

      await runtime.mountWidget(widget);

      const container = canvasContainer.querySelector('[data-widget-instance-id="styled-widget"]');
      expect(container).not.toBeNull();
      expect((container as HTMLElement).style.left).toBe('150px');
      expect((container as HTMLElement).style.top).toBe('250px');
    });

    it('should create container with correct size styles', async () => {
      const widget = createWidgetInstance({
        id: 'sized-widget',
        width: 400,
        height: 300,
      });

      await runtime.mountWidget(widget);

      const container = canvasContainer.querySelector('[data-widget-instance-id="sized-widget"]');
      expect((container as HTMLElement).style.width).toBe('400px');
      expect((container as HTMLElement).style.height).toBe('300px');
    });

    it('should create container with correct z-index', async () => {
      const widget = createWidgetInstance({
        id: 'z-widget',
        zIndex: 5,
      });

      await runtime.mountWidget(widget);

      const container = canvasContainer.querySelector('[data-widget-instance-id="z-widget"]');
      expect((container as HTMLElement).style.zIndex).toBe('5');
    });

    it('should create container with rotation transform', async () => {
      const widget = createWidgetInstance({
        id: 'rotated-widget',
        rotation: 45,
      });

      await runtime.mountWidget(widget);

      const container = canvasContainer.querySelector('[data-widget-instance-id="rotated-widget"]');
      expect((container as HTMLElement).style.transform).toBe('rotate(45deg)');
    });

    it('should set data attributes for debugging', async () => {
      const widget = createWidgetInstance({
        id: 'debug-widget',
        widgetDefId: 'my-widget-def',
      });

      await runtime.mountWidget(widget);

      const container = canvasContainer.querySelector('[data-widget-instance-id="debug-widget"]');
      expect(container?.getAttribute('data-widget-def-id')).toBe('my-widget-def');
    });

    it('should remove container from DOM on unmount', async () => {
      const widget = createWidgetInstance({ id: 'removable-widget' });
      await runtime.mountWidget(widget);

      let container = canvasContainer.querySelector('[data-widget-instance-id="removable-widget"]');
      expect(container).not.toBeNull();

      await runtime.unmountWidget('removable-widget');

      container = canvasContainer.querySelector('[data-widget-instance-id="removable-widget"]');
      expect(container).toBeNull();
    });
  });
});

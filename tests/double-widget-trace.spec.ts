/**
 * StickerNest - Double Widget Trace Test
 *
 * Deep trace to find exactly where the second widget is coming from.
 * Monitors: RuntimeContext, Zustand store, and DOM
 */

import { test, expect } from '@playwright/test';

test.describe('Double Widget Deep Trace', () => {
  test('trace all widget addition paths', async ({ page }) => {
    // Capture console logs
    const consoleLogs: string[] = [];
    page.on('console', msg => {
      consoleLogs.push(`[${msg.type()}] ${msg.text()}`);
    });

    await page.goto('/app');
    await page.waitForTimeout(3000);

    // Wait for stores
    await page.waitForFunction(() => {
      return (window as any).__STICKERNEST_STORES__?.canvas;
    }, { timeout: 15000 });

    // Inject deep tracing
    await page.evaluate(() => {
      const w = window as any;
      w.__WIDGET_TRACE__ = {
        runtimeAdds: [] as any[],
        storeAdds: [] as any[],
        events: [] as any[],
      };

      // Patch RuntimeContext.addWidgetInstance
      const runtime = w.__STICKERNEST_RUNTIME__;
      if (runtime) {
        const originalAdd = runtime.addWidgetInstance.bind(runtime);
        runtime.addWidgetInstance = (instance: any) => {
          const trace = {
            timestamp: Date.now(),
            widgetId: instance.id,
            widgetDefId: instance.widgetDefId,
            source: 'RuntimeContext.addWidgetInstance',
            stack: new Error().stack?.split('\n').slice(1, 8).join('\n'),
          };
          w.__WIDGET_TRACE__.runtimeAdds.push(trace);
          console.log('[TRACE] RuntimeContext.addWidgetInstance:', instance.id);
          return originalAdd(instance);
        };
        console.log('[TRACE] Patched RuntimeContext.addWidgetInstance');
      }

      // Patch Zustand store addWidget
      const stores = w.__STICKERNEST_STORES__;
      if (stores?.canvas) {
        const store = stores.canvas.getState();
        const originalStoreAdd = store.addWidget;
        stores.canvas.setState({
          ...store,
          addWidget: (widget: any) => {
            const trace = {
              timestamp: Date.now(),
              widgetId: widget.id,
              widgetDefId: widget.widgetDefId,
              source: 'canvasStore.addWidget',
              stack: new Error().stack?.split('\n').slice(1, 8).join('\n'),
            };
            w.__WIDGET_TRACE__.storeAdds.push(trace);
            console.log('[TRACE] canvasStore.addWidget:', widget.id);
            return originalStoreAdd(widget);
          }
        });
        console.log('[TRACE] Patched canvasStore.addWidget');
      }

      // Patch EventBus.emit to trace widget events
      if (runtime?.eventBus) {
        const originalEmit = runtime.eventBus.emit.bind(runtime.eventBus);
        runtime.eventBus.emit = (event: any, ...args: any[]) => {
          if (event.type?.includes('widget:') || event.type?.includes('canvas:add')) {
            const trace = {
              timestamp: Date.now(),
              type: event.type,
              payload: JSON.stringify(event.payload || {}).slice(0, 200),
            };
            w.__WIDGET_TRACE__.events.push(trace);
            console.log('[TRACE] EventBus.emit:', event.type);
          }
          return originalEmit(event, ...args);
        };
        console.log('[TRACE] Patched EventBus.emit');
      }
    });

    // Get initial state
    const initialState = await page.evaluate(() => {
      const w = window as any;
      const runtime = w.__STICKERNEST_RUNTIME__;
      const stores = w.__STICKERNEST_STORES__;
      return {
        runtimeWidgetCount: runtime?.widgetInstances?.length || 0,
        storeWidgetCount: stores?.canvas?.getState()?.widgets?.size || 0,
        runtimeIds: runtime?.widgetInstances?.map((w: any) => w.id) || [],
        storeIds: Array.from(stores?.canvas?.getState()?.widgets?.keys() || []),
      };
    });

    console.log('\n=== INITIAL STATE ===');
    console.log(`Runtime widgets: ${initialState.runtimeWidgetCount}`);
    console.log(`Store widgets: ${initialState.storeWidgetCount}`);

    // Emit widget:add-request programmatically (simulating UI click)
    console.log('\n=== EMITTING widget:add-request ===');
    await page.evaluate(() => {
      const runtime = (window as any).__STICKERNEST_RUNTIME__;
      if (runtime?.eventBus) {
        runtime.eventBus.emit({
          type: 'widget:add-request',
          scope: 'canvas',
          payload: {
            widgetDefId: 'stickernest.crop-plot',
            source: 'local',
            position: { x: 300, y: 300 },
          }
        });
      }
    });

    // Wait for processing
    await page.waitForTimeout(2000);

    // Get final state and trace
    const result = await page.evaluate(() => {
      const w = window as any;
      const runtime = w.__STICKERNEST_RUNTIME__;
      const stores = w.__STICKERNEST_STORES__;
      return {
        trace: w.__WIDGET_TRACE__,
        runtimeWidgetCount: runtime?.widgetInstances?.length || 0,
        storeWidgetCount: stores?.canvas?.getState()?.widgets?.size || 0,
        runtimeIds: runtime?.widgetInstances?.map((w: any) => w.id) || [],
        storeIds: Array.from(stores?.canvas?.getState()?.widgets?.keys() || []),
      };
    });

    console.log('\n=== FINAL STATE ===');
    console.log(`Runtime widgets: ${result.runtimeWidgetCount} (added: ${result.runtimeWidgetCount - initialState.runtimeWidgetCount})`);
    console.log(`Store widgets: ${result.storeWidgetCount} (added: ${result.storeWidgetCount - initialState.storeWidgetCount})`);

    console.log('\n=== EVENT TRACE ===');
    result.trace.events.forEach((e: any, i: number) => {
      console.log(`  ${i + 1}. ${e.type}`);
    });

    console.log('\n=== RuntimeContext.addWidgetInstance CALLS ===');
    result.trace.runtimeAdds.forEach((t: any, i: number) => {
      console.log(`  ${i + 1}. ${t.widgetId} (${t.widgetDefId})`);
      console.log(`     Stack: ${t.stack?.split('\n')[0]}`);
    });

    console.log('\n=== canvasStore.addWidget CALLS ===');
    result.trace.storeAdds.forEach((t: any, i: number) => {
      console.log(`  ${i + 1}. ${t.widgetId} (${t.widgetDefId})`);
      console.log(`     Stack: ${t.stack?.split('\n')[0]}`);
    });

    // New widget IDs
    const newRuntimeIds = result.runtimeIds.filter((id: string) => !initialState.runtimeIds.includes(id));
    const newStoreIds = result.storeIds.filter((id: string) => !initialState.storeIds.includes(id));

    console.log('\n=== NEW WIDGET IDS ===');
    console.log(`New runtime IDs: ${newRuntimeIds.join(', ')}`);
    console.log(`New store IDs: ${newStoreIds.join(', ')}`);

    // Count DOM widgets
    const domWidgetCount = await page.locator('[data-widget-id]').count();
    console.log(`DOM widget elements: ${domWidgetCount}`);

    // Print relevant console logs
    console.log('\n=== RELEVANT CONSOLE LOGS ===');
    consoleLogs
      .filter(l => l.includes('[TRACE]') || l.includes('addWidget') || l.includes('widget:add'))
      .forEach(l => console.log(l));

    // Assertions
    const runtimeAdded = result.runtimeWidgetCount - initialState.runtimeWidgetCount;
    const storeAdded = result.storeWidgetCount - initialState.storeWidgetCount;

    if (runtimeAdded > 1) {
      console.log(`\n!!! BUG: RuntimeContext got ${runtimeAdded} widgets instead of 1 !!!`);
    }
    if (storeAdded > 1) {
      console.log(`\n!!! BUG: Zustand store got ${storeAdded} widgets instead of 1 !!!`);
    }
    if (result.trace.runtimeAdds.length > 1) {
      console.log(`\n!!! BUG: addWidgetInstance called ${result.trace.runtimeAdds.length} times !!!`);
    }
    if (result.trace.storeAdds.length > 1) {
      console.log(`\n!!! BUG: store.addWidget called ${result.trace.storeAdds.length} times !!!`);
    }

    // Test should pass if only 1 widget added
    expect(runtimeAdded).toBeLessThanOrEqual(1);
    expect(storeAdded).toBeLessThanOrEqual(1);
  });

  test('check widget count after direct store add', async ({ page }) => {
    await page.goto('/app');
    await page.waitForTimeout(3000);

    await page.waitForFunction(() => {
      return (window as any).__STICKERNEST_STORES__?.canvas;
    }, { timeout: 15000 });

    // Get initial counts
    const initial = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      return stores?.canvas?.getState()?.widgets?.size || 0;
    });

    console.log(`Initial store widget count: ${initial}`);

    // Add widget directly to store
    await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      const store = stores.canvas.getState();
      store.addWidget({
        id: `direct-add-${Date.now()}`,
        widgetDefId: 'stickernest.crop-plot',
        canvasId: store.activeCanvasId || 'canvas-1',
        position: { x: 400, y: 400 },
        width: 300,
        height: 200,
        rotation: 0,
        zIndex: 100,
        sizePreset: 'default',
      });
    });

    await page.waitForTimeout(1000);

    // Check final count
    const final = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      return stores?.canvas?.getState()?.widgets?.size || 0;
    });

    console.log(`Final store widget count: ${final}`);
    console.log(`Widgets added: ${final - initial}`);

    // Check DOM
    const domCount = await page.locator('[data-widget-id]').count();
    console.log(`DOM widget elements: ${domCount}`);

    expect(final - initial).toBe(1);
  });
});

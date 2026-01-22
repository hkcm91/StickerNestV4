/**
 * StickerNest - Double Widget Bug Debug Test
 *
 * This test investigates why adding one widget results in two widgets appearing.
 * It monitors:
 * 1. Store addWidget calls
 * 2. EventBus events
 * 3. DOM element counts
 * 4. Console logs for duplicate creation
 */

import { test, expect, Page } from '@playwright/test';

test.describe('Double Widget Bug Investigation', () => {
  test.beforeEach(async ({ page }) => {
    // Capture ALL console logs
    page.on('console', msg => {
      const text = msg.text();
      // Log widget-related messages
      if (text.includes('Widget') ||
          text.includes('widget') ||
          text.includes('addWidget') ||
          text.includes('canvas:add') ||
          text.includes('DesignTool') ||
          text.includes('EntityEvents') ||
          text.includes('EMIT') ||
          text.includes('[TEST]')) {
        console.log(`[CONSOLE ${msg.type()}] ${text}`);
      }
    });

    // Navigate to the app
    await page.goto('/app');

    // Wait for app to load
    await page.waitForTimeout(3000);

    // Wait for stores to be available
    await page.waitForFunction(() => {
      return (window as any).__STICKERNEST_STORES__?.canvas;
    }, { timeout: 15000 }).catch(() => {
      console.log('Warning: Stores not exposed');
    });
  });

  /**
   * Inject monitoring to track addWidget calls
   */
  async function injectAddWidgetMonitor(page: Page): Promise<void> {
    await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (!stores?.canvas) return;

      const store = stores.canvas.getState();
      const originalAddWidget = store.addWidget;

      // Track all addWidget calls
      (window as any).__ADD_WIDGET_CALLS__ = [];

      // Monkey-patch addWidget to monitor calls
      stores.canvas.setState({
        ...store,
        addWidget: (widget: any) => {
          const callInfo = {
            timestamp: Date.now(),
            widgetId: widget.id,
            widgetDefId: widget.widgetDefId,
            stack: new Error().stack,
          };
          (window as any).__ADD_WIDGET_CALLS__.push(callInfo);
          console.log('[TEST] addWidget called:', widget.id, widget.widgetDefId);
          console.log('[TEST] Call stack:', new Error().stack?.split('\n').slice(1, 6).join('\n'));
          return originalAddWidget(widget);
        }
      });

      console.log('[TEST] addWidget monitor injected');
    });
  }

  /**
   * Inject EventBus monitoring
   */
  async function injectEventBusMonitor(page: Page): Promise<void> {
    await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      // Find EventBus - it might be on runtime context
      const runtime = (window as any).__STICKERNEST_RUNTIME__;

      (window as any).__CANVAS_EVENTS__ = [];

      if (runtime?.eventBus) {
        const originalEmit = runtime.eventBus.emit.bind(runtime.eventBus);
        runtime.eventBus.emit = (event: any, ...args: any[]) => {
          if (event.type?.includes('canvas:add') || event.type?.includes('widget:')) {
            (window as any).__CANVAS_EVENTS__.push({
              timestamp: Date.now(),
              type: event.type,
              payload: event.payload,
            });
            console.log('[TEST] EventBus emit:', event.type, event.payload);
          }
          return originalEmit(event, ...args);
        };
        console.log('[TEST] EventBus monitor injected');
      } else {
        console.log('[TEST] EventBus not found on runtime');
      }
    });
  }

  /**
   * Get widget count from store
   */
  async function getStoreWidgetCount(page: Page): Promise<number> {
    return await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (stores?.canvas) {
        const state = stores.canvas.getState();
        return state.widgets?.size || 0;
      }
      return -1;
    });
  }

  /**
   * Get all widget IDs from store
   */
  async function getStoreWidgetIds(page: Page): Promise<string[]> {
    return await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (stores?.canvas) {
        const state = stores.canvas.getState();
        return Array.from(state.widgets?.keys() || []);
      }
      return [];
    });
  }

  /**
   * Count DOM elements with data-widget-id
   */
  async function getDOMWidgetCount(page: Page): Promise<number> {
    return await page.locator('[data-widget-id]').count();
  }

  /**
   * Get addWidget call log
   */
  async function getAddWidgetCalls(page: Page): Promise<any[]> {
    return await page.evaluate(() => {
      return (window as any).__ADD_WIDGET_CALLS__ || [];
    });
  }

  /**
   * Get captured events
   */
  async function getCapturedEvents(page: Page): Promise<any[]> {
    return await page.evaluate(() => {
      return (window as any).__CANVAS_EVENTS__ || [];
    });
  }

  test('monitor programmatic widget addition', async ({ page }) => {
    // Inject monitors
    await injectAddWidgetMonitor(page);
    await injectEventBusMonitor(page);

    // Get initial counts
    const initialStoreCount = await getStoreWidgetCount(page);
    const initialDOMCount = await getDOMWidgetCount(page);
    console.log(`\n=== INITIAL STATE ===`);
    console.log(`Store widgets: ${initialStoreCount}`);
    console.log(`DOM widgets: ${initialDOMCount}`);

    // Add widget programmatically
    console.log(`\n=== ADDING WIDGET PROGRAMMATICALLY ===`);
    const widgetId = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (!stores?.canvas) return null;

      const store = stores.canvas.getState();
      const widget = {
        id: `test-${Date.now()}`,
        widgetDefId: 'stickernest.crop-plot',
        canvasId: store.activeCanvasId || 'canvas-1',
        position: { x: 300, y: 300 },
        width: 300,
        height: 200,
        rotation: 0,
        zIndex: 100,
        sizePreset: 'default',
      };

      console.log('[TEST] Calling addWidget for:', widget.id);
      store.addWidget(widget);
      return widget.id;
    });

    await page.waitForTimeout(1000);

    // Check results
    const finalStoreCount = await getStoreWidgetCount(page);
    const finalDOMCount = await getDOMWidgetCount(page);
    const addCalls = await getAddWidgetCalls(page);
    const events = await getCapturedEvents(page);

    console.log(`\n=== FINAL STATE ===`);
    console.log(`Store widgets: ${finalStoreCount} (added: ${finalStoreCount - initialStoreCount})`);
    console.log(`DOM widgets: ${finalDOMCount} (added: ${finalDOMCount - initialDOMCount})`);
    console.log(`addWidget calls: ${addCalls.length}`);
    console.log(`Canvas events captured: ${events.length}`);

    // Log all addWidget calls
    console.log(`\n=== addWidget CALLS ===`);
    addCalls.forEach((call, i) => {
      console.log(`Call ${i + 1}: ${call.widgetId} (${call.widgetDefId})`);
    });

    // Verify only ONE widget was added
    expect(finalStoreCount - initialStoreCount).toBe(1);
    expect(addCalls.length).toBe(1);
  });

  test('monitor EventBus-triggered widget addition', async ({ page }) => {
    // Inject monitors
    await injectAddWidgetMonitor(page);

    // Get initial counts
    const initialStoreCount = await getStoreWidgetCount(page);
    const initialIds = await getStoreWidgetIds(page);
    console.log(`\n=== INITIAL STATE ===`);
    console.log(`Store widgets: ${initialStoreCount}`);
    console.log(`IDs: ${initialIds.slice(0, 3).join(', ')}...`);

    // Trigger widget addition via EventBus (simulating UI click)
    console.log(`\n=== EMITTING canvas:add-text EVENT ===`);
    await page.evaluate(() => {
      const runtime = (window as any).__STICKERNEST_RUNTIME__;
      if (runtime?.eventBus) {
        console.log('[TEST] Emitting canvas:add-text event');
        runtime.eventBus.emit({
          type: 'canvas:add-text',
          scope: 'canvas',
          payload: {
            content: 'Test Text',
            position: { x: 400, y: 400 },
          }
        });
      } else {
        // Try finding eventBus through stores
        const stores = (window as any).__STICKERNEST_STORES__;
        console.log('[TEST] Runtime not found, stores:', !!stores);
      }
    });

    await page.waitForTimeout(1500);

    // Check results
    const finalStoreCount = await getStoreWidgetCount(page);
    const finalIds = await getStoreWidgetIds(page);
    const addCalls = await getAddWidgetCalls(page);

    const newIds = finalIds.filter(id => !initialIds.includes(id));

    console.log(`\n=== FINAL STATE ===`);
    console.log(`Store widgets: ${finalStoreCount} (added: ${finalStoreCount - initialStoreCount})`);
    console.log(`New widget IDs: ${newIds.join(', ')}`);
    console.log(`addWidget calls: ${addCalls.length}`);

    // Log all addWidget calls
    console.log(`\n=== addWidget CALLS ===`);
    addCalls.forEach((call, i) => {
      console.log(`Call ${i + 1}: ${call.widgetId} (${call.widgetDefId})`);
    });

    // Check if we got duplicates
    if (finalStoreCount - initialStoreCount > 1) {
      console.log(`\n!!! BUG DETECTED: ${finalStoreCount - initialStoreCount} widgets added instead of 1 !!!`);
    }

    // This assertion may fail if the bug exists
    expect(finalStoreCount - initialStoreCount).toBeLessThanOrEqual(1);
  });

  test('monitor widget:add-request event flow', async ({ page }) => {
    // Inject monitors
    await injectAddWidgetMonitor(page);

    const initialStoreCount = await getStoreWidgetCount(page);
    const initialIds = await getStoreWidgetIds(page);
    console.log(`Initial widgets: ${initialStoreCount}`);

    // Emit widget:add-request (the standard way to add widgets)
    console.log(`\n=== EMITTING widget:add-request EVENT ===`);
    await page.evaluate(() => {
      const runtime = (window as any).__STICKERNEST_RUNTIME__;
      if (runtime?.eventBus) {
        console.log('[TEST] Emitting widget:add-request');
        runtime.eventBus.emit({
          type: 'widget:add-request',
          scope: 'canvas',
          payload: {
            widgetDefId: 'stickernest.crop-plot',
            source: 'local',
            position: { x: 350, y: 350 },
          }
        });
      }
    });

    await page.waitForTimeout(2000);

    const finalStoreCount = await getStoreWidgetCount(page);
    const finalIds = await getStoreWidgetIds(page);
    const addCalls = await getAddWidgetCalls(page);

    const newIds = finalIds.filter(id => !initialIds.includes(id));
    const widgetsAdded = finalStoreCount - initialStoreCount;

    console.log(`\n=== RESULTS ===`);
    console.log(`Widgets added: ${widgetsAdded}`);
    console.log(`New IDs: ${newIds.join(', ')}`);
    console.log(`addWidget calls: ${addCalls.length}`);

    addCalls.forEach((call, i) => {
      console.log(`  Call ${i + 1}: ${call.widgetId}`);
    });

    if (widgetsAdded > 1) {
      console.log(`\n!!! DOUBLE WIDGET BUG CONFIRMED !!!`);
      console.log(`Expected 1 widget, got ${widgetsAdded}`);
    }
  });

  test('click Add Widget button and monitor', async ({ page }) => {
    // Inject monitors
    await injectAddWidgetMonitor(page);

    const initialStoreCount = await getStoreWidgetCount(page);
    console.log(`Initial widgets: ${initialStoreCount}`);

    // Try to find and click the Add Widget button in the UI
    // This might be in a toolbar or sidebar
    const addButton = page.locator('button:has-text("Add"), [aria-label*="Add"], [title*="Add Widget"]').first();

    if (await addButton.count() > 0) {
      console.log(`\n=== CLICKING ADD WIDGET BUTTON ===`);
      await addButton.click();
      await page.waitForTimeout(2000);

      const finalStoreCount = await getStoreWidgetCount(page);
      const addCalls = await getAddWidgetCalls(page);

      console.log(`\n=== RESULTS ===`);
      console.log(`Widgets added: ${finalStoreCount - initialStoreCount}`);
      console.log(`addWidget calls: ${addCalls.length}`);

      addCalls.forEach((call, i) => {
        console.log(`  Call ${i + 1}: ${call.widgetId} (${call.widgetDefId})`);
      });
    } else {
      console.log('Add Widget button not found, trying Widget Library...');

      // Try opening widget library
      const libraryButton = page.locator('[data-testid="widget-library"], button:has-text("Library"), button:has-text("Widgets")').first();
      if (await libraryButton.count() > 0) {
        await libraryButton.click();
        await page.waitForTimeout(1000);

        // Try to click first widget in library
        const widgetCard = page.locator('[data-widget-def-id], [role="button"]:has-text("Widget")').first();
        if (await widgetCard.count() > 0) {
          console.log('Clicking widget in library...');
          await widgetCard.click();
          await page.waitForTimeout(2000);

          const finalStoreCount = await getStoreWidgetCount(page);
          const addCalls = await getAddWidgetCalls(page);

          console.log(`Widgets added: ${finalStoreCount - initialStoreCount}`);
          console.log(`addWidget calls: ${addCalls.length}`);
        }
      }
    }
  });

  test('check for duplicate widget IDs in DOM', async ({ page }) => {
    // Add a widget
    await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (!stores?.canvas) return;

      const store = stores.canvas.getState();
      store.addWidget({
        id: `test-dom-check-${Date.now()}`,
        widgetDefId: 'stickernest.crop-plot',
        canvasId: store.activeCanvasId || 'canvas-1',
        position: { x: 300, y: 300 },
        width: 300,
        height: 200,
        rotation: 0,
        zIndex: 100,
        sizePreset: 'default',
      });
    });

    await page.waitForTimeout(1500);

    // Get all widget DOM elements
    const widgetElements = await page.locator('[data-widget-id]').all();
    const ids: string[] = [];

    for (const el of widgetElements) {
      const id = await el.getAttribute('data-widget-id');
      if (id) ids.push(id);
    }

    console.log(`\n=== DOM WIDGET CHECK ===`);
    console.log(`Total DOM elements with data-widget-id: ${ids.length}`);

    // Count duplicates
    const idCounts = new Map<string, number>();
    for (const id of ids) {
      idCounts.set(id, (idCounts.get(id) || 0) + 1);
    }

    let hasDuplicates = false;
    for (const [id, count] of idCounts) {
      if (count > 1) {
        hasDuplicates = true;
        console.log(`DUPLICATE: ${id} appears ${count} times in DOM!`);
      }
    }

    if (!hasDuplicates) {
      console.log('No duplicate widget IDs in DOM');
    }

    // Check store vs DOM count
    const storeCount = await getStoreWidgetCount(page);
    console.log(`\nStore widget count: ${storeCount}`);
    console.log(`DOM widget count: ${ids.length}`);
    console.log(`Unique DOM IDs: ${idCounts.size}`);

    if (storeCount !== idCounts.size) {
      console.log(`\n!!! MISMATCH: Store has ${storeCount} widgets, DOM has ${idCounts.size} unique IDs !!!`);
    }
  });
});

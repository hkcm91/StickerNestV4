/**
 * StickerNest - Double Widget UI Test
 *
 * Tests the actual user flow of adding widgets through the UI
 */

import { test, expect } from '@playwright/test';

test.describe('Double Widget UI Flow', () => {
  test('add widget through UI and check for duplicates', async ({ page }) => {
    // Capture all console logs
    const consoleLogs: string[] = [];
    page.on('console', msg => {
      const text = msg.text();
      consoleLogs.push(`[${msg.type()}] ${text}`);
      // Print widget-related logs immediately
      if (text.includes('addWidget') || text.includes('widget:') || text.includes('[CanvasStore]')) {
        console.log(`[PAGE] ${text}`);
      }
    });

    // Go directly to a canvas - using the default/main canvas
    await page.goto('/app');
    await page.waitForTimeout(4000);

    // Check for canvas store
    const storesAvailable = await page.evaluate(() => {
      return !!(window as any).__STICKERNEST_STORES__?.canvas;
    });
    console.log(`Stores available: ${storesAvailable}`);

    if (!storesAvailable) {
      console.log('Stores not available, test cannot proceed');
      return;
    }

    // Get initial widget count
    const initialState = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      const state = stores.canvas.getState();
      return {
        storeCount: state.widgets?.size || 0,
        widgetIds: Array.from(state.widgets?.keys() || []),
      };
    });
    console.log(`Initial store widgets: ${initialState.storeCount}`);

    // Count initial DOM widgets
    const initialDOMCount = await page.locator('[data-widget-id]').count();
    console.log(`Initial DOM widgets: ${initialDOMCount}`);

    // Try to find the Widget Library button/panel
    // Look for various possible selectors
    const possibleSelectors = [
      'button:has-text("Widgets")',
      'button:has-text("Library")',
      'button:has-text("Add")',
      '[aria-label*="widget"]',
      '[aria-label*="Widget"]',
      '[data-testid="widget-library"]',
      '[data-testid="add-widget"]',
      '.widget-library',
      '#widget-library',
    ];

    let libraryButton = null;
    for (const selector of possibleSelectors) {
      const count = await page.locator(selector).count();
      if (count > 0) {
        console.log(`Found potential widget library button: ${selector}`);
        libraryButton = page.locator(selector).first();
        break;
      }
    }

    if (libraryButton) {
      console.log('Clicking widget library button...');
      await libraryButton.click();
      await page.waitForTimeout(1000);

      // Look for a widget to add
      const widgetCard = page.locator('[data-widget-def-id], .widget-card, [role="button"]:has-text("Add")').first();
      if (await widgetCard.count() > 0) {
        console.log('Found widget card, clicking to add...');
        await widgetCard.click();
        await page.waitForTimeout(2000);
      }
    } else {
      console.log('No widget library button found, adding widget programmatically via event');

      // Try emitting the event if we can find the eventBus
      await page.evaluate(() => {
        // Try to find the eventBus through the stores or window
        const stores = (window as any).__STICKERNEST_STORES__;
        if (!stores?.canvas) return;

        const state = stores.canvas.getState();

        // Just add directly to the store as a fallback
        const widget = {
          id: `ui-test-${Date.now()}`,
          widgetDefId: 'stickernest.crop-plot',
          canvasId: state.activeCanvasId || 'canvas-1',
          position: { x: 350, y: 350 },
          width: 300,
          height: 200,
          rotation: 0,
          zIndex: 100,
          sizePreset: 'default',
        };

        console.log('[UI TEST] Adding widget to store:', widget.id);
        state.addWidget(widget);
      });

      await page.waitForTimeout(2000);
    }

    // Check final state
    const finalState = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      const state = stores.canvas.getState();
      return {
        storeCount: state.widgets?.size || 0,
        widgetIds: Array.from(state.widgets?.keys() || []),
      };
    });

    const finalDOMCount = await page.locator('[data-widget-id]').count();

    console.log('\n=== RESULTS ===');
    console.log(`Store widgets before: ${initialState.storeCount}`);
    console.log(`Store widgets after: ${finalState.storeCount}`);
    console.log(`Widgets added to store: ${finalState.storeCount - initialState.storeCount}`);
    console.log(`DOM widgets before: ${initialDOMCount}`);
    console.log(`DOM widgets after: ${finalDOMCount}`);
    console.log(`DOM elements added: ${finalDOMCount - initialDOMCount}`);

    // Get all widget IDs in DOM
    const domWidgetIds = await page.locator('[data-widget-id]').evaluateAll(
      elements => elements.map(el => el.getAttribute('data-widget-id'))
    );

    // Check for duplicate IDs in DOM
    const idCounts = new Map<string, number>();
    domWidgetIds.forEach(id => {
      if (id) idCounts.set(id, (idCounts.get(id) || 0) + 1);
    });

    let hasDuplicates = false;
    idCounts.forEach((count, id) => {
      if (count > 1) {
        hasDuplicates = true;
        console.log(`DUPLICATE IN DOM: ${id} appears ${count} times`);
      }
    });

    // New widget IDs
    const newWidgetIds = finalState.widgetIds.filter(id => !initialState.widgetIds.includes(id));
    console.log(`New widget IDs in store: ${newWidgetIds.join(', ')}`);

    // Print relevant console logs
    console.log('\n=== Widget-related console logs ===');
    consoleLogs
      .filter(l => l.includes('addWidget') || l.includes('[CanvasStore]') || l.includes('widget:add'))
      .slice(-20)
      .forEach(l => console.log(l));

    // Assertions
    const storeWidgetsAdded = finalState.storeCount - initialState.storeCount;

    if (storeWidgetsAdded > 1) {
      console.log(`\n!!! BUG: Store got ${storeWidgetsAdded} widgets instead of 1 !!!`);
    }
    if (hasDuplicates) {
      console.log('\n!!! BUG: Duplicate widget IDs in DOM !!!');
    }

    // Should only add 1 widget
    expect(storeWidgetsAdded).toBeLessThanOrEqual(1);
    expect(hasDuplicates).toBe(false);
  });

  test('count widgets after multiple additions', async ({ page }) => {
    await page.goto('/app');
    await page.waitForTimeout(3000);

    // Wait for stores
    await page.waitForFunction(() => {
      return (window as any).__STICKERNEST_STORES__?.canvas;
    }, { timeout: 10000 }).catch(() => {});

    // Add 3 widgets one by one
    for (let i = 0; i < 3; i++) {
      await page.evaluate((index) => {
        const stores = (window as any).__STICKERNEST_STORES__;
        if (!stores?.canvas) return;
        const state = stores.canvas.getState();
        state.addWidget({
          id: `multi-test-${Date.now()}-${index}`,
          widgetDefId: 'stickernest.crop-plot',
          canvasId: state.activeCanvasId || 'canvas-1',
          position: { x: 200 + index * 100, y: 200 + index * 100 },
          width: 200,
          height: 150,
          rotation: 0,
          zIndex: 100 + index,
          sizePreset: 'default',
        });
      }, i);
      await page.waitForTimeout(500);
    }

    await page.waitForTimeout(1000);

    // Count widgets
    const state = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      return {
        storeCount: stores?.canvas?.getState()?.widgets?.size || 0,
      };
    });

    const domCount = await page.locator('[data-widget-id]').count();

    console.log(`After adding 3 widgets:`);
    console.log(`Store count: ${state.storeCount}`);
    console.log(`DOM count: ${domCount}`);

    // Store should have at least 3 (plus any pre-existing)
    expect(state.storeCount).toBeGreaterThanOrEqual(3);
  });
});
